// Gera as capas dos módulos (1920x1080). Uso: node gerar.js
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1960,height:1100}});await p.goto('file://'+__dirname+'/capas.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
for(const d of await p.$$('.p')){const i=await d.getAttribute('id');await d.screenshot({path:`${__dirname}/modulo-${i.slice(1)}.png`})}await b.close()})()
