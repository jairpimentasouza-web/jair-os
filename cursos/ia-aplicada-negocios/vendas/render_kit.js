const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch();
  for (const [f,w,h] of [['capa_1280',1280,720],['capa_1080',1080,1080]]) { const p = await b.newPage({viewport:{width:w,height:h}}); await p.goto('file://'+path.resolve(f+'.html')); await p.waitForTimeout(200); await p.screenshot({path:f+'.png'}); }
  const p = await b.newPage(); await p.goto('file://'+path.resolve('certificado.html')); await p.pdf({path:'certificado_modelo.pdf', format:'A4', landscape:true, printBackground:true});
  await p.setViewportSize({width:1123,height:794}); await p.screenshot({path:'/tmp/claude-0/cert_preview.png'}); await b.close(); })();
