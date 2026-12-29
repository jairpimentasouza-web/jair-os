const {gravar,ids}=require('./lib');
gravar(302,async X=>{const{p,esp}=X;await p.goto('http://127.0.0.1:5699/workflow/new');await esp(5)},
async X=>{const{p,esp}=X;const fecha=async()=>{await p.keyboard.press('Escape');await esp(1.5)};
 await X.marca('inicio');await esp(6);await X.marca('vazio');
 await X.clicar(p.locator('[data-test-id=canvas-plus-button]').first());await esp(2);await X.marca('gatilhos');await esp(5);
 await X.clicar(p.locator('[data-test-id=node-creator-node-item],[data-test-id=item-iterator-item]',{hasText:/Trigger manually/i}).first());await esp(3);await X.marca('primeiro');await esp(4);
 await p.goto('http://127.0.0.1:5699/workflow/'+ids.a103);await esp(5);await p.keyboard.press('1');await esp(1.5);await X.marca('fluxo');await esp(6);
 await X.duplo(X.no('Dados do paciente'));await esp(.6);await p.mouse.move(1200,440,{steps:12});await esp(2);await X.marca('campos');await esp(5);await fecha();
 await X.marca('antes');const ant=(await X.estado()).id;await X.clicar(p.locator('[data-test-id=execute-workflow-button]').first());console.log('exec',await X.livre(ant));await esp(2);await X.marca('rodou');await esp(6);
 await X.duplo(X.no('Salvar na tabela'));await esp(2.5);await X.marca('salvar');await esp(6);await fecha();
 await X.clicar(p.getByText('Executions',{exact:true}).first());await esp(4);await X.marca('historico');await esp(6);
 await p.goto(`http://127.0.0.1:5699/projects/${ids.proj}/datatables/${ids.agenda}`);await esp(5);await X.marca('tabela');await esp(5);await X.marca('fim');
});
