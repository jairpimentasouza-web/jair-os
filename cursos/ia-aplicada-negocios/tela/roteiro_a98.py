# A98 - Riscos e LGPD no diagnostico. Bloco 190 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. Sem nomes",2:"2. Útil e protegido",3:"3. Riscos e cuidados",4:"4. Hora do advogado",5:"5. Seu desafio"}
c(1,190,[("inicio",0.4,"temas_pedido",-0.5)],["Aula noventa e oito: riscos e proteção de dados. Um bom diagnóstico também mostra o que pode dar errado.","Repare no pedido: nome e telefone já foram trocados por marcadores entre colchetes.","O colchete é o óculos escuro do dado pessoal. Só que esse funciona."],l=[2])
c(2,190,[("temas",-0.6)],["Mesmo sem nomes, a demora aparece duas vezes. O tema principal está claro.","E a falta de retorno por telefone aparece uma vez.","Ou seja: para achar o problema, ninguém precisou saber quem reclamou.","Curiosidade não é base legal."],[(0,"demora",276,231,734,22,"grafico","Demora","duas mensagens"),(1,"telefone",276,253,526,23,"grafico","Falta de retorno","uma mensagem")],[3])
c(3,190,[("riscos_pedido",-8.5,"riscos_pedido",-0.5)],["Agora, os riscos do uso na oficina, cada um com o seu cuidado."])
c(3,190,[("riscos",-0.6)],["Expor dados de clientes: retire ou esconda nome, telefone e placa antes de colar.","Informação errada, como preço ou peça: uma pessoa responsável confere."],[(0,"expor",276,255,780,46,"privado","Dados de clientes","retire antes de colar"),(1,"errada",276,319,806,46,"atencao","Informação errada","uma pessoa confere")])
c(3,190,[("riscos_fim",-0.6)],["E a resposta automática que promete prazo: revise antes de enviar.","Porque quem prometeu foi o robô, mas quem ouve a bronca é o Zé."],[(0,"promete",276,135,768,48,"ver","Promessa indevida","revise antes de enviar")],[1])
c(4,190,[("advogado_pedido",-8.0,"advogado_pedido",-0.5)],["E quando o caso passa do seu limite?"])
c(4,190,[("advogado",-0.6)],["Reclamação formal, pedido de indenização, vazamento de dados ou dúvida sobre contrato: indique um advogado.","Você aponta riscos e boas práticas. Parecer jurídico não é seu papel.","Assistir a série de tribunal não conta como experiência."],[(0,"indique",276,187,728,68,"dica","Indique um advogado","reclamação, vazamento ou contrato")],[2])
c(5,190,[("advogado_fim",-0.6)],["Dados de saúde, religião e biometria pedem cuidado ainda maior, segundo a lei de proteção de dados.","Sua vez: faça uma tabela com um risco e um cuidado para cada ganho rápido, e revise com o dono.","Se a tabela ficar vazia, o primeiro risco é a pressa.","Na próxima aula: escrever o diagnóstico. Até lá!"],l=[2])
json.dump({"padrao":"1.0","plataforma":"Claude","tema":"A98_riscos_e_lgpd","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
