const {chromium}=require('playwright');const D=process.argv[2] /* pasta com s1, s2 (originais) e n1, n2 (ajustadas) */;let falhas=0;const ok=(n,c,x='')=>{if(!c)falhas++;console.log(c?'ok   ':'FALHA',n,c?'':x)};
(async()=>{const b=await chromium.launch();
const abre=async f=>{const c=await b.newContext({viewport:{width:900,height:900},permissions:['clipboard-read','clipboard-write']}),p=await c.newPage();p.net=[];p.er=[];p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))p.net.push(r.url())});p.on('pageerror',e=>p.er.push(e.message));p.setDefaultTimeout(5000);await p.goto('file://'+D+'/'+f+'/Sexta-Livre/Sexta-Livre.html');return p};
const v=await abre('s1');await v.click('[data-act=demo]');
const bk=await v.evaluate(()=>{const t=S.turmas[0];S.demo=false;t.textos['0|'+t.alunos[2].id]={t:'Meu texto editado',sig:sigDe(t,t.alunos[2].id,0)};return JSON.stringify(S)});
for(const ed of ['n1','n2']){const p=await abre(ed);
 await p.evaluate(tx=>abrirBackup(tx),bk);await p.waitForTimeout(200);
 const igual=await p.evaluate(tx=>{const o=JSON.parse(tx);return JSON.stringify(S.turmas)===JSON.stringify(o.turmas)&&textoParecer(S.turmas[0],S.turmas[0].alunos[2],0)==='Meu texto editado'},bk);
 ok(ed+' backup antigo abre igual, com texto editado',igual);
 const r=await p.evaluate(()=>{const t=S.turmas[0],ia=Object.keys(TIPOS_IA).map(k=>comandoIA(t,k)),ps=t.alunos.map(a=>parecer(t,a,0));
  const casos=[10,8,7.9,6,5.9].map(n=>{const c=structuredClone(t),a=c.alunos[0];c.avals.forEach(x=>{(c.notas[a.id]||={})[x.id]=n});return [n,parecer(c,a,0)]});
  const m0=S.cfg.media;S.cfg.media=8;const c=structuredClone(t);c.avals.forEach(x=>{(c.notas[c.alunos[0].id]||={})[x.id]=8});const m8=parecer(c,c.alunos[0],0);S.cfg.media=m0;
  return{ia,ps,casos,m8,al:t.alunos.map(a=>[a.id,a.nome,situacao(t,a.id,0).m.v,situacao(t,a.id,0).f.f])}});
 ok(ed+' pedido IA sem nota, falta, contagem ou nome',r.ia.every(x=>!/Situação|abaixo da média|com nota|falta/.test(x)&&!r.al.some(a=>x.includes(a[1].split(' ')[0]))),r.ia[0]);
 ok(ed+' parecer sem afirmação inventada',[...r.ps,...r.casos.map(c=>c[1])].every(x=>!/domínio|ótimo|objetivos|acompanhou/.test(x)));
 if(ed==='n1'){console.log(r.casos.map(c=>c.join(' | ')).join('\n'));console.log('media 8 |',r.m8);console.log(r.ia[2])}
 ok(ed+' média 8 com referência 8 não diz acima',!/acima/.test(r.m8),r.m8);
 await p.evaluate(()=>{ir('textos','pareceres');render()});ok(ed+' aviso nos pareceres',(await p.innerText('#app')).includes('Não cole estes textos em uma IA'));if(ed==='n1')await p.screenshot({path:'n_par.png'});
 await p.click('[data-act=copiar-pareceres]');ok(ed+' copiar todos',(await p.evaluate(()=>navigator.clipboard.readText())).includes('Meu texto editado'));
 await p.evaluate(()=>{ir('textos','mensagens');V.semana=V.semana;render()});
 const sel=async(id,t)=>{await p.selectOption('[data-ch=msg-a]',id);await p.click(`[data-act=msg-tipo][data-v=${t}]`);return (await p.locator('#aviso-msg').count())?await p.innerText('#aviso-msg'):''};
 const info=await p.evaluate(()=>{const t=S.turmas[0],b=bimDe(V.semana);return t.alunos.map(a=>{const s=situacao(t,a.id,b);return[a.id,s.m.v,s.f.f]})});
 let c=true;for(const [id,m,f] of info.slice(0,6)){const n=await sel(id,'nota'),q=await sel(id,'faltas');if(!!n!==(m==null||m>=6)||!!q!==!f)c=false}
 ok(ed+' avisos de nota e falta só quando não combinam',c);
 await sel(info[0][0],'nota');if(ed==='n1')await p.screenshot({path:'n_nota.png'});
 const el=await sel(info[0][0],'elogio');ok(ed+' elogio com lacuna',el.includes('O QUE VOCÊ VIU')&&(await p.inputValue('#tx-msg')).includes('[O QUE VOCÊ VIU]'));if(ed==='n1')await p.screenshot({path:'n_msg.png'});
 await p.fill('#tx-msg','texto trocado');await p.click('[data-act=copiar][data-k=tx-msg]');ok(ed+' copiar leva o texto trocado',await p.evaluate(()=>navigator.clipboard.readText())==='texto trocado');
 ok(ed+' sem WhatsApp',!(await p.content()).match(/wa\.me|WhatsApp/));
 await p.evaluate(()=>{ir('textos','ia');render()});if(ed==='n1')await p.screenshot({path:'n_ia.png'});
 for(const a of ['sexta','notas','textos','ano','ajustes']){await p.locator(`nav [data-act=aba][data-v=${a}], [data-act=aba][data-v=${a}]`).first().click();await p.waitForTimeout(80)}
 await p.evaluate(()=>{V.sec='backup';render()});const bt=await p.innerText('#app');ok(ed+' backup sem sugestão de e-mail',/Não mande por e-mail/.test(bt)&&!/e-mail para você/.test(bt));
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('[data-act=exportar]')]);const fs=require('fs');const n=JSON.parse(fs.readFileSync(await d.path(),'utf8'));ok(ed+' backup baixa e tem a turma',n.turmas.length===1);
 const w=await abre('s2');await w.evaluate(tx=>abrirBackup(tx),JSON.stringify(n));ok(ed+' backup novo abre na versão antiga',await w.evaluate(()=>S.turmas[0].alunos.length===12));
 await p.evaluate(()=>{V.sec=null;render()});ok(ed+' limite de turmas',(await p.locator('[data-act=cadastrar]').count()>0)===(ed==='n2'));
 ok(ed+' sem rede e sem erro',!p.net.length&&!p.er.length,p.net+p.er);}
 await b.close();console.log('FALHAS',falhas)})().catch(e=>{console.log('ERRO',e.message.slice(0,500));process.exit(1)})
