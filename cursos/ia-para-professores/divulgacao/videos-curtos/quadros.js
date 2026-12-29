// node quadros.js linha.json pasta: desenha os quadros do vídeo em pé
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const T=JSON.parse(fs.readFileSync(process.argv[2])),S=process.argv[3],N=Math.round(T.dur*30),K=4,b=await chromium.launch();
await Promise.all([...Array(K).keys()].map(async k=>{const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e.message);process.exit(1)});await p.goto('file://'+__dirname+'/palco.html');await p.evaluate(t=>prepara(t),T);
for(let i=k;i<N;i+=K){await p.evaluate(t=>quadro(t),i/30);await p.screenshot({path:`${S}/q${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:93})}}));await b.close()})()
