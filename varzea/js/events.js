/* Eventos semanais: cada opção devolve o texto do resultado. ctx.p = jogador envolvido */
const rel = (k, v) => { W.tec.rel[k] = clamp(W.tec.rel[k] + v, 0, 100); };
const moral = v => elenco(meu()).forEach(p => p.mo = clamp(p.mo + v, 5, 100));
const caixa = (v, cat) => { W.caixa += v; W.fin[cat] = (W.fin[cat] || 0) + v; };
const sorte = (at, base) => R() < base + W.tec.at[at] * .02;
const ref$ = () => Math.max(120, folha() * .25); // valor de referência do clube
const folha = () => sum(elenco(meu()).map(p => p.sal * pagoPor(p))) + sum(emprestados().map(p => p.sal * (1 - p.emp.s)));
const nv = () => nivelDe(meu());
const pj = f => { const l = elenco(meu()).filter(f || (() => true)); return l.length ? pick(l) : null; };

const EVENTOS = [
  { id: 'zoeira', se: () => claRec(1), p: () => elenco(meu()).filter(p => p.p !== 'GOL').sort((a, b) => b.mo - a.mo)[0], t: x => `Depois da vitória no clássico, ${x.p.n} postou um vídeo zoando o ${clube(W.cla.ult.c).n}. O vídeo já rodou a cidade.`, o: [
    ['Rir e compartilhar', () => { rel('torcida', 6); rel('imprensa', -3); const r = rival(W.meu, W.cla.ult.c); if (r) esquenta(r, 9); return 'A torcida foi à loucura. O rival guardou o vídeo para o próximo jogo.'; }],
    ['Pedir para apagar', x => { x.p.mo = clamp(x.p.mo - 6, 5, 100); rel('imprensa', 4); return 'Vídeo apagado. Tarde demais, mas a imprensa gostou da postura.'; }],
    ['Multar o jogador', x => { x.p.mo = clamp(x.p.mo - 14, 5, 100); caixa(nice(x.p.sal * .1), 'Elenco'); rel('diretoria', 3); rel('elenco', -3); return 'A diretoria aprovou. O vestiário achou exagero.'; }]] },
  { id: 'cobranca', se: () => claRec(-1), t: () => `Dois dias depois da derrota para o ${clube(W.cla.ult.c).n}, a torcida estendeu uma faixa no portão: clássico não se perde.`, o: [
    ['Ir ao portão conversar', () => { if (sorte('midia', .45)) { rel('torcida', 8); return 'Você ouviu tudo de cabeça erguida e ganhou respeito.'; } rel('torcida', -3); return 'A conversa virou bate-boca.'; }],
    ['Prometer troco no próximo clássico', () => { rel('torcida', 5); const r = rival(W.meu, W.cla.ult.c); if (r) esquenta(r, 8); return 'A torcida aplaudiu. O próximo encontro vai pegar fogo.'; }],
    ['Blindar o elenco', () => { moral(4); rel('torcida', -3); return 'O grupo se fechou e treinou melhor.'; }]] },
  { id: 'comercial', se: () => !!mestre(), p: () => elenco(meu()).filter(p => !p.les && !p.emp).sort((a, b) => forca(b) - forca(a))[0], t: x => `${mestre()?.n || 'O patrocinador'} quer ${x.p.n} num comercial, no dia do treino mais forte da semana.`, o: [
    ['Liberar o craque', x => { const o = mestre(), v = nice((o ? o.v : ref$() * 12) * .035); caixa(v, 'Patrocínio'); if (o) o.hu = clamp(o.hu + 12, 0, 100); x.p.en = clamp(x.p.en - 18, 0, 100); return `O comercial ficou ótimo e rendeu ${din(v)}. ${x.p.n} voltou cansado.`; }],
    ['Mandar o elenco reserva', () => { const o = mestre(); if (sorte('midia', .4)) { if (o) o.hu = clamp(o.hu + 5, 0, 100); return 'Eles toparam e a turma se divertiu.'; } if (o) o.hu = clamp(o.hu - 6, 0, 100); return 'O patrocinador queria o craque e saiu contrariado.'; }],
    ['Treino é treino', () => { const o = mestre(); if (o) o.hu = clamp(o.hu - 12, 0, 100); rel('elenco', 3); return 'O grupo gostou da firmeza. O patrocinador, nem tanto.'; }]] },
  { id: 'atraso', se: () => !!mestre() && W.dia > 20, t: () => `${mestre()?.n || 'O patrocinador'} atrasou o pagamento do mês e pede compreensão.`, o: [
    ['Dar mais prazo', () => { const o = mestre(); caixa(-nice((o ? o.v : 0) / 24), 'Patrocínio'); if (o) o.hu = clamp(o.hu + 10, 0, 100); return 'Metade do mês ficou para trás, mas a parceria saiu mais forte.'; }],
    ['Cobrar com firmeza', () => { const o = mestre(); if (sorte('negoc', .4)) return 'Pagaram no mesmo dia.'; if (o) { caixa(-nice(o.v / 24), 'Patrocínio'); o.hu = clamp(o.hu - 10, 0, 100); } return 'Pagaram só metade e não gostaram do tom.'; }]] },
  { id: 'bone', se: () => !!mestre() && nv() > 3, t: () => `Na entrevista você apareceu sem o boné do patrocinador. ${mestre()?.n || 'A marca'} reclamou.`, o: [
    ['Pedir desculpas e gravar um vídeo', () => { const o = mestre(); if (o) o.hu = clamp(o.hu + 6, 0, 100); return 'O vídeo viralizou e a marca adorou.'; }],
    ['Dizer que futebol vem primeiro', () => { const o = mestre(); if (o) o.hu = clamp(o.hu - 8, 0, 100); rel('torcida', 4); return 'A torcida aplaudiu. A marca ficou de cara feia.'; }]] },
  { id: 'plantao', se: () => nv() < 3, p: () => pj(p => !p.les), t: x => `${x.p.n} avisa: pegou plantão no trabalho e não sabe se consegue jogar o fim de semana.`, o: [
    ['Ligar para o chefe dele', x => { if (sorte('negoc', .35)) { rel('elenco', 3); return 'O chefe também é torcedor. Liberado!'; } x.p.fora = 1; return 'O chefe não quis conversa. Ele desfalca o time na próxima.'; }],
    ['Pagar a diária dele', x => { caixa(-nice(ref$() * .3), 'Elenco'); x.p.mo = clamp(x.p.mo + 8, 0, 100); return 'Você cobriu a diária. Ele vem, e vem agradecido.'; }],
    ['Trabalho em primeiro lugar', x => { x.p.fora = 1; rel('elenco', 2); return 'Ele fica fora na próxima, mas o grupo respeitou sua postura.'; }]] },
  { id: 'churras', se: () => nv() < 4, t: () => 'A turma quer fazer um churrasco depois do treino para unir o grupo.', o: [
    ['Bancar a carne', () => { caixa(-nice(ref$() * .4), 'Elenco'); moral(5); W.tec.entrosa = clamp(W.tec.entrosa + 4, 0, 100); return 'Pagode, resenha e elenco unido.'; }],
    ['Cada um leva um prato', () => { moral(2); W.tec.entrosa = clamp(W.tec.entrosa + 2, 0, 100); return 'Faltou carvão e sobrou farofa, mas valeu.'; }],
    ['Nada de festa', () => { moral(-3); return 'O grupo achou exagero.'; }]] },
  { id: 'padaria', se: () => nv() < 3, t: () => 'O dono da padaria do bairro oferece patrocínio em troca do nome na camisa.', o: [
    ['Fechar', () => { const v = nice(ref$() * rnd(1, 2)); caixa(v, 'Patrocínio'); return `Entraram ${din(v)} e pão com mortadela para o time.`; }],
    ['Pedir mais', () => { if (sorte('negoc', .3)) { const v = nice(ref$() * rnd(2, 3.2)); caixa(v, 'Patrocínio'); return `Ele topou: ${din(v)}.`; } return 'Ele se ofendeu e foi patrocinar o rival.'; }]] },
  { id: 'terrao', se: () => meu().gram >= 3, t: () => 'Choveu a semana toda e o campo virou lama. Os vizinhos se oferecem para um mutirão.', o: [
    ['Organizar o mutirão', () => { rel('torcida', 4); if (sorte('motiv', .3)) { meu().gram = Math.max(2, meu().gram - 1); return 'Enxada, areia e boa vontade: o gramado melhorou um nível!'; } return 'Deu para tapar os buracos. A comunidade gostou de participar.'; }],
    ['Treinar assim mesmo', () => { const p = pj(p => !p.les); if (R() < .35 && p) { p.les = ri(1, 3); return `${p.n} escorregou e se machucou.`; } return 'Ninguém se machucou. O time ficou casca-grossa.'; }]] },
  { id: 'briga', p: () => pj(p => p.mo < 75), se: () => 1, t: x => `${x.p.n} discutiu feio com um companheiro no treino.`, o: [
    ['Multar', x => { const v = nice(x.p.sal * .2); caixa(v, 'Elenco'); x.p.mo -= 10; if (sorte('disc', .4)) { rel('elenco', 4); return `Multa de ${din(v)}. O grupo entendeu que há regra.`; } rel('elenco', -3); return 'A multa pegou mal no vestiário.'; }],
    ['Conversar a sós', x => { if (sorte('motiv', .45)) { x.p.mo = clamp(x.p.mo + 10, 0, 100); return 'Ele pediu desculpas na frente de todos.'; } x.p.mo -= 4; return 'Ele ouviu, mas saiu resmungando.'; }],
    ['Deixar para lá', () => { rel('elenco', -4); return 'O clima ficou pesado.'; }]] },
  { id: 'coletiva', se: () => nv() >= 3, t: () => pick(['Um repórter pergunta se seu cargo está em risco.', 'Na coletiva, perguntam sobre a arbitragem do último jogo.', 'Um comentarista chamou seu time de retranqueiro. Querem sua resposta.']), o: [
    ['Responder com calma', () => { rel('imprensa', 4); return 'Resposta elegante. A imprensa elogiou.'; }],
    ['Provocar', () => { rel('torcida', 5); rel('imprensa', -6); moral(2); return 'Virou manchete. A torcida adorou.'; }],
    ['Assumir a culpa', () => { rel('elenco', 5); rel('diretoria', -2); return 'O elenco se sentiu protegido.'; }]] },
  { id: 'organizada', se: () => W.tec.rel.torcida < 45, t: () => 'A torcida organizada apareceu no treino cobrando raça.', o: [
    ['Receber os líderes', () => { if (sorte('midia', .4)) { rel('torcida', 9); return 'Conversa dura, mas terminou em abraço.'; } rel('torcida', -3); return 'Os ânimos esquentaram.'; }],
    ['Fechar o portão', () => { rel('torcida', -7); rel('elenco', 4); return 'O elenco agradeceu. A torcida, não.'; }],
    ['Prometer vitória', () => { rel('torcida', 5); W.promessa = 1; return 'Promessa feita. Se não vencer o próximo jogo, a cobrança dobra.'; }]] },
  { id: 'joia', se: () => 1, p: () => garotos().filter(p => p.a > 15 && p.fc).sort((a, b) => b.pot - a.pot)[0], t: x => `Um empresário quer levar ${x.p.n}, ${x.p.a} anos, a maior promessa da base, para um clube maior.`, o: [
    ['Ouvir a proposta', x => { const v = nice(valorDe(x.p) * rnd(2, 4)), n = x.p.n; caixa(v, 'Venda de jogadores'); tiraBase(x.p.i); rel('torcida', -2); return `${n} foi vendido por ${din(v)}.`; }],
    ['Recusar', x => { rel('torcida', 3); return `${x.p.n} fica. A torcida aprovou.`; }]] },
  { id: 'escola', se: () => 1, p: () => pick(garotos().filter(p => p.a < 18)), t: x => `${x.p.n}, do ${CATS[catDe(x.p)]}, foi mal na escola. A mãe quer tirar o garoto do treino.`, o: [
    ['Liberar um mês para estudar', x => { x.p.pot = Math.min(97, x.p.pot + 1); rel('torcida', 1); return 'As notas subiram, a família confiou no clube e ele voltou com a cabeça boa.'; }],
    ['Conseguir um professor de reforço', x => { const v = nice(ref$() * .12); caixa(-v, 'Base'); x.p.pot = Math.min(97, x.p.pot + 2); return `O reforço custou ${din(v)} e o garoto não perdeu treino.`; }],
    ['Convencer a família a insistir', x => { if (sorte('midia', .35)) return 'A mãe deu mais uma chance.'; const n = x.p.n; tiraBase(x.p.i); return `A família tirou ${n} da base.`; }]] },
  { id: 'pai', se: () => 1, p: () => garotos().filter(p => p.a > 15).sort((a, b) => forca(b) - forca(a))[0], t: x => `O pai de ${x.p.n} apareceu no treino: diz que o filho, de ${x.p.a} anos, já devia estar no profissional.`, o: [
    ['Subir o garoto agora', x => promove(x.p.i)],
    ['Mostrar o plano para ele', x => { if (sorte('motiv', .45)) { x.p.pot = Math.min(97, x.p.pot + 1); return 'O pai entendeu e o garoto voltou treinando mais.'; } return 'O pai foi embora resmungando.'; }],
    ['Barrar o pai no portão', x => { rel('imprensa', -3); if (!x.p.fc && R() < .5) { const n = x.p.n; tiraBase(x.p.i); return `Sem contrato, ${n} foi embora com o pai.`; } return 'Sossego no treino, reclamação no jornal do bairro.'; }]] },
  { id: 'aumento', p: () => pj(p => p.sal < salarioDe(forca(p)) * fatorSal(meu()) * .9), se: () => 1, t: x => `${x.p.n} acha que ganha pouco pelo que joga e pede aumento.`, o: [
    ['Dar o aumento', x => { x.p.sal = nice(x.p.sal * 1.25); x.p.mo = clamp(x.p.mo + 15, 0, 100); return `Salário novo: ${din(x.p.sal)} por mês.`; }],
    ['Prometer para depois', x => { if (sorte('negoc', .4)) return 'Ele aceitou esperar.'; x.p.mo -= 12; return 'Ele não gostou nem um pouco.'; }],
    ['Negar', x => { x.p.mo -= 18; return 'Ele saiu batendo a porta.'; }]] },
  { id: 'balada', p: () => pj(p => p.a < 28), se: () => 1, t: x => `${x.p.n} foi filmado na balada na véspera do treino.`, o: [
    ['Afastar por um jogo', x => { x.p.fora = 1; rel('diretoria', 3); x.p.mo -= 8; return 'Fora da próxima partida. A diretoria apoiou.'; }],
    ['Bronca reservada', x => { if (sorte('disc', .45)) { x.p.mo += 2; return 'Ele prometeu que não se repete.'; } x.p.en = 60; return 'Ele foi de novo. Está um bagaço.'; }],
    ['Rir da situação', () => { rel('elenco', 3); rel('diretoria', -5); return 'O elenco gostou, o presidente não.'; }]] },
  { id: 'casa', se: () => nv() < 4, p: () => pj(p => p.mo < 90), t: x => `A casa de ${x.p.n} alagou com a chuva. Ele pensa em parar de jogar para ajudar a família.`, o: [
    ['Fazer uma vaquinha', x => { caixa(-nice(ref$() * .25), 'Elenco'); x.p.mo = 95; rel('elenco', 6); rel('torcida', 3); return 'Todo mundo ajudou. Ele joga pela camisa agora.'; }],
    ['Dar folga', x => { x.p.fora = 1; x.p.mo += 6; return 'Ele perde o próximo jogo e volta com a cabeça no lugar.'; }]] },
  { id: 'presidente', se: () => nv() >= 2, p: () => pj(p => W.tec.tat.xi.indexOf(p.i) < 0), t: x => `O presidente quer ${x.p.n} de titular. "É bom menino, filho de um amigo."`, o: [
    ['Escalo quem está melhor', () => { rel('diretoria', -5); rel('elenco', 6); return 'O vestiário soube da sua resposta.'; }],
    ['Vou pensar com carinho', x => { rel('diretoria', 3); x.p.mo += 8; return 'O presidente saiu satisfeito. Por enquanto.'; }]] },
  { id: 'juizamigo', se: () => nv() < 5, t: () => 'Um sujeito se oferece para "conversar com o juiz" do próximo jogo.', o: [
    ['Denunciar', () => { rel('imprensa', 5); W.tec.xp += 15; return 'Você fez o certo. Sua reputação cresceu.'; }],
    ['Mandar embora', () => { W.tec.xp += 5; return 'Aqui se ganha na bola.'; }]] },
  { id: 'curso', se: () => 1, t: () => 'Um ex-treinador famoso dá uma palestra na cidade neste sábado.', o: [
    ['Ir e fazer perguntas', () => { W.tec.xp += 30; return 'Caderno cheio de ideias. Você ganhou experiência.'; }],
    ['Levar o elenco', () => { W.tec.xp += 12; moral(3); W.tec.entrosa = clamp(W.tec.entrosa + 3, 0, 100); return 'O grupo gostou de sair da rotina.'; }],
    ['Descansar', () => { elenco(meu()).forEach(p => p.en = Math.min(100, p.en + 6)); return 'Todo mundo descansou.'; }]] },
  { id: 'tvlocal', se: () => nv() >= 2, t: () => 'Uma emissora quer gravar os bastidores do clube por uma semana.', o: [
    ['Autorizar', () => { const v = nice(ref$() * rnd(.8, 1.8)); caixa(v, 'Patrocínio'); W.tec.entrosa = clamp(W.tec.entrosa - 3, 0, 100); rel('imprensa', 6); return `Cachê de ${din(v)}, com um pouco de distração no treino.`; }],
    ['Negar', () => { rel('imprensa', -4); W.tec.entrosa = clamp(W.tec.entrosa + 2, 0, 100); return 'Semana tranquila de trabalho.'; }]] },
  { id: 'amuleto', se: () => nv() < 5, t: () => 'Um cachorro caramelo adotou o time e invade todos os treinos.', o: [
    ['Virou mascote', () => { rel('torcida', 6); moral(4); return 'Caramelo ganhou camisa e uma legião de fãs.'; }],
    ['Achar um lar para ele', () => { rel('torcida', 2); return 'A tia da cantina levou o Caramelo para casa.'; }]] },
  { id: 'capitao', se: () => 1, p: () => pj(p => p.a >= 29), t: x => `${x.p.n}, um dos mais velhos, sugere mudar o treino da semana.`, o: [
    ['Aceitar a sugestão', () => { rel('elenco', 5); if (R() < .6) { moral(3); return 'O treino rendeu e o grupo se sentiu ouvido.'; } return 'O treino foi fraco, mas o grupo gostou.'; }],
    ['Manter o plano', () => { if (sorte('tatica', .4)) { W.tec.entrosa = clamp(W.tec.entrosa + 4, 0, 100); return 'Seu plano funcionou e todos viram.'; } rel('elenco', -3); return 'Silêncio constrangedor no vestiário.'; }]] },
];
