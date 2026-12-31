/*
  Nog meer gerechten met vrije plekken, met alle ingrediënten die er in versie 4.6.0 bij kwamen.
  Dit bestand bevat alleen gegevens. js/gegevens/gerechten.js legt ze achter de gerechten die er al waren en legt daar ook uit wat alles betekent.

  tabel:      nieuwe keuzes voor een vrije plek, soms ook een heel nieuwe plek zoals saus of brood
  kies:       extra keuzes voor gerechten die er al waren. Altijd achteraan: zo blijft elk bewaard weekmenu precies gelijk
  ook:        onder welke gerechten iets valt, voor "Wat vind ik lekker?"
  sjablonen:  nieuwe gerechten
*/
(function (FE) {
  'use strict';

  const KIP = '#e6c79a';
  const kook = function (naam, n, kleur, x) { return Object.assign({ n: n, kleur: kleur, doe: 'Kook {' + naam + '} gaar en giet af.' }, x); };
  const bak = function (naam, min, x) { return Object.assign({ heel: 'Bak {' + naam + '} in ' + min + ' minuten bruin en goed gaar. Keer halverwege.' }, x); };
  const plak = function (naam, kort, hoofd, kleur, n, x) { return Object.assign({ n: n, kort: kort, hoofd: hoofd, kleur: kleur, doe: 'Beleg <drager> met {' + naam + '}.' }, x); };
  const smeer = function (naam, kort, hoofd, kleur, n, x) { return Object.assign({ n: n, kort: kort, hoofd: hoofd, kleur: kleur, doe: 'Besmeer <drager> met {' + naam + '}.' }, x); };
  const over = function (zin) { return { laat: zin, koud: zin }; };
  const oven = function (naam, n, kleur, min, x) { return Object.assign({ n: n, kleur: kleur, min: min, doe: 'Bak {' + naam + '} goudbruin in de oven, ongeveer ' + min + ' minuten of zoals op de verpakking staat.' }, x); };

  const TABEL = {
    groente: {
      'Cherrytomaten': { n: 175, kleur: '#d2452f', werk: 1, snij: 'Snijd {Cherrytomaten} doormidden.', kook: 4, bak: 5, oven: 15 },
      'Puntpaprika': { n: 1, kleur: '#cf4f2c', werk: 1, snij: 'Snijd {Puntpaprika} in ringen.', kook: 5, bak: 6, oven: 20 },
      'Bleekselderij': { n: 150, kleur: '#b9cf85', werk: 1, snij: 'Snijd {Bleekselderij} in dunne boogjes.', kook: 10, bak: 7 },
      'Venkel': { n: 175, kleur: '#dfe8c4', werk: 1, snij: 'Snijd {Venkel} in dunne reepjes.', kook: 10, bak: 9, oven: 25 },
      'Knolselderij': { n: 200, kleur: '#efe6cc', werk: 2, snij: 'Schil {Knolselderij} en snijd in blokjes.', kook: 12, bak: 12, oven: 30 },
      'Pastinaak': { n: 175, kleur: '#efe0b4', werk: 2, snij: 'Schil {Pastinaak} en snijd in plakjes.', kook: 12, bak: 11, oven: 30 },
      'Koolrabi': { n: 175, kleur: '#d5e0a5', werk: 2, snij: 'Schil {Koolrabi} en snijd in blokjes.', kook: 12, bak: 10, oven: 30 },
      'Soepgroente': { n: 150, saam: 'groente', kleur: '#8fae5a', werk: 0, snij: 'Zet {Soepgroente} klaar.', kook: 10, bak: 4 },
      'Nasigroente': { n: 200, kleur: '#a9bf6a', werk: 0, snij: 'Zet {Nasigroente} klaar.', kook: 4, bak: 5 },
      'Italiaanse groente': { n: 200, kleur: '#c97a45', werk: 0, snij: 'Zet {Italiaanse groente} klaar.', kook: 6, bak: 7, oven: 20 },
      'Peultjes': { n: 150, kleur: '#7fb347', werk: 1, snij: 'Haal de puntjes van {Peultjes}.', kook: 3, bak: 4 },
      'Sugarsnaps': { n: 150, kleur: '#7fb347', werk: 0, snij: 'Was {Sugarsnaps}.', kook: 3, bak: 4 },
      'Haricots verts': { n: 175, kleur: '#5f8f45', werk: 1, snij: 'Haal de puntjes van {Haricots verts}, als dat nog niet is gedaan.', kook: 8, bak: 8, oven: 20 },
      'Tuinbonen': { n: 175, kleur: '#a4bf6d', werk: 0, snij: 'Zet {Tuinbonen} klaar.', kook: 6, bak: 7 },
      'Edamame': { n: 100, kleur: '#8fb84a', werk: 0, snij: 'Laat {Edamame} ontdooien.', kook: 5, bak: 5 },
      'Taugé': { n: 150, kleur: '#f2eedb', werk: 0, snij: 'Was {Taugé}.', kook: 2, bak: 2 },
      'Paddenstoelen': { n: 150, saam: 'paddenstoelen', kleur: '#a88458', werk: 1, snij: 'Veeg {Paddenstoelen} schoon en snijd ze in stukken.', kook: 5, bak: 7 },
      'Groene asperges': { n: 175, kort: 'asperges', kleur: '#7fa650', werk: 1, snij: 'Snijd de onderkant van {Groene asperges} en snijd de rest in stukken.', kook: 5, bak: 7, oven: 15 },
      'Bimi': { n: 150, kleur: '#4f7d3a', werk: 0, snij: 'Snijd {Bimi} doormidden.', kook: 4, bak: 6, oven: 15 },
      'Spinazie à la crème': { n: 225, kleur: '#7fa650', werk: 0, snij: 'Laat {Spinazie à la crème} vast ontdooien.', kook: 6, bak: 6, apart: true },
      'Doperwten en wortels': { n: 200, kleur: '#c9a04a', werk: 0, snij: 'Laat {Doperwten en wortels} uitlekken.', kook: 4, bak: 4, apart: true },
      'Geroosterde paprika': { n: 100, kleur: '#c8452f', werk: 1, snij: 'Laat {Geroosterde paprika} uitlekken en snijd in reepjes.', kook: 3, bak: 3 },
      'Artisjokharten': { n: 100, kleur: '#c9cf95', werk: 1, snij: 'Laat {Artisjokharten} uitlekken en snijd ze in parten.', kook: 3, bak: 4 }
    },
    eiwit: {
      'Kipreepjes': { n: 125, hoofd: 'kip', kleur: KIP, stuk: 'Bak {Kipreepjes} in acht minuten bruin en goed gaar.', oven: 20 },
      'Kalkoenfilet': bak('Kalkoenfilet', 'tien', { n: 125, kort: 'kalkoen', hoofd: 'kip', kleur: '#efd3ae', stuk: 'Snijd {Kalkoenfilet} in reepjes en bak ze in acht minuten bruin en goed gaar.', oven: 25 }),
      'Kipschnitzels': bak('Kipschnitzels', 'tien', { n: 1, kort: 'kipschnitzel', hoofd: 'kip', kleur: '#d9a04e', oven: 18 }),
      'Kipburgers': bak('Kipburgers', 'tien', { n: 1, kort: 'kipburger', hoofd: 'kip', kleur: '#d2a05a', oven: 18 }),
      'Kipvleugels': { n: 300, hoofd: 'kip', kleur: '#c1803f', oven: 40 },
      'Kipshoarma': { n: 125, hoofd: 'kip', kleur: '#c98f4e', stuk: 'Bak {Kipshoarma} in acht minuten bruin en goed gaar.', oven: 20 },
      'Runderreepjes': { n: 110, kort: 'rundvlees', hoofd: 'rund', kleur: '#8a3a2a', stuk: 'Bak {Runderreepjes} in drie minuten op hoog vuur bruin.' },
      'Biefstuk': { n: 125, hoofd: 'rund', kleur: '#8a3a2a', stuk: 'Snijd {Biefstuk} in reepjes en bak ze twee minuten op hoog vuur.', heel: 'Bak {Biefstuk} op hoog vuur twee tot drie minuten per kant. Laat vijf minuten rusten voor je snijdt.' },
      'Hamburgers': bak('Hamburgers', 'tien', { n: 1, kort: 'hamburger', hoofd: 'rund', kleur: '#8a4a2f' }),
      'Varkenshaas': { n: 120, hoofd: 'varken', kleur: '#c98a6a', stuk: 'Snijd {Varkenshaas} in reepjes en bak ze in zes minuten gaar.', heel: 'Snijd {Varkenshaas} in dikke plakken en bak ze in acht minuten bruin en gaar.' },
      'Karbonades': bak('Karbonades', 'veertien', { n: 180, kort: 'karbonade', hoofd: 'varken', kleur: '#c98a6a', oven: 25 }),
      'Spareribs': { n: 300, hoofd: 'varken', kleur: '#8f3f22', oven: 40 },
      'Slavinken': { n: 1, kort: 'slavink', hoofd: 'gehakt', kleur: '#a55a3c', heel: 'Braad {Slavinken} in achttien minuten op laag vuur bruin en goed gaar. Keer ze regelmatig.' },
      'Chipolata': { n: 110, kort: 'chipolataworstjes', hoofd: 'varken', kleur: '#b5654a', stuk: 'Snijd {Chipolata} in stukjes en bak ze in acht minuten goed gaar.', heel: 'Bak {Chipolata} in twaalf minuten rondom bruin en goed gaar.', oven: 20 },
      'Gyros': { n: 125, hoofd: 'varken', kleur: '#a0522d', stuk: 'Bak {Gyros} in acht minuten bruin en gaar.', oven: 20 },
      'Chorizo': { n: 45, hoofd: 'varken', kleur: '#b5381f', stuk: 'Snijd {Chorizo} in plakjes en bak ze drie minuten.', oven: 15 },
      'Hamblokjes': { n: 60, kort: 'ham', hoofd: 'varken', kleur: '#e3a59a', stuk: 'Bak {Hamblokjes} drie minuten.', koud: 'Schep {Hamblokjes} erdoor.' },
      'Ontbijtspek': { n: 40, kort: 'spek', hoofd: 'varken', kleur: '#c9705a', stuk: 'Snijd {Ontbijtspek} in reepjes en bak ze knapperig.' },
      'Salami': { n: 35, hoofd: 'varken', kleur: '#b0453a' },
      'Rauwe ham': Object.assign({ n: 35, hoofd: 'varken', kleur: '#c9606a' }, over('Scheur {Rauwe ham} in stukken en verdeel ze erover.')),
      'Rosbief': Object.assign({ n: 60, hoofd: 'rund', kleur: '#b06a5a' }, over('Snijd {Rosbief} in reepjes en verdeel ze erover.')),
      'Cordon bleus': { n: 1, kort: 'cordon bleu', hoofd: 'varken', kleur: '#d9a04e', heel: 'Bak {Cordon bleus} in twaalf minuten op matig vuur goudbruin en goed gaar. Keer ze een paar keer.' },
      'Knakworst': { n: 80, hoofd: 'varken', kleur: '#c9705a', mee: 'Laat {Knakworst} uitlekken, snijd in stukjes en laat ze vijf minuten meewarmen.' },
      'Soepballetjes': { n: 75, hoofd: 'gehakt', kleur: '#a0522d', mee: 'Doe {Soepballetjes} erbij en laat ze tien minuten zacht meekoken tot ze goed gaar zijn.', stuk: 'Bak {Soepballetjes} in acht minuten rondom bruin en goed gaar.' },
      'Lamsvlees': { n: 125, kort: 'lam', hoofd: 'lam', kleur: '#9a4a3a', stuk: 'Snijd {Lamsvlees} in stukken en bak ze in acht minuten bruin en gaar.', heel: 'Bak {Lamsvlees} in acht minuten bruin en gaar. Keer halverwege.' },
      'Gerookte zalm': { n: 60, hoofd: 'vis', kleur: '#ee8f6a', bewaar: 1, laat: 'Snijd {Gerookte zalm} in reepjes en schep ze er van het vuur af door.', koud: 'Snijd {Gerookte zalm} in reepjes en verdeel ze erover.' },
      'Gerookte makreel': Object.assign({ n: 75, kort: 'makreel', hoofd: 'vis', kleur: '#c9a05a', bewaar: 1 }, over('Haal vel en graten van {Gerookte makreel} en verdeel de vis erover.')),
      'Gerookte forel': Object.assign({ n: 65, kort: 'forel', hoofd: 'vis', kleur: '#eab08c', bewaar: 1 }, over('Verdeel {Gerookte forel} in stukjes erover en let op graatjes.')),
      'Makreel uit blik': { n: 85, kort: 'makreel uit blik', hoofd: 'vis', kleur: '#c9a05a', bewaar: 1, mee: 'Laat {Makreel uit blik} uitlekken en warm de vis de laatste twee minuten mee.', koud: 'Laat {Makreel uit blik} uitlekken en schep de vis erdoor.' },
      'Zalm uit blik': { n: 85, kort: 'zalm uit blik', hoofd: 'vis', kleur: '#eaa58c', bewaar: 1, mee: 'Laat {Zalm uit blik} uitlekken en warm de vis de laatste twee minuten mee.', koud: 'Laat {Zalm uit blik} uitlekken en schep de vis erdoor.' },
      'Sardines': { n: 80, hoofd: 'vis', kleur: '#b9a58c', bewaar: 1, mee: 'Laat {Sardines} uitlekken en warm ze de laatste twee minuten mee.', koud: 'Laat {Sardines} uitlekken en schep ze erdoor.' },
      'Mosselen': { n: 100, hoofd: 'vis', kleur: '#e8a85a', bewaar: 0, mee: 'Doe {Mosselen} (gekookt, zonder schelp) erbij en warm ze twee minuten mee.' },
      'Kibbeling': { n: 150, hoofd: 'vis', kleur: '#e0a458', bewaar: 0 },
      'Lekkerbekjes': { n: 1, kort: 'lekkerbekje', hoofd: 'vis', kleur: '#e0a458', bewaar: 0 },
      'Surimi': { n: 75, hoofd: 'vis', kleur: '#f2b0a0', bewaar: 1, stuk: 'Snijd {Surimi} in stukjes en bak ze twee minuten.', koud: 'Snijd {Surimi} in stukjes en verdeel ze erover.' },
      'Vegaburgers': bak('Vegaburgers', 'acht', { n: 1, kort: 'vegaburger', hoofd: 'vega', kleur: '#8a5a35' }),
      'Vegetarische kipstukjes': { n: 90, kort: 'vegakip', hoofd: 'vega', kleur: '#e6cfa0', stuk: 'Bak {Vegetarische kipstukjes} in zes minuten bruin.', oven: 12 },
      'Vegaschnitzels': bak('Vegaschnitzels', 'acht', { n: 1, kort: 'vegaschnitzel', hoofd: 'vega', kleur: '#d2a05a', oven: 15 }),
      'Vegaworst': { n: 100, hoofd: 'vega', kleur: '#a8663c', stuk: 'Snijd {Vegaworst} in plakjes en bak ze in zes minuten bruin.', heel: 'Bak {Vegaworst} in tien minuten rondom bruin.', oven: 15 },
      'Vegaballetjes': { n: 100, hoofd: 'vega', kleur: '#8a5a35', stuk: 'Bak {Vegaballetjes} in acht minuten rondom bruin.', heel: 'Bak {Vegaballetjes} in acht minuten rondom bruin.', oven: 15 },
      'Vegaspekjes': { n: 60, hoofd: 'vega', kleur: '#b5654a', stuk: 'Bak {Vegaspekjes} in vijf minuten knapperig.' },
      'Halloumi': { n: 75, hoofd: 'kaas', kleur: '#f4e3b0', stuk: 'Snijd {Halloumi} in plakjes en bak ze in vier minuten goudbruin.', heel: 'Snijd {Halloumi} in plakken en bak ze in vier minuten goudbruin.' },
      'Burrata': Object.assign({ n: 60, hoofd: 'kaas', kleur: '#fffaf0' }, over('Scheur {Burrata} open en verdeel de kaas erover.')),
      'Mini-mozzarella': Object.assign({ n: 60, kort: 'mozzarellabolletjes', hoofd: 'kaas', kleur: '#fffaf0' }, over('Laat {Mini-mozzarella} uitlekken en verdeel de bolletjes erover.')),
      'Blauwe kaas': Object.assign({ n: 35, hoofd: 'kaas', kleur: '#dfe3d2', oven: 8 }, over('Verkruimel {Blauwe kaas} erover.')),
      'Ricotta': Object.assign({ n: 60, hoofd: 'kaas', kleur: '#fffaf0' }, over('Schep {Ricotta} er in kleine lepeltjes over.')),
      'Parmezaanse kaas': Object.assign({ n: 25, hoofd: 'kaas', kleur: '#f0d68a' }, over('Rasp {Parmezaanse kaas} erover, als dat nog niet is gedaan.')),
      'Cheddar': { n: 40, hoofd: 'kaas', kleur: '#eea53a', laat: 'Rasp {Cheddar} of snijd in dunne reepjes en verdeel erover.' },
      'Brie': { n: 45, hoofd: 'kaas', kleur: '#f7edcf', laat: 'Snijd {Brie} in stukjes en laat ze er op het laatst op smelten.', koud: 'Snijd {Brie} in stukjes en verdeel ze erover.' },
      'Camembert': { n: 45, hoofd: 'kaas', kleur: '#f7edcf', laat: 'Snijd {Camembert} in stukjes en laat ze er op het laatst op smelten.', koud: 'Snijd {Camembert} in stukjes en verdeel ze erover.' },
      'Chilibonen': { n: 150, hoofd: 'bonen', kleur: '#a3422c', mee: 'Doe {Chilibonen} met de saus erbij en laat vijf minuten meewarmen.' },
      'Witte bonen in tomatensaus': { n: 200, hoofd: 'bonen', kleur: '#d2743f', mee: 'Doe {Witte bonen in tomatensaus} erbij en laat vijf minuten meewarmen.' },
      'Kapucijners': { n: 150, hoofd: 'bonen', kleur: '#8a6b4a', mee: 'Spoel {Kapucijners} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Kapucijners} af en schep ze erdoor.' }
    },
    basis: {
      'Verse pasta': kook('Verse pasta', 125, '#f0d58a'), 'Tagliatelle': kook('Tagliatelle', 100, '#eec56b'), 'Linguine': kook('Linguine', 100, '#eec56b'), 'Farfalle': kook('Farfalle', 100, '#eec56b'), 'Rigatoni': kook('Rigatoni', 100, '#eec56b'),
      'Volkoren fusilli': kook('Volkoren fusilli', 100, '#c79a5b'), 'Volkoren macaroni': kook('Volkoren macaroni', 100, '#c79a5b'), 'Linzenpasta': kook('Linzenpasta', 85, '#c9743f'), 'Orzo': kook('Orzo', 90, '#eec56b'),
      'Parelcouscous': kook('Parelcouscous', 75, '#eacb7c'), 'Rijstnoedels': { n: 75, kleur: '#f7f2e4', doe: 'Week of kook {Rijstnoedels} zoals op de verpakking staat en giet af.' }, 'Udonnoedels': { n: 175, kleur: '#f4ecd8', doe: 'Maak {Udonnoedels} los in heet water en giet af.' },
      'Voorgekookte rijst': { n: 125, kort: 'rijst uit een zakje', kleur: '#f5efe0', doe: 'Warm {Voorgekookte rijst} op zoals op de verpakking staat.' },
      'Bloemkoolrijst': { n: 200, los: true, pan: true, kleur: '#f2ead2', doe: 'Bak {Bloemkoolrijst} vier minuten in een droge pan.' },
      'Sushirijst': { n: 80, kleur: '#fffaf0', doe: 'Spoel {Sushirijst} af, kook de rijst gaar en laat hem met een deksel op de pan tien minuten rusten.' },
      'Polenta': { n: 70, kleur: '#f0c840', doe: 'Roer {Polenta} door vier keer zoveel kokend water en laat al roerend dik worden.' },
      'Aardappelpuree': { n: 250, los: true, kleur: '#f0e2a5', doe: 'Warm {Aardappelpuree} op in een pan of de magnetron.' },
      'Rösti': { n: 150, los: true, pan: true, kleur: '#d9a04e', doe: 'Bak {Rösti} in een eigen pan goudbruin, zoals op de verpakking staat.' },
      'Aardappelschijfjes': { n: 250, los: true, pan: true, kleur: '#e2b45a', doe: 'Bak {Aardappelschijfjes} in een eigen pan goudbruin, zoals op de verpakking staat.' }
    },
    friet: {
      'Friet': oven('Friet', 225, '#eec04e', 20), 'Zoete-aardappelfriet': oven('Zoete-aardappelfriet', 200, '#e2863a', 20), 'Aardappelpartjes': oven('Aardappelpartjes', 225, '#d9a04e', 25), 'Aardappelkroketjes': oven('Aardappelkroketjes', 200, '#d9953a', 18)
    },
    rauw: {
      'Cherrytomaten': { n: 100, kleur: '#d2452f', werk: 1, doe: 'Snijd {Cherrytomaten} doormidden.' },
      'Puntpaprika': { n: 0.5, kleur: '#cf4f2c', werk: 1, doe: 'Snijd {Puntpaprika} in ringen.' },
      'Radijs': { n: 60, kleur: '#d2456a', werk: 1, doe: 'Was {Radijs} en snijd in plakjes.' },
      'Rucola': { n: 25, kleur: '#5f8f45', werk: 0, doe: 'Was {Rucola}.' },
      'Veldsla': { n: 30, kleur: '#5f8f45', werk: 0, doe: 'Was {Veldsla}.' },
      'Gemengde sla': { n: 40, kleur: '#93b85c', werk: 0, doe: 'Was {Gemengde sla}, als dat nog niet is gedaan.' },
      'Kropsla': { n: 50, kleur: '#a9cf6e', werk: 0, doe: 'Was {Kropsla} en scheur de blaadjes klein.' },
      'Augurken': { n: 30, kort: 'augurk', kleur: '#8fa84a', werk: 1, doe: 'Snijd {Augurken} in plakjes.' },
      'Bleekselderij': { n: 75, kleur: '#b9cf85', werk: 1, doe: 'Snijd {Bleekselderij} in staafjes.' },
      'Koolrabi': { n: 80, kleur: '#d5e0a5', werk: 1, doe: 'Schil {Koolrabi} en snijd in dunne staafjes.' },
      'Geroosterde paprika': { n: 50, kleur: '#c8452f', werk: 1, doe: 'Laat {Geroosterde paprika} uitlekken en snijd in reepjes.' },
      'Zongedroogde tomaten': { n: 25, kleur: '#a3322c', werk: 1, doe: 'Laat {Zongedroogde tomaten} uitlekken en snijd ze in reepjes.' }
    },
    beleg: {
      'Jonge kaas': plak('Jonge kaas', 'jonge kaas', 'kaas', '#f7dc8a', 45), 'Oude kaas': plak('Oude kaas', 'oude kaas', 'kaas', '#e2a83a', 40), 'Komijnekaas': plak('Komijnekaas', 'komijnekaas', 'kaas', '#e8c25e', 45),
      'Emmentaler': plak('Emmentaler', 'Emmentaler', 'kaas', '#f3d98a', 45), 'Cheddar': plak('Cheddar', 'cheddar', 'kaas', '#eea53a', 40), 'Brie': plak('Brie', 'brie', 'kaas', '#f7edcf', 45), 'Camembert': plak('Camembert', 'camembert', 'kaas', '#f7edcf', 45),
      'Blauwe kaas': { n: 35, hoofd: 'kaas', kleur: '#dfe3d2', doe: 'Verkruimel {Blauwe kaas} over <drager>.' }, 'Smeerkaas': smeer('Smeerkaas', 'smeerkaas', 'kaas', '#f7e3a5', 35), 'Kruidenroomkaas': smeer('Kruidenroomkaas', 'kruidenroomkaas', 'kaas', '#eef0dc', 35),
      'Ricotta': smeer('Ricotta', 'ricotta', 'kaas', '#fffaf0', 60), 'Salami': plak('Salami', 'salami', 'varken', '#b0453a', 40), 'Rauwe ham': plak('Rauwe ham', 'rauwe ham', 'varken', '#c9606a', 40), 'Rosbief': plak('Rosbief', 'rosbief', 'rund', '#b06a5a', 50),
      'Rookvlees': plak('Rookvlees', 'rookvlees', 'rund', '#8a3a35', 35), 'Filet americain': smeer('Filet americain', 'filet americain', 'rund', '#c8553f', 50), 'Gerookte zalm': plak('Gerookte zalm', 'gerookte zalm', 'vis', '#ee8f6a', 50),
      'Gerookte makreel': { n: 60, kort: 'makreel', hoofd: 'vis', kleur: '#c9a05a', doe: 'Haal vel en graten van {Gerookte makreel} en verdeel de vis over <drager>.' }, 'Gerookte forel': { n: 60, kort: 'forel', hoofd: 'vis', kleur: '#eab08c', doe: 'Verdeel {Gerookte forel} over <drager> en let op graatjes.' },
      'Haring': { n: 80, hoofd: 'vis', kleur: '#a8a8a0', doe: 'Snijd {Haring} in stukjes en verdeel ze over <drager>.' },
      'Makreel uit blik': { n: 75, kort: 'makreel uit blik', hoofd: 'vis', kleur: '#c9a05a', doe: 'Laat {Makreel uit blik} uitlekken en verdeel de vis over <drager>.' }, 'Zalm uit blik': { n: 75, kort: 'zalm uit blik', hoofd: 'vis', kleur: '#eaa58c', doe: 'Laat {Zalm uit blik} uitlekken en verdeel de vis over <drager>.' },
      'Sardines': { n: 70, hoofd: 'vis', kleur: '#b9a58c', doe: 'Laat {Sardines} uitlekken en verdeel ze over <drager>.' }, 'Appelstroop': smeer('Appelstroop', 'appelstroop', 'jam', '#5a2f1f', 25)
    },
    brood: {
      'Stokbrood': { n: 125, lid: 'het stokbrood', kleur: '#dfae66', doe: 'Snijd {Stokbrood} open.' }, 'Ciabatta': { n: 125, lid: 'de ciabatta', kleur: '#e8c68a', doe: 'Snijd {Ciabatta} open.' }, 'Turks brood': { n: 125, lid: 'het brood', kleur: '#dfae66', doe: 'Snijd {Turks brood} open.' },
      'Afbakbroodjes': { n: 2, kort: 'een warm broodje', lid: 'de broodjes', kleur: '#dfae66', spul: 'oven', duurt: 18, doe: 'Bak {Afbakbroodjes} af in de oven, zoals op de verpakking staat, en snijd ze open.' }, 'Wit brood': { n: 3, lid: 'het brood', kleur: '#f2dfb4', doe: 'Rooster {Wit brood}, als je dat lekker vindt.' },
      'Roggebrood': { n: 100, lid: 'het roggebrood', kleur: '#5a3a26', doe: 'Leg {Roggebrood} klaar.' }, 'Beschuit': { n: 4, lid: 'de beschuiten', kleur: '#e2b45a', doe: 'Leg {Beschuit} klaar.' }, 'Rijstwafels': { n: 5, lid: 'de rijstwafels', kleur: '#f2ead2', doe: 'Leg {Rijstwafels} klaar.' },
      'Naanbrood': { n: 1, kort: 'naan', lid: 'het naanbrood', kleur: '#eacb95', doe: 'Verwarm {Naanbrood} kort in een droge pan of de oven.' }, 'Brood': { n: 3, lid: 'het brood', kleur: '#c98f4e', doe: 'Leg {Brood} klaar.' }
    },
    fruit: {
      'Aardbeien': { n: 125, kleur: '#d2353f', werk: 1, doe: 'Was {Aardbeien} en snijd ze doormidden.' }, 'Blauwe bessen': { n: 75, kleur: '#3f4a7d', werk: 0, doe: 'Was {Blauwe bessen}.' }, 'Frambozen': { n: 75, kleur: '#d2456a', werk: 0, doe: 'Was {Frambozen} voorzichtig.' }, 'Bramen': { n: 75, kleur: '#3b2340', werk: 0, doe: 'Was {Bramen}.' },
      'Mango’s': { n: 0.5, kort: 'mango', kleur: '#f0a53a', werk: 1, doe: 'Schil {Mango’s} en snijd in blokjes.' }, 'Ananas': { n: 125, kleur: '#f2d04e', werk: 1, doe: 'Snijd {Ananas} in stukjes.' }, 'Meloen': { n: 150, kleur: '#f2b56a', werk: 1, doe: 'Snijd {Meloen} in stukjes.' },
      'Granaatappels': { n: 0.5, kort: 'granaatappel', kleur: '#b0304a', werk: 1, doe: 'Haal de pitjes uit {Granaatappels}.' }, 'Grapefruits': { n: 0.5, kort: 'grapefruit', kleur: '#ee7a5a', werk: 1, doe: 'Pel {Grapefruits} en snijd in stukjes.' }, 'Kaki’s': { n: 1, kort: 'kaki', kleur: '#ee8a2a', werk: 1, doe: 'Snijd {Kaki’s} in partjes.' },
      'Perziken uit blik': { n: 125, kort: 'perzik', kleur: '#f0b04e', werk: 0, doe: 'Laat {Perziken uit blik} uitlekken en snijd in stukjes.' }, 'Ananas uit blik': { n: 100, kort: 'ananas uit blik', kleur: '#f2d04e', werk: 0, doe: 'Laat {Ananas uit blik} uitlekken.' }, 'Appelmoes': { n: 100, kleur: '#ecd58c', werk: 0, doe: 'Schep {Appelmoes} in een bakje.' }
    },
    zuivel: {
      'Volle yoghurt': { n: 200, kort: 'volle yoghurt', hoofd: 'yoghurt', kleur: '#fbf4e0' }, 'Magere yoghurt': { n: 200, kort: 'magere yoghurt', hoofd: 'yoghurt', kleur: '#f7f0dd' }, 'Volle kwark': { n: 175, kort: 'volle kwark', hoofd: 'kwark', kleur: '#fffaf0' }, 'Halfvolle kwark': { n: 200, kort: 'halfvolle kwark', hoofd: 'kwark', kleur: '#fbf8ef' }
    },
    graan: { 'Granola': { n: 45, kleur: '#b9773c' }, 'Cornflakes': { n: 35, kleur: '#eec04e' } },
    drank: {
      'Halfvolle melk': { n: 250, kort: 'melk', kleur: '#fbf8ef' }, 'Volle melk': { n: 250, kleur: '#fbf4e0' }, 'Magere melk': { n: 250, kleur: '#fbf8ef' }, 'Haverdrink': { n: 250, kleur: '#efe0c4' }, 'Sojadrink': { n: 250, kleur: '#f4ecd8' }, 'Amandeldrink': { n: 250, kleur: '#f7f0e4' }
    },
    noot: {
      'Walnoten': { n: 15, kleur: '#a0703f' }, 'Amandelen': { n: 15, kleur: '#b9773c' }, 'Hazelnoten': { n: 15, kleur: '#a0622f' }, 'Cashewnoten': { n: 15, kort: 'cashews', kleur: '#ead0a0' }, 'Pinda’s': { n: 20, kleur: '#d2a05a' }, 'Ongezouten notenmix': { n: 15, kort: 'noten', kleur: '#a0703f' },
      'Pompoenpitten': { n: 15, kleur: '#6f8f4a' }, 'Zonnebloempitten': { n: 15, kleur: '#b9ae9a' }, 'Pijnboompitten': { n: 10, kleur: '#efdcae' }, 'Sesamzaad': { n: 5, kort: 'sesam', kleur: '#f4e7c4' }, 'Chiazaad': { n: 10, kleur: '#4a4540' }, 'Lijnzaad': { n: 10, kleur: '#8a5a35' }, 'Geraspte kokos': { n: 10, kort: 'kokos', kleur: '#fffdf6' },
      'Rozijnen': { n: 20, kleur: '#5a3524' }, 'Dadels': { n: 25, kleur: '#6a3a22' }, 'Gedroogde abrikozen': { n: 25, kort: 'abrikozen', kleur: '#e2863a' }, 'Gedroogde cranberry’s': { n: 15, kort: 'cranberry’s', kleur: '#a3223a' }
    },
    saus: {
      'Woksaus': { n: 40, kleur: '#6a3a22' }, 'Teriyakisaus': { n: 35, kleur: '#4a2a1c' }, 'Oestersaus': { n: 25, kleur: '#3a241c' }, 'Hoisinsaus': { n: 30, kleur: '#4a2320' }, 'Zoete chilisaus': { n: 35, kleur: '#d2452f' }
    },
    dip: {
      'Mayonaise': { n: 20, kleur: '#f7e9b4' }, 'Tomatenketchup': { n: 25, kort: 'ketchup', kleur: '#c8352f' }, 'Barbecuesaus': { n: 25, kleur: '#6a2a1c' }, 'Knoflooksaus': { n: 25, kleur: '#f4ecd0' }, 'Mosterd': { n: 10, kleur: '#d2a02a' }, 'Zoete chilisaus': { n: 25, kleur: '#d2452f' }
    },
    scherp: {
      'Sriracha': { n: 5, kleur: '#c8352f' }, 'Sambal': { n: 5, kleur: '#b0301f' }, 'Jalapeños': { n: 15, kleur: '#7fa650' }, 'Verse pepers': { n: 0.5, kort: 'verse peper', kleur: '#c8352f' }, 'Chilivlokken': { n: 1, kleur: '#b0301f' }, 'Gochujang': { n: 15, kleur: '#a3221c' }, 'Harissa': { n: 10, kleur: '#a3322c' }
    },
    kaas: {
      'Geraspte kaas': { n: 40, kort: 'kaas', kleur: '#f0c75e' }, 'Geraspte mozzarella': { n: 60, kort: 'mozzarella', kleur: '#fbf0d0' }, 'Cheddar': { n: 40, kleur: '#eea53a' }, 'Emmentaler': { n: 40, kleur: '#f3d98a' }, 'Oude kaas': { n: 35, kleur: '#e2a83a' }, 'Jonge kaas': { n: 45, kleur: '#f7dc8a' }, 'Parmezaanse kaas': { n: 25, kleur: '#f0d68a' }
    }
  };

  // ---------- Extra keuzes bij gerechten die er al waren ----------
  const PASTA = ['Tagliatelle', 'Linguine', 'Farfalle', 'Rigatoni', 'Verse pasta', 'Volkoren fusilli', 'Volkoren macaroni', 'Linzenpasta'];
  const WOKGROEN = ['Peultjes', 'Sugarsnaps', 'Bimi', 'Taugé', 'Paddenstoelen', 'Haricots verts', 'Edamame', 'Nasigroente'];
  const WOKVLEES = ['Kipreepjes', 'Kalkoenfilet', 'Runderreepjes', 'Biefstuk', 'Varkenshaas', 'Vegetarische kipstukjes'];
  const KIES = {
    roerbak: { groente: WOKGROEN, eiwit: WOKVLEES, basis: ['Voorgekookte rijst', 'Rijstnoedels', 'Udonnoedels', 'Bloemkoolrijst'] },
    satesaus: { groente: ['Haricots verts', 'Sugarsnaps', 'Taugé', 'Bimi'], eiwit: ['Kipreepjes', 'Kalkoenfilet', 'Varkenshaas', 'Vegetarische kipstukjes'], basis: ['Voorgekookte rijst', 'Udonnoedels'] },
    nasi: { groente: ['Nasigroente', 'Taugé'], eiwit: ['Kipreepjes', 'Hamblokjes', 'Kalkoenfilet', 'Varkenshaas', 'Vegetarische kipstukjes'], basis: ['Voorgekookte rijst', 'Bloemkoolrijst'] },
    bami: { groente: ['Nasigroente', 'Taugé', 'Sugarsnaps'], eiwit: ['Kipreepjes', 'Hamblokjes', 'Kalkoenfilet', 'Varkenshaas', 'Vegetarische kipstukjes'], basis: ['Udonnoedels', 'Rijstnoedels'] },
    'pasta-tomaat': { groente: ['Italiaanse groente', 'Puntpaprika', 'Bleekselderij', 'Venkel', 'Paddenstoelen'], eiwit: ['Chorizo', 'Chipolata', 'Soepballetjes', 'Vegaballetjes', 'Vegaworst', 'Sardines', 'Makreel uit blik', 'Burrata', 'Ricotta', 'Parmezaanse kaas'], basis: PASTA },
    'pasta-room': { groente: ['Paddenstoelen', 'Groene asperges', 'Venkel', 'Sugarsnaps', 'Haricots verts', 'Bimi', 'Tuinbonen'], eiwit: ['Kipreepjes', 'Hamblokjes', 'Ontbijtspek', 'Vegaspekjes', 'Vegetarische kipstukjes', 'Kalkoenfilet', 'Varkenshaas', 'Zalm uit blik'], basis: PASTA },
    'pasta-pesto': { groente: ['Cherrytomaten', 'Haricots verts', 'Groene asperges', 'Bimi', 'Artisjokharten', 'Geroosterde paprika', 'Tuinbonen'], eiwit: ['Kipreepjes', 'Burrata', 'Mini-mozzarella', 'Rauwe ham', 'Parmezaanse kaas', 'Ricotta', 'Gerookte zalm', 'Vegetarische kipstukjes'], basis: PASTA },
    macaronischotel: { groente: ['Italiaanse groente', 'Puntpaprika', 'Bleekselderij'], eiwit: ['Hamblokjes', 'Chipolata', 'Vegaballetjes', 'Kipreepjes'], basis: ['Volkoren fusilli', 'Volkoren macaroni', 'Rigatoni', 'Farfalle'] },
    lasagne: { groente: ['Italiaanse groente', 'Paddenstoelen', 'Venkel', 'Puntpaprika'], eiwit: ['Chipolata'] },
    agv: {
      groente: ['Haricots verts', 'Tuinbonen', 'Spinazie à la crème', 'Doperwten en wortels', 'Koolrabi', 'Pastinaak', 'Knolselderij', 'Venkel', 'Peultjes', 'Bimi', 'Groene asperges'],
      eiwit: ['Biefstuk', 'Varkenshaas', 'Karbonades', 'Slavinken', 'Kipschnitzels', 'Kalkoenfilet', 'Hamburgers', 'Chipolata', 'Cordon bleus', 'Lamsvlees', 'Vegaburgers', 'Vegaschnitzels', 'Vegaworst', 'Vegaballetjes', 'Kipburgers'],
      basis: ['Aardappelpuree', 'Rösti', 'Aardappelschijfjes']
    },
    stamppot: { groente: ['Knolselderij', 'Pastinaak', 'Koolrabi', 'Bleekselderij'], eiwit: ['Vegaworst', 'Vegaspekjes', 'Hamblokjes', 'Ontbijtspek', 'Chipolata', 'Kapucijners', 'Knakworst'] },
    ovenplaat: { groente: ['Knolselderij', 'Pastinaak', 'Venkel', 'Koolrabi', 'Puntpaprika', 'Italiaanse groente', 'Groene asperges', 'Bimi', 'Haricots verts', 'Cherrytomaten'], eiwit: ['Kalkoenfilet', 'Karbonades', 'Chipolata', 'Kipvleugels', 'Kipreepjes', 'Kipshoarma', 'Gyros', 'Chorizo', 'Spareribs', 'Vegaworst', 'Vegaballetjes', 'Blauwe kaas'] },
    curry: { groente: ['Peultjes', 'Sugarsnaps', 'Haricots verts', 'Bimi', 'Edamame', 'Knolselderij'], eiwit: ['Kipreepjes', 'Kalkoenfilet', 'Vegetarische kipstukjes', 'Runderreepjes', 'Halloumi'], basis: ['Voorgekookte rijst', 'Bloemkoolrijst'] },
    kerrie: { groente: ['Haricots verts', 'Bleekselderij', 'Peultjes', 'Nasigroente'], eiwit: ['Kipreepjes', 'Kalkoenfilet', 'Hamblokjes', 'Vegetarische kipstukjes'], basis: ['Voorgekookte rijst', 'Bloemkoolrijst'] },
    chili: { groente: ['Puntpaprika', 'Bleekselderij'], eiwit: ['Chorizo', 'Cheddar', 'Runderreepjes'], basis: ['Voorgekookte rijst'] },
    wraps: { groente: ['Puntpaprika', 'Cherrytomaten'], eiwit: ['Kipreepjes', 'Kipshoarma', 'Runderreepjes', 'Cheddar', 'Vegetarische kipstukjes', 'Halloumi'] },
    pita: { groente: ['Cherrytomaten', 'Puntpaprika'], eiwit: ['Gyros', 'Kipshoarma', 'Kipreepjes', 'Lamsvlees', 'Halloumi', 'Vegetarische kipstukjes'] },
    graanschotel: { groente: ['Venkel', 'Puntpaprika', 'Geroosterde paprika', 'Italiaanse groente', 'Cherrytomaten', 'Tuinbonen'], eiwit: ['Halloumi', 'Lamsvlees', 'Kipshoarma', 'Gyros', 'Kipreepjes', 'Kalkoenfilet'], basis: ['Parelcouscous', 'Orzo', 'Bloemkoolrijst'] },
    maaltijdsoep: { groente: ['Soepgroente', 'Knolselderij', 'Pastinaak', 'Venkel', 'Bleekselderij', 'Paddenstoelen'], eiwit: ['Soepballetjes', 'Knakworst', 'Kipreepjes', 'Vegaballetjes', 'Kapucijners', 'Vegaworst', 'Cheddar'] },
    boerenomelet: { groente: ['Cherrytomaten', 'Paddenstoelen', 'Puntpaprika', 'Groene asperges'], eiwit: ['Hamblokjes', 'Chorizo', 'Ontbijtspek', 'Brie', 'Vegaspekjes', 'Cheddar'] },
    gnocchi: { groente: ['Paddenstoelen', 'Cherrytomaten', 'Groene asperges', 'Bimi', 'Artisjokharten'], eiwit: ['Blauwe kaas', 'Kipreepjes', 'Hamblokjes', 'Vegaspekjes', 'Parmezaanse kaas', 'Burrata'] },
    'vis-oven': { groente: ['Venkel', 'Cherrytomaten', 'Groene asperges'], basis: ['Aardappelpuree', 'Orzo'] },
    aardappelschotel: { groente: ['Knolselderij', 'Pastinaak', 'Haricots verts', 'Paddenstoelen'], eiwit: ['Hamblokjes', 'Kipreepjes', 'Vegaspekjes', 'Vegaballetjes'] },
    burritokom: { groente: ['Cherrytomaten', 'Puntpaprika'], eiwit: ['Kipreepjes', 'Runderreepjes', 'Vegetarische kipstukjes', 'Cheddar'], basis: ['Voorgekookte rijst', 'Bloemkoolrijst'] },
    wrappizza: { groente: ['Cherrytomaten', 'Paddenstoelen', 'Artisjokharten', 'Geroosterde paprika'], eiwit: ['Salami', 'Chorizo', 'Rauwe ham', 'Blauwe kaas'] },
    maaltijdsalade: { groente: ['Cherrytomaten', 'Haricots verts'], eiwit: ['Gerookte zalm', 'Gerookte makreel', 'Gerookte forel', 'Zalm uit blik', 'Makreel uit blik', 'Rosbief', 'Rauwe ham', 'Mini-mozzarella', 'Burrata', 'Blauwe kaas', 'Surimi', 'Kapucijners'], basis: ['Farfalle', 'Volkoren fusilli', 'Parelcouscous', 'Orzo'] },
    pannenkoek: { groente: ['Paddenstoelen', 'Puntpaprika'], eiwit: ['Hamblokjes', 'Ontbijtspek', 'Brie', 'Cheddar', 'Vegaspekjes'] },
    boterham: { beleg: ['Jonge kaas', 'Oude kaas', 'Komijnekaas', 'Emmentaler', 'Smeerkaas', 'Kruidenroomkaas', 'Brie', 'Camembert', 'Salami', 'Rauwe ham', 'Rosbief', 'Rookvlees', 'Filet americain', 'Gerookte zalm', 'Gerookte makreel', 'Makreel uit blik', 'Sardines'], rauw: ['Cherrytomaten', 'Radijs', 'Rucola', 'Veldsla', 'Gemengde sla', 'Kropsla', 'Augurken', 'Puntpaprika', 'Koolrabi'] },
    lunchwrap: { beleg: ['Gerookte zalm', 'Kruidenroomkaas', 'Rosbief', 'Rauwe ham', 'Brie', 'Zalm uit blik'], rauw: ['Rucola', 'Veldsla', 'Gemengde sla', 'Kropsla', 'Puntpaprika', 'Geroosterde paprika', 'Zongedroogde tomaten'] },
    lunchcrackers: { beleg: ['Kruidenroomkaas', 'Smeerkaas', 'Jonge kaas', 'Oude kaas', 'Brie', 'Gerookte zalm', 'Gerookte forel', 'Rookvlees'], rauw: ['Cherrytomaten', 'Radijs', 'Bleekselderij', 'Koolrabi'] },
    lunchsoep: { groente: ['Soepgroente', 'Knolselderij', 'Paddenstoelen', 'Pastinaak', 'Venkel'], eiwit: ['Soepballetjes', 'Knakworst', 'Vegaspekjes', 'Vegaballetjes'] },
    graansalade: { rauw: ['Cherrytomaten', 'Rucola', 'Veldsla', 'Radijs', 'Puntpaprika', 'Zongedroogde tomaten', 'Geroosterde paprika'], eiwit: ['Mini-mozzarella', 'Gerookte forel', 'Makreel uit blik', 'Zalm uit blik', 'Hamblokjes', 'Surimi', 'Blauwe kaas'], basis: ['Parelcouscous', 'Orzo', 'Farfalle', 'Volkoren fusilli'] },
    bonenlunch: { bonen: ['Kapucijners'], rauw: ['Cherrytomaten', 'Puntpaprika', 'Radijs', 'Bleekselderij', 'Rucola'], eiwit: ['Mini-mozzarella', 'Makreel uit blik', 'Sardines', 'Hamblokjes'] },
    'tosti-mix': { beleg: ['Salami', 'Rauwe ham', 'Brie', 'Rookvlees'], rauw: ['Cherrytomaten', 'Rucola', 'Augurken', 'Radijs'] },
    omelet: { groente: ['Cherrytomaten', 'Paddenstoelen', 'Puntpaprika', 'Groene asperges'] },
    pap: { fruit: ['Blauwe bessen', 'Frambozen', 'Bramen', 'Aardbeien', 'Perziken uit blik', 'Appelmoes', 'Mango’s'] },
    zuivelkom: { zuivel: ['Volle yoghurt', 'Magere yoghurt', 'Volle kwark', 'Halfvolle kwark'], graan: ['Granola', 'Cornflakes'], fruit: ['Aardbeien', 'Blauwe bessen', 'Frambozen', 'Bramen', 'Mango’s', 'Ananas', 'Meloen', 'Granaatappels', 'Grapefruits', 'Kaki’s', 'Perziken uit blik', 'Ananas uit blik', 'Appelmoes'] },
    nachtpap: { zuivel: ['Volle yoghurt', 'Magere yoghurt', 'Volle kwark', 'Halfvolle kwark'], fruit: ['Aardbeien', 'Blauwe bessen', 'Frambozen', 'Bramen', 'Mango’s', 'Ananas uit blik', 'Perziken uit blik', 'Appelmoes'] },
    broodfruit: { beleg: ['Appelstroop', 'Jonge kaas', 'Smeerkaas', 'Komijnekaas', 'Ricotta'], fruit: ['Aardbeien', 'Meloen', 'Kaki’s', 'Grapefruits'] },
    crackerontbijt: { beleg: ['Jonge kaas', 'Smeerkaas', 'Ricotta'], fruit: ['Aardbeien', 'Blauwe bessen', 'Meloen'] },
    roerei: { rauw: ['Cherrytomaten', 'Rucola', 'Veldsla', 'Puntpaprika', 'Radijs'] }
  };
  // Dit past niet bij elkaar.
  const NIET = {
    agv: { 'Spinazie à la crème': ['Vegaburgers', 'Hamburgers', 'Kipburgers'], 'Rode bieten': ['Kipburgers', 'Vegaburgers', 'Hamburgers'] },
    boterham: { Augurken: ['Pindakaas', 'Avocado’s', 'Eieren'], Radijs: ['Pindakaas'], Rucola: ['Pindakaas'], Veldsla: ['Pindakaas'], 'Gemengde sla': ['Pindakaas'], Kropsla: ['Pindakaas'], Cherrytomaten: ['Pindakaas'], Puntpaprika: ['Pindakaas'], Koolrabi: ['Pindakaas', 'Gerookte zalm'] },
    broodfruit: { Grapefruits: ['Pindakaas', 'Jonge kaas', 'Smeerkaas'] },
    crackerontbijt: { 'Blauwe bessen': ['Jonge kaas', 'Smeerkaas', 'Belegen kaas'], Aardbeien: ['Jonge kaas', 'Smeerkaas', 'Belegen kaas'] },
    zuivelkom: { Appelmoes: ['Cornflakes'] }
  };
  // Waar het gerecht nog meer onder valt, voor "Wat vind ik lekker?"
  const OOK = {
    roerbak: ['roerbak'], satesaus: ['roerbak', 'noedels', 'sate'], nasi: ['nasi'], bami: ['nasi', 'noedels'], lasagne: ['lasagne'], stamppot: ['stamppot'], pita: ['shoarma'], burritokom: ['kom', 'taco'], wrappizza: ['pizza'], pannenkoek: ['pannenkoek'],
    boerenomelet: ['ei'], omelet: ['ei'], roerei: ['ei'], 'tosti-mix': ['tosti']
  };

  // ---------- Nieuwe gerechten ----------
  const PAN2 = [['kookpan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]];
  const HAP2 = [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]];
  const HAP = [['hapjespan', 1], ['mes', 1], ['snijplank', 1]];
  const KOEK = [['koekenpan', 1], ['mes', 1], ['snijplank', 1]];
  const MES = [['mes', 1], ['snijplank', 1]];
  const GROOT = [['grote-pan', 1], ['mes', 1], ['snijplank', 1]];
  const WOK2 = [['kookpan', 1], ['wok', 1], ['mes', 1], ['snijplank', 1]];
  const PLAAT = [['oven', 1], ['bakplaat', 1], ['mes', 1], ['snijplank', 1]];
  const SCHAAL = [['oven', 1], ['ovenschaal', 1]];
  const met = function (lijst) { return lijst.concat([['vergiet', 1]]); };
  const RIJST = ['Rijst', 'Zilvervliesrijst', 'Voorgekookte rijst'];
  const SLA = ['IJsbergsla', 'Gemengde sla', 'Kropsla', 'Rucola', 'Veldsla', 'Tomaten', 'Cherrytomaten', 'Komkommer', 'Radijs'];

  const SJABLONEN = [
    // ---------- Avondeten ----------
    {
      id: 'woksaus', naam: 'Wok met <groente>, <eiwit> en <saus>', keuken: 'oost-aziatisch', gerecht: 'roerbak', ook: ['rijst', 'noedels'], bereiding: 'wokken', smaken: ['hartig', 'zoet'],
      kies: { groente: ['Wokgroente', 'Broccoli', 'Paksoi', 'Chinese kool', 'Spitskool', 'Paprika', 'Sperziebonen'].concat(WOKGROEN), eiwit: ['Kipfilet', 'Kipdijfilet', 'Garnalen', 'Tofu', 'Varkensfilet'].concat(WOKVLEES), saus: ['Woksaus', 'Teriyakisaus', 'Oestersaus', 'Hoisinsaus', 'Zoete chilisaus'], basis: ['Mie', 'Noedels', 'Udonnoedels', 'Rijstnoedels'].concat(RIJST) },
      vast: [['Bosui', 25, 'g'], ['Verse gember', 5, 'g'], ['Zonnebloemolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Bosui} in ringen en hak {Verse gember} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een wok. <eiwit.stuk>', 'Roerbak de gember en de groente <groente.bak> minuten mee.', 'Doe {SAUS} erbij, schep de <basis> erdoor en strooi de bosui erover.'],
      tijd: [15, 20], techniek: 1, pitten: 2, spullen: met(WOK2), extra: ['spatel'], mee: true, koud: false, bewaren: 1, vorm: 'kom', strooi: '#6f9a57'
    },
    {
      id: 'thaise-curry', naam: 'Thaise curry met <groente>, <eiwit> en <basis>', keuken: 'oost-aziatisch', gerecht: 'curry', ook: ['rijst'], bereiding: 'stoven', smaken: ['pittig', 'romig', 'fris'], pit: 2,
      kies: { groente: ['Sperziebonen', 'Paprika', 'Aubergine', 'Broccoli', 'Peultjes', 'Sugarsnaps', 'Haricots verts', 'Bimi', 'Paksoi'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Garnalen', 'Tofu', 'Runderreepjes', 'Kipreepjes', 'Biefstuk', 'Vegetarische kipstukjes'], basis: RIJST.concat(['Rijstnoedels']) },
      vast: [['Kokosmelk', 125, 'ml'], ['Currypasta', 25, 'g'], ['Vissaus', 5, 'ml'], ['Limoenen', 0.5, 'stuks'], ['Verse koriander', 5, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak {Currypasta} een minuut mee.', 'Doe {Kokosmelk}, {Vissaus} en de groente erbij en laat <groente.sudder> minuten zacht koken.', 'Knijp {Limoenen} erboven uit. Hak {Verse koriander} en strooi die erover.'],
      tijd: [15, 25], techniek: 1, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'kom', vulling: '#c9d08a', strooi: '#4f7d3a'
    },
    {
      id: 'indiase-currysaus', naam: 'Indiase curry met <groente>, <eiwit> en <basis>', keuken: 'indiaas', gerecht: 'curry', bereiding: 'stoven', smaken: ['kruidig', 'romig'], pit: 1,
      kies: { groente: ['Verse spinazie', 'Spinazie', 'Bloemkool', 'Doperwten', 'Sperziebonen', 'Paprika', 'Courgette', 'Haricots verts'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kikkererwten', 'Kipreepjes', 'Lamsvlees', 'Halloumi', 'Tofu', 'Vegetarische kipstukjes'], basis: ['Rijst', 'Naanbrood', 'Zilvervliesrijst', 'Voorgekookte rijst', 'Bloemkoolrijst'] },
      vast: [['Indiase currysaus', 150, 'g'], ['Uien', 50, 'g'], ['Mangochutney', 15, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak de ui twee minuten mee.', 'Doe {Indiase currysaus} en de groente erbij en laat <groente.sudder> minuten zacht koken. <eiwit.mee>', 'Eet er {Mangochutney} bij.'],
      tijd: [12, 24], techniek: 0, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#d9803a', strooi: '#fffaf0'
    },
    {
      id: 'dal', naam: 'Dal van rode linzen met <groente> en <basis>', keuken: 'indiaas', gerecht: 'curry', bereiding: 'stoven', smaken: ['kruidig', 'romig'], pit: 1, hoofd: 'linzen',
      kies: { groente: ['Verse spinazie', 'Spinazie', 'Bloemkool', 'Wortels', 'Pompoen', 'Cherrytomaten'], basis: ['Naanbrood', 'Rijst', 'Zilvervliesrijst', 'Voorgekookte rijst'] },
      vast: [['Rode linzen', 75, 'g'], ['Kokosmelk', 100, 'ml'], ['Uien', 50, 'g'], ['Verse gember', 5, 'g'], ['Kurkuma', 2, 'g'], ['Komijn', 2, 'g'], ['Garam masala', 2, 'g'], ['Groentebouillon', 0.5, 'stuks', 'heel'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Snijd {Uien} en {Verse gember} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. Bak de ui, de gember, {Kurkuma} en {Komijn} drie minuten.', 'Doe {Rode linzen}, {Groentebouillon}, {Kokosmelk} en 200 ml water per persoon erbij en laat een kwartier zacht koken. Doe de groente er de laatste <groente.kook> minuten bij.', '<basis.doe>', 'Roer {Garam masala} door de dal.'],
      tijd: [13, 28], techniek: 1, pitten: 2, spullen: HAP2, extra: ['lepel'], mee: true, koud: false, bewaren: 3, vorm: 'kom', vulling: '#e2963a', strooi: '#6f9a57', hoofdkleur: '#d9803a'
    },
    {
      id: 'roti', naam: 'Roti met <groente> en <eiwit>', keuken: 'indiaas', gerecht: 'curry', ook: ['wrap', 'aardappel'], bereiding: 'stoven', smaken: ['kruidig', 'hartig'], pit: 1,
      kies: { groente: ['Sperziebonen', 'Snijbonen', 'Haricots verts', 'Bloemkool'], eiwit: ['Kipdijfilet', 'Kipfilet', 'Eieren', 'Kikkererwten', 'Kipreepjes', 'Vegetarische kipstukjes'] },
      vast: [['Rotivellen', 1, 'stuks', 'heel'], ['Aardappelen', 200, 'g'], ['Uien', 50, 'g'], ['Kerriepoeder', 5, 'g'], ['Komijn', 1, 'g'], ['Kippenbouillon', 0.5, 'stuks', 'heel'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Schil {Aardappelen} en snijd ze in stukken. Snijd {Uien} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak de ui, {Kerriepoeder} en {Komijn} twee minuten mee.', 'Doe de aardappel, de groente, {Kippenbouillon} en 200 ml water per persoon erbij en laat twintig minuten zacht koken met een deksel op de pan. <eiwit.mee>', 'Verwarm {Rotivellen} kort in een droge koekenpan en eet alles samen.'],
      tijd: [18, 40], techniek: 1, pitten: 2, spullen: HAP.concat([['koekenpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#e2b45a', strooi: '#5f8f45'
    },
    {
      id: 'pokebowl', naam: 'Pokébowl met <eiwit>, <groente> en <fruit>', keuken: 'oost-aziatisch', gerecht: 'kom', ook: ['rijst', 'salade'], bereiding: 'koud', smaken: ['fris', 'zoet'],
      kies: { groente: ['Edamame', 'Komkommer', 'Wortels', 'Sugarsnaps'], eiwit: ['Gerookte zalm', 'Tonijn', 'Surimi', 'Zalm uit blik', 'Gerookte makreel', 'Gerookte forel'], fruit: ['Mango’s', 'Ananas', 'Ananas uit blik'], basis: ['Sushirijst', 'Rijst', 'Zilvervliesrijst', 'Voorgekookte rijst'] }, maat: { groente: 0.75, fruit: 0.8 },
      vast: [['Avocado’s', 0.5, 'stuks'], ['Rijstazijn', 10, 'ml'], ['Sojasaus', 10, 'ml'], ['Mayonaise', 10, 'ml'], ['Sesamzaad', 5, 'g']],
      stappen: ['<basis.doe> Roer {Rijstazijn} erdoor en laat afkoelen.', '<groente.snij> <kookkort> <fruit.doe> Snijd {Avocado’s} in plakjes.', 'Verdeel de rijst over kommen en leg alles erop. <eiwit.koud>', 'Schep er {Sojasaus} en {Mayonaise} over en strooi er {Sesamzaad} op.'],
      tijd: [18, 28], techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['schaal'], handig: ['rijstkoker'], mee: true, koud: true, bewaren: 1, vorm: 'kom', strooi: '#f0a53a'
    },
    {
      id: 'gebakken-kom', naam: 'Rijstkom met krokante <eiwit>, <groente> en <scherp>', keuken: 'oost-aziatisch', gerecht: 'kom', ook: ['rijst'], bereiding: 'bakken', smaken: ['pittig', 'fris', 'hartig'], pit: 2,
      kies: { groente: ['Komkommer', 'Wortels', 'Edamame', 'Taugé', 'Paksoi', 'Bimi'], eiwit: ['Kipdijfilet', 'Kipfilet', 'Tofu', 'Zalmfilet', 'Biefstuk', 'Tempeh', 'Kipreepjes', 'Runderreepjes'], scherp: ['Gochujang', 'Sriracha', 'Sambal'], basis: ['Rijst', 'Sushirijst', 'Zilvervliesrijst', 'Voorgekookte rijst'] }, maat: { groente: 0.8 },
      vast: [['Maizena', 10, 'g'], ['Sojasaus', 15, 'ml'], ['Honing', 5, 'g'], ['Sesamolie', 5, 'ml'], ['Bosui', 15, 'g'], ['Zonnebloemolie', 10, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij> <kookkort> Snijd {Bosui} in ringen.', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Bestrooi de laatste twee minuten met {Maizena} en bak op hoog vuur krokant.', 'Meng {SCHERP}, {Sojasaus}, {Honing} en {Sesamolie} en roer dit er in de pan door.', 'Verdeel alles over kommen met rijst en strooi de bosui erover.'],
      tijd: [18, 25], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel', 'schaal'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 1, vorm: 'kom', strooi: '#6f9a57'
    },
    {
      id: 'noedelsoep', naam: 'Noedelsoep met <groente>, <eiwit> en miso', keuken: 'oost-aziatisch', gerecht: 'soep', ook: ['noedels'], bereiding: 'koken', smaken: ['hartig', 'kruidig'], pit: 1,
      kies: { groente: ['Paksoi', 'Taugé', 'Chinese kool', 'Champignons', 'Paddenstoelen', 'Wokgroente', 'Spitskool', 'Peultjes', 'Edamame'], eiwit: ['Eieren', 'Kipfilet', 'Tofu', 'Garnalen', 'Kipreepjes', 'Varkenshaas', 'Biefstuk'], basis: ['Mie', 'Udonnoedels', 'Noedels', 'Rijstnoedels'], scherp: ['Sriracha', 'Sambal', 'Gochujang', 'Chilivlokken', 'Verse pepers'] }, maat: { groente: 0.85 },
      vast: [['Misopasta', 20, 'g'], ['Kippenbouillon', 0.5, 'stuks', 'heel'], ['Verse gember', 5, 'g'], ['Bosui', 20, 'g'], ['Sesamolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Hak {Verse gember} fijn en snijd {Bosui} in ringen. <groente.snij>', 'Verhit {Sesamolie} in een grote pan. <soepeiwit> Bak de gember een minuut.', 'Doe {Kippenbouillon}, 400 ml water per persoon en de groente erbij en kook <groente.kook> minuten. Roer {Misopasta} los met een beetje bouillon en doe dit er van het vuur af bij.', 'Verdeel de noedels over kommen en giet de soep erover. Maak af met {SCHERP} en de bosui.'],
      tijd: [15, 22], techniek: 1, pitten: 2, spullen: met(GROOT.concat([['kookpan', 1]])), extra: ['lepel'], mee: true, koud: false, bewaren: 1, vorm: 'soep', vulling: '#d9a85a', strooi: '#6f9a57'
    },
    {
      id: 'gado-gado', naam: 'Gado-gado met <groente> en <eiwit>', keuken: 'oost-aziatisch', gerecht: 'salade', ook: ['sate', 'rijst'], bereiding: 'koken', smaken: ['hartig', 'knapperig'], pit: 1,
      kies: { groente: ['Sperziebonen', 'Haricots verts', 'Witte kool', 'Spitskool', 'Wokgroente'], eiwit: ['Eieren', 'Tofu', 'Tempeh'], basis: RIJST },
      vast: [['Satésaus', 75, 'g'], ['Taugé', 75, 'g'], ['Komkommer', 75, 'g'], ['Kroepoek', 15, 'g'], ['Gebakken uitjes', 5, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij> Snijd {Komkommer} in plakjes en was {Taugé}. Kook de groente <groente.kook> minuten en doe de taugé er de laatste minuut bij.', 'Verhit {Zonnebloemolie} in een koekenpan. <gadoeiwit>', 'Warm {Satésaus} op, zo nodig met een scheutje water.', 'Leg alles op een bord, schep de saus erover en strooi er {Gebakken uitjes} op. Eet er {Kroepoek} bij.'],
      tijd: [20, 28], techniek: 1, pitten: 3, spullen: [['kookpan', 2], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], handig: ['rijstkoker', 'magnetron'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#a0622f'
    },
    {
      id: 'sate', naam: 'Saté van <eiwit> met <groente> en <basis>', keuken: 'oost-aziatisch', gerecht: 'sate', ook: ['rijst'], bereiding: 'bakken', smaken: ['hartig', 'romig'],
      kies: { groente: ['Komkommer', 'Sperziebonen', 'Haricots verts', 'Taugé', 'Paksoi', 'Spitskool'], eiwit: ['Kipdijfilet', 'Kipfilet', 'Varkenshaas', 'Varkensfilet', 'Vegetarische kipstukjes', 'Tofu', 'Kalkoenfilet'], basis: RIJST.concat(['Mie']) },
      vast: [['Satésaus', 75, 'g'], ['Ketjap', 10, 'ml'], ['Gebakken uitjes', 5, 'g'], ['Kroepoek', 15, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij> <groentekort>', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Schep {Ketjap} erdoor.', 'Warm {Satésaus} op, zo nodig met een scheutje water, en schep de saus erover.', 'Strooi er {Gebakken uitjes} over en eet er {Kroepoek} bij.'],
      tijd: [15, 24], techniek: 1, pitten: 3, spullen: [['kookpan', 2], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel'], handig: ['rijstkoker', 'magnetron'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#a0622f'
    },
    {
      id: 'verse-loempia', naam: 'Verse loempia’s met <groente> en <eiwit>', keuken: 'oost-aziatisch', gerecht: 'wrap', ook: ['salade'], bereiding: 'koud', smaken: ['fris', 'knapperig'],
      kies: { groente: ['Komkommer', 'Wortels', 'Paprika', 'Puntpaprika'], eiwit: ['Garnalen', 'Surimi', 'Kipreepjes', 'Tofu', 'Vegetarische kipstukjes'], saus: ['Zoete chilisaus', 'Hoisinsaus'] },
      vast: [['Rijstvellen', 40, 'g'], ['Rijstnoedels', 40, 'g'], ['Kropsla', 40, 'g'], ['Verse munt', 5, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Week of kook {Rijstnoedels} zoals op de verpakking staat, giet af en spoel koud.', '<groente.snij> Was {Kropsla} en {Verse munt}.', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk>', 'Maak {Rijstvellen} één voor één nat in lauw water. Leg er noedels, sla, munt, groente en vulling op en rol stevig op.', 'Dip de rolletjes in {SAUS}.'],
      tijd: [28, 30], bij: 5, techniek: 2, pitten: 2, maat: { groente: 0.6 }, spullen: met(PAN2), extra: ['schaal'], mee: true, koud: true, bewaren: 0, vorm: 'plank', vulling: '#f4f0e4', strooi: '#f0a58c'
    },
    {
      id: 'risotto', naam: 'Risotto met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'risotto', ook: ['rijst', 'eenpans'], bereiding: 'eenpans', smaken: ['romig', 'hartig'],
      kies: { groente: ['Champignons', 'Paddenstoelen', 'Groene asperges', 'Doperwten', 'Pompoen', 'Venkel', 'Verse spinazie', 'Courgette', 'Tuinbonen', 'Cherrytomaten'], eiwit: ['Spekblokjes', 'Kipfilet', 'Garnalen', 'Rauwe ham', 'Chorizo', 'Gerookte zalm', 'Vegaspekjes', 'Blauwe kaas', 'Kipreepjes', 'Mosselen'] },
      vast: [['Risottorijst', 80, 'g'], ['Sjalotten', 40, 'g'], ['Kippenbouillon', 0.5, 'stuks', 'heel'], ['Parmezaanse kaas', 20, 'g'], ['Boter', 10, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Los {Kippenbouillon} op in 350 ml kokend water per persoon. Snijd {Sjalotten} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwitapart> Bak de sjalot en {Risottorijst} twee minuten.', 'Giet er steeds een scheut bouillon bij en roer tot de rijst die heeft opgenomen, ongeveer twintig minuten. Doe de groente er de laatste <groente.sudder> minuten bij.', 'Roer {Boter} en {Parmezaanse kaas} (geraspt) erdoor. <eiwit.mee> <eiwit.laat>'],
      tijd: [28, 34], techniek: 2, pitten: 2, spullen: HAP.concat([['kookpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 1, vorm: 'bord', vulling: '#f4e3b8', strooi: '#6f9a57', werk: 1
    },
    {
      id: 'tortellini', naam: 'Gevulde pasta met <groente> en <kaas>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'kruidig'], hoofd: 'gevulde pasta',
      kies: { groente: ['Verse spinazie', 'Cherrytomaten', 'Courgette', 'Champignons', 'Paddenstoelen', 'Broccoli', 'Groene asperges', 'Italiaanse groente', 'Geroosterde paprika'], kaas: ['Parmezaanse kaas', 'Geraspte kaas'], noot: ['Walnoten', 'Pijnboompitten', 'Hazelnoten'] },
      vast: [['Gevulde pasta', 175, 'g'], ['Knoflook', 4, 'g'], ['Olijfolie', 10, 'ml'], ['Verse basilicum', 5, 'g']],
      stappen: ['Kook {Gevulde pasta} zoals op de verpakking staat en giet af.', 'Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan en bak de knoflook en de groente <groente.bak> minuten.', 'Schep de pasta erdoor en verdeel {KAAS}, {NOOT} en {Verse basilicum} erover.'],
      tijd: [10, 14], techniek: 0, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: true, bewaren: 1, vorm: 'bord', vulling: '#f0d58a', strooi: '#4f7d3a'
    },
    {
      id: 'pasta-potsaus', naam: '<Basis> met pastasaus, <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['hartig'],
      kies: { groente: ['Courgette', 'Paprika', 'Champignons', 'Spinazie', 'Verse spinazie', 'Italiaanse groente', 'Broccoli', 'Puntpaprika', 'Aubergine'], eiwit: ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt', 'Vegetarisch gehakt', 'Soepballetjes', 'Vegaballetjes', 'Chipolata', 'Tonijn', 'Mozzarella', 'Geraspte kaas', 'Kipreepjes'], basis: ['Penne', 'Spaghetti', 'Fusilli', 'Macaroni', 'Volkoren penne', 'Volkoren spaghetti'].concat(PASTA) },
      vast: [['Pastasaus', 175, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de groente <groente.bak> minuten mee.', 'Doe {Pastasaus} erbij en laat vijf minuten warm worden. <eiwit.mee>', 'Meng met de <basis>. <eiwit.laat>'],
      tijd: [12, 18], techniek: 0, pitten: 2, spullen: met(HAP2), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#c8452f'
    },
    {
      id: 'pasta-rode-pesto', naam: '<Basis> met rode pesto, <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['kruidig', 'hartig'],
      kies: { groente: ['Cherrytomaten', 'Sperziebonen', 'Broccoli', 'Courgette', 'Verse spinazie', 'Haricots verts', 'Bimi', 'Artisjokharten'], eiwit: ['Kipfilet', 'Kipreepjes', 'Mozzarella', 'Mini-mozzarella', 'Burrata', 'Rauwe ham', 'Tonijn', 'Feta', 'Ricotta', 'Vegetarische kipstukjes'], basis: ['Fusilli', 'Penne', 'Spaghetti', 'Volkoren penne'].concat(PASTA) },
      vast: [['Rode pesto', 35, 'g'], ['Zongedroogde tomaten', 20, 'g'], ['Rucola', 20, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Laat {Zongedroogde tomaten} uitlekken en snijd ze klein. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de groente <groente.bak> minuten. <eiwit.mee>', 'Schep de <basis>, {Rode pesto} en de zongedroogde tomaat erdoor. <eiwit.laat> Leg {Rucola} erop.'],
      tijd: [14, 20], techniek: 0, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: true, bewaren: 2, vorm: 'bord', strooi: '#a3322c'
    },
    {
      id: 'carbonara', naam: 'Carbonara met <eiwit> en <groente>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { eiwit: ['Spekblokjes', 'Ontbijtspek', 'Vegaspekjes', 'Hamblokjes'], groente: ['Doperwten', 'Champignons', 'Courgette', 'Verse spinazie', 'Groene asperges', 'Paddenstoelen', 'Prei'], basis: ['Spaghetti', 'Tagliatelle', 'Linguine', 'Volkoren spaghetti', 'Verse pasta'], kaas: ['Parmezaanse kaas', 'Geraspte kaas', 'Oude kaas'] },
      vast: [['Eieren', 1, 'stuks', 'heel'], ['Knoflook', 4, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe> Bewaar een kopje kookvocht.', 'Klop {Eieren} los met {KAAS} (geraspt) en veel peper.', 'Snijd {Knoflook} fijn. <groente.snij> Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de knoflook en de groente <groente.bak> minuten mee.', 'Haal de pan van het vuur. Schep de pasta, het eimengsel en een scheut kookvocht erdoor tot de saus romig is. Laat de saus niet koken, dan stolt het ei.'],
      tijd: [15, 20], techniek: 2, pitten: 2, spullen: met(PAN2), extra: ['spatel', 'schaal'], handig: ['garde', 'rasp'], mee: false, koud: false, bewaren: 0, vorm: 'bord', strooi: '#c9705a'
    },
    {
      id: 'pasta-zalm', naam: '<Basis> met <eiwit>, <groente> en citroenroom', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'fris'],
      kies: { eiwit: ['Gerookte zalm', 'Zalmfilet', 'Garnalen', 'Gerookte forel', 'Gerookte makreel', 'Zalm uit blik', 'Mosselen'], groente: ['Verse spinazie', 'Broccoli', 'Prei', 'Venkel', 'Groene asperges', 'Courgette', 'Doperwten', 'Sugarsnaps'], basis: ['Tagliatelle', 'Linguine', 'Farfalle', 'Spaghetti', 'Penne', 'Verse pasta', 'Volkoren spaghetti'] },
      vast: [['Mascarpone', 40, 'g'], ['Citroenen', 0.25, 'stuks'], ['Verse dille', 5, 'g'], ['Sjalotten', 25, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe> Bewaar een kopje kookvocht.', 'Snijd {Sjalotten} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de sjalot en de groente <groente.bak> minuten.', 'Roer {Mascarpone} met een scheut kookvocht erdoor. <eiwit.mee> Schep de <basis> erdoor.', '<eiwit.laat> Knijp {Citroenen} erboven uit. Hak {Verse dille} en strooi die erover.'],
      tijd: [15, 20], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#6f9a57', werk: 1
    },
    {
      id: 'puttanesca', naam: '<Basis> puttanesca met <groente>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'stoven', smaken: ['hartig', 'pittig'], pit: 1, hoofd: 'vis',
      kies: { basis: ['Spaghetti', 'Linguine', 'Volkoren spaghetti', 'Rigatoni', 'Penne'], groente: ['Cherrytomaten', 'Courgette', 'Aubergine', 'Paprika', 'Artisjokharten'], scherp: ['Chilivlokken', 'Verse pepers'] },
      vast: [['Gepelde tomaten', 200, 'g'], ['Ansjovis', 10, 'g'], ['Olijven', 25, 'g'], ['Kappertjes', 10, 'g'], ['Knoflook', 6, 'g'], ['Olijfolie', 10, 'ml'], ['Verse peterselie', 5, 'g']],
      stappen: ['Snijd {Knoflook} en {Ansjovis} fijn en snijd {Olijven} doormidden. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. Bak de knoflook, de ansjovis, {SCHERP} en de groente <groente.bak> minuten.', 'Doe {Gepelde tomaten}, de olijven en {Kappertjes} erbij en laat een kwartier pruttelen.', '<basis.doe> Meng met de saus. Hak {Verse peterselie} en strooi die erover.'],
      tijd: [15, 28], techniek: 1, pitten: 2, spullen: met(HAP2), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#c8452f', strooi: '#4a4540'
    },
    {
      id: 'pizza', naam: 'Pizza met <groente>, <eiwit> en <kaas>', keuken: 'italiaans', gerecht: 'pizza', bereiding: 'oven', smaken: ['hartig', 'knapperig'],
      kies: { groente: ['Champignons', 'Paprika', 'Cherrytomaten', 'Courgette', 'Verse spinazie', 'Artisjokharten', 'Geroosterde paprika', 'Paddenstoelen', 'Puntpaprika'], eiwit: ['Salami', 'Ham', 'Rauwe ham', 'Tonijn', 'Chorizo', 'Kipfiletplakken', 'Geitenkaas', 'Burrata', 'Blauwe kaas', 'Mini-mozzarella'], kaas: ['Geraspte mozzarella', 'Geraspte kaas'] }, maat: { groente: 0.7 },
      vast: [['Pizzadeeg', 200, 'g'], ['Pizzasaus', 75, 'g'], ['Oregano', 1, 'g']],
      stappen: ['Verwarm de oven voor op 230 graden. <groente.snij>', 'Rol {Pizzadeeg} uit op een bakplaat, bestrijk met {Pizzasaus} en strooi er {Oregano} over.', 'Verdeel de groente, {EIWIT} en {KAAS} erover.', 'Bak in twaalf tot vijftien minuten goudbruin en gaar.'],
      tijd: [12, 30], techniek: 1, pitten: 0, spullen: PLAAT, extra: ['deegroller'], mee: true, koud: true, bewaren: 1, vorm: 'bord', vulling: '#cf4f2c', strooi: '#f7e3a5'
    },
    {
      id: 'pizzabodem', naam: 'Snelle pizza met <groente>, <eiwit> en <kaas>', keuken: 'italiaans', gerecht: 'pizza', bereiding: 'oven', smaken: ['hartig', 'knapperig'],
      kies: { groente: ['Paprika', 'Champignons', 'Cherrytomaten', 'Courgette', 'Verse spinazie', 'Artisjokharten', 'Geroosterde paprika', 'Italiaanse groente'], eiwit: ['Ham', 'Salami', 'Tonijn', 'Chorizo', 'Rauwe ham', 'Kipfiletplakken', 'Geitenkaas', 'Blauwe kaas'], kaas: ['Geraspte mozzarella', 'Geraspte kaas'] }, maat: { groente: 0.7 },
      vast: [['Pizzabodems', 1, 'stuks', 'heel'], ['Pizzasaus', 60, 'g'], ['Olijven', 15, 'g'], ['Oregano', 1, 'g']],
      stappen: ['Verwarm de oven voor op 210 graden. <groente.snij>', 'Bestrijk {Pizzabodems} met {Pizzasaus} en strooi er {Oregano} over.', 'Verdeel de groente, {EIWIT}, {Olijven} en {KAAS} erover en bak twaalf minuten.'],
      tijd: [8, 22], techniek: 0, pitten: 0, spullen: PLAAT, mee: true, koud: true, bewaren: 1, vorm: 'bord', vulling: '#cf4f2c', strooi: '#f7e3a5'
    },
    {
      id: 'burger', naam: 'Broodje <eiwit> met <kaas>, <rauw> en <friet>', keuken: 'amerikaans', gerecht: 'burger', ook: ['friet', 'brood'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'],
      kies: { eiwit: ['Hamburgers', 'Kipburgers', 'Vegaburgers', 'Kipschnitzels', 'Vegaschnitzels', 'Halloumi'], kaas: ['Cheddar', 'Jonge kaas', 'Emmentaler', 'Oude kaas'], rauw: SLA, friet: ['Friet', 'Zoete-aardappelfriet', 'Aardappelpartjes'], dip: ['Tomatenketchup', 'Mayonaise', 'Barbecuesaus', 'Mosterd'] }, maat: { kaas: 0.6 },
      vast: [['Hamburgerbroodjes', 1, 'stuks', 'heel'], ['Rode uien', 30, 'g'], ['Augurken', 20, 'g'], ['Vloeibare margarine', 5, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', '<rauw.doe> Snijd {Rode uien} in ringen en {Augurken} in plakjes.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel> Leg er de laatste minuut {KAAS} op.', 'Rooster {Hamburgerbroodjes} kort. Beleg met de <rauw>, ui, augurk en {DIP}.'],
      tijd: [18, 30], techniek: 1, pitten: 1, spullen: KOEK.concat([['oven', 1], ['bakplaat', 1]]), extra: ['spatel'], handig: ['airfryer'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#d9953a', strooi: '#f1d9a0', werk: 1
    },
    {
      id: 'friet-vlees', naam: '<Friet> met <eiwit> en <rauw>', keuken: 'nederlands', gerecht: 'friet', ook: ['aardappel'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'],
      kies: { friet: ['Friet', 'Aardappelpartjes', 'Aardappelkroketjes', 'Zoete-aardappelfriet'], eiwit: ['Schnitzels', 'Kipschnitzels', 'Biefstuk', 'Karbonades', 'Hamburgers', 'Kipfilet', 'Vegaschnitzels', 'Vegaburgers', 'Cordon bleus', 'Slavinken', 'Chipolata', 'Varkenshaas', 'Vegaworst'], rauw: SLA, dip: ['Mayonaise', 'Tomatenketchup', 'Knoflooksaus', 'Barbecuesaus', 'Mosterd'] }, maat: { rauw: 1.25 },
      vast: [['Sladressing', 15, 'ml'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', '<rauw.doe> Schep {Sladressing} erdoor.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel>', 'Eet met {DIP}.'],
      tijd: [14, 30], techniek: 0, pitten: 1, spullen: KOEK.concat([['oven', 1], ['bakplaat', 1]]), extra: ['spatel', 'schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#eec04e', strooi: '#93b85c'
    },
    {
      id: 'friet-vis', naam: '<Eiwit> met <friet> en <rauw>', keuken: 'nederlands', gerecht: 'friet', bereiding: 'oven', smaken: ['knapperig', 'hartig'],
      kies: { eiwit: ['Kibbeling', 'Lekkerbekjes', 'Vissticks'], friet: ['Friet', 'Aardappelpartjes', 'Zoete-aardappelfriet'], rauw: SLA }, maat: { rauw: 1.25 },
      vast: [['Knoflooksaus', 25, 'ml'], ['Citroenen', 0.25, 'stuks'], ['Sladressing', 15, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', 'Leg {EIWIT} op tijd op de bakplaat en bak krokant en gaar, zoals op de verpakking staat.', '<rauw.doe> Schep {Sladressing} erdoor.', 'Snijd {Citroenen} in partjes en eet er {Knoflooksaus} bij.'],
      tijd: [8, 28], techniek: 0, pitten: 0, spullen: PLAAT, extra: ['schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#eec04e', strooi: '#93b85c'
    },
    {
      id: 'kip-appelmoes', naam: '<Eiwit> met <friet>, sla en appelmoes', keuken: 'nederlands', gerecht: 'friet', ook: ['ovenschotel'], bereiding: 'oven', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Kipdrumsticks', 'Kipvleugels', 'Kipdijfilet', 'Vegaschnitzels', 'Kipschnitzels'], friet: ['Aardappelpartjes', 'Friet', 'Aardappelkroketjes'], rauw: ['Kropsla', 'IJsbergsla', 'Gemengde sla', 'Komkommer', 'Tomaten'] },
      vast: [['Appelmoes', 125, 'g'], ['Kipkruiden', 2, 'g'], ['Vloeibare margarine', 10, 'ml'], ['Sladressing', 10, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Wrijf {EIWIT} in met {Vloeibare margarine} en {Kipkruiden} en bak <eiwit.oven> minuten tot alles goed gaar is.', '<friet.doe>', '<rauw.doe> Schep {Sladressing} erdoor.', 'Eet er {Appelmoes} bij.'],
      tijd: [12, 45], techniek: 0, pitten: 0, spullen: PLAAT.concat([['ovenschaal', 1]]), extra: ['schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#d9a04e', strooi: '#ecd58c'
    },
    {
      id: 'spareribs', naam: 'Spareribs met <friet> en <groente>', keuken: 'amerikaans', gerecht: 'friet', ook: ['ovenschotel'], bereiding: 'oven', smaken: ['zoet', 'hartig'], hoofd: 'varken',
      kies: { friet: ['Aardappelpartjes', 'Friet', 'Zoete-aardappelfriet'], groente: ['Maïs', 'Witte kool', 'Spitskool', 'Komkommer'] },
      vast: [['Spareribs', 300, 'g'], ['Barbecuesaus', 30, 'ml'], ['Mayonaise', 15, 'ml'], ['Azijn', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 180 graden. Bestrijk {Spareribs} met {Barbecuesaus}, dek af met folie en bak 45 minuten. Zijn ze voorgegaard, houd dan de verpakking aan. Haal de folie eraf en bak nog tien minuten.', '<friet.doe>', '<groente.snij> Meng met {Mayonaise} en {Azijn} tot een frisse salade.'],
      tijd: [12, 65], techniek: 0, pitten: 0, spullen: PLAAT.concat([['ovenschaal', 1]]), extra: ['schaal'], handig: ['airfryer'], mee: false, koud: false, bewaren: 2, vorm: 'bord', vulling: '#8f3f22', strooi: '#f0c840'
    },
    {
      id: 'stoofpot', naam: 'Stoofpot van rundvlees met <groente> en <basis>', keuken: 'nederlands', gerecht: 'stoof', ook: ['aardappel'], bereiding: 'stoven', smaken: ['hartig', 'zoet'], hoofd: 'rund',
      kies: { groente: ['Wortels', 'Champignons', 'Rodekool', 'Spruitjes', 'Pastinaak', 'Knolselderij', 'Paddenstoelen'], basis: ['Aardappelen', 'Aardappelpuree', 'Krieltjes'] },
      vast: [['Runderstoofvlees', 150, 'g'], ['Uien', 100, 'g'], ['Runderbouillon', 0.5, 'stuks', 'heel'], ['Mosterd', 5, 'g'], ['Appelstroop', 10, 'g'], ['Laurier', 0.5, 'g'], ['Azijn', 10, 'ml'], ['Boter', 15, 'g']],
      stappen: ['Snijd {Runderstoofvlees} in blokjes en {Uien} in ringen. Smelt {Boter} in een grote pan en bak het vlees rondom bruin. Bak de ui vijf minuten mee.', 'Doe {Runderbouillon}, {Laurier}, {Azijn} en 200 ml water per persoon erbij. Laat met een deksel op de pan twee en een half uur zacht stoven. Kijk af en toe of er nog genoeg vocht in zit.', '<groente.snij> <stoofgroente>', 'Roer {Mosterd} en {Appelstroop} door de saus. <basis.doe>'],
      tijd: [25, 180], tweede: true, techniek: 1, pitten: 2, spullen: GROOT.concat([['kookpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 3, vorm: 'bord', vulling: '#6a3420', strooi: '#e8843a'
    },
    {
      id: 'goulash', naam: 'Goulash met <groente> en <basis>', keuken: 'nederlands', gerecht: 'stoof', ook: ['soep'], bereiding: 'stoven', smaken: ['kruidig', 'hartig'], pit: 1, hoofd: 'rund',
      kies: { groente: ['Paprika', 'Puntpaprika', 'Wortels', 'Champignons'], basis: ['Aardappelen', 'Rijst', 'Tagliatelle', 'Macaroni', 'Aardappelpuree'] },
      vast: [['Runderstoofvlees', 140, 'g'], ['Gepelde tomaten', 200, 'g'], ['Uien', 75, 'g'], ['Knoflook', 4, 'g'], ['Gerookte paprikapoeder', 3, 'g'], ['Runderbouillon', 0.5, 'stuks', 'heel'], ['Zure room', 30, 'g'], ['Zonnebloemolie', 10, 'ml']],
      stappen: ['Snijd {Runderstoofvlees} in blokjes, {Uien} in ringen en {Knoflook} fijn. Verhit {Zonnebloemolie} in een grote pan en bak het vlees rondom bruin. Bak de ui, de knoflook en {Gerookte paprikapoeder} twee minuten mee.', 'Doe {Gepelde tomaten}, {Runderbouillon} en 150 ml water per persoon erbij en laat met een deksel op de pan twee uur zacht stoven.', '<groente.snij> Laat de groente het laatste half uur meestoven.', '<basis.doe> Schep er {Zure room} op.'],
      tijd: [22, 150], techniek: 1, pitten: 2, spullen: GROOT.concat([['kookpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 3, vorm: 'kom', vulling: '#a3322c', strooi: '#fffaf0'
    },
    {
      id: 'kipstoof', naam: 'Kipstoof met <groente> en <basis>', keuken: 'mediterraan', gerecht: 'stoof', bereiding: 'stoven', smaken: ['hartig', 'kruidig'], hoofd: 'kip',
      kies: { groente: ['Wortels', 'Venkel', 'Bleekselderij', 'Champignons', 'Paprika', 'Paddenstoelen', 'Artisjokharten', 'Pastinaak'], basis: ['Aardappelen', 'Polenta', 'Rijst', 'Krieltjes', 'Orzo', 'Aardappelpuree'] },
      vast: [['Kipdijfilet', 125, 'g'], ['Sjalotten', 50, 'g'], ['Knoflook', 6, 'g'], ['Kippenbouillon', 0.5, 'stuks', 'heel'], ['Mosterd', 5, 'g'], ['Tijm', 1, 'g'], ['Laurier', 0.5, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Snijd {Sjalotten} in stukken en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een grote pan. Bak {Kipdijfilet} aan beide kanten bruin. Bak de sjalot, de knoflook en de groente vijf minuten mee.', 'Doe {Kippenbouillon}, {Mosterd}, {Tijm}, {Laurier} en 150 ml water per persoon erbij en laat dertig minuten zacht stoven tot de kip goed gaar is.', '<basis.doe>'],
      tijd: [18, 45], techniek: 1, pitten: 2, spullen: GROOT.concat([['kookpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#d9a85a', strooi: '#e8843a', werk: 1
    },
    {
      id: 'hutspot', naam: 'Hutspot met <eiwit>', keuken: 'nederlands', gerecht: 'stamppot', ook: ['aardappel', 'eenpans'], bereiding: 'eenpans', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Rookworst', 'Half-om-halfgehakt', 'Spekblokjes', 'Verse worst', 'Vegaworst', 'Vegaballetjes', 'Chipolata'] },
      vast: [['Hutspotgroente', 250, 'g'], ['Aardappelen', 250, 'g'], ['Volle melk', 40, 'ml'], ['Boter', 10, 'g'], ['Mosterd', 10, 'g'], ['Nootmuskaat', 0.5, 'g']],
      stappen: ['Schil {Aardappelen} en snijd ze in stukken. Kook ze met {Hutspotgroente} vijfentwintig minuten in een grote pan met weinig water. <eiwit.mee>', '<eiwit.stuk>', 'Giet af en stamp met {Volle melk}, {Boter} en {Nootmuskaat}. Eet met {Mosterd}.'],
      tijd: [15, 35], techniek: 0, pitten: 2, spullen: [['grote-pan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['stamper'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#eeb25a', strooi: '#a3422c', hoofdkleur: '#e8843a'
    },
    {
      id: 'erwtensoep', naam: 'Erwtensoep met <eiwit> en roggebrood', keuken: 'nederlands', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig'],
      kies: { eiwit: ['Rookworst', 'Spekblokjes', 'Vegaworst', 'Speklappen', 'Knakworst'] },
      vast: [['Spliterwten', 100, 'g'], ['Knolselderij', 75, 'g'], ['Wortels', 75, 'g'], ['Prei', 75, 'g'], ['Uien', 50, 'g'], ['Runderbouillon', 0.5, 'stuks', 'heel'], ['Roggebrood', 70, 'g']],
      stappen: ['Spoel {Spliterwten} af. Schil {Knolselderij} en {Wortels}, was {Prei} en snijd alles met {Uien} klein.', 'Breng de erwten met {Runderbouillon} en 600 ml water per persoon aan de kook en laat een half uur zacht koken. Schep het schuim eraf.', '<eiwit.stuk>', 'Doe alle groente erbij en laat nog drie kwartier zacht koken tot de soep dik is. Roer af en toe. <eiwit.mee>', 'Eet er {Roggebrood} bij.'],
      tijd: [22, 90], techniek: 0, pitten: 2, spullen: GROOT.concat([['koekenpan', 1]]), extra: ['lepel'], handig: ['staafmixer'], mee: true, koud: false, bewaren: 3, vorm: 'soep', vulling: '#8fa04a', strooi: '#a3422c', hoofdkleur: '#e8843a'
    },
    {
      id: 'kapucijners', naam: 'Kapucijners met <eiwit>, ui en augurk', keuken: 'nederlands', gerecht: 'aardappel', bereiding: 'bakken', smaken: ['hartig'], hoofd: 'bonen',
      kies: { eiwit: ['Spekblokjes', 'Ontbijtspek', 'Vegaspekjes', 'Chipolata', 'Hamblokjes'], basis: ['Krieltjes', 'Aardappelen', 'Aardappelschijfjes'] }, maat: { basis: 0.7 },
      vast: [['Kapucijners', 175, 'g'], ['Uien', 75, 'g'], ['Augurken', 40, 'g'], ['Mosterd', 10, 'g'], ['Boter', 10, 'g']],
      stappen: ['<basis.doe>', 'Snijd {Uien} in ringen en {Augurken} in plakjes. Spoel {Kapucijners} af.', 'Smelt {Boter} in een hapjespan. <eiwit.stuk> Bak de ui vijf minuten mee.', 'Doe de kapucijners erbij en warm ze vijf minuten mee. Eet met de augurk en {Mosterd}.'],
      tijd: [15, 25], techniek: 0, pitten: 2, spullen: HAP.concat([['kookpan', 1]]), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#8a6b4a', strooi: '#8fa84a'
    },
    {
      id: 'tajine', naam: 'Tajine met <eiwit>, <groente>, <noot> en <basis>', keuken: 'midden-oosters', gerecht: 'stoof', ook: ['couscous'], bereiding: 'stoven', smaken: ['kruidig', 'zoet'], pit: 1,
      kies: { groente: ['Wortels', 'Courgette', 'Pompoen', 'Aubergine', 'Venkel', 'Paprika', 'Pastinaak'], eiwit: ['Kipdijfilet', 'Kikkererwten', 'Kipfilet', 'Lamsvlees'], noot: ['Gedroogde abrikozen', 'Dadels', 'Rozijnen'], basis: ['Couscous', 'Parelcouscous', 'Bulgur', 'Rijst'] },
      vast: [['Ras el hanout', 4, 'g'], ['Uien', 50, 'g'], ['Tomatenblokjes', 150, 'g'], ['Amandelen', 10, 'g'], ['Verse koriander', 5, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Snijd {Uien} in ringen. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de ui en {Ras el hanout} drie minuten mee.', 'Doe {Tomatenblokjes}, {NOOT}, de groente en 100 ml water per persoon erbij en laat vijfentwintig minuten zacht stoven met een deksel op de pan. <eiwit.mee>', '<basis.doe>', 'Hak {Amandelen} en {Verse koriander} grof en strooi ze erover.'],
      tijd: [18, 42], techniek: 1, pitten: 2, spullen: HAP2, extra: ['lepel'], mee: true, koud: false, bewaren: 3, vorm: 'schaal', vulling: '#cf7a3a', strooi: '#6f9a57'
    },
    {
      id: 'parelcouscous', naam: '<Basis> met <groente>, <eiwit> en harissa', keuken: 'midden-oosters', gerecht: 'couscous', ook: ['salade'], bereiding: 'bakken', smaken: ['pittig', 'fris', 'kruidig'], pit: 2,
      kies: { groente: ['Courgette', 'Paprika', 'Aubergine', 'Geroosterde paprika', 'Cherrytomaten', 'Bloemkool', 'Venkel', 'Puntpaprika'], eiwit: ['Feta', 'Kikkererwten', 'Halloumi', 'Kipreepjes', 'Kipfilet', 'Lamsvlees', 'Falafel'], basis: ['Parelcouscous', 'Couscous', 'Bulgur', 'Quinoa', 'Orzo'], noot: ['Pijnboompitten', 'Amandelen', 'Pompoenpitten', 'Walnoten'] },
      vast: [['Harissa', 10, 'g'], ['Rode uien', 50, 'g'], ['Citroenen', 0.25, 'stuks'], ['Verse munt', 5, 'g'], ['Griekse yoghurt', 40, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Rode uien} in ringen. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee. Roer {Harissa} erdoor. <eiwit.mee>', 'Schep de <basis> erdoor en knijp {Citroenen} erboven uit. <eiwit.laat>', 'Strooi er {NOOT} en {Verse munt} over en schep er {Griekse yoghurt} op.'],
      tijd: [18, 24], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel'], mee: true, koud: true, bewaren: 2, vorm: 'bord', strooi: '#a3322c', werk: 1
    },
    {
      id: 'shakshuka', naam: 'Shakshuka met <groente> en <brood>', keuken: 'midden-oosters', gerecht: 'ei', ook: ['eenpans'], bereiding: 'eenpans', smaken: ['kruidig', 'hartig'], pit: 1, hoofd: 'ei',
      kies: { groente: ['Paprika', 'Puntpaprika', 'Verse spinazie', 'Aubergine', 'Courgette', 'Geroosterde paprika'], brood: ['Turks brood', 'Stokbrood', 'Ciabatta', 'Brood', 'Naanbrood'] },
      vast: [['Eieren', 2, 'stuks', 'heel'], ['Tomatenblokjes', 200, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Komijn', 2, 'g'], ['Gerookte paprikapoeder', 2, 'g'], ['Feta', 30, 'g'], ['Verse peterselie', 5, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. Bak de ui, de knoflook, {Komijn}, {Gerookte paprikapoeder} en de groente <groente.bak> minuten.', 'Doe {Tomatenblokjes} erbij en laat tien minuten pruttelen.', 'Maak kuiltjes in de saus, breek {Eieren} erin en laat ze met een deksel op de pan in zeven minuten stollen.', 'Verkruimel {Feta} erover en strooi er {Verse peterselie} op. <brood.doe> Eet dat erbij.'],
      tijd: [15, 30], techniek: 1, pitten: 1, spullen: HAP, extra: ['lepel'], mee: false, koud: false, bewaren: 0, vorm: 'schaal', vulling: '#c8452f', strooi: '#fffdf4', hoofdkleur: '#f1b52e'
    },
    {
      id: 'gyros', naam: '<Eiwit> met <groente>, tzatziki en <basis>', keuken: 'mediterraan', gerecht: 'shoarma', ook: ['rijst'], bereiding: 'bakken', smaken: ['kruidig', 'fris'],
      kies: { eiwit: ['Gyros', 'Kipshoarma', 'Shoarmavlees', 'Lamsvlees', 'Kipreepjes', 'Halloumi', 'Vegetarische kipstukjes'], groente: ['Tomaten', 'Cherrytomaten', 'Paprika', 'Puntpaprika', 'IJsbergsla'], basis: ['Rijst', 'Aardappelschijfjes', 'Orzo', 'Bulgur', 'Voorgekookte rijst', 'Zilvervliesrijst'] },
      vast: [['Griekse yoghurt', 75, 'g'], ['Komkommer', 75, 'g'], ['Knoflook', 4, 'g'], ['Rode uien', 30, 'g'], ['Olijven', 20, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Rasp {Komkommer} en knijp het vocht eruit. Hak {Knoflook} fijn en meng beide met {Griekse yoghurt}. Dit is de tzatziki.', '<groente.snij> Snijd {Rode uien} in ringen en laat {Olijven} uitlekken.', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk>', 'Eet alles samen met de tzatziki.'],
      tijd: [18, 24], techniek: 0, pitten: 2, spullen: PAN2, extra: ['schaal'], handig: ['rasp'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#6f9a57', werk: 1
    },
    {
      id: 'kapsalon', naam: 'Kapsalon met <eiwit>, <rauw> en <kaas>', keuken: 'nederlands', gerecht: 'friet', ook: ['shoarma', 'ovenschotel'], bereiding: 'oven', smaken: ['hartig', 'knapperig'], pit: 1,
      kies: { eiwit: ['Shoarmavlees', 'Kipshoarma', 'Gyros', 'Vegetarische kipstukjes', 'Falafel'], rauw: ['IJsbergsla', 'Gemengde sla', 'Kropsla', 'Tomaten', 'Komkommer'], kaas: ['Jonge kaas', 'Geraspte kaas', 'Cheddar'], friet: ['Friet', 'Zoete-aardappelfriet'] },
      vast: [['Knoflooksaus', 30, 'ml'], ['Sambal', 5, 'g'], ['Vloeibare margarine', 5, 'ml']],
      stappen: ['Verwarm de oven voor. <friet.doe>', '<rauw.doe>', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.stuk>', 'Doe de friet en <eiwit> in een ovenschaal, leg er {KAAS} op en zet nog vijf minuten in de oven.', 'Verdeel de <rauw> erover en maak af met {Knoflooksaus} en {Sambal}.'],
      tijd: [14, 32], techniek: 0, pitten: 1, spullen: KOEK.concat([['oven', 1], ['bakplaat', 1], ['ovenschaal', 1]]), extra: ['spatel'], handig: ['airfryer'], mee: false, koud: false, bewaren: 0, vorm: 'schaal', vulling: '#eec04e', strooi: '#93b85c'
    },
    {
      id: 'taco', naam: 'Taco’s met <eiwit>, <groente> en <kaas>', keuken: 'mexicaans', gerecht: 'taco', bereiding: 'bakken', smaken: ['kruidig', 'knapperig', 'fris'], pit: 2,
      kies: { eiwit: ['Rundergehakt', 'Half-om-halfgehakt', 'Kipgehakt', 'Vegetarisch gehakt', 'Kipreepjes', 'Runderreepjes', 'Zwarte bonen', 'Kipfilet'], groente: ['Maïs', 'Tomaten', 'Cherrytomaten', 'Paprika', 'IJsbergsla'], kaas: ['Cheddar', 'Geraspte kaas', 'Jonge kaas'], scherp: ['Jalapeños', 'Verse pepers', 'Sriracha', 'Chilivlokken'] }, maat: { groente: 0.75 },
      vast: [['Tacoschelpen', 4, 'stuks', 'heel'], ['Tacosaus', 50, 'g'], ['Zure room', 30, 'g'], ['Komijn', 2, 'g'], ['Limoenen', 0.25, 'stuks'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<groente.snij>', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Roer {Komijn} en {Tacosaus} erdoor en laat drie minuten zacht koken. <eiwit.mee>', 'Warm {Tacoschelpen} op zoals op de verpakking staat.', 'Vul de schelpen met alles, {KAAS} en {Zure room}. Knijp {Limoenen} erboven uit en maak af met {SCHERP}.'],
      tijd: [15, 20], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel', 'schaal'], mee: false, koud: false, bewaren: 1, vorm: 'plank', vulling: '#e2b45a', strooi: '#eea53a'
    },
    {
      id: 'enchilada', naam: 'Enchilada’s met <eiwit>, <groente> en <kaas>', keuken: 'mexicaans', gerecht: 'ovenschotel', ook: ['taco', 'wrap'], bereiding: 'oven', smaken: ['kruidig', 'hartig'], pit: 1,
      kies: { eiwit: ['Kipgehakt', 'Rundergehakt', 'Half-om-halfgehakt', 'Vegetarisch gehakt', 'Kipfilet', 'Kipreepjes', 'Chilibonen', 'Zwarte bonen'], groente: ['Paprika', 'Puntpaprika', 'Maïs', 'Courgette', 'Verse spinazie'], kaas: ['Geraspte kaas', 'Cheddar', 'Geraspte mozzarella'] },
      vast: [['Wraps', 2, 'stuks', 'heel'], ['Tacosaus', 100, 'g'], ['Uien', 50, 'g'], ['Zure room', 30, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Snijd {Uien} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een koekenpan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee. Schep de helft van {Tacosaus} erdoor. <eiwit.mee>', 'Verdeel de vulling over {Wraps}, rol ze op en leg ze in een ovenschaal.', 'Schep de rest van de saus erover, strooi er {KAAS} op en bak een kwartier. Eet met {Zure room}.'],
      tijd: [18, 36], techniek: 1, pitten: 1, spullen: KOEK.concat(SCHAAL), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#c8553f', strooi: '#eea53a'
    },
    {
      id: 'chilibonen', naam: 'Snelle chili met chilibonen, <groente> en <eiwit>', keuken: 'mexicaans', gerecht: 'rijst', ook: ['eenpans', 'taco'], bereiding: 'stoven', smaken: ['pittig', 'kruidig'], pit: 2,
      kies: { groente: ['Paprika', 'Maïs', 'Puntpaprika', 'Courgette', 'Bleekselderij'], eiwit: ['Rundergehakt', 'Half-om-halfgehakt', 'Kipgehakt', 'Vegetarisch gehakt', 'Chorizo', 'Runderreepjes'], basis: RIJST }, maat: { eiwit: 0.8 },
      vast: [['Chilibonen', 200, 'g'], ['Rode uien', 50, 'g'], ['Gemalen koriander', 2, 'g'], ['Knoflookpoeder', 1, 'g'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Rode uien} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak de ui, {Gemalen koriander}, {Knoflookpoeder} en de groente <groente.bak> minuten mee.', 'Doe {Chilibonen} met de saus erbij en laat tien minuten zacht koken.'],
      tijd: [14, 26], techniek: 0, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 3, vorm: 'kom', vulling: '#a3322c', strooi: '#f0c840', werk: 1
    },
    {
      id: 'quiche', naam: 'Quiche met <groente> en <eiwit>', keuken: 'mediterraan', gerecht: 'quiche', ook: ['ovenschotel', 'ei'], bereiding: 'oven', smaken: ['romig', 'hartig'], hoofd: 'ei',
      kies: { groente: ['Prei', 'Broccoli', 'Verse spinazie', 'Champignons', 'Courgette', 'Paddenstoelen', 'Groene asperges', 'Cherrytomaten', 'Witlof'], eiwit: ['Spekblokjes', 'Hamblokjes', 'Feta', 'Geitenkaas', 'Brie', 'Blauwe kaas', 'Gerookte zalm', 'Vegaspekjes', 'Kipreepjes', 'Camembert'] },
      vast: [['Bladerdeeg', 90, 'g'], ['Eieren', 1, 'stuks', 'heel'], ['Kookroom', 60, 'ml'], ['Emmentaler', 25, 'g'], ['Nootmuskaat', 0.5, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 190 graden. Laat {Bladerdeeg} ontdooien en leg het in een ovenschaal. Prik er gaatjes in.', '<groente.snij> Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de groente <groente.bak> minuten.', 'Klop {Eieren} los met {Kookroom}, {Emmentaler} (geraspt), {Nootmuskaat}, peper en zout.', 'Verdeel <metgroente> over het deeg en giet het eimengsel erover. Bak 35 tot 40 minuten en laat vijf minuten rusten.'],
      tijd: [18, 65], techniek: 1, pitten: 1, spullen: KOEK.concat(SCHAAL), extra: ['schaal'], handig: ['garde', 'rasp'], mee: true, koud: true, bewaren: 2, vorm: 'schaal', vulling: '#eec56b', strooi: '#6f9a57', hoofdkleur: '#f1b52e'
    },
    {
      id: 'hele-kip', naam: 'Kip uit de oven met <groente> en <basis>', keuken: 'mediterraan', gerecht: 'ovenschotel', ook: ['aardappel'], bereiding: 'oven', smaken: ['kruidig', 'hartig'], hoofd: 'kip',
      kies: { groente: ['Wortels', 'Venkel', 'Pastinaak', 'Paprika', 'Pompoen', 'Spruitjes', 'Knolselderij', 'Courgette'], basis: ['Krieltjes', 'Aardappelen', 'Zoete aardappelen'] },
      vast: [['Hele kip', 350, 'g'], ['Citroenen', 0.25, 'stuks'], ['Knoflook', 8, 'g'], ['Verse rozemarijn', 5, 'g'], ['Verse tijm', 3, 'g'], ['Olijfolie', 15, 'ml']],
      stappen: ['Verwarm de oven voor op 190 graden. Wrijf de kip in met een deel van {Olijfolie}, peper en zout. Leg {Citroenen}, {Knoflook}, {Verse rozemarijn} en {Verse tijm} erin en eromheen.', 'Bak de kip in haar geheel, ook als je met weinig mensen bent: reken een uur en een kwartier voor 1,2 kilo. Ze is gaar als er helder vocht uit de dij loopt.', '<basis.blok> <groente.snij> Leg alles met de rest van de olie het laatste drie kwartier om de kip heen.', 'Laat de kip tien minuten rusten. Je eet nu {Hele kip} met bot. Houd je vlees over, pluk het eraf en bewaar het twee dagen in de koelkast.'],
      tijd: [20, 95], techniek: 1, pitten: 0, spullen: MES.concat(SCHAAL), mee: true, koud: true, bewaren: 2, vorm: 'schaal', vulling: '#d9a04e', strooi: '#6f9a57'
    },
    {
      id: 'zoetzuur', naam: 'Zoetzure <eiwit> met <groente>, ananas en <basis>', keuken: 'oost-aziatisch', gerecht: 'roerbak', ook: ['rijst'], bereiding: 'wokken', smaken: ['zoet', 'fris'],
      kies: { eiwit: ['Kipfilet', 'Kipreepjes', 'Kipdijfilet', 'Varkensfilet', 'Varkenshaas', 'Garnalen', 'Vegetarische kipstukjes', 'Tofu'], groente: ['Paprika', 'Puntpaprika', 'Peultjes', 'Wokgroente', 'Wortels', 'Sugarsnaps'], basis: RIJST },
      vast: [['Ananas uit blik', 75, 'g'], ['Tomatenketchup', 30, 'ml'], ['Rijstazijn', 10, 'ml'], ['Suiker', 5, 'g'], ['Maizena', 5, 'g'], ['Uien', 50, 'g'], ['Zonnebloemolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} in parten. <groente.snij> Laat {Ananas uit blik} uitlekken en bewaar het sap.', 'Verhit {Zonnebloemolie} in een wok. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee.', 'Roer {Tomatenketchup}, {Rijstazijn}, {Suiker} en {Maizena} los met een paar lepels ananassap. Doe dit met de ananas in de wok en laat al roerend dik worden.'],
      tijd: [18, 25], techniek: 1, pitten: 2, spullen: WOK2, extra: ['spatel', 'schaal'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#f2d04e'
    },
    {
      id: 'krokant', naam: 'Krokante <eiwit> met <groente> en <basis>', keuken: 'nederlands', gerecht: 'aardappel', bereiding: 'bakken', smaken: ['knapperig', 'hartig'],
      kies: { eiwit: ['Kipfilet', 'Kalkoenfilet', 'Varkensfilet', 'Witvis'], groente: ['Haricots verts', 'Broccoli', 'Bloemkool', 'Doperwten', 'Sperziebonen', 'Wortels', 'Peultjes', 'Tuinbonen'], basis: ['Aardappelen', 'Krieltjes', 'Zoete aardappelen'] },
      vast: [['Paneermeel', 25, 'g'], ['Eieren', 0.5, 'stuks', 'heel'], ['Bloem', 10, 'g'], ['Citroenen', 0.25, 'stuks'], ['Vloeibare margarine', 15, 'ml']],
      stappen: ['<basis.doe>', '<groente.snij> <kookmee>', 'Klop {Eieren} los. Haal de <eiwit> eerst door {Bloem}, dan door het ei en dan door {Paneermeel}.', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwit.heel>', 'Eet met een partje van {Citroenen}.'],
      tijd: [22, 32], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel', 'schaal'], handig: ['vergiet'], mee: false, koud: false, bewaren: 1, vorm: 'bord', strooi: '#d9a04e'
    },
    {
      id: 'gehaktbal-jus', naam: '<eiwit.bord> met jus, <groente> en <basis>', keuken: 'nederlands', gerecht: 'aardappel', bereiding: 'bakken', smaken: ['hartig'],
      kies: { eiwit: ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt'], groente: ['Spruitjes', 'Bloemkool', 'Rode bieten', 'Rodekool', 'Sperziebonen', 'Snijbonen', 'Tuinbonen', 'Witlof', 'Broccoli', 'Doperwten en wortels', 'Spinazie à la crème'], basis: ['Aardappelen', 'Krieltjes', 'Aardappelpuree'] },
      vast: [['Gehaktkruiden', 2, 'g'], ['Paneermeel', 10, 'g'], ['Uien', 50, 'g'], ['Runderbouillon', 0.25, 'stuks', 'heel'], ['Mosterd', 5, 'g'], ['Boter', 15, 'g']],
      stappen: ['<basis.doe>', 'Kneed {EIWIT} met {Gehaktkruiden}, {Paneermeel} en {Mosterd} en draai er een grote bal per persoon van.', 'Smelt {Boter} in een hapjespan en bak de ballen rondom bruin. Snijd {Uien} in ringen en bak ze mee.', 'Doe {Runderbouillon} en 100 ml water per persoon erbij en laat twintig minuten zacht braden met een deksel op de pan, tot de ballen goed gaar zijn.', '<groente.snij> Kook de groente in een tweede pan in <groente.kook> minuten gaar.'],
      tijd: [20, 38], techniek: 1, pitten: 3, spullen: [['kookpan', 2], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]], extra: ['schaal'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#8a4a2f'
    },
    {
      id: 'stoofpeer', naam: '<Eiwit> met stoofperen, <groente> en <basis>', keuken: 'nederlands', gerecht: 'aardappel', bereiding: 'stoven', smaken: ['zoet', 'hartig'],
      kies: { eiwit: ['Karbonades', 'Varkenshaas', 'Slavinken', 'Speklappen', 'Kipfilet', 'Vegaschnitzels', 'Biefstuk'], groente: ['Rodekool', 'Spruitjes', 'Snijbonen', 'Haricots verts', 'Witlof'], basis: ['Aardappelen', 'Aardappelpuree', 'Krieltjes'] },
      vast: [['Stoofperen', 175, 'g'], ['Kaneel', 1, 'g'], ['Suiker', 10, 'g'], ['Boter', 10, 'g']],
      stappen: ['Schil {Stoofperen}. Laat ze met {Kaneel}, {Suiker} en net genoeg water anderhalf uur zacht stoven met een deksel op de pan.', '<basis.doe>', '<groente.snij> Kook de groente in een tweede pan in <groente.kook> minuten gaar.', 'Smelt {Boter} in een koekenpan. <eiwit.heel>'],
      tijd: [22, 105], techniek: 1, pitten: 4, spullen: [['kookpan', 3], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel'], mee: false, koud: false, bewaren: 2, vorm: 'bord', strooi: '#b0304a'
    },
    {
      id: 'polenta', naam: 'Romige polenta met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'risotto', bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { groente: ['Paddenstoelen', 'Champignons', 'Cherrytomaten', 'Italiaanse groente', 'Verse spinazie', 'Courgette', 'Aubergine'], eiwit: ['Chipolata', 'Verse worst', 'Blauwe kaas', 'Spekblokjes', 'Burrata', 'Vegaworst', 'Kipreepjes', 'Geitenkaas'] },
      vast: [['Polenta', 70, 'g'], ['Volle melk', 100, 'ml'], ['Parmezaanse kaas', 20, 'g'], ['Rozemarijn', 1, 'g'], ['Knoflook', 4, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de knoflook, {Rozemarijn} en de groente <groente.bak> minuten mee.', 'Breng {Volle melk} met 200 ml water per persoon aan de kook. Strooi {Polenta} er al roerend in en laat op laag vuur dik worden, zoals op de verpakking staat.', 'Roer {Parmezaanse kaas} (geraspt) door de polenta en schep de groente erop. <eiwit.laat>'],
      tijd: [18, 22], techniek: 1, pitten: 2, spullen: PAN2, extra: ['lepel'], handig: ['garde', 'rasp'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#f0c840', strooi: '#6f9a57'
    },
    {
      id: 'zoete-pannenkoeken', naam: 'Pannenkoeken met <fruit> en stroop', keuken: 'nederlands', gerecht: 'pannenkoek', ook: ['eenpans'], bereiding: 'eenpans', smaken: ['zoet'], hoofd: 'pannenkoek',
      kies: { fruit: ['Appels', 'Bananen', 'Peren', 'Aardbeien', 'Blauwe bessen', 'Perziken uit blik', 'Diepvriesfruit'] },
      vast: [['Pannenkoekmix', 100, 'g'], ['Halfvolle melk', 200, 'ml'], ['Eieren', 1, 'stuks', 'heel'], ['Appelstroop', 20, 'g'], ['Vloeibare margarine', 10, 'ml']],
      stappen: ['Klop {Pannenkoekmix}, {Halfvolle melk} en {Eieren} tot een glad beslag.', '<fruit.doe>', 'Verhit steeds een beetje van {Vloeibare margarine} en bak de pannenkoeken aan beide kanten goudbruin.', 'Eet met het fruit en {Appelstroop}.'],
      tijd: [22, 24], bij: 6, techniek: 1, pitten: 1, spullen: KOEK, extra: ['spatel', 'schaal'], handig: ['garde', 'maatbeker'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#eec98a', strooi: '#5a2f1f', hoofdkleur: '#b9773c'
    },
    {
      id: 'mosselpan', naam: '<Basis> met mosselen, <groente> en knoflook', keuken: 'mediterraan', gerecht: 'pasta', bereiding: 'bakken', smaken: ['fris', 'hartig'], pit: 1, hoofd: 'vis',
      kies: { basis: ['Linguine', 'Spaghetti', 'Tagliatelle', 'Verse pasta'], groente: ['Venkel', 'Cherrytomaten', 'Prei', 'Bleekselderij', 'Courgette'], scherp: ['Chilivlokken', 'Verse pepers'] },
      vast: [['Mosselen', 100, 'g'], ['Slagroom', 50, 'ml'], ['Knoflook', 6, 'g'], ['Visbouillon', 0.25, 'stuks', 'heel'], ['Verse peterselie', 5, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe> Bewaar een kopje kookvocht.', 'Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. Bak de knoflook, {SCHERP} en de groente <groente.bak> minuten.', 'Doe {Visbouillon}, {Slagroom} en een scheut kookvocht erbij en laat drie minuten zacht koken. Warm {Mosselen} (gekookt, zonder schelp) twee minuten mee.', 'Schep de <basis> erdoor en strooi er {Verse peterselie} over.'],
      tijd: [15, 20], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'bord', strooi: '#e8a85a'
    },
    {
      id: 'vissoep', naam: 'Vissoep met <eiwit>, <groente> en <brood>', keuken: 'mediterraan', gerecht: 'soep', bereiding: 'koken', smaken: ['fris', 'hartig'],
      kies: { eiwit: ['Witvis', 'Mosselen', 'Zalm uit blik', 'Tonijn'], groente: ['Venkel', 'Prei', 'Bleekselderij', 'Wortels', 'Soepgroente'], brood: ['Stokbrood', 'Ciabatta', 'Afbakbroodjes', 'Brood'] },
      vast: [['Gepelde tomaten', 200, 'g'], ['Visbouillon', 0.5, 'stuks', 'heel'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Verse peterselie', 5, 'g'], ['Olijfolie', 10, 'ml']], maat: { brood: 0.7, groente: 0.8 },
      stappen: ['Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een grote pan en fruit de ui, de knoflook en de groente vijf minuten.', 'Doe {Gepelde tomaten}, {Visbouillon} en 300 ml water per persoon erbij en kook een kwartier. <eiwit.mee>', 'Strooi er {Verse peterselie} over. <brood.doe> Eet dat erbij.'],
      tijd: [14, 30], techniek: 0, pitten: 1, spullen: GROOT, extra: ['lepel'], mee: true, koud: false, bewaren: 1, vorm: 'soep', vulling: '#d2743f', strooi: '#4f7d3a'
    },
    {
      id: 'kippensoep', naam: 'Kippensoep met <groente> en vermicelli', keuken: 'nederlands', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig'],
      kies: { groente: ['Soepgroente', 'Prei', 'Wortels', 'Bleekselderij', 'Knolselderij'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Soepballetjes', 'Kipreepjes', 'Vegaballetjes'], brood: ['Stokbrood', 'Afbakbroodjes', 'Wit brood', 'Brood'] }, maat: { brood: 0.7 },
      vast: [['Kippenbouillon', 1, 'stuks', 'heel'], ['Vermicelli', 25, 'g'], ['Uien', 50, 'g'], ['Laurier', 0.5, 'g'], ['Verse bieslook', 5, 'g'], ['Boter', 5, 'g']],
      stappen: ['Snijd {Uien} fijn. <groente.snij>', 'Smelt {Boter} in een grote pan. <eiwit.stuk> Fruit de ui drie minuten mee.', 'Doe {Kippenbouillon}, {Laurier}, de groente en 500 ml water per persoon erbij en kook een kwartier. <eiwit.mee>', 'Doe {Vermicelli} erbij en kook nog vijf minuten. Knip {Verse bieslook} erover.', '<brood.doe> Eet dat erbij.'],
      tijd: [14, 34], techniek: 0, pitten: 1, spullen: GROOT, extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'soep', vulling: '#e8c97a', strooi: '#6f9a57'
    },
    {
      id: 'bonenschotel', naam: 'Bonenschotel met <eiwit>, <groente> en <basis>', keuken: 'amerikaans', gerecht: 'eenpans', ook: ['aardappel'], bereiding: 'eenpans', smaken: ['hartig', 'zoet'],
      kies: { eiwit: ['Knakworst', 'Chipolata', 'Spekblokjes', 'Vegaworst', 'Hamblokjes', 'Ontbijtspek', 'Rookworst'], groente: ['Paprika', 'Prei', 'Maïs', 'Wortels', 'Puntpaprika'], basis: ['Aardappelschijfjes', 'Krieltjes', 'Rösti'] }, maat: { groente: 0.75 },
      vast: [['Witte bonen in tomatensaus', 200, 'g'], ['Uien', 50, 'g'], ['Barbecuesaus', 15, 'ml'], ['Zonnebloemolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Zonnebloemolie} in een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee.', 'Doe {Witte bonen in tomatensaus} en {Barbecuesaus} erbij en laat vijf minuten zacht koken. <eiwit.mee>'],
      tijd: [12, 25], techniek: 0, pitten: 2, spullen: HAP2, extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#d2743f', strooi: '#a3422c'
    },
    {
      id: 'halloumi-salade', naam: 'Maaltijdsalade met <eiwit>, <fruit> en <noot>', keuken: 'mediterraan', gerecht: 'salade', bereiding: 'bakken', smaken: ['fris', 'zoet', 'knapperig'],
      kies: { eiwit: ['Halloumi', 'Geitenkaas', 'Burrata', 'Rauwe ham', 'Brie', 'Kipreepjes', 'Gerookte forel', 'Blauwe kaas', 'Biefstuk'], rauw: ['Gemengde sla', 'Rucola', 'Veldsla', 'Kropsla'], fruit: ['Granaatappels', 'Peren', 'Appels', 'Aardbeien', 'Mango’s', 'Druiven'], noot: ['Walnoten', 'Cashewnoten', 'Pijnboompitten', 'Zonnebloempitten', 'Pompoenpitten'], brood: ['Stokbrood', 'Ciabatta', 'Turks brood', 'Brood'] }, maat: { rauw: 2, fruit: 0.7 },
      vast: [['Cherrytomaten', 100, 'g'], ['Komkommer', 75, 'g'], ['Balsamicoazijn', 10, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['<rauw.doe> Snijd {Cherrytomaten} doormidden en {Komkommer} in plakjes. <fruit.doe>', '<saladeeiwit>', 'Meng alles met {Olijfolie} en {Balsamicoazijn}. <eiwit.koud> Strooi er {NOOT} over.', '<brood.doe> Eet dat erbij.'],
      tijd: [15, 18], techniek: 0, pitten: 1, spullen: KOEK, extra: ['schaal'], mee: true, koud: true, bewaren: 0, vorm: 'kom', vulling: '#93b85c', strooi: '#b0304a'
    },
    {
      id: 'bloemkool-tahin', naam: '<Groente> uit de oven met <eiwit>, tahin en <basis>', keuken: 'midden-oosters', gerecht: 'ovenschotel', bereiding: 'oven', smaken: ['kruidig', 'romig'],
      kies: { groente: ['Bloemkool', 'Pompoen', 'Aubergine', 'Broccoli', 'Wortels', 'Knolselderij'], eiwit: ['Kikkererwten', 'Falafel', 'Kipshoarma', 'Vegetarische kipstukjes', 'Kipdijfilet'], basis: ['Couscous', 'Bulgur', 'Parelcouscous', 'Rijst'] },
      vast: [['Tahin', 20, 'g'], ['Citroenen', 0.25, 'stuks'], ['Komijn', 2, 'g'], ['Paprikapoeder', 2, 'g'], ['Verse koriander', 5, 'g'], ['Olijfolie', 15, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. <groente.snij>', 'Meng de groente met {Olijfolie}, {Komijn} en {Paprikapoeder} op een bakplaat en bak een half uur. <oveneiwit>', '<basis.doe>', 'Roer {Tahin} los met het sap van {Citroenen} en een scheutje water. Schep dit over de groente en strooi er {Verse koriander} op.'],
      tijd: [15, 40], techniek: 0, pitten: 1, spullen: PLAAT.concat([['kookpan', 1]]), extra: ['schaal'], mee: true, koud: true, bewaren: 2, vorm: 'schaal', strooi: '#6f9a57'
    },
    {
      id: 'pasta-plantaardig', naam: 'Romige <groente.saam>pasta met plantaardige room en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'kruidig'],
      kies: { groente: ['Paddenstoelen', 'Champignons', 'Broccoli', 'Courgette', 'Verse spinazie', 'Prei'], eiwit: ['Vegaspekjes', 'Vegetarische kipstukjes', 'Tofu', 'Witte bonen', 'Kikkererwten', 'Vegaballetjes'], basis: ['Tagliatelle', 'Penne', 'Linzenpasta', 'Volkoren fusilli', 'Volkoren penne', 'Rigatoni'], noot: ['Walnoten', 'Cashewnoten', 'Pijnboompitten'] },
      vast: [['Plantaardige kookroom', 100, 'ml'], ['Sjalotten', 40, 'g'], ['Knoflook', 4, 'g'], ['Tijm', 1, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Sjalotten} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de sjalot, de knoflook, {Tijm} en de groente <groente.bak> minuten mee.', 'Doe {Plantaardige kookroom} erbij en laat drie minuten zacht koken. <eiwit.mee>', 'Schep de <basis> erdoor en strooi er {NOOT} (grof gehakt) over.'],
      tijd: [15, 21], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#a0703f', werk: 1
    },

    // ---------- Lunch ----------
    {
      id: 'luxe-broodje', soort: 'lunch', naam: '<Brood> met <beleg> en <rauw>', keuken: 'mediterraan', gerecht: 'brood', bereiding: 'koud', smaken: ['hartig', 'fris'], drager: '<brood.lid>',
      kies: { brood: ['Stokbrood', 'Ciabatta', 'Turks brood', 'Afbakbroodjes', 'Wit brood', 'Roggebrood'], beleg: ['Brie', 'Rosbief', 'Rauwe ham', 'Gerookte zalm', 'Filet americain', 'Oude kaas', 'Camembert', 'Blauwe kaas', 'Kruidenroomkaas', 'Salami', 'Kipfiletplakken', 'Gerookte makreel', 'Gerookte forel', 'Haring', 'Ricotta', 'Tonijn', 'Zalm uit blik', 'Geitenkaas'], rauw: ['Rucola', 'Gemengde sla', 'Tomaten', 'Komkommer', 'Cherrytomaten', 'Zongedroogde tomaten', 'Augurken', 'Radijs', 'Kropsla', 'Geroosterde paprika', 'Veldsla'] },
      niet: { Haring: ['Zongedroogde tomaten', 'Geroosterde paprika', 'Cherrytomaten'], Augurken: ['Ricotta', 'Geitenkaas', 'Brie'] },
      vast: [], stappen: ['<brood.doe>', '<rauw.doe>', '<beleg.doe> Leg de <rauw> erop.'],
      tijd: [7, 9], techniek: 0, pitten: 0, spullen: MES, handig: ['oven'], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', strooi: '#c98f4e'
    },
    {
      id: 'broodje-gezond', soort: 'lunch', naam: '<Brood> gezond met <kaas>, ei en <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['fris', 'hartig'], hoofd: 'ei',
      kies: { brood: ['Afbakbroodjes', 'Stokbrood', 'Wit brood', 'Brood', 'Ciabatta'], kaas: ['Jonge kaas', 'Oude kaas', 'Emmentaler', 'Cheddar'], rauw: ['Komkommer', 'Tomaten', 'IJsbergsla', 'Kropsla', 'Cherrytomaten', 'Radijs'] },
      vast: [['Eieren', 1, 'stuks', 'heel'], ['Ham', 30, 'g'], ['Mayonaise', 10, 'ml']], maat: { kaas: 0.7 },
      stappen: ['Kook {Eieren} in acht minuten hard en snijd in plakjes.', '<brood.doe> <rauw.doe>', 'Besmeer <brood.lid> met {Mayonaise} en beleg met {KAAS}, {Ham}, het ei en de <rauw>.'],
      tijd: [9, 14], techniek: 0, pitten: 1, spullen: MES.concat([['kookpan', 1]]), mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', vulling: '#dfae66', strooi: '#f1b52e'
    },
    {
      id: 'uitsmijter', soort: 'lunch', naam: 'Uitsmijter met <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'ei', ook: ['brood'], bereiding: 'bakken', smaken: ['hartig'], hoofd: 'ei', drager: '<brood.lid>',
      kies: { brood: ['Wit brood', 'Brood'], beleg: ['Ham', 'Jonge kaas', 'Belegen kaas', 'Rosbief', 'Rookvlees', 'Oude kaas'], rauw: ['Tomaten', 'Komkommer', 'Augurken', 'Kropsla', 'Gemengde sla'] },
      vast: [['Eieren', 2, 'stuks', 'heel'], ['Vloeibare margarine', 5, 'ml']],
      stappen: ['<brood.doe> <beleg.doe>', '<rauw.doe>', 'Verhit {Vloeibare margarine} in een koekenpan en bak {Eieren} in vier minuten. Leg ze op het brood en eet de <rauw> erbij.'],
      tijd: [9, 10], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#f2dfb4', strooi: '#f1b52e'
    },
    {
      id: 'quesadilla', soort: 'lunch', naam: 'Quesadilla’s met <kaas>, <groente> en <eiwit>', keuken: 'mexicaans', gerecht: 'wrap', ook: ['taco', 'tosti'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'], pit: 1,
      kies: { kaas: ['Geraspte kaas', 'Cheddar', 'Geraspte mozzarella', 'Jonge kaas'], groente: ['Paprika', 'Maïs', 'Tomaten', 'Verse spinazie', 'Puntpaprika', 'Geroosterde paprika', 'Champignons'], eiwit: ['Kidneybonen', 'Zwarte bonen', 'Kipfiletplakken', 'Ham', 'Chorizo', 'Salami'] }, maat: { groente: 0.5, eiwit: 0.5 },
      vast: [['Wraps', 2, 'stuks', 'heel'], ['Tacosaus', 30, 'g']],
      stappen: ['<groente.snij>', 'Verdeel {KAAS}, de groente en {EIWIT} over de helft van {Wraps} en vouw dicht.', 'Bak de wraps in een droge koekenpan drie minuten per kant tot de kaas is gesmolten. Dip in {Tacosaus}.'],
      tijd: [12, 14], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel'], handig: ['tosti-ijzer'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#ecd3a0', strooi: '#eea53a'
    },
    {
      id: 'tosti-luxe', soort: 'lunch', naam: 'Tosti met <kaas>, <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'tosti', ook: ['brood'], bereiding: 'bakken', smaken: ['hartig', 'knapperig'], drager: '<brood.lid>', hoofd: 'tosti',
      kies: { brood: ['Wit brood', 'Turks brood', 'Ciabatta'], kaas: ['Jonge kaas', 'Cheddar', 'Geraspte mozzarella', 'Emmentaler', 'Oude kaas'], beleg: ['Ham', 'Salami', 'Rauwe ham', 'Kipfiletplakken', 'Tonijn', 'Kruidenroomkaas', 'Brie'], rauw: ['Tomaten', 'Zongedroogde tomaten', 'Geroosterde paprika', 'Verse spinazie', 'Rucola', 'Augurken'] }, maat: { beleg: 0.75, rauw: 0.6 },
      vast: [['Pesto', 10, 'g'], ['Tomatenketchup', 15, 'ml']],
      stappen: ['<brood.doe> <rauw.doe>', 'Smeer {Pesto} dun uit over het brood. <beleg.doe> Leg er {KAAS} en de <rauw> op en klap dicht.', 'Bak de tosti in een droge koekenpan drie tot vier minuten per kant. Eet met {Tomatenketchup}.'],
      tijd: [10, 12], techniek: 0, pitten: 1, spullen: KOEK, extra: ['spatel'], handig: ['tosti-ijzer'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#d9a04e', strooi: '#c8452f'
    },
    {
      id: 'caprese', soort: 'lunch', naam: 'Caprese met <eiwit> en <brood>', keuken: 'italiaans', gerecht: 'salade', bereiding: 'koud', smaken: ['fris'], hoofd: 'kaas',
      kies: { eiwit: ['Mozzarella', 'Burrata', 'Mini-mozzarella'], groente: ['Tomaten', 'Cherrytomaten'], brood: ['Ciabatta', 'Stokbrood', 'Turks brood', 'Brood'] },
      vast: [['Verse basilicum', 5, 'g'], ['Balsamicoazijn', 5, 'ml'], ['Olijfolie', 10, 'ml'], ['Pijnboompitten', 5, 'g']],
      stappen: ['<groente.snij>', '<eiwit.koud> Leg {Verse basilicum} en {Pijnboompitten} erop en maak af met {Olijfolie}, {Balsamicoazijn}, peper en zout.', '<brood.doe> Eet dat erbij.'],
      tijd: [8, 8], techniek: 0, pitten: 0, spullen: MES, extra: ['schaal'], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'bord', vulling: '#c8452f', strooi: '#4f7d3a'
    },
    {
      id: 'aardappelsalade', soort: 'lunch', naam: 'Aardappelsalade met <eiwit> en <rauw>', keuken: 'nederlands', gerecht: 'salade', ook: ['aardappel'], bereiding: 'koud', smaken: ['fris', 'romig'],
      kies: { eiwit: ['Eieren', 'Hamblokjes', 'Gerookte makreel', 'Gerookte forel', 'Kapucijners', 'Tonijn', 'Rosbief', 'Zalm uit blik'], rauw: ['Radijs', 'Komkommer', 'Bleekselderij', 'Augurken', 'Kropsla', 'Veldsla'] }, maat: { eiwit: 0.8 },
      vast: [['Krieltjes', 200, 'g'], ['Mayonaise', 15, 'ml'], ['Magere yoghurt', 25, 'g'], ['Verse bieslook', 5, 'g'], ['Mosterd', 5, 'g']],
      stappen: ['Kook {Krieltjes} vijftien minuten, laat afkoelen en snijd ze doormidden.', '<rauw.doe>', 'Knip {Verse bieslook} fijn. Meng {Mayonaise}, {Magere yoghurt}, {Mosterd} en de bieslook en schep dit door de krieltjes en de <rauw>. <eiwit.koud>'],
      tijd: [10, 28], techniek: 0, pitten: 1, spullen: MES.concat([['kookpan', 1]]), extra: ['schaal'], mee: true, koud: true, bewaren: 1, vooraf: true, vorm: 'kom', vulling: '#f0e2a5', strooi: '#6f9a57'
    },
    {
      id: 'noedelsalade', soort: 'lunch', naam: 'Noedelsalade met <groente>, <eiwit> en <noot>', keuken: 'oost-aziatisch', gerecht: 'salade', ook: ['noedels'], bereiding: 'koud', smaken: ['fris', 'zoet'], pit: 1,
      kies: { groente: ['Komkommer', 'Wortels', 'Paprika', 'Edamame', 'Taugé', 'Sugarsnaps'], eiwit: ['Eieren', 'Surimi', 'Tonijn', 'Kipfiletplakken', 'Hamblokjes'], basis: ['Rijstnoedels', 'Mie', 'Noedels', 'Udonnoedels'], noot: ['Pinda’s', 'Cashewnoten', 'Sesamzaad'] }, maat: { groente: 0.6, eiwit: 0.8, basis: 0.8 },
      vast: [['Zoete chilisaus', 20, 'ml'], ['Sojasaus', 10, 'ml'], ['Limoenen', 0.25, 'stuks'], ['Sesamolie', 5, 'ml']],
      stappen: ['<basis.doe> Spoel koud.', '<groente.snij> <kookkort>', 'Meng {Zoete chilisaus}, {Sojasaus}, {Sesamolie} en het sap van {Limoenen} en schep dit door de noedels en de groente. <eiwit.koud> Strooi er {NOOT} over.'],
      tijd: [12, 16], techniek: 0, pitten: 1, spullen: met(MES.concat([['kookpan', 1]])), extra: ['schaal'], mee: true, koud: true, bewaren: 1, vooraf: true, vorm: 'kom', strooi: '#d2a05a'
    },
    {
      id: 'rogge', soort: 'lunch', naam: '<Brood> met <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['hartig', 'knapperig'], drager: '<brood.lid>',
      kies: { brood: ['Roggebrood', 'Rijstwafels', 'Beschuit'], beleg: ['Hüttenkäse', 'Kruidenroomkaas', 'Komijnekaas', 'Oude kaas', 'Haring', 'Gerookte makreel', 'Hummus', 'Avocado’s', 'Rookvlees', 'Smeerkaas', 'Ricotta'], rauw: ['Radijs', 'Komkommer', 'Cherrytomaten', 'Tomaten', 'Augurken', 'Bleekselderij', 'Koolrabi', 'Rucola'] },
      niet: { Haring: ['Rijstwafels', 'Beschuit', 'Cherrytomaten', 'Tomaten'], Beschuit: ['Avocado’s', 'Hummus'] },
      vast: [], stappen: ['<brood.doe>', '<rauw.doe>', '<beleg.doe> Eet de <rauw> erop of erbij.'],
      tijd: [5, 5], techniek: 0, pitten: 0, spullen: MES, mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', strooi: '#a9773f'
    },
    {
      id: 'bonen-toast', soort: 'lunch', naam: 'Witte bonen in tomatensaus op <brood> met <eiwit>', keuken: 'amerikaans', gerecht: 'brood', bereiding: 'bakken', smaken: ['hartig', 'zoet'], hoofd: 'bonen',
      kies: { brood: ['Wit brood', 'Brood', 'Turks brood'], eiwit: ['Eieren', 'Ontbijtspek', 'Knakworst', 'Vegaspekjes', 'Cheddar', 'Geraspte kaas'] }, maat: { brood: 0.7, eiwit: 0.6 },
      vast: [['Witte bonen in tomatensaus', 200, 'g'], ['Vloeibare margarine', 5, 'ml']],
      stappen: ['<brood.doe>', 'Verhit {Vloeibare margarine} in een koekenpan. <eiwitapart>', 'Warm {Witte bonen in tomatensaus} op in de pan. <eiwit.mee>', 'Schep de bonen op <brood.lid>. <eiwit.laat>'],
      tijd: [8, 12], techniek: 0, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1]], extra: ['spatel'], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#d2743f', strooi: '#f1b52e'
    },

    // ---------- Ontbijt ----------
    {
      id: 'pap-noten', soort: 'ontbijt', naam: 'Havermout met <drank>, <fruit> en <noot>', keuken: 'nederlands', gerecht: 'pap', bereiding: 'koken', smaken: ['zoet', 'romig'], hoofd: 'havermout',
      kies: { drank: ['Halfvolle melk', 'Haverdrink', 'Sojadrink', 'Volle melk', 'Magere melk', 'Amandeldrink'], fruit: ['Appels', 'Bananen', 'Peren', 'Blauwe bessen', 'Frambozen', 'Bramen', 'Diepvriesfruit', 'Perziken uit blik'], noot: ['Rozijnen', 'Walnoten', 'Amandelen', 'Lijnzaad', 'Chiazaad', 'Hazelnoten', 'Dadels', 'Ongezouten notenmix', 'Geraspte kokos', 'Gedroogde cranberry’s', 'Pompoenpitten', 'Zonnebloempitten', 'Gedroogde abrikozen'] },
      vast: [['Havermout', 45, 'g']],
      stappen: ['<fruit.doe>', 'Verwarm {DRANK} met {Havermout} op laag vuur. Roer vijf minuten tot het dik wordt.', 'Schep het fruit en {NOOT} erover.'],
      tijd: [8, 9], techniek: 0, pitten: 1, spullen: MES.concat([['kookpan', 1]]), extra: ['lepel'], handig: ['maatbeker'], mee: false, koud: false, bewaren: 1, vorm: 'kom', vulling: '#e9d9b4', strooi: '#a0703f'
    },
    {
      id: 'zuivel-noten', soort: 'ontbijt', naam: '<Zuivel> met <graan>, <fruit> en <noot>', keuken: 'nederlands', gerecht: 'pap', bereiding: 'koud', smaken: ['fris', 'knapperig', 'zoet'],
      kies: { zuivel: ['Volle yoghurt', 'Magere yoghurt', 'Halfvolle yoghurt', 'Volle kwark', 'Halfvolle kwark', 'Magere kwark', 'Skyr', 'Griekse yoghurt'], graan: ['Granola', 'Muesli', 'Cornflakes'], fruit: ['Aardbeien', 'Blauwe bessen', 'Frambozen', 'Bramen', 'Appels', 'Bananen', 'Mango’s', 'Ananas', 'Meloen', 'Granaatappels', 'Kaki’s', 'Grapefruits', 'Druiven', 'Diepvriesfruit', 'Perziken uit blik'], noot: ['Walnoten', 'Amandelen', 'Hazelnoten', 'Ongezouten notenmix', 'Zonnebloempitten', 'Pompoenpitten', 'Lijnzaad', 'Chiazaad', 'Geraspte kokos', 'Gedroogde cranberry’s', 'Rozijnen', 'Dadels'] }, maat: { graan: 0.8 },
      vast: [], stappen: ['<fruit.doe>', 'Schep {ZUIVEL} in een kom en verdeel {GRAAN}, het fruit en {NOOT} erover.'],
      tijd: [5, 5], techniek: 0, pitten: 0, spullen: MES, handig: ['weegschaal'], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'kom', strooi: '#a0703f'
    },
    {
      id: 'chiapudding', soort: 'ontbijt', naam: 'Chiapudding met yoghurt en <fruit>', keuken: 'amerikaans', gerecht: 'pap', bereiding: 'koud', smaken: ['fris', 'zoet'], hoofd: 'chia',
      kies: { drank: ['Sojadrink', 'Halfvolle melk', 'Haverdrink', 'Amandeldrink', 'Volle melk'], fruit: ['Mango’s', 'Aardbeien', 'Blauwe bessen', 'Frambozen', 'Bananen', 'Kiwi’s', 'Diepvriesfruit'] }, maat: { drank: 0.4 },
      vast: [['Chiazaad', 15, 'g'], ['Griekse yoghurt', 125, 'g'], ['Honing', 5, 'g']],
      stappen: ['Roer {Chiazaad}, {Griekse yoghurt} en {Honing} door {DRANK} in een bakje. Roer na tien minuten nog een keer.', 'Zet het een nacht in de koelkast.', '’s Ochtends: <fruit.doe> Doe het fruit erop.'],
      tijd: [6, 6], techniek: 0, pitten: 0, spullen: [['mes', 1]], extra: ['bakje'], mee: true, koud: true, bewaren: 2, vooraf: 'moet', vorm: 'kom', vulling: '#cfc7bb', strooi: '#4a4540'
    },
    {
      id: 'beschuit', soort: 'ontbijt', naam: '<Brood> met <beleg> en <fruit>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['zoet', 'knapperig'], drager: '<brood.lid>',
      kies: { brood: ['Beschuit', 'Rijstwafels', 'Roggebrood', 'Wit brood'], beleg: ['Jam', 'Pindakaas', 'Jonge kaas', 'Appelstroop', 'Smeerkaas', 'Hüttenkäse', 'Komijnekaas', 'Ricotta', 'Belegen kaas'], fruit: ['Appels', 'Peren', 'Bananen', 'Mandarijnen', 'Druiven', 'Aardbeien', 'Sinaasappels', 'Meloen', 'Kaki’s', 'Grapefruits'] },
      vast: [], stappen: ['<brood.doe> <beleg.doe>', '<fruit.doe> Eet het fruit erop of ernaast.'],
      tijd: [4, 4], techniek: 0, pitten: 0, spullen: [['mes', 1]], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', strooi: '#a9773f'
    },
    {
      id: 'ontbijtpannenkoekjes', soort: 'ontbijt', naam: 'Dikke pannenkoekjes met <fruit>', keuken: 'amerikaans', gerecht: 'pannenkoek', bereiding: 'bakken', smaken: ['zoet', 'romig'], hoofd: 'pannenkoek',
      kies: { fruit: ['Blauwe bessen', 'Bananen', 'Aardbeien', 'Appels', 'Frambozen', 'Diepvriesfruit', 'Bramen'] },
      vast: [['Zelfrijzend bakmeel', 60, 'g'], ['Karnemelk', 100, 'ml'], ['Eieren', 0.5, 'stuks', 'heel'], ['Honing', 10, 'g'], ['Vloeibare margarine', 5, 'ml']],
      stappen: ['Klop {Zelfrijzend bakmeel}, {Karnemelk} en {Eieren} tot een dik beslag.', '<fruit.doe>', 'Verhit {Vloeibare margarine} in een koekenpan en bak er kleine pannenkoekjes van. Keer ze als er belletjes komen.', 'Eet met het fruit en {Honing}.'],
      tijd: [15, 16], bij: 4, techniek: 1, pitten: 1, spullen: KOEK, extra: ['spatel', 'schaal'], handig: ['garde', 'maatbeker'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#eec98a', strooi: '#3f4a7d', hoofdkleur: '#d9a04e'
    },
    {
      id: 'ovenhavermout', soort: 'ontbijt', naam: 'Havermout uit de oven met <fruit> en <noot>', keuken: 'amerikaans', gerecht: 'pap', ook: ['ovenschotel'], bereiding: 'oven', smaken: ['zoet', 'knapperig'], hoofd: 'havermout',
      kies: { fruit: ['Appels', 'Bananen', 'Peren', 'Blauwe bessen', 'Diepvriesfruit', 'Bramen'], drank: ['Halfvolle melk', 'Haverdrink', 'Sojadrink', 'Magere melk'], noot: ['Walnoten', 'Hazelnoten', 'Amandelen', 'Rozijnen', 'Gedroogde abrikozen', 'Pompoenpitten'] }, maat: { drank: 0.5 },
      vast: [['Havermout', 50, 'g'], ['Bakpoeder', 1, 'g'], ['Kaneel', 1, 'g'], ['Eieren', 0.5, 'stuks', 'heel']],
      stappen: ['Verwarm de oven voor op 180 graden. <fruit.doe>', 'Meng {Havermout}, {Bakpoeder}, {Kaneel} en {NOOT}. Klop {Eieren} los met {DRANK} en roer alles door elkaar.', 'Doe het mengsel met het fruit in een ovenschaal en bak een half uur. Koud is het ook lekker.'],
      tijd: [9, 42], techniek: 0, pitten: 0, spullen: MES.concat(SCHAAL), extra: ['schaal'], mee: true, koud: true, bewaren: 3, vooraf: true, vorm: 'schaal', vulling: '#d9b07a', strooi: '#a0703f'
    }
  ];

  FE.gegevens.meerGerechten = { TABEL, KIES, NIET, OOK, SJABLONEN };
})(FE);
