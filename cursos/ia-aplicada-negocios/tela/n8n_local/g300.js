const {gravar,ids}=require('./lib');
gravar(300,async X=>{const{p,esp}=X;await p.goto('http://127.0.0.1:5699/workflow/'+ids.a140);await esp(6);
 if(await p.locator('[data-test-id=chat-input]').isVisible())await p.locator('[data-test-id=workflow-chat-button]').click();await esp(1);await p.keyboard.press('1');await esp(1.5)},
async X=>{const{p,esp}=X;const fecha=async()=>{await p.keyboard.press('Escape');await esp(1.5)};
 await X.marca('inicio');await esp(8);await X.marca('mapa');
 await X.duplo(X.no('Documentos'));await esp(2);await X.marca('docs');await esp(5);await fecha();
 await X.duplo(X.no('Guardar trechos'));await esp(2);await X.marca('guardar');await esp(5);await fecha();
 await X.marca('antes');const ant=(await X.estado()).id;await X.clicar(p.locator('[data-test-id=execute-workflow-button]').first());console.log('exec',await X.livre(ant));await esp(2);await X.marca('rodou');await esp(6);
 await X.duplo(X.no('Base do condominio'));await esp(2);await X.marca('base');await esp(5);await fecha();
 await X.abrirChat(190);await p.keyboard.press('Escape');await esp(1);await X.marca('chat');
 await X.pedir('Até que horas posso usar o salão?','salao');await esp(3);
 await X.pedir('Quanto custa a vaga de garagem extra?','vaga');await esp(5);await X.marca('fim');
});
