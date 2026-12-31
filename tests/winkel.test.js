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
    t.gelijk(A.kook(a.blad.stand, v, { porties: 5 }, '2026-12-29'), [], 'een venster dat nog openstond, verandert niets meer');
    a = await a.heropen();
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 200);
    t.gelijk(weekmenu.eetmomenten(a.blad.stand, WEEK), [], 'gekookt vraagt niets meer');
    await doe(a, A.eetRestje(a.blad.stand, WEEK, 'di-lunch', '2026-12-29'));
    t.gelijk([A.eetRestje(a.blad.stand, WEEK, 'di-lunch', '2026-12-29'), inHuis(a.blad.stand, 'Penne')], [[], 200], 'een restje haalt niets extra uit je voorraad');
    t.gelijk(A.eetRestje(a.blad.stand, WEEK, 'di-lunch', '2026-12-30'), [], 'ook een dag later niet nog eens');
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

  test('W11', 'Mijn weken telt gerechten, verschillende recepten en benutte producten. Wat je terugdraait of niet weet, telt niet stil mee', async function (t) {
    const a = await alleen();
    const zet = function (naam, n, eenheid, extra) { return doe(a, invullen.voorraad(a.blad.stand, Object.assign({ naam: naam, hoeveelheid: { aantal: n, eenheid: eenheid }, plaats: 'voorraadkast' }, extra), null, VANDAAG)); };
    await zet('Penne', 500, 'g', { eerstOp: true, gebruikVoor: '2027-01-02' });
    await zet('Rijst', 500, 'g', { eerstOp: true, gebruikVoor: '2027-01-02' }); // staat klaar, maar wordt niet gebruikt
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat'), 'wo-diner': kook('penne-tomaat'), 'do-diner': kook('chili-sin-carne') }));
    for (const id of ['ma-diner', 'wo-diner']) await doe(a, A.kook(a.blad.stand, A.kookvoorstel(a.blad.stand, WEEK, id, VANDAAG), {}, VANDAAG));
    const zie = function () { const w = historie.weken(a.blad.stand); const h = historie.samen(w); return [h.gekookt, h.recepten, h.benut, h.porties.gegeten, h.porties.bekend, h.porties.gemiddeldCent]; };
    t.gelijk(zie(), [2, 1, 1, 2, 0, null], 'twee keer hetzelfde recept, alleen de penne is benut en geen kosten verzonnen');
    const laatste = keuken.levend(a.blad.stand, 'bereiding').find(function (r) { return r.velden.moment === 'wo-diner'; }) || keuken.levend(a.blad.stand, 'bereiding')[1];
    await doe(a, A.terug(a.blad.stand, [laatste]));
    t.gelijk(zie(), [1, 1, 1, 1, 0, null], 'teruggedraaid koken telt niet mee');
    await doe(a, A.terug(a.blad.stand, keuken.levend(a.blad.stand, 'bereiding')));
    t.gelijk([historie.weken(a.blad.stand), historie.week(a.blad.stand, WEEK).benut], [[], []], 'niets gekookt is een lege historie, geen verzonnen week');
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
  // ---------- Tekst lezen ----------

  const { lezen, woorden, aanbiedingen: AB, overdracht: O } = FE.gegevens;
  const { grens } = FE.reken;
  const VOORBEELD = 'AH | Penne | 500 g | normaal €1,60 | 1+1 gratis\nJumbo | Paprika | 1 stuk | normaal €0,89 | 3 voor €2,00\nAH | Kikkererwten | 400 g | van €1,09 voor €0,79\nJumbo | Passata | 500 ml | €1,80 | 2e halve prijs';

  test('W03', 'Gewone tekst wordt voorraad: breuken, meervouden, verpakkingen en decimale komma’s. Onduidelijk blijft open', function (t) {
    const lees = function (s) { return lezen.voorraad(s).map(function (r) { return [r.naam, r.aantal, r.eenheid]; }); };
    const goed = [['Penne', 200, 'g'], ['Paprika', 2, 'stuks'], ['Courgette', 0.5, 'stuks'], ['Eieren', 3, 'stuks'], ['Tomatenblokjes', 400, 'g'], ['Halfvolle melk', 500, 'ml'], ['Uien', 2, 'stuks']];
    const tekst = '200 g penne, 2 paprika’s, halve courgette, 3 eieren, 1 blik tomatenblokjes van 400 g, 0,5 l melk, 2 uien';
    t.gelijk(lees(tekst), goed);
    t.gelijk(lees(tekst.replace(/, /g, '\n')), goed, 'met regeleinden');
    t.gelijk(lees('1½ paprika; 1 1/2 komkommer; anderhalve kilo aardappels; 2 x 500 g penne; 3 pakken melk van 1 liter; 2 uien en 3 eieren'),
      [['Paprika', 1.5, 'stuks'], ['Komkommer', 1.5, 'stuks'], ['Aardappelen', 1500, 'g'], ['Penne', 1000, 'g'], ['Halfvolle melk', 3000, 'ml'], ['Uien', 2, 'stuks'], ['Eieren', 3, 'stuks']]);
    const vaag = lezen.voorraad('blik mais, beetje kaas, rijst, tomatensaus, wc-papier');
    t.gelijk(vaag.map(function (r) { return r.aantal; }), [null, null, null, null, null], 'geen verzonnen aantallen');
    t.waar(vaag.every(function (r) { return !!r.uitleg; }));
    t.gelijk([vaag[3].ingredient, lezen.voorraad('pastasaus')[0].ingredient], [null, null], 'saus is geen tomaat of pasta');
    t.gelijk(woorden.vulAan('pap', []).map(function (i) { return i.naam; })[0], 'Paprika');
  });

  test('W04', 'De receptgegevens kloppen: eenheden om te rekenen, elk product gekoppeld en geen dubbele nummers', function (t) {
    const R = FE.gegevens.recepten.RECEPTEN;
    const I = FE.gegevens.ingredienten;
    const uniek = function (lijst, wat) { t.gelijk(new Set(lijst).size, lijst.length, wat); };
    uniek(R.map(function (r) { return r.id; }), 'recepten');
    uniek(I.LIJST.map(function (i) { return i.id; }), 'ingrediënten');
    uniek(L.artikelen.map(function (p) { return p.id; }), 'producten');
    const fouten = [];
    R.forEach(function (r) {
      FE.plan.recept.manieren(r).forEach(function (v) {
        FE.plan.recept.hoeveelheden(v, 2).forEach(function (h) {
          const i = I.PER_ID.get(h.ingredientId);
          if (!i) fouten.push(r.id + ': onbekend ' + h.ingredientId);
          else if (FE.reken.eenheden.naarBasis(h.hoeveelheid, i) == null) fouten.push(r.id + ': ' + i.naam + ' in ' + h.hoeveelheid.eenheid);
          else if (!L.artikelen.some(function (p) { return p.ingredientId === i.id && FE.reken.eenheden.naarBasis(p.inhoud, i) > 0; })) fouten.push(r.id + ': geen product voor ' + i.naam);
        });
      });
    });
    t.gelijk(fouten, []);
    t.gelijk(L.artikelen.filter(function (p) { return !I.PER_ID.has(p.ingredientId); }), [], 'elk product hoort bij een ingrediënt');
    t.gelijk(I.LIJST.filter(function (i) { return !I.afdelingVan(i.id); }).map(function (i) { return i.naam; }), []);
  });

  test('W05', 'Zonder lokale opslag blijft de app deze keer gewoon werken, met een export', async function (t) {
    const was = FE.opslag.db.tijdelijk;
    indexedDB.open = function () { throw new DOMException('geblokkeerd', 'SecurityError'); }; // zo doet een streng privévenster
    let o;
    try { o = await FE.opslag.open('fe-test-geheugen'); } finally { delete indexedDB.open; }
    t.gelijk(FE.opslag.db.tijdelijk, true, 'het scherm kan waarschuwen');
    await o.bewaarWerkruimte('lokaal', {});
    const blad = FE.opslag.maakWerkblad(o, 'fe-test-geheugen');
    await blad.kies('lokaal');
    await blad.voerUit(invullen.voorraad(blad.stand, { naam: 'Penne', hoeveelheid: { aantal: 500, eenheid: 'g' }, plaats: 'voorraadkast' }, null, VANDAAG));
    t.gelijk(inHuis(blad.stand, 'Penne'), 500);
    const tekst = JSON.stringify(await o.exporteer('lokaal'));
    const a = await alleen();
    t.waar(await a.opslag.voegKopieToe('lokaal', a.opslag.leesKopie(tekst)) > 0);
    await a.blad.vernieuw();
    t.gelijk(inHuis(a.blad.stand, 'Penne'), 500, 'de export werkt op een gewoon apparaat');
    FE.opslag.db.tijdelijk = was;
  });

  // ---------- Aanbiedingen ----------

  /** Zo gaan gelezen regels naar je prijzen: na controle, met winkel en periode. */
  function rijen(tekst, periode, bron) {
    return lezen.aanbiedingen(tekst, [], VANDAAG).map(function (r) { return Object.assign({}, r, { ingredientId: r.ingredient && r.ingredient.id, tijdelijk: !!r.regel, periode: periode, bron: bron || 'geplakt' }); });
  }
  const DEZE = { van: WEEK, tm: '2027-01-03' };
  /** Een nagebootste prijsbron. antwoord(pad) → { status, json, koppen, wacht, stuk } */
  function nep(antwoord) {
    const gevraagd = [];
    return { gevraagd: gevraagd, fetch: function (url, o) {
      const u = new URL(url);
      gevraagd.push(u.pathname.replace('/api/v1', '') + u.search);
      const a = antwoord(u.pathname.replace('/api/v1', ''), u.searchParams, o) || { json: { data: [], meta: {} } };
      if (a.stuk) return Promise.reject(new TypeError('Failed to fetch')); // zo ziet een blokkade door de browser eruit
      if (a.hangt) return new Promise(function (ok, nee) { o.signal.addEventListener('abort', function () { nee(new DOMException('afgebroken', 'AbortError')); }); });
      return Promise.resolve({ status: a.status || 200, ok: !a.status || a.status < 300, headers: { get: function (k) { return (a.koppen || {})[k] || null; } }, json: function () { return a.tekst != null ? Promise.reject(new SyntaxError('geen JSON')) : Promise.resolve(a.json); } });
    } };
  }
  const WINKELS = { json: { data: [{ id: 'albertheijn', name: 'Albert Heijn' }, { id: 'jumbo', name: 'Jumbo' }, { id: 'lidl', name: 'Lidl' }], meta: {} } };
  /** Dezelfde velden als de echte bron op 30 december 2026, met verzonnen producten en prijzen. */
  function deal(w, naam, extra) { return Object.assign({ retailer: w, retailerName: w, name: naam, brand: null, package: null, description: null, dealPriceCents: 99, regularPriceCents: 149, discountPercent: 34, dealLabel: null, quantityRequired: null, requiresVoucher: false, isOpOp: false, dayRestriction: null, validUntil: '2027-01-03T22:59:59.999Z', dealsUrl: 'https://www.koopwizer.com/aanbiedingen/' + w }, extra); }
  function pagina(deals, meta) { return { json: { data: deals, meta: Object.assign({ generatedAt: '2026-12-28T03:00:00Z', source: 'KoopWizer', attribution: 'Bron: KoopWizer', canonical: 'https://www.koopwizer.com/aanbiedingen/winkel?x=1', page: 1, total: deals.length, totalPages: 1 }, meta) } }; }
  async function cacheMet(antwoord, tijd) {
    const n = nep(antwoord);
    const a = await alleen();
    const klok = { t: Date.parse(tijd || '2026-12-28T09:00:00Z') };
    const nu = function () { return new Date(klok.t); };
    const maak = function () { return FE.prijzen.cache.maak({ opslag: a.opslag, nu: nu, bron: FE.prijzen.koopwizer.maak({ fetch: n.fetch, nu: nu, wachttijd: 40 }) }); };
    return { a: a, n: n, klok: klok, maak: maak, c: maak() };
  }

  test('T11', 'Eén prijsbron valt uit, de andere werkt door. De vier voorbeeldregels veranderen de echte uitkomst, ook offline', async function (t) {
    const x = await cacheMet(function (pad, q) {
      if (pad === '/retailers') return WINKELS;
      return q.get('retailer') === 'jumbo' ? { status: 503 } : pagina([deal('albertheijn', 'AH Penne 500 g')]);
    });
    await x.c.ververs();
    t.gelijk([x.c.status('ah').soort, x.c.status('ah').deals.length, x.c.status('jumbo').soort, x.c.status('jumbo').fout.code], ['online', 1, 'fout', 'storing']);
    const later = x.maak(); // app opnieuw geopend, zonder internet
    await later.open();
    t.gelijk(later.status('ah').deals.length, 1, 'bewaard op dit apparaat');
    x.klok.t += 30 * 3600000;
    t.gelijk([later.status('ah').soort, later.verouderd()], ['eerder', true]);
    x.klok.t = Date.parse('2027-01-05T09:00:00Z');
    t.gelijk([later.status('ah').deals.length, later.status('ah').afgelopen], [0, 1], 'een verlopen actie telt niet meer');

    // Nu de vier regels uit de opdracht, in je eigen week.
    const a = await alleen();
    const eigen = keuken.bron;
    await doe(a, invullen.eetmoment({ naam: 'Pasta', datum: VANDAAG, eters: 1 }));
    for (const v of [['Penne', 600, 'g'], ['Paprika', 3, 'stuks'], ['Kikkererwten', 400, 'g'], ['Passata', 800, 'g']]) await doe(a, invullen.behoefte(a.blad.stand, keuken.eetmomenten(a.blad.stand)[0], { naam: v[0], hoeveelheid: { aantal: v[1], eenheid: v[2] } }));
    const bon = function (dag) { const inv = keuken.invoer(a.blad.stand, WEEK, VANDAAG); if (dag) inv.keuze.datum = dag; return FE.reken.bereken(inv).manden.vrij; };
    t.gelijk([bon().volledig, bon().bekendCent], [false, 0], 'nog geen prijzen, dus geen totaal');
    const vier = rijen(VOORBEELD, DEZE);
    t.gelijk(vier.map(AB.mist), [[], [], [], []]);
    await doe(a, AB.bewaar(a.blad.stand, vier, VANDAAG));
    // 2 penne voor 1,60, 3 paprika voor 2,00, kikkererwten 0,79, 2 passata voor 1,80 + 0,90
    t.gelijk([bon().volledig, bon().cent], [true, 160 + 200 + 79 + 270]);
    t.gelijk(AB.bewaar(a.blad.stand, vier, VANDAAG), [], 'nog eens plakken maakt niets dubbel');
    t.gelijk(keuken.levend(a.blad.stand, 'winkelproduct').length, 4);
    const penne = keuken.levend(a.blad.stand, 'aanbieding').find(function (r) { return r.velden.naam === 'Penne'; });
    await doe(a, AB.schakel(a.blad.stand, penne, false));
    t.gelijk([bon().cent, AB.telling(a.blad.stand, 'ah', VANDAAG)], [320 + 200 + 79 + 270, { prijzen: 2, richtprijzen: 0, acties: 1, verlopen: 0, uit: 1 }], 'actie uitgezet');
    await doe(a, AB.schakel(a.blad.stand, keuken.levend(a.blad.stand, 'aanbieding').find(function (r) { return r.velden.naam === 'Penne'; }), true));
    t.gelijk(bon().cent, 709);
    const b = await a.heropen();
    t.gelijk(FE.reken.bereken(keuken.invoer(b.blad.stand, WEEK, VANDAAG)).manden.vrij.cent, 709, 'na opnieuw openen, zonder netwerk');
    t.gelijk(eigen, keuken.bron);
  });

  test('W06', 'De bon klopt met de datum: buiten de periode vervalt een geplakte actie, en een losse actieprijs ook', async function (t) {
    const a = await alleen();
    await doe(a, invullen.eetmoment({ naam: 'Pasta', datum: '2027-01-06', eters: 1 }));
    await doe(a, invullen.behoefte(a.blad.stand, keuken.eetmomenten(a.blad.stand)[0], { naam: 'Penne', hoeveelheid: { aantal: 600, eenheid: 'g' } }));
    await doe(a, AB.bewaar(a.blad.stand, rijen('AH | Penne | 500 g | normaal €1,60 | 1+1 gratis', DEZE), VANDAAG));
    const cent = function (dag) { const inv = keuken.invoer(a.blad.stand, '2027-01-04', VANDAAG); inv.keuze.datum = dag; const m = FE.reken.bereken(inv).manden.vrij; return [m.cent, m.bekendCent]; };
    t.gelijk([cent('2027-01-03')[0], cent('2027-01-04')[0]], [160, 320]);
    // "Penne nu 0,99" zonder gewone prijs: alleen geldig in de periode, en zonder verzonnen besparing
    const nu = rijen('Jumbo | Penne | 500 g | nu €0,49', DEZE).map(function (r) { return Object.assign(r, { tijdelijk: true }); });
    await doe(a, AB.bewaar(a.blad.stand, nu, VANDAAG));
    const inv = keuken.invoer(a.blad.stand, '2027-01-04', VANDAAG);
    inv.keuze.datum = '2027-01-03';
    const m = FE.reken.bereken(inv).manden.jumbo;
    t.gelijk([m.cent, m.regels[0].korting], [98, 0]);
    inv.keuze.datum = '2027-01-04';
    t.gelijk(FE.reken.bereken(inv).manden.jumbo.volledig, false, 'na de actie weten we de prijs niet meer');
  });

  test('T30', 'De browser blokkeert de prijsbron: je bewaarde prijzen, plakken, voorraad en planner blijven werken', async function (t) {
    const x = await cacheMet(function () { return { stuk: true }; });
    await x.c.ververs();
    t.gelijk(['ah', 'jumbo'].map(function (w) { return [x.c.status(w).soort, x.c.status(w).fout.code]; }), [['fout', 'geblokkeerd'], ['fout', 'geblokkeerd']]);
    const a = x.a;
    await doe(a, AB.bewaar(a.blad.stand, rijen(VOORBEELD, DEZE), VANDAAG));
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat') }));
    const ctx = weekmenu.context(a.blad.stand, WEEK, VANDAAG, L);
    const z = FE.plan.planner.maak(plan({ 'di-diner': Object.assign({}, W.LEEG, { wat: 'maken' }) }), ctx, weekmenu.standen(a.blad.stand, WEEK));
    FE.plan.zoeken.ineens(z.bereid());
    t.gelijk([keuken.levend(a.blad.stand, 'winkelproduct').length, z.kies(weekmenu.standen(a.blad.stand, WEEK)).status], [4, 'gevonden']);
    t.waar(x.n.gevraagd.every(function (p) { return !/budget|voorraad|profiel|penne/i.test(p); }), 'er ging niets over jou mee');
  });

  test('W07', 'De prijsbron met vaste antwoorden: pagina’s, dubbele regels, verlopen, lege pagina, 429 en een half antwoord', async function (t) {
    const veel = []; for (let i = 0; i < 50; i++) veel.push(deal('albertheijn', 'Product ' + i));
    let fase = 'goed';
    const x = await cacheMet(function (pad, q) {
      if (pad === '/retailers') return WINKELS;
      if (q.get('retailer') === 'jumbo') return pagina([]); // lege pagina
      if (fase === 'vol') return { status: 429, koppen: { 'Retry-After': '120' } };
      if (fase === 'half' && q.get('page') === '2') return { status: 500 };
      if (fase === 'tekst') return { tekst: '<html>' };
      if (fase === 'traag') return { hangt: true };
      return q.get('page') === '1' ? pagina(veel, { total: 54, totalPages: 2 }) : pagina([deal('albertheijn', 'Product 3'), deal('albertheijn', 'Oude actie', { validUntil: '2026-12-20' }), deal('albertheijn', '', {}), deal('albertheijn', 'Kipfilet', { validUntil: null })], { page: 2, total: 54, totalPages: 2 });
    });
    await x.c.ververs(true);
    let s = x.c.status('ah');
    t.gelijk([s.soort, s.deals.length, s.totaal, s.deels], ['online', 51, 54, false]);
    const los = FE.prijzen.koopwizer.maak({ nu: function () { return new Date(x.klok.t); }, fetch: async function () { return { ok: true, status: 200, headers: new Headers(), json: async function () { return { data: [deal('ah', 'Oude actie', { validUntil: '2026-12-20' }), deal('ah', 'Kipfilet', {}), deal('ah', 'Kipfilet', {}), {}], meta: {} }; } }; } });
    const z = await los.aanbiedingen('ah', 'ah');
    t.gelijk([z.deals.length, z.verlopen, z.dubbel, z.onleesbaar], [1, 1, 1, 1], 'verlopen, dubbel en onleesbaar worden geteld en niet bewaard');
    t.gelijk([x.c.status('jumbo').soort, x.c.status('jumbo').deals.length], ['online', 0], 'leeg is geen fout');
    t.gelijk(x.n.gevraagd.filter(function (p) { return /deals/.test(p); }).sort(), ['/deals?retailer=albertheijn&page=1&limit=50', '/deals?retailer=albertheijn&page=2&limit=50', '/deals?retailer=jumbo&page=1&limit=50']);
    t.gelijk([s.bronvermelding.naam, s.bronvermelding.link], ['KoopWizer', 'https://www.koopwizer.com/aanbiedingen/winkel'], 'link zonder extra gegevens');
    for (const f of [['half', null], ['vol', 'limiet'], ['tekst', 'antwoord'], ['traag', 'tijd']]) {
      fase = f[0];
      x.klok.t += 24 * 3600000;
      await x.c.ververs(true);
      s = x.c.status('ah');
      if (f[0] === 'half') t.gelijk([s.deels, s.deals.length, s.fout.code], [true, 50, 'storing'], 'een deel is ook iets waard');
      else t.gelijk([s.fout.code, s.deals.length > 0, s.soort], [f[1], true, 'eerder'], f[0]);
      if (f[0] === 'vol') {
        const n = x.n.gevraagd.length;
        await x.c.ververs(true);
        t.waar(x.n.gevraagd.slice(n).every(function (p) { return !/albert/.test(p); }), 'we wachten zoals gevraagd');
        x.klok.t += 100000;
        await x.c.ververs(true);
        t.waar(x.n.gevraagd.slice(n).every(function (p) { return !/albert/.test(p); }), 'na 100 van de 120 seconden nog steeds');
        x.klok.t += 21000;
      }
    }
    // Een opgehaalde aanbieding die niet compleet is, vraagt precies wat er ontbreekt.
    const r = AB.vanDeal({ winkel: 'ah', naam: 'AH Penne rigate', actieCent: 99, normaalCent: 149, van: null, tm: '2027-01-03', inhoud: null, samen: 1, duidelijk: false, regel: null }, [], VANDAAG);
    t.gelijk([r.ingredient.naam, r.mist], ['Penne', ['inhoud', 'voorwaarde']], 'huismerk ervoor, verder precies onze naam');
    const half = AB.vanDeal({ winkel: 'ah', naam: 'Barilla Penne integrale', actieCent: 99, normaalCent: 149, van: null, tm: '2027-01-03', inhoud: null, samen: 1, duidelijk: false, regel: null }, [], VANDAAG);
    t.gelijk([half.ingredient.naam, half.mist], ['Penne', ['koppeling', 'inhoud', 'voorwaarde']]);
    const twee = AB.vanDeal({ winkel: 'ah', naam: 'Penne', actieCent: 160, normaalCent: 320, samen: 2, duidelijk: true, van: null, tm: '2027-01-03', inhoud: '500 g', regel: { soort: 'gratis', betaal: 1, gratis: 1 } }, [], VANDAAG);
    t.gelijk([twee.prijs.cent, twee.regel, twee.mist], [160, { soort: 'gratis', betaal: 1, gratis: 1 }, []], 'de korting telt niet twee keer');
  });

  test('W13', 'Folderprijzen voor twee pakken samen, per kilo of zonder uitleg: nooit stil als prijs voor één pak', async function (t) {
    const lijst = [
      ['Kikkererwten', { package: '400 gram', dealPriceCents: 150, regularPriceCents: 198, dealLabel: '2 voor € 1,50', quantityRequired: '2' }],
      ['Rode linzen', { package: '250 gram', description: '2 verpakkingen à 250 gram. Actie geldt voor alle linzen', dealPriceCents: 250, regularPriceCents: 500 }],
      ['Hummus', { package: '200 gram', description: '2 bakjes à 200 gram', dealPriceCents: 299, regularPriceCents: 399 }],
      ['Passata', { package: '0.5 liter', dealLabel: '1+1 gratis', quantityRequired: '2', dealPriceCents: 139, regularPriceCents: 278 }],
      ['Wortels', { package: '1 kilo', description: 'Zak 1 kilo', dealPriceCents: 99, regularPriceCents: null, dealLabel: 'per stuk' }],
      ['Tomaten', { description: 'Los, per kilo', dealPriceCents: 199, regularPriceCents: 299, dealLabel: 'per stuk' }],
      ['Feta', { package: '150 gram', description: '4 personen, met olijven &amp; ui', dealPriceCents: 199, regularPriceCents: 249, requiresVoucher: true, isOpOp: true, dayRestriction: 'vrijdag' }],
      ['Penne', { package: '500 gram', description: '38 stuks', dealPriceCents: 119, regularPriceCents: null, validUntil: '2027-01-03T23:30:00Z' }]];
    const x = await cacheMet(function (pad, q) { return pad === '/retailers' ? WINKELS : pagina(q.get('retailer') === 'jumbo' ? lijst.map(function (l) { return deal('jumbo', l[0], l[1]); }) : []); });
    await x.c.ververs(true);
    const uit = new Map(x.c.status('jumbo').deals.map(function (d) { const r = AB.vanDeal(d, [], VANDAAG); return [d.naam, r]; }));
    const kort = function (n) { const r = uit.get(n); return [r.prijs && r.prijs.cent, r.prijs && r.prijs.per, r.regel, r.mist]; };
    t.gelijk(kort('Kikkererwten'), [99, 'verpakking', { soort: 'x-voor-y', stuks: 2, cent: 150 }, []], 'twee voor € 1,50, één pak € 0,99');
    t.gelijk(kort('Rode linzen'), [250, 'verpakking', { soort: 'x-voor-y', stuks: 2, cent: 250 }, ['voorwaarde']], 'de folder zegt het alleen in de tekst: controle nodig');
    t.gelijk(kort('Hummus'), [null, null, { soort: 'x-voor-y', stuks: 2, cent: 299 }, ['prijs', 'voorwaarde']], '€ 3,99 deelt niet precies door twee: we vragen de prijs per pak');
    t.gelijk(kort('Passata'), [139, 'verpakking', { soort: 'gratis', betaal: 1, gratis: 1 }, []]);
    t.gelijk(kort('Wortels'), [99, 'verpakking', null, []]);
    t.gelijk([uit.get('Wortels').inhoud, uit.get('Passata').inhoud.aantal], [{ aantal: 1000, eenheid: 'g' }, 500]);
    t.gelijk(kort('Tomaten'), [199, 'kg', null, ['inhoud']], 'per kilo blijft per kilo');
    t.gelijk(kort('Feta'), [249, 'verpakking', { soort: 'vaste-prijs', cent: 199 }, ['voorwaarde']], 'vier personen is geen vier pakken');
    t.gelijk([uit.get('Feta').kaart, uit.get('Feta').let], [true, 'Folder: 4 personen, met olijven & ui. Alleen geldig: vrijdag. Op is op.']);
    t.gelijk([kort('Penne'), uit.get('Penne').periode.tm], [[119, 'verpakking', null, ['voorwaarde']], '2027-01-04'], 'het tijdstip telt in Nederlandse tijd');
  });

  // ---------- De prijslijsten van Albert Heijn en Jumbo ----------

  const PZ = FE.gegevens.prijszoek;
  const PL = FE.prijzen.prijslijst;
  /** Eén product in de lijst, met verzonnen prijzen. */
  function pak(voor, inhoud, cent, extra) {
    const i = FE.gegevens.ingredienten.PER_ID.get(ing(voor));
    return Object.assign({ voor: voor, pagina: 'proef-' + voor.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + inhoud + '-1ZK', naam: 'Proef ' + voor + ' maat ' + inhoud, inhoud: inhoud, eenheid: i.eenheid, cent: cent, gezien: VANDAAG }, extra);
  }
  function lijst(producten, extra) { return Object.assign({ vorm: 1, winkel: 'jumbo', gemaakt: VANDAAG + 'T04:23:00.000Z', producten: producten }, extra); }
  /** De lijst van Jumbo, al gelezen. */
  function gelezen(producten, dag) { return PL.lees(lijst(producten), 'jumbo', dag || VANDAAG); }
  /** Hetzelfde voor Albert Heijn: elk pak krijgt een eigen nummer, en de dag is de maandag van de week. */
  function ah(voor, inhoud, cent, nummer, extra) { return pak(voor, inhoud, cent, Object.assign({ pagina: 'wi' + nummer, naam: 'AH ' + voor + ' maat ' + inhoud, gezien: DEZE.van }, extra)); }
  function ahLijst(producten, extra) { return lijst(producten, Object.assign({ winkel: 'ah' }, extra)); }
  function rijenVan(v) { return v.groepen.reduce(function (uit, g) { return uit.concat(g.rijen); }, []); }
  function oudVan(v) { return v.groepen.reduce(function (uit, g) { return uit.concat(g.oud); }, []); }
  function namen(l) { return l.producten.map(function (p) { return p.naam; }); }

  test('W12', 'Een prijslijst lezen: wat niet precies klopt valt weg, en een aanbieding telt alleen met een duidelijke regel en datum', function (t) {
    const goed = pak('Penne', 500, 65);
    t.gelijk(PL.lees(lijst([goed]), 'jumbo', VANDAAG), { winkel: 'jumbo', gemaakt: VANDAAG, tijd: new Date(lijst([]).gemaakt), producten: [{ winkel: 'jumbo', ingredientId: ing('Penne'), naam: 'Proef Penne maat 500', cent: 65, inhoud: { aantal: 500, eenheid: 'g' }, ongeveer: false, actie: null, op: false, gezien: VANDAAG, link: 'https://www.jumbo.com/producten/proef-penne-500-1ZK' }] });
    const naam = function (voor, inhoud, n) { return gelezen([pak(voor, inhoud, 99, { naam: n })]).producten[0].naam; };
    t.gelijk([naam('Penne', 500, 'Penne 500 g'), naam('Rijst', 1000, 'Witte Rijst 1 kg'), naam('Appels', 4, 'Elstar 4 Stuks'), naam('Belegen kaas', 185, 'Belegen ca. 185 g'), naam('Kikkererwten', 230, 'Kikkererwten 405 g'), naam('Appels', 11, 'Jonagold 1,5 kg'), naam('Groentebouillon', 24, 'Bouillon 3 x 8 Stuks'), naam('Penne', 500, 'Penne 400 g')],
      ['Penne', 'Witte Rijst', 'Elstar', 'Belegen', 'Kikkererwten (met vocht 405 g)', 'Jonagold 1,5 kg', 'Bouillon 3 x 8 Stuks', 'Penne 400 g'], 'de inhoud staat er één keer');
    const mis = [{ voor: 'Pennevogel' }, { cent: 0 }, { cent: 1.5 }, { cent: '65' }, { cent: -5 }, { cent: null }, { cent: 100001 }, { inhoud: 0 }, { inhoud: '500' }, { eenheid: 'kg' }, { naam: ' ' }, { naam: null }, { gezien: 'gisteren' }, { gezien: '2026-12-30' },
      { pagina: '../mandje' }, { pagina: 'penne?x=1' }, { pagina: 'https://kwaad.example/1ZK' }, { pagina: 'Penne "x"' }];
    mis.forEach(function (x) { t.gelijk(namen(gelezen([goed, pak('Rijst', 1000, 199, x)])), ['Proef Penne maat 500'], JSON.stringify(x)); });
    t.gelijk(namen(gelezen([goed, goed, null, 'x', 7])), ['Proef Penne maat 500'], 'dubbel telt één keer');
    [null, [], {}, 'x', lijst([]), lijst([goed], { vorm: 2 }), ahLijst([goed]), lijst([goed], { winkel: undefined }), lijst([goed], { gemaakt: 'x' }), lijst('x'), lijst([pak('Penne', 500, 0)])].forEach(function (x) { t.gelijk(PL.lees(x, 'jumbo', VANDAAG), null, JSON.stringify(x)); });
    const actie = function (tekst, extra, nuCent) { return gelezen([pak('Penne', 500, 139, Object.assign({ acties: [Object.assign({ tekst: tekst, van: VANDAAG, tm: '2027-01-03', online: false }, extra)] }, nuCent ? { nuCent: nuCent } : null))]).producten[0].actie; };
    t.gelijk(actie('2 voor 1,99'), { tekst: '2 voor 1,99', regel: { soort: 'x-voor-y', stuks: 2, cent: 199 }, van: VANDAAG, tm: '2027-01-03', online: false });
    t.gelijk(actie('voor 0,99', null, 99).regel, { soort: 'vaste-prijs', cent: 99 });
    t.gelijk(actie('25% korting', null, 104).regel, { soort: 'vaste-prijs', cent: 104 }, 'noemt de winkel zelf de prijs van nu, dan telt die');
    t.gelijk(actie('1+1 gratis', null, 70).regel.soort, 'gratis', 'de helft van de prijs geldt niet voor één pak');
    t.gelijk(['1+1 gratis', '2+1 gratis', '2e halve prijs', '25% korting'].map(function (x) { return actie(x).regel.soort; }), ['gratis', 'gratis', 'tweede-halve-prijs', 'percentage']);
    t.gelijk(actie('1+1 gratis', { online: true }).online, true);
    t.gelijk([actie('Combikorting'), actie('Bonuspunten'), actie('voor 1,99'), actie('1+1 gratis', { van: '2026-12-01', tm: '2026-12-27' }), actie('1+1 gratis', { van: null }), actie('1+1 gratis', { tm: '3 jan' })], [null, null, null, null, null, null], 'onduidelijk, duurder, voorbij of zonder datum');
    // Albert Heijn: het adres is een nummer, en een lijst van de ene winkel telt nooit voor de andere.
    const bij = PL.lees(ahLijst([ah('Penne', 500, 63, 62027, { naam: 'AH Penne 500 g' }), ah('Kikkererwten', 265, 89, 167873, { naam: 'AH Terra Kikkererwten 400 g' })]), 'ah', VANDAAG);
    t.gelijk(bij.producten.map(function (x) { return [x.winkel, x.naam, x.link, x.gezien]; }), [['ah', 'AH Penne', 'https://www.ah.nl/producten/product/wi62027', DEZE.van], ['ah', 'AH Terra Kikkererwten (met vocht 400 g)', 'https://www.ah.nl/producten/product/wi167873', DEZE.van]]);
    t.gelijk(['62027', 'wi62027/penne', 'wi', 'wix', 62027, 'proef-penne-500-1ZK'].map(function (x) { return PL.lees(ahLijst([ah('Penne', 500, 63, 1, { pagina: x })]), 'ah', VANDAAG); }), [null, null, null, null, null, null], 'geen ander adres');
    t.gelijk([PL.lees(ahLijst([ah('Penne', 500, 63, 1)]), 'jumbo', VANDAAG), PL.lees(lijst([goed]), 'ah', VANDAAG)], [null, null]);
    // De teksten die Albert Heijn zelf gebruikt.
    const bonus = function (tekst, nuCent) { const x = PL.lees(ahLijst([ah('Penne', 500, 200, 1, Object.assign({ acties: [{ tekst: tekst, van: DEZE.van, tm: DEZE.tm, online: false }] }, nuCent ? { nuCent: nuCent } : null))]), 'ah', VANDAAG).producten[0].actie; return x && x.regel; };
    t.gelijk(['1 + 1 gratis', '2 + 1 GRATIS + gratis (e)book', '2e gratis', '2e Halve Prijs', '2 VOOR 2.50', '3 voor 5.00', '2 STAPELEN VOOR 2.79'].map(function (x) { return bonus(x); }),
      [{ soort: 'gratis', betaal: 1, gratis: 1 }, { soort: 'gratis', betaal: 2, gratis: 1 }, { soort: 'gratis', betaal: 1, gratis: 1 }, { soort: 'tweede-halve-prijs' }, { soort: 'x-voor-y', stuks: 2, cent: 250 }, { soort: 'x-voor-y', stuks: 3, cent: 500 }, { soort: 'x-voor-y', stuks: 2, cent: 279 }]);
    t.gelijk([bonus('VOOR 1.49', 149), bonus('voor 1.49'), bonus('25% korting', 150), bonus('BONUS'), bonus('BONUS', 200)], [{ soort: 'vaste-prijs', cent: 149 }, { soort: 'vaste-prijs', cent: 149 }, { soort: 'vaste-prijs', cent: 150 }, null, null]);
  });

  test('W14', 'De prijslijsten ophalen: per winkel één gewoon verzoek zonder iets over jou. Lukt het niet, dan de vorige lijst met zijn eigen dag', async function (t) {
    const a = await alleen();
    const gevraagd = [];
    const geef = { ah: null, jumbo: null };
    const adres = { ah: PL.LIJSTEN.ah.adres, jumbo: PL.LIJSTEN.jumbo.adres };
    const p = PL.maak({ opslag: a.opslag, nu: function () { return new Date(VANDAAG + 'T09:00:00Z'); }, wachttijd: 40, fetch: function (url, o) { gevraagd.push([url, o]); return geef[url === adres.ah ? 'ah' : 'jumbo'](o); } });
    const json = function (x) { return function () { return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(x); } }); }; };
    const kapot = { weg: function () { return Promise.reject(new TypeError('Failed to fetch')); }, storing: function () { return Promise.resolve({ ok: false, status: 503 }); }, rommel: json({ iets: 'anders' }), half: function () { return Promise.resolve({ ok: true, json: function () { return Promise.reject(new SyntaxError('x')); } }); },
      traag: function (o) { return new Promise(function (ok, nee) { o.signal.addEventListener('abort', function () { nee(new DOMException('x', 'AbortError')); }); }); } };
    const kort = function (r) { return r.map(function (x) { return [x.winkel, x.lijst && namen(x.lijst)[0], x.lijst && x.lijst.producten[0].gezien, x.fout]; }); };
    const teksten = { weg: 'De prijslijst is niet te bereiken. Misschien ben je offline.', storing: 'De prijslijst is er nu niet.', rommel: 'De prijslijst is niet goed te lezen.', half: 'De prijslijst is niet goed te lezen.', traag: 'De prijslijst komt niet op tijd binnen.' };
    for (const k of Object.keys(kapot)) { geef.ah = geef.jumbo = kapot[k]; t.gelijk(kort(await p.haal()), [['ah', null, null, teksten[k]], ['jumbo', null, null, teksten[k]]], k); }
    // Bij de ene winkel mis, bij de andere goed.
    geef.jumbo = json(lijst([pak('Penne', 500, 65)]));
    const jumbo = ['jumbo', 'Proef Penne maat 500', VANDAAG];
    t.gelijk(kort(await p.haal()), [['ah', null, null, teksten.traag], jumbo.concat(null)]);
    geef.ah = json(lijst([pak('Penne', 500, 65)]));
    t.gelijk(kort(await p.haal())[0], ['ah', null, null, teksten.rommel], 'de lijst van Jumbo telt niet voor Albert Heijn');
    geef.ah = json(ahLijst([ah('Penne', 500, 63, 62027)]));
    const bij = ['ah', 'AH Penne maat 500', DEZE.van];
    t.gelijk(kort(await p.haal()), [bij.concat(null), jumbo.concat(null)]);
    for (const k of Object.keys(kapot)) { geef.ah = geef.jumbo = kapot[k]; t.gelijk(kort(await p.haal()), [bij.concat(teksten[k]), jumbo.concat(teksten[k])], 'na ' + k + ' zijn de vorige er nog'); }
    t.waar(gevraagd.every(function (v) { return (v[0] === adres.ah || v[0] === adres.jumbo) && v[1].method === 'GET' && v[1].credentials === 'omit' && v[1].referrerPolicy === 'no-referrer' && !v[1].body && !v[1].headers; }), 'altijd dezelfde twee adressen, zonder extra gegevens');
    t.gelijk([new URL(adres.ah).search, new URL(adres.jumbo).search, adres.ah === adres.jumbo], ['', '', false]);
  });

  test('W15', 'De prijzen van Jumbo overnemen: je eigen prijs blijft, alle maten gaan mee, en een week later klopt elk pak weer zonder iets dubbels', async function (t) {
    const a = await alleen();
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 2 }) }), levering([]));
    const bon = function () { return weekmenu.huidigeBon(a.blad.stand, WEEK, VANDAAG).uitkomst.manden; };
    t.gelijk([bon().vrij.cent, bon().vrij.ontbreekt.length > 2], [null, true], 'zonder prijzen geen bedrag, en nooit nul euro');
    const nodig = bon().vrij.ontbreekt.map(function (x) { return FE.gegevens.ingredienten.PER_ID.get(x.ingredientId).naam; });
    await doe(a, invullen.prijs(a.blad.stand, { ingredientId: ing('Knoflook'), winkel: 'jumbo', naam: 'Mijn knoflook', inhoud: { aantal: 50, eenheid: 'g' }, prijs: { cent: 45, per: 'verpakking', soort: 'normaal' }, actie: null, bron: 'zelf' }, undefined, VANDAAG));
    const van = function (plus, extra) { return gelezen(nodig.filter(function (n) { return n !== 'Penne'; }).map(function (n) { return pak(n, 1000, 100 + plus); }).concat([pak('Penne', 500, 65 + plus), pak('Penne', 1000, 120 + plus)]).concat(extra || [])); };
    const neem = async function (l, zonder) {
      const v = PZ.voorstel(a.blad.stand, [l], VANDAAG);
      const r = rijenVan(v).filter(function (x) { return !zonder || !zonder(x); });
      await doe(a, PZ.neemOver(a.blad.stand, r, oudVan(v), VANDAAG));
      return v;
    };
    const alle = function () { return keuken.levend(a.blad.stand, 'winkelproduct').map(function (r) { return r.velden; }); };
    let v = await neem(van(0));
    t.gelijk([v.groepen.length, v.groepen.filter(function (g) { return g.eigen.length; }).map(function (g) { return g.naam; })], [FE.gegevens.ingredienten.LIJST.length, ['Knoflook']], 'elk receptproduct één keer, met je eigen prijs apart');
    t.gelijk([bon().vrij.volledig, bon().jumbo.volledig, bon().jumbo.cent > 0, bon().ah.volledig, bon().ah.cent], [true, true, true, false, null], 'bij Jumbo een echt bedrag, bij Albert Heijn geen half bedrag');
    t.gelijk(alle().filter(function (p) { return p.ingredientId === ing('Penne'); }).map(function (p) { return [p.inhoud.aantal, p.prijs.cent, p.bron, p.gecontroleerd, p.productlink]; }).sort(function (x, y) { return x[0] - y[0]; }), [[500, 65, 'jumbo', VANDAAG, 'https://www.jumbo.com/producten/proef-penne-500-1ZK'], [1000, 120, 'jumbo', VANDAAG, 'https://www.jumbo.com/producten/proef-penne-1000-1ZK']], 'beide maten, met link en dag');
    t.gelijk(alle().filter(function (p) { return p.ingredientId === ing('Knoflook'); }).map(function (p) { return p.naam; }), ['Mijn knoflook']);
    const n = alle().length;
    v = PZ.voorstel(a.blad.stand, [van(0)], VANDAAG);
    t.gelijk([v.groepen.some(function (g) { return g.rijen.some(function (r) { return r.nieuw; }); }), PZ.peildag(a.blad.stand, 'jumbo')], [false, VANDAAG], 'nog eens ophalen: niets nieuws');
    t.gelijk(PZ.neemOver(a.blad.stand, rijenVan(v), [], VANDAAG), [], 'en niets te bewaren');
    // Een week later: alles 20 cent duurder, met een aanbieding op één pak.
    const druk = { acties: [{ tekst: '2 voor 1,50', van: VANDAAG, tm: '2027-01-03', online: false }] };
    const later = van(20);
    later.producten.find(function (p) { return p.link.indexOf('penne-500') !== -1; }).actie = gelezen([pak('Penne', 500, 85, druk)]).producten[0].actie;
    v = await neem(later);
    const g = v.groepen.find(function (x) { return x.naam === 'Penne'; });
    t.gelijk([g.rijen.map(function (r) { return [r.cent, r.was, r.nieuw]; }), g.oud.length], [[[85, 65, true], [140, 120, true]], 0]);
    t.gelijk([alle().length, alle().filter(function (p) { return p.bron === 'jumbo'; }).every(function (p) { return [85, 140, 120].indexOf(p.prijs.cent) !== -1; }), alle().filter(function (p) { return p.bron === 'zelf'; }).map(function (p) { return p.prijs.cent; })], [n, true, [45]], 'geen oude prijzen, niets dubbel, je eigen prijs onveranderd');
    const acties = function () { return keuken.levend(a.blad.stand, 'aanbieding').map(function (r) { return [r.velden.regel.cent, r.velden.status]; }); };
    t.gelijk(acties(), [[150, 'bevestigd']]);
    // Zet je de aanbieding uit, dan zet ophalen hem niet weer aan. Is hij voorbij, dan verdwijnt hij.
    await doe(a, AB.schakel(a.blad.stand, keuken.levend(a.blad.stand, 'aanbieding')[0], false));
    await neem(later);
    t.gelijk(acties(), [[150, 'uit']]);
    await neem(van(20));
    t.gelijk([acties(), alle().length], [[], n]);
    // Een pak uit de lijst verdwijnt en er komt een ander met dezelfde inhoud: het oude gaat weg.
    const ander = van(20);
    ander.producten = ander.producten.filter(function (p) { return p.link.indexOf('penne-500') === -1; }).concat(gelezen([pak('Penne', 500, 79, { pagina: 'nieuwe-penne-2ZK', naam: 'Nieuwe penne' })]).producten);
    await neem(ander);
    t.gelijk([alle().length, alle().filter(function (p) { return p.ingredientId === ing('Penne'); }).map(function (p) { return [p.naam, p.prijs.cent]; }).sort()], [n, [['Nieuwe penne', 79], ['Proef Penne maat 1000', 140]]]);
    // Hetzelfde pak op een ander adres blijft hetzelfde pak. Twee soorten met dezelfde inhoud staan er allebei in.
    const twee = van(20);
    const erin = gelezen([pak('Penne', 500, 81, { pagina: 'verhuisde-penne-3ZK', naam: 'Nieuwe penne' }), pak('Penne', 500, 95, { pagina: 'volkoren-penne-4ZK', naam: 'Volkoren penne', acties: [{ tekst: '1+1 gratis', van: VANDAAG, tm: '2027-01-03', online: true }] })]).producten;
    twee.producten = twee.producten.filter(function (p) { return p.link.indexOf('penne-500') === -1; }).concat(erin);
    await neem(twee);
    t.gelijk([alle().length, alle().filter(function (p) { return p.ingredientId === ing('Penne'); }).map(function (p) { return [p.naam, p.prijs.cent]; }).sort()], [n + 1, [['Nieuwe penne', 81], ['Proef Penne maat 1000', 140], ['Volkoren penne', 95]]]);
    t.gelijk(keuken.levend(a.blad.stand, 'aanbieding').map(function (r) { return [r.velden.naam, r.velden.alleenOnline]; }), [['Volkoren penne', true]], 'alleen online, dus niet in de winkel');
    t.waar(bon().jumbo.regels.every(function (r) { return !r.acties.length; }), 'een online aanbieding telt niet mee op de bon');
    await neem(ander);
    const b = await a.heropen();
    t.gelijk([keuken.levend(b.blad.stand, 'winkelproduct').length, PZ.peildag(b.blad.stand, 'jumbo')], [n, VANDAAG], 'na opnieuw openen');
  });

  test('W16', 'Overstappen van versie 4.1 of 4.2: oude prijzen van KoopWizer en richtprijzen maken plaats. Wat je zelf invulde en een lopende folderactie blijven', async function (t) {
    const a = await alleen();
    const oud = function (winkel, naam, cent, extra) {
      const i = FE.gegevens.ingredienten.PER_ID.get(ing(naam));
      return Object.assign({ winkel: winkel, naam: 'Oud ' + naam, ingredientId: i.id, inhoud: { aantal: 500, eenheid: i.eenheid }, prijs: { cent: cent, per: 'verpakking', soort: 'normaal' }, regel: null, tijdelijk: false, periode: null, bron: 'koopwizer', gezien: '2026-11-10',
        link: winkel === 'ah' ? 'https://www.ah.nl/producten/product/wi1/oud' : 'https://www.jumbo.com/producten/oud-' + naam.toLowerCase() + '-9ZK' }, extra);
    };
    const loopt = { regel: { soort: 'gratis', betaal: 1, gratis: 1 }, tijdelijk: true, periode: { van: VANDAAG, tm: '2027-01-03' } };
    await doe(a, AB.bewaar(a.blad.stand, [oud('jumbo', 'Penne', 50), oud('jumbo', 'Rijst', 90, { bron: 'schatting', link: 'https://www.jumbo.com/producten/proef-rijst-1000-1ZK' }), oud('jumbo', 'Feta', 200), oud('ah', 'Penne', 40, { link: 'https://www.ah.nl/producten/product/wi62027/ah-penne' }), oud('ah', 'Rijst', 80, { bron: 'schatting' }), oud('ah', 'Feta', 210, { bron: 'schatting', link: null }),
      oud('ah', 'Hummus', 150, loopt), oud('jumbo', 'Hummus', 160, loopt), oud('jumbo', 'Tofu', 170, { bron: 'jumbo', gezien: '2026-12-15' }), oud('jumbo', 'Couscous', 180, { bron: 'jumbo', gezien: '2026-12-13' })], VANDAAG, true));
    const zelf = function (winkel, naam, cent, bron) { return invullen.prijs(a.blad.stand, { ingredientId: ing(naam), winkel: winkel, naam: 'Mijn ' + naam, inhoud: { aantal: 400, eenheid: 'g' }, prijs: { cent: cent, per: 'verpakking', soort: 'normaal' }, actie: null, bron: bron }, undefined, VANDAAG); };
    await doe(a, zelf('ah', 'Magere kwark', 99, 'zelf'));
    await doe(a, zelf('ah', 'Tofu', 175, 'schatting')); // je eigen schatting is ook van jou
    const jumbo = gelezen([pak('Penne', 500, 65), pak('Rijst', 1000, 199), pak('Hummus', 200, 99)]);
    const bijAh = PL.lees(ahLijst([ah('Penne', 500, 63, 62027), ah('Rijst', 1000, 189, 3), ah('Hummus', 200, 128, 4), ah('Magere kwark', 1000, 159, 5), ah('Tofu', 500, 185, 6)]), 'ah', VANDAAG);
    const oudeNamen = function (l) { return l.map(function (r) { return r.velden.winkel + ' ' + r.velden.naam; }).sort(); };
    // Kwam alleen de lijst van Jumbo binnen, dan blijft alles van Albert Heijn staan.
    const half = PZ.voorstel(a.blad.stand, [jumbo], VANDAAG);
    t.gelijk([oudeNamen(half.rest), oudeNamen(oudVan(half))], [['jumbo Oud Couscous', 'jumbo Oud Feta'], ['jumbo Oud Penne']], 'een prijs van twee weken geleden mag nog');
    const v = PZ.voorstel(a.blad.stand, [bijAh, jumbo], VANDAAG);
    t.gelijk([oudeNamen(v.rest), oudeNamen(oudVan(v))], [['ah Oud Feta', 'jumbo Oud Couscous', 'jumbo Oud Feta'], ['ah Oud Rijst', 'jumbo Oud Penne']], 'de folderacties op hummus lopen nog');
    t.gelijk(v.groepen.filter(function (g) { return g.rijen.length || g.eigen.length; }).map(function (g) { return [g.naam, g.eigen, g.rijen.map(function (r) { return [r.winkel, r.was]; })]; }).sort(), [['Hummus', [], [['ah', null], ['jumbo', null]]], ['Magere kwark', ['ah'], []], ['Penne', [], [['ah', 40], ['jumbo', null]]], ['Rijst', [], [['ah', null], ['jumbo', 90]]], ['Tofu', ['ah'], []]], 'hetzelfde pak werken we bij, een ander pak vervangen we');
    await doe(a, PZ.neemOver(a.blad.stand, rijenVan(v), oudVan(v).concat(v.rest), VANDAAG));
    const nu = function (stand) { return keuken.levend(stand, 'winkelproduct').map(function (r) { const x = r.velden; return [x.winkel, x.naam, x.inhoud.aantal, x.prijs.cent, x.bron].join(' '); }).sort(); };
    const klopt = ['ah AH Hummus maat 200 200 128 ah', 'ah AH Penne maat 500 500 63 ah', 'ah AH Rijst maat 1000 1000 189 ah', 'ah Mijn Magere kwark 400 99 zelf', 'ah Mijn Tofu 400 175 schatting', 'ah Oud Hummus 500 150 koopwizer',
      'jumbo Oud Hummus 500 160 koopwizer', 'jumbo Oud Tofu 500 170 jumbo', 'jumbo Proef Hummus maat 200 200 99 jumbo', 'jumbo Proef Penne maat 500 500 65 jumbo', 'jumbo Proef Rijst maat 1000 1000 199 jumbo'];
    t.gelijk(nu(a.blad.stand), klopt);
    t.gelijk(keuken.levend(a.blad.stand, 'aanbieding').length, 2);
    const b = await a.heropen();
    t.gelijk(nu(b.blad.stand), klopt, 'na opnieuw openen');
  });

  test('W18', 'De prijs van jouw winkel: blijft staan voor precies dat pak, de andere pakken gaan gewoon mee, en jij kunt altijd terug naar de lijstprijs', async function (t) {
    const a = await alleen();
    const lijsten = function (extra) { return [PL.lees(ahLijst([ah('Penne', 500, 63, 1)]), 'ah', VANDAAG), gelezen([pak('Penne', 500, 65, extra), pak('Penne', 1000, 120)])]; };
    const neem = async function (l, filter) { const v = PZ.voorstel(a.blad.stand, l, VANDAAG); await doe(a, PZ.neemOver(a.blad.stand, rijenVan(v).filter(filter || function (r) { return !r.vast; }), oudVan(v), VANDAAG)); return v; };
    t.gelijk(PZ.nieuws(a.blad.stand, lijsten(), VANDAAG), { anders: 0, erbij: 3, winkels: ['ah', 'jumbo'] });
    await neem(lijsten());
    t.gelijk(PZ.nieuws(a.blad.stand, lijsten(), VANDAAG), { anders: 0, erbij: 0, winkels: [] }, 'alles is al bekend');
    const alle = function (stand) { return keuken.levend(stand, 'winkelproduct').map(function (r) { const x = r.velden; return [x.winkel, x.inhoud.aantal, x.prijs.cent, x.bron].join(' '); }).sort(); };
    const klein = function () { return keuken.levend(a.blad.stand, 'winkelproduct').find(function (r) { return r.velden.winkel === 'jumbo' && r.velden.inhoud.aantal === 500; }); };
    // Met de hand verbeterd, net als de knop Verbeter de prijs.
    const v0 = klein().velden;
    await doe(a, invullen.prijs(a.blad.stand, { ingredientId: v0.ingredientId, winkel: 'jumbo', naam: v0.naam, inhoud: v0.inhoud, prijs: { cent: 60, per: 'verpakking', soort: 'normaal' }, actie: null, bron: 'zelf' }, klein(), VANDAAG));
    const duurder = [lijsten()[0], gelezen([pak('Penne', 500, 69), pak('Penne', 1000, 130)])];
    t.gelijk(PZ.nieuws(a.blad.stand, duurder, VANDAAG), { anders: 1, erbij: 0, winkels: [] }, 'alleen het grote pak: bij het kleine telt jouw prijs');
    const g = PZ.voorstel(a.blad.stand, duurder, VANDAAG).groepen.find(function (x) { return x.naam === 'Penne'; });
    t.gelijk([g.eigen, g.rijen.map(function (r) { return [r.winkel, r.inhoud.aantal, r.cent, r.nieuw, r.was, r.vast && r.vast.cent, r.vast && r.vast.dag]; })], [[], [['ah', 500, 63, false, null, null, null], ['jumbo', 500, 69, false, null, 60, VANDAAG], ['jumbo', 1000, 130, true, 120, null, null]]]);
    t.gelijk(PZ.laagste(g, VANDAAG, {}).sleutel, g.rijen[1].sleutel, 'vergelijken gaat met jouw prijs van 60, niet met de lijstprijs van 69');
    t.gelijk(PZ.laagste({ rijen: [g.rijen[0], Object.assign({}, g.rijen[1], { vast: null })] }, VANDAAG, {}).winkel, 'ah');
    t.gelijk(PZ.laagste({ rijen: [g.rijen[0], Object.assign({}, g.rijen[1], { vast: { cent: 120, inhoud: { aantal: 1000, eenheid: 'g' } } })] }, VANDAAG, {}).winkel, 'jumbo', 'met de inhoud die jij invulde');
    await neem(duurder);
    t.gelijk(alle(a.blad.stand), ['ah 500 63 ah', 'jumbo 1000 130 jumbo', 'jumbo 500 60 zelf']);
    const b = await a.heropen();
    t.gelijk(alle(b.blad.stand), ['ah 500 63 ah', 'jumbo 1000 130 jumbo', 'jumbo 500 60 zelf'], 'na opnieuw openen');
    // Kies je toch de lijstprijs, dan vervangt die de jouwe en gaat hij daarna weer vanzelf mee.
    await neem(duurder, function () { return true; });
    t.gelijk(alle(a.blad.stand), ['ah 500 63 ah', 'jumbo 1000 130 jumbo', 'jumbo 500 69 jumbo'], 'niets dubbel');
    t.gelijk(PZ.nieuws(a.blad.stand, lijsten(), VANDAAG).anders, 2);
    // Wat je zag en oversloeg, is geen nieuws meer tot de prijs weer verandert.
    const gezien = new Set(PZ.overgeslagen(a.blad.stand, lijsten(), VANDAAG));
    t.gelijk([gezien.size, PZ.nieuws(a.blad.stand, lijsten(), VANDAAG, gezien).anders, PZ.nieuws(a.blad.stand, [lijsten()[0], gelezen([pak('Penne', 500, 66), pak('Penne', 1000, 120)])], VANDAAG, gezien).anders], [2, 0, 1]);
    // Alleen een andere aanbieding is ook nieuws.
    await neem(lijsten());
    t.gelijk(PZ.nieuws(a.blad.stand, lijsten({ acties: [{ tekst: '1+1 gratis', van: VANDAAG, tm: '2027-01-03', online: false }] }), VANDAAG), { anders: 1, erbij: 0, winkels: [] });
  });

  test('W19', 'Betaalde je iets anders dan de app dacht, dan onthoudt hij die prijs voor jouw winkel. Alleen als de prijs per pak zeker is', async function (t) {
    const a = await alleen();
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 6 }) }), levering([]));
    const nodig = weekmenu.huidigeBon(a.blad.stand, WEEK, VANDAAG).uitkomst.manden.vrij.ontbreekt.map(function (x) { return FE.gegevens.ingredienten.PER_ID.get(x.ingredientId).naam; });
    const lijstje = gelezen(nodig.map(function (n) { return pak(n, n === 'Penne' ? 250 : 1000, 100, n === 'Passata' ? { acties: [{ tekst: 'voor 0,80', van: VANDAAG, tm: '2027-01-03', online: false }], nuCent: 80 } : null); }));
    await doe(a, PZ.neemOver(a.blad.stand, rijenVan(PZ.voorstel(a.blad.stand, [lijstje], VANDAAG)), [], VANDAAG));
    await doe(a, weekmenu.werkBonnenBij(a.blad.stand, VANDAAG));
    const k = A.kassa(a.blad.stand, WEEK, VANDAAG);
    const van = function (naam) { return k.regels.find(function (r) { return r.regel.ingredientId === ing(naam); }); };
    const penne = van('Penne');
    t.waar(penne.aantal > 1, 'meer pakken penne');
    const n = penne.aantal;
    const prijs = function (r, aantal, cent, dag) { const x = A.winkelprijs(a.blad.stand, r, aantal, cent, dag || VANDAAG); return x && [x.winkel, x.cent, x.was]; };
    t.gelijk(prijs(penne, n, 110 * n), ['jumbo', 110, 100]);
    t.gelijk([prijs(penne, n, 100 * n), prijs(penne, n, 110 * n + 1), prijs(penne, n, 0), prijs(penne, 0, 100), prijs(penne, 1, 49), prijs(penne, 1, 201), prijs(penne, n, null)], [null, null, null, null, null, null, null], 'gelijk, niet te delen, niets of een tikfout');
    t.gelijk([prijs(penne, 1, 50), prijs(penne, 1, 200)], [['jumbo', 50, 100], ['jumbo', 200, 100]]);
    t.gelijk([prijs(van('Passata'), 1, 90), prijs(van('Passata'), 1, 90, '2027-01-04')], [null, ['jumbo', 90, 100]], 'zolang de aanbieding loopt weten we de gewone prijs niet');
    const ander = k.regels.filter(function (r) { return r !== penne && r !== van('Passata'); })[0];
    const kies = function (r, cent, onthoud) { return { regel: r, aantal: r.aantal, cent: cent, onthoud: onthoud }; };
    await doe(a, A.koop(a.blad.stand, k, [kies(penne, 110 * n, true), kies(ander, 115 * ander.aantal, false)], '2026-12-30'));
    const nu = function (stand, r) { const v = keuken.waarde(stand, r.regel.productId); return [v.prijs.cent, v.bron, v.gecontroleerd, !!v.productlink]; };
    t.gelijk([nu(a.blad.stand, penne), nu(a.blad.stand, ander)], [[110, 'winkel', '2026-12-30', true], [100, 'jumbo', VANDAAG, true]], 'alleen wat je wilde onthouden, met de dag van je aankoop');
    await doe(a, invullen.gewijzigd(a.blad.stand.records.get(ander.regel.productId), { prijs: { cent: 100, per: 'verpakking', soort: 'verkoop' } }));
    t.gelijk(prijs(ander, 1, 110), null, 'een actieprijs zegt niets over de gewone prijs');
    t.gelijk(A.betaald(a.blad.stand, WEEK).cent, 110 * n + 115 * ander.aantal, 'je uitgaven kloppen allebei');
    const v = PZ.voorstel(a.blad.stand, [lijstje], VANDAAG);
    t.gelijk(rijenVan(v).filter(function (r) { return r.vast; }).map(function (r) { return [r.vast.cent, r.nieuw]; }), [[110, false]], 'en die prijs blijft staan bij nieuwe prijzen');
  });

  test('W17', 'AH en Jumbo vergelijken: de bon rekent met beide winkels, Bonus telt alleen met kaart, en per product zie je de goedkoopste per kilo', async function (t) {
    const a = await alleen();
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 2 }) }), levering([]));
    const bon = function () { return weekmenu.huidigeBon(a.blad.stand, WEEK, VANDAAG).uitkomst.manden; };
    const nodig = bon().vrij.ontbreekt.map(function (x) { return FE.gegevens.ingredienten.PER_ID.get(x.ingredientId).naam; });
    const bonus = { acties: [{ tekst: '1 + 1 gratis', van: DEZE.van, tm: DEZE.tm, online: false }] };
    // Alles kost bij AH 90 en bij Jumbo 100 cent per pak, behalve penne: die is bij AH duurder.
    const maak = function (extra) {
      return [PL.lees(ahLijst(nodig.map(function (n, x) { return ah(n, 1000, n === 'Penne' ? 180 : 90, 10 + x, n === 'Penne' ? extra : null); })), 'ah', VANDAAG), gelezen(nodig.map(function (n) { return pak(n, 1000, 100); }))];
    };
    let v = PZ.voorstel(a.blad.stand, maak(bonus), VANDAAG);
    await doe(a, PZ.neemOver(a.blad.stand, rijenVan(v), oudVan(v), VANDAAG));
    const n = nodig.length;
    t.gelijk([bon().ah.cent, bon().jumbo.cent, bon().vrij.cent], [(n - 1) * 90 + 180, n * 100, (n - 1) * 90 + 100], 'drie echte bedragen, vrij kiezen is het goedkoopst');
    t.gelijk([PZ.peildag(a.blad.stand, 'ah'), PZ.peildag(a.blad.stand, 'jumbo')], [DEZE.van, VANDAAG], 'Albert Heijn telt per week');
    const actie = keuken.levend(a.blad.stand, 'aanbieding').map(function (r) { return r.velden; });
    t.gelijk(actie.map(function (x) { return [x.winkel, x.kaart, x.regel.soort]; }), [['ah', 'ahBonus', 'gratis']]);
    // Per kilo, met en zonder kaart.
    const penne = function () { return v.groepen.find(function (g) { return g.naam === 'Penne'; }); };
    const beste = function (g, dag, kaart) { const x = PZ.laagste(g, dag, { ahBonus: kaart }); return x && x.winkel; };
    t.gelijk([beste(penne(), VANDAAG, false), beste(penne(), VANDAAG, true), beste(penne(), FE.kern.datum.verschuif(DEZE.tm, 1), true)], ['jumbo', 'ah', 'jumbo'], 'zonder kaart of na afloop telt 1+1 gratis niet');
    t.gelijk(v.groepen.filter(function (g) { return beste(g, VANDAAG, false) === 'ah'; }).length, n - 1);
    const rij = penne().rijen[0];
    t.gelijk([PZ.metActie(rij, VANDAAG, { ahBonus: true }), PZ.metActie(rij, VANDAAG, {}), PZ.perMaat(180, rij.inhoud), PZ.perMaat(339, { aantal: 12, eenheid: 'stuks' })], [90, null, 180, 28.25]);
    const met = function (tekst, extra) { v = PZ.voorstel(a.blad.stand, maak({ acties: [Object.assign({ tekst: tekst, van: DEZE.van, tm: DEZE.tm, online: false }, extra)] }), VANDAAG); return PZ.metActie(penne().rijen[0], VANDAAG, { ahBonus: true }); };
    t.gelijk([met('2 + 1 gratis'), met('2e halve prijs'), met('3 voor 4.50'), met('50% korting'), met('voor 1.49'), met('1 + 1 gratis', { online: true }), met('1 + 1 gratis', { van: FE.kern.datum.verschuif(VANDAAG, 1) })], [120, 135, 150, 90, 149, null, null]);
    // Gelijk is gelijk, en bij één winkel valt er niets te vergelijken. Wat niet te koop is, telt niet.
    const los = function (x, y) { return PZ.voorstel(a.blad.stand, [PL.lees(ahLijst(x), 'ah', VANDAAG)].concat(y ? [gelezen(y)] : []), VANDAAG).groepen.find(function (g) { return g.naam === 'Penne'; }); };
    t.gelijk([PZ.laagste(los([ah('Penne', 500, 65, 1)], [pak('Penne', 1000, 130)]), VANDAAG, {}), PZ.laagste(los([ah('Penne', 500, 65, 1)]), VANDAAG, {}), beste(los([ah('Penne', 500, 65, 1)], [pak('Penne', 1000, 120), pak('Penne', 500, 99)]), VANDAAG), beste(los([ah('Penne', 500, 65, 1)], [pak('Penne', 1000, 100, { op: true }), pak('Penne', 500, 99)]), VANDAAG)],
      [{ winkel: null, sleutel: null }, null, 'jumbo', 'ah']);
    // Loopt één product achter, dan noemen we de oudste week.
    const eerder = FE.kern.datum.verschuif(DEZE.van, -7);
    v = PZ.voorstel(a.blad.stand, maak({ gezien: eerder }), VANDAAG);
    await doe(a, PZ.neemOver(a.blad.stand, rijenVan(v), oudVan(v), VANDAAG));
    t.gelijk([PZ.peildag(a.blad.stand, 'ah'), PZ.peildag(a.blad.stand, 'jumbo')], [eerder, VANDAAG]);
  });

  test('W08', 'Verversen laat je eigen verbeteringen staan', async function (t) {
    const a = await alleen();
    const online = function (cent) { return rijen('AH | Penne | 500 g | normaal €' + cent + ' | 1+1 gratis', DEZE, 'koopwizer'); };
    await doe(a, AB.bewaar(a.blad.stand, online('1,60'), VANDAAG, true));
    await doe(a, AB.bewaar(a.blad.stand, online('1,70'), VANDAAG, true));
    const prijs = function () { return keuken.levend(a.blad.stand, 'winkelproduct').map(function (r) { return r.velden.prijs.cent; }); };
    t.gelijk(prijs(), [170]);
    const r = keuken.levend(a.blad.stand, 'winkelproduct')[0];
    await doe(a, invullen.gewijzigd(r, { prijs: { cent: 155, per: 'verpakking', soort: 'normaal' }, bron: 'zelf' }));
    t.gelijk(AB.bewaar(a.blad.stand, online('1,80'), VANDAAG, true), []);
    t.gelijk(prijs(), [155]);
  });

  // ---------- Slimme voorraadcontrole ----------

  test('T36', 'Acht eieren nodig, dozen van zes: bij nul tot vier de vraag over twee eieren, bij drie tot vijf geen vraag', async function (t) {
    const l = levering([['ah', 'Eieren', 6, 250], ['jumbo', 'Eieren', 6, 260]]);
    const a = await alleen();
    await doe(a, invullen.eetmoment({ naam: 'Omelet', datum: VANDAAG, eters: 1 }));
    await doe(a, invullen.behoefte(a.blad.stand, keuken.eetmomenten(a.blad.stand)[0], { naam: 'Eieren', hoeveelheid: { aantal: 8, eenheid: 'stuks' } }));
    await doe(a, invullen.voorraad(a.blad.stand, { naam: 'Eieren', hoeveelheid: { aantal: 0, eenheid: 'stuks', schatting: { tot: 4 } }, plaats: 'koelkast' }, null, VANDAAG));
    const v = function () { return grens.vragen(keuken.invoer(a.blad.stand, WEEK, VANDAAG, l)); };
    const p = function () { return keuken.levend(a.blad.stand, 'voorraadpartij')[0]; };
    const zet = async function (min, tot) { await doe(a, A.tel(a.blad.stand, p(), Object.assign({ aantal: min, eenheid: 'stuks' }, tot === undefined ? null : { schatting: { tot: tot } }), VANDAAG)); };
    let u = v();
    t.gelijk(u.vragen.map(function (x) { return [x.naam, x.grens, x.cent, x.pakken]; }), [['Eieren', 2, 250, 1]]);
    t.gelijk([u.nu.manden.vrij.cent, u.aannameCent], [500, 250], 'plannen op de ondergrens, en dat kost hooguit € 2,50');
    t.gelijk([inHuis(a.blad.stand, 'Eieren'), v().vragen[0].sleutel], [0, u.vragen[0].sleutel], '“Later” verandert niets');
    t.gelijk([grens.antwoord(u.vragen[0], true), grens.antwoord(u.vragen[0], false)], [{ aantal: 2, schatting: { tot: 4 } }, { aantal: 0, schatting: { tot: 1 } }], 'smaller, geen verzonnen aantal');
    await zet(2, 4);
    t.gelijk([v().vragen, v().nu.manden.vrij.cent], [[], 250], 'na ja geen vraag meer');
    await zet(0, 1);
    t.gelijk([v().vragen, v().nu.manden.vrij.cent], [[], 500], 'na nee ook niet');
    await zet(3, 5);
    t.gelijk([v().vragen, v().nu.manden.vrij.cent], [[], 250], 'drie tot vijf');
    await zet(0, null);
    t.gelijk(v().vragen.map(function (x) { return [x.grens, x.tot]; }), [[2, null]], '“weet ik niet” vraagt eerst naar de laagste grens');
    await zet(2, null);
    t.gelijk(v().vragen.map(function (x) { return x.grens; }), [8], 'en daarna naar de volgende');
    // Een aanbieding kan de vraag overbodig maken: 1+1 gratis geeft altijd genoeg.
    await zet(0, 4);
    const gratis = levering([['ah', 'Eieren', 6, 250]], [{ winkel: 'ah', naam: 'Eieren', productIds: ['winkelproduct:ah-eieren-6stuks'], regel: { soort: 'gratis', betaal: 1, gratis: 1 } }]);
    const bonnen = grens.vragen(keuken.invoer(a.blad.stand, WEEK, VANDAAG, gratis)).vragen;
    t.waar(bonnen.every(function (x) { return x.cent === 0; }), 'geen voordeel meer te halen');
    // Wat voor een huisgenoot is weggelegd, telt niet mee. De grens schuift dus op.
    await doe(a, invullen.gewijzigd(p(), { gereserveerd: { aantal: 1, eenheid: 'stuks', voor: 'huisgenoot' } }));
    t.gelijk(v().vragen.map(function (x) { return x.grens; }), [3]);
  });

  // ---------- Plannen veranderen ----------

  test('T37', 'Diner afgezegd met een lunch eraan: € 12 blijft betaald, € 18 over, vaste diners blijven. Toepassen en terugdraaien', async function (t) {
    const a = await alleen();
    await doe(a, invullen.zet(a.blad.stand, 'weekbudget', FE.kern.schema.weekbudgetId(WEEK), { week: WEEK, budgetCent: 3000 }));
    await doe(a, invullen.basisproducten(a.blad.stand, [{ naam: 'Olijfolie', aanwezig: true }]));
    const oud = plan({ 'di-diner': kook('chili-sin-carne', { eters: 1 }), 'wo-lunch': rest('di-diner'), 'do-diner': kook('penne-tomaat', { vast: true }), 'vr-diner': kook('nasi-groente', { vast: true }), 'za-diner': kook('noedels-tofu') });
    await bewaar(a, oud);
    let k = A.kassa(a.blad.stand, WEEK, VANDAAG, L);
    const eerste = alles(k).filter(function (g) { return g.regel.regel.ingredientId === ing('Penne') || g.regel.regel.ingredientId === ing('Passata'); });
    eerste.forEach(function (g, i) { g.cent = i ? 0 : 1200; });
    await doe(a, A.koop(a.blad.stand, k, eerste, VANDAAG));
    await bij(a);
    const ctx = weekmenu.context(a.blad.stand, WEEK, VANDAAG, L);
    t.gelijk([ctx.weekbudget, ctx.betaald, ctx.budget], [3000, 1200, 1800]);
    const standen = weekmenu.standen(a.blad.stand, WEEK);
    const voor = JSON.stringify(weekmenu.lees(a.blad.stand, WEEK));
    const zoek = function (soort) { return FE.plan.zoeken.ineens(FE.plan.veranderd.zoek(weekmenu.lees(a.blad.stand, WEEK), [{ soort: 'elders', id: 'di-diner' }], ctx, standen, soort)); };
    const u = zoek('min');
    const m = function (p, id) { const x = W.moment(p, id); return [x.wat, x.recept && x.recept.id, x.vast]; };
    t.gelijk([u.status, u.open, u.extra, u.conflicten], ['gevonden', ['wo-lunch'], [], []]);
    t.gelijk([m(u.plan, 'di-diner'), m(u.plan, 'wo-lunch')[0], !!W.moment(u.plan, 'wo-lunch').recept, W.moment(u.plan, 'wo-lunch').vast], [['elders', null, false], 'maken', true, false]);
    ['do-diner', 'vr-diner', 'za-diner'].forEach(function (id) { t.gelijk(m(u.plan, id), m(oud, id), id); });
    const na = weekmenu.maakBon(a.blad.stand, u.plan, VANDAAG, L).bon;
    t.waar(na.volledig && na.cent <= 1800);
    t.gelijk([JSON.stringify(weekmenu.lees(a.blad.stand, WEEK)), A.betaald(a.blad.stand, WEEK).cent], [voor, 1200], 'kijken en annuleren verandert niets');
    t.gelijk(JSON.stringify(zoek('min').plan), JSON.stringify(u.plan), 'opnieuw geeft hetzelfde');
    await doe(a, weekmenu.bewaar(a.blad.stand, u.plan, null, VANDAAG, L));
    t.gelijk([m(weekmenu.lees(a.blad.stand, WEEK), 'di-diner')[0], weekmenu.bon(a.blad.stand, WEEK).cent, A.betaald(a.blad.stand, WEEK).cent, inHuis(a.blad.stand, 'Penne')], ['elders', na.cent, 1200, 500]);
    await doe(a, weekmenu.bewaar(a.blad.stand, JSON.parse(voor), null, VANDAAG, L));
    t.gelijk([JSON.stringify(weekmenu.lees(a.blad.stand, WEEK)), A.betaald(a.blad.stand, WEEK).cent], [voor, 1200], 'teruggedraaid');
    const alles2 = zoek('alles');
    ['do-diner', 'vr-diner'].forEach(function (id) { t.gelijk(m(alles2.plan, id), m(oud, id), 'vast blijft vast, ook bij alles opnieuw'); });
  });

  test('W09', 'Gasten, minder tijd en verplaatsen tegelijk. Een vast gerecht dat niet meer past geeft een melding', async function (t) {
    const a = await alleen();
    const oud = plan({ 'di-diner': kook('chili-sin-carne'), 'wo-lunch': rest('di-diner'), 'do-diner': kook('penne-tomaat', { vast: true }), 'vr-diner': kook('zalm-broccoli') });
    const ctx = weekmenu.context(a.blad.stand, WEEK, VANDAAG, L);
    const g = function (w) { return FE.plan.veranderd.gevolgen(oud, w, ctx); };
    t.gelijk(W.porties(g([{ soort: 'gasten', id: 'di-diner', eters: 3 }]).plan, 'di-diner'), 4, 'de gasten eten mee, het restje blijft');
    const kort = g([{ soort: 'tijd', id: 'do-diner', minuten: 5 }]);
    t.gelijk([kort.open, kort.conflicten.map(function (c) { return [c.id, c.los]; })], [[], [['do-diner', true]]]);
    t.gelijk(g([{ soort: 'los', id: 'do-diner' }, { soort: 'tijd', id: 'do-diner', minuten: 5 }]).open, ['do-diner'], 'losgemaakt mag het wel');
    const om = g([{ soort: 'verplaats', id: 'di-diner', naar: 'wo-diner' }]);
    t.gelijk([W.moment(om.plan, 'wo-diner').recept.id, W.moment(om.plan, 'di-diner').wat, om.open], ['recept:chili-sin-carne', 'over', ['wo-lunch']], 'de lunch kwam vóór het diner');
    const samen = g([{ soort: 'elders', id: 'di-diner' }, { soort: 'gasten', id: 'vr-diner', eters: 2 }]);
    t.gelijk([samen.open, W.moment(samen.plan, 'vr-diner').eters], [['wo-lunch'], 2]);
    const geweest = Object.assign({}, oud, { klaar: { 'di-diner': true } });
    t.gelijk(FE.plan.veranderd.gevolgen(geweest, [{ soort: 'elders', id: 'di-diner' }], ctx).conflicten.length, 1, 'gekookt is gekookt');
  });

  test('W10', 'Elk bruikbaar restant krijgt een gerecht met wat je er nog bij koopt', async function (t) {
    const a = await alleen();
    await doe(a, invullen.voorraad(a.blad.stand, { naam: 'Spinazie', hoeveelheid: { aantal: 600, eenheid: 'g' }, plaats: 'koelkast', gebruikVoor: '2027-01-06' }, null, VANDAAG));
    await doe(a, invullen.voorraad(a.blad.stand, { naam: 'Paprika', hoeveelheid: { aantal: 3, eenheid: 'stuks' }, plaats: 'koelkast' }, null, VANDAAG));
    const p = plan({ 'ma-diner': kook('groentecurry') });
    const ctx = weekmenu.context(a.blad.stand, WEEK, VANDAAG, L);
    const r = FE.plan.restgerecht.ideeen(p, ctx, weekmenu.maakBon(a.blad.stand, p, VANDAAG, L).uitkomst);
    const s = r.find(function (x) { return x.naam === 'Spinazie'; });
    t.waar(s && s.aantal > 0 && s.idee && s.idee.r.ingredienten.some(function (y) { return y.ingredientId === ing('Spinazie'); }) && s.idee.cent != null);
    t.gelijk([s.gebruikVoor, s.zelfKijken], ['2027-01-06', false]);
  });

  // ---------- Naar de winkel ----------

  const pasta = FE.gegevens.pasta;
  function uitPasta(gram) {
    const p = pasta.begin();
    p.penne = gram;
    const u = FE.reken.bereken(pasta.invoer(p));
    return { lijst: O.uitMand(u.manden.vrij), cent: u.manden.vrij.cent };
  }
  const SAMEN = 'Albert Heijn\n2 × Passata 200 g\nhttps://www.ah.nl/mijnlijst\n\nJumbo\n1 × Passata 200 g\n1 × Penne 500 g\nhttps://www.jumbo.com/lijstjes';

  test('T61', 'De pastaproef als winkellijst: bij 200 g penne vier pakken in twee winkels, bij 300 g verdwijnt alleen de penne', function (t) {
    const a = uitPasta(200);
    t.gelijk([a.cent, O.kopie(a.lijst, 'ah').split('\n'), O.kopie(a.lijst, 'jumbo').split('\n').sort()], [590, ['2 × Passata 200 g'], ['1 × Passata 200 g', '1 × Penne 500 g']]);
    const beide = O.kopieBeide(a.lijst);
    t.gelijk([beide.match(/^(Albert Heijn|Jumbo)$/gm), beide.match(/^\d+/gm).reduce(function (n, x) { return n + Number(x); }, 0)], [['Albert Heijn', 'Jumbo'], 4]);
    t.waar(!/https|€/.test(beide), 'de kopie heeft geen links of prijzen');
    const b = uitPasta(300);
    t.gelijk([b.cent, O.kopie(b.lijst, 'ah'), O.kopie(b.lijst, 'jumbo')], [430, '2 × Passata 200 g', '1 × Passata 200 g']);
  });

  test('T62', 'Alleen AH, alleen Jumbo, beide of niets. Deels gekocht, afgevinkt, zonder winkel en gewijzigd op de laptop', async function (t) {
    const p = await paar();
    const a = p.laptop;
    const stand = function (x) { return (x || a).blad.stand; };
    const los = async function (x, naam, winkel, aantal) {
      await doe(x, invullen.zet(x.blad.stand, 'boodschap', FE.kern.schema.nieuwId('boodschap'), { week: WEEK, naam: naam, hoeveelheid: aantal ? { aantal: aantal, eenheid: 'stuks' } : null, winkel: winkel, afgevinkt: false, notitie: 'geheime notitie' }));
    };
    t.gelijk([O.gevuld(O.open(stand(), WEEK)), O.kopieBeide(O.open(stand(), WEEK))], [[], ''], 'niets open');
    const l = levering([['ah', 'Penne', 100, 100], ['ah', 'Passata', 400, 120]]);
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 3 }) }), l);
    t.gelijk([O.gevuld(O.open(stand(), WEEK)), /3 × Penne 100 g/.test(O.kopie(O.open(stand(), WEEK), 'ah'))], [['ah'], true], 'alleen AH');
    const k = A.kassa(stand(), WEEK, VANDAAG, l);
    const penne = k.regels.find(function (r) { return r.regel.ingredientId === ing('Penne'); });
    await doe(a, A.koop(stand(), k, [{ regel: penne, aantal: 1, cent: 100 }], VANDAAG));
    await bij(a, l);
    t.waar(/2 × Penne 100 g/.test(O.kopie(O.open(stand(), WEEK), 'ah')), 'één van de drie gekocht: nog twee');
    const passata = weekmenu.winkellijsten(stand(), WEEK).ah.find(function (r) { return r.ingredientId === ing('Passata'); });
    await doe(a, weekmenu.zetVinkje(stand(), WEEK, passata, passata.aantal));
    let o = O.open(stand(), WEEK);
    t.gelijk([o.weggelaten.ah, /Passata/.test(O.kopie(o, 'ah')), /Passata/.test(O.kopie(O.open(stand(), WEEK, { metAfgevinkt: true }), 'ah'))], [1, false, true], 'schakelaar voor afgevinkt');
    await los(a, 'Zeep', 'jumbo', 2);
    await los(a, 'Batterijen', null, null);
    o = O.open(stand(), WEEK);
    t.gelijk([O.gevuld(o), O.kopie(o, 'jumbo'), o.zonderWinkel.map(function (r) { return r.velden.naam; }), /Batterijen/.test(O.berichtBeide(o))], [['ah', 'jumbo'], '2 × Zeep', ['Batterijen'], false], 'zonder winkel gaat niet stil mee');
    t.waar(!/geheime notitie|boodschap:|winkelproduct/.test(O.berichtBeide(o)));
    // Een andere week op de laptop geeft na synchronisatie dezelfde nieuwe tekst op de telefoon.
    await sync(a, p.telefoon);
    const oud = O.open(stand(p.telefoon), WEEK);
    t.gelijk(O.berichtBeide(oud), O.berichtBeide(o));
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 5 }) }), l);
    await sync(a, p.telefoon);
    const nieuw = O.open(stand(p.telefoon), WEEK);
    t.gelijk([O.berichtBeide(nieuw), oud.vinger === nieuw.vinger], [O.berichtBeide(O.open(stand(), WEEK)), false]);
    t.gelijk(O.verschil(oud, nieuw).filter(function (v) { return /Penne/.test(v.tekst); }).map(function (v) { return v.tekst; }), ['2 × Penne 100 g wordt 4 × Penne 100 g'], 'een oude selectie toont eerst het verschil');
    t.gelijk(nieuw.jumbo.length, 1, 'alleen de gewijzigde regels zijn anders');
  });

  test('T63', 'Een nagebootste directe koppeling: gelukt, fout, onbekend artikel, deel, time-out en dubbel tikken. Nooit dubbel toevoegen', async function (t) {
    const l = uitPasta(200).lijst;
    const maak = function (k, o) { return FE.prijzen.winkelkoppeling.maak(k, Object.assign({ wachttijd: 30 }, o)); };
    const goed = function (log) { return { bestemming: 'lijst', past: function () { return null; }, voegToe: function (rs) { log.push(rs.map(function (r) { return [r.naam, r.aantal]; })); return Promise.resolve({ overgenomen: rs.map(function (r) { return { sleutel: r.sleutel, aantal: r.aantal }; }) }); } }; };
    for (const wie of [['ah', 'jumbo'], ['ah'], ['jumbo'], []]) {
      const log = [];
      const ks = {};
      wie.forEach(function (w) { ks[w] = goed(log); });
      const x = maak(ks);
      t.gelijk(['ah', 'jumbo'].filter(x.heeft), wie);
      for (const w of ['ah', 'jumbo']) {
        const u = await x.zetOp(w, l[w]);
        t.gelijk([u.status, u.over.length], wie.indexOf(w) !== -1 ? ['klaar', 0] : ['geen', l[w].length], w);
        await x.zetOp(w, l[w]); // nog een keer
      }
      t.gelijk(log.length, wie.length, 'een tweede tik voegt niets toe');
    }
    // Eén winkel faalt, de andere niet.
    const log = [];
    let x = maak({ ah: { bestemming: 'lijst', past: function () { return null; }, voegToe: function () { return Promise.reject(new Error('storing')); } }, jumbo: goed(log) });
    t.gelijk([(await x.zetOp('ah', l.ah)).status, x.heeft('ah'), x.rest('ah', l.ah).length, (await x.zetOp('jumbo', l.jumbo)).status], ['mislukt', false, 1, 'klaar']);
    // Alleen de penne hoort bij een bekend artikel. Een andere maat wordt niet stil vervangen.
    x = maak({ jumbo: Object.assign(goed(log), { past: function (r) { return r.naam === 'Passata' ? 'Dit artikelnummer kent Jumbo niet.' : r.inhoud.aantal !== 500 ? 'Andere verpakking.' : null; } }) });
    let u = await x.zetOp('jumbo', l.jumbo);
    t.gelijk([u.status, u.over.map(function (r) { return r.naam; }), u.niet.map(function (n) { return n.reden; })], ['deels', ['Passata'], ['Dit artikelnummer kent Jumbo niet.']]);
    // Een deel overgenomen: alleen de rest blijft over.
    x = maak({ ah: { bestemming: 'winkelmandje', past: function () { return null; }, voegToe: function (rs) { return Promise.resolve({ overgenomen: [{ sleutel: rs[0].sleutel, aantal: 1 }] }); } } });
    u = await x.zetOp('ah', l.ah);
    t.gelijk([u.status, u.over.map(O.regel), x.bestemming('ah')], ['deels', ['1 × Passata 200 g'], 'winkelmandje']);
    // Geen antwoord: eerst zelf kijken, daarna alleen wat ontbreekt.
    let keer = 0;
    x = maak({ jumbo: { bestemming: 'lijst', past: function () { return null; }, voegToe: function () { keer++; return new Promise(function () {}); } } });
    const twee = await Promise.all([x.zetOp('jumbo', l.jumbo), x.zetOp('jumbo', l.jumbo)]);
    t.gelijk([twee.map(function (r) { return r.status; }), (await x.zetOp('jumbo', l.jumbo)).status, keer], [['onzeker', 'bezig'], 'onzeker', 1]);
    x.gecontroleerd('jumbo', l.jumbo, [l.jumbo[1]]);
    t.gelijk(x.rest('jumbo', l.jumbo).map(O.regel), [O.regel(l.jumbo[1])]);
    t.gelijk(Object.keys(FE.prijzen.winkelkoppeling.AANGESLOTEN), [], 'in de echte app is niets aangesloten');
    t.gelijk(O.berichtBeide(l).length > 0, true, 'optie 3 blijft altijd bestaan');
  });

  test('T64', 'De exacte teksten: één link per winkel, geen gegevens erin, en rare tekens geven geen extra regels', function (t) {
    const l = uitPasta(200).lijst;
    l.jumbo.sort(function (a, b) { return a.naam < b.naam ? -1 : 1; });
    t.gelijk(O.kopie(l, 'ah'), '2 × Passata 200 g');
    t.gelijk(O.kopie(l, 'jumbo'), '1 × Passata 200 g\n1 × Penne 500 g');
    t.gelijk(O.bericht(l, 'ah'), 'Albert Heijn\n2 × Passata 200 g\nhttps://www.ah.nl/mijnlijst');
    t.gelijk(O.berichtBeide(l), SAMEN);
    ['https://www.ah.nl/mijnlijst', 'https://www.jumbo.com/lijstjes'].forEach(function (u) { t.gelijk(SAMEN.split(u).length, 2, u); });
    const raar = { winkel: 'ah', naam: 'Crème\nfraîche\u200b & "bio" <b>€?', variant: null, inhoud: { aantal: 1.5, eenheid: 'l' }, aantal: 1 };
    t.gelijk(O.regel(raar), '1 × Crème fraîche & "bio" <b>€? 1,5 l');
    t.gelijk([O.regel({ naam: 'Paprika', inhoud: { aantal: 1, eenheid: 'stuks' }, aantal: 3 }), O.regel({ naam: 'Eieren', inhoud: { aantal: 6, eenheid: 'stuks' }, aantal: 2 })], ['3 × Paprika', '2 × Eieren 6 stuks']);
    t.gelijk([O.productlink('https://www.ah.nl/producten/product/wi1/penne', 'ah'), O.productlink('https://www.ah.nl/producten/x?naam=jan', 'ah'), O.productlink('https://evil.invalid/producten/x', 'ah'), O.productlink('javascript:alert(1)', 'ah')], ['https://www.ah.nl/producten/product/wi1/penne', null, null, null]);
  });

  test('T12', 'De som van de regels per winkel, het totaal en de gekopieerde bon zijn gelijk', async function (t) {
    const a = await alleen();
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat', { eters: 2 }), 'di-diner': kook('chili-sin-carne'), 'wo-lunch': kook('broodje-kaas'), 'do-diner': kook('groentecurry') }));
    const u = weekmenu.huidigeBon(a.blad.stand, WEEK, VANDAAG, L).uitkomst;
    const m = u.manden.vrij;
    const som = m.regels.reduce(function (n, r) { return n + r.cent; }, 0);
    const lijsten = weekmenu.winkellijsten(a.blad.stand, WEEK);
    t.gelijk([som, lijsten.ah.concat(lijsten.jumbo).reduce(function (n, r) { return n + r.cent; }, 0), weekmenu.bon(a.blad.stand, WEEK).cent], [m.cent, m.cent, m.cent]);
    const tekst = FE.reken.bontekst.bontekst(u, 'vrij');
    const cent = function (x) { return Math.round(Number(x.replace(/[^\d,]/g, '').replace(',', '.')) * 100); };
    const los = tekst.split('\n').filter(function (r) { return / × /.test(r); }).map(function (r) { return cent(/€ [\d.,]+/.exec(r)[0]); });
    const samen = tekst.split('\n').filter(function (r) { return /^Samen/.test(r); }).map(cent);
    const plus = function (n, x) { return n + x; };
    t.gelijk([los.length, los.reduce(plus, 0), samen.length, samen.reduce(plus, 0), cent(/Totaal .*/.exec(tekst)[0])], [m.regels.length, m.cent, 2, m.cent, m.cent]);
  });
})();
