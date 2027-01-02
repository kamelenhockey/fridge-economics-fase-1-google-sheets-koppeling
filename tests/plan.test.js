/*
  T13 t/m T26 en T33: het weekmenu, de harde eisen, het zoeken en de schuifregelaars.
  Kleine, verzonnen gegevens. Dezelfde functies als in de app.
*/
(function () {
  'use strict';
  const { week: W, geschikt, recept, wensen, rangschik, zoeken, planner, uitleg, kosten, meten } = FE.plan;
  const { RECEPTEN } = FE.gegevens.recepten;
  const EERSTE = RECEPTEN.slice(0, 23); // de eerste reeks: 5 ontbijten, 6 lunches en 12 avondmaaltijden. Genoeg om een regel op de grens te testen
  const { AANGENOMEN, PER_ID } = FE.gegevens.spullen;
  const D = FE.gegevens.weekdemo;
  const WEEK = D.WEEK;
  const ing = function (naam) { return FE.kern.soorten.ingredientId(naam); };

  // ---------- Bouwstenen ----------

  function nul(velden) { const u = {}; wensen.IDS.forEach(function (id) { u[id] = (velden || {})[id] || 0; }); return u; }
  function proefrecept(id, soort, ingredienten, extra) {
    return Object.assign({ id: 'recept:' + id, versie: 1, familie: id, naam: id, soorten: [].concat(soort), keuken: 'nederlands', gerecht: 'brood', hoofd: id, bereiding: 'koud', smaken: [], pit: 0, mee: true,
      porties: 1, ingredienten: ingredienten, stappen: [], tijd: { actief: 5, totaal: 5, extra: 0 }, snijwerk: 0, techniek: 0, pitten: 0, spullen: [], afwas: ['mes'], bewaren: 2, koud: true, koelkast: false,
      vooraf: null, varianten: [] }, extra);
  }
  function levering(rijen) { // [winkel, ingrediënt, inhoud, cent]
    return { artikelen: rijen.map(function (r) {
      const i = FE.gegevens.ingredienten.PER_ID.get(ing(r[1]));
      return { id: 'p:' + r[0] + '-' + ing(r[1]).slice(11) + '-' + r[2], ingredientId: i.id, koppeling: 'bevestigd', winkel: r[0], naam: r[1], variant: null, inhoud: { aantal: r[2], eenheid: i.eenheid },
        prijs: r[3] == null ? null : { cent: r[3], per: 'verpakking', soort: 'normaal' }, herkomst: { bron: 'test' } };
    }), aanbiedingen: [], peildatum: WEEK, dekking: { ah: 'volledig', jumbo: 'volledig' }, status: 'ok' };
  }
  /** o: { recepten, profiel, voorraad: [[naam, aantal, gebruikVoor]], levering, budget, vandaag, koopdatum, andere } */
  function omgeving(o) {
    o = o || {};
    const recepten = o.recepten || RECEPTEN;
    const ingredienten = new Map(FE.gegevens.ingredienten.LIJST.map(function (i) { return [i.id, i]; }));
    const partijen = (o.voorraad || []).map(function (v, n) { return { id: 'partij:' + n, ingredientId: ing(v[0]), begin: v[1], mutaties: [], reserveringen: [], gebruikVoor: v[2] || null }; });
    const koopdatum = o.koopdatum || WEEK;
    return {
      profiel: wensen.profiel(Object.assign({}, o.profiel)), recepten: recepten, ingredienten: ingredienten, vandaag: o.vandaag || WEEK, koopdatum: koopdatum, zondag: '2027-01-10', partijen: partijen,
      levering: o.levering || D.levering(), keuze: { datum: koopdatum, kaarten: o.kaarten || { ahBonus: true, jumboExtras: false } }, andere: o.andere || [], budget: o.budget === undefined ? 3000 : o.budget,
      zoek: function (id, versie, variant) { const r = recepten.find(function (x) { return x.id === id && x.versie === versie; }); return r ? recept.maak(r, variant) : null; },
      inHuis: function (r, n, dag) {
        return recept.hoeveelheden(r, n).every(function (h) {
          return partijen.filter(function (p) { return p.ingredientId === h.ingredientId && (!p.gebruikVoor || p.gebruikVoor >= dag); }).reduce(function (s, p) { return s + p.begin; }, 0) >= h.hoeveelheid.aantal;
        });
      }
    };
  }
  function kook(naam, extra) {
    const r = typeof naam === 'string' ? RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; }) : naam;
    return Object.assign({}, W.LEEG, { wat: 'maken', recept: r ? { id: r.id, versie: r.versie, variant: null, naam: r.naam } : null }, extra);
  }
  function plan(momenten, eters) { return { week: WEEK, eters: eters || 1, kookzin: null, momenten: momenten }; }
  function voor(dagen, soort, maak) { const u = {}; dagen.split(' ').forEach(function (d, i) { u[d + '-' + soort] = maak(d, i); }); return u; }
  function bon(p, ctx) {
    return FE.reken.bereken({ ingredienten: Array.from(ctx.ingredienten.values()), eetmomenten: ctx.andere.concat(W.eetmomenten(p, ctx.zoek).eetmomenten), partijen: ctx.partijen, levering: ctx.levering, keuze: ctx.keuze });
  }
  function nodig(u, naam) { return u.behoefte.filter(function (r) { return r.ingredientId === ing(naam); }).reduce(function (n, r) { return n + r.nodig; }, 0); }
  function rest(u, naam) { return u.manden.vrij.resten.find(function (r) { return r.ingredientId === ing(naam); }).totaal; }
  function gekocht(u, naam) { return u.manden.vrij.regels.filter(function (r) { return r.ingredientId === ing(naam); }).reduce(function (n, r) { return n + r.aantal; }, 0); }
  function plek(id, extra) { return Object.assign({ id: id, soort: W.soortVan(id), datum: W.datumVan(WEEK, id) }, W.LEEG, { wat: 'maken' }, extra); }
  function pas(naam, m, ctx, porties, variant) { const r = typeof naam === 'string' ? RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; }) : naam; return geschikt.beoordeel(recept.maak(r, variant || null), m, porties || 1, ctx); }
  function codes(b) { return b.redenen.map(function (r) { return r.code; }); }
  function namen(k) { return k.sleutel.replace(/recept:/g, ''); }

  // ---------- Stap A ----------

  test('T13', 'Vier avonden voor 1, 1, 4 en 2: vier eetmomenten en acht porties. Met ontbijt en lunch negen en zestien', async function (t) {
    const ctx = omgeving();
    let p = plan({});
    [['ma', 1], ['di', 1], ['wo', 4], ['vr', 2]].forEach(function (x) { p = W.zet(p, x[0] + '-diner', kook('penne-tomaat', { eters: x[1] })); });
    t.gelijk([W.telling(p).eetmomenten, W.telling(p).porties, W.telling(p).koken], [4, 8, 4]);
    const avond = bon(p, ctx);
    t.gelijk(nodig(avond, 'Penne'), 800, 'acht porties van 100 g');
    let q = p;
    ['ma', 'di'].forEach(function (d) { q = W.zet(q, d + '-ontbijt', kook('havermout-appel', { eters: 1 })); });
    ['ma', 'di', 'wo'].forEach(function (d) { q = W.zet(q, d + '-lunch', kook('broodje-kaas', { eters: 2 })); });
    t.gelijk([W.telling(q).eetmomenten, W.telling(q).porties], [9, 16]);
    t.waar(bon(q, ctx).manden.vrij.cent > avond.manden.vrij.cent, 'ontbijt en lunch kosten extra');
    W.IDS.filter(function (id) { return W.soortVan(id) !== 'diner'; }).forEach(function (id) { if (q.momenten[id]) q = W.zet(q, id, { wat: 'over' }); });
    t.gelijk([W.telling(q).eetmomenten, W.telling(q).porties], [4, 8], 'weer alleen avondeten');
    t.gelijk(bon(q, ctx).manden, avond.manden, 'dezelfde bon als eerst');
    q = W.zet(Object.assign({}, p, { eters: 3 }), 'do-diner', kook('penne-tomaat'));
    t.gelijk(W.lijst(q).filter(function (m) { return m.wat === 'maken'; }).map(function (m) { return m.eten; }), [1, 1, 4, 3, 2], 'een ander gebruikelijk aantal laat uitzonderingen staan');
    const leeg = bon(plan({}), ctx);
    t.gelijk([leeg.manden.vrij.cent, leeg.manden.vrij.regels.length], [0, 0], 'een lege week kost niets');
  });

  test('T14', 'Zeven keer 50 g havermout met 100 g in huis: één pak, 250 g over. Ontbijt telt niet bij de afwisseling van avondeten', async function (t) {
    const ctx = omgeving({ voorraad: [['Havermout', 100]], profiel: { ontbijt: { ritme: 'zelfde' } }, levering: levering([['ah', 'Havermout', 500, 99], ['jumbo', 'Havermout', 500, 95]]),
      recepten: [proefrecept('pap', 'ontbijt', [['Havermout', 50, 'g']])].concat(RECEPTEN) });
    const ontbijt = voor('ma di wo do vr za zo', 'ontbijt', function () { return kook(ctx.recepten[0]); });
    const u = bon(plan(ontbijt), ctx);
    t.gelijk([nodig(u, 'Havermout'), gekocht(u, 'Havermout'), rest(u, 'Havermout'), u.manden.vrij.cent], [350, 1, 250, 95]);
    const diners = ['penne-tomaat', 'groentecurry', 'kip-couscous', 'stamppot-boerenkool', 'chili-sin-carne'];
    const met = function (o) { return uitleg.samenvat(plan(Object.assign({}, o, voor('ma di wo do vr', 'diner', function (_, i) { return kook(diners[i]); }))), ctx, null); };
    t.gelijk([met(ontbijt).perSoort.diner.gerechten.size, met(ontbijt).perSoort.ontbijt.gerechten.size], [5, 1]);
    const meet = function (o) { const z = zoeken.maak(plan(Object.assign({}, o, voor('ma di wo do vr', 'diner', function (_, i) { return kook(diners[i]); }))), omgeving({ profiel: ctx.profiel, recepten: ctx.recepten })); return z.nu.waarden.variatie; };
    t.gelijk(meet(ontbijt), meet({}), 'zeven gelijke ontbijten veranderen de afwisseling niet');
  });

  test('T15', 'Vier plus zes sneetjes met twee in huis: één brood van twaalf en vier over. Filteren verandert de bon niet', async function (t) {
    const ctx = omgeving({ voorraad: [['Brood', 2]], levering: levering([['ah', 'Brood', 12, 189], ['jumbo', 'Brood', 12, 179]]),
      recepten: [proefrecept('boterham', 'ontbijt', [['Brood', 4, 'stuks', 'heel']]), proefrecept('tosti', 'lunch', [['Brood', 6, 'stuks', 'heel']])] });
    const p = plan({ 'di-ontbijt': kook(ctx.recepten[0]), 'di-lunch': kook(ctx.recepten[1]) });
    const u = bon(p, ctx);
    t.gelijk([nodig(u, 'Brood'), gekocht(u, 'Brood'), rest(u, 'Brood'), u.manden.vrij.cent], [10, 1, 4, 179]);
    const k = kosten.verdeel(u, u.manden.vrij);
    const deel = Array.from(k.perMoment.values()).map(function (x) { return x.cent; });
    t.gelijk(deel.reduce(function (a, b) { return a + b; }, 0) + k.restCent, 179, 'delen en rest zijn samen de bon');
    t.waar(k.restCent > 0 && deel.length === 2, 'wat over is staat apart');
    // Filteren is alleen kijken: het plan zelf verandert niet.
    const zien = function (soort) { return W.lijst(p).filter(function (m) { return m.soort === soort && m.wat === 'maken'; }).length; };
    t.gelijk([zien('ontbijt'), zien('lunch'), bon(p, ctx).manden.vrij.cent], [1, 1, 179]);
  });

  test('T16', 'Drie porties op maandag, één eten en twee voor de lunch van dinsdag: één keer koken en niets dubbel kopen', async function (t) {
    const ctx = omgeving();
    const p = plan({ 'ma-diner': kook('penne-tomaat', { eters: 1 }), 'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner', eters: 2 }) });
    const tel = W.telling(p);
    t.gelijk([tel.porties, tel.eetmomenten, tel.koken, W.porties(p, 'ma-diner')], [3, 2, 1, 3]);
    const u = bon(p, ctx);
    t.gelijk([u.behoefte.filter(function (r) { return r.ingredientId === ing('Penne'); }).length, nodig(u, 'Penne')], [1, 300], 'de ingrediënten staan er één keer');
    t.gelijk(bon(plan({ 'ma-diner': kook('penne-tomaat', { eters: 3 }) }), ctx).manden.vrij.cent, u.manden.vrij.cent);
    t.gelijk(W.controles(p, ctx.zoek, ctx), []);
    const weg = W.controles(W.zet(p, 'ma-diner', { wat: 'elders' }), ctx.zoek, ctx);
    t.gelijk(weg.map(function (x) { return [x.id, x.code]; }), [['di-lunch', 'koppeling']]);
    t.waar(/niet meer gekookt/.test(weg[0].tekst));
    const vroeg = plan({ 'wo-diner': kook('penne-tomaat'), 'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'wo-diner' }) });
    t.gelijk(W.controles(vroeg, ctx.zoek, ctx)[0].code, 'koppeling', 'een restje kan niet vóór het koken');
    const laat = plan({ 'ma-diner': kook('penne-tomaat'), 'vr-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner' }) });
    t.waar(/dagen goed/.test(W.controles(laat, ctx.zoek, ctx)[0].tekst), 'en niet langer dan het goed blijft');
  });

  test('T17', 'Meeneemlunch zonder magnetron sluit warme lunch uit. Een ontbijt van acht minuten past als het de avond ervoor mag en kan', async function (t) {
    const ctx = omgeving();
    const mee = plek('di-lunch', { plek: 'mee', lunchplek: { magnetron: false, koelkast: true, koud: true } });
    t.gelijk([codes(pas('tomaten-linzensoep', mee, ctx)), pas('couscoussalade', mee, ctx).ok], [['plek'], true]);
    t.waar(pas('tomaten-linzensoep', plek('di-lunch', { plek: 'mee', lunchplek: { magnetron: true, koelkast: true } }), ctx).ok, 'met magnetron mag het wel');
    t.gelijk(codes(pas('hummuswrap', plek('di-lunch', { plek: 'mee', lunchplek: { magnetron: false, koelkast: false } }), ctx)), ['plek'], 'zonder koelkast geen hummus');
    t.waar(pas('hummuswrap', plek('di-lunch', { plek: 'mee', lunchplek: {} }), ctx).kijk.length > 0, 'onbekende koelkast is een melding');

    const acht = proefrecept('acht', 'ontbijt', [['Havermout', 50, 'g']], { tijd: { actief: 8, totaal: 8, extra: 0 }, vooraf: { moet: false, ochtend: 0 } });
    const vijf = function (vooraf, extra) { return omgeving(Object.assign({ profiel: { tijd: { ochtend: 5 }, vooraf: vooraf } }, extra)); };
    const di = plek('di-ontbijt');
    t.gelijk([pas(acht, di, vijf(true)).ok, pas(acht, di, vijf(true)).vooraf, codes(pas(acht, di, vijf(false)))], [true, true, ['actief']]);
    const ma = plek('ma-ontbijt');
    t.gelijk(codes(pas(acht, ma, vijf(true))), ['vooraf'], 'gisteravond is voorbij');
    t.gelijk(codes(pas(acht, ma, vijf(true, { vandaag: '2027-01-03' }))), ['vooraf'], 'zondag heb je de boodschappen nog niet');
    t.waar(pas(acht, ma, vijf(true, { vandaag: '2027-01-03', voorraad: [['Havermout', 60]] })).ok, 'behalve als alles al in huis is');
    const u = W.eetmomenten(plan({ 'di-ontbijt': kook('overnight-oats', { vooraf: true }) }), ctx.zoek).eetmomenten[0];
    t.gelijk([u.datum, u.eetdatum], [WEEK, '2027-01-05'], 'de voorraad gaat op de avond van het klaarmaken eraf');
  });

  test('T18', 'Zonder oven en met één pit vallen gerechten af. Zes porties in een airfryer voor twee duren minstens 36 minuten', async function (t) {
    const spullen = Object.assign({}, AANGENOMEN, { kookplaat: { aantal: 1 }, airfryer: { aantal: 1, porties: 2 } });
    delete spullen.oven;
    const ctx = omgeving({ profiel: { keuken: { spullen: spullen, ingesteld: true } } });
    const di = plek('di-diner');
    t.gelijk(codes(pas('ovenschotel-feta', di, ctx)), ['oven']);
    t.gelijk(pas('groentecurry', di, ctx).redenen.map(function (r) { return r.tekst; }), ['Vraagt twee pitten tegelijk, jij hebt er één.']);
    t.waar(pas('nasi-groente', di, ctx, 1, 'na-elkaar').ok, 'een uitgewerkte volgorde na elkaar mag wel');
    t.waar(pas('ovenschotel-feta', di, ctx, 1, 'pan').ok, 'en een uitgewerkte panvariant ook');
    const zes = pas('kip-couscous', di, ctx, 6, 'airfryer');
    t.gelijk([zes.rondes, zes.tijd.totaal >= 36], [3, true]);
    const haast = plek('di-diner', { grenzen: { totaal: 25 } });
    t.waar(codes(pas('kip-couscous', haast, ctx, 6, 'airfryer')).indexOf('totaal') !== -1, 'dat past niet binnen 25 minuten');
    t.waar(pas('kip-couscous', haast, ctx, 2, 'airfryer').ok, 'twee porties wel');
    const z = zoeken.maak(plan({ 'di-diner': kook(null) }), ctx);
    t.waar(z.opties[0].every(function (o) { return o.r.pitten <= 1 && !o.r.spullen.some(function (s) { return s[0] === 'oven'; }); }), 'de planner stelt ze ook niet voor');
  });

  test('T19', 'Tien minuten werk en twintig in totaal: acht minuten werk met 35 minuten wachten valt af, en past weer bij vijftig', async function (t) {
    const oven = proefrecept('oven', 'diner', [['Aardappelen', 300, 'g']], { tijd: { actief: 8, totaal: 43, extra: 0 }, spullen: [['oven', 1]] });
    const ctx = omgeving();
    const m = function (totaal) { return plek('wo-diner', { grenzen: { actief: 10, totaal: totaal } }); };
    t.gelijk(codes(pas(oven, m(20), ctx)), ['totaal']);
    t.waar(pas(oven, m(50), ctx).ok);
    t.gelijk(codes(pas(oven, plek('wo-diner', { grenzen: { actief: 7, totaal: 50 } }), ctx)), ['actief'], 'werk en wachten staan los van elkaar');
    t.gelijk(codes(pas(proefrecept('onbekend', 'diner', [['Rijst', 75, 'g']], { tijd: { actief: null, totaal: null, extra: 0 } }), m(50), ctx)), ['actief', 'totaal'], 'een onbekende tijd haalt de grens niet');
  });

  test('T20', 'Een favoriet wint bij gelijke prijs. Sluit je een ingrediënt uit, dan verdwijnt het gerecht overal', async function (t) {
    const a = proefrecept('a', ['lunch', 'diner'], [['Kikkererwten', 100, 'g']]);
    const b = proefrecept('b', ['lunch', 'diner'], [['Witte bonen', 100, 'g']]);
    const maakCtx = function (voorkeur) {
      return omgeving({ recepten: [a, b], profiel: { voorkeur: voorkeur }, levering: levering([['ah', 'Kikkererwten', 100, 80], ['ah', 'Witte bonen', 100, 80]]) });
    };
    const beste = function (ctx) {
      const pl = planner.maak(plan({ 'di-diner': kook(null) }), ctx, nul({ smaak: 100 }));
      zoeken.ineens(pl.bereid());
      return namen(pl.kies(nul({ smaak: 100 })).beste);
    };
    t.gelijk([beste(maakCtx({ recept: { 'recept:a': 'favoriet' } })), beste(maakCtx({ recept: { 'recept:b': 'favoriet' } }))], ['a', 'b']);

    const nee = maakCtx({ recept: { 'recept:b': 'favoriet' }, ingredient: { 'ingredient:witte-bonen': 'nooit' } });
    nee.levering.artikelen[1].prijs.cent = 1; // een aantrekkelijke actie verandert daar niets aan
    t.gelijk(beste(nee), 'a');
    const p = plan({ 'di-diner': kook(a) });
    t.gelijk(planner.alternatieven(p, 'di-diner', nee, wensen.BEGIN), [], 'niet bij wisselen');
    t.gelijk(geschikt.rest(recept.maak(b, null), plek('ma-diner'), plek('di-lunch'), nee).map(function (r) { return r.code; }), ['uitgesloten'], 'niet als restje');
    t.gelijk(zoeken.mogelijkheden(p, 'di-diner', nee).filter(function (x) { return x.b.ok; }).map(function (x) { return x.r.id; }), ['recept:a']);
    const vega = omgeving({ profiel: { dieet: 'vegetarisch' } });
    t.waar(!pas('stamppot-boerenkool', plek('di-diner'), vega).ok && pas('stamppot-boerenkool', plek('di-diner'), vega, 1, 'witte-bonen').ok, 'vegetarisch kent alleen de variant zonder worst');
    t.waar(pas('tomaten-linzensoep', plek('di-lunch'), vega).kijk.some(function (x) { return /groentebouillon/.test(x); }), 'bij bouillon vraagt de app je de verpakking te bekijken');
    t.waar(!pas('penne-tomaat', plek('di-diner'), omgeving({ profiel: { dieet: 'veganistisch' } })).ok, 'geraspte kaas is niet veganistisch');
  });

  // ---------- Stap B ----------

  test('T21', 'Gezond eten op 100 weegt zwaarder dan op 10, en een onbekende waarde haalt nooit een verplicht minimum', async function (t) {
    const groen = proefrecept('groen', 'diner', [['Broccoli', 250, 'g'], ['Kipfilet', 120, 'g']]);
    const wit = proefrecept('wit', 'diner', [['Rijst', 120, 'g']]);
    const ctx = omgeving({ recepten: [groen, wit], levering: levering([['ah', 'Broccoli', 250, 120], ['ah', 'Kipfilet', 120, 280], ['ah', 'Rijst', 120, 40]]) });
    const pl = planner.maak(plan({ 'di-diner': kook(null) }), ctx, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    const kies = function (gezond) { return namen(pl.kies(nul({ kosten: 50, gezond: gezond })).beste); };
    t.gelijk([kies(10), kies(100)], ['wit', 'groen']);
    const v = recept.voeding(recept.maak(groen, null), ctx.ingredienten);
    t.gelijk([v.groente, v.eiwit], [250, 35]);

    const vraagt = omgeving({ recepten: [wit], profiel: { voeding: { doelen: { diner: { eiwit: { min: 5, verplicht: true } } } } } });
    t.waar(pas(wit, plek('di-diner'), vraagt).ok);
    vraagt.ingredienten.set(ing('Rijst'), Object.assign({}, vraagt.ingredienten.get(ing('Rijst')), { voeding: { kcal: 350, eiwit: null, vezels: null } }));
    const b = pas(wit, plek('di-diner'), vraagt);
    t.gelijk([b.ok, codes(b)], [false, ['voeding']]);
    t.waar(/onbekend/.test(b.redenen[0].tekst));
  });

  test('T23', 'De vaste rekensom: A wint bij kosten 100 en voeding 40, B bij kosten 40 en voeding 100. Bij € 25 blijft A over', async function (t) {
    const w = function (gezond) { return { gezond: gezond, kookwerk: 0.5, afwas: 0.5, variatie: 0.5, voorraad: 0.5, smaak: 0.5 }; };
    const A = { sleutel: 'A', cent: 2400, bekendCent: 2400, volledig: true, ontbreekt: 0, bederf: 0, waarden: w(0.5) };
    const B = { sleutel: 'B', cent: 2700, bekendCent: 2700, volledig: true, ontbreekt: 0, bederf: 0, waarden: w(0.9) };
    const maat = rangschik.maatVan([A, B], 3000);
    t.gelijk([rangschik.prijswaarde(2400, maat), Math.round(rangschik.prijswaarde(2700, maat) * 1000) / 1000], [1, 0.6]);
    const kies = function (s, budget) { return rangschik.kies([A, B], s, budget, maat).beste.sleutel; };
    t.gelijk([kies(nul({ kosten: 100, gezond: 40 }), 3000), kies(nul({ kosten: 40, gezond: 100 }), 3000), kies(nul({ kosten: 40, gezond: 100 }), 2500)], ['A', 'B', 'A']);
  });

  test('T23b', 'Gelijke score: eerst de laagste prijs, dan het minste dat bederft, dan een vaste volgorde. Onvolledig staat altijd achteraan', async function (t) {
    const k = function (sleutel, cent, bederf, volledig) { return { sleutel: sleutel, cent: volledig === false ? null : cent, bekendCent: cent, volledig: volledig !== false, ontbreekt: volledig === false ? 1 : 0, bederf: bederf, waarden: { gezond: 0.5, kookwerk: 0.5, afwas: 0.5, variatie: 0.5, voorraad: 0.5, smaak: 0.5 } }; };
    const lijst = [k('e', 1, 0, false), k('d', 2500, 0), k('a', 2400, 2), k('c', 2400, 1), k('b', 2400, 1)];
    const maat = rangschik.maatVan(lijst, 3000);
    [nul(), nul({ kosten: 100 }), nul({ smaak: 100 }), wensen.BEGIN].forEach(function (s) {
      const volg = function (l) { return l.slice().sort(function (x, y) { return rangschik.vergelijk(x, y, s, maat); }).map(function (x) { return x.sleutel; }).join(''); };
      t.gelijk([volg(lijst), volg(lijst.slice().reverse())], ['bcade', 'bcade']);
    });
  });

  test('T24', 'Alles op nul kiest de laagste kassaprijs. Alleen variatie omhoog laat de rest, uitsluitingen en het vaste ontbijt staan', async function (t) {
    const ctx = omgeving({ budget: 6000, profiel: { ontbijt: { ritme: 'zelfde' }, voorkeur: { ingredient: { 'ingredient:zalmfilet': 'nooit' } } } });
    const p = plan(Object.assign(voor('ma di wo do vr', 'ontbijt', function () { return kook('havermout-appel', { vast: true }); }), voor('ma di wo do vr', 'diner', function () { return kook(null); })));
    const pl = planner.maak(p, ctx, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    t.gelijk([wensen.soort(nul()), wensen.samenvatting(nul())], ['geen', 'Geen voorkeuren']);
    const laagste = pl.kies(nul());
    t.gelijk(laagste.beste.cent, Math.min.apply(null, pl.verzameling(nul()).filter(function (k) { return k.volledig; }).map(function (k) { return k.cent; })));
    const standen = nul({ variatie: 100 });
    t.gelijk(Object.keys(standen).filter(function (id) { return standen[id] !== 0; }), ['variatie'], 'de zes andere standen blijven nul');
    zoeken.ineens(pl.verdiep(standen));
    const v = pl.kies(standen);
    t.waar(v.beste.waarden.variatie > laagste.beste.waarden.variatie, 'meer afwisseling dan het goedkoopste');
    t.waar(!/zalm/.test(v.beste.sleutel), 'zalm blijft uitgesloten');
    t.gelijk(W.lijst(v.plan).filter(function (m) { return m.soort === 'ontbijt' && m.wat === 'maken'; }).map(function (m) { return m.recept.id; }), Array(5).fill('recept:havermout-appel'));
    t.gelijk(uitleg.samenvat(v.plan, ctx, null).perSoort.diner.gerechten.size, 5);
  });

  test('T25', 'Alleen kookwerk op 100 kiest 8 minuten met 6 dingen afwas, alleen afwas op 100 kiest 16 minuten met 2 dingen', async function (t) {
    const vlug = proefrecept('vlug', 'diner', [['Rijst', 100, 'g']], { tijd: { actief: 8, totaal: 20, extra: 0 }, afwas: ['a', 'b', 'c', 'd', 'e', 'f'] });
    const schoon = proefrecept('schoon', 'diner', [['Rijst', 100, 'g']], { tijd: { actief: 16, totaal: 20, extra: 0 }, afwas: ['a', 'b'] });
    const pl = planner.maak(plan({ 'di-diner': kook(null) }), omgeving({ recepten: [vlug, schoon] }), wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    const kies = function (s) { return namen(pl.kies(nul(s)).beste); };
    t.gelijk([kies({ kookwerk: 100 }), kies({ afwas: 100 })], ['vlug', 'schoon']);
  });

  test('T26a', 'Snel slepen: een nieuwe opdracht stopt de vorige, alleen het laatste resultaat komt door', async function (t) {
    const wacht = [];
    let tijd = 0;
    const l = planner.loper({ nu: function () { return tijd; }, later: function (f) { wacht.push(f); } }, 5);
    const gezien = [];
    const traag = function* (naam) { for (let i = 0; i < 20; i++) { tijd += 2; yield; } return naam; };
    l.start(traag('eerste'), function (x) { gezien.push(x); });
    l.start(traag('tweede'), function (x) { gezien.push(x); });
    l.start(traag('derde'), function (x) { gezien.push(x); });
    while (wacht.length) wacht.shift()();
    t.gelijk([gezien, l.bezig], [['derde'], false]);
  });

  test('T26b', 'Weekprofielen wijzigen alleen de zeven standen, en dezelfde standen geven altijd hetzelfde voorstel', async function (t) {
    t.gelijk(wensen.PROFIELEN.map(function (p) { return p.standen ? wensen.IDS.map(function (id) { return p.standen[id]; }) : null; }),
      [null, [100, 40, 25, 20, 20, 80, 35], [80, 60, 100, 90, 30, 50, 55], [75, 100, 40, 35, 95, 55, 70], [85, 55, 45, 50, 30, 100, 60], [100, 0, 0, 0, 0, 0, 0]]);
    t.gelijk(wensen.IDS.map(function (id) { return wensen.BEGIN[id]; }), [100, 70, 60, 45, 60, 65, 75]);
    const eigen = Object.assign({}, wensen.PROFIELEN[2].standen, { afwas: 85 });
    t.gelijk([wensen.profielVan(wensen.PROFIELEN[2].standen), wensen.profielVan(eigen), wensen.profielVan(wensen.BEGIN), wensen.samenvatting(wensen.BEGIN)], ['Drukke week', 'Eigen mix', 'Normaal', 'Kosten 100, Lekker 75']);
    const p = plan(voor('ma di wo do vr', 'diner', function () { return kook(null); }));
    const druk = wensen.PROFIELEN[2].standen;
    const via = function (route) { const pl = planner.maak(p, omgeving(), wensen.BEGIN); zoeken.ineens(pl.bereid()); route.forEach(function (s) { zoeken.ineens(pl.verdiep(s)); }); return pl.kies(druk).beste.sleutel; };
    t.gelijk(via([druk]), via([wensen.PROFIELEN[1].standen, eigen, druk]));
  });

  test('T33', 'Bij € 30 kost het menu € 29,40, bij € 35 een beter menu € 31,10: € 1,70 extra. Meer geld zonder beter menu levert niets op', async function (t) {
    const k = function (naam, cent, w) { return { sleutel: naam, cent: cent, bekendCent: cent, volledig: true, ontbreekt: 0, bederf: 0, waarden: { gezond: w, kookwerk: w, afwas: w, variatie: w, voorraad: w, smaak: w } }; };
    const lijst = [k('gewoon', 2940, 0.4), k('beter', 3110, 0.8), k('duur', 3400, 0.7)];
    const u = planner.budgetten(lijst, wensen.BEGIN, [2500, 3000, 3500, 4500], 3000);
    t.gelijk(u.opties.map(function (o) { return [o.budget, o.keuze.status, o.keuze.beste.cent]; }), [[2500, 'te-duur', 2940], [3000, 'gevonden', 2940], [3500, 'gevonden', 3110], [4500, 'gevonden', 3110]]);
    t.gelijk(u.opties[0].keuze.tekort, 440);
    t.gelijk(planner.meerwaarde(u.opties[1].keuze, u.opties[2].keuze), { extra: 170, grens: 3110 });
    t.gelijk(planner.meerwaarde(u.opties[2].keuze, u.opties[3].keuze), null, 'plateau');
    t.gelijk(u.stappen.map(function (s) { return s.vanaf; }), [2940, 3110], 'het verloop kent precies twee stappen');
  });

  test('T09a', 'Woensdag staat vast: ander budget en opnieuw zoeken veranderen woensdag niet', async function (t) {
    const p = plan(voor('ma di wo do vr', 'diner', function (d) { return d === 'wo' ? kook('zalm-broccoli', { vast: true }) : kook('penne-tomaat'); }));
    for (const budget of [3000, 1500]) {
      const pl = planner.maak(p, omgeving({ budget: budget, voorraad: [['Olijfolie', 400], ['Uien', 400], ['Rijst', 400]] }), wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      const k = pl.kies(wensen.BEGIN);
      t.gelijk([W.moment(k.plan, 'wo-diner').recept.id, W.moment(k.plan, 'wo-diner').vast], ['recept:zalm-broccoli', true]);
      t.waar(k.beste.cent <= budget && k.status === 'gevonden');
    }
  });

  test('T09b', 'Een onhaalbaar budget of een onbekende prijs geeft nooit "gevonden"', async function (t) {
    const p = plan({ 'di-diner': kook(null), 'wo-diner': kook(null) });
    let pl = planner.maak(p, omgeving({ budget: 50 }), wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    let k = pl.kies(wensen.BEGIN);
    t.gelijk([k.status, k.tekort], ['te-duur', k.beste.cent - 50]);
    t.waar(k.tekort > 0 && k.beste.sleutel === k.goedkoopste.sleutel, 'het voordeligste complete menu en het tekort');
    pl = planner.maak(p, omgeving({ levering: levering([['ah', 'Rijst', 1000, 189]]) }), wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    k = pl.kies(wensen.BEGIN);
    t.gelijk([k.status, k.beste.cent, k.goedkoopste], ['onvolledig', null, null]);
    const beurs = omgeving({ levering: { artikelen: [], aanbiedingen: [], peildatum: null, dekking: {}, status: 'niet-beschikbaar' } });
    t.gelijk(zoeken.maak(plan({ 'di-diner': kook('penne-tomaat') }), beurs).nu.volledig, false, 'zonder prijsbron is geen enkel bedrag volledig');
  });

  test('T08b', 'Bij elke sliderstand krijgt elk weekmenu zijn eigen goedkoopste mand over beide winkels, ook voor € 0,01', async function (t) {
    const L = levering([['ah', 'Rijst', 500, 150], ['jumbo', 'Rijst', 500, 149], ['ah', 'Broccoli', 250, 100], ['jumbo', 'Broccoli', 250, 130]]);
    const r = proefrecept('rijst', 'diner', [['Rijst', 100, 'g'], ['Broccoli', 200, 'g']]);
    const ctx = omgeving({ recepten: [r], levering: L });
    const p = plan({ 'di-diner': kook(null) });
    for (const id of wensen.IDS) for (const n of [0, 50, 100]) {
      const s = nul({ kosten: 0 }); s[id] = n;
      const pl = planner.maak(p, ctx, s);
      zoeken.ineens(pl.bereid());
      const k = pl.kies(s);
      const u = bon(k.plan, ctx);
      t.gelijk([k.beste.cent, u.manden.vrij.cent, u.manden.vrij.winkels, u.voordeel.cent], [249, 249, ['ah', 'jumbo'], 1], id + ' ' + n);
    }
    // En in de volledige voorbeeldweek bij alle weekprofielen: het bedrag van de planner is precies de gewone berekening.
    const demo = omgeving({ voorraad: D.voorraad().map(function (v) { return [v.naam, v.hoeveelheid.aantal, v.gebruikVoor]; }) });
    const pl = planner.maak(plan(D.momenten()), demo, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    wensen.PROFIELEN.map(function (x) { return x.standen || wensen.BEGIN; }).concat(nul()).forEach(function (s) {
      zoeken.ineens(pl.verdiep(s));
      const k = pl.kies(s);
      const u = bon(k.plan, demo);
      t.gelijk(k.beste.cent, u.manden.vrij.cent);
      t.waar(u.manden.vrij.cent <= u.manden.ah.cent && u.manden.vrij.cent <= u.manden.jumbo.cent);
    });
  });

  // ---------- Zoekmethode ----------

  test('Z01', 'De voorbeeldweek: vijf ontbijten, vijf lunches en vijf avondmaaltijden binnen € 30, elk ingrediënt te koop bij beide winkels', async function (t) {
    const ctx = omgeving({ voorraad: D.voorraad().map(function (v) { return [v.naam, v.hoeveelheid.aantal, v.gebruikVoor]; }) });
    const p = plan(D.momenten());
    const u = bon(p, ctx);
    t.gelijk([W.telling(p).eetmomenten, W.telling(p).porties, W.controles(p, ctx.zoek, ctx)], [15, 15, []]);
    t.waar(u.manden.vrij.volledig && u.manden.ah.volledig && u.manden.jumbo.volledig && u.manden.vrij.cent <= D.BUDGET, 'binnen budget: ' + u.manden.vrij.cent);
    t.gelijk([RECEPTEN.length, W.SOORTEN.map(function (s) { return RECEPTEN.filter(function (r) { return r.soorten[0] === s; }).length; })], [46, [10, 12, 24]]);
    const bekend = Object.keys(D.CATALOGUS).map(ing);
    RECEPTEN.forEach(function (r) {
      recept.manieren(r).forEach(function (x) {
        x.ingredienten.forEach(function (i) {
          t.waar(bekend.indexOf(i.ingredientId) !== -1, i.ingredientId + ' ontbreekt in de catalogus');
          t.waar(FE.reken.eenheden.naarBasis(i, ctx.ingredienten.get(i.ingredientId)) != null, 'eenheid van ' + i.ingredientId);
        });
        x.spullen.forEach(function (s) { t.waar(PER_ID.has(s[0]), s[0]); });
        x.stappen.forEach(function (s) { (s.match(/\{([^}]+)\}/g) || []).forEach(function (n) { t.waar(x.ingredienten.some(function (i) { return i.ingredientId === ing(n.slice(1, -1)); }), x.naam + ' noemt ' + n); }); });
        x.ingredienten.forEach(function (i) { t.waar(x.stappen.join(' ').indexOf('{' + ctx.ingredienten.get(i.ingredientId).naam + '}') !== -1, x.naam + ' gebruikt ' + i.ingredientId + ' niet in de stappen'); });
      });
    });
    Object.keys(D.CATALOGUS).forEach(function (n) { t.gelijk(Array.from(new Set(D.CATALOGUS[n].map(function (r) { return r[0]; }))).sort(), ['ah', 'jumbo'], n); });
  });

  test('Z02', 'De snelle prijsberekening geeft voor 200 willekeurige weekmenu’s dezelfde centen als de gewone', async function (t) {
    let zaad = 7;
    const kans = function (n) { zaad = (zaad * 1103515245 + 12345) % 2147483648; return zaad % n; };
    const ctx = omgeving({ voorraad: D.voorraad().map(function (v) { return [v.naam, v.hoeveelheid.aantal, v.gebruikVoor]; }).concat([['Rijst', 60, '2027-01-05'], ['Kikkererwten', 100, '2027-01-06']]), kaarten: { ahBonus: true, jumboExtras: true } });
    const z = zoeken.maak(plan(D.momenten()), ctx);
    let echt = 0;
    for (let n = 0; echt < 200 && n < 400; n++) {
      const k = z.meet(z.opties.map(function (o) { return kans(o.length); }), 3); // hetzelfde gerecht mag hier zo vaak als het uitkomt, alleen niet twee keer op één dag
      if (!k) continue;
      echt++;
      const u = bon(z.pas(k), ctx);
      t.gelijk([k.cent, Math.round(k.bederf * 1e6)], [u.manden.vrij.cent, Math.round(k.bederf * 1e6)], namen(k));
    }
    t.gelijk(echt, 200);
  });

  test('Z02b', 'De snelle prijsberekening merkt het als je iets vóór je boodschappendag nodig hebt, met en zonder voorraad', async function (t) {
    const moment = function (datum) { return { id: 'm:' + datum, datum: datum, naam: 'Penne', porties: 1, eters: 1, ingredienten: [{ ingredientId: ing('Penne'), hoeveelheid: { aantal: 100, eenheid: 'g' } }] }; };
    const doe = function (voorraad, dagen) {
      const c = omgeving({ koopdatum: '2027-01-06', voorraad: voorraad });
      const p = FE.plan.prijzer.maak({ ingredienten: c.ingredienten, partijen: c.partijen, levering: c.levering, keuze: c.keuze, andere: [], week: WEEK });
      const u = p.reken(dagen.map(function (d) { return p.vraag(moment(d)); }));
      return [u.teVroeg, u.volledig];
    };
    t.gelijk([doe([], ['2027-01-07']), doe([], ['2027-01-04']), doe([], ['2027-01-07', '2027-01-04'])], [[false, true], [true, false], [true, false]], 'zonder voorraad');
    t.gelijk([doe([['Penne', 100]], ['2027-01-04']), doe([['Penne', 100]], ['2027-01-07', '2027-01-04']), doe([['Penne', 50]], ['2027-01-04'])], [[false, true], [false, true], [true, false]], 'met voorraad');
  });

  test('Z03', 'Bij een kleine week vindt het zoeken hetzelfde als alles uitproberen', async function (t) {
    const ctx = omgeving({ recepten: EERSTE, voorraad: [['Penne', 200], ['Uien', 200]] });
    const p = plan(voor('ma di wo do', 'diner', function () { return kook(null); }));
    const pl = planner.maak(p, ctx, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    const z = zoeken.maak(p, ctx);
    const alles = [];
    (function vul(k) { if (k.length === z.opties.length) { const x = z.meet(k); if (x) alles.push(x); return; } for (let j = 0; j < z.opties[k.length].length; j++) vul(k.concat(j)); })([]);
    t.waar(alles.length > 5000, 'echt alles: ' + alles.length);
    t.gelijk(pl.kies(wensen.PROFIELEN[5].standen).beste.cent, rangschik.goedkoopste(alles).cent, 'de goedkoopste');
    const maat = rangschik.maatVan(alles, 3000);
    const beste = alles.filter(function (k) { return k.volledig && k.cent <= 3000; }).reduce(function (b, k) { return rangschik.vergelijk(k, b, wensen.BEGIN, maat) < 0 ? k : b; });
    t.gelijk(pl.kies(wensen.BEGIN).beste.sleutel, beste.sleutel, 'en de beste bij de beginstanden');
  });

  test('Z04', 'Harde afwisseling: hooguit één keer hetzelfde lukt met vijf avonden, zes verschillende ontbijten niet', async function (t) {
    const zoek = function (soort, profiel, dagen) {
      const pl = planner.maak(plan(voor(dagen || 'ma di wo do vr', soort, function () { return kook(null); })), omgeving({ recepten: EERSTE, profiel: profiel, vandaag: '2027-01-03' }), wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      return pl.kies(nul({ kosten: 100 }));
    };
    const vijf = zoek('diner', { variatie: { diner: { maxKeer: 1 } } });
    t.gelijk([vijf.status, new Set(W.lijst(vijf.plan).filter(function (m) { return m.recept; }).map(function (m) { return m.recept.id; })).size], ['gevonden', 5]);
    t.gelijk(zoek('ontbijt', { ontbijt: { ritme: 'anders' } }).status, 'gevonden', 'vijf ontbijten voor vijf dagen');
    t.gelijk(zoek('ontbijt', { ontbijt: { ritme: 'anders' } }, 'ma di wo do vr za').status, 'geen', 'er zijn maar vijf ontbijten');
    const zelfde = zoek('ontbijt', { ontbijt: { ritme: 'zelfde' } });
    t.gelijk(new Set(W.lijst(zelfde.plan).filter(function (m) { return m.recept; }).map(function (m) { return m.recept.id; })).size, 1);
    const twee = W.lijst(zoek('ontbijt', { ontbijt: { ritme: 'twee' } }).plan).filter(function (m) { return m.recept; }).map(function (m) { return m.recept.id; });
    t.waar(new Set(twee).size === 2 && twee.every(function (x, i) { return !i || x !== twee[i - 1]; }), 'om en om');
  });

  test('Z05', 'De planner plant alleen restjes als jij dat goedvindt, en kookt dan voor beide maaltijden', async function (t) {
    const p = plan({ 'ma-diner': kook(null), 'di-lunch': kook(null) });
    const kies = function (restjes) {
      const pl = planner.maak(p, omgeving({ recepten: EERSTE, profiel: { restjes: restjes } }), wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      return pl.kies(nul({ kookwerk: 100 }));
    };
    t.gelijk(W.moment(kies(false).plan, 'di-lunch').wat, 'maken');
    const k = kies(true);
    t.gelijk([W.moment(k.plan, 'di-lunch').wat, W.moment(k.plan, 'di-lunch').van, W.porties(k.plan, 'ma-diner')], ['rest', 'ma-diner', 2]);
    t.gelijk(k.beste.cent, bon(k.plan, omgeving()).manden.vrij.cent, 'de bon telt twee porties');
    t.gelijk(W.controles(k.plan, omgeving().zoek, omgeving()), []);
  });

  test('Z06', 'Eenentwintig eetmomenten: elke zoekbeurt is kort genoeg om het scherm te laten reageren', async function (t) {
    const p = plan(W.IDS.reduce(function (u, id) { u[id] = kook(null); return u; }, {}));
    const pl = planner.maak(p, omgeving({ budget: 6000, vandaag: '2027-01-03' }), wensen.BEGIN);
    let langst = 0;
    const begin = performance.now();
    const g = pl.bereid();
    for (let r = { done: false }; !r.done;) { const b = performance.now(); r = g.next(); langst = Math.max(langst, performance.now() - b); }
    FE.zoektijd = { totaal: Math.round(performance.now() - begin), langst: Math.round(langst), menus: pl.zoek.gemeten };
    t.waar(pl.kies(wensen.BEGIN).status === 'gevonden');
    t.waar(langst < 250, 'langste beurt ' + Math.round(langst) + ' ms');
  });

  test('Z07', 'Meeschalen: hele eieren en sneetjes, meer eters geeft extra werk maar geen vermenigvuldigde tijd, volkoren wisselt goed', async function (t) {
    const nasi = recept.maak(RECEPTEN.find(function (r) { return r.id === 'recept:nasi-groente'; }), null);
    const h = function (r, n, naam) { return recept.hoeveelheden(r, n).find(function (x) { return x.ingredientId === ing(naam); }).hoeveelheid.aantal; };
    t.gelijk([h(nasi, 3, 'Eieren'), h(nasi, 3, 'Rijst')], [3, 225]);
    const half = proefrecept('half', 'diner', [['Eieren', 0.5, 'stuks', 'heel']]);
    t.gelijk([h(recept.maak(half, null), 1, 'Eieren'), h(recept.maak(half, null), 3, 'Eieren')], [1, 2]);
    t.gelijk([recept.tijd(nasi, 1).actief, recept.tijd(nasi, 6).actief < 6 * recept.tijd(nasi, 1).actief], [13, true]);
    const penne = RECEPTEN.find(function (r) { return r.id === 'recept:penne-tomaat'; });
    const v = recept.maak(penne, 'volkoren');
    t.waar(h(v, 2, 'Volkoren penne') === 200 && !v.ingredienten.some(function (x) { return x.ingredientId === ing('Penne'); }));
    const ctx = omgeving();
    t.waar(recept.voeding(v, ctx.ingredienten).vezels > recept.voeding(recept.maak(penne, null), ctx.ingredienten).vezels);
    t.gelijk(v.familie, recept.maak(penne, null).familie, 'telt als hetzelfde gerecht');
    t.waar(recept.stappen(nasi, 2, function (id, x) { return x.aantal + ' ' + x.eenheid + ' ' + id.slice(11); })[0].indexOf('150 g rijst') !== -1);
  });

  test('Z08', 'Wisselen geeft hooguit drie haalbare alternatieven met het echte verschil op de bon', async function (t) {
    const ctx = omgeving({ voorraad: D.voorraad().map(function (v) { return [v.naam, v.hoeveelheid.aantal, v.gebruikVoor]; }) });
    const p = plan(D.momenten());
    const a = planner.alternatieven(p, 'wo-diner', ctx, wensen.BEGIN);
    t.gelijk(a.length, 3);
    a.forEach(function (x) {
      t.gelijk(x.meting.cent, bon(x.plan, ctx).manden.vrij.cent);
      t.gelijk(uitleg.wissels(x.plan, p, ctx.zoek).map(function (w) { return w.id; }), ['wo-diner'], 'alleen woensdag wisselt');
    });
    const s = uitleg.samenvat(p, ctx, bon(p, ctx));
    const n = uitleg.samenvat(a[0].plan, ctx, bon(a[0].plan, ctx));
    const zin = uitleg.verschillen(n, s).map(function (v) { return v.tekst; }).join('|');
    if (n.cent !== s.cent) t.waar(zin.indexOf(FE.kern.geld.alsEuro(Math.abs(n.cent - s.cent)) + (n.cent < s.cent ? ' goedkoper' : ' duurder')) !== -1, zin);
    t.gelijk(uitleg.verschillen(s, s), [], 'zonder verschil zegt de app niets');
  });

  // ---------- Dagelijks gebruik ----------

  test('Z09', 'Verplaatsen ruilt twee gerechten. Eters horen bij de dag, een restje volgt zijn gerecht, te vroeg geeft een melding', async function (t) {
    const ctx = omgeving();
    const p = plan({ 'ma-diner': kook('penne-tomaat', { eters: 2, vast: true }), 'do-diner': kook('groentecurry', { eters: 3 }), 'wo-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner' }) });
    const q = W.wissel(p, 'ma-diner', 'do-diner', ctx);
    const g = function (x, id) { const m = W.moment(x, id); return [m.recept.id.slice(7), m.eters, m.vast]; };
    t.gelijk([g(q, 'ma-diner'), g(q, 'do-diner')], [['groentecurry', 2, false], ['penne-tomaat', 3, true]]);
    t.gelijk(W.moment(q, 'wo-lunch').van, 'do-diner', 'het restje blijft bij de penne');
    t.gelijk(W.controles(q, ctx.zoek, ctx).map(function (f) { return f.id; }), ['wo-lunch'], 'donderdag koken is te laat voor woensdag');
    t.gelijk(W.controles(p, ctx.zoek, ctx), []);
    const terug = W.wissel(q, 'ma-diner', 'do-diner', ctx);
    t.gelijk([g(terug, 'ma-diner'), g(terug, 'do-diner'), W.moment(terug, 'wo-lunch').van], [g(p, 'ma-diner'), g(p, 'do-diner'), 'ma-diner'], 'heen en terug');
  });

  test('Z10', 'Per dag staat er wat je klaarmaakt, bewaart of meeneemt', async function (t) {
    const ctx = omgeving({ profiel: { vooraf: true } });
    const taken = uitleg.dagtaken(plan({
      'ma-diner': kook('penne-tomaat'), 'di-ontbijt': kook('overnight-oats', { vooraf: true }),
      'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner', eters: 2, plek: 'mee' })
    }), ctx);
    t.gelijk(Object.keys(taken).sort(), ['2027-01-04', '2027-01-05']);
    t.gelijk(taken['2027-01-04'].map(function (x) { return x.code; }).sort(), ['restje', 'vooraf']);
    t.waar(/2 porties voor dinsdag lunch/.test(taken['2027-01-04'].map(function (x) { return x.tekst; }).join()), 'aantal porties');
    t.gelijk(taken['2027-01-05'].map(function (x) { return x.code; }), ['mee']);
  });

  test('Z11', 'Koelkast per dag: na inkopen vol, daarna steeds minder, nooit onder nul en zonder houdbare voorraad', async function (t) {
    const ctx = omgeving({ voorraad: [['Penne', 500]] });
    const p = plan({ 'di-ontbijt': kook('havermout-appel', { eters: 2 }), 'do-ontbijt': kook('havermout-appel', { eters: 2 }) });
    const u = bon(p, ctx);
    const melk = function (dag) { return uitleg.koelkast(u, dag, ctx).filter(function (x) { return /melk/i.test(x.naam); }).reduce(function (n, x) { return n + x.aantal; }, 0); };
    t.waar(melk('2027-01-04') > melk('2027-01-05') && melk('2027-01-05') > melk('2027-01-07') && melk('2027-01-07') >= 0, [melk('2027-01-04'), melk('2027-01-05'), melk('2027-01-07')].join());
    t.gelijk(melk('2027-01-05'), melk('2027-01-06'), 'woensdag gebeurt er niets');
    t.waar(!uitleg.koelkast(u, '2027-01-04', ctx).some(function (x) { return x.naam === 'Penne'; }), 'pasta staat niet in de koelkast');
  });

  test('Z12', 'Vanavond maken: alleen wat nog vrij is telt. Wat donderdag nodig is, blijft liggen', async function (t) {
    const voorraad = [['Penne', 100], ['Passata', 1000], ['Uien', 1000], ['Knoflook', 100], ['Geraspte kaas', 500], ['Olijfolie', 500]];
    const ctx = omgeving({ voorraad: voorraad });
    const penne = function (p) { return FE.plan.vanavond(p, ctx).gerechten.find(function (x) { return x.r.id === 'recept:penne-tomaat'; }); };
    t.gelijk([FE.plan.vanavond(plan({}), ctx).id, penne(plan({})).mist, penne(plan({})).extraCent], ['ma-diner', [], 0], 'alles in huis');
    const bezet = penne(plan({ 'do-diner': kook('penne-tomaat') }));
    t.gelijk(bezet.mist.map(function (m) { return [m.ingredientId, m.aantal]; }), [[ing('Penne'), 100]], 'de penne is al van donderdag');
    t.waar(bezet.extraCent > 0, 'bijkopen kost iets');
    const eerst = FE.plan.vanavond(plan({}), ctx).gerechten;
    t.waar(eerst.every(function (x, i) { return !i || eerst[i - 1].mist.length <= x.mist.length; }), 'wat je hebt staat bovenaan');
    ctx.profiel = wensen.profiel({});
    ctx.profiel.voorkeur.ingredient[ing('Penne')] = 'nooit';
    t.waar(!penne(plan({})) || !FE.plan.recept.hoeveelheden(penne(plan({})).r, 1).some(function (h) { return h.ingredientId === ing('Penne'); }), 'uitgesloten blijft weg');
  });

  test('Z13', 'Te duur: elke genoemde aanpassing is echt doorgerekend en goedkoper', async function (t) {
    const ctx = omgeving({ budget: 500 });
    const p = plan({ 'ma-diner': kook('zalm-broccoli', { vast: true }), 'di-diner': kook('penne-tomaat') });
    const pl = planner.maak(p, ctx, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    const k = pl.kies(wensen.BEGIN);
    t.gelijk(k.status, 'te-duur');
    const cent = bon(k.plan, ctx).manden.vrij.cent;
    t.gelijk(k.beste.cent, cent, 'het tekort klopt met de bon');
    const ideeen = zoeken.ineens(FE.plan.aanpassen.bijTeDuur(p, ctx, k.plan, cent));
    t.gelijk(ideeen[ideeen.length - 1].code, 'budget', 'meer budget staat onderaan');
    t.waar(ideeen.some(function (i) { return i.code === 'vast'; }), 'losmaken');
    ideeen.forEach(function (i) { t.waar(i.code === 'budget' ? i.cent === cent : i.cent < cent && i.past === (i.cent <= 500), i.tekst); });
    t.gelijk(W.moment(p, 'ma-diner').vast, true, 'er verandert niets aan je week');
  });

  // ---------- Kiezen op prijs ----------

  const G = FE.gegevens.gerechten;
  const kansen = FE.plan.kansen;
  /** Van elk ingrediënt één pak bij Jumbo. prijs(i) → centen per pak, of null voor geen prijs. */
  function winkel(prijs, acties) {
    const l = levering([]);
    FE.gegevens.ingredienten.LIJST.forEach(function (i) {
      const cent = prijs(i);
      if (cent == null) return;
      l.artikelen.push({ id: 'p:' + i.id, ingredientId: i.id, koppeling: 'bevestigd', winkel: 'jumbo', naam: i.naam, variant: null, inhoud: { aantal: i.eenheid === 'stuks' ? 6 : 500, eenheid: i.eenheid }, prijs: { cent: cent, per: 'verpakking', soort: 'normaal' }, herkomst: { bron: 'jumbo' }, live: true });
    });
    l.aanbiedingen = (acties || []).map(function (x, n) { return Object.assign({ id: 'a' + n, winkel: 'jumbo', naam: x[0], productIds: ['p:' + ing(x[0])], regel: x[1], combineren: false, van: WEEK, tm: '2027-01-10', kaart: null, persoonlijk: false, geactiveerd: false, alleenOnline: false, maxKeer: null, stapelen: false, status: 'bevestigd', herkomst: { bron: 'jumbo' }, live: true }, x[2]); });
    l.live = true;
    return l;
  }
  function opPrijs(o) {
    const ctx = omgeving(o);
    ctx.zoek = function (id, versie, variant) { const r = ctx.recepten.find(function (x) { return x.id === id && x.versie === versie; }) || G.lees(id, versie); return r ? recept.maak(r, variant) : null; };
    return ctx;
  }

  test('Z14', 'Elk gerecht met vrije plekken klopt: bekende ingrediënten en spullen, elke stap noemt wat je gebruikt, en het adres geeft hetzelfde gerecht terug', async function (t) {
    const ctx = opPrijs();
    let aantal = 0;
    G.SJABLONEN.forEach(function (s) {
      const plekken = Object.keys(s.kies);
      // Elke naam op elke plek komt aan de beurt, zonder alle duizenden combinaties te hoeven maken.
      const meeste = plekken.reduce(function (n, p) { return Math.max(n, s.kies[p].length); }, 1);
      for (let n = 0; n < meeste * 3; n++) {
        const keuze = {};
        plekken.forEach(function (p, x) { keuze[p] = s.kies[p][(n + x * Math.floor(n / meeste)) % s.kies[p].length]; });
        const ruw = G.past(s, keuze) ? G.vul(s, keuze) : null;
        if (!ruw) continue;
        const r = recept.maak(ruw, null);
        aantal++;
        const tekst = r.stappen.join(' ');
        t.gelijk([G.lees(r.id, r.versie), /[<>]|undefined|null/.test(r.naam + tekst)], [ruw, false], r.naam);
        r.ingredienten.forEach(function (i) { const x = ctx.ingredienten.get(i.ingredientId); t.waar(x && FE.reken.eenheden.naarBasis(i, x) > 0 && tekst.indexOf('{' + x.naam + '}') !== -1, r.naam + ': ' + i.ingredientId); });
        (tekst.match(/\{([^}]+)\}/g) || []).forEach(function (n2) { t.waar(r.ingredienten.some(function (i) { return i.ingredientId === ing(n2.slice(1, -1)); }), r.naam + ' noemt ' + n2); });
        r.spullen.forEach(function (x) { t.waar(PER_ID.has(x[0]), r.naam + ': ' + x[0]); });
        t.gelijk([new Set(r.ingredienten.map(function (i) { return i.ingredientId; })).size, r.tijd.totaal >= r.tijd.actief && r.tijd.actief > 0], [r.ingredienten.length, true], r.naam);
      }
    });
    t.waar(aantal > 800, 'gerechten bekeken: ' + aantal);
    t.gelijk([G.lees('gerecht:bestaat-niet:x'), G.lees('gerecht:roerbak:x.y.z'), G.lees('recept:penne-tomaat'), G.lees('gerecht:'), G.lees(null)], [null, null, null, null, null], 'een onbekend adres geeft niets');
  });

  test('Z15', 'Eerst de prijs, dan het gerecht: wat in de aanbieding is, komt vanzelf bovenaan. Zonder prijs doet iets niet mee', async function (t) {
    const gewoon = function () { return 300; };
    const beste = function (l, extra, soort) { const ctx = opPrijs(Object.assign({ levering: l }, extra)); return kansen.zoek(ctx, soort || 'diner'); };
    const met = function (lijst, naam, n) { return lijst.slice(0, n || 10).filter(function (x) { return x.r.ingredienten.some(function (i) { return i.ingredientId === ing(naam); }); }).length; };
    const voor = beste(winkel(gewoon));
    t.waar(voor.length > 40, 'keuze uit ' + voor.length);
    t.gelijk(voor.map(function (x) { return x.telt; }), voor.map(function (x) { return x.telt; }).sort(function (a, b) { return a - b; }), 'goedkoopst eerst');
    ['Prei', 'Spitskool', 'Kipdijfilet', 'Rundergehakt', 'Zalmfilet'].forEach(function (naam) {
      const na = beste(winkel(function (i) { return i.naam === naam ? 20 : 300; }));
      t.waar(met(na, naam) > met(voor, naam), naam + ' goedkoop: van ' + met(voor, naam) + ' naar ' + met(na, naam) + ' van de tien');
    });
    // Een aanbieding werkt net zo, maar alleen als die voor jou geldt op je boodschappendag.
    const gratis = { soort: 'vaste-prijs', cent: 20 };
    const actie = function (extra) { return met(beste(winkel(gewoon, [['Prei', gratis, extra]])), 'Prei'); };
    t.waar(actie() > met(voor, 'Prei'), 'met aanbieding ' + actie() + ', zonder ' + met(voor, 'Prei') + ', als gewone prijs ' + met(beste(winkel(function (i) { return i.naam === 'Prei' ? 20 : 300; })), 'Prei'));
    t.gelijk([actie({ van: '2027-01-05' }), actie({ alleenOnline: true }), actie({ kaart: 'jumboExtras' }), actie({ status: 'uit' })], [0, 0, 0, 0].map(function () { return met(voor, 'Prei'); }), 'nog niet begonnen, alleen online, zonder kaart of door jou uitgezet');
    // Geen prijs is nooit gratis.
    t.gelijk(met(beste(winkel(function (i) { return i.naam === 'Uien' ? null : 300; })), 'Uien', 1000), 0, 'zonder prijs voor uien geen gerecht met uien');
    t.gelijk([beste(levering([])), kansen.kandidaten(opPrijs(), plan({}))], [[], null], 'zonder prijslijst valt er niets te kiezen');
    // Wat je al hebt, kost niets extra.
    const huis = beste(winkel(gewoon), { voorraad: [['Prei', 2000], ['Aardappelen', 3000]] });
    t.waar(met(huis, 'Prei') > met(voor, 'Prei'), 'prei in huis');
  });

  test('Z16', 'Wat je niet eet, komt er nooit tussen, hoe goedkoop ook. De prijs per persoon is precies de som van de ingrediënten', async function (t) {
    const l = winkel(function (i) { return i.naam === 'Garnalen' || i.naam === 'Speklappen' ? 10 : 300; }, [['Garnalen', { soort: 'vaste-prijs', cent: 5 }]]);
    const bevat = function (o, kenmerk) { return W.SOORTEN.reduce(function (n, s) { return n + kansen.zoek(opPrijs(Object.assign({ levering: l }, o)), s, { per: 20 }).filter(function (x) { return x.r.ingredienten.some(kenmerk); }).length; }, 0); };
    const per = new Map(FE.gegevens.ingredienten.LIJST.map(function (i) { return [i.id, i]; }));
    const vlees = function (x) { return ['vlees', 'vis'].some(function (k) { return (per.get(x.ingredientId).kenmerken || []).indexOf(k) !== -1; }) || ['Garnalen', 'Speklappen', 'Kipfilet', 'Rundergehakt', 'Zalmfilet'].indexOf(per.get(x.ingredientId).naam) !== -1; };
    t.waar(bevat({}, vlees) > 10, 'zonder wensen wel');
    t.gelijk(bevat({ profiel: { dieet: 'vegetarisch' } }, vlees), 0, 'vegetarisch');
    t.gelijk(bevat({ profiel: { voorkeur: { ingredient: { [ing('Garnalen')]: 'nooit' }, recept: {}, keuken: {}, gerecht: {}, smaak: {} } } }, function (x) { return x.ingredientId === ing('Garnalen'); }), 0, 'nooit garnalen');
    const eerste = kansen.zoek(opPrijs({ levering: l }), 'diner')[0].r.id;
    const zonder = { profiel: { voorkeur: { ingredient: {}, recept: { [eerste]: 'nooit' }, keuken: {}, gerecht: {}, smaak: {} } } };
    t.waar(kansen.zoek(opPrijs(Object.assign({ levering: l }, zonder)), 'diner', { per: 20 }).every(function (x) { return x.r.id !== eerste; }), 'een gerecht dat je nooit meer wilt, blijft weg: ' + eerste);
    const ctx = opPrijs({ levering: winkel(function (i) { return 100 + i.naam.length * 7; }) });
    kansen.zoek(ctx, 'diner').slice(0, 12).forEach(function (x) {
      const som = recept.hoeveelheden(x.r, 2).reduce(function (n, h) { const i = ctx.ingredienten.get(h.ingredientId); return n + FE.reken.eenheden.naarBasis(h.hoeveelheid, i) * (100 + i.naam.length * 7) / (i.eenheid === 'stuks' ? 6 : 500); }, 0);
      t.gelijk(kansen.perPersoon(x.r, 2, ctx).cent, Math.round(som / 2), x.r.naam);
    });
  });

  test('Z17', 'De planner kiest uit wat nu voordelig is: goedkoper dan met alleen de vaste recepten, en hooguit twee keer hetzelfde avondeten', async function (t) {
    const l = winkel(function (i) { return ['Spitskool', 'Prei', 'Kipdijfilet', 'Eieren'].indexOf(i.naam) !== -1 ? 60 : 280; });
    const p = plan(voor('ma di wo do vr za zo', 'diner', function () { return kook(null); }), 2);
    const doe = function (metKansen, extra) {
      const ctx = opPrijs(Object.assign({ levering: l, budget: null }, extra));
      if (metKansen) ctx.kiesbaar = kansen.kandidaten(ctx, p);
      const pl = planner.maak(p, ctx, wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      return { ctx: ctx, goedkoop: rangschik.goedkoopste(pl.zoek.kandidaten()), beste: pl.kies(wensen.BEGIN).beste, z: pl };
    };
    const vast = doe(false);
    const nu = doe(true);
    t.waar(nu.goedkoop.cent < vast.goedkoop.cent, 'van ' + vast.goedkoop.cent + ' naar ' + nu.goedkoop.cent + ' cent');
    [nu.goedkoop, nu.beste].forEach(function (k) {
      const uit = nu.z.pas(k);
      const keer = {};
      W.lijst(uit).forEach(function (m) { if (m.recept) { const f = nu.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant).familie; keer[f] = (keer[f] || 0) + 1; } });
      t.waar(Object.keys(keer).every(function (f) { return keer[f] <= W.GEWOON.diner; }), JSON.stringify(keer));
      t.gelijk(k.cent, bon(uit, nu.ctx).manden.vrij.cent, 'het bedrag is dat van de bon');
    });
    // Stel je zelf een grens in, dan geldt die. Zonder genoeg keuze laat de planner zijn eigen grens los.
    t.gelijk([W.variatie(wensen.profiel({}), 'diner').gewoon, W.variatie(wensen.profiel({ variatie: { diner: { maxKeer: 4 } } }), 'diner').gewoon], [2, null]);
    t.gelijk([rangschik.referentie(p, { budget: 5000, vandaag: WEEK }), rangschik.referentie(p, { budget: null, vandaag: WEEK })], [5000, 7 * 2 * 350], 'zonder budget een gewone prijs per maaltijd');
  });

  test('Z18', 'Met veel keuze blijft het zoeken goed: ook menu’s van alleen de vaste recepten blijven in beeld', async function (t) {
    // Bij deze prijzen vindt het zoeken zonder die extra start niets onder € 29,25.
    const l = winkel(function (i) { let h = 14; for (const c of i.naam) h = (h * 31 + c.charCodeAt(0)) % 9973; return 60 + h % 300; });
    const p = plan(voor('ma di wo do vr za zo', 'diner', function () { return kook(null); }), 2);
    const cent = [false, true].map(function (alles) {
      const ctx = opPrijs({ levering: l, budget: null });
      if (alles) ctx.kiesbaar = kansen.kandidaten(ctx, p);
      const pl = planner.maak(p, ctx, wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      return rangschik.goedkoopste(pl.zoek.kandidaten()).cent;
    });
    t.waar(cent[1] < cent[0] && cent[1] <= 2718, 'alleen vaste recepten ' + cent[0] + ', alles ' + cent[1] + ' cent');
  });

  // ---------- Versie 4.6 tot en met 4.8: meer ingrediënten, de dagregel, je lijstje, comfortfood, en vlees en vis ----------

  const lijstje = function (v) { return { voorkeur: Object.assign({ ingredient: {}, recept: {}, keuken: {}, gerecht: {}, smaak: {} }, v) }; };
  const vul = function (sjabloon, wil) { // een gerecht met deze keuzes erin
    const s = G.SJABLONEN.find(function (x) { return x.id === sjabloon; });
    const k = G.vullingen(s).find(function (v) { return Object.keys(wil || {}).every(function (p) { return v[p] === wil[p]; }); });
    return recept.maak(G.vul(s, k), null);
  };
  const doeWeek = function (p, o, alles) { // een zoektocht door alle gerechten op prijs
    const ctx = opPrijs(Object.assign({ budget: null }, o));
    ctx.kiesbaar = kansen.kandidaten(ctx, p);
    const pl = planner.maak(p, ctx, wensen.BEGIN);
    zoeken.ineens(pl.bereid());
    return { ctx: ctx, pl: pl, plan: pl.pas(pl.kies(wensen.BEGIN).beste), alles: alles ? pl.zoek.kandidaten().map(function (k) { return pl.pas(k); }) : null };
  };
  const inPlan = function (p, ctx) { return W.lijst(p).filter(function (m) { return m.recept; }).map(function (m) { return ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant); }); };

  test('Z19', 'Elk ingrediënt komt in minstens één gerecht voor, en staat maar één keer in de lijst', async function (t) {
    const gebruikt = new Set();
    G.SJABLONEN.forEach(function (s) { s.vast.forEach(function (x) { gebruikt.add(x[0]); }); Object.keys(s.kies).forEach(function (p) { s.kies[p].forEach(function (n) { gebruikt.add(n); }); }); });
    G.SJABLONEN.forEach(function (s) { const v = G.vullingen(s)[0]; if (v) G.vul(s, v).ingredienten.forEach(function (x) { gebruikt.add((FE.gegevens.ingredienten.PER_ID.get(x.ingredientId) || {}).naam); }); });
    RECEPTEN.forEach(function (r) { r.ingredienten.forEach(function (x) { gebruikt.add((FE.gegevens.ingredienten.PER_ID.get(x.ingredientId) || {}).naam); }); });
    const L = FE.gegevens.ingredienten.LIJST;
    t.gelijk(L.filter(function (i) { return !gebruikt.has(i.naam); }).map(function (i) { return i.naam; }), [], 'nergens gebruikt');
    // Een keuze die zelf de oven in moet, vraagt om een oven en om wat meer tijd.
    const warm = vul('luxe-broodje', { brood: 'Afbakbroodjes' });
    const koud = vul('luxe-broodje', { brood: 'Stokbrood' });
    t.gelijk([warm, koud].map(function (r) { return [r.spullen.some(function (x) { return x[0] === 'oven'; }), r.tijd.totaal >= 18]; }), [[true, true], [false, false]], 'afbakbroodjes');
    t.gelijk([L.length, new Set(L.map(function (i) { return i.id; })).size, G.SJABLONEN.length], [398, 398, 149]);
  });

  test('Z20', 'Lunch en avondeten zijn op één dag nooit hetzelfde. Ook twee keer soep of twee keer pasta telt, en een restje ook', async function (t) {
    const soepLunch = vul('lunchsoep');
    const soepAvond = vul('maaltijdsoep');
    const pasta = vul('pasta-tomaat');
    t.gelijk([meten.lijktOp(pasta, pasta), meten.lijktOp(soepLunch, soepAvond), meten.lijktOp(soepLunch, pasta), meten.lijktOp(vul('boterham'), pasta)], [3, 2, 0, 0], 'hetzelfde, dezelfde soort, echt anders');
    t.waar(meten.lijktOp(vul('graansalade', { basis: 'Fusilli' }), pasta) >= 1, 'pastasalade en pasta');
    // In geen enkel menu dat de planner overweegt staat op één dag twee keer hetzelfde.
    const l = winkel(function (i) { return ['Prei', 'Wortels', 'Linzen', 'Witte bonen', 'Kikkererwten', 'Uien', 'Groentebouillon', 'Brood', 'Aardappelen', 'Olijfolie'].indexOf(i.naam) !== -1 ? 20 : 600; });
    const p = plan(Object.assign(voor('ma di wo', 'lunch', function () { return kook(null); }), voor('ma di wo', 'diner', function () { return kook(null); })), 2);
    const uit = doeWeek(p, { levering: l }, true);
    const paren = function (x) { return ['ma', 'di', 'wo'].map(function (d) { const r = ['lunch', 'diner'].map(function (s) { const m = W.moment(x, d + '-' + s); return uit.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant); }); return meten.lijktOp(r[0], r[1]); }); };
    t.waar(uit.alles.length > 50, 'menu’s bekeken: ' + uit.alles.length);
    t.gelijk([uit.alles.filter(function (x) { return Math.max.apply(null, paren(x)) >= 3; }).length, Math.max.apply(null, paren(uit.plan))], [0, 0], 'ook al is twee keer soep het goedkoopst');
    // De lunch van dinsdag is wat je maandag overhoudt. Dan is het avondeten van dinsdag iets anders dan dat van maandag.
    const rest = doeWeek(plan({ 'ma-diner': kook(null), 'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner' }), 'di-diner': kook(null) }, 2), { levering: l }, true);
    t.gelijk(rest.alles.filter(function (x) { const r = inPlan(x, rest.ctx); return meten.lijktOp(r[0], r[1]) >= 3; }).length, 0, 'geen restje en ’s avonds nog eens hetzelfde, bekeken: ' + rest.alles.length);
    // Zelf neerzetten mag. Dan krijg je het te horen, ook als de lunch een restje is van hetzelfde gerecht.
    const zet = function (id, r, extra) { return Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } }, extra); };
    const ctx = opPrijs({ levering: l });
    const meld = function (momenten, o) { return W.controles(plan(momenten, 2), ctx.zoek, Object.assign({}, ctx, o)).filter(function (x) { return x.code === 'zelfde-dag'; }).map(function (x) { return [x.id, x.tekst]; }); };
    const twee = { 'di-lunch': zet('di-lunch', soepLunch), 'di-diner': zet('di-diner', soepAvond) };
    t.gelijk(meld(twee), [['di-diner', 'Dinsdag lijken lunch en avondeten op elkaar: ' + soepLunch.naam.toLowerCase() + ' en ' + soepAvond.naam.toLowerCase() + '.']]);
    t.gelijk(meld({ 'ma-diner': zet('ma-diner', pasta, { extra: 1 }), 'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner' }), 'di-diner': zet('di-diner', pasta) }), [['di-diner', 'Dinsdag eet je bij de lunch en ’s avonds hetzelfde: ' + pasta.naam.toLowerCase() + '.']], 'een restje bij de lunch');
    t.gelijk(meld({ 'di-lunch': zet('di-lunch', soepLunch), 'wo-diner': zet('wo-diner', soepAvond) }), [], 'op een andere dag mag het');
    t.gelijk(meld(twee, { vandaag: '2027-01-06' }), [], 'over een dag die voorbij is zeuren we niet');
    // "Wat eet ik vanavond" ook.
    ctx.kiesbaar = kansen.kandidaten(ctx, plan({ 'di-diner': kook(null) }, 2));
    const nu = FE.plan.vanavond(plan({ 'di-lunch': zet('di-lunch', soepLunch) }, 2), Object.assign({}, ctx, { vandaag: '2027-01-05', koopdatum: '2027-01-05' }));
    const los = FE.plan.vanavond(plan({}, 2), Object.assign({}, ctx, { vandaag: '2027-01-05', koopdatum: '2027-01-05' }));
    const soepen = function (l) { return l.gerechten.filter(function (g) { return meten.lijktOp(soepLunch, g.r) > 1; }).length; };
    t.gelijk([nu.id, soepen(nu), soepen(los) > 0], ['di-diner', 0, true], 'geen soep vanavond na soep bij de lunch');
    // Een voorstel voor één plek houdt rekening met de lunch van die dag.
    ctx.kiesbaar = kansen.kandidaten(ctx, plan(twee, 2));
    const anders = planner.alternatieven(plan(twee, 2), 'di-diner', ctx, wensen.BEGIN, 3);
    t.waar(anders.length && anders.every(function (a) { return a.r === undefined || meten.lijktOp(soepLunch, a.r) === 0; }), 'andere gerechten voor dinsdagavond: ' + anders.length);
  });

  test('Z21', 'Je lijstje telt mee: ingrediënt, gerecht, soort eten, keuken of alles met kip. Elke keer iets anders van je lijstje telt het meest', async function (t) {
    const L = FE.gegevens.lekker;
    const alle = FE.gegevens.ingredienten.LIJST;
    const eerst = function (tekst) { const x = L.zoek(tekst, alle, RECEPTEN, 1)[0]; return x ? [x.soort, x.waarde, x.naam] : null; };
    t.gelijk([eerst('kip'), eerst('zalm'), eerst('lasagne'), eerst('italiaans'), eerst('Pizza'), eerst('hachee'), eerst('xyzzy'), eerst('k')],
      [['ingredient', 'hoofd:kip', 'Kip'], ['ingredient', ing('Zalmfilet'), 'Zalmfilet'], ['gerecht', 'lasagne', 'Lasagne'], ['keuken', 'italiaans', 'Italiaans'], ['gerecht', 'pizza', 'Pizza'], ['recept', 'gerecht:stoofpot', 'Stoofvlees'], null, null]);
    // Wat staat er van je lijstje in een gerecht?
    const las = vul('lasagne');
    const v = lijstje({ recept: { 'gerecht:lasagne': 'favoriet' }, keuken: { italiaans: 'favoriet' }, gerecht: { soep: 'favoriet' }, ingredient: { 'hoofd:kip': 'favoriet', [ing('Pesto')]: 'liever' } });
    const per = new Map(alle.map(function (i) { return [i.id, i]; }));
    t.gelijk([L.inGerecht(las, v, per).sort(), L.inGerecht(vul('lunchsoep'), v, per), L.inGerecht(vul('beschuit'), v, per)], [['Italiaans', 'Lasagne'], ['Soep'], []]);
    t.gelijk(L.lijst(v.voorkeur, function () { return 'Pesto'; }, ['favoriet']).map(function (x) { return x.naam; }), ['Lasagne', 'Soep', 'Kip', 'Italiaans'], 'je lijstje in vaste volgorde');
    // Je hoeft er niet voor te hebben gekozen dat het het goedkoopste is: iets duurder mag, maar niet tegen elke prijs.
    t.gelijk([meten.lekkerCenten('diner', 1) > meten.lekkerCenten('lunch', 1), meten.lekkerCenten('diner', 3) - meten.lekkerCenten('diner', 2) < meten.lekkerCenten('diner', 1), meten.lekkerCenten('diner', 0)], [true, true, 0]);
    const p = plan(voor('ma di wo do', 'diner', function () { return kook(null); }), 2);
    const prijs = function (zalm) { return winkel(function (i) { return i.naam === 'Zalmfilet' ? zalm : 250; }); };
    const keer = function (zalm, profiel) { const u = doeWeek(p, { levering: prijs(zalm), profiel: profiel }); return inPlan(u.plan, u.ctx).filter(function (r) { return r.ingredienten.some(function (x) { return x.ingredientId === ing('Zalmfilet'); }); }).length; };
    const graag = lijstje({ ingredient: { [ing('Zalmfilet')]: 'favoriet' } });
    // Ook iets duurs van je lijstje doet mee in het zoeken, anders komt het nooit langs. Van elk ding minstens één gerecht.
    const duur = ['Zalmfilet', 'Biefstuk', 'Garnalen', 'Varkenshaas', 'Burrata'];
    const veel = opPrijs({ levering: winkel(function (i) { return duur.indexOf(i.naam) !== -1 ? 1500 : 250; }), profiel: lijstje({ ingredient: duur.reduce(function (u, n) { u[ing(n)] = 'favoriet'; return u; }, {}) }) });
    const week3 = plan(Object.assign(voor('ma di wo do', 'diner', function () { return kook(null); }), voor('ma di', 'lunch', function () { return kook(null); })), 2);
    const doen = kansen.kandidaten(veel, week3).map(function (r) { return recept.maak(r, null); });
    t.gelijk(duur.filter(function (n) { return !doen.some(function (r) { return r.ingredienten.some(function (x) { return x.ingredientId === ing(n); }); }); }), [], 'doet niet mee');
    const mee = function (profiel) { return kansen.kandidaten(opPrijs({ levering: prijs(1500), profiel: profiel }), p).filter(function (r) { return recept.maak(r, null).ingredienten.some(function (x) { return x.ingredientId === ing('Zalmfilet'); }); }).length; };
    t.gelijk([mee({}), mee(graag) > 0], [0, true], 'zalm van € 15');
    t.gelijk([keer(700, {}), keer(700, graag) >= 1, keer(9900, graag)], [0, true, 0], 'zalm van € 7 komt er alleen in als je zalm lekker vindt, en zalm van € 99 nooit');
  });

  test('Z22', 'Van alles op je lijstje weet de app wat het nu kost, en wat je nooit eet komt niet meer langs', async function (t) {
    const ctx = opPrijs({ levering: winkel(function (i) { return i.naam === 'Gerookte makreel' ? null : 250; }) });
    const van = function (soort, id) { const x = kansen.vanaf(ctx, { soort: soort, id: id }); return x ? [x.soort, x.cent === kansen.perPersoon(x.r, 2, ctx).cent || x.cent] : null; };
    t.gelijk([van('recept', 'gerecht:lasagne'), van('gerecht', 'pizza'), van('ingredient', 'hoofd:kip'), van('ingredient', 'groep:vis'), van('ingredient', ing('Muesli')), van('ingredient', ing('Gerookte makreel'))].map(function (x) { return x && x[0]; }), ['diner', 'diner', 'diner', 'diner', 'ontbijt', null], 'zonder prijs zeggen we niets');
    const goedkoopste = kansen.zoek(ctx, 'diner', { ding: { soort: 'ingredient', id: 'hoofd:kip' }, per: kansen.PER_DING }).reduce(function (n, x) { return Math.min(n, kansen.perPersoon(x.r, 1, ctx).cent); }, Infinity);
    t.gelijk(kansen.vanaf(ctx, { soort: 'ingredient', id: 'hoofd:kip' }).cent, goedkoopste, 'de prijs per persoon van het goedkoopste kipgerecht');
    t.gelijk(kansen.dingen(lijstje({ keuken: { italiaans: 'favoriet', grieks: 'nooit' }, gerecht: { soep: 'favoriet' } }).voorkeur), [{ soort: 'gerecht', id: 'soep' }, { soort: 'keuken', id: 'italiaans' }]);
    const zonder = function (v, kenmerk) { const c = opPrijs({ levering: winkel(function () { return 250; }), profiel: lijstje(v) }); return W.SOORTEN.reduce(function (n, s) { return n + kansen.zoek(c, s, { per: 12 }).filter(function (x) { return kenmerk(x.r); }).length; }, 0); };
    const bevat = function (namen) { return function (r) { return r.ingredienten.some(function (x) { return namen.map(ing).indexOf(x.ingredientId) !== -1; }); }; };
    const varken = bevat(['Speklappen', 'Half-om-halfgehakt', 'Slavinken', 'Spekblokjes', 'Ham', 'Rookworst', 'Hamlappen']);
    const soep = function (r) { return r.gerecht.indexOf('soep') !== -1; };
    t.waar(zonder({}, varken) > 0 && zonder({}, soep) > 0, 'zonder wensen komen ze langs');
    t.gelijk([zonder({ ingredient: { 'hoofd:varken': 'nooit' } }, varken), zonder({ gerecht: { soep: 'nooit' } }, soep), zonder({ keuken: { italiaans: 'nooit' } }, function (r) { return r.keuken === 'italiaans'; }), zonder({ recept: { 'gerecht:lasagne': 'nooit' } }, function (r) { return r.sjabloon === 'lasagne'; })], [0, 0, 0, 0], 'nooit is nooit');
    t.gelijk(geschikt.beoordeel(vul('lunchsoep'), plek('ma-lunch'), 2, opPrijs({ profiel: lijstje({ gerecht: { soep: 'nooit' } }) })).redenen.map(function (x) { return x.code; }), ['uitgesloten'], 'met een reden erbij');
  });

  test('Z23', 'Voor een week met vier mensen kiest de app op prijzen voor vier, en ze ziet dat een gerecht dat je twee keer eet je pakken opmaakt', async function (t) {
    const l = winkel(function (i) { return 90 + (i.id.length * 37 + i.id.charCodeAt(11) * 3) % 240; });
    const p = function (n) { return plan(voor('ma di wo do vr za zo', 'diner', function () { return kook(null); }), n); };
    const wie = function (profiel, week) { return kansen.kandidaten(opPrijs({ levering: l, profiel: { eters: profiel } }), p(week)).map(function (r) { return r.id; }); };
    t.gelijk(wie(1, 4), wie(4, 4), 'het gaat om je week, niet om je profiel');
    t.waar(wie(1, 4).join() !== wie(1, 1).join(), 'voor vier zijn andere gerechten voordelig dan voor één');
    [1, 2, 4].forEach(function (n) {
      const ctx = opPrijs({ levering: l, budget: null });
      ctx.kiesbaar = kansen.kandidaten(ctx, p(n));
      const zuinig = kansen.zoek(ctx, 'diner', { eters: n }).reduce(function (a, b) { return kansen.perPersoon(b.r, n, ctx).cent < kansen.perPersoon(a.r, n, ctx).cent ? b : a; });
      t.waar(ctx.kiesbaar.some(function (r) { return r.id === zuinig.r.id; }), 'het gerecht dat het minst kost als je alles opmaakt doet mee: ' + zuinig.r.naam);
      const pl = planner.maak(p(n), ctx, wensen.BEGIN);
      zoeken.ineens(pl.bereid());
      const z = pl.zoek;
      const beste = pl.kies(wensen.BEGIN).goedkoopste;
      let lager = 0;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) z.opties[a].forEach(function (o, j) {
        const k = beste.keuze.slice();
        k[a] = j;
        k[b] = z.opties[b].findIndex(function (x) { return x.id === o.id; });
        const x = k[b] === -1 ? null : z.meet(k, 0);
        if (x && x.volledig && x.cent < beste.cent) lager++;
      });
      t.gelijk(lager, 0, 'geen goedkopere week door op twee dagen hetzelfde te eten, ' + n + ' eters');
    });
  });

  const troost = function (profiel, n) { return [meten.comfortDoel(wensen.profiel(profiel), 'diner', n), meten.comfortDoel(wensen.profiel(profiel), 'lunch', n), meten.comfortDoel(wensen.profiel(profiel), 'ontbijt', n)]; };

  test('Z24', 'Comfortfood: wat hoort erbij, wat niet, en hoe vaak. Lasagne met linzen telt niet, en drie keer friet is één soort', async function (t) {
    const C = FE.gegevens.comfortGerechten;
    const soort = function (id, wil) { return meten.comfort(vul(id, wil)); };
    t.gelijk([soort('burger'), soort('kapsalon'), soort('friet-oorlog'), soort('mac-cheese'), soort('lasagne'), soort('wrappizza'), soort('pannenkoek'), soort('zoete-pannenkoeken'), soort('jachtschotel')],
      ['friet', 'friet', 'friet', 'pasta', 'pasta', 'pizza', 'pannenkoek', 'pannenkoek', 'ovenschotel']);
    t.gelijk([soort('maaltijdsoep'), soort('stamppot'), soort('uiensoep'), soort('gepofte-aardappel', { eiwit: 'Chilibonen' }), soort('gepofte-aardappel', { eiwit: 'Spekblokjes' }), soort('boterham')], [null, null, null, null, 'aardappel', null], 'licht of gewoon goedkoop is geen comfortfood');
    const per = G.SJABLONEN.reduce(function (u, s) { if ((s.ook || []).indexOf('comfort') !== -1) u[s.soort || 'diner'] = (u[s.soort || 'diner'] || 0) + 1; return u; }, {});
    t.waar(per.diner >= 40 && per.lunch >= 8 && per.ontbijt >= 4, 'genoeg keuze: ' + JSON.stringify(per));
    t.gelijk([C.SJABLONEN.length, C.COMFORT.filter(function (id) { return !G.SJABLONEN.some(function (s) { return s.id === id; }); })], [37, []], 'nieuw, en alle oude gerechten bestaan');
    t.gelijk(G.SJABLONEN.filter(function (s) { return FE.gegevens.lekker.TITELS.get('gerecht:' + s.id) === s.id; }).map(function (s) { return s.id; }), [], 'zonder gewone naam');
    // Hoe vaak? Bij de lunch half zo vaak, en met minder avonden in je menu ook minder.
    t.gelijk([troost({}, 7), troost({ comfort: 0 }, 7), troost({ comfort: 1 }, 7), troost({ comfort: 5 }, 7), troost({ comfort: 3 }, 2), troost({ comfort: 3 }, 0), troost({ comfort: 7 }, 7)], [[3, 2, 1], [0, 0, 0], [1, 1, 0], [5, 3, 2], [1, 0, 0], [0, 0, 0], [7, 4, 2]]);
    t.gelijk([troost(lijstje({ gerecht: { comfort: 'nooit' } }), 7), troost(lijstje({ gerecht: { comfort: 'liever' } }), 7), troost(lijstje({ gerecht: { comfort: 'favoriet' } }), 7)[0]], [[0, 0, 0], [0, 0, 0], 3], 'wil je het niet, dan komt er niets');
    const punt = function (soorten, keer, doel) { return meten.comfortCenten('diner', soorten, keer, doel); };
    t.gelijk([punt(0, 0, 3), punt(2, 2, 3) > punt(1, 2, 3), punt(1, 2, 3) > punt(1, 1, 3), punt(2, 3, 2) < punt(2, 2, 2), punt(1, 7, 1), punt(2, 2, 0)], [0, true, true, true, 0, 0], 'iets anders telt het meest, nog eens hetzelfde telt half, en te vaak gaat eraf. Nooit onder nul');
    // Zoeken op de woorden die je zelf gebruikt.
    const eerst = function (tekst) { const x = FE.gegevens.lekker.zoek(tekst, FE.gegevens.ingredienten.LIJST, RECEPTEN, 1)[0]; return x && x.waarde; };
    t.gelijk([eerst('comfort food'), eerst('comfortfood'), eerst('mac and cheese'), eerst('patatje oorlog'), eerst('hotdog'), eerst('moussaka'), eerst('wentelteefjes'), eerst('kapsalon')], ['comfort', 'comfort', 'gerecht:mac-cheese', 'gerecht:friet-oorlog', 'gerecht:hotdog', 'gerecht:moussaka', 'gerecht:wentelteefjes', 'gerecht:kapsalon']);
    // Zoek je in Goedkope gerechten op comfortfood, dan is alles wat je ziet ook comfortfood.
    const ctx = opPrijs({ levering: winkel(function (i) { return ['Linzen', 'Witte bonen', 'Kikkererwten', 'Chilibonen', 'Kidneybonen', 'Tofu'].indexOf(i.naam) !== -1 ? 10 : 250; }) });
    const l = W.SOORTEN.map(function (s) { return kansen.zoek(ctx, s, { per: 2, ding: { soort: 'gerecht', id: 'comfort' } }).map(function (x) { return x.r; }); });
    t.waar(l[2].length > 40 && l.every(function (x) { return x.length && x.every(function (r) { return meten.comfort(r) && ['bonen', 'linzen', 'kikkererwten', 'tofu'].indexOf(r.hoofd) === -1; }); }), 'ook als bonen bijna niets kosten: ' + l.map(function (x) { return x.length; }));
  });

  test('Z25', 'Je weekmenu houdt zich aan het aantal avonden comfortfood dat jij kiest, met afwisseling, en niet tegen elke prijs', async function (t) {
    const gezond = ['Prei', 'Wortels', 'Linzen', 'Witte bonen', 'Kikkererwten', 'Bruine bonen', 'Uien', 'Groentebouillon', 'Brood', 'Aardappelen', 'Olijfolie', 'Rijst', 'Tomatenblokjes', 'Passata', 'Volkoren penne', 'Boerenkool'];
    const w = function (rest) { return winkel(function (i) { return gezond.indexOf(i.naam) !== -1 ? 60 : rest; }); };
    const p = plan(voor('ma di wo do vr za zo', 'diner', function () { return kook(null); }), 2);
    const week = function (rest, profiel, o) { const u = doeWeek(p, Object.assign({ levering: w(rest), profiel: profiel }, o)); const l = inPlan(u.plan, u.ctx).map(meten.comfort).filter(Boolean); return { keer: l.length, soorten: new Set(l).size, cent: u.pl.kies(wensen.BEGIN).beste.cent, laagste: u.pl.kies(wensen.BEGIN).goedkoopste.cent }; };
    const geen = week(200, { comfort: 0 });
    t.gelijk(geen.keer, 0, 'zonder keuze wint gezond en goedkoop het altijd');
    [1, 2, 3, 5].forEach(function (n) { const x = week(130, { comfort: n }); t.waar(x.keer >= n && x.keer <= n + 1 && x.soorten >= Math.min(n, 2), n + ' avonden: ' + JSON.stringify(x)); });
    const gewoon = week(200, {});
    t.waar(gewoon.keer === 3 && gewoon.soorten >= 2, 'wie niets instelt, krijgt drie avonden: ' + JSON.stringify(gewoon));
    t.gelijk(week(200, lijstje({ gerecht: { comfort: 'nooit' } })).keer, 0, 'nooit is nooit');
    t.gelijk(week(4000, {}, { recepten: EERSTE }).keer, 0, 'voor € 40 per pak hoeft het niet'); // met de tweede reeks erbij kost de gehaktbal hier maar 60 cent meer
    // Je budget blijft de grens, en "Alleen op prijs" blijft alleen op prijs.
    const krap = week(200, {}, { budget: geen.cent + 100 });
    t.waar(krap.cent <= geen.cent + 100, 'binnen budget: ' + JSON.stringify(krap));
    const kaal = function (profiel) { const ctx = opPrijs({ levering: w(200), budget: null, profiel: profiel }); ctx.kiesbaar = kansen.kandidaten(ctx, p); const pl = planner.maak(p, ctx, wensen.PROFIELEN[5].standen); zoeken.ineens(pl.bereid()); const k = pl.kies(wensen.PROFIELEN[5].standen); return k.beste.cent - k.goedkoopste.cent; };
    t.gelijk(kaal({}), 0, 'alleen op prijs');
    // Wat al op je lijstje staat, telt mee voor het aantal maar krijgt geen dubbele punten. Van je lijstje krijg je ook nooit te veel.
    const ctx = opPrijs({ levering: w(200), budget: null, profiel: Object.assign({ comfort: 1, vlees: 0 }, lijstje({ recept: { 'gerecht:lasagne': 'favoriet', 'gerecht:burger': 'favoriet' } })) });
    const k = ['lasagne', 'burger', 'moussaka'].map(function (id) { const r = vul(id); return G.lees(r.id); });
    const punten = function (rij) {
      const q = plan(rij.reduce(function (u, r, i) { u[W.DAGEN[i] + '-diner'] = kook(null); return u; }, {}), 2);
      const c = Object.assign({}, ctx, { kiesbaar: rij.filter(function (r, i) { return rij.indexOf(r) === i; }) });
      const z = zoeken.maak(q, c);
      return z.meet(rij.map(function (r, i) { return z.opties[i].findIndex(function (o) { return o.r.id === r.id; }); }), 1).lekkers;
    };
    const een = function (r) { return punten([r, r].slice(0, 1)); };
    t.waar(een(k[0]) > een(k[2]) && een(k[2]) === 0, 'één avond van de zeven: nog geen doel, alleen je lijstje telt: ' + [een(k[0]), een(k[2])]);
    const zeven = function (a, b) { return punten([a, b, b, b, b, b, b]); };
    const niets = G.lees(vul('maaltijdsoep').id);
    const van = function (rij) { return punten(rij.concat([niets, niets, niets, niets, niets, niets, niets]).slice(0, 7)); };
    t.waar(van([niets]) === 0 && van([k[2]]) > 0 && van([k[0]]) > van([k[2]]), 'lijstje boven comfort boven niets');
    t.gelijk([van([k[0], k[2]]) < van([k[0]]), van([k[0], k[1]]) > van([k[0]]), van([k[2], k[2]]) < van([k[2]]), zeven(k[0], k[1]) === van([k[0], k[1]])], [true, true, true, true], 'doel al gehaald; van je lijstje nooit te veel; vaker dan je wilt telt minder');
    // Kiest de app tussen lasagne van je lijstje en ander comfortfood, dan telt je lijstje altijd zwaarder. Ook als er al kip van je lijstje in zit.
    W.SOORTEN.forEach(function (s) { [1, 2, 3].forEach(function (al) { const met = meten.lekkerCenten(s, al + 1) + meten.comfortCenten(s, 3, 3, 3, 1, 1); t.waar(met > meten.lekkerCenten(s, al) + meten.comfortCenten(s, 3, 3, 3, 0, 0) || al > 1, s + ', al ' + al + ' van je lijstje'); }); });
  });

  test('Z26', 'Vleesvervangers komen alleen langs als je ze wilt. Eet je vegetarisch, staan ze op je lijstje of zoek je erop, dan zijn ze er gewoon', async function (t) {
    const NEP = wensen.VERVANGERS;
    t.gelijk(NEP.filter(function (n) { return !FE.gegevens.ingredienten.PER_ID.get(ing(n)); }), [], 'bestaat niet als ingrediënt');
    t.gelijk(FE.gegevens.ingredienten.LIJST.filter(function (i) { return /^vega|^tofu|^tempeh/i.test(i.naam) && NEP.indexOf(i.naam) === -1; }).map(function (i) { return i.naam; }), [], 'vergeten');
    const goedkoop = winkel(function (i) { return NEP.indexOf(i.naam) !== -1 ? 10 : 250; }); // bijna gratis, dus zonder regel zitten ze overal in
    const met = function (r) { return r.ingredienten.some(function (x) { return NEP.some(function (n) { return n === x[0] || ing(n) === x.ingredientId; }); }); }; // een vast recept noemt de naam, een gekozen gerecht het ID
    const p = plan(Object.assign(voor('ma di wo', 'diner', function () { return kook(null); }), voor('ma di', 'lunch', function () { return kook(null); })), 2);
    const tel = function (profiel, o) { const ctx = opPrijs({ levering: goedkoop, profiel: profiel }); return [W.SOORTEN.reduce(function (n, s) { return n + kansen.zoek(ctx, s, o).filter(function (x) { return met(x.r); }).length; }, 0) > 0, kansen.kandidaten(ctx, p).some(function (r) { return met(recept.maak(r, null)); })]; };
    t.gelijk([tel({}), tel({ vervangers: true }), tel({ dieet: 'vegetarisch' })], [[false, false], [true, true], [true, true]], 'niets ingesteld, aangezet, vegetarisch');
    t.gelijk([tel(lijstje({ ingredient: { [ing('Vegaburgers')]: 'favoriet' } })), tel(lijstje({ ingredient: { 'hoofd:tofu': 'favoriet' } }))], [[true, true], [true, true]], 'op je lijstje');
    t.gelijk([tel({}, { term: 'vegab' })[0], tel({}, { term: 'tofu' })[0], tel({}, { term: 'penne' })[0]], [true, true, false], 'zoek je erop, dan vind je ze');
    t.waar(kansen.vanaf(opPrijs({ levering: goedkoop, profiel: lijstje({ recept: { 'recept:noedels-tofu': 'favoriet' } }) }), { soort: 'recept', id: 'recept:noedels-tofu' }), 'een favoriet recept blijft altijd');
    const eigen = { id: 'eigenrecept:x', eigen: true, ingredienten: [{ ingredientId: ing('Tofu') }] };
    const namen = function (profiel) { return wensen.zonderVervangers(RECEPTEN.concat(eigen), Object.assign(wensen.profiel(profiel))).filter(met).map(function (r) { return r.id; }); };
    t.gelijk([namen({}), namen({ vervangers: true }), namen(lijstje({ recept: { 'recept:noedels-tofu': 'favoriet' } }))], [['eigenrecept:x'], ['recept:noedels-tofu', 'eigenrecept:x'], ['recept:noedels-tofu', 'eigenrecept:x']], 'je eigen recept laat de app staan');
    // Staat er al een vegaburger in je menu, dan blijft die staan en zeurt de app er niet over.
    const burger = vul('burger', { eiwit: 'Vegaburgers' });
    t.gelijk(geschikt.beoordeel(burger, plek('di-diner'), 2, opPrijs({ levering: goedkoop })).redenen.filter(function (x) { return x.code === 'uitgesloten'; }), []);
  });

  test('Z27', 'Je weekmenu houdt zich aan het aantal avonden met vlees of vis dat jij kiest. Bouillon en vissaus tellen niet als vlees of vis', async function (t) {
    const per = FE.gegevens.ingredienten.PER_ID;
    const is = function (naam) { return meten.isVlees(per.get(ing(naam))); };
    t.gelijk(['Kipfilet', 'Ham', 'Vissticks', 'Garnalen', 'Knakworst', 'Spekblokjes'].filter(function (n) { return !is(n); }).concat(['Runderbouillon', 'Vissaus', 'Ansjovis', 'Oestersaus', 'Eieren', 'Jonge kaas', 'Vegaburgers', 'Linzen'].filter(is)), [], 'verkeerd ingedeeld');
    const ids = new Map(FE.gegevens.ingredienten.LIJST.map(function (i) { return [i.id, i]; }));
    t.gelijk([meten.vlees(vul('burger', { eiwit: 'Hamburgers' }), ids), meten.vlees(vul('burger', { eiwit: 'Vegaburgers' }), ids), meten.vlees(vul('uiensoep'), ids)], [true, false, false]);
    const doel = function (v, n, s) { return meten.vleesDoel(wensen.profiel(v), s || 'diner', n); };
    t.gelijk([doel({}, 7), doel({ vlees: 0 }, 7), doel({ vlees: 7 }, 7), doel({ vlees: 3 }, 7), doel({}, 3), doel({}, 7, 'lunch'), doel({ dieet: 'vegetarisch' }, 7), doel(lijstje({ ingredient: { 'groep:vlees': 'nooit' } }), 7), doel(lijstje({ ingredient: { 'groep:vlees': 'nooit', 'groep:vis': 'nooit' } }), 7)], [5, 0, 7, 3, 2, 0, 0, 5, 0]);
    t.gelijk([meten.vleesCenten(0, 5), meten.vleesCenten(3, 5) > meten.vleesCenten(2, 5), meten.vleesCenten(7, 5) === meten.vleesCenten(5, 5)], [0, true, true], 'vaker mag, maar levert niets extra op');
    // Alles zonder vlees of vis kost de helft. Toch krijg je het aantal dat je koos.
    const w = function (vlees) { return winkel(function (i) { return meten.isVlees(i) ? vlees : 100; }); };
    const p = plan(voor('ma di wo do vr za zo', 'diner', function () { return kook(null); }), 2);
    const week = function (cent, profiel, o) { const u = doeWeek(p, Object.assign({ levering: w(cent), profiel: Object.assign({ comfort: 0 }, profiel) }, o)); return { keer: inPlan(u.plan, u.ctx).filter(function (r) { return meten.vlees(r, u.ctx.ingredienten); }).length, cent: u.pl.kies(wensen.BEGIN).beste.cent }; };
    const geen = week(200, { vlees: 0 });
    t.waar(geen.keer <= 2, 'zonder keuze wint het goedkoopste: ' + JSON.stringify(geen));
    [3, 5, 7].forEach(function (n) { const x = week(200, { vlees: n }); t.waar(x.keer >= n, n + ' avonden: ' + JSON.stringify(x)); });
    t.waar(week(200, {}).keer >= 5, 'wie niets instelt, krijgt vijf avonden');
    t.gelijk(week(200, { dieet: 'vegetarisch' }).keer, 0, 'vegetarisch blijft vegetarisch');
    t.waar(week(6000, {}).keer < 5, 'niet tegen elke prijs');
    t.waar(week(200, {}, { budget: geen.cent + 50 }).cent <= geen.cent + 50, 'je budget blijft de grens');
    const samen = doeWeek(p, { levering: w(200), profiel: { comfort: 3, vlees: 5 } });
    const r = inPlan(samen.plan, samen.ctx);
    t.waar(r.filter(meten.comfort).length >= 3 && r.filter(function (x) { return meten.vlees(x, samen.ctx.ingredienten); }).length >= 5, 'samen met comfortfood');
  });

  test('Z28', 'De balk bij je prioriteiten zegt wat je wint: meer van je lijstje, meer comfortfood, meer vlees of vis. Meer dan je vroeg telt niet als winst', async function (t) {
    const ids = new Map(FE.gegevens.ingredienten.LIJST.map(function (i) { return [i.id, i]; }));
    const week = function (l) { const per = {}; l.forEach(function (r, i) { per[W.DAGEN[i] + '-diner'] = { r: r }; }); return { perMoment: per }; };
    const ctx = function (v) { return { profiel: wensen.profiel(v), ingredienten: ids }; };
    const zeg = function (nieuw, oud, v) { return FE.plan.uitleg.lekkerder(week(nieuw), week(oud), ctx(v)).map(function (x) { return x.tekst + (x.goed ? ' +' : ' -'); }); };
    const B = vul('burger', { eiwit: 'Hamburgers' });
    const U = vul('uiensoep');
    t.waar(meten.comfort(B) && !meten.comfort(U), 'een burger is comfortfood, uiensoep niet');
    t.gelijk(zeg([U, U, U], [U, U, U], {}), []);
    t.gelijk(zeg([B, B, U, U, U, U, U], [U, U, U, U, U, U, U], { comfort: 3, vlees: 5 }), ['2 avonden meer comfortfood +', '2 avonden meer vlees of vis +']);
    t.gelijk(zeg([U, U, U, U, U, U, U], [B, U, U, U, U, U, U], { comfort: 3, vlees: 5 }), ['1 avond minder comfortfood -', '1 avond minder vlees of vis -']);
    t.gelijk(zeg([B, B, B, B, U, U, U], [B, B, B, U, U, U, U], { comfort: 3, vlees: 3 }), [], 'meer dan je vroeg');
    t.gelijk(zeg([B, B, U, U, U, U, U], [U, U, U, U, U, U, U], { comfort: 0, vlees: 0 }), [], 'niets gevraagd, niets gewonnen');
    t.gelijk(zeg([B, B, U, U, U, U, U], [U, U, U, U, U, U, U], Object.assign({ comfort: 0, vlees: 0 }, lijstje({ gerecht: { burger: 'favoriet' } }))), ['1 ding meer van je lijstje +'], 'twee keer burger is één ding');
  });
})();
