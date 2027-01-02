/*
  T41 en T42, het rekenwerk: de koelkast door de week heen. Verzonnen voorraad en prijzen.
  Kijken, terugspoelen en een voorstel bekijken mogen nooit iets bewaren.
*/
(function () {
  'use strict';
  const { soorten, ids, datum } = FE.kern;
  const { weekmenu, keuken, invullen, administratie: A, weekdemo, tijdlijn } = FE.gegevens;
  const { week: W } = FE.plan;
  const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
  const WEEK = MAANDAG;          // 28 december 2026 t/m 3 januari 2027
  const DINSDAG = '2026-12-29';
  const L = weekdemo.levering();
  const ing = soorten.ingredientId;

  function kook(naam, extra) {
    const r = FE.gegevens.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; });
    return Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } }, extra);
  }
  function rest(van, extra) { return Object.assign({}, W.LEEG, { wat: 'rest', van: van }, extra); }
  function doe(a, lijst) { return lijst.length ? a.blad.voerUit(lijst) : Promise.resolve(); }
  function alleen() { return maakApparaat(maakTestGoogle(), 'laptop', { klok: maakKlok() }); }
  async function leg(a, naam, aantal, eenheid, plaats, tot, dag) { await doe(a, invullen.voorraad(a.blad.stand, { naam: naam, hoeveelheid: { aantal: aantal, eenheid: eenheid }, plaats: plaats || 'koelkast', gebruikVoor: tot || null }, null, dag || WEEK)); }
  async function plan(a, momenten, extra) { await doe(a, weekmenu.bewaar(a.blad.stand, Object.assign({ week: WEEK, eters: 1, kookzin: null, momenten: momenten }, extra), null, WEEK, L)); }
  /** Dezelfde basis als het scherm gebruikt, zie js/schermen/voorstel.js. */
  function basis(a, vandaag, week) {
    const stand = a.blad.stand;
    const w = week || WEEK;
    return { stand: stand, week: w, vandaag: vandaag || WEEK, plan: weekmenu.lees(stand, w), ctx: weekmenu.context(stand, w, vandaag || WEEK, L), uitkomst: FE.reken.bereken(keuken.invoer(stand, w, vandaag || WEEK, L)) };
  }
  function lijn(a, vandaag, week) { return tijdlijn.maak(basis(a, vandaag, week)); }
  /** Zoveel ligt er op dat moment van dit ingrediënt, oud en nieuw samen. */
  function er(a, t, id, naam) {
    const s = t.stand(id);
    const eigen = keuken.partijen(a.blad.stand, keuken.ingredienten(a.blad.stand)).filter(function (p) { return p.ingredientId === ing(naam); }).reduce(function (n, p) { return n + (s.aantallen.get(p.id) || 0); }, 0);
    return Math.round((eigen + s.nieuw.filter(function (p) { return p.ingredientId === ing(naam); }).reduce(function (n, p) { return n + p.aantal; }, 0)) * 100) / 100;
  }
  function bakjes(t, id) { return t.stand(id).bakjes.map(function (b) { return [b.naam, b.koelkast, b.vriezer]; }); }
  function foto(a) { return JSON.stringify([a.blad.wachtend, Array.from(a.blad.stand.records.values()).map(function (r) { return [r.recordId, r.velden]; })]); }
  async function kookEcht(a, plek, dag, f) { const v = A.kookvoorstel(a.blad.stand, WEEK, plek, dag); await doe(a, A.kook(a.blad.stand, v, f || {}, dag)); }

  test('T41', '1 liter melk, twee keer 200 ml: je verwacht 600 ml, ook na twee keer terugspoelen. Er ligt echt nog 1 liter', async function (t) {
    const a = await alleen();
    await leg(a, 'Halfvolle melk', 1, 'l');
    await plan(a, { 'ma-ontbijt': kook('havermout-appel'), 'di-ontbijt': kook('havermout-appel') });
    const voor = foto(a);
    const l = lijn(a);
    const melk = function (id) { return er(a, l, id, 'Halfvolle melk'); };
    const heen = l.momenten.map(function (m) { return melk(m.id); });
    t.gelijk([melk(null), melk('ma-boodschappen'), melk('ma-ontbijt'), melk('ma-lunch'), melk('di-ontbijt'), melk('di-lunch'), melk('eind')], [1000, 1000, 1000, 800, 800, 600, 600], 'vóór het ontbijt staat er nog wat je gaat gebruiken');
    for (let n = 0; n < 2; n++) t.gelijk(l.momenten.slice().reverse().map(function (m) { return melk(m.id); }).reverse(), heen, 'terugspoelen geeft hetzelfde');
    t.gelijk(melk(null), 1000, 'nu ligt er nog 1 liter');
    t.gelijk([l.stand(null).soort, l.stand('di-lunch').soort, foto(a)], ['nu', 'verwacht', voor], 'kijken bewaart niets');
    const r = l.rekening(ing('Halfvolle melk'), 'eind');
    t.gelijk([r.rijen.map(function (x) { return [x.soort, x.aantal, x.bevestigd, x.na]; }), r.eind], [[['begin', 1000, true, 1000], ['eraf', -200, false, 800], ['eraf', -200, false, 600]], 600]);
  });

  test('T41', 'Het eerste ontbijt bevestigd: dat vervangt de verwachting en gaat er niet nog een keer af', async function (t) {
    const a = await alleen();
    await leg(a, 'Halfvolle melk', 1, 'l');
    await plan(a, { 'ma-ontbijt': kook('havermout-appel'), 'di-ontbijt': kook('havermout-appel') });
    await kookEcht(a, 'ma-ontbijt', WEEK);
    const l = lijn(a);
    const melk = function (id) { return er(a, l, id, 'Halfvolle melk'); };
    t.gelijk([melk(null), melk('ma-lunch'), melk('di-ontbijt'), melk('di-lunch'), melk('eind')], [800, 800, 800, 600, 600]);
    t.gelijk([l.stand('ma-ontbijt').soort, melk('ma-ontbijt'), l.nu.id], ['historie', 1000, 'ma-lunch'], 'terugkijken naar vanochtend: toen was er nog 1 liter');
    t.gelijk(l.rekening(ing('Halfvolle melk'), 'eind').rijen.map(function (x) { return [x.naam, x.aantal, x.bevestigd, x.na]; }), [['Geteld', 1000, true, 1000], ['Havermout met appel', -200, true, 800], ['Havermout met appel', -200, false, 600]]);
    t.gelijk(l.verwacht.filter(function (e) { return e.plek === 'ma-ontbijt'; }).length, 0, 'geen voorspelling meer voor een bevestigde maaltijd');
    // Draai je het terug, dan is het weer een verwachting.
    await doe(a, A.terug(a.blad.stand, [a.blad.stand.records.get(soorten.bereidingId(WEEK, 'ma-ontbijt'))]));
    t.gelijk([er(a, lijn(a), null, 'Halfvolle melk'), er(a, lijn(a), 'eind', 'Halfvolle melk')], [1000, 600]);
  });

  test('T41', 'Boodschappen verschijnen op je boodschappendag, eieren gaan er per stuk af en er is nooit minder dan niets', async function (t) {
    const a = await alleen();
    await leg(a, 'Eieren', 3, 'stuks');
    await leg(a, 'Penne', 200, 'g', 'voorraadkast');
    await plan(a, { 'di-ontbijt': kook('brood-ei'), 'wo-diner': kook('penne-tomaat', { eters: 3 }), 'do-ontbijt': kook('brood-ei') });
    await doe(a, invullen.boodschappendag(a.blad.stand, WEEK, DINSDAG));
    const l = lijn(a);
    t.gelijk(['ma-diner', 'di-boodschappen', 'di-ontbijt', 'di-lunch', 'do-lunch'].map(function (id) { return er(a, l, id, 'Eieren'); }), [3, 3, 3, 2, 1]);
    const nodig = basis(a).uitkomst.behoefte.find(function (r) { return r.ingredientId === ing('Penne'); }).nodig;
    const koop = basis(a).uitkomst.manden.vrij.regels.find(function (r) { return r.ingredientId === ing('Penne'); });
    t.gelijk(['ma-diner', 'di-boodschappen', 'wo-diner', 'do-ontbijt'].map(function (id) { return er(a, l, id, 'Penne'); }), [200, 200 + koop.aantal * koop.inhoud.aantal, 200 + koop.aantal * koop.inhoud.aantal, 200 + koop.aantal * koop.inhoud.aantal - nodig]);
    t.gelijk(er(a, l, 'eind', 'Penne'), basis(a).uitkomst.manden.vrij.resten.find(function (r) { return r.ingredientId === ing('Penne'); }).totaal, 'het einde van de week klopt met je kassabon');
    l.momenten.forEach(function (m) { const s = l.stand(m.id); t.waar(Array.from(s.aantallen.values()).concat(s.nieuw.map(function (p) { return p.aantal; })).every(function (n) { return n >= 0; }), 'nooit onder nul bij ' + m.id); });
    t.gelijk(l.stand('eind').tekorten, []);
    // Doe je pas boodschappen na de maaltijd, dan zie je een tekort.
    await doe(a, invullen.boodschappendag(a.blad.stand, WEEK, '2026-12-31'));
    const laat = lijn(a).stand('do-boodschappen');
    t.waar(laat.tekorten.some(function (x) { return x.ingredientId === ing('Penne') && x.aantal === nodig - 200 && x.gebeurtenis.plek === 'wo-diner'; }), 'tekort: ' + JSON.stringify(laat.tekorten));
    t.waar(lijn(a).rekening(ing('Penne'), 'do-boodschappen').rijen.some(function (x) { return x.soort === 'tekort' && x.na === 0; }));
  });

  test('T41', 'Terugkijken: alleen wat je wist. Zonder telling van toen staat er geen verzonnen stand', async function (t) {
    const a = await alleen();
    const l0 = lijn(a, '2026-12-31');
    t.gelijk([l0.stand('ma-diner').soort, l0.stand(null).soort], ['geen', 'nu'], 'een lege administratie heeft geen verleden');
    await leg(a, 'Halfvolle melk', 1, 'l', 'koelkast', null, WEEK);
    await plan(a, { 'ma-ontbijt': kook('havermout-appel'), 'di-ontbijt': kook('havermout-appel') });
    await kookEcht(a, 'ma-ontbijt', WEEK);
    await leg(a, 'Halfvolle yoghurt', 500, 'g', 'koelkast', null, '2026-12-30'); // pas woensdag geteld
    const l = lijn(a, '2026-12-31');
    t.gelijk(['ma-ontbijt', 'ma-lunch', 'di-lunch', 'wo-lunch'].map(function (id) { return er(a, l, id, 'Halfvolle melk'); }), [1000, 800, 800, 800], 'dinsdag bevestigde je niets, dus ging er niets af');
    t.gelijk([l.stand('di-lunch').onbekend, l.stand('wo-lunch').onbekend, l.rekening(ing('Halfvolle yoghurt'), 'di-lunch').onbekend], [[ing('Halfvolle yoghurt')], [], true]);
    t.gelijk([lijn(a, WEEK, datum.verschuif(WEEK, -7)).stand('wo-diner').soort], ['geen'], 'de week voor je eerste telling');
    // Opnieuw geteld op donderdag: van daarvoor weten we alleen dat er geteld is.
    const melk = Array.from(a.blad.stand.records.values()).find(function (r) { return r.recordType === 'voorraadpartij' && r.velden.ingredientId === ing('Halfvolle melk'); });
    await doe(a, A.tel(a.blad.stand, melk, { aantal: 300, eenheid: 'ml' }, '2026-12-31'));
    const na = lijn(a, '2026-12-31');
    t.gelijk([er(a, na, null, 'Halfvolle melk'), na.stand('ma-lunch').onbekend.indexOf(ing('Halfvolle melk')) !== -1], [300, true]);
    t.gelijk([na.rekening(ing('Halfvolle melk'), null).eind, na.rekening(ing('Halfvolle melk'), null).rijen.map(function (x) { return [x.soort, x.aantal]; })], [300, [['begin', 300]]], 'het ontbijt van maandag zat al in die telling');
  });

  test('T41', 'De rekenkern zelf: meer nodig dan er ligt geeft nul en een tekort, nooit een negatief getal', function (t) {
    const maak = function (ligt) {
      return FE.plan.tijdlijn.maak({
        week: WEEK, vandaag: WEEK, bevestigd: [],
        partijen: [{ id: 'p1', ingredientId: 'i1', aantal: ligt, begin: ligt, sinds: WEEK, gekocht: null, verwerkt: [] }],
        verwacht: [{ id: 'e1', soort: 'koken', datum: WEEK, stap: 'diner', naam: 'Proef', eraf: [{ partijId: 'p1', ingredientId: 'i1', aantal: 300 }] }]
      });
    };
    const krap = maak(200).stand('eind');
    t.gelijk([krap.aantallen.get('p1'), krap.tekorten.map(function (x) { return x.aantal; })], [0, [100]]);
    t.gelijk([maak(300).stand('eind').aantallen.get('p1'), maak(300).stand('eind').tekorten.length], [0, 0]);
    t.gelijk([maak(null).stand('eind').aantallen.get('p1'), maak(null).stand('eind').tekorten.length], [null, 0], 'nooit geteld blijft onbekend');
  });

  test('T42', 'Je kookt voor vier en eet met twee: er komen bakjes bij. Het restje haalt alleen het bakje weg', async function (t) {
    const a = await alleen();
    await leg(a, 'Penne', 1000, 'g', 'voorraadkast');
    await plan(a, { 'ma-diner': kook('penne-tomaat', { eters: 2 }), 'di-lunch': rest('ma-diner', { eters: 2 }) }, { eters: 2 });
    const l = lijn(a);
    const naam = W.moment(weekmenu.lees(a.blad.stand, WEEK), 'ma-diner').recept.naam;
    t.gelijk([bakjes(l, 'ma-diner'), bakjes(l, 'di-ontbijt'), bakjes(l, 'di-lunch'), bakjes(l, 'di-diner')], [[], [[naam, 2, 0]], [[naam, 2, 0]], []]);
    t.gelijk(er(a, l, 'di-lunch', 'Penne'), er(a, l, 'di-diner', 'Penne'), 'bij het opeten van de rest gaat er geen penne meer af');
    // Echt gekookt: het bakje staat er nu echt, en de ingrediënten gaan maar één keer van je voorraad af.
    await kookEcht(a, 'ma-diner', WEEK);
    const na = lijn(a);
    t.gelijk([bakjes(na, null), bakjes(na, 'di-diner'), er(a, na, null, 'Penne'), er(a, na, 'eind', 'Penne')], [[[naam, 2, 0]], [], er(a, l, 'eind', 'Penne'), er(a, l, 'eind', 'Penne')]);
    await doe(a, A.eetRestje(a.blad.stand, WEEK, 'di-lunch', DINSDAG));
    t.gelijk([bakjes(lijn(a, DINSDAG), null), bakjes(lijn(a, DINSDAG), 'di-ontbijt'), bakjes(lijn(a, DINSDAG), 'eind')], [[], [[naam, 2, 0]], []]);
  });

  test('T42', 'Een portie ligt alleen in het vriesvak als jij dat zegt. Oudere versies van de app houden dat veld heel', async function (t) {
    const google = maakTestGoogle();
    const klok = maakKlok();
    const laptop = await maakApparaat(google, 'laptop', { account: ANNE, klok: klok });
    const telefoon = await maakApparaat(google, 'telefoon', { account: ANNE, klok: klok });
    await laptop.verbind();
    await laptop.verbinding.maak();
    await telefoon.verbind();
    await plan(laptop, { 'ma-diner': kook('chili-sin-carne', { eters: 1, extra: 3 }) });
    await kookEcht(laptop, 'ma-diner', WEEK);
    const id = soorten.bereidingId(WEEK, 'ma-diner');
    const naam = laptop.blad.stand.records.get(id).velden.naam;
    t.gelijk(bakjes(lijn(laptop), null), [[naam, 3, 0]], 'niets gaat vanzelf de vriezer in');
    await doe(laptop, A.bewaarPorties(laptop.blad.stand, id, { vriezer: 2 }));
    t.gelijk([bakjes(lijn(laptop), null), lijn(laptop, '2027-02-15', '2027-02-15').stand(null).bakjes.length], [[[naam, 1, 2]], 1], 'uit het vriesvak verdwijnt niets vanzelf');
    for (const x of [laptop, telefoon, laptop]) { await x.verbinding.planner.nu(); await x.rust(); }
    t.gelijk(bakjes(lijn(telefoon), null), [[naam, 1, 2]], 'de telefoon ziet hetzelfde');
    await doe(telefoon, A.bewaarPorties(telefoon.blad.stand, id, { op: true }));
    for (const x of [telefoon, laptop]) { await x.verbinding.planner.nu(); await x.rust(); }
    t.gelijk([bakjes(lijn(laptop), null), laptop.blad.stand.records.get(id).velden.porties === 4, laptop.blad.stand.verschillen.length], [[], true, 0], 'restjes weg, je administratie van het koken blijft staan');
    // Een bereiding van vóór fase 5 heeft deze velden niet. Die blijft geldig en telt als "in de koelkast".
    const oud = FE.kern.schema.TYPES.bereiding;
    t.gelijk([oud.verplicht.indexOf('vriezer'), oud.verplicht.indexOf('op'), oud.velden.vriezer(3), oud.velden.vriezer(-1), oud.velden.op('ja')], [-1, -1, true, false, false]);
  });

  test('T41', 'De avond ervoor klaargemaakt: de ingrediënten gaan er ’s avonds af en het bakje staat er tot je ontbijt', async function (t) {
    const a = await alleen();
    await leg(a, 'Halfvolle yoghurt', 1000, 'g');
    await plan(a, { 'wo-ontbijt': kook('overnight-oats', { vooraf: true }) });
    const l = lijn(a);
    const yoghurt = function (id) { return er(a, l, id, 'Halfvolle yoghurt'); };
    t.gelijk(['di-diner', 'wo-ontbijt', 'wo-lunch'].map(yoghurt), [1000, 850, 850]);
    t.gelijk(['di-diner', 'wo-ontbijt', 'wo-lunch'].map(function (id) { return l.stand(id).bakjes.length; }), [0, 1, 0]);
    await kookEcht(a, 'wo-ontbijt', DINSDAG);
    const na = lijn(a, DINSDAG);
    t.gelijk([na.stand(null).bakjes.length, na.stand('wo-ontbijt').bakjes.length, na.stand('wo-lunch').bakjes.length, er(a, na, 'eind', 'Halfvolle yoghurt')], [1, 1, 0, 850]);
  });

  test('T42', 'Een ander menu bekijken: andere koelkast op zondag, en niets bewaard', async function (t) {
    const a = await alleen();
    await leg(a, 'Wortels', 400, 'g', 'koelkast', '2027-01-03');
    await plan(a, { 'ma-diner': kook('penne-tomaat') });
    const b = basis(a);
    const ander = W.zet(b.plan, 'ma-diner', { recept: kook('kip-couscous').recept });
    const u = weekmenu.maakBon(b.stand, ander, WEEK, L).uitkomst;
    const nu = tijdlijn.maak(b);
    const straks = tijdlijn.maak(b, { plan: ander, uitkomst: u });
    const wat = function (l) { return ids.stabiel(l.stand('eind').nieuw.map(function (p) { return [p.ingredientId, p.aantal]; }).concat(Array.from(l.stand('eind').aantallen))); };
    t.waar(wat(nu) !== wat(straks), 'de verwachting is anders');
    // De week erna begint met wat er na deze week nog ligt.
    const later = datum.verschuif(WEEK, 7);
    await doe(a, weekmenu.bewaar(a.blad.stand, { week: later, eters: 1, kookzin: null, momenten: { 'ma-diner': kook('kip-couscous') } }, null, WEEK, L));
    await plan(a, { 'ma-diner': kook('spaghetti-bolognese') });
    const gebruikt = basis(a).uitkomst.toewijzingen.reduce(function (n, x) { return n + (x.ingredientId === ing('Wortels') ? x.aantal : 0); }, 0);
    t.gelijk([gebruikt > 0, er(a, lijn(a, WEEK, later), 'ma-boodschappen', 'Wortels')], [true, 400 - gebruikt]);
    await plan(a, { 'ma-diner': kook('penne-tomaat') });
    await doe(a, [invullen.weg(a.blad.stand.records.get(soorten.weekplanId(later)))]);
    const voor = foto(a);
    tijdlijn.maak(basis(a), { plan: ander, uitkomst: u }).momenten.forEach(function (m) { straks.stand(m.id); });
    t.gelijk([er(a, straks, null, 'Wortels'), foto(a), wat(tijdlijn.maak(basis(a)))], [400, voor, wat(nu)]);
  });
})();
