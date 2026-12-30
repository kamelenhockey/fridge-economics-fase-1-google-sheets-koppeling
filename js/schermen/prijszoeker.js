/*
  De prijzen van Jumbo ophalen, bekijken en in één keer overnemen. Pas na een tik, en er gaat niets over jou mee.
  Albert Heijn laat geen programma's toe op zijn site en in zijn app. Die prijzen vul je zelf in.
*/
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { schakel, levend } = FE.schermen.velden;
  const { prijszoek } = FE.gegevens;
  const prijzen = function (n) { return n + (n === 1 ? ' prijs' : ' prijzen'); };

  /** Wat je voor deze week nog koopt en waarvoor de lijst geen product heeft. Kijk je naar een voorstel, dan telt dat. */
  function zonderProduct(app, lijst) {
    const v = app.voorstel;
    const b = v.basis();
    const u = v.actief && v.actief.uitkomst ? v.actief.uitkomst : b.uitkomst;
    const heeft = new Set(lijst.producten.map(function (p) { return p.ingredientId; }));
    return u.manden.vrij ? u.manden.vrij.ontbreekt.filter(function (r) { return !heeft.has(r.ingredientId); }).map(function (r) { return b.ctx.ingredienten.get(r.ingredientId).naam; }) : [];
  }

  /** De knop voor elk scherm waar een prijs ontbreekt. In het voorbeeld is hij er niet. */
  function startknop(app, soort, focus) {
    return app.demoOpen || !app.prijslijst ? null : knop('Haal prijzen op', soort == null ? 'hoofd' : soort, function () { open(app); }, { 'data-focus': focus || 'zoek-prijzen' });
  }

  function open(app) {
    if (app.demoOpen) return;
    const s = { stap: 'bezig', lijst: null, fout: null, voorstel: null, uit: new Set(), ahWeg: true, bezig: false, dicht: false };
    const w = levend(function () { return s.stap === 'bezig' ? { titel: 'Prijzen van Jumbo', delen: [el('p', { role: 'status' }, 'We halen de prijzen op…')] } : s.lijst ? klaar() : mislukt(); }, { klasse: 'breed', bijSluiten: function () { s.dicht = true; } });
    haal();

    async function haal() {
      s.stap = 'bezig';
      const r = await app.prijslijst.haal();
      if (s.dicht) return;
      s.lijst = r.lijst;
      s.fout = r.fout;
      s.voorstel = r.lijst ? prijszoek.voorstel(app.blad().stand, r.lijst, app.vandaag()) : null;
      s.stap = 'klaar';
      w.teken(true);
    }
    function mislukt() {
      return { titel: 'Geen prijzen gevonden', delen: [el('p', { class: 'kader', role: 'alert' }, s.fout + ' Probeer het later nog eens, of vul de prijzen zelf in.'),
        el('div', { class: 'knoppen' }, knop('Probeer opnieuw', 'hoofd', function () { s.stap = 'bezig'; w.teken(); haal(); }, { 'data-focus': 'opnieuw' }), knop('Sluit', '', function () { w.sluit(); }))] };
    }

    const nieuw = function (g) { return g.rijen.filter(function (r) { return r.nieuw; }); };
    /** Alles wat niet is uitgevinkt. Wat gelijk bleef, gaat mee: dan klopt ook de dag die erbij staat. */
    function gekozen() { return s.voorstel.groepen.reduce(function (uit, g) { return uit.concat(g.rijen); }, []).filter(function (r) { return !s.uit.has(r.sleutel); }); }
    /** Oude opgehaalde prijzen verdwijnen alleen als er voor dat product iets voor in de plaats komt. */
    function weg() {
      return s.voorstel.groepen.reduce(function (uit, g) { return g.rijen.some(function (r) { return !s.uit.has(r.sleutel); }) ? uit.concat(g.oud) : uit; }, []).concat(s.ahWeg ? s.voorstel.ah : []);
    }

    function klaar() {
      const v = s.voorstel;
      const vandaag = app.vandaag();
      const anders = v.groepen.filter(function (g) { return nieuw(g).length; });
      const zelfde = v.groepen.filter(function (g) { return g.rijen.length && !nieuw(g).length; });
      const eigen = v.groepen.filter(function (g) { return g.eigen; });
      const niet = zonderProduct(app, s.lijst);
      const l = gekozen();
      const n = l.filter(function (r) { return r.nieuw; }).length;
      const dag = s.lijst.producten.reduce(function (d, p) { return p.gezien > d ? p.gezien : d; }, '');
      const oud = dag < datum.verschuif(vandaag, -3);
      const namen = function (x) { return x.join(', ').toLowerCase(); };
      return { titel: 'Prijzen van Jumbo', delen: [
        s.fout ? el('p', { class: 'kader', role: 'alert' }, s.fout + ' Dit zijn de prijzen die je eerder ophaalde.') : null,
        el('p', { class: oud ? 'kader' : null }, 'Dit zijn de prijzen op Jumbo.com van ' + (dag === vandaag ? 'vandaag' : datum.lang(dag)) + '. ' + (oud ? 'Dat is een tijd geleden. De prijs in de winkel kan nu anders zijn.' : 'In jouw winkel kan een prijs iets anders zijn.')),
        anders.length ? [el('p', null, zelfde.length ? 'Voor ' + anders.length + (anders.length === 1 ? ' product is' : ' producten is') + ' iets veranderd.' : 'Haal het vinkje weg bij wat je niet wilt.'), el('ul', { class: 'prijskeuze' }, anders.map(function (g) { return groep(g, dag); }))] : el('p', null, 'Je prijzen van Jumbo kloppen nog.'),
        zelfde.length && anders.length ? el('details', null, el('summary', { 'data-focus': 'zelfde' }, zelfde.length + (zelfde.length === 1 ? ' product heeft' : ' producten hebben') + ' nog dezelfde prijs'), el('ul', { class: 'prijskeuze' }, zelfde.map(function (g) { return groep(g, dag); }))) : null,
        eigen.length ? el('p', { class: 'klein' }, 'Je eigen prijs blijft staan bij: ' + namen(eigen.map(function (g) { return g.naam; })) + '.') : null,
        niet.length ? el('p', { class: 'kader' }, 'Niet in de lijst: ' + namen(niet) + '. Vul die prijs zelf in bij Voorraad en bon.') : null,
        el('h3', null, 'Albert Heijn'),
        v.ah.length ? schakel('Haal ' + (v.ah.length === 1 ? 'de oude prijs' : 'de ' + v.ah.length + ' oude prijzen') + ' van Albert Heijn weg', s.ahWeg, function (x) { s.ahWeg = x; w.teken(); }, 'ah-weg') : null,
        el('p', { class: 'klein' }, (v.ah.length ? 'De app haalde die eerder op bij KoopWizer. Ze waren weken oud en klopten vaak niet. ' : '') + 'Albert Heijn laat geen programma’s toe op zijn site. Prijzen van Albert Heijn vul je daarom zelf in.'),
        el('div', { class: 'knoppen plakkend' }, knop(n ? 'Neem ' + prijzen(n) + ' over' : 'Klaar', 'hoofd', function () { bewaar(l, n); }, { disabled: s.bezig, 'data-focus': 'neem-over' }), n ? knop('Annuleren', '', function () { w.sluit(); }) : null)] };
    }

    function groep(g, dag) { return el('li', { 'data-product': g.id }, el('h3', null, g.naam), g.rijen.map(function (r) { return vak(r, dag); })); }
    function vak(r, dag) {
      // De inhoud staat meestal al in de naam. We zeggen hem erbij als we hem omrekenen of als er vocht af gaat.
      const verder = [(r.ongeveer ? 'ongeveer ' : '') + hoeveelheid.alsTekst(r.inhoud), r.was != null ? 'was bij jou ' + geld.alsEuro(r.was) : null, r.gezien !== dag ? 'prijs van ' + datum.kort(r.gezien) : null, r.op ? 'nu niet te koop op Jumbo.com' : null].filter(Boolean).join(', ');
      return el('label', { class: 'prijskeuze-vak', 'data-pak': r.link.split('/').pop() },
        el('input', { type: 'checkbox', checked: !s.uit.has(r.sleutel), 'data-focus': 'p-' + r.sleutel, onchange: function (e) { if (e.target.checked) s.uit.delete(r.sleutel); else s.uit.add(r.sleutel); w.teken(); } }),
        el('span', null, el('strong', null, geld.alsEuro(r.cent)), ' ' + r.naam, el('small', null, verder),
          r.actie ? el('small', null, 'Aanbieding: ' + r.actie.tekst + ', ' + datum.kort(r.actie.van) + ' t/m ' + datum.kort(r.actie.tm) + (r.actie.online ? ', alleen online' : '')) : null));
    }

    async function bewaar(l, n) {
      if (s.bezig) return;
      s.bezig = true;
      const v = app.voorstel;
      const oud = weg();
      const zoekt = v.actief ? v.actief.soort : null; // stond er een voorstel, dan rekenen we dat daarna opnieuw uit
      if (zoekt) v.terug();
      const ok = await app.wijzig(function (blad) { const x = prijszoek.neemOver(blad.stand, l, oud, app.vandaag()); return x.length ? blad.voerUit(x) : null; });
      s.bezig = false;
      if (!ok) return;
      w.sluit();
      toast(n ? prijzen(n) + ' overgenomen' : 'Je prijzen zijn bijgewerkt');
      if (zoekt === 'goedkoopste') v.goedkoopste(); else if (zoekt === 'vullen') v.vulAan(); else if (zoekt) v.optimaliseer();
    }
  }

  FE.schermen.prijszoeker = { open, startknop };
})(FE);
