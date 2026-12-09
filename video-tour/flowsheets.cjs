const { chromium } = require('playwright');
const path = require('path');
const order = require('./docs/flow_order.json');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2400, height: 1800 } });
  for (let s = 0; s * 12 < order.length; s++) {
    const items = order.slice(s * 12, s * 12 + 12).map((f, i) => {
      const n = s * 12 + i + 1;
      const url = f;
      return `<div style="position:relative;height:440px;background:#eee"><img src="${url}" style="width:100%;height:100%;object-fit:contain"><b style="position:absolute;left:0;top:0;background:#e00;color:#fff;font:700 26px sans-serif;padding:4px 12px">${n} · ${f.split('/')[0].replace(/_/g,' ')}</b></div>`;
    }).join('');
    const hp = path.join(__dirname, 'docs', '_sheet.html');
    require('fs').writeFileSync(hp, `<body style="margin:0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">${items}</body>`);
    await p.goto('file:///' + hp.split(path.sep).join('/'));
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(__dirname, 'docs', `flow${String(s + 1).padStart(2, '0')}.png`) });
  }
  await b.close();
})();
