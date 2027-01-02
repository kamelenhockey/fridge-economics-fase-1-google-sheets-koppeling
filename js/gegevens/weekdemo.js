/*
  De voorbeeldweek: een complete werkweek voor één persoon, met een verzonnen winkelcatalogus en verzonnen aanbiedingen.
  Geen enkele prijs hoort bij een echte winkelweek. Deze prijzen tellen alleen in het voorbeeld, nooit in je eigen week.
*/
(function (FE) {
  'use strict';

  const { ingredientId } = FE.kern.soorten;
  const { datum } = FE.kern;
  const WEEK = '2027-01-04';    // maandag
  const VANDAAG = '2027-01-04'; // in het voorbeeld is het altijd maandagochtend
  const BUDGET = 3000;

  // ingrediënt: [winkel, inhoud, cent, variant]. De inhoud is in de eenheid van het ingrediënt, dus brood in sneetjes.
  const CATALOGUS = {
    'Havermout': [['ah', 500, 99], ['ah', 1000, 175], ['jumbo', 500, 95]],
    'Halfvolle melk': [['ah', 1000, 119], ['ah', 500, 75], ['jumbo', 1000, 115], ['jumbo', 500, 79]],
    'Halfvolle yoghurt': [['ah', 500, 95], ['ah', 1000, 149], ['jumbo', 500, 89], ['jumbo', 1000, 145]],
    'Appels': [['ah', 6, 199, 'zak'], ['ah', 1, 45, 'los'], ['jumbo', 4, 145, 'schaal'], ['jumbo', 1, 42, 'los']],
    'Bananen': [['ah', 5, 145, 'tros'], ['ah', 1, 32, 'los'], ['jumbo', 1, 29, 'los']],
    'Kaneel': [['ah', 40, 129], ['jumbo', 35, 109]],
    'Brood': [['ah', 22, 189, 'volkoren, heel'], ['ah', 11, 119, 'volkoren, half'], ['jumbo', 20, 179, 'volkoren, heel'], ['jumbo', 10, 109, 'volkoren, half']],
    'Eieren': [['ah', 6, 189], ['ah', 10, 285], ['jumbo', 6, 179], ['jumbo', 10, 275]],
    'Tomaten': [['ah', 500, 189, 'tros'], ['ah', 250, 119, 'snoep'], ['jumbo', 500, 175, 'tros'], ['jumbo', 250, 125, 'snoep']],
    'Belegen kaas': [['ah', 200, 199, 'plakken'], ['ah', 400, 369, 'stuk'], ['jumbo', 200, 189, 'plakken']],
    'Komkommer': [['ah', 350, 99], ['jumbo', 350, 89]],
    'Couscous': [['ah', 275, 99], ['ah', 500, 135], ['jumbo', 500, 125]],
    'Kikkererwten': [['ah', 240, 79, 'blik'], ['jumbo', 265, 75, 'blik']],
    'Passata': [['ah', 500, 139], ['ah', 700, 179], ['jumbo', 500, 135], ['jumbo', 690, 169]],
    'Rode linzen': [['ah', 250, 179], ['ah', 500, 299], ['jumbo', 400, 255]],
    'Uien': [['ah', 500, 75], ['ah', 1000, 109], ['jumbo', 1000, 105]],
    'Wortels': [['ah', 500, 85], ['jumbo', 500, 79], ['jumbo', 1000, 119]],
    'Groentebouillon': [['ah', 8, 119], ['jumbo', 10, 125]],
    'Wraps': [['ah', 6, 139], ['jumbo', 8, 155]],
    'Hummus': [['ah', 200, 119], ['jumbo', 200, 109]],
    'Spinazie': [['ah', 450, 129, 'diepvries'], ['ah', 750, 185, 'diepvries'], ['jumbo', 450, 119, 'diepvries']],
    'Penne': [['ah', 500, 129], ['ah', 1000, 215], ['jumbo', 500, 119]],
    'Volkoren penne': [['ah', 500, 149], ['jumbo', 500, 145]],
    'Knoflook': [['ah', 50, 69, 'bol'], ['jumbo', 150, 129, 'drie bollen']],
    'Geraspte kaas': [['ah', 150, 219], ['jumbo', 175, 239]],
    'Olijfolie': [['ah', 500, 549], ['jumbo', 500, 529]],
    'Kidneybonen': [['ah', 240, 85, 'blik'], ['jumbo', 265, 79, 'blik']],
    'Maïs': [['ah', 285, 99, 'blik'], ['ah', 140, 69, 'blikje'], ['jumbo', 285, 95, 'blik']],
    'Paprika': [['ah', 1, 95, 'los'], ['ah', 3, 199, 'mix'], ['jumbo', 1, 89, 'los'], ['jumbo', 3, 189, 'mix']],
    'Rijst': [['ah', 400, 109], ['ah', 1000, 189], ['jumbo', 1000, 179]],
    'Chilikruiden': [['ah', 35, 99], ['jumbo', 40, 95]],
    'Kokosmelk': [['ah', 200, 95], ['ah', 400, 149], ['jumbo', 400, 139]],
    'Currypasta': [['ah', 70, 125], ['jumbo', 100, 149]],
    'Aardappelen': [['ah', 1000, 179], ['ah', 3000, 349], ['jumbo', 1000, 169]],
    'Feta': [['ah', 200, 199], ['jumbo', 150, 159]],
    'Wokgroente': [['ah', 400, 159], ['jumbo', 400, 149]],
    'Sojasaus': [['ah', 150, 139], ['jumbo', 150, 129]],
    'Boerenkool': [['ah', 450, 139, 'diepvries'], ['jumbo', 600, 165, 'diepvries']],
    'Rookworst': [['ah', 275, 249], ['jumbo', 250, 225]],
    'Witte bonen': [['ah', 240, 85, 'blik'], ['jumbo', 265, 79, 'blik']],
    'Kipfilet': [['ah', 300, 345], ['ah', 600, 649], ['jumbo', 320, 349]],
    'Shoarmakruiden': [['ah', 30, 99], ['jumbo', 30, 95]],
    'Zalmfilet': [['ah', 250, 475], ['jumbo', 240, 449]],
    'Broccoli': [['ah', 400, 119], ['jumbo', 500, 135]],
    'Magere kwark': [['ah', 500, 135], ['jumbo', 500, 129], ['jumbo', 1000, 219]],
    'Muesli': [['ah', 500, 235], ['jumbo', 750, 299]],
    'Spaghetti': [['ah', 500, 125], ['jumbo', 500, 115]],
    'Rundergehakt': [['ah', 300, 379], ['ah', 500, 589], ['jumbo', 300, 369]],
    'Tomatenblokjes': [['ah', 400, 79, 'blik'], ['jumbo', 400, 75, 'blik']],
    'Noedels': [['ah', 250, 125], ['jumbo', 250, 119]],
    'Tofu': [['ah', 375, 249], ['jumbo', 375, 239]],
    'Courgette': [['ah', 1, 95, 'los'], ['jumbo', 1, 89, 'los']],
    'Ham': [['ah', 150, 215, 'plakken'], ['jumbo', 150, 205, 'plakken']],
    'Mozzarella': [['ah', 125, 99], ['jumbo', 125, 95]],
    'Pesto': [['ah', 190, 199, 'pot'], ['jumbo', 190, 189, 'pot']],
    'Hamburgers': [['ah', 2, 349], ['jumbo', 4, 599]],
    'Hamburgerbroodjes': [['ah', 4, 149], ['jumbo', 4, 145]],
    'Macaroni': [['ah', 500, 125], ['jumbo', 500, 119]],
    'Kookroom': [['ah', 250, 129], ['jumbo', 250, 125]],
    'Spekblokjes': [['ah', 250, 299], ['jumbo', 250, 289]],
    'Doperwten': [['ah', 450, 139, 'diepvries'], ['jumbo', 450, 129, 'diepvries']],
    'Satésaus': [['ah', 300, 249], ['jumbo', 300, 239]],
    'Sperziebonen': [['ah', 400, 199], ['jumbo', 400, 189]],
    'Kipdijfilet': [['ah', 300, 379], ['ah', 600, 719], ['jumbo', 320, 385]],
    'Citroenen': [['ah', 1, 55, 'los'], ['ah', 4, 179, 'net'], ['jumbo', 1, 52, 'los'], ['jumbo', 4, 169, 'net']],
    'Tijm': [['ah', 12, 119], ['jumbo', 15, 109]],
    'Chorizo': [['ah', 200, 289], ['jumbo', 225, 299]],
    'Gnocchi': [['ah', 500, 149], ['jumbo', 400, 135], ['jumbo', 800, 245]],
    'Champignons': [['ah', 250, 129], ['ah', 400, 199], ['jumbo', 250, 125], ['jumbo', 500, 219]],
    'Risottorijst': [['ah', 500, 219], ['jumbo', 400, 199]],
    'Parmezaanse kaas': [['ah', 100, 259, 'geraspt'], ['ah', 200, 479, 'stuk'], ['jumbo', 150, 359, 'stuk']],
    'Boter': [['ah', 250, 239], ['jumbo', 250, 229]],
    'Komijn': [['ah', 40, 119], ['jumbo', 35, 99]],
    'Paprikapoeder': [['ah', 45, 105], ['jumbo', 40, 99]],
    'Pindakaas': [['ah', 350, 249], ['ah', 600, 389], ['jumbo', 350, 235]],
    'Tonijn': [['ah', 110, 149, 'blik'], ['ah', 330, 399, 'drie blikken'], ['jumbo', 110, 139, 'blik']],
    'Roomkaas': [['ah', 200, 189], ['jumbo', 200, 179]]
  };
  // winkel, naam, regel, ingrediënten, kaart, hooguit zo vaak, t/m welke dag van de week
  const ACTIES = [
    ['ah', 'Bonen en kikkererwten 1+1 gratis', { soort: 'gratis', betaal: 1, gratis: 1 }, ['Kikkererwten', 'Kidneybonen', 'Witte bonen'], 'ahBonus', 2, 6],
    ['jumbo', 'Passata tweede halve prijs', { soort: 'tweede-halve-prijs' }, ['Passata'], null, null, 6],
    ['ah', 'Halfvolle yoghurt 25% korting', { soort: 'percentage', procent: 25 }, ['Halfvolle yoghurt'], 'ahBonus', null, 2],
    ['jumbo', 'Kipfilet voor € 2,99', { soort: 'vaste-prijs', cent: 299 }, ['Kipfilet'], 'jumboExtras', null, 6]
  ];
  // ingrediënt, hoeveelheid, dagen na maandag dat het op moet (of niets), plek als die anders is dan gewoonlijk
  const VOORRAAD = [
    ['Penne', 200], ['Havermout', 150], ['Rijst', 150], ['Olijfolie', 400], ['Uien', 200], ['Kaneel', 25], ['Knoflook', 20],
    ['Shoarmakruiden', 15], ['Chilikruiden', 10], ['Groentebouillon', 3], ['Sojasaus', 60],
    ['Halfvolle yoghurt', 300, 2], ['Eieren', 3, 5], ['Wortels', 250, 3], ['Tomaten', 200, 2], ['Feta', 60, 4],
    ['Tomatenketchup', 250, null, 'koelkast'], ['Mayonaise', 180, null, 'koelkast'], ['Mosterd', 120, null, 'koelkast'] // open potten staan in de deur
  ];
  // Eén vast, met de hand gekozen startmenu. De planner mag er iets beters bij zoeken.
  const MENU = {
    ontbijt: ['havermout-appel', 'overnight-oats', 'brood-ei', 'havermout-appel', 'brood-ei'],
    lunch: ['broodje-kaas', 'hummuswrap', 'tomaten-linzensoep', 'broodje-kaas', 'hummuswrap'],
    diner: ['penne-tomaat', 'groentecurry', 'kip-couscous', 'chili-sin-carne', 'ovenschotel-feta']
  };

  function productId(winkel, naam, inhoud) { return 'demo:' + winkel + '-' + ingredientId(naam).slice(11) + '-' + inhoud; }

  /** De verzonnen catalogus, in dezelfde vorm als een echte prijsbron. */
  function lees() {
    const { PER_ID } = FE.gegevens.ingredienten;
    const artikelen = [];
    Object.keys(CATALOGUS).forEach(function (naam, n) {
      const i = PER_ID.get(ingredientId(naam));
      CATALOGUS[naam].forEach(function (r, k) {
        artikelen.push({ id: productId(r[0], naam, r[1]), ingredientId: i.id, koppeling: 'bevestigd', winkel: r[0], naam: naam, variant: r[3] || null,
          inhoud: { aantal: r[1], eenheid: i.eenheid }, prijs: { cent: r[2], per: 'verpakking', soort: 'normaal' },
          artikelnummer: 'voorbeeld-' + (100 + n) + (k + 1), bronnummer: null, herkomst: { bron: 'voorbeeld', gecontroleerd: WEEK } });
      });
    });
    return {
      artikelen: artikelen,
      aanbiedingen: ACTIES.map(function (a, n) {
        return { id: 'demo:actie-' + (n + 1), winkel: a[0], naam: a[1], regel: a[2], combineren: a[3].length > 1, van: WEEK, tm: datum.verschuif(WEEK, a[6]), kaart: a[4],
          productIds: artikelen.filter(function (p) { return p.winkel === a[0] && a[3].indexOf(p.naam) !== -1; }).map(function (p) { return p.id; }),
          persoonlijk: false, geactiveerd: false, alleenOnline: false, maxKeer: a[5], stapelen: false, status: 'bevestigd', herkomst: { bron: 'voorbeeld', gecontroleerd: WEEK } };
      }),
      peildatum: WEEK, dekking: { ah: 'volledig', jumbo: 'volledig' }
    };
  }
  let geleverd = null;
  function levering() { if (!geleverd) geleverd = FE.reken.prijsbron.controleer(lees()); return geleverd; }

  /** De voorraad en het menu als gewone, bewerkbare gegevens. */
  function voorraad() {
    return VOORRAAD.map(function (r) {
      const i = FE.gegevens.ingredienten.PER_ID.get(ingredientId(r[0]));
      return { naam: r[0], ingredientId: i.id, hoeveelheid: { aantal: r[1], eenheid: i.eenheid }, plaats: r[3] || i.plaats, gebruikVoor: r[2] == null ? null : datum.verschuif(WEEK, r[2]) };
    });
  }
  function momenten() {
    const uit = {};
    FE.plan.week.SOORTEN.forEach(function (s) {
      MENU[s].forEach(function (naam, d) {
        const r = FE.gegevens.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; });
        uit[FE.plan.week.DAGEN[d] + '-' + s] = Object.assign({}, FE.plan.week.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam }, vooraf: !!(r.vooraf && r.vooraf.moet) });
      });
    });
    return uit;
  }

  FE.gegevens.weekdemo = { WEEK, VANDAAG, BUDGET, CATALOGUS, levering, voorraad, momenten };
})(FE);
