"""Conteúdo dos 3 modelos de formulário (exemplo e versão limpa). Uso: python modelos.py > modelos.json"""
import json,sys,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','provas'))
from questoes import Q,confere
confere()
POR={q[2]:q for q in Q}
def mc(e,pts,dica=None):
    q=POR[e];return dict(tipo='Múltipla escolha',t=e,op=[q[3],*q[4:7]],certas=[q[3]],pts=pts,dica=dica)
COD=dict(tipo='Resposta curta',t='Código do aluno (nunca o nome)',obrig=1)
LIMPA=lambda n,pts,d:[dict(tipo='Múltipla escolha',t=f'Escreva aqui a pergunta {i}',op=['Troque pela resposta CERTA','Troque pela errada 1','Troque pela errada 2','Troque pela errada 3'],certas=['Troque pela resposta CERTA'],pts=pts,dica='Troque por uma pergunta curta que ajude, sem dar a resposta.' if d else None) for i in range(1,n+1)]
S=dict(tipo='Múltipla escolha',t='A água do varal vira vapor e a roupa seca. Como se chama essa mudança?',op=['Evaporação','Condensação','Fusão','Solidificação'],certas=['Evaporação'],pts=1,dica='A água saiu do líquido e foi para o ar. Qual nome fala de vapor?')
C=dict(tipo='Caixas de seleção',t='Marque as DUAS situações em que a água passa de líquida para sólida.',op=['A forma de gelo fica no congelador','A poça congela em uma noite muito fria','O gelo derrete no copo','O espelho do banheiro embaça'],certas=['A forma de gelo fica no congelador','A poça congela em uma noite muito fria'],pts=1,dica='Procure as cenas em que aparece gelo no fim.')
E=dict(tipo='Resposta curta',t='Como se chama a passagem do gelo para a água líquida? Escreva uma palavra.',aceitas=['Fusão','fusao','Derretimento'],pts=1,dica='Tem a ver com derreter. O nome começa com F.')
M=[
dict(id='prova-exemplo',titulo='Modelo 1 - Prova (exemplo): área e perímetro',desc='Use o seu código, nunca o nome. Marque uma resposta em cada questão.',ver=0,q=[COD]+[mc(e,2) for e in ('Qual é a área de um retângulo de 6 cm por 4 cm?','Qual é o perímetro de um quadrado de lado 5 cm?','Um quadrado tem perímetro de 36 cm. Qual é a área dele?','Qual é a área de um triângulo com base de 10 cm e altura de 6 cm?','Um terreno de 12 m por 8 m vai ser cercado, com um portão de 2 m. Quantos metros de cerca são necessários?')]),
dict(id='prova-limpa',titulo='Modelo 1 - Prova (versão limpa)',desc='Use o seu código, nunca o nome. Marque uma resposta em cada questão.',ver=0,q=[COD]+LIMPA(5,2,0)),
dict(id='exercicio-exemplo',ver=2,titulo='Modelo 2 - Exercício para estudar (exemplo): frações',desc='Errou? Leia a dica, pense e tente de novo. Aqui, errar faz parte.',ver=1,q=[
 mc('Quanto é 1/5 + 3/5?',1,'As partes têm o mesmo tamanho: quintos. Quantos quintos são ao todo?'),mc('Quanto é 2/3 de 12?',1,'Quanto é 1/3 de 12? Depois, pegue duas dessas partes.'),mc('Qual fração é igual a 1/2?',1,'Em qual delas o número de cima é a metade do de baixo?'),mc('Quanto é 1/2 + 1/3?',1,'Que tamanho de pedaço serve para os dois? Pense em sextos.'),mc('Uma garrafa tem 3/4 de litro de suco. Quantos copos de 1/8 de litro ela enche?',1,'Quantos oitavos cabem em 1/4? E em 3/4?')]),
dict(id='exercicio-limpo',ver=2,titulo='Modelo 2 - Exercício para estudar (versão limpa)',desc='Errou? Leia a dica, pense e tente de novo. Aqui, errar faz parte.',ver=1,q=LIMPA(5,1,1)),
dict(id='saida-exemplo',titulo='Modelo 3 - Saída da aula (exemplo): mudanças da água',desc='Três perguntas, cinco minutos. É para eu saber o que retomar.',ver=1,q=[S,C,E]),
dict(id='saida-limpa',titulo='Modelo 3 - Saída da aula (versão limpa)',desc='Três perguntas, cinco minutos. É para eu saber o que retomar.',ver=1,q=[
 LIMPA(1,1,1)[0],dict(tipo='Caixas de seleção',t='Escreva aqui a pergunta 2. Marque as DUAS certas.',op=['Troque pela CERTA 1','Troque pela CERTA 2','Troque pela errada 1','Troque pela errada 2'],certas=['Troque pela CERTA 1','Troque pela CERTA 2'],pts=1,dica='Troque por uma pergunta curta que ajude, sem dar a resposta.'),
 dict(tipo='Resposta curta',t='Escreva aqui a pergunta 3. Peça uma palavra ou um número.',aceitas=['Troque pela resposta certa','Troque por outro jeito de escrever'],pts=1,dica='Troque por uma pergunta curta que ajude, sem dar a resposta.')]),
]
if __name__=='__main__':print(json.dumps(M,ensure_ascii=False))
