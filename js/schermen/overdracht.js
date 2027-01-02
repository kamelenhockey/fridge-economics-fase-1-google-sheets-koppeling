/*
  Je boodschappen meenemen naar de winkel: rechtstreeks als dat ooit officieel kan, en anders kopiëren, delen en de winkellink.
  Niets op dit scherm vinkt iets af, boekt iets of opent uit zichzelf een website.
*/
(function (FE) {
  'use strict';

  const { el, knop, venster, toast } = FE.schermen.dom;
  const { keuzerij, schakel, uitklap, levend } = FE.schermen.velden;
  const { overdracht, weekmenu, invullen } = FE.gegevens;
  const { LINKS, WINKELS } = overdracht;
  const { winkelkoppeling } = FE.prijzen;

  const koppelingen = new Map(); // per week: wat staat er al op de winkellijst?
  const gekopieerd = new Map();  // per week en winkel: de lijst die je als laatste meenam
  let metAfgevinkt = false;
  let deelt = false;

  function sleutel(app) { return (app.demoOpen ? 'demo ' : 'eigen ') + app.maandag; }
  function koppeling(app) {
    const s = sleutel(app);
    if (!koppelingen.has(s)) koppelingen.set(s, winkelkoppeling.maak(app.demoOpen ? {} : winkelkoppeling.AANGESLOTEN)); // het voorbeeld gaat nooit naar een echt winkelaccount
    return koppelingen.get(s);
  }

  /** De lijst van nu, zonder wat aantoonbaar al op de winkellijst staat. */
  function lees(app, stand) {
    const l = overdracht.open(stand || app.blad().stand, app.maandag, { metAfgevinkt: metAfgevinkt });
    const k = koppeling(app);
    WINKELS.forEach(function (w) { l[w] = k.rest(w, l[w]); });
    return l;
  }

  // ---------- Kopiëren en delen ----------

  function anker(w, klasse) { return el('a', { class: klasse || 'knop winkellink', href: LINKS[w].url, target: '_blank', rel: 'noopener noreferrer', 'data-link': w }, LINKS[w].titel); }
  function kanDelen(tekst) { return typeof navigator.share === 'function' && (typeof navigator.canShare !== 'function' || navigator.canShare({ text: tekst || 'x' })); }

  /** De tekst in een vak, voor als de browser kopiëren of delen niet toelaat. */
  function zelfKopieren(tekst, uitleg, winkels) {
    toast(''); // een eerder "Gekopieerd" hoort hier niet bij
    const vak = el('textarea', { readonly: true, rows: String(Math.min(12, tekst.split('\n').length + 1)), 'aria-label': 'Je lijst als tekst', 'data-focus': 'tekst' });
    vak.value = tekst;
    venster('Kopieer je lijst', function () {
      return [el('p', null, uitleg), vak, el('div', { class: 'knoppen' }, knop('Selecteer alles', 'hoofd', function () { vak.focus(); vak.setSelectionRange(0, vak.value.length); }, { 'data-focus': 'selecteer' }), winkels.map(function (w) { return anker(w); })),
        el('p', { class: 'klein' }, 'Kies daarna Kopieer in het menu van je telefoon of druk op Ctrl en C.')];
    });
  }
  /** Schrijft meteen bij de tik. "Gekopieerd" zeggen we pas als het echt is gelukt. */
  function kopieer(tekst, klaar, winkels, gelukt) {
    const nee = function () { zelfKopieren(tekst, 'Je browser liet het kopiëren niet toe. Je lijst staat hieronder.', winkels || []); };
    if (!navigator.clipboard || !navigator.clipboard.writeText) { nee(); return; }
    let belofte;
    try { belofte = navigator.clipboard.writeText(tekst); } catch (e) { nee(); return; }
    belofte.then(function () { toast(klaar || 'Gekopieerd'); if (gelukt) gelukt(); }, nee);
  }
  function deel(tekst, winkels, gelukt) {
    if (deelt) return; // het deelmenu staat al open
    if (!kanDelen(tekst)) { kopieer(tekst, 'Bericht gekopieerd', winkels, gelukt); return; }
    deelt = true;
    let belofte;
    try { belofte = navigator.share({ text: tekst }); } catch (e) { belofte = Promise.reject(e); }
    belofte.then(function () { if (gelukt) gelukt(); }, function (e) {
      if (e && e.name === 'AbortError') return; // jij sloot het deelmenu. De lijst staat er nog.
      zelfKopieren(tekst, 'Delen lukte niet. Je lijst staat hieronder.', winkels);
    }).then(function () { deelt = false; });
  }

  /**
   * Bij elke tik: klopt de lijst nog? Zo niet, dan eerst het verschil laten zien. Pas na een nieuwe tik gaat er iets mee.
   * doe(lijst) krijgt altijd de lijst van dit moment.
   */
  function veilig(app, winkels, doe) {
    const stand = app.blad().stand;
    const conflict = stand.verschillen.filter(function (v) {
      const r = stand.records.get(v.recordId);
      return r && ((['boodschap', 'menuvinkje'].indexOf(r.recordType) !== -1 && r.velden.week === app.maandag) || (r.recordType === 'weekplan' && r.velden.week === app.maandag));
    });
    if (conflict.length) {
      venster('Kies eerst wat klopt', function (v) {
        return [el('p', null, 'Op twee apparaten is iets anders ingevuld voor deze week. Kies eerst wat klopt. Daarna kun je je lijst meenemen.'),
          el('div', { class: 'knoppen' }, knop('Bekijk het verschil', 'hoofd', function () { v.sluit(); FE.schermen.verschil.open(app); }), knop('Annuleren', '', v.sluit))];
      });
      return;
    }
    const nu = lees(app);
    const bonnen = weekmenu.werkBonnenBij(stand, app.vandaag(), app.levering()).filter(function (b) { return stand.records.get(b.recordId).velden.week === app.maandag; });
    const nieuw = bonnen.length ? lees(app, invullen.schijn(stand, bonnen)) : nu;
    const anders = overdracht.verschil(nu, nieuw).filter(function (x) { return winkels.indexOf(x.winkel) !== -1; });
    if (!anders.length) { doe(nu); return; }
    venster('Je lijst is veranderd', function (v) {
      return [el('p', null, 'Je menu, voorraad of prijzen zijn anders dan toen deze lijst werd gemaakt:'), verschillijst(anders),
        el('div', { class: 'knoppen' }, knop('Werk mijn lijst bij', 'hoofd', async function () { if (await app.werkBonBij()) { v.sluit(); toast('Je lijst is bijgewerkt'); } }, { 'data-focus': 'werk-bij' }), knop('Annuleren', '', v.sluit))];
    });
  }
  function verschillijst(l) {
    const woord = { erbij: 'Erbij: ', weg: 'Weg: ', anders: '' };
    return el('ul', { class: 'punten' }, l.map(function (x) { return el('li', null, LINKS[x.winkel].kop + '. ' + woord[x.soort] + x.tekst); }));
  }
  function onthoud(app, winkels, l) { winkels.forEach(function (w) { gekopieerd.set(sleutel(app) + w, l); }); app.toon(); }

  // ---------- Bij de artikelen van één winkel ----------

  function knoppen(app, w) {
    const l = lees(app);
    const x = LINKS[w];
    const k = koppeling(app);
    const uit = k.uitkomst(w);
    const laatst = gekopieerd.get(sleutel(app) + w);
    const anders = laatst ? overdracht.verschil(laatst, l).filter(function (y) { return y.winkel === w; }) : [];
    const n = l[w].length;
    const delen = [];
    if (k.heeft(w) && n) {
      delen.push(el('div', { class: 'knoppen' }, knop('Zet op mijn ' + x.kort + (k.bestemming(w) === 'winkelmandje' ? '-winkelmandje' : '-lijst'), 'hoofd', function () { veilig(app, [w], function (nu) { rechtstreeks(app, w, nu[w]); }); }, { 'data-focus': 'direct-' + w, disabled: k.isBezig(w) })));
    } else if (n) {
      if (uit) delen.push(el('p', { class: 'overdracht-let', role: 'status' }, uit.tekst));
      if (uit && uit.status === 'onzeker') delen.push(el('div', { class: 'knoppen' }, anker(w), knop('Ik heb gekeken', '', function () { watOntbreekt(app, w, l[w]); }, { 'data-focus': 'gekeken-' + w })));
      delen.push(el('div', { class: 'knoppen' },
        knop('Kopieer ' + x.kort + '-lijst · ' + n + (n === 1 ? ' regel' : ' regels'), '', function () { veilig(app, [w], function (nu) { kopieer(overdracht.kopie(nu, w), 'Gekopieerd', [w], function () { onthoud(app, [w], nu); }); }); }, { 'data-focus': 'kopieer-' + w }),
        kanDelen() ? knop('Deel ' + x.kort + '-lijst', '', function () { veilig(app, [w], function (nu) { deel(overdracht.bericht(nu, w), [w], function () { onthoud(app, [w], nu); }); }); }, { 'data-focus': 'deel-' + w })
          : knop('Kopieer bericht met link', '', function () { veilig(app, [w], function (nu) { kopieer(overdracht.bericht(nu, w), 'Bericht gekopieerd', [w], function () { onthoud(app, [w], nu); }); }); }, { 'data-focus': 'deel-' + w, 'aria-label': 'Kopieer bericht met link voor ' + x.kop })));
    } else if (uit && uit.status === 'klaar') delen.push(el('p', { class: 'overdracht-let', role: 'status' }, 'Alles staat op je lijst bij ' + x.kop + '.'));
    if (laatst && !k.heeft(w)) {
      delen.push(anders.length ? el('div', { class: 'overdracht-let' }, el('p', null, 'Je lijst is anders dan die je meenam:'), verschillijst(anders))
        : el('p', { class: 'gelukt', 'data-gekopieerd': w }, 'Je hebt deze lijst meegenomen. ', anker(w, 'link')));
    }
    return el('div', { class: 'overdracht', 'data-overdracht': w }, delen);
  }

  // ---------- Rechtstreeks, alleen als er een echte koppeling is ----------

  function rechtstreeks(app, w, regels) {
    const k = koppeling(app);
    const waar = k.bestemming(w) === 'winkelmandje' ? 'je winkelmandje' : 'je lijst';
    venster('Op ' + waar + ' bij ' + LINKS[w].kop, function (v) {
      const ga = knop('Zet deze ' + (regels.length === 1 ? 'regel' : regels.length + ' regels') + ' op ' + waar, 'hoofd', async function () {
        if (k.isBezig(w)) return;
        ga.disabled = true;
        const u = await k.zetOp(w, regels);
        v.sluit();
        app.toon();
        toast(u.tekst);
      });
      return [el('p', null, 'Dit gaat naar ' + waar + ' bij ' + LINKS[w].kop + '. Je bestelt en betaalt niets.'), el('ul', { class: 'punten' }, regels.map(function (r) { return el('li', null, overdracht.regel(r)); })), el('div', { class: 'knoppen' }, ga, knop('Annuleren', '', v.sluit))];
    });
  }
  /** Na een onzekere uitkomst kijk je zelf wat er al staat. Alleen wat jij aanvinkt, blijft over. */
  function watOntbreekt(app, w, regels) {
    const nog = new Set(regels.map(function (r) { return r.sleutel; }));
    levend(function (v) {
      return { titel: 'Wat ontbreekt er nog bij ' + LINKS[w].kop + '?', delen: [el('p', null, 'Vink uit wat al op je lijst bij de winkel staat.'),
        regels.map(function (r) { return schakel(overdracht.regel(r), nog.has(r.sleutel), function (x) { if (x) nog.add(r.sleutel); else nog.delete(r.sleutel); }, 'o-' + r.sleutel); }),
        el('div', { class: 'knoppen' }, knop('Klaar', 'hoofd', function () { koppeling(app).gecontroleerd(w, regels, regels.filter(function (r) { return nog.has(r.sleutel); })); v.sluit(); app.toon(); }))] };
    });
  }

  // ---------- Losse artikelen een winkel geven ----------

  function indelen(app) {
    levend(function (w) {
      const l = FE.kern.samenvoegen.week(app.blad().stand, app.maandag).regels.filter(function (r) { return !r.velden.afgevinkt; });
      if (!l.length) return null;
      return { titel: 'Bij welke winkel?', delen: [el('ul', { class: 'indelen' }, l.map(function (r) {
        return el('li', null, el('strong', null, r.velden.naam), keuzerij('Winkel voor ' + r.velden.naam, WINKELS.map(function (x) { return [x, LINKS[x].kop]; }).concat([['', 'Geen']]), LINKS[r.velden.winkel] ? r.velden.winkel : '', function (x) {
          app.wijzig(function (blad) { return blad.pasAan(blad.stand.records.get(r.recordId), { winkel: x || null }); }).then(function () { w.teken(); });
        }, 'win-' + r.recordId));
      })), el('div', { class: 'knoppen' }, knop('Klaar', 'hoofd', function () { w.sluit(); }))] };
    });
  }

  // ---------- Het blok onder je lijst ----------

  function blok(app) {
    const l = lees(app);
    const k = koppeling(app);
    const vol = overdracht.gevuld(l).filter(function (w) { return !k.heeft(w); });
    const weg = overdracht.open(app.blad().stand, app.maandag, {}).weggelaten;
    const n = weg.ah + weg.jumbo;
    const los = l.zonderWinkel;
    const beide = vol.length === WINKELS.length;
    return el('section', { class: 'meenemen', 'aria-labelledby': 'meenemen-kop' }, el('h2', { id: 'meenemen-kop' }, 'Open je boodschappenlijstje'),
      el('p', null, 'De link opent je winkellijst. Voeg de producten daar zelf toe.'),
      el('div', { class: 'winkellinks' }, WINKELS.map(function (w) { return anker(w); })), [
      uitklap('meenemen', 'Hulp bij de links', null, el('p', null, 'Bij Albert Heijn heet die pagina Winkelmandje. Jumbo vraagt soms of je wilt inloggen. De link neemt je producten niet mee. Kopieer daarom eerst je lijst.')),
      navigator.onLine === false ? el('p', { class: 'overdracht-let', role: 'status' }, 'Je bent offline. De winkelsites laden nu misschien niet. Je lijst hier werkt gewoon.') : null,
      los.length ? el('div', { class: 'menu-let' }, el('p', null, 'Nog zonder winkel, dus die gaan niet mee: ' + los.map(function (r) { return r.velden.naam.toLowerCase(); }).join(', ') + '.'), knop('Kies een winkel', '', function () { indelen(app); }, { 'data-focus': 'indelen' })) : null,
      n ? schakel('Neem ook mee wat je al afvinkte', metAfgevinkt, function (x) { metAfgevinkt = x; app.toon(); }, 'met-afgevinkt') : null,
      n && !metAfgevinkt ? el('p', { class: 'klein', id: 'weggelaten' }, n === 1 ? '1 afgevinkte regel gaat niet mee.' : n + ' afgevinkte regels gaan niet mee.') : null,
      beide ? el('div', { class: 'knoppen' },
        kanDelen() ? knop('Deel beide lijsten', 'hoofd', function () { veilig(app, WINKELS, function (nu) { deel(overdracht.berichtBeide(nu), WINKELS, function () { onthoud(app, WINKELS, nu); }); }); }, { 'data-focus': 'deel-beide' })
          : knop('Kopieer bericht met beide links', 'hoofd', function () { veilig(app, WINKELS, function (nu) { kopieer(overdracht.berichtBeide(nu), 'Bericht gekopieerd', WINKELS, function () { onthoud(app, WINKELS, nu); }); }); }, { 'data-focus': 'deel-beide' }),
        knop('Kopieer beide lijsten', '', function () { veilig(app, WINKELS, function (nu) { kopieer(overdracht.kopieBeide(nu), 'Gekopieerd', WINKELS, function () { onthoud(app, WINKELS, nu); }); }); }, { 'data-focus': 'kopieer-beide' })) : null]);
  }

  FE.schermen.overdracht = { knoppen, blok, kopieer, deel, indelen, koppeling, lees };
})(FE);
