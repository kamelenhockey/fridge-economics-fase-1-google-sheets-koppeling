/*
  Alle prijzen van Albert Heijn en Jumbo bekijken. Je hoeft niets over te nemen: de app rekent altijd met de nieuwste lijst.
  Klopt een prijs niet in jouw winkel, dan verbeter je hem hier. Jouw prijs gaat daarna voor.
  De prijzen van Albert Heijn komen van AH Prijsindex, een site van iemand anders die ze elke week verzamelt. Dat staat er steeds bij.
*/
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { schakel, keuzerij, levend } = FE.schermen.velden;
  const { prijslaag, keuken, invullen, ingredienten } = FE.gegevens;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const TITEL = 'Prijzen van AH en Jumbo';
  const AH_BRON = { link: 'https://ahprijsindex.nl/', naam: 'AH Prijsindex' };
  const PER = { g: 'per kilo', ml: 'per liter', stuks: 'per stuk' };
  const EERST = 2;       // zoveel pakken per winkel staan er meteen
  const PER_KEER = 15;
  const klok = function (d) { return new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(d).replace(':', '.'); };
  const klein = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };

  /** De knop voor elk scherm waar prijzen staan. In het voorbeeld is hij er niet. */
  function startknop(app, soort, focus) {
    return app.demoOpen || !app.prijslijst ? null : knop('Bekijk alle prijzen', soort == null ? '' : soort, function () { open(app); }, { 'data-focus': focus || 'zoek-prijzen' });
  }

  function nieuwste(lijst) { return lijst.producten.reduce(function (d, p) { return p.gezien > d ? p.gezien : d; }, ''); }
  /** "van donderdag 31 dec" voor Jumbo, "uit de week van maandag 28 dec" voor Albert Heijn. */
  function wanneer(winkel, dag) { return (FE.prijzen.prijslijst.LIJSTEN[winkel].week ? 'uit de week van ' : 'van ') + datum.lang(dag); }
  /** Is deze lijst zo oud dat de prijzen in de winkel nu anders kunnen zijn? */
  function oud(app, lijst) { return nieuwste(lijst) < datum.verschuif(app.vandaag(), FE.prijzen.prijslijst.LIJSTEN[lijst.winkel].week ? -9 : -3); }
  /** Hoe staan de winkelprijzen ervoor? Kort, voor in de bovenrand. → { tekst, toon, uitleg } */
  function kort(app) {
    if (app.demoOpen) return { tekst: 'Verzonnen prijzen', toon: '', uitleg: 'In het voorbeeld zijn de prijzen verzonnen' };
    if (app.prijsstand.bezig) return { tekst: 'Prijzen ophalen…', toon: '', uitleg: 'De app haalt de winkelprijzen op' };
    if (!app.prijslijsten.length) return { tekst: 'Nog geen winkelprijzen', toon: 'let-op', uitleg: 'Er zijn nog geen winkelprijzen opgehaald' };
    const dag = app.prijslijsten.map(nieuwste).sort().pop();
    const te = app.prijslijsten.some(function (l) { return oud(app, l); });
    return { tekst: 'Prijzen van ' + datum.kort(dag), toon: te || app.prijslijsten.length < 2 ? 'let-op' : '', uitleg: app.prijslijsten.map(function (l) { return WINKELS[l.winkel].naam + ' ' + wanneer(l.winkel, nieuwste(l)); }).join(', ') };
  }
  function merk(winkel) { return el('span', { class: 'winkelmerk', 'data-merk': winkel }, WINKELS[winkel].naam); }

  /** Van welke dag zijn de prijzen van deze winkel? */
  function versheid(app, lijst) {
    const vandaag = app.vandaag();
    const dag = nieuwste(lijst);
    const week = FE.prijzen.prijslijst.LIJSTEN[lijst.winkel].week;
    const nu = dag === (week ? datum.maandagVan(vandaag) : vandaag);
    const o = oud(app, lijst);
    return el('p', { class: o ? 'kader' : null, 'data-winkel': lijst.winkel }, merk(lijst.winkel), ' ' + lijst.producten.length.toLocaleString('nl-NL') + ' prijzen ' + (nu ? (week ? 'van deze week' : 'van vandaag') : wanneer(lijst.winkel, dag)),
      lijst.winkel === 'ah' ? [', verzameld door ', FE.schermen.aanbiedingen.extern(AH_BRON.link, AH_BRON.naam), '.'] : ', van Jumbo.com' + (nu && lijst.gemaakt === dag ? ', gelezen om ' + klok(lijst.tijd) + ' uur' : '') + '.', o ? ' Dat is een tijd geleden. De prijs in de winkel kan nu anders zijn.' : null);
  }

  /** Hoe staat het met de prijzen? Voor elk scherm waar dat telt. */
  function stand(app) {
    if (app.demoOpen) return [];
    const uit = app.prijslijsten.map(function (l) { return versheid(app, l); });
    if (!uit.length) uit.push(el('p', { role: 'status' }, app.prijsstand.bezig ? 'We halen alle prijzen van AH en Jumbo op…' : 'De prijzen van AH en Jumbo zijn er nog niet.'));
    return uit.concat(storing(app).map(function (t) { return el('p', { class: 'kader', role: 'alert' }, t); }));
  }
  /** Wat er misging bij het ophalen. Is dat bij beide winkels hetzelfde, dan staat het er één keer. */
  function storing(app) {
    const alle = app.prijsstand.uitslag;
    const mis = alle.filter(function (x) { return x.fout; });
    if (!mis.length || app.prijsstand.bezig) return [];
    const na = function (x) { return x.lijst ? ' De app rekent verder met de vorige prijzen.' : ''; };
    if (mis.length === alle.length && mis.every(function (x) { return x.fout === mis[0].fout && !x.lijst === !mis[0].lijst; })) return [mis[0].fout + na(mis[0])];
    return mis.map(function (x) { return WINKELS[x.winkel].naam + ': ' + klein(x.fout) + na(x); });
  }

  let vorig = null;
  /** Alle prijzen per product. Rekent alleen opnieuw als er iets veranderde. */
  function overzicht(app) {
    const st = app.blad().stand;
    if (!vorig || vorig.stand !== st || vorig.lijsten !== app.prijslijsten || vorig.dag !== app.vandaag()) vorig = { stand: st, lijsten: app.prijslijsten, dag: app.vandaag(), uit: prijslaag.overzicht(st, app.prijslijsten, app.vandaag()) };
    return vorig.uit;
  }

  /** begin: { product: id } om meteen bij één product te staan */
  function open(app, begin) {
    if (app.demoOpen) return;
    const b = app.voorstel.basis();
    const nodig = new Set((b.uitkomst.behoefte || []).map(function (r) { return r.ingredientId; }));
    const s = Object.assign({ kijk: nodig.size ? 'week' : 'acties', term: '', product: null, aantal: PER_KEER }, begin);
    const open = new Set(s.product ? [s.product] : []);
    const w = levend(function () { return { titel: TITEL, delen: app.prijslijsten.length ? klaar() : leeg() }; }, { klasse: 'breed' });
    if (!app.prijslijsten.length && !app.prijsstand.bezig) ververs();

    function ververs() { const p = app.kijkPrijzen(true).then(function () { w.teken(); }); w.teken(); return p; }
    function leeg() {
      return [stand(app), app.prijsstand.bezig ? null : [el('p', null, 'Probeer het later nog eens, of vul prijzen zelf in bij Voorraad en bon.'), knop('Probeer opnieuw', 'hoofd', ververs, { 'data-focus': 'opnieuw' })]];
    }

    function zichtbaar(alle) {
      const t = s.term.trim().toLowerCase();
      if (t) return alle.filter(function (g) { return g.naam.toLowerCase().indexOf(t) !== -1 || g.rijen.some(function (r) { return r.naam.toLowerCase().indexOf(t) !== -1; }); });
      if (s.product) return alle.filter(function (g) { return g.id === s.product; });
      return s.kijk === 'week' ? alle.filter(function (g) { return nodig.has(g.id); }) : s.kijk === 'acties' ? alle.filter(function (g) { return g.rijen.some(function (r) { return r.actie; }); }) : alle;
    }

    function klaar() {
      const alle = overzicht(app);
      const l = zichtbaar(alle);
      const t = { ah: 0, jumbo: 0, gelijk: 0 };
      alle.forEach(function (g) { if (g.best.ah && g.best.jumbo) t[g.laagste || 'gelijk']++; });
      const st = app.blad().stand;
      const weg = prijslaag.overbodig(st, app.prijslijsten, app.vandaag());
      const veld = el('input', { type: 'search', value: s.term, 'data-focus': 'zoek', placeholder: 'Zoek een product', 'aria-label': 'Zoek een product', oninput: function () {
        s.term = veld.value; s.product = null; s.aantal = PER_KEER;
        const p = veld.selectionStart;
        w.teken();
        const n = w.el.querySelector('[data-focus="zoek"]');
        n.setSelectionRange(p, p);
      } });
      return [
        el('div', { class: 'prijsbronnen' }, stand(app)),
        t.ah + t.jumbo + t.gelijk ? el('p', { class: 'prijsstand' }, 'Goedkoopst per kilo, liter of stuk: ', el('strong', null, 'AH bij ' + t.ah), ' en ', el('strong', null, 'Jumbo bij ' + t.jumbo), ' producten.' + (t.gelijk ? ' Bij ' + t.gelijk + ' is het gelijk.' : '')) : null,
        kaartvraag(app, function () { w.teken(); }),
        keuzerij('Welke prijzen?', [['week', 'In mijn week'], ['acties', 'Aanbiedingen'], ['alles', 'Alles']], s.term.trim() || s.product ? null : s.kijk, function (x) { s.kijk = x; s.term = ''; s.product = null; s.aantal = PER_KEER; w.teken(); }, 'kijk'), veld,
        l.length ? el('ul', { class: 'prijskeuze', 'data-aantal': String(l.length) }, l.slice(0, s.aantal).map(groep)) : el('p', null, s.term.trim() ? 'Geen product gevonden met “' + s.term.trim() + '”.' : s.kijk === 'week' ? 'Er staan nog geen gerechten in je week.' : 'Er zijn nu geen aanbiedingen bekend.'),
        l.length > s.aantal ? knop('Toon meer producten', '', function () { s.aantal += PER_KEER; w.teken(); }, { 'data-focus': 'meer' }) : null,
        weg.length ? el('div', { class: 'melding' }, el('p', null, 'Er staan nog ' + weg.length + (weg.length === 1 ? ' prijs' : ' prijzen') + ' van een oudere versie in je gegevens. Die tellen niet meer mee.'), knop('Ruim ze op', '', async function () {
          if (await app.wijzig(function (blad) { const x = prijslaag.overbodig(blad.stand, app.prijslijsten, app.vandaag()).reduce(function (uit, r) { return uit.concat(invullen.wisPrijs(blad.stand, r)); }, []); return x.length ? blad.voerUit(x) : null; })) { toast('Oude prijzen opgeruimd'); w.teken(); }
        }, { 'data-focus': 'opruimen' })) : null,
        el('p', { class: 'klein' }, 'In jouw winkel kan een prijs anders zijn. Tik dan op de prijs en verbeter hem. AH Prijsindex is geen site van Albert Heijn.'),
        el('div', { class: 'knoppen plakkend' }, knop(app.prijsstand.bezig ? 'Bezig met ophalen…' : 'Kijk of er nieuwe prijzen zijn', '', function () { ververs().then(function () { toast(storing(app).length ? 'Ophalen lukte niet helemaal' : 'Dit zijn de nieuwste prijzen'); }); }, { disabled: app.prijsstand.bezig, 'data-focus': 'ververs-prijzen' }), knop('Klaar', 'hoofd', function () { w.sluit(); }, { 'data-focus': 'klaar' }))];
    }

    function groep(g) {
      const helemaal = open.has(g.id);
      const per = function (x) { return g.rijen.filter(function (r) { return r.winkel === x; }); };
      const rijen = ['ah', 'jumbo'].reduce(function (uit, x) { return uit.concat(helemaal ? per(x) : per(x).filter(function (r, n) { return n < EERST || r.eigen; })); }, []);
      const best = g.laagste ? g.best[g.laagste] : null;
      return el('li', { 'data-product': g.id }, el('h3', null, g.naam), rijen.map(function (r) { return vak(g, r, r === best); }),
        g.rijen.length > rijen.length || helemaal ? knop(helemaal ? 'Toon minder' : 'Toon alle ' + g.rijen.length + ' pakken', 'tekst klein', function () { if (helemaal) open.delete(g.id); else open.add(g.id); w.teken(); }, { 'data-focus': 'alle-' + g.id }) : null);
    }
    function vak(g, r, best) {
      const per = function (cent) { return geld.alsEuro(Math.round(prijslaag.perMaat(cent, r.inhoud))) + ' ' + PER[r.inhoud.eenheid]; };
      const los = r.inhoud.eenheid === 'stuks' && r.inhoud.aantal === 1; // één stuk: dan is de prijs per stuk al de prijs
      const lijst = app.prijslijsten.find(function (x) { return x.winkel === r.winkel; });
      const verder = [(r.ongeveer ? 'ongeveer ' : '') + hoeveelheid.alsTekst(r.inhoud), los ? null : per(r.cent), r.eigen ? 'jouw prijs' + (r.gezien ? ' van ' + datum.kort(r.gezien) : '') : lijst && r.gezien !== nieuwste(lijst) ? 'prijs ' + (FE.prijzen.prijslijst.LIJSTEN[r.winkel].week ? 'uit de week van ' : 'van ') + datum.kort(r.gezien) : null].filter(Boolean);
      return el('button', { type: 'button', class: 'prijskeuze-vak' + (r.eigen ? ' van-jou' : ''), 'data-pak': r.link ? r.link.split('/').pop() : null, 'data-winkel': r.winkel, 'data-focus': 'p-' + r.id, 'aria-label': r.naam + ' bij ' + WINKELS[r.winkel].naam + ', ' + geld.alsEuro(r.cent) + '. Verbeter de prijs', onclick: function () { verbeter(g, r); } },
        merk(r.winkel), el('span', null, el('strong', null, geld.alsEuro(r.cent)), ' ' + r.naam, best ? [' ', el('span', { class: 'laagst' }, 'goedkoopst')] : null, el('small', null, verder.join(', ')),
          r.actie ? el('small', null, 'Aanbieding: ' + r.actie.tekst + ', ' + datum.kort(r.actie.van) + ' t/m ' + datum.kort(r.actie.tm) + (r.actie.online ? ', alleen online' : '') + (r.nu != null ? '. Dan ' + (los ? geld.alsEuro(Math.round(r.nu)) + ' per stuk' : per(r.nu)) : '')) : null));
    }
    function verbeter(g, r) {
      const st = app.blad().stand;
      const i = keuken.ingredienten(st).find(function (x) { return x.id === g.id; }) || ingredienten.PER_ID.get(g.id);
      const rec = prijslaag.record(st, app.levering(), r.id);
      if (!rec) return;
      w.sluit();
      FE.schermen.vragen.prijs(app, i, r.winkel, rec);
    }
  }

  /** Heb je nog geen Bonuskaart aangezet, dan tellen de aanbiedingen van AH niet mee. Dat laten we zien waar het verschil maakt. */
  function kaartvraag(app, daarna) {
    if (keuken.kaarten(app.blad().stand).ahBonus || !app.prijslijsten.some(function (x) { return x.winkel === 'ah'; })) return null;
    return [schakel('Ik heb een ' + KAARTEN.ahBonus.naam, false, function () { app.wijzig(function (blad) { return blad.voerUit(invullen.kaart(blad.stand, 'ahBonus', true)); }).then(function () { daarna(); }); }, 'bonuskaart'),
      el('p', { class: 'klein' }, 'Zonder kaart tellen aanbiedingen van AH niet mee.')];
  }

  FE.schermen.prijszoeker = { open, kort, startknop, kaartvraag, stand, storing, overzicht, oud, wanneer, AH_BRON };
})(FE);
