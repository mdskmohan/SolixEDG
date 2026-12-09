const { chromium } = require('playwright');
const path = require('path');
const order = require('./docs/order.json');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2400, height: 2100 } });
  for (let s = 0; s * 6 < order.length; s++) {
    const items = order.slice(s * 6, s * 6 + 6).map((f, i) => {
      const n = s * 6 + i + 1;
      const url = f;
      return `<div style="position:relative;height:690px;background:#eee"><img src="${url}" style="width:100%;height:100%;object-fit:contain"><b style="position:absolute;left:0;top:0;background:#e00;color:#fff;font:700 34px sans-serif;padding:4px 12px">${n} · ${f.split('/')[0].replace(/_/g,' ')}</b></div>`;
    }).join('');
    const hp = path.join(__dirname, 'docs', '_sheet.html');
    require('fs').writeFileSync(hp, `<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px">${items}</body>`);
    await p.goto('file:///' + hp.split(path.sep).join('/'));
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(__dirname, 'docs', `sheet${String(s + 1).padStart(2, '0')}.png`) });
  }
  await b.close();
})();
