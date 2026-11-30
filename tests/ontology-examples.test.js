import { test } from "node:test";
import assert from "node:assert/strict";
import * as ONT from "../src/ontology/engine.js";
import * as M from "../src/ontology/metadata.js";
import { exampleOntologies, EXAMPLE_TABLES } from "../src/ontology/examples.js";

const S = Object.fromEntries(EXAMPLE_TABLES.map((t) => [t.name, t.cols]));
// Warehouse tables the semantic models are built on, which the examples also map (as in the app's catalog).
const wc = (name, type, extra = {}) => ({ name, type, pii: false, nullable: true, pk: false, ...extra });
S.orders = [wc("order_id", "BIGINT", { pk: true, nullable: false }), wc("customer_id", "BIGINT"), wc("amount", "DECIMAL(12,2)"), wc("status", "ENUM")];
S.products = [wc("product_id", "BIGINT", { pk: true, nullable: false }), wc("sku", "VARCHAR"), wc("product_name", "VARCHAR"), wc("category_id", "BIGINT"), wc("list_price", "DECIMAL(10,2)")];
S.product_categories = [wc("category_id", "BIGINT", { pk: true, nullable: false }), wc("category_name", "VARCHAR")];
const ctx = { tableOf: (m) => m.target.table, assetOf: (t) => (S[t] ? { id: t, name: t } : null), columnsOf: (t) => S[t] || [] };
const [o2c, p2p, prod] = exampleOntologies();

test("examples: three ontologies, one per status", () => {
  assert.deepEqual([o2c, p2p, prod].map((o) => o.name), ["Order to Cash", "Procure to Pay", "Product Catalog"]);
  assert.equal(M.statusOf(o2c), "Approved");
  assert.equal(M.statusOf(p2p), "In Review");
  assert.equal(M.statusOf(prod), "Draft");
  assert.equal(o2c.versions.length, 2);
  assert.equal(p2p.versions.length, 1);
  assert.equal(prod.versions.length, 0);
});

test("examples: every tab has content and no structural errors", () => {
  for (const o of [o2c, p2p, prod]) {
    assert.deepEqual(ONT.validate(o).filter((i) => i.severity === "error"), [], o.name);
    assert.ok(o.classes.length >= 5 && o.rels.length >= 4 && o.individuals.length >= 6, o.name);
    assert.ok(o.constraints.length >= 3 && o.tests.length >= 1, o.name);
    // Every value belongs to a class of its own ontology.
    o.individuals.forEach((v) => assert.ok(o.classes.some((c) => c.id === v.classId), `${o.name}: ${v.name}`));
  }
});

test("examples: approved and in-review ontologies pass every check", () => {
  for (const o of [o2c, p2p]) {
    assert.equal(M.validateMetadata(o, ctx).violations, 0, o.name);
    assert.deepEqual(M.runTests(o, ctx).filter((t) => !t.pass), [], o.name);
  }
});

test("examples: the draft shows a broken field link and an unmapped relationship", () => {
  const rep = M.validateMetadata(prod, ctx);
  assert.equal(rep.violations, 1);
  assert.ok(rep.results.some((r) => r.severity !== "Violation" && /not mapped/.test(r.message)));
  assert.deepEqual(M.runTests(prod, ctx).filter((t) => !t.pass), []);
});

test("examples: values reach the OWL file and the class defined by a value", () => {
  for (const o of [o2c, p2p, prod]) {
    const owl = M.toRdfXml(M.owlTriples(o));
    assert.equal((owl.match(/owl#NamedIndividual/g) || []).length, o.individuals.length, o.name);
    assert.ok(/owl:hasValue|owl#hasValue/.test(owl), o.name);
  }
});

test("Ossie mapping: a class from several tables gets one link per table, each with its own fields", () => {
  const { mapping } = M.toOssie(o2c, ctx);
  const cust = mapping.slice(mapping.indexOf("- concept: Customer"), mapping.indexOf("- concept: Order\n"));
  const links = cust.split(/\n {6}- object_mapping:/).slice(1);
  assert.equal(links.length, 2);
  assert.match(links[0], /CUSTOMERS\.CUSTOMER_ID/); assert.doesNotMatch(links[0], /CRM_ACCOUNTS/);
  assert.match(links[1], /CRM_ACCOUNTS\.ACCOUNT_ID/); assert.match(links[1], /CRM_ACCOUNTS\.ACCOUNT_NAME/); assert.doesNotMatch(links[1], /CUSTOMERS\./);
});

test("OWL file holds meaning only: no tables or columns", () => {
  const owl = M.toRdfXml(M.owlTriples(o2c));
  for (const t of ["CUSTOMERS.", "CRM_ACCOUNTS", "BUYER_ID", "edg:"]) assert.ok(!owl.includes(t), t);
  assert.ok(owl.includes("owl#ObjectProperty") && owl.includes("owl#DatatypeProperty") && owl.includes("owl:hasKey"));
});

test("standard relationship: own property, sub-property of the standard term, never redefined", async () => {
  const ENG = await import("../src/ontology/engine.js");
  const o = { ...o2c, rels: o2c.rels.map((r) => r.id === "o2c_r_placed" ? { ...r, std: { iri: "https://schema.org/customer" } } : r) };
  const tr = M.owlTriples(o);
  const placed = o.rels.find((r) => r.id === "o2c_r_placed");
  const iri = M.ensureIris(o).rels.find((r) => r.id === "o2c_r_placed").iri;
  // the ontology's own property keeps its domain and range and points at the standard term
  assert.ok(tr.some((t) => t.s === iri && t.p.endsWith("#subPropertyOf") && t.o.id === "https://schema.org/customer"));
  assert.ok(tr.some((t) => t.s === iri && t.p.endsWith("#domain")));
  // the standard term is declared, and nothing is said about its domain or range
  assert.ok(tr.some((t) => t.s === "https://schema.org/customer" && t.o.id && t.o.id.endsWith("#ObjectProperty")));
  assert.ok(!tr.some((t) => t.s === "https://schema.org/customer" && /#(domain|range)$/.test(t.p)));
  // valid RDF/XML and a Turtle round trip that keeps the link
  const xml = M.toRdfXml(tr);
  assert.match(xml, /<rdfs:subPropertyOf rdf:resource="https:\/\/schema.org\/customer"\/>/);
  const back = ENG.importTurtle ? ENG.importTurtle(M.writeTurtle(tr, { o2c: o.namespace })) : null;
  if (back && back.rels) assert.equal(back.rels.find((r) => r.name === placed.name).std.iri, "https://schema.org/customer");
});
