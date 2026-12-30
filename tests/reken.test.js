/*
  De rekenmotor: T01 t/m T08, T31, T32, de drie standen van het pastavoorbeeld en de grensgevallen.
  Alle prijzen zijn verzonnen. De verwachte bedragen staan alleen hier.
*/
(function () {
  'use strict';
  const { geld } = FE.kern;
  const { bereken, prijs, acties, voorraad, mand } = FE.reken;
  const pasta = FE.gegevens.pasta;
  const DI = '2027-01-05';
  const DO = '2027-01-07';

  // ---------- Hulpjes ----------

  const ing = function (id, extra) { return Object.assign({ id: id, naam: id, eenheid: 'g', bederfelijk: false }, extra); };
  const eet = function (datum, vraag, extra) {
    return Object.assign({ id: 'eetmoment:' + datum, datum: datum, naam: 'Eten op ' + datum, ingredienten: Object.keys(vraag).map(function (id) {
      return { ingredientId: id, hoeveelheid: { aantal: vraag[id], eenheid: 'g' } };
    }) }, extra);
  };
  const partij = function (id, aantal, extra) { return Object.assign({ id: 'partij:' + id, ingredientId: id, begin: aantal, mutaties: [], reserveringen: [], gebruikVoor: null }, extra); };
  const art = function (winkel, id, gram, cent, extra) {
    return Object.assign({ id: winkel + '-' + id + '-' + gram, winkel: winkel, ingredientId: id, koppeling: 'bevestigd', naam: id, variant: null,
      inhoud: { aantal: gram, eenheid: 'g' }, prijs: cent == null ? null : { cent: cent, per: 'verpakking', soort: 'normaal' },
      artikelnummer: null, bronnummer: null, herkomst: { bron: 'test' } }, extra);
  };
  const actie = function (producten, regel, extra) {
    return Object.assign({ id: 'actie-' + producten[0].id, winkel: producten[0].winkel, naam: 'Actie', regel: regel, productIds: producten.map(function (p) { return p.id; }),
      combineren: false, van: '2027-01-04', tm: '2027-01-10', kaart: null, persoonlijk: false, geactiveerd: false, alleenOnline: false,
      maxKeer: null, stapelen: false, status: 'bevestigd', herkomst: { bron: 'test' } }, extra);
  };
  const EEN_PLUS_EEN = { soort: 'gratis', betaal: 1, gratis: 1 };
  const som = function (o) {
    return bereken({ ingredienten: o.ingredienten || Array.from(new Set(o.artikelen.map(function (a) { return a.ingredientId; }))).map(function (i) { return ing(i); }),
      eetmomenten: o.eten, partijen: o.partijen || [],
      levering: { artikelen: o.artikelen, aanbiedingen: o.acties || [], peildatum: DI, dekking: o.dekking || { ah: 'volledig', jumbo: 'volledig' }, status: 'ok' },
      keuze: { datum: o.datum || DI, kaarten: o.kaarten || {} } });
  };
  const totalen = function (u) { return [u.manden.ah.cent, u.manden.jumbo.cent, u.manden.vrij.cent]; };
  const kort = function (m) { return m.regels.map(function (r) { return r.aantal + 'x ' + r.productId + ' ' + r.cent; }); };
  const rest = function (m, id) { return m.resten.find(function (r) { return r.ingredientId === id; }).totaal; };
  const kosten = function (n, los, a) { return prijs.tabel(los, [a], n)[n]; };

  // ---------- De tests uit de opdracht ----------

  test('T01', 'Rijst: 150 g en 200 g nodig, 100 g in huis. Eén pak, € 1,80, 250 g over', function (t) {
    const u = som({ eten: [eet(DI, { rijst: 150 }), eet(DO, { rijst: 200 })], partijen: [partij('rijst', 100)], artikelen: [art('ah', 'rijst', 500, 180)] });
    t.gelijk(kort(u.manden.vrij), ['1x ah-rijst-500 180']);
    t.gelijk([u.manden.vrij.cent, rest(u.manden.vrij, 'rijst')], [180, 250]);
    t.gelijk(u.toewijzingen.map(function (x) { return x.datum + ' ' + x.aantal; }), [DI + ' 100'], 'eerst de eerste dag');
  });

  test('T02', 'Pasta 300 g nodig: met 200 g in huis € 1,60 en 400 g over, met 300 g in huis € 0 en niets over', function (t) {
    const met = function (n) { return som({ eten: [eet(DO, { pasta: 300 })], partijen: [partij('pasta', n)], artikelen: [art('jumbo', 'pasta', 500, 160)] }).manden.vrij; };
    t.gelijk([met(200).cent, rest(met(200), 'pasta')], [160, 400]);
    t.gelijk([met(300).cent, rest(met(300), 'pasta'), met(300).regels.length, met(300).volledig], [0, 0, 0, true]);
  });

  test('T03', '1+1 gratis op € 2,40: één € 2,40, twee € 2,40, drie € 4,80. Bij één geen korting', function (t) {
    const p = art('ah', 'passata', 200, 240);
    const a = actie([p], EEN_PLUS_EEN);
    t.gelijk([1, 2, 3].map(function (n) { return kosten(n, 240, a).cent; }), [240, 240, 480]);
    const een = som({ eten: [eet(DO, { passata: 200 })], artikelen: [p], acties: [a] }).manden.vrij.regels[0];
    t.gelijk([een.aantal, een.cent, een.korting, een.acties], [1, 240, 0, []], 'één pak meenemen, geen korting tonen');
    const twee = som({ eten: [eet(DO, { passata: 400 })], artikelen: [p], acties: [a] }).manden.vrij.regels[0];
    t.gelijk([twee.aantal, twee.cent, twee.korting, twee.acties[0].keer], [2, 240, 240, 1], 'gratis pak telt mee bij wat je meeneemt');
  });

  test('T04', 'Tweede halve prijs, 3 voor € 2 en 2+1 gratis, met losse exemplaren ernaast', function (t) {
    const p = art('ah', 'x', 100, 100);
    t.gelijk(kosten(3, 180, actie([p], { soort: 'tweede-halve-prijs' })).cent, 450);
    t.gelijk(kosten(4, 89, actie([p], { soort: 'x-voor-y', stuks: 3, cent: 200 })).cent, 289);
    t.gelijk(kosten(4, 200, actie([p], { soort: 'gratis', betaal: 2, gratis: 1 })).cent, 600);
  });

  test('T05', 'Actie 2 x 250 g voor € 3 is duurder dan huismerk 500 g voor € 2,60', function (t) {
    const merk = art('ah', 'koffie', 250, 190, { naam: 'Merk' });
    const huis = art('ah', 'koffie', 500, 260, { naam: 'Huismerk' });
    const u = som({ eten: [eet(DO, { koffie: 500 })], artikelen: [merk, huis], acties: [actie([merk], { soort: 'x-voor-y', stuks: 2, cent: 300 })] });
    t.gelijk(kort(u.manden.vrij), ['1x ah-koffie-500 260']);
  });

  test('T06', 'De aankoopdatum telt, niet de kookdag. Een partij van dinsdag gaat niet naar donderdag', function (t) {
    const p = art('ah', 'x', 500, 200);
    const a = actie([p], { soort: 'vaste-prijs', cent: 150 }, { tm: DI });
    const op = function (d) { return som({ datum: d, eten: [eet(DO, { x: 500 })], artikelen: [p], acties: [a] }); };
    t.gelijk([op(DI).manden.vrij.cent, op('2027-01-06').manden.vrij.cent], [150, 200]);
    t.gelijk(op('2027-01-06').vervallen[0].reden, 'was geldig t/m 5 jan');
    const u = som({ eten: [eet(DI, { x: 100 }), eet(DO, { x: 500 })], partijen: [partij('x', 400, { gebruikVoor: DI })], artikelen: [p] });
    t.gelijk(u.toewijzingen.map(function (x) { return [x.datum, x.aantal]; }), [[DI, 100]]);
    t.gelijk(u.tekorten, [{ ingredientId: 'x', aantal: 500 }], 'donderdag krijgt niets uit de partij van dinsdag');
    t.gelijk(rest(u.manden.vrij, 'x'), 0, 'wat te oud is telt niet als over');
  });

  test('T07', 'Zonder kaart, activering of deelname van de variant vervalt de korting', function (t) {
    const p = art('ah', 'x', 500, 200);
    const ander = art('ah', 'x', 250, 900);
    const met = function (extra, kaarten, producten) {
      const u = som({ kaarten: kaarten, eten: [eet(DO, { x: 500 })], artikelen: [p, ander], acties: [actie(producten || [p], { soort: 'vaste-prijs', cent: 150 }, extra)] });
      return u.manden.vrij.cent;
    };
    t.gelijk([met({ kaart: 'ahBonus' }, {}), met({ kaart: 'ahBonus' }, { jumboExtras: true }), met({ kaart: 'ahBonus' }, { ahBonus: true })], [200, 200, 150]);
    t.gelijk([met({ persoonlijk: true }), met({ persoonlijk: true, geactiveerd: true })], [200, 150]);
    t.gelijk([met({}, {}, [ander]), met({ productIds: null }), met({ alleenOnline: true }), met({ status: 'controle' })], [200, 200, 200, 200]);
  });

  test('T08', 'AH € 24,30, Jumbo € 23,80, samen € 22,90. Ook één cent voordeel telt, bij elke voorkeur', function (t) {
    const maak = function (a1, a2, j1, j2, voorkeur) {
      const invoer = { ingredienten: [ing('kip'), ing('kaas')], eetmomenten: [eet(DO, { kip: 500, kaas: 500 })], partijen: [],
        levering: { artikelen: [art('ah', 'kip', 500, a1), art('ah', 'kaas', 500, a2), art('jumbo', 'kip', 500, j1), art('jumbo', 'kaas', 500, j2)],
          aanbiedingen: [], dekking: { ah: 'volledig', jumbo: 'volledig' } }, keuze: { datum: DI, kaarten: {}, kostenslider: voorkeur } };
      return bereken(invoer);
    };
    let u = maak(1000, 1430, 1090, 1290);
    t.gelijk(totalen(u), [2430, 2380, 2290]);
    t.gelijk([u.voordeel, u.claim], [{ cent: 90, winkel: 'jumbo' }, 'laagste']);
    [undefined, 0, 25, 50, 75, 100].forEach(function (stand) { // de prijsfunctie kent geen voorkeuren
      u = maak(1000, 1430, 1001, 1379, stand);
      t.gelijk(totalen(u), [2430, 2380, 2379]);
      t.gelijk([u.voordeel.cent, u.manden.vrij.winkels], [1, ['ah', 'jumbo']]);
    });
  });

  test('T31', 'Drie pakken: twee bij AH met 1+1 en één bij Jumbo voor € 4,30, € 0,50 voordeliger', function (t) {
    const a = art('ah', 'passata', 200, 240);
    const j = art('jumbo', 'passata', 200, 190);
    const u = som({ eten: [eet(DO, { passata: 600 })], artikelen: [j, a], acties: [actie([a], EEN_PLUS_EEN, { maxKeer: 1 })] });
    t.gelijk(totalen(u), [480, 570, 430]);
    t.gelijk(kort(u.manden.vrij), ['2x ah-passata-200 240', '1x jumbo-passata-200 190'], 'twee winkels blijven twee regels en de bundel blijft bij AH');
    t.gelijk(u.voordeel, { cent: 50, winkel: 'ah' });
  });

  test('T32', 'Eén winkel mag leeg blijven. Na een ander recept, extra eter of andere voorraad blijft vrij kiezen nooit duurder', function (t) {
    const artikelen = [art('ah', 'pasta', 500, 190), art('ah', 'saus', 200, 240), art('jumbo', 'pasta', 500, 160), art('jumbo', 'saus', 200, 190), art('ah', 'kaas', 100, 210), art('jumbo', 'kaas', 150, 330)];
    const reken = function (vraag, eters, huis) {
      const u = som({ eten: [eet(DO, vraag, { porties: 2, eters: eters })], partijen: [partij('pasta', huis)], artikelen: artikelen });
      [u.manden.ah, u.manden.jumbo].forEach(function (m) { if (m.volledig) t.waar(u.manden.vrij.cent <= m.cent, 'vrij is duurder'); });
      return u;
    };
    const basis = reken({ pasta: 300, saus: 400 }, 2, 0);
    t.gelijk([basis.manden.vrij.winkels, basis.voordeel], [['jumbo'], { cent: 0, winkel: 'jumbo' }], 'AH blijft leeg');
    t.gelijk(reken({ pasta: 300, kaas: 100 }, 2, 0).manden.vrij.winkels, ['ah', 'jumbo'], 'ander recept');
    t.gelijk([2, 3, 4].map(function (e) { return reken({ pasta: 300, saus: 400 }, e, 0).manden.vrij.cent; }), [540, 730, 1080], 'extra eter');
    t.gelijk([0, 100, 300].map(function (h) { return reken({ pasta: 300, saus: 400 }, 2, h).manden.vrij.cent; }), [540, 540, 380], 'andere voorraad');
  });

  // ---------- Het pastavoorbeeld ----------

  const demo = function (wijzig) {
    const stand = pasta.begin();
    if (wijzig) wijzig(stand);
    return bereken(pasta.invoer(stand));
  };

  test('D01', 'Voorbeeld: samen € 5,90, alleen AH € 6,70, alleen Jumbo € 7,30, € 0,80 voordeel, 400 g penne over', function (t) {
    const u = demo();
    t.gelijk(totalen(u), [670, 730, 590]);
    t.gelijk(kort(u.manden.vrij), ['2x demo:ah-passata 240', '1x demo:jumbo-passata 190', '1x demo:jumbo-penne 160']);
    t.gelijk([u.voordeel, u.claim], [{ cent: 80, winkel: 'ah' }, 'laagste']);
    t.gelijk([rest(u.manden.vrij, 'ingredient:penne'), rest(u.manden.vrij, 'ingredient:passata')], [400, 0]);
  });
  test('D02', 'Voorbeeld met 300 g penne in huis: € 4,30 en geen pasta over', function (t) {
    const u = demo(function (s) { s.penne = 300; });
    t.gelijk([u.manden.vrij.cent, rest(u.manden.vrij, 'ingredient:penne')], [430, 0]);
  });
  test('D03', 'Voorbeeld zonder kaart, of een dag na de actie: € 7,30, alles bij Jumbo', function (t) {
    [function (s) { s.kaarten.ahBonus = false; }, function (s) { s.datum = pasta.DAGEN[3]; }].forEach(function (w) {
      const u = demo(w);
      t.gelijk([u.manden.vrij.cent, u.manden.vrij.winkels, u.vervallen.length], [730, ['jumbo'], 1]);
    });
    t.gelijk(demo().manden.vrij.cent, 590, 'herstellen geeft weer de beginstand');
  });

  // ---------- Ontbrekende en ongeldige invoer ----------

  test('R01', 'Een ontbrekende of ongeldige prijs wordt nooit nul', function (t) {
    [null, undefined, 0, -5, 1.5, NaN, '160', Infinity].forEach(function (cent) {
      const p = art('ah', 'x', 100, 100);
      p.prijs = { cent: cent, per: 'verpakking', soort: 'normaal' };
      t.gelijk(prijs.verpakking(p), null, String(cent));
      const u = som({ eten: [eet(DO, { x: 100 })], artikelen: [p] });
      t.gelijk([u.manden.vrij.cent, u.manden.vrij.volledig, u.ongeprijsd.length, u.claim], [null, false, 1, null], String(cent));
    });
    const geen = som({ eten: [eet(DO, { x: 100 })], ingredienten: [ing('x')], artikelen: [] });
    t.gelijk([geen.manden.ah.cent, geen.manden.vrij.ontbreekt], [null, [{ ingredientId: 'x', aantal: 100 }]]);
  });
  test('R02', 'Eén onbekende prijs maakt alleen de mand die hem nodig heeft onvolledig, zonder laagsteprijsclaim', function (t) {
    const u = demo(function (s) { s.prijzen['demo:jumbo-passata'].cent = null; });
    t.gelijk(totalen(u), [670, null, 640]);
    t.gelijk([u.manden.jumbo.bekendCent, u.manden.jumbo.volledig, u.claim], [160, false, 'laagste-bekende']);
    const half = som({ dekking: { ah: 'gedeeltelijk', jumbo: 'volledig' }, eten: [eet(DO, { x: 100 })], artikelen: [art('jumbo', 'x', 100, 99)] });
    t.gelijk([half.manden.vrij.cent, half.claim], [99, 'laagste-bekende']);
  });
  test('R03', 'Ongeldige voorraad, inhoud, datum of te laat boodschappen doen geeft uitleg en geen bedrag', function (t) {
    [null, -1, NaN].forEach(function (n) {
      const u = demo(function (s) { s.penne = n; });
      t.gelijk([u.manden.vrij, u.claim, u.problemen.length], [null, null, 1]);
    });
    t.gelijk(demo(function (s) { s.datum = ''; }).problemen, ['Kies de dag waarop je boodschappen doet.']);
    t.waar(/uiterlijk die dag/.test(demo(function (s) { s.datum = '2027-01-08'; }).problemen[0]));
    const u = demo(function (s) { s.prijzen['demo:jumbo-penne'].inhoud = null; });
    t.gelijk([u.manden.vrij.cent, u.controles.length, u.claim], [620, 1, 'laagste-bekende'], 'zonder inhoud telt alleen de penne van AH');
  });
  test('R04', 'Prijsinvoer: nul, leeg, negatief en tekst worden geweigerd', function (t) {
    ['', '0', '0,00', '-1', '€ -2', 'gratis', '1,999'].forEach(function (x) { t.waar(!geld.leesPrijs(x).ok && geld.leesPrijs(x).fout, x); });
    t.gelijk([geld.leesPrijs('1,9').cent, geld.leesPrijs('€ 2,40').cent, geld.leesPrijs('0,01').cent], [190, 240, 1]);
    const h = FE.kern.hoeveelheid.leesVoorraad;
    t.gelijk([h('0').aantal, h('1.250').aantal, h('1,25').aantal, h('').ok, h('-1').ok, h('veel').ok], [0, 1250, 1.25, false, false, false]);
  });

  // ---------- Prijzen en acties ----------

  test('R05', 'Prijs per kilo, liter en stuk. Een al afgeprijsd bedrag krijgt geen tweede korting', function (t) {
    const p = function (cent, per, inhoud, soort) { return { inhoud: inhoud, prijs: { cent: cent, per: per, soort: soort || 'normaal' } }; };
    t.gelijk([prijs.verpakking(p(998, 'kg', { aantal: 250, eenheid: 'g' })), prijs.verpakking(p(200, 'l', { aantal: 1.5, eenheid: 'l' })),
      prijs.verpakking(p(45, 'stuk', { aantal: 6, eenheid: 'stuks' })), prijs.verpakking(p(998, 'kg', { aantal: 2, eenheid: 'stuks' }))], [250, 300, 270, null]);
    const x = art('ah', 'x', 500, 150);
    x.prijs.soort = 'verkoop';
    const u = som({ eten: [eet(DO, { x: 500 })], artikelen: [x], acties: [actie([x], { soort: 'percentage', procent: 25 })] });
    t.gelijk([u.manden.vrij.cent, u.manden.vrij.regels[0].korting, u.vervallen[0].reden], [150, 0, 'de ingevulde prijs is al een actieprijs']);
  });
  test('R06', 'Vaste actieprijs en procenten, met maximum en eerlijke afronding', function (t) {
    const p = art('ah', 'x', 100, 100);
    t.gelijk(kosten(3, 200, actie([p], { soort: 'vaste-prijs', cent: 150 }, { maxKeer: 2 })).cent, 500, 'derde voor de volle prijs');
    t.gelijk(kosten(2, 199, actie([p], { soort: 'percentage', procent: 25 })).cent, 298);
    t.gelijk([kosten(2, 199, actie([p], { soort: 'percentage', procent: 25 })).delen[0].onzeker, kosten(2, 200, actie([p], { soort: 'percentage', procent: 25 })).delen[0].onzeker], [true, false], 'per stuk of over het totaal scheelt een cent');
    t.gelijk(kosten(1, 100, actie([p], { soort: 'vaste-prijs', cent: 150 })).cent, 100, 'een actie maakt nooit duurder');
    t.gelijk(kosten(7, 240, actie([p], EEN_PLUS_EEN, { maxKeer: 2 })).cent, 5 * 240);
  });
  test('R07', 'Onduidelijke acties krijgen “Controle nodig” en tellen niet mee', function (t) {
    const p = art('ah', 'x', 100, 100);
    const o = function (extra, regel) { return acties.beoordeel(actie([p], regel || EEN_PLUS_EEN, extra), p, { datum: DI, kaarten: {} }); };
    t.gelijk([o({ van: null }), o({ tm: '' }), o({ productIds: undefined }), o({ status: 'controle' }), o({}, { soort: 'mysterie' }), o({}, { soort: 'x-voor-y', stuks: 3, cent: 0 })]
      .map(function (x) { return x.telt + ' ' + x.status; }), Array(6).fill('false controle'));
    t.gelijk(o({}).status, 'geldig');
  });
  test('R08', 'Alleen een bevestigd passend product telt. Pastasaus is geen droge pasta', function (t) {
    const saus = art('ah', 'pasta', 500, 99, { naam: 'Pastasaus', koppeling: 'voorstel' });
    const u = som({ eten: [eet(DO, { pasta: 500 })], artikelen: [saus, art('ah', 'pasta', 500, 190, { id: 'penne' })] });
    t.gelijk([kort(u.manden.vrij), u.controles.length, u.claim], [['1x penne 190'], 1, 'laagste-bekende']);
  });

  // ---------- Voorraad ----------

  test('R09', 'Voorraad per partij: eerst wat eerst op moet, reserveringen blijven staan, mutaties apart van de planning', function (t) {
    const regels = [{ eetmomentId: 'a', datum: DI, ingredientId: 'x', nodig: 120 }, { eetmomentId: 'b', datum: DO, ingredientId: 'x', nodig: 200 }];
    const partijen = [partij('x', 100, { id: 'laat', gebruikVoor: null }), partij('x', 100, { id: 'vroeg', gebruikVoor: DI }),
      partij('x', 300, { id: 'apart', mutaties: [{ aantal: -100 }], reserveringen: [{ eetmomentId: 'b', aantal: 80 }, { aantal: 100 }] })];
    const kopie = JSON.stringify(partijen);
    const v = voorraad.verdeel(regels, partijen);
    t.gelijk(v.toewijzingen.map(function (x) { return x.eetmomentId + ' ' + x.partijId + ' ' + x.aantal; }), ['a vroeg 100', 'a apart 20', 'b apart 80', 'b laat 100']);
    t.gelijk(v.tekorten.map(function (x) { return x.eetmomentId + ' ' + x.aantal; }), ['b 20'], 'de reservering voor iets anders blijft staan');
    t.gelijk([v.over.get('apart'), voorraad.aanwezig(partijen[2])], [100, 200]);
    t.gelijk(JSON.stringify(partijen), kopie, 'plannen verandert de voorraad niet');
  });
  test('R10', 'Alleen bekende omrekeningen', function (t) {
    const n = FE.reken.eenheden.naarBasis;
    t.gelijk([n({ aantal: 1.5, eenheid: 'kg' }, ing('x')), n({ aantal: 2, eenheid: 'l' }, { eenheid: 'ml' }), n({ aantal: 2, eenheid: 'stuks' }, ing('ei', { omrekening: { stuks: 60 } }))], [1500, 2000, 120]);
    t.gelijk([n({ aantal: 1, eenheid: 'l' }, ing('x')), n({ aantal: 1, eenheid: 'pak' }, ing('x')), n({ aantal: 2, eenheid: 'stuks' }, ing('x')), n(null, ing('x'))], [null, null, null, null]);
    const u = som({ ingredienten: [ing('x')], eten: [{ id: 'e', datum: DO, naam: 'Soep', ingredienten: [{ ingredientId: 'x', hoeveelheid: { aantal: 1, eenheid: 'blik' } }] }], artikelen: [] });
    t.gelijk([u.problemen.length, u.manden.vrij], [1, null]);
  });

  // ---------- De goedkoopste mand ----------

  test('R11', 'Gelijke prijs: eerst minst bederfelijk over, dan minst over, dan vaste volgorde', function (t) {
    const bederf = som({ ingredienten: [ing('melk', { bederfelijk: true })], eten: [eet(DO, { melk: 500 })], artikelen: [art('ah', 'melk', 1000, 100), art('jumbo', 'melk', 500, 100)] });
    t.gelijk(kort(bederf.manden.vrij), ['1x jumbo-melk-500 100']);
    const gelijk = som({ eten: [eet(DO, { x: 500 })], artikelen: [art('jumbo', 'x', 500, 100), art('ah', 'x', 500, 100)] });
    t.gelijk(kort(gelijk.manden.vrij), ['1x ah-x-500 100']);
    // Samen in één actie: evenveel betalen, maar minder bederfelijk overhouden gaat voor minder houdbaar.
    const v = mand.vergelijk;
    t.waar(v({ cent: 1, bederf: 0.1, overig: 5 }, { cent: 1, bederf: 0.2, overig: 0 }) < 0);
    t.waar(v({ cent: 1, bederf: 9, overig: 9 }, { cent: 2, bederf: 0, overig: 0 }) < 0, 'één cent gaat voor');
  });
  test('R12', 'Bundel boven de behoefte: drie voor € 1,50 is voordeliger dan twee losse', function (t) {
    const p = art('ah', 'x', 100, 89);
    const u = som({ eten: [eet(DO, { x: 200 })], artikelen: [p], acties: [actie([p], { soort: 'x-voor-y', stuks: 3, cent: 150 })] });
    t.gelijk([kort(u.manden.vrij), rest(u.manden.vrij, 'x')], [['3x ah-x-100 150'], 100]);
  });
  test('R13', 'Mixactie: verschillende ingrediënten samen in één bundel, alleen bij dezelfde winkel en als combineren mag', function (t) {
    const a = art('ah', 'pasta', 500, 200);
    const b = art('ah', 'saus', 300, 250);
    const j = art('jumbo', 'saus', 300, 180);
    const reken = function (extra) {
      return som({ eten: [eet(DO, { pasta: 500, saus: 300 })], artikelen: [a, b, j], acties: [actie([a, b], EEN_PLUS_EEN, extra)] });
    };
    const samen = reken({ combineren: true });
    t.gelijk([samen.manden.vrij.cent, kort(samen.manden.vrij)], [250, ['1x ah-pasta-500 0', '1x ah-saus-300 250']], 'de goedkoopste is gratis');
    t.gelijk(reken({ combineren: false }).manden.vrij.cent, 380, 'niet combineren: elk eigen bundels');
    const max = som({ eten: [eet(DO, { pasta: 1000, saus: 600 })], artikelen: [a, b], acties: [actie([a, b], EEN_PLUS_EEN, { maxKeer: 1 })] });
    t.gelijk(max.manden.vrij.cent, 400 + 250, 'één keer in totaal: dan voor de duurste saus');
  });

  /** Onafhankelijke controle: elke mogelijke mand narekenen, zonder iets over te slaan. */
  function uitputtend(nodig, artikelen, lijst, max) {
    let beste = null;
    const n = artikelen.map(function () { return 0; });
    (function kies(i) {
      if (i < artikelen.length) { for (n[i] = 0; n[i] <= max; n[i]++) kies(i + 1); n[i] = 0; return; }
      const dekt = Object.keys(nodig).every(function (id) {
        return artikelen.reduce(function (s, p, k) { return s + (p.ingredientId === id ? n[k] * p.inhoud.aantal : 0); }, 0) >= nodig[id];
      });
      if (!dekt) return;
      let cent = 0;
      const gehad = new Set();
      lijst.forEach(function (a) {
        const lid = [];
        artikelen.forEach(function (p, k) { if (a.productIds.indexOf(p.id) !== -1) { gehad.add(k); for (let x = 0; x < n[k]; x++) lid.push([k, p.prijs.cent]); } });
        cent += simpel(lid, a);
      });
      artikelen.forEach(function (p, k) { if (!gehad.has(k)) cent += n[k] * p.prijs.cent; });
      if (beste === null || cent < beste) beste = cent;
    })(0);
    return beste;
  }
  /** Tweede, bewust simpele uitwerking van de kassaregels, los van js/reken. */
  function simpel(lid, a) {
    const groepen = a.combineren ? [lid] : Array.from(new Set(lid.map(function (x) { return x[0]; }))).map(function (k) { return lid.filter(function (x) { return x[0] === k; }); });
    const r = a.regel;
    const maat = { gratis: r.betaal + r.gratis, 'tweede-halve-prijs': 2, 'x-voor-y': r.stuks, 'vaste-prijs': 1, percentage: 1 }[r.soort];
    const kassa = function (g, keer) {
      const c = g.map(function (x) { return x[1]; }).sort(function (x, y) { return x - y; });
      let s = 0;
      c.forEach(function (x, i) {
        if (r.soort === 'gratis') s += i < keer * r.gratis ? 0 : x;
        else if (r.soort === 'tweede-halve-prijs') s += i < keer ? Math.ceil(x / 2) : x;
        else if (i >= keer * maat) s += x;
        else if (r.soort === 'percentage') s += Math.round(x * (100 - r.procent) / 100);
        else if (r.soort === 'vaste-prijs') s += Math.min(x, r.cent);
      });
      return r.soort === 'x-voor-y' ? s + keer * r.cent : s;
    };
    const verdeel = function (i, over) {
      if (i === groepen.length) return 0;
      let b = Infinity;
      for (let k = 0; k <= Math.min(over, Math.floor(groepen[i].length / maat)); k++) b = Math.min(b, kassa(groepen[i], k) + verdeel(i + 1, over - k));
      return b;
    };
    return verdeel(0, a.maxKeer == null ? Infinity : a.maxKeer);
  }

  test('R14', '400 willekeurige kleine manden kosten precies evenveel als bij volledig uitproberen', function (t) {
    let zaad = 20270104;
    const kies = function (n) { zaad = (Math.imul(zaad, 1103515245) + 12345) & 0x7fffffff; return (zaad >>> 8) % n; };
    let met = 0;
    for (let ronde = 0; ronde < 400; ronde++) {
      const ids = ['a', 'b'].slice(0, 1 + kies(2));
      const nodig = {};
      ids.forEach(function (id) { nodig[id] = 100 * (1 + kies(4)); });
      const artikelen = [];
      ids.forEach(function (id) {
        ['ah', 'jumbo'].forEach(function (w) {
          const maten = [100, 150, 200, 300].filter(function () { return kies(2); }).slice(0, ids.length === 1 ? 2 : 1);
          (maten.length ? maten : [200]).forEach(function (g) { artikelen.push(art(w, id, g, 50 + kies(200))); });
        });
      });
      const lijst = [];
      ['ah', 'jumbo'].forEach(function (w) {
        const p = artikelen.filter(function (x) { return x.winkel === w; });
        if (!kies(4)) return;
        const leden = kies(2) ? p : [p[kies(p.length)]];
        const regel = [EEN_PLUS_EEN, { soort: 'gratis', betaal: 2, gratis: 1 }, { soort: 'tweede-halve-prijs' }, { soort: 'x-voor-y', stuks: 2 + kies(2), cent: 100 + kies(250) },
          { soort: 'vaste-prijs', cent: 40 + kies(100) }, { soort: 'percentage', procent: 10 + kies(60) }][kies(6)];
        lijst.push(actie(leden, regel, { id: 'actie-' + w, combineren: !!kies(2), maxKeer: kies(2) ? 1 + kies(2) : null }));
        if (leden.length > 1) met++;
      });
      const u = som({ ingredienten: ids.map(function (i) { return ing(i); }), eten: [eet(DO, nodig)], artikelen: artikelen, acties: lijst });
      ['vrij', 'ah', 'jumbo'].forEach(function (soort) {
        const p = artikelen.filter(function (x) { return soort === 'vrij' || x.winkel === soort; });
        // Behoefte van hooguit vier pakken plus een volle bundel van drie: meer uitproberen kan niets opleveren.
        const goed = uitputtend(nodig, p, lijst.filter(function (a) { return soort === 'vrij' || a.winkel === soort; }), p.length > 3 ? 6 : 7);
        t.gelijk(u.manden[soort].cent, goed, 'ronde ' + ronde + ' ' + soort + ' ' + JSON.stringify({ nodig: nodig, p: p.map(function (x) { return [x.id, x.prijs.cent]; }), lijst: lijst }));
      });
      const m = u.manden.vrij;
      t.gelijk(m.regels.reduce(function (s, r) { return s + r.cent; }, 0), m.cent, 'de regels tellen op tot het totaal');
      t.waar(m.regels.every(function (r) { return Number.isInteger(r.cent) && r.cent >= 0 && r.aantal > 0; }));
      t.waar(m.cent <= Math.min(u.manden.ah.cent, u.manden.jumbo.cent));
      t.waar(u.volledigGezocht);
    }
    t.waar(met > 60, 'genoeg gevallen met een gedeelde actie: ' + met);
  });

  test('R15', 'Alleen bij extreme aantallen stopt het rekenen. Dat staat dan in de uitkomst', function (t) {
    const u = som({ eten: [eet(DO, { x: 90000 })], artikelen: [art('ah', 'x', 1, 1), art('jumbo', 'x', 1000, 200)] });
    t.gelijk([u.manden.vrij.cent, u.manden.ah.volledig, u.volledigGezocht, u.claim], [18000, false, false, 'laagste-bekende']);
  });

  test('R16', 'Stapelen zonder bewijs gebeurt niet: een exemplaar krijgt hooguit één korting', function (t) {
    const p = art('ah', 'x', 100, 200);
    const u = som({ eten: [eet(DO, { x: 200 })], artikelen: [p], acties: [actie([p], EEN_PLUS_EEN, { id: 'een' }), actie([p], { soort: 'vaste-prijs', cent: 150 }, { id: 'twee' })] });
    t.gelijk(u.manden.vrij.cent, 200, 'niet 1+1 over de actieprijs');
    const s = som({ eten: [eet(DO, { x: 200 })], artikelen: [p], acties: [actie([p], EEN_PLUS_EEN, { stapelen: true })] });
    t.gelijk([s.manden.vrij.cent, s.claim], [200, 'laagste-bekende']);
  });

  // ---------- Prijsbron en uitvoer ----------

  test('R17', 'Prijsbron: een storing geeft een lege levering, rommel wordt niet overgenomen', async function (t) {
    const { haal } = FE.reken.prijsbron;
    const stuk = await haal({ id: 'x', naam: 'De prijsdienst', lees: function () { throw new Error('storing'); } }, { datum: DI });
    t.gelijk([stuk.status, stuk.artikelen.length, stuk.dekking, stuk.uitleg], ['niet-beschikbaar', 0, { ah: 'onbekend', jumbo: 'onbekend' }, 'De prijsdienst is nu niet bereikbaar.']);
    t.gelijk((await haal({ id: 'x', naam: 'X', lees: async function () { return 'nee'; } })).status, 'niet-beschikbaar');
    const goed = art('ah', 'x', 100, 100);
    const half = await haal({ id: 'x', naam: 'X', lees: async function () { return { artikelen: [goed, goed, null, { id: 'y', winkel: 'lidl', naam: 'Y' }], aanbiedingen: [null], peildatum: DI, dekking: { ah: 'volledig' } }; } });
    t.gelijk([half.artikelen.length, half.aanbiedingen.length, half.dekking, half.peildatum], [1, 0, { ah: 'gedeeltelijk', jumbo: 'onbekend' }, DI]);
    const live = await haal(pasta.bron(pasta.begin()), { datum: DI });
    t.gelijk(bereken(pasta.invoer(pasta.begin(), live)).manden.vrij.cent, 590, 'zelfde uitkomst via het koppelvlak');
  });
  test('R18', 'De gekopieerde bon komt uit dezelfde berekening', function (t) {
    const tekst = FE.reken.bontekst.bontekst(demo(), 'vrij');
    ['2 × Passata 200 g  € 2,40  (1+1 gratis)', 'Samen € 3,50', 'Totaal € 5,90'].forEach(function (x) { t.waar(tekst.indexOf(x) !== -1, x + ' in ' + tekst); });
    const leeg = FE.reken.bontekst.bontekst(demo(function (s) { s.prijzen['demo:jumbo-passata'].cent = null; }), 'jumbo');
    t.waar(/Nog niet compleet/.test(leeg) && !/Totaal/.test(leeg));
  });
  test('R19', 'De rekenmotor verandert zijn invoer niet en geeft altijd hetzelfde antwoord', function (t) {
    const invoer = pasta.invoer(pasta.begin());
    const voor = JSON.stringify(invoer);
    const een = JSON.stringify(bereken(invoer).manden);
    t.gelijk([JSON.stringify(bereken(invoer).manden) === een, JSON.stringify(invoer) === voor], [true, true]);
  });
})();
