// Builds a captioned walkthrough video from the screenshots in the unit-test Word documents.
// Prep: unzip each .docx's word/media into docs/<Doc_Name>/ and write docs/order.json (see docorder.py).
// Run: node slides.cjs   → raw-slides/*.webm, then encode with ffmpeg (see README in commit).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const order = require('./docs/order.json'); // 1-based numbering below = index in this list + 1
const W = 1920, H = 1080;
const SLIDE_MS = 3600, SECTION_MS = 2200;

// [image number, title, subtitle]
const SECTIONS = [
  { n: '01', name: 'Domains', sub: 'Organise assets and ownership by business domain', slides: [
    [1, 'Domains', 'Every domain with its owners, type, assets and data products'],
    [2, 'Create a domain', 'Name, description, domain type, owner and steward'],
    [3, 'Domain overview', 'Domain info, status, owners and stewards'],
    [4, 'Add assets', 'Link catalog tables and views to the domain'],
    [5, 'Domain assets', 'Linked assets with their type and connection'],
    [6, 'Remove assets', 'Unlink assets from the domain'],
    [7, 'Status, tags and glossary', 'Approved domain with tags and business glossary terms'],
    [8, 'Edit a domain', 'Update description, ownership, glossary terms and tags'],
    [9, 'Domain updated', 'Changes saved to the domain'],
    [10, 'Delete a domain', 'Confirm before a domain is removed'],
    [11, 'Domain deleted', 'The domain list updates straight away'],
  ]},
  { n: '02', name: 'Data Products', sub: 'Curated, owned products built from governed assets', slides: [
    [37, 'Data Products', 'Every product with its domain, owners and assets'],
    [38, 'Create a data product', 'Domain, name, ownership, glossary terms, tags and icon'],
    [39, 'Product created', 'The new product appears in the list'],
    [40, 'Assign to a domain', 'Link existing products to a domain'],
    [41, 'Domain products', 'The domain now lists its data product'],
    [42, 'Product overview', 'Details, status, owners and stewards'],
    [43, 'Glossary and tags', 'Business terms and tags on the product'],
    [44, 'Add assets', 'Pick assets from the catalog for the product'],
    [45, 'Product assets', 'Linked tables and views with their source'],
    [46, 'Ports', 'Input and output ports with a ports lineage view'],
    [47, 'Add input ports', 'Choose the assets that feed the product'],
    [48, 'Ports lineage', 'Inputs flow into the product and out to its outputs'],
    [49, 'Edit a product', 'Update description, ownership, terms and tags'],
    [50, 'Product updated', 'Changes saved to the product'],
    [51, 'Delete a product', 'Confirm before a product is removed'],
    [52, 'Product deleted', 'The product list updates straight away'],
  ]},
  { n: '03', name: 'Policies', sub: 'Define, run and track governance policies', slides: [
    [12, 'Policies', 'Policies grouped by category, with open violation counts'],
    [13, 'Policy created', 'A new policy is added to the list'],
    [14, 'Policy overview', 'Evaluation results, rules, scope, ownership and frameworks'],
    [15, 'Rules', 'Preset and custom rules with severity and status'],
    [16, 'Run now', 'Run a policy on demand, or on a schedule'],
    [17, 'Violations', 'Every failing asset, with the rule and its root cause'],
    [18, 'Runs', 'Each run recorded: assets scanned, violations, score and trigger'],
    [19, 'Assets in scope', 'Compliance score and execution status per asset'],
    [20, 'Categories', 'Group policies into categories'],
    [21, 'New policy: rules', 'Enforcement rules such as legal hold on specific assets'],
    [22, 'New policy: ownership', 'Owners, stewards, regulatory frameworks and clauses'],
    [23, 'New policy: review', 'Review everything, then save as draft or schedule'],
    [26, 'Delete a policy', 'Confirm before a policy is removed'],
    [27, 'Policy deleted', 'The policy list updates straight away'],
    [28, 'Regulations', 'Frameworks such as GLBA, DORA, PCI DSS and SOC 2, with coverage gaps'],
    [29, 'All violations', 'Open violations across every policy, by severity'],
  ]},
  { n: '04', name: 'Workspace', sub: 'Requests and approvals for owners and stewards', slides: [
    [53, 'Workspace inbox', 'Ownership and stewardship requests waiting for review'],
    [54, 'Done', 'Completed reviews move to Done'],
    [55, 'Catalog', 'Any user can browse assets and request changes'],
    [56, 'Asset overview', 'Owners, stewards, certificate and details'],
    [57, 'Nominate an owner', 'Suggest a new owner for the asset'],
    [58, 'Request sent', 'The nominee shows as pending until approved'],
    [59, 'Owner inbox', 'The request arrives in the owner’s workspace'],
    [60, 'Review a request', 'Approve, reject or open the asset'],
    [61, 'Approved', 'Decisions are kept in Done'],
    [62, 'Owner added', 'The approved owner now appears on the asset'],
    [63, 'Status and stewards', 'Status changes and steward nominations go for approval too'],
    [64, 'Every request type', 'Deletion, status change, stewardship and ownership requests'],
  ]},
  { n: '05', name: 'Settings', sub: 'Administration for the whole workspace', slides: [
    [30, 'Regulations', 'Choose which compliance frameworks apply to your organisation'],
    [31, 'Channels', 'Where the system delivers outbound messages'],
    [32, 'Audit logs', 'An immutable record of every user action and system event'],
    [33, 'Notifications', 'Turn in-app alerts on or off for each area'],
    [34, 'SSO', 'Single sign-on with SAML 2.0 and OIDC providers'],
    [35, 'Custom properties', 'Typed fields that appear on every asset of a type'],
    [36, 'Background jobs', 'Governance jobs such as tag reverse sync, with run history'],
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
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: path.join(__dirname, 'raw-slides'), size: { width: W, height: H } } });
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

  const slide = (src, cropBottom, cropLeft, n, t, s, ms) => p.evaluate(async ([src, cropBottom, cropLeft, n, t, s, ms]) => {
    const canvas = await window.cropDraw(src, cropBottom, cropLeft, 1860, 930);
    const sl = document.createElement('div'); sl.className = 'slide';
    const fr = document.createElement('div'); fr.className = 'frame'; fr.appendChild(canvas); sl.appendChild(fr);
    document.body.insertBefore(sl, document.getElementById('cap'));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const prev = [...document.querySelectorAll('.slide.on')];
    sl.classList.add('on'); prev.forEach(x => { x.classList.remove('on'); setTimeout(() => x.remove(), 700); });
    const cap = document.getElementById('cap');
    cap.classList.remove('show');
    setTimeout(() => { cap.innerHTML = '<div class="n">'+n+'</div><div><div class="t">'+t+'</div><div class="s">'+s+'</div></div>'; cap.classList.add('show'); }, 300);
    await new Promise(r => setTimeout(r, ms));
  }, [src, cropBottom, cropLeft, n, t, s, ms]);

  await card(`<div class="k">Product walkthrough</div><div class="h">Solix Data Governance</div>
    <div class="p">Domains, data products, policies, workspace and settings, step by step.</div>`, 4200);

  for (const sec of SECTIONS) {
    await card(`<div class="sn">${sec.n}</div><div class="h" style="font-size:60px">${sec.name}</div><div class="p">${sec.sub}</div>`, SECTION_MS);
    for (const [num, t, s] of sec.slides) {
      const rel = order[num - 1];
      const doc = rel.split('/')[0];
      await slide('http://slides.local/' + rel, CROP_BOTTOM[doc] || 0, CROP_LEFT[doc] || 0, sec.n, t, s, SLIDE_MS);
    }
  }

  await card(`<div class="k">Solix Data Governance</div><div class="h">Govern data end to end</div>
    <div class="row">${SECTIONS.map(s => `<span class="pill">${s.name}</span>`).join('')}</div>`, 5000);

  const video = p.video();
  await ctx.close(); await browser.close();
  console.log('VIDEO', await video.path());
})().catch(e => { console.error('ERR', e.message.split(String.fromCharCode(10))[0]); process.exit(1); });
