/* Outros estaduais: nove estados com 1ª e 2ª divisões e copa estadual.
   Linha só com o nome = clube que já existe nas listas nacionais; as outras: nome|cor1|cor2|força|estádio|capacidade|cidade.
   f: fórmula da 1ª divisão. 'U' tabela única com r rodadas; 'C' dois grupos que se enfrentam. k: quantos avançam. d: vagas na Série D. */
const ESTADOS = {
  SP: { n: 'São Paulo', n1: 'Paulista Série A1', n2: 'Paulista Série A2', cp: 'Copa Paulista', f: 'U', r: 8, k: 8, d: 5, b: [52, 46], t: [`
Botafogo-SP
Capivariano
Corinthians
Ferroviária
Novorizontino
Guarani
Mirassol
Noroeste
Palmeiras
Portuguesa
Red Bull Bragantino
Santos
São Bernardo
São Paulo
Primavera|c8102e|111111|49|Cícero de Souza Marques|12000|Indaiatuba
Juventus-SP|7a1f2b|ffffff|47|Rua Javari|4000|São Paulo`, `
Ponte Preta
Velo Clube
Água Santa
Inter de Limeira
Ituano
Santo André
XV de Piracicaba
Linense|c8102e|ffffff|46|Gilbertão|15770|Lins
Monte Azul|0b3a8f|ffffff|44|Ninho do Azulão|11109|Monte Azul Paulista
Osasco Sporting|0b3a8f|f0641e|44|José Liberatti|12430|Osasco
São José-SP|0b3a8f|f7c600|47|Martins Pereira|12234|São José dos Campos
Sertãozinho|7a1f2b|ffffff|44|Frederico Dalmaso|7000|Sertãozinho
Taubaté|0b3a8f|ffffff|45|Joaquinzão|9600|Taubaté
Votuporanguense|111111|ffffff|46|Plínio Marin|8000|Votuporanga
Portuguesa Santista|c8102e|00703c|45|Ulrico Mursa|7635|Santos
Marília|0b7fc0|ffffff|45|Bento de Abreu|15010|Marília`] },
  MG: { n: 'Minas Gerais', n1: 'Mineiro Módulo I', n2: 'Mineiro Módulo II', cp: 'Taça Minas Gerais', f: 'C', k: 8, d: 4, b: [49, 42], t: [`
Atlético Mineiro
Pouso Alegre
North|0b2a5b|f7c600|46|José Maria Melo|5000|Montes Claros
Tombense
Betim
Villa Nova-MG
Cruzeiro
América Mineiro
URT|0b3a8f|ffffff|45|Zama Maciel|4858|Patos de Minas
Uberlândia
Itabirito|0b3a8f|c8102e|46|Arena do Jacaré|18000|Itabirito
Democrata-SL|c8102e|ffffff|43|Arena do Jacaré|18000|Sete Lagoas`, `
Athletic
Democrata-GV
São João del-Rei|c8102e|111111|38|Joaquim Portugal|4000|São João del-Rei
Aymorés|0b3a8f|ffffff|41|Mário Helênio|31863|Ubá
Coimbra|00703c|c8102e|41|Flávio Pentagna Guimarães|600|Contagem
Valeriodoce|c8102e|ffffff|39|Israel Pinheiro|5000|Itabira
Boa Esporte|c8102e|111111|42|Coleto de Paula|15471|Ituiutaba
Guarani-MG|c8102e|ffffff|40|Farião|4181|Divinópolis
Mamoré|00703c|ffffff|40|Bernardo Rubinger|10252|Patos de Minas
Paracatu|0b3a8f|f7c600|39|Frei Norberto|3000|Paracatu
Patrocinense|7a1f2b|ffffff|42|Pedro Alves do Nascimento|10250|Patrocínio
Uberaba|c8102e|ffffff|42|Uberabão|15306|Uberaba`] },
  RS: { n: 'Rio Grande do Sul', n1: 'Gaúcho', n2: 'Gaúcho Série A2', cp: 'Copa FGF', f: 'C', k: 8, d: 4, b: [49, 41], t: [`
Grêmio
Internacional
Juventude
Caxias
Ypiranga de Erechim
Guarany de Bagé
São José-RS
São Luiz
Brasil de Pelotas
Monsoon|0b3a8f|f0641e|44|Passo D'Areia|13000|Porto Alegre
Novo Hamburgo|0b3a8f|ffffff|45|Estádio do Vale|5196|Novo Hamburgo
Passo Fundo|c8102e|00703c|44|Vermelhão da Serra|16000|Passo Fundo`, `
Avenida|00703c|ffffff|42|Eucaliptos|3000|Santa Cruz do Sul
Inter de Santa Maria|c8102e|ffffff|42|Presidente Vargas|4000|Santa Maria
Aimoré|0b3a8f|ffffff|42|Cristo Rei|10000|São Leopoldo
Apafut|00703c|f7c600|37|Campo do Sesi|5000|Caxias do Sul
Bagé|f7c600|111111|40|Pedra Moura|10000|Bagé
Brasil de Farroupilha|c8102e|00703c|38|Castanheiras|4500|Farroupilha
Esportivo|0b3a8f|ffffff|41|Montanha dos Vinhedos|15000|Bento Gonçalves
Gaúcho|00703c|ffffff|40|Wolmar Salton|3338|Passo Fundo
Glória|0b3a8f|f7c600|40|Altos da Glória|8000|Vacaria
Guarani-VA|c8102e|00703c|39|Edmundo Feix|3000|Venâncio Aires
Pelotas|0b3a8f|f7c600|43|Boca do Lobo|15478|Pelotas
Santa Cruz-RS|111111|ffffff|40|Plátanos|3500|Santa Cruz do Sul
União Frederiquense|00703c|c8102e|39|Arena União|3000|Frederico Westphalen
Veranópolis|0b3a8f|c8102e|40|Antônio David Farina|4720|Veranópolis`] },
  PR: { n: 'Paraná', n1: 'Paranaense', n2: 'Paranaense 2ª Divisão', cp: 'Taça FPF', f: 'C', k: 8, mg: 1, d: 5, b: [48, 40], t: [`
Athletico Paranaense
Cianorte
Londrina
Maringá
Paraná Clube
São-Joseense|0b3a8f|c8102e|45|Estádio do Pinhão|4047|São José dos Pinhais
Azuriz
FC Cascavel
Coritiba
Foz do Iguaçu
Operário-PR
Paranavaí|c8102e|ffffff|42|Waldemiro Wagner|25000|Paranavaí`, `
Andraus|f0641e|0b3a8f|41|Estádio do Atlético|3000|Campo Largo
Galo Maringá|111111|ffffff|41|Willie Davids|21000|Maringá
Araucária|f7c600|0b3a8f|38|Gigante do Itiberê|12000|Araucária
Laranja Mecânica|f0641e|111111|39|Estádio dos Pássaros|10440|Arapongas
Nacional-PR|0b3a8f|ffffff|38|José Carlos Galbier|3000|Campo Mourão
Patriotas|0b3a8f|c8102e|38|Atílio Gionédis|4000|Curitiba
Rio Branco-PR|c8102e|ffffff|40|Gigante do Itiberê|12000|Paranaguá
Toledo|0b3a8f|c8102e|39|14 de Dezembro|15280|Toledo`] },
  SC: { n: 'Santa Catarina', n1: 'Catarinense', n2: 'Catarinense Série B', cp: 'Copa Santa Catarina', f: 'U', r: 9, k: 8, d: 5, b: [48, 40], t: [`
Avaí
Barra-SC
Brusque
Camboriú
Chapecoense
Criciúma
Hercílio Luz
Marcílio Dias
Santa Catarina
Concórdia|00703c|ffffff|45|Domingos Machado de Lima|5000|Concórdia`, `
Figueirense
Joinville
Carlos Renaux|c8102e|ffffff|42|Augusto Bauer|5000|Brusque
Atlético Tubarão|0b3a8f|c8102e|40|Domingos Gonzales|5000|Tubarão
Blumenau|00703c|c8102e|39|Monumental do Sesi|6000|Blumenau
Caravaggio|0b3a8f|ffffff|40|Estádio da Montanha|3000|Nova Veneza
Fluminense de Joinville|7a1f3d|00613c|37|Sadalla Amin Ghanem|3000|Joinville
Guarani de Palhoça|c8102e|0b3a8f|38|Renato Silveira|3000|Palhoça
Metropolitano|00703c|ffffff|40|Monumental do Sesi|6000|Blumenau
Nação|f7c600|00703c|39|Arena Joinville|17515|Araquari`] },
  GO: { n: 'Goiás', n1: 'Goiano', n2: 'Goiano 2ª Divisão', cp: 'Copa Goiás', f: 'U', r: 8, k: 8, d: 5, b: [47, 39], t: [`
Agro
Anápolis
Anapolina
Aparecidense
Atlético Goianiense
CRAC
Goiás
Goiatuba
Vila Nova
Goianésia|0b3a8f|ffffff|43|Valdeir José de Oliveira|8100|Goianésia
Jataiense|c8102e|0b3a8f|42|Arapucão|17000|Jataí
Rio Verde|00703c|ffffff|42|Velosão|6000|Rio Verde`, `
Inhumas
Centro Oeste|0b7fc0|ffffff|39|Estádio do Centro Oeste|3000|Goiás
Goiânia|111111|ffffff|41|Olímpico Pedro Ludovico|13500|Goiânia
Grêmio Anápolis|0b3a8f|111111|40|Jonas Duarte|10707|Anápolis
Morrinhos|c8102e|ffffff|39|João Vilela|5000|Morrinhos
Trindade|c8102e|0b3a8f|38|Abrão Manoel da Costa|5000|Trindade
Crixás|f7c600|00703c|37|Estádio de Crixás|3000|Crixás
Bom Jesus|00703c|ffffff|39|Marcelo Marques|3000|Bom Jesus de Goiás
Mineiros|0b3a8f|f7c600|37|Odilon Flores|3000|Mineiros
Tupy|111111|ffffff|36|Estádio do Tupy|3000|Jussara`] },
  BA: { n: 'Bahia', n1: 'Baiano', n2: 'Baiano 2ª Divisão', cp: 'Copa Governador', f: 'U', r: 9, k: 4, d: 4, b: [46, 38], t: [`
Bahia
Vitória
Jacuipense
Juazeirense
Porto-BA
Feira Forte|0b3a8f|f7c600|41|Arena Cajueiro|7000|Feira de Santana
Fluminense de Feira|7a1f3d|00613c|43|Joia da Princesa|16274|Feira de Santana
Galícia|0b3a8f|ffffff|42|Arena Cajueiro|7000|Salvador
Jequié|f7c600|0b3a8f|43|Waldomirão|5000|Jequié
SSA|111111|0b7fc0|41|Carneirão|9000|Salvador`, `
Atlético de Alagoinhas
Bahia de Feira
Barreiras|00703c|f7c600|38|Geraldão|5000|Barreiras
Grapiúna|c8102e|ffffff|36|Joia da Princesa|16274|Itabuna
Jacobina|c8102e|111111|37|José Rocha|4000|Jacobina
Leônico|00703c|c8102e|35|Arena Cajueiro|5000|Salvador
Redenção|0b3a8f|c8102e|35|Waldomirão|4000|Salvador
Sertão|f0641e|111111|36|Arena Cajueiro|5000|Feira de Santana`] },
  PE: { n: 'Pernambuco', n1: 'Pernambucano', n2: 'Pernambucano Série A2', cp: 'Copa Pernambuco', f: 'U', r: 9, k: 4, d: 4, b: [45, 36], t: [`
Sport
Náutico
Santa Cruz
Retrô
Maguary
Decisão Goiana
Central
Vitória das Tabocas|c8102e|0b3a8f|40|Arena de Pernambuco|44300|Vitória de Santo Antão
Petrolina|f7c600|00703c|42|Paulo Coelho|5000|Petrolina
Afogados|0b3a8f|f0641e|41|Vianão|1735|Afogados da Ingazeira`, `
Salgueiro|c8102e|00703c|41|Cornélio de Barros|10240|Salgueiro
América-PE|00703c|ffffff|38|Grito da República|12500|Recife
Porto-PE|0b3a8f|c8102e|38|Antônio Inácio de Souza|6000|Caruaru
Ypiranga-PE|0b3a8f|ffffff|37|Limeirão|5039|Santa Cruz do Capibaribe
Serrano-PE|f7c600|0b3a8f|37|Nildo Pereira|3500|Serra Talhada
Íbis|c8102e|111111|32|Ademir Cunha|12500|Paulista
Belo Jardim|0b3a8f|f7c600|37|Mendonção|7050|Belo Jardim
Atlético Pernambucano|c8102e|111111|34|José Vareda|3500|Vicência
Centro Limoeirense|c8102e|ffffff|35|José Vareda|3500|Limoeiro
Sete de Setembro|00703c|ffffff|34|O Gonzagão|2000|Garanhuns
Vera Cruz-PE|0b3a8f|ffffff|35|Barbosão|3000|Vitória de Santo Antão
Jaguar|f7c600|111111|35|Arena de Pernambuco|44300|Jaboatão dos Guararapes`] },
  CE: { n: 'Ceará', n1: 'Cearense', n2: 'Cearense Série B', cp: 'Taça Fares Lopes', f: 'U', r: 9, k: 4, d: 5, b: [45, 37], t: [`
Fortaleza
Ceará
Floresta
Ferroviário
Iguatu
Maracanã-CE
Horizonte|0b3a8f|f7c600|42|Domingão|10500|Horizonte
Maranguape|c8102e|00703c|40|Moraisão|5000|Maranguape
Icasa|00703c|ffffff|42|Romeirão|16000|Juazeiro do Norte
Itapipoca|0b3a8f|c8102e|41|Perilão|4000|Itapipoca`, `
Tirol
Atlético Cearense
Quixadá|f7c600|0b3a8f|39|Abilhão|5000|Quixadá
Acopiara|0b7fc0|ffffff|37|Estádio de Acopiara|3000|Acopiara
Vila Real|00703c|f7c600|35|Presidente Vargas|20700|Fortaleza
Barbalha|f0641e|00703c|38|Inaldão|4000|Barbalha
Cariri|0b3a8f|ffffff|37|Romeirão|16000|Juazeiro do Norte
Crato|0b3a8f|f7c600|37|Mirandão|5000|Crato
Caucaia|c8102e|0b3a8f|38|Raimundo de Oliveira|3000|Caucaia
Crateús|c8102e|111111|37|Juvenal Melo|5000|Crateús
Guarany de Sobral|c8102e|111111|40|Junco|10000|Sobral
Guarani de Juazeiro|c8102e|ffffff|38|Romeirão|16000|Juazeiro do Norte`] },
};
const NIVES = {};
for (const u in ESTADOS) { NIVES[u + 1] = { id: u + 1, n: ESTADOS[u].n1, cat: 'Estadual', lic: 3 }; NIVES[u + 2] = { id: u + 2, n: ESTADOS[u].n2, cat: 'Estadual', lic: 2 }; }
const nac3 = c => ['BRA', 'BRB', 'BRC'].includes(c.div.br);
const doEst = k => W.clubes.filter(c => c.div.es === k).map(c => c.id);

/* põe a divisão estadual nos clubes que já existem e cria os que faltam (também em jogos salvos antigos) */
function poeEstaduais() {
  if (W.es) return; W.es = 1; const de = W.clubes.length, cor = x => '#' + x;
  for (const u in ESTADOS) ESTADOS[u].t.forEach((t, k) => t.trim().split('\n').forEach(l => {
    const [n, c1, c2, s, est, cap, cid] = l.split('|'); let c = W.clubes.find(x => x.uf === u && !x.div.int && x.n === n);
    if (!c) c = novoClube({ n, uf: u, c1: cor(c1), c2: cor(c2), s: +s, est, cap: +cap, cid }, {});
    c.div.es = u + (k + 1); if (c.div.br === 'RES') delete c.div.br;
  }));
  W.clubes.slice(de).forEach(c => encheElenco(c));
}

/* rodadas de dois grupos que se enfrentam */
const cruza = (a, b) => a.map((_, r) => a.map((x, i) => { const y = b[(i + r) % b.length]; return (r + i) % 2 ? [x, y] : [y, x]; }));
const metades = ids => { const o = porForca(ids), a = o.filter((_, i) => i % 4 === 0 || i % 4 === 3), b = o.filter(i => !a.includes(i)); while (a.length > b.length) b.push(a.pop()); return [shuffle(a), shuffle(b)]; };
const tabGeral = e => e.g.flatMap((_, g) => tabela(e, g)).sort((x, y) => y.p - x.p || y.v - x.v || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp).map(l => l.id);
const OITO = [[0, 7], [3, 4], [1, 6], [2, 5]];

function montaEstaduais() {
  if (!W.es) return; let o = 1.3;
  for (const u in ESTADOS) {
    const E = ESTADOS[u], A = doEst(u + 1), B = doEst(u + 2); let c = novaComp(u + 1, E.n1, o); o += .01;
    if (E.f === 'C') {
      let g = metades(A); if (W.ano === 2027 && u !== 'RS') { const a = E.t[0].trim().split('\n').slice(0, 6).map(l => W.clubes.find(x => x.uf === u && x.n === l.split('|')[0])?.id); if (a.every(i => A.includes(i))) g = [shuffle(a), shuffle(A.filter(i => !a.includes(i)))]; }
      etapaLiga(c, 'Primeira fase', g, 1, faixa(1, 6), cruza(...g)); c.z = [4, 0]; c.leg = 'Marca verde: vai às quartas de final. Os dois piores na soma dos grupos caem.';
    } else {
      const s = [...faixa(1, 6), ...{ 8: [3, 5], 9: [3, 4, 5] }[E.r].map(meio)].sort((a, b) => a - b);
      etapaLiga(c, 'Primeira fase', [A], 1, s, turno(shuffle(A)).slice(0, E.r)); c.z = [E.k, 2]; c.leg = `Marca verde: vai ${E.k === 8 ? 'às quartas de final' : 'às semifinais'}. Marca vermelha: cai.`;
    }
    c = novaComp(u + 2, E.n2, o); o += .01; const s2 = [11, 13, 14, 15, 16, 19, 20, 21, 22, 24, 25].map(meio);
    if (B.length > 12) { const g = metades(B); etapaLiga(c, 'Primeira fase', g, 1, s2, cruza(...g)); c.z = [2, 0]; } else { etapaLiga(c, 'Primeira fase', [B], 1, s2); c.z = [4, 0]; }
    c.leg = 'Marca verde: vai às semifinais. Os dois finalistas sobem.';
    // copa estadual: quem está fora das Séries A, B e C
    const q = [...porForca(A), ...porForca(B)].filter(i => !nac3(clube(i))), n = Math.min(16, q.length - q.length % 4), G = n / 4, gs = Array.from({ length: G }, () => []);
    c = novaComp('CP' + u, E.cp, o); o += .01; const v = porForca(q.slice(0, n)); for (let p = 0; p < 4; p++) shuffle(v.slice(p * G, p * G + G)).forEach((id, i) => gs[i].push(id));
    etapaLiga(c, 'Fase de grupos', gs, 2, [32, 33, 34, 35, 36, 38].map(meio)); c.z = [2, 0]; c.leg = G === 3 ? 'Marca verde: avança. Os dois melhores terceiros também passam.' : 'Marca verde: avança.';
  }
}

/* regras dos estaduais; undefined quando a competição não é daqui */
function avancaEst(c, e, n, V, fim, seg) {
  const k = c.id, cop = k.length === 4 && k.startsWith('CP') && ESTADOS[k.slice(2)], E = cop || NIVES[k] && ESTADOS[k.slice(0, 2)]; if (!E) return;
  const mata = (nome, p, s) => { etapaMata(c, nome, p, s); return false; }, acaba = () => fim(V[0], e.pe[0]);
  if (cop) {
    if (n === 1) { const r = geral(e, 0).concat(geral(e, 1), geral(e, 2)); return e.g.length > 2 ? mata('Quartas de final', OITO.map(([a, b]) => [r[a], r[b]]), [40, 41].map(meio)) : mata('Semifinais', [[r[0], r[3]], [r[1], r[2]]], [42, 43].map(meio)); }
    return V.length === 4 ? seg('Semifinais', [42, 43].map(meio)) : V.length === 2 ? seg('Final', [44, 46].map(meio)) : acaba();
  }
  if (k[2] === '2') {
    if (n === 1) { const a = rank(e, 0), b = e.g[1] && rank(e, 1); return mata('Semifinais', b ? [[a[0], b[1]], [b[0], a[1]]] : [[a[0], a[3]], [a[1], a[2]]], [26, 27].map(meio)); }
    return n === 2 ? seg('Final', [30, 31].map(meio)) : acaba();
  }
  if (n === 1) {
    if (E.f === 'C') { const a = rank(e, 0), b = rank(e, 1), [x, y] = E.mg ? [a, b] : [b, a]; return mata('Quartas de final', [[a[0], x[3]], [b[1], y[2]], [b[0], y[3]], [a[1], x[2]]], [fds(7)]); }
    const r = rank(e, 0); return E.k === 8 ? mata('Quartas de final', OITO.map(([a, b]) => [r[a], r[b]]), [fds(7)]) : mata('Semifinais', [[r[0], r[3]], [r[1], r[2]]], [fds(7), fds(8)]);
  }
  if (V.length === 4) return seg('Semifinais', [fds(8), fds(9)]);
  if (V.length === 2) return seg('Final', E.k === 8 ? [meio(10), fds(10)] : [fds(9), fds(10)]);
  return acaba();
}

/* classificação final da 1ª divisão */
function ordemEst(c) { const o = [c.fim.camp, c.fim.vice]; for (let i = c.et.length - 2; i > 0; i--) o.push(...c.et[i].pe); return [...new Set([...o, ...tabGeral(c.et[0])])]; }
/* acesso, queda e vagas na Série D. Roda depois que as divisões nacionais já mudaram; desceu = quem caiu da Série C */
function viraEstaduais(desceu) {
  W.camp.esV = []; W.camp.esC = [];
  for (const u in ESTADOS) {
    const a = compDe(u + 1), b = compDe(u + 2), cp = compDe('CP' + u); if (!a || !a.fim || !b || !b.fim) continue;
    const caiu = tabGeral(a.et[0]).slice(-2), o = ordemEst(a).filter(i => !caiu.includes(i)), livre = i => !nac3(clube(i)), fila = [...new Set([o.find(livre), cp && cp.fim ? cp.fim.camp : undefined, ...o, b.fim.camp, b.fim.vice, ...tabGeral(b.et[0]), ...caiu])].filter(i => i !== undefined && livre(i));
    caiu.forEach(i => clube(i).div.es = u + 2); [b.fim.camp, b.fim.vice].forEach(i => clube(i).div.es = u + 1);
    const vai = new Set([...fila.filter(i => !desceu.includes(i)).slice(0, ESTADOS[u].d), ...desceu]);
    W.clubes.forEach(c => { if (c.div.es && c.uf === u && !nac3(c)) { if (vai.has(c.id)) c.div.br = 'BRD'; else delete c.div.br; } });
    W.camp.esV.push(a.fim.camp); if (cp && cp.fim) W.camp.esC.push(cp.fim.camp);
  }
}
