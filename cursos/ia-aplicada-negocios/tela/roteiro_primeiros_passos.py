# Roteiro de edição — Claude · primeiros passos · Padaria Pão do Bairro.
# c(bloco, trechos, falas, destaques): trechos = (marca, desloc) ou (m1, d1, m2, d2); destaques = (fala, palavra, x, y, w, h) em px da gravação 1366x532.
import json, sys
BLOCOS = {1:"1. Conhecendo a tela",2:"2. Primeiro pedido e refinamento",3:"3. Enviando uma planilha",4:"4. Busca na web e fontes",5:"5. Criando um cartaz",6:"6. Planos e desafio"}
C = []
def c(t, b, v, f, h=()): C.append({"t":t,"b":b,"v":[list(x) if len(x)==4 else [x[0],x[1],x[0],x[1]] for x in v],"f":f,"h":[list(x) for x in h]})
MAIS=(332,421,31,31); UP=(339,267,212,31)
c(1,1,[("tela",0.2)],["Olá! Hoje você vai dar os primeiros passos no Claude, na tela de verdade.","O nosso exemplo é a Padaria Pão do Bairro, um negócio fictício.","Aqui estamos no modo anônimo.","As conversas daqui não entram no histórico.","Para sair dele, é este xis, no canto."],
  [(2,"anônimo",16,11,118,31),(4,"xis",1328,11,31,31)])
c(1,1,[("tela",0.3)],["No meio fica a caixa de mensagem. É nela que você escreve o pedido.","O sinal de mais abre as opções de anexo.","O microfone serve para ditar o texto.","Este ícone de ondas liga o modo de voz.","Embaixo, Projeto organiza o trabalho em pastas.","Aqui aparece o modelo que está respondendo.","Ao lado, o modo de permissão, em automático."],
  [(0,"caixa",323,346,720,116),(1,"mais",*MAIS),(2,"microfone",964,421,31,31),(3,"ondas",1003,421,31,31),(4,"Projeto",329,471,92,31),(5,"modelo",777,471,153,31),(6,"permissão",933,471,106,31)])
c(1,1,[("menu",-1.6,"menu",0.2)],["Clicando no mais, surge um menu.","Fazer upload envia um arquivo do computador.","Drive e artefatos puxa materiais já salvos.","Plugins adiciona recursos extras.","E Pesquisa faz uma busca mais aprofundada."],
  [(1,"upload",*UP),(2,"Drive",339,298,212,31),(3,"Plugins",339,339,212,31),(4,"Pesquisa",339,380,212,31)])
c(1,1,[("modelos",-1.6,"modelos",0.2)],["No nome do modelo, dá para trocar quem responde.","O Sonnet, marcado aqui, é o mais eficiente para tarefas simples.","O Opus é indicado para trabalhos mais complexos.","O Haiku é o mais rápido.","E o Fable pede créditos de uso."],
  [(1,"Sonnet",480,221,444,51),(2,"Opus",480,170,444,51),(3,"Haiku",480,272,444,51),(4,"Fable",480,120,444,51)])
c(1,1,[("enviar",-2.6,"enviar",0.2)],["Quando você escreve, aparece o botão de enviar, uma seta.","É só clicar nele, ou apertar Enter."],[(0,"seta",1003,421,31,31)])
c(2,2,[("inicio",0.5,"pedido",0.2)],["Vamos ao primeiro pedido.","Peço uma mensagem de WhatsApp para os clientes da padaria.","No sábado tem pão de queijo em dobro, das oito às onze.","Repare: eu digo para quem é, o que avisar e o horário."])
c(2,2,[("enviado",-1.0,"enviado",2.0),("resposta",0.2)],["Enviei, e o Claude prepara a resposta.","Aqui está a mensagem pronta, com título e convite."])
c(2,2,[("resposta_fim",0.3)],["Leia com atenção antes de usar.","Ele colocou a data do sábado e lembrou do Natal.","Embaixo, este ícone copia o texto."],[(2,"copia",276,245,26,26)])
c(2,2,[("refino",-3.5,"refino",0.2)],["Agora vem o refinamento.","Peço até três linhas e um tom mais animado.","Você não precisa começar de novo. Basta conversar."])
c(2,2,[("refino_enviado",-0.5,"refino_enviado",1.5),("refinada",0.2)],["Pronto. Três linhas, com mais energia.","Se ainda não gostar, peça outro ajuste."])
c(3,3,[("menu",-2.0,"menu",0.2)],["Agora vamos enviar um arquivo.","Clico no mais e depois em Fazer upload."],[(1,"mais",*MAIS),(1,"upload",*UP)])
c(3,3,[("anexo",-1.5,"anexo",0.2),("pergunta",-3.0,"pergunta",0.2)],["Escolhi uma planilha C S V, com vendas fictícias da padaria.","Ela aparece aqui, com vinte e uma linhas.","Pergunto quais são os três produtos mais vendidos em quantidade."],[(1,"aqui",337,361,186,70)])
c(3,3,[("enviado",-0.5,"enviado",2.0),("resposta",0.3)],["O Claude lê o arquivo e soma as quantidades.","Aqui está a tabela.","O pão francês lidera, com novecentos e cinquenta e cinco.","Depois vem o pão de queijo, com quatrocentos e cinquenta e cinco.","E o café, com cento e setenta e sete."],
  [(1,"tabela",283,198,805,164),(2,"francês",283,238,805,40),(3,"queijo",283,279,805,40),(4,"café",283,320,805,40)])
c(3,3,[("tabela_fim",0.2)],["Ele ainda avisa: em dinheiro, o pão de queijo fatura mais que o dobro do pão francês."])
c(3,3,[("conferir",-3.5,"conferir",0.2),("conferir_enviado",0.0,"conferir_enviado",1.0)],["Número importante a gente confere.","Peço as linhas do pão de queijo e a soma."])
c(3,3,[("soma",0.2)],["Aqui estão os quatro dias.","Noventa e seis, cento e quatro, cento e vinte e um, e cento e trinta e quatro."],[(0,"dias",283,249,332,163),(1,"Noventa",615,249,474,163)])
c(3,3,[("soma_fim",0.2)],["O total é quatrocentos e cinquenta e cinco, igual ao da primeira tabela.","Mesmo assim, compare com a sua planilha original."],[(0,"total",283,100,805,41)])
c(4,4,[("pergunta",-4.5,"pergunta",0.2)],["Agora, uma busca na web.","Pergunto os feriados nacionais do primeiro semestre de dois mil e vinte e sete.","E peço a fonte oficial, com o link."])
c(4,4,[("enviado",-0.3,"enviado",1.8),("pesquisando",-0.5,"pesquisando",1.0),("resposta",0.3)],["Ele avisa que está pesquisando na web.","Depois lê a página e monta a resposta.","Aqui vem a lista, com a data e o dia da semana."])
c(4,4,[("link",0.2)],["Junto da informação aparece a fonte.","Este link leva à Lei seiscentos e sessenta e dois, no site do Planalto."],[(0,"fonte",359,305,142,20),(1,"link",616,278,262,28)])
c(4,4,[("fontes",0.2)],["Ele também separa o que não está na lista nacional, como o Carnaval."],[(0,"Carnaval",280,196,930,66)])
c(4,4,[("fonte",0.3)],["Abri a fonte. É a página oficial da Presidência da República.","No artigo primeiro estão as datas, com a redação atualizada.","Sempre abra a fonte antes de confiar."],[(0,"Presidência",339,9,802,90),(1,"artigo",40,291,1292,28)])
c(5,5,[("pedido",-6.0,"pedido",0.2)],["Para criar o material, usei uma conversa comum, com a barra lateral recolhida.","Peço um cartaz em arquivo S V G para a vitrine, com fundo claro e letras grandes."])
c(5,5,[("enviado",-0.5,"enviado",2.5),("pronto",0.3)],["O Claude cria o arquivo.","E o cartaz aparece aqui ao lado.","Confira o nome da padaria, a oferta, o dia e o horário."],[(1,"lado",988,104,282,408)])
c(5,7,[("cartao",0.2)],["No cartão do arquivo, este ícone já baixa o cartaz."],[(0,"ícone",802,198,31,31)])
c(5,7,[("seta",-1.2,"seta",0.3)],["Outra opção é pelo painel: a setinha ao lado de Copiar."],[(0,"setinha",1328,54,31,31)])
c(5,7,[("menu",-0.8,"menu",0.2)],["Aparece o menu, com Baixar como S V G."],[(0,"Baixar",1176,98,176,31)])
c(5,7,[("baixado",-0.5,"baixado",0.3)],["O arquivo vai para o seu computador, pronto para imprimir."])
c(6,6,[("topo",0.3)],["Para saber os preços, vá à página oficial de planos do Claude.","Ela está em inglês."])
c(6,6,[("planos",0.3)],["No plano gratuito, o valor é zero.","No Pro, aparecem noventa e dois reais por mês, na assinatura anual.","Abaixo diz: mil e cem reais cobrados de uma vez, ou cento e dez por mês na mensal."],
  [(0,"zero",100,348,80,34),(1,"Pro",724,348,90,34),(2,"Abaixo",716,382,525,50)])
c(6,6,[("planos2",0.3)],["O gratuito já busca na web, cria arquivos e artefatos, com uso limitado.","O Pro oferece mais uso e itens como Projetos.","Os valores são os de hoje, sem impostos, e podem mudar."],[(0,"web",98,221,400,28),(1,"Projetos",722,438,110,28)])
c(6,6,[("planos3",0.3)],["Há ainda os planos Max e Ultra, para uso intenso."])
c(6,6,[("desafio",-3.5,"desafio",0.3)],["Agora o seu desafio.","Faça um pedido para o seu negócio, com contexto, objetivo e formato.","Depois refine a resposta, e confira um número ou uma fonte.","Você já deu os primeiros passos. Até a próxima!"])
json.dump({"plataforma":"Claude","tema":"primeiros_passos","blocos":BLOCOS,"cenas":C}, sys.stdout, ensure_ascii=False)
