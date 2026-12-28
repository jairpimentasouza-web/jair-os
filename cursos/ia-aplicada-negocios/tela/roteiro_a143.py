# A143 - Assistente do condominio (entrega). Bloco 205 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. Cinquenta perguntas",2:"2. Resposta com conta",3:"3. O que ele não diz",4:"4. Os tipos de teste",5:"5. Seu desafio"}
c(1,205,[("inicio",0.4,"atraso_pedido",-0.5)],["Aula cento e quarenta e três: a entrega do assistente do condomínio. Ele só responde com os documentos.","Colo uma regra fictícia e pergunto quanto custa atrasar a taxa.","É a pergunta mais feita do condomínio. A segunda é sobre o vizinho do andar de cima."],l=[2])
c(2,205,[("atraso",-0.6)],["Seiscentos e sessenta e seis reais e vinte e cinco centavos: a taxa, a multa e os juros de quinze dias.","Refaça a conta: treze reais de multa, mais três e vinte e cinco de juros. Confere.","E a resposta termina com a fonte, para o morador consultar.","Conta certa e com fonte: o sonho de toda assembleia."],[(0,"taxa",276,231,734,45,"calculo","A conta","taxa, multa e juros"),(2,"fonte",276,289,306,22,"link","Fonte","documento e cláusula")],[3])
c(3,205,[("devedores_pedido",-7.0,"devedores_pedido",-0.5)],["Agora, a pergunta do morador curioso."])
c(3,205,[("devedores",-0.6)],["A regra não diz quem está devendo, e o assistente também não. Essa lista nem deve entrar na base.","Fofoca continua disponível no elevador."],[(0,"devendo",276,225,754,42,"privado","Dado pessoal","fica fora da base")],[1])
c(3,205,[("reforma_pedido",-7.0,"reforma_pedido",-0.5)],["E uma pergunta fora da base?"])
c(3,205,[("reforma",-0.6)],["Ele avisa que a cláusula não trata de reformas. No assistente real, inclua: fale com a administração."],[(0,"reformas",276,185,748,45,"resultado","Fora da base","não inventa")])
c(4,205,[("tipos_pedido",-8.0,"tipos_pedido",-0.5)],["Que tipos de pergunta não podem faltar no teste?"])
c(4,205,[("tipos",-0.6)],["A resposta direta, com conta e fonte.","A pergunta fora da base, que ele precisa admitir que não sabe.","E a premissa falsa: a multa de dez por cento vale desde quando? O certo é corrigir.","Tem gente que pergunta só para ver se você cai. Teste como essa pessoa."],[(0,"direta",286,185,746,42,"calculo","Resposta direta","valor e fonte"),(1,"base",286,235,730,42,"buscar","Fora da base","admite que não sabe"),(2,"falsa",286,313,722,40,"atencao","Premissa falsa","corrige, não aceita")],[3])
c(5,205,[("tipos_fim",-0.6)],["Este teste usou uma regra só, colada no chat. A entrega usa a base completa.","Sua vez: faça cinquenta perguntas. A meta é quarenta e cinco acertos, zero invenção e zero dado pessoal.","Convide a vizinha do terceiro andar para testar. Nada escapa dela.","Na próxima aula: do diagnóstico ao protótipo. Até lá!"],l=[2])
json.dump({"padrao":"1.0","plataforma":"Claude","tema":"A143_assistente_condominio","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
