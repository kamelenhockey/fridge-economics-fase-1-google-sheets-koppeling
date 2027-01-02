/*
  T26, T57 en O01 t/m O10: het weekmenu bewaren en delen via de TESTBRON.
  Twee onafhankelijke apparaten en één nagebouwde Google. Dit bewijst niet dat de echte Google-koppeling werkt.
*/
(function () {
  'use strict';
  const { schema, soorten, samenvoegen, ids } = FE.kern;
  const { weekmenu, keuken, invullen, weekdemo } = FE.gegevens;
  const { week: W, wensen, planner, zoeken, uitleg } = FE.plan;
  const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
  const WEEK = MAANDAG;          // 28 december 2026 t/m 3 januari 2027
  const VANDAAG = '2026-12-28';
  const L = weekdemo.levering(); // verzonnen prijzen, alleen in deze test

  function doe(a, lijst) { return a.blad.voerUit(lijst); }
  function kook(naam, extra) {
    const r = FE.gegevens.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:' + naam; });
    return Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } }, extra);
  }
  function plan(momenten, extra) { return Object.assign({ week: WEEK, eters: 1, kookzin: null, momenten: momenten }, extra); }
  function bewaar(a, p, standen) { return doe(a, weekmenu.bewaar(a.blad.stand, p, standen || null, VANDAAG, L)); }
  function lees(a, w) { return weekmenu.lees(a.blad.stand, w || WEEK); }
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
  function rijen(p, tab) {
    const cellen = p.google.blad(p.bestand.id, tab).cellen;
    const rij = function (r) { return cellen.filter(function (c) { return c.r === r; }).sort(function (a, b) { return a.c - b.c; }).map(function (c) { return c.w; }); };
    return { rij: rij, cellen: cellen };
  }
  const VIER = { 'ma-diner': kook('penne-tomaat', { eters: 1 }), 'di-lunch': Object.assign({}, W.LEEG, { wat: 'rest', van: 'ma-diner', eters: 2 }), 'wo-diner': kook('kip-couscous', { eters: 4, vast: true }), 'do-ontbijt': kook('havermout-appel') };

  test('T57', 'Zeven prioriteiten, vier eters, een restje en een vast gerecht komen gelijk aan. Slepen en annuleren delen niets', async function (t) {
    const p = await paar();
    const standen = wensen.standen([80, 100, 5, 45, 60, 65, 0]);
    await doe(p.laptop, invullen.voorraad(p.laptop.blad.stand, { naam: 'Penne', hoeveelheid: { aantal: 200, eenheid: 'g' }, plaats: 'voorraadkast', gebruikVoor: null }, null, VANDAAG));
    await bewaar(p.laptop, plan(VIER), standen);
    await sync(p.laptop, p.telefoon);
    const b = weekmenu.bon(p.telefoon.blad.stand, WEEK);
    t.gelijk(lees(p.telefoon), lees(p.laptop));
    t.gelijk([weekmenu.standen(p.telefoon.blad.stand, WEEK), W.moment(lees(p.telefoon), 'wo-diner').eters, W.moment(lees(p.telefoon), 'wo-diner').vast, W.moment(lees(p.telefoon), 'di-lunch').van], [standen, 4, true, 'ma-diner']);
    t.gelijk(b, weekmenu.bon(p.laptop.blad.stand, WEEK), 'dezelfde koopregels en prijsbasis');
    t.waar(b.regels.length > 5 && b.regels.every(function (r) { return r.productId && r.winkel && r.artikelnummer && r.aantal > 0 && r.inhoud && r.cent >= 0 && 'variant' in r; }), 'winkel, artikel, variant en aantal staan vast');
    t.gelijk([b.peildatum, b.kaarten, b.cent], [L.peildatum, { ahBonus: false, jumboExtras: false }, b.regels.reduce(function (n, r) { return n + r.cent; }, 0)]);
    const h = weekmenu.huidigeBon(p.telefoon.blad.stand, WEEK, VANDAAG, L);
    t.gelijk([h.actueel, h.uitkomst.manden.vrij.cent], [true, b.cent], 'de telefoon rekent hetzelfde uit en hoeft niets bij te werken');

    // Binnenkomst van de eigen wijziging start geen nieuwe wijziging.
    const foto = function () { return JSON.stringify([p.bestand.bladen.map(function (x) { return p.google.blad(p.bestand.id, x.title).cellen.length; }), p.laptop.blad.stand.records.size]); };
    const voor = foto();
    await sync(p.telefoon, p.laptop, p.telefoon, p.laptop);
    t.gelijk([foto(), p.telefoon.blad.wachtend, p.laptop.blad.wachtend], [voor, 0, 0]);

    // Slepen: rekenen aan een voorstel op beide apparaten verandert niets.
    [p.laptop, p.telefoon].forEach(function (a) {
      const pl = planner.maak(lees(a), weekmenu.context(a.blad.stand, WEEK, VANDAAG, L), standen);
      zoeken.ineens(pl.bereid());
      wensen.PROFIELEN.forEach(function (x) { if (x.standen) pl.kies(x.standen); });
    });
    await sync(p.laptop, p.telefoon);
    t.gelijk([foto(), p.telefoon.blad.wachtend], [voor, 0]);
  });

  test('T26c', 'Week A “Drukke week” en week B “Strak budget” blijven na herladen apart, ook rond de jaarwisseling', async function (t) {
    let a = await maakApparaat(null, 'laptop');
    const B = '2027-01-04';
    const druk = wensen.PROFIELEN[2].standen;
    const strak = wensen.PROFIELEN[1].standen;
    await bewaar(a, plan({ 'vr-diner': kook('penne-tomaat') }), druk);
    await bewaar(a, plan({ 'ma-diner': kook('groentecurry') }, { week: B }), strak);
    a = await a.heropen();
    const s = a.blad.stand;
    t.gelijk([weekmenu.standen(s, WEEK), weekmenu.standen(s, B), weekmenu.standen(s, '2027-01-11')], [druk, strak, wensen.BEGIN]);
    t.gelijk([W.lijst(lees(a)).find(function (m) { return m.id === 'vr-diner'; }).datum, FE.kern.datum.weeknummer(WEEK).week, FE.kern.datum.weeknummer(B).week], ['2027-01-01', 53, 1]);
    // Een eigen standaard geldt voor nieuwe weken en laat bestaande weken staan.
    await doe(a, weekmenu.zetProfiel(s, { prioriteiten: wensen.PROFIELEN[3].standen }));
    t.gelijk([weekmenu.standen(a.blad.stand, WEEK), weekmenu.standen(a.blad.stand, '2027-01-11')], [druk, wensen.PROFIELEN[3].standen]);
    t.gelijk([keuken.waarde(a.blad.stand, schema.weekbudgetId(WEEK)), keuken.levend(a.blad.stand, 'keukenspullen').length], [null, 0], 'budget en keuken zijn niet aangeraakt');
  });

  test('O01', 'Twee apparaten wijzigen offline een andere dag: beide blijven staan. Dezelfde maaltijd geeft één vraag', async function (t) {
    const p = await paar();
    await bewaar(p.laptop, plan(VIER));
    await sync(p.laptop, p.telefoon);
    await bewaar(p.laptop, W.zet(lees(p.laptop), 'vr-diner', kook('groentecurry')));
    await bewaar(p.telefoon, W.zet(lees(p.telefoon), 'za-diner', kook('nasi-groente')));
    await sync(p.laptop, p.telefoon, p.laptop);
    t.gelijk([W.moment(lees(p.laptop), 'vr-diner').recept.id, W.moment(lees(p.laptop), 'za-diner').recept.id, p.laptop.blad.stand.verschillen.length], ['recept:groentecurry', 'recept:nasi-groente', 0]);
    t.gelijk(lees(p.telefoon), lees(p.laptop));
    const h = weekmenu.huidigeBon(p.laptop.blad.stand, WEEK, VANDAAG, L);
    t.gelijk([h.actueel, weekmenu.bon(p.laptop.blad.stand, WEEK)], [false, weekmenu.bon(p.telefoon.blad.stand, WEEK)], 'de app ziet dat de winkellijst nog niet bij het samengevoegde menu hoort');
    await doe(p.laptop, weekmenu.werkBonnenBij(p.laptop.blad.stand, VANDAAG, L));
    await sync(p.laptop, p.telefoon);
    t.waar(weekmenu.huidigeBon(p.telefoon.blad.stand, WEEK, VANDAAG, L).actueel);
    t.gelijk(weekmenu.werkBonnenBij(p.telefoon.blad.stand, VANDAAG, L), [], 'één keer bijwerken is genoeg');

    await bewaar(p.laptop, W.zet(lees(p.laptop), 'vr-diner', kook('penne-tomaat')));
    await bewaar(p.telefoon, W.zet(lees(p.telefoon), 'vr-diner', kook('zalm-broccoli', { eters: 2 })));
    await sync(p.laptop, p.telefoon, p.laptop);
    const v = p.laptop.blad.stand.verschillen;
    t.gelijk(v.map(function (x) { return x.veld; }), ['vr-diner'], 'alleen deze maaltijd, geen vraag over de bon');
    t.gelijk([soorten.VELDEN['vr-diner'][0], v[0].opties.map(function (o) { return soorten.VELDEN['vr-diner'][1](o.waarde); }).sort()], ['vrijdag avondeten', ['Penne met tomatensaus', 'Zalm met broccoli en aardappelen, 2 personen']]);
    await p.laptop.blad.losOp(v[0], v[0].opties[0].waarde);
    await sync(p.laptop, p.telefoon);
    t.gelijk([p.telefoon.blad.stand.verschillen.length, lees(p.telefoon)], [0, lees(p.laptop)]);
  });

  test('O02', 'Haalt het ene apparaat het diner weg terwijl het andere er een restje van plant, dan meldt de app dat', async function (t) {
    const p = await paar();
    await bewaar(p.laptop, plan({ 'ma-diner': kook('penne-tomaat') }));
    await sync(p.laptop, p.telefoon);
    await bewaar(p.laptop, W.zet(lees(p.laptop), 'ma-diner', { wat: 'elders', recept: null }));
    await bewaar(p.telefoon, W.zet(lees(p.telefoon), 'di-lunch', { wat: 'rest', van: 'ma-diner' }));
    await sync(p.laptop, p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) { t.waar(a.blad.meldingen.some(function (m) { return /dinsdag lunch was een restje/i.test(m); }), a.blad.meldingen.join()); });
    t.gelijk(W.eetmomenten(lees(p.laptop), weekmenu.zoeker(p.laptop.blad.stand)).eetmomenten, [], 'er wordt niets dubbel of los gekocht');
  });

  test('O03', 'Een app van fase 2 bewaart het weekmenu ongewijzigd, en gegevens van fase 1 en 2 blijven gelijk', async function (t) {
    const p = await paar();
    await p.laptop.blad.voegBoodschapToe(WEEK, 'Appels', { aantal: 6, eenheid: 'stuks' });
    await doe(p.laptop, invullen.eetmoment({ naam: 'Oud eetmoment', datum: '2026-12-31', eters: 2 }));
    const oud = keuken.eetmomenten(p.laptop.blad.stand)[0].id;
    await bewaar(p.laptop, plan(VIER), wensen.BEGIN);
    await doe(p.laptop, weekmenu.zetKeuken(p.laptop.blad.stand, FE.gegevens.spullen.STUDENT));
    await sync(p.laptop);
    const nieuw = ['weekplan', 'eetprofiel', 'keukenspullen', 'smaak', 'eigenrecept', 'menuvinkje'];
    const bewaard = {};
    nieuw.forEach(function (n) { bewaard[n] = schema.TYPES[n]; delete schema.TYPES[n]; });
    try {
      await sync(p.telefoon);
      t.waar(p.telefoon.blad.stand.onbekend >= 2 && !p.telefoon.blad.werkruimte.pauze);
      await p.telefoon.blad.pasAan(p.telefoon.regel('Appels'), { afgevinkt: true });
      await sync(p.telefoon);
    } finally { nieuw.forEach(function (n) { schema.TYPES[n] = bewaard[n]; }); }
    await p.telefoon.blad.vernieuw();
    await sync(p.laptop);
    t.waar(p.laptop.regel('Appels').velden.afgevinkt);
    t.gelijk([lees(p.telefoon), keuken.eetmomenten(p.telefoon.blad.stand)[0].id], [lees(p.laptop), oud]);
    t.gelijk(weekmenu.profiel(p.telefoon.blad.stand).keuken, { spullen: FE.gegevens.spullen.STUDENT, ingesteld: true });
  });

  test('O04', 'Een reservekopie neemt weekmenu, profiel, smaak en keuken mee en verdubbelt niets', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await bewaar(a, plan(VIER), wensen.PROFIELEN[4].standen);
    await doe(a, weekmenu.zetProfiel(a.blad.stand, { eters: 3, dieet: 'vegetarisch', tijd: { ochtend: 5, middag: null, avond: 30 } }));
    await doe(a, weekmenu.zetSmaak(a.blad.stand, 'ingredient', 'ingredient:feta', 'Feta', 'nooit', 'lust ik niet'));
    const kopie = JSON.stringify(await a.opslag.exporteer('lokaal'));
    const b = await maakApparaat(null, 'telefoon');
    t.waar(await b.opslag.voegKopieToe('lokaal', b.opslag.leesKopie(kopie)) > 0);
    t.gelijk(await b.opslag.voegKopieToe('lokaal', b.opslag.leesKopie(kopie)), 0);
    await b.blad.vernieuw();
    t.gelijk([lees(b), weekmenu.profiel(b.blad.stand), weekmenu.bon(b.blad.stand, WEEK)], [lees(a), weekmenu.profiel(a.blad.stand), weekmenu.bon(a.blad.stand, WEEK)]);
    t.gelijk([weekmenu.profiel(b.blad.stand).voorkeur.ingredient, weekmenu.profiel(b.blad.stand).tijd.ochtend], [{ 'ingredient:feta': 'nooit' }, 5]);
  });

  test('O05', 'Leesbaar in de bestaande tabbladen: weekmenu, profiel, keuken en smaak, zonder nieuw bestand', async function (t) {
    const p = await paar();
    const tabs = p.bestand.bladen.map(function (s) { return s.title; });
    await bewaar(p.laptop, plan(VIER));
    await doe(p.laptop, weekmenu.zetSmaak(p.laptop.blad.stand, 'keuken', 'indiaas', 'Indiaas', 'favoriet'));
    await doe(p.laptop, weekmenu.zetKeuken(p.laptop.blad.stand, FE.gegevens.spullen.STUDENT));
    await sync(p.laptop);
    t.gelijk([p.google.bestanden.size, p.bestand.bladen.map(function (s) { return s.title; })], [1, tabs]);
    const menu = JSON.stringify(rijen(p, 'Weekmenu').cellen);
    t.waar(/woensdag avondeten: Kipreepjes|woensdag avondeten: /.test(menu) && /dinsdag lunch: restje van maandag avondeten/.test(menu), 'het menu staat er in gewone woorden');
    const v = JSON.stringify(rijen(p, 'Voorkeuren').cellen);
    t.waar(/Indiaas/.test(v) && /Favoriet/.test(v) && /Keukenspullen/.test(v));
    t.gelijk(rijen(p, 'Boodschappen').cellen.filter(function (c) { return c.r > 0 && c.w === 'aankoop'; }).length, 0);
  });

  test('O06', 'Winkellijsten komen uit de vastgelegde bon. Een ander menu laat eigen boodschappen staan', async function (t) {
    const p = await paar();
    await p.laptop.blad.voegBoodschapToe(WEEK, 'Keukenpapier', { aantal: 1, eenheid: 'stuks' });
    await bewaar(p.laptop, plan(VIER));
    let l = weekmenu.winkellijsten(p.laptop.blad.stand, WEEK);
    t.gelijk(l.ah.concat(l.jumbo).reduce(function (n, r) { return n + r.cent; }, 0), l.bon.cent);
    const eerste = l.jumbo[0];
    await doe(p.laptop, weekmenu.zetVinkje(p.laptop.blad.stand, WEEK, eerste, eerste.aantal));
    await sync(p.laptop, p.telefoon);
    l = weekmenu.winkellijsten(p.telefoon.blad.stand, WEEK);
    t.gelijk([l.jumbo[0].productId, l.jumbo[0].gepakt], [eerste.productId, eerste.aantal]);
    await bewaar(p.telefoon, plan({ 'do-ontbijt': kook('overnight-oats') }));
    // Een ander menu vervangt alleen wat uit het menu komt.
    let leeg = lees(p.telefoon);
    ['ma-diner', 'di-lunch', 'wo-diner'].forEach(function (id) { leeg = W.zet(leeg, id, { wat: 'over', recept: null, van: null, vast: false }); });
    await bewaar(p.telefoon, leeg);
    await sync(p.telefoon, p.laptop);
    l = weekmenu.winkellijsten(p.laptop.blad.stand, WEEK);
    t.waar(!l.jumbo.some(function (r) { return r.productId === eerste.productId; }) && l.over.some(function (v) { return v.productId === eerste.productId; }), 'wat je al pakte blijft zichtbaar als over');
    t.gelijk(p.laptop.week().regels.map(function (r) { return r.velden.naam; }), ['Keukenpapier']);
  });

  test('O07', 'Een nieuwe versie van je eigen recept verandert een eerder bewaarde week niet', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    const f = { naam: 'Mijn vaste yoghurt', soorten: ['ontbijt'], porties: 1, ingredienten: [{ ingredientId: 'ingredient:halfvolle-yoghurt', aantal: 200, eenheid: 'g' }], tijd: { actief: 2, totaal: 2, extra: 0 } };
    const r1 = weekmenu.zetEigenRecept(a.blad.stand, null, f);
    await doe(a, r1.wijzigingen);
    const kies = function (versie) { return { 'di-ontbijt': Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r1.recordId, versie: versie, variant: null, naam: f.naam } }) }; };
    await bewaar(a, plan(kies(1)));
    const r2 = weekmenu.zetEigenRecept(a.blad.stand, r1.recordId, Object.assign({}, f, { ingredienten: [{ ingredientId: 'ingredient:halfvolle-yoghurt', aantal: 300, eenheid: 'g' }] }));
    await doe(a, r2.wijzigingen);
    const gram = function () { return W.eetmomenten(lees(a), weekmenu.zoeker(a.blad.stand)).eetmomenten[0].ingredienten[0].hoeveelheid.aantal; };
    t.gelijk([r2.versie, gram(), weekmenu.recepten(a.blad.stand).filter(function (r) { return r.id === r1.recordId; }).map(function (r) { return r.versie; })], [2, 200, [2]]);
    await bewaar(a, plan(kies(2)));
    t.gelijk(gram(), 300);
  });

  test('O08', 'Een nieuwer recept dat deze app niet kent, blijft staan en geeft een melding in plaats van een verkeerde bon', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await bewaar(a, plan({ 'di-diner': Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: 'recept:uit-fase-6', versie: 3, variant: null, naam: 'Nieuw gerecht' } }), 'wo-diner': kook('penne-tomaat') }));
    const s = a.blad.stand;
    const fouten = W.controles(lees(a), weekmenu.zoeker(s), weekmenu.context(s, WEEK, VANDAAG, L));
    t.gelijk(fouten.map(function (x) { return [x.id, x.code]; }), [['di-diner', 'onbekend']]);
    await bewaar(a, W.zet(lees(a), 'do-diner', kook('groentecurry')));
    t.gelijk(W.moment(lees(a), 'di-diner').recept.versie, 3);
  });

  test('O09', 'Nieuwe voorraad werkt na je eigen wijziging de bon van deze en latere weken bij, het menu blijft', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat') }));
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat') }, { week: '2027-01-04' }));
    const cent = function (w) { return weekmenu.bon(a.blad.stand, w).cent; };
    const voor = [cent(WEEK), cent('2027-01-04')];
    const menu = lees(a);
    await doe(a, invullen.voorraad(a.blad.stand, { naam: 'Penne', hoeveelheid: { aantal: 200, eenheid: 'g' }, plaats: 'voorraadkast', gebruikVoor: null }, null, VANDAAG));
    const w = weekmenu.werkBonnenBij(a.blad.stand, VANDAAG, L);
    t.gelijk([w.length, w.every(function (x) { return Object.keys(x.velden).join() === 'bon'; })], [2, true]);
    await doe(a, w);
    t.waar(cent(WEEK) < voor[0] && cent('2027-01-04') < voor[1], 'beide weken hebben genoeg aan 200 g uit huis');
    t.gelijk([lees(a), weekmenu.werkBonnenBij(a.blad.stand, VANDAAG, L)], [menu, []]);
  });

  test('O10', 'Het voorbeeld staat los: eigen database, vaste week, en een eigen week kent geen verzonnen prijzen', async function (t) {
    const naam = 'fe-test-demo-' + ids.uuid();
    const db = await FE.opslag.open(naam);
    try {
      await db.bewaarWerkruimte('demo', {});
      const blad = FE.opslag.maakWerkblad(db);
      await blad.kies('demo');
      await FE.gegevens.demo.zorgVoor(blad);
      const h = weekmenu.huidigeBon(blad.stand, weekdemo.WEEK, weekdemo.VANDAAG, L);
      t.gelijk([h.actueel, W.telling(weekmenu.lees(blad.stand, weekdemo.WEEK)).eetmomenten, h.uitkomst.manden.vrij.volledig], [true, 15, true]);
      t.waar(h.bon.cent <= weekdemo.BUDGET && h.bon.cent > 2500, 'startmenu ' + h.bon.cent);
      t.gelijk(W.controles(weekmenu.lees(blad.stand, weekdemo.WEEK), weekmenu.zoeker(blad.stand), weekmenu.context(blad.stand, weekdemo.WEEK, weekdemo.VANDAAG, L)), []);
      const n = blad.stand.records.size;
      await FE.gegevens.demo.zorgVoor(blad);
      t.gelijk(blad.stand.records.size, n, 'opnieuw openen verdubbelt niets');
      blad.sluit();
    } finally { db.sluit(); await FE.opslag.db.verwijder(naam); }
    const a = await maakApparaat(null, 'laptop');
    await doe(a, weekmenu.bewaar(a.blad.stand, plan(VIER), null, VANDAAG));
    const b = weekmenu.bon(a.blad.stand, WEEK);
    t.gelijk([b.volledig, b.cent, b.regels], [false, null, []], 'zonder eigen prijzen is er geen bedrag');
    t.waar(b.ontbreekt.length > 5 && !/demo|voorbeeld/.test(JSON.stringify(await a.opslag.exporteer('lokaal'))));
  });

  test('O11', 'Alleen een maaltijd toevoegen aan een bestaande week wordt bewaard en gedeeld, ook als de bon gelijk blijft', async function (t) {
    const p = await paar();
    await bewaar(p.laptop, plan({ 'ma-diner': kook('penne-tomaat') }));
    await sync(p.laptop, p.telefoon);
    const lijst = weekmenu.bewaar(p.telefoon.blad.stand, W.zet(lees(p.telefoon), 'za-lunch', { wat: 'maken' }), null, VANDAAG, L);
    t.gelijk([lijst.length, Object.keys(lijst[0].velden), lijst[0].basis.length > 0], [1, ['za-lunch'], true]);
    await doe(p.telefoon, lijst);
    await sync(p.telefoon, p.laptop);
    t.gelijk([W.moment(lees(p.laptop), 'za-lunch').wat, W.moment(lees(p.laptop), 'ma-diner').recept.id, p.laptop.blad.stand.verschillen.length], ['maken', 'recept:penne-tomaat', 0]);
  });

  test('O12', 'Een weekmenu verwijderen geldt op beide apparaten. Voorraad, budget en eigen boodschappen blijven, terugzetten kan', async function (t) {
    const p = await paar();
    await bewaar(p.laptop, plan(VIER), wensen.PROFIELEN[2].standen);
    await p.laptop.blad.zetBudget(WEEK, 3500);
    await p.laptop.blad.voegBoodschapToe(WEEK, 'Zout', null);
    await sync(p.laptop, p.telefoon);
    const id = soorten.weekplanId(WEEK);
    await doe(p.telefoon, [invullen.weg(p.telefoon.blad.stand.records.get(id))]);
    await sync(p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) {
      const w = samenvoegen.week(a.blad.stand, WEEK);
      t.gelijk([lees(a), weekmenu.bon(a.blad.stand, WEEK), w.budgetCent, w.regels.length, a.blad.stand.verschillen.length], [null, null, 3500, 1, 0]);
    });
    await bewaar(p.laptop, plan(VIER), wensen.PROFIELEN[2].standen);
    await sync(p.laptop, p.telefoon);
    t.gelijk(ids.stabiel(lees(p.telefoon)), ids.stabiel(lees(p.laptop)));
    t.gelijk(W.telling(lees(p.telefoon)).eetmomenten, 4);
  });

  test('O13', 'Een eigen ontbijt verwijderen haalt het uit de keuzes. Een week waarin het staat, houdt naam en bon', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    const r = weekmenu.zetEigenRecept(a.blad.stand, null, { naam: 'Mijn vaste yoghurt', gerecht: 'eigen', soorten: ['ontbijt'], porties: 1, ingredienten: [{ ingredientId: 'ingredient:halfvolle-yoghurt', aantal: 200, eenheid: 'g' }], tijd: { actief: 2, totaal: 2, extra: 0 } });
    await doe(a, r.wijzigingen);
    const eigen = weekmenu.zoeker(a.blad.stand)(r.recordId, 1, null);
    t.gelijk(eigen.gerecht, ['eigen'], 'soort gerecht is een gewone lijst');
    await bewaar(a, plan({ 'di-ontbijt': Object.assign({}, W.LEEG, { wat: 'maken', vast: true, recept: { id: r.recordId, versie: 1, variant: null, naam: eigen.naam } }) }));
    const voor = weekmenu.huidigeBon(a.blad.stand, WEEK, VANDAAG, L).bon;
    await doe(a, [invullen.weg(a.blad.stand.records.get(r.recordId))]);
    const s = a.blad.stand;
    t.gelijk(weekmenu.recepten(s).filter(function (x) { return x.id === r.recordId; }).length, 0);
    const na = weekmenu.huidigeBon(s, WEEK, VANDAAG, L);
    t.gelijk([na.actueel, na.bon.cent], [true, voor.cent]);
    t.gelijk(W.controles(lees(a), weekmenu.zoeker(s), weekmenu.context(s, WEEK, VANDAAG, L)), []);
  });

  test('O14', 'Staat er nog een gerecht met tofu in je menu, dan blijft het staan, maar de app kiest het niet opnieuw. Zet je vleesvervangers aan, dan wel', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    const TOFU = 'recept:noedels-tofu';
    await bewaar(a, plan({ 'di-diner': kook('noedels-tofu'), 'wo-diner': kook('penne-tomaat') }));
    const kan = function () { return weekmenu.context(a.blad.stand, WEEK, VANDAAG, L).kiesbaar.map(function (r) { return r.id; }); };
    t.gelijk([kan().indexOf(TOFU), kan().indexOf('recept:penne-tomaat') !== -1], [-1, true]);
    t.gelijk(W.moment(lees(a), 'di-diner').recept.id, TOFU, 'je menu verandert niet vanzelf');
    t.gelijk(W.controles(lees(a), weekmenu.zoeker(a.blad.stand), weekmenu.context(a.blad.stand, WEEK, VANDAAG, L)), [], 'en de app zeurt er niet over');
    const ctx = weekmenu.context(a.blad.stand, WEEK, VANDAAG, L);
    const pl = planner.maak(lees(a), ctx, wensen.BEGIN);
    FE.plan.zoeken.ineens(pl.bereid());
    const na = pl.pas(pl.kies(wensen.BEGIN).beste);
    t.waar(W.moment(na, 'di-diner').recept && W.moment(na, 'di-diner').recept.id !== TOFU, 'bij een nieuw voorstel komt er iets anders');
    await doe(a, weekmenu.zetProfiel(a.blad.stand, { vervangers: true }));
    t.waar(kan().indexOf(TOFU) !== -1, 'aangezet');
    await doe(a, weekmenu.zetProfiel(a.blad.stand, { vervangers: false }));
    await doe(a, weekmenu.zetSmaak(a.blad.stand, 'recept', TOFU, 'Noedels met tofu', 'favoriet'));
    t.waar(kan().indexOf(TOFU) !== -1, 'een favoriet blijft altijd');
  });

  test('O15', 'Je prioriteiten: elke week die met je gewone meeliep gaat mee. Een aparte week, een week die voorbij is en je menu blijven staan. Terugzetten kan', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    const weken = ['2026-12-21', WEEK, '2027-01-04', '2027-01-11'];
    const P = wensen.PROFIELEN;
    const nu = function () { return weken.map(function (w) { return weekmenu.standen(a.blad.stand, w); }); };
    await bewaar(a, plan({ 'ma-diner': kook('penne-tomaat') }, { week: weken[0] }), wensen.BEGIN);
    await bewaar(a, plan(VIER), wensen.BEGIN);
    await bewaar(a, plan({ 'ma-diner': kook('groentecurry') }, { week: weken[2] }), P[1].standen);
    await bewaar(a, plan({ 'ma-diner': kook('groentecurry') }, { week: weken[3] }), wensen.BEGIN);
    const menus = function () { return weken.map(function (w) { return [weekmenu.lees(a.blad.stand, w), weekmenu.bon(a.blad.stand, w)]; }); };
    const voor = menus();
    const begin = weekmenu.prioriteiten(a.blad.stand, VANDAAG);
    t.gelijk([begin.standaard, Object.keys(begin.weken).sort()], [wensen.BEGIN, weken.slice(1)], 'weken die voorbij zijn horen er niet bij');
    await doe(a, weekmenu.zetPrioriteiten(a.blad.stand, P[3].standen, { week: WEEK, vandaag: VANDAAG, apart: false }));
    t.gelijk([weekmenu.standaardStanden(a.blad.stand), nu()], [P[3].standen, [wensen.BEGIN, P[3].standen, P[1].standen, P[3].standen]], 'elke week');
    await doe(a, weekmenu.zetPrioriteiten(a.blad.stand, P[2].standen, { week: WEEK, vandaag: VANDAAG, apart: true }));
    t.gelijk([weekmenu.standaardStanden(a.blad.stand), nu()], [P[3].standen, [wensen.BEGIN, P[2].standen, P[1].standen, P[3].standen]], 'alleen deze week');
    await doe(a, weekmenu.zetPrioriteiten(a.blad.stand, P[4].standen, { week: WEEK, vandaag: VANDAAG, apart: false }));
    t.gelijk(nu(), [wensen.BEGIN, P[4].standen, P[1].standen, P[4].standen], 'de week waar je in staat gaat altijd mee');
    t.gelijk([weekmenu.zetPrioriteiten(a.blad.stand, P[2].standen, { week: weken[0], vandaag: VANDAAG, apart: true }), weekmenu.zetPrioriteiten(a.blad.stand, P[2].standen, { week: '2027-02-01', vandaag: VANDAAG, apart: true }), weekmenu.zetPrioriteiten(a.blad.stand, P[4].standen, { week: WEEK, vandaag: VANDAAG, apart: false })], [[], [], []], 'niets te bewaren');
    t.gelijk(menus(), voor, 'geen gerecht of bon is veranderd');
    t.gelijk(weekmenu.profiel(a.blad.stand).prioriteiten, undefined, 'ze zitten niet in je eetprofiel: anders begint het zoeken opnieuw bij elke schuif');
    await doe(a, weekmenu.zetPrioriteitenTerug(a.blad.stand, begin));
    t.gelijk([weekmenu.standaardStanden(a.blad.stand), nu()], [wensen.BEGIN, [wensen.BEGIN, wensen.BEGIN, P[1].standen, wensen.BEGIN]], 'terug');
    await doe(a, weekmenu.zetPrioriteiten(a.blad.stand, P[3].standen, { week: WEEK, vandaag: VANDAAG, apart: false }));
    await doe(a, [FE.gegevens.invullen.weg(a.blad.stand.records.get(FE.kern.soorten.weekplanId(weken[3])))]);
    await doe(a, weekmenu.zetPrioriteitenTerug(a.blad.stand, begin));
    t.gelijk([weekmenu.lees(a.blad.stand, weken[3]), weekmenu.standen(a.blad.stand, WEEK)], [null, wensen.BEGIN], 'een week die intussen weg is, komt niet terug');
  });
})();
