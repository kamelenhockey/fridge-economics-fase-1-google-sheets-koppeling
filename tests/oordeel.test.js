/* Beoordelingen en wat de app ervan leert (T35). Alles lokaal uitgerekend, met een vaste grens, en jouw eigen instellingen gaan voor. */
(function () {
  'use strict';

  const { oordelen: O, weekmenu, invullen, administratie } = FE.gegevens;
  const { leren, meten, recept, week: W, geschikt, wensen } = FE.plan;
  const { soorten } = FE.kern;
  const WEEK = MAANDAG;
  const VANDAAG = '2026-12-29';
  const LEEG = FE.reken.prijsbron.controleer({ artikelen: [], aanbiedingen: [], bronnen: {} });
  const R = function (id) { return recept.maak(FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === 'recept:' + id; }), null); };
  const ING = FE.gegevens.ingredienten.PER_ID;
  const ALLE = FE.gegevens.recepten.RECEPTEN.map(function (r) { return recept.maak(r, null); });
  async function eigen() { const a = await maakApparaat(maakTestGoogle(), 'laptop', { klok: maakKlok() }); return { blad: a.blad, stand: function () { return a.blad.stand; }, doe: function (l) { return l.length ? a.blad.voerUit(l) : null; } }; }
  let n = 0;
  /** Zet een gegeten maaltijd in de historie en geeft het kenmerk. */
  async function eet(p, id, dag) {
    const r = R(id);
    const x = soorten.bereidingId(WEEK, 'los-t' + (++n));
    await p.doe(invullen.zet(p.stand(), 'bereiding', x, { week: WEEK, plek: null, eetmomentId: null, datum: dag || VANDAAG, naam: r.naam, receptId: r.id, receptversie: 1, familie: r.familie, porties: 2, eters: 2, gebruikt: [], tekort: [], koelkast: 0, vriezer: 0 }));
    return x;
  }
  const geef = async function (p, id, oordeel, redenen, dag) { const x = await eet(p, id, dag); await p.doe(O.bewaar(p.stand(), x, oordeel, redenen || [])); return x; };
  const score = function (p, r) { return meten.smaak(r, weekmenu.profiel(p.stand()), ING).score; };
  const rond = function (x) { return Math.round(x * 1000) / 1000; };
  const zonderEigen = function (smaak, al) { return ALLE.filter(function (r) { return r.smaken.indexOf(smaak) !== -1 && al.indexOf(r.id) === -1; }); };

  test('T35', 'Drie gerechten met dezelfde smaak lekker gevonden: licht effect, uit te zetten, te negeren en te herstellen. Afwas raakt je smaak niet, een blokkering wint altijd', async function (t) {
    const p = await eigen();
    const SMAAK = Object.keys(wensen.SMAKEN).find(function (s) { return new Set(ALLE.filter(function (r) { return r.smaken.indexOf(s) !== -1 && r.soorten.indexOf('diner') !== -1; }).map(function (r) { return r.keuken; })).size >= 4; });
    const keukens = new Set();
    const drie = ALLE.filter(function (r) { if (r.smaken.indexOf(SMAAK) === -1 || r.soorten.indexOf('diner') === -1 || keukens.has(r.keuken)) return false; keukens.add(r.keuken); return true; }).slice(0, 3);
    const ander = zonderEigen(SMAAK, drie.map(function (r) { return r.id; })).find(function (r) { return r.smaken.length; });
    const voor = score(p, ander);
    for (const r of drie.slice(0, 2)) await geef(p, r.id.slice(7), 'heerlijk');
    t.gelijk([rond(score(p, ander) - voor), O.gevolgen(p.stand(), wensen.LEEG.voorkeur).smaak], [0, {}], 'na twee gerechten nog geen algemene conclusie');
    t.waar(score(p, drie[0]) > meten.smaak(drie[0], wensen.profiel({}), ING).score, 'het gerecht zelf telt wel meteen');
    await geef(p, drie[2].id.slice(7), 'lekker');
    const g = O.gevolgen(p.stand(), wensen.LEEG.voorkeur);
    t.gelijk(g.smaak[SMAAK], 0.04);
    t.gelijk(g.gevolgen.find(function (x) { return x.sleutel === 'smaak:' + SMAAK; }).voorbeelden.length, 3, 'met de drie maaltijden erachter');
    const met = score(p, ander) - voor;
    t.waar(met >= 0.039 && met <= leren.SAMEN + 1e-9, 'voorzichtig en begrensd: ' + met);
    await p.doe(weekmenu.zetProfiel(p.stand(), { leren: false }));
    t.gelijk([rond(score(p, ander) - voor), O.lijst(p.stand()).length], [0, 3], 'leren uit: geen effect, beoordelingen bewaard');
    await p.doe(weekmenu.zetProfiel(p.stand(), { leren: true }));
    t.gelijk(rond(score(p, ander) - voor), rond(met), 'weer aan: precies hetzelfde effect');
    await p.doe(O.negeer(p.stand(), 'smaak:' + SMAAK, 'x', true));
    t.waar(!O.gevolgen(p.stand(), wensen.LEEG.voorkeur).smaak[SMAAK], 'genegeerd');
    await p.doe(O.negeer(p.stand(), 'smaak:' + SMAAK, 'x', false));
    t.gelijk(rond(score(p, ander) - voor), rond(met), 'hersteld');

    // Een pasta afgekeurd om de afwas: pasta, tomaat en Italiaans veranderen niet. Alleen de afwas van dit gerecht.
    const pasta = R('penne-tomaat');
    const buur = ALLE.find(function (r) { return r.id !== pasta.id && r.hoofd === pasta.hoofd; }) || ALLE.find(function (r) { return r.id !== pasta.id && r.gerecht.indexOf('pasta') !== -1; });
    const was = [score(p, pasta), score(p, buur)];
    await geef(p, 'penne-tomaat', 'liever', ['afwas']);
    const profiel = weekmenu.profiel(p.stand());
    t.gelijk([score(p, pasta), score(p, buur)], was, 'smaak onveranderd');
    t.gelijk([leren.erbij(pasta, profiel, 'afwas'), leren.erbij(buur, profiel, 'afwas'), leren.erbij(pasta, profiel, 'werk')], [2, 0, 0]);

    // Een blokkering staat boven elke score, ook van je lievelingsgerecht.
    const top = drie[0];
    const x = await geef(p, top.id.slice(7), 'nooit');
    const ctx = weekmenu.context(p.stand(), WEEK, VANDAAG, LEEG);
    const mag = function (r, c) { const u = []; geschikt.etenswaar(r, c, function (code) { u.push(code); }, []); return u; };
    t.waar(mag(top, ctx).length > 0, 'geblokkeerd');
    t.gelijk(top.ingredienten.filter(function (i) { return ctx.profiel.voorkeur.ingredient[i.ingredientId]; }), [], 'geen ingrediënt uitgesloten');
    await p.doe(O.bewaar(p.stand(), x, 'lekker', []));
    t.gelijk([mag(top, weekmenu.context(p.stand(), WEEK, VANDAAG, LEEG)), O.geblokkeerd(p.stand())], [[], []], 'je oordeel verbeteren haalt de blokkering weg');
  });

  test('LE01', 'Drie keer hetzelfde gerecht is geen drie gerechten. Gemengde meningen en redenen over één recept geven geen algemene conclusie', function (t) {
    const maak = function (i, oordeel, redenen, familie) { return { id: 'b' + i, datum: '2026-12-' + (10 + i), naam: 'G' + i, receptId: 'recept:' + (familie || 'g' + i), familie: familie || 'g' + i, oordeel: oordeel, redenen: redenen || [], kenmerken: { keuken: ['italiaans'], gerecht: ['pasta', 'eigen'], smaak: [] } }; };
    const doe = function (l, v) { const r = leren.bereken(l, { voorkeur: v }); return [r.keuken.italiaans || 0, r.gerecht.pasta || 0]; };
    t.gelijk(doe([maak(1, 'heerlijk', [], 'a'), maak(2, 'heerlijk', [], 'a'), maak(3, 'heerlijk', [], 'a')]), [0, 0]);
    t.gelijk(doe([maak(1, 'heerlijk'), maak(2, 'lekker'), maak(3, 'lekker')]), [0.06, 0.06]);
    t.gelijk(doe([maak(1, 'heerlijk'), maak(2, 'lekker'), maak(3, 'lekker'), maak(4, 'liever')]), [0, 0], 'één op de vier wijst de andere kant op');
    t.gelijk(doe([maak(1, 'heerlijk'), maak(2, 'lekker'), maak(3, 'lekker'), maak(4, 'lekker'), maak(5, 'liever')]), [0.06, 0.06]);
    t.gelijk(doe([maak(1, 'liever'), maak(2, 'liever'), maak(3, 'nooit')]), [-0.06, -0.06]);
    t.gelijk(doe([maak(1, 'liever', ['droog']), maak(2, 'liever', ['flauw']), maak(3, 'liever', ['werk'])]), [0, 0], 'te droog zegt iets over dat recept, niet over pasta');
    t.gelijk(doe([maak(1, 'heerlijk'), maak(2, 'lekker'), maak(3, 'lekker')], Object.assign({}, wensen.LEEG.voorkeur, { keuken: { italiaans: 'liever' } })), [0, 0.06], 'wat je zelf instelde gaat voor');
    t.waar(!leren.bereken([maak(1, 'heerlijk'), maak(2, 'lekker'), maak(3, 'lekker')], {}).gevolgen.some(function (x) { return x.waarde === 'eigen'; }));
    const r = leren.bereken([maak(1, 'heerlijk', [], 'a'), maak(2, 'liever', [], 'a'), maak(3, 'liever', ['afwas'], 'a')], {});
    t.gelijk([r.recept['recept:a'] || 0, r.afwas['recept:a']], [0, 2], 'gemiddelde van wat over de smaak ging');
  });

  test('LE02', 'De verschuiving is begrensd en doet niets als je zelf iets over dit gerecht instelde', function (t) {
    const r = R('penne-tomaat');
    const geleerd = { recept: {}, keuken: {}, gerecht: {}, smaak: {}, afwas: {}, werk: {} };
    geleerd.recept[r.id] = 0.2; geleerd.keuken[r.keuken] = 0.06; r.gerecht.forEach(function (g) { geleerd.gerecht[g] = 0.06; }); r.smaken.forEach(function (g) { geleerd.smaak[g] = 0.04; });
    const met = function (v) { return leren.verschuiving(r, { geleerd: geleerd, voorkeur: Object.assign({}, wensen.LEEG.voorkeur, v) }); };
    t.gelijk([met({}).recept, met({}).algemeen, rond(met({}).som)], [0.2, 0.1, 0.3]);
    t.gelijk(met({ recept: { 'recept:penne-tomaat': 'liever' } }).som, 0);
    t.waar(met({}).som < 0.35, 'nooit sterker dan een favoriet die je zelf koos');
  });

  test('LE03', 'Te kleine portie: pas na jouw ja een kwart meer, met meerprijs, en je eigen recept blijft zoals je het schreef', async function (t) {
    const p = await eigen();
    const x = await geef(p, 'penne-tomaat', 'lekker', ['portie']);
    const per = function (porties) { return recept.hoeveelheden(weekmenu.zoeker(p.stand())('recept:penne-tomaat', 1, null), porties)[0].hoeveelheid.aantal; };
    const voor = per(2);
    t.gelijk(O.groot(p.stand()), [], 'de reden alleen verandert niets');
    const r = weekmenu.zoeker(p.stand())('recept:penne-tomaat', 1, null);
    t.gelijk(O.meerprijs(r, 2, weekmenu.context(p.stand(), WEEK, VANDAAG, LEEG)).cent, null, 'onbekende prijs is geen nul');
    const lev = FE.gegevens.weekdemo.levering();
    const ctx = Object.assign({}, weekmenu.context(p.stand(), WEEK, VANDAAG, lev), { partijen: [] });
    const m = O.meerprijs(r, 2, ctx);
    t.waar(m.cent > 0 && m.cent < 300, 'meerprijs ' + JSON.stringify(m));
    await p.doe(O.zetGroter(p.stand(), 'recept:penne-tomaat', 'Penne', true));
    t.gelijk(per(2), voor * 1.25);
    const groter = weekmenu.zoeker(p.stand())('recept:penne-tomaat', 1, null);
    t.gelijk(O.meerprijs(groter, 2, ctx).cent, m.cent, 'de meerprijs stapelt niet');
    t.waar(recept.voeding(groter, ING).kcal > recept.voeding(r, ING).kcal * 1.2, 'voeding per portie gaat mee');
    t.gelijk([recept.tijd(groter, 2, 1), FE.gegevens.eigenrecepten.uitRecept(groter, true, ING).porties], [recept.tijd(r, 2, 1), r.porties]);
    await p.doe(O.wisAlles(p.stand()));
    t.gelijk([per(2), O.van(p.stand(), x), p.stand().records.get(x).verwijderd], [voor, null, false], 'alles gewist, de maaltijd staat nog in je historie');
  });

  test('LE04', 'Eén beoordeling per maaltijd. Verbeteren, verwijderen en een maaltijd terugdraaien', async function (t) {
    const p = await eigen();
    const x = await geef(p, 'penne-tomaat', 'lekker');
    await p.doe(O.bewaar(p.stand(), x, 'nooit', ['droog']));
    const y = await geef(p, 'penne-tomaat', 'nooit', [], '2026-12-28');
    t.gelijk([O.lijst(p.stand()).length, O.geblokkeerd(p.stand()).map(function (b) { return [b.id, b.uitOordeel]; })], [2, [['recept:penne-tomaat', true]]]);
    await p.doe(O.wis(p.stand(), soorten.beoordelingId(x)));
    t.gelijk(O.geblokkeerd(p.stand()).length, 1, 'de andere beoordeling houdt de blokkering in stand');
    await p.doe(administratie.terug(p.stand(), [p.stand().records.get(y)]));
    t.gelijk([O.lijst(p.stand()).length, O.geblokkeerd(p.stand()).length, O.geleerd(p.stand(), wensen.LEEG.voorkeur)], [0, 0, null], 'teruggedraaid: ook je oordeel en de blokkering zijn weg');
    // Zelf geblokkeerd blijft geblokkeerd, wat je ook beoordeelt of wist.
    await p.doe(weekmenu.zetSmaak(p.stand(), 'recept', 'recept:nasi-groente', 'Nasi', 'nooit', null));
    await geef(p, 'nasi-groente', 'heerlijk');
    await p.doe(O.wisAlles(p.stand()));
    t.gelijk(O.geblokkeerd(p.stand()).map(function (b) { return [b.id, b.uitOordeel]; }), [['recept:nasi-groente', false]]);
  });

  test('LE05', 'De app vraagt alleen naar vandaag en gisteren, en niet opnieuw na overslaan', async function (t) {
    const p = await eigen();
    await eet(p, 'nasi-groente', '2026-12-27');
    t.gelijk(O.vraag(p.stand(), VANDAAG, new Set()), null);
    const x = await eet(p, 'penne-tomaat', '2026-12-28');
    t.gelijk(O.vraag(p.stand(), VANDAAG, new Set()).recordId, x);
    t.gelijk(O.vraag(p.stand(), VANDAAG, new Set([x])), null);
    await p.doe(O.bewaar(p.stand(), x, 'prima', []));
    t.gelijk([O.vraag(p.stand(), VANDAAG, new Set()), O.bewaar(p.stand(), x, 'prima', [])], [null, []], 'twee keer hetzelfde zeggen verandert niets');
  });

  test('LE06', 'Een oudere appversie leest de week gewoon, schrijft erin en laat je beoordelingen, versies, archief en voorkeuren heel', async function (t) {
    const google = maakTestGoogle(), klok = maakKlok(), wie = { permissionId: '111', email: 'anne@test.invalid' };
    const nieuw = await maakApparaat(google, 'laptop', { account: wie, klok: klok });
    const oud = await maakApparaat(google, 'telefoon', { account: wie, klok: klok });
    const sync = async function (a) { await a.verbinding.planner.nu(); await a.rust(); };
    await nieuw.verbind(); await nieuw.verbinding.maak(); await oud.verbind();
    const p = { stand: function () { return nieuw.blad.stand; }, doe: function (l) { return nieuw.blad.voerUit(l); } };
    const x = await geef(p, 'nasi-groente', 'heerlijk', ['portie']);
    await p.doe(O.zetGroter(p.stand(), 'recept:nasi-groente', 'Nasi', true));
    await p.doe(weekmenu.zetProfiel(p.stand(), { leren: false }));
    const e = weekmenu.zetEigenRecept(p.stand(), null, { naam: 'Mijn soep', ingredienten: [] });
    await p.doe(e.wijzigingen);
    await p.doe(invullen.zet(p.stand(), 'eigenrecept', e.recordId, { gearchiveerd: true }));
    const wat = function (a) { return [x, e.recordId, soorten.beoordelingId(x), 'eetprofiel:mijn'].map(function (id) { const r = a.blad.stand.records.get(id); return r && r.velden; }); };
    const voor = JSON.parse(JSON.stringify(wat(nieuw)));
    t.gelijk([voor[0].receptversie, voor[1].gearchiveerd, voor[2].oordeel, voor[3].leren], [1, true, 'heerlijk', false], 'de nieuwe velden staan erin');
    await sync(nieuw);
    const T = FE.kern.schema.TYPES, weg = T.beoordeling, velden = [['bereiding', 'receptversie'], ['eigenrecept', 'gearchiveerd'], ['eetprofiel', 'leren']].map(function (v) { return [T[v[0]].velden, v[1], T[v[0]].velden[v[1]]]; });
    t.waar(velden.every(function (v) { return v[2]; }), 'de velden heten nog zo');
    delete T.beoordeling;
    velden.forEach(function (v) { delete v[0][v[1]]; });
    try {
      await sync(oud); // rekent nu als versie 5.0.0
      t.waar(oud.blad.stand.onbekend >= 1 && !oud.blad.stand.records.get(soorten.beoordelingId(x)), 'de oude app kent geen beoordelingen');
      t.gelijk(oud.blad.stand.records.get(x).velden.naam, voor[0].naam);
      await oud.blad.voerUit(weekmenu.zetProfiel(oud.blad.stand, { kookzin: 'rustig' }));
      await oud.blad.zetBudget(WEEK, 4200);
      await sync(oud);
      t.gelijk(oud.blad.werkruimte.pauze || null, null);
    } finally { T.beoordeling = weg; velden.forEach(function (v) { v[0][v[1]] = v[2]; }); }
    await sync(nieuw);
    await oud.blad.vernieuw(); // en nu krijgt ook de telefoon de nieuwe app
    [nieuw, oud].forEach(function (a) {
      const na = wat(a);
      t.gelijk([na[0], na[1], na[2], na[3].leren, na[3].kookzin, a.week().budgetCent], [voor[0], voor[1], voor[2], false, 'rustig', 4200]);
    });
    t.gelijk(O.lijst(oud.blad.stand).length, 1, 'nog steeds één beoordeling');
  });
})();
