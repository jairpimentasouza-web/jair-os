/* Ligas europeias: temporada 2026-27. Mesmo formato de data.js; país com 3 letras.
   Força e cores são estimativas. "#" depois do nome marca time B, que não pode subir. */
const PAISES = { ENG: 'Inglaterra', ESP: 'Espanha', ITA: 'Itália', ALE: 'Alemanha', FRA: 'França', POR: 'Portugal', BEL: 'Bélgica', HOL: 'Holanda', NOR: 'Noruega', TUR: 'Turquia', UCR: 'Ucrânia', TCH: 'Tchéquia', SVK: 'Eslováquia', GRE: 'Grécia', AUT: 'Áustria', AZE: 'Azerbaijão', HUN: 'Hungria', CRO: 'Croácia', ESC: 'Escócia', POL: 'Polônia', SLO: 'Eslovênia', CHP: 'Chipre', ISR: 'Israel', BUL: 'Bulgária', ARM: 'Armênia', DIN: 'Dinamarca', SER: 'Sérvia', SUI: 'Suíça', FIN: 'Finlândia', GIB: 'Gibraltar', BOS: 'Bósnia', CAZ: 'Cazaquistão', ROM: 'Romênia', LET: 'Letônia', AND: 'Andorra', LIT: 'Lituânia', SUE: 'Suécia', GEO: 'Geórgia', ALB: 'Albânia' };
const LIGAS = { // up: acesso direto; po: playoff ('6' = 3º ao 8º, '4' = 3º ao 6º, 'x' = 3º contra o 16º da 1ª); ucl/uel/uecl: vagas
  ENG: { l1: 'Premier League', l2: 'Championship', copa: 'Copa da Inglaterra', po: '6', ucl: 5, uel: 3, uecl: 1 },
  ESP: { l1: 'La Liga', l2: 'La Liga 2', copa: 'Copa do Rei', po: '4', ucl: 5, uel: 2, uecl: 1 },
  ITA: { l1: 'Serie A Italiana', l2: 'Serie B Italiana', copa: 'Copa da Itália', po: '6', ucl: 4, uel: 2, uecl: 1 },
  ALE: { l1: 'Bundesliga', l2: 'Bundesliga 2', copa: 'Copa da Alemanha', po: 'x', ucl: 4, uel: 2, uecl: 1 },
  FRA: { l1: 'Ligue 1', l2: 'Ligue 2', copa: 'Copa da França', po: 'x', ucl: 3, uel: 3, uecl: 1 },
  POR: { l1: 'Liga Portugal', l2: 'Liga Portugal 2', copa: 'Taça de Portugal', po: 'x', ucl: 2, uel: 2, uecl: 1 },
};
const NIVEU = {}; for (const p in LIGAS) { NIVEU[p + 1] = { id: p + 1, n: LIGAS[p].l1, cat: 'Europa', lic: 4 }; NIVEU[p + 2] = { id: p + 2, n: LIGAS[p].l2, cat: 'Europa', lic: 4 }; }
const BASEU = { ENG1: 82, ESP1: 78, ITA1: 78, ALE1: 77, FRA1: 75, POR1: 69, ENG2: 69, ESP2: 65, ITA2: 65, ALE2: 66, FRA2: 63, POR2: 57 };

const EU = {
  ENG1: `Arsenal|ENG|e2001a|ffffff|92|Emirates Stadium|60704|Londres
Aston Villa|ENG|7a1f3d|8ec6e8|84|Villa Park|36887|Birmingham
Bournemouth|ENG|c8102e|111111|82|Dean Court|12357|Bournemouth
Brentford|ENG|d2001f|ffffff|79|Brentford Community|17250|Londres
Brighton|ENG|0b57b8|ffffff|81|Falmer Stadium|32176|Falmer
Chelsea|ENG|0b3aa8|ffffff|86|Stamford Bridge|40044|Londres
Coventry City|ENG|7ec3ea|0b2a5b|74|Coventry Building Society|32609|Coventry
Crystal Palace|ENG|0b3a8f|c8102e|80|Selhurst Park|25194|Londres
Everton|ENG|0b3a8f|ffffff|79|Hill Dickinson|52769|Liverpool
Fulham|ENG|ffffff|111111|79|Craven Cottage|28107|Londres
Hull City|ENG|f28a1a|111111|72|MKM Stadium|24983|Hull
Ipswich Town|ENG|0b3a8f|ffffff|73|Portman Road|30056|Ipswich
Leeds United|ENG|ffffff|1d428a|77|Elland Road|37633|Leeds
Liverpool|ENG|c8102e|ffffff|88|Anfield|61276|Liverpool
Manchester City|ENG|6cabdd|ffffff|91|City of Manchester|61038|Manchester
Manchester United|ENG|d2001f|111111|86|Old Trafford|74158|Manchester
Newcastle United|ENG|111111|ffffff|83|St James' Park|52729|Newcastle
Nottingham Forest|ENG|d2001f|ffffff|79|City Ground|31212|Nottingham
Sunderland|ENG|e2001a|ffffff|80|Stadium of Light|48095|Sunderland
Tottenham|ENG|ffffff|132257|82|Tottenham Hotspur Stadium|62850|Londres`,
  ENG2: `Birmingham City|ENG|0b3a8f|ffffff|69|St Andrew's|29409|Birmingham
Blackburn Rovers|ENG|0b57b8|ffffff|65|Ewood Park|31367|Blackburn
Bolton Wanderers|ENG|ffffff|0b2a5b|63|Toughsheet|28723|Horwich
Bristol City|ENG|c8102e|ffffff|66|Ashton Gate|26462|Bristol
Burnley|ENG|7a1f3d|8ec6e8|73|Turf Moor|21990|Burnley
Cardiff City|ENG|0b3a8f|ffffff|65|Cardiff City Stadium|33280|Cardiff
Charlton Athletic|ENG|d2001f|ffffff|64|The Valley|27111|Londres
Derby County|ENG|ffffff|111111|66|Pride Park|33597|Derby
Lincoln City|ENG|c8102e|ffffff|61|Sincil Bank|11400|Lincoln
Middlesbrough|ENG|d2001f|ffffff|71|Riverside|34742|Middlesbrough
Millwall|ENG|0b2a5b|ffffff|69|The Den|20146|Londres
Norwich City|ENG|fff200|00703c|68|Carrow Road|27359|Norwich
Portsmouth|ENG|0b3aa8|ffffff|63|Fratton Park|20867|Portsmouth
Preston North End|ENG|ffffff|0b2a5b|65|Deepdale|23408|Preston
Queens Park Rangers|ENG|0b57b8|ffffff|66|Loftus Road|18439|Londres
Sheffield United|ENG|e2001a|ffffff|70|Bramall Lane|32050|Sheffield
Southampton|ENG|d2001f|ffffff|72|St Mary's|32384|Southampton
Stoke City|ENG|e2001a|ffffff|66|bet365 Stadium|30089|Stoke
Swansea City|ENG|ffffff|111111|67|Swansea.com Stadium|21088|Swansea
Watford|ENG|fbee23|111111|67|Vicarage Road|22200|Watford
West Bromwich Albion|ENG|122f67|ffffff|67|The Hawthorns|26850|West Bromwich
West Ham United|ENG|7a263a|1bb1e7|76|London Stadium|62500|Londres
Wolverhampton|ENG|fdb913|111111|74|Molineux|31750|Wolverhampton
Wrexham|ENG|d2001f|ffffff|69|Racecourse Ground|10771|Wrexham`,
  ESP1: `Alavés|ESP|0b57b8|ffffff|74|Mendizorrotza|19840|Vitoria-Gasteiz
Athletic Bilbao|ESP|e2001a|ffffff|81|San Mamés|53289|Bilbao
Atlético de Madrid|ESP|cb3524|ffffff|87|Metropolitano|70813|Madrid
Barcelona|ESP|a50044|004d98|92|Camp Nou|62652|Barcelona
Celta de Vigo|ESP|8ac3ee|e2001a|78|Balaídos|24870|Vigo
Deportivo La Coruña|ESP|0b57b8|ffffff|71|Riazor|32660|A Coruña
Elche|ESP|ffffff|05642c|73|Martínez Valero|31388|Elche
Espanyol|ESP|0b7fc0|ffffff|76|Cornellà-El Prat|37776|Cornellà
Getafe|ESP|0b57b8|ffffff|75|Coliseum|16500|Getafe
Levante|ESP|0b3a8f|a50044|72|Ciutat de València|26354|Valência
Málaga|ESP|5bb5e8|ffffff|70|La Rosaleda|30044|Málaga
Osasuna|ESP|c8102e|0b2a5b|75|El Sadar|23576|Pamplona
Racing Santander|ESP|ffffff|00703c|71|El Sardinero|22308|Santander
Rayo Vallecano|ESP|ffffff|e2001a|76|Vallecas|14708|Madrid
Real Betis|ESP|00954c|ffffff|82|La Cartuja|70000|Sevilha
Real Madrid|ESP|ffffff|febe10|93|Santiago Bernabéu|83186|Madrid
Real Sociedad|ESP|0b57b8|ffffff|79|Reale Arena|39313|San Sebastián
Sevilla|ESP|ffffff|d2001f|76|Sánchez-Pizjuán|43883|Sevilha
Valencia|ESP|ffffff|111111|76|Mestalla|49430|Valência
Villarreal|ESP|ffe667|005187|82|La Cerámica|23008|Villarreal`,
  ESP2: `Albacete|ESP|ffffff|c8102e|64|Carlos Belmonte|17524|Albacete
Almería|ESP|e2001a|ffffff|69|UD Almería Stadium|15000|Almería
Andorra FC|ESP|0b3a8f|f7c600|63|Encamp|5108|Encamp
Burgos|ESP|ffffff|111111|66|El Plantío|12194|Burgos
Cádiz|ESP|fdea14|0b3a8f|65|JP Financial|20724|Cádiz
Castellón|ESP|ffffff|111111|67|Castàlia|15500|Castellón
Celta B#|ESP|8ac3ee|ffffff|58|Balaídos|24870|Vigo
Ceuta|ESP|ffffff|111111|62|Alfonso Murube|6500|Ceuta
Córdoba|ESP|ffffff|00703c|64|Nuevo Arcángel|20989|Córdoba
Eibar|ESP|0b3a8f|a50044|65|Ipurua|8164|Eibar
Eldense|ESP|0b3a8f|c8102e|59|Pepico Amat|5776|Elda
Girona|ESP|cd2534|ffffff|73|Montilivi|14624|Girona
Granada|ESP|c8102e|ffffff|65|Nuevo Los Cármenes|19189|Granada
Las Palmas|ESP|ffe400|0b57b8|69|Gran Canaria|32392|Las Palmas
Leganés|ESP|0b57b8|ffffff|66|Butarque|14422|Leganés
Mallorca|ESP|d2001f|111111|73|Son Moix|23142|Palma
Real Oviedo|ESP|0b3a8f|ffffff|69|Carlos Tartiere|30500|Oviedo
Real Sociedad B#|ESP|0b57b8|ffffff|58|Zubieta|4000|San Sebastián
Sabadell|ESP|0b57b8|ffffff|59|Nova Creu Alta|11908|Sabadell
Sporting Gijón|ESP|e2001a|ffffff|65|El Molinón|29371|Gijón
Tenerife|ESP|ffffff|0b3a8f|62|Heliodoro Rodríguez López|22824|Tenerife
Valladolid|ESP|5a2d81|ffffff|66|José Zorrilla|27618|Valladolid`,
  ITA1: `Atalanta|ITA|1e71b8|111111|84|New Balance Arena|23439|Bérgamo
Bologna|ITA|a21c26|1a2f48|81|Renato Dall'Ara|38279|Bolonha
Cagliari|ITA|a50034|0b2a5b|74|Unipol Domus|16416|Cagliari
Como|ITA|0b57b8|ffffff|82|Giuseppe Sinigaglia|13602|Como
Fiorentina|ITA|5a2d91|ffffff|79|Artemio Franchi|43118|Florença
Frosinone|ITA|fff200|0b3a8f|70|Benito Stirpe|16227|Frosinone
Genoa|ITA|a50034|0b2a5b|75|Luigi Ferraris|33205|Gênova
Internazionale|ITA|0b57b8|111111|90|Giuseppe Meazza|75710|Milão
Juventus|ITA|ffffff|111111|86|Allianz Stadium|41507|Turim
Lazio|ITA|87d8f7|ffffff|80|Olímpico de Roma|70634|Roma
Lecce|ITA|fff200|d2001f|73|Via del Mare|30354|Lecce
Milan|ITA|d2001f|111111|85|San Siro|75710|Milão
Monza|ITA|e2001a|ffffff|72|Brianteo|17102|Monza
Napoli|ITA|12a0d7|ffffff|87|Diego Armando Maradona|54732|Nápoles
Parma|ITA|ffffff|111111|74|Ennio Tardini|22352|Parma
Roma|ITA|8e1f2f|f0bc42|84|Olímpico de Roma|70634|Roma
Sassuolo|ITA|00a752|111111|75|Mapei Stadium|21515|Reggio Emilia
Torino|ITA|8a1e03|ffffff|75|Olimpico Grande Torino|28177|Turim
Udinese|ITA|ffffff|111111|75|Bluenergy Stadium|25132|Udine
Venezia|ITA|111111|f28a1a|71|Pier Luigi Penzo|12048|Veneza`,
  ITA2: `Arezzo|ITA|7a1f2b|ffffff|60|Città di Arezzo|13128|Arezzo
Ascoli|ITA|ffffff|111111|61|Del Duca|12461|Ascoli Piceno
Avellino|ITA|00703c|ffffff|63|Partenio|26000|Avellino
Benevento|ITA|f7c600|d2001f|63|Ciro Vigorito|16867|Benevento
Carrarese|ITA|5bb5e8|f7c600|62|Dei Marmi|4194|Carrara
Catanzaro|ITA|f7c600|d2001f|66|Nicola Ceravolo|14650|Catanzaro
Cesena|ITA|ffffff|111111|65|Dino Manuzzi|20194|Cesena
Cremonese|ITA|c8102e|a8a8a8|70|Giovanni Zini|20641|Cremona
Empoli|ITA|0b57b8|ffffff|67|Carlo Castellani|16284|Empoli
Hellas Verona|ITA|0b2a5b|ffe400|71|Marcantonio Bentegodi|39211|Verona
Juve Stabia|ITA|ffe400|0b3a8f|63|Romeo Menti|7642|Castellammare di Stabia
Mantova|ITA|ffffff|c8102e|61|Danilo Martelli|14884|Mântua
Modena|ITA|ffe400|0b3a8f|66|Alberto Braglia|21151|Módena
Padova|ITA|ffffff|c8102e|61|Euganeo|32420|Pádua
Palermo|ITA|f7a8c4|111111|70|Renzo Barbera|36365|Palermo
Pisa|ITA|0b2a5b|111111|70|Arena Garibaldi|12508|Pisa
Sampdoria|ITA|1b5497|ffffff|66|Luigi Ferraris|33205|Gênova
Südtirol|ITA|ffffff|d2001f|62|Marco Druso|5539|Bolzano
Vicenza|ITA|e2001a|ffffff|62|Romeo Menti|12000|Vicenza
Virtus Entella|ITA|5bb5e8|ffffff|61|Comunale|5535|Chiavari`,
  ALE1: `Augsburg|ALE|ffffff|ba3733|75|WWK Arena|30660|Augsburgo
Union Berlin|ALE|d4011d|ffffff|75|An der Alten Försterei|22012|Berlim
Werder Bremen|ALE|1d9053|ffffff|76|Weserstadion|42100|Bremen
Borussia Dortmund|ALE|fde100|111111|86|Signal Iduna Park|81365|Dortmund
Elversberg|ALE|111111|ffffff|69|An der Kaiserlinde|10000|Spiesen-Elversberg
Eintracht Frankfurt|ALE|111111|e1000f|80|Deutsche Bank Park|59500|Frankfurt
Freiburg|ALE|d2001f|ffffff|80|Europa-Park Stadion|34700|Freiburg
Hamburgo|ALE|0a3f86|ffffff|76|Volksparkstadion|57000|Hamburgo
Hoffenheim|ALE|1961b5|ffffff|80|PreZero Arena|30150|Sinsheim
Colônia 1. FC|ALE|ed1c24|ffffff|75|RheinEnergieStadion|49698|Colônia
RB Leipzig|ALE|ffffff|dd0741|83|Red Bull Arena|47800|Leipzig
Bayer Leverkusen|ALE|e32221|111111|84|BayArena|30210|Leverkusen
Mainz 05|ALE|c3141e|ffffff|77|MEWA Arena|33305|Mainz
Borussia Mönchengladbach|ALE|ffffff|111111|76|Borussia-Park|54057|Mönchengladbach
Bayern de Munique|ALE|dc052d|ffffff|93|Allianz Arena|75000|Munique
Paderborn|ALE|0b57b8|111111|69|Home Deluxe Arena|15000|Paderborn
Schalke 04|ALE|004d9d|ffffff|73|Veltins-Arena|62271|Gelsenkirchen
Stuttgart|ALE|ffffff|e32219|82|MHPArena|60058|Stuttgart`,
  ALE2: `Hertha Berlim|ALE|005ca9|ffffff|68|Estádio Olímpico de Berlim|74649|Berlim
Arminia Bielefeld|ALE|0b57b8|ffffff|64|Schüco-Arena|27332|Bielefeld
Bochum|ALE|005ca9|ffffff|66|Ruhrstadion|26000|Bochum
Eintracht Braunschweig|ALE|ffdd00|0b3a8f|62|Eintracht-Stadion|23325|Braunschweig
Energie Cottbus|ALE|c8102e|ffffff|61|LEAG Energie Stadion|22528|Cottbus
Darmstadt 98|ALE|0b57b8|ffffff|67|Böllenfalltor|17650|Darmstadt
Dynamo Dresden|ALE|ffdd00|7a1f2b|64|Rudolf-Harbig|32249|Dresden
Greuther Fürth|ALE|ffffff|00954c|62|Ronhof|16626|Fürth
Hannover 96|ALE|c8102e|111111|68|Heinz von Heiden Arena|49000|Hannover
Heidenheim|ALE|e2001a|0b3a8f|70|Voith-Arena|15000|Heidenheim
Kaiserslautern|ALE|c8102e|ffffff|67|Fritz-Walter-Stadion|49327|Kaiserslautern
Karlsruher|ALE|0b57b8|ffffff|65|Wildpark|34302|Karlsruhe
Holstein Kiel|ALE|0b57b8|ffffff|66|Holstein-Stadion|15034|Kiel
Magdeburg|ALE|0b57b8|ffffff|63|Avnet Arena|30098|Magdeburgo
Nürnberg|ALE|9d1f2f|ffffff|65|Max-Morlock-Stadion|49923|Nuremberg
Osnabrück|ALE|5a2d81|ffffff|61|Bremer Brücke|15741|Osnabrück
St. Pauli|ALE|5a3a22|ffffff|71|Millerntor|29546|Hamburgo
Wolfsburg|ALE|65b32e|ffffff|74|Volkswagen Arena|30000|Wolfsburg`,
  FRA1: `Angers|FRA|111111|ffffff|71|Raymond Kopa|19800|Angers
Auxerre|FRA|ffffff|0b57b8|71|Abbé Deschamps|17897|Auxerre
Brest|FRA|e2001a|ffffff|75|Francis-Le Blé|15220|Brest
Le Havre|FRA|8ac3ee|0b2a5b|71|Stade Océane|25181|Le Havre
Le Mans|FRA|d2001f|f7c600|67|Marie-Marvingt|25064|Le Mans
Lens|FRA|ffe400|e2001a|82|Bollaert-Delelis|38223|Lens
Lille|FRA|e01e13|20325f|81|Pierre-Mauroy|50186|Lille
Lorient|FRA|f58113|111111|73|Moustoir|18110|Lorient
Lyon|FRA|ffffff|0b3a8f|81|Groupama Stadium|59186|Lyon
Olympique de Marseille|FRA|ffffff|2faee0|83|Vélodrome|67394|Marselha
Monaco|FRA|e63031|ffffff|80|Louis II|16360|Mônaco
Nice|FRA|d2001f|111111|75|Allianz Riviera|36178|Nice
Paris FC|FRA|0b2a5b|ffffff|74|Jean-Bouin|20000|Paris
Paris Saint-Germain|FRA|004170|da291c|93|Parc des Princes|47926|Paris
Rennes|FRA|e2001a|111111|80|Roazhon Park|29778|Rennes
Strasbourg|FRA|009fe3|ffffff|80|La Meinau|32000|Estrasburgo
Toulouse|FRA|5a2d81|ffffff|75|Stadium|33150|Toulouse
Troyes|FRA|0b57b8|ffffff|67|Stade de l'Aube|21877|Troyes`,
  FRA2: `Annecy|FRA|d2001f|ffffff|61|Parc des Sports|15660|Annecy
Boulogne|FRA|d2001f|111111|58|Stade de la Libération|9534|Boulogne-sur-Mer
Clermont|FRA|c8102e|0b57b8|61|Gabriel-Montpied|11980|Clermont-Ferrand
Dijon|FRA|e2001a|ffffff|59|Gaston Gérard|15995|Dijon
Dunkerque|FRA|0b57b8|ffffff|62|Marcel-Tribut|4933|Dunquerque
Grenoble|FRA|0b57b8|ffffff|61|Stade des Alpes|20068|Grenoble
Guingamp|FRA|e2001a|111111|63|Roudourou|18378|Guingamp
Laval|FRA|f28a1a|111111|59|Francis Le Basser|18607|Laval
Metz|FRA|7a1f3d|ffffff|68|Saint-Symphorien|28786|Metz
Montpellier|FRA|0b2a5b|f28a1a|65|La Mosson|32900|Montpellier
Nancy|FRA|ffffff|e2001a|60|Marcel-Picot|20087|Nancy
Nantes|FRA|fcd405|00854a|71|La Beaujoire|35322|Nantes
Pau|FRA|ffe400|0b57b8|61|Nouste Camp|4031|Pau
Red Star|FRA|00703c|ffffff|64|Stade Bauer|10000|Saint-Ouen
Reims|FRA|ee2223|ffffff|68|Auguste-Delaune|21029|Reims
Rodez|FRA|e2001a|f7c600|62|Paul-Lignon|6761|Rodez
Saint-Étienne|FRA|00954c|ffffff|70|Geoffroy-Guichard|41965|Saint-Étienne
Sochaux|FRA|ffe400|0b3a8f|60|Auguste-Bonal|20005|Montbéliard`,
  POR1: `Académico de Viseu|POR|111111|ffffff|59|Fontelo|6912|Viseu
Alverca|POR|c8102e|0b3a8f|64|Complexo do Alverca|6932|Alverca
Arouca|POR|ffe400|0b3a8f|66|Municipal de Arouca|5000|Arouca
Benfica|POR|e2001a|ffffff|84|Estádio da Luz|68100|Lisboa
Braga|POR|dc052d|ffffff|79|Municipal de Braga|30286|Braga
Casa Pia|POR|111111|ffffff|65|Rio Maior|7000|Lisboa
Estoril Praia|POR|ffe400|0b57b8|67|António Coimbra da Mota|5094|Estoril
Estrela da Amadora|POR|00703c|c8102e|64|José Gomes|9288|Amadora
Famalicão|POR|ffffff|0b57b8|70|Municipal de Famalicão|5186|Famalicão
Gil Vicente|POR|c8102e|0b3a8f|68|Cidade de Barcelos|12046|Barcelos
Marítimo|POR|00703c|c8102e|63|Estádio do Marítimo|10600|Funchal
Moreirense|POR|00703c|ffffff|66|Comendador Joaquim de Almeida Freitas|6150|Guimarães
Nacional da Madeira|POR|111111|ffffff|64|Estádio da Madeira|5200|Funchal
Porto|POR|0b57b8|ffffff|85|Estádio do Dragão|50033|Porto
Rio Ave|POR|00703c|ffffff|66|Estádio dos Arcos|5300|Vila do Conde
Santa Clara|POR|c8102e|ffffff|66|São Miguel|12500|Ponta Delgada
Sporting|POR|008057|ffffff|85|José Alvalade|52095|Lisboa
Vitória de Guimarães|POR|ffffff|111111|71|D. Afonso Henriques|30029|Guimarães`,
  POR2: `Académica|POR|111111|ffffff|56|Cidade de Coimbra|29622|Coimbra
AFS|POR|c8102e|ffffff|59|Vila das Aves|6230|Vila das Aves
Amarante|POR|ffffff|111111|52|Municipal de Amarante|5000|Amarante
Benfica B#|POR|e2001a|ffffff|58|Benfica Campus|2644|Seixal
Chaves|POR|0b3a8f|c8102e|59|Eng. Manuel Branco Teixeira|8400|Chaves
Farense|POR|ffffff|111111|57|São Luís|7000|Faro
Feirense|POR|0b57b8|ffffff|55|Marcolino Castro|5401|Santa Maria da Feira
Felgueiras|POR|c8102e|0b3a8f|56|Dr. Machado de Matos|7540|Felgueiras
Leixões|POR|e2001a|ffffff|57|Estádio do Mar|6000|Matosinhos
Lusitânia Lourosa|POR|ffe400|111111|58|Lusitânia de Lourosa|4900|Lourosa
Penafiel|POR|c8102e|111111|56|25 de Abril|5230|Penafiel
Portimonense|POR|111111|ffffff|57|Municipal de Portimão|4961|Portimão
Porto B#|POR|0b57b8|ffffff|57|Luís Filipe Menezes|3800|Vila Nova de Gaia
Sporting B#|POR|008057|ffffff|58|Aurélio Pereira|1180|Alcochete
Tondela|POR|ffe400|00703c|60|João Cardoso|5000|Tondela
Torreense|POR|7a1f2b|0b57b8|61|Manuel Marques|2431|Torres Vedras
União de Leiria|POR|ffffff|c8102e|58|Dr. Magalhães Pessoa|23888|Leiria
Vizela|POR|0b57b8|ffffff|57|FC Vizela|6000|Vizela`,
  /* Clubes de outros países que disputaram as copas da UEFA de 2026-27 */
  EUX: `Club Brugge|BEL|0b57b8|111111|80||29062|Bruges
PSV|HOL|ed1c24|ffffff|82|Philips Stadion|35000|Eindhoven
Feyenoord|HOL|e2001a|ffffff|79|De Kuip|47500|Roterdã
Bodø/Glimt|NOR|ffe400|111111|77|Aspmyra|8300|Bodø
Fenerbahçe|TUR|0b2a5b|ffe400|80|Şükrü Saracoğlu|47834|Istambul
Shakhtar Donetsk|UCR|f58113|111111|76||30000|Donetsk
Galatasaray|TUR|a90432|fdb912|82|Rams Park|53978|Istambul
Slavia Praga|TCH|d2001f|ffffff|77|Fortuna Arena|19370|Praga
Slovan Bratislava|SVK|5bb5e8|ffffff|68|Tehelné pole|22500|Bratislava
AEK Atenas|GRE|ffe400|111111|75||32500|Atenas
LASK|AUT|111111|ffffff|71||19000|Linz
Viking|NOR|0b2a5b|ffffff|70||15900|Stavanger
Sabah|AZE|0b57b8|ffffff|66||13000|Baku
AZ Alkmaar|HOL|d2001f|ffffff|76|AFAS Stadion|19500|Alkmaar
Olympiacos|GRE|d2001f|ffffff|78|Karaiskakis|33000|Pireu
Ferencváros|HUN|00703c|ffffff|74|Groupama Aréna|22000|Budapeste
Viktoria Plzeň|TCH|d2001f|0b57b8|74||11700|Plzeň
Union Saint-Gilloise|BEL|ffe400|0b57b8|78|Joseph Marien|9400|Bruxelas
Dinamo Zagreb|CRO|0b57b8|ffffff|74|Maksimir|25000|Zagreb
RB Salzburg|AUT|ffffff|d2001f|74||30188|Salzburgo
Celtic|ESC|00954c|ffffff|75|Celtic Park|60411|Glasgow
Sparta Praga|TCH|9d1f2f|ffe400|75|Letná|18900|Praga
Anderlecht|BEL|5a2d81|ffffff|74|Lotto Park|22500|Bruxelas
Sturm Graz|AUT|111111|ffffff|71||16300|Graz
Lech Poznań|POL|0b57b8|ffffff|72||43000|Poznań
Celje|SLO|0b57b8|ffe400|68||13000|Celje
Jagiellonia|POL|ffe400|d2001f|70||22400|Białystok
Omonia|CHP|00703c|ffffff|68||22800|Nicósia
Beşiktaş|TUR|111111|ffffff|77|Beşiktaş Park|42500|Istambul
Hapoel Be'er Sheva|ISR|d2001f|ffffff|66||16100|Be'er Sheva
NEC Nijmegen|HOL|d2001f|00703c|73||12500|Nijmegen
OFI Creta|GRE|111111|ffffff|66||9000|Heraklion
Lillestrøm|NOR|ffe400|111111|66||11500|Lillestrøm
Levski Sofia|BUL|0b57b8|ffffff|68||17700|Sófia
Ararat-Armenia|ARM|d2001f|0b57b8|60||14400|Ierevan
Ajax|HOL|ffffff|d2122e|78|Johan Cruijff Arena|55800|Amsterdã
Copenhague|DIN|ffffff|0b3a8f|73|Parken|38000|Copenhague
Midtjylland|DIN|111111|d2001f|74||11400|Herning
Estrela Vermelha|SER|e2001a|ffffff|74|Rajko Mitić|51700|Belgrado
Gent|BEL|0b57b8|ffffff|73||20000|Gante
Panathinaikos|GRE|00703c|ffffff|74||16000|Atenas
Pafos|CHP|0b57b8|ffffff|69||9400|Pafos
Lugano|SUI|111111|ffffff|69||8000|Lugano
KuPS|FIN|ffe400|111111|62||5000|Kuopio
Twente|HOL|d2001f|ffffff|74|De Grolsch Veste|30200|Enschede
Lincoln Red Imps|GIB|d2001f|111111|56||5000|Gibraltar
Borac Banja Luka|BOS|d2001f|0b57b8|62||10000|Banja Luka
Sint-Truiden|BEL|ffe400|0b57b8|72||14600|Sint-Truiden
Brann|NOR|d2001f|ffffff|70||17000|Bergen
Hearts|ESC|7a1f3d|ffffff|71|Tynecastle|19800|Edimburgo
Kairat|CAZ|ffe400|111111|66||23800|Almaty
Trabzonspor|TUR|7a1f3d|1bb1e7|76||40700|Trabzon
Universitatea Craiova|ROM|0b57b8|ffffff|68||30900|Craiova
Riga FC|LET|0b57b8|ffffff|62||8000|Riga
Hajduk Split|CRO|ffffff|0b57b8|70|Poljud|34000|Split
Jablonec|TCH|00703c|ffffff|69||6100|Jablonec
Nordsjælland|DIN|ffe400|d2001f|70||10000|Farum
AGF Aarhus|DIN|ffffff|0b3a8f|71||12000|Aarhus
Inter d'Escaldes|AND|111111|0b57b8|52||3300|Escaldes
Thun|SUI|d2001f|ffffff|69||10000|Thun
CSKA Sofia|BUL|d2001f|ffffff|67||18000|Sófia
Kauno Žalgiris|LIT|00703c|ffffff|60||15000|Kaunas
Mjällby|SUE|ffe400|111111|68||6500|Hällevik
Iberia 1999|GEO|d2001f|ffffff|61||27000|Tbilisi
Egnatia|ALB|0b57b8|ffe400|59||4000|Rrogozhinë`,
};
for (const k in EU) EU[k] = parseClubs(EU[k]).map(d => d.n.endsWith('#') ? { ...d, n: d.n.slice(0, -1), b2: 1 } : d);

/* Participantes reais das copas europeias na primeira temporada */
const UEFA1 = {
  UCL: 'Paris Saint-Germain,Bayern de Munique,Real Madrid,Liverpool,Internazionale,Manchester City,Arsenal,Barcelona,Atlético de Madrid,Borussia Dortmund,Roma,Sporting,Aston Villa,Porto,Manchester United,Club Brugge,Real Betis,PSV,Feyenoord,Lille,Bodø/Glimt,Napoli,RB Leipzig,Villarreal,Fenerbahçe,Shakhtar Donetsk,Galatasaray,Slavia Praga,Slovan Bratislava,Stuttgart,AEK Atenas,LASK,Como,Lens,Viking,Sabah',
  UEL: "Bayer Leverkusen,Benfica,Juventus,Milan,Lyon,AZ Alkmaar,Olympiacos,Real Sociedad,Olympique de Marseille,Ferencváros,Viktoria Plzeň,Union Saint-Gilloise,Dinamo Zagreb,RB Salzburg,Celtic,Sparta Praga,Rennes,Anderlecht,Sturm Graz,Lech Poznań,Crystal Palace,Bournemouth,Sunderland,Celje,Jagiellonia,Omonia,Celta de Vigo,Hoffenheim,Beşiktaş,Torreense,Hapoel Be'er Sheva,NEC Nijmegen,OFI Creta,Lillestrøm,Levski Sofia,Ararat-Armenia",
  UEC: "Atalanta,Braga,Ajax,Freiburg,Monaco,Copenhague,Midtjylland,Estrela Vermelha,Gent,Panathinaikos,Pafos,Brighton,Lugano,Getafe,KuPS,Twente,Lincoln Red Imps,Borac Banja Luka,Sint-Truiden,Brann,Hearts,Kairat,Trabzonspor,Universitatea Craiova,Riga FC,Hajduk Split,Jablonec,Nordsjælland,AGF Aarhus,Inter d'Escaldes,Thun,CSKA Sofia,Kauno Žalgiris,Mjällby,Iberia 1999,Egnatia",
};
for (const k in UEFA1) UEFA1[k] = UEFA1[k].split(',');

/* Nomes fictícios por idioma: [nomes, sobrenomes] */
const POOL = {
  en: ['Jack,Harry,Oliver,George,Charlie,Jacob,Alfie,Tom,James,William,Joe,Ben,Luke,Callum,Ryan,Connor,Lewis,Kieran,Tyler,Marcus,Reece,Declan,Mason,Josh,Aaron', 'Smith,Taylor,Brown,Walker,Wright,Robinson,Thompson,White,Hughes,Edwards,Green,Hall,Wood,Harris,Clarke,Turner,Hill,Cooper,Ward,Morris,Baker,Parker,Bennett,Shaw,Mills,Barnes,Doyle,Fletcher,Palmer,Webb'],
  es: ['Álvaro,Sergio,Pablo,Iker,Adrián,Rubén,Javier,Mario,Unai,Dani,Hugo,Marcos,Raúl,Jorge,Víctor,Aitor,Gerard,Pol,Borja,Óscar,Iván,Álex,Jon,Miguel,Fran', 'García,Navarro,Moreno,Muñoz,Serrano,Blanco,Suárez,Ortega,Delgado,Marín,Sanz,Iglesias,Garrido,Cano,Prieto,Calvo,Vidal,Lozano,Pascual,Herrero,Soler,Ibáñez,Etxeberria,Pujol,Roca,Campos,Reyes,Crespo,Nieto,Rubio'],
  it: ['Marco,Matteo,Luca,Andrea,Francesco,Alessandro,Davide,Simone,Lorenzo,Federico,Riccardo,Gabriele,Giacomo,Nicolò,Tommaso,Stefano,Antonio,Giuseppe,Daniele,Filippo,Pietro,Samuele,Edoardo,Mattia,Cristian', 'Rossi,Russo,Ferrari,Esposito,Bianchi,Romano,Colombo,Ricci,Marino,Greco,Conti,Gallo,Mancini,Rizzo,Lombardi,Moretti,Barbieri,Fontana,Santoro,Mariani,Rinaldi,Caruso,Ferrara,Galli,Martini,Leone,Longo,Gentile,Vitale,Serra'],
  de: ['Lukas,Leon,Jonas,Finn,Maximilian,Felix,Paul,Tim,Niklas,Jan,Philipp,Moritz,Julian,Fabian,Florian,Simon,Tobias,Marcel,Kevin,Nico,Robin,David,Erik,Lars,Sebastian', 'Müller,Schmidt,Schneider,Fischer,Weber,Meyer,Wagner,Becker,Schulz,Hoffmann,Koch,Bauer,Richter,Klein,Wolf,Neumann,Schwarz,Zimmermann,Braun,Krüger,Hartmann,Lange,Werner,Krause,Lehmann,Köhler,König,Huber,Kaiser,Vogel'],
  fr: ['Lucas,Hugo,Théo,Enzo,Antoine,Maxime,Alexandre,Quentin,Baptiste,Clément,Romain,Julien,Nathan,Mathis,Yanis,Adrien,Rayan,Ousmane,Moussa,Ibrahima,Kylian,Florian,Axel,Jordan,Loïc', 'Martin,Bernard,Dubois,Thomas,Petit,Durand,Leroy,Moreau,Simon,Laurent,Lefebvre,Roux,Fournier,Girard,Bonnet,Lambert,Fontaine,Rousseau,Mercier,Guérin,Diallo,Traoré,Koné,Camara,Diarra,Cissé,Benali,Mendy,Faure,Blanchard'],
  pt: ['Tiago,Diogo,João,Gonçalo,Rúben,Nuno,Ricardo,André,Francisco,Miguel,Rafael,Tomás,Bernardo,Afonso,Rodrigo,Martim,Duarte,Hélder,Fábio,Vasco,Simão,Pedro,Daniel,Hugo,Luís', 'Silva,Santos,Ferreira,Pereira,Oliveira,Costa,Rodrigues,Martins,Sousa,Fernandes,Gonçalves,Gomes,Lopes,Marques,Almeida,Ribeiro,Pinto,Carvalho,Teixeira,Moreira,Correia,Mendes,Nunes,Vieira,Cardoso,Rocha,Neves,Coelho,Cruz,Magalhães'],
  nl: ['Daan,Sem,Milan,Luuk,Thijs,Jesse,Lars,Bram,Ruben,Stijn,Joris,Wout,Jelle,Sander,Koen,Arne,Mats,Niels,Pieter,Dylan', 'De Jong,Jansen,De Vries,Van den Berg,Bakker,Visser,Smit,Meijer,De Boer,Mulder,Peeters,Janssens,Maes,Jacobs,Claes,Willems,Van Dam,Hendriks,Dekker,Vermeulen'],
  no: ['Erik,Magnus,Kristian,Sander,Jonas,Henrik,Mathias,Oskar,Emil,Mikkel,Frederik,Rasmus,Anders,Viktor,Lasse,Sindre,Elias,Oliver,Nikolai,Gustav', 'Hansen,Johansen,Olsen,Larsen,Andersen,Nilsen,Berg,Haugen,Nielsen,Jensen,Christensen,Lund,Dahl,Karlsson,Lindberg,Eriksson,Solberg,Moen,Virtanen,Laine'],
  sl: ['Petr,Jakub,Tomáš,Marek,Luka,Ivan,Filip,Matej,Nikola,Stefan,Milan,Dušan,Kamil,Piotr,Adam,Vladimir,Oleksandr,Andrij,Dimitar,Georgi', 'Novák,Horák,Kovač,Marić,Jovanović,Petrović,Babić,Kowalski,Nowak,Wójcik,Zieliński,Shevchuk,Bondar,Petrov,Ivanov,Dimitrov,Kučera,Hudák,Popović,Perić'],
  tr: ['Emre,Mehmet,Burak,Yusuf,Arda,Kerem,Ozan,Cenk,Hakan,Mert,Umut,Oğuz,Berkay,Efe,Kaan', 'Yılmaz,Kaya,Demir,Şahin,Çelik,Yıldız,Aydın,Öztürk,Arslan,Doğan,Kılıç,Aslan,Koç,Kurt,Özdemir'],
  gr: ['Giorgos,Dimitris,Kostas,Nikos,Vasilis,Christos,Panagiotis,Andreas,Thanasis,Manolis,Petros,Stavros', 'Papadopoulos,Georgiou,Nikolaidis,Pappas,Dimitriou,Ioannou,Vlachos,Karagiannis,Alexiou,Christodoulou,Makris,Antoniou'],
};
for (const k in POOL) POOL[k] = POOL[k].map(s => s.split(','));
const LINGUA = { ENG: 'en', ESC: 'en', GIB: 'en', ESP: 'es', AND: 'es', ITA: 'it', ALE: 'de', AUT: 'de', SUI: 'de', FRA: 'fr', POR: 'pt', BEL: 'nl', HOL: 'nl', NOR: 'no', DIN: 'no', SUE: 'no', FIN: 'no', TUR: 'tr', AZE: 'tr', GRE: 'gr', CHP: 'gr' };
function nomeEuropeu(pais) {
  if (R() < (LIGAS[pais] ? .3 : .22)) { if (R() < .3) return pick(NOMES) + ' ' + pick(SOBRE); if (R() < .3) return pick(NOMES_ES) + ' ' + pick(SOBRE_ES); pais = pick(Object.keys(LINGUA)); }
  const q = POOL[LINGUA[pais] || 'sl']; return pick(q[0]) + ' ' + pick(q[1]);
}

/* ---------- criação e temporada ---------- */
function poeEuropa() {
  if (W.eu) return; W.eu = 1;
  const de = W.clubes.length; for (const k in EU) for (const d of EU[k]) { const c = novoClube(d, k === 'EUX' ? { int: 2 } : { eu: k }); c.b = d.s; if (d.b2) c.b2 = 1; c.tecn = nomeEuropeu(c.uf); }
  W.clubes.slice(de).forEach(c => encheElenco(c));
}
const daLiga = k => W.clubes.filter(c => c.div.eu === k).map(c => c.id);
/* sorteia rodadas de fase de liga: n jogos, adversários espalhados pelos potes, sem repetir e sem clássico nacional quando dá */
function sorteiaLiga(ids, n, potes) {
  const N = ids.length, tp = N / potes, pote = i => Math.floor(i / tp), lim = n / potes, viu = ids.map(() => new Set()), cont = ids.map(() => Array(potes).fill(0)), rods = [];
  const custo = (a, b) => (viu[a].has(b) ? 1e4 : 0) + (clube(ids[a]).uf === clube(ids[b]).uf ? 60 : 0) + (cont[a][pote(b)] >= lim ? 25 : 0) + (cont[b][pote(a)] >= lim ? 25 : 0);
  for (let r = 0; r < n; r++) {
    const o = shuffle(ids.map((_, i) => i));
    for (let volta = 0, mudou = 1; mudou && volta < 40; volta++) { mudou = 0;
      for (let x = 0; x < N; x += 2) for (let y = x + 2; y < N; y += 2) { const [a, b, c, d] = [o[x], o[x + 1], o[y], o[y + 1]], v = custo(a, b) + custo(c, d); if (!v) continue; const v1 = custo(a, c) + custo(b, d), v2 = custo(a, d) + custo(c, b); if (v1 < v && v1 <= v2) { o[x + 1] = c; o[y] = b; mudou = 1; } else if (v2 < v) { o[x + 1] = d; o[y + 1] = b; mudou = 1; } } }
    const js = []; for (let x = 0; x < N; x += 2) { const [a, b] = [o[x], o[x + 1]]; viu[a].add(b); viu[b].add(a); cont[a][pote(b)]++; cont[b][pote(a)]++; js.push([a, b]); } rods.push(js);
  }
  // mando: percorre os jogos em ciclos, para cada clube ter metade em casa
  const liga = ids.map(() => []); rods.forEach(js => js.forEach(j => { liga[j[0]].push(j); liga[j[1]].push(j); })); const feito = new Set();
  for (let i = 0; i < N; i++) { let v = i, j; while ((j = liga[v].find(x => !feito.has(x)))) { feito.add(j); if (j[0] !== v) j.reverse(); v = j[1]; } }
  return rods.map(js => js.map(([a, b]) => [ids[a], ids[b]]));
}
function vagasUefa() {
  const id = n => W.clubes.find(c => c.n === n && (c.div.eu || c.div.int === 2) && !c.b2)?.id, V = { UCL: [], UEL: [], UEC: [] }, R0 = W.camp.euR;
  if (!R0) { for (const k in V) V[k] = UEFA1[k].map(id).filter(i => i !== undefined); } else {
    const us = new Set(), poe = (k, i) => { if (i !== undefined && !us.has(i) && !clube(i).b2 && V[k].length < 36) { us.add(i); V[k].push(i); return 1; } return 0; };
    if (W.camp.UCL !== undefined) poe('UCL', W.camp.UCL); if (W.camp.UEL !== undefined) poe('UCL', W.camp.UEL);
    for (const p in LIGAS) { const r = R0[p]; r.slice(0, LIGAS[p].ucl).forEach(i => poe('UCL', i)); }
    if (W.camp.UEC !== undefined) poe('UEL', W.camp.UEC);
    for (const p in LIGAS) { const r = R0[p]; let q = LIGAS[p].uel; q -= poe('UEL', W.camp['C' + p]); for (const i of r) if (q > 0 && poe('UEL', i)) q--; }
    for (const p in LIGAS) { let q = LIGAS[p].uecl; for (const i of R0[p]) if (q > 0 && poe('UEC', i)) q--; }
    const ot = W.clubes.filter(c => c.div.int === 2).map(c => [c.id, c.s + gauss(0, 3)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); for (const i of ot) poe('UCL', i) || poe('UEL', i) || poe('UEC', i);
    // sobrou vaga: próximos das ligas
    for (let k = 0; k < 20; k++) for (const p in LIGAS) { const i = R0[p][k]; poe('UCL', i) || poe('UEL', i) || poe('UEC', i); }
  }
  return V;
}
function montaEuropa() {
  if (!W.eu) return; let o = 30;
  for (const p in LIGAS) {
    const L = LIGAS[p], A = daLiga(p + 1), B = daLiga(p + 2), n1 = A.length * 2 - 2, n2 = B.length * 2 - 2;
    let c = novaComp(p + 1, L.l1, o++); etapaLiga(c, 'Pontos corridos', [A], 2, n1 === 38 ? faixa(6, 43) : faixa(8, 41));
    c = novaComp(p + 2, L.l2, o++); etapaLiga(c, 'Pontos corridos', [B], 2, { 46: [...faixa(2, 45), meio(6), meio(37)].sort((a, b) => a - b), 42: faixa(3, 44), 38: faixa(6, 43), 34: faixa(8, 41) }[n2]);
    c = novaComp('C' + p, L.copa, o++); const t = porForca([...A, ...B].filter(i => !clube(i).b2)).slice(0, 32); etapaMata(c, 'Primeira fase', semear(t).map(([a, b]) => [b, a]), [meio(10)]);
  }
  const V = vagasUefa();
  for (const [k, n, ord] of [['UCL', 'Champions League', 20], ['UEL', 'Europa League', 21], ['UEC', 'Conference League', 22]]) {
    const c = novaComp(k, n, ord), ids = W.camp.euR ? porForca(V[k]) : V[k], q = k === 'UEC' ? 6 : 8;
    etapaLiga(c, 'Fase de liga', [ids], 1, [9, 11, 13, 15, 17, 19, 21, 23].map(meio), sorteiaLiga(ids, q, k === 'UEC' ? 6 : 4));
  }
  if (W.camp.UCL !== undefined && W.camp.UEL !== undefined && W.camp.UCL !== W.camp.UEL) { const c = novaComp('UES', 'Supercopa da Europa', 23); etapaMata(c, 'Final', [[W.camp.UCL, W.camp.UEL]], [meio(4)], 1); }
}
/* regras das competições europeias; undefined quando a competição não é daqui */
function avancaEuropa(c, e, n, V, fim, seg) {
  const k = c.id, p = k.slice(0, 3), L = LIGAS[p];
  if (k === 'UES' || k === 'MUN' || k[0] === 'X') return fim(V[0], e.pe[0]);
  if (k[0] === 'C' && LIGAS[k.slice(1)]) return n === 5 ? fim(V[0], e.pe[0]) : seg(['', 'Oitavas de final', 'Quartas de final', 'Semifinais', 'Final'][n], [meio([0, 16, 25, 33, 42][n])], n === 4);
  if (L && k[3] === '1') { const r = rank(e, 0); return fim(r[0], r[1]); }
  if (L && k[3] === '2') {
    const r = rank(c.et[0], 0), ok = r.filter(i => !clube(i).b2), f = s => fds(s);
    if (n === 1) {
      c.sobe = ok.slice(0, 2);
      if (L.po === 'x') { const x = novaComp('X' + p, 'Playoff de acesso: ' + PAISES[p], c.ord + .5), a = rank(compDe(p + 1).et[0], 0); etapaMata(x, 'Vaga na primeira divisão', [[a[a.length - 3], ok[2]]], [f(43), f(44)]); return fim(r[0], r[1]); }
      if (L.po === '6') etapaMata(c, 'Playoff: primeira fase', [[ok[4], ok[7]], [ok[5], ok[6]]], [f(46)]); else etapaMata(c, 'Playoff: semifinais', [[ok[2], ok[5]], [ok[3], ok[4]]], [f(45), f(46)]);
      return false;
    }
    if (L.po === '6' && n === 2) { etapaMata(c, 'Playoff: semifinais', [[ok[2], V[1]], [ok[3], V[0]]], [meio(47), f(47)]); return false; }
    if (n === (L.po === '6' ? 3 : 2)) return seg('Playoff: final', p === 'ENG' ? [f(48)] : [meio(48), f(48)], p === 'ENG');
    c.sobe = [...ok.slice(0, 2), V[0]]; return fim(r[0], r[1]);
  }
  if (k === 'UCL' || k === 'UEL' || k === 'UEC') {
    const s = [[], [26, 27], [30, 31], [34, 35], [38, 39], [47]][n];
    if (n === 1) { const r = rank(e, 0); etapaMata(c, 'Repescagem', r.slice(8, 16).map((a, i) => [a, r[23 - i]]), s.map(meio)); return false; }
    if (n === 2) { const r = rank(c.et[0], 0); etapaMata(c, 'Oitavas de final', [0, 7, 3, 4, 1, 6, 2, 5].map(i => [r[i], V[7 - i]]), s.map(meio)); return false; }
    if (n < 6) return seg(['', '', '', 'Quartas de final', 'Semifinais', 'Final'][n], s.map(meio), n === 5);
    return fim(V[0], e.pe[0]);
  }
}
/* campeão da Europa contra campeão da Libertadores */
function marcaMundial() { const a = compDe('LIB'), b = compDe('UCL'); if (a && b && a.fim && b.fim && !compDe('MUN')) etapaMata(novaComp('MUN', 'Mundial de Clubes', .45), 'Final', [[b.fim.camp, a.fim.camp]], [meio(49)], 1); }
/* acesso e queda: devolve {id do clube: nova divisão} */
function viraEuropa() {
  const eu = {}; if (!W.eu || !compDe('ENG1')) return eu; W.camp.euR = {};
  for (const p in LIGAS) {
    const a = rank(compDe(p + 1).et[0], 0), c = compDe(p + 2), x = compDe('X' + p), so = c.sobe.slice(); let cai = a.slice(x ? -2 : -3); W.camp.euR[p] = a.slice();
    if (x && x.fim && x.fim.camp !== x.et[0].p[0][0]) { so.push(x.fim.camp); cai.push(x.fim.vice); }
    so.forEach(i => eu[i] = p + 1); cai.forEach(i => eu[i] = p + 2);
  }
  return eu;
}
