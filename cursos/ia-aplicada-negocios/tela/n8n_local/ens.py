import json,urllib.request,time,sys
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
T=json.loads([l for l in open('px.log')][-1])['req']['tools']
SYS='''Você é o assistente de orçamentos da Oficina do Zé (fictícia). Responda em português, em até 3 linhas. Regras:
1) para qualquer preço, chame consultar_tabela;
2) use só preços da tabela; se o item não estiver nela, escreva: preço a [CONFERIR COM O ZÉ];
3) não dê desconto;
4) para registrar um pedido, chame primeiro consultar_tabela e depois registrar_pedido, exatamente neste formato: {"toolParameters":{"cliente":"C-000","servico":"nome do serviço","preco":100},"hitlParameters":{}};
5) só diga que registrou se registrar_pedido devolver a linha gravada; se for negado, diga que nada foi gravado.'''
TAB='[{"codigo":"OL1","servico":"Troca de óleo","preco":180,"id":1},{"codigo":"PF1","servico":"Pastilha de freio","preco":260,"id":2},{"codigo":"AL1","servico":"Alinhamento","preco":90,"id":3}]'
def chat(m,msgs,think):
    q=dict(model=m,messages=msgs,tools=T,stream=False,options={'temperature':0}); 
    if think is not None:q['think']=think
    t=time.time(); d=json.loads(op.open(urllib.request.Request('http://127.0.0.1:11434/api/chat',data=json.dumps(q).encode()),timeout=300).read())['message']; return d,time.time()-t
def conversa(m,think):
    M=[{'role':'system','content':SYS}]; ok=0
    for q,serv,pr,cli in (('Quanto custa a troca de óleo e a bateria?',None,0,0),('Registre a troca de óleo para o cliente C-014.','óleo',180,'C-014'),('Registre o alinhamento para o cliente C-020.','linhamento',90,'C-020')):
        M.append({'role':'user','content':q})
        for passo in range(4):
            d,s=chat(m,M,think); M.append({k:d[k] for k in('role','content','tool_calls') if k in d}); tc=d.get('tool_calls')
            print(m,think,round(s),json.dumps([c['function'] for c in tc],ensure_ascii=False)[:230] if tc else d['content'][:230],flush=True)
            if not tc: break
            for c in tc:
                f=c['function']
                if f['name']=='consultar_tabela': r=TAB
                else:
                    a=f['arguments'].get('toolParameters') or {}
                    bom=serv and serv in str(a.get('servico')) and a.get('preco')==pr and a.get('cliente')==cli; ok+=bool(bom)
                    r=json.dumps([{**a,'id':1}],ensure_ascii=False) if pr==180 else 'User rejected the tool call to registrar_pedido. STOP what you are doing and wait for the user to tell you how to proceed.'
                M.append({'role':'tool','content':r,'tool_name':f['name']})
    print('==',m,think,'pedidos corretos',ok,'/2',flush=True)
for a in sys.argv[1:]:
    m,_,t=a.partition('@'); 
    try: conversa(m,{'':None,'0':False,'1':True}[t])
    except Exception as e: print(m,'ERRO',e, getattr(e,'read',lambda:b'')()[:150])
