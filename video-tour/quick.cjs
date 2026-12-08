// Debug helper: sign in with the tour's hide rules, open a screen, screenshot + inspect.
const { INIT, URL } = require('./tour.cjs');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(INIT);
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto(URL);
  await p.fill('input[placeholder*="@"]', 'alex.rivera@jnj.com');
  await p.fill('input[type=password]', 'admin123');
  await p.locator('button:has-text("Sign in")').last().click();
  await p.waitForTimeout(2500);
  await p.click(`button[title="${process.argv[2] || 'Catalog'}"]`, { timeout: 10000 });
  await p.waitForTimeout(2000);
  await p.screenshot({ path: 'shots/q.png' });
  const out = await p.evaluate(re => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; const o = [];
    while ((n = w.nextNode())) if (new RegExp(re).test(n.textContent))
      o.push(JSON.stringify(n.textContent) + ' <' + n.parentElement.tagName + '> tc=' + JSON.stringify(n.parentElement.textContent.slice(0, 60)) + ' vis=' + n.parentElement.getClientRects().length);
    return o;
  }, process.argv[3] || 'Knowledge Grap');
  console.log(out.join('\n'));
  await b.close();
})().catch(e => { console.log('ERR', e.message.split('\n')[0]); process.exit(1); });
