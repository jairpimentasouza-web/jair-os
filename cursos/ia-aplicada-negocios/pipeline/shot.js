const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const man = JSON.parse(fs.readFileSync(process.argv[2]));
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const f of man) { await pg.goto('file://' + path.resolve(f + '.html')); await pg.waitForTimeout(150); await pg.screenshot({ path: f + '.png' }); }
  await b.close();
})();
