/* Bevestigen wat je echt deed: gekocht, gekookt, een restje gegeten. En elk van die drie weer terugdraaien. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, soorten, schema } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { stapper, schakel, lijst, levend } = FE.schermen.velden;
  const { keuken, administratie, woorden, invullen } = FE.gegevens;
  const { alsTekst, naarBasis } = FE.reken.eenheden;
  const { WINKELNAAM } = soorten;

  // ---------- Terugdraaien ----------

  /** Eerst laten zien wat er nog meer terug moet. Bouwt er niets op voort, dan kan het meteen. */
  function terug(app, ids, vraag, klaar) {
    const stand = app.blad().stand;
    const rs = ids.map(function (id) { return stand.records.get(id); }).filter(function (r) { return r && !r.verwijderd; });
    if (!rs.length) { toast('Dit is al teruggedraaid.'); return; }
    const mee = [];
    rs.forEach(function (r) { administratie.afhankelijk(stand, r).forEach(function (x) { if (rs.indexOf(x) === -1 && mee.indexOf(x) === -1) mee.push(x); }); });
    const doe = async function () {
      const ok = await app.wijzig(function (blad) { const l = administratie.terug(blad.stand, rs.map(function (r) { return blad.stand.records.get(r.recordId); })); return l.length ? blad.voerUit(l) : null; });
      if (ok) { toast(klaar || 'Teruggedraaid'); app.toon(); }
      return ok;
    };
    if (!mee.length && !vraag) { doe(); return; }
    levend(function (w) {
      return { titel: 'Terugdraaien?', delen: [
        el('p', null, vraag || 'Je voorraad en je uitgaven gaan terug naar hoe ze waren.'),
        mee.length ? [el('p', null, 'Hierop bouwt iets anders voort. Dat gaat mee terug:'), el('ul', { class: 'punten' }, mee.map(function (x) { return el('li', null, schema.TYPES[x.recordType].omschrijf(x.velden, function (id) { return keuken.waarde(stand, id); })); }))] : null,
        el('div', { class: 'knoppen' }, knop(mee.length ? 'Draai alles terug' : 'Draai terug', 'hoofd', async function () { if (await doe()) w.sluit(); }), knop('Annuleren', '', function () { w.sluit(); }))] };
    });
  }

  // ---------- Aankoop bevestigen ----------

  function kopen(app) {
    const stand = app.blad().stand;
    const k = administratie.kassa(stand, app.maandag, app.vandaag(), app.levering());
    const eigen = keuken.eigenIngredienten(stand);
    let dag = app.vandaag();
    let bezig = false;
    let onthoud = true;
    const f = k.regels.map(function (r) {
      const b = administratie.bedrag(k, r, r.aantal);
      const h = r.soort === 'los' ? r.regel.inhoud : null;
      const g = r.soort === 'los' ? woorden.zoek(r.regel.naam, eigen) : null;
      const past = !!(g && g.zeker && h && naarBasis(h, g.ingredient) != null);
      return { regel: r, aan: r.kies, aantal: r.aantal, euro: b ? geld.alsInvoer(b.cent) : '', zelf: false, gebruikVoor: '', winkel: r.winkel || '', voorraad: past, hoeveelheid: h, ingredient: g && g.zeker ? g.ingredient : null, fout: '' };
    });
    if (!f.length) { toast('Er staat niets open om te kopen.'); return; }

    const lees = function (x) { return String(x.euro).trim() === '' ? { ok: true, cent: null } : geld.leesEuro(x.euro); };
    function som() {
      return f.filter(function (x) { return x.aan; }).reduce(function (s, x) { const c = lees(x); s.n++; if (c.ok && c.cent != null) s.cent += c.cent; else s.open++; return s; }, { n: 0, cent: 0, open: 0 });
    }

    /** Prijzen die jij hebt verbeterd en die we per pak kunnen onthouden. */
    function verbeterd() {
      return f.map(function (x) { const c = x.aan && x.zelf ? lees(x) : null; return c && c.ok && c.cent ? administratie.winkelprijs(stand, x.regel, x.aantal, c.cent, dag, k.inv.levering) : null; }).filter(Boolean);
    }

    const w = levend(function () {
      const s = som();
      const beter = app.demoOpen ? [] : verbeterd();
      const groepen = administratie.WINKELS.concat('').map(function (x) { return [x, f.filter(function (y) { return (y.regel.soort === 'menu' ? y.regel.winkel : y.regel.winkel || '') === x; })]; }).filter(function (g) { return g[1].length; });
      return { titel: 'Aankoop bevestigen', delen: [
        el('p', null, 'Vink aan wat je echt hebt gekocht en betaald. Dit komt in je voorraad en gaat van je weekbudget af.'),
        el('label', { class: 'veld' }, 'Gekocht op', el('input', { type: 'date', value: dag, max: app.vandaag(), 'data-focus': 'dag', onchange: function (e) { if (datum.isDatum(e.target.value)) dag = e.target.value; } })),
        groepen.map(function (g) { return el('section', { class: 'kassagroep', 'data-winkel': g[0] || 'geen' }, el('h3', null, WINKELNAAM[g[0]] || 'Nog geen winkel gekozen'), el('ul', null, g[1].map(regel))); }),
        el('p', { class: 'bon-totaal' }, el('span', null, 'Samen'), el('strong', { id: 'aankoop-totaal' }, s.n && s.open === s.n ? 'Onbekend' : geld.alsEuro(s.cent))),
        s.open ? el('p', { class: 'klein' }, 'Van ' + s.open + (s.open === 1 ? ' product' : ' producten') + ' vulde je geen bedrag in. Dat telt niet mee in dit totaal.') : null,
        beter.length ? el('div', { class: 'onthoud' }, schakel(beter.length === 1 ? 'Onthoud deze prijs van jouw winkel' : 'Onthoud deze prijzen van jouw winkel', onthoud, function (x) { onthoud = x; }, 'onthoud'),
          el('ul', { class: 'punten' }, beter.map(function (x) { return el('li', null, x.naam + ' bij ' + WINKELNAAM[x.winkel] + ': ' + geld.alsEuro(x.cent) + ' per pak. Dat was ' + geld.alsEuro(x.was) + '.'); }))) : null,
        el('div', { class: 'knoppen plakkend' }, knop('Bevestig aankoop', 'hoofd', bevestig, { disabled: !s.n, 'data-focus': 'bevestig' }), knop('Annuleren', '', function () { w.sluit(); }))] };
    }, { klasse: 'breed' });

    function regel(x) {
      const r = x.regel.regel;
      const naam = r.naam + (r.inhoud ? ' ' + hoeveelheid.alsTekst(r.inhoud) : '');
      const sleutel = x.regel.id;
      const euro = el('input', { value: x.euro, inputmode: 'decimal', autocomplete: 'off', placeholder: 'onbekend', 'aria-label': 'Betaald voor ' + r.naam, 'data-focus': 'euro-' + sleutel, oninput: function () { x.euro = euro.value; x.zelf = true; }, onchange: function () { const c = geld.leesEuro(x.euro); x.fout = c.ok ? '' : c.fout; if (c.ok) x.euro = geld.alsInvoer(c.cent); w.teken(); } });
      const tel = x.regel.soort === 'menu' ? stapper('Aantal ' + r.naam, x.aantal, 1, 99, function (n) {
        x.aantal = n;
        if (!x.zelf) { const b = administratie.bedrag(k, x.regel, n); x.euro = b ? geld.alsInvoer(b.cent) : ''; }
        w.teken();
      }, 'n-' + sleutel) : null;
      const meer = x.regel.open > 1; // van iets waar je er één van koopt, staat het aantal meteen in beeld
      return el('li', { class: 'kassaregel' + (x.aan ? '' : ' uit'), 'data-koop': sleutel },
        el('label', { class: 'vink' }, el('input', { type: 'checkbox', checked: x.aan, 'aria-label': r.naam + ' gekocht', 'data-focus': 'koop-' + sleutel, onchange: function (e) { x.aan = e.target.checked; w.teken(); } })),
        el('div', { class: 'kassatekst' }, el('strong', null, naam), meer && tel ? el('small', null, 'Op je lijst staan er ' + x.regel.open) : null),
        x.aan ? el('span', { class: 'met-eenheid' }, el('span', { 'aria-hidden': 'true' }, '€'), euro) : null,
        x.aan ? el('div', { class: 'kassavelden' }, meer ? tel : null,
          x.regel.soort === 'los' ? [lijst('Winkel', [['', 'Kies een winkel']].concat(administratie.WINKELS.map(function (z) { return [z, WINKELNAAM[z]]; })), x.winkel, function (z) { x.winkel = z; }, 'winkel-' + sleutel),
            x.hoeveelheid ? schakel('Zet ' + hoeveelheid.alsTekst(x.hoeveelheid) + ' in voorraad', x.voorraad, function (z) { x.voorraad = z; }, 'voorraad-' + sleutel) : null] : null,
          x.regel.soort === 'menu' || x.voorraad ? el('details', { open: x.open, ontoggle: function (e) { x.open = e.target.open; } }, el('summary', { 'data-focus': 'meer-' + sleutel, 'aria-label': (tel && !meer ? 'Aantal en datum van ' : 'Datum van ') + r.naam }, (tel && !meer ? 'Aantal en datum' : 'Datum') + (x.gebruikVoor ? ', t/m ' + datum.kort(x.gebruikVoor) : '')),
            el('div', { class: 'kassameer' }, meer ? null : tel, el('label', { class: 'veld' }, 'Gebruiken t/m', el('input', { type: 'date', value: x.gebruikVoor, 'data-focus': 'houd-' + sleutel, onchange: function (e) { x.gebruikVoor = e.target.value; } })))) : null,
          x.fout ? el('p', { class: 'fout', role: 'alert' }, x.fout) : null) : null);
    }

    async function bevestig() {
      if (bezig) return;
      const gekozen = f.filter(function (x) { return x.aan; });
      if (gekozen.some(function (x) { const c = lees(x); x.fout = c.ok ? '' : c.fout; return !c.ok; })) { w.teken(); return; }
      bezig = true;
      const lijstje = gekozen.map(function (x) {
        return { regel: x.regel, aantal: x.aantal, cent: lees(x).cent, gebruikVoor: x.gebruikVoor || null, winkel: x.winkel || null, onthoud: onthoud && x.zelf && !app.demoOpen,
          voorraad: x.regel.soort === 'los' && x.voorraad && x.hoeveelheid ? { naam: x.ingredient ? x.ingredient.naam : x.regel.regel.naam, hoeveelheid: x.hoeveelheid } : null };
      });
      let n = 0;
      const ok = await app.wijzig(function (blad) { const l = administratie.koop(blad.stand, k, lijstje, dag); n = l.length; return n ? blad.voerUit(l) : null; });
      bezig = false;
      if (!ok) return;
      w.sluit();
      const s = som();
      if (!n) { toast('Deze aankoop stond er al.'); return; }
      toast('Aankoop bewaard' + (s.cent ? ': ' + geld.alsEuro(s.cent) : ''), 'Ongedaan maken', function () { terug(app, gekozen.map(function (x) { return x.regel.id; }), null, 'Aankoop teruggedraaid'); });
    }
  }

  // ---------- Gekookt ----------

  function gekookt(stand, week, plek) { const r = stand.records.get(soorten.bereidingId(week, plek)); return r && !r.verwijderd ? r : null; }
  function gegeten(stand, week, plek) { const r = stand.records.get(soorten.gegetenId(week, plek)); return r && !r.verwijderd ? r : null; }

  /** plek: 'ma-diner' of het kenmerk van een los eetmoment */
  /** o: { porties, recept }. Alleen uit de kookstand: daar kun je meer porties gemaakt hebben, of een recept dat niet in je week staat. */
  function koken(app, week, plek, klaar, o) {
    const v = administratie.kookvoorstel(app.blad().stand, week, plek, app.vandaag(), o);
    if (!v) { toast('Kies eerst een gerecht met ingrediënten.'); return; }
    if (gekookt(app.blad().stand, week, plek)) { toast('Dit heb je al gekookt.'); return; }
    const naarVeld = function (x) { return Object.assign({ tekst: hoeveelheid.getal(x.aantal) }, x); };
    const f = { regels: v.regels.map(naarVeld), tekort: v.tekort.map(naarVeld), porties: v.porties, eters: v.eters, fout: '' };
    const namen = new Map(keuken.ingredienten(app.blad().stand).map(function (i) { return [i.id, i.naam]; }));
    let bezig = false;
    const w = levend(function () {
      const rij = function (x, n, soort) {
        const i = el('input', { value: x.tekst, inputmode: 'decimal', autocomplete: 'off', 'aria-label': x.naam + ' gebruikt', 'data-focus': soort + n, oninput: function () { x.tekst = i.value; } });
        return el('li', null, el('span', null, x.naam), el('span', { class: 'met-eenheid' }, i, el('span', null, x.eenheid)));
      };
      return { titel: v.naam, delen: [
        el('p', null, 'Klopt dit met wat je gebruikte? Dan gaat het van je voorraad af.'),
        f.regels.length ? el('ul', { class: 'gebruikt' }, f.regels.map(function (x, n) { return rij(x, n, 'g'); })) : null,
        f.tekort.length ? el('section', null, el('h3', null, 'Niet in je voorraad gevonden'), el('p', { class: 'klein' }, 'Dit onthouden we, maar er gaat niets van je voorraad af. Liet je het weg? Vul dan 0 in.'), el('ul', { class: 'gebruikt' }, f.tekort.map(function (x, n) { return rij(x, n, 't'); }))) : null,
        v.basis.length ? el('p', { class: 'klein' }, 'Uit je vaste voorraad: ' + v.basis.map(function (id) { return (namen.get(id) || '').toLowerCase(); }).join(', ') + '.') : null,
        el('div', { class: 'velden' }, el('div', { class: 'blok' }, el('p', null, 'Porties gekookt'), stapper('Porties gekookt', f.porties, 1, 60, function (n) { f.porties = n; if (f.eters > n) f.eters = n; w.teken(); }, 'porties')),
          el('div', { class: 'blok' }, el('p', null, 'Porties nu gegeten'), stapper('Porties nu gegeten', f.eters, 0, f.porties, function (n) { f.eters = n; w.teken(); }, 'eters'))),
        el('p', { class: 'fout', role: 'alert' }, f.fout),
        el('div', { class: 'knoppen plakkend' }, knop('Gekookt', 'hoofd', bevestig, { 'data-focus': 'gekookt' }), knop('Annuleren', '', function () { w.sluit(); }))] };
    });
    async function bevestig() {
      if (bezig) return;
      const lees = function (l) {
        return l.map(function (x) { const h = hoeveelheid.leesVoorraad(x.tekst); if (!h.ok) f.fout = x.naam + ': ' + h.fout; return Object.assign({}, x, { aantal: h.ok ? h.aantal : 0 }); });
      };
      f.fout = '';
      const regels = lees(f.regels);
      const tekort = lees(f.tekort);
      if (f.fout) { w.teken(); return; }
      bezig = true;
      let n = 0;
      const ok = await app.wijzig(function (blad) { const l = administratie.kook(blad.stand, v, { regels: regels, tekort: tekort, porties: f.porties, eters: f.eters }, app.vandaag()); n = l.length; return n ? blad.voerUit(l) : null; });
      bezig = false;
      if (!ok) return;
      w.sluit();
      if (klaar) klaar(v.id);
      toast(n ? v.naam + ' gekookt' : 'Dit stond er al.', n ? 'Ongedaan maken' : null, function () { terug(app, [v.id], null, v.naam + ' staat weer op je menu'); });
    }
  }

  async function restje(app, week, plek) {
    let n = 0;
    const ok = await app.wijzig(function (blad) { const l = administratie.eetRestje(blad.stand, week, plek, app.vandaag()); n = l.length; return n ? blad.voerUit(l) : null; });
    if (!ok) return;
    if (!n) { toast('Kook eerst het gerecht waar dit restje van is.'); return; }
    toast('Restje gegeten', 'Ongedaan maken', function () { terug(app, [soorten.gegetenId(week, plek)], null, 'Restje staat weer op je menu'); });
    app.toon();
  }

  // ---------- Een eerdere aankoop verbeteren ----------

  function corrigeer(app, id) {
    const r = app.blad().stand.records.get(id);
    if (!r || r.verwijderd) return;
    const v = r.velden;
    const f = { aantal: v.aantal, euro: v.betaaldCent == null ? '' : geld.alsInvoer(v.betaaldCent), normaal: v.normaalCent == null ? '' : geld.alsInvoer(v.normaalCent), fout: '' };
    const w = levend(function () {
      const veld = function (tekst, naam, uitleg) { const i = el('input', { value: f[naam], inputmode: 'decimal', autocomplete: 'off', placeholder: 'onbekend', 'data-focus': naam, oninput: function () { f[naam] = i.value; } }); return el('label', { class: 'veld' }, tekst, el('span', { class: 'met-eenheid' }, el('span', { 'aria-hidden': 'true' }, '€'), i), uitleg ? el('small', null, uitleg) : null); };
      return { titel: v.naam, delen: [
        el('p', { class: 'klein' }, 'Gekocht op ' + datum.lang(v.datum) + (WINKELNAAM[v.winkel] ? ' bij ' + WINKELNAAM[v.winkel] : '') + (v.inhoud ? ', ' + hoeveelheid.alsTekst(v.inhoud) + ' per stuk' : '') + '.'),
        el('div', { class: 'blok' }, el('p', null, 'Aantal'), stapper('Aantal', f.aantal, 1, 999, function (n) { f.aantal = n; w.teken(); }, 'aantal')),
        el('div', { class: 'velden' }, veld('Betaald', 'euro'), veld('Normale prijs', 'normaal', 'Voor hetzelfde aantal, zonder actie')),
        v.acties && v.acties.length ? el('p', null, 'Actie: ' + v.acties.join(', ') + '.') : null,
        el('p', { class: 'fout', role: 'alert' }, f.fout),
        el('div', { class: 'knoppen' }, knop('Bewaar', 'hoofd', bewaar, { 'data-focus': 'bewaar' }), knop('Draai deze aankoop terug', 'gevaar', function () { w.sluit(); terug(app, [id], 'Dit product gaat uit je voorraad en telt niet meer mee bij je uitgaven.', 'Aankoop teruggedraaid'); }), knop('Annuleren', '', function () { w.sluit(); }))] };
    });
    async function bewaar() {
      const a = geld.leesEuro(f.euro); const b = geld.leesEuro(f.normaal);
      f.fout = !a.ok ? a.fout : !b.ok ? b.fout : '';
      if (f.fout) { w.teken(); return; }
      const ok = await app.wijzig(function (blad) {
        const nu = blad.stand.records.get(id);
        let l = invullen.gewijzigd(nu, { aantal: f.aantal, betaaldCent: a.cent, normaalCent: b.cent });
        const p = blad.stand.records.get(soorten.partijVanAankoop(id));
        // Het aantal gaat ook over wat er in huis kwam. Een eigen telling van daarna blijft staan.
        if (p && !p.verwijderd && f.aantal !== v.aantal && v.inhoud && p.velden.begin.aantal === FE.reken.eenheden.rond(v.inhoud.aantal * v.aantal) && p.velden.begin.eenheid === v.inhoud.eenheid) l = l.concat(invullen.gewijzigd(p, { begin: Object.assign({}, p.velden.begin, { aantal: FE.reken.eenheden.rond(v.inhoud.aantal * f.aantal) }) }));
        return l.length ? blad.voerUit(l) : null;
      });
      if (ok) { w.sluit(); toast('Aankoop bijgewerkt'); }
    }
  }

  FE.schermen.aankoop = { kopen, koken, restje, terug, corrigeer, gekookt, gegeten, tekst: alsTekst };
})(FE);
