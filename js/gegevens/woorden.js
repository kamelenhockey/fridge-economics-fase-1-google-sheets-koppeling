/*
  De woordenlijst: hoe noemen mensen een product, een hoeveelheid of een verpakking? Alles blijft op je eigen apparaat.
  Een naam die hier niet precies in staat, wordt hooguit een voorstel. Pastasaus telt dus nooit vanzelf als pasta.
*/
(function (FE) {
  'use strict';

  // Naam van het ingrediënt: andere woorden ervoor. Meervouden en verkleinwoorden staan er gewoon bij.
  const ANDERE = {
    'Havermout': 'havervlokken|haver', 'Halfvolle melk': 'melk|halfvolle melk|volle melk|magere melk', 'Halfvolle yoghurt': 'yoghurt|yoghurts|volle yoghurt|magere yoghurt|griekse yoghurt',
    'Appels': 'appel|appeltje|appeltjes|elstar|jonagold', 'Bananen': 'banaan|banaantje|banaantjes', 'Kaneel': 'kaneelpoeder', 'Brood': 'boterham|boterhammen|sneetje brood|sneetjes brood|volkorenbrood|volkoren brood|bruin brood',
    'Eieren': 'ei|eitje|eitjes|scharreleieren|vrije uitloopeieren', 'Tomaten': 'tomaat|tomaatje|tomaatjes|trostomaten|vleestomaten|cherrytomaten|kerstomaten', 'Belegen kaas': 'kaas|jonge kaas|jong belegen kaas|plakken kaas|oude kaas',
    'Komkommer': 'komkommers', 'Kikkererwten': 'kikkererwt|kekers', 'Passata': 'gezeefde tomaten|tomatenpassata|passata di pomodoro', 'Rode linzen': 'linzen|rode linze',
    'Uien': 'ui|uitje|uitjes|gele uien|rode uien|rode ui|gele ui', 'Wortels': 'wortel|worteltjes|peen|winterpeen|winterwortel|bospeen', 'Groentebouillon': 'bouillon|bouillonblokje|bouillonblokjes|groentebouillonblokjes',
    'Wraps': 'wrap|tortillawraps|tortilla wraps|volkoren wraps', 'Hummus': 'houmous|humus', 'Spinazie': 'diepvriesspinazie|verse spinazie|bladspinazie', 'Penne': 'penne rigate|droge penne', 'Volkoren penne': 'volkorenpenne',
    'Knoflook': 'teen knoflook|tenen knoflook|knoflookteen|knoflooktenen|teentje knoflook|teentjes knoflook|bol knoflook', 'Geraspte kaas': 'raspkaas|gemalen kaas', 'Olijfolie': 'olie|olijf olie|extra vierge olijfolie', 'Kidneybonen': 'kidney bonen|rode bonen|nierbonen',
    'Maïs': 'mais|maiskorrels|zoete mais', 'Paprika': 'paprikas|rode paprika|gele paprika|groene paprika|puntpaprika|rode paprikas', 'Rijst': 'witte rijst|zilvervliesrijst|basmatirijst|basmati rijst|pandanrijst', 'Chilikruiden': 'chilipoeder|chili kruiden',
    'Kokosmelk': 'kokos melk', 'Currypasta': 'rode currypasta|gele currypasta|curry pasta', 'Aardappelen': 'aardappel|aardappels|piepers|kruimige aardappelen', 'Feta': 'fetakaas|witte kaas', 'Wokgroente': 'wokgroenten|wokmix|roerbakgroente|roerbakgroenten',
    'Sojasaus': 'ketjap|soja saus', 'Boerenkool': 'gesneden boerenkool', 'Rookworst': 'rookworsten|worst', 'Witte bonen': 'witte boon|cannellinibonen', 'Kipfilet': 'kip|kipfilets|kippenborst', 'Shoarmakruiden': 'shoarma kruiden',
    'Zalmfilet': 'zalm|zalmfilets|zalmmoot|zalmmoten', 'Broccoli': 'broccolis|stronk broccoli|broccoliroosjes', 'Couscous': 'couscous', 'Magere kwark': 'kwark|volle kwark|franse kwark', 'Muesli': 'cruesli', 'Spaghetti': 'spagetti|spaghettis',
    'Rundergehakt': 'gehakt|half om half gehakt|rul gehakt', 'Tomatenblokjes': 'tomaten blokjes|blokjes tomaat|gepelde tomaten|tomatenstukjes', 'Noedels': 'noedel|mienestjes|mie|eiernoedels', 'Tofu': 'tahoe', 'Courgette': 'courgettes|courgetten'
  };
  // Losse stuks die niet één op één een stuk van het ingrediënt zijn.
  const GEWICHT = { 'teen knoflook': 4, 'tenen knoflook': 4, 'knoflookteen': 4, 'knoflooktenen': 4, 'teentje knoflook': 4, 'teentjes knoflook': 4, 'bol knoflook': 40 };
  // Staat een van deze woorden erbij, dan is het een ander product.
  const ANDER_PRODUCT = ['saus', 'soep', 'salade', 'maaltijd', 'chips', 'kroket', 'taart', 'sap', 'drink', 'puree', 'mix', 'spread', 'crackers', 'koek', 'ijs', 'burger', 'burgers', 'shampoo', 'kruiden', 'smaak', 'maaltijdpakket', 'pakket', 'schotel', 'pizza', 'baby', 'honden', 'katten', 'whisky', 'dip', 'dips', 'chutney', 'pesto', 'taartje', 'taartjes', 'chocopasta', 'chocoladereep', 'ravioli', 'tortellini', 'amuse', 'amuses', 'tataki', 'tartaar', 'tartelette', 'galettes', 'rollade', 'bubbels', 'gerookte', 'gerookt', 'snippers', 'petit', 'rosti', 'rostisterren', 'sterretjes', 'dessert', 'toetje', 'likeur', 'thee', 'brie', 'carpaccio', 'kattenvoer', 'hondenvoer', 'pate', 'vegetarische', 'plantaardige', 'vega', 'gevulde', 'babyvoeding', 'olvarit'];

  const TELWOORD = { nul: 0, een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12, halve: 0.5, half: 0.5, kwart: 0.25, anderhalf: 1.5, anderhalve: 1.5 };
  const BREUK = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
  const VAAG = ['paar', 'wat', 'beetje', 'enkele', 'restje', 'rest', 'scheutje', 'snufje', 'handje', 'een beetje'];
  // [eenheid, factor]
  const MAAT = { g: ['g', 1], gr: ['g', 1], gram: ['g', 1], grams: ['g', 1], kg: ['g', 1000], kilo: ['g', 1000], kilos: ['g', 1000], kilogram: ['g', 1000], ons: ['g', 100], pond: ['g', 500],
    ml: ['ml', 1], milliliter: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], deciliter: ['ml', 100], l: ['ml', 1000], lt: ['ml', 1000], ltr: ['ml', 1000], liter: ['ml', 1000], liters: ['ml', 1000],
    stuk: ['stuks', 1], stuks: ['stuks', 1], st: ['stuks', 1], stks: ['stuks', 1] };
  const VERPAKKING = { blik: 'blik', blikje: 'blik', blikjes: 'blik', blikken: 'blik', pak: 'pak', pakje: 'pak', pakjes: 'pak', pakken: 'pak', doos: 'pak', doosje: 'pak', doosjes: 'pak', dozen: 'pak', bak: 'pak', bakje: 'pak', bakjes: 'pak', fles: 'pak', flesje: 'pak', flessen: 'pak', rol: 'pak', tray: 'pak', net: 'zak', netje: 'zak',
    pot: 'pot', potje: 'pot', potjes: 'pot', potten: 'pot', zak: 'zak', zakje: 'zak', zakjes: 'zak', zakken: 'zak', bos: 'bos', bosje: 'bos', bosjes: 'bos', bossen: 'bos', krop: 'stuks', stronk: 'stuks' };

  function normaal(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’‘`´]/g, '').replace(/[^a-z0-9%+&.,/ -]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-.,]+|[-.,]+$/g, '').trim();
  }

  function zonderInhoud(s) { return String(s || '').replace(/[ ,]+\d+([.,]\d+)? ?(g|gram|kg|ml|cl|l|liter|st|stuks?)$/i, '').trim(); }
  /** "AH Kikkererwten" en "Jumbo Spinazie 450 g": het huismerk en de inhoud veranderen niet wat het is. */
  function kaal(s) { return zonderInhoud(s).replace(/^(ah|albert heijn|jumbo) +/i, ''); }

  const WOORD = new Map(); // genormaliseerd woord → ingrediënt
  FE.gegevens.ingredienten.LIJST.forEach(function (i) {
    [i.naam].concat((ANDERE[i.naam] || '').split('|').filter(Boolean)).forEach(function (w) { if (!WOORD.has(normaal(w))) WOORD.set(normaal(w), i); });
  });

  /**
   * eigen: de ingrediënten die de gebruiker zelf heeft.
   * → { ingredient, zeker } of null. zeker: de naam staat precies in de lijst. Anders is het een voorstel dat je moet bevestigen.
   */
  function zoek(naam, eigen) {
    const n = normaal(naam);
    if (!n) return null;
    const e = (eigen || []).find(function (i) { return normaal(i.naam) === n; });
    if (e) return { ingredient: e, zeker: true };
    if (WOORD.has(n)) return { ingredient: WOORD.get(n), zeker: true };
    const kort = normaal(kaal(naam));
    if (kort !== n && WOORD.has(kort)) return { ingredient: WOORD.get(kort), zeker: true };
    const woorden = n.split(/[ -]/);
    if (woorden.some(function (w) { return ANDER_PRODUCT.some(function (x) { return w === x || (x.length > 4 && w.length > x.length && w.slice(-x.length) === x); }) || /saus$|soep$|salade$/.test(w); })) return null;
    // De langste naam die er als los woord in staat.
    let beste = null;
    WOORD.forEach(function (i, w) { if ((' ' + woorden.join(' ') + ' ').indexOf(' ' + w.replace(/-/g, ' ') + ' ') !== -1 && w.length > 2 && (!beste || w.length > beste.w.length)) beste = { w: w, i: i }; });
    return beste ? { ingredient: beste.i, zeker: false } : null;
  }

  /** Aanvulsuggesties bij het typen: eerst wat ermee begint. */
  function vulAan(tekst, eigen, aantal) {
    const n = normaal(tekst);
    if (!n) return [];
    const uit = new Map();
    const zet = function (i, punten) { const al = uit.get(i.id); if (!al || al.p > punten) uit.set(i.id, { i: i, p: punten }); };
    (eigen || []).forEach(function (i) { const w = normaal(i.naam); if (w.indexOf(n) === 0) zet(i, 0); else if (w.indexOf(n) !== -1) zet(i, 2); });
    WOORD.forEach(function (i, w) { if (w.indexOf(n) === 0) zet(i, normaal(i.naam).indexOf(n) === 0 ? 0 : 1); else if ((' ' + w).indexOf(' ' + n) !== -1) zet(i, 2); });
    return Array.from(uit.values()).sort(function (a, b) { return a.p - b.p || (a.i.naam < b.i.naam ? -1 : 1); }).slice(0, aantal || 6).map(function (x) { return x.i; });
  }

  FE.gegevens.woorden = { normaal, zoek, vulAan, TELWOORD, BREUK, VAAG, MAAT, VERPAKKING, GEWICHT, kaal, zonderInhoud };
})(FE);
