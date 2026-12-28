# A138 - Busca por significado. Bloco 196 (Claude anonimo). Tutor de Tela v1.0.
import json, sys
C=[]
def c(t,b,v,f,h=(),l=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h],"l":list(l)})
BLOCOS={1:"1. Palavras diferentes",2:"2. Achou pelo sentido",3:"3. Não encontrei",4:"4. O mapa",5:"5. Seu desafio"}
c(1,196,[("inicio",0.4,"caminhao_pedido",-0.5)],["Aula cento e trinta e oito: busca por significado. O morador nunca pergunta com as palavras do regimento.","Colo dois artigos fictícios. Eles falam de mudanças. A pergunta fala de caminhão.","Uma busca por palavra exata ia procurar caminhão até amanhã."],l=[2])
c(2,196,[("caminhao",-0.6)],["A resposta ligou caminhão no domingo ao artigo das mudanças, e citou o número dele."],[(0,"artigo",276,231,738,46,"link","Artigo 12","mudanças de segunda a sábado")])
c(2,196,[("cachorro_pedido",-6.5,"cachorro_pedido",-0.5)],["Outra: o artigo fala em animais, e eu pergunto do cachorro."])
c(2,196,[("cachorro",-0.6)],["O cachorro da pergunta é o animal do regimento.","Nadar é entrar na piscina. Resposta: não, pelo artigo vinte.","O cachorro discorda, mas ele não votou na assembleia."],[(0,"cachorro",632,107,442,20,"enviar","A pergunta","outras palavras"),(1,"artigo",276,187,430,22,"link","Artigo 20","mesmo sentido")],[2])
c(3,196,[("multa_pedido",-8.0,"multa_pedido",-0.5)],["Agora pergunto algo que não está nos trechos."])
c(3,196,[("multa",-0.6)],["Ela diz que os trechos não informam a multa. Essa é a resposta que a gente quer.","Isso acontece porque o pedido limitou a resposta aos trechos. Sem essa regra, ela pode completar sozinha.","Admitir que não sabe: um talento raro, até entre humanos."],[(0,"trechos",276,215,678,22,"resultado","Não informa","e não inventa"),(1,"limitou",526,135,548,22,"configurar","A regra","só com os trechos")],[2])
c(4,196,[("mapa_pedido",-8.0,"mapa_pedido",-0.5)],["E como o computador sabe que dois textos se parecem?"])
c(4,196,[("mapa",-0.6)],["Imagine um mapa: cão mora perto de cachorro e longe de multa.","A pergunta também ganha um endereço, e a busca traz os vizinhos mais próximos.","Só que vizinho próximo nem sempre resolve. Às vezes só pede açúcar."],[(0,"mapa",270,187,716,42,"ponto","Textos vizinhos","sentidos parecidos"),(1,"busca",276,231,756,45,"buscar","A busca","traz os mais próximos")],[2])
c(5,196,[("mapa_fim",-0.6)],["Aqui os trechos foram colados à mão. Em uma base de verdade, um banco vetorial faz essa procura.","Sua vez: escreva cinco perguntas com palavras diferentes das do seu documento e teste.","Se der, peça as perguntas à sua tia. Ninguém pergunta com mais criatividade.","Na próxima aula: ferramentas que respondem com os seus arquivos. Até lá!"],l=[2])
json.dump({"padrao":"1.0","plataforma":"Claude","tema":"A138_busca_por_significado","blocos":BLOCOS,"cenas":C},sys.stdout,ensure_ascii=False)
