/*
  De recepten: drie ontbijten, vier lunches en acht diners. Elk recept heeft een vast ID en een versienummer.
  Verandert een recept, maak dan een nieuwe versie en laat de oude staan. Een bewaarde week noemt namelijk de versie.

  porties       waarvoor de hoeveelheden gelden
  ingredienten  [naam, aantal, eenheid]. Eieren, sneetjes, wraps en blokjes rekent de app in hele stuks (heel).
  stappen       {Naam} wordt de hoeveelheid voor het gekozen aantal porties
  tijd          actief en totaal in minuten voor 'porties' personen, extra = minuten werk per persoon erbij
  snijwerk, techniek  0 niets, 1 weinig, 2 gemiddeld, 3 veel
  pitten        zoveel pitten tegelijk aan
  spullen       [wat, aantal] verplicht. Voor pannen en schalen telt ook hoeveel porties erin passen.
  handig        fijn om te hebben, niet verplicht
  ronde         { in, minuten }: past niet alles tegelijk, dan doe je het in rondes
  afwas         alles wat je na het maken moet schoonmaken. Borden en bestek van het eten zelf tellen niet mee.
  bewaren       zoveel dagen blijft een klaargemaakte portie goed in de koelkast, 0 = niet geschikt
  koud          lekker zonder opwarmen. koelkast: moet tot het eten gekoeld blijven
  vooraf        kan of moet de avond ervoor, met de minuten die 's ochtends overblijven
  varianten     uitgewerkte aanpassingen. soort 'uitrusting' gebruiken we alleen als de gewone manier niet kan.
*/
(function (FE) {
  'use strict';

  const RECEPTEN = [
    // ---------- Ontbijt ----------
    {
      id: 'recept:havermout-appel', versie: 1, familie: 'havermout', naam: 'Havermout met appel', soorten: ['ontbijt'],
      keuken: 'nederlands', gerecht: 'pap', hoofd: 'havermout', bereiding: 'koken', smaken: ['zoet', 'romig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Havermout', 50, 'g'], ['Halfvolle melk', 200, 'ml'], ['Appels', 1, 'stuks'], ['Kaneel', 1, 'g']],
      stappen: ['Snijd {Appels} in blokjes.', 'Verwarm {Halfvolle melk} met {Havermout} op laag vuur. Roer vijf minuten tot het dik wordt.', 'Schep de appel en {Kaneel} erdoor.'],
      tijd: { actief: 8, totaal: 10, extra: 1 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['maatbeker', 'weegschaal'],
      afwas: ['kookpan', 'mes', 'snijplank', 'lepel'], bewaren: 1, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'kom', vulling: '#e9d9b4', stukjes: ['#c8452f', '#f4ead0'], strooi: '#9a6538' }, varianten: []
    },
    {
      id: 'recept:overnight-oats', versie: 1, familie: 'overnight-oats', naam: 'Overnight oats met banaan', soorten: ['ontbijt'],
      keuken: 'amerikaans', gerecht: 'pap', hoofd: 'havermout', bereiding: 'koud', smaken: ['zoet', 'fris', 'romig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Havermout', 45, 'g'], ['Halfvolle yoghurt', 150, 'g'], ['Halfvolle melk', 60, 'ml'], ['Bananen', 1, 'stuks']],
      stappen: ['Roer {Havermout}, {Halfvolle yoghurt} en {Halfvolle melk} door elkaar in een bakje.', 'Zet het een nacht in de koelkast.', 'Snijd ’s ochtends {Bananen} erover.'],
      tijd: { actief: 6, totaal: 6, extra: 1 }, snijwerk: 1, techniek: 0, pitten: 0, spullen: [['mes', 1]], handig: ['maatbeker', 'weegschaal'],
      afwas: ['bakje', 'mes', 'lepel'], bewaren: 2, koud: true, koelkast: true, vooraf: { moet: true, ochtend: 1 },
      beeld: { vorm: 'kom', vulling: '#f7f0dd', stukjes: ['#f2d675', '#e6c455'], strooi: '#c79a5b' }, varianten: []
    },
    {
      id: 'recept:brood-ei', versie: 1, familie: 'brood-ei', naam: 'Brood met gebakken ei en tomaat', soorten: ['ontbijt'],
      keuken: 'nederlands', gerecht: 'brood', hoofd: 'brood', bereiding: 'bakken', smaken: ['hartig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Brood', 2, 'stuks', 'heel'], ['Eieren', 1, 'stuks', 'heel'], ['Tomaten', 60, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Verhit {Olijfolie} in een koekenpan en bak {Eieren} in vier minuten.', 'Snijd {Tomaten} in plakjes.', 'Verdeel alles over {Brood}.'],
      tijd: { actief: 7, totaal: 8, extra: 1 }, snijwerk: 1, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 0, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'plank', vulling: '#c98f4e', stukjes: ['#fffdf4', '#f1b52e'], strooi: '#c8452f' }, varianten: []
    },

    // ---------- Lunch ----------
    {
      id: 'recept:broodje-kaas', versie: 1, familie: 'broodje', naam: 'Boterhammen met kaas en komkommer', soorten: ['lunch'],
      keuken: 'nederlands', gerecht: 'brood', hoofd: 'brood', bereiding: 'koud', smaken: ['hartig', 'fris', 'knapperig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Brood', 4, 'stuks', 'heel'], ['Belegen kaas', 40, 'g'], ['Komkommer', 80, 'g']],
      stappen: ['Snijd {Komkommer} en {Belegen kaas} in plakken.', 'Beleg {Brood} en klap dicht.'],
      tijd: { actief: 5, totaal: 5, extra: 2 }, snijwerk: 1, techniek: 0, pitten: 0, spullen: [['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['mes', 'snijplank'], bewaren: 1, koud: true, koelkast: false, vooraf: { moet: false, ochtend: 0 },
      beeld: { vorm: 'plank', vulling: '#c98f4e', stukjes: ['#f0c75e', '#a9cf8e'], strooi: '#6f9a57' }, varianten: []
    },
    {
      id: 'recept:couscoussalade', versie: 1, familie: 'couscoussalade', naam: 'Couscoussalade met kikkererwten', soorten: ['lunch'],
      keuken: 'mediterraan', gerecht: 'salade', hoofd: 'couscous', bereiding: 'koud', smaken: ['fris', 'kruidig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Couscous', 70, 'g'], ['Kikkererwten', 80, 'g'], ['Komkommer', 90, 'g'], ['Tomaten', 90, 'g'], ['Olijfolie', 10, 'ml'], ['Shoarmakruiden', 2, 'g']],
      stappen: ['Giet kokend water op {Couscous} tot het net onder staat en wacht vijf minuten.', 'Snijd {Komkommer} en {Tomaten} klein.', 'Schep alles om met {Kikkererwten}, {Olijfolie} en {Shoarmakruiden}.'],
      tijd: { actief: 10, totaal: 13, extra: 2 }, snijwerk: 2, techniek: 0, pitten: 0, spullen: [['mes', 1], ['snijplank', 1]], handig: ['maatbeker'],
      afwas: ['schaal', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: true, koelkast: true, vooraf: { moet: false, ochtend: 0 },
      beeld: { vorm: 'kom', vulling: '#eacb7c', stukjes: ['#c8452f', '#a9cf8e'], strooi: '#d9b98a' }, varianten: []
    },
    {
      id: 'recept:tomaten-linzensoep', versie: 1, familie: 'linzensoep', naam: 'Tomatensoep met rode linzen', soorten: ['lunch'],
      keuken: 'midden-oosters', gerecht: 'soep', hoofd: 'linzen', bereiding: 'koken', smaken: ['hartig', 'kruidig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Passata', 200, 'g'], ['Rode linzen', 50, 'g'], ['Uien', 50, 'g'], ['Wortels', 60, 'g'], ['Groentebouillon', 0.5, 'stuks'], ['Brood', 1, 'stuks', 'heel']],
      stappen: ['Snijd {Uien} en {Wortels} klein.', 'Kook alles met {Rode linzen}, {Passata}, {Groentebouillon} en 200 ml water per persoon in twintig minuten gaar.', 'Eet er {Brood} bij.'],
      tijd: { actief: 10, totaal: 28, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['staafmixer', 'maatbeker'],
      afwas: ['kookpan', 'mes', 'snijplank', 'lepel'], bewaren: 3, koud: false, koelkast: true, vooraf: { moet: false, ochtend: 1 },
      beeld: { vorm: 'soep', vulling: '#cf4f2c', stukjes: ['#e88a4a', '#f0b26b'], strooi: '#6f9a57' }, varianten: []
    },
    {
      id: 'recept:hummuswrap', versie: 1, familie: 'hummuswrap', naam: 'Wraps met hummus en wortel', soorten: ['lunch'],
      keuken: 'midden-oosters', gerecht: 'wrap', hoofd: 'wrap', bereiding: 'koud', smaken: ['fris', 'knapperig', 'kruidig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Wraps', 2, 'stuks', 'heel'], ['Hummus', 80, 'g'], ['Wortels', 80, 'g'], ['Komkommer', 60, 'g']],
      stappen: ['Rasp {Wortels} en snijd {Komkommer} in reepjes.', 'Besmeer {Wraps} met {Hummus}, leg de groente erop en rol op.'],
      tijd: { actief: 8, totaal: 8, extra: 3 }, snijwerk: 2, techniek: 0, pitten: 0, spullen: [['mes', 1], ['snijplank', 1], ['rasp', 1]], handig: [],
      afwas: ['mes', 'snijplank', 'rasp'], bewaren: 1, koud: true, koelkast: true, vooraf: { moet: false, ochtend: 0 },
      beeld: { vorm: 'wrap', vulling: '#ecd3a0', stukjes: ['#e8843a', '#a9cf8e'], strooi: '#d8bd86' }, varianten: []
    },

    // ---------- Avondeten ----------
    {
      id: 'recept:penne-tomaat', versie: 1, familie: 'penne-tomaat', naam: 'Penne met tomatensaus', soorten: ['diner'],
      keuken: 'italiaans', gerecht: 'pasta', hoofd: 'pasta', bereiding: 'koken', smaken: ['hartig', 'fris'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Penne', 100, 'g'], ['Passata', 200, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Geraspte kaas', 20, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Kook {Penne} gaar en giet af.', 'Snijd {Uien} en {Knoflook} fijn en fruit ze in {Olijfolie}.', 'Laat {Passata} tien minuten meepruttelen.', 'Meng de pasta erdoor en strooi er {Geraspte kaas} over.'],
      tijd: { actief: 14, totaal: 22, extra: 1.5 }, snijwerk: 1, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['koekenpan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], handig: ['weegschaal'],
      afwas: ['kookpan', 'koekenpan', 'vergiet', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#cf4f2c', stukjes: ['#eec56b', '#f5d88f'], strooi: '#fff6dc' },
      varianten: [
        { id: 'volkoren', soort: 'ingredient', naam: 'Volkoren penne met tomatensaus', wissel: { Penne: ['Volkoren penne', 100, 'g'] },
          stappen: ['Kook {Volkoren penne} gaar en giet af. Dit duurt twee minuten langer dan gewone penne.', 'Snijd {Uien} en {Knoflook} fijn en fruit ze in {Olijfolie}.', 'Laat {Passata} tien minuten meepruttelen.', 'Meng de pasta erdoor en strooi er {Geraspte kaas} over.'],
          tijd: { actief: 14, totaal: 24, extra: 1.5 } },
        { id: 'een-pan', soort: 'uitrusting', naam: 'Penne met tomatensaus uit één pan',
          stappen: ['Fruit {Uien} en {Knoflook} in {Olijfolie} in een hoge pan.', 'Doe {Penne}, {Passata} en 250 ml water per persoon erbij. Kook veertien minuten en roer vaak.', 'Strooi er {Geraspte kaas} over.'],
          tijd: { actief: 16, totaal: 22, extra: 1.5 }, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], afwas: ['kookpan', 'mes', 'snijplank', 'lepel'], bereiding: 'eenpans', ookGerecht: ['eenpans'] }
      ]
    },
    {
      id: 'recept:chili-sin-carne', versie: 1, familie: 'chili', naam: 'Chili sin carne met rijst', soorten: ['diner'],
      keuken: 'mexicaans', gerecht: 'rijst', hoofd: 'bonen', bereiding: 'stoven', smaken: ['kruidig', 'pittig', 'hartig'], pit: 2, mee: true,
      porties: 1, ingredienten: [['Kidneybonen', 120, 'g'], ['Maïs', 70, 'g'], ['Passata', 200, 'g'], ['Uien', 50, 'g'], ['Rijst', 75, 'g'], ['Chilikruiden', 3, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Kook {Rijst} gaar.', 'Snijd {Uien} en bak ze in {Olijfolie} met {Chilikruiden}.', 'Doe {Kidneybonen}, {Maïs} en {Passata} erbij en laat een kwartier pruttelen.'],
      tijd: { actief: 12, totaal: 28, extra: 1 }, snijwerk: 1, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]], handig: ['rijstkoker'],
      afwas: ['kookpan', 'hapjespan', 'mes', 'snijplank', 'lepel'], bewaren: 3, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#8f2f22', stukjes: ['#6d2320', '#f0c840'], strooi: '#fffaf0' },
      varianten: [
        { id: 'een-pan', soort: 'uitrusting', naam: 'Chili sin carne met rijst uit één pan',
          stappen: ['Snijd {Uien} en bak ze in {Olijfolie} met {Chilikruiden}.', 'Roer {Rijst} erdoor. Doe {Passata}, {Kidneybonen}, {Maïs} en 200 ml water per persoon erbij.', 'Leg een deksel op de pan en laat twintig minuten gaar worden. Roer af en toe.'],
          tijd: { actief: 12, totaal: 32, extra: 1 }, pitten: 1, spullen: [['hapjespan', 1], ['mes', 1], ['snijplank', 1]], afwas: ['hapjespan', 'mes', 'snijplank', 'lepel'], bereiding: 'eenpans', ookGerecht: ['eenpans'] }
      ]
    },
    {
      id: 'recept:groentecurry', versie: 1, familie: 'curry', naam: 'Kikkererwtencurry met spinazie', soorten: ['diner'],
      keuken: 'indiaas', gerecht: 'curry', hoofd: 'kikkererwten', bereiding: 'stoven', smaken: ['kruidig', 'romig', 'pittig'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Kikkererwten', 120, 'g'], ['Spinazie', 150, 'g'], ['Kokosmelk', 100, 'ml'], ['Currypasta', 20, 'g'], ['Uien', 50, 'g'], ['Rijst', 75, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Kook {Rijst} gaar.', 'Snijd {Uien} en bak ze met {Currypasta} in {Olijfolie}.', 'Doe {Kikkererwten}, {Spinazie} en {Kokosmelk} erbij en laat tien minuten pruttelen.'],
      tijd: { actief: 13, totaal: 24, extra: 1 }, snijwerk: 1, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]], handig: ['rijstkoker'],
      afwas: ['kookpan', 'hapjespan', 'mes', 'snijplank', 'lepel'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#e2a63a', stukjes: ['#e9cf97', '#4f7d3a'], strooi: '#fffaf0' }, varianten: []
    },
    {
      id: 'recept:ovenschotel-feta', versie: 1, familie: 'aardappel-feta', naam: 'Ovenschotel met aardappel en feta', soorten: ['diner'],
      keuken: 'mediterraan', gerecht: 'ovenschotel', ookGerecht: ['aardappel'], hoofd: 'aardappel', bereiding: 'oven', smaken: ['hartig', 'kruidig'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Aardappelen', 300, 'g'], ['Tomaten', 150, 'g'], ['Paprika', 1, 'stuks'], ['Feta', 50, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden.', 'Snijd {Aardappelen}, {Tomaten} en {Paprika} in stukken en meng met {Olijfolie} in een ovenschaal.', 'Verkruimel {Feta} erover en bak 35 minuten.'],
      tijd: { actief: 8, totaal: 43, extra: 2 }, snijwerk: 2, techniek: 0, pitten: 0, spullen: [['oven', 1], ['ovenschaal', 1], ['mes', 1], ['snijplank', 1]], handig: [],
      afwas: ['ovenschaal', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'schaal', vulling: '#e8b75c', stukjes: ['#c8452f', '#fffdf4'], strooi: '#6f9a57' },
      varianten: [
        { id: 'pan', soort: 'uitrusting', naam: 'Aardappelpannetje met feta', gerecht: 'aardappel', bereiding: 'bakken', ookGerecht: ['eenpans'],
          stappen: ['Snijd {Aardappelen} in kleine blokjes en bak ze een kwartier in {Olijfolie} met een deksel op de pan.', 'Snijd {Tomaten} en {Paprika} klein en bak ze tien minuten mee.', 'Verkruimel {Feta} erover.'],
          tijd: { actief: 18, totaal: 28, extra: 2 }, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], afwas: ['koekenpan', 'spatel', 'mes', 'snijplank'],
          beeld: { vorm: 'bord', vulling: '#e8b75c', stukjes: ['#c8452f', '#fffdf4'], strooi: '#6f9a57' } }
      ]
    },
    {
      id: 'recept:nasi-groente', versie: 1, familie: 'nasi', naam: 'Gebakken rijst met groente en ei', soorten: ['diner'],
      keuken: 'oost-aziatisch', gerecht: 'rijst', hoofd: 'rijst', bereiding: 'wokken', smaken: ['hartig', 'knapperig'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Rijst', 75, 'g'], ['Wokgroente', 200, 'g'], ['Eieren', 1, 'stuks', 'heel'], ['Sojasaus', 15, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['Kook {Rijst} gaar en giet af.', 'Bak {Eieren} los in {Olijfolie} en schep uit de pan.', 'Wok {Wokgroente} vier minuten. Doe de rijst, het ei en {Sojasaus} erbij.'],
      tijd: { actief: 13, totaal: 22, extra: 1 }, snijwerk: 0, techniek: 2, pitten: 2, spullen: [['kookpan', 1], ['wok', 1], ['vergiet', 1]], handig: ['rijstkoker'],
      afwas: ['kookpan', 'wok', 'vergiet', 'spatel'], bewaren: 1, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#efdca6', stukjes: ['#6f9a57', '#e8843a'], strooi: '#f1b52e' },
      varianten: [
        { id: 'na-elkaar', soort: 'uitrusting', naam: 'Gebakken rijst met groente en ei, op één pit',
          stappen: ['Kook {Rijst} gaar, giet af en zet de rijst apart. Zet daarna de wok op dezelfde pit.', 'Bak {Eieren} los in {Olijfolie} en schep uit de pan.', 'Wok {Wokgroente} vier minuten. Doe de rijst, het ei en {Sojasaus} erbij.'],
          tijd: { actief: 14, totaal: 28, extra: 1 }, pitten: 1 }
      ]
    },
    {
      id: 'recept:stamppot-boerenkool', versie: 1, familie: 'stamppot', naam: 'Boerenkoolstamppot met rookworst', soorten: ['diner'],
      keuken: 'nederlands', gerecht: 'aardappel', ookGerecht: ['eenpans'], hoofd: 'aardappel', bereiding: 'eenpans', smaken: ['hartig', 'romig'], pit: 0, mee: true,
      porties: 1, ingredienten: [['Aardappelen', 300, 'g'], ['Boerenkool', 200, 'g'], ['Rookworst', 90, 'g'], ['Halfvolle melk', 40, 'ml']],
      stappen: ['Schil {Aardappelen} en snijd ze in stukken.', 'Kook ze twintig minuten met {Boerenkool} erop in een grote pan. Leg {Rookworst} de laatste tien minuten bovenop.', 'Giet af en stamp met {Halfvolle melk}.'],
      tijd: { actief: 14, totaal: 32, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['grote-pan', 1], ['mes', 1], ['snijplank', 1]], handig: ['vergiet'],
      afwas: ['grote pan', 'stamper', 'mes', 'snijplank'], bewaren: 2, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#8aa860', stukjes: ['#d9c98a', '#4f7d3a'], strooi: '#a3422c' },
      varianten: [
        { id: 'witte-bonen', soort: 'ingredient', naam: 'Boerenkoolstamppot met witte bonen', wissel: { Rookworst: ['Witte bonen', 120, 'g'] },
          stappen: ['Schil {Aardappelen} en snijd ze in stukken.', 'Kook ze twintig minuten met {Boerenkool} erop in een grote pan. Doe {Witte bonen} er de laatste vijf minuten bij.', 'Giet af en stamp met {Halfvolle melk}.'],
          beeld: { vorm: 'bord', vulling: '#8aa860', stukjes: ['#d9c98a', '#4f7d3a'], strooi: '#fffaf0' } }
      ]
    },
    {
      id: 'recept:kip-couscous', versie: 1, familie: 'kipshoarma', naam: 'Kipshoarma met couscous', soorten: ['diner'],
      keuken: 'midden-oosters', gerecht: 'couscous', hoofd: 'kip', bereiding: 'bakken', smaken: ['kruidig', 'fris'], pit: 1, mee: true,
      porties: 1, ingredienten: [['Kipfilet', 120, 'g'], ['Couscous', 70, 'g'], ['Komkommer', 90, 'g'], ['Tomaten', 80, 'g'], ['Halfvolle yoghurt', 50, 'g'], ['Shoarmakruiden', 4, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Giet kokend water op {Couscous} tot het net onder staat en wacht vijf minuten.', 'Snijd {Kipfilet} in reepjes, meng met {Shoarmakruiden} en bak ze in {Olijfolie} in acht minuten goed gaar.', 'Snijd {Komkommer} en {Tomaten} en serveer met {Halfvolle yoghurt}.'],
      tijd: { actief: 16, totaal: 18, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['maatbeker'],
      afwas: ['koekenpan', 'schaal', 'mes', 'snijplank', 'spatel'], bewaren: 2, koud: true, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#eacb7c', stukjes: ['#b9773c', '#a9cf8e'], strooi: '#c8452f' },
      varianten: [
        { id: 'airfryer', soort: 'uitrusting', naam: 'Kipshoarma uit de airfryer met couscous',
          stappen: ['Meng {Kipfilet} in reepjes met {Shoarmakruiden} en {Olijfolie}.', 'Bak de kip per ronde twaalf minuten op 180 graden.', 'Giet kokend water op {Couscous} en wacht vijf minuten. Snijd {Komkommer} en {Tomaten} en serveer met {Halfvolle yoghurt}.'],
          tijd: { actief: 12, totaal: 20, extra: 2 }, pitten: 0, spullen: [['airfryer', 1], ['mes', 1], ['snijplank', 1]], afwas: ['airfryermand', 'schaal', 'mes', 'snijplank'], ronde: { in: 'airfryer', minuten: 12 } }
      ]
    },
    {
      id: 'recept:zalm-broccoli', versie: 1, familie: 'zalm', naam: 'Zalm met broccoli en aardappelen', soorten: ['diner'],
      keuken: 'nederlands', gerecht: 'aardappel', hoofd: 'zalm', bereiding: 'bakken', smaken: ['hartig', 'fris'], pit: 0, mee: false,
      porties: 1, ingredienten: [['Zalmfilet', 125, 'g'], ['Broccoli', 250, 'g'], ['Aardappelen', 250, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Schil {Aardappelen} en kook ze twintig minuten. Kook {Broccoli} in roosjes de laatste zes minuten mee.', 'Bak {Zalmfilet} in {Olijfolie} in acht minuten gaar.'],
      tijd: { actief: 15, totaal: 27, extra: 2 }, snijwerk: 2, techniek: 1, pitten: 2, spullen: [['kookpan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], handig: ['vergiet'],
      afwas: ['kookpan', 'koekenpan', 'spatel', 'mes', 'snijplank'], bewaren: 1, koud: false, koelkast: true, vooraf: null,
      beeld: { vorm: 'bord', vulling: '#f2ead2', stukjes: ['#4f7d3a', '#ecd58c'], strooi: '#ee8f6a' }, varianten: []
    }
  ];

  FE.gegevens.recepten = { RECEPTEN };
})(FE);
