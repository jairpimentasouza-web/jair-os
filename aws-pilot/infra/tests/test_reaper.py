"""Testa o REAPER (00-bootstrap.yaml) com clientes AWS simulados: ordem borda -> ALB -> stack,
teto de idade, tag invalida, encerramento sob demanda e que nada fora do piloto e tocado."""
import datetime as D, pathlib, re, sys, textwrap, types, unittest
from unittest import mock
TPL=(pathlib.Path(__file__).resolve().parents[1]/'cloudformation'/'00-bootstrap.yaml').read_text()
CODIGO=textwrap.dedent(re.search(r'ZipFile: \|\n(.*?)\n\n  ReaperSchedule',TPL,re.S).group(1))
agora=D.datetime.now(D.timezone.utc)
def stack(n,exp_h,idade_h=1,pilot=True,run='t1'):
    tags=[{'Key':'jairos:expires-at','Value':(agora+D.timedelta(hours=exp_h)).strftime('%Y-%m-%dT%H:%M:%SZ')},{'Key':'jairos:run-id','Value':run}]
    if pilot: tags.append({'Key':'jairos:pilot','Value':'aws-homolog'})
    return {'StackName':n,'StackStatus':'CREATE_COMPLETE','CreationTime':agora-D.timedelta(hours=idade_h),'Tags':tags}
class Pag:
    def __init__(s,k,v):s.k,s.v=k,v
    def paginate(s):return [{s.k:s.v()}]
class Mundo:
    def __init__(s,stacks,albs):
        s.stacks=stacks; s.albs=albs; s.deletados=[]; s.albs_apagados=[]
        cf=mock.Mock(); cf.get_paginator=lambda n:Pag('Stacks',lambda:list(s.stacks))
        cf.delete_stack=lambda StackName,RoleARN:s.deletados.append(StackName)
        elb=mock.Mock()
        def pag(n):
            return Pag('LoadBalancers',lambda:[{'LoadBalancerArn':a} for a in s.albs]) if n=='describe_load_balancers' else Pag('TargetGroups',lambda:[])
        elb.get_paginator=pag
        elb.describe_tags=lambda ResourceArns:{'TagDescriptions':[{'ResourceArn':a,'Tags':[{'Key':'elbv2.k8s.aws/cluster','Value':s.albs[a]}]} for a in ResourceArns]}
        def dlb(LoadBalancerArn): s.albs_apagados.append(LoadBalancerArn); s.albs.pop(LoadBalancerArn)
        elb.delete_load_balancer=dlb
        ec2=mock.Mock(); ec2.describe_security_groups=lambda Filters:{'SecurityGroups':[]}
        s.clients={'cloudformation':cf,'elbv2':elb,'ec2':ec2,'ssm':mock.Mock()}
def carregar(m):
    boto3=types.ModuleType('boto3'); boto3.client=lambda n:m.clients[n]; sys.modules['boto3']=boto3
    import os; os.environ.update(CFN_ROLE='arn:role',MAX_AGE_H='8')
    ns={}; exec(CODIGO,ns); return ns['handler']
class T(unittest.TestCase):
    def test_ordem_borda_alb_stack(self):
        m=Mundo([stack('jairos-pilot-t1',-1),stack('jairos-pilot-t1-edge',-1),stack('outra-stack',-5,pilot=False),stack('jairos-pilot-t2',+3,run='t2')],
                {'arn:alb1':'jairos-pilot-t1','arn:alheio':'cluster-de-outro'})
        h=carregar(m)
        h({},None); self.assertEqual(m.deletados,['jairos-pilot-t1-edge'])          # 1a: so a borda
        m.stacks=[x for x in m.stacks if x['StackName']!='jairos-pilot-t1-edge']
        h({},None); self.assertEqual(m.albs_apagados,['arn:alb1']); self.assertEqual(m.deletados,['jairos-pilot-t1-edge'])  # 2a: ALB, espera
        h({},None); self.assertEqual(m.deletados,['jairos-pilot-t1-edge','jairos-pilot-t1'])  # 3a: stack principal
        self.assertIn('arn:alheio',m.albs); self.assertNotIn('outra-stack',m.deletados); self.assertNotIn('jairos-pilot-t2',m.deletados)
    def test_teto_de_idade_e_tag_invalida(self):
        s1=stack('jairos-pilot-a1',+100,idade_h=9); s2=stack('jairos-pilot-a2',+1); s2['Tags'][0]['Value']='lixo'
        m=Mundo([s1,s2],{}); carregar(m)({},None); self.assertEqual(sorted(m.deletados),['jairos-pilot-a1','jairos-pilot-a2'])
    def test_forcar_run(self):
        m=Mundo([stack('jairos-pilot-t3',+3,run='t3'),stack('jairos-pilot-t4',+3,run='t4')],{})
        carregar(m)({'forcar_run_id':'t3'},None); self.assertEqual(m.deletados,['jairos-pilot-t3'])
if __name__=='__main__':
    unittest.main()
