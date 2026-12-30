/*
  T10 t/m T12, T30, T36, T37, T39, T58 en T61 t/m T64: echte voorraad, aankopen, prijzen, historie en winkellijsten.
  Verzonnen prijzen, de TESTBRON voor Google en vaste voorbeeldantwoorden voor de prijsbron. Er gaat niets naar het internet.
*/
(function () {
  'use strict';
  const { soorten, ids } = FE.kern;
  const { weekmenu, keuken, invullen, administratie: A, historie, weekdemo } = FE.gegevens;
  const { week: W } = FE.plan;
  const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
  const WEEK = MAANDAG;          // 28 december 2026 t/m 3 januari 2027
  const VANDAAG = '2026-12-28';
  const L = weekdemo.levering();
  const ing = soorten.ingredientId;

  function doe(a, lijst) { return lijst.length ? a.blad.voerUit(lijst) : Promise.resolve(); }
  function kook(naam, extra) {
    const r = FE.gegevens.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; });
    return Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } }, extra);
  }
  function rest(van, extra) { return Object.assign({}, W.LEEG, { wat: 'rest', van: van }, extra); }
  function plan(momenten, extra) { return Object.assign({ week: WEEK, eters: 1, kookzin: null, momenten: momenten }, extra); }
  async function bewaar(a, p, levering) { await doe(a, weekmenu.bewaar(a.blad.stand, p, null, VANDAAG, levering || L)); }
  async function bij(a, levering) { await doe(a, weekmenu.werkBonnenBij(a.blad.stand, VANDAAG, levering || L)); }
  async function alleen(naam) { const g = maakTestGoogle(); return maakApparaat(g, naam || 'laptop', { klok: maakKlok() }); }
  async function paar() {
    const google = maakTestGoogle();
    const klok = maakKlok();
    const laptop = await maakApparaat(google, 'laptop', { account: ANNE, klok: klok });
    const telefoon = await maakApparaat(google, 'telefoon', { account: ANNE, klok: klok });
    await laptop.verbind();
    await laptop.verbinding.maak();
    await telefoon.verbind();
    return { google, klok, laptop, telefoon, bestand: Array.from(google.bestanden.values())[0] };
  }
  async function sync() { for (const a of arguments) { await a.verbinding.planner.nu(); await a.rust(); } }
  /** Alles kopen wat op de lijst staat, voor het bedrag van de bon. bedragen: Map(productId → cent) om af te wijken */
  function alles(k, bedragen) { return k.regels.filter(function (r) { return r.soort === 'menu'; }).map(function (r) { const p = A.bedrag(k, r, r.aantal); return { regel: r, aantal: r.aantal, cent: bedragen && bedragen.has(r.regel.productId) ? bedragen.get(r.regel.productId) : p && p.cent }; }); }
  function inHuis(stand, naam) { return keuken.partijen(stand, keuken.ingredienten(stand)).filter(function (p) { return p.ingredientId === ing(naam) && !p.basis; }).reduce(function (n, p) { return n + FE.reken.voorraad.aanwezig(p); }, 0); }
  function levering(rijen, acties) { // [winkel, ingrediënt, inhoud, cent]
    return { artikelen: rijen.map(function (r) {
      const i = FE.gegevens.ingredienten.PER_ID.get(ing(r[1]));
      return { id: 'winkelproduct:' + r[0] + '-' + i.id.slice(11) + '-' + r[2] + i.eenheid, ingredientId: i.id, koppeling: 'bevestigd', winkel: r[0], naam: r[1], variant: null, inhoud: { aantal: r[2], eenheid: i.eenheid },
        prijs: { cent: r[3], per: 'verpakking', soort: 'normaal' }, herkomst: { bron: 'test' } };
    }), aanbiedingen: (acties || []).map(function (a, n) { return Object.assign({ id: 'aanbieding:' + n, combineren: false, van: WEEK, tm: '2027-01-03', kaart: null, persoonlijk: false, geactiveerd: false, alleenOnline: false, maxKeer: null, stapelen: false, status: 'bevestigd', herkomst: { bron: 'test' } }, a); }),
      peildatum: WEEK, dekking: { ah: 'volledig', jumbo: 'volledig' }, status: 'ok' };
  }

  // ---------- Kopen en koken ----------

  test('T10', 'Plannen, kopen, koken en verversen: voorraad, bedrag en verbruik veranderen precies één keer. Terugdraaien kan ook', async function (t) {
    let a = await alleen();
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 2 }), 'di-lunch': rest('ma-diner', { eters: 1 }) }));
    t.gelijk([inHuis(a.blad.stand, 'Penne'), A.betaald(a.blad.stand, WEEK).cent], [0, 0], 'plannen verandert je voorraad niet');
    const k = A.kassa(a.blad.stand, WEEK, VANDAAG, L);
    const bon = weekmenu.bon(a.blad.stand, WEEK);
    await doe(a, A.koop(a.blad.stand, k, alles(k), VANDAAG));
    await bij(a);
    const na = a.blad.stand;
    t.gelijk([A.betaald(na, WEEK).cent, inHuis(na, 'Penne')], [bon.cent, 500]);
    t.gelijk(weekmenu.bon(na, WEEK).regels, [], 'niets meer te kopen');
    t.gelijk(A.koop(na, k, alles(k), VANDAAG), [], 'nog een keer tikken doet niets');
    a = await a.heropen();
    t.gelijk([A.betaald(a.blad.stand, WEEK).cent, inHuis(a.blad.stand, 'Penne')], [bon.cent, 500], 'na verversen');

    const v = A.kookvoorstel(a.blad.stand, WEEK, 'ma-diner', VANDAAG);
    t.gelijk([v.porties, v.eters, v.tekort, v.regels.find(function (r) { return r.naam === 'Penne'; }).aantal], [3, 2, [], 300]);
    await doe(a, A.kook(a.blad.stand, v, {}, VANDAAG));
    t.gelijk(A.kook(a.blad.stand, v, {}, VANDAAG), [], 'één keer gekookt');
    a = await a.heropen();
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 200);
    t.gelijk(weekmenu.eetmomenten(a.blad.stand, WEEK), [], 'gekookt vraagt niets meer');
    await doe(a, A.eetRestje(a.blad.stand, WEEK, 'di-lunch', '2026-12-29'));
    t.gelijk([A.eetRestje(a.blad.stand, WEEK, 'di-lunch', '2026-12-29'), inHuis(a.blad.stand, 'Penne')], [[], 200], 'een restje haalt niets extra uit je voorraad');
    const h = historie.week(a.blad.stand, WEEK);
    t.gelijk([h.betaaldCent, h.porties.gegeten, h.porties.bekend], [bon.cent, 3, 3]);

    // Terugdraaien: eerst wat erop voortbouwt.
    const koop = keuken.levend(a.blad.stand, 'aankoop').find(function (r) { return r.velden.ingredientId === ing('Penne'); });
    t.gelijk(A.afhankelijk(a.blad.stand, koop).map(function (r) { return r.recordType; }), ['gegeten', 'bereiding']);
    await doe(a, A.terug(a.blad.stand, [a.blad.stand.records.get(v.id)]));
    t.gelijk([inHuis(a.blad.stand, 'Penne'), keuken.levend(a.blad.stand, 'gegeten').length, A.betaald(a.blad.stand, WEEK).cent], [500, 0, bon.cent], 'bereiding terug');
    await doe(a, A.terug(a.blad.stand, keuken.levend(a.blad.stand, 'aankoop')));
    await bij(a);
    t.gelijk([inHuis(a.blad.stand, 'Penne'), A.betaald(a.blad.stand, WEEK).cent, keuken.levend(a.blad.stand, 'ronde').length, weekmenu.bon(a.blad.stand, WEEK).cent], [0, 0, 0, bon.cent], 'alles terug, de lijst staat er weer');
    const k2 = A.kassa(a.blad.stand, WEEK, VANDAAG, L);
    await doe(a, A.koop(a.blad.stand, k2, alles(k2), VANDAAG));
    t.gelijk([inHuis(a.blad.stand, 'Penne'), A.betaald(a.blad.stand, WEEK).cent], [500, bon.cent], 'opnieuw kopen telt weer één keer');
  });

  test('W01', 'Een telling na het koken blijft staan als je dat koken later terugdraait', async function (t) {
    const a = await alleen();
    await doe(a, invullen.voorraad(a.blad.stand, { naam: 'Penne', hoeveelheid: { aantal: 500, eenheid: 'g' }, plaats: 'voorraadkast' }, null, VANDAAG));
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat') }));
    await doe(a, A.kook(a.blad.stand, A.kookvoorstel(a.blad.stand, WEEK, 'ma-diner', VANDAAG), {}, VANDAAG));
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 400);
    const p = keuken.levend(a.blad.stand, 'voorraadpartij')[0];
    await doe(a, A.tel(a.blad.stand, p, { aantal: 350, eenheid: 'g' }, VANDAAG));
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 350);
    await doe(a, A.terug(a.blad.stand, keuken.levend(a.blad.stand, 'bereiding')));
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 350, 'wat je zelf telde, klopt nog steeds');
  });

  test('W02', 'Een deel kopen laat precies de rest op je lijst staan. Het voorstel rekent de actie voor dat aantal uit', async function (t) {
    const a = await alleen();
    const l = levering([['ah', 'Penne', 100, 100], ['jumbo', 'Penne', 100, 130]], [{ winkel: 'ah', naam: 'Penne', productIds: null, regel: { soort: 'tweede-halve-prijs' } }]);
    l.aanbiedingen[0].productIds = [l.artikelen[0].id];
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 3 }) }), l);
    let k = A.kassa(a.blad.stand, WEEK, VANDAAG, l);
    const r = k.regels.find(function (x) { return x.regel.ingredientId === ing('Penne'); });
    t.gelijk([r.open, r.kies], [3, true]);
    await doe(a, A.koop(a.blad.stand, k, [{ regel: r, aantal: 1, cent: A.bedrag(k, r, 1).cent }], VANDAAG));
    await bij(a, l);
    t.gelijk([A.betaald(a.blad.stand, WEEK).cent, weekmenu.bon(a.blad.stand, WEEK).regels.map(function (x) { return x.aantal; })], [100, [2]]);
    k = A.kassa(a.blad.stand, WEEK, VANDAAG, l);
    t.gelijk(k.regels[0].id.slice(-2), ':2', 'de volgende aankoop krijgt een nieuw nummer');
  });

  test('T39', 'Betaald € 12, normaal € 15 en bij één winkel € 13: € 3 actiekorting en apart € 1. Een latere prijs verandert dat niet', async function (t) {
    const a = await alleen();
    const maak = function (extra) { return levering([['ah', 'Penne', 100, 800 + extra], ['jumbo', 'Penne', 100, 750 + extra], ['ah', 'Passata', 100, 700 + extra], ['jumbo', 'Passata', 100, 700 + extra]],
      [{ winkel: 'ah', naam: 'Penne', productIds: ['winkelproduct:ah-penne-100g'], regel: { soort: 'vaste-prijs', cent: 600 } }, { winkel: 'jumbo', naam: 'Passata', productIds: ['winkelproduct:jumbo-passata-100g'], regel: { soort: 'vaste-prijs', cent: 600 } }]); };
    const l = maak(0);
    await doe(a, [].concat(invullen.eetmoment({ naam: 'Pasta', datum: VANDAAG, eters: 1 })));
    const eet = keuken.eetmomenten(a.blad.stand)[0];
    await doe(a, invullen.behoefte(a.blad.stand, eet, { naam: 'Penne', hoeveelheid: { aantal: 100, eenheid: 'g' } }));
    await doe(a, invullen.behoefte(a.blad.stand, keuken.eetmomenten(a.blad.stand)[0], { naam: 'Passata', hoeveelheid: { aantal: 100, eenheid: 'g' } }));
    await bewaar(a, plan({}), l);
    const k = A.kassa(a.blad.stand, WEEK, VANDAAG, l);
    await doe(a, A.koop(a.blad.stand, k, alles(k), VANDAAG));
    const zie = function () { const h = historie.week(a.blad.stand, WEEK); return [h.betaaldCent, h.korting.cent, h.vergelijking.winkel, h.vergelijking.refCent, h.vergelijking.cent]; };
    t.gelijk(zie(), [1200, 300, 'ah', 1300, 100]);
    t.waar(!/400/.test(JSON.stringify(historie.samen(historie.weken(a.blad.stand)))), 'nergens € 4');
    await bij(a, maak(500));
    t.gelijk(zie(), [1200, 300, 'ah', 1300, 100], 'nieuwe prijzen veranderen niets');
  });

  test('T58', 'Aankoop van € 4,30 terwijl de verbinding wegvalt, koken op het andere apparaat: alles telt één keer', async function (t) {
    const p = await paar();
    const l = levering([['jumbo', 'Penne', 500, 280], ['jumbo', 'Passata', 400, 150], ['ah', 'Penne', 500, 380], ['ah', 'Passata', 400, 250]]);
    await doe(p.laptop, invullen.basisproducten(p.laptop.blad.stand, ['Knoflook', 'Olijfolie', 'Uien'].map(function (n) { return { naam: n, aanwezig: true }; })));
    await bewaar(p.laptop, plan({ 'ma-diner': kook('penne-tomaat', { eters: 1 }), 'di-lunch': rest('ma-diner', { eters: 1 }) }), l);
    await sync(p.laptop, p.telefoon);
    const k = A.kassa(p.laptop.blad.stand, WEEK, VANDAAG, l);
    t.gelijk(k.regels.map(function (r) { return r.regel.cent; }).reduce(function (n, c) { return n + c; }, 0), 430);
    p.google.stoor({ als: /POST sheets:batchUpdate/, moment: 'na', netwerk: true }); // de rijen komen aan, het antwoord niet
    await doe(p.laptop, A.koop(p.laptop.blad.stand, k, alles(k), VANDAAG));
    await sync(p.laptop);
    await sync(p.laptop, p.telefoon);
    const zie = function (x) { return [A.betaald(x.blad.stand, WEEK).cent, inHuis(x.blad.stand, 'Penne'), keuken.levend(x.blad.stand, 'aankoop').length, keuken.levend(x.blad.stand, 'ronde').length]; };
    t.gelijk([zie(p.laptop), zie(p.telefoon)], [[430, 500, 2, 1], [430, 500, 2, 1]]);

    // Ook tegelijk bevestigen op beide apparaten geeft één aankoop en één bereiding.
    await doe(p.telefoon, A.kook(p.telefoon.blad.stand, A.kookvoorstel(p.telefoon.blad.stand, WEEK, 'ma-diner', VANDAAG), {}, VANDAAG));
    await doe(p.laptop, A.kook(p.laptop.blad.stand, A.kookvoorstel(p.laptop.blad.stand, WEEK, 'ma-diner', VANDAAG), {}, VANDAAG));
    await doe(p.telefoon, A.eetRestje(p.telefoon.blad.stand, WEEK, 'di-lunch', '2026-12-29'));
    await doe(p.laptop, A.eetRestje(p.laptop.blad.stand, WEEK, 'di-lunch', '2026-12-29'));
    await sync(p.telefoon, p.laptop, p.telefoon);
    [p.laptop, p.telefoon].forEach(function (x) {
      const h = historie.week(x.blad.stand, WEEK);
      t.gelijk([inHuis(x.blad.stand, 'Penne'), h.bereidingen.length, h.gegeten.length, h.porties.gegeten, h.betaaldCent, x.blad.meldingen.verschillen || 0], [300, 1, 1, 2, 430, 0], x.naam);
    });
    const duur = levering([['jumbo', 'Penne', 500, 999], ['jumbo', 'Passata', 400, 999]]);
    await bij(p.laptop, duur);
    t.gelijk(historie.week(p.laptop.blad.stand, WEEK).betaaldCent, 430, 'een nieuwe prijs verandert het verleden niet');
  });
})();
