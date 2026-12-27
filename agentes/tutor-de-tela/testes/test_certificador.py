"""Prova do certificador: grava uma aula pequena de verdade, exige APROVADO, planta defeitos e exige que cada um reprove no critério certo.
Uso: python testes/test_certificador.py   (precisa de internet para a voz; cerca de 3 min)"""
import copy, json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
A = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, A)
import montar; from certificar import certificar
from montar import ff
T = tempfile.mkdtemp(prefix='tutor_'); URL = 'file://' + os.path.join(A, 'testes', 'pagina.html')
def D(p, a, n, f, s='clicar'): return {'palavra': p, 'alvo': a, 'simbolo': s, 'nome': n, 'funcao': f}
R = {'zoom': True, 'plataforma': 'Diário', 'tema': 'teste', 'url': URL, 'blocos': {'1': '1. Tela', '2': '2. Uso', '3': '3. Fim'}, 'cenas': [
 {'bloco': 1, 'papel': 'gancho', 'falas': [{'texto': 'Oi! Este diário não some na mochila de ninguém.', 'leve': True}, {'texto': 'Em Turmas ficam as suas classes, todas organizadas.', 'destaque': D('Turmas', '#a', 'Turmas', 'lista as suas classes', 'pasta')}, {'texto': 'Em Notas você lança o resultado das avaliações.', 'destaque': D('Notas', '#b', 'Notas', 'lança as avaliações', 'digitar')}]},
 {'bloco': 2, 'acoes': [{'clicar': '#d'}, {'digitar': 'Ana Fictícia'}, {'clicar': '#e'}], 'verificar': ["document.querySelector('#r').textContent==='Salvo: Ana Fictícia'"], 'falas': [{'texto': 'Eu escrevo o nome da aluna fictícia e mando guardar.'}, {'texto': 'O botão Salvar guarda tudo, até a sua paciência.', 'leve': True, 'destaque': D('Salvar', '#e', 'Salvar', 'guarda o que você escreveu', 'salvar')}, {'texto': 'Em Faltas você registra quem não apareceu na aula.', 'destaque': D('Faltas', '#c', 'Faltas', 'registra as ausências', 'conta')}]},
 {'bloco': 3, 'papel': 'desafio', 'falas': [{'texto': 'Para levar no papel, use Imprimir, aqui do lado.', 'destaque': D('Imprimir', '#f', 'Imprimir', 'gera a versão em papel', 'arquivo')}, {'texto': 'Escreva um nome inventado no campo, e veja o que muda.', 'destaque': D('campo', '#d', 'Nome do aluno', 'onde você digita', 'digitar')}]},
 {'bloco': 3, 'papel': 'despedida', 'falas': [{'texto': 'Até a próxima, e guarde a caneta vermelha para emergências!', 'leve': True}]}]}
def salva(p, o): json.dump(o, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
def grava(R, nome, frag=''):
    d = os.path.join(T, nome); os.makedirs(d); salva(os.path.join(d, 'r.json'), {**R, 'url': URL + frag})
    r = subprocess.run(['node', os.path.join(A, 'gravar.js'), os.path.join(d, 'r.json'), d], capture_output=True, text=True, encoding='utf-8')
    assert r.returncode == 0, r.stdout + r.stderr
    return d
def reprova(c): return {x['codigo'] for x in c['criterios'] if not x['ok']}
falhou = []
def confere(nome, ok, obs=''): print('ok   ' if ok else 'FALHA', nome, obs, flush=True); ok or falhou.append(nome)

with ThreadPoolExecutor(2) as ex: base, vaza = ex.map(lambda a: grava(R, *a), [('base', ''), ('vaza', '#vaza')])
confere('e-mail na página é detectado na gravação', bool(json.load(open(os.path.join(vaza, 'gravacao.json')))['privacidade']))
try: montar.main(os.path.join(vaza, 'r.json'), vaza); confere('montagem para se houver dado pessoal', False)
except SystemExit as e: confere('montagem para se houver dado pessoal', 'dado pessoal' in str(e))
montar.main(os.path.join(base, 'r.json'), base)
c = certificar(os.path.join(base, 'r.json'), base); confere('aula correta é APROVADA', c['tecnico'] == 'APROVADO', str([(x['codigo'], x['falhas']) for x in c['criterios'] if not x['ok']] or ''))
solta = os.path.join(T, 'solta'); shutil.copytree(base, solta, ignore=shutil.ignore_patterns('montagem', '*.mp4', '*.srt')); shutil.copy(os.path.join(base, 'sessao.mp4'), solta)
antes = dict(montar.VZ); salva(os.path.join(solta, 'r.json'), {**R, 'url': URL, 'cartoes': True, 'voz': {'velocidade': '-8%', 'pausa_frase': 0.42}})
montar.main(os.path.join(solta, 'r.json'), solta); cs = certificar(os.path.join(solta, 'r.json'), solta); confere('aula com cartões e voz mais solta é APROVADA', cs['tecnico'] == 'APROVADO', str([(x['codigo'], x['falhas']) for x in cs['criterios'] if not x['ok']] or ''))
try: montar.voz_da_aula({'voz': {'velocidade': '10%'}}); confere('voz rápida demais é barrada', False)
except SystemExit: confere('voz rápida demais é barrada', True)
montar.VZ.update(antes)

M0 = json.load(open(os.path.join(base, 'manifesto.json'), encoding='utf-8')); confere('o zoom foi usado', any(d['camera'][0] > 1 for c in M0['cenas'] for d in c['destaques']))
sem = os.path.join(T, 'sem_zoom'); shutil.copytree(base, sem); [os.remove(os.path.join(sem, x)) for x in os.listdir(sem) if x.startswith('Aula_')]; salva(os.path.join(sem, 'r.json'), {**R, 'zoom': False}); montar.main(os.path.join(sem, 'r.json'), sem)
c = certificar(os.path.join(sem, 'r.json'), sem, False); confere('a mesma aula sem zoom também é APROVADA', c['tecnico'] == 'APROVADO', str([(x['codigo'], x['falhas']) for x in c['criterios'] if not x['ok']] or ''))

def caso(nome, cod, video=None, roteiro=None, gravacao=None, fala=False):
    d = os.path.join(T, cod + '_' + str(abs(hash(nome)) % 9999)); os.makedirs(d); r2 = copy.deepcopy(R); m = json.load(open(os.path.join(base, 'manifesto.json'), encoding='utf-8')); g = json.load(open(os.path.join(base, 'gravacao.json'), encoding='utf-8'))
    if roteiro: roteiro(r2)
    if gravacao: gravacao(g, m)
    v0 = os.path.join(base, m['video']); v = os.path.join(d, m['video'])
    if video: ff('-i', v0, *video, v)
    else: shutil.copy(v0, v)
    os.symlink(os.path.join(base, 'montagem'), os.path.join(d, 'montagem')); shutil.copy(v0[:-4] + '.srt', v[:-4] + '.srt'); salva(os.path.join(d, 'r.json'), r2); salva(os.path.join(d, 'manifesto.json'), m); salva(os.path.join(d, 'gravacao.json'), g)
    x = reprova(certificar(os.path.join(d, 'r.json'), d, fala)); return nome, cod in x, f'{cod} em {sorted(x)}'
X = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20']
def fala0(k, t): return lambda r: r['cenas'][0]['falas'][k].update(texto=t)
def sem_piada(r): [f.pop('leve', 0) for c in r['cenas'] for f in c['falas']]
def f_prova(g, m): g['cenas'][1]['provas'][0]['ok'] = False
def f_coberto(g, m): m['cenas'][0]['destaques'][0]['visivel'] = False
def f_zoom(g, m): d = next(d for c in m['cenas'] for d in c['destaques'] if d['camera'][0] > 1); d['camera'][2] += 30
def f_voz(g, m): m['voz'] = 'pt-BR-AntonioNeural'
def f_curto(g, m): d = m['cenas'][0]['destaques'][0]; d['z'] = d['a'] + 1
casos = [('volume baixo', 'A4', ['-af', 'volume=-9dB', '-c:v', 'copy']), ('vídeo em 720p', 'A1', ['-vf', 'scale=1280:720', *X]), ('tela preta no meio', 'A3', ['-vf', "drawbox=c=black:t=fill:enable='between(t,3,4)'", *X]),
 ('silêncio de 5 s', 'A5', ['-af', "volume=0:enable='between(t,4,9)'", '-c:v', 'copy']), ('áudio cortado', 'A2', ['-af', 'atrim=0:10', '-c:v', 'copy']), ('imagem atrasada 0,6 s', 'D2', ['-vf', 'tpad=start_duration=0.6:start_mode=clone', *X]),
 ('contornos apagados', 'D1', ['-vf', 'hue=s=0', *X]), ('voz trocada', 'V1', None, None, f_voz), ('número sem conferência', 'C1', None, fala0(1, 'Em Turmas ficam as suas quinze classes.')), ('frase longa demais', 'V3', None, fala0(1, 'palavra ' * 23)),
 ('ícone citado sem tarja', 'D4', None, lambda r: r['cenas'][2]['falas'][1].pop('destaque')), ('aula sem leveza', 'T1', None, sem_piada), ('piada ofensiva', 'T2', None, fala0(0, 'Até um burro entende este diário.')), ('comando falhou na página', 'C4', None, None, f_prova),
 ('digitação sem prova', 'C4', None, lambda r: r['cenas'][1].pop('verificar')), ('alvo coberto', 'D3', None, None, f_coberto), ('tarja rápida demais', 'D3', None, None, f_curto), ('sem desafio nem despedida', 'C2', None, lambda r: [c.pop('papel', 0) for c in r['cenas'][1:]]),
 ('contorno fora do lugar no zoom', 'D7', None, None, f_zoom), ('dado pessoal gravado', 'P1', None, None, lambda g, m: g['privacidade'].append({'cena': 0, 'achado': 'e-mail: ma***'}))]
with ThreadPoolExecutor(3) as ex:
    for r in ex.map(lambda k: caso(*k), casos): confere(*r)
confere(*caso('fala incompreensível', 'V4', ['-af', 'areverse', '-c:v', 'copy'], fala=True))
shutil.rmtree(T); print(f'{len(casos) + 8 - len(falhou)} de {len(casos) + 8} provas certas'); sys.exit(bool(falhou))
