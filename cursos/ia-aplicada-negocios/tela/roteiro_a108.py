# A108 - Classificar com IA no fluxo. Bloco 193 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. O fluxo que lê",2:"2. Uma palavra só",3:"3. O caso difícil",4:"4. Resposta inesperada",5:"5. Seu desafio"}
c(1,193,[("inicio",0.4,"orcamento_pedido",-0.5)],["Aula cento e oito: classificar. Até aqui, o fluxo só copiava dados. Agora ele também lê.","O pedido dá uma lista fechada de categorias e manda responder só com a palavra.","Se deixar solto, ele responde com poema. E poema não entra em condição de fluxo."],l=[2])
c(2,193,[("orcamento",-0.6)],["Quanto custa um clareamento? A resposta é orçamento, e mais nada.","É essa palavra que o fluxo usa para escolher o caminho."],[(0,"custa",566,149,496,24,"enviar","A mensagem","sem nome nem telefone"),(1,"palavra",276,233,130,20,"resultado","A categoria","uma palavra só")])
c(2,193,[("reclamacao_pedido",-6.0,"reclamacao_pedido",-0.5)],["Agora, um cliente bem menos contente."])
c(2,193,[("reclamacao",-0.6)],["Reclamação. Aqui o fluxo avisa a gerente na hora, sem resposta automática.","Quem esperou cinquenta minutos não quer conversar com um robô simpático."],[(0,"gerente",276,215,138,20,"atencao","Reclamação","vai para uma pessoa")],[1])
c(3,193,[("dupla_pedido",-7.0,"dupla_pedido",-0.5)],["E se a mensagem tiver dois assuntos?"])
c(3,193,[("dupla",-0.6)],["Remarcar e saber o preço: são dois pedidos em uma frase.","A ferramenta escolheu agendamento. O preço ficou de fora, então quem atende precisa ver a mensagem original.","Cliente é assim: pede um café e já pergunta do bolo."],[(0,"dois",662,107,412,20,"ver","Dois assuntos","agenda e preço"),(1,"agendamento",276,187,156,19,"atencao","Só um caminho","guarde a mensagem original")],[2])
c(4,193,[("fora_pedido",-8.0,"fora_pedido",-0.5)],["Falta o plano para quando vier uma palavra que não está na lista."])
c(4,193,[("fora",-0.6)],["Tente de novo uma vez. Se continuar fora da lista, marque como outro.","E mande para uma pessoa, com registro do caso. Assim, o fluxo não quebra.","Todo sistema precisa da gaveta de coisas que ninguém sabe onde guardar."],[(0,"outro",276,191,730,46,"desfazer","Saída segura","tenta, marca e encaminha")],[2])
c(5,193,[("fora_fim",-0.6)],["Este teste foi no chat. No fluxo, a mensagem entra por uma variável, e uma condição confere a palavra.","Sua vez: escreva vinte mensagens fictícias, quatro de cada categoria, e conte os acertos.","Menos de dezoito acertos? Melhore o pedido. Gritar com a tela não aumenta a nota.","Na próxima aula: resumir e extrair dados. Até lá!"],l=[2])
json.dump({"padrao":"1.0","plataforma":"Claude","tema":"A108_classificar_mensagens","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
