const {chromium}=require('playwright');const fs=require('fs');const {spawn}=require('child_process');
const ids=JSON.parse(fs.readFileSync('ids.json'));
exports.ids=ids;
exports.gravar=async(n,preparo,roteiro)=>{
 const D=':'+(90+n%10);const xv=spawn('Xvfb',[D,'-screen','0','1920x748x24']);await new Promise(r=>setTimeout(r,1500));
 const env={...process.env,DISPLAY:D};
 const perf=`${__dirname}/perf${n}`;fs.rmSync(perf,{recursive:true,force:true});fs.mkdirSync(perf+'/Default',{recursive:true});fs.writeFileSync(perf+'/Default/Preferences',JSON.stringify({credentials_enable_service:false,profile:{password_manager_enabled:false,password_manager_leak_detection:false}}));
 const c=await chromium.launchPersistentContext(perf,{headless:false,env,viewport:null,locale:'pt-BR',args:['--no-proxy-server','--kiosk','--disable-save-password-bubble','--window-position=0,0','--window-size=1536,599','--force-device-scale-factor=1.25','--hide-scrollbars'],ignoreDefaultArgs:['--enable-automation']});const b=c;
 const st=JSON.parse(fs.readFileSync('st.json'));await c.addCookies(st.cookies);
 await c.addInitScript(()=>{const f=()=>{if(document.getElementById('curs')||!document.body)return;const d=document.createElement('div');d.id='curs';d.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:-40px;top:-40px;width:26px;height:26px';d.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24"><path d="M3 2l7 19 3-8 8-3z" fill="#d9552b" stroke="#fff" stroke-width="1.6"/></svg>';document.body.appendChild(d);addEventListener('mousemove',e=>{d.style.left=e.clientX-3+'px';d.style.top=e.clientY-2+'px'},true)};setInterval(f,300)});
 const p=c.pages()[0]||await c.newPage();const esp=s=>p.waitForTimeout(s*1000);let pos=[760,300];
 const X={p,esp,c,ids};
 X.mover=async(x,y)=>{const [a,b0]=pos,k=28;for(let i=1;i<=k;i++){const e=i/k,s=e*e*(3-2*e);await p.mouse.move(a+(x-a)*s,b0+(y-b0)*s);await p.waitForTimeout(16)}pos=[x,y]};
 X.ir=async l=>{const q=await l.boundingBox();await X.mover(q.x+q.width/2,q.y+q.height/2)};
 X.clicar=async l=>{await X.ir(l);await esp(.25);await p.mouse.click(...pos)};
 X.duplo=async l=>{await X.ir(l);await esp(.25);await p.mouse.dblclick(...pos)};
 X.no=t=>p.locator(`[data-test-id=canvas-node][data-node-name="${t}"]`).first();
 X.abrirChat=async alt=>{const i=p.locator('[data-test-id=chat-input]');if(!await i.isVisible())await p.locator('[data-test-id=workflow-chat-button]').click();await esp(1.2);
   const y=(await p.locator('[data-test-id=chat-header]').boundingBox()).y;await p.mouse.move(700,y);await p.mouse.down();await p.mouse.move(700,(y+alt)/2,{steps:5});await p.mouse.move(700,alt,{steps:8});await p.mouse.up();await esp(1)};
 // estado real da ultima execucao do fluxo, pelo proprio n8n
 X.estado=()=>p.evaluate(async()=>{const id=location.pathname.split('/')[2];const r=await fetch('/rest/executions?limit=1&filter='+encodeURIComponent(JSON.stringify({workflowId:id})),{headers:{'browser-id':localStorage.getItem('n8n-browserId')||''}});const j=await r.json();const e=(j.data?.results||[])[0]||{};return {id:+(e.id||0),s:e.status}});
 X.livre=async(antes)=>{for(let k=0;k<900;k++){await esp(1);const e=await X.estado();if(antes!==undefined&&e.id<=antes)continue;if(e.s==='success'||e.s==='error')return e.s;if(e.s==='waiting'&&X.parar)return e.s}return 'demorou'};
 const marcas=[];let t0;
 X.marca=async nome=>{marcas.push({nome,t:(Date.now()-t0)/1000});require('child_process').spawnSync('ffmpeg',['-y','-loglevel','error','-f','x11grab','-draw_mouse','0','-video_size','1920x748','-i',D,'-frames:v','1',`videos/m${n}_${nome}.png`]);await esp(.6)};
 X.pedir=async(t,nome,parar)=>{X.parar=parar;const i=p.locator('[data-test-id=chat-input]');await X.clicar(i);await i.pressSequentially(t,{delay:55});await esp(.8);await X.marca(nome+'_pedido');const ant=(await X.estado()).id;await i.press('Enter');console.log(nome,await X.livre(ant));await esp(1.5);await X.marca(nome)};
 await p.goto('http://127.0.0.1:5699/signin');await p.fill('input[type=email],input[name=emailOrLdapLoginId]','aula@exemplo.com');await p.fill('input[type=password]',fs.readFileSync('.n8npw','utf8').trim());await p.keyboard.press('Enter');await esp(5);
 await preparo(X);
 const mp4=`${__dirname}/videos/bloco${n}.mp4`;
 const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','x11grab','-draw_mouse','0','-framerate','30','-video_size','1920x748','-i',D,'-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p',mp4],{stdio:['pipe','inherit','inherit']});
 await esp(1.5);await p.evaluate(()=>{const d=document.createElement('div');d.id='mg';d.style.cssText='position:fixed;inset:0;background:#f0f;z-index:2147483646';document.body.appendChild(d)});t0=Date.now();await esp(1);await p.evaluate(()=>document.getElementById('mg').remove());await esp(.7);
 try{await roteiro(X)}catch(e){console.log('ERRO',e.message.slice(0,400));await p.screenshot({path:`videos/m${n}_erro.png`})}
 await esp(4);ff.stdin.write('q');await new Promise(r=>ff.on('close',r));
 fs.writeFileSync(`videos/bloco${n}.json`,JSON.stringify({video:mp4,marcas,sync:0}));console.log(n,marcas.map(m=>m.nome+':'+m.t.toFixed(1)).join(' '));await b.close();xv.kill();
};
