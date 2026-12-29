import json,urllib.request,http.cookiejar,uuid,sys
B='http://127.0.0.1:5699/rest'
cj=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(cj))
def r(m,p,d=None):
    q=urllib.request.Request(B+p,method=m,data=json.dumps(d).encode() if d is not None else None,headers={'content-type':'application/json','browser-id':'gravacao'})
    try: return json.loads(op.open(q).read() or 'null')
    except urllib.error.HTTPError as e: print(m,p,e.code,e.read()[:400]); raise SystemExit(1)
r('POST','/login',{'emailOrLdapLoginId':'aula@exemplo.com','password':open('.n8npw').read().strip()})
L='@n8n/n8n-nodes-langchain.'
if __name__=='__main__':
    proj=r('GET','/projects/personal')['data']['id']
    cred=r('POST','/credentials',{'name':'Modelo local (Ollama)','type':'ollamaApi','data':{'baseUrl':'http://127.0.0.1:11434'},'projectId':proj})['data']['id']
    def tab(nome,cols,rows):
        t=r('POST',f'/projects/{proj}/data-tables',{'name':nome,'columns':cols})['data']['id']
        if rows: r('POST',f'/projects/{proj}/data-tables/{t}/insert',{'data':rows,'returnType':'count'})
        return t
    precos=tab('Tabela de precos',[{'name':'codigo','type':'string'},{'name':'servico','type':'string'},{'name':'preco','type':'number'}],[{'codigo':'OL1','servico':'Troca de óleo','preco':180},{'codigo':'PF1','servico':'Pastilha de freio','preco':260},{'codigo':'AL1','servico':'Alinhamento','preco':90}])
    ped=tab('Pedidos aprovados',[{'name':'cliente','type':'string'},{'name':'servico','type':'string'},{'name':'preco','type':'number'}],[])
    oc={'ollamaApi':{'id':cred,'name':'Modelo local (Ollama)'}}
    def nd(name,typ,v,x,y,p=None,c=None):
        n={'id':str(uuid.uuid4()),'name':name,'type':typ,'typeVersion':v,'position':[x,y],'parameters':p or {}}
        if c:n['credentials']=c
        if 'chatTrigger' in typ or 'HitlTool' in typ: n['webhookId']=str(uuid.uuid4())
        return n
    def con(*l):
        o={}
        for a,tp,b in l: o.setdefault(a,{}).setdefault(tp,[[]])[0].append({'node':b,'type':tp,'index':0})
        return o
    docs="return [\n {json:{texto:'Regimento, item 12. O salão de festas pode ser usado das 10h às 22h. A reserva custa R$ 180.'}},\n {json:{texto:'Regimento, item 15. Mudanças: segunda a sábado, das 8h às 17h. Domingos e feriados, não.'}},\n {json:{texto:'Regimento, item 20. Obras com barulho: segunda a sexta, das 9h às 17h.'}},\n {json:{texto:'FAQ. A segunda via do boleto é pedida na administração, em horário comercial.'}}\n];"
    mem={'__rl':True,'mode':'list','value':'condominio','cachedResultName':'condominio'}
    emb={'model':'bge-m3:latest'}
    rag=[nd('Alimentar a base','n8n-nodes-base.manualTrigger',1,0,0),
      nd('Documentos','n8n-nodes-base.code',2,220,0,{'jsCode':docs}),
      nd('Guardar trechos',L+'vectorStoreInMemory',1.3,460,0,{'mode':'insert','memoryKey':mem,'clearStore':True}),
      nd('Embeddings 1',L+'embeddingsOllama',1,400,220,emb,oc),
      nd('Carregador',L+'documentDefaultDataLoader',1.1,600,220,{'jsonMode':'expressionData','jsonData':'={{ $json.texto }}','textSplittingMode':'custom','options':{}}),
      nd('Divisor de texto',L+'textSplitterRecursiveCharacterTextSplitter',1,680,400,{'chunkSize':400,'chunkOverlap':40,'options':{}}),
      nd('Pergunta no chat',L+'chatTrigger',1.4,1000,0,{'options':{}}),
      nd('AI Agent',L+'agent',3.1,1240,0,{'promptType':'auto','options':{'systemMessage':'Você atende os moradores de um condomínio fictício. Para toda pergunta, consulte primeiro a ferramenta base_do_condominio. Responda em português, em no máximo 2 frases, só com o que estiver na base, e cite o item (exemplo: Regimento, item 12). Se a resposta não estiver na base, diga exatamente: Não encontrei isso na base. Fale com a administração.'}}),
      nd('Modelo de chat',L+'lmChatOllama',1,1140,220,{'model':'qwen2.5:7b','options':{'temperature':0}},oc),
      nd('Base do condominio',L+'vectorStoreInMemory',1.3,1340,220,{'mode':'retrieve-as-tool','toolName':'base_do_condominio','toolDescription':'Regimento e perguntas frequentes do condomínio: salão, mudanças, obras, boleto.','memoryKey':mem,'topK':2}),
      nd('Embeddings 2',L+'embeddingsOllama',1,1420,400,emb,oc)]
    rc=con(('Alimentar a base','main','Documentos'),('Documentos','main','Guardar trechos'),('Embeddings 1','ai_embedding','Guardar trechos'),('Carregador','ai_document','Guardar trechos'),('Divisor de texto','ai_textSplitter','Carregador'),('Pergunta no chat','main','AI Agent'),('Modelo de chat','ai_languageModel','AI Agent'),('Base do condominio','ai_tool','AI Agent'),('Embeddings 2','ai_embedding','Base do condominio'))
    dt=lambda i,n:{'__rl':True,'mode':'list','value':i,'cachedResultName':n}
    ag=[nd('Pedido no chat',L+'chatTrigger',1.4,0,0,{'options':{'responseMode':'responseNodes'}}),
      nd('AI Agent',L+'agent',3.1,260,0,{'promptType':'auto','options':{'maxIterations':6,'systemMessage':'Você é o assistente de orçamentos da Oficina do Zé (fictícia). Responda em português, curto. Regras: 1) para qualquer preço, consulte a ferramenta consultar_tabela; 2) use só preços da tabela; se o item não estiver nela, escreva [CONFERIR COM O ZÉ]; 3) não dê desconto; 4) só use a ferramenta registrar_pedido quando a pessoa pedir para registrar; 5) se o registro for negado, avise que nada foi gravado.'}}),
      nd('Responder no chat',L+'chat',1.2,640,0,{'operation':'send','message':'={{ $json.output }}','options':{}}),
      nd('Modelo de chat',L+'lmChatOllama',1,60,240,{'model':'qwen2.5:7b','options':{'temperature':0}},oc),
      nd('Simple Memory',L+'memoryBufferWindow',1.3,220,240,{'contextWindowLength':5}),
      nd('consultar_tabela','n8n-nodes-base.dataTableTool',1.1,380,240,{'descriptionType':'manual','toolDescription':'Lista todos os serviços da oficina com código e preço.','resource':'row','operation':'get','dataTableId':dt(precos,'Tabela de precos'),'returnAll':True}),
      nd('Aprovacao humana',L+'chatHitlTool',1.2,560,240,{'message':'=Aprovação do Zé: registrar este pedido?\n{{ JSON.stringify($tool.parameters) }}','responseType':'approval','approvalOptions':{'values':{'approvalType':'double','approveLabel':'Aprovar','disapproveLabel':'Negar'}},'options':{}}),
      nd('registrar_pedido','n8n-nodes-base.dataTableTool',1.1,560,420,{'descriptionType':'manual','toolDescription':'Registra um pedido na tabela de pedidos aprovados.','resource':'row','operation':'insert','dataTableId':dt(ped,'Pedidos aprovados'),'columns':{'mappingMode':'defineBelow','value':{'cliente':"={{ $fromAI('cliente','código do cliente','string') }}",'servico':"={{ $fromAI('servico','nome do serviço','string') }}",'preco':"={{ $fromAI('preco','preço da tabela','number') }}"},'matchingColumns':[],'schema':[{'id':k,'displayName':k,'required':False,'defaultMatch':False,'display':True,'type':ty,'canBeUsedToMatch':True} for k,ty in (('cliente','string'),('servico','string'),('preco','number'))]},'options':{}})]
    ac=con(('Pedido no chat','main','AI Agent'),('AI Agent','main','Responder no chat'),('Modelo de chat','ai_languageModel','AI Agent'),('Simple Memory','ai_memory','AI Agent'),('consultar_tabela','ai_tool','AI Agent'),('Aprovacao humana','ai_tool','AI Agent'),('registrar_pedido','ai_tool','Aprovacao humana'))
    ids={}
    for k,nm,n,c in (('a140','Base de conhecimento do condominio',rag,rc),('a156','Agente de orcamento da oficina',ag,ac)):
        ids[k]=r('POST','/workflows',{'name':nm,'nodes':n,'connections':c,'settings':{'executionOrder':'v1'},'active':False,'projectId':proj})['data']['id']
    ids.update(proj=proj,precos=precos,pedidos=ped); json.dump(ids,open('ids.json','w')); print(ids)
