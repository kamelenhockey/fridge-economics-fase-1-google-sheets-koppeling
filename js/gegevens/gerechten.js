/*
  Gerechten met vrije plekken. "Roerbak met <groente>, <eiwit> en <basis>" is één sjabloon, maar samen met alle keuzes zijn het er honderden.
  Zo kan de app het gerecht kiezen bij wat deze week goedkoop is, in plaats van andersom. Welke vulling het wordt, bepaalt js/plan/kansen.js.

  Elk ingevuld gerecht is een gewoon recept, zoals in recepten.js, met een vast ID: gerecht:<sjabloon>:<keuze>.<keuze>.<keuze>
  Een bewaarde week noemt dat ID. Verandert een sjabloon, geef het dan een nieuw id en laat het oude staan met uit: true.

  Hoeveelheden zijn per persoon. {Naam} wordt de hoeveelheid, <plek> de naam van je keuze en <plek.zin> een zin uit de tabel hieronder.
*/
(function (FE) {
  'use strict';

  const { ingredientId } = FE.kern.soorten;

  // ---------- Wat er op een vrije plek kan ----------
  // n: hoeveel per persoon. kort: zo heet het in de naam van het gerecht. werk: snijwerk van 0 tot 3.

  const GROENTE = {
    'Broccoli': { n: 225, kleur: '#4f7d3a', werk: 2, snij: 'Snijd {Broccoli} in roosjes.', kook: 6, bak: 7, oven: 25 },
    'Bloemkool': { n: 225, kleur: '#f2ead2', werk: 2, snij: 'Snijd {Bloemkool} in roosjes.', kook: 8, bak: 9, oven: 30 },
    'Spitskool': { n: 200, kleur: '#b9cf85', werk: 1, snij: 'Snijd {Spitskool} in reepjes.', kook: 6, bak: 6 },
    'Witte kool': { n: 200, kleur: '#e3e6c4', werk: 2, snij: 'Snijd {Witte kool} in dunne reepjes.', kook: 10, bak: 9 },
    'Rodekool': { n: 200, kleur: '#7b3b63', werk: 2, snij: 'Snijd {Rodekool} in dunne reepjes. Komt de kool uit een pot, dan is dat al gedaan.', kook: 25, bak: 12, apart: true },
    'Prei': { n: 200, kleur: '#a9cf8e', werk: 1, snij: 'Snijd {Prei} in ringen en was ze goed.', kook: 8, bak: 6 },
    'Champignons': { n: 150, saam: 'champignon', kleur: '#d8c3a0', werk: 1, snij: 'Veeg {Champignons} schoon en snijd ze in plakjes.', kook: 5, bak: 6 },
    'Sperziebonen': { n: 200, kleur: '#5f8f45', werk: 2, snij: 'Haal de puntjes van {Sperziebonen}.', kook: 10, bak: 10, oven: 25 },
    'Snijbonen': { n: 200, kleur: '#7fa650', werk: 1, snij: 'Snijd {Snijbonen} in dunne reepjes, als dat nog niet is gedaan.', kook: 10, bak: 9 },
    'Andijvie': { n: 200, kleur: '#93b85c', werk: 1, snij: 'Was {Andijvie} en snijd haar in dunne reepjes.', kook: 5, bak: 4 },
    'Witlof': { n: 200, kleur: '#efe9b8', werk: 1, snij: 'Snijd {Witlof} in stukken en haal het harde midden eruit.', kook: 10, bak: 8, oven: 25 },
    'Pompoen': { n: 225, kleur: '#e8943a', werk: 2, snij: 'Snijd {Pompoen} in blokjes.', kook: 12, bak: 12, oven: 30 },
    'Spruitjes': { n: 200, kleur: '#6f9a57', werk: 2, snij: 'Maak {Spruitjes} schoon en snijd ze doormidden.', kook: 12, bak: 11, oven: 30 },
    'Chinese kool': { n: 200, kleur: '#d5e0a5', werk: 1, snij: 'Snijd {Chinese kool} in reepjes.', kook: 5, bak: 4 },
    'Paksoi': { n: 200, kleur: '#7fa650', werk: 1, snij: 'Snijd {Paksoi} in repen en was ze.', kook: 4, bak: 4 },
    'Rode bieten': { n: 175, kleur: '#8a2347', werk: 1, snij: 'Snijd {Rode bieten} in blokjes.', kook: 6, bak: 6, oven: 20, apart: true },
    'Verse spinazie': { n: 175, saam: 'spinazie', kleur: '#4f7d3a', werk: 0, snij: 'Was {Verse spinazie}.', kook: 3, bak: 3 },
    'Spinazie': { n: 175, kleur: '#4f7d3a', werk: 0, snij: 'Laat {Spinazie} vast ontdooien.', kook: 6, bak: 6 },
    'Boerenkool': { n: 200, kleur: '#3f6b35', werk: 0, snij: 'Zet {Boerenkool} klaar.', kook: 15, bak: 10 },
    'Zuurkool': { n: 200, kleur: '#e9dfa4', werk: 0, snij: 'Laat {Zuurkool} uitlekken.', kook: 20, bak: 10 },
    'Doperwten': { n: 150, kleur: '#7fb347', werk: 0, snij: 'Zet {Doperwten} klaar.', kook: 5, bak: 5 },
    'Wokgroente': { n: 200, kleur: '#6f9a57', werk: 0, snij: 'Zet {Wokgroente} klaar.', kook: 4, bak: 5 },
    'Paprika': { n: 1, kleur: '#cf4f2c', werk: 1, snij: 'Snijd {Paprika} in reepjes.', kook: 6, bak: 7, oven: 25 },
    'Courgette': { n: 0.5, kleur: '#a9cf8e', werk: 1, snij: 'Snijd {Courgette} in blokjes.', kook: 5, bak: 6, oven: 20 },
    'Aubergine': { n: 0.5, kleur: '#5b3a5e', werk: 1, snij: 'Snijd {Aubergine} in blokjes.', kook: 8, bak: 10, oven: 30 },
    'Wortels': { n: 175, saam: 'wortel', kleur: '#e8843a', werk: 2, snij: 'Schil {Wortels} en snijd ze in dunne plakjes.', kook: 12, bak: 10, oven: 30 },
    'Tomaten': { n: 200, kleur: '#c8452f', werk: 1, snij: 'Snijd {Tomaten} in stukken.', kook: 5, bak: 5, oven: 20 },
    'Maïs': { n: 100, kleur: '#f0c840', werk: 0, snij: 'Laat {Maïs} uitlekken.', kook: 3, bak: 3 },
    'Komkommer': { n: 125, kleur: '#a9cf8e', werk: 1, snij: 'Snijd {Komkommer} in blokjes.' },
    'IJsbergsla': { n: 100, kleur: '#b9d68a', werk: 1, snij: 'Was {IJsbergsla} en snijd haar in reepjes.' }
  };

  // stuk: klein gesneden in de pan. heel: naast aardappelen en groente. mee: gaat er op het laatst bij. laat: komt er op het eind overheen. koud: door een salade. oven: minuten op 200 graden.
  const KIP = '#e6c79a';
  const VLEES = '#a0522d';
  const EIWIT = {
    'Kipfilet': { n: 125, kort: 'kip', hoofd: 'kip', kleur: KIP, stuk: 'Snijd {Kipfilet} in blokjes en bak ze in acht minuten bruin en goed gaar.', heel: 'Bak {Kipfilet} in twaalf minuten bruin en goed gaar. Keer halverwege.', oven: 25 },
    'Kipdijfilet': { n: 125, kort: 'kipdij', hoofd: 'kip', kleur: KIP, stuk: 'Snijd {Kipdijfilet} in stukken en bak ze in tien minuten bruin en goed gaar.', heel: 'Bak {Kipdijfilet} in veertien minuten bruin en goed gaar. Keer halverwege.', oven: 30 },
    'Kipdrumsticks': { n: 250, kort: 'drumsticks', hoofd: 'kip', kleur: '#b9773c', traag: 12, heel: 'Braad {Kipdrumsticks} met een deksel op de pan in 35 minuten bruin en goed gaar. Keer ze af en toe.', oven: 40 },
    'Kipgehakt': { n: 100, bord: 'kipgehaktbal', hoofd: 'gehakt', kleur: '#c98f4e', stuk: 'Bak {Kipgehakt} rul en goed gaar.', heel: 'Draai van {Kipgehakt} een gehaktbal per persoon en braad die in twintig minuten op laag vuur bruin en gaar.' },
    'Rundergehakt': { n: 100, bord: 'rundergehaktbal', hoofd: 'gehakt', kleur: '#a3422c', stuk: 'Bak {Rundergehakt} rul en goed gaar.', heel: 'Draai van {Rundergehakt} een gehaktbal per persoon en braad die in twintig minuten op laag vuur bruin en gaar.' },
    'Half-om-halfgehakt': { n: 100, kort: 'gehakt', bord: 'gehaktbal', hoofd: 'gehakt', kleur: VLEES, stuk: 'Bak {Half-om-halfgehakt} rul en goed gaar.', heel: 'Draai van {Half-om-halfgehakt} een gehaktbal per persoon en braad die in twintig minuten op laag vuur bruin en gaar.' },
    'Speklappen': { n: 110, kort: 'speklap', hoofd: 'varken', kleur: '#b5654a', stuk: 'Snijd {Speklappen} in reepjes en bak ze in tien minuten bruin en gaar.', heel: 'Bak {Speklappen} in twaalf minuten bruin en gaar. Keer ze een paar keer.', oven: 25 },
    'Spekblokjes': { n: 60, kort: 'spekjes', hoofd: 'varken', kleur: '#c9705a', stuk: 'Bak {Spekblokjes} in zes minuten knapperig.' },
    'Shoarmavlees': { n: 125, kort: 'shoarma', hoofd: 'varken', kleur: VLEES, stuk: 'Bak {Shoarmavlees} in acht minuten bruin en gaar.', oven: 20 },
    'Varkensfilet': { n: 120, hoofd: 'varken', kleur: '#d2a27c', stuk: 'Snijd {Varkensfilet} in reepjes en bak ze in zes minuten gaar.', heel: 'Bak {Varkensfilet} in acht minuten bruin en gaar. Keer halverwege.' },
    'Verse worst': { n: 120, kort: 'braadworst', hoofd: 'varken', kleur: '#a55a3c', stuk: 'Snijd {Verse worst} in plakjes en bak ze in tien minuten goed gaar.', heel: 'Braad {Verse worst} in vijftien minuten op laag vuur bruin en goed gaar.', oven: 25 },
    'Rookworst': { n: 90, hoofd: 'varken', kleur: '#a3422c', stuk: 'Snijd {Rookworst} in plakjes en bak ze vijf minuten.', mee: 'Snijd {Rookworst} in plakjes en laat ze tien minuten meewarmen.', oven: 20 },
    'Schnitzels': { n: 1, kort: 'schnitzel', hoofd: 'varken', kleur: '#c98f4e', heel: 'Bak {Schnitzels} in acht minuten goudbruin en gaar. Keer halverwege.' },
    'Ham': { n: 60, hoofd: 'varken', kleur: '#e3a59a', stuk: 'Snijd {Ham} in reepjes en bak ze twee minuten.', koud: 'Snijd {Ham} in reepjes.' },
    'Kipfiletplakken': { n: 50, kort: 'kipfilet', hoofd: 'kip', kleur: '#eed3b4', koud: 'Snijd {Kipfiletplakken} in reepjes.' },
    'Witvis': { n: 125, hoofd: 'vis', kleur: '#fbf3e4', bewaar: 1, stuk: 'Dep {Witvis} (ontdooid) droog, snijd in stukken en bak ze in zes minuten gaar.', heel: 'Dep {Witvis} (ontdooid) droog en bak in zes minuten gaar. Keer halverwege.', mee: 'Snijd {Witvis} (ontdooid) in stukken en laat ze de laatste acht minuten in de saus gaar worden.', oven: 18 },
    'Zalmfilet': { n: 110, kort: 'zalm', hoofd: 'vis', kleur: '#ee8f6a', bewaar: 1, stuk: 'Snijd {Zalmfilet} in blokjes en bak ze in vijf minuten gaar.', heel: 'Bak {Zalmfilet} in acht minuten gaar. Keer halverwege.', oven: 15 },
    'Garnalen': { n: 100, hoofd: 'vis', kleur: '#f0a58c', bewaar: 1, stuk: 'Bak {Garnalen} (ontdooid) in vier minuten gaar.' },
    'Tonijn': { n: 80, hoofd: 'vis', kleur: '#d9b08c', bewaar: 1, mee: 'Laat {Tonijn} uitlekken en warm hem de laatste twee minuten mee.', koud: 'Laat {Tonijn} uitlekken en schep hem erdoor.' },
    'Vissticks': { n: 5, hoofd: 'vis', kleur: '#e0a458', bewaar: 0, heel: 'Bak {Vissticks} in tien minuten krokant en gaar. Keer ze af en toe.' },
    'Eieren': { n: 2, kort: 'ei', heleStuks: true, hoofd: 'ei', kleur: '#f1b52e', bewaar: 1, stuk: 'Klop {Eieren} los en bak ze al roerend gaar.', heel: 'Bak {Eieren} in vier minuten.', koud: 'Kook {Eieren} in acht minuten hard en snijd ze in parten.' },
    'Tofu': { n: 125, hoofd: 'tofu', kleur: '#f4e7c4', stuk: 'Snijd {Tofu} in blokjes en bak ze in acht minuten goudbruin.', oven: 25 },
    'Tempeh': { n: 100, hoofd: 'tofu', kleur: '#d8b98a', stuk: 'Snijd {Tempeh} in blokjes en bak ze in acht minuten goudbruin.' },
    'Vegetarisch gehakt': { n: 90, kort: 'vegagehakt', hoofd: 'vega', kleur: '#a8663c', stuk: 'Bak {Vegetarisch gehakt} in zes minuten rul en bruin.' },
    'Falafel': { n: 100, hoofd: 'kikkererwten', kleur: '#a07a3c', stuk: 'Bak {Falafel} in zes minuten rondom bruin.', oven: 15 },
    'Feta': { n: 50, hoofd: 'kaas', kleur: '#fffdf4', laat: 'Verkruimel {Feta} erover.', koud: 'Verkruimel {Feta} erover.', oven: 10 },
    'Mozzarella': { n: 62, hoofd: 'kaas', kleur: '#fffaf0', laat: 'Scheur {Mozzarella} in stukjes en verdeel ze erover.', koud: 'Scheur {Mozzarella} in stukjes en verdeel ze erover.' },
    'Geitenkaas': { n: 45, hoofd: 'kaas', kleur: '#fbf6e6', laat: 'Verkruimel {Geitenkaas} erover.', koud: 'Verkruimel {Geitenkaas} erover.', oven: 10 },
    'Geraspte kaas': { n: 40, kort: 'kaas', hoofd: 'kaas', kleur: '#f0c75e', laat: 'Strooi {Geraspte kaas} erover.' },
    'Kikkererwten': { n: 120, hoofd: 'kikkererwten', kleur: '#e9cf97', mee: 'Spoel {Kikkererwten} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Kikkererwten} af en schep ze erdoor.', oven: 20 },
    'Linzen': { n: 120, hoofd: 'linzen', kleur: '#8a6b3f', mee: 'Spoel {Linzen} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Linzen} af en schep ze erdoor.' },
    'Kidneybonen': { n: 120, hoofd: 'bonen', kleur: '#8f2f22', mee: 'Spoel {Kidneybonen} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Kidneybonen} af en schep ze erdoor.' },
    'Zwarte bonen': { n: 120, hoofd: 'bonen', kleur: '#3b2b2b', mee: 'Spoel {Zwarte bonen} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Zwarte bonen} af en schep ze erdoor.' },
    'Bruine bonen': { n: 120, hoofd: 'bonen', kleur: '#8a5a35', mee: 'Spoel {Bruine bonen} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Bruine bonen} af en schep ze erdoor.' },
    'Witte bonen': { n: 120, hoofd: 'bonen', kleur: '#f2ead2', mee: 'Spoel {Witte bonen} af en laat ze vijf minuten meewarmen.', koud: 'Spoel {Witte bonen} af en schep ze erdoor.' }
  };

  const kook = function (naam, n, kleur, x) { return Object.assign({ n: n, kleur: kleur, doe: 'Kook {' + naam + '} gaar en giet af.' }, x); };
  const BASIS = {
    'Rijst': kook('Rijst', 75, '#f5efe0'), 'Zilvervliesrijst': kook('Zilvervliesrijst', 75, '#d9c39a', { traag: 12 }),
    'Mie': kook('Mie', 75, '#eccf7a'), 'Noedels': kook('Noedels', 75, '#e6c98a'),
    'Penne': kook('Penne', 100, '#eec56b'), 'Volkoren penne': kook('Volkoren penne', 100, '#c79a5b'), 'Fusilli': kook('Fusilli', 100, '#eec56b'), 'Macaroni': kook('Macaroni', 100, '#eec56b'),
    'Spaghetti': kook('Spaghetti', 100, '#eec56b'), 'Volkoren spaghetti': kook('Volkoren spaghetti', 100, '#c79a5b'),
    'Gnocchi': { n: 200, kleur: '#f0dfae', doe: 'Kook {Gnocchi} tot ze boven komen drijven en giet af.' },
    'Couscous': { n: 70, kleur: '#eacb7c', doe: 'Giet kokend water op {Couscous} tot het net onder staat en wacht vijf minuten.' },
    'Bulgur': kook('Bulgur', 70, '#d9b46a'), 'Quinoa': { n: 70, kleur: '#e8d9b0', doe: 'Spoel {Quinoa} af en kook haar in vijftien minuten gaar.' },
    'Aardappelen': { n: 300, kleur: '#ecd58c', doe: 'Schil {Aardappelen}, snijd ze in stukken en kook ze twintig minuten.', blok: 'Was {Aardappelen} goed en snijd ze in blokjes.', plak: 'Schil {Aardappelen} en snijd ze in dunne plakken.' },
    'Krieltjes': { n: 275, kleur: '#e8c97a', doe: 'Kook {Krieltjes} vijftien minuten.', blok: 'Snijd {Krieltjes} doormidden.', plak: 'Snijd {Krieltjes} in plakjes.' },
    'Zoete aardappelen': { n: 275, kleur: '#e2863a', doe: 'Schil {Zoete aardappelen}, snijd ze in stukken en kook ze vijftien minuten.', blok: 'Schil {Zoete aardappelen} en snijd ze in blokjes.', plak: 'Schil {Zoete aardappelen} en snijd ze in dunne plakken.' },
    'Naanbrood': { n: 1, kort: 'naan', kleur: '#eacb95', doe: 'Verwarm {Naanbrood} kort in een droge pan of de oven.' }
  };

  // Rauw bij brood, een wrap of een salade: kleinere hoeveelheden.
  const RAUW = {
    'Tomaten': { n: 100, kort: 'tomaat', kleur: '#c8452f', werk: 1, doe: 'Snijd {Tomaten} in plakjes.' },
    'Komkommer': { n: 100, kleur: '#a9cf8e', werk: 1, doe: 'Snijd {Komkommer} in plakjes.' },
    'Paprika': { n: 0.5, kleur: '#cf4f2c', werk: 1, doe: 'Snijd {Paprika} in reepjes.' },
    'Wortels': { n: 80, kort: 'wortel', kleur: '#e8843a', werk: 1, doe: 'Schil {Wortels} en rasp ze of snijd ze in dunne reepjes.' },
    'IJsbergsla': { n: 50, kort: 'sla', kleur: '#b9d68a', werk: 0, doe: 'Was {IJsbergsla} en scheur de blaadjes klein.' },
    'Verse spinazie': { n: 40, kort: 'spinazie', kleur: '#4f7d3a', werk: 0, doe: 'Was {Verse spinazie}.' },
    'Rode bieten': { n: 80, kleur: '#8a2347', werk: 1, doe: 'Snijd {Rode bieten} in plakjes.' }
  };
  // doe: <drager> wordt het brood, de wrap of de crackers
  const BELEG = {
    'Kipfiletplakken': { n: 45, kort: 'kipfilet', hoofd: 'kip', kleur: '#eed3b4', doe: 'Beleg <drager> met {Kipfiletplakken}.' },
    'Ham': { n: 45, hoofd: 'varken', kleur: '#e3a59a', doe: 'Beleg <drager> met {Ham}.' },
    'Belegen kaas': { n: 45, kort: 'kaas', hoofd: 'kaas', kleur: '#f0c75e', doe: 'Beleg <drager> met {Belegen kaas}.' },
    'Hüttenkäse': { n: 90, hoofd: 'kaas', kleur: '#fffdf4', doe: 'Verdeel {Hüttenkäse} over <drager>.' },
    'Roomkaas': { n: 35, hoofd: 'kaas', kleur: '#fffaf0', doe: 'Besmeer <drager> met {Roomkaas}.' },
    'Geitenkaas': { n: 40, hoofd: 'kaas', kleur: '#fbf6e6', doe: 'Verdeel {Geitenkaas} over <drager>.' },
    'Hummus': { n: 60, hoofd: 'kikkererwten', kleur: '#e0c48a', doe: 'Besmeer <drager> met {Hummus}.' },
    'Eieren': { n: 1, kort: 'ei', heleStuks: true, hoofd: 'ei', kleur: '#f1b52e', kookt: true, doe: 'Kook {Eieren} in acht minuten hard, snijd in plakjes en verdeel ze over <drager>.' },
    'Tonijn': { n: 70, hoofd: 'vis', kleur: '#d9b08c', doe: 'Laat {Tonijn} uitlekken en verdeel hem over <drager>.' },
    'Avocado’s': { n: 0.5, kort: 'avocado', hoofd: 'avocado', kleur: '#a9c35a', doe: 'Prak {Avocado’s} en verdeel over <drager>.' },
    'Pindakaas': { n: 30, hoofd: 'pindakaas', kleur: '#b9773c', doe: 'Besmeer <drager> met {Pindakaas}.' },
    'Jam': { n: 30, hoofd: 'jam', kleur: '#b0304a', doe: 'Besmeer <drager> met {Jam}.' }
  };
  const FRUIT = {
    'Appels': { n: 1, kort: 'appel', kleur: '#c8452f', werk: 1, doe: 'Snijd {Appels} in blokjes.' },
    'Peren': { n: 1, kort: 'peer', kleur: '#c5c45a', werk: 1, doe: 'Snijd {Peren} in blokjes.' },
    'Bananen': { n: 1, kort: 'banaan', kleur: '#f2d675', werk: 0, doe: 'Snijd {Bananen} in plakjes.' },
    'Sinaasappels': { n: 1, kort: 'sinaasappel', kleur: '#ee9a3a', werk: 1, doe: 'Pel {Sinaasappels} en snijd in stukjes.' },
    'Mandarijnen': { n: 2, kort: 'mandarijn', kleur: '#ee8a2a', werk: 0, doe: 'Pel {Mandarijnen}.' },
    'Kiwi’s': { n: 2, kort: 'kiwi', kleur: '#8fb84a', werk: 1, doe: 'Schil {Kiwi’s} en snijd ze in plakjes.' },
    'Druiven': { n: 100, kleur: '#7fa650', werk: 0, doe: 'Was {Druiven}.' },
    'Diepvriesfruit': { n: 100, kort: 'fruit uit de vriezer', kleur: '#8a2347', werk: 0, doe: 'Laat {Diepvriesfruit} ontdooien.' }
  };
  const ZUIVEL = {
    'Magere kwark': { n: 200, kort: 'kwark', hoofd: 'kwark', kleur: '#fbf8ef' }, 'Halfvolle yoghurt': { n: 200, kort: 'yoghurt', hoofd: 'yoghurt', kleur: '#f7f0dd' },
    'Skyr': { n: 200, hoofd: 'skyr', kleur: '#fdfaf2' }, 'Griekse yoghurt': { n: 150, hoofd: 'yoghurt', kleur: '#fffdf6' }
  };
  const GRAAN = { 'Muesli': { n: 40, kleur: '#d9a95b' }, 'Havermout': { n: 40, kleur: '#c79a5b' } };
  const TABEL = { groente: GROENTE, eiwit: EIWIT, basis: BASIS, rauw: RAUW, beleg: BELEG, fruit: FRUIT, zuivel: ZUIVEL, graan: GRAAN, bonen: EIWIT };

  // ---------- De sjablonen ----------
  // kies: de vrije plekken. vast: wat er altijd in zit. maat: een kleinere portie van een keuze. niet: wat niet bij elkaar past. drager: waar het beleg op gaat.
  // tijd: [actief, totaal]. ook, extra, handig: zie recepten.js bij ookGerecht, afwas en handig.

  const RIJST = ['Rijst', 'Zilvervliesrijst'];
  const MIE = ['Mie', 'Noedels'];
  const KORT = ['Penne', 'Volkoren penne', 'Fusilli', 'Macaroni'];
  const LANG = ['Spaghetti', 'Volkoren spaghetti'];
  const GEHAKT = ['Half-om-halfgehakt', 'Rundergehakt', 'Kipgehakt', 'Vegetarisch gehakt'];
  const PAN2 = [['kookpan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]];
  const HAP2 = [['kookpan', 1], ['hapjespan', 1], ['mes', 1], ['snijplank', 1]];
  const WOK2 = [['kookpan', 1], ['wok', 1], ['mes', 1], ['snijplank', 1]];
  const MES = [['mes', 1], ['snijplank', 1]];
  const met = function (lijst) { return lijst.concat([['vergiet', 1]]); };
  const vuil = function (spullen, erbij) { return spullen.map(function (s) { return s[0].replace('-', ' '); }).concat(erbij || []); };

  const SJABLONEN = [
    // ---------- Avondeten ----------
    {
      id: 'roerbak', naam: 'Roerbak met <groente>, <eiwit> en <basis>', keuken: 'oost-aziatisch', gerecht: 'rijst', bereiding: 'wokken', smaken: ['hartig', 'knapperig'],
      kies: { groente: ['Broccoli', 'Spitskool', 'Paksoi', 'Chinese kool', 'Wokgroente', 'Paprika', 'Sperziebonen', 'Prei', 'Wortels', 'Champignons', 'Witte kool'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Varkensfilet', 'Speklappen', 'Tofu', 'Tempeh', 'Garnalen', 'Eieren'], basis: RIJST.concat(MIE) },
      vast: [['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Sojasaus', 15, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een wok. <eiwit.stuk> Schep uit de pan.', 'Roerbak de ui, de knoflook en de groente <groente.bak> minuten. Doe {Sojasaus} en de rest erbij en schep om.'],
      tijd: [18, 24], techniek: 2, pitten: 2, spullen: met(WOK2), extra: ['spatel'], mee: true, koud: true, bewaren: 1, vorm: 'kom', strooi: '#5a3a22'
    },
    {
      id: 'satesaus', naam: '<Basis> met satésaus, <groente> en <eiwit>', keuken: 'oost-aziatisch', gerecht: 'pasta', bereiding: 'wokken', smaken: ['hartig', 'romig'],
      kies: { groente: ['Broccoli', 'Spitskool', 'Paksoi', 'Chinese kool', 'Wokgroente', 'Paprika', 'Sperziebonen', 'Wortels', 'Prei'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Varkensfilet', 'Tofu', 'Tempeh'], basis: MIE.concat(RIJST) },
      vast: [['Pindakaas', 35, 'g'], ['Ketjap', 15, 'ml'], ['Knoflook', 4, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een wok. <eiwit.stuk>', 'Bak de groente en de knoflook <groente.bak> minuten mee.', 'Roer {Pindakaas} en {Ketjap} los met 50 ml heet water per persoon en schep de saus door alles.'],
      tijd: [18, 24], techniek: 1, pitten: 2, spullen: met(WOK2), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'kom', strooi: '#b9773c'
    },
    {
      id: 'nasi', naam: 'Nasi met <groente> en <eiwit>', keuken: 'oost-aziatisch', gerecht: 'rijst', bereiding: 'wokken', smaken: ['hartig', 'kruidig'], pit: 1,
      kies: { groente: ['Prei', 'Spitskool', 'Witte kool', 'Wokgroente', 'Chinese kool', 'Wortels', 'Paprika', 'Doperwten'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Spekblokjes', 'Ham', 'Varkensfilet', 'Eieren', 'Tofu', 'Garnalen'], basis: RIJST },
      vast: [['Uien', 50, 'g'], ['Nasikruiden', 25, 'g'], ['Ketjap', 10, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een wok. <eiwit.stuk>', 'Bak de ui en {Nasikruiden} twee minuten mee. Doe de groente erbij en bak <groente.bak> minuten.', 'Schep de rijst en {Ketjap} erdoor en bak nog drie minuten.'],
      tijd: [20, 28], techniek: 1, pitten: 2, spullen: WOK2, extra: ['spatel'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#5a3a22'
    },
    {
      id: 'bami', naam: 'Bami met <groente> en <eiwit>', keuken: 'oost-aziatisch', gerecht: 'pasta', bereiding: 'wokken', smaken: ['hartig', 'kruidig'], pit: 1,
      kies: { groente: ['Prei', 'Spitskool', 'Witte kool', 'Wokgroente', 'Chinese kool', 'Wortels', 'Paprika', 'Champignons'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Spekblokjes', 'Ham', 'Varkensfilet', 'Eieren', 'Tofu'], basis: MIE },
      vast: [['Uien', 50, 'g'], ['Nasikruiden', 25, 'g'], ['Ketjap', 10, 'ml'], ['Olijfolie', 10, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een wok. <eiwit.stuk>', 'Bak de ui en {Nasikruiden} twee minuten mee. Doe de groente erbij en bak <groente.bak> minuten.', 'Schep de <basis> en {Ketjap} erdoor en bak nog drie minuten.'],
      tijd: [18, 24], techniek: 1, pitten: 2, spullen: met(WOK2), extra: ['spatel'], mee: true, koud: false, bewaren: 1, vorm: 'bord', strooi: '#5a3a22'
    },
    {
      id: 'pasta-tomaat', naam: '<Basis> met tomatensaus, <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'stoven', smaken: ['hartig', 'kruidig'],
      kies: { groente: ['Courgette', 'Paprika', 'Aubergine', 'Champignons', 'Spinazie', 'Verse spinazie', 'Wortels', 'Broccoli', 'Prei'], eiwit: GEHAKT.concat(['Verse worst', 'Spekblokjes', 'Linzen', 'Tonijn', 'Mozzarella', 'Geraspte kaas']), basis: KORT.concat(LANG) },
      vast: [['Tomatenblokjes', 200, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Italiaanse kruiden', 1, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de ui, de knoflook en de groente <groente.bak> minuten.', 'Doe {Tomatenblokjes} en {Italiaanse kruiden} erbij en laat een kwartier pruttelen. <eiwit.mee>', '<basis.doe> Meng met de saus. <eiwit.laat>'],
      tijd: [18, 32], techniek: 1, pitten: 2, spullen: met(HAP2), extra: ['lepel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#fff6dc'
    },
    {
      id: 'pasta-room', naam: '<Basis> met roomsaus, <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { groente: ['Broccoli', 'Prei', 'Champignons', 'Spinazie', 'Verse spinazie', 'Doperwten', 'Courgette', 'Spitskool'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Spekblokjes', 'Ham', 'Zalmfilet', 'Garnalen', 'Tonijn'], basis: KORT.concat(LANG) },
      vast: [['Kookroom', 100, 'ml'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de ui, de knoflook en de groente <groente.bak> minuten.', 'Doe {Kookroom} erbij en laat drie minuten zacht koken. <eiwit.mee> Meng de pasta erdoor.'],
      tijd: [17, 24], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#6f9a57'
    },
    {
      id: 'pasta-pesto', naam: '<Basis> met pesto, <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['kruidig', 'fris'],
      kies: { groente: ['Sperziebonen', 'Broccoli', 'Courgette', 'Tomaten', 'Verse spinazie', 'Spinazie', 'Doperwten', 'Paprika'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Mozzarella', 'Tonijn', 'Geitenkaas', 'Feta', 'Kikkererwten', 'Zalmfilet', 'Spekblokjes'], basis: KORT.concat(LANG) },
      vast: [['Pesto', 35, 'g'], ['Knoflook', 4, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de knoflook en de groente <groente.bak> minuten. <eiwit.mee>', 'Schep de pasta en {Pesto} erdoor. <eiwit.laat>'],
      tijd: [14, 20], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: true, bewaren: 2, vorm: 'bord', strooi: '#4f7d3a'
    },
    {
      id: 'macaronischotel', naam: 'Pasta uit de oven met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'ovenschotel', ook: ['pasta'], bereiding: 'oven', smaken: ['hartig', 'romig'],
      kies: { groente: ['Prei', 'Paprika', 'Champignons', 'Courgette', 'Broccoli', 'Verse spinazie', 'Aubergine'], eiwit: GEHAKT.concat(['Ham', 'Spekblokjes', 'Tonijn', 'Kipfilet']), basis: ['Macaroni', 'Penne', 'Volkoren penne', 'Fusilli'] },
      vast: [['Tomatenblokjes', 200, 'g'], ['Geraspte kaas', 40, 'g'], ['Uien', 50, 'g'], ['Italiaanse kruiden', 1, 'g'], ['Olijfolie', 5, 'ml']], maat: { basis: 0.85 },
      stappen: ['Verwarm de oven voor op 200 graden. <basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten.', 'Doe {Tomatenblokjes} en {Italiaanse kruiden} erbij. <eiwit.mee>', 'Meng de pasta met de saus in een ovenschaal, strooi er {Geraspte kaas} over en bak twintig minuten.'],
      tijd: [20, 48], techniek: 1, pitten: 2, spullen: met(HAP2).concat([['oven', 1], ['ovenschaal', 1]]), mee: true, koud: false, bewaren: 2, vorm: 'schaal', strooi: '#f0c75e'
    },
    {
      id: 'lasagne', naam: 'Lasagne met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'ovenschotel', ook: ['pasta'], bereiding: 'oven', smaken: ['hartig', 'romig'],
      kies: { groente: ['Courgette', 'Spinazie', 'Verse spinazie', 'Aubergine', 'Champignons', 'Paprika', 'Prei', 'Pompoen'], eiwit: GEHAKT.concat(['Linzen', 'Kikkererwten']) },
      vast: [['Lasagnebladen', 80, 'g'], ['Tomatenblokjes', 200, 'g'], ['Halfvolle melk', 150, 'ml'], ['Bloem', 12, 'g'], ['Boter', 12, 'g'], ['Geraspte kaas', 35, 'g'], ['Uien', 50, 'g']],
      stappen: ['Verwarm de oven voor op 190 graden. Snijd {Uien} fijn. <groente.snij>', 'Verhit een hapjespan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten, doe {Tomatenblokjes} erbij en laat tien minuten pruttelen. <eiwit.mee>', 'Smelt {Boter} in een tweede pan, roer {Bloem} erdoor en giet er al roerend {Halfvolle melk} bij tot je een gladde saus hebt.', 'Leg om en om de tomatensaus, {Lasagnebladen} en de witte saus in een ovenschaal. Eindig met {Geraspte kaas}.', 'Bak 35 minuten en laat vijf minuten rusten.'],
      tijd: [30, 75], techniek: 2, pitten: 2, spullen: HAP2.concat([['oven', 1], ['ovenschaal', 1]]), extra: ['lepel'], handig: ['garde'], mee: true, koud: false, bewaren: 3, vorm: 'schaal', vulling: '#e2963a', strooi: '#f0c75e', hoofdkleur: '#eec56b'
    },
    {
      id: 'agv', naam: '<eiwit.bord> met <groente> en <basis>', keuken: 'nederlands', gerecht: 'aardappel', bereiding: 'bakken', smaken: ['hartig'],
      kies: { groente: ['Broccoli', 'Bloemkool', 'Sperziebonen', 'Snijbonen', 'Spruitjes', 'Wortels', 'Doperwten', 'Witlof', 'Rode bieten', 'Rodekool'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kipdrumsticks', 'Speklappen', 'Varkensfilet', 'Verse worst', 'Schnitzels', 'Half-om-halfgehakt', 'Rundergehakt', 'Vissticks', 'Witvis', 'Zalmfilet', 'Eieren'], basis: ['Aardappelen', 'Krieltjes', 'Zoete aardappelen'] },
      niet: { Rodekool: ['Vissticks', 'Witvis', 'Zalmfilet', 'Eieren'], 'Rode bieten': ['Vissticks', 'Eieren'], Witlof: ['Vissticks', 'Eieren'] },
      vast: [['Boter', 10, 'g']],
      stappen: ['<basis.doe>', '<groente.snij> <kookmee>', 'Smelt {Boter} in een koekenpan. <eiwit.heel>'],
      tijd: [18, 32], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel'], handig: ['vergiet'], mee: false, koud: false, bewaren: 2, vorm: 'bord', strooi: '#6f9a57'
    },
    {
      id: 'stamppot', naam: '<groente.saam>stamppot met <eiwit>', keuken: 'nederlands', gerecht: 'aardappel', ook: ['eenpans'], bereiding: 'eenpans', smaken: ['hartig', 'romig'],
      kies: { groente: ['Boerenkool', 'Andijvie', 'Zuurkool', 'Wortels', 'Spruitjes', 'Witlof', 'Prei', 'Verse spinazie', 'Snijbonen'], eiwit: ['Rookworst', 'Spekblokjes', 'Speklappen', 'Verse worst', 'Half-om-halfgehakt', 'Vegetarisch gehakt', 'Geraspte kaas', 'Witte bonen', 'Bruine bonen'] },
      vast: [['Aardappelen', 300, 'g'], ['Uien', 50, 'g'], ['Halfvolle melk', 40, 'ml'], ['Boter', 10, 'g']],
      stappen: ['Schil {Aardappelen} en snijd ze in stukken. Snijd {Uien} in ringen. <groente.snij>', 'Kook de aardappelen en de ui twintig minuten in een grote pan. Doe de groente er de laatste <groente.kook> minuten bij. <eiwit.mee>', '<eiwit.stuk>', 'Giet af en stamp met {Halfvolle melk} en {Boter}. <eiwit.laat>'],
      tijd: [18, 32], techniek: 1, pitten: 2, spullen: [['grote-pan', 1], ['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['stamper'], handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#e8dca0', strooi: '#a3422c'
    },
    {
      id: 'ovenplaat', naam: '<Eiwit> van de bakplaat met <groente> en <basis>', keuken: 'mediterraan', gerecht: 'aardappel', ook: ['ovenschotel'], bereiding: 'oven', smaken: ['kruidig', 'hartig'],
      kies: { groente: ['Paprika', 'Courgette', 'Broccoli', 'Bloemkool', 'Pompoen', 'Spruitjes', 'Wortels', 'Aubergine', 'Rode bieten', 'Tomaten', 'Witlof', 'Sperziebonen'], eiwit: ['Kipdijfilet', 'Kipfilet', 'Kipdrumsticks', 'Verse worst', 'Speklappen', 'Shoarmavlees', 'Zalmfilet', 'Witvis', 'Feta', 'Geitenkaas', 'Kikkererwten', 'Falafel', 'Tofu'], basis: ['Aardappelen', 'Krieltjes', 'Zoete aardappelen'] },
      vast: [['Uien', 50, 'g'], ['Paprikapoeder', 2, 'g'], ['Olijfolie', 15, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. <basis.blok> <groente.snij> Snijd {Uien} in parten.', 'Meng de <basis> met {Olijfolie} en {Paprikapoeder} op een bakplaat en bak in totaal veertig minuten.', '<ovengroente>', '<oveneiwit>'],
      tijd: [12, 52], techniek: 0, pitten: 0, spullen: [['oven', 1], ['bakplaat', 1], ['mes', 1], ['snijplank', 1]], mee: true, koud: false, bewaren: 2, vorm: 'schaal', strooi: '#6f9a57'
    },
    {
      id: 'curry', naam: 'Curry met <groente>, <eiwit> en <basis>', keuken: 'indiaas', gerecht: 'curry', ook: ['rijst'], bereiding: 'stoven', smaken: ['kruidig', 'romig', 'pittig'], pit: 1,
      kies: { groente: ['Bloemkool', 'Sperziebonen', 'Pompoen', 'Paprika', 'Verse spinazie', 'Spinazie', 'Broccoli', 'Wortels', 'Doperwten', 'Aubergine', 'Courgette'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kikkererwten', 'Linzen', 'Tofu', 'Garnalen', 'Witvis', 'Varkensfilet'], basis: ['Rijst', 'Zilvervliesrijst', 'Naanbrood'] },
      vast: [['Kokosmelk', 100, 'ml'], ['Currypasta', 20, 'g'], ['Uien', 50, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de ui en {Currypasta} twee minuten.', 'Doe de groente en {Kokosmelk} erbij en laat <groente.sudder> minuten pruttelen. <eiwit.mee>'],
      tijd: [15, 28], techniek: 1, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#e2a63a', strooi: '#fffaf0'
    },
    {
      id: 'kerrie', naam: 'Kerrierijst met <groente> en <eiwit>', keuken: 'nederlands', gerecht: 'rijst', bereiding: 'bakken', smaken: ['romig', 'kruidig'],
      kies: { groente: ['Prei', 'Bloemkool', 'Spitskool', 'Sperziebonen', 'Doperwten', 'Broccoli', 'Witte kool', 'Wortels'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kipgehakt', 'Half-om-halfgehakt', 'Ham', 'Kikkererwten', 'Witvis'], basis: RIJST },
      vast: [['Kerriepoeder', 3, 'g'], ['Kookroom', 75, 'ml'], ['Uien', 50, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de ui, {Kerriepoeder} en de groente <groente.bak> minuten mee.', 'Doe {Kookroom} erbij en laat vijf minuten zacht koken. <eiwit.mee> Serveer met de rijst.'],
      tijd: [16, 26], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 2, vorm: 'bord', strooi: '#e2a63a'
    },
    {
      id: 'chili', naam: 'Chili met <bonen>, <groente> en <eiwit>', keuken: 'mexicaans', gerecht: 'rijst', bereiding: 'stoven', smaken: ['kruidig', 'pittig', 'hartig'], pit: 2,
      kies: { groente: ['Paprika', 'Maïs', 'Courgette', 'Wortels', 'Champignons', 'Aubergine'], eiwit: GEHAKT.concat(['Verse worst', 'Geraspte kaas']), bonen: ['Kidneybonen', 'Zwarte bonen', 'Bruine bonen'], basis: RIJST },
      vast: [['Tomatenblokjes', 200, 'g'], ['Uien', 50, 'g'], ['Knoflook', 4, 'g'], ['Chilikruiden', 4, 'g'], ['Olijfolie', 5, 'ml']], maat: { basis: 0.8, eiwit: 0.75, bonen: 0.85 },
      stappen: ['<basis.doe>', 'Snijd {Uien} en {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een hapjespan. <eiwit.stuk> Bak de ui, de knoflook, {Chilikruiden} en de groente <groente.bak> minuten mee.', 'Doe {Tomatenblokjes} erbij en laat een kwartier pruttelen. <bonen.mee> <eiwit.laat>'],
      tijd: [17, 34], techniek: 1, pitten: 2, spullen: HAP2, extra: ['lepel'], handig: ['rijstkoker'], mee: true, koud: false, bewaren: 3, vorm: 'bord', vulling: '#a3422c', strooi: '#fffaf0'
    },
    {
      id: 'wraps', naam: 'Wraps met <eiwit>, <bonen> en <groente>', keuken: 'mexicaans', gerecht: 'wrap', bereiding: 'bakken', smaken: ['kruidig', 'fris'], pit: 1,
      kies: { groente: ['Paprika', 'Tomaten', 'IJsbergsla', 'Komkommer', 'Spitskool', 'Maïs', 'Courgette'], eiwit: GEHAKT.concat(['Kipfilet', 'Kipdijfilet', 'Shoarmavlees', 'Geraspte kaas', 'Falafel']), bonen: ['Kidneybonen', 'Zwarte bonen'] },
      vast: [['Wraps', 2, 'stuks', 'heel'], ['Halfvolle yoghurt', 50, 'g'], ['Chilikruiden', 4, 'g'], ['Olijfolie', 5, 'ml']], maat: { eiwit: 0.8, bonen: 0.6 },
      stappen: ['<groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Roer {Chilikruiden} erdoor. <bonen.mee> <groentemee>', 'Verwarm {Wraps} kort in een droge pan of de magnetron.', 'Vul de wraps, schep er {Halfvolle yoghurt} op en rol ze op. <eiwit.laat>'],
      tijd: [18, 20], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], mee: true, koud: true, bewaren: 1, vorm: 'wrap', vulling: '#ecd3a0', strooi: '#d8bd86'
    },
    {
      id: 'pita', naam: 'Pita met <eiwit>, <groente> en yoghurtsaus', keuken: 'midden-oosters', gerecht: 'brood', bereiding: 'bakken', smaken: ['kruidig', 'fris', 'knapperig'], pit: 1,
      kies: { groente: ['IJsbergsla', 'Komkommer', 'Tomaten', 'Rodekool', 'Witte kool', 'Paprika'], eiwit: ['Shoarmavlees', 'Kipdijfilet', 'Kipfilet', 'Falafel', 'Varkensfilet', 'Tofu', 'Half-om-halfgehakt'] },
      vast: [['Pitabroodjes', 2, 'stuks', 'heel'], ['Halfvolle yoghurt', 75, 'g'], ['Knoflook', 4, 'g'], ['Shoarmakruiden', 4, 'g'], ['Olijfolie', 5, 'ml']], maat: { groente: 0.8 },
      stappen: ['<groente.snij>', 'Snijd {Knoflook} heel fijn en roer hem door {Halfvolle yoghurt}.', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Roer {Shoarmakruiden} erdoor.', 'Rooster {Pitabroodjes}, snijd ze open en vul ze met alles.'],
      tijd: [16, 18], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], mee: false, koud: false, bewaren: 1, vorm: 'plank', vulling: '#e3c08a', strooi: '#fffdf4'
    },
    {
      id: 'graanschotel', naam: '<Basis> met <groente> en <eiwit>', keuken: 'midden-oosters', gerecht: 'couscous', bereiding: 'bakken', smaken: ['fris', 'kruidig'],
      kies: { groente: ['Courgette', 'Paprika', 'Aubergine', 'Pompoen', 'Broccoli', 'Wortels', 'Tomaten', 'Verse spinazie', 'Bloemkool', 'Rode bieten'], eiwit: ['Feta', 'Kikkererwten', 'Kipfilet', 'Kipdijfilet', 'Geitenkaas', 'Linzen', 'Falafel', 'Zalmfilet', 'Shoarmavlees'], basis: ['Couscous', 'Bulgur', 'Quinoa'] },
      vast: [['Uien', 50, 'g'], ['Shoarmakruiden', 4, 'g'], ['Halfvolle yoghurt', 50, 'g'], ['Olijfolie', 15, 'ml']],
      stappen: ['<basis.doe>', 'Snijd {Uien} in ringen. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de ui, {Shoarmakruiden} en de groente <groente.bak> minuten. <eiwit.mee>', 'Schep de <basis> erdoor. <eiwit.laat> Serveer met {Halfvolle yoghurt}.'],
      tijd: [16, 22], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel'], mee: true, koud: true, bewaren: 2, vorm: 'bord', strooi: '#6f9a57'
    },
    {
      id: 'maaltijdsoep', naam: '<groente.saam>soep met <eiwit> en brood', keuken: 'nederlands', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig'],
      kies: { groente: ['Prei', 'Broccoli', 'Bloemkool', 'Wortels', 'Pompoen', 'Courgette', 'Tomaten', 'Champignons', 'Spitskool', 'Boerenkool'], eiwit: ['Rookworst', 'Spekblokjes', 'Linzen', 'Witte bonen', 'Kikkererwten', 'Kipfilet', 'Geraspte kaas'] },
      vast: [['Aardappelen', 125, 'g'], ['Uien', 50, 'g'], ['Groentebouillon', 0.5, 'stuks', 'heel'], ['Brood', 2, 'stuks', 'heel'], ['Olijfolie', 5, 'ml']],
      stappen: ['Snijd {Uien} fijn en schil {Aardappelen} en snijd ze in kleine blokjes. <groente.snij>', 'Verhit {Olijfolie} in een grote pan. <eiwit.stuk> Fruit de ui drie minuten.', 'Doe de aardappel, de groente, {Groentebouillon} en 350 ml water per persoon erbij en kook een kwartier. <eiwit.mee>', 'Proef de soep. <eiwit.laat> Eet er {Brood} bij.'],
      tijd: [15, 32], techniek: 0, pitten: 1, spullen: [['grote-pan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], handig: ['staafmixer'], mee: true, koud: false, bewaren: 3, vorm: 'soep', vulling: '#e6c98a', strooi: '#6f9a57'
    },
    {
      id: 'bonensoep', naam: 'Bruinebonensoep met <groente> en <eiwit>', keuken: 'nederlands', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig', 'kruidig'],
      kies: { groente: ['Prei', 'Wortels', 'Paprika', 'Spitskool', 'Witte kool'], eiwit: ['Rookworst', 'Spekblokjes', 'Verse worst', 'Half-om-halfgehakt', 'Geraspte kaas'] },
      vast: [['Bruine bonen', 150, 'g'], ['Tomatenpuree', 25, 'g'], ['Uien', 50, 'g'], ['Groentebouillon', 0.5, 'stuks', 'heel'], ['Brood', 2, 'stuks', 'heel'], ['Olijfolie', 5, 'ml']],
      stappen: ['Snijd {Uien} fijn. <groente.snij> Spoel {Bruine bonen} af.', 'Verhit {Olijfolie} in een grote pan. <eiwit.stuk> Bak de ui en {Tomatenpuree} twee minuten.', 'Doe de bonen, de groente, {Groentebouillon} en 350 ml water per persoon erbij en kook een kwartier. <eiwit.mee>', 'Prak een deel van de bonen fijn, dan wordt de soep dikker. <eiwit.laat> Eet er {Brood} bij.'],
      tijd: [14, 30], techniek: 0, pitten: 1, spullen: [['grote-pan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], mee: true, koud: false, bewaren: 3, vorm: 'soep', vulling: '#8a5a35', strooi: '#6f9a57'
    },
    {
      id: 'boerenomelet', naam: 'Boerenomelet met <groente> en <eiwit>', keuken: 'nederlands', gerecht: 'aardappel', ook: ['eenpans'], bereiding: 'eenpans', smaken: ['hartig'], hoofd: 'ei',
      kies: { groente: ['Prei', 'Champignons', 'Verse spinazie', 'Spinazie', 'Paprika', 'Courgette', 'Doperwten', 'Tomaten', 'Spitskool'], eiwit: ['Spekblokjes', 'Ham', 'Geraspte kaas', 'Feta', 'Geitenkaas', 'Rookworst'] },
      vast: [['Eieren', 2, 'stuks', 'heel'], ['Aardappelen', 200, 'g'], ['Uien', 50, 'g'], ['Olijfolie', 10, 'ml']], maat: { eiwit: 0.7 },
      stappen: ['Schil {Aardappelen} en snijd ze in kleine blokjes. Snijd {Uien} fijn. <groente.snij>', 'Bak de aardappel in {Olijfolie} tien minuten met een deksel op de pan. <eiwit.stuk>', 'Doe de ui en de groente erbij en bak <groente.bak> minuten.', 'Klop {Eieren} los, giet ze erover en laat in zes minuten stollen. <eiwit.laat>'],
      tijd: [18, 28], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], handig: ['garde'], mee: true, koud: true, bewaren: 1, vorm: 'bord', vulling: '#f0cb5a', strooi: '#6f9a57'
    },
    {
      id: 'gnocchi', naam: 'Gnocchi met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'pasta', bereiding: 'bakken', smaken: ['romig', 'hartig'],
      kies: { groente: ['Verse spinazie', 'Spinazie', 'Champignons', 'Tomaten', 'Courgette', 'Broccoli', 'Pompoen', 'Sperziebonen'], eiwit: ['Spekblokjes', 'Kipfilet', 'Kipdijfilet', 'Ham', 'Geitenkaas', 'Mozzarella', 'Verse worst'] },
      vast: [['Gnocchi', 200, 'g'], ['Roomkaas', 40, 'g'], ['Knoflook', 4, 'g'], ['Olijfolie', 10, 'ml']],
      stappen: ['Kook {Gnocchi} tot ze boven komen drijven en giet af.', 'Snijd {Knoflook} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de knoflook en de groente <groente.bak> minuten.', 'Roer {Roomkaas} en een scheutje kookvocht door de groente en schep de gnocchi erdoor. <eiwit.laat>'],
      tijd: [14, 18], techniek: 1, pitten: 2, spullen: met(PAN2), extra: ['spatel'], mee: true, koud: false, bewaren: 2, vorm: 'bord', vulling: '#f0dfae', strooi: '#6f9a57'
    },
    {
      id: 'vis-oven', naam: '<Eiwit> uit de oven met <groente> en <basis>', keuken: 'nederlands', gerecht: 'ovenschotel', bereiding: 'oven', smaken: ['romig', 'fris'],
      kies: { groente: ['Prei', 'Broccoli', 'Tomaten', 'Courgette', 'Verse spinazie', 'Spinazie', 'Bloemkool', 'Spitskool'], eiwit: ['Witvis', 'Zalmfilet'], basis: ['Rijst', 'Zilvervliesrijst', 'Aardappelen', 'Krieltjes'] },
      vast: [['Crème fraîche', 50, 'g'], ['Uien', 50, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. <basis.doe>', 'Snijd {Uien} fijn. <groente.snij>', 'Bak de ui en de groente <groente.bak> minuten in {Olijfolie} en schep alles in een ovenschaal.', 'Leg {EIWIT} erop, verdeel {Crème fraîche} erover en bak <eiwit.oven> minuten.'],
      tijd: [16, 38], techniek: 1, pitten: 2, spullen: PAN2.concat([['oven', 1], ['ovenschaal', 1]]), mee: false, koud: false, bewaren: 1, vorm: 'schaal', strooi: '#6f9a57'
    },
    {
      id: 'aardappelschotel', naam: 'Aardappelschotel met <groente> en <eiwit>', keuken: 'nederlands', gerecht: 'ovenschotel', ook: ['aardappel'], bereiding: 'oven', smaken: ['romig', 'hartig'],
      kies: { groente: ['Broccoli', 'Bloemkool', 'Witlof', 'Prei', 'Spruitjes', 'Snijbonen', 'Andijvie', 'Zuurkool', 'Verse spinazie', 'Champignons'], eiwit: GEHAKT.concat(['Ham', 'Spekblokjes', 'Rookworst', 'Kipfilet']) },
      vast: [['Aardappelen', 275, 'g'], ['Kookroom', 60, 'ml'], ['Geraspte kaas', 35, 'g'], ['Uien', 50, 'g'], ['Olijfolie', 5, 'ml']],
      stappen: ['Verwarm de oven voor op 200 graden. Schil {Aardappelen}, snijd ze in dunne plakken en kook ze acht minuten.', 'Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Bak de ui en de groente <groente.bak> minuten mee.', 'Doe alles in een ovenschaal. Giet er {Kookroom} over, strooi er {Geraspte kaas} op en bak 25 minuten.'],
      tijd: [22, 50], techniek: 1, pitten: 2, spullen: PAN2.concat([['oven', 1], ['ovenschaal', 1]]), handig: ['vergiet'], mee: true, koud: false, bewaren: 2, vorm: 'schaal', vulling: '#e8b75c', strooi: '#f0c75e'
    },
    {
      id: 'burritokom', naam: 'Rijstkom met <bonen>, <groente> en <eiwit>', keuken: 'mexicaans', gerecht: 'rijst', bereiding: 'bakken', smaken: ['kruidig', 'fris'], pit: 1,
      kies: { groente: ['Tomaten', 'Paprika', 'IJsbergsla', 'Komkommer', 'Spitskool', 'Courgette'], eiwit: ['Kipfilet', 'Kipdijfilet', 'Kipgehakt', 'Half-om-halfgehakt', 'Vegetarisch gehakt', 'Eieren', 'Feta', 'Shoarmavlees'], bonen: ['Zwarte bonen', 'Kidneybonen'], basis: RIJST },
      vast: [['Maïs', 50, 'g'], ['Chilikruiden', 4, 'g'], ['Halfvolle yoghurt', 50, 'g'], ['Olijfolie', 5, 'ml']], maat: { bonen: 0.75, eiwit: 0.8 },
      stappen: ['<basis.doe>', '<groente.snij> Laat {Maïs} uitlekken.', 'Verhit {Olijfolie} in een koekenpan. <eiwit.stuk> Roer {Chilikruiden} erdoor. <bonen.mee> <groentemee>', 'Verdeel alles over kommen. <eiwit.laat> Schep er {Halfvolle yoghurt} op.'],
      tijd: [15, 22], techniek: 1, pitten: 2, spullen: PAN2, extra: ['spatel'], handig: ['rijstkoker'], mee: true, koud: true, bewaren: 2, vorm: 'kom', strooi: '#f0c840'
    },
    {
      id: 'wrappizza', naam: 'Wrappizza met <groente> en <eiwit>', keuken: 'italiaans', gerecht: 'wrap', bereiding: 'oven', smaken: ['hartig', 'knapperig'],
      kies: { groente: ['Paprika', 'Champignons', 'Courgette', 'Verse spinazie', 'Tomaten', 'Broccoli'], eiwit: ['Ham', 'Tonijn', 'Mozzarella', 'Kipfiletplakken', 'Geitenkaas', 'Spekblokjes'] },
      vast: [['Wraps', 2, 'stuks', 'heel'], ['Passata', 100, 'g'], ['Geraspte kaas', 40, 'g'], ['Italiaanse kruiden', 1, 'g']], maat: { groente: 0.8, eiwit: 0.85 },
      stappen: ['Verwarm de oven voor op 210 graden. <groente.snij>', 'Leg {Wraps} op een bakplaat, bestrijk ze met {Passata} en strooi er {Italiaanse kruiden} over.', 'Verdeel de groente en {EIWIT} erover, strooi er {Geraspte kaas} op en bak twaalf minuten.'],
      tijd: [10, 22], techniek: 0, pitten: 0, spullen: [['oven', 1], ['bakplaat', 1], ['mes', 1], ['snijplank', 1]], mee: false, koud: false, bewaren: 0, vorm: 'bord', vulling: '#cf4f2c', strooi: '#f0c75e'
    },
    {
      id: 'maaltijdsalade', naam: 'Maaltijdsalade met <basis>, <groente> en <eiwit>', keuken: 'mediterraan', gerecht: 'salade', bereiding: 'koud', smaken: ['fris', 'knapperig'],
      kies: { groente: ['Tomaten', 'Komkommer', 'Paprika', 'Sperziebonen', 'Rode bieten', 'Maïs'], eiwit: ['Tonijn', 'Eieren', 'Feta', 'Geitenkaas', 'Mozzarella', 'Kipfiletplakken', 'Kikkererwten', 'Linzen', 'Witte bonen'], basis: ['Krieltjes', 'Fusilli', 'Volkoren penne', 'Bulgur', 'Quinoa', 'Couscous'] },
      vast: [['IJsbergsla', 75, 'g'], ['Olijfolie', 15, 'ml']], maat: { basis: 0.8 },
      stappen: ['<basis.doe> Laat afkoelen onder koud water.', 'Was {IJsbergsla} en scheur de blaadjes klein. <groente.snij> <kookrauw>', 'Schep alles om met {Olijfolie}, peper en zout. <eiwit.koud>'],
      tijd: [15, 25], techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['vergiet', 1], ['mes', 1], ['snijplank', 1]], extra: ['schaal'], mee: true, koud: true, bewaren: 1, vorm: 'kom', strooi: '#b9d68a'
    },
    {
      id: 'pannenkoek', naam: 'Hartige pannenkoeken met <groente> en <eiwit>', keuken: 'nederlands', gerecht: 'eenpans', bereiding: 'eenpans', smaken: ['hartig'], hoofd: 'pannenkoek',
      kies: { groente: ['Prei', 'Champignons', 'Verse spinazie', 'Paprika', 'Spitskool', 'Courgette'], eiwit: ['Spekblokjes', 'Ham', 'Geraspte kaas'] },
      vast: [['Bloem', 100, 'g'], ['Halfvolle melk', 200, 'ml'], ['Eieren', 1, 'stuks', 'heel'], ['Olijfolie', 10, 'ml']],
      stappen: ['Klop {Bloem}, {Halfvolle melk} en {Eieren} tot een glad beslag.', '<groente.snij> <eiwit.stuk> Bak de groente <groente.bak> minuten en schep alles uit de pan.', 'Verhit steeds een beetje van {Olijfolie}. Doe wat vulling in de pan, giet er beslag over en bak de pannenkoek aan beide kanten goudbruin. <eiwit.laat>'],
      tijd: [26, 28], bij: 6, techniek: 2, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], handig: ['garde', 'maatbeker'], mee: false, koud: false, bewaren: 1, vorm: 'bord', vulling: '#eec98a', strooi: '#b9773c'
    },

    // ---------- Lunch ----------
    {
      id: 'boterham', soort: 'lunch', naam: 'Boterhammen met <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['hartig', 'fris'], drager: 'Brood',
      kies: { beleg: ['Kipfiletplakken', 'Ham', 'Belegen kaas', 'Hüttenkäse', 'Roomkaas', 'Geitenkaas', 'Hummus', 'Eieren', 'Tonijn', 'Avocado’s', 'Pindakaas'], rauw: ['Tomaten', 'Komkommer', 'Paprika', 'Wortels', 'IJsbergsla', 'Verse spinazie', 'Rode bieten'] },
      niet: { Pindakaas: ['Tomaten', 'Paprika', 'IJsbergsla', 'Verse spinazie', 'Rode bieten'], 'Hummus': ['Rode bieten'] },
      vast: [['Brood', 3, 'stuks', 'heel']], stappen: ['<rauw.doe>', '<beleg.doe> Leg de <rauw> erop of eet die erbij.'],
      tijd: [6, 6], techniek: 0, pitten: 0, spullen: MES, mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', vulling: '#c98f4e', strooi: '#a9773f'
    },
    {
      id: 'lunchwrap', soort: 'lunch', naam: 'Lunchwraps met <beleg> en <rauw>', keuken: 'mexicaans', gerecht: 'wrap', bereiding: 'koud', smaken: ['fris', 'knapperig'], drager: 'Wraps',
      kies: { beleg: ['Hummus', 'Roomkaas', 'Kipfiletplakken', 'Tonijn', 'Geitenkaas', 'Hüttenkäse', 'Ham'], rauw: ['Tomaten', 'Komkommer', 'Paprika', 'Wortels', 'IJsbergsla', 'Verse spinazie'] },
      vast: [['Wraps', 2, 'stuks', 'heel']], stappen: ['<rauw.doe>', '<beleg.doe> Verdeel de <rauw> erover en rol op.'],
      tijd: [8, 8], techniek: 0, pitten: 0, spullen: MES, mee: true, koud: true, bewaren: 1, vooraf: true, vorm: 'wrap', vulling: '#ecd3a0', strooi: '#d8bd86'
    },
    {
      id: 'lunchcrackers', soort: 'lunch', naam: 'Crackers met <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['knapperig', 'fris'], drager: 'Crackers',
      kies: { beleg: ['Hüttenkäse', 'Roomkaas', 'Hummus', 'Belegen kaas', 'Kipfiletplakken', 'Avocado’s', 'Tonijn', 'Eieren'], rauw: ['Tomaten', 'Komkommer', 'Paprika', 'Wortels'] },
      vast: [['Crackers', 6, 'stuks', 'heel']], stappen: ['<rauw.doe>', '<beleg.doe> Leg de <rauw> erop of eet die erbij.'],
      tijd: [6, 6], techniek: 0, pitten: 0, spullen: MES, mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', vulling: '#d8b070', strooi: '#a9773f'
    },
    {
      id: 'lunchsoep', soort: 'lunch', naam: '<groente.saam>soep met <eiwit>', keuken: 'nederlands', gerecht: 'soep', bereiding: 'koken', smaken: ['hartig'],
      kies: { groente: ['Tomaten', 'Prei', 'Broccoli', 'Bloemkool', 'Courgette', 'Pompoen', 'Wortels', 'Champignons', 'Spinazie'], eiwit: ['Linzen', 'Witte bonen', 'Kikkererwten', 'Spekblokjes'] },
      vast: [['Uien', 50, 'g'], ['Groentebouillon', 0.5, 'stuks', 'heel'], ['Olijfolie', 5, 'ml'], ['Brood', 1, 'stuks', 'heel']], maat: { groente: 0.85, eiwit: 0.65 },
      stappen: ['Snijd {Uien} fijn. <groente.snij>', 'Verhit {Olijfolie} in een kookpan. <eiwit.stuk> Fruit de ui drie minuten.', 'Doe de groente, {Groentebouillon} en 300 ml water per persoon erbij en kook twaalf minuten. <eiwit.mee>', 'Eet er {Brood} bij.'],
      tijd: [11, 22], techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], handig: ['staafmixer'], mee: true, koud: false, bewaren: 3, vooraf: true, vorm: 'soep', vulling: '#e0b064', strooi: '#6f9a57'
    },
    {
      id: 'graansalade', soort: 'lunch', naam: 'Salade van <basis> met <rauw> en <eiwit>', keuken: 'mediterraan', gerecht: 'salade', bereiding: 'koud', smaken: ['fris', 'kruidig'],
      kies: { rauw: ['Tomaten', 'Komkommer', 'Paprika', 'Wortels', 'Verse spinazie', 'Rode bieten'], eiwit: ['Feta', 'Kikkererwten', 'Tonijn', 'Mozzarella', 'Kipfiletplakken', 'Geitenkaas', 'Linzen', 'Eieren'], basis: ['Couscous', 'Bulgur', 'Quinoa', 'Fusilli', 'Volkoren penne'] },
      vast: [['Olijfolie', 10, 'ml'], ['Italiaanse kruiden', 1, 'g']], maat: { basis: 0.85, eiwit: 0.7 },
      stappen: ['<basis.doe> Laat afkoelen.', '<rauw.doe>', 'Schep alles om met {Olijfolie} en {Italiaanse kruiden}. <eiwit.koud>'],
      tijd: [9, 18], techniek: 0, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['schaal'], mee: true, koud: true, bewaren: 2, vooraf: true, vorm: 'kom', strooi: '#6f9a57'
    },
    {
      id: 'bonenlunch', soort: 'lunch', naam: 'Salade van <bonen> met <rauw> en <eiwit>', keuken: 'mexicaans', gerecht: 'salade', bereiding: 'koud', smaken: ['fris', 'hartig'],
      kies: { bonen: ['Witte bonen', 'Zwarte bonen', 'Kidneybonen', 'Linzen', 'Kikkererwten'], rauw: ['Tomaten', 'Komkommer', 'Paprika', 'Wortels'], eiwit: ['Feta', 'Tonijn', 'Eieren', 'Geitenkaas', 'Mozzarella'] },
      vast: [['Olijfolie', 10, 'ml'], ['Brood', 1, 'stuks', 'heel']], maat: { eiwit: 0.7 },
      stappen: ['<rauw.doe>', '<bonen.koud> Doe er {Olijfolie}, peper en zout bij.', '<eiwit.koud> Eet er {Brood} bij.'],
      tijd: [9, 10], techniek: 0, pitten: 0, spullen: MES, extra: ['schaal'], handig: ['vergiet'], mee: true, koud: true, bewaren: 2, vooraf: true, vorm: 'kom', vulling: '#efe3c2', strooi: '#6f9a57'
    },
    {
      id: 'tosti-mix', soort: 'lunch', naam: 'Tosti’s met kaas, <beleg> en <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'bakken', smaken: ['hartig', 'knapperig'], drager: 'de helft van de sneetjes', hoofd: 'brood',
      kies: { beleg: ['Ham', 'Kipfiletplakken', 'Geitenkaas', 'Tonijn'], rauw: ['Tomaten', 'Paprika', 'Verse spinazie', 'Komkommer'] },
      vast: [['Brood', 4, 'stuks', 'heel'], ['Belegen kaas', 40, 'g']], maat: { beleg: 0.75 },
      stappen: ['<rauw.doe>', 'Leg {Brood} klaar. <beleg.doe> Doe er {Belegen kaas} op en klap dicht.', 'Bak de tosti’s in een droge koekenpan drie minuten per kant. Eet de <rauw> erin of ernaast.'],
      tijd: [10, 11], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel'], handig: ['tosti-ijzer'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#b9773c', strooi: '#c98f4e'
    },
    {
      id: 'omelet', soort: 'lunch', naam: 'Omelet met <groente> op brood', keuken: 'nederlands', gerecht: 'brood', bereiding: 'bakken', smaken: ['hartig'], hoofd: 'ei',
      kies: { groente: ['Champignons', 'Paprika', 'Tomaten', 'Verse spinazie', 'Prei', 'Courgette', 'Spinazie', 'Doperwten'] },
      vast: [['Eieren', 2, 'stuks', 'heel'], ['Brood', 2, 'stuks', 'heel'], ['Olijfolie', 5, 'ml']], maat: { groente: 0.5 },
      stappen: ['<groente.snij>', 'Bak de groente <groente.bak> minuten in {Olijfolie}.', 'Klop {Eieren} los, giet ze erover en laat in vier minuten stollen. Eet op {Brood}.'],
      tijd: [12, 13], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#c98f4e', strooi: '#f1b52e'
    },

    // ---------- Ontbijt ----------
    {
      id: 'pap', soort: 'ontbijt', naam: 'Havermoutpap met <fruit>', keuken: 'nederlands', gerecht: 'pap', bereiding: 'koken', smaken: ['zoet', 'romig'], hoofd: 'havermout',
      kies: { fruit: ['Appels', 'Peren', 'Bananen', 'Sinaasappels', 'Mandarijnen', 'Kiwi’s', 'Diepvriesfruit'] }, vast: [['Havermout', 50, 'g'], ['Halfvolle melk', 250, 'ml']],
      stappen: ['<fruit.doe>', 'Verwarm {Halfvolle melk} met {Havermout} op laag vuur. Roer vijf minuten tot het dik wordt.', 'Schep het fruit erdoor.'],
      tijd: [8, 9], techniek: 1, pitten: 1, spullen: [['kookpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['lepel'], handig: ['maatbeker'], mee: false, koud: false, bewaren: 1, vorm: 'kom', vulling: '#e9d9b4', strooi: '#9a6538'
    },
    {
      id: 'zuivelkom', soort: 'ontbijt', naam: '<Zuivel> met <graan> en <fruit>', keuken: 'nederlands', gerecht: 'pap', bereiding: 'koud', smaken: ['fris', 'knapperig', 'zoet'],
      kies: { zuivel: ['Magere kwark', 'Halfvolle yoghurt', 'Skyr', 'Griekse yoghurt'], graan: ['Muesli', 'Havermout'], fruit: Object.keys(FRUIT) }, vast: [],
      stappen: ['<fruit.doe>', 'Schep {ZUIVEL} in een kom en verdeel het fruit en {GRAAN} erover.'],
      tijd: [4, 4], techniek: 0, pitten: 0, spullen: MES, handig: ['weegschaal'], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'kom', strooi: '#9a6538'
    },
    {
      id: 'nachtpap', soort: 'ontbijt', naam: 'Havermout uit de koelkast met <zuivel> en <fruit>', keuken: 'amerikaans', gerecht: 'pap', bereiding: 'koud', smaken: ['fris', 'zoet', 'romig'], hoofd: 'havermout',
      kies: { zuivel: ['Magere kwark', 'Halfvolle yoghurt', 'Skyr', 'Griekse yoghurt'], fruit: Object.keys(FRUIT) }, vast: [['Havermout', 45, 'g'], ['Halfvolle melk', 75, 'ml']], maat: { zuivel: 0.75 },
      stappen: ['Roer {Havermout}, {ZUIVEL} en {Halfvolle melk} door elkaar in een bakje.', 'Zet het een nacht in de koelkast.', '’s Ochtends: <fruit.doe> Doe het fruit erbij.'],
      tijd: [6, 6], techniek: 0, pitten: 0, spullen: [['mes', 1]], extra: ['bakje'], mee: true, koud: true, bewaren: 2, vooraf: 'moet', vorm: 'kom', strooi: '#c79a5b'
    },
    {
      id: 'broodfruit', soort: 'ontbijt', naam: 'Brood met <beleg> en <fruit>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['zoet'], drager: 'Brood',
      kies: { beleg: ['Pindakaas', 'Jam', 'Belegen kaas', 'Hüttenkäse', 'Roomkaas'], fruit: ['Appels', 'Peren', 'Bananen', 'Sinaasappels', 'Mandarijnen', 'Kiwi’s', 'Druiven'] }, vast: [['Brood', 2, 'stuks', 'heel']],
      stappen: ['<beleg.doe>', '<fruit.doe> Eet het fruit erop of ernaast.'],
      tijd: [4, 4], techniek: 0, pitten: 0, spullen: [['mes', 1]], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', vulling: '#c98f4e', strooi: '#a9773f'
    },
    {
      id: 'crackerontbijt', soort: 'ontbijt', naam: 'Crackers met <beleg> en <fruit>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'koud', smaken: ['knapperig', 'fris'], drager: 'Crackers',
      kies: { beleg: ['Hüttenkäse', 'Pindakaas', 'Belegen kaas', 'Roomkaas'], fruit: ['Appels', 'Peren', 'Bananen', 'Sinaasappels', 'Mandarijnen', 'Druiven'] }, vast: [['Crackers', 5, 'stuks', 'heel']],
      stappen: ['<beleg.doe>', '<fruit.doe> Eet het fruit erop of ernaast.'],
      tijd: [4, 4], techniek: 0, pitten: 0, spullen: [['mes', 1]], mee: true, koud: true, bewaren: 0, vooraf: true, vorm: 'plank', vulling: '#d8b070', strooi: '#a9773f'
    },
    {
      id: 'roerei', soort: 'ontbijt', naam: 'Roerei op brood met <rauw>', keuken: 'nederlands', gerecht: 'brood', bereiding: 'bakken', smaken: ['hartig'], hoofd: 'ei',
      kies: { rauw: ['Tomaten', 'Verse spinazie', 'Paprika', 'Komkommer'] }, vast: [['Eieren', 2, 'stuks', 'heel'], ['Brood', 2, 'stuks', 'heel'], ['Boter', 5, 'g']],
      stappen: ['<rauw.doe>', 'Klop {Eieren} los. Smelt {Boter} in een koekenpan en roer de eieren op laag vuur in vier minuten gaar.', 'Schep op {Brood} en eet de <rauw> erbij.'],
      tijd: [8, 9], techniek: 1, pitten: 1, spullen: [['koekenpan', 1], ['mes', 1], ['snijplank', 1]], extra: ['spatel', 'schaal'], mee: false, koud: false, bewaren: 0, vorm: 'plank', vulling: '#c98f4e', strooi: '#f1b52e'
    }
  ];
  // js/gegevens/meer-gerechten.js en daarna comfort-gerechten.js sluiten hierop aan: nieuwe keuzes komen altijd achteraan, dus de eerste (de gewone) keuze en elk bestaand adres blijven gelijk.
  const COMFORT = FE.gegevens.comfortGerechten;
  [FE.gegevens.meerGerechten, COMFORT].forEach(function (meer) {
    Object.keys(meer.TABEL).forEach(function (plek) {
      const tabel = TABEL[plek] || (TABEL[plek] = {});
      Object.keys(meer.TABEL[plek]).forEach(function (naam) {
        if (tabel[naam]) throw new Error('Deze keuze bestaat al: ' + plek + ' ' + naam);
        tabel[naam] = meer.TABEL[plek][naam];
      });
    });
    SJABLONEN.forEach(function (s) {
      const erbij = (meer.KIES || {})[s.id] || {};
      s.kies = Object.keys(s.kies).reduce(function (uit, plek) { uit[plek] = s.kies[plek].concat(erbij[plek] || []); return uit; }, {});
      const niet = (meer.NIET || {})[s.id];
      if (niet) { s.niet = Object.assign({}, s.niet); Object.keys(niet).forEach(function (n) { s.niet[n] = (s.niet[n] || []).concat(niet[n]); }); }
      s.ook = (s.ook || []).concat((meer.OOK || {})[s.id] || []);
    });
    meer.SJABLONEN.forEach(function (s) { SJABLONEN.push(s); });
  });
  const PER_ID = new Map(SJABLONEN.map(function (s) { return [s.id, s]; }));

  // ---------- Invullen ----------

  // Plekken die een gerecht niet echt anders maken: rijst of noedels, welke noten, welke saus erbij.
  const BIJZAAK = ['basis', 'bonen', 'graan', 'friet', 'brood', 'dip', 'noot', 'scherp', 'saus', 'kaas', 'drank'];

  function naamVan(plek, keuze) { return TABEL[plek][keuze].kort || keuze.toLowerCase(); }
  function hoofdletter(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function korteId(naam) { return ingredientId(naam).slice('ingredient:'.length); }

  const RAUWOOK = ['Komkommer', 'Wortels', 'Paprika', 'Puntpaprika']; // ook lekker zonder koken
  const eenheden = new Map();
  function eenheid(naam) { if (!eenheden.has(naam)) eenheden.set(naam, FE.gegevens.ingredienten.PER_ID.get(ingredientId(naam)).eenheid); return eenheden.get(naam); }
  /** De receptregel van één keuze: [naam, hoeveel per persoon, eenheid, 'heel'?] */
  function regel(s, p, naam) {
    const x = TABEL[p][naam];
    const e = eenheid(naam);
    const n = x.n * ((s.maat || {})[p] || 1);
    if (e !== 'stuks') return [naam, Math.round(n / 5) * 5 || n, e];
    const heel = x.heleStuks || (x.n >= 1 && p !== 'fruit' && p !== 'groente');
    return [naam, x.heleStuks ? Math.max(1, Math.round(n)) : x.n, e].concat(heel ? ['heel'] : []);
  }
  /** Mag deze combinatie? Niet twee keer hetzelfde ingrediënt, en niet wat niet bij elkaar past. */
  function past(s, keuze) {
    const namen = Object.keys(s.kies).map(function (p) { return keuze[p]; });
    if (new Set(namen).size < namen.length || namen.some(function (n) { return s.vast.some(function (x) { return x[0] === n; }); })) return false;
    return !s.niet || !namen.some(function (n) { return s.niet[n] && namen.some(function (m) { return s.niet[n].indexOf(m) !== -1; }); });
  }

  /** Eén sjabloon met gekozen vulling. keuze: { groente: 'Broccoli', eiwit: 'Kipfilet', basis: 'Rijst' }. → een gewoon recept, of null als het niet kan */
  function vul(s, keuze) {
    const plekken = Object.keys(s.kies);
    const van = {};
    if (!plekken.every(function (p) { van[p] = TABEL[p][keuze[p]]; return s.kies[p].indexOf(keuze[p]) !== -1; }) || !past(s, keuze)) return null;
    const lijst = plekken.map(function (p) { return regel(s, p, keuze[p]); }).concat(s.vast);

    const g = van.groente;
    const e = van.eiwit;
    const b = van.basis;
    const inStap = function (woord) { return s.stappen.some(function (x) { return x.indexOf('<' + woord + '>') !== -1; }); };
    const inZin = function (veld) { return s.stappen.some(function (x) { return x.indexOf('<eiwit.' + veld + '>') !== -1; }); };
    const los = !!b && !!b.los && inStap('kookmee'); // de puree of rösti staat niet in de pan waar de groente in mee kan
    const eigen = {
      kookmee: g && (los ? 'Kook de groente in een pan in ' + g.kook + ' minuten gaar.' : g.apart ? 'Kook de groente in een tweede pan in ' + g.kook + ' minuten gaar.' : 'Kook de groente de laatste ' + g.kook + ' minuten mee.'),
      groentemee: g && g.bak && keuze.groente !== 'Tomaten' ? 'Bak de groente ' + g.bak + ' minuten mee.' : '',
      kookrauw: keuze.groente === 'Sperziebonen' ? 'Kook de boontjes tien minuten en laat ze afkoelen.' : '',
      ovengroente: g && g.oven ? 'Leg de ui en de groente er de laatste ' + g.oven + ' minuten bij.' : '',
      oveneiwit: !e ? '' : e.oven >= 40 ? 'Leg {EIWIT} er meteen bij en keer halverwege.' : e.hoofd === 'kaas' ? 'Verkruimel {EIWIT} er de laatste ' + e.oven + ' minuten over.' : 'Leg {EIWIT} er de laatste ' + e.oven + ' minuten bij' + (e.hoofd === 'kip' || e.hoofd === 'varken' ? ' en kijk of het goed gaar is.' : '.'),
      kookkort: g && g.kook && RAUWOOK.indexOf(keuze.groente) === -1 ? 'Kook de groente ' + g.kook + ' minuten en laat even afkoelen.' : '',
      groentekort: g && g.kook ? 'Kook de groente in ' + g.kook + ' minuten gaar.' : '',
      stoofgroente: !g ? '' : g.apart ? 'Kook de groente in een tweede pan in ' + g.kook + ' minuten gaar.' : 'Laat de groente het laatste half uur meestoven.',
      soepeiwit: keuze.eiwit === 'Eieren' ? 'Kook {Eieren} apart in zeven minuten bijna hard en snijd ze doormidden.' : e && e.stuk || '',
      gadoeiwit: keuze.eiwit === 'Eieren' ? e.heel : e && e.stuk || '',
      eiwitapart: e && e.stuk ? e.stuk + ' Schep uit de pan.' : '',
      metgroente: e && !e.stuk ? 'de groente en {EIWIT}' : 'de groente',
      geraspt: /^Geraspte/.test(keuze.kaas || '') ? '' : '(geraspt)',
      saladeeiwit: e && !e.koud && e.stuk || '',
      drager: s.drager && (/^[A-Z]/.test(s.drager) ? '{' + s.drager + '}' : s.drager)
    };
    const vulIn = function (t) {
      for (let keer = 0; keer < 3; keer++) t = t.replace(/<([A-Za-z]+)(?:\.([a-z]+))?>/g, function (heel, plek, veld) {
        const klein = plek.charAt(0).toLowerCase() + plek.slice(1);
        if (!van[klein]) return eigen[klein] || '';
        if (!veld) return klein === plek ? naamVan(klein, keuze[klein]) : hoofdletter(naamVan(klein, keuze[klein]));
        if ((veld === 'saam' || veld === 'bord') && !van[klein][veld]) return naamVan(klein, keuze[klein]);
        // Kan iets bakken én meewarmen, dan is één keer genoeg.
        if (klein === 'eiwit' && veld === 'stuk' && van.eiwit.mee && inZin('mee')) return '';
        return String(veld === 'sudder' ? Math.max(8, van[klein].kook) : van[klein][veld] || '');
      });
      return t.replace(/\{([A-Z]+)\}/g, function (heel, p) { return keuze[p.toLowerCase()] ? '{' + keuze[p.toLowerCase()] + '}' : heel; }).replace(/\s+/g, ' ').trim();
    };
    const tweede = !!g && !!g.apart && (s.id === 'agv' || !!s.tweede) && !los;
    let spullen = tweede || (los && !b.pan) ? s.spullen.map(function (x) { return x[0] === 'kookpan' ? ['kookpan', x[1] + 1] : x; }) : s.spullen;
    if (b && b.pan) {
      const pan = s.spullen.some(function (x) { return x[0] === 'hapjespan'; }) ? 'koekenpan' : 'hapjespan';
      spullen = (los ? spullen : spullen.map(function (x) { return x[0] === 'kookpan' ? ['kookpan', x[1] - 1] : x; }).filter(function (x) { return x[1]; })).concat([[pan, 1]]);
    }
    const alle = plekken.map(function (p) { return van[p]; });
    // Sommige keuzes vragen zelf om iets extra's in de keuken. Afbakbroodjes gaan bijvoorbeeld de oven in. duurt: minder dan dat ben je er nooit mee klaar.
    alle.forEach(function (x) { if (x.spul && !spullen.some(function (y) { return y[0] === x.spul; })) spullen = spullen.concat([[x.spul, 1]]); });
    const traag = alle.reduce(function (n, x) { return n + (x.traag || 0); }, 0);
    const vlees = van.eiwit || van.beleg || van.bonen || van.zuivel;
    const bewaren = alle.reduce(function (n, x) { return x.bewaar == null ? n : Math.min(n, x.bewaar); }, s.bewaren);
    const soort = s.soort || 'diner';
    const kleuren = alle.map(function (x) { return x.kleur; });
    // Staat een keuze niet in de naam en is het niet de gewone, dan zetten we hem erachter: anders lijken twee gerechten hetzelfde.
    const erbij = plekken.filter(function (p) { return !new RegExp('<' + p, 'i').test(s.naam) && keuze[p] !== s.kies[p][0]; }).map(function (p) { return naamVan(p, keuze[p]); }).join(', ');
    const hoofd = s.hoofd || (vlees && vlees.hoofd) || s.id;
    const ook = (s.ook || []).filter(function (x) { return x !== 'comfort' || COMFORT.LICHT.indexOf(hoofd) === -1; }); // lasagne met linzen is geen comfortfood
    const vulling = s.vulling || (van.basis || van.zuivel || alle[0]).kleur;
    return {
      id: 'gerecht:' + s.id + ':' + plekken.map(function (p) { return korteId(keuze[p]); }).join('.'), versie: 1, familie: s.id, sjabloon: s.id, naam: hoofdletter(vulIn(s.naam)) + (erbij && ' (' + erbij + ')'), soorten: [soort],
      keuken: s.keuken, gerecht: s.gerecht, ookGerecht: ook, hoofd: hoofd, bereiding: s.bereiding, smaken: s.smaken, pit: s.pit || 0, mee: s.mee,
      porties: 1, ingredienten: lijst, stappen: s.stappen.map(vulIn).filter(Boolean),
      tijd: { actief: s.tijd[0] + (van.beleg && van.beleg.kookt ? 2 : 0), totaal: alle.reduce(function (n, x) { return Math.max(n, x.duurt || 0); }, s.tijd[1] + traag + (van.beleg && van.beleg.kookt ? 8 : 0)), extra: s.bij || (soort === 'diner' ? 1.5 : 1) },
      snijwerk: alle.reduce(function (n, x) { return Math.max(n, x.werk || 0); }, s.werk || (s.vast.some(function (x) { return x[0] === 'Uien'; }) ? 1 : 0)), techniek: s.techniek, pitten: s.pitten + (tweede || los ? 1 : 0) + (van.beleg && van.beleg.kookt ? 1 : 0),
      spullen: van.beleg && van.beleg.kookt ? spullen.concat([['kookpan', 1]]) : spullen, handig: s.handig || [], afwas: vuil(spullen.filter(function (x) { return x[0] !== 'oven'; }), (s.extra || []).concat(van.beleg && van.beleg.kookt ? ['kookpan'] : [])),
      bewaren: bewaren, koud: s.koud, koelkast: true, vooraf: s.vooraf === 'moet' ? { moet: true, ochtend: 1 } : s.vooraf ? { moet: false, ochtend: 0 } : null,
      beeld: { vorm: s.vorm, vulling: vulling, stukjes: (kleuren.length > 1 ? kleuren.slice(0, 2) : kleuren.concat(s.hoofdkleur || s.strooi)), strooi: s.strooi }, varianten: []
    };
  }

  const gemaakt = new Map();
  /** Het recept bij een ID als gerecht:roerbak:broccoli.kipfilet.rijst. → recept of null */
  function lees(id, versie) {
    if (typeof id !== 'string' || id.slice(0, 8) !== 'gerecht:' || (versie != null && versie !== 1)) return null;
    if (!gemaakt.has(id)) {
      const d = id.split(':');
      const s = PER_ID.get(d[1]);
      const k = (d[2] || '').split('.');
      const plekken = s ? Object.keys(s.kies) : [];
      const keuze = {};
      plekken.forEach(function (p, i) { keuze[p] = s.kies[p].find(function (n) { return korteId(n) === k[i]; }); });
      const r = s && d.length === 3 && k.length === plekken.length && plekken.every(function (p) { return keuze[p]; }) ? vul(s, keuze) : null;
      gemaakt.set(id, r && r.id === id ? r : null);
    }
    return gemaakt.get(id);
  }

  /** Alle vullingen van een sjabloon, alleen de keuzes. mag(naam) → false laat een ingrediënt weg. */
  function vullingen(s, mag) {
    const plekken = Object.keys(s.kies);
    if (mag && !s.vast.every(function (x) { return mag(x[0]); })) return [];
    return plekken.reduce(function (uit, p) {
      const kan = s.kies[p].filter(function (n) { return !mag || mag(n); });
      const nieuw = [];
      uit.forEach(function (k) { kan.forEach(function (n) { const x = Object.assign({}, k); x[p] = n; nieuw.push(x); }); });
      return nieuw;
    }, [{}]);
  }

  FE.gegevens.gerechten = { SJABLONEN: SJABLONEN.filter(function (s) { return !s.uit; }), BIJZAAK, TABEL, vul, lees, vullingen, regel, past };
})(FE);
