/* Eigen recepten: plakken, nakijken, koppelen, versies, archief en meeschalen (T34). Alle prijzen hieronder zijn verzonnen. */
(function () {
  'use strict';

  const { receptlezer: L, eigenrecepten: E, weekmenu, invullen, keuken, administratie } = FE.gegevens;
  const { recept, koken, geschikt, week: W } = FE.plan;
  const ING = FE.gegevens.ingredienten.PER_ID;
  const WEEK = MAANDAG;
  const VANDAAG = '2026-12-29';
  const id = FE.kern.soorten.ingredientId;
  const LEEG = FE.reken.prijsbron.controleer({ artikelen: [], aanbiedingen: [], bronnen: {} });
  const T34 = ['Romige pasta met courgette', 'Voor 2 personen', 'Bereidingstijd: 20 minuten', '', 'Ingrediënten', '½ courgette', '0,25 l melk', '150 g penne', 'een scheutje olie', '', 'Bereiding',
    '1. Kook de penne in 10 minuten gaar.', '2. Snijd ½ courgette in blokjes en bak ze 5 minuten in de olie.', '3. Voeg 250 ml melk toe en laat zachtjes pruttelen.'].join('\n');
  async function eigen() { const a = await maakApparaat(maakTestGoogle(), 'laptop', { klok: maakKlok() }); const doe = function (l) { return l.length ? a.blad.voerUit(l) : null; }; return { blad: a.blad, a: a, doe: doe, stand: function () { return a.blad.stand; } }; }
  const kaart = function (stand) { return new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i]; })); };
  const O = { vandaag: VANDAAG, levering: LEEG };
  function bevestig(c) { const r = c.regels.find(function (x) { return x.naam === 'Olijfolie'; }); r.aantal = 10; r.eenheid = 'ml'; r.vraag = null; return c; }
  const per = function (r, n) { return recept.hoeveelheden(r, n).map(function (h) { return [ING.get(h.ingredientId).naam, h.hoeveelheid.aantal, h.hoeveelheid.eenheid]; }); };

  test('T34', 'Plakrecept voor twee: bevestigen, meeschalen naar vier, voorraad en aankoop, versies, en een prijs die onbekend blijft', async function (t) {
    const p = await eigen();
    let c = E.uitTekst(T34, []);
    t.gelijk([c.naam, c.porties, c.actief, c.stappen.length, c.tekst], ['Romige pasta met courgette', 2, 20, 3, T34], 'titel, porties, tijd, stappen en je eigen tekst');
    t.gelijk(c.regels.map(function (r) { return [r.bron, r.naam, r.aantal, r.eenheid]; }), [['½ courgette', 'Courgette', 0.5, 'stuks'], ['0,25 l melk', 'Halfvolle melk', 250, 'ml'], ['150 g penne', 'Penne', 150, 'g'], ['een scheutje olie', 'Olijfolie', null, 'ml']]);
    t.gelijk(E.mist(c, kaart(p.stand())).map(function (m) { return m.plek; }), ['regel-3'], 'alleen het scheutje is een vraag');
    c = bevestig(c);
    t.gelijk(E.mist(c, kaart(p.stand())), []);
    const b = E.bewaar(p.stand(), c, O);
    await p.doe(b.wijzigingen);
    const r = weekmenu.zoeker(p.stand())(b.recordId, 1, null);
    t.gelijk(per(r, 4), [['Courgette', 1, 'stuks'], ['Halfvolle melk', 500, 'ml'], ['Penne', 300, 'g'], ['Olijfolie', 20, 'ml']], 'voor vier personen');
    t.gelijk(recept.stappen(r, 4, function (i, h) { return recept.inWoorden(ING.get(i), h).replace(/\u00a0/g, ' '); }), ['Kook de penne in 10 minuten gaar.', 'Snijd 1 courgette in blokjes en bak ze 5 minuten in de olie.', 'Voeg 500 ml halfvolle melk toe en laat zachtjes pruttelen.'], 'hoeveelheden in de stappen schalen mee');
    const k = koken.bereidVoor(r, 4, FE.gegevens.spullen.AANGENOMEN, 1);
    t.gelijk([k.bron, k.taken.map(function (x) { return x.timers; }), k.taken[0].naam], ['volgorde', [[10], [5], []], 'Kook de penne'], 'zonder tijden per stap: jouw volgorde, met de tijden uit je tekst als timer');

    // 200 g penne in huis. Voor vier is er 300 nodig: er hoort precies 100 g op de lijst. Van courgette is geen prijs bekend.
    await p.doe(invullen.voorraad(p.stand(), { ingredientId: id('Penne'), naam: 'Penne', hoeveelheid: { aantal: 200, eenheid: 'g' }, plaats: 'voorraadkast', gebruikVoor: null, eerstOp: false }, null, VANDAAG).wijzigingen || []);
    await p.doe(['Penne', 'Halfvolle melk', 'Olijfolie'].reduce(function (uit, n) { return uit.concat(invullen.prijs(p.stand(), { ingredientId: id(n), winkel: 'ah', naam: n, inhoud: { aantal: n === 'Penne' ? 500 : 1000, eenheid: ING.get(id(n)).eenheid }, prijs: { cent: 200, per: 'verpakking', soort: 'normaal' } }, null, VANDAAG)); }, []));
    const plan = W.zet({ week: WEEK, eters: 4, kookzin: null, momenten: {} }, 'do-diner', { wat: 'maken', recept: { id: b.recordId, versie: 1, variant: null, naam: r.naam } });
    await p.doe(weekmenu.bewaar(p.stand(), plan, null, VANDAAG, keuken.bron ? FE.reken.prijsbron.controleer(keuken.bron(p.stand()).lees()) : LEEG));
    const bon = weekmenu.bon(p.stand(), WEEK);
    t.gelijk([bon.volledig, bon.ontbreekt], [false, [id('Courgette')]], 'onbekend blijft onbekend en telt niet als nul');

    // Een nieuwe versie: meer penne. Wat op het menu staat verandert alleen als je dat kiest.
    const wijzig = E.uitRecept(weekmenu.recepten(p.stand()).find(function (x) { return x.id === b.recordId; }), false, kaart(p.stand()));
    t.gelijk([wijzig.receptId, wijzig.tekst, wijzig.stappen[1].tekst], [b.recordId, T34, 'Snijd ½ courgette in blokjes en bak ze 5 minuten in de olie.']);
    wijzig.regels[2].aantal = 180;
    t.gelijk(E.gepland(p.stand(), b.recordId, VANDAAG).map(function (x) { return [x.id, x.versie]; }), [['do-diner', 1]]);
    const zonder = E.bewaar(p.stand(), wijzig, O);
    t.gelijk(W.moment(weekmenu.lees(invullen.schijn(p.stand(), zonder.wijzigingen), WEEK), 'do-diner').recept.versie, 1, 'zonder jouw ja blijft de geplande maaltijd gelijk');
    const met = E.bewaar(p.stand(), wijzig, Object.assign({ toekomst: true }, O));
    await p.doe(met.wijzigingen);
    t.gelijk([W.moment(weekmenu.lees(p.stand(), WEEK), 'do-diner').recept.versie, per(weekmenu.zoeker(p.stand())(b.recordId, 1), 2)[2][1], per(weekmenu.zoeker(p.stand())(b.recordId, 2), 2)[2][1]], [2, 150, 180], 'versie 1 is nog precies zoals hij was');
  });

  test('ER01', 'De lezer begrijpt verschillende websites en vraagt wat niet duidelijk is', function (t) {
    const a = L.lees('https://www.voorbeeld.nl/r\nKip uit de oven met krieltjes\n4 personen | 20 min. bereiden | 40 min. oventijd\nDit heb je nodig\n• 600 gram kipfilet, in stukken\n• 1 kg krieltjes\n• 2-3 paprika’s\n• 1 grote ui\n• 1 blik tomatenblokjes (400 g)\n• 2 tl paprikapoeder\n• snufje saffraan\nAan de slag\nVerwarm de oven voor op 200 graden.\nMeng alles in een ovenschaal.\nVoedingswaarden\n540 kcal', []);
    t.gelijk([a.naam, a.porties, a.tijd, a.link, a.stappen.length, a.overig], ['Kip uit de oven met krieltjes', 4, { actief: 20, totaal: 60 }, 'https://www.voorbeeld.nl/r', 2, ['540 kcal']]);
    t.gelijk(a.regels.map(function (r) { return [r.naam, r.aantal, !!r.vraag]; }), [['Kipfilet', 600, false], ['Krieltjes', 1000, false], ['Paprika', null, true], ['Uien', 1, false], ['Tomatenblokjes', 400, false], ['Paprikapoeder', null, true], ['Saffraan', null, true]]);
    const b = L.lees('Snelle omelet\n3 eieren\n30 g boter\nKlop de eieren los.\nBak het ei in 4 minuten gaar.', []);
    t.gelijk([b.naam, b.porties, b.regels.length, b.stappen.length], ['Snelle omelet', null, 2, 2], 'zonder kopjes, en zonder porties');
    t.gelijk(E.mist(E.uitTekst('Snelle omelet\n3 eieren', []), ING)[0], { plek: 'porties', tekst: 'Voor hoeveel personen is dit recept?' });
    t.waar(/2 tot 4/.test(L.lees('Soep\nVoor 2-4 personen\n1 ui', []).portiesVraag), 'een bereik is een vraag');
    [['1 ½ paprika', 1.5], ['1/2 paprika', 0.5], ['anderhalve paprika', 1.5], ['¼ courgette', 0.25], ['1,5 dl melk', 150], ['2 el olijfolie', 30], ['1 tl olijfolie', 5], ['0,5 kg aardappelen', 500]].forEach(function (x) { const r = L.regel(x[0], []); t.gelijk([x[0], r.aantal, r.vraag], [x[0], x[1], null]); });
    t.gelijk(['1 blik pastasaus', '200 g chocoladereep'].map(function (x) { return L.regel(x, []).naam === 'Penne'; }), [false, false]);
    t.gelijk([L.lees('', []).regels, L.lees('<img src=x onerror=alert(1)>', []).regels.length], [[], 0], 'lege of vreemde tekst is gewoon tekst');
  });

  test('ER02', 'Stappen: een hele hoeveelheid schaalt mee, een deel ervan blijft jouw tekst', function (t) {
    const regels = ['2 el olijfolie', '1 ui', '400 g penne'].map(function (x) { return L.regel(x, []); });
    t.gelijk(L.koppel('Bak 1 ui in 1 el olijfolie en kook 400 gram penne.', regels, []), 'Bak {Uien} in 1 el olijfolie en kook {Penne}.');
    t.gelijk(L.koppel('Kook de penne. Meng 14 uien niet.', regels, []), 'Kook de penne. Meng 14 uien niet.');
    const x = regels.map(function (r) { return { ingredientId: r.ingredientId }; });
    t.gelijk(L.genoemd('Kook de penne en fruit de ui.', x, { 'ingredient:uien': 'ui' }, function (i) { return ING.get(i).naam; }), ['ingredient:uien', 'ingredient:penne']);
    t.gelijk(L.genoemd('Dep de buitenkant droog.', x, { 'ingredient:uien': 'ui' }, function (i) { return ING.get(i).naam; }), [], 'een stuk van een ander woord telt niet');
  });

  test('ER03', 'Tijden per stap geven een echte planning. De oven en de enige pit worden niet dubbel gebruikt', function (t) {
    const c = E.nieuw({ naam: 'Proef', porties: 2, regels: [L.regel('500 g krieltjes', []), L.regel('200 g kipfilet', [])], spullen: ['koekenpan', 'ovenschaal', 'oven'],
      stappen: [{ tekst: 'Zet de krieltjes in de oven.', bezig: 3, wacht: 30, tegelijk: false }, { tekst: 'Bak de kip in een koekenpan.', bezig: 8, wacht: null, tegelijk: true }, { tekst: 'Schep op.', bezig: 2, wacht: null, tegelijk: false }] });
    const v = E.naarVersie(c, function (r) { return r.ingredientId; }, ING);
    t.gelijk([v.tijd, v.pitten, v.kook[0].met], [{ actief: 13, totaal: 43, extra: 0 }, 1, ['oven']]);
    const r = recept.maak(Object.assign({ id: 'eigenrecept:x', eigen: true, varianten: [] }, v, { versie: 1 }), null);
    const k = koken.bereidVoor(r, 2, FE.gegevens.spullen.AANGENOMEN, 1);
    t.gelijk([k.bron, k.duur, koken.controleer ? k.taken.map(function (x) { return x.op; }) : null], ['tijden', 35, ['oven', 'pit', null]], 'de kip bakt terwijl de oven werkt');
    t.gelijk(k.taken.map(function (x) { return x.timers; }), [[30], [], []], 'alleen de wachttijd die jij invulde');
  });

  test('ER04', 'Nieuw product: met prijs en wat erin zit. Zonder die gegevens blijft het zichtbaar onbekend en gaat je dieet voor', async function (t) {
    const p = await eigen();
    await p.doe(weekmenu.zetProfiel(p.stand(), { dieet: 'vegetarisch' }));
    const maak = async function (dier) {
      const r = Object.assign(E.legeRegel(), { naam: dier ? 'Saffraan' : 'Wonderblokjes', zeker: true, aantal: 1, eenheid: 'g', nieuw: { eenheid: 'g', bederfelijk: false, dier: dier, prijs: dier ? { winkel: 'jumbo', aantal: 2, eenheid: 'g', cent: 399 } : null } });
      const c = E.nieuw({ naam: 'Rijst met ' + r.naam, porties: 2, regels: [L.regel('150 g rijst', []), r], stappen: [E.legeStap('Kook de rijst.')], actief: 5, totaal: 20 });
      t.gelijk(E.mist(c, kaart(p.stand())), []);
      const b = E.bewaar(p.stand(), c, O);
      await p.doe(b.wijzigingen);
      return { c: c, r: weekmenu.zoeker(p.stand())(b.recordId, 1) };
    };
    const a = await maak([]);
    const b = await maak(null);
    const ctx = weekmenu.context(p.stand(), WEEK, VANDAAG, FE.reken.prijsbron.controleer(keuken.bron(p.stand()).lees()));
    const oordeel = function (r) { const u = []; geschikt.etenswaar(r, ctx, function (code, x) { u.push(code); }, []); return u; };
    t.gelijk([oordeel(a.r), oordeel(b.r)], [[], ['onbekend']]);
    t.waar(E.letOp(b.c, kaart(p.stand())).some(function (x) { return /wonderblokjes/.test(x); }));
    t.gelijk([ctx.levering.artikelen.filter(function (x) { return x.ingredientId === id('Saffraan'); }).length, ctx.levering.artikelen.filter(function (x) { return x.ingredientId === id('Wonderblokjes'); }).length], [1, 0], 'geen verzonnen prijs');
    t.gelijk(recept.voeding(a.r, ctx.ingredienten).eiwit === 0, false, 'onbekende voeding wordt geen nul');
  });

  test('ER05', 'Verwijderen: alleen gebruikt in een week, dan archief. Terugzetten kan. Oude weken blijven kloppen', async function (t) {
    const p = await eigen();
    const r = E.bewaar(p.stand(), bevestig(E.uitTekst(T34, [])), O);
    await p.doe(r.wijzigingen);
    t.waar(weekmenu.recepten(p.stand()).some(function (x) { return x.id === r.recordId; }));
    t.gelijk(E.verwijder(p.stand(), r.recordId).archief, false);
    await p.doe(weekmenu.bewaar(p.stand(), W.zet({ week: WEEK, eters: 2, kookzin: null, momenten: {} }, 'ma-diner', { wat: 'maken', recept: { id: r.recordId, versie: 1, variant: null, naam: 'Romige pasta met courgette' } }), null, VANDAAG, LEEG));
    const v = E.verwijder(p.stand(), r.recordId);
    await p.doe(v.wijzigingen);
    t.gelijk([v.archief, weekmenu.recepten(p.stand()).some(function (x) { return x.id === r.recordId; }), E.archief(p.stand()).length, weekmenu.zoeker(p.stand())(r.recordId, 1).naam], [true, false, 1, 'Romige pasta met courgette']);
    await p.doe(E.zetTerug(p.stand(), r.recordId));
    t.gelijk([E.archief(p.stand()).length, weekmenu.recepten(p.stand()).some(function (x) { return x.id === r.recordId; })], [0, true]);
  });

  test('ER06', 'Dupliceren laat het ingebouwde gerecht met rust en neemt alles over, ook hoe je het kookt', function (t) {
    const penne = recept.maak(FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === 'recept:penne-tomaat'; }), null);
    const voor = JSON.stringify(penne);
    const c = E.uitRecept(penne, true, ING);
    t.gelijk([c.receptId, c.van, c.regels.length, E.mist(c, ING)], [null, { id: 'recept:penne-tomaat', naam: penne.naam }, penne.ingredienten.length, []]);
    c.regels[0].aantal = 999;
    const r = recept.maak(Object.assign({ id: 'eigenrecept:y', eigen: true, varianten: [] }, E.naarVersie(c, function (x) { return x.ingredientId; }, ING), { versie: 1 }), null);
    t.gelijk([JSON.stringify(penne) === voor, r.ingredienten[0].aantal], [true, 999]);
    const k = koken.bereidVoor(r, 2, FE.gegevens.spullen.AANGENOMEN, 1);
    t.waar(k.bron === 'tijden' && k.duur > 0 && k.taken.length === penne.stappen.length, 'de kopie heeft ook een planning');
  });

  test('ER07', 'Veel versies passen in je spreadsheet. Een versie waar een week naar verwijst gaat nooit weg', async function (t) {
    const p = await eigen();
    const c = bevestig(E.uitTekst(T34 + '\nLange uitleg. '.repeat(120), []));
    const r = E.bewaar(p.stand(), c, O);
    await p.doe(r.wijzigingen);
    await p.doe(weekmenu.bewaar(p.stand(), W.zet({ week: WEEK, eters: 2, kookzin: null, momenten: {} }, 'ma-diner', { wat: 'maken', recept: { id: r.recordId, versie: 1, variant: null, naam: 'Romige pasta met courgette' } }), null, VANDAAG, LEEG));
    for (let i = 0; i < 14; i++) await p.doe(E.bewaar(p.stand(), Object.assign({}, c, { receptId: r.recordId, naam: 'Versie ' + i, regels: c.regels.slice() }), O).wijzigingen);
    const v = p.stand().records.get(r.recordId).velden.versies;
    t.gelijk([v[0].versie, v[v.length - 1].versie, v[v.length - 1].naam], [1, 15, 'Versie 13']);
    t.waar(v.length < 15 && JSON.stringify(v).length < 40000, 'hooguit één cel vol, nu ' + JSON.stringify(v).length);
  });

  test('ER08', 'Concepten staan alleen op dit apparaat en gaan nooit naar je spreadsheet', async function (t) {
    const p = await eigen();
    const o = p.blad.opslag;
    const c = E.uitTekst(T34, []);
    await E.bewaarConcept(o, c, 5);
    await E.bewaarConcept(o, Object.assign({}, c, { naam: 'Anders' }), 6);
    t.gelijk([(await E.leesConcepten(o)).map(function (x) { return [x.naam, x.gewijzigd]; }), p.blad.wachtend, p.stand().records.size], [[['Anders', 6]], 0, 0]);
    await E.wisConcept(o, c.id);
    t.gelijk(await E.leesConcepten(o), []);
  });
})();
