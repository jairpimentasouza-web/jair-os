const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + path.resolve(process.argv[2]), { waitUntil: 'load' });
  await p.waitForFunction(() => window.__done === true, null, { timeout: 600000 });
  await p.pdf({ path: process.argv[3], preferCSSPageSize: true, printBackground: true });
  console.log('pdf ok'); await b.close();
})();
