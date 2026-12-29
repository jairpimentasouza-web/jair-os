"""Junta trechos limpos das aulas aprovadas e os quadros próprios na "gravação" que o montar.py entende.
Uso: python monta.py PASTA_DE_TRABALHO (com as sessões das aulas e os quadros q_*.png) PASTA_DE_SAIDA"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
W, S = sys.argv[1:3]; T = S + '/t'; os.makedirs(T, exist_ok=True); FPS = 30
def D(p, s, n, f): return {'palavra': p, 'simbolo': s, 'nome': n, 'funcao': f}
def F(t, d=None, leve=False, conf=None):
    x = {'texto': t}
    if d: x['destaque'] = d
    if leve: x['leve'] = True
    if conf: x['conferido'] = conf
    return x
Q = lambda n: f'{W}/apr/q_{n}.png'
dom = [(Q('dom00'), .8)] + [(Q(f'dom{i:02d}'), 1.1) for i in (1, 2, 3)] + [(Q('dom04'), .8)]
liv = [(Q('liv00'), 1.0)] + [(Q(f'liv{i:02d}'), .067) for i in range(1, 15)] + [(Q('liv15'), .8)]
# (bloco, papel, falas, fonte, caixa do destaque, tem movimento[, zoom]); fonte = (sessão, início, fim) ou lista de (imagem, segundos)
C = [
 (1, 'gancho', [F('Domingo, oito da noite. A família na sala, e você montando a versão B da prova.', conf='20h no quadro'), F('O sofá já nem guarda o seu lugar.', leve=True)], dom, None, 1),
 (1, None, [F('Neste curso, a inteligência artificial faz o rascunho. Você confere e decide.')], ('v3p/f2', 23.2, 38.2), None, 1, [560, 230, 640, 200]),
 (1, None, [F('Tudo começa por um bom pedido, que vira modelo para o ano inteiro.', D('modelo', 'digitar', 'Pedido modelo', 'troque só os colchetes'))], ('v3p/f2', 70.0, 70.2), [552, 350.9, 720, 54], 0),
 (1, None, [F('Uma lista em três níveis, sem expor ninguém.', D('níveis', 'tabela', 'Três níveis', 'nomes neutros na folha'), conf='aula 5 V2: Sol, Lua e Estrela')], ('v5p/f2', 60.0, 60.15), [552, 70, 136, 376], 0),
 (1, None, [F('Uma planilha que calcula a média e avisa quando falta nota.', D('avisa', 'atencao', 'Falta nota', 'a planilha avisa'))], ('v7/f3', 86.9, 87.05), [673, 336, 604, 21], 0),
 (1, None, [F('E uma revisão que vira jogo, sem celular de aluno.', D('jogo', 'resultado', 'Placar da turma', 'as equipes levantam a letra'))], ('a18/f1', 155.9, 156.05), [586, 267, 565, 174], 0),
 (2, None, [F('Só que a IA erra. Aqui, ela fez a versão B e repetiu a resposta da questão três.', D('repetiu', 'atencao', 'Resposta repetida', 'mesma letra e mesmo valor'), conf='tela da aula 2 V2: B, 3,0 kg nas duas'), F('Aconteceu na gravação. A turma do torcicolo agradeceu.', leve=True)], ('v2/f3', 90.7, 90.9), [546, 326.1, 744, 61], 0),
 (2, None, [F('Por isso, cada aula mostra onde olhar antes de imprimir.')], ('v2/f3', 115.6, 115.8), None, 0, [488, 153, 858, 236]),
 (2, None, [F('E o seu aluno fica fora da IA: nem nome, nem código, nem nota.', D('nome', 'privado', 'Você preenche', 'fora da IA'))], ('a9v/final', 37.1, 37.3), [558, 254, 718, 81], 0),
 (3, None, [F('São vinte aulas feitas com ferramentas gratuitas. Cada uma dura entre três e oito minutos.', conf='18 certificadas de 3min26 a 7min43; 10 e 12 pendentes')], ('a20/final', 3.1, 3.3), None, 0, [0, 140, 1060, 350]),
 (3, None, [F('Junto vêm catorze ferramentas editáveis e uma apostila com exercícios e gabarito.', D('apostila', 'pasta', 'Kit e apostila', 'vão junto com as aulas'), conf='14 itens do kit na tela')], [(Q('kit00'), 1)], [1000, 361, 456, 62], 0),
 (3, None, [F('Quantas horas você ganha? O curso não promete.'), F('A aula treze ensina a medir no relógio.', D('treze', 'calculo', 'Uma perdeu', 'a planilha também conta isso'), conf='aula 13: quatro ganharam, uma perdeu')], ('a13/f2', 11.9, 12.1), [57, 329, 980, 19], 0),
 (3, 'desafio', [F('Quer ver como é? Assista à aula três inteira, de graça, nesta página.', conf='aula 3 na página de vendas')], liv, None, 1),
 (3, 'despedida', [F('IA para Professores, com o professor Jair Pimenta.'), F('E deixe o domingo em paz.', leve=True)], [(Q('cap00'), 1)], None, 0)]
sim = {f[:-4] for f in os.listdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'simbolos'))}
falta = {f['destaque']['simbolo'] for c in C for f in c[2] if 'destaque' in f} - sim
if falta: raise SystemExit(f'símbolos que não existem: {falta}; há {sorted(sim)}')
def corta(k):
    f = C[k][3]; saida = f'{T}/{k:02d}.mp4'; fim = ['-vf', f'scale=3072:1200:flags=lanczos,fps={FPS},setsar=1,format=yuv420p', '-c:v', 'libx264', '-crf', '10', '-preset', 'veryfast', '-an', saida]
    if isinstance(f, tuple): ent = ['-ss', str(f[1]), '-t', str(max(1.0, f[2] - f[1])), '-i', f'{W}/{f[0]}/sessao.mp4']
    else:
        open(f'{T}/{k}.txt', 'w').write('ffconcat version 1.0\n' + ''.join(f'file {i}\nduration {s}\n' for i, s in f) + f'file {f[-1][0]}\n'); ent = ['-safe', '0', '-f', 'concat', '-i', f'{T}/{k}.txt']
    if isinstance(f, tuple) and f[2] - f[1] < 1:  # tela parada: congela o quadro
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(f[1]), '-i', f'{W}/{f[0]}/sessao.mp4', '-frames:v', '1', f'{T}/{k}.png'], check=True); ent = ['-loop', '1', '-t', '1', '-i', f'{T}/{k}.png']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ent, *fim], check=True)
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', saida], capture_output=True, text=True).stdout)
dur = list(ThreadPoolExecutor(3).map(corta, range(len(C))))
open(f'{T}/l.txt', 'w').write(''.join(f"file '{k:02d}.mp4'\n" for k in range(len(C)))); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{T}/l.txt', '-c', 'copy', S + '/sessao.mp4'], check=True)
t = 0; G = []; R = []
for (b, papel, falas, f, cx, mov, *zm), d in zip(C, dur):
    k = next((i for i, x in enumerate(falas) if 'destaque' in x), 0)
    G.append({'ini': round(t + .02, 3), 'fim': round(t + d - .08, 3), 'cortes': [], 'provas': [], 'destaques': [{'fala': k, 'palavra': falas[k]['destaque']['palavra'], 'box': cx, 'visivel': True, 'origem': 'aula aprovada'}] if cx else []}); t += d
    R.append({'bloco': b, **({'papel': papel} if papel else {}), 'falas': falas, **({'acoes': [{'trecho': 'gravado na aula'}]} if mov else {}), **({'zoom': zm[0]} if zm else {'zoom': False} if not isinstance(f, tuple) else {})})
json.dump({'url': 'montagem de aulas aprovadas', 'privacidade': [], 'cenas': G}, open(S + '/gravacao.json', 'w'), indent=1)
json.dump({'plataforma': 'IA para Professores', 'tema': 'apresentacao', 'titulo': 'Apresentação do curso IA para Professores', 'rodape': 'IA para Professores · Cenas reais das aulas, com alunos, notas e tempos inventados', 'blocos': {'1': 'A IA prepara, você confere', '2': 'E quando a IA erra?', '3': 'O que vem no curso'}, 'cartoes': False, 'voz': {'velocidade': '-8%', 'pausa_frase': 0.42}, 'zoom': True, 'cenas': R}, open(S + '/roteiro.json', 'w'), ensure_ascii=False, indent=1)
print('ok', round(t, 1))
