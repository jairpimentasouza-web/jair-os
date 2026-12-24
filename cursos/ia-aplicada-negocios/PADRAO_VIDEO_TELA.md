# Padrão aprovado de videoaula com IA (23/12/2026) — SUBSTITUI a seção 1A e o formato com slides
Modelo visual: `C:\Users\HOME1\Videos\CursoIA\Aula_Piloto_ChatGPT_v2.mp4` (só tela real, sem slides).

Preencher por aula: Plataforma, Tema, Negócio de exemplo (fictício). Público: iniciantes que querem usar IA no trabalho.
Padrão quando em branco: Claude · primeiros passos · Padaria Pão do Bairro.

## Autonomia
Do início ao fim sem confirmar cada etapa. Só parar por senha, login, pagamento, aceite de termos, outra autorização ou impedimento de gravação.

## Roteiro (6 blocos)
1. Conhecendo a tela: cada botão visível e para que serve.
2. Primeiro pedido e refinamento da resposta.
3. Envio de arquivo fictício (CSV), análise em tabela, conferindo um número.
4. Busca na web, pedindo e abrindo as fontes.
5. Criação de um material visual e como baixar.
6. Plano gratuito x pago (conferir na ajuda oficial) e um desafio.
Sem o recurso na plataforma: trocar o bloco e avisar no final.

## Gravação
- O OBS grava SOMENTE a janela da plataforma (perfil/coleção "CursoIA"), nunca a tela inteira.
- Chat anônimo/temporário e integrações desligadas, quando houver.
- Teste curto e conferência da imagem antes de gravar. Só dados fictícios.

## Edição
- 1920x1080, 30 fps, MP4. Fundo #101418, título do bloco no topo, "[Plataforma] na tela" no rodapé.
- Cortar esperas e erros. Sem barra do navegador/favoritos.
- Cobrir histórico, sugestões, avisos e qualquer dado pessoal.

## Narração
- pt-BR-ThalitaMultilingualNeural, velocidade -16%, pausa de 0,6 s entre frases, -16 LUFS.
- Conversa calma e acolhedora, frases curtas. Descrever só o que está na tela; não citar botão invisível.
- Voz mais longa que a cena: congelar o último quadro.

## Destaques
- Todo ícone/botão/menu citado: contorno vermelho arredondado com borda branca + seta.
- Entra na hora da palavra falada, dura até 4,5 s.

## Conferência antes de entregar
Imagens a cada 2 s (dados pessoais, cortes, textos); cada destaque conferido um por um; números e fatos conferidos.

## Entrega
`Videos\CursoIA\Aula_[Plataforma]_[tema]_vN.mp4`, sem apagar versões anteriores. Informar caminho, duração e o que não foi verificado.

## Como produzir (testado na aula "primeiros passos", 23/12)

- Gravar no Asus com `gravacao_claude\bloco.js` (janela do app + OBS, perfil `CursoIA_tela`); montar com `tela/montar.py` + `tela/alinhar.py` (`python montar.py roteiro.json`; roteiro no formato de `tela/roteiro_primeiros_passos.py`).
- O OBS grava com 1364 px de largura: recorte `crop=1364:532:0:96`. As caixas dos destaques usam essas coordenadas.
- Conferir as caixas sobre quadros do vídeo, não sobre os prints (a rolagem pode diferir).
- Menu que fecha depois do clique: o trecho do vídeo deve terminar com o menu ainda aberto, porque o último quadro é congelado.
- A barra lateral do claude.ai pode abrir sozinha ao carregar um chat normal: varrer o vídeo final quadro a quadro, não só a cada 2 s.

## Padrão Tutor de Tela v1.0 (aprovado pelo Jair em 24/12/2026) — vale para toda aula NOVA; as prontas ficam como estão
O que muda: **tarja com símbolo em cada destaque** e **humor leve**. Todo o resto acima continua igual.

**Roteiro:** copiar o formato de `tela/roteiro_modelo_v1.py`. O JSON leva `"padrao":"1.0"`; sem isso a montagem sai no padrão antigo.
- Destaque: `(fala, "palavra", x, y, largura, altura, "símbolo", "Nome", "função")`. Nome até 4 palavras; função até 8, em português simples. Símbolos em `tela/simbolos/`: o mesmo desenho sempre quer dizer a mesma coisa.
- Falas leves: último item de `c(...)`, com o número das falas bem-humoradas da cena.
- Frases de até 22 palavras. Destaques seguidos com pelo menos 2 s entre as palavras, para dar tempo de ler.

**Tom:** informal e acolhedor, como um colega que sabe explicar.
- Humor de situação da vida de quem trabalha: boleto, reunião que podia ser e-mail, planilha, café, cliente apressado.
- Pelo menos uma leveza por bloco, no máximo 4 em cada 10 falas, nunca 10 falas seguidas sem respiro.
- A piada vem depois da explicação ou como ponte. Nunca no lugar dela, nem em cima de preço ou número importante.
- Nunca rir do aluno, de quem tem dificuldade nem de grupo nenhum. Não repetir piada de aula anterior.
- Abrir com gancho, dar uma vitória rápida cedo, fechar com desafio e curiosidade sobre a próxima aula. Sem promessa falsa.

**Conferência:** `montar.py` recusa o roteiro fora dessas regras (`validar.py`) e avisa em `PADRAO:` o que corrigir. Corrigir a aula, nunca a regra. Na folha `dest_*`, olhar também se a tarja não cobre o que está sendo explicado.
