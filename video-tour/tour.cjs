// Records a captioned feature tour of the Solix EDG prototype.
// Run: node tour.cjs   (needs the built prototype served at URL below)
// Hides roadmap / out-of-scope screens in the recording only; the product is untouched.
const { chromium } = require('playwright');
const path = require('path');

const URL = process.env.TOUR_URL || 'http://localhost:4182/';
const W = 1920, H = 1080;

// Sidebar entries left out of the video.
const HIDE_NAV = ['Ontologies', 'Knowledge Graphs', 'Policy Manager 2', 'Policy Manager 3', 'Agents', 'Semantic Models'];
// Buttons / chips left out of the video, matched on their visible text.
const HIDE_TEXT = [/^Knowledge Graph$/, /^AI$/, /^\W*Rewrite$/, /^\W*Describe columns$/, /^Copilot$/, /^Ontology\s*\d*$/, /^Semantic model\s*\d*$/, /Application Knowledge Grap/, /PARTIAL\s*·\s*FROM AKG/i];

const INIT = `
(() => {
  const HIDE_NAV = ${JSON.stringify(HIDE_NAV)};
  const HIDE_TEXT = ${JSON.stringify(HIDE_TEXT.map(r=>r.source))}.map(x => new RegExp(x, 'i'));
  const css = HIDE_NAV.map(t => 'button[title="'+t+'"]').join(',') + '{display:none!important}' + \`
    #tour-cursor{position:fixed;z-index:2147483647;width:22px;height:22px;pointer-events:none;left:-50px;top:-50px;
      transition:transform .12s ease;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
    #tour-cursor.down{transform:scale(.8)}
    .tour-ripple{position:fixed;z-index:2147483646;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;
      border:3px solid rgba(238,36,36,.75);pointer-events:none;animation:tourRip .55s ease-out forwards}
    @keyframes tourRip{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}
    #tour-cap{position:fixed;z-index:2147483645;left:50%;bottom:36px;transform:translate(-50%,20px);opacity:0;
      background:rgba(17,17,24,.92);color:#fff;border-radius:14px;padding:16px 28px 16px 22px;max-width:1100px;
      font-family:Inter,Segoe UI,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.3);transition:all .45s ease;
      display:flex;gap:16px;align-items:center;border-left:5px solid #ee2424}
    #tour-cap.show{opacity:1;transform:translate(-50%,0)}
    #tour-cap .t{font-size:24px;font-weight:700;letter-spacing:-.01em}
    #tour-cap .s{font-size:17px;color:#c9c9d6;margin-top:3px}
    #tour-cap .n{font-size:13px;font-weight:700;color:#ee2424;background:rgba(238,36,36,.14);border-radius:8px;padding:6px 9px;white-space:nowrap}
    #tour-card{position:fixed;inset:0;z-index:2147483644;display:flex;flex-direction:column;align-items:center;justify-content:center;
      background:radial-gradient(1200px 700px at 30% 20%,#3a0a0a,#12070a 60%,#0b0b10);color:#fff;
      font-family:Inter,Segoe UI,system-ui,sans-serif;transition:opacity .8s ease}
    #tour-card.hide{opacity:0;pointer-events:none}
    #tour-card .k{font-size:18px;letter-spacing:.32em;text-transform:uppercase;color:#ff6b6b;font-weight:700}
    #tour-card .h{font-size:68px;font-weight:800;letter-spacing:-.03em;margin:18px 0 12px;text-align:center}
    #tour-card .p{font-size:24px;color:#c8c8d4;max-width:1000px;text-align:center;line-height:1.5}
    #tour-card .row{display:flex;gap:14px;margin-top:40px;flex-wrap:wrap;justify-content:center;max-width:1300px}
    #tour-card .pill{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);border-radius:999px;padding:10px 20px;font-size:18px;color:#eee}
  \`;
  const hideByText = () => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      const txt = (n.parentElement && n.parentElement.textContent || '').trim();
      if (!txt || txt.length > 40) continue;
      if (n.parentElement.getClientRects().length === 0) continue;
      if (!HIDE_TEXT.some(r => r.test(txt))) continue;
      let el = n.parentElement;
      if (el.closest('#tour-cap,#tour-card')) continue;
      const btn = el.closest('button,label,[role=tab]');
      if (btn && btn.getBoundingClientRect().height < 60) el = btn;
      else while (el.parentElement && el.parentElement.getBoundingClientRect().height > 0 && el.parentElement.getBoundingClientRect().height < 46) el = el.parentElement;
      if (/FROM AKG/i.test(txt)) {
        el = n.parentElement;
        while (el.parentElement && el.parentElement !== document.body && !el.querySelector('input[type=checkbox]') && el.getBoundingClientRect().width < 1200) el = el.parentElement;
        const r = el.getBoundingClientRect();
        if (r.height > 120 || el.parentElement === document.body) continue;
      } else if (/Application Knowledge Grap/i.test(txt)) {
        el = n.parentElement;
        while (el.parentElement && el.parentElement.getBoundingClientRect().height < 40) el = el.parentElement;
      }
      el.style.setProperty('display','none','important');
    }
  };
  const ensure = () => {
    if (!document.body) return;
    if (!document.getElementById('tour-style')) { const s = document.createElement('style'); s.id='tour-style'; s.textContent = css; document.head.appendChild(s); }
    if (!document.getElementById('tour-cursor')) {
      const c = document.createElement('div'); c.id='tour-cursor';
      c.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2l16 9.5-7 1.6L9.2 20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      document.body.appendChild(c);
    }
    if (!document.getElementById('tour-cap')) { const d = document.createElement('div'); d.id='tour-cap'; document.body.appendChild(d); }
  };
  document.addEventListener('mousemove', e => { const c = document.getElementById('tour-cursor'); if (c) { c.style.left = e.clientX-3+'px'; c.style.top = e.clientY-2+'px'; } }, true);
  document.addEventListener('mousedown', e => {
    const c = document.getElementById('tour-cursor'); if (c) c.classList.add('down');
    const r = document.createElement('div'); r.className='tour-ripple'; r.style.left=e.clientX+'px'; r.style.top=e.clientY+'px';
    document.body.appendChild(r); setTimeout(()=>r.remove(), 600);
  }, true);
  document.addEventListener('mouseup', () => { const c = document.getElementById('tour-cursor'); if (c) c.classList.remove('down'); }, true);
  window.__tour = {
    cap(n, t, s) { ensure(); const d = document.getElementById('tour-cap'); d.classList.remove('show'); clearTimeout(this._t); if (!t) return;
      this._t =
      setTimeout(() => { d.innerHTML = (n?'<div class="n">'+n+'</div>':'') + '<div><div class="t">'+t+'</div>'+(s?'<div class="s">'+s+'</div>':'')+'</div>'; d.classList.add('show'); }, 250); },
    card(html) { ensure(); let c = document.getElementById('tour-card'); if (!c) { c = document.createElement('div'); c.id='tour-card'; document.body.appendChild(c); }
      c.innerHTML = html; c.classList.remove('hide'); },
    uncard() { const c = document.getElementById('tour-card'); if (c) c.classList.add('hide'); },
  };
  let queued = false;
  const tick = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { ensure(); hideByText(); } catch (e) {} }); };
  const start = () => { tick(); new MutationObserver(tick).observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
`;

const TITLE_CARD = `<div class="k">Product tour</div><div class="h">Solix Data Governance</div>
  <div class="p">Discover, understand, govern and trust your enterprise data, from one platform.</div>`;
const END_CARD = `<div class="k">Solix Data Governance</div><div class="h">One platform for governed data</div>
  <div class="row">${['Connections','Catalog','Lineage','Data Quality','Data Contracts','Classifications','Glossary','Policies & Regulations','Domains & Data Products','Workspace','Access & Audit']
    .map(x => `<span class="pill">${x}</span>`).join('')}</div>`;

module.exports = { INIT, URL, W, H };
if (require.main === module) (async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir: path.join(__dirname, 'raw'), size: { width: W, height: H } },
  });
  await ctx.addInitScript(INIT);
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', e.message));
  let mx = W / 2, my = H / 2;

  const wait = ms => p.waitForTimeout(ms);
  const cap = (n, t, s) => p.evaluate(([n, t, s]) => window.__tour.cap(n, t, s), [n, t, s]);
  const moveTo = async (x, y, steps = 28) => { await p.mouse.move(x, y, { steps }); mx = x; my = y; };
  const target = sel => p.locator(sel).filter({ visible: true }).first();
  const click = async (sel, { pause = 900, dx = 0.5 } = {}) => {
    const loc = target(sel);
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    if (!b) throw new Error('not found: ' + sel);
    await moveTo(b.x + b.width * dx, b.y + b.height / 2);
    await wait(250);
    await p.mouse.down(); await wait(90); await p.mouse.up();
    await wait(pause);
  };
  const nav = (title, pause) => cap(null, null, null).then(() => click(`button[title="${title}"]`, { pause })).then(() => moveTo(W * 0.55, H * 0.45, 22));
  const tab = (text, pause) => click(`button:text-is("${text}"), button:has-text("${text}")`, { pause });
  const scroll = async (dy, steps = 6) => { for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await wait(90); } };
  const type = async (sel, text) => { await click(sel, { pause: 300 }); await p.keyboard.type(text, { delay: 85 }); };

  // ── Title card, signing in behind it (sign-in is not shown) ──
  await p.goto(URL);
  await p.evaluate(html => window.__tour.card(html), TITLE_CARD);
  await p.fill('input[placeholder*="@"]', 'alex.rivera@jnj.com');
  await p.fill('input[type=password]', 'admin123');
  await p.locator('button:has-text("Sign in")').last().dispatchEvent('click');
  await wait(4200);
  await p.evaluate(() => window.__tour.uncard());
  await wait(800);

  // 1 Home
  await cap('01', 'Home', 'Assets, approvals, quality and open issues at a glance');
  await moveTo(700, 300); await wait(2500);
  await scroll(500); await wait(2000); await scroll(-500); await wait(800);

  // 2 Connections
  await nav('Settings', 1200);
  await cap('02', 'Connections', 'Ingest metadata from databases, warehouses, BI tools, pipelines and object stores');
  await wait(2500); await scroll(450); await wait(1800); await scroll(-450); await wait(600);

  // 3 Catalog
  await nav('Catalog', 1200);
  await cap('03', 'Catalog', 'Every asset from every source: search, filter and browse');
  await wait(1800);
  await click('text=Snowflake >> nth=0', { pause: 1800 }).catch(e => console.log('skip', e.message));
  await click('text=Snowflake >> nth=0', { pause: 700 }).catch(e => console.log('skip', e.message));
  await type('input[placeholder^="Search assets"]', 'orders');
  await wait(1600);

  // 4 Asset profile
  await click('text="orders" >> nth=0', { pause: 1400 });
  await moveTo(1200, 500);
  await cap('04', 'Asset profile', 'Owners, stewards, domain, status, governing policies and regulations');
  await wait(3500);
  await tab('Schema', 1000);
  await cap('04', 'Schema', 'Columns, types, classifications and glossary terms');
  await wait(3000);
  await tab('Lineage', 1500);
  await cap('04', 'Lineage', 'Upstream sources and downstream consumers, end to end');
  await wait(3800);
  await tab('Data Quality', 1000);
  await cap('04', 'Data quality on the asset', 'Tests, results and incidents for this table');
  await wait(3000);
  await tab('Contract', 1000);
  await cap('04', 'Data contract', 'Schema, quality and freshness commitments between producer and consumers');
  await wait(3200);

  // 5 Data Quality
  await nav('Data Quality', 1200);
  await cap('05', 'Data Quality', 'Pass rate, trends and coverage across every table');
  await wait(3200);
  await tab('Tests', 1200);
  await cap('05', 'Tests', 'Checks for nulls, ranges, uniqueness, freshness, custom SQL and more');
  await wait(2800);
  await tab('Incidents', 1200);
  await cap('05', 'Incidents', 'Failures become incidents, assigned to owners and tracked to resolution');
  await wait(3000);

  // 6 Classifications
  await nav('Classifications', 1000);
  await click('text=PII >> nth=0', { pause: 1200 });
  await cap('06', 'Classifications', 'A governed taxonomy of sensitivity, regulatory and business tags');
  await wait(3000);
  await tab('Sources & Sync', 1200);
  await cap('06', 'Source tag sync', 'Classifications map to tags in Snowflake, Databricks, BigQuery and more');
  await wait(3200);

  // 7 Glossary
  await nav('Glossary', 1200);
  await cap('07', 'Business Glossary', 'Shared business terms with owners, approval and coverage');
  await wait(3000);
  await click('text=Customer Lifetime Value >> nth=0', { pause: 1200 });
  await cap('07', 'Glossary term', 'Definition, status, ownership and linked assets');
  await wait(2800);
  await tab('Relationships', 1200);
  await wait(2200);

  // 8 Policies
  await nav('Policies', 1000);
  await click('text=HIPAA PHI Compliance', { pause: 1200 });
  await cap('08', 'Policies', 'Compliance score, rules, scope and ownership for each policy');
  await wait(3500);
  await tab('Rules', 1000);
  await cap('08', 'Policy rules', 'Validation and enforcement rules evaluated against assets in scope');
  await wait(2800);
  await click('button:has-text("Violations") >> nth=1', { pause: 1000 });
  await cap('08', 'Violations', 'Every failing asset, with severity and the rule it broke');
  await wait(2800);
  await click('button:has-text("Regulations")', { pause: 1200 });
  await cap('08', 'Regulations', 'GDPR, HIPAA, CCPA and more, linked to the policies that satisfy them');
  await wait(3200);

  // 9 Domains & Data Products
  await nav('Domains', 1200);
  await cap('09', 'Domains', 'Organise assets and ownership by business domain');
  await wait(2600);
  await click('text=Commerce >> nth=0', { pause: 1400 });
  await wait(2000);
  await nav('Data Products', 1200);
  await cap('09', 'Data Products', 'Curated, owned data products built from governed assets');
  await wait(2600);
  await click('text=Order Analytics', { pause: 1400 });
  await wait(2200);

  // 10 Workspace
  await nav('Workspace', 1200);
  await cap('10', 'Workspace', 'One inbox for owners and stewards: requests, quality alerts and violations');
  await wait(3500);

  // 11 Access & audit
  await nav('Settings', 800);
  await click('text=Teams & Users', { pause: 1200 });
  await cap('11', 'Teams, roles & SSO', 'Role-based access with Entra ID and Okta provisioning');
  await wait(2800);
  await click('text=Audit Logs', { pause: 1200 });
  await cap('11', 'Audit logs', 'Every change recorded: who, what and when');
  await wait(3000);

  // End card
  await cap(null, null, null);
  await p.evaluate(html => window.__tour.card(html), END_CARD);
  await wait(5000);

  const video = p.video();
  await ctx.close();
  await browser.close();
  console.log('VIDEO', await video.path());
})().catch(e => { console.error('ERR', e.message.split(String.fromCharCode(10))[0]); process.exit(1); });
