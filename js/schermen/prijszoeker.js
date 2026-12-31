/*
  De prijzen van Albert Heijn en Jumbo ophalen, naast elkaar zien en in één keer overnemen. Overnemen doe je zelf, en er gaat niets over jou mee.
  De prijzen van Albert Heijn komen van AH Prijsindex, een site van iemand anders die ze elke week verzamelt. Dat staat er steeds bij.
*/
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { schakel, levend } = FE.schermen.velden;
  const { prijszoek, keuken, invullen } = FE.gegevens;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const TITEL = 'Prijzen van AH en Jumbo';
  const AH_BRON = { link: 'https://ahprijsindex.nl/', naam: 'AH Prijsindex' };
  const prijzen = function (n) { return n + (n === 1 ? ' prijs' : ' prijzen'); };
  const klein = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };
  const klok = function (d) { return new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(d).replace(':', '.'); };
  const PER = { g: 'per kilo', ml: 'per liter', stuks: 'per stuk' };

  /** Wat je voor deze week nog koopt en waarvoor geen lijst een product heeft. Kijk je naar een voorstel, dan telt dat. */
  function zonderProduct(app, lijsten) {
    const v = app.voorstel;
    const b = v.basis();
    const u = v.actief && v.actief.uitkomst ? v.actief.uitkomst : b.uitkomst;
    const heeft = new Set(lijsten.reduce(function (uit, l) { return uit.concat(l.producten.map(function (p) { return p.ingredientId; })); }, []));
    return u.manden.vrij ? u.manden.vrij.ontbreekt.filter(function (r) { return !heeft.has(r.ingredientId); }).map(function (r) { return b.ctx.ingredienten.get(r.ingredientId).naam; }) : [];
  }

  /** De knop voor elk scherm waar een prijs ontbreekt. In het voorbeeld is hij er niet. */
  function startknop(app, soort, focus) {
    return app.demoOpen || !app.prijslijst ? null : knop('Haal prijzen op', soort == null ? 'hoofd' : soort, function () { open(app); }, { 'data-focus': focus || 'zoek-prijzen' });
  }

  /** "van donderdag 31 dec" voor Jumbo, "uit de week van maandag 28 dec" voor Albert Heijn. */
  function wanneer(winkel, dag) { return (FE.prijzen.prijslijst.LIJSTEN[winkel].week ? 'uit de week van ' : 'van ') + datum.lang(dag); }

  let vorig = null;
  /** → { anders, erbij, winkels } van de lijsten die de app het laatst zag, of null. Rekent alleen opnieuw als er iets veranderde. */
  function aantalNieuws(app) {
    if (app.demoOpen || !app.prijslijsten || !app.prijslijsten.length) return null;
    const stand = app.blad().stand;
    const vandaag = app.vandaag();
    if (!vorig || vorig.stand !== stand || vorig.lijsten !== app.prijslijsten || vorig.gezien !== app.prijzenGezien || vorig.dag !== vandaag) {
      vorig = { stand: stand, lijsten: app.prijslijsten, gezien: app.prijzenGezien, dag: vandaag, n: prijszoek.nieuws(stand, app.prijslijsten, vandaag, app.prijzenGezien) };
    }
    return vorig.n;
  }
  /** Zijn er prijzen anders dan die jij hebt? Dan een melding met een knop. klasse: van het vak eromheen, of null in het blok met prijzen. */
  function nieuws(app, klasse) {
    const n = aantalNieuws(app);
    if (!n || (!n.anders && !n.erbij)) return null;
    const erbij = n.erbij ? (n.erbij === 1 ? 'één nieuwe prijs' : n.erbij + ' nieuwe prijzen') + ' van ' + n.winkels.map(function (w) { return WINKELS[w].naam; }).join(' en ') : '';
    const staan = 'Er ' + (n.erbij === 1 ? 'staat ' : 'staan ');
    const tekst = n.anders ? (n.anders === 1 ? 'Eén prijs is' : n.anders + ' prijzen zijn') + ' veranderd sinds je ze overnam.' + (erbij ? ' ' + staan + 'ook ' + erbij + ' klaar.' : '') : staan + erbij + ' klaar.';
    return el('div', { class: klasse, 'data-nieuws': String(n.anders + n.erbij) }, el('p', null, tekst), el('div', { class: 'knoppen' }, knop('Bekijk nieuwe prijzen', 'hoofd', function () { open(app); }, { 'data-focus': 'zoek-prijzen' })));
  }

  function open(app) {
    if (app.demoOpen) return;
    const s = { stap: 'bezig', uitslag: [], lijsten: [], voorstel: null, uit: new Set(), restWeg: true, kaart: false, heeftKaart: false, bezig: false, dicht: false };
    const w = levend(function () { return s.stap === 'bezig' ? { titel: TITEL, delen: [el('p', { role: 'status' }, 'We halen de prijzen op…')] } : s.lijsten.length ? klaar() : mislukt(); }, { klasse: 'breed', bijSluiten: function () { s.dicht = true; } });
    haal();

    async function haal() {
      s.stap = 'bezig';
      const r = await app.prijslijst.haal();
      if (s.dicht) return;
      const stand = app.blad().stand;
      s.uitslag = r;
      s.lijsten = r.map(function (x) { return x.lijst; }).filter(Boolean);
      s.voorstel = prijszoek.voorstel(stand, s.lijsten, app.vandaag());
      s.voorstel.groepen.forEach(function (g) { g.rijen.forEach(function (r) { if (r.vast) s.uit.add(r.sleutel); }); }); // jouw prijs blijft, tenzij je zelf iets anders kiest
      app.prijslijsten = r.filter(function (x) { return x.lijst && !x.fout; }).map(function (x) { return x.lijst; });
      s.heeftKaart = keuken.kaarten(stand).ahBonus;
      s.stap = 'klaar';
      w.teken(true);
    }

    /** Wat er misging. Is dat bij beide winkels hetzelfde, dan staat het er één keer. */
    function storing() {
      const mis = s.uitslag.filter(function (x) { return x.fout; });
      if (!mis.length) return [];
      const na = function (x) { return !s.lijsten.length ? '' : x.lijst ? ' Dit zijn de prijzen die je eerder ophaalde.' : ' De prijzen die je al had, blijven staan.'; };
      if (mis.length === s.uitslag.length && mis.every(function (x) { return x.fout === mis[0].fout && !x.lijst === !mis[0].lijst; })) return [mis[0].fout + na(mis[0])];
      return mis.map(function (x) { return WINKELS[x.winkel].naam + ': ' + klein(x.fout) + na(x); });
    }
    function mislukt() {
      return { titel: 'Geen prijzen gevonden', delen: [el('div', { class: 'kader', role: 'alert' }, storing().map(function (t) { return el('p', null, t); }), el('p', null, 'Probeer het later nog eens, of vul de prijzen zelf in.')),
        el('div', { class: 'knoppen' }, knop('Probeer opnieuw', 'hoofd', function () { s.stap = 'bezig'; w.teken(); haal(); }, { 'data-focus': 'opnieuw' }), knop('Sluit', '', function () { w.sluit(); }))] };
    }

    const nieuw = function (g) { return g.rijen.filter(function (r) { return r.nieuw; }); };
    /** Alles wat niet is uitgevinkt. Wat gelijk bleef, gaat mee: dan klopt ook de dag die erbij staat. */
    function gekozen() { return s.voorstel.groepen.reduce(function (uit, g) { return uit.concat(g.rijen); }, []).filter(function (r) { return !s.uit.has(r.sleutel); }); }
    /** Oude opgehaalde prijzen verdwijnen alleen als er bij die winkel voor dat product iets voor in de plaats komt. */
    function weg() {
      return s.voorstel.groepen.reduce(function (uit, g) {
        const komt = new Set(g.rijen.filter(function (r) { return !s.uit.has(r.sleutel); }).map(function (r) { return r.winkel; }));
        return uit.concat(g.oud.filter(function (r) { return komt.has(r.velden.winkel); }));
      }, []).concat(s.restWeg ? s.voorstel.rest : []);
    }

    /** Van welke dag zijn deze prijzen? Oud krijgt een kader. */
    function versheid(lijst) {
      const vandaag = app.vandaag();
      const dag = nieuwste(lijst);
      const week = FE.prijzen.prijslijst.LIJSTEN[lijst.winkel].week;
      const oud = dag < datum.verschuif(vandaag, week ? -9 : -3);
      const nu = dag === (week ? datum.maandagVan(vandaag) : vandaag);
      return el('p', { class: oud ? 'kader' : null, 'data-winkel': lijst.winkel }, merk(lijst.winkel), ' Prijzen ' + (nu ? (week ? 'van deze week' : 'van vandaag') : wanneer(lijst.winkel, dag)),
        lijst.winkel === 'ah' ? [', verzameld door ', FE.schermen.aanbiedingen.extern(AH_BRON.link, AH_BRON.naam), '.'] : ', van Jumbo.com' + (nu && lijst.gemaakt === dag ? ', gelezen om ' + klok(lijst.tijd) + ' uur' : '') + '.', oud ? ' Dat is een tijd geleden. De prijs in de winkel kan nu anders zijn.' : null);
    }
    function nieuwste(lijst) { return lijst.producten.reduce(function (d, p) { return p.gezien > d ? p.gezien : d; }, ''); }
    function merk(winkel) { return el('span', { class: 'winkelmerk', 'data-merk': winkel }, WINKELS[winkel].naam); }
    function kaarten() { return { ahBonus: s.heeftKaart || s.kaart }; }

    /** Bij hoeveel producten is welke winkel het goedkoopst? */
    function stand() {
      const t = { ah: 0, jumbo: 0, gelijk: 0 };
      s.voorstel.groepen.forEach(function (g) { const x = prijszoek.laagste(g, app.vandaag(), kaarten()); if (x) t[x.winkel || 'gelijk']++; });
      return t.ah + t.jumbo + t.gelijk ? el('p', { class: 'prijsstand' }, 'Goedkoopst per kilo, liter of stuk: ', el('strong', null, 'AH bij ' + t.ah), ' en ', el('strong', null, 'Jumbo bij ' + t.jumbo), ' producten.' + (t.gelijk ? ' Bij ' + t.gelijk + ' is het gelijk.' : '')) : null;
    }

    function klaar() {
      const v = s.voorstel;
      const vandaag = app.vandaag();
      const anders = v.groepen.filter(function (g) { return nieuw(g).length; });
      const jouw = v.groepen.filter(function (g) { return !nieuw(g).length && g.rijen.some(function (r) { return r.vast; }); });
      const zelfde = v.groepen.filter(function (g) { return g.rijen.length && !nieuw(g).length && jouw.indexOf(g) === -1; });
      const eigen = v.groepen.reduce(function (uit, g) { return uit.concat(g.eigen.map(function (x) { return g.naam.toLowerCase() + ' bij ' + WINKELS[x].naam; })); }, []);
      const niet = zonderProduct(app, s.lijsten);
      const l = gekozen();
      const n = l.filter(function (r) { return r.nieuw || r.vast; }).length;
      const kaart = !s.heeftKaart && v.groepen.some(function (g) { return g.rijen.some(function (r) { return r.rij.kaart === 'ahBonus'; }); });
      return { titel: TITEL, delen: [
        storing().map(function (t) { return el('p', { class: 'kader', role: 'alert' }, t); }),
        el('div', { class: 'prijsbronnen' }, s.lijsten.map(versheid)), stand(),
        kaart ? schakel('Ik heb een ' + KAARTEN.ahBonus.naam, s.kaart, function (x) { s.kaart = x; w.teken(); }, 'bonuskaart') : null,
        kaart ? el('p', { class: 'klein' }, 'Zonder kaart tellen aanbiedingen van AH niet mee.') : null,
        anders.length ? [el('p', null, zelfde.length ? 'Voor ' + anders.length + (anders.length === 1 ? ' product is' : ' producten is') + ' iets veranderd.' : 'Haal het vinkje weg bij wat je niet wilt.'), el('ul', { class: 'prijskeuze' }, anders.map(groep))] : el('p', null, 'Je prijzen kloppen nog.'),
        zelfde.length && anders.length ? el('details', null, el('summary', { 'data-focus': 'zelfde' }, zelfde.length + (zelfde.length === 1 ? ' product heeft' : ' producten hebben') + ' nog dezelfde prijs'), el('ul', { class: 'prijskeuze' }, zelfde.map(groep))) : null,
        jouw.length ? [el('p', null, jouw.length === 1 ? 'Bij één product geldt jouw eigen prijs.' : 'Bij ' + jouw.length + ' producten geldt jouw eigen prijs.'), el('ul', { class: 'prijskeuze' }, jouw.map(groep))] : null,
        eigen.length ? el('p', { class: 'klein' }, 'Je eigen prijs blijft staan voor ' + eigen.join(', ') + '.') : null,
        niet.length ? el('p', { class: 'kader' }, 'Niet in de lijst: ' + niet.join(', ').toLowerCase() + '. Vul die prijs zelf in bij Voorraad en bon.') : null,
        v.rest.length ? [schakel('Haal ' + (v.rest.length === 1 ? 'één oude prijs' : v.rest.length + ' oude prijzen') + ' weg', s.restWeg, function (x) { s.restWeg = x; w.teken(); }, 'rest-weg'), el('p', { class: 'klein' }, 'De app haalde ' + (v.rest.length === 1 ? 'die' : 'ze') + ' eerder op, maar heeft er nu geen nieuwe prijs voor.')] : null,
        el('p', { class: 'klein' }, 'In jouw winkel kan een prijs anders zijn. Tik dan bij Boodschappen op het bedrag en verbeter het. Jouw prijs blijft daarna staan. AH Prijsindex is geen site van Albert Heijn.'),
        el('div', { class: 'knoppen plakkend' }, knop(n ? 'Neem ' + prijzen(n) + ' over' : 'Klaar', 'hoofd', function () { bewaar(l, n); }, { disabled: s.bezig, 'data-focus': 'neem-over' }), n ? knop('Annuleren', '', function () { w.sluit(); }) : null)] };
    }

    function groep(g) {
      const best = prijszoek.laagste(g, app.vandaag(), kaarten());
      return el('li', { 'data-product': g.id }, el('h3', null, g.naam), g.rijen.map(function (r) { return vak(r, !!best && best.sleutel === r.sleutel); }));
    }
    function vak(r, best) {
      const per = function (cent) { return geld.alsEuro(Math.round(prijszoek.perMaat(cent, r.inhoud))) + ' ' + PER[r.inhoud.eenheid]; };
      const met = prijszoek.metActie(r, app.vandaag(), kaarten());
      const los = r.inhoud.eenheid === 'stuks' && r.inhoud.aantal === 1; // één stuk: dan is de prijs per stuk al de prijs
      const lijst = s.lijsten.find(function (x) { return x.winkel === r.winkel; });
      const verder = [(r.ongeveer ? 'ongeveer ' : '') + hoeveelheid.alsTekst(r.inhoud), los ? null : per(r.cent), r.was != null ? 'was bij jou ' + geld.alsEuro(r.was) : null, r.gezien !== nieuwste(lijst) ? 'prijs ' + (FE.prijzen.prijslijst.LIJSTEN[r.winkel].week ? 'uit de week van ' : 'van ') + datum.kort(r.gezien) : null, r.op ? 'nu niet te koop op Jumbo.com' : null].filter(Boolean).join(', ');
      const mijn = r.vast; // jouw eigen prijs voor dit pak
      return el('label', { class: 'prijskeuze-vak' + (mijn ? ' van-jou' : ''), 'data-pak': r.link.split('/').pop(), 'data-winkel': r.winkel },
        el('input', { type: 'checkbox', checked: !s.uit.has(r.sleutel), 'data-focus': 'p-' + r.sleutel, onchange: function (e) { if (e.target.checked) s.uit.delete(r.sleutel); else s.uit.add(r.sleutel); w.teken(); } }),
        el('span', null, merk(r.winkel), ' ', el('strong', null, geld.alsEuro(mijn && s.uit.has(r.sleutel) ? mijn.cent : r.cent)), ' ' + r.naam, best ? [' ', el('span', { class: 'laagst' }, 'goedkoopst')] : null,
          mijn ? el('small', null, s.uit.has(r.sleutel) ? 'Jouw prijs' + (mijn.dag ? ' van ' + datum.kort(mijn.dag) : '') + ' blijft staan. Vink aan voor de lijstprijs van ' + geld.alsEuro(r.cent) + '.' : 'De lijstprijs vervangt jouw prijs van ' + geld.alsEuro(mijn.cent) + '.') : el('small', null, verder),
          r.actie && !(mijn && s.uit.has(r.sleutel)) ? el('small', null, 'Aanbieding: ' + r.actie.tekst + ', ' + datum.kort(r.actie.van) + ' t/m ' + datum.kort(r.actie.tm) + (r.actie.online ? ', alleen online' : '') + (met != null ? '. Dan ' + (los ? geld.alsEuro(Math.round(met)) + ' per stuk' : per(met)) : '')) : null));
    }

    async function bewaar(l, n) {
      if (s.bezig) return;
      s.bezig = true;
      const v = app.voorstel;
      const oud = weg();
      const zoekt = v.actief ? v.actief.soort : null; // stond er een voorstel, dan rekenen we dat daarna opnieuw uit
      if (zoekt) v.terug();
      const ok = await app.wijzig(function (blad) { const x = prijszoek.neemOver(blad.stand, l, oud, app.vandaag()).concat(s.kaart ? invullen.kaart(blad.stand, 'ahBonus', true) : []); return x.length ? blad.voerUit(x) : null; });
      s.bezig = false;
      if (!ok) return;
      const gezien = prijszoek.overgeslagen(app.blad().stand, s.lijsten, app.vandaag());
      app.prijzenGezien = new Set(gezien);
      app.prijslijst.bewaarGezien(gezien);
      w.sluit();
      app.toon();
      toast(n ? prijzen(n) + ' overgenomen' : 'Je prijzen zijn bijgewerkt');
      if (zoekt === 'goedkoopste') v.goedkoopste(); else if (zoekt === 'vullen') v.vulAan(); else if (zoekt) v.optimaliseer();
    }
  }

  FE.schermen.prijszoeker = { open, startknop, nieuws, aantalNieuws, wanneer, AH_BRON };
})(FE);
