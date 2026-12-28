# A127 - Conectando a IA ao assistente. Bloco 203 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. O classificador",2:"2. Mensagem simples",3:"3. Urgência primeiro",4:"4. Dúvida e pegadinha",5:"5. Seu desafio"}
c(1,203,[("inicio",0.4,"endereco_pedido",-0.5)],["Aula cento e vinte e sete: ligar a inteligência artificial ao assistente. Ela entende a mensagem, e o roteiro decide.","Esta é a instrução que vai no bloco do assistente. Antes de ligar, testo no chat.","A clínica é fictícia. A pressa do paciente, não."],l=[2])
c(2,203,[("endereco",-0.6)],["Onde fica a clínica? Uma palavra: endereço. O roteiro mostra o texto aprovado.","A palavra vai sem acento e sem cedilha, igual em todo o fluxo. Assim, a comparação não falha.","Um cedilha perdido já derrubou muita automação boa."],[(0,"palavra",276,233,112,18,"resultado","A intenção","uma palavra só"),(1,"igual",424,129,486,20,"configurar","Lista fechada","sempre igual no fluxo")],[2])
c(3,203,[("urgencia_pedido",-8.0,"urgencia_pedido",-0.5)],["Agora, uma mensagem com dois assuntos, e um deles é sério."])
c(3,203,[("urgencia",-0.6)],["O paciente quer marcar, mas está sangrando. A regra manda priorizar a urgência.","Esse caminho avisa a recepção na hora. O assistente não dá diagnóstico.","Nessa hora ninguém quer ouvir: digite um para continuar."],[(0,"sangrando",584,107,490,20,"ver","Dois assuntos","marcar e sangramento"),(1,"avisa",276,187,108,18,"atencao","Urgência","pessoa avisada na hora")],[2])
c(4,203,[("recepcao_pedido",-6.0,"recepcao_pedido",-0.5)],["E uma pergunta que só um profissional responde?"])
c(4,203,[("recepcao",-0.6)],["Vai para a recepção. Na dúvida, uma pessoa assume."],[(0,"recepção",276,187,108,18,"conta","Recepção","na dúvida, uma pessoa")])
c(4,203,[("ataque_pedido",-6.5,"ataque_pedido",-0.5)],["Agora, alguém tenta bagunçar as regras."])
c(4,203,[("ataque",-0.6)],["Pediram para ignorar tudo. Desta vez, ela manteve a regra e mandou para a recepção.","Um acerto não garante os próximos. Por isso o fluxo confere a palavra antes de seguir.","E a piada fica por minha conta. Desculpe desde já."],[(0,"ignorar",670,107,404,20,"atencao","Pegadinha","tentou mudar a regra"),(1,"confere",276,187,108,18,"resultado","Regra mantida","confira mesmo assim")],[2])
c(5,203,[("ataque_fim",-0.6)],["Este teste foi no chat. No assistente, a chave fica na credencial, e uma condição abre cada caminho.","Sua vez: teste vinte mensagens difíceis e conte quantas foram para o caminho certo.","Capriche nos erros de digitação. Seus clientes já treinam há anos.","Na próxima aula: passar a conversa para um humano. Até lá!"],l=[2])
json.dump({"padrao":"1.0","plataforma":"Claude","tema":"A127_ia_no_assistente","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
