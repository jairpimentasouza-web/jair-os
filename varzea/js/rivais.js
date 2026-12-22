/* Rivalidades e clássicos.
   W.riv['idMenor-idMaior'] = { n: nome do clássico, b: calor de base, q: calor atual (0 a 100), r: [vitórias do menor, empates, vitórias do maior], u: últimos jogos, a: criada pelo jogo }
   W.cla (de cada técnico) = { s: jogo já anunciado, m: postura escolhida, ap: aposta, k: chave, rc: [v, e, d] do ano, ult: último clássico, dec: ano em que declarou um rival } */
const CLASSICOS = `Flamengo|Fluminense|Fla-Flu|3
Flamengo|Vasco da Gama|Clássico dos Milhões|3
Fluminense|Vasco da Gama|Clássico dos Gigantes|3
Botafogo|Flamengo|Clássico da Rivalidade|3
Botafogo|Fluminense|Clássico Vovô|3
Botafogo|Vasco da Gama|Clássico da Amizade|2
Bangu|Campo Grande||2
America|Bangu||2
Bonsucesso|Olaria||2
Olaria|Madureira||2
Madureira|Bonsucesso||1
Americano|Goytacaz|Goyta-Cano|3
Serrano|Petrópolis||2
Volta Redonda|Barra Mansa||2
Friburguense|Serrano||1
Corinthians|Palmeiras|Dérbi Paulista|3
Corinthians|São Paulo|Majestoso|3
Palmeiras|São Paulo|Choque-Rei|3
Corinthians|Santos|Clássico Alvinegro|3
Santos|São Paulo|San-São|3
Palmeiras|Santos|Clássico da Saudade|3
Guarani|Ponte Preta|Dérbi Campineiro|3
Novorizontino|Mirassol||1
Santo André|São Bernardo||2
Santos|Portuguesa Santista||1
Noroeste|Marília||2
São José-SP|Taubaté||2
Botafogo-SP|Ferroviária||1
Portuguesa|Juventus-SP||2
Atlético Mineiro|Cruzeiro|Clássico Mineiro|3
América Mineiro|Atlético Mineiro||2
América Mineiro|Cruzeiro||2
Uberaba|Uberlândia||2
Athletic|São João del-Rei||1
Mamoré|URT||2
Grêmio|Internacional|Grenal|3
Caxias|Juventude|Ca-Ju|3
Brasil de Pelotas|Pelotas|Bra-Pel|3
Bagé|Guarany de Bagé|Ba-Gua|3
Passo Fundo|Gaúcho||2
Santa Cruz-RS|Avenida|Ave-Cruz|2
Novo Hamburgo|Aimoré||2
Bahia|Vitória|Ba-Vi|3
Bahia de Feira|Fluminense de Feira||2
Galícia|Bahia||1
Athletico Paranaense|Coritiba|Atletiba|3
Paraná Clube|Coritiba||2
Paraná Clube|Athletico Paranaense||2
Londrina|Maringá|Clássico do Café|2
Galo Maringá|Maringá||1
Cianorte|Maringá||1
Avaí|Figueirense|Clássico de Florianópolis|3
Chapecoense|Criciúma||2
Joinville|Criciúma||2
Brusque|Carlos Renaux||2
Blumenau|Metropolitano||2
Marcílio Dias|Barra-SC||1
Goiás|Vila Nova|Derby do Cerrado|3
Atlético Goianiense|Goiás||3
Atlético Goianiense|Vila Nova||2
Atlético Goianiense|Goiânia||1
Anapolina|Anápolis||3
Grêmio Anápolis|Anápolis||1
Ceará|Fortaleza|Clássico-Rei|3
Ceará|Ferroviário||2
Ferroviário|Fortaleza||2
Icasa|Guarani de Juazeiro||2
Crato|Icasa||1
Santa Cruz|Sport|Clássico das Multidões|3
Náutico|Sport|Clássico dos Clássicos|3
Náutico|Santa Cruz|Clássico das Emoções|3
América-PE|Náutico||1
Central|Porto-PE||2
Paysandu|Remo|Re-Pa|3
Remo|Tuna Luso||1
Paysandu|Tuna Luso||1
São Francisco-PA|São Raimundo-PA|Rai-Fran|3
Mixto|Operário VG|Clássico dos Milhões mato-grossense|3
Cuiabá|Mixto||2
Sinop|Sorriso||1
União Rondonópolis|Mixto||1
CRB|CSA|Clássico das Multidões alagoano|3
ASA|CRB||1
ASA|CSA||1
Fast Clube|Nacional-AM||2
Nacional-AM|São Raimundo-AM||2
Amazonas|Manaus||2
Campinense|Treze|Clássico dos Maiorais|3
Botafogo-PB|Treze||2
Botafogo-PB|Campinense||2
Auto Esporte-PB|Botafogo-PB|Botauto|2
Nacional de Patos|Esporte de Patos||2
ABC|América-RN|Clássico-Rei potiguar|3
Alecrim|América-RN||1
ABC|Alecrim||1
Baraúnas|Potiguar de Mossoró|Potiba|3
Moto Club|Sampaio Corrêa|Superclássico|3
Maranhão|Sampaio Corrêa||2
Maranhão|Moto Club||2
Brasiliense|Gama||3
Ceilândia|Taguatinga||1
Flamengo-PI|River-PI|Rivengo|3
Piauí|River-PI||2
Confiança|Sergipe||3
Itabaiana|Sergipe||2
Comercial-MS|Operário-MS|Comerário|3
Desportiva Ferroviária|Rio Branco-ES||3
Rio Branco-ES|Vitória-ES|Vi-Rio|2
Atlético Roraima|Baré|Bareima|2
Independência|Rio Branco-AC||2
Boca Juniors|River Plate|Superclássico|3
Independiente|Racing|Clássico de Avellaneda|3
Huracán|San Lorenzo||3
Nacional|Peñarol|Clássico Uruguaio|3
Colo-Colo|Universidad de Chile|Superclássico Chileno|3
Universidad Católica|Universidad de Chile||2
Cerro Porteño|Olimpia|Superclássico Paraguaio|3
Alianza Lima|Universitario|Superclássico Peruano|3
Independiente Santa Fe|Millonarios||3
Barcelona-EQU|Emelec|Clásico del Astillero|3
Bolívar|The Strongest||3
Everton|Liverpool|Dérbi de Merseyside|3
Liverpool|Manchester United||3
Manchester City|Manchester United|Dérbi de Manchester|3
Arsenal|Tottenham|Dérbi do Norte de Londres|3
Chelsea|Tottenham||2
Arsenal|Chelsea||2
Chelsea|Fulham||2
Brentford|Fulham||1
Brentford|Queens Park Rangers||2
Newcastle United|Sunderland|Tyne-Wear|3
Middlesbrough|Sunderland||2
Aston Villa|Birmingham City|Dérbi de Birmingham|3
West Bromwich Albion|Wolverhampton|Black Country|3
Portsmouth|Southampton||3
Ipswich Town|Norwich City||3
Cardiff City|Swansea City|Dérbi Galês|3
Bristol City|Cardiff City||2
Leeds United|Manchester United||2
Leeds United|Sheffield United||2
Brighton|Crystal Palace||3
Derby County|Nottingham Forest||3
Blackburn Rovers|Burnley||3
Millwall|West Ham United||3
Charlton Athletic|Millwall||2
Bolton Wanderers|Preston North End||1
Barcelona|Real Madrid|El Clásico|3
Atlético de Madrid|Real Madrid|Dérbi de Madri|3
Barcelona|Espanyol|Dérbi da Catalunha|3
Real Betis|Sevilla|Dérbi de Sevilha|3
Athletic Bilbao|Real Sociedad|Dérbi Basco|3
Celta de Vigo|Deportivo La Coruña|Dérbi Galego|3
Levante|Valencia||2
Valencia|Villarreal||2
Alavés|Athletic Bilbao||1
Osasuna|Real Sociedad||1
Real Oviedo|Sporting Gijón|Dérbi das Astúrias|3
Las Palmas|Tenerife|Dérbi das Canárias|3
Getafe|Leganés||2
Granada|Málaga||2
Elche|Eldense||1
Internazionale|Milan|Dérbi de Milão|3
Internazionale|Juventus|Dérbi da Itália|3
Juventus|Milan||2
Juventus|Torino|Dérbi de Turim|3
Lazio|Roma|Dérbi de Roma|3
Genoa|Sampdoria|Dérbi da Lanterna|3
Napoli|Roma||2
Juventus|Napoli||2
Fiorentina|Juventus||2
Bologna|Fiorentina||2
Hellas Verona|Vicenza||2
Empoli|Pisa||2
Palermo|Catanzaro||1
Avellino|Benevento||2
Modena|Parma||2
Bayern de Munique|Borussia Dortmund|Der Klassiker|3
Borussia Dortmund|Schalke 04|Dérbi do Ruhr|3
Hamburgo|St. Pauli|Dérbi de Hamburgo|3
Hamburgo|Werder Bremen|Dérbi do Norte|3
Borussia Mönchengladbach|Colônia 1. FC||3
Bayer Leverkusen|Colônia 1. FC||2
Hertha Berlim|Union Berlin|Dérbi de Berlim|3
Eintracht Braunschweig|Hannover 96||3
Karlsruher|Stuttgart||2
Greuther Fürth|Nürnberg||3
Bayern de Munique|Nürnberg||1
Kaiserslautern|Mainz 05||2
Darmstadt 98|Eintracht Frankfurt||2
Dynamo Dresden|Magdeburg||2
Arminia Bielefeld|Osnabrück||1
Olympique de Marseille|Paris Saint-Germain|Le Classique|3
Lyon|Saint-Étienne|Dérbi do Ródano|3
Lens|Lille|Dérbi do Norte da França|3
Nantes|Rennes||2
Brest|Rennes||2
Brest|Guingamp||1
Metz|Nancy||3
Monaco|Nice||2
Lyon|Olympique de Marseille||2
Paris FC|Paris Saint-Germain||1
Paris FC|Red Star||1
Boulogne|Dunkerque||1
Benfica|Sporting|Dérbi de Lisboa|3
Benfica|Porto|O Clássico|3
Porto|Sporting||3
Braga|Vitória de Guimarães|Dérbi do Minho|3
Marítimo|Nacional da Madeira|Dérbi da Madeira|3
Farense|Portimonense|Dérbi do Algarve|2
Fenerbahçe|Galatasaray|Dérbi Intercontinental|3
Beşiktaş|Galatasaray||3
Beşiktaş|Fenerbahçe||3
Olympiacos|Panathinaikos|Dérbi dos Eternos|3
AEK Atenas|Panathinaikos||2
Ajax|Feyenoord|De Klassieker|3
Ajax|PSV||2
Anderlecht|Club Brugge||2
Slavia Praga|Sparta Praga|Dérbi de Praga|3
CSKA Sofia|Levski Sofia|Dérbi Eterno|3
Dinamo Zagreb|Hajduk Split|Dérbi Eterno Croata|3`.split('\n').map(l => l.split('|'));

const chR = (a, b) => a < b ? a + '-' + b : b + '-' + a, rival = (a, b) => W.riv && W.riv[chR(a, b)];
const novaRiv = (a, b, n, i, au) => { const k = chR(a, b); if (a === b || W.riv[k]) return W.riv[k]; return W.riv[k] = { n: n || '', b: [0, 30, 52, 75][i], q: [0, 30, 52, 75][i], r: [0, 0, 0], u: [], ...(au ? { a: 1 } : {}) }; };
/* clássicos conhecidos e, para quem ficou sem nenhum, um vizinho de força parecida */
function poeRivais() {
  if (W.riv) return; W.riv = {}; const id = Object.fromEntries(W.clubes.map(c => [c.n, c.id])), tem = new Set();
  for (const [a, b, n, i] of CLASSICOS) if (id[a] !== undefined && id[b] !== undefined) { novaRiv(id[a], id[b], n, +i); tem.add(id[a]); tem.add(id[b]); }
  const g = {}; W.clubes.forEach(c => { if (!c.div.sel && !c.div.int && !c.b2) (g[c.uf + (c.div.rj && c.div.rj[0] === 'A' ? '*' : '')] ||= []).push(c); });
  for (const l of Object.values(g)) for (const c of l) if (!tem.has(c.id)) { const p = x => Math.abs(x.s - c.s) + (x.cid && x.cid === c.cid ? -14 : 0) + (tem.has(x.id) ? 9 : 0), r = l.filter(x => x !== c).sort((x, y) => p(x) - p(y))[0]; if (r) { novaRiv(c.id, r.id, '', 1, 1); tem.add(c.id); tem.add(r.id); } }
}
const rivaisDe = id => Object.entries(W.riv).filter(([k]) => k.split('-').includes(String(id))).map(([k, r]) => { const [a, b] = k.split('-').map(Number); return { k, r, c: clube(a === id ? b : a), rc: a === id ? r.r : r.r.slice().reverse() }; }).filter(x => x.c).sort((x, y) => y.r.q - x.r.q);
const nomeR = (r, a, b) => r.n || `${clube(a).n} x ${clube(b).n}`, tempR = q => q > 80 ? 'pegando fogo' : q > 60 ? 'quente' : q > 38 ? 'acesa' : 'morna';
const cla = () => W.cla || (W.cla = { rc: [0, 0, 0] });
const esquenta = (r, v) => { r.q = clamp(r.q + v, 5, 100); };
const historico = (r, a, b) => { const men = a < b, x = men ? r.r : r.r.slice().reverse(); return `${x[0]} vitória${x[0] === 1 ? '' : 's'}, ${x[1]} empate${x[1] === 1 ? '' : 's'} e ${x[2]} derrota${x[2] === 1 ? '' : 's'}`; };
const claKey = m => W.ano * 1000 + m.s;

/* guarda o resultado de todo clássico oficial, também os simulados */
function anotaR(m) {
  const r = rival(m.h, m.a); if (!r || m.c === 'AMI') return null; const men = m.h < m.a, v = m.gh === m.ga ? 1 : (m.gh > m.ga) === men ? 0 : 2; r.r[v]++;
  if (humano(m.h) || humano(m.a)) { r.u.unshift([W.ano, m.h, m.gh, m.ga, compDe(m.c).n]); r.u.length = Math.min(r.u.length, 6); } return r;
}

/* ---------- semana do clássico ---------- */
const POSTURAS = [
  ['Provocar o rival', 'pro', 'A torcida adorou. O vestiário do rival também leu.'],
  ['Respeitar o adversário', 'res', 'Entrevista sem polêmica. A imprensa elogiou.'],
  ['Fechar o treino e ensaiar', 'fec', 'Portão trancado, jogada ensaiada e repórter reclamando na calçada.'],
  ['Abrir o treino para a torcida', 'abr', 'Festa no treino. O time se cansou um pouco, mas o estádio vai encher.'],
  ['Apostar um churrasco com o técnico rival', 'apo', 'Aposta fechada: quem perder paga a carne para os dois elencos.']];
const CHAMADAS = [a => `O técnico do ${a} disse que o seu time não aguenta 90 minutos.`, a => `A torcida do ${a} pichou o muro do seu treino.`, a => `Um ex-jogador do ${a} garantiu goleada na televisão.`, () => 'A cidade não fala de outra coisa.', a => `O presidente do ${a} prometeu prêmio dobrado ao elenco.`, () => 'Os ingressos estão voando.'];
function semanaRival(sem) {
  const C = cla(), m = proximo(); for (const x of rivaisDe(W.meu)) x.r.q += (x.r.b - x.r.q) * .012;
  if (W.pendEv || !m || m.s > W.dia + 1 || m.c === 'AMI' || m.h !== W.meu && m.a !== W.meu) return; const r = rival(m.h, m.a), a = m.h === W.meu ? m.a : m.h; if (!r || C.s === claKey(m) || claKey(m) - C.s < 5) return; // sem repetir a conversa em semanas seguidas
  C.s = claKey(m); C.m = ''; W.pendEv = { k: 'classico', c: -8, t: `${nomeR(r, m.h, m.a)} nesta semana. ${pick(CHAMADAS)(clube(a).n)} Como você responde?` };
}
function postura(i) {
  const C = cla(), m = proximo(), [, k, t] = POSTURAS[i] || POSTURAS[1], r = m && rival(m.h, m.a); C.m = k; if (!r) return t;
  if (k === 'pro') { rel('torcida', 4); rel('imprensa', 2); esquenta(r, 7); } else if (k === 'res') { rel('imprensa', 3); rel('diretoria', 1); esquenta(r, -3); } else if (k === 'fec') { rel('imprensa', -4); W.tec.entrosa = clamp(W.tec.entrosa + 4, 0, 100); } else if (k === 'abr') { rel('torcida', 5); elenco(meu()).forEach(p => p.en = clamp(p.en - 3, 0, 100)); } else esquenta(r, 3);
  return t;
}
/* postura do técnico humano que comanda o clube id neste jogo */
const claDe = (id, m) => { const o = id === W.meu ? W.cla : W.outro && id === W.outro.meu ? W.outro.cla : null; return o && o.s === claKey(m) ? o.m : ''; };
const publicoR = m => { const r = rival(m.h, m.a); return r ? 1 + r.q * .0045 + (claDe(m.h, m) === 'abr' ? .1 : 0) : 1; };
/* clássico não tem favorito: o mais fraco se aproxima, a disciplina cai e a postura pesa */
function preparaR(P) {
  const m = P.m, r = P.r = rival(m.h, m.a); P.nervo = 1; if (!r) return; const am = m.c === 'AMI' ? .5 : 1; P.nervo = 1 + r.q * .0045 * am; const [H, A] = P.s, d = forcaClube(P.H) - forcaClube(P.A); (d > 0 ? A : H).bon += clamp(Math.abs(d) * .0011 * r.q / 100, 0, .018) * am;
  for (const S of P.s) { const k = claDe(S.c.id, m); if (k === 'pro') { S.bon += .008; P.s[1 - S.i].bon += .01; P.nervo += .12; } if (k === 'fec') S.bon += .009; if (k === 'abr' && !P.neutro) S.bon += .004; }
}
const abreR = P => P.r ? pick([`Dia de clássico: ${nomeR(P.r, P.m.h, P.m.a)}! O estádio treme.`, `${nomeR(P.r, P.m.h, P.m.a)}: papel picado, bandeirão e ninguém sentado.`, `É ${nomeR(P.r, P.m.h, P.m.a)}! O primeiro carrinho já levantou a arquibancada.`]) : '';

/* ---------- depois do clássico ---------- */
function depoisR(P, res, gf, gc, seg) {
  const m = P.m, r = rival(m.h, m.a); if (!r || m.c === 'AMI') return; const C = cla(), O = P.s[1 - P.u].c, k = q => q * (.5 + r.q / 100), pos = claDe(W.meu, m), n = nomeR(r, m.h, m.a), c = compDe(m.c), mata = c.et[m.e].t === 'K';
  if (!seg) { anotaR(m); const verm = P.st[0].ver + P.st[1].ver; esquenta(r, 2 + verm * 5 + (mata ? 6 : 0) + (Math.abs(gf - gc) > 2 ? 5 : 0) + (P.duelo ? 4 : 0)); }
  C.rc[res > 0 ? 0 : res ? 2 : 1]++; rel('torcida', k(res > 0 ? 8 : res ? -8 : 0)); rel('diretoria', k(res * 3)); rel('imprensa', k(res * 2)); moral(res * 3); if (res > 0) W.tec.xp += 12;
  if (pos === 'pro') { if (res > 0) { rel('torcida', 5); rel('imprensa', 3); } else if (res < 0) { rel('torcida', -5); rel('elenco', -3); rel('imprensa', -3); noticia(`A provocação virou piada: o ${O.n} comemorou imitando você.`, 'ruim'); } }
  if (pos === 'apo') { if (res > 0) { moral(5); rel('elenco', 4); noticia(`O técnico do ${O.n} pagou o churrasco. O elenco repetiu o prato.`, 'bom'); } else if (res < 0) { caixa(-nice(ref$() * .25), 'Elenco'); rel('elenco', -1); noticia('Aposta perdida: a carne saiu do caixa do clube.', 'ruim'); } }
  const x = rivaisDe(W.meu).find(q => q.c === O), us = r.u.filter(u => u[1] === W.meu || u[1] === O.id).map(u => { const d = u[2] - u[3]; return Math.sign(u[1] === W.meu ? d : -d); }); let sq = 0; while (sq < us.length && us[sq] === res) sq++;
  noticia(`${n}: ${gf} x ${gc}. ${res > 0 ? sq >= 3 ? `O ${O.n} virou freguês: ${sq} vitórias seguidas.` : gf - gc > 2 ? 'Goleada para entrar na história.' : 'A cidade é sua nesta semana.' : res ? sq >= 3 ? `${sq} derrotas seguidas no clássico: a torcida perdeu a paciência.` : 'Semana difícil para sair na rua.' : 'Ninguém ficou satisfeito.'}`, res > 0 ? 'bom' : res ? 'ruim' : '');
  if (res < 0 && sq >= 3) rel('diretoria', -4); C.ult = { d: W.ano * 100 + W.dia, res, c: O.id, g: gf - gc }; C.m = ''; return x;
}
/* mata-mata, expulsões e goleadas contra o mesmo clube criam rivalidade nova */
function nasceR(P, res) {
  const m = P.m; if (m.c === 'AMI' || rival(m.h, m.a) || clube(m.h).div.sel) return; const c = compDe(m.c), e = c.et[m.e], v = (e.t === 'K' ? /^final/i.test(e.n) ? 2 : 1 : 0) + (P.st[0].ver + P.st[1].ver) * .5 + (Math.abs(m.gh - m.ga) > 3 ? .5 : 0) + (P.duelo ? .5 : 0); if (!v) return;
  const O = P.s[1 - P.u].c, C = cla(), ac = C.ac = C.ac || {}; ac[O.id] = +((ac[O.id] || 0) + v).toFixed(1); if (ac[O.id] >= 4) { delete ac[O.id]; novaRiv(W.meu, O.id, '', 1); esquenta(rival(W.meu, O.id), 15); noticia(`Nasceu uma rivalidade: ${meu().n} e ${O.n} não se bicam mais.`, 'tit'); }
}
function declaraR(id) {
  const C = cla(); if (rival(W.meu, id)) return 'Vocês já são rivais.'; if (C.dec === W.ano) return 'Você já declarou um rival neste ano.'; C.dec = W.ano; novaRiv(W.meu, id, '', 1); rel('torcida', 2); rel('imprensa', 2); noticia(`${W.tec.n} declarou o ${clube(id).n} como rival. Os próximos jogos prometem.`, 'bom'); return `Agora ${clube(id).n} é rival do seu clube.`;
}
/* venda, compra e troca de clube entre rivais */
function negocioR(p, id, compra) {
  const r = rival(W.meu, id); if (!r) return ''; const f = (.4 + r.q / 100) * clamp(1 + (forca(p) - meu().s) * .08, .3, 1.8); esquenta(r, 4); const n = clube(id).n;
  if (compra) { rel('torcida', 3 * f); p.mo = clamp(p.mo - 6, 5, 100); noticia(`${p.n} trocou o ${n} pelo rival. Lá já queimaram camisa.`, 'bom'); return ''; }
  rel('torcida', -9 * f); rel('imprensa', -2 * f); noticia(`${p.n} foi vendido ao rival ${n}. A torcida está revoltada.`, 'ruim'); return ' A torcida não perdoou a venda ao rival.';
}
/* balanço do ano: quem manda nos clássicos */
function fechaR() { if (W.meu < 0 || W.soCopa) return; const C = cla(), [v, e, d] = C.rc, j = v + e + d; if (j > 1 && v / j >= .6) { rel('torcida', 6); W.tec.rep = clamp(W.tec.rep + 1.5, 0, 100); noticia(`Rei dos clássicos: ${v} vitória${v > 1 ? 's' : ''} em ${j} jogos contra rivais.`, 'tit'); } else if (j > 1 && !v) { rel('torcida', -4); noticia(`Nenhuma vitória em ${j} clássicos no ano.`, 'ruim'); } C.rc = [0, 0, 0]; for (const i in C.ac) if ((C.ac[i] /= 2) < .5) delete C.ac[i]; }
const claRec = res => { const u = W.cla && W.cla.ult; return u && Math.sign(u.res) === res && W.ano * 100 + W.dia - u.d < 4; };
