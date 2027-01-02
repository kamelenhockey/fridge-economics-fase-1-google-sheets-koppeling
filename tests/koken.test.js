/* Koken: de planning per stap, timers, achterlopen en herladen (T38), en de verzameling recepten. */
(function () {
  'use strict';

  const { koken, kooksessie: K, recept } = FE.plan;
  const RECEPTEN = FE.gegevens.recepten.RECEPTEN.map(function (r) { return recept.maak(r); });
  const ING = FE.gegevens.ingredienten.PER_ID;
  const { AANGENOMEN, STUDENT, PER_ID } = FE.gegevens.spullen;
  const MIN = K.MIN;
  const NU = Date.UTC(2027, 0, 4, 17, 0);
  const min = function (ms) { return (ms - NU) / MIN; };
  const van = function (id) { return RECEPTEN.find(function (r) { return r.id === 'recept:' + id; }); };
  const alle = function () { return RECEPTEN.reduce(function (l, r) { return l.concat(recept.manieren(r)); }, []); };
  const naamVan = function (r) { return r.id + (r.variant ? '/' + r.variant : ''); };
  function sessie(id, porties, start) { const r = van(id); return K.begin({ id: 'a', naam: r.naam, recept: { id: r.id, versie: 1 }, porties: porties || 1, pitten: 4, plan: koken.bereidVoor(r, porties || 1, AANGENOMEN), start: start }, NU); }
  const taak = function (s, naam) { return s.taken.find(function (t) { return t.naam === naam; }); };

  test('T38', 'Twee timers, één op pauze, vijf minuten achter en herladen: alles klopt daarna nog, en niets wordt langer gekookt', function (t) {
    let s = sessie('penne-tomaat');
    const nummers = s.taken.map(function (x) { return [x.nr, x.id]; });
    const water = taak(s, 'Water opzetten');
    const saus = taak(s, 'Saus pruttelen');
    const penne = taak(s, 'Penne koken');
    s = K.startTimer(s, water.id, 6, water.wek, NU + MIN);
    s = K.startTimer(s, saus.id, 10, saus.wek, NU + 2 * MIN);
    s = K.pauzeer(s, 't1', NU + 3 * MIN);
    t.gelijk([K.rest(K.timer(s, 't1'), NU + 30 * MIN) / MIN, K.rest(K.timer(s, 't2'), NU + 4 * MIN) / MIN], [4, 8], 'een timer op pauze staat stil, de andere loopt door');
    const voor = K.verwacht(s, NU + 4 * MIN);
    // De stap waar het water voor nodig is komt vijf minuten later. De lopende saus blijft precies zoals hij is.
    const vooraf = K.klaar(K.klaar(s, taak(s, 'Ui en knoflook snijden').id, NU + 4 * MIN), taak(s, 'Ui en knoflook bakken').id, NU + 4 * MIN);
    t.gelijk(K.aanDeBeurt(vooraf, NU + 4 * MIN).id, penne.id);
    const a = K.achter(vooraf, 5, NU + 4 * MIN);
    t.gelijk(K.timer(a.sessie, 't2'), K.timer(s, 't2'), 'de lopende timer is niet veranderd');
    t.gelijk(a.verschoven.map(function (x) { return x.naam; }).sort(), ['Alles mengen', 'Penne afgieten', 'Penne koken']);
    t.gelijk((a.naar - a.van) / MIN, 5);
    a.sessie.taken.forEach(function (x, i) { t.gelijk([x.bezig, x.wacht, x.timers], [s.taken[i].bezig, s.taken[i].wacht, s.taken[i].timers], 'kooktijd van ' + x.naam); });
    t.waar(voor.tafel <= a.naar);
    // Herladen na zes minuten: de saus is intussen afgegaan, het water staat nog op pauze.
    const na = K.lees(JSON.parse(JSON.stringify(a.sessie)), NU + 14 * MIN);
    t.gelijk(na, a.sessie);
    t.gelijk(na.taken.map(function (x) { return [x.nr, x.id]; }), nummers, 'dezelfde stapnummers');
    t.gelijk([K.rest(K.timer(na, 't1'), NU + 14 * MIN) / MIN, K.afgegaan(K.timer(na, 't2'), NU + 11 * MIN), K.afgegaan(K.timer(na, 't2'), NU + 14 * MIN), K.rest(K.timer(na, 't2'), NU + 14 * MIN) / MIN], [4, false, true, -2]);
    const verder = K.hervat(na, 't1', NU + 14 * MIN);
    t.gelijk([min(K.timer(verder, 't1').eind), K.hervat(verder, 't1', NU + 15 * MIN)], [18, verder], 'hervatten telt vanaf nu, en maar één keer');
    const gezien = K.gezien(verder, 't2', NU + 14 * MIN);
    t.gelijk([K.taak(gezien, saus.id).af === NU + 14 * MIN, K.timer(gezien, 't2').staat], [true, 'gezien']);
  });

  test('KO01', 'De planning van elk recept: geen twee dingen tegelijk voor jou, nooit meer pitten dan je hebt, en alles in de goede volgorde', function (t) {
    alle().forEach(function (r) {
      [[AANGENOMEN, 1], [AANGENOMEN, 4], [STUDENT, 2]].forEach(function (x) {
        const p = koken.bereidVoor(r, x[1], x[0]);
        t.gelijk([p.bron, koken.controleer(p.taken)], ['tijden', []], naamVan(r));
        const per = new Map(p.taken.map(function (y) { return [y.id, y]; }));
        p.taken.forEach(function (a) {
          t.gelijk(a.eind - a.begin, a.bezig + a.wacht, naamVan(r) + ': ' + a.naam);
          t.waar(a.begin >= 0 && a.eind <= p.duur);
          a.na.forEach(function (n) { t.waar(per.get(n).eind <= a.begin, naamVan(r) + ': ' + a.naam + ' begint te vroeg'); });
          p.taken.forEach(function (b) { if (a !== b && a.bezig && b.bezig) t.waar(a.begin + a.bezig <= b.begin || b.begin + b.bezig <= a.begin, naamVan(r) + ': ' + a.naam + ' en ' + b.naam + ' tegelijk'); });
          ['pit', 'oven'].forEach(function (op) { t.waar(p.taken.filter(function (b) { return b.op === op && b.begin <= a.begin && b.eind > a.begin; }).length <= (op === 'oven' ? 1 : x[0].kookplaat.aantal), naamVan(r) + ': te veel op de ' + op); });
        });
      });
    });
  });

  test('KO02', 'De tijden per stap passen bij wat het recept belooft. Alles wat erin gaat, komt precies in de stappen terug', function (t) {
    alle().forEach(function (r) {
      const p = koken.bereidVoor(r, 1, AANGENOMEN);
      const bezig = p.taken.reduce(function (n, x) { return n + x.bezig; }, 0);
      t.waar(Math.abs(p.duur - r.tijd.totaal) <= 5, naamVan(r) + ' duurt ' + p.duur + ' in plaats van ' + r.tijd.totaal);
      t.waar(bezig <= r.tijd.actief + 4 && bezig >= r.tijd.actief - 5, naamVan(r) + ' vraagt ' + bezig + ' in plaats van ' + r.tijd.actief);
      const tekst = p.taken.map(function (x) { return x.tekst; }).join(' ');
      const namen = r.ingredienten.map(function (x) { return '{' + ING.get(x.ingredientId).naam + '}'; });
      t.gelijk(namen.filter(function (n) { return tekst.indexOf(n) === -1; }), [], naamVan(r) + ' mist');
      t.gelijk((tekst.match(/\{[^}]+\}/g) || []).filter(function (n) { return namen.indexOf(n) === -1; }), [], naamVan(r) + ' noemt te veel');
      p.taken.forEach(function (x) { x.met.forEach(function (m) { t.waar(PER_ID.has(m), naamVan(r) + ': ' + m); }); if (x.wacht) t.waar(x.wek, naamVan(r) + ': wachten zonder timer bij ' + x.naam); });
    });
  });

  test('KO03', 'Meer eters geeft meer snijwerk, maar geen minuut meer kook- of baktijd. Alleen een extra ronde duurt langer', function (t) {
    const een = koken.bereidVoor(van('penne-tomaat'), 1, AANGENOMEN);
    const zes = koken.bereidVoor(van('penne-tomaat'), 6, AANGENOMEN);
    const som = function (p, k) { return p.taken.reduce(function (n, x) { return n + x[k]; }, 0); };
    t.gelijk([som(zes, 'wacht') - som(een, 'wacht'), som(zes, 'bezig') - som(een, 'bezig')], [0, 8]);
    alle().forEach(function (r) { const a = koken.bereidVoor(r, 1, AANGENOMEN).taken; koken.bereidVoor(r, 6, AANGENOMEN).taken.forEach(function (x) { const y = a.find(function (z) { return z.id === x.id; }); t.gelijk(x.wacht, y.wacht, naamVan(r)); }); });
  });

  test('KO04', 'Terugrekenen vanaf je eettijd: haalbaar geeft een begintijd, onhaalbaar de eerste tijd die wel kan', function (t) {
    const p = koken.bereidVoor(van('ovenschotel-feta'), 1, AANGENOMEN);
    const ver = K.aanTafelOm(p.duur, NU + 90 * MIN, NU);
    t.gelijk([ver.kan, min(ver.start) + p.duur], [true, 90]);
    const kort = K.aanTafelOm(p.duur, NU + 20 * MIN, NU);
    t.gelijk([kort.kan, min(kort.eerst)], [false, p.duur]);
    t.gelijk(K.aanTafelOm(null, NU + 20 * MIN, NU).kan, null, 'zonder bekende duur beloven we niets');
    // De oven en het snijden lopen gelijk op. De schaal staat precies in de oven tot je aan tafel gaat.
    const oven = p.taken.find(function (x) { return x.wek === 'Oven voorverwarmen'; });
    const snij = p.taken.find(function (x) { return x.naam === 'Groente snijden'; });
    t.waar(oven.begin < snij.eind && snij.begin < oven.eind, 'snijden terwijl de oven warm wordt');
    t.gelijk(p.taken.find(function (x) { return x.naam === 'In de oven'; }).eind, p.duur);
  });

  test('KO05', 'Zonder betrouwbare tijden blijft de volgorde staan. Alleen een tijd die in de tekst staat, staat klaar als timer', function (t) {
    t.gelijk(['bak tien tot twaalf minuten', 'laat een kwartier staan', 'de laatste vijf minuten erbij', 'een uur', '1,5 uur in de oven', '5-7 min bakken', 'snijd 2 uien', 'klein half uurtje'].map(koken.tijdenIn), [[10], [15], [], [60], [90], [5], [], []]);
    const r = { id: 'x', naam: 'X', porties: 2, ingredienten: [], stappen: ['Snijd alles.', 'Kook acht minuten.'], tijd: { actief: null, totaal: null } };
    const p = koken.bereidVoor(r, 2, AANGENOMEN);
    t.gelijk([p.bron, p.duur, p.taken.map(function (x) { return [x.id, x.na, x.timers, x.begin]; })], ['volgorde', null, [['s1', [], [], null], ['s2', ['s1'], [8], null]]]);
    const s = K.begin({ id: 'b', naam: 'X', recept: { id: 'x' }, porties: 2, plan: p }, NU);
    t.gelijk([s.tafel, K.verwacht(s, NU).tafel, K.aanDeBeurt(s, NU).id, K.achter(s, 5, NU).naar], [null, null, 's1', null]);
    let fout = '';
    try { koken.plan([{ id: 'a', na: ['b'], bezig: 1, wacht: 0 }, { id: 'b', na: ['a'], bezig: 1, wacht: 0 }], { pit: 1 }); } catch (e) { fout = e.message; }
    t.waar(/kring/.test(fout), 'stappen in een kring worden geweigerd');
  });

  test('KO06', 'Timers: zelf langer of korter zetten, stoppen, een eigen timer en geen dubbele start', function (t) {
    let s = sessie('ovenschotel-feta');
    const o = taak(s, 'In de oven');
    s = K.startTimer(s, o.id, 35, o.wek, NU);
    t.gelijk(K.startTimer(s, o.id, 35, o.wek, NU + 5000), s, 'nog een keer tikken start geen tweede');
    s = K.startTimer(s, null, 3, 'Thee', NU);
    s = K.verzet(s, 't1', 5, NU);
    s = K.verzet(s, 't2', -2, NU);
    t.gelijk([min(K.timer(s, 't1').eind), min(K.timer(s, 't2').eind), K.timer(s, 't2').taak], [40, 1, null]);
    t.gelijk(min(K.timer(K.verzet(s, 't2', -5, NU + MIN / 2), 't2').eind), 0.5, 'korter dan nu kan niet');
    t.gelijk(min(K.timer(K.verzet(s, 't2', 2, NU + 3 * MIN), 't2').eind), 5, 'na afloop telt erbij vanaf nu');
    const p = K.verzet(K.pauzeer(s, 't1', NU), 't1', -10, NU);
    t.gelijk([K.timer(p, 't1').staat, K.timer(p, 't1').rest / MIN], ['pauze', 30]);
    s = K.stop(s, 't2');
    t.gelijk([s.timers.filter(K.actief).length, K.startTimer(s, null, 0, 'Nul', NU) === s], [1, true]);
    s = K.klaar(s, o.id, NU + 30 * MIN);
    t.gelijk([s.timers.filter(K.actief).length, K.taak(K.nietKlaar(s, o.id), o.id).af], [0, null], 'een stap afronden stopt zijn timer');
  });

  test('KO07', 'Bekijken verandert niets, en loopt iets vanzelf uit dan schuift alleen wat ervan afhangt', function (t) {
    const s = sessie('zalm-broccoli', 2);
    t.gelijk([K.naar(s, 3).taken, K.naar(s, 3).timers, K.naar(s, 99).stap, K.naar(s, -1).stap], [s.taken, s.timers, s.taken.length, 0]);
    t.gelijk(K.verwacht(s, null).tafel, s.tafel, 'zonder oponthoud klopt de planning met zichzelf');
    const v = K.verwacht(s, NU + 10 * MIN);
    t.waar(v.tafel > s.tafel, 'tien minuten niets doen maakt het later');
    // Losse taken: de zalm hangt niet af van de aardappels.
    const voor = K.klaar(K.klaar(s, taak(s, 'Aardappels schillen').id, NU + 7 * MIN), taak(s, 'Broccoli snijden').id, NU + 11 * MIN);
    const u = K.verwacht(voor, NU + 11 * MIN);
    t.waar(u.taken.get(taak(s, 'Zalm bakken').id).begin >= taak(s, 'Zalm bakken').begin);
  });

  test('KO07b', 'Ben je sneller klaar, dan begint de volgende stap meteen. Koos je zelf een eettijd, dan blijft die staan', function (t) {
    const ga = function (vast) { const r = van('havermout-appel'); let s = K.begin({ id: 'a', naam: 'x', recept: {}, porties: 1, vast: vast, plan: koken.bereidVoor(r, 1, AANGENOMEN) }, NU); s = K.klaar(s, s.taken[0].id, NU + MIN); s = K.klaar(s, s.taken[1].id, NU + 2 * MIN); return K.verwacht(s, NU + 2 * MIN); };
    t.gelijk([min(ga(false).tafel), min(ga(false).taken.get('s3').begin), min(ga(true).tafel)], [3, 2, 9]);
    t.gelijk([['Courgette', 0.5], ['Courgette', 1], ['Eieren', 3], ['Brood', 2], ['Groentebouillon', 1], ['Appels', 1.5]].map(function (x) { return recept.inWoorden(ING.get(FE.kern.soorten.ingredientId(x[0])), { aantal: x[1], eenheid: 'stuks' }).replace(/\u00a0/g, ' '); }), ['½ courgette', '1 courgette', '3 eieren', '2 sneetjes brood', '1 blokje groentebouillon', '1½ appels']);
  });

  test('KO08', 'Een bewaarde sessie die niet klopt of te oud is, wordt niet geopend', function (t) {
    const s = sessie('penne-tomaat');
    t.gelijk([K.lees(null, NU), K.lees('x', NU), K.lees({ id: 'a' }, NU), K.lees(s, NU + 26 * 60 * MIN), K.lees(Object.assign({}, s, { timers: [{ id: 't1', staat: 'loopt', eind: 'straks' }] }), NU)], [null, null, null, null, null]);
    t.gelijk(K.lees(s, NU + 3 * 60 * MIN), s);
  });

  test('V01', 'De verzameling: 24 avondmaaltijden, 10 ontbijten en 12 lunches, elk met een eigen kenmerk en echt verschillend', function (t) {
    const tel = {};
    RECEPTEN.forEach(function (r) { r.soorten.forEach(function (x) { tel[x] = (tel[x] || 0) + 1; }); });
    t.waar(tel.diner >= 24 && tel.ontbijt >= 10 && tel.lunch >= 12, JSON.stringify(tel));
    ['id', 'naam'].forEach(function (k) { t.gelijk(new Set(RECEPTEN.map(function (r) { return r[k]; })).size, RECEPTEN.length, k); });
    // Een andere portiegrootte of naam is geen nieuw gerecht: vergelijk wat erin zit per portie, zonder de aantallen.
    const inhoud = new Map();
    RECEPTEN.forEach(function (r) {
      const s = r.ingredienten.map(function (x) { return x.ingredientId; }).sort();
      inhoud.forEach(function (y, naam) {
        const samen = s.filter(function (x) { return y.s.indexOf(x) !== -1; }).length / new Set(s.concat(y.s)).size;
        t.waar(samen < 0.75 || y.r.bereiding !== r.bereiding, r.naam + ' lijkt te veel op ' + naam);
      });
      inhoud.set(r.naam, { s: s, r: r });
    });
    const families = function (soort) { return new Set(RECEPTEN.filter(function (r) { return r.soorten.indexOf(soort) !== -1; }).map(function (r) { return r.familie; })).size; };
    t.waar(families('diner') >= 24 && families('ontbijt') >= 9 && families('lunch') >= 12, [families('diner'), families('ontbijt'), families('lunch')].join());
  });

  test('V02', 'Elk recept is echt te maken: hoeveelheden, tijden, spullen, kenmerken en een tekening', function (t) {
    const C = FE.gegevens.weekdemo.CATALOGUS;
    RECEPTEN.forEach(function (r) {
      t.waar(r.versie === 1 && r.porties >= 1 && r.smaken.length && r.keuken && r.gerecht && r.hoofd && r.afwas.length && r.stappen.length >= 2, r.naam);
      t.waar(r.tijd.actief > 0 && r.tijd.totaal >= r.tijd.actief, r.naam);
      t.waar(r.beeld && r.beeld.vorm && r.beeld.stukjes.length, r.naam + ' heeft geen tekening');
      r.ingredienten.forEach(function (x) {
        const i = ING.get(x.ingredientId);
        t.waar(i && x.aantal > 0 && FE.reken.eenheden.naarBasis(x, i) != null, r.naam + ': ' + x.ingredientId);
        t.waar(C[i.naam], r.naam + ': ' + i.naam + ' is niet te koop in het voorbeeld');
      });
      r.spullen.forEach(function (x) { t.waar(PER_ID.has(x[0]), r.naam + ': ' + x[0]); });
      const drie = recept.hoeveelheden(r, 3);
      r.ingredienten.forEach(function (x, i) { const n = drie[i].hoeveelheid.aantal; t.waar(x.heel ? n === Math.ceil(x.aantal * 3 / r.porties) : Math.abs(n - x.aantal * 3 / r.porties) < 0.01, r.naam + ' voor drie: ' + x.ingredientId); });
      const v = recept.voeding ? recept.voeding(r, ING) : null;
      if (v && v.kcal != null) t.waar(v.kcal > 150 && v.kcal < 1200, r.naam + ': ' + v.kcal + ' kcal per portie');
    });
    const namen = Object.keys(C);
    const meer = namen.filter(function (n) { const w = {}; C[n].forEach(function (x) { w[x[0]] = (w[x[0]] || 0) + 1; }); return w.ah > 1 || w.jumbo > 1; });
    const prijs = namen.filter(function (n) { const l = C[n]; return l.some(function (x) { return l.some(function (y) { return x[0] !== y[0] && x[1] === y[1] && x[2] !== y[2]; }); }); });
    t.waar(meer.length >= 10 && prijs.length >= 10, 'keuze in verpakkingen ' + meer.length + ', verschil tussen winkels ' + prijs.length);
  });

  test('V03', 'Genoeg te kiezen: met een gewone keuken, zonder vlees of vis, snel en uitgebreid', function (t) {
    const diners = RECEPTEN.filter(function (r) { return r.soorten.indexOf('diner') !== -1; });
    const tel = function (f) { return diners.filter(f).length; };
    const vega = function (r) { return r.ingredienten.every(function (x) { const d = ING.get(x.ingredientId).dier || []; return d.indexOf('vlees') === -1 && d.indexOf('vis') === -1; }); };
    t.waar(tel(function (r) { return recept.manieren(r).some(function (x) { return !FE.plan.geschikt.past(x, 2, STUDENT).redenen.length; }); }) >= 10, 'kleine keuken');
    t.waar(tel(function (r) { return recept.manieren(r).some(vega); }) >= 10, 'vegetarisch');
    t.waar(tel(function (r) { return r.tijd.totaal <= 20; }) >= 5, 'snel');
    t.waar(tel(function (r) { return r.tijd.totaal >= 35 || r.techniek >= 2; }) >= 4, 'uitgebreid');
    ['ontbijt', 'lunch'].forEach(function (s) { t.waar(RECEPTEN.filter(function (r) { return r.soorten.indexOf(s) !== -1 && vega(r); }).length >= 6, s + ' vegetarisch'); });
  });
})();
