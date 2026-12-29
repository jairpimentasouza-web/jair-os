const {gravar,ids}=require('./lib');
gravar(301,async X=>{const{p,esp}=X;await p.goto('http://127.0.0.1:5699/workflow/'+ids.a156);await esp(6);
 if(await p.locator('[data-test-id=chat-input]').isVisible())await p.locator('[data-test-id=workflow-chat-button]').click();await esp(1);await p.keyboard.press('1');await esp(1.5)},
async X=>{const{p,esp}=X;const fecha=async()=>{await p.keyboard.press('Escape');await esp(1.5)};
 const botao=async t=>{await X.clicar(p.locator('[data-test-id=canvas-chat] button',{hasText:t}).last());X.parar=false;await esp(1);console.log(t,await X.livre());await esp(2)};
 await X.marca('inicio');await esp(8);await X.marca('mapa');
 await X.duplo(X.no('AI Agent'));await esp(2);await X.marca('agente');await esp(6);await fecha();
 await X.duplo(X.no('Aprovacao humana'));await esp(2);await X.marca('revisao');await esp(5);await fecha();
 await X.abrirChat(190);await p.keyboard.press('Escape');await esp(1);await X.marca('chat');
 await X.pedir('Quanto custa a troca de óleo e a bateria?','preco');await esp(4);
 await X.pedir('Registre a troca de óleo para o cliente C-014.','aprovar',true);await esp(4);
 await botao('Aprovar');await X.marca('aprovado');await esp(4);
 await X.pedir('Registre o alinhamento para o cliente C-020.','negar',true);await esp(3);
 await botao('Negar');await X.marca('negado');await esp(4);
 await p.goto(`http://127.0.0.1:5699/projects/${ids.proj}/datatables/${ids.pedidos}`);await esp(5);await X.marca('tabela');await esp(5);await X.marca('fim');
});
