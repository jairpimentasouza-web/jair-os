"""Gera as duas edições do Sexta Livre ajustadas à Resolução CNE/CP nº 1/2026.
Uso: python3 ajustar.py ORIGINAL.html LEIA-ME.txt PASTA_DE_SAIDA"""
import sys,os
f,l,out=sys.argv[1:4];s=open(f,encoding='utf-8').read()
def tr(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]);s=s.replace(a,b)
# 1. pedido para a IA sem nada que venha das notas
tr("const prox = aulasSemana(t, mais(V.semana,7)), b = bimDe(V.semana), sit = t.alunos.map(a => situacao(t,a.id,b)), com = sit.filter(s => s.m.v != null).length, baixo = sit.filter(s => s.r.includes('nota')).length;","const prox = aulasSemana(t, mais(V.semana,7));")
tr("\\nSituação da turma: ${com ? `${baixo} de ${com} alunos com nota estão abaixo da média` : 'ainda sem notas'}.\\n\\n","\\n\\n")
tr("O pedido <b>não leva nomes de alunos</b>.</p>","O pedido <b>não leva nada dos alunos</b>: nem nome, nem nota, nem falta. Se você escreveu algum nome no título do conteúdo, apague antes de colar.</p>")
# 2. aviso nos pareceres
tr("return `${segBim()}<div class=\"dupla\" style=\"margin:0\">","return `${segBim()}<p class=\"dica nao-ia\"><b>Não cole estes textos em uma IA.</b> Eles têm nome, nota e faltas. O lugar deles é o sistema da escola.</p><div class=\"dupla\" style=\"margin:0\">")
# 3. família: copiar é o caminho; sem WhatsApp
tr("const linkWhats = tx => 'https://wa.me/?text='+encodeURIComponent(tx);\n","""/* Avisa quando a mensagem escolhida não combina com os dados do aluno. */
function avisoMsg(t,a,tipo){
  const {m,f} = situacao(t,a.id,bimDe(V.semana)), n = esc(primeiro(a.nome));
  if(tipo==='nota') return m.v == null ? `${n} ainda não tem nota neste bimestre. Confira antes de usar esta mensagem.` : m.v >= S.cfg.media ? `A média de ${n} é ${num(m.v)}: não está abaixo da referência (${num(S.cfg.media)}). Confira antes de usar esta mensagem.` : '';
  if(tipo==='faltas' && !f.f) return `${n} não tem faltas registradas neste bimestre. Confira antes de usar esta mensagem.`;
  if(tipo==='elogio') return 'Troque [O QUE VOCÊ VIU] por um fato, como: entregou as três tarefas.';
  return '';
}
""")
tr("""<div class="pilha"><a class="b forte cheio" id="whats" target="_blank" rel="noopener" href="${esc(linkWhats(mensagem(t,a,tipo,bimDe(V.semana))))}">Abrir no WhatsApp</a><button class="b menta cheio" data-act="copiar" data-k="tx-msg">""","""<div class="pilha">${avisoMsg(t,a,tipo)?`<p class="dica" id="aviso-msg"><b>Atenção:</b> ${avisoMsg(t,a,tipo)}</p>`:''}<button class="b forte cheio" data-act="copiar" data-k="tx-msg">""")
tr("Nada é enviado sozinho. Você escolhe o contato e confirma no WhatsApp.","Cole no aplicativo da escola, só na conversa da família deste aluno. Nada é enviado sozinho. Não cole em uma IA.")
tr("if(e.id==='tx-msg') $('#whats').href = linkWhats(e.value); ","")
# 4. só fatos
tr("[`${n} teve ótimo desempenho em ${disc} no ${per}, com média ${v}${parc}.`,`No ${per}, ${n} mostrou domínio dos conteúdos de ${disc} e alcançou média ${v}${parc}.`]","[`${n} obteve média ${v}${parc} em ${disc} no ${per}, acima da referência de ${num(S.cfg.media)}.`,`No ${per}, ${n} alcançou média ${v}${parc} em ${disc}. A referência é ${num(S.cfg.media)}.`]")
tr("[`${n} atingiu os objetivos de ${disc} no ${per}, com média ${v}${parc}.`,`No ${per}, ${n} acompanhou os conteúdos de ${disc} e obteve média ${v}${parc}.`]","[`${n} atingiu a média em ${disc} no ${per}: obteve ${v}${parc}, e a referência é ${num(S.cfg.media)}.`,`No ${per}, ${n} obteve média ${v}${parc} em ${disc}. A referência é ${num(S.cfg.media)}.`]")
tr("if(m.v >= 8) o.push","if(m.v >= 8 && m.v > S.cfg.media) o.push")
tr("${n} vem se dedicando e merece esse reconhecimento. Obrigado pela parceria da família!","${n} [O QUE VOCÊ VIU]. Quis contar para vocês.")
# 5. backup
tr("Se copiar, cole em um lugar só seu, como uma nota protegida ou um e-mail para você.","O texto tem nomes e notas. Use só para passar os dados para outro aparelho seu e apague depois. Não mande por e-mail nem por mensagem, e não cole em uma IA.")
os.makedirs(out,exist_ok=True);open(out+'/Sexta-Livre.html','w',encoding='utf-8').write(s)
t=open(l,encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in t else '\n'
a='- Confira notas, faltas e textos antes de lancar ou enviar.';assert t.count(a)==1
t=t.replace(a,a+nl+'- Nao cole pareceres, mensagens, diario ou backup em uma IA: eles tem dados'+nl+'  dos alunos. Para a IA, use so a aba Textos > IA.'+nl+'- Mensagem para a familia: copie e cole no aplicativo da escola.')
open(out+'/LEIA-ME.txt','w',encoding='utf-8',newline='').write(t)
