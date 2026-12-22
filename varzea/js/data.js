/* Dados reais de clubes e divisões. Linha: nome|UF|cor1|cor2|força|estádio|capacidade|cidade ou bairro
   Jogadores são sempre gerados (fictícios). Divisões: temporada 2027. */
const parseClubs = t => t.trim().split('\n').map(l => {
  const [n, uf, c1, c2, s, est, cap, cid] = l.split('|');
  return { n, uf, c1: '#' + c1, c2: '#' + c2, s: +s, est: est || '', cap: +cap || 0, cid: cid || '' };
});

const DADOS = {
  BRA: parseClubs(`
Flamengo|RJ|c8102e|111111|88|Maracanã|78838|Rio de Janeiro
Palmeiras|SP|006437|ffffff|87|Allianz Parque|43713|São Paulo
Cruzeiro|MG|0a3a8c|ffffff|83|Mineirão|61927|Belo Horizonte
Fluminense|RJ|7a1f3d|00613c|81|Maracanã|78838|Rio de Janeiro
Bahia|BA|005ca9|e2231a|80|Fonte Nova|48902|Salvador
Mirassol|SP|ffd400|00703c|78|Campos Maia|15000|Mirassol
São Paulo|SP|e2001a|111111|79|Morumbis|66795|São Paulo
Corinthians|SP|111111|ffffff|79|Neo Química Arena|49205|São Paulo
Atlético Mineiro|MG|111111|ffffff|79|Arena MRV|46000|Belo Horizonte
Grêmio|RS|0d80bf|111111|78|Arena do Grêmio|55662|Porto Alegre
Vasco da Gama|RJ|111111|ffffff|78|São Januário|21880|Rio de Janeiro
Santos|SP|ffffff|111111|77|Vila Belmiro|16068|Santos
Red Bull Bragantino|SP|ffffff|c8102e|76|Nabi Abi Chedid|17128|Bragança Paulista
Athletico Paranaense|PR|c8102e|111111|76|Arena da Baixada|42372|Curitiba
Vitória|BA|d4121a|111111|73|Barradão|30618|Salvador
Coritiba|PR|00543c|ffffff|74|Couto Pereira|40502|Curitiba
Fortaleza|CE|0b3a8f|d4121a|74|Castelão|63903|Fortaleza
Juventude|RS|00833e|ffffff|71|Alfredo Jaconi|19924|Caxias do Sul
Novorizontino|SP|f7c600|111111|71|Jorge Ismael de Biasi|18000|Novo Horizonte
Vila Nova|GO|c8102e|ffffff|70|OBA|11788|Goiânia`),
  BRB: parseClubs(`
Internacional|RS|d2001f|ffffff|75|Beira-Rio|50128|Porto Alegre
Botafogo|RJ|111111|ffffff|75|Nilton Santos|44661|Rio de Janeiro
Sport|PE|d2001f|111111|68|Ilha do Retiro|26418|Recife
Ceará|CE|111111|ffffff|69|Castelão|63903|Fortaleza
Goiás|GO|00713d|ffffff|68|Serrinha|14450|Goiânia
Remo|PA|0b2a5b|ffffff|67|Mangueirão|53635|Belém
Chapecoense|SC|00823b|ffffff|68|Arena Condá|20089|Chapecó
Criciúma|SC|f7c600|111111|67|Heriberto Hülse|19225|Criciúma
Cuiabá|MT|00703c|f7c600|66|Arena Pantanal|44097|Cuiabá
Atlético Goianiense|GO|d2001f|111111|66|Antônio Accioly|12500|Goiânia
CRB|AL|d2001f|ffffff|65|Rei Pelé|17126|Maceió
Operário-PR|PR|111111|ffffff|64|Germano Krüger|10632|Ponta Grossa
Náutico|PE|d2001f|ffffff|64|Aflitos|19800|Recife
Athletic|MG|111111|ffffff|63|Joaquim Portugal|5000|São João del-Rei
São Bernardo|SP|f7c600|111111|63|Primeiro de Maio|12600|São Bernardo do Campo
Botafogo-SP|SP|d2001f|111111|62|Santa Cruz|28292|Ribeirão Preto
Santa Cruz|PE|d2001f|111111|63|Arruda|60044|Recife
Maringá|PR|c8102e|111111|62|Willie Davids|20600|Maringá
Ferroviária|SP|7a1f2b|ffffff|61|Fonte Luminosa|20000|Araraquara
Inter de Limeira|SP|111111|ffffff|60|Limeirão|18000|Limeira`),
  BRC: parseClubs(`
América Mineiro|MG|00703c|111111|61|Independência|23018|Belo Horizonte
Avaí|SC|0067b1|ffffff|60|Ressacada|17826|Florianópolis
Ponte Preta|SP|111111|ffffff|57|Moisés Lucarelli|17728|Campinas
Guarani|SP|00703c|ffffff|59|Brinco de Ouro|29130|Campinas
Londrina|PR|5bb5e8|ffffff|58|Estádio do Café|30000|Londrina
Paysandu|PA|3fa9e0|ffffff|60|Curuzu|16200|Belém
Volta Redonda|RJ|f7c600|111111|58|Raulino de Oliveira|18230|Volta Redonda
Figueirense|SC|111111|ffffff|57|Orlando Scarpelli|19584|Florianópolis
Amazonas|AM|f7c600|111111|57|Arena da Amazônia|44000|Manaus
Caxias|RS|7a1f2b|3f6fb5|57|Centenário|22132|Caxias do Sul
Brusque|SC|f7c600|c8102e|57|Augusto Bauer|5000|Brusque
Ituano|SP|c8102e|111111|56|Novelli Júnior|18560|Itu
Ypiranga de Erechim|RS|f7c600|00703c|55|Colosso da Lagoa|22000|Erechim
Botafogo-PB|PB|111111|ffffff|56|Almeidão|25770|João Pessoa
ABC|RN|111111|ffffff|56|Frasqueirão|18000|Natal
Floresta|CE|00703c|ffffff|52|Domingão|3500|Fortaleza
Anápolis|GO|c8102e|0b3a8f|53|Jonas Duarte|14000|Anápolis
Maranhão|MA|c8102e|111111|52|Castelão (MA)|40149|São Luís
Barra-SC|SC|0b7fc0|f7c600|54|Arena Barra|4000|Balneário Camboriú
ASA|AL|111111|ffffff|52|Fumeirão|17000|Arapiraca
Gama|DF|00703c|ffffff|52|Bezerrão|20310|Gama
Goiatuba|GO|0b3a8f|ffffff|51|Divino Garcia Rosa|7000|Goiatuba
Nacional-AM|AM|0b3a8f|ffffff|51|Carlos Zamith|5000|Manaus
Uberlândia|MG|00703c|ffffff|53|Parque do Sabiá|53350|Uberlândia`),
  /* Série D: 91 clubes de fora do RJ; as 5 vagas do RJ saem do Carioca */
  BRD: parseClubs(`
Manauara|AM|7a1fa2|ffffff|48
Manaus|AM|00703c|ffffff|47
São Raimundo-RR|RR|0b3a8f|ffffff|40
Baré|RR|c8102e|ffffff|38
GAS|RR|c8102e|111111|39
Monte Roraima|RR|00703c|f7c600|37
Guaporé|RO|0b3a8f|f7c600|38
Gazin Porto Velho|RO|c8102e|0b3a8f|41
Araguaína|TO|f7c600|0b3a8f|40
Independência|AC|c8102e|00703c|38
Galvez|AC|111111|f7c600|39
Humaitá|AC|00703c|ffffff|38
Trem|AP|c8102e|111111|40
Oratório|AP|0b3a8f|ffffff|37
Águia de Marabá|PA|0b3a8f|ffffff|45
Cametá|PA|00703c|c8102e|41
Castanhal|PA|f7c600|00703c|43
Tuna Luso|PA|00703c|ffffff|45
Imperatriz|MA|c8102e|ffffff|43
Sampaio Corrêa|MA|00703c|c8102e|48|Castelão (MA)|40149|São Luís
Moto Club|MA|c8102e|111111|45
IAPE|MA|0b3a8f|ffffff|39
Tocantinópolis|TO|00703c|ffffff|42
Altos|PI|00703c|ffffff|47
Atlético-PI|PI|c8102e|111111|40
Fluminense-PI|PI|7a1f3d|00613c|42
Piauí|PI|0b3a8f|c8102e|42
Parnahyba|PI|0b3a8f|ffffff|40
Ferroviário|CE|c8102e|111111|48
Iguatu|CE|0b3a8f|ffffff|43
Maracanã-CE|CE|00703c|f7c600|45
Tirol|CE|c8102e|ffffff|41
Atlético Cearense|CE|0b7fc0|ffffff|43
América-RN|RN|c8102e|ffffff|49|Arena das Dunas|31375|Natal
Laguna|RN|0b3a8f|f7c600|40
Sousa|PB|00703c|ffffff|46
Campinense|PB|c8102e|111111|45|Amigão|19000|Campina Grande
Treze|PB|111111|ffffff|46|Amigão|19000|Campina Grande
Serra Branca|PB|00703c|f7c600|43
Maguary|PE|c8102e|0b3a8f|42
Central|PE|111111|ffffff|45|Lacerdão|19478|Caruaru
Retrô|PE|0b3a8f|f7c600|49
Decisão Goiana|PE|0b3a8f|ffffff|40
CSA|AL|0b3a8f|ffffff|51|Rei Pelé|17126|Maceió
CSE|AL|00703c|ffffff|42
Confiança|SE|0b3a8f|ffffff|50|Batistão|15000|Aracaju
Itabaiana|SE|0b3a8f|c8102e|49
Sergipe|SE|c8102e|ffffff|45
Lagarto|SE|00703c|ffffff|43
Desportiva Aracaju|SE|0b7fc0|ffffff|38
Juazeirense|BA|f7c600|c8102e|46
Jacuipense|BA|7a1f2b|f7c600|46
Atlético de Alagoinhas|BA|c8102e|111111|45
Porto-BA|BA|0b3a8f|ffffff|42
Brasiliense|DF|f7c600|ffffff|47|Serejão|27000|Taguatinga
Capital-DF|DF|f0641e|0b3a8f|46
Ceilândia|DF|111111|ffffff|45
Aparecidense|GO|0b3a8f|f7c600|47
Anapolina|GO|c8102e|ffffff|44
CRAC|GO|0b3a8f|ffffff|44
Agro|GO|00703c|f7c600|41
Inhumas|GO|00703c|ffffff|41
Luverdense|MT|00703c|ffffff|44
Mixto|MT|111111|ffffff|44
União Rondonópolis|MT|c8102e|ffffff|42
Operário VG|MT|c8102e|00703c|42
Primavera-MT|MT|00703c|f7c600|41
Bataguassu|MS|0b3a8f|f7c600|38
Operário-MS|MS|111111|ffffff|42
Ivinhema|MS|0b3a8f|ffffff|39
Betim|MG|c8102e|0b3a8f|45
Democrata-GV|MG|111111|ffffff|45
Tombense|MG|c8102e|ffffff|50
Pouso Alegre|MG|c8102e|111111|47
Vitória-ES|ES|0b3a8f|ffffff|42
Rio Branco-ES|ES|111111|ffffff|44
Real Noroeste|ES|0b3a8f|f7c600|41
Portuguesa|SP|c8102e|00703c|51|Canindé|21004|São Paulo
Água Santa|SP|0b3a8f|ffffff|50
Capivariano|SP|c8102e|ffffff|48
XV de Piracicaba|SP|111111|ffffff|49|Barão da Serra Negra|18000|Piracicaba
Noroeste|SP|c8102e|ffffff|49
Velo Clube|SP|c8102e|00703c|48
Cianorte|PR|0b3a8f|ffffff|46
FC Cascavel|PR|f7c600|111111|48
Azuriz|PR|0b7fc0|ffffff|45
Foz do Iguaçu|PR|0b3a8f|f7c600|42
Camboriú|SC|f0641e|00703c|43
Joinville|SC|c8102e|111111|48|Arena Joinville|22400|Joinville
Marcílio Dias|SC|0b3a8f|c8102e|47
Santa Catarina|SC|c8102e|00703c|45
São José-RS|RS|0b3a8f|ffffff|46
São Luiz|RS|c8102e|ffffff|46
Guarany de Bagé|RS|c8102e|111111|45
Brasil de Pelotas|RS|c8102e|111111|47|Bento Freitas|10000|Pelotas`),
  /* Carioca A1: Flamengo, Fluminense, Vasco, Botafogo e Volta Redonda vêm das listas nacionais */
  RJ1: parseClubs(`
Madureira|RJ|6d1f3a|0b3a8f|50|Conselheiro Galvão|5014|Madureira
Bangu|RJ|d2001f|ffffff|50|Moça Bonita|9024|Bangu
Portuguesa-RJ|RJ|c8102e|00703c|50|Luso-Brasileiro|5044|Ilha do Governador
Boavista|RJ|00703c|ffffff|50|Elcyr Resende|4315|Saquarema
Nova Iguaçu|RJ|f26a21|111111|49|Jânio Moraes|1810|Nova Iguaçu
Sampaio Corrêa-RJ|RJ|c8102e|0b3a8f|49|Lourival Gomes|1800|Saquarema
Americano|RJ|111111|ffffff|46|Ferreirão|900|Campos dos Goytacazes`),
  RJ2: parseClubs(`
Maricá|RJ|c8102e|ffffff|46|João Saldanha|1850|Maricá
Resende|RJ|111111|ffffff|45|Trabalhador|4600|Resende
America|RJ|d2001f|ffffff|44|Giulite Coutinho|13544|Mesquita
Pérolas Negras|RJ|111111|f7c600|41|Jair Carneiro|1500|Piraí
São Gonçalo|RJ|0b3a8f|c8102e|41|Los Larios|6300|São Gonçalo
Bonsucesso|RJ|c8102e|0b3a8f|40|Leônidas da Silva|2390|Bonsucesso
Olaria|RJ|0b3a8f|ffffff|41|Rua Bariri|11000|Olaria
Cabofriense|RJ|f7c600|00703c|41|Correão|2611|Cabo Frio
Araruama|RJ|0b7fc0|ffffff|39|Mário Castanho|3000|Araruama
Audax Rio|RJ|f0641e|0b3a8f|38|Los Larios|6300|Saquarema
Serrano|RJ|0b3a8f|ffffff|39|Atílio Marotti|8500|Petrópolis
Niteroiense|RJ|0b7fc0|111111|38|Concha Acústica|432|Niterói`),
  RJ3: parseClubs(`
Goytacaz|RJ|0b3a8f|ffffff|36|Aryzão|5800|Campos dos Goytacazes
Duque de Caxias|RJ|0b3a8f|f0641e|36|Los Larios|6300|Duque de Caxias
Petrópolis|RJ|f7c600|0b3a8f|34|Atílio Marotti|8500|Petrópolis
Univassouras Artsul|RJ|0b3a8f|c8102e|33|Nivaldo Pereira|2184|Vassouras
Campo Grande|RJ|111111|ffffff|34|Ítalo Del Cima|18000|Campo Grande
Macaé|RJ|0b3a8f|ffffff|32|Moacyrzão|15000|Macaé
São Cristóvão|RJ|ffffff|c9b9a0|32|Ronaldo Nazário|8000|São Cristóvão
Nova Cidade|RJ|00703c|ffffff|30|Joaquim Flores|1000|Nilópolis
Serra Macaense|RJ|00703c|f7c600|31|Moacyrzão|15000|Macaé
Belford Roxo|RJ|f7c600|0b3a8f|31|Nélio Gomes|2000|Belford Roxo
Friburguense|RJ|c8102e|0b3a8f|32|Eduardo Guinle|6550|Nova Friburgo
Carapebus|RJ|00703c|0b3a8f|29|Moacyrzão|15000|Carapebus`),
  RJ4: parseClubs(`
Santa Cruz-RJ|RJ|0b3a8f|c8102e|29|Rua Bariri|11000|Santa Cruz
Cardoso Moreira|RJ|00703c|ffffff|28|Ferreirão|900|Cardoso Moreira
7 de Abril|RJ|0b7fc0|f7c600|27|Los Larios|6300|Paciência
Paduano|RJ|c8102e|111111|27|Waldo Carneiro Xavier|2000|Santo Antônio de Pádua
Campos|RJ|7a1fa2|ffffff|26|Ferreirão|900|Campos dos Goytacazes
FC Rio de Janeiro|RJ|0b3a8f|f7c600|25|Joaquim Flores|1000|Rio de Janeiro
Barra Mansa|RJ|0b3a8f|ffffff|25|Leão do Sul|3000|Barra Mansa
Riostrense|RJ|f0641e|0b3a8f|24|Correão|2611|Rio das Ostras
Búzios|RJ|0b7fc0|ffffff|24|Correão|2611|Armação dos Búzios
Paraty|RJ|f7c600|0b3a8f|22|Nélio Gomes|2000|Paraty`),
  RJ5: parseClubs(`
União Central|RJ|c8102e|ffffff|23||600|Rio de Janeiro
Zinzane|RJ|111111|e6007e|24||800|Rio de Janeiro
Império Serrano|RJ|00703c|ffffff|22||900|Madureira
Atlético Carioca|RJ|c8102e|111111|22||700|São Gonçalo
Uni Souza|RJ|0b3a8f|ffffff|22||600|Rio de Janeiro
CAAC Brasil|RJ|00703c|f7c600|21||500|Rio de Janeiro
Vera Cruz|RJ|111111|c8102e|21||700|Petrópolis
Ceres|RJ|c8102e|ffffff|20|João Francisco dos Santos|3000|Bangu
Barcelona EC|RJ|0b3a8f|c8102e|20||500|Rio de Janeiro
Villa Rio|RJ|00703c|ffffff|19||500|Rio de Janeiro
Barra da Tijuca FC|RJ|0b7fc0|f7c600|19||600|Barra da Tijuca
Juventus-RJ|RJ|7a1f2b|ffffff|19||500|Rio de Janeiro`),
  AM1: parseClubs(`
Oriente AC|RJ|00703c|ffffff|18||500|Santa Cruz
Pavunense|RJ|c8102e|ffffff|18|Arnaldo de Sá Mota|800|Pavuna
Kosmos|RJ|0b3a8f|ffffff|17||500|Cosmos
SE Rio das Pedras|RJ|f7c600|0b3a8f|17||400|Rio das Pedras
Real Maré|RJ|0b3a8f|f7c600|17||450|Maré
Imperial Paciência|RJ|00703c|f7c600|16||400|Paciência
Vilar Carioca|RJ|c8102e|111111|16||400|Inhoaíba
Nacional AC|RJ|0b7fc0|ffffff|15||450|Guadalupe
Everest|RJ|0b3a8f|c8102e|15||500|Inhaúma
União de Marechal Hermes|RJ|f7c600|c8102e|15||400|Marechal Hermes
Onze Unidos|RJ|111111|ffffff|14||300|Rio de Janeiro
Colônia|RJ|00703c|111111|14||350|Jacarepaguá`),
  AM2: parseClubs(`
Engenho de Dentro AC|RJ|0b3a8f|ffffff|13||350|Engenho de Dentro
Realengo FC|RJ|c8102e|0b3a8f|13||300|Realengo
Rosita Sofia|RJ|f7a8c4|111111|12||400|Cosmos
Irajá AC|RJ|00703c|ffffff|12||350|Irajá
River FC|RJ|c8102e|ffffff|12||300|Piedade
Mackenzie|RJ|111111|c8102e|11||300|Méier
Piscinão de Ramos|RJ|0b7fc0|f7c600|11||250|Ramos
Colégio FC|RJ|0b3a8f|c8102e|11||300|Colégio
Guaratiba|RJ|f0641e|00703c|11||250|Guaratiba
Recreio dos Bandeirantes|RJ|0b7fc0|ffffff|10||250|Recreio
Raiz da Gávea|RJ|00703c|c8102e|10||200|Gávea
Leme FC Zona Sul|RJ|f7c600|0b7fc0|10||200|Leme`),
  /* Reserva: clubes sem divisão nacional, completam a Série D quando sobra vaga */
  RES: parseClubs(`
Bahia de Feira|BA|0b3a8f|c8102e|41
Santo André|SP|0b3a8f|ffffff|46
Paraná Clube|PR|0b3a8f|c8102e|43
Villa Nova-MG|MG|c8102e|ffffff|42|Castor Cifuentes|5160|Nova Lima
Princesa do Solimões|AM|c8102e|ffffff|38
Rio Branco-AC|AC|c8102e|ffffff|38
Sorriso|MT|0b3a8f|f7c600|37
Hercílio Luz|SC|c8102e|ffffff|42`),
  INT: parseClubs(`
River Plate|AR|ffffff|d2001f|84|Monumental|84567
Boca Juniors|AR|0b3a8f|f7c600|82|La Bombonera|54000
Racing|AR|5bb5e8|ffffff|80|El Cilindro|51389
Estudiantes|AR|d2001f|ffffff|77|Uno|32530
Independiente|AR|d2001f|ffffff|75|Libertadores de América|42069
Rosario Central|AR|f7c600|0b3a8f|76|Gigante de Arroyito|46955
Vélez Sarsfield|AR|0b3a8f|ffffff|76|José Amalfitani|49540
San Lorenzo|AR|0b3a8f|c8102e|74|Nuevo Gasómetro|47964
Talleres|AR|0b2a5b|ffffff|74|Mario Kempes|57000
Lanús|AR|7a1f2b|ffffff|75|La Fortaleza|47027
Argentinos Juniors|AR|d2001f|ffffff|74|Diego Maradona|26000
Huracán|AR|ffffff|d2001f|71|Tomás Ducó|48314
Defensa y Justicia|AR|f7c600|00703c|70|Norberto Tomaghello|18000
Peñarol|UY|f7c600|111111|75|Campeón del Siglo|40700
Nacional|UY|ffffff|0b3a8f|74|Gran Parque Central|34000
Defensor Sporting|UY|7a1fa2|ffffff|66|Luis Franzini|16000
Liverpool-URU|UY|0b3a8f|111111|66|Belvedere|10000
Montevideo City Torque|UY|5bb5e8|ffffff|65|Centenario|60235
Colo-Colo|CL|ffffff|111111|73|Monumental David Arellano|47347
Universidad de Chile|CL|0b3a8f|d2001f|73|Nacional|48665
Universidad Católica|CL|ffffff|0b3a8f|71|Claro Arena|20249
Coquimbo Unido|CL|f7c600|111111|68|Francisco Sánchez Rumoroso|18750
Palestino|CL|ffffff|00703c|66|La Cisterna|8000
Olimpia|PY|ffffff|111111|71|Osvaldo Dominguez Dibb|22000
Cerro Porteño|PY|0b3a8f|d2001f|72|La Nueva Olla|45000
Libertad|PY|111111|ffffff|71|La Huerta|10100
Guaraní-PAR|PY|f7c600|111111|66|Rogelio Livieres|8000
Atlético Nacional|CO|00703c|ffffff|74|Atanasio Girardot|44863
Millonarios|CO|0b3a8f|ffffff|71|El Campín|39512
Independiente Santa Fe|CO|d2001f|ffffff|70|El Campín|39512
Junior Barranquilla|CO|d2001f|ffffff|71|Metropolitano|46692
América de Cali|CO|d2001f|ffffff|70|Pascual Guerrero|38588
Deportes Tolima|CO|7a1f2b|f7c600|69|Manuel Murillo Toro|28100
Independiente Medellín|CO|d2001f|0b3a8f|70|Atanasio Girardot|44863
LDU Quito|EC|ffffff|d2001f|74|Rodrigo Paz Delgado|41575
Independiente del Valle|EC|111111|0b7fc0|74|Banco Guayaquil|12000
Barcelona-EQU|EC|f7c600|111111|71|Monumental Banco Pichincha|59283
Emelec|EC|0b3a8f|ffffff|68|George Capwell|40000
Universitario|PE|f4ead0|c8102e|70|Monumental U|80093
Alianza Lima|PE|0b2a5b|ffffff|70|Alejandro Villanueva|33938
Sporting Cristal|PE|5bb5e8|ffffff|68|Alberto Gallardo|11600
Melgar|PE|d2001f|111111|66|Monumental UNSA|60000
Cienciano|PE|d2001f|ffffff|64|Garcilaso de la Vega|42056
Bolívar|BO|5bb5e8|ffffff|68|Hernando Siles|41143
The Strongest|BO|f7c600|111111|66|Hernando Siles|41143
Always Ready|BO|ffffff|d2001f|65|Municipal de El Alto|25000
Deportivo Táchira|VE|f7c600|111111|63|Pueblo Nuevo|38755
Carabobo|VE|7a1f2b|ffffff|62|Misael Delgado|10400
Universidad Central|VE|ffffff|0b3a8f|62|Olímpico UCV|23940
Caracas|VE|d2001f|111111|61|Olímpico UCV|23940
Academia Puerto Cabello|VE|0b3a8f|c8102e|60|La Bombonerita|7500
Monagas|VE|0b3a8f|c8102e|58|Monumental de Maturín|51796`),
};

const NIVEIS = [ // do mais baixo ao topo: escada mostrada ao jogador
  { id: 'AM2', n: 'Amador 2ª Divisão', cat: 'Amador', lic: 0 },
  { id: 'AM1', n: 'Amador 1ª Divisão', cat: 'Amador', lic: 0 },
  { id: 'RJ5', n: 'Carioca Série C', cat: 'Semiprofissional', lic: 1 },
  { id: 'RJ4', n: 'Carioca Série B2', cat: 'Semiprofissional', lic: 1 },
  { id: 'RJ3', n: 'Carioca Série B1', cat: 'Profissional', lic: 2 },
  { id: 'RJ2', n: 'Carioca Série A2', cat: 'Profissional', lic: 2 },
  { id: 'RJ1', n: 'Carioca Série A', cat: 'Profissional', lic: 3 },
  { id: 'BRD', n: 'Brasileiro Série D', cat: 'Nacional', lic: 3 },
  { id: 'BRC', n: 'Brasileiro Série C', cat: 'Nacional', lic: 3 },
  { id: 'BRB', n: 'Brasileiro Série B', cat: 'Nacional', lic: 4 },
  { id: 'BRA', n: 'Brasileiro Série A', cat: 'Nacional', lic: 4 },
];
const LICENCAS = [
  { n: 'Sem licença', c: 0, sem: 0 },
  { n: 'Licença C', c: 1500, sem: 4 },
  { n: 'Licença B', c: 6000, sem: 6 },
  { n: 'Licença A', c: 18000, sem: 8 },
  { n: 'Licença PRO', c: 45000, sem: 10 },
];

const NOMES = 'João,Pedro,Lucas,Gabriel,Matheus,Rafael,Bruno,Thiago,Felipe,Gustavo,Vinícius,Leandro,Anderson,Diego,Douglas,Everton,Fábio,Jefferson,Luan,Marcos,Marlon,Nathan,Patrick,Renan,Rodrigo,Samuel,Tiago,Wallace,Wesley,Yuri,Caio,Davi,Igor,Kauã,Ruan,Ryan,Arthur,Breno,Danilo,Eduardo,Erick,Hugo,Ítalo,Jean,Jonas,Júlio,Kaique,Leonardo,Luiz,Maicon,Maurício,Michael,Murilo,Nicolas,Otávio,Paulo,Ramon,Robson,Ronald,Sandro,Tales,Uelton,Vitor,Wagner,Willian,Alan,Alex,Alisson,Cleiton,Denílson,Elias,Emerson,Fernando,Geovani,Henrique,Jorge,José,Juan,Welinton,Adriano'.split(',');
const SOBRE = 'Silva,Santos,Oliveira,Souza,Lima,Pereira,Ferreira,Costa,Ribeiro,Almeida,Carvalho,Gomes,Martins,Araújo,Rocha,Barbosa,Cardoso,Teixeira,Moreira,Cavalcante,Dias,Castro,Campos,Freitas,Moura,Nascimento,Batista,Reis,Nunes,Machado,Lopes,Mendes,Viana,Pinto,Ramos,Monteiro,Vieira,Farias,Correia,Azevedo,Peixoto,Fonseca,Tavares,Coelho,Pires,Assis,Duarte,Brito,Antunes,Siqueira,Xavier,Bastos,Rangel,Quintanilha,Sampaio,Paiva,Amaral,Neves'.split(',');
const APEL = 'Buiú,Pezão,Neguinho da Praça,Tico,Dedé,Bolinha,Gordinho,Magrão,Coquinho,Careca,Pelezinho,Juninho,Marquinhos,Dudu,Zé Carlos,Nenê,Cabeça,Foguinho,Canela,Miúdo,Tatu,Pintinho,Bambu,Fubá,Paçoca,Mamute,Cebola,Batata,Jacaré,Sabiá,Russo,Alemão,Ratinho,Pipoca,Chicão,Beto,Toninho,Betinho,Xandão,Preguinho,Vaguinho,Tinga,Sorriso,Tchê,Gago,Biro,Lelê,Caju,Soneca,Perninha'.split(',');
const NOMES_ES = 'Santiago,Mateo,Agustín,Facundo,Nicolás,Joaquín,Tomás,Lautaro,Ezequiel,Gonzalo,Sebastián,Cristian,Franco,Bruno,Maximiliano,Rodrigo,Emiliano,Julián,Leandro,Matías,Enzo,Lucas,Diego,Iván,Kevin,Alan,Brian,Jhon,Luis,Carlos'.split(',');
const SOBRE_ES = 'González,Rodríguez,Fernández,López,Martínez,Pérez,Gómez,Sánchez,Romero,Díaz,Álvarez,Torres,Ruiz,Ramírez,Flores,Benítez,Acosta,Medina,Herrera,Aguirre,Giménez,Gutiérrez,Molina,Castro,Ortiz,Silva,Núñez,Cabrera,Ríos,Vega,Quiñónez,Mosquera,Valencia,Caicedo'.split(',');
