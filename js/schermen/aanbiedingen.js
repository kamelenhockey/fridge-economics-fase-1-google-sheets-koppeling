/* Aanbiedingen ophalen, plakken en nakijken. Er telt pas iets mee nadat jij het hier hebt bevestigd. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, lijst, levend } = FE.schermen.velden;
  const { keuken, lezen, aanbiedingen, woorden } = FE.gegevens;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const { SOORTEN } = FE.reken.acties;
  const { passend, naarBasis } = FE.reken.eenheden;
  const EENHEDEN = ['g', 'kg', 'ml', 'l', 'stuks'];
  // De openbare actiepagina's van de winkels. Deze app leest ze niet uit: jij kopieert, wij lezen de tekst.
  const PAGINA = { ah: { url: 'https://www.ah.nl/bonus', titel: 'Bonus bij Albert Heijn' }, jumbo: { url: 'https://www.jumbo.com/aanbiedingen/', titel: 'Aanbiedingen bij Jumbo' } };
  const ACTIES = [['geen', 'Geen aanbieding'], ['1+1', '1+1 gratis'], ['2+1', '2+1 gratis'], ['tweede-halve-prijs', 'Tweede halve prijs'], ['x-voor-y', 'Meer stuks voor één bedrag'],
    ['vaste-prijs', 'Tijdelijk een lagere prijs'], ['percentage', 'Korting in procenten'], ['verkoop', 'De prijs hierboven is al de actieprijs']];
  const PER = { kg: 'g', l: 'ml', stuk: 'stuks' };
  const BEDRAG = ['prijs', 'actieprijs', 'procent', 'stuks']; // verander je dit, dan is het jouw prijs en blijft die staan
  let teller = 0;

  function kaartVan(winkel) { return Object.keys(KAARTEN).find(function (k) { return KAARTEN[k].winkel === winkel; }); }
  function extern(url, tekst) { return el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: 'link' }, tekst); }

  // ---------- Van gelezen regel naar invulvelden en terug ----------

  function sleutelVan(regel, prijs) {
    if (!regel) return prijs && prijs.soort === 'verkoop' ? 'verkoop' : 'geen';
    return regel.soort === 'gratis' ? regel.betaal + '+' + regel.gratis : regel.soort;
  }
  /** r: uit lezen.aanbieding of aanbiedingen.vanDeal. standaard: { winkel, van, tm } voor de hele selectie */
  function velden(r, standaard) {
    const p = r.periode || {};
    const g = r.regel || {};
    return {
      bron: r.bron, tekst: r.tekst || (typeof r.bron === 'string' && r.bron !== 'koopwizer' ? r.bron : r.naam), herkomst: r.bron === 'koopwizer' ? 'koopwizer' : r.leeg ? 'zelf' : 'geplakt', nummer: r.nummer || null, link: r.link || null,
      winkel: r.winkel || standaard.winkel || '', naam: r.naam || '', product: r.ingredient ? r.ingredient.naam : '', zeker: !!r.zeker, let: r.let || null, voorwaarde: r.voorwaarde || null,
      inhoud: r.inhoud ? hoeveelheid.getal(r.inhoud.aantal) : '', eenheid: r.inhoud ? r.inhoud.eenheid : r.ingredient ? r.ingredient.eenheid : 'g',
      prijs: r.prijs ? geld.alsInvoer(r.prijs.cent) : '', per: r.prijs ? r.prijs.per : 'verpakking', actie: sleutelVan(r.regel, r.prijs), stuks: g.stuks ? String(g.stuks) : '', actieprijs: g.cent ? geld.alsInvoer(g.cent) : '', procent: g.procent ? hoeveelheid.getal(g.procent) : '',
      van: p.van || standaard.van || '', tm: p.tm || standaard.tm || '', eigenPeriode: !!p.tm, max: '', kaart: !!r.kaart, persoonlijk: !!r.persoonlijk, geactiveerd: false, alleenOnline: !!r.alleenOnline,
      aan: false, open: false, behoud: true, fout: '', twijfel: (r.mist || []).slice()
    };
  }
  /** → { fout } of { rij } voor aanbiedingen.bewaar. Leest elk veld streng: wat niet klopt, vragen we. */
  function rijVan(f, stand) {
    const eigen = keuken.ingredienten(stand);
    const naam = f.product.trim();
    const i = eigen.find(function (x) { return x.id === soorten.ingredientId(naam); });
    if (!f.winkel) return { fout: 'Kies de winkel.', veld: 'winkel' };
    if (!naam) return { fout: 'Bij welk ingrediënt hoort dit?', veld: 'product' };
    const h = hoeveelheid.lees(f.inhoud, f.eenheid);
    if (!h.ok || !h.waarde) return { fout: h.ok ? 'Hoeveel zit er in één verpakking?' : 'Inhoud: ' + h.fout, veld: 'inhoud' };
    if (i && naarBasis(h.waarde, i) == null) return { fout: hoeveelheid.alsTekst(h.waarde) + ' past niet bij ' + i.naam.toLowerCase() + '. Vul de inhoud in als ' + passend(i.eenheid).join(' of ') + '.', veld: 'inhoud' };
    const p = geld.leesPrijs(f.prijs);
    if (!p.ok) return { fout: String(f.prijs).trim() ? 'Prijs: ' + p.fout : 'Wat kost één verpakking zonder actie?', veld: 'prijs' };
    const rij = { winkel: f.winkel, naam: f.naam.trim() || naam, inhoud: h.waarde, prijs: { cent: p.cent, per: f.per, soort: f.actie === 'verkoop' ? 'verkoop' : 'normaal' }, regel: null, tijdelijk: f.actie !== 'geen', periode: null,
      kaart: f.kaart ? kaartVan(f.winkel) : null, persoonlijk: f.persoonlijk, geactiveerd: f.persoonlijk && f.geactiveerd, alleenOnline: f.alleenOnline, maxKeer: null, bron: f.herkomst, link: f.link, nummer: f.nummer };
    if (i) rij.ingredientId = i.id; else rij.nieuw = { naam: naam, eenheid: (FE.reken.eenheden.BASIS[f.eenheid] || [f.eenheid])[0] };
    if (rij.tijdelijk) {
      if (f.actie !== 'verkoop') {
        const m = /^(\d+)\+(\d+)$/.exec(f.actie);
        const b = f.actie === 'x-voor-y' || f.actie === 'vaste-prijs' ? geld.leesPrijs(f.actieprijs) : null;
        if (b && !b.ok) return { fout: 'Actieprijs: ' + b.fout, veld: 'actieprijs' };
        rij.regel = m ? { soort: 'gratis', betaal: +m[1], gratis: +m[2] } : f.actie === 'x-voor-y' ? { soort: f.actie, stuks: Number(f.stuks), cent: b.cent } : f.actie === 'vaste-prijs' ? { soort: f.actie, cent: b.cent }
          : f.actie === 'percentage' ? { soort: f.actie, procent: Number(String(f.procent).trim().replace(',', '.')) } : { soort: f.actie };
        if (!SOORTEN[rij.regel.soort].klopt(rij.regel)) return { fout: f.actie === 'percentage' ? 'Vul een korting in tussen 0 en 100 procent.' : 'Vul in om hoeveel stuks het gaat, van 2 tot 50.', veld: 'actie' };
      }
      if (!datum.isDatum(f.van) || !datum.isDatum(f.tm)) return { fout: 'Van wanneer tot en met wanneer geldt dit?', veld: 'periode' };
      if (f.van > f.tm) return { fout: 'De einddatum ligt voor de begindatum.', veld: 'periode' };
      rij.periode = { van: f.van, tm: f.tm };
      if (f.max.trim()) { const n = Number(f.max); if (!Number.isInteger(n) || n < 1 || n > 999) return { fout: 'Vul bij het maximum een heel getal in, of laat het leeg.', veld: 'max' }; rij.maxKeer = n; }
    }
    return { rij: rij };
  }
  /** "Penne, 500 g, normaal € 1,60, 1+1 gratis, 28 dec t/m 3 jan" */
  function samengevat(f) {
    const p = geld.leesPrijs(f.prijs);
    const a = ACTIES.find(function (x) { return x[0] === f.actie; });
    const actieprijs = geld.leesPrijs(f.actieprijs);
    const actie = f.actie === 'geen' ? null : f.actie === 'verkoop' ? 'dit is al de actieprijs' : f.actie === 'x-voor-y' ? (f.stuks || '?') + ' voor ' + (actieprijs.ok ? geld.alsEuro(actieprijs.cent) : '?') : f.actie === 'vaste-prijs' ? 'nu ' + (actieprijs.ok ? geld.alsEuro(actieprijs.cent) : '?')
      : f.actie === 'percentage' ? (f.procent || '?') + '% korting' : a ? a[1].toLowerCase() : f.actie + ' gratis';
    return [f.inhoud ? f.inhoud + ' ' + (f.eenheid === 'stuks' && f.inhoud === '1' ? 'stuk' : f.eenheid) : 'inhoud onbekend', p.ok ? (f.actie === 'verkoop' ? '' : 'normaal ') + geld.alsEuro(p.cent) + (PER[f.per] ? ' per ' + (f.per === 'kg' ? 'kilo' : f.per === 'l' ? 'liter' : 'stuk') : '') : 'prijs onbekend', actie,
      f.actie !== 'geen' ? (f.tm ? (f.van ? datum.kort(f.van) + ' ' : '') + 't/m ' + datum.kort(f.tm) : 'datum onbekend') : null, f.kaart && f.winkel ? 'met ' + KAARTEN[kaartVan(f.winkel)].naam : null, f.alleenOnline ? 'alleen online' : null].filter(Boolean).join(', ');
  }

  // ---------- Eén regel met al zijn velden ----------

  /** w: levend venster. n: volgnummer voor de focus. alles: ook zonder uitklappen alle velden tonen */
  function regelvelden(f, n, app, teken) {
    const stand = app.blad().stand;
    const alle = keuken.ingredienten(stand);
    const lijstId = 'producten-' + (++teller);
    const i = alle.find(function (x) { return x.id === soorten.ingredientId(f.product.trim()); });
    const v = function (tekst, naam, extra, uitleg) {
      const inv = el('input', Object.assign({ value: f[naam], autocomplete: 'off', 'data-focus': naam + '-' + n, oninput: function () { f[naam] = inv.value; f.fout = ''; if (f.herkomst === 'koopwizer' && BEDRAG.indexOf(naam) !== -1) f.herkomst = 'zelf'; } }, extra));
      return el('label', { class: 'veld' }, tekst, inv, uitleg ? el('small', null, uitleg) : null);
    };
    const acties = ACTIES.some(function (a) { return a[0] === f.actie; }) ? ACTIES : [[f.actie, f.actie + ' gratis']].concat(ACTIES);
    const k = f.winkel ? kaartVan(f.winkel) : null;
    return el('div', { class: 'venster-inhoud regelvelden' },
      el('div', { class: 'velden' }, el('label', { class: 'veld' }, 'Hoort bij ingrediënt', (function () { const inv = el('input', { value: f.product, list: lijstId, autocomplete: 'off', maxlength: '120', 'data-focus': 'product-' + n, onchange: function () { f.product = inv.value.trim(); f.zeker = true; f.fout = ''; teken(); } }); return inv; })()),
        el('datalist', { id: lijstId }, alle.map(function (x) { return el('option', { value: x.naam }); })), lijst('Winkel', [['', 'Kies een winkel']].concat(Object.keys(WINKELS).map(function (w) { return [w, WINKELS[w].naam]; })), f.winkel, function (x) { f.winkel = x; f.fout = ''; teken(); }, 'winkel-' + n)),
      v('Naam op de verpakking', 'naam', { maxlength: '120' }),
      el('div', { class: 'velden' }, v('Inhoud van één pak', 'inhoud', { inputmode: 'decimal' }), lijst('Eenheid', (i ? passend(i.eenheid) : EENHEDEN).map(function (e) { return [e, e]; }), f.eenheid, function (x) { f.eenheid = x; }, 'eenheid-' + n)),
      el('div', { class: 'velden' }, v(f.actie === 'verkoop' ? 'Prijs' : 'Prijs zonder actie', 'prijs', { inputmode: 'decimal', placeholder: '0,00' }), lijst('Geldt', [['verpakking', 'per pak'], ['kg', 'per kilo'], ['l', 'per liter'], ['stuk', 'per stuk']].filter(function (p) { return p[0] === 'verpakking' || !i || PER[p[0]] === i.eenheid; }), f.per, function (x) { f.per = x; }, 'per-' + n)),
      lijst('Aanbieding', acties, f.actie, function (x) { f.actie = x; f.fout = ''; teken(); }, 'actie-' + n),
      f.actie === 'x-voor-y' ? el('div', { class: 'velden' }, v('Aantal stuks', 'stuks', { inputmode: 'numeric' }), v('Samen voor', 'actieprijs', { inputmode: 'decimal', placeholder: '0,00' })) : null,
      f.actie === 'vaste-prijs' ? v('Actieprijs per pak', 'actieprijs', { inputmode: 'decimal', placeholder: '0,00' }) : null,
      f.actie === 'percentage' ? v('Korting in %', 'procent', { inputmode: 'decimal' }) : null,
      f.actie !== 'geen' ? [el('div', { class: 'velden' }, v('Geldig van', 'van', { type: 'date' }), v('Geldig t/m', 'tm', { type: 'date' })),
        k ? schakel('Alleen met ' + KAARTEN[k].naam, f.kaart, function (x) { f.kaart = x; }, 'kaart-' + n) : null,
        schakel('Alleen online', f.alleenOnline, function (x) { f.alleenOnline = x; teken(); }, 'online-' + n), f.alleenOnline ? el('p', { class: 'klein' }, 'We rekenen met winkels waar je zelf heen gaat. Deze actie telt dus niet mee.') : null,
        schakel('Persoonlijke aanbieding', f.persoonlijk, function (x) { f.persoonlijk = x; teken(); }, 'persoonlijk-' + n),
        f.persoonlijk ? schakel('Ik heb hem geactiveerd', f.geactiveerd, function (x) { f.geactiveerd = x; }, 'geactiveerd-' + n) : null,
        v('Hooguit hoe vaak op één bon?', 'max', { inputmode: 'numeric' }, 'Leeg als er geen maximum bij staat')] : null);
  }

  // ---------- Nakijken ----------

  /** o: { titel, uitleg, rijen: [velden], standaard, terug, onbekend } */
  function nakijken(app, o) {
    const stand = function () { return app.blad().stand; };
    let bezig = false;
    let fout = '';
    const kent = o.rijen.filter(function (f) { return f.product; });
    const niet = o.rijen.filter(function (f) { return !f.product; });
    kent.forEach(function (f) { f.aan = o.zelfKiezen ? false : !f.twijfel.length && !rijVan(f, stand()).fout; });

    const w = levend(function () {
      const n = o.rijen.filter(function (f) { return f.aan; }).length;
      return { titel: o.titel, delen: [
        el('p', null, o.uitleg), o.kop ? o.kop(function () { w.teken(); }) : null,
        kent.length ? el('ul', { class: 'actielijst' }, kent.map(function (f) { return regel(f, o.rijen.indexOf(f)); })) : el('p', { class: 'kader' }, o.leeg || 'We herkenden geen producten in deze tekst.'),
        niet.length ? el('details', { open: !kent.length && niet.length < 6 }, el('summary', { 'data-focus': 'niet' }, niet.length + (niet.length === 1 ? ' regel hoort' : ' regels horen') + ' niet bij een ingrediënt dat we kennen'),
          el('ul', { class: 'actielijst' }, niet.slice(0, 150).map(function (f) { return regel(f, o.rijen.indexOf(f)); })), niet.length > 150 ? el('p', { class: 'klein' }, 'En nog ' + (niet.length - 150) + ' andere.') : null) : null,
        el('p', { class: 'fout', role: 'alert' }, fout),
        el('div', { class: 'knoppen plakkend' }, knop(n ? 'Bewaar ' + n + (n === 1 ? ' prijs' : ' prijzen') : 'Vink eerst iets aan', 'hoofd', bewaar, { disabled: !n, 'data-focus': 'bewaar' }), o.terug ? knop('Terug', '', function () { w.sluit(); o.terug(); }) : knop('Annuleren', '', function () { w.sluit(); }))] };
    }, { klasse: 'breed' });

    function eigenPrijs(f) {
      const r = rijVan(f, stand());
      if (r.fout || !r.rij.ingredientId) return null;
      const al = keuken.waarde(stand(), aanbiedingen.productId(stand(), r.rij));
      return al && al.bron !== 'koopwizer' && al.bron !== 'schatting' ? al : null;
    }
    function regel(f, n) {
      const r = rijVan(f, stand());
      const al = f.herkomst === 'koopwizer' && !r.fout ? eigenPrijs(f) : null;
      const open = f.twijfel.filter(function (x) { return x === 'koppeling' ? !f.zeker : x === 'voorwaarde' || x === 'actie'; });
      return el('li', { class: 'actieregel' + (f.aan && r.fout ? ' fout-rand' : ''), 'data-actie': String(n) },
        el('label', { class: 'vink' }, el('input', { type: 'checkbox', checked: f.aan, 'aria-label': (f.naam || f.tekst) + ' overnemen', 'data-focus': 'aan-' + n, onchange: function (e) { f.aan = e.target.checked; if (f.aan && rijVan(f, stand()).fout) f.open = true; if (f.aan) f.twijfel = []; w.teken(); } })),
        el('div', null, el('strong', null, f.naam || f.product || 'Naamloos'), f.winkel ? el('span', { class: 'winkelnaam' }, ' bij ' + WINKELS[f.winkel].naam) : null,
          el('p', null, samengevat(f)),
          f.product && woorden.normaal(f.product) !== woorden.normaal(f.naam) ? el('p', { class: 'klein' }, 'Telt als ' + f.product.toLowerCase() + '.') : null, f.let ? el('p', { class: 'klein' }, f.let) : null,
          r.fout ? el('p', { class: f.aan ? 'fout' : 'mist' }, r.fout) : open.length ? el('p', { class: 'mist' }, 'Controle nodig. ' + (open.indexOf('koppeling') !== -1 ? 'Hoort dit echt bij ' + f.product.toLowerCase() + '? ' : '') + (open.indexOf('voorwaarde') !== -1 ? (f.herkomst === 'koopwizer' ? 'Kijk in de folder of deze prijs voor één pak geldt. ' : 'Kijk bij de winkel wat je voor deze prijs moet doen. ') : '') + (open.indexOf('actie') !== -1 ? 'We zien een actie, maar niet welke. ' : '') + 'Vink aan als het klopt.') : null,
          al ? [el('p', { class: 'klein' }, f.behoud ? 'Je hebt hier al een eigen prijs van ' + geld.alsEuro(al.prijs.cent) + '. Die blijft staan.' : 'Je eigen prijs van ' + geld.alsEuro(al.prijs.cent) + ' wordt vervangen.'), schakel('Vervang mijn eigen prijs', !f.behoud, function (x) { f.behoud = !x; w.teken(); }, 'vervang-' + n)] : null,
          el('details', { open: f.open, ontoggle: function (e) { const was = f.open; f.open = e.target.open; if (f.open && !was) w.teken(); } }, el('summary', { 'data-focus': 'open-' + n }, 'Verbeter'), f.open ? regelvelden(f, n, app, function () { w.teken(); }) : null)));
    }
    async function bewaar() {
      if (bezig) return;
      const gekozen = o.rijen.filter(function (f) { return f.aan; });
      const klaar = gekozen.map(function (f) { const r = rijVan(f, stand()); f.fout = r.fout || ''; if (r.fout) f.open = true; return r; });
      const mis = klaar.filter(function (r) { return r.fout; }).length;
      fout = mis ? (mis === 1 ? 'Eén regel is' : mis + ' regels zijn') + ' nog niet compleet.' : '';
      if (mis) { w.teken(); return; }
      bezig = true;
      const ok = await app.wijzig(function (blad) {
        const houd = klaar.filter(function (r, i) { return gekozen[i].herkomst === 'koopwizer' && gekozen[i].behoud; }).map(function (r) { return r.rij; });
        const nieuw = klaar.map(function (r) { return r.rij; }).filter(function (r) { return houd.indexOf(r) === -1; });
        const l = aanbiedingen.bewaar(blad.stand, nieuw, app.vandaag(), false).concat(aanbiedingen.bewaar(blad.stand, houd, app.vandaag(), true));
        const gezien = new Set();
        const los = l.filter(function (x) { if (gezien.has(x.recordId)) return false; gezien.add(x.recordId); return true; });
        return los.length ? blad.voerUit(los) : null;
      });
      bezig = false;
      if (!ok) return;
      w.sluit();
      toast(gekozen.length === 1 ? 'Prijs bewaard' : gekozen.length + ' prijzen bewaard');
    }
  }

  // ---------- Plakken ----------

  function plakken(app, winkel) {
    const s = { winkel: winkel || '', van: app.vandaag(), tm: datum.verschuif(datum.maandagVan(app.vandaag()), 6), tekst: '' };
    const open = function () {
      const w = levend(function () {
        const vak = el('textarea', { rows: '9', 'data-focus': 'tekst', placeholder: 'AH | Penne | 500 g | normaal €1,60 | 1+1 gratis', oninput: function () { s.tekst = vak.value; } });
        vak.value = s.tekst;
        const dag = function (tekst, naam) { const i = el('input', { type: 'date', value: s[naam], 'data-focus': naam, onchange: function () { s[naam] = i.value; } }); return el('label', { class: 'veld' }, tekst, i); };
        const fout = el('p', { class: 'fout', role: 'alert' });
        return { titel: 'Plak aanbiedingen', delen: [
          el('ol', null, el('li', null, 'Open ', extern(PAGINA.ah.url, PAGINA.ah.titel), ' of ', extern(PAGINA.jumbo.url, PAGINA.jumbo.titel), '.'), el('li', null, 'Selecteer de tekst van de producten en kopieer die.'), el('li', null, 'Plak hieronder. Daarna kijk je alles na.')),
          keuzerij('Winkel', [['ah', 'Albert Heijn'], ['jumbo', 'Jumbo'], ['', 'Staat in de tekst']], s.winkel, function (x) { s.winkel = x; w.teken(); }, 'winkel'),
          el('div', { class: 'velden' }, dag('Geldig van', 'van'), dag('Geldig t/m', 'tm')), el('p', { class: 'klein' }, 'Staat er bij een regel een andere datum of winkel, dan gaat die voor.'),
          el('label', { class: 'veld' }, 'Aanbiedingen', vak), fout,
          el('div', { class: 'knoppen' }, knop('Lees aanbiedingen', 'hoofd', function () {
            const stand = app.blad().stand;
            const gelezen = lezen.aanbiedingen(s.tekst, keuken.eigenIngredienten(stand), app.vandaag());
            if (!gelezen.length) { fout.textContent = 'Plak eerst de tekst met aanbiedingen.'; vak.focus(); return; }
            w.sluit();
            nakijken(app, { titel: 'Klopt dit?', uitleg: 'Alles wat compleet is, staat al aan. Kijk of het klopt met wat je op de site ziet.', rijen: gelezen.map(function (r) { return velden(r, s); }), terug: open });
          }, { 'data-focus': 'lees' }), knop('Eén product invoeren', '', function () { w.sluit(); een(app, s.winkel); }))] };
      }, { klasse: 'breed' });
    };
    open();
  }

  /**
   * Eén product opzoeken bij de prijsbron. Alleen dit zoekwoord gaat mee, en pas na een tik.
   * wat() geeft { naam, winkel }. kies(r) krijgt { winkel, naam, cent, inhoud: { aantal, eenheid } | null, link }.
   */
  function zoekhulp(app, wat, kies) {
    if (app.demoOpen || !app.prijzen) return null;
    const vak = el('div', { class: 'zoekhulp', role: 'status' });
    const start = knop('Zoek op KoopWizer', '', async function () {
      const w = wat();
      if (String(w.naam || '').trim().length < 2) { vak.replaceChildren(el('p', { class: 'klein' }, 'Vul eerst in welk product je zoekt.')); return; }
      start.disabled = true;
      vak.replaceChildren(el('p', { class: 'klein' }, 'We zoeken ' + w.naam.trim().toLowerCase() + '…'));
      try {
        const hier = w.winkel ? ' bij ' + WINKELS[w.winkel].naam : '';
        // Eerst wat precies zo heet, dan wat erop lijkt, dan de rest. Binnen een groep blijft de volgorde van de bron: goedkoopste eerst.
        const past = function (r) { const g = woorden.zoek(r.naam, []); const zelfde = g && soorten.ingredientId(g.ingredient.naam) === soorten.ingredientId(w.naam); return zelfde && g.zeker ? 0 : zelfde ? 1 : 2; };
        const l = (await app.prijzen.zoek(w.naam)).filter(function (r) { return !w.winkel || r.winkel === w.winkel; }).map(function (r) { return [past(r), r]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }).slice(0, 8);
        const link = extern(FE.prijzen.koopwizer.zoeklink(w.naam), 'KoopWizer');
        vak.replaceChildren.apply(vak, l.length ? [el('ul', { class: 'zoekresultaat' }, l.map(function (r) {
          const g = lezen.inhoudVan(r.inhoud || r.naam);
          const h = g ? g.inhoud : null;
          const actie = r.nuCent || r.actie ? 'Nu in de actie' + (r.nuCent ? ' voor ' + geld.alsEuro(r.nuCent) : '') + (r.actie ? ': ' + r.actie : '') + (r.actieTm ? ', t/m ' + datum.kort(r.actieTm) : '') + '. ' : '';
          return el('li', null, el('button', { type: 'button', onclick: function () {
            vak.replaceChildren(el('p', { class: 'klein' }, 'Overgenomen van ', link, '. ' + actie + (r.gezien ? 'Deze prijs is gezien op ' + datum.kort(r.gezien) + '. ' : '') + (h ? '' : 'De inhoud staat er niet bij. ') + 'Kijk na of het klopt en bewaar het. ', r.link ? extern(r.link, 'Bekijk het bij ' + WINKELS[r.winkel].naam) : null));
            kies(Object.assign({}, r, { inhoud: h }));
          } }, el('span', null, el('strong', null, r.naam), el('small', null, WINKELS[r.winkel].naam + ', ' + (h ? hoeveelheid.alsTekst(h) : 'inhoud onbekend') + (r.gezien ? ', gezien ' + datum.kort(r.gezien) : '')), actie ? el('small', null, actie.trim()) : null), el('span', null, geld.alsEuro(r.cent))));
        })), el('p', { class: 'klein' }, 'Bron: ', link, '. Kijk naar de datum: een prijs kan ouder zijn.')] : [el('p', { class: 'klein' }, 'KoopWizer vond niets' + hier + '. Vul de prijs zelf in.')]);
      } catch (e) { vak.replaceChildren(el('p', { class: 'klein' }, (e.code ? e.message : 'Zoeken lukte niet.') + ' Vul de prijs zelf in.')); }
      start.disabled = false;
      start.scrollIntoView({ block: 'start' }); // anders staan de resultaten onder de knoppenbalk
    }, { 'data-focus': 'zoek-online' });
    return el('div', { class: 'zoekblok' }, start, vak);
  }

  /** Het korte formulier voor één product of een persoonlijke aanbieding. */
  function een(app, winkel, product) {
    const f = velden({ leeg: true, bron: '', naam: '', ingredient: product || null, zeker: true, mist: [] }, { winkel: winkel || '', van: app.vandaag(), tm: datum.verschuif(datum.maandagVan(app.vandaag()), 6) });
    let bezig = false;
    const hulp = zoekhulp(app, function () { return { naam: f.product || f.naam, winkel: f.winkel }; }, function (r) {
      Object.assign(f, { winkel: r.winkel, naam: r.naam, prijs: geld.alsInvoer(r.cent), per: 'verpakking', herkomst: 'koopwizer', link: r.link, fout: '' });
      if (r.inhoud) { f.inhoud = hoeveelheid.getal(r.inhoud.aantal); f.eenheid = r.inhoud.eenheid; }
      w.teken();
    });
    const w = levend(function () {
      return { titel: 'Prijs of aanbieding', delen: [regelvelden(f, 0, app, function () { w.teken(); }), hulp, el('p', { class: 'fout', role: 'alert' }, f.fout),
        el('div', { class: 'knoppen plakkend' }, knop('Bewaar', 'hoofd', async function () {
          if (bezig) return;
          const r = rijVan(f, app.blad().stand);
          f.fout = r.fout || '';
          if (r.fout) { w.teken(); return; }
          bezig = true;
          const ok = await app.wijzig(function (blad) { const l = aanbiedingen.bewaar(blad.stand, [r.rij], app.vandaag(), false); return l.length ? blad.voerUit(l) : null; });
          bezig = false;
          if (ok) { w.sluit(); toast('Prijs bewaard'); }
        }, { 'data-focus': 'bewaar' }), knop('Annuleren', '', function () { w.sluit(); }))] };
    });
  }

  // ---------- Opgehaald ----------

  function nodig(app) { return new Set(app.voorstel.basis().uitkomst.behoefte.map(function (r) { return r.ingredientId; })); }

  function opgehaald(app) {
    const stand = app.blad().stand;
    const eigen = keuken.eigenIngredienten(stand);
    const plan = nodig(app);
    const rijen = FE.prijzen.cache.WINKELS.reduce(function (uit, w) {
      return uit.concat(app.prijzen.status(w).deals.map(function (d) { const r = aanbiedingen.vanDeal(d, eigen, app.vandaag()); r.tekst = d.naam; const f = velden(r, { winkel: w, van: app.vandaag(), tm: '' }); f.plan = !!(r.ingredient && plan.has(r.ingredient.id)); return f; }));
    }, []).sort(function (a, b) { return (b.plan ? 1 : 0) - (a.plan ? 1 : 0) || (a.naam < b.naam ? -1 : 1); });
    const past = rijen.filter(function (f) { return f.plan; }).length;
    nakijken(app, { titel: 'Opgehaalde aanbiedingen', rijen: rijen, zelfKiezen: true, leeg: 'Er is nog niets opgehaald.',
      uitleg: (past ? past + (past === 1 ? ' aanbieding past' : ' aanbiedingen passen') + ' bij je weekmenu en ' + (past === 1 ? 'staat' : 'staan') + ' bovenaan. ' : 'Geen van deze aanbiedingen past bij je weekmenu. ') + 'Vink aan wat je wilt gebruiken. Je menu verandert niet vanzelf.' });
  }

  // ---------- Mijn acties ----------

  function mijn(app) {
    levend(function (w) {
      const stand = app.blad().stand;
      const vandaag = app.vandaag();
      const alle = keuken.levend(stand, 'aanbieding');
      const rij = function (r) {
        const v = r.velden;
        const aan = v.status !== 'uit';
        const p = keuken.waarde(stand, v.productIds[0]);
        return el('li', { class: 'actieregel zonder', 'data-actie': r.recordId }, el('div', null, el('strong', null, v.naam), p ? ' ' + hoeveelheid.alsTekst(p.inhoud) : '', el('p', null, FE.reken.acties.tekst(v) + ', ' + datum.kort(v.periode.van) + ' t/m ' + datum.kort(v.periode.tm) + (v.kaart ? ', met ' + KAARTEN[v.kaart].naam : '') + (v.persoonlijk ? ', persoonlijk' + (v.geactiveerd ? '' : ' en nog niet geactiveerd') : '')),
          el('p', { class: 'klein' }, 'Bron: ' + (aanbiedingen.BRON[v.bron] || v.bron) + (v.gecontroleerd ? ', ' + datum.kort(v.gecontroleerd) : '') + '.'),
          v.periode.tm < vandaag ? null : schakel('Doet mee', aan, async function (x) { await app.wijzig(function (blad) { const l = aanbiedingen.schakel(blad.stand, blad.stand.records.get(r.recordId), x); return l.length ? blad.voerUit(l) : null; }); w.teken(); }, 'mee-' + r.recordId)));
      };
      const nu = alle.filter(function (r) { return r.velden.periode.tm >= vandaag; });
      const oud = alle.filter(function (r) { return r.velden.periode.tm < vandaag; });
      return { titel: 'Mijn acties', delen: [
        nu.length ? Object.keys(WINKELS).map(function (x) { const l = nu.filter(function (r) { return r.velden.winkel === x; }); return l.length ? el('section', null, el('h3', null, WINKELS[x].naam), el('ul', { class: 'actielijst' }, l.map(rij))) : null; }) : el('p', null, 'Je hebt nu geen acties die meedoen.'),
        oud.length ? el('details', null, el('summary', { 'data-focus': 'oud' }, oud.length + (oud.length === 1 ? ' actie is' : ' acties zijn') + ' verlopen'), el('ul', { class: 'actielijst' }, oud.map(rij))) : null,
        el('div', { class: 'knoppen' }, knop('Plak aanbiedingen', '', function () { w.sluit(); plakken(app); }), knop('Eén product invoeren', '', function () { w.sluit(); een(app); }))] };
    }, { klasse: 'breed' });
  }

  // ---------- De stand per winkel ----------

  function tijd(d) { return datum.vandaag(d) === datum.vandaag() ? 'om ' + new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(d) : 'op ' + datum.kort(datum.vandaag(d)); }
  /** Wat weten we van deze winkel, in gewone woorden? */
  function statustekst(s) {
    const n = s.deals.length;
    const aantal = n + (n === 1 ? ' aanbieding' : ' aanbiedingen');
    const wacht = s.wachtTot ? ' We proberen het vanaf ' + new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(s.wachtTot) + ' weer.' : '';
    if (s.soort === 'nooit') return s.bezig ? 'We halen de aanbiedingen op…' : 'Nog niets opgehaald.';
    if (s.soort === 'fout') return 'Ophalen lukte niet. ' + s.fout.tekst + wacht;
    return (s.soort === 'online' ? aantal + ' online opgehaald ' : aantal + ' eerder opgehaald ') + tijd(s.tijd) + '.' + (s.deels ? ' Dit is een deel' + (s.totaal ? ' van de ' + s.totaal : '') + '.' : '') + (s.afgelopen ? ' ' + s.afgelopen + ' verlopen.' : '') + (s.fout ? ' Verversen lukte niet: ' + s.fout.tekst.charAt(0).toLowerCase() + s.fout.tekst.slice(1) + wacht : '');
  }
  function blok(app) {
    if (app.demoOpen) return el('p', { class: 'klein' }, 'Deze prijzen zijn verzonnen. In je eigen week haal je echte aanbiedingen op, of plak je ze uit de site van de winkel.');
    const stand = app.blad().stand;
    const st = FE.prijzen.cache.WINKELS.map(function (w) { return app.prijzen.status(w); });
    const n = st.reduce(function (s, x) { return s + x.deals.length; }, 0);
    const bronnen = st.filter(function (x) { return x.bronvermelding; });
    return el('section', { class: 'prijsbron', 'aria-label': 'Prijzen en aanbiedingen' }, el('h3', null, 'Prijzen'),
      el('p', null, 'Laat de app de prijzen voor je hele weekmenu opzoeken. Je kunt ze daarna nog veranderen.'), el('div', { class: 'knoppen' }, FE.schermen.prijszoeker.startknop(app)), el('h3', null, 'Aanbiedingen'),
      el('dl', { class: 'bronstatus' }, st.map(function (s) {
        const t = aanbiedingen.telling(stand, s.winkel, app.vandaag());
        const eigen = [t.acties ? t.acties + (t.acties === 1 ? ' actie doet mee' : ' acties doen mee') : null, t.uit ? t.uit + ' uitgezet' : null, t.verlopen ? t.verlopen + ' verlopen' : null, t.prijzen ? t.prijzen + (t.prijzen === 1 ? ' eigen prijs' : ' eigen prijzen') : null, t.richtprijzen ? t.richtprijzen + (t.richtprijzen === 1 ? ' richtprijs' : ' richtprijzen') : null].filter(Boolean);
        return el('div', { 'data-bron': s.winkel, 'data-soort': s.soort }, el('dt', null, WINKELS[s.winkel].naam), el('dd', null, statustekst(s), el('small', null, 'Door jou bewaard: ' + (eigen.length ? eigen.join(', ') : 'nog niets') + '.'), extern(PAGINA[s.winkel].url, PAGINA[s.winkel].titel)));
      })),
      el('div', { class: 'knoppen' }, n ? knop('Kies uit ' + n + ' opgehaalde', '', function () { opgehaald(app); }, { 'data-focus': 'opgehaald' }) : null,
        knop(app.prijzen.bezig() ? 'Bezig met ophalen…' : 'Aanbiedingen verversen', '', function () { app.prijzen.ververs(true).then(function (x) { if (!x) toast('De aanbiedingen zijn net al opgehaald.'); }); }, { disabled: app.prijzen.bezig(), 'data-focus': 'ververs' }),
        knop('Plak aanbiedingen', '', function () { plakken(app); }, { 'data-focus': 'plak' }), knop('Eén product invoeren', '', function () { een(app); }, { 'data-focus': 'een' }), knop('Mijn acties', '', function () { mijn(app); }, { 'data-focus': 'mijn' })),
      el('p', { class: 'klein' }, bronnen.length ? ['Bron: ', bronnen.map(function (x, i) { return [i ? ' en ' : '', extern(x.bronvermelding.link, x.bronvermelding.naam + ' voor ' + WINKELS[x.winkel].naam)]; }), '. Prijzen kunnen een dag oud zijn. In de winkel kan een andere prijs gelden.'] : 'We vragen alleen de aanbiedingen op bij KoopWizer. Je voorraad, budget en menu gaan niet mee.'));
  }

  FE.schermen.aanbiedingen = { zoekhulp, blok, plakken, een, mijn, opgehaald, velden, rijVan, samengevat, statustekst, extern, PAGINA };
})(FE);
