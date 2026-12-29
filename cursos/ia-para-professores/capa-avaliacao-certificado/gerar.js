// Gera a capa, o banner e o certificado. Uso: node gerar.js
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const f='file://'+__dirname+'/pecas.html';
let p=await b.newPage({viewport:{width:1960,height:1400}});await p.goto(f);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
await p.locator('#capa').screenshot({path:'capa-do-produto-1080x1080.png'});await p.locator('#banner').screenshot({path:'banner-1920x640.png'});
p=await b.newPage({viewport:{width:1960,height:1400},deviceScaleFactor:2});await p.goto(f);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
await p.locator('#cv').screenshot({path:'certificado-fundo-em-pe-2480x3508.png'});await p.locator('#ch').screenshot({path:'certificado-fundo-deitado-3508x2480.png'});
await p.evaluate(()=>document.querySelectorAll('.c').forEach(c=>c.classList.add('ex')));
await p.locator('#cv').screenshot({path:'certificado-exemplo-em-pe.png'});await p.locator('#ch').screenshot({path:'certificado-exemplo-deitado.png'});await b.close()})()
