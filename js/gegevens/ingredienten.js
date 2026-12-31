/*
  De ingrediënten die de recepten kennen. Een receptingrediënt is geen winkelproduct: prijzen en pakken staan hier niet.

  Voedingswaarden zijn afgeronde schattingen per 100 g of 100 ml van wat je afweegt (droog, rauw of uitgelekt).
  Een waarde die we niet kennen is null en blijft "Onbekend".
  telt: 'groente' of 'fruit' telt mee als groente of fruit. weegt: zoveel gram rekenen we per stuk, alleen waar dat hieronder staat.
  dier: wat erin zit: vlees, vis, ei, zuivel. controle: wat er per merk in kan zitten, dus kijk op de verpakking.
*/
(function (FE) {
  'use strict';

  const G = 'g';
  // naam, eenheid, plaats, bederfelijk, [kcal, eiwit, vezels], extra
  const RIJEN = [
    ['Havermout', G, 'voorraadkast', false, [370, 13, 10], { volkoren: true, staat: 'droog' }],
    ['Halfvolle melk', 'ml', 'koelkast', true, [47, 3.5, 0], { dier: ['zuivel'] }],
    ['Halfvolle yoghurt', G, 'koelkast', true, [52, 4.2, 0], { dier: ['zuivel'] }],
    ['Appels', 'stuks', 'voorraadkast', true, [54, 0.3, 2.2], { telt: 'fruit', weegt: 130, stuk: ['appel', 'appels'] }],
    ['Bananen', 'stuks', 'voorraadkast', true, [95, 1.1, 2], { telt: 'fruit', weegt: 110, stuk: ['banaan', 'bananen'] }],
    ['Kaneel', G, 'voorraadkast', false, [250, 4, null], {}],
    ['Brood', 'stuks', 'voorraadkast', true, [235, 11, 7], { volkoren: true, weegt: 35, stuk: ['sneetje', 'sneetjes'] }],
    ['Eieren', 'stuks', 'koelkast', true, [137, 12.4, 0], { dier: ['ei'], weegt: 55, stuk: ['ei', 'eieren'] }],
    ['Tomaten', G, 'koelkast', true, [20, 0.8, 1.2], { weegt: 100, telt: 'groente' }],
    ['Belegen kaas', G, 'koelkast', true, [375, 24, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Komkommer', G, 'koelkast', true, [13, 0.7, 0.6], { weegt: 350, telt: 'groente' }],
    ['Couscous', G, 'voorraadkast', false, [360, 12, 4], { staat: 'droog' }],
    ['Kikkererwten', G, 'voorraadkast', false, [120, 7, 6], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Passata', G, 'voorraadkast', false, [33, 1.5, 1.6], { telt: 'groente' }],
    ['Rode linzen', G, 'voorraadkast', false, [335, 25, 11], { peulvrucht: true, staat: 'droog' }],
    ['Uien', G, 'voorraadkast', false, [37, 1.1, 1.8], { weegt: 90, telt: 'groente' }],
    ['Wortels', G, 'koelkast', true, [35, 0.8, 2.8], { weegt: 90, telt: 'groente' }],
    ['Groentebouillon', 'stuks', 'voorraadkast', false, [200, 8, null], { weegt: 10, stuk: ['blokje', 'blokjes'], controle: ['vlees'] }],
    ['Wraps', 'stuks', 'voorraadkast', true, [300, 8, 3], { weegt: 62, stuk: ['wrap', 'wraps'] }],
    ['Hummus', G, 'koelkast', true, [280, 7, 5], { peulvrucht: true }],
    ['Spinazie', G, 'vriezer', false, [25, 3, 2.2], { telt: 'groente' }],
    ['Penne', G, 'voorraadkast', false, [355, 12.5, 3], { staat: 'droog' }],
    ['Volkoren penne', G, 'voorraadkast', false, [345, 13.5, 9], { volkoren: true, staat: 'droog' }],
    ['Knoflook', G, 'voorraadkast', false, [130, 6, 2], {}],
    ['Geraspte kaas', G, 'koelkast', true, [390, 27, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Olijfolie', 'ml', 'voorraadkast', false, [820, 0, 0], {}],
    ['Kidneybonen', G, 'voorraadkast', false, [115, 8, 7], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Maïs', G, 'voorraadkast', false, [90, 3, 2.5], { telt: 'groente', staat: 'uitgelekt' }],
    ['Paprika', 'stuks', 'koelkast', true, [30, 1, 1.9], { telt: 'groente', weegt: 160, stuk: ['paprika', 'paprika’s'] }],
    ['Rijst', G, 'voorraadkast', false, [350, 7, 1], { staat: 'droog' }],
    ['Chilikruiden', G, 'voorraadkast', false, [280, 10, null], {}],
    ['Kokosmelk', 'ml', 'voorraadkast', false, [180, 1.7, null], {}],
    ['Currypasta', G, 'koelkast', false, [150, 3, null], { controle: ['vis'] }],
    ['Aardappelen', G, 'voorraadkast', false, [80, 2, 1.8], { weegt: 120, staat: 'rauw' }],
    ['Feta', G, 'koelkast', true, [265, 16, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Wokgroente', G, 'koelkast', true, [30, 2, 2.5], { telt: 'groente' }],
    ['Sojasaus', 'ml', 'voorraadkast', false, [70, 8, 0], {}],
    ['Boerenkool', G, 'vriezer', false, [45, 4, 4], { telt: 'groente' }],
    ['Rookworst', G, 'koelkast', true, [310, 13, 0], { dier: ['vlees'] }],
    ['Witte bonen', G, 'voorraadkast', false, [110, 7, 7], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Kipfilet', G, 'koelkast', true, [110, 23, 0], { weegt: 150, dier: ['vlees'], staat: 'rauw' }],
    ['Shoarmakruiden', G, 'voorraadkast', false, [280, 10, null], {}],
    ['Zalmfilet', G, 'koelkast', true, [205, 20, 0], { weegt: 125, dier: ['vis'], staat: 'rauw' }],
    ['Broccoli', G, 'koelkast', true, [30, 3, 2.7], { weegt: 400, telt: 'groente' }],
    ['Magere kwark', G, 'koelkast', true, [55, 9, 0], { dier: ['zuivel'] }],
    ['Muesli', G, 'voorraadkast', false, [370, 10, 8], { volkoren: true, controle: ['zuivel'] }],
    ['Spaghetti', G, 'voorraadkast', false, [355, 12.5, 3], { staat: 'droog' }],
    ['Rundergehakt', G, 'koelkast', true, [205, 20, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Tomatenblokjes', G, 'voorraadkast', false, [22, 1.1, 1.2], { telt: 'groente' }],
    ['Noedels', G, 'voorraadkast', false, [350, 11, 3], { staat: 'droog', controle: ['ei'] }],
    ['Tofu', G, 'koelkast', true, [125, 13, 1], {}],
    ['Courgette', 'stuks', 'koelkast', true, [20, 1.3, 1.1], { telt: 'groente', weegt: 300, stuk: ['courgette', 'courgettes'] }],

    // Voor de gerechten op prijs, zie gerechten.js
    ['Aubergine', 'stuks', 'koelkast', true, [22, 1, 2.5], { telt: 'groente', weegt: 300, stuk: ['aubergine', 'aubergines'] }],
    ['Bloemkool', G, 'koelkast', true, [25, 2, 2.3], { weegt: 800, telt: 'groente' }],
    ['Spitskool', G, 'koelkast', true, [25, 1.7, 2.3], { weegt: 800, telt: 'groente' }],
    ['Witte kool', G, 'koelkast', true, [27, 1.3, 2.4], { telt: 'groente' }],
    ['Rodekool', G, 'koelkast', true, [32, 1.4, 2.5], { telt: 'groente' }],
    ['Prei', G, 'koelkast', true, [30, 1.7, 2.3], { weegt: 180, telt: 'groente' }],
    ['Champignons', G, 'koelkast', true, [20, 2.7, 1.2], { telt: 'groente' }],
    ['Sperziebonen', G, 'koelkast', true, [30, 1.9, 3], { telt: 'groente' }],
    ['Snijbonen', G, 'koelkast', true, [28, 1.8, 2.8], { telt: 'groente' }],
    ['Andijvie', G, 'koelkast', true, [16, 1.3, 1.6], { telt: 'groente' }],
    ['Witlof', G, 'koelkast', true, [16, 1.1, 1.6], { telt: 'groente' }],
    ['Pompoen', G, 'koelkast', true, [35, 1, 1.5], { telt: 'groente' }],
    ['Spruitjes', G, 'koelkast', true, [40, 3.7, 4], { telt: 'groente' }],
    ['Chinese kool', G, 'koelkast', true, [14, 1.2, 1.2], { telt: 'groente' }],
    ['Paksoi', G, 'koelkast', true, [14, 1.4, 1], { telt: 'groente' }],
    ['Rode bieten', G, 'koelkast', true, [42, 1.6, 2.2], { telt: 'groente' }],
    ['IJsbergsla', G, 'koelkast', true, [13, 0.8, 1], { telt: 'groente' }],
    ['Verse spinazie', G, 'koelkast', true, [22, 2.6, 2], { telt: 'groente' }],
    ['Zuurkool', G, 'koelkast', false, [18, 1, 2.6], { telt: 'groente', staat: 'uitgelekt' }],
    ['Doperwten', G, 'vriezer', false, [75, 5.5, 5], { telt: 'groente' }],
    ['Zoete aardappelen', G, 'voorraadkast', true, [85, 1.6, 3], { staat: 'rauw' }],
    ['Krieltjes', G, 'koelkast', true, [80, 2, 1.8], { staat: 'rauw' }],
    ['Peren', 'stuks', 'voorraadkast', true, [56, 0.4, 2.6], { telt: 'fruit', weegt: 140, stuk: ['peer', 'peren'] }],
    ['Sinaasappels', 'stuks', 'voorraadkast', true, [48, 0.9, 1.8], { telt: 'fruit', weegt: 150, stuk: ['sinaasappel', 'sinaasappels'] }],
    ['Mandarijnen', 'stuks', 'voorraadkast', true, [45, 0.7, 1.5], { telt: 'fruit', weegt: 65, stuk: ['mandarijn', 'mandarijnen'] }],
    ['Kiwi’s', 'stuks', 'koelkast', true, [60, 1, 2.4], { telt: 'fruit', weegt: 75, stuk: ['kiwi', 'kiwi’s'] }],
    ['Druiven', G, 'koelkast', true, [72, 0.6, 1], { telt: 'fruit' }],
    ['Diepvriesfruit', G, 'vriezer', false, [45, 0.9, 3.5], { telt: 'fruit' }],
    ['Avocado’s', 'stuks', 'koelkast', true, [190, 2, 4.5], { weegt: 140, stuk: ['avocado', 'avocado’s'] }],
    ['Rozijnen', G, 'voorraadkast', false, [310, 2.5, 4], {}],
    ['Kipdijfilet', G, 'koelkast', true, [140, 19, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Kipdrumsticks', G, 'koelkast', true, [110, 11.5, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Kipgehakt', G, 'koelkast', true, [150, 19, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Half-om-halfgehakt', G, 'koelkast', true, [240, 18, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Speklappen', G, 'koelkast', true, [300, 16, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Spekblokjes', G, 'koelkast', true, [250, 16, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Shoarmavlees', G, 'koelkast', true, [130, 20, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Varkensfilet', G, 'koelkast', true, [115, 22, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Verse worst', G, 'koelkast', true, [260, 16, 0], { dier: ['vlees'], staat: 'rauw' }],
    ['Schnitzels', 'stuks', 'koelkast', true, [210, 16, 1], { weegt: 120, stuk: ['schnitzel', 'schnitzels'], dier: ['vlees'], controle: ['ei', 'zuivel'] }],
    ['Ham', G, 'koelkast', true, [115, 19, 0], { dier: ['vlees'] }],
    ['Kipfiletplakken', G, 'koelkast', true, [105, 21, 0], { dier: ['vlees'] }],
    ['Witvis', G, 'vriezer', false, [78, 17, 0], { dier: ['vis'], staat: 'rauw' }],
    ['Garnalen', G, 'vriezer', false, [70, 15, 0], { dier: ['vis'] }],
    ['Tonijn', G, 'voorraadkast', false, [110, 25, 0], { dier: ['vis'], staat: 'uitgelekt' }],
    ['Vissticks', 'stuks', 'vriezer', false, [195, 12, 1], { weegt: 30, stuk: ['visstick', 'vissticks'], dier: ['vis'], controle: ['ei', 'zuivel'] }],
    ['Tempeh', G, 'koelkast', true, [170, 18, 6], { peulvrucht: true }],
    ['Vegetarisch gehakt', G, 'koelkast', true, [140, 17, 5], { controle: ['ei', 'zuivel'] }],
    ['Falafel', G, 'koelkast', true, [240, 8, 7], { peulvrucht: true, controle: ['ei', 'zuivel'] }],
    ['Griekse yoghurt', G, 'koelkast', true, [115, 4.5, 0], { dier: ['zuivel'] }],
    ['Skyr', G, 'koelkast', true, [60, 10.5, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Mozzarella', G, 'koelkast', true, [250, 18, 0], { dier: ['zuivel'], controle: ['stremsel'], staat: 'uitgelekt' }],
    ['Geitenkaas', G, 'koelkast', true, [300, 19, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Roomkaas', G, 'koelkast', true, [240, 6, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Hüttenkäse', G, 'koelkast', true, [95, 12, 0], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Kookroom', 'ml', 'koelkast', true, [170, 2.8, 0], { dier: ['zuivel'] }],
    ['Crème fraîche', G, 'koelkast', true, [300, 2.4, 0], { dier: ['zuivel'] }],
    ['Boter', G, 'koelkast', false, [740, 0.6, 0], { dier: ['zuivel'] }],
    ['Pitabroodjes', 'stuks', 'voorraadkast', true, [255, 9, 3], { weegt: 70, stuk: ['pitabroodje', 'pitabroodjes'] }],
    ['Naanbrood', 'stuks', 'voorraadkast', true, [285, 8.5, 2.5], { weegt: 120, stuk: ['naanbrood', 'naanbroden'], controle: ['zuivel'] }],
    ['Crackers', 'stuks', 'voorraadkast', false, [370, 11, 12], { volkoren: true, weegt: 9, stuk: ['cracker', 'crackers'], controle: ['zuivel'] }],
    ['Pindakaas', G, 'voorraadkast', false, [630, 25, 7], {}],
    ['Jam', G, 'voorraadkast', false, [240, 0.4, 1], {}],
    ['Honing', G, 'voorraadkast', false, [320, 0.3, 0], {}],
    ['Bloem', G, 'voorraadkast', false, [345, 10, 3], {}],
    ['Fusilli', G, 'voorraadkast', false, [355, 12.5, 3], { staat: 'droog' }],
    ['Macaroni', G, 'voorraadkast', false, [355, 12.5, 3], { staat: 'droog' }],
    ['Volkoren spaghetti', G, 'voorraadkast', false, [345, 13.5, 9], { volkoren: true, staat: 'droog' }],
    ['Lasagnebladen', G, 'voorraadkast', false, [355, 12.5, 3], { staat: 'droog', controle: ['ei'] }],
    ['Zilvervliesrijst', G, 'voorraadkast', false, [350, 7.5, 3], { volkoren: true, staat: 'droog' }],
    ['Bulgur', G, 'voorraadkast', false, [345, 11.5, 10], { volkoren: true, staat: 'droog' }],
    ['Quinoa', G, 'voorraadkast', false, [365, 13.5, 7], { volkoren: true, staat: 'droog' }],
    ['Mie', G, 'voorraadkast', false, [350, 11.5, 3], { staat: 'droog', controle: ['ei'] }],
    ['Gnocchi', G, 'voorraadkast', false, [160, 4, 2], { controle: ['ei', 'zuivel'] }],
    ['Bruine bonen', G, 'voorraadkast', false, [110, 7, 7], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Zwarte bonen', G, 'voorraadkast', false, [110, 7.5, 7.5], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Linzen', G, 'voorraadkast', false, [95, 7.5, 5], { peulvrucht: true, staat: 'uitgelekt' }],
    ['Tomatenpuree', G, 'voorraadkast', false, [90, 4.5, 4], { telt: 'groente' }],
    ['Ketjap', 'ml', 'voorraadkast', false, [230, 2.5, 0], {}],
    ['Pesto', G, 'voorraadkast', false, [400, 5, 2], { dier: ['zuivel'], controle: ['stremsel'] }],
    ['Nasikruiden', G, 'voorraadkast', false, [180, 4, 4], { controle: ['vis'] }],
    ['Kerriepoeder', G, 'voorraadkast', false, [320, 13, null], {}],
    ['Italiaanse kruiden', G, 'voorraadkast', false, [270, 10, null], {}],
    ['Paprikapoeder', G, 'voorraadkast', false, [280, 14, null], {}]
  ];

  // Waar vind je het in de winkel? Zo staat ook je lijst op volgorde.
  const AFDELINGEN = ['Groente en fruit', 'Vlees, vis en vega', 'Zuivel en eieren', 'Brood', 'Voorraadkast', 'Diepvries', 'Overig'];
  const ANDERS = { 'Wokgroente': 0, 'Uien': 0, 'Knoflook': 0, 'Aardappelen': 0, 'Appels': 0, 'Bananen': 0, 'Hummus': 1, 'Tofu': 1, 'Currypasta': 4, 'Brood': 3, 'Wraps': 3, 'Pitabroodjes': 3, 'Naanbrood': 3,
    'Zoete aardappelen': 0, 'Krieltjes': 0, 'Peren': 0, 'Sinaasappels': 0, 'Mandarijnen': 0, 'Avocado’s': 0, 'Tempeh': 1, 'Vegetarisch gehakt': 1, 'Falafel': 1 };
  function afdeling(naam, plaats, x) {
    if (naam in ANDERS) return AFDELINGEN[ANDERS[naam]];
    if (plaats === 'vriezer') return AFDELINGEN[5];
    if (plaats === 'voorraadkast') return AFDELINGEN[4];
    const dier = x.dier || [];
    return AFDELINGEN[x.telt ? 0 : dier.indexOf('vlees') !== -1 || dier.indexOf('vis') !== -1 ? 1 : dier.length ? 2 : 6];
  }
  /** Ook voor een zelf verzonnen ingrediënt. Weten we het niet, dan staat het onderaan bij Overig. */
  function afdelingVan(id) { const i = PER_ID.get(id); return i ? i.afdeling : 'Overig'; }

  const LIJST = RIJEN.map(function (r) {
    const x = r[5];
    return {
      afdeling: afdeling(r[0], r[2], x),
      id: FE.kern.soorten.ingredientId(r[0]), naam: r[0], eenheid: r[1], plaats: r[2], bederfelijk: r[3],
      omrekening: x.weegt ? (r[1] === 'stuks' ? null : { stuks: x.weegt }) : null,
      weegt: x.weegt || null, stuk: x.stuk || null, staat: x.staat || null,
      voeding: { kcal: r[4][0], eiwit: r[4][1], vezels: r[4][2] },
      telt: x.telt || null, volkoren: !!x.volkoren, peulvrucht: !!x.peulvrucht, dier: x.dier || [], controle: x.controle || []
    };
  });
  const PER_ID = new Map(LIJST.map(function (i) { return [i.id, i]; }));

  /**
   * Jouw eigen ingrediënten gaan voor. Rekent jouw ingrediënt in een andere eenheid dan het recept,
   * dan gebruiken we alleen een bekend gewicht per stuk. Zonder dat gewicht meldt de rekenmotor dat er iets mist.
   */
  function metEigen(eigen) {
    const uit = new Map(PER_ID);
    eigen.forEach(function (i) {
      const b = PER_ID.get(i.id);
      if (!b) { uit.set(i.id, i); return; }
      const x = Object.assign({}, b, { naam: i.naam, eenheid: i.eenheid, bederfelijk: b.bederfelijk || i.bederfelijk });
      if (i.eenheid !== b.eenheid) {
        x.omrekening = null;
        if (b.weegt && b.eenheid === 'stuks' && i.eenheid === 'g') x.omrekening = { stuks: b.weegt };
        if (b.weegt && i.eenheid === 'stuks' && b.eenheid === 'g') x.omrekening = { g: 1 / b.weegt };
      }
      uit.set(i.id, x);
    });
    return Array.from(uit.values());
  }

  FE.gegevens.ingredienten = { LIJST, PER_ID, AFDELINGEN, afdelingVan, metEigen };
})(FE);
