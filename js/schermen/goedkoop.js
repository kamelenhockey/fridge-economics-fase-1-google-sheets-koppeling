/*
  Gerechten op prijs: wat kun je nu het goedkoopst koken? De app bekijkt alle gerechten met de prijzen en aanbiedingen van nu.
  De prijs per persoon telt wat je gebruikt. Op de bon staan hele verpakkingen. Dat staat er ook bij.
*/
(function (FE) {
  'use strict';

  const { geld, datum, soorten } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, levend } = FE.schermen.velden;
  const { week: W, kansen, recept, meten } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;
  const plaatje = FE.schermen.plaatjes.gerecht;
  const TITEL = 'Goedkope gerechten';
  const PER_KEER = 12;
  const klein = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };

  /** begin.ding: alleen gerechten met dit ding van je lijstje. begin.lijstje: alles wat op je lijstje staat. */
  function open(app, begin) {
    const s = Object.assign({ soort: 'diner', term: '', gerecht: null, aantal: PER_KEER, ding: null, lijstje: false, comfort: false, vlees: false }, begin);
    const v = app.voorstel;
    let vorig = null;
    const wilVlees = !app.demoOpen && meten.vleesDoel(v.basis().ctx.profiel, 'diner', 7) > 0;
    s.vlees = wilVlees; // wil je meestal vlees of vis, dan begin je daarmee

    /** Hooguit zoveel keer hetzelfde gerecht met een andere vulling, anders begint comfortfood met zes keer pannenkoeken. */
    function hooguit(n) { const per = {}; return function (x) { per[x.r.familie] = (per[x.r.familie] || 0) + 1; return per[x.r.familie] <= n; }; }
    /** Alleen bij het avondeten. Zoek je iets, dan kijken we in alles. */
    function alleenVlees() { return s.vlees && s.soort === 'diner' && !s.ding && !s.lijstje && !s.term.trim(); }
    /** Alle gerechten met hun prijs, het goedkoopst eerst. Rekent alleen opnieuw als er iets verandert. */
    function lijst() {
      const b = v.basis();
      if (vorig && vorig.b === b && vorig.soort === s.soort && vorig.term === s.term && vorig.ding === s.ding && vorig.lijstje === s.lijstje && vorig.comfort === s.comfort && vorig.vlees === s.vlees) return vorig.uit;
      const prijzen = kansen.prijzen(b.ctx);
      const o = { prijzen: prijzen, per: 3, term: s.term.trim() };
      const ding = s.ding || (s.comfort && !s.lijstje ? { soort: 'gerecht', waarde: 'comfort' } : alleenVlees() ? { soort: 'vlees' } : null);
      const uit = (s.lijstje ? kansen.lekker(b.ctx, s.soort, Object.assign(o, { max: 200 })) : kansen.zoek(b.ctx, s.soort, Object.assign(o, ding ? { ding: { soort: ding.soort, id: ding.waarde }, per: ding.soort === 'vlees' ? 3 : kansen.PER_DING } : null))).filter(function (x) { return !alleenVlees() || meten.vlees(x.r, b.ctx.ingredienten); })
        .map(function (x) { return Object.assign({ r: x.r }, kansen.perPersoon(x.r, b.ctx.profiel.eters, b.ctx, prijzen)); })
        .sort(function (x, y) { return x.cent - y.cent || (x.r.id < y.r.id ? -1 : 1); })
        .filter(ding && ding.waarde === 'comfort' ? hooguit(2) : Boolean);
      vorig = { b: b, soort: s.soort, term: s.term, ding: s.ding, lijstje: s.lijstje, comfort: s.comfort, vlees: s.vlees, uit: uit };
      return uit;
    }

    const w = levend(function () { return !app.levering() || !app.levering().live ? zonder() : s.gerecht ? een() : alles(); }, { klasse: 'breed' });

    function zonder() {
      return { titel: TITEL, delen: [el('p', { role: 'status' }, app.prijsstand.bezig ? 'We halen de prijzen op…' : app.demoOpen ? 'In het voorbeeld zijn de prijzen verzonnen. Ga naar je eigen week om de gerechten van nu te zien.' : 'De prijzen van AH en Jumbo zijn er nog niet. Misschien ben je offline.'),
        app.demoOpen || app.prijsstand.bezig ? null : knop('Probeer opnieuw', 'hoofd', function () { app.kijkPrijzen(true).then(function () { w.teken(); }); w.teken(); }, { 'data-focus': 'opnieuw' })] };
    }

    function waarom(x) {
      const actie = x.waarom.filter(function (y) { return y.actie; }).slice(0, 2).map(function (y) { return y.naam + ': ' + y.actie + ' bij ' + soorten.WINKELNAAM[y.winkel]; });
      const huis = x.waarom.filter(function (y) { return y.huis; }).slice(0, 3).map(function (y) { return y.naam.toLowerCase(); });
      return actie.concat(huis.length ? ['Ligt al in huis: ' + huis.join(', ')] : []);
    }

    function alles() {
      const l = lijst();
      const veld = el('input', { type: 'search', value: s.term, 'data-focus': 'zoek', placeholder: 'Zoek op naam of ingrediënt', 'aria-label': 'Zoek een gerecht', oninput: function () {
        s.term = veld.value; s.aantal = PER_KEER;
        const p = veld.selectionStart;
        w.teken();
        const n = w.el.querySelector('[data-focus="zoek"]');
        n.setSelectionRange(p, p);
      } });
      const heeft = kansen.dingen(v.basis().ctx.profiel.voorkeur).length;
      return { titel: s.ding ? (s.ding.soort === 'gerecht' && s.ding.waarde === 'comfort' ? 'Comfortfood op prijs' : 'Goedkoop met ' + klein(s.ding.naam)) : TITEL, delen: [
        s.ding ? knop('Toon alle gerechten', 'tekst', function () { s.ding = null; s.aantal = PER_KEER; w.teken(); }, { 'data-focus': 'alle-dingen' }) : null,
        el('p', null, 'Met de prijzen en aanbiedingen van nu, het goedkoopst eerst.'), FE.schermen.prijszoeker.kaartvraag(app, function () { w.teken(); }),
        keuzerij('Welke maaltijd?', [['diner', 'Avondeten'], ['lunch', 'Lunch'], ['ontbijt', 'Ontbijt']], s.soort, function (x) { s.soort = x; s.aantal = PER_KEER; w.teken(); }, 'soort'), veld,
        heeft && !s.ding ? schakel('Alleen wat ik lekker vind', s.lijstje, function (aan) { s.lijstje = aan; s.aantal = PER_KEER; w.teken(); }, 'lijstje') : null,
        s.ding || s.lijstje ? null : schakel('Alleen comfortfood', s.comfort, function (aan) { s.comfort = aan; s.aantal = PER_KEER; w.teken(); }, 'comfort'),
        s.ding || s.lijstje || s.term.trim() || s.soort !== 'diner' || v.basis().ctx.profiel.dieet !== 'alles' ? null : schakel('Alleen met vlees of vis', s.vlees, function (aan) { s.vlees = aan; s.aantal = PER_KEER; w.teken(); }, 'vlees'),
        l.length ? el('div', { class: 'opties', 'data-gerechten': String(l.length) }, l.slice(0, s.aantal).map(function (x) {
          return el('button', { type: 'button', class: 'optie prijsgerecht', 'data-gerecht': x.r.id, 'data-focus': 'g-' + x.r.id, onclick: function () { s.gerecht = x.r.id; w.teken(true); } }, plaatje(x.r.beeld, x.r),
            el('span', null, el('strong', null, x.r.naam), waarom(x).map(function (t) { return el('small', { class: 'reden' }, t); }), x.r.tijd.actief == null ? null : el('small', null, x.r.tijd.actief + ' min werk')),
            el('span', { class: 'pp getal' }, el('strong', null, geld.alsEuro(x.cent)), el('small', null, 'per persoon')));
        })) : el('p', null, s.term.trim() ? 'Geen gerecht gevonden met “' + s.term.trim() + '” dat bij je eetprofiel past.' : s.lijstje ? 'Voor deze maaltijd staat er niets op je lijstje. Kies een andere maaltijd, of zet er iets bij in het tabblad Lekker.' : 'Geen gerecht gevonden dat bij je eetprofiel past.'),
        l.length > s.aantal ? knop('Toon meer', '', function () { s.aantal += PER_KEER; w.teken(); }, { 'data-focus': 'meer' }) : null,
        el('p', { class: 'klein' }, 'De prijs telt wat je van een pak gebruikt. Op je bon staan hele pakken. Wat je overhoudt, kun je later in de week gebruiken.')] };
    }

    /** Eén gerecht: wat kost elk ingrediënt, waar, en op welke dag wil je het eten? */
    function een() {
      const b = v.basis();
      const x = lijst().find(function (y) { return y.r.id === s.gerecht; });
      if (!x) { s.gerecht = null; return alles(); }
      const r = x.r;
      const n = b.ctx.profiel.eters;
      const p = kansen.prijzen(b.ctx);
      const terug = knop('Terug naar de lijst', 'tekst', function () { s.gerecht = null; w.teken(true); }, { 'data-focus': 'terug' });
      return { titel: r.naam, delen: [terug,
        el('div', { class: 'gekozen-kop' }, plaatje(r.beeld, r), el('div', null, el('p', { class: 'pp-groot' }, el('strong', { class: 'getal' }, geld.alsEuro(x.cent)), ' per persoon'), el('p', { class: 'klein' }, [r.tijd.actief == null ? null : r.tijd.actief + ' minuten werk', r.tijd.totaal == null ? null : 'klaar in ' + r.tijd.totaal + ' minuten'].filter(Boolean).join(', ')))),
        el('section', null, el('h3', null, 'Zet in je week'), el('div', { class: 'dagkeuze' }, dagen(b, r))),
        el('section', null, el('h3', null, 'Dit kost het voor ' + n + (n === 1 ? ' persoon' : ' personen')), el('ul', { class: 'ingredienten prijsdelen' }, recept.hoeveelheden(r, n).map(function (h) {
          const i = b.ctx.ingredienten.get(h.ingredientId);
          const k = p.kost(h.ingredientId, FE.reken.eenheden.naarBasis(h.hoeveelheid, i));
          const best = p.beste(h.ingredientId);
          return el('li', { 'data-ingredient': i.naam }, el('span', null, el('strong', null, i.naam), ' ' + alsTekst(h.hoeveelheid.aantal, h.hoeveelheid.eenheid),
            el('small', null, k.huis ? 'Heb je al' : best ? soorten.WINKELNAAM[best.artikel.winkel] + ': ' + best.artikel.naam + ', ' + geld.alsEuro(best.gewoon) + ' voor ' + FE.kern.hoeveelheid.alsTekst(best.artikel.inhoud) : ''),
            !k.huis && best && best.actie ? el('span', { class: 'actielabel' }, FE.reken.acties.tekst(best.actie) + ' t/m ' + datum.kort(best.actie.tm)) : null), el('span', { class: 'getal' }, k.huis ? geld.alsEuro(0) : k.cent < 0.5 ? 'minder dan 1 cent' : geld.alsEuro(Math.round(k.cent))));
        }))),
        r.stappen.length ? el('details', null, el('summary', { 'data-focus': 'stappen' }, 'Zo maak je het'), el('ol', null, recept.stappen(r, n, function (i, h) { return alsTekst(h.aantal, h.eenheid) + ' ' + b.ctx.ingredienten.get(i).naam.toLowerCase(); }).map(function (t) { return el('li', null, t); }))) : null] };
    }

    /** De dagen die nog komen. Past het gerecht daar niet, dan staat erbij waarom. */
    function dagen(b, r) {
      const plan = b.plan || weekmenu.nieuw(b.stand, b.week);
      return W.DAGEN.map(function (d) { return d + '-' + s.soort; }).filter(function (id) { return W.datumVan(b.week, id) >= b.vandaag && !W.moment(plan, id).klaar; }).map(function (id) {
        const m = W.moment(plan, id);
        const dag = W.datumVan(b.week, id);
        const met = W.kies(plan, id, r, b.ctx);
        const o = W.beoordeel(met, id, r, b.ctx);
        const zelfde = W.controles(met, b.ctx.zoek, b.ctx).some(function (y) { return y.code === 'zelfde-dag' && W.datumVan(b.week, y.id) === dag; }); // mag, maar je weet het dan wel
        const nu = m.wat === 'maken' && m.recept ? (m.recept.id === r.id ? 'Staat hier al' : 'Nu ' + klein(m.recept.naam)) : m.wat === 'rest' ? 'Nu een restje' : m.wat === 'elders' ? 'Nu elders eten' : 'Nog vrij';
        return el('button', { type: 'button', class: 'optie', disabled: !o.ok || (m.recept && m.recept.id === r.id && m.wat === 'maken'), 'data-dag': id, 'data-focus': 'dag-' + id, onclick: async function () {
          if (v.actief) v.terug();
          if (await v.bewaar(met, { tekst: r.naam + ' staat op ' + datum.dagnaam(dag) })) w.sluit();
        } }, el('span', null, el('strong', null, datum.lang(dag)), el('small', null, !o.ok ? o.redenen[0].tekst : zelfde ? nu + '. Dan lijken lunch en avondeten op elkaar' : nu)));
      });
    }
  }

  /** De knop voor het weekmenu. In het voorbeeld is hij er niet: daar zijn de prijzen verzonnen. */
  function startknop(app, soort, begin) { return app.demoOpen ? null : knop(TITEL, soort || '', function () { if (app.voorstel.actief) { toast('Kies eerst Toepassen of Terug.'); return; } open(app, begin); }, { 'data-focus': 'goedkoop' }); }

  /** Zelf iets van je lijstje in je week zetten. */
  function kiesknop(app) { return app.demoOpen ? null : knop('Kies zelf iets', 'tekst', function () { open(app, { lijstje: true }); }, { 'data-focus': 'kies-lekker' }); }

  FE.schermen.goedkoop = { open, startknop, kiesknop };
})(FE);
