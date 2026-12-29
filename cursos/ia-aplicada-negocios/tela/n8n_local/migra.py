import sqlite3,json,sys
from cria import r,L
db=sqlite3.connect('file:n8nhome/database.sqlite?mode=ro',uri=True) 
old=json.load(open('ids_v2.json')); proj=r('GET','/projects/personal')['data']['id']
cred=r('POST','/credentials',{'name':'Modelo local (Ollama)','type':'ollamaApi','data':{'baseUrl':'http://127.0.0.1:11434'},'projectId':proj})['data']['id']
def tab(nome,cols,rows=None):
    t=r('POST',f'/projects/{proj}/data-tables',{'name':nome,'columns':[{'name':a,'type':b} for a,b in cols]})['data']['id']
    if rows: r('POST',f'/projects/{proj}/data-tables/{t}/insert',{'data':rows,'returnType':'count'})
    return t
precos=tab('Tabela de precos',(('codigo','string'),('servico','string'),('preco','number')),[{'codigo':'OL1','servico':'Troca de óleo','preco':180},{'codigo':'PF1','servico':'Pastilha de freio','preco':260},{'codigo':'AL1','servico':'Alinhamento','preco':90}])
ped=tab('Pedidos aprovados',(('cliente','string'),('servico','string'),('preco','number')))
ag=tab('Agenda de teste',(('Nome','string'),('Procedimento','string')))
ids={'proj':proj,'precos':precos,'pedidos':ped,'agenda':ag}
for k in('a140','a156'):
    nm,n,c,s=db.execute('select name,nodes,connections,settings from workflow_entity where id=?',(old[k],)).fetchone()
    n=n.replace(old['precos'],precos).replace(old['pedidos'],ped); n=json.loads(n)
    for x in n:
        if 'credentials' in x: x['credentials']['ollamaApi']['id']=cred
    ids[k]=r('POST','/workflows',{'name':nm,'nodes':n,'connections':json.loads(c),'settings':{'executionOrder':'v1'},'active':False,'projectId':proj})['data']['id']
import uuid
def nd(name,typ,v,x,y,p): return {'id':str(uuid.uuid4()),'webhookId':str(uuid.uuid4()),'name':name,'type':'n8n-nodes-base.'+typ,'typeVersion':v,'position':[x,y],'parameters':p}
campos={'mode':'manual','assignments':{'assignments':[{'id':str(uuid.uuid4()),'name':a,'type':'string','value':b} for a,b in(('Nome','Paciente teste'),('Procedimento','Limpeza'))]},'options':{}}
ins=lambda:{'resource':'row','operation':'insert','dataTableId':{'__rl':True,'mode':'list','value':ag,'cachedResultName':'Agenda de teste'},'columns':{'mappingMode':'defineBelow','value':{'Nome':'={{ $json.Nome }}','Procedimento':'={{ $json.Procedimento }}'},'matchingColumns':[],'schema':[{'id':k,'displayName':k,'required':False,'defaultMatch':False,'display':True,'type':'string','canBeUsedToMatch':True} for k in('Nome','Procedimento')]},'options':{}}
N=[nd('Iniciar manualmente','manualTrigger',1,0,0,{}),nd('Dados do paciente','set',3.4,260,0,campos),nd('Salvar na tabela','dataTable',1.1,520,0,ins())]
C={'Iniciar manualmente':{'main':[[{'node':'Dados do paciente','type':'main','index':0}]]},'Dados do paciente':{'main':[[{'node':'Salvar na tabela','type':'main','index':0}]]}}
ids['a103']=r('POST','/workflows',{'name':'Meu primeiro fluxo','nodes':N,'connections':C,'settings':{'executionOrder':'v1'},'active':False,'projectId':proj})['data']['id']
json.dump(ids,open('ids.json','w')); print(ids)
