// Builds the combined product walkthrough from the screenshots in the five unit-test docs and the EDG flow doc.
// Prep: unzip each .docx into docs/<Doc_Name>/, write docs/order.json and docs/flow_order.json (see docorder.py).
// Run: node full.cjs   → raw-full/*.webm, then encode with ffmpeg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const W = 1920, H = 1080;
const SLIDE_MS = 3600, SECTION_MS = 2200, HL_MS = 4600;

// [image, title, subtitle]. P<n> = docs/order.json (five unit-test docs), F<n> = docs/flow_order.json (EDG flow doc).
// A section with hl: true stays on screen longer and gets a highlighted caption.
const ORDERS = { P: require('./docs/order.json'), F: require('./docs/flow_order.json') };
const SECTIONS = [
  { n: '01', name: 'Welcome', sub: 'One place to discover, trust and govern data', slides: [
    ['F1', 'Sign in', 'Secure sign-in to Solix Data Governance'],
    ['F2', 'Home', 'Health of every area at a glance, with quick actions'],
  ]},
  { n: '02', name: 'Connections', sub: 'Connect sources and ingest their metadata', slides: [
    ['F18', 'Connections', 'Every source with its status: healthy, running or needing attention'],
    ['F28', 'Ingestion complete', 'A new source is connected and healthy'],
    ['F29', 'Connection overview', 'Last run, assets indexed and run history'],
    ['F32', 'What was ingested', 'Tables and views found in the source'],
  ]},
  { n: '03', name: 'Data Catalog', sub: 'Find and understand every asset', slides: [
    ['F34', 'Catalog', 'Thousands of assets, filtered by source, type, owner and more'],
    ['F37', 'Asset overview', 'Description, quality, freshness, owners and domain'],
    ['F38', 'Schema', 'Columns with type, keys and nullability'],
    ['F39', 'Data preview', 'Sample rows straight from the source'],
    ['F40', 'Lineage', 'Where the data comes from and where it goes'],
    ['F42', 'Column lineage', 'Follow a single column downstream'],
    ['F43', 'Table profile', 'Row count, column count and volume over time'],
    ['F44', 'Column profile', 'Nulls, distinct values and value counts per column'],
    ['F47', 'Usage', 'Queries per day, unique users and top consumers'],
    ['F84', 'Governed asset', 'Certified, with owners, stewards, domain, tags and glossary terms'],
  ]},
  { n: '04', name: 'Data Quality', sub: 'Test data and act on failures', slides: [
    ['F50', 'Quality dashboard', 'Test results, healthy assets and coverage'],
    ['F51', 'Test definitions', 'A library of table and column checks, including custom SQL'],
    ['F52', 'Incidents', 'Failed tests become incidents, with the reason and a timeline'],
    ['F80', 'Asset quality', 'Quality score, test results and run history on the asset'],
  ]},
  { n: '05', name: 'Classification & Glossary', sub: 'Shared business meaning for every asset', slides: [
    ['F91', 'Classifications', 'Tags organised into classifications'],
    ['F96', 'Tagged assets', 'Every asset that carries a tag'],
    ['F97', 'Tag history', 'An audit log of every change to the tag'],
    ['F101', 'Glossary', 'Business glossaries and their terms'],
    ['F112', 'Approved term', 'Definition, status, domain and owners'],
    ['F110', 'Term history', 'An audit log of every change to the term'],
  ]},
  { n: '06', name: 'Domains & Data Products', sub: 'Organise data by business area and product', slides: [
    ['P1', 'Domains', 'Every domain with its owners, type, assets and data products'],
    ['P7', 'Domain overview', 'Approved domain with owners, tags and glossary terms'],
    ['P5', 'Domain assets', 'Tables and views that belong to the domain'],
    ['P41', 'Domain products', 'Data products in the domain'],
    ['P52', 'Data products', 'Every product with its domain, owners and assets'],
    ['P50', 'Product overview', 'Details, status, owners and stewards'],
    ['P45', 'Product assets', 'Linked tables and views with their source'],
    ['P48', 'Ports lineage', 'Input assets flow into the product and out to its outputs'],
  ]},
  { n: '07', name: 'Policies & Enforcement', sub: 'Define policies, run them and act on violations', hl: true, slides: [
    ['P28', 'Regulations', 'GDPR, SOX, DORA, PCI DSS and more, with coverage and gaps'],
    ['P14', 'Policy overview', 'Compliance, open violations, scope and frameworks'],
    ['P15', 'Rules', 'Approved rules with severity'],
    ['P16', 'Run now', 'Run a policy on demand, or on a schedule'],
    ['P18', 'Evaluation runs', 'Assets scanned, new violations, score and trigger'],
    ['P17', 'Violations', 'Each failing asset with the rule and its root cause'],
    ['P19', 'Assets in scope', 'Compliance score and execution status per asset'],
    ['P29', 'All violations', 'Open, in review, resolved and dismissed, by severity'],
    ['F66', 'Mapped to frameworks', 'A policy linked to HIPAA and DORA'],
    ['F75', 'Data contract', 'Active contract: 2 of 5 checks failing'],
    ['F76', 'Contract checks', 'Quality and policies pass; semantics fail and an SLA breach is detected'],
    ['F77', 'SLA and terms of use', 'Freshness, latency, retention and allowed use'],
    ['F78', 'Validation runs', 'Every validation with its result and failed checks'],
    ['F79', 'Version history', 'Every contract version kept as a snapshot'],
  ]},
  { n: '08', name: 'Workspace', sub: 'Requests and approvals for owners and stewards', slides: [
    ['P53', 'Inbox', 'Ownership and stewardship requests waiting for review'],
    ['P60', 'Review a request', 'Approve, reject or open the asset'],
    ['P63', 'Pending approval', 'A nominated steward shows as pending'],
    ['P64', 'Every request type', 'Deletion, status change, stewardship and ownership requests'],
    ['F115', 'Notifications', 'Alerts from the last 24 hours'],
    ['F116', 'All notifications', 'Every alert in one list'],
  ]},
  { n: '09', name: 'Settings & Access', sub: 'Administration for the whole workspace', slides: [
    ['F5', 'Teams', 'Teams and their members'],
    ['F4', 'Users and roles', 'Every user with roles, team and status'],
    ['F17', 'Roles', 'Access-control roles and the policies attached to them'],
    ['F16', 'Role access', 'A role with its access policy attached'],
    ['P30', 'Regulations', 'Choose which compliance frameworks apply to your organisation'],
    ['P32', 'Audit logs', 'An immutable record of every user action and system event'],
    ['F114', 'Notification preferences', 'Turn alerts on or off for each event'],
    ['P35', 'Custom properties', 'Typed fields that appear on every asset of a type'],
    ['P36', 'Background jobs', 'Governance jobs such as tag reverse sync, with run history'],
  ]},
];


// Bottom of these screenshots has an OS dock over the app.
const CROP_BOTTOM = { Policy_Manager_unit_test: 0.05 };
// Left edge of these screenshots has an OS dock with bright icons.
const CROP_LEFT = { Settings_list_pages: 0.05 };

const CSS = `
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#eef0f4;font-family:Inter,Segoe UI,system-ui,sans-serif}
  .slide{position:absolute;inset:0;opacity:0;transition:opacity .6s ease;display:flex;align-items:flex-start;justify-content:center;padding-top:34px}
  .slide.on{opacity:1}
  .frame{position:relative;overflow:hidden;border-radius:12px;box-shadow:0 18px 50px rgba(20,24,40,.18),0 2px 6px rgba(20,24,40,.08);background:#fff}
  .frame canvas{display:block;transform-origin:50% 40%;transition:transform ${SLIDE_MS + 800}ms linear}
  .slide.on .frame canvas{transform:scale(1.035)}
  #cap{position:fixed;z-index:10;left:50%;bottom:30px;transform:translate(-50%,20px);opacity:0;
    background:rgba(17,17,24,.93);color:#fff;border-radius:14px;padding:15px 28px 15px 22px;max-width:1300px;
    box-shadow:0 12px 40px rgba(0,0,0,.3);transition:all .45s ease;display:flex;gap:16px;align-items:center;border-left:5px solid #ee2424}
  #cap.show{opacity:1;transform:translate(-50%,0)}
  #cap .t{font-size:24px;font-weight:700;letter-spacing:-.01em;white-space:nowrap}
  #cap .s{font-size:17px;color:#c9c9d6;margin-top:3px;white-space:nowrap}
  #cap.hl{background:rgba(120,10,14,.96);border-left-color:#fff}
  #cap.hl .n{background:#ee2424;color:#fff}
  #cap .n{font-size:13px;font-weight:700;color:#ee2424;background:rgba(238,36,36,.14);border-radius:8px;padding:6px 9px;white-space:nowrap}
  .card{position:absolute;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .7s ease;
    background:radial-gradient(1200px 700px at 30% 20%,#3a0a0a,#12070a 60%,#0b0b10);color:#fff}
  .card.on{opacity:1}
  .card .k{font-size:18px;letter-spacing:.32em;text-transform:uppercase;color:#ff6b6b;font-weight:700}
  .card .h{font-size:68px;font-weight:800;letter-spacing:-.03em;margin:18px 0 12px;text-align:center}
  .card .p{font-size:24px;color:#c8c8d4;max-width:1000px;text-align:center;line-height:1.5}
  .card .row{display:flex;gap:14px;margin-top:40px;flex-wrap:wrap;justify-content:center;max-width:1300px}
  .card .pill{border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);border-radius:999px;padding:10px 20px;font-size:18px;color:#eee}
  .card .sn{font-size:22px;font-weight:800;color:#ee2424;background:rgba(238,36,36,.14);border-radius:10px;padding:8px 14px;margin-bottom:6px}
`;

// Runs in the page: crop browser/OS chrome (dark bands touching the top and left edges) and draw to a canvas.
const PAGE_JS = `
window.cropDraw = async (src, cropBottom, minLeft, maxW, maxH) => {
  const img = new Image(); img.src = src; await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h).data;
  const lum = (i) => 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
  const rowMean = (y, x0, x1) => { let s=0,n=0; for (let xx=x0; xx<x1; xx+=3){ s+=lum((y*w+xx)*4); n++; } return s/n; };
  const colMean = (xx, y0, y1) => { let s=0,n=0; for (let y=y0; y<y1; y+=3){ s+=lum((y*w+xx)*4); n++; } return s/n; };
  let top = 0; while (top < h*0.3 && rowMean(top, Math.floor(w*0.2), Math.floor(w*0.8)) < 100) top++;
  let left = Math.floor(w * minLeft); while (left < w*0.12 && colMean(left, top, h) < 100) left++;
  const bottom = Math.floor(h * (1 - cropBottom));
  const cw = w - left, ch = bottom - top;
  const s = Math.min(maxW / cw, maxH / ch);
  const out = document.createElement('canvas'); out.width = Math.round(cw*s); out.height = Math.round(ch*s);
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
  o.drawImage(img, left, top, cw, ch, 0, 0, out.width, out.height);
  return out;
};
`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(__dirname, 'raw-full'), size: { width: W, height: H } } });
  // Serve the extracted images over http so the canvas can read their pixels.
  await ctx.route('http://slides.local/**', async route => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
    if (rel === '') return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html><head><style>${CSS}</style><script>${PAGE_JS}</script></head><body><div id="cap"></div></body></html>` });
    route.fulfill({ path: path.join(__dirname, 'docs', rel) });
  });
  const p = await ctx.newPage();
  await p.goto('http://slides.local/');

  const card = (html, ms) => p.evaluate(async ([html, ms]) => {
    const c = document.createElement('div'); c.className = 'card'; c.innerHTML = html; document.body.appendChild(c);
    await new Promise(r => setTimeout(r, 30)); c.classList.add('on');
    document.getElementById('cap').classList.remove('show');
    await new Promise(r => setTimeout(r, ms));
    document.querySelectorAll('.slide').forEach(s => s.remove());
    c.classList.remove('on'); setTimeout(() => c.remove(), 800);
  }, [html, ms]);

  const slide = (src, cropBottom, cropLeft, n, t, s, ms, hl) => p.evaluate(async ([src, cropBottom, cropLeft, n, t, s, ms, hl]) => {
    const canvas = await window.cropDraw(src, cropBottom, cropLeft, 1860, 930);
    const sl = document.createElement('div'); sl.className = 'slide';
    const fr = document.createElement('div'); fr.className = 'frame'; fr.appendChild(canvas); sl.appendChild(fr);
    document.body.insertBefore(sl, document.getElementById('cap'));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const prev = [...document.querySelectorAll('.slide.on')];
    sl.classList.add('on'); prev.forEach(x => { x.classList.remove('on'); setTimeout(() => x.remove(), 700); });
    const cap = document.getElementById('cap');
    cap.classList.remove('show');
    setTimeout(() => { cap.classList.toggle('hl', hl); cap.innerHTML = '<div class="n">'+(hl ? 'ENFORCEMENT' : n)+'</div><div><div class="t">'+t+'</div><div class="s">'+s+'</div></div>'; cap.classList.add('show'); }, 300);
    await new Promise(r => setTimeout(r, ms));
  }, [src, cropBottom, cropLeft, n, t, s, ms, hl]);

  await card(`<div class="k">Product walkthrough</div><div class="h">Solix Data Governance</div>
    <div class="p">From connecting a source to enforcing policy, step by step.</div>`, 4200);

  for (const sec of SECTIONS) {
    await card(`<div class="sn">${sec.n}</div>${sec.hl ? '<div class="k" style="margin-top:14px">Highlight</div>' : ''}<div class="h" style="font-size:60px">${sec.name}</div><div class="p">${sec.sub}</div>`, SECTION_MS);
    for (const [num, t, s] of sec.slides) {
      const rel = ORDERS[num[0]][Number(num.slice(1)) - 1];
      const doc = rel.split('/')[0];
      await slide('http://slides.local/' + rel, CROP_BOTTOM[doc] || 0, CROP_LEFT[doc] || 0, sec.n, t, s, sec.hl ? HL_MS : SLIDE_MS, !!sec.hl);
    }
  }

  await card(`<div class="k">Solix Data Governance</div><div class="h">Govern data end to end</div>
    <div class="row">${SECTIONS.map(s => `<span class="pill">${s.name}</span>`).join('')}</div>`, 5000);

  const video = p.video();
  await ctx.close(); await browser.close();
  console.log('VIDEO', await video.path());
})().catch(e => { console.error('ERR', e.message.split(String.fromCharCode(10))[0]); process.exit(1); });
