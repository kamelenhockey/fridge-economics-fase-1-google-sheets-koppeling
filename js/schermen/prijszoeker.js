/*
  Prijzen zoeken voor je hele menu in één keer. Pas na een tik, en alleen de productnamen gaan naar de prijsbron.
  Je ziet eerst wat er is gevonden. Er telt pas iets mee nadat je het overneemt.
*/
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, levend } = FE.schermen.velden;
  const { prijszoek, aanbiedingen, keuken } = FE.gegevens;
  const { WINKELS } = FE.reken.structuur;
  const prijzen = function (n) { return n + (n === 1 ? ' prijs' : ' prijzen'); };
  const producten = function (n) { return n + (n === 1 ? ' product' : ' producten'); };

  /** Wat je voor deze week koopt, met hoeveel je ervan nodig hebt. Kijk je naar een voorstel, dan telt dat. */
  function voorMenu(app) {
    const v = app.voorstel;
    const b = v.basis();
    const u = v.actief && v.actief.uitkomst ? v.actief.uitkomst : b.uitkomst;
    const uit = new Map();
    if (!u.manden.vrij) return { nodig: uit, zonder: 0 };
    const kopen = new Set(u.manden.vrij.regels.concat(u.manden.vrij.ontbreekt).map(function (r) { return r.ingredientId; }));
    u.behoefte.forEach(function (r) { if (kopen.has(r.ingredientId)) uit.set(r.ingredientId, (uit.get(r.ingredientId) || 0) + r.nodig); });
    return { nodig: uit, zonder: u.manden.vrij.ontbreekt.length };
  }

  /** De knop voor elk scherm waar een prijs ontbreekt. In het voorbeeld is hij er niet. */
  function startknop(app, soort, focus) {
    return app.demoOpen || !app.prijzen ? null : knop('Zoek prijzen', soort == null ? 'hoofd' : soort, function () { open(app); }, { 'data-focus': focus || 'zoek-prijzen' });
  }

  function open(app) {
    if (app.demoOpen) return;
    const menu = voorMenu(app);
    const alleIds = Array.from(prijszoek.PER_ID.keys());
    const s = { stap: 'start', wat: menu.nodig.size ? 'menu' : 'alles', richt: true, uit: new Set(), groepen: [], fout: null, gestopt: false, dicht: false, bezig: false };
    const ids = function () { return s.wat === 'menu' ? Array.from(menu.nodig.keys()) : alleIds.concat(Array.from(menu.nodig.keys()).filter(function (id) { return !prijszoek.PER_ID.has(id); })); };
    const w = levend(function () { return s.stap === 'start' ? start() : s.stap === 'bezig' ? bezig() : klaar(); }, { klasse: 'breed', bijSluiten: function () { s.dicht = true; } });

    function start() {
      const n = ids().filter(function (id) { return prijszoek.PER_ID.has(id); }).length;
      return { titel: 'Prijzen zoeken', delen: [
        el('p', null, 'We zoeken elk product op bij KoopWizer, voor Albert Heijn en Jumbo. Daarna kijk jij alles na en neem je het in één keer over.'),
        menu.nodig.size ? keuzerij('Waarvoor zoek je prijzen?', [['menu', 'Mijn weekmenu'], ['alles', 'Alle recepten']], s.wat, function (x) { s.wat = x; w.teken(); }, 'wat') : null,
        el('p', null, s.wat === 'menu' ? producten(n) + ' uit je weekmenu. Dat duurt meestal minder dan een halve minuut.' : producten(n) + ' uit alle recepten. Dat duurt ruim een minuut. Daarna kan de app ook goedkopere gerechten voor je zoeken.'),
        el('p', { class: 'klein' }, 'Alleen de productnamen gaan naar KoopWizer. Je voorraad, budget en menu niet. Prijzen die je zelf hebt ingevuld, blijven staan.'),
        el('div', { class: 'knoppen' }, knop('Zoek ' + producten(n), 'hoofd', zoek, { 'data-focus': 'zoek', disabled: !n }), knop('Annuleren', '', function () { w.sluit(); }))] };
    }

    let balk = null;
    let tekst = null;
    function bezig() {
      balk = el('progress', { max: '1', value: 0, 'aria-label': 'Voortgang' });
      tekst = el('p', { role: 'status' }, 'We beginnen…');
      return { titel: 'Prijzen zoeken', delen: [balk, tekst, el('div', { class: 'knoppen' }, knop('Stop en bekijk wat er is', '', function () { s.gestopt = true; tekst.textContent = 'We stoppen…'; }, { 'data-focus': 'stop' }))] };
    }

    async function zoek() {
      const alle = ids();
      const lijst = alle.filter(function (id) { return prijszoek.PER_ID.has(id); }).map(function (id) { const z = prijszoek.PER_ID.get(id); return { id: id, termen: z.zoek, sorteer: z.sorteer }; });
      s.stap = 'bezig'; s.gestopt = false; s.uit.clear();
      w.teken(true);
      const r = await app.prijzen.zoekAlles(lijst, {
        stop: function () { return s.dicht || s.gestopt; }, passend: prijszoek.passend,
        stap: function (n, id) { balk.max = lijst.length; balk.value = n; tekst.textContent = (n + 1) + ' van ' + lijst.length + ': ' + prijszoek.PER_ID.get(id).naam.toLowerCase(); },
        wacht: function (sec) { tekst.textContent = 'KoopWizer staat niet meer vragen per minuut toe. We gaan verder over ' + sec + (sec === 1 ? ' seconde.' : ' seconden.'); }
      });
      if (s.dicht) return;
      s.fout = r.fout;
      s.groepen = prijszoek.voorstel(app.blad().stand, alle, r.gevonden, menu.nodig);
      s.gemist = r.gestopt ? lijst.filter(function (v) { return !r.gevonden.has(v.id); }).length : 0;
      s.stap = 'klaar';
      w.teken(true);
    }

    function rijen() { return s.groepen.reduce(function (uit, g) { return uit.concat(g.rijen); }, []).filter(function (r) { return s.richt || !r.geschat; }); }
    function gekozen() { return rijen().filter(function (r) { return !s.uit.has(r.sleutel); }); }
    function namen(l) { return l.map(function (g) { return g.naam.toLowerCase(); }).join(', '); }

    /** De dag waarop KoopWizer de meeste prijzen van deze winkel zag. */
    function meestal(winkel) {
      const per = new Map();
      rijen().forEach(function (r) { if (r.winkel === winkel && r.gezien) per.set(r.gezien, (per.get(r.gezien) || 0) + 1); });
      return Array.from(per).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? 1 : -1); }).map(function (x) { return x[0]; })[0] || null;
    }
    function gezien() {
      const l = Object.keys(WINKELS).map(function (x) { return [x, meestal(x)]; }).filter(function (x) { return x[1]; });
      if (!l.length) return null;
      const oud = l.some(function (x) { return x[1] < datum.verschuif(app.vandaag(), -14); });
      return el('p', { class: oud ? 'kader' : 'klein' }, 'KoopWizer zag deze prijzen ' + l.map(function (x) { return 'bij ' + WINKELS[x[0]].naam + ' op ' + datum.lang(x[1]); }).join(' en ') + '. ' + (oud ? 'Dat is een tijd geleden. De prijs in de winkel kan nu anders zijn.' : 'In de winkel kan een andere prijs gelden.'));
    }

    function klaar() {
      const dag = {};
      Object.keys(WINKELS).forEach(function (x) { dag[x] = meestal(x); });
      const met = s.groepen.filter(function (g) { return g.rijen.length; });
      const niet = s.groepen.filter(function (g) { return !g.rijen.length && !g.eigen.length; });
      const n = gekozen().length;
      const richt = s.groepen.some(function (g) { return g.rijen.some(function (r) { return r.geschat; }); });
      const mis = s.fout ? s.fout.tekst + ' ' : '';
      return { titel: met.length ? 'Klopt dit?' : 'Geen prijzen gevonden', delen: [
        met.length ? el('p', null, 'Voor ' + met.length + ' van de ' + producten(s.groepen.length) + ' is een prijs gevonden. Haal het vinkje weg bij wat niet klopt.') : null,
        s.fout || s.gemist ? el('p', { class: 'kader', role: 'alert' }, mis + (s.gemist ? producten(s.gemist) + (s.gemist === 1 ? ' is' : ' zijn') + ' nog niet opgezocht. ' : '') + (met.length ? 'Neem over wat er is en zoek later verder.' : 'Probeer het later nog eens, of vul de prijzen zelf in.')) : null,
        met.length ? gezien() : null,
        richt ? [el('p', { class: 'klein' }, 'Bij Albert Heijn staat de inhoud van een pak er meestal niet bij. We schatten die dan met hetzelfde soort pak bij Jumbo. Zo’n prijs heet een richtprijs. In de winkel kan het anders zijn.'),
          schakel('Gebruik ook richtprijzen', s.richt, function (x) { s.richt = x; w.teken(); }, 'richt')] : null,
        met.length ? el('ul', { class: 'prijskeuze' }, met.map(function (g) { return groep(g, dag); })) : null,
        niet.length ? el('p', { class: 'kader' }, 'Niet gevonden: ' + namen(niet) + '. ' + 'Vul die prijs zelf in bij Voorraad en bon.') : null,
        el('p', { class: 'klein' }, ['Bron: ', FE.schermen.aanbiedingen.extern('https://www.koopwizer.com/', 'KoopWizer'), '. Dit zijn de gewone prijzen. Acties kies je bij Aanbiedingen.']),
        el('div', { class: 'knoppen plakkend' }, met.length ? knop(n ? 'Neem ' + prijzen(n) + ' over' : 'Vink eerst iets aan', 'hoofd', bewaar, { disabled: !n || s.bezig, 'data-focus': 'neem-over' }) : knop('Zoek opnieuw', 'hoofd', zoek, { 'data-focus': 'opnieuw' }),
          knop(met.length ? 'Annuleren' : 'Sluit', '', function () { w.sluit(); }))] };
    }

    function groep(g, dag) {
      return el('li', { 'data-product': g.id }, el('h3', null, g.naam), el('div', { class: 'prijskeuze-winkels' }, Object.keys(WINKELS).map(function (x) {
        const hier = g.rijen.filter(function (r) { return r.winkel === x; });
        if (g.eigen.indexOf(x) !== -1) return el('p', { class: 'klein' }, WINKELS[x].naam + ': je eigen prijs blijft staan.');
        if (!hier.length) return el('p', { class: 'klein' }, WINKELS[x].naam + ': niet gevonden.');
        return hier.map(function (r) { return vak(r, dag); });
      })));
    }
    function vak(r, dag) {
      const mee = s.richt || !r.geschat;
      const verder = [r.geschat ? 'ongeveer ' + hoeveelheid.alsTekst(r.inhoud) + ', richtprijs' : hoeveelheid.alsTekst(r.inhoud), r.was != null && r.was !== r.cent ? 'was bij jou ' + geld.alsEuro(r.was) : null,
        r.gezien && r.gezien !== dag[r.winkel] ? 'gezien ' + datum.kort(r.gezien) : null].filter(Boolean).join(', ');
      return el('label', { class: 'prijskeuze-vak' + (mee ? '' : ' uit'), 'data-winkel': r.winkel, 'data-geschat': r.geschat ? 'ja' : null },
        el('input', { type: 'checkbox', checked: mee && !s.uit.has(r.sleutel), disabled: !mee, 'data-focus': 'p-' + r.sleutel, onchange: function (e) { if (e.target.checked) s.uit.delete(r.sleutel); else s.uit.add(r.sleutel); w.teken(); } }),
        el('span', null, el('strong', null, geld.alsEuro(r.cent)), ' ' + WINKELS[r.winkel].naam, el('small', null, r.naam), el('small', null, verder), r.nuCent || r.actie ? el('small', null, 'Nu in de actie' + (r.actie ? ': ' + r.actie : ' voor ' + geld.alsEuro(r.nuCent))) : null));
    }

    async function bewaar() {
      const l = gekozen();
      if (s.bezig || !l.length) return;
      s.bezig = true;
      const v = app.voorstel;
      const zoekt = v.actief ? v.actief.soort : null; // stond er een voorstel, dan rekenen we dat daarna opnieuw uit
      if (zoekt) v.terug();
      const ok = await app.wijzig(function (blad) { const x = aanbiedingen.bewaar(blad.stand, l.map(function (r) { return r.rij; }), app.vandaag(), true); return x.length ? blad.voerUit(x) : null; });
      s.bezig = false;
      if (!ok) return;
      w.sluit();
      toast(prijzen(l.length) + ' overgenomen');
      if (zoekt === 'goedkoopste') v.goedkoopste(); else if (zoekt === 'vullen') v.vulAan(); else if (zoekt) v.optimaliseer();
    }
  }

  FE.schermen.prijszoeker = { open, startknop, voorMenu };
})(FE);
