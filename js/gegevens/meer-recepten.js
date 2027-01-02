/*
  De tweede reeks vaste recepten: twee ontbijten, drie lunches en zes avondmaaltijden. recepten.js zet ze achter de eerste reeks
  en legt daar ook uit wat elk veld betekent. Dit bestand bevat alleen gegevens.
*/
(function (FE) {
  'use strict';

  const REEKS = [
    // ---------- Ontbijt ----------
    {
      id: 'recept:yoghurt-muesli', versie: 1, familie: 'yoghurt-muesli', naam: 'Yoghurt met muesli en banaan', soorten: ['ontbijt'],
      keuken: 'nederlands', gerecht: 'pap', hoofd: 'yoghurt', bereiding: 'koud', smaken: ['fris', 'knapperig', 'zoet'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Halfvolle yoghurt', 200, 'g'], ['Muesli', 40, 'g'], ['Bananen', 1, 'stuks']],
      stappen: ['Schep {Halfvolle yoghurt} in een kom.', 'Snijd {Bananen} in plakjes en verdeel ze met {Muesli} erover.'],
      tijd: { actief: 3, totaal: 3, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 0, spullen: [['mes', 1]], handig: ['weegschaal'],
      afwas: ['mes'], bewaren: 0, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'kom', vulling: '#fbf8ef', stukjes: ['#f2d675', '#c79a5b'], strooi: '#9a6538' }, varianten: []
    },
    {
      id: 'recept:roerei-ham', versie: 1, familie: 'roerei', naam: 'Roerei met ham op brood', soorten: ['ontbijt'],
      keuken: 'nederlands', gerecht: 'ei', ookGerecht: ['brood'], hoofd: 'ei', bereiding: 'bakken', smaken: ['hartig', 'romig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Eieren', 2, 'stuks', 'heel'], ['Ham', 30, 'g'], ['Halfvolle melk', 20, 'ml'], ['Brood', 2, 'stuks', 'heel'], ['Olijfolie', 5, 'ml']],
      stappen: ['Klop {Eieren} los met {Halfvolle melk}. Snijd {Ham} in reepjes.', 'Verhit {Olijfolie} in een koekenpan en roer het ei in vier minuten gaar. Schep de ham erdoor.', 'Verdeel alles over {Brood}.'],
      tijd: { actief: 8, totaal: 9, extra: 1 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['garde'],
      afwas: ['koekenpan', 'spatel', 'bakje', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'plank', vulling: '#c98f4e', stukjes: ['#f4cf55', '#eda7a0'], strooi: '#6f9a57' }, varianten: []
    },

    // ---------- Lunch ----------
    {
      id: 'recept:kipwrap', versie: 1, familie: 'kipwrap', naam: 'Wraps met kip en paprika', soorten: ['lunch'],
      keuken: 'mexicaans', gerecht: 'wrap', hoofd: 'kip', bereiding: 'bakken', smaken: ['kruidig', 'fris'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Wraps', 2, 'stuks', 'heel'], ['Kipfilet', 90, 'g'], ['Paprika', 0.5, 'stuks'], ['Halfvolle yoghurt', 40, 'g'], ['Chilikruiden', 3, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Snijd {Kipfilet} en {Paprika} in reepjes.', 'Bak de kip met {Chilikruiden} in {Olijfolie} in zeven minuten goed gaar. Bak de paprika de laatste drie minuten mee.', 'Verdeel alles met {Halfvolle yoghurt} over {Wraps} en rol op.'],
      tijd: { actief: 13, totaal: 14, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 1, koud: true, koelkast: true, vooraf: { moet: false, ochtend: 0 },
      beeld: { vorm: 'wrap', vulling: '#ecd2a0', stukjes: ['#c8452f', '#d9a95b'], strooi: '#fffaf0' }, varianten: []
    },
    {
      id: 'recept:kippensoep', versie: 1, familie: 'kippensoep', naam: 'Kippensoep met noedels', soorten: ['lunch'],
      keuken: 'nederlands', gerecht: 'soep', ookGerecht: ['noedels'], hoofd: 'kip', bereiding: 'koken', smaken: ['hartig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Kipfilet', 80, 'g'], ['Noedels', 30, 'g'], ['Wortels', 80, 'g'], ['Uien', 30, 'g'], ['Groentebouillon', 0.5, 'stuks']],
      stappen: ['Snijd {Uien} en {Wortels} klein en {Kipfilet} in blokjes.', 'Kook alles met {Groentebouillon} en 300 ml water per persoon in vijftien minuten. De kip moet goed gaar zijn.', 'Kook {Noedels} de laatste vier minuten mee.'],
      tijd: { actief: 11, totaal: 24, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['maatbeker'],
      afwas: ['kookpan', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: false, koelkast: true, vooraf: { moet: false, ochtend: 1 },
      beeld: { vorm: 'soep', vulling: '#ecc765', stukjes: ['#e8843a', '#f4e7c4'], strooi: '#6f9a57' }, varianten: []
    },
    {
      id: 'recept:pastasalade-pesto', versie: 1, familie: 'pastasalade', naam: 'Pastasalade met pesto en mozzarella', soorten: ['lunch'],
      keuken: 'italiaans', gerecht: 'salade', ookGerecht: ['pasta'], hoofd: 'pasta', bereiding: 'koken', smaken: ['fris', 'kruidig', 'romig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Penne', 75, 'g'], ['Tomaten', 80, 'g'], ['Mozzarella', 60, 'g'], ['Pesto', 25, 'g']],
      stappen: ['Kook {Penne} gaar, giet af en spoel af met koud water.', 'Snijd {Tomaten} en {Mozzarella} in blokjes.', 'Schep alles om met {Pesto}.'],
      tijd: { actief: 8, totaal: 16, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], handig: ['weegschaal'],
      afwas: ['kookpan', 'vergiet', 'schaal', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: true, koelkast: true, vooraf: { moet: false, ochtend: 0 },
      beeld: { vorm: 'kom', vulling: '#eec56b', stukjes: ['#fffdf4', '#c8452f'], strooi: '#4f7d3a' }, varianten: []
    },

    // ---------- Avondeten ----------
    {
      id: 'recept:hamburger', versie: 1, familie: 'hamburger', naam: 'Hamburger met ovenaardappeltjes', soorten: ['diner'],
      keuken: 'amerikaans', gerecht: 'burger', ookGerecht: ['aardappel', 'comfort'], hoofd: 'rund', bereiding: 'bakken', smaken: ['hartig', 'knapperig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Hamburgers', 1, 'stuks', 'heel'], ['Hamburgerbroodjes', 1, 'stuks', 'heel'], ['Aardappelen', 250, 'g'], ['Tomaten', 50, 'g'], ['Belegen kaas', 25, 'g'], ['Komkommer', 60, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Snijd {Aardappelen} in partjes, schep ze om met {Olijfolie} en bak ze in dertig minuten goudbruin.', 'Bak {Hamburgers} in een koekenpan in acht minuten goed gaar. Leg {Belegen kaas} er de laatste minuut op.', 'Snijd {Tomaten} en {Komkommer} in plakjes en beleg {Hamburgerbroodjes}.'],
      tijd: { actief: 15, totaal: 40, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['oven', 1], ['bakplaat', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['bakplaat', 'koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'plank', vulling: '#d9a04e', stukjes: ['#7d4a2c', '#f1b52e'], strooi: '#c8452f' }, varianten: []
    },
    {
      id: 'recept:macaroni-ham-kaas', versie: 1, familie: 'macaroni', naam: 'Macaroni met ham en kaas', soorten: ['diner'],
      keuken: 'nederlands', gerecht: 'pasta', ookGerecht: ['comfort'], hoofd: 'ham', bereiding: 'koken', smaken: ['hartig', 'romig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Macaroni', 100, 'g'], ['Ham', 60, 'g'], ['Broccoli', 150, 'g'], ['Kookroom', 60, 'ml'], ['Geraspte kaas', 35, 'g']],
      stappen: ['Kook {Macaroni} gaar. Kook {Broccoli} in kleine roosjes de laatste vijf minuten mee en giet af.', 'Snijd {Ham} in reepjes en verwarm ze in dezelfde pan met {Kookroom}.', 'Schep alles door elkaar met {Geraspte kaas}.'],
      tijd: { actief: 11, totaal: 20, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], handig: ['weegschaal'],
      afwas: ['kookpan', 'vergiet', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#f0cf78', stukjes: ['#eda7a0', '#4f7d3a'], strooi: '#fff6dc' }, varianten: []
    },
    {
      id: 'recept:spaghetti-carbonara', versie: 1, familie: 'carbonara', naam: 'Spaghetti carbonara', soorten: ['diner'],
      keuken: 'italiaans', gerecht: 'pasta', ookGerecht: ['comfort'], hoofd: 'spek', bereiding: 'bakken', smaken: ['hartig', 'romig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Spaghetti', 100, 'g'], ['Spekblokjes', 60, 'g'], ['Eieren', 1, 'stuks', 'heel'], ['Geraspte kaas', 30, 'g'], ['Doperwten', 80, 'g']],
      stappen: ['Kook {Spaghetti} gaar. Kook {Doperwten} de laatste drie minuten mee.', 'Bak {Spekblokjes} knapperig in een droge pan. Klop {Eieren} los met {Geraspte kaas}.', 'Giet de spaghetti af en doe hem bij het spek. Draai het vuur laag, roer het ei erdoor en blijf roeren tot de saus dik en gaar is.'],
      tijd: { actief: 14, totaal: 18, extra: 1 }, snijwerk: 0, techniek: 2, pitten: 2, spullen: [['kookpan', 1], ['hapjespan', 1], ['vergiet', 1]], handig: ['garde'],
      afwas: ['kookpan', 'hapjespan', 'vergiet', 'bakje', 'lepel'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#f2d88c', stukjes: ['#d98a7c', '#7fae52'], strooi: '#fff6dc' }, varianten: []
    },
    {
      id: 'recept:kipsate', versie: 1, familie: 'sate', naam: 'Kipsaté met rijst en komkommer', soorten: ['diner'],
      keuken: 'oost-aziatisch', gerecht: 'sate', ookGerecht: ['rijst', 'comfort'], hoofd: 'kip', bereiding: 'bakken', smaken: ['hartig', 'romig'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Kipfilet', 130, 'g'], ['Rijst', 75, 'g'], ['Satésaus', 70, 'g'], ['Komkommer', 100, 'g'], ['Sojasaus', 10, 'ml'], ['Olijfolie', 5, 'ml']],
      stappen: ['Kook {Rijst} gaar.', 'Snijd {Kipfilet} in blokjes, meng ze met {Sojasaus} en bak ze in {Olijfolie} in acht minuten goed gaar.', 'Warm {Satésaus} de laatste twee minuten mee in de pan. Snijd {Komkommer} in plakjes en serveer alles samen.'],
      tijd: { actief: 14, totaal: 22, extra: 2 }, snijwerk: 1, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['rijstkoker'],
      afwas: ['kookpan', 'koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#fbf6e6', stukjes: ['#b9773c', '#a9cf8e'], strooi: '#8a5a32' }, varianten: []
    },
    {
      id: 'recept:gehaktbal-boontjes', versie: 1, familie: 'gehaktbal', naam: 'Gehaktbal met aardappelen en sperziebonen', soorten: ['diner'],
      keuken: 'nederlands', gerecht: 'aardappel', ookGerecht: ['comfort'], hoofd: 'gehakt', bereiding: 'bakken', smaken: ['hartig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Rundergehakt', 110, 'g'], ['Uien', 25, 'g'], ['Aardappelen', 250, 'g'], ['Sperziebonen', 200, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Snijd {Uien} heel fijn, meng ze met {Rundergehakt} en draai er per persoon één bal van.', 'Bak de bal in {Olijfolie} rondom bruin. Laat hem met een scheut water en het deksel op de pan in twintig minuten gaar worden.', 'Schil {Aardappelen} en kook ze twintig minuten. Kook {Sperziebonen} tien minuten.'],
      tijd: { actief: 18, totaal: 36, extra: 3 }, snijwerk: 2, techniek: 1, pitten: 3, spullen: [['kookpan', 2], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['vergiet'],
      afwas: ['twee kookpannen', 'koekenpan', 'schaal', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#f2ead2', stukjes: ['#7d4a2c', '#5f8f3f'], strooi: '#ecd58c' }, varianten: []
    },
    {
      id: 'recept:tacos-gehakt', versie: 1, familie: 'taco', naam: 'Taco’s met gehakt en maïs', soorten: ['diner'],
      keuken: 'mexicaans', gerecht: 'taco', ookGerecht: ['wrap', 'comfort'], hoofd: 'gehakt', bereiding: 'bakken', smaken: ['kruidig', 'hartig', 'fris'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Wraps', 2, 'stuks', 'heel'], ['Rundergehakt', 100, 'g'], ['Maïs', 70, 'g'], ['Tomaten', 80, 'g'], ['Paprika', 0.5, 'stuks'], ['Geraspte kaas', 20, 'g'], ['Chilikruiden', 6, 'g']],
      stappen: ['Bak {Rundergehakt} met {Chilikruiden} rul en goed gaar.', 'Snijd {Tomaten} en {Paprika} klein. Laat {Maïs} uitlekken.', 'Verdeel alles met {Geraspte kaas} over {Wraps} en vouw ze dubbel.'],
      tijd: { actief: 13, totaal: 15, extra: 2 }, snijwerk: 2, techniek: 0, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['vergiet'],
      afwas: ['koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 1, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'plank', vulling: '#ecd2a0', stukjes: ['#8a4b2c', '#f4cf55'], strooi: '#c8452f' }, varianten: []
    }
  ];

  FE.gegevens.meerRecepten = { REEKS };
})(FE);
