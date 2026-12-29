# A103 - Primeiros passos no n8n. Bloco 302 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. A tela do n8n",2:"2. O primeiro nó",3:"3. O fluxo completo",4:"4. Executar e conferir",5:"5. Seu desafio"}
c(1,302,[("inicio",0.4,"vazio",-0.3)],["Aula cento e três: primeiros passos no n8n, a ferramenta que liga um programa ao outro.","Ele tem uma versão paga na nuvem e outra que você instala. Confira as condições no site oficial.","Todo fluxo nasce aqui, neste quadrado com o sinal de mais.","Tela vazia assusta, eu sei. Mas ela não morde."],[(2,"quadrado",650,214,102,100,"adicionar","Primeiro passo","clique para começar")],[3])
c(2,302,[("vazio",0.2,"gatilhos",-0.2)],["Clico nele, e o n8n pergunta o que inicia o fluxo."])
c(2,302,[("gatilhos",-0.3)],["Isso se chama gatilho. O manual roda quando você clica, ótimo para aprender.","Mais abaixo, há o gatilho de formulário. Guarde esse nome para o desafio."],[(0,"manual",1030,196,326,56,"clicar","Gatilho manual","roda no seu clique"),(1,"formulário",1030,436,326,56,"digitar","Gatilho de formulário","roda ao receber resposta")])
c(2,302,[("gatilhos",4.5,"primeiro",0.4)],["Escolhi o manual, e o primeiro nó apareceu.","Nó é cada passo do fluxo. Diferente do cadarço, este ajuda."],[],[1])
c(3,302,[("fluxo",-0.3)],["Aqui está um fluxo pronto, com três nós ligados.","O segundo prepara os dados de um paciente de teste.","O terceiro grava tudo em uma tabela do próprio n8n."],[(1,"dados",626,228,136,146,"digitar","Edit Fields","prepara os dados"),(2,"grava",874,228,126,126,"salvar","Data table","grava a linha")])
c(3,302,[("campos",-0.4)],["Abrindo o segundo nó, estes são os campos: nome e procedimento.","O paciente se chama Paciente Teste. Os pais não estavam inspirados."],[(0,"campos",524,204,332,196,"tabela","Campos","nome e valor")],[1])
c(4,302,[("antes",-0.3,"rodou",-0.2)],["Clico em executar."])
c(4,302,[("rodou",0.2)],["Tudo verde: os três passos funcionaram, e um item passou por cada um."],[(0,"verde",394,226,608,124,"resultado","Fluxo concluído","cada passo deu certo")])
c(4,302,[("salvar",-0.4)],["No último nó, cada coluna recebe o campo que veio do passo anterior.","E à direita está o resultado: a linha gravada.","Se preferir o Google Planilhas, a ideia é a mesma, mas você precisa conectar a sua conta."],[(0,"coluna",528,374,330,80,"link","Ligação dos campos","coluna recebe o dado"),(1,"resultado",876,120,462,74,"resultado","Linha gravada","saída deste nó")])
c(4,302,[("historico",-0.4)],["Na aba de execuções fica o histórico, com data e resultado de cada vez que rodou.","Deu erro? É aqui que se descobre quem foi, sem reunião."],[(0,"histórico",56,140,238,110,"calculo","Histórico","data e resultado")],[1])
c(4,302,[("tabela",-0.2)],["E esta é a tabela, com a linha nova."],[(0,"linha",56,88,532,34,"tabela","Linha nova","prova do teste")])
c(5,302,[("fim",0.2)],["Sua vez: monte este fluxo e rode três vezes, mudando os valores.","Use só dados de teste. Dados reais, apenas depois que tudo estiver conferido.","Para ir além, troque o gatilho manual pelo formulário e envie uma resposta.","Se travar, respire: até o café precisa de um gatilho.","Na próxima aula: Make e Zapier, e quando usar cada um. Até lá!"],l=[3])
json.dump({"padrao":"1.0","plataforma":"n8n","tema":"A103_primeiros_passos","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
