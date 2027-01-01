/*
  Comfortfood: gerechten die je eet omdat ze lekker zijn. Mac and cheese, patatje oorlog, stroganoff, worst met puree.
  Dit bestand bevat alleen gegevens, in dezelfde vorm als js/gegevens/meer-gerechten.js. js/gegevens/gerechten.js voegt alles samen.

  COMFORT noemt de gerechten die er al waren en ook comfortfood zijn. Een vulling met bonen, linzen of tofu (LICHT) telt niet mee: die is bedoeld als lichte keuze.
  Hoeveel avonden comfortfood je wilt, staat in je profiel (comfort). js/plan/zoeken.js houdt daar rekening mee.
*/
(function (FE) {
  'use strict';

  const TABEL = {
    // Zelf puree maken of kant-en-klaar. Staat altijd als "puree" in de naam.
    puree: {
      'Aardappelen': { n: 300, kort: 'zelfgemaakte puree', kleur: '#f0e2a5', werk: 1, doe: 'Schil {Aardappelen}, snijd ze in stukken, kook ze in twintig minuten gaar en stamp ze fijn met een scheutje van het kookvocht.' },
      'Aardappelpuree': { n: 250, kort: 'kant-en-klare puree', kleur: '#f0e2a5', doe: 'Warm {Aardappelpuree} op in een pan of de magnetron.' }
    },
    kaas: { 'Brie': { n: 50, kleur: '#f7edcf' }, 'Camembert': { n: 50, kleur: '#f7edcf' } },
    brood: { 'Hamburgerbroodjes': { n: 1, kort: 'een zacht broodje', lid: 'het broodje', kleur: '#d9953a', doe: 'Snijd {Hamburgerbroodjes} open en rooster ze kort.' } }
  };

  const COMFORT = ['macaronischotel', 'lasagne', 'wrappizza', 'pannenkoek', 'tosti-mix', 'carbonara', 'pizza', 'pizzabodem', 'burger', 'friet-vlees', 'friet-vis', 'kip-appelmoes', 'spareribs', 'stoofpot', 'goulash',
    'kapsalon', 'taco', 'enchilada', 'gehaktbal-jus', 'zoete-pannenkoeken', 'sate', 'tosti-luxe', 'quesadilla', 'uitsmijter', 'ontbijtpannenkoekjes'];
  const OOK = COMFORT.reduce(function (uit, id) { uit[id] = ['comfort']; return uit; }, {});
  const LICHT = ['bonen', 'linzen', 'kikkererwten', 'tofu'];

  const KOEK = [['koekenpan', 1], ['mes', 1], ['snijplank', 1]];
  const PAN2 = [['kookpan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]];
  const HAP2 = [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]];
  const HAP = [['hapjespan', 1], ['mes', 1], ['snijplank', 1]];
  const PLAAT = [['oven', 1], ['bakplaat', 1]];
  const SCHAAL = [['oven', 1], ['ovenschaal', 1]];
  const met = function (lijst) { return lijst.concat([['vergiet', 1]]); };
  const GEHAKT = ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt', 'Vegetarisch gehakt'];
  const SPEK = ['Spekblokjes', 'Hamblokjes', 'Ontbijtspek', 'Vegaspekjes'];
  const RIJST = ['Rijst', 'Zilvervliesrijst', 'Voorgekookte rijst'];
  const SLA = ['IJsbergsla', 'Kropsla', 'Gemengde sla', 'Komkommer', 'Tomaten'];
  const FRIET = ['Friet', 'Aardappelpartjes', 'Zoete-aardappelfriet'];

  const SJABLONEN = [
    // ---------- Avondeten ----------
    {
      id: 'mac-cheese', naam: 'Mac and cheese met <eiwit>', keuken: 'amerikaans', gerecht: 'pasta', ook: ['ovenschotel', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { eiwit: SPEK.concat(['Kipreepjes', 'Chorizo', 'Rundergehakt']), basis: ['Macaroni', 'Penne', 'Rigatoni', 'Fusilli', 'Volkoren macaroni'], kaas: ['Cheddar', 'Geraspte kaas', 'Oude kaas', 'Jonge kaas', 'Emmentaler'] }, maat: { kaas: 1.5, basis: 0.9 },
      vast: [['Boter', 15, 'g'], ['Bloem', 10, 'g'], ['Volle melk', 200, 'ml'], ['Mosterd', 5, 'g'], ['Paneermeel', 10, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. <basis.doe>', '<eiwitapart>', 'Smelt {Boter} in dezelfde pan en roer er {Bloem} door. Giet {Volle melk} er beetje bij beetje bij en blijf roeren tot een gladde saus. Roer er {Mosterd} en {KAAS} <geraspt> door.', 'Meng alles in een ovenschaal, strooi er {Paneermeel} over en bak een kwartier tot de bovenkant bruin is.'],
      tijd: [20, 38], techniek: 1, pitten: 2, spullen: met(PAN2).concat(SCHAAL), extra: ['lepel'], handig: ['garde', 'rasp'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#eeb84a', strooi: '#c9705a'
    },
    {
      id: 'loaded-friet', naam: 'Loaded fries met <eiwit> en <kaas>', keuken: 'amerikaans', gerecht: 'friet', ook: ['comfort'], bereiding: 'oven', smaken: ['hartig', 'romig'],
      kies: { eiwit: GEHAKT.concat(['Spekblokjes', 'Kipshoarma', 'Kipreepjes', 'Vegetarische kipstukjes']), kaas: ['Cheddar', 'Geraspte kaas', 'Jonge kaas'], friet: FRIET },
      vast: [['Rode uien', 40, 'g'], ['Bosui', 15, 'g'], ['Barbecuesaus', 20, 'ml'], ['Zure room', 30, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', 'Snijd {Rode uien} en {Bosui} in ringen. Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Bak de rode ui drie minuten mee en roer {Barbecuesaus} erdoor.', 'Verdeel alles uit de pan over de friet, strooi er {KAAS} <geraspt> over en zet nog drie minuten in de oven tot de kaas smelt.', 'Schep er {Zure room} op en strooi de bosui erover.'],
      tijd: [14, 30], techniek: 0, pitten: 1, spullen: KOEK.concat(PLAAT), extra: ['spatel'], handig: ['airfryer', 'rasp'], mee: false, koud: false, bewaren: 0, vorm: 'schaal', vulling: '#eec04e', strooi: '#a0522d'
    },
    {
      id: 'friet-oorlog', naam: 'Patatje oorlog met <eiwit>', keuken: 'nederlands', gerecht: 'friet', ook: ['sate', 'comfort'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'],
      kies: { eiwit: ['Hamburgers', 'Kipschnitzels', 'Kipburgers', 'Schnitzels', 'Kipdijfilet', 'Vegaburgers', 'Vegaschnitzels', 'Verse worst'], friet: ['Friet', 'Aardappelpartjes'], rauw: ['Komkommer', 'IJsbergsla', 'Kropsla', 'Gemengde sla', 'Tomaten'] },
      vast: [['Satésaus', 50, 'g'], ['Mayonaise', 20, 'ml'], ['Uien', 25, 'g'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', 'Snijd {Uien} heel fijn. <rauw.doe>', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel>', 'Warm {Satésaus} op, zo nodig met een scheutje water. Schep de saus, {Mayonaise} en de ui over de friet. Eet de <rauw> ernaast.'],
      tijd: [13, 30], techniek: 0, pitten: 2, spullen: KOEK.concat(PLAAT, [['kookpan', 1]]), extra: ['spatel'], handig: ['airfryer', 'magnetron'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#eec04e', strooi: '#a8703a'
    },
    {
      id: 'friet-stoofvlees', naam: '<Friet> met stoofvlees en <rauw>', keuken: 'nederlands', gerecht: 'friet', ook: ['stoof', 'comfort'], bereiding: 'stoven', smaken: ['hartig', 'zoet'], hoofd: 'rund',
      kies: { friet: ['Friet', 'Aardappelpartjes', 'Aardappelkroketjes'], rauw: ['Kropsla', 'IJsbergsla', 'Gemengde sla', 'Komkommer', 'Tomaten'] },
      vast: [['Runderstoofvlees', 150, 'g'], ['Uien', 100, 'g'], ['Runderbouillon', 0.5, 'stuks', 'heel'], ['Mosterd', 10, 'g'], ['Appelstroop', 10, 'g'], ['Azijn', 10, 'ml'], ['Laurier', 0.5, 'g'], ['Boter', 15, 'g'], ['Mayonaise', 20, 'ml']],
      stappen: ['Snijd {Runderstoofvlees} in blokjes en {Uien} in ringen. Smelt {Boter} in een grote pan en bak het vlees rondom bruin. Bak de ui vijf minuten mee.', 'Doe {Runderbouillon}, {Laurier}, {Azijn} en 200 ml water per persoon erbij. Laat met een deksel op de pan twee en een half uur zacht stoven. Kijk af en toe of er nog genoeg vocht in zit.', 'Roer {Mosterd} en {Appelstroop} erdoor en laat zonder deksel nog tien minuten inkoken.', 'Verwarm intussen de oven voor. <friet.doe> <rauw.doe>', 'Eet met {Mayonaise}.'],
      tijd: [22, 180], techniek: 1, pitten: 1, spullen: [['grote-pan', 1], ['mes', 1], ['snijplank', 1]].concat(PLAAT), extra: ['lepel'], handig: ['airfryer'], mee: false, koud: false, bewaren: 2, vorm: 'bord', vulling: '#6a3420', strooi: '#eec04e'
    },
    {
      id: 'roomschnitzel', naam: '<Eiwit> met champignonroomsaus, <friet> en <rauw>', keuken: 'nederlands', gerecht: 'friet', ook: ['comfort'], bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { eiwit: ['Schnitzels', 'Kipschnitzels', 'Kipfilet', 'Varkenshaas', 'Karbonades', 'Biefstuk', 'Vegaschnitzels', 'Cordon bleus'], friet: ['Friet', 'Aardappelpartjes', 'Aardappelkroketjes'], rauw: SLA },
      vast: [['Champignons', 125, 'g'], ['Uien', 30, 'g'], ['Kookroom', 60, 'ml'], ['Sladressing', 10, 'ml'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', 'Veeg {Champignons} schoon en snijd ze in plakjes. Snijd {Uien} fijn. <rauw.doe> Schep {Sladressing} erdoor.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel> Schep uit de pan.', 'Bak de ui en de champignons zes minuten in dezelfde pan. Doe {Kookroom} erbij, laat even inkoken en schep de saus erover.'],
      tijd: [20, 32], techniek: 1, pitten: 1, spullen: KOEK.concat(PLAAT), extra: ['spatel', 'schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#e8cf9a', strooi: '#c98f4e'
    },
    {
      id: 'sate-friet', naam: 'Saté van <eiwit> met <friet>', keuken: 'nederlands', gerecht: 'sate', ook: ['friet', 'comfort'], bereiding: 'bakken', smaken: ['hartig', 'romig'],
      kies: { eiwit: ['Kipdijfilet', 'Kipfilet', 'Varkenshaas', 'Varkensfilet', 'Kalkoenfilet', 'Vegetarische kipstukjes'], friet: FRIET },
      vast: [['Satésaus', 75, 'g'], ['Ketjap', 10, 'ml'], ['Komkommer', 100, 'g'], ['Gebakken uitjes', 5, 'g'], ['Kroepoek', 10, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', 'Snijd {Komkommer} in plakjes. Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Schep {Ketjap} erdoor.', 'Warm {Satésaus} op, zo nodig met een scheutje water, en schep de saus erover.', 'Strooi er {Gebakken uitjes} over en eet met de komkommer en {Kroepoek}.'],
      tijd: [14, 28], techniek: 0, pitten: 2, spullen: KOEK.concat(PLAAT, [['kookpan', 1]]), extra: ['spatel'], handig: ['airfryer', 'magnetron'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#eec04e', strooi: '#a8703a'
    },
    {
      id: 'fried-chicken', naam: 'Krokante ovenkip met <friet> en <dip>', keuken: 'amerikaans', gerecht: 'friet', ook: ['comfort'], bereiding: 'oven', smaken: ['knapperig', 'hartig'], hoofd: 'kip',
      kies: { friet: FRIET, dip: ['Mayonaise', 'Barbecuesaus', 'Knoflooksaus', 'Zoete chilisaus', 'Tomatenketchup'], groente: ['Maïs', 'Witte kool', 'Komkommer', 'Spitskool'] }, maat: { groente: 0.75 },
      vast: [['Kipdijfilet', 125, 'g'], ['Cornflakes', 30, 'g'], ['Eieren', 0.5, 'stuks', 'heel'], ['Bloem', 10, 'g'], ['Paprikapoeder', 2, 'g'], ['Knoflookpoeder', 1, 'g'], ['Zonnebloemolie', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Verkruimel {Cornflakes} en meng met {Paprikapoeder}, {Knoflookpoeder} en {Zonnebloemolie}.', 'Snijd {Kipdijfilet} in grote stukken. Haal ze eerst door {Bloem}, dan door losgeklopt {Eieren} en dan door de cornflakes.', 'Leg de kip op een bakplaat en bak haar in 25 minuten krokant en goed gaar. Keer halverwege. <friet.doe> Die kan naast de kip op de bakplaat.', '<groente.snij> Eet die erbij, met {DIP}.'],
      tijd: [18, 35], techniek: 1, pitten: 0, spullen: PLAAT.concat([['mes', 1], ['snijplank', 1]]), extra: ['schaal', 'schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#eec04e', strooi: '#c98a3a'
    },
    {
      id: 'pulled-kip', naam: 'Broodje pulled chicken met koolsla en <friet>', keuken: 'amerikaans', gerecht: 'burger', ook: ['brood', 'friet', 'comfort'], bereiding: 'stoven', smaken: ['zoet', 'hartig'], hoofd: 'kip',
      kies: { friet: FRIET, groente: ['Witte kool', 'Spitskool', 'Rodekool'] }, maat: { groente: 0.4 },
      vast: [['Kipdijfilet', 125, 'g'], ['Hamburgerbroodjes', 1, 'stuks', 'heel'], ['Barbecuesaus', 40, 'ml'], ['Tomatenketchup', 10, 'ml'], ['Uien', 40, 'g'], ['Mayonaise', 15, 'ml'], ['Azijn', 5, 'ml'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Snijd {Uien} fijn. Verhit {Zonnebloemolie} in een hapjespan en bak {Kipdijfilet} in zes minuten rondom bruin. Bak de ui mee.', 'Doe {Barbecuesaus}, {Tomatenketchup} en 75 ml water per persoon erbij. Laat met een deksel op de pan 35 minuten zacht stoven en trek de kip met twee vorken uit elkaar.', 'Verwarm intussen de oven voor. <friet.doe>', '<groente.snij> Meng met {Mayonaise} en {Azijn} tot koolsla.', 'Rooster {Hamburgerbroodjes} kort en vul ze met de kip en de koolsla.'],
      tijd: [20, 52], techniek: 0, pitten: 1, spullen: HAP.concat(PLAAT), extra: ['schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 2, vorm: 'plank', vulling: '#d9953a', strooi: '#e3e6c4', hoofdkleur: '#8f3f22'
    },
    {
      id: 'gehaktballetjes', naam: '<Basis> met gehaktballetjes in tomatensaus', keuken: 'italiaans', gerecht: 'pasta', ook: ['comfort'], bereiding: 'stoven', smaken: ['hartig'],
      kies: { basis: ['Spaghetti', 'Tagliatelle', 'Penne', 'Rigatoni', 'Linguine', 'Volkoren spaghetti'], eiwit: ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt'], kaas: ['Geraspte kaas', 'Parmezaanse kaas', 'Geraspte mozzarella'] }, maat: { kaas: 0.6 },
      vast: [['Passata', 200, 'g'], ['Paneermeel', 10, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Italiaanse kruiden', 2, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Kneed {EIWIT} met {Paneermeel} en de helft van {Italiaanse kruiden} en draai er kleine balletjes van.', 'Snijd {Uien} en {Knoflook} fijn. Verhit {Olijfolie} in een hapjespan en bak de balletjes rondom bruin. Bak de ui en de knoflook drie minuten mee.', 'Doe {Passata} en de rest van de kruiden erbij en laat een kwartier zacht pruttelen, tot de balletjes goed gaar zijn.', 'Schep de saus over de pasta en strooi er {KAAS} over.'],
      tijd: [22, 32], techniek: 1, pitten: 2, spullen: met(HAP2), extra: ['schaal', 'lepel'], handig: ['rasp'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#a3322c'
    },
    {
      id: 'kruidenkaas-pasta', naam: '<Basis> met kruidenkaas, <eiwit> en <groente>', keuken: 'italiaans', gerecht: 'pasta', ook: ['comfort'], bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { basis: ['Tagliatelle', 'Penne', 'Farfalle', 'Rigatoni', 'Verse pasta', 'Fusilli'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kipreepjes', 'Zalmfilet', 'Vegetarische kipstukjes'].concat(SPEK), groente: ['Champignons', 'Verse spinazie', 'Prei', 'Cherrytomaten', 'Doperwten', 'Paddenstoelen'] },
      vast: [['Kruidenroomkaas', 50, 'g'], ['Kookroom', 50, 'ml'], ['Parmezaanse kaas', 10, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe> Bewaar een kopje kookvocht.', '<groente.snij> Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de groente <groente.bak> minuten mee.', 'Roer {Kruidenroomkaas}, {Kookroom} en een scheut kookvocht erdoor tot een romige saus. Schep de pasta erdoor en strooi er {Parmezaanse kaas} (geraspt) over.'],
      tijd: [15, 20], techniek: 0, pitten: 2, spullen: met(PAN2), extra: ['spatel'], handig: ['rasp'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#6f9a57'
    },
    {
      id: 'gnocchi-oven', naam: 'Gnocchi uit de oven met <eiwit> en mozzarella', keuken: 'italiaans', gerecht: 'ovenschotel', ook: ['pasta', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { eiwit: GEHAKT.concat(['Chorizo', 'Spekblokjes', 'Chipolata', 'Vegaballetjes', 'Kipreepjes']) },
      vast: [['Gnocchi', 200, 'g'], ['Passata', 150, 'g'], ['Geraspte mozzarella', 50, 'g'], ['Knoflook', 4, 'g'], ['Italiaanse kruiden', 1, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Snijd {Knoflook} fijn.', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de knoflook een minuut mee en roer {Passata}, {Italiaanse kruiden} en een scheut water erdoor.', 'Doe {Gnocchi} ongekookt in een ovenschaal en schep de saus erdoor. Strooi er {Geraspte mozzarella} over en bak twintig minuten tot de kaas bubbelt.'],
      tijd: [12, 34], techniek: 0, pitten: 1, spullen: KOEK.concat(SCHAAL), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#c8553f', strooi: '#fbf0d0', hoofdkleur: '#f0e2b5'
    },
    {
      id: 'macaroni-oud', naam: 'Ouderwetse macaroni met <eiwit>, <groente> en kaas', keuken: 'nederlands', gerecht: 'pasta', ook: ['comfort'], bereiding: 'bakken', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Hamblokjes', 'Ham', 'Half-om-halfgehakt', 'Rundergehakt', 'Knakworst', 'Spekblokjes', 'Kipgehakt', 'Vegetarisch gehakt', 'Vegaspekjes'], groente: ['Prei', 'Paprika', 'Champignons', 'Doperwten', 'Puntpaprika', 'Italiaanse groente'], basis: ['Macaroni', 'Volkoren macaroni', 'Penne', 'Fusilli'] }, maat: { groente: 0.75 },
      vast: [['Tomatenpuree', 20, 'g'], ['Tomatenketchup', 25, 'ml'], ['Geraspte kaas', 35, 'g'], ['Uien', 50, 'g'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Vloeibare margarine} in een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee. <eiwit.mee>', 'Roer {Tomatenpuree}, {Tomatenketchup} en een scheut water erdoor. Schep de pasta erdoor en strooi er {Geraspte kaas} over.'],
      tijd: [16, 22], techniek: 0, pitten: 2, spullen: met(HAP2), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#e07a3a', strooi: '#f0c75e'
    },
    {
      id: 'moussaka', naam: 'Moussaka met <eiwit>', keuken: 'mediterraan', gerecht: 'ovenschotel', ook: ['comfort'], bereiding: 'oven', smaken: ['romig', 'kruidig'],
      kies: { eiwit: ['Rundergehakt', 'Half-om-halfgehakt', 'Kipgehakt', 'Vegetarisch gehakt'], kaas: ['Geraspte kaas', 'Parmezaanse kaas', 'Oude kaas'] }, maat: { kaas: 0.75 },
      vast: [['Aubergine', 0.5, 'stuks'], ['Aardappelen', 150, 'g'], ['Tomatenblokjes', 150, 'g'], ['Uien', 50, 'g'], ['Oregano', 1, 'g'], ['Kaneel', 0.5, 'g'], ['Boter', 10, 'g'], ['Bloem', 10, 'g'], ['Volle melk', 125, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 190 graden. Schil {Aardappelen}, snijd ze in plakjes en kook ze acht minuten. Snijd {Aubergine} in plakken.', 'Verhit de helft van {Olijfolie} in een koekenpan en bak de aubergine in acht minuten zacht. Schep uit de pan.', 'Snijd {Uien} fijn en bak ze in de rest van de olie. <eiwit.stuk> Roer {Tomatenblokjes}, {Oregano} en {Kaneel} erdoor en laat vijf minuten inkoken.', 'Smelt {Boter} in een pan en roer er {Bloem} door. Giet {Volle melk} er beetje bij beetje bij en blijf roeren tot een dikke saus.', 'Leg de aardappel, de aubergine en het mengsel uit de pan in lagen in een ovenschaal. Giet de saus erover, strooi er {KAAS} over en bak 35 minuten. Laat tien minuten rusten.'],
      tijd: [32, 75], techniek: 2, pitten: 2, spullen: PAN2.concat(SCHAAL), extra: ['spatel', 'lepel'], handig: ['garde'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#e8c97a', strooi: '#5b3a5e', hoofdkleur: '#a3422c', werk: 2
    },
    {
      id: 'jachtschotel', naam: 'Jachtschotel met <eiwit>, <groente>, appel en puree', keuken: 'nederlands', gerecht: 'ovenschotel', ook: ['aardappel', 'comfort'], bereiding: 'oven', smaken: ['hartig', 'zoet'],
      kies: { eiwit: GEHAKT, groente: ['Rodekool', 'Champignons', 'Wortels', 'Prei'], puree: ['Aardappelen', 'Aardappelpuree'] }, maat: { groente: 0.6 },
      vast: [['Appels', 0.5, 'stuks'], ['Uien', 75, 'g'], ['Runderbouillon', 0.25, 'stuks', 'heel'], ['Bloem', 5, 'g'], ['Nootmuskaat', 0.5, 'g'], ['Paneermeel', 5, 'g'], ['Boter', 15, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. <puree.doe> Roer er {Nootmuskaat} door.', 'Snijd {Uien} in ringen en {Appels} in plakjes. <groente.snij>', 'Smelt {Boter} in een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee.', 'Roer {Bloem} erdoor, doe {Runderbouillon} en 100 ml water per persoon erbij en laat vijf minuten pruttelen.', 'Schep alles uit de pan in een ovenschaal, leg de appel erop en bedek met de puree. Strooi er {Paneermeel} over en bak twintig minuten.'],
      tijd: [24, 58], techniek: 1, pitten: 2, spullen: HAP2.concat(SCHAAL), extra: ['lepel'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#f0e2a5', strooi: '#d9a04e'
    },
    {
      id: 'zuurkoolschotel', naam: 'Zuurkoolschotel met <eiwit>, ananas en puree', keuken: 'nederlands', gerecht: 'ovenschotel', ook: ['aardappel', 'comfort'], bereiding: 'oven', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Half-om-halfgehakt', 'Rookworst', 'Spekblokjes', 'Rundergehakt', 'Kipgehakt', 'Vegetarisch gehakt', 'Vegaspekjes'], puree: ['Aardappelen', 'Aardappelpuree'] },
      vast: [['Zuurkool', 200, 'g'], ['Ananas uit blik', 75, 'g'], ['Uien', 50, 'g'], ['Kerriepoeder', 1, 'g'], ['Geraspte kaas', 30, 'g'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. <puree.doe>', 'Snijd {Uien} fijn. Laat {Zuurkool} en {Ananas uit blik} uitlekken.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.stuk> Bak de ui en {Kerriepoeder} twee minuten mee.', 'Verdeel de zuurkool, alles uit de pan en de ananas in lagen over een ovenschaal. Bedek met de puree, strooi er {Geraspte kaas} over en bak 25 minuten.'],
      tijd: [20, 58], techniek: 0, pitten: 2, spullen: PAN2.concat(SCHAAL), extra: ['lepel'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#f0e2a5', strooi: '#f0c75e', hoofdkleur: '#e9dfa4'
    },
    {
      id: 'ham-kaassaus', naam: '<Groente> met ham en kaassaus uit de oven, met puree', keuken: 'nederlands', gerecht: 'ovenschotel', ook: ['aardappel', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'], hoofd: 'varken',
      kies: { groente: ['Witlof', 'Prei', 'Bloemkool', 'Broccoli'], kaas: ['Geraspte kaas', 'Jonge kaas', 'Oude kaas', 'Emmentaler', 'Cheddar'], puree: ['Aardappelen', 'Aardappelpuree'] },
      vast: [['Ham', 60, 'g'], ['Boter', 10, 'g'], ['Bloem', 10, 'g'], ['Halfvolle melk', 150, 'ml'], ['Nootmuskaat', 0.5, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. <puree.doe>', '<groente.snij> Kook de groente in een tweede pan in <groente.kook> minuten gaar en laat goed uitlekken.', 'Smelt {Boter} in een hapjespan en roer er {Bloem} door. Giet {Halfvolle melk} er beetje bij beetje bij en blijf roeren tot een gladde saus. Roer er {Nootmuskaat} en de helft van {KAAS} <geraspt> door.', 'Snijd {Ham} in reepjes en leg die met de groente in een ovenschaal. Giet de saus erover, strooi er de rest van de kaas op en bak twintig minuten. Eet met de puree.'],
      tijd: [25, 52], techniek: 1, pitten: 2, spullen: [['kookpan', 2], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]].concat(SCHAAL), extra: ['lepel'], handig: ['vergiet', 'garde', 'rasp'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#f3d98a', strooi: '#e3a59a'
    },
    {
      id: 'gratin', naam: 'Aardappelgratin met <eiwit> en <rauw>', keuken: 'mediterraan', gerecht: 'ovenschotel', ook: ['aardappel', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { eiwit: ['Karbonades', 'Slavinken', 'Hamburgers', 'Kipfilet', 'Biefstuk', 'Varkenshaas', 'Verse worst', 'Kipschnitzels', 'Cordon bleus', 'Vegaburgers', 'Vegaschnitzels'], rauw: SLA },
      vast: [['Aardappelen', 275, 'g'], ['Kookroom', 100, 'ml'], ['Emmentaler', 35, 'g'], ['Knoflook', 4, 'g'], ['Nootmuskaat', 0.5, 'g'], ['Sladressing', 10, 'ml'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 190 graden. Schil {Aardappelen}, snijd ze in flinterdunne plakjes en leg ze dakpansgewijs in een ovenschaal.', 'Snijd {Knoflook} fijn, meng met {Kookroom} en {Nootmuskaat} en giet over de aardappelen. Strooi er {Emmentaler} (geraspt) over en bak drie kwartier tot ze zacht en bruin zijn.', '<rauw.doe> Schep {Sladressing} erdoor.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel>'],
      tijd: [20, 60], techniek: 1, pitten: 1, spullen: KOEK.concat(SCHAAL), extra: ['spatel', 'schaal'], handig: ['rasp'], mee: false, koud: false, bewaren: 1, vorm: 'schaal', vulling: '#eec56b', strooi: '#93b85c', werk: 2
    },
    {
      id: 'tartiflette', naam: 'Tartiflette met <eiwit> en <kaas>', keuken: 'mediterraan', gerecht: 'ovenschotel', ook: ['aardappel', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { eiwit: SPEK, kaas: ['Brie', 'Camembert', 'Emmentaler', 'Geraspte kaas'] },
      vast: [['Aardappelen', 300, 'g'], ['Uien', 75, 'g'], ['Kookroom', 50, 'ml'], ['Knoflook', 4, 'g'], ['Boter', 10, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. Schil {Aardappelen}, snijd ze in plakken en kook ze in tien minuten bijna gaar.', 'Snijd {Uien} in ringen en {Knoflook} fijn. Smelt {Boter} in een koekenpan. <eiwit.stuk> Bak de ui en de knoflook vijf minuten mee.', 'Meng alles in een ovenschaal en giet er {Kookroom} over. Verdeel {KAAS} erover, in plakjes of geraspt, en bak twintig minuten tot de kaas gesmolten en bruin is.'],
      tijd: [18, 48], techniek: 0, pitten: 2, spullen: PAN2.concat(SCHAAL), extra: ['spatel'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#ecd58c', strooi: '#f7edcf', hoofdkleur: '#c9705a', werk: 2
    },
    {
      id: 'pastei', naam: 'Hartige pastei met <eiwit> en <groente>', keuken: 'amerikaans', gerecht: 'ovenschotel', ook: ['comfort'], bereiding: 'oven', smaken: ['romig', 'knapperig'],
      kies: { eiwit: ['Kipfilet', 'Kipdijfilet', 'Kipreepjes', 'Kalkoenfilet', 'Hamblokjes', 'Vegetarische kipstukjes'], groente: ['Doperwten', 'Prei', 'Champignons', 'Wortels', 'Soepgroente', 'Doperwten en wortels', 'Paddenstoelen'] }, maat: { groente: 0.75 },
      vast: [['Bladerdeeg', 90, 'g'], ['Kookroom', 75, 'ml'], ['Uien', 40, 'g'], ['Bloem', 5, 'g'], ['Kippenbouillon', 0.25, 'stuks', 'heel'], ['Tijm', 0.5, 'g'], ['Boter', 10, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. Laat {Bladerdeeg} ontdooien. Snijd {Uien} fijn. <groente.snij>', 'Smelt {Boter} in een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee.', 'Roer {Bloem} en {Tijm} erdoor. Doe {Kippenbouillon}, {Kookroom} en 50 ml water per persoon erbij en laat drie minuten indikken.', 'Schep alles in een ovenschaal en leg het deeg erop. Prik er een paar gaatjes in en bak 25 minuten tot het deeg goudbruin is.'],
      tijd: [18, 48], techniek: 1, pitten: 1, spullen: HAP.concat(SCHAAL), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#dfae66', strooi: '#f4e3b0'
    },
    {
      id: 'stroganoff', naam: 'Stroganoff van <eiwit> met champignons en <basis>', keuken: 'nederlands', gerecht: 'stoof', ook: ['comfort'], bereiding: 'stoven', smaken: ['romig', 'hartig'],
      kies: { eiwit: ['Runderreepjes', 'Biefstuk', 'Kipdijfilet', 'Kipreepjes', 'Varkenshaas', 'Varkensfilet', 'Vegetarische kipstukjes'], basis: ['Tagliatelle', 'Aardappelpuree', 'Krieltjes', 'Penne'].concat(RIJST) },
      vast: [['Champignons', 125, 'g'], ['Uien', 50, 'g'], ['Tomatenpuree', 15, 'g'], ['Paprikapoeder', 2, 'g'], ['Runderbouillon', 0.25, 'stuks', 'heel'], ['Zure room', 50, 'g'], ['Mosterd', 5, 'g'], ['Boter', 10, 'g']],
      stappen: ['<basis.doe>', 'Snijd {Uien} in halve ringen en {Champignons} in plakjes.', 'Smelt {Boter} in een hapjespan. <eiwitapart>', 'Bak de ui en de champignons zes minuten. Roer {Tomatenpuree} en {Paprikapoeder} erdoor, doe {Runderbouillon} en 100 ml water per persoon erbij en laat vijf minuten inkoken.', 'Haal de pan van het vuur. Roer {Zure room} en {Mosterd} erdoor en doe alles terug in de pan.'],
      tijd: [18, 26], techniek: 1, pitten: 2, spullen: HAP2, extra: ['spatel'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#c98a5a', strooi: '#d8c3a0'
    },
    {
      id: 'worst-puree', naam: '<Eiwit> met puree, <groente> en uienjus', keuken: 'nederlands', gerecht: 'aardappel', ook: ['comfort'], bereiding: 'bakken', smaken: ['hartig', 'romig'],
      kies: { eiwit: ['Verse worst', 'Chipolata', 'Slavinken', 'Hamburgers', 'Vegaworst'], groente: ['Doperwten', 'Doperwten en wortels', 'Spinazie à la crème', 'Sperziebonen', 'Wortels', 'Rodekool', 'Bloemkool'], puree: ['Aardappelen', 'Aardappelpuree'] },
      vast: [['Uien', 100, 'g'], ['Runderbouillon', 0.25, 'stuks', 'heel'], ['Bloem', 5, 'g'], ['Mosterd', 5, 'g'], ['Boter', 15, 'g']],
      stappen: ['<puree.doe>', '<groente.snij> Kook de groente in een tweede pan in <groente.kook> minuten gaar.', 'Smelt {Boter} in een koekenpan. <eiwit.heel> Schep uit de pan.', 'Snijd {Uien} in ringen en bak ze in dezelfde pan in tien minuten zacht en bruin. Roer {Bloem} erdoor, doe {Runderbouillon} en 125 ml water per persoon erbij en laat inkoken tot jus. Roer er {Mosterd} door.'],
      tijd: [24, 40], techniek: 1, pitten: 3, spullen: [['kookpan', 2], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#f0e2a5', strooi: '#8a4a2f'
    },
    {
      id: 'gepofte-aardappel', naam: 'Gepofte aardappel met <eiwit>, <kaas> en zure room', keuken: 'amerikaans', gerecht: 'aardappel', ook: ['ovenschotel', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { eiwit: SPEK.concat(GEHAKT, ['Kipreepjes', 'Kipshoarma', 'Chilibonen', 'Witte bonen in tomatensaus']), kaas: ['Cheddar', 'Geraspte kaas', 'Jonge kaas', 'Oude kaas'] },
      vast: [['Aardappelen', 350, 'g'], ['Zure room', 40, 'g'], ['Bosui', 15, 'g'], ['Boter', 10, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. Boen {Aardappelen} schoon, prik er gaatjes in en bak ze met schil een uur tot ze zacht zijn. Grote, kruimige aardappelen zijn het lekkerst.', 'Snijd {Bosui} in ringen. Smelt {Boter} in een koekenpan. <eiwit.stuk> <eiwit.mee>', 'Snijd de aardappelen kruislings open en druk ze iets uit elkaar. Vul ze met alles uit de pan, strooi er {KAAS} <geraspt> over en zet ze nog vijf minuten in de oven.', 'Schep er {Zure room} op en strooi de bosui erover.'],
      tijd: [12, 75], techniek: 0, pitten: 1, spullen: KOEK.concat(PLAAT), extra: ['spatel'], handig: ['rasp', 'airfryer'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#d9b36a', strooi: '#fffaf0'
    },
    {
      id: 'nachoschotel', naam: 'Nachoschotel met <eiwit> en <kaas>', keuken: 'mexicaans', gerecht: 'taco', ook: ['ovenschotel', 'comfort'], bereiding: 'oven', smaken: ['knapperig', 'kruidig'], pit: 1,
      kies: { eiwit: GEHAKT.concat(['Kipreepjes', 'Chilibonen', 'Kidneybonen', 'Vegetarische kipstukjes']), kaas: ['Cheddar', 'Geraspte kaas', 'Jonge kaas'] },
      vast: [['Tacoschelpen', 4, 'stuks', 'heel'], ['Tacosaus', 75, 'g'], ['Maïs', 75, 'g'], ['Rode uien', 30, 'g'], ['Jalapeños', 10, 'g'], ['Zure room', 30, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Breek {Tacoschelpen} in grote stukken en leg ze in een ovenschaal. Laat {Maïs} uitlekken en snijd {Rode uien} in ringen.', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Roer {Tacosaus} en de maïs erdoor. <eiwit.mee>', 'Verdeel alles uit de pan over de tacostukken, leg de ui en {Jalapeños} erop en strooi er {KAAS} <geraspt> over. Bak acht minuten tot de kaas gesmolten is.', 'Schep er {Zure room} op en eet met je handen.'],
      tijd: [13, 24], techniek: 0, pitten: 1, spullen: KOEK.concat(SCHAAL), extra: ['spatel'], handig: ['rasp'], mee: false, koud: false, bewaren: 0, vorm: 'schaal', vulling: '#e2b45a', strooi: '#c8452f'
    },
    {
      id: 'turkse-pizza', naam: 'Turkse pizza met <eiwit>, <rauw> en knoflooksaus', keuken: 'midden-oosters', gerecht: 'pizza', ook: ['wrap', 'shoarma', 'comfort'], bereiding: 'oven', smaken: ['kruidig', 'hartig'],
      kies: { eiwit: ['Rundergehakt', 'Half-om-halfgehakt', 'Kipgehakt', 'Vegetarisch gehakt'], rauw: ['IJsbergsla', 'Tomaten', 'Komkommer', 'Gemengde sla', 'Cherrytomaten'] },
      vast: [['Wraps', 2, 'stuks', 'heel'], ['Tomatenpuree', 25, 'g'], ['Uien', 40, 'g'], ['Knoflook', 4, 'g'], ['Komijn', 1, 'g'], ['Paprikapoeder', 1, 'g'], ['Knoflooksaus', 30, 'ml'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 210 graden. Snijd {Uien} en {Knoflook} heel fijn. <rauw.doe>', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Bak de ui en de knoflook mee. Roer {Tomatenpuree}, {Komijn}, {Paprikapoeder} en een scheutje water erdoor.', 'Smeer het mengsel dun uit over {Wraps} en bak ze in zes minuten aan de randen knapperig.', 'Leg er de <rauw> op, schep er {Knoflooksaus} over en rol op.'],
      tijd: [15, 24], techniek: 0, pitten: 1, spullen: KOEK.concat(PLAAT), extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#eacb95', strooi: '#a3422c'
    },
    {
      id: 'broodpizza', naam: 'Pizzabrood met <eiwit>, <groente> en gesmolten kaas', keuken: 'italiaans', gerecht: 'pizza', ook: ['brood', 'comfort'], bereiding: 'oven', smaken: ['hartig', 'knapperig'],
      kies: { eiwit: ['Salami', 'Ham', 'Chorizo', 'Tonijn', 'Kipfiletplakken', 'Mini-mozzarella'], groente: ['Champignons', 'Paprika', 'Cherrytomaten', 'Puntpaprika', 'Maïs', 'Geroosterde paprika'], brood: ['Stokbrood', 'Turks brood', 'Ciabatta', 'Naanbrood'], kaas: ['Geraspte mozzarella', 'Geraspte kaas', 'Jonge kaas'] }, maat: { groente: 0.6, brood: 1.2 },
      vast: [['Pizzasaus', 75, 'g'], ['Oregano', 1, 'g']],
      stappen: ['Verwarm de oven voor op 210 graden. <brood.doe> <groente.snij>', 'Leg het brood op een bakplaat. Bestrijk het met {Pizzasaus} en strooi er {Oregano} over.', 'Verdeel {EIWIT}, de groente en {KAAS} erover en bak in tien tot twaalf minuten goudbruin.'],
      tijd: [9, 22], techniek: 0, pitten: 0, spullen: PLAAT.concat([['mes', 1], ['snijplank', 1]]), extra: ['lepel'], mee: true, koud: true, bewaren: 1, vorm: 'plank', vulling: '#cf4f2c', strooi: '#f7e3a5'
    },
    {
      id: 'boterkip', naam: 'Romige botercurry met <eiwit> en <basis>', keuken: 'indiaas', gerecht: 'curry', ook: ['comfort'], bereiding: 'stoven', smaken: ['romig', 'kruidig'], pit: 1,
      kies: { eiwit: ['Kipdijfilet', 'Kipfilet', 'Kipreepjes', 'Kalkoenfilet', 'Vegetarische kipstukjes', 'Halloumi'], basis: ['Naanbrood'].concat(RIJST) },
      vast: [['Boter', 20, 'g'], ['Passata', 125, 'g'], ['Kookroom', 60, 'ml'], ['Tomatenpuree', 15, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Verse gember', 5, 'g'], ['Garam masala', 3, 'g']],
      stappen: ['Snijd {Uien}, {Knoflook} en {Verse gember} fijn.', 'Smelt {Boter} in een hapjespan. <eiwit.stuk> Bak de ui, de knoflook en de gember drie minuten mee.', 'Roer {Garam masala} en {Tomatenpuree} erdoor. Doe {Passata} erbij en laat tien minuten zacht pruttelen.', '<basis.doe> Roer {Kookroom} door de curry en warm nog twee minuten door.'],
      tijd: [18, 28], techniek: 0, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['vergiet', 'rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'kom', vulling: '#e07a3a', strooi: '#fffaf0'
    },
    {
      id: 'ketjapstoof', naam: '<Eiwit> in ketjapsaus met <groente> en <basis>', keuken: 'oost-aziatisch', gerecht: 'stoof', ook: ['rijst', 'comfort'], bereiding: 'stoven', smaken: ['zoet', 'hartig'], pit: 1,
      kies: { eiwit: ['Speklappen', 'Kipdijfilet', 'Varkensfilet', 'Runderreepjes', 'Vegetarische kipstukjes', 'Tofu'], groente: ['Sperziebonen', 'Spitskool', 'Taugé', 'Paksoi', 'Haricots verts', 'Snijbonen', 'Chinese kool'], basis: RIJST.concat(['Mie']) },
      vast: [['Ketjap', 40, 'ml'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Verse gember', 5, 'g'], ['Sambal', 3, 'g'], ['Kroepoek', 10, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Snijd {Uien}, {Knoflook} en {Verse gember} fijn.', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak de ui, de knoflook en de gember drie minuten mee.', 'Doe {Ketjap}, {Sambal} en 75 ml water per persoon erbij en laat met een deksel op de pan twintig minuten zacht stoven.', '<basis.doe> <groente.snij> <groentekort>', 'Eet met {Kroepoek}.'],
      tijd: [18, 42], techniek: 0, pitten: 3, spullen: [['kookpan', 2], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], handig: ['vergiet', 'rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'kom', vulling: '#5a2f1c', strooi: '#f5efe0'
    },
    {
      id: 'uiensoep', naam: 'Uiensoep met <brood> en gesmolten <kaas>', keuken: 'mediterraan', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig', 'zoet'], hoofd: 'ui',
      kies: { brood: ['Stokbrood', 'Ciabatta', 'Wit brood', 'Turks brood'], kaas: ['Emmentaler', 'Geraspte kaas', 'Oude kaas', 'Jonge kaas'] },
      vast: [['Uien', 300, 'g'], ['Boter', 15, 'g'], ['Bloem', 8, 'g'], ['Runderbouillon', 1, 'stuks', 'heel'], ['Tijm', 0.5, 'g'], ['Azijn', 5, 'ml']],
      stappen: ['Snijd {Uien} in dunne ringen. Smelt {Boter} in een grote pan en bak de ui in twintig minuten op laag vuur zacht en goudbruin. Roer af en toe.', 'Roer {Bloem} erdoor en doe {Runderbouillon}, {Tijm}, {Azijn} en 400 ml water per persoon erbij. Laat een kwartier zacht koken.', 'Verdeel {KAAS} <geraspt> over plakken van {BROOD} en laat de kaas smelten in een hete oven. Leg het kaasbrood op de soep.'],
      tijd: [15, 45], techniek: 0, pitten: 1, spullen: [['grote-pan', 1], ['mes', 1], ['snijplank', 1]].concat(PLAAT), extra: ['lepel'], handig: ['rasp'], mee: false, koud: false, bewaren: 2, vorm: 'soep', vulling: '#b5753a', strooi: '#f3d98a', werk: 2
    },
    {
      id: 'tomatensoep-tosti', naam: 'Tomatensoep met balletjes en een tosti met <kaas>', keuken: 'nederlands', gerecht: 'soep', ook: ['tosti', 'comfort'], bereiding: 'koken', smaken: ['romig', 'hartig'],
      kies: { eiwit: ['Soepballetjes', 'Vegaballetjes'], kaas: ['Jonge kaas', 'Cheddar', 'Emmentaler', 'Oude kaas', 'Geraspte kaas'] },
      vast: [['Gepelde tomaten', 250, 'g'], ['Uien', 50, 'g'], ['Groentebouillon', 0.5, 'stuks', 'heel'], ['Kookroom', 30, 'ml'], ['Italiaanse kruiden', 1, 'g'], ['Wit brood', 2, 'stuks', 'heel'], ['Boter', 15, 'g']],
      stappen: ['Snijd {Uien} fijn. Smelt een derde van {Boter} in een grote pan en bak de ui vijf minuten.', 'Doe {Gepelde tomaten}, {Groentebouillon}, {Italiaanse kruiden} en 200 ml water per persoon erbij. Laat tien minuten koken en druk de tomaten fijn.', 'Doe {EIWIT} erbij en laat tien minuten zacht meekoken tot ze goed gaar zijn. Roer er {Kookroom} door.', 'Beleg {Wit brood} met {KAAS} en klap dicht. Bak de tosti in de rest van de boter in een koekenpan, drie minuten per kant.'],
      tijd: [20, 34], techniek: 0, pitten: 2, spullen: [['grote-pan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel', 'spatel'], handig: ['staafmixer', 'tosti-ijzer'], mee: false, koud: false, bewaren: 1, vorm: 'soep', vulling: '#c8452f', strooi: '#f2dfb4'
    },

    // ---------- Lunch ----------
    {
      id: 'worstenbroodjes', soort: 'lunch', naam: 'Worstenbroodjes van bladerdeeg met <eiwit>', keuken: 'nederlands', gerecht: 'brood', ook: ['comfort'], bereiding: 'oven', smaken: ['hartig', 'knapperig'],
      kies: { eiwit: ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt'], dip: ['Mosterd', 'Tomatenketchup', 'Zoete chilisaus'] },
      vast: [['Bladerdeeg', 90, 'g'], ['Gehaktkruiden', 2, 'g'], ['Paneermeel', 10, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. Laat {Bladerdeeg} ontdooien.', 'Kneed {EIWIT} met {Gehaktkruiden} en {Paneermeel} en rol er dunne worstjes van. Rol die in het deeg en leg ze met de naad naar beneden op een bakplaat.', 'Bak 25 minuten tot het deeg goudbruin en het gehakt goed gaar is. Eet met {DIP}.'],
      tijd: [12, 38], techniek: 1, pitten: 0, spullen: PLAAT.concat([['mes', 1], ['snijplank', 1]]), extra: ['schaal'], mee: true, koud: true, bewaren: 2, vooraf: true, vorm: 'plank', vulling: '#dfae66', strooi: '#a0522d'
    },
    {
      id: 'croque', soort: 'lunch', naam: 'Croque monsieur met <beleg> en <kaas>', keuken: 'mediterraan', gerecht: 'tosti', ook: ['brood', 'comfort'], bereiding: 'oven', smaken: ['romig', 'hartig'], drager: '<brood.lid>',
      kies: { brood: ['Wit brood', 'Brood'], beleg: ['Ham', 'Kipfiletplakken', 'Salami', 'Rauwe ham'], kaas: ['Emmentaler', 'Geraspte kaas', 'Jonge kaas', 'Oude kaas'] },
      vast: [['Boter', 10, 'g'], ['Bloem', 5, 'g'], ['Halfvolle melk', 75, 'ml'], ['Mosterd', 5, 'g']],
      stappen: ['Verwarm de oven voor op 200 graden. Smelt {Boter} in een pan en roer er {Bloem} door. Giet {Halfvolle melk} er al roerend bij tot een dikke saus.', 'Leg {BROOD} op een bakplaat en smeer de helft in met {Mosterd}. <beleg.doe> Strooi er de helft van {KAAS} <geraspt> over en klap dicht.', 'Schep de saus en de rest van de kaas erop en bak tien minuten tot de bovenkant bruin is.'],
      tijd: [12, 22], techniek: 1, pitten: 1, spullen: PLAAT.concat([['kookpan', 1], ['mes', 1], ['snijplank', 1]]), extra: ['lepel'], handig: ['garde', 'rasp'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#eec56b', strooi: '#e3a59a'
    },
    {
      id: 'broodje-warm', soort: 'lunch', naam: '<Brood> met warme <eiwit> en <dip>', keuken: 'nederlands', gerecht: 'brood', ook: ['comfort'], bereiding: 'bakken', smaken: ['hartig', 'romig'],
      kies: { brood: ['Stokbrood', 'Turks brood', 'Ciabatta', 'Afbakbroodjes', 'Wit brood'], eiwit: ['Kipreepjes', 'Kipdijfilet', 'Kipfilet', 'Kipshoarma', 'Shoarmavlees', 'Gyros', 'Vegetarische kipstukjes'], dip: ['Knoflooksaus', 'Mayonaise', 'Barbecuesaus', 'Zoete chilisaus'], rauw: ['IJsbergsla', 'Komkommer', 'Tomaten', 'Gemengde sla', 'Kropsla'] }, maat: { eiwit: 0.7, rauw: 0.6 },
      vast: [['Gebakken uitjes', 5, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<brood.doe> <rauw.doe>', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk>', 'Vul het brood met alles uit de pan en de <rauw>. Schep er {DIP} over en strooi er {Gebakken uitjes} op.'],
      tijd: [13, 15], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'plank', strooi: '#d9a04e'
    },
    {
      id: 'broodje-bal', soort: 'lunch', naam: '<Brood> met een gehaktbal en <dip>', keuken: 'nederlands', gerecht: 'brood', ook: ['comfort'], bereiding: 'bakken', smaken: ['hartig'], hoofd: 'gehakt',
      kies: { brood: ['Hamburgerbroodjes', 'Afbakbroodjes', 'Wit brood', 'Stokbrood'], eiwit: ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt'], dip: ['Mosterd', 'Tomatenketchup', 'Mayonaise'] }, maat: { eiwit: 0.8 },
      vast: [['Gehaktkruiden', 2, 'g'], ['Paneermeel', 5, 'g'], ['Uien', 25, 'g'], ['Boter', 10, 'g']],
      stappen: ['Kneed {EIWIT} met {Gehaktkruiden} en {Paneermeel} en draai er per persoon een platte bal van.', 'Snijd {Uien} in ringen. Smelt {Boter} in een koekenpan en bak de bal rondom bruin. Doe de ui en een scheut water erbij en laat met een deksel op de pan in een kwartier goed gaar worden.', '<brood.doe> Snijd de gehaktbal in plakken, leg ze met de ui en de jus op het brood en eet met {DIP}.'],
      tijd: [13, 28], techniek: 0, pitten: 1, spullen: KOEK, extra: ['schaal', 'spatel'], mee: false, koud: false, bewaren: 2, vorm: 'plank', strooi: '#8a4a2f'
    },
    {
      id: 'hotdog', soort: 'lunch', naam: 'Hotdog met <eiwit>, gebakken uitjes en <dip>', keuken: 'amerikaans', gerecht: 'brood', ook: ['comfort'], bereiding: 'bakken', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Knakworst', 'Rookworst', 'Vegaworst'], dip: ['Tomatenketchup', 'Mosterd', 'Mayonaise'], brood: ['Stokbrood', 'Afbakbroodjes', 'Wit brood', 'Ciabatta'] },
      vast: [['Gebakken uitjes', 8, 'g'], ['Augurken', 20, 'g']],
      stappen: ['<brood.doe>', 'Warm {EIWIT} op zoals op de verpakking staat. Snijd {Augurken} in plakjes.', 'Vul het brood met de worst, de augurk en {DIP} en strooi er {Gebakken uitjes} over.'],
      tijd: [6, 12], techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['magnetron'], mee: false, koud: false, bewaren: 0, vorm: 'plank', strooi: '#c8352f'
    },

    // ---------- Ontbijt ----------
    {
      id: 'wentelteefjes', soort: 'ontbijt', naam: 'Wentelteefjes met <fruit>', keuken: 'nederlands', gerecht: 'pannenkoek', ook: ['brood', 'comfort'], bereiding: 'bakken', smaken: ['zoet', 'romig'], hoofd: 'brood',
      kies: { fruit: ['Appels', 'Bananen', 'Aardbeien', 'Blauwe bessen', 'Diepvriesfruit', 'Peren'], brood: ['Wit brood', 'Brood'] }, maat: { fruit: 0.6 },
      vast: [['Eieren', 1, 'stuks', 'heel'], ['Halfvolle melk', 75, 'ml'], ['Suiker', 8, 'g'], ['Kaneel', 1, 'g'], ['Boter', 10, 'g']],
      stappen: ['Klop {Eieren} los met {Halfvolle melk}, {Suiker} en {Kaneel}. <fruit.doe>', 'Week {BROOD} een halve minuut per kant in het mengsel.', 'Smelt {Boter} in een koekenpan en bak de wentelteefjes in drie minuten per kant goudbruin. Eet met het fruit.'],
      tijd: [11, 12], bij: 3, techniek: 0, pitten: 1, spullen: KOEK, extra: ['schaal', 'spatel'], handig: ['garde'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#e0a85a', strooi: '#a0703f'
    },
    {
      id: 'broodje-ei-spek', soort: 'ontbijt', naam: '<Brood> met ei, spek en <kaas>', keuken: 'amerikaans', gerecht: 'ei', ook: ['brood', 'comfort'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'], hoofd: 'ei',
      kies: { brood: ['Hamburgerbroodjes', 'Wit brood', 'Afbakbroodjes', 'Brood'], kaas: ['Cheddar', 'Jonge kaas', 'Oude kaas', 'Emmentaler'] }, maat: { kaas: 0.5 },
      vast: [['Eieren', 1, 'stuks', 'heel'], ['Ontbijtspek', 35, 'g'], ['Tomatenketchup', 10, 'ml']],
      stappen: ['<brood.doe>', 'Bak {Ontbijtspek} in een droge koekenpan knapperig en schep uit de pan. Bak {Eieren} drie tot vier minuten in het vet dat achterblijft. Leg er de laatste minuut {KAAS} op.', 'Leg het ei en het spek op het brood en eet met {Tomatenketchup}.'],
      tijd: [9, 10], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'plank', strooi: '#f1b52e'
    },
    {
      id: 'pannenkoekjes-spek', soort: 'ontbijt', naam: 'Dikke pannenkoekjes met spek en <fruit>', keuken: 'amerikaans', gerecht: 'pannenkoek', ook: ['comfort'], bereiding: 'bakken', smaken: ['zoet', 'hartig'], hoofd: 'pannenkoek',
      kies: { fruit: ['Bananen', 'Appels', 'Blauwe bessen', 'Diepvriesfruit'] }, maat: { fruit: 0.6 },
      vast: [['Zelfrijzend bakmeel', 60, 'g'], ['Karnemelk', 100, 'ml'], ['Eieren', 0.5, 'stuks', 'heel'], ['Ontbijtspek', 30, 'g'], ['Honing', 15, 'g']],
      stappen: ['Klop {Zelfrijzend bakmeel}, {Karnemelk} en {Eieren} tot een dik beslag. <fruit.doe>', 'Bak {Ontbijtspek} in een koekenpan knapperig en schep uit de pan.', 'Bak in hetzelfde vet kleine pannenkoekjes van het beslag. Keer ze als er belletjes komen.', 'Eet met het spek, het fruit en {Honing}.'],
      tijd: [16, 18], bij: 4, techniek: 1, pitten: 1, spullen: KOEK, extra: ['schaal', 'spatel'], handig: ['garde', 'maatbeker'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#eec98a', strooi: '#c9705a'
    }
  ];

  FE.gegevens.comfortGerechten = { TABEL, COMFORT, OOK, LICHT, SJABLONEN };
})(FE);
