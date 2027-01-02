/*
  De derde reeks vaste recepten: drie ontbijten, drie lunches en zes avondmaaltijden. recepten.js zet ze achter de andere en legt elk veld uit.
  Hun stappen staan met tijden in kookstappen.js, zodat de tekst maar op één plek staat.
*/
(function (FE) {
  'use strict';

  const REEKS = [
    // ---------- Ontbijt ----------
    {
      id: 'recept:wentelteefjes-appel', versie: 1, familie: 'wentelteefjes', naam: 'Wentelteefjes met appel en kaneel', soorten: ['ontbijt'],
      keuken: 'nederlands', gerecht: 'brood', ookGerecht: ['pannenkoek'], hoofd: 'brood', bereiding: 'bakken', smaken: ['zoet'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Brood', 2, 'stuks', 'heel'], ['Eieren', 1, 'stuks', 'heel'], ['Halfvolle melk', 60, 'ml'], ['Appels', 1, 'stuks'], ['Kaneel', 1, 'g'], ['Boter', 5, 'g']],
      tijd: { actief: 12, totaal: 12, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['garde'],
      afwas: ['koekenpan', 'diep bord', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#d9a95b', stukjes: ['#f4ead0', '#c8452f'], strooi: '#9a6538' }, varianten: []
    },
    {
      id: 'recept:toast-pindakaas-banaan', versie: 1, familie: 'toast-pindakaas', naam: 'Toast met pindakaas en banaan', soorten: ['ontbijt'],
      keuken: 'amerikaans', gerecht: 'brood', hoofd: 'pindakaas', bereiding: 'koud', smaken: ['zoet', 'romig', 'knapperig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Brood', 2, 'stuks', 'heel'], ['Pindakaas', 30, 'g'], ['Bananen', 1, 'stuks']],
      tijd: { actief: 4, totaal: 4, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 0, spullen: [['mes', 1]], handig: [],
      afwas: ['mes'], bewaren: 0, koud: true, koelkast: false, vooraf: null,
      beeld: { vorm: 'plank', vulling: '#c98f4e', stukjes: ['#b9773c', '#f2d675'], strooi: '#9a6538' }, varianten: []
    },
    {
      id: 'recept:ontbijtwrap-ei', versie: 1, familie: 'ontbijtwrap', naam: 'Ontbijtwrap met ei en paprika', soorten: ['ontbijt'],
      keuken: 'mexicaans', gerecht: 'wrap', ookGerecht: ['ei'], hoofd: 'ei', bereiding: 'bakken', smaken: ['hartig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Wraps', 1, 'stuks', 'heel'], ['Eieren', 2, 'stuks', 'heel'], ['Paprika', 0.5, 'stuks'], ['Geraspte kaas', 20, 'g'], ['Olijfolie', 5, 'ml']],
      tijd: { actief: 9, totaal: 9, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['garde'],
      afwas: ['koekenpan', 'schaal', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'wrap', vulling: '#ead3a2', stukjes: ['#f1b52e', '#cf4f2c'], strooi: '#f4e7c4' }, varianten: []
    },

    // ---------- Lunch ----------
    {
      id: 'recept:tonijnsalade-ei', versie: 1, familie: 'tonijnsalade', naam: 'Tonijnsalade met ei en boontjes', soorten: ['lunch'],
      keuken: 'mediterraan', gerecht: 'salade', hoofd: 'vis', bereiding: 'koken', smaken: ['fris', 'hartig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Tonijn', 80, 'g'], ['Eieren', 1, 'stuks', 'heel'], ['Sperziebonen', 100, 'g'], ['Tomaten', 80, 'g'], ['Olijfolie', 10, 'ml'], ['Brood', 1, 'stuks', 'heel']],
      tijd: { actief: 10, totaal: 19, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['kookpan', 'vergiet', 'schaal', 'mes', 'snijplank'], bewaren: 1, koud: true, koelkast: true, vooraf: { moet: false, ochtend: 2 },
      beeld: { vorm: 'kom', vulling: '#a9cf8e', stukjes: ['#d9b08c', '#f1b52e'], strooi: '#c8452f' }, varianten: []
    },
    {
      id: 'recept:champignonomelet', versie: 1, familie: 'omelet', naam: 'Omelet met champignons', soorten: ['lunch'],
      keuken: 'nederlands', gerecht: 'ei', ookGerecht: ['brood'], hoofd: 'ei', bereiding: 'bakken', smaken: ['hartig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Eieren', 2, 'stuks', 'heel'], ['Champignons', 100, 'g'], ['Uien', 30, 'g'], ['Olijfolie', 10, 'ml'], ['Brood', 2, 'stuks', 'heel']],
      tijd: { actief: 10, totaal: 14, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['garde'],
      afwas: ['koekenpan', 'schaal', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#f0cb5a', stukjes: ['#d8c3a0', '#f4e7c4'], strooi: '#6f9a57' }, varianten: []
    },
    {
      id: 'recept:courgettesoep', versie: 1, familie: 'courgettesoep', naam: 'Courgettesoep met roomkaas', soorten: ['lunch'],
      keuken: 'nederlands', gerecht: 'soep', hoofd: 'courgette', bereiding: 'koken', smaken: ['romig', 'hartig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Courgette', 1, 'stuks'], ['Aardappelen', 100, 'g'], ['Uien', 50, 'g'], ['Groentebouillon', 1, 'stuks', 'heel'], ['Roomkaas', 25, 'g'], ['Olijfolie', 5, 'ml'], ['Brood', 2, 'stuks', 'heel']],
      tijd: { actief: 10, totaal: 24, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['staafmixer', 'maatbeker'],
      afwas: ['kookpan', 'stamper', 'mes', 'snijplank', 'lepel'], bewaren: 3, koud: false, koelkast: true, vooraf: { moet: false, ochtend: 2 },
      beeld: { vorm: 'soep', vulling: '#b9cf85', stukjes: ['#7fa650', '#dfe8b8'], strooi: '#fffaf0' }, varianten: []
    },

    // ---------- Avondeten ----------
    {
      id: 'recept:kip-citroen-tijm', versie: 1, familie: 'kip-oven', naam: 'Kip met citroen en tijm uit de oven', soorten: ['diner'],
      keuken: 'mediterraan', gerecht: 'aardappel', ookGerecht: ['ovenschotel'], hoofd: 'kip', bereiding: 'oven', smaken: ['fris', 'kruidig', 'hartig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Kipdijfilet', 125, 'g'], ['Aardappelen', 250, 'g'], ['Sperziebonen', 150, 'g'], ['Citroenen', 0.5, 'stuks'], ['Knoflook', 4, 'g'], ['Tijm', 1, 'g'], ['Olijfolie', 10, 'ml']],
      tijd: { actief: 14, totaal: 47, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['oven', 1], ['ovenschaal', 1], ['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['vergiet'],
      afwas: ['ovenschaal', 'kookpan', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'schaal', vulling: '#f0dca0', stukjes: ['#e6c79a', '#5f8f45'], strooi: '#f1c84b' }, varianten: []
    },
    {
      id: 'recept:bonenwraps-paprika', versie: 1, familie: 'bonenwraps', naam: 'Bonenwraps met paprika', soorten: ['diner'],
      keuken: 'mexicaans', gerecht: 'wrap', hoofd: 'bonen', bereiding: 'bakken', smaken: ['hartig', 'kruidig'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Wraps', 2, 'stuks', 'heel'], ['Kidneybonen', 120, 'g'], ['Paprika', 1, 'stuks'], ['Uien', 40, 'g'], ['Chilikruiden', 3, 'g'], ['Geraspte kaas', 30, 'g'], ['Halfvolle yoghurt', 40, 'g'], ['Olijfolie', 5, 'ml']],
      tijd: { actief: 13, totaal: 16, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 1, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'wrap', vulling: '#ead3a2', stukjes: ['#8a3b2a', '#cf4f2c'], strooi: '#f4e7c4' }, varianten: []
    },
    {
      id: 'recept:pasta-chorizo-courgette', versie: 1, familie: 'pasta-chorizo', naam: 'Pasta met chorizo en courgette', soorten: ['diner'],
      keuken: 'italiaans', gerecht: 'pasta', hoofd: 'varken', bereiding: 'koken', smaken: ['hartig', 'kruidig', 'pittig'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Spaghetti', 85, 'g'], ['Chorizo', 40, 'g'], ['Courgette', 0.5, 'stuks'], ['Tomatenblokjes', 130, 'g'], ['Uien', 40, 'g'], ['Knoflook', 4, 'g']],
      tijd: { actief: 16, totaal: 22, extra: 1.5 }, snijwerk: 2, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['hapjespan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['kookpan', 'hapjespan', 'vergiet', 'spatel', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#ecd9a0', stukjes: ['#a3422c', '#a9cf8e'], strooi: '#c8452f' }, varianten: []
    },
    {
      id: 'recept:shakshuka', versie: 1, familie: 'shakshuka', naam: 'Shakshuka met brood', soorten: ['diner'],
      keuken: 'midden-oosters', gerecht: 'eenpans', ookGerecht: ['ei'], hoofd: 'ei', bereiding: 'eenpans', smaken: ['kruidig', 'hartig'], pit: 1, mee: false,
      porties: 1, ingredienten: [['Eieren', 2, 'stuks', 'heel'], ['Tomatenblokjes', 200, 'g'], ['Paprika', 1, 'stuks'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Komijn', 1, 'g'], ['Paprikapoeder', 1, 'g'], ['Olijfolie', 10, 'ml'], ['Brood', 2, 'stuks', 'heel']],
      tijd: { actief: 13, totaal: 29, extra: 1.5 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['hapjespan', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['hapjespan', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#c8452f', stukjes: ['#fffdf4', '#f1b52e'], strooi: '#6f9a57' }, varianten: []
    },
    {
      id: 'recept:gnocchi-uit-de-oven', versie: 1, familie: 'gnocchi-oven', naam: 'Gnocchi uit de oven met tomaat en mozzarella', soorten: ['diner'],
      keuken: 'italiaans', gerecht: 'pasta', ookGerecht: ['ovenschotel', 'comfort'], hoofd: 'gnocchi', bereiding: 'oven', smaken: ['romig', 'hartig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Gnocchi', 200, 'g'], ['Tomaten', 200, 'g'], ['Mozzarella', 60, 'g'], ['Pesto', 20, 'g'], ['Olijfolie', 5, 'ml']],
      tijd: { actief: 7, totaal: 37, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 0, spullen: [['oven', 1], ['ovenschaal', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['ovenschaal', 'mes', 'snijplank', 'lepel'], bewaren: 1, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'schaal', vulling: '#f0dca0', stukjes: ['#c8452f', '#fffdf4'], strooi: '#4f7d3a' }, varianten: []
    },
    {
      id: 'recept:champignonrisotto', versie: 1, familie: 'risotto', naam: 'Romige risotto met champignons', soorten: ['diner'],
      keuken: 'italiaans', gerecht: 'risotto', ookGerecht: ['rijst', 'comfort'], hoofd: 'rijst', bereiding: 'stoven', smaken: ['romig', 'hartig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Risottorijst', 80, 'g'], ['Champignons', 150, 'g'], ['Uien', 40, 'g'], ['Groentebouillon', 1, 'stuks', 'heel'], ['Parmezaanse kaas', 25, 'g'], ['Boter', 10, 'g'], ['Olijfolie', 5, 'ml']],
      tijd: { actief: 33, totaal: 36, extra: 1.5 }, snijwerk: 2, techniek: 2, pitten: 2, spullen: [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]], handig: ['rasp'],
      afwas: ['kookpan', 'hapjespan', 'lepel', 'mes', 'snijplank'], bewaren: 1, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#efe0b4', stukjes: ['#d8c3a0', '#b99b6b'], strooi: '#6f9a57' }, varianten: []
    }
  ];
  REEKS.forEach(function (r) { r.stappen = FE.gegevens.kookstappen.teksten(r.id.slice(7)); });

  FE.gegevens.extraRecepten = { REEKS };
})(FE);
