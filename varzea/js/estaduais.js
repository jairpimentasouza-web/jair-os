/* Outros estaduais: todos os estados menos o Rio, com 1ª divisão, 2ª (21 estados) e copa estadual.
   Linha só com o nome = clube que já existe nas listas nacionais; as outras: nome|cor1|cor2|força|estádio|capacidade|cidade.
   f: fórmula da 1ª divisão. 'U' tabela única com r rodadas; 'C' dois grupos que se enfrentam. k: quantos avançam. d: vagas na Série D. q: quantos sobem e caem (2 se faltar).
   m: estado da segunda leva (entra em jogos salvos antigos). O Amazonas usa a chave AZ, porque AM1 e AM2 são os amadores do Rio. */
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
  PA: { n: 'Pará', n1: 'Paraense', n2: 'Paraense Série A2', cp: 'Copa Grão-Pará', f: 'C', k: 8, d: 4, m: 1, b: [43, 35], t: [`
Águia de Marabá
Castanhal
Paysandu
São Raimundo-PA|111111|ffffff|42|Colosso do Tapajós|17846|Santarém
Tuna Luso
Urumajó|00703c|ffffff|39|Diogão|3500|Augusto Corrêa
Remo
Cametá
Capitão Poço|0b3a8f|f7c600|43|Rufinão|3000|Capitão Poço
Santa Rosa|c8102e|ffffff|42|Abelardo Conduru|3000|Belém
Amazônia Independente|00703c|f7c600|41|Colosso do Tapajós|17846|Santarém
Izabelense|c8102e|0b3a8f|39|Abreuzão|3000|Santa Izabel do Pará`, `
Bragantino-PA|0b3a8f|c8102e|40|Diogão|3500|Bragança
São Francisco-PA|0b3a8f|ffffff|40|Colosso do Tapajós|17846|Santarém
Caeté|0b7fc0|ffffff|37|Diogão|3500|Bragança
Canaã-PA|f7c600|00703c|36|Estádio de Canaã|3000|Canaã dos Carajás
Santos Athletico|111111|ffffff|33|Complexo Esportivo Castanhal|2000|Castanhal
Atlético Marajó|c8102e|111111|33|Arena Marajó|2000|Ilha de Marajó
Paragominas|00703c|ffffff|38|Arena Verde|10000|Paragominas
Independente Tucuruí|00703c|f7c600|38|Navegantão|8200|Tucuruí
União Paraense|0b3a8f|c8102e|35|Abelardo Conduru|3000|Belém
Atlético Paraense|c8102e|0b3a8f|34|Rosenão|4000|Parauapebas
Carajás|c8102e|ffffff|34|Rosenão|4000|Parauapebas
Itupiranga|f7c600|0b3a8f|36|Crescenção|3000|Itupiranga`] },
  MT: { n: 'Mato Grosso', n1: 'Mato-Grossense', n2: 'Mato-Grossense 2ª Divisão', cp: 'Copa FMF', f: 'U', r: 9, k: 8, d: 3, m: 1, b: [43, 34], t: [`
Cuiabá
Mixto
Luverdense
União Rondonópolis
Operário VG
Sport Sinop|f7c600|00703c|42|Gigante do Norte|13000|Sinop
Nova Mutum|0b3a8f|f7c600|41|Valdir Doilho Wons|5000|Nova Mutum
Chapada|00703c|ffffff|40|Dutrinha|7000|Chapada dos Guimarães
Sinop|0b7fc0|f7c600|40|Gigante do Norte|13000|Sinop
Cacerense|c8102e|111111|38|Geraldão|8000|Cáceres`, `
Primavera-MT
Sorriso
Várzea Grande|0b3a8f|c8102e|38|Dito Souza|3000|Várzea Grande
Atlético-MT|111111|ffffff|33|Dutrinha|7000|Cuiabá
Ação|f0641e|111111|34|Dutrinha|7000|Cuiabá
Campo Novo|00703c|f7c600|34|Estádio Ninho da Águia|3000|Campo Novo do Parecis
Paulistano-MT|c8102e|ffffff|31|Dutrinha|7000|Cuiabá
Santa Cruz-MT|c8102e|111111|32|Estádio de Santa Cruz|2000|Mato Grosso
Sorriso EC|00703c|ffffff|33|Egídio Preima|4500|Sorriso
Uirapuru|f7c600|111111|32|Dutrinha|7000|Cuiabá`] },
  AL: { n: 'Alagoas', n1: 'Alagoano', n2: 'Alagoano Série B', cp: 'Copa Alagoas', f: 'U', r: 7, k: 4, d: 3, q: 1, m: 1, b: [43, 35], t: [`
CRB
CSA
ASA
Coruripe|00703c|ffffff|41|Gerson Amaral|6000|Coruripe
Cruzeiro-AL|0b3a8f|ffffff|40|Coaracy da Mata Fonseca|14000|Arapiraca
Murici|00703c|f7c600|43|José Gomes da Costa|4000|Murici
Penedense|c8102e|ffffff|40|Alfredo Leahy|5000|Penedo
Sporting Teotônio|00703c|111111|38|Estádio de Teotônio Vilela|3000|Teotônio Vilela`, `
CSE
Zumbi|c8102e|111111|36|Orlando Gomes de Barros|5000|União dos Palmares
São Domingos-AL|c8102e|ffffff|34|Olival Elias|3000|Boca da Mata
Desportivo Aliança|0b3a8f|c8102e|36|Rei Pelé|19105|Maceió
Jaciobá|0b7fc0|ffffff|36|Elísio Maia|3000|Pão de Açúcar
Dimensão Saúde|00703c|ffffff|34|Manoel Moreira|3000|Capela
Miguelense|c8102e|0b3a8f|33|Ferreirão|3000|São Miguel dos Campos
Comercial-AL|c8102e|ffffff|32|Estádio de Viçosa|3000|Viçosa`] },
  AZ: { n: 'Amazonas', n1: 'Amazonense', n2: 'Amazonense Série B', cp: 'Copa Amazonas', f: 'U', r: 7, k: 4, d: 3, q: 1, m: 1, b: [42, 33], t: [`
Amazonas
Nacional-AM
Manauara
Manaus
Princesa do Solimões
Fast Clube|0b3a8f|c8102e|42|Carlos Zamith|6500|Manaus
Itacoatiara|f7c600|0b3a8f|37|Floro de Mendonça|5000|Itacoatiara
Parintins|c8102e|0b3a8f|39|Tupy Cantanhede|4000|Parintins`, `
São Raimundo-AM|0b7fc0|ffffff|39|Colina|10000|Manaus
Manicoré|00703c|ffffff|32|Bacurauzão|3000|Manicoré
Clipper|0b7fc0|c8102e|31|Carlos Zamith|6500|Manaus
Operário-AM|111111|ffffff|34|Gilbertão|15000|Manacapuru
Penarol-AM|0b3a8f|ffffff|36|Floro de Mendonça|5000|Itacoatiara
RB do Norte|c8102e|ffffff|31|Carlos Zamith|6500|Manaus
Unidos do Alvorada|00703c|c8102e|33|Carlos Zamith|6500|Manaus
Sete|f0641e|111111|34|Carlos Zamith|6500|Manaus`] },
  PB: { n: 'Paraíba', n1: 'Paraibano', n2: 'Paraibano 2ª Divisão', cp: 'Copa Paraíba', f: 'U', r: 9, k: 4, d: 3, m: 1, b: [43, 33], t: [`
Botafogo-PB
Campinense
Treze
Sousa
Serra Branca
Atlético-PB|0b7fc0|ffffff|41|Perpetão|4000|Cajazeiras
Nacional de Patos|00703c|ffffff|42|José Cavalcanti|11000|Patos
Esporte de Patos|c8102e|ffffff|40|José Cavalcanti|11000|Patos
Cruzeiro-PB|0b3a8f|ffffff|38|Zezão|3000|Itaporanga
Atlético Santa Rita|c8102e|111111|37|Teixeirão|3000|Santa Rita`, `
Auto Esporte-PB|c8102e|ffffff|38|Almeidão|19000|João Pessoa
Confiança-PB|0b3a8f|c8102e|37|Toca do Papão|2500|Sapé
Pombal|f7c600|0b3a8f|37|Pereirão|4000|Pombal
Spartax|c8102e|111111|32|Almeidão|19000|João Pessoa
Femar|0b7fc0|f7c600|30|Estádio de Umbuzeiro|2000|Umbuzeiro
São Paulo Crystal|c8102e|111111|35|Carneirão|3000|Cruz do Espírito Santo
Picuiense|00703c|f7c600|32|Amauri Sales|3000|Picuí
Sport-PB|c8102e|111111|33|Amigão|19000|Campina Grande
Desportiva Guarabira|0b3a8f|c8102e|34|Sílvio Porto|4000|Guarabira
Serrano-PB|0b3a8f|ffffff|34|Feitosão|3000|Monteiro`] },
  RN: { n: 'Rio Grande do Norte', n1: 'Potiguar', n2: 'Potiguar 2ª Divisão', cp: 'Copa RN', f: 'U', r: 7, k: 4, d: 3, m: 1, b: [42, 34], t: [`
ABC
América-RN
Laguna
Potiguar de Mossoró|c8102e|ffffff|44|Nogueirão|7500|Mossoró
QFC|c8102e|111111|40|Barrettão|10000|Natal
Santa Cruz-RN|c8102e|111111|41|Iberezão|4000|Natal
Palmeira-RN|00703c|ffffff|38|Barrettão|10000|Goianinha
Alecrim|00703c|ffffff|38|Ninho do Periquito|3000|Natal`, `
Globo-RN|0b3a8f|c8102e|40|Barrettão|10000|Ceará-Mirim
Baraúnas|00703c|c8102e|37|Nogueirão|7500|Mossoró
Mossoró|0b3a8f|ffffff|35|Nogueirão|7500|Mossoró
Visão Celeste|0b7fc0|ffffff|32|Tenente Luiz Gonzaga|2000|Parnamirim
Parnamirim|f7c600|0b3a8f|33|Tenente Luiz Gonzaga|2000|Parnamirim
Potyguar de Currais Novos|c8102e|ffffff|36|Coronel José Bezerra|5000|Currais Novos
Força e Luz|0b3a8f|f7c600|33|Juvenal Lamartine|4000|Natal
Riachuelo-RN|0b3a8f|ffffff|30|Juvenal Lamartine|4000|Natal`] },
  MA: { n: 'Maranhão', n1: 'Maranhense', n2: 'Maranhense Série B', cp: 'Copa Maranhão', f: 'U', r: 7, k: 4, d: 3, q: 1, m: 1, b: [42, 33], t: [`
Maranhão
Sampaio Corrêa
Moto Club
Imperatriz
IAPE
Luminense|0b3a8f|f7c600|40|Nhozinho Santos|12000|Paço do Lumiar
Olímpia-MA|c8102e|ffffff|38|Nhozinho Santos|12000|São Luís
Lago Verde|00703c|ffffff|37|Pinheirão|2500|São Mateus do Maranhão`, `
Tuntum|c8102e|0b3a8f|39|Rafael Seabra|4000|Tuntum
ITZ Sport|f7c600|111111|38|Frei Epifânio|10100|Imperatriz
Americano-MA|0b7fc0|c8102e|32|Nhozinho Santos|12000|São Luís
Araioses|00703c|f7c600|31|Estádio de Araioses|2000|Araioses
Expressinho|c8102e|ffffff|31|Nhozinho Santos|12000|São Luís
São José-MA|0b3a8f|ffffff|35|Dário Santos|3000|São José de Ribamar
São Luís|f7c600|c8102e|32|Nhozinho Santos|12000|São Luís
Tupan|0b3a8f|c8102e|32|Nhozinho Santos|12000|São Luís
Pinheiro|00703c|ffffff|35|Costa Rodrigues|3000|Pinheiro
Cordino|0b3a8f|f7c600|36|Leandrão|3000|Barra do Corda
Balsas|c8102e|111111|33|Cazuza Ribeiro|3000|Balsas
Timon|0b7fc0|ffffff|34|Miguel Lima|3000|Timon`] },
  DF: { n: 'Distrito Federal', n1: 'Candangão', n2: 'Candangão Série B', cp: 'Copa Brasília', f: 'U', r: 9, k: 4, d: 3, m: 1, b: [43, 34], t: [`
Gama
Brasiliense
Capital-DF
Ceilândia
Sobradinho|111111|ffffff|42|Augustinho Lima|15000|Sobradinho
Samambaia|00703c|ffffff|42|Rorizão|5000|Samambaia
Real Brasília|0b3a8f|f7c600|42|Defelê|2000|Vila Planalto
Paranoá|0b7fc0|ffffff|40|JK|3000|Paranoá
Canaã-DF|f7c600|111111|38|Rorizão|5000|Brasília
Taguatinga|0b3a8f|ffffff|38|Serejão|28000|Taguatinga`, `
Brasília|c8102e|ffffff|38|Defelê|2000|Brasília
Aruc|0b3a8f|ffffff|36|Estádio do Cruzeiro|2000|Cruzeiro
Candango|f0641e|111111|32|Bezerrão|20310|Brasília
Grêmio Valparaíso|0b3a8f|111111|34|Serra do Lago|21564|Valparaíso de Goiás
Legião|00703c|f7c600|33|Bezerrão|20310|Brasília
Luziânia|0b7fc0|ffffff|37|Serra do Lago|21564|Luziânia
Planaltina|c8102e|111111|34|Adonir Guimarães|5000|Planaltina
Santa Maria|f7c600|0b3a8f|33|Bezerrão|20310|Santa Maria`] },
  PI: { n: 'Piauí', n1: 'Piauiense', n2: 'Piauiense Série B', cp: 'Copa Piauí', f: 'U', r: 7, k: 4, d: 3, m: 1, b: [42, 35], t: [`
Altos
Fluminense-PI
Piauí
Atlético-PI
River-PI|c8102e|111111|43|Albertão|44200|Teresina
Flamengo-PI|c8102e|111111|40|Lindolfo Monteiro|4000|Teresina
Oeirense|00703c|ffffff|39|Gerson Campos|4000|Oeiras
Teresina|0b3a8f|f7c600|39|Lindolfo Monteiro|4000|Teresina`, `
Parnahyba
Picos|f7c600|0b3a8f|38|Helvídio Nunes|5000|Picos
4 de Julho|00703c|c8102e|39|Arena Ytacoatiara|3000|Piripiri
Caiçara|0b7fc0|ffffff|34|Deusdeth de Melo|4000|Campo Maior
Comercial-PI|c8102e|ffffff|34|Deusdeth de Melo|4000|Campo Maior
Corisabbá|0b3a8f|ffffff|36|Tiberão|4000|Floriano
Barras|00703c|f7c600|33|Juca Fortes|4000|Barras
Cori-Oeiras|c8102e|0b3a8f|30|Gerson Campos|4000|Oeiras`] },
  SE: { n: 'Sergipe', n1: 'Sergipano', n2: 'Sergipano Série A2', cp: 'Copa Sergipe', f: 'U', r: 9, k: 4, d: 3, m: 1, b: [43, 35], t: [`
Confiança
Itabaiana
Sergipe
Lagarto
América de Propriá|c8102e|ffffff|40|Durval Feitosa|3000|Propriá
Atlético Gloriense|0b3a8f|f7c600|41|Editon Oliveira|3000|Nossa Senhora da Glória
Falcon|111111|f7c600|41|Batistão|15575|Aracaju
Guarany-SE|00703c|ffffff|40|Caio Feitosa|3000|Porto da Folha
Maruinense|0b7fc0|ffffff|38|Mendonção|3000|Maruim
Freipaulistano|00703c|f7c600|39|Titão|3000|Frei Paulo`, `
Desportiva Aracaju
Dorense|c8102e|ffffff|38|Ariston Azevedo|3000|Nossa Senhora das Dores
Estanciano|f7c600|00703c|37|Francão|5000|Estância
Boca Júnior|0b3a8f|f7c600|35|Francão|5000|Cristinápolis
Socorro|c8102e|0b3a8f|33|Wellington Elias|3000|Nossa Senhora do Socorro
Canindé|00703c|ffffff|34|Andrezão|3000|Canindé de São Francisco
Olímpico-SE|c8102e|ffffff|35|Souzão|3000|Itabaianinha
Riachuelo-SE|0b3a8f|c8102e|32|Estádio de Riachuelo|2000|Riachuelo
Rosário Central|0b3a8f|f7c600|32|Estádio de Rosário|2000|Rosário do Catete
Barra-SE|0b7fc0|ffffff|32|Caio Lima|2000|Barra dos Coqueiros`] },
  MS: { n: 'Mato Grosso do Sul', n1: 'Sul-Mato-Grossense', n2: 'Sul-Mato-Grossense Série B', cp: 'Copa MS', f: 'U', r: 9, k: 4, d: 3, m: 1, b: [41, 34], t: [`
Operário-MS
Bataguassu
Ivinhema
Dourados AC|00703c|ffffff|40|Douradão|30000|Dourados
Naviraiense|f0641e|0b3a8f|40|Virotão|5000|Naviraí
Corumbaense|111111|ffffff|39|Arthur Marinho|10000|Corumbá
Pantanal|00703c|f7c600|39|Jacques da Luz|4500|Campo Grande
Aquidauana|0b3a8f|ffffff|39|Noroeste|3000|Aquidauana
Misto|111111|ffffff|38|Madrugadão|5000|Três Lagoas
Comercial-MS|c8102e|ffffff|39|Jacques da Luz|4500|Campo Grande`, `
Aquidauanense|0b7fc0|ffffff|38|Noroeste|3000|Aquidauana
Taveirópolis|0b3a8f|c8102e|32|Jacques da Luz|4500|Campo Grande
Campo Grande-MS|f7c600|0b3a8f|33|Jacques da Luz|4500|Campo Grande
União ABC|c8102e|111111|34|Jacques da Luz|4500|Campo Grande
São Gabriel|00703c|ffffff|33|Estádio de São Gabriel|3000|São Gabriel do Oeste
Sete de Setembro-MS|c8102e|0b3a8f|34|Douradão|30000|Dourados
Águia Negra|c8102e|111111|38|Ninho da Águia|3000|Rio Brilhante
Costa Rica-MS|f7c600|00703c|37|Laertão|4000|Costa Rica`] },
  ES: { n: 'Espírito Santo', n1: 'Capixaba', n2: 'Capixaba Série B', cp: 'Copa Espírito Santo', f: 'U', r: 9, k: 8, d: 3, m: 1, b: [42, 34], t: [`
Vitória-ES
Rio Branco-ES
Real Noroeste
Porto Vitória|00703c|0b3a8f|44|Kleber Andrade|21152|Vitória
Serra|c8102e|ffffff|42|Robertão|3000|Serra
Vilavelhense|0b3a8f|f7c600|40|Gil Bernardes|3000|Vila Velha
Desportiva Ferroviária|5a1a22|ffffff|42|Engenheiro Araripe|7700|Cariacica
Forte|c8102e|00703c|39|Almiro Ofranti|2000|Castelo
Estrela do Norte|111111|ffffff|39|Sumaré|5000|Cachoeiro de Itapemirim
Linhares|0b7fc0|ffffff|38|Guilhermão|3000|Linhares`, `
Capixaba SC|0b7fc0|c8102e|38|Mário Monteiro|5000|Vila Velha
Rio Branco-VN|111111|ffffff|38|Olímpio Perim|3000|Venda Nova do Imigrante
Doze|0b3a8f|f7c600|33|Gil Bernardes|3000|Vila Velha
CTE Colatina|00703c|ffffff|34|Justiniano de Mello|5000|Colatina
GEL|0b3a8f|c8102e|32|Robertão|3000|Serra
Audax-ES|c8102e|111111|33|Sernamby|4500|São Mateus
Rive|c8102e|ffffff|32|Estádio de Alegre|2000|Alegre
Tupy-ES|00703c|c8102e|31|Gil Bernardes|3000|Vila Velha
Pinheiros-ES|f7c600|0b3a8f|32|Estádio de Pinheiros|2000|Pinheiros
Sport-ES|c8102e|111111|32|Estádio do Sport|2000|Domingos Martins`] },
  RR: { n: 'Roraima', n1: 'Roraimense', cp: 'Copa Roraima', f: 'U', r: 9, k: 4, d: 2, m: 1, b: [37], t: [`
São Raimundo-RR
Baré
GAS
Monte Roraima
River-RR|0b7fc0|ffffff|37|Canarinho|4556|Boa Vista
Rio Negro-RR|111111|ffffff|34|Canarinho|4556|Boa Vista
Náutico-RR|c8102e|ffffff|34|Canarinho|4556|Boa Vista
Progresso-RR|f7c600|00703c|33|Canarinho|4556|Mucajaí
Atlético Roraima|c8102e|111111|33|Canarinho|4556|Boa Vista`] },
  RO: { n: 'Rondônia', n1: 'Rondoniense', cp: 'Copa Rondônia', f: 'U', r: 7, k: 4, d: 2, m: 1, b: [37], t: [`
Guaporé
Gazin Porto Velho
Ji-Paraná|0b3a8f|ffffff|38|Biancão|5000|Ji-Paraná
Rondoniense|0b7fc0|ffffff|37|Aluizão|7000|Porto Velho
Barcelona-RO|0b3a8f|c8102e|36|Aluizão|7000|Porto Velho
Genus|f7c600|00703c|35|Aluizão|7000|Porto Velho
União Cacoalense|00703c|f7c600|36|Aglair Tonelli|7000|Cacoal
Real Ariquemes|c8102e|ffffff|35|Valerião|5000|Ariquemes`] },
  AC: { n: 'Acre', n1: 'Acreano', cp: 'Copa Acre', f: 'U', r: 7, k: 4, d: 2, m: 1, b: [37], t: [`
Independência
Galvez
Rio Branco-AC
Humaitá
Santa Cruz-AC|c8102e|111111|38|Florestão|10000|Rio Branco
Atlético Acreano|0b7fc0|ffffff|37|Florestão|10000|Rio Branco
Plácido de Castro|f7c600|00703c|35|Ferreirão|1200|Plácido de Castro
ADESG|0b3a8f|f7c600|34|Naborzão|2000|Senador Guiomard`] },
  AP: { n: 'Amapá', n1: 'Amapaense', cp: 'Copa Amapá', f: 'U', r: 7, k: 4, d: 2, m: 1, b: [36], t: [`
Trem
Oratório
Santos-AP|111111|ffffff|39|Zerão|13680|Macapá
São José-AP|0b3a8f|ffffff|37|Zerão|13680|Macapá
Independente-AP|00703c|ffffff|37|Zerão|13680|Santana
Ypiranga-AP|0b3a8f|111111|36|Zerão|13680|Macapá
Macapá|0b7fc0|ffffff|34|Zerão|13680|Macapá
Cristal|f0641e|ffffff|33|Zerão|13680|Macapá`] },
  TO: { n: 'Tocantins', n1: 'Tocantinense', cp: 'Copa Tocantins', f: 'U', r: 7, k: 4, d: 2, m: 1, b: [38], t: [`
Araguaína
Tocantinópolis
União-TO|c8102e|00703c|40|Mirandão|10000|Araguaína
Gurupi|0b3a8f|ffffff|38|Resendão|3000|Gurupi
Capital-TO|f7c600|0b3a8f|39|Nilton Santos|12000|Palmas
Bela Vista-TO|00703c|f7c600|36|Estádio de Bela Vista|2000|São Miguel do Tocantins
Batalhão|111111|f7c600|35|Nilton Santos|12000|Palmas
Interporto|0b7fc0|ffffff|36|General Sampaio|3000|Porto Nacional`] }
};
const NIVES = {};
for (const u in ESTADOS) { NIVES[u + 1] = { id: u + 1, n: ESTADOS[u].n1, cat: 'Estadual', lic: 3 }; if (ESTADOS[u].n2) NIVES[u + 2] = { id: u + 2, n: ESTADOS[u].n2, cat: 'Estadual', lic: 2 }; }
const nac3 = c => ['BRA', 'BRB', 'BRC'].includes(c.div.br);
const ufDe = u => u === 'AZ' ? 'AM' : u, EST = c => ESTADOS[c.uf === 'AM' ? 'AZ' : c.uf], sobeCai = E => E.n2 ? E.q || 2 : 0;
const doEst = k => W.clubes.filter(c => c.div.es === k).map(c => c.id);

/* põe a divisão estadual nos clubes que já existem e cria os que faltam (também em jogos salvos antigos) */
function poeEstaduais() {
  if (W.es === 2) return; const velho = W.es, de = W.clubes.length, cor = x => '#' + x;
  W.es = 2;
  for (const u in ESTADOS) if (!velho || ESTADOS[u].m) ESTADOS[u].t.forEach((t, k) => t.trim().split('\n').forEach(l => {
    const [n, c1, c2, s, est, cap, cid] = l.split('|'); let c = W.clubes.find(x => x.uf === ufDe(u) && !x.div.int && x.n === n);
    if (!c) c = novoClube({ n, uf: ufDe(u), c1: cor(c1), c2: cor(c2), s: +s, est, cap: +cap, cid }, {});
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
    const E = ESTADOS[u], cai = sobeCai(E), A = doEst(u + 1), B = doEst(u + 2); let c = novaComp(u + 1, E.n1, o); o += .004;
    if (E.f === 'C') {
      let g = metades(A); if (W.ano === 2027 && u !== 'RS') { const a = E.t[0].trim().split('\n').slice(0, 6).map(l => W.clubes.find(x => x.uf === u && x.n === l.split('|')[0])?.id); if (a.every(i => A.includes(i))) g = [shuffle(a), shuffle(A.filter(i => !a.includes(i)))]; }
      etapaLiga(c, 'Primeira fase', g, 1, faixa(1, 6), cruza(...g)); c.z = [4, 0]; c.leg = 'Marca verde: vai às quartas de final. Os dois piores na soma dos grupos caem.';
    } else {
      const s = [...faixa(1, 6), ...{ 7: [4], 8: [3, 5], 9: [3, 4, 5] }[E.r].map(meio)].sort((a, b) => a - b);
      etapaLiga(c, 'Primeira fase', [A], 1, s, turno(shuffle(A)).slice(0, E.r)); c.z = [E.k, cai]; c.leg = `Marca verde: vai ${E.k === 8 ? 'às quartas de final' : 'às semifinais'}. ${cai ? 'Marca vermelha: cai.' : 'Ninguém cai.'}`;
    }
    if (E.n2) {
    c = novaComp(u + 2, E.n2, o); o += .004; const s2 = [11, 13, 14, 15, 16, 19, 20, 21, 22, 24, 25].map(meio);
    if (B.length > 12) { const g = metades(B); etapaLiga(c, 'Primeira fase', g, 1, s2, cruza(...g)); c.z = [2, 0]; } else { etapaLiga(c, 'Primeira fase', [B], 1, s2); c.z = [4, 0]; }
    c.leg = 'Marca verde: vai às semifinais. ' + (cai === 1 ? 'O campeão sobe.' : 'Os dois finalistas sobem.');
    }
    // copa estadual: quem está fora das Séries A, B e C
    const q = [...porForca(A), ...porForca(B)].filter(i => !nac3(clube(i))), n = Math.min(16, q.length - q.length % 4); if (!n) continue; const G = n / 4, gs = Array.from({ length: G }, () => []);
    c = novaComp('CP' + u, E.cp, o); o += .004; const v = porForca(q.slice(0, n)); for (let p = 0; p < 4; p++) shuffle(v.slice(p * G, p * G + G)).forEach((id, i) => gs[i].push(id));
    etapaLiga(c, 'Fase de grupos', gs, 2, [32, 33, 34, 35, 36, 38].map(meio)); c.z = [G === 1 ? 4 : 2, 0]; c.leg = G === 3 ? 'Marca verde: avança. Os dois melhores terceiros também passam.' : 'Marca verde: avança.';
  }
}

/* regras dos estaduais; undefined quando a competição não é daqui */
function avancaEst(c, e, n, V, fim, seg) {
  const k = c.id, cop = k.length === 4 && k.startsWith('CP') && ESTADOS[k.slice(2)], E = cop || NIVES[k] && ESTADOS[k.slice(0, 2)]; if (!E) return;
  const mata = (nome, p, s) => { etapaMata(c, nome, p, s); return false; }, acaba = () => fim(V[0], e.pe[0]);
  if (cop) {
    if (n === 1) { const r = e.g.length === 1 ? rank(e, 0) : geral(e, 0).concat(geral(e, 1), geral(e, 2)); return e.g.length > 2 ? mata('Quartas de final', OITO.map(([a, b]) => [r[a], r[b]]), [40, 41].map(meio)) : mata('Semifinais', [[r[0], r[3]], [r[1], r[2]]], [42, 43].map(meio)); }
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
    const a = compDe(u + 1), b = compDe(u + 2), cp = compDe('CP' + u); E = ESTADOS[u], q = sobeCai(E); if (!a || !a.fim || q && !(b && b.fim)) continue;
    const caiu = q ? tabGeral(a.et[0]).slice(-q) : [], sobem = q ? [b.fim.camp, b.fim.vice].slice(0, q) : [], o = ordemEst(a).filter(i => !caiu.includes(i)), livre = i => !nac3(clube(i)), fila = [...new Set([o.find(livre), cp && cp.fim ? cp.fim.camp : undefined, ...o, ...(q ? [b.fim.camp, b.fim.vice, ...tabGeral(b.et[0])] : []), ...caiu])].filter(i => i !== undefined && livre(i));
    caiu.forEach(i => clube(i).div.es = u + 2); sobem.forEach(i => clube(i).div.es = u + 1);
    const vai = new Set([...fila.filter(i => !desceu.includes(i)).slice(0, ESTADOS[u].d), ...desceu]);
    W.clubes.forEach(c => { if (c.div.es && c.uf === ufDe(u) && !nac3(c)) { if (vai.has(c.id)) c.div.br = 'BRD'; else delete c.div.br; } });
    W.camp.esV.push(a.fim.camp); if (cp && cp.fim) W.camp.esC.push(cp.fim.camp);
  }
}
