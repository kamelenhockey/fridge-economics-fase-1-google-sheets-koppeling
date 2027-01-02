/* Het receptenboek: alle gerechten bekijken, je eigen recepten, concepten en archief. Kijken verandert niets aan je week. */
(function (FE) {
  'use strict';

  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, lijst: keuzelijst, uitklap, levend } = FE.schermen.velden;
  const { kansen, recept, wensen } = FE.plan;
  const W = FE.plan.week;
  const { weekmenu, eigenrecepten: E } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;
  const { datum, geld } = FE.kern;
  const plaatje = FE.schermen.plaatjes.gerecht;
  const PER_KEER = 12;
  const MAALTIJD = [['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Avondeten']];

  /** begin: { id } om meteen één recept te openen */
  function open(app, begin) {
    const s = { soort: 'diner', term: '', wie: 'alle', gerecht: (begin && begin.id) || null, versie: null, aantal: PER_KEER, actief: '', keuken: '', gerechtsoort: '', zonder: false, plannen: false, weg: false };
    let concepten = [];
    const opslag = app.blad().opslag;
    const w = levend(function () { const b = app.voorstel.basis(); return s.gerecht ? een(b) : alles(b); }, { klasse: 'breed', bijSluiten: function () { stop(); } });
    const stop = app.blad().luister(function () { w.teken(); });
    function haalConcepten() { E.leesConcepten(opslag).then(function (l) { concepten = l; w.teken(); }).catch(function () {}); }
    haalConcepten();

    function maak(o) { FE.schermen.eigenrecept.open(app, Object.assign({ bijConcept: haalConcepten }, o), function (id) { haalConcepten(); s.gerecht = id; s.versie = null; s.plannen = false; w.teken(true); }); }

    // ---------- De lijst ----------

    /** De vaste recepten en die van jou. Zoek je iets, dan komen ook de gerechten met een vrije keuze erbij. */
    function lijst(b) {
      const term = s.term.trim().toLowerCase();
      const past = function (r) {
        const t = s.actief ? recept.tijd(r, 1).actief : 0;
        return (!term || r.naam.toLowerCase().indexOf(term) !== -1 || r.ingredienten.some(function (x) { const i = b.ctx.ingredienten.get(x.ingredientId); return i && i.naam.toLowerCase().indexOf(term) !== -1; })) &&
          (!s.actief || (t != null && t <= Number(s.actief))) && (!s.keuken || r.keuken === s.keuken) && (!s.gerechtsoort || [].concat(r.gerecht).indexOf(s.gerechtsoort) !== -1) &&
          (!s.zonder || r.ingredienten.every(function (x) { const i = b.ctx.ingredienten.get(x.ingredientId); return i && i.dier && i.dier.indexOf('vlees') === -1 && i.dier.indexOf('vis') === -1; }));
      };
      const bron = s.wie === 'archief' ? E.archief(b.stand).map(function (r) { return recept.maak(r, null); }) : b.ctx.recepten.filter(function (r) { return s.wie === 'alle' || (s.wie === 'eigen' ? r.eigen : favoriet(b, r.id)); }).map(function (r) { return Array.isArray(r.gerecht) ? r : recept.maak(r, null); });
      const uit = new Map(bron.filter(function (r) { return (s.wie === 'archief' || r.soorten.indexOf(s.soort) !== -1) && past(r); }).map(function (r) { return [r.id, r]; }));
      if (s.wie === 'favoriet') Object.keys(b.ctx.profiel.voorkeur.recept).forEach(function (id) { const r = favoriet(b, id) && FE.gegevens.gerechten.lees(id); if (r && r.soorten.indexOf(s.soort) !== -1) { const x = recept.maak(r, null); if (past(x)) uit.set(id, x); } });
      if (term && s.wie === 'alle' && !app.demoOpen) kansen.zoek(b.ctx, s.soort, { per: 2, term: term }).slice(0, 30).forEach(function (x) { if (!uit.has(x.r.id) && past(x.r)) uit.set(x.r.id, x.r); });
      return Array.from(uit.values());
    }
    function favoriet(b, id) { return b.ctx.profiel.voorkeur.recept[id] === 'favoriet'; }

    function alles(b) {
      const l = lijst(b);
      const archief = E.archief(b.stand).length;
      const filters = [s.actief, s.keuken, s.gerechtsoort, s.zonder].filter(Boolean).length;
      const naar = function (velden) { Object.assign(s, velden); s.aantal = PER_KEER; w.teken(); };
      const veld = el('input', { type: 'search', value: s.term, 'data-focus': 'zoek', placeholder: 'Zoek op naam of ingrediënt', 'aria-label': 'Zoek een recept', oninput: function () {
        const p = veld.selectionStart;
        naar({ term: veld.value });
        w.el.querySelector('[data-focus="zoek"]').setSelectionRange(p, p);
      } });
      return { titel: 'Recepten', delen: [
        el('div', { class: 'recept-acties' }, knop('Nieuw recept', 'hoofd', function () { maak({}); }, { 'data-focus': 'nieuw-recept' })),
        concepten.length ? el('section', null, el('h3', null, 'Nog niet af'), el('div', { class: 'opties' }, concepten.map(function (c) {
          const n = E.mist(c, b.ctx.ingredienten).length;
          return el('button', { type: 'button', class: 'optie', 'data-concept': c.id, 'data-focus': 'concept-' + c.id, onclick: function () { maak({ concept: c }); } }, el('span', null, el('strong', null, c.naam.trim() || 'Nog zonder naam'), el('small', null, (c.receptId ? 'Wijziging. ' : '') + (n ? 'Nog ' + n + (n === 1 ? ' vraag' : ' vragen') : 'Klaar om te bewaren'))));
        })), el('p', { class: 'klein' }, 'Concepten staan alleen op dit apparaat.')) : null,
        keuzerij('Welke recepten?', [['alle', 'Alle'], ['eigen', 'Van mij'], ['favoriet', 'Favorieten']].concat(archief || s.wie === 'archief' ? [['archief', 'Archief']] : []), s.wie, function (x) { naar({ wie: x }); }, 'wie'),
        s.wie === 'archief' ? null : keuzerij('Welke maaltijd?', MAALTIJD, s.soort, function (x) { naar({ soort: x }); }, 'soort'), veld,
        uitklap('recept-filters', 'Filter', filters ? filters + (filters === 1 ? ' filter aan' : ' filters aan') : null, el('div', { class: 'recept-filters' },
          keuzerij('Hoeveel werk?', [['', 'Maakt niet uit'], ['10', 'Tot 10 min werk'], ['20', 'Tot 20 min werk'], ['30', 'Tot 30 min werk']], s.actief, function (x) { naar({ actief: x }); }, 'f-werk'),
          el('div', { class: 'velden' }, keuzelijst('Keuken', [['', 'Alle keukens']].concat(Object.keys(wensen.KEUKENS).map(function (k) { return [k, wensen.KEUKENS[k]]; })), s.keuken, function (x) { naar({ keuken: x }); }, 'f-keuken'),
            keuzelijst('Soort gerecht', [['', 'Alle soorten']].concat(Object.keys(wensen.GERECHTEN).map(function (k) { return [k, wensen.GERECHTEN[k]]; })), s.gerechtsoort, function (x) { naar({ gerechtsoort: x }); }, 'f-gerecht')),
          schakel('Zonder vlees en vis', s.zonder, function (x) { naar({ zonder: x }); }, 'f-zonder'),
          filters ? knop('Wis filters', 'tekst', function () { naar({ actief: '', keuken: '', gerechtsoort: '', zonder: false }); }, { 'data-focus': 'f-wis' }) : null)),
        l.length ? el('div', { class: 'opties', 'data-recepten': String(l.length) }, l.slice(0, s.aantal).map(function (r) {
          const t = recept.tijd(r, 1);
          return el('button', { type: 'button', class: 'optie', 'data-recept': r.id, 'data-focus': 'r-' + r.id, onclick: function () { s.gerecht = r.id; s.versie = r.versie; s.plannen = false; w.teken(true); } }, plaatje(r.beeld, r),
            el('span', null, el('strong', null, r.naam), t.actief == null ? (t.totaal == null ? el('small', null, 'Tijd onbekend') : el('small', null, 'klaar na ' + t.totaal + ' min')) : el('small', null, t.actief + ' min werk, klaar na ' + t.totaal + ' min'),
              r.eigen || favoriet(b, r.id) ? el('small', { class: 'recept-merk' }, [r.eigen ? 'Van mij' : null, favoriet(b, r.id) ? 'Favoriet' : null].filter(Boolean).join(', ')) : null));
        })) : el('p', null, s.term.trim() ? 'Geen recept gevonden met “' + s.term.trim() + '”.' : s.wie === 'eigen' ? 'Je hebt hier nog geen eigen recept voor. Plak er een of maak een eigen versie van een bestaand gerecht.' : s.wie === 'favoriet' ? 'Nog geen favorieten bij deze maaltijd. Open een recept en kies Favoriet.' : 'Geen recept past bij deze filters.'),
        l.length > s.aantal ? knop('Toon meer', '', function () { s.aantal += PER_KEER; w.teken(); }, { 'data-focus': 'meer' }) : null,
        app.demoOpen ? null : el('p', { class: 'klein' }, 'Wil je de gerechten op prijs zien? ', knop('Goedkope gerechten', 'tekst', function () { w.sluit(); FE.schermen.goedkoop.open(app); }, { 'data-focus': 'op-prijs' }))] };
    }

    // ---------- Eén recept ----------

    function een(b) {
      const laatste = b.ctx.recepten.concat(E.archief(b.stand)).filter(function (x) { return x.id === s.gerecht; }).sort(function (x, y) { return y.versie - x.versie; })[0];
      const ruw = laatste || FE.gegevens.gerechten.lees(s.gerecht);
      if (!ruw) { s.gerecht = null; return alles(b); }
      const r = Array.isArray(ruw.gerecht) ? ruw : recept.maak(ruw, null);
      const rec = r.eigen ? b.stand.records.get(r.id) : null;
      const weg = rec && rec.velden.gearchiveerd;
      const eters = b.plan ? b.plan.eters : b.ctx.profiel.eters;
      const n = r.maxPorties ? Math.min(r.maxPorties, eters) : eters;
      const t = recept.tijd(r, 1);
      const fav = favoriet(b, r.id);
      const terug = knop('Terug naar de recepten', 'tekst', function () { s.gerecht = null; s.plannen = false; s.weg = false; w.teken(true); }, { 'data-focus': 'terug' });
      if (s.plannen) return { titel: 'Plan in mijn week', delen: [knop('Terug naar het recept', 'tekst', function () { s.plannen = false; w.teken(true); }, { 'data-focus': 'terug' }), plannen(b, r)] };
      const onbekend = r.eigen ? r.ingredienten.filter(function (x) { return !b.ctx.levering.artikelen.some(function (p) { return p.ingredientId === x.ingredientId; }); }).map(function (x) { return naam(b, x.ingredientId).toLowerCase(); }) : [];
      return { titel: r.naam, delen: [terug,
        el('div', { class: 'gekozen-kop' }, plaatje(r.beeld, r), el('div', null, el('p', null, t.actief == null ? (t.totaal == null ? 'Tijd onbekend' : 'Klaar na ' + t.totaal + ' minuten') : t.actief + ' minuten werk, klaar na ' + t.totaal + ' minuten'),
          r.eigen ? el('p', { class: 'klein' }, 'Van mij' + (r.versie > 1 ? ', versie ' + r.versie : '') + (r.van ? '. Gemaakt van ' + r.van.naam : '') + '.') : null)),
        weg ? el('div', { class: 'kader' }, el('p', null, 'Dit recept staat in je archief. We stellen het niet meer voor. Je geschiedenis klopt nog.'), knop('Zet terug', 'hoofd', function () { doe(function (stand) { return E.zetTerug(stand, r.id); }, r.naam + ' staat weer bij je recepten'); }, { 'data-focus': 'zet-terug' }))
          : el('div', { class: 'recept-acties' }, r.stappen.length ? FE.schermen.kookstand.startknop(app, { recept: { id: r.id, versie: r.versie, variant: null }, porties: n }, 'hoofd', 'los-koken', function () { w.sluit(); }) : null,
            knop('Plan in mijn week', '', function () { s.plannen = true; w.teken(true); }, { 'data-focus': 'plan' }),
            knop('Favoriet', '', function () { doe(function (stand) { return weekmenu.zetSmaak(stand, 'recept', r.id, r.naam, fav ? 'prima' : 'favoriet', null); }); }, { 'data-focus': 'favoriet', 'aria-pressed': String(fav) }),
            r.eigen ? knop('Wijzig', '', function () { maak({ recept: r }); }, { 'data-focus': 'wijzig' }) : null,
            knop('Maak mijn eigen versie', '', function () { maak({ recept: r, kopie: true }); }, { 'data-focus': 'dupliceer' })),
        onbekend.length ? el('p', { class: 'kader waarschuwing' }, 'Prijs nog onbekend van ' + onbekend.join(', ') + '. Het totaal van je bon is dan niet compleet.') : null,
        el('section', null, el('h3', null, 'Voor ' + n + (n === 1 ? ' persoon' : ' personen')), el('ul', { class: 'ingredienten' }, recept.hoeveelheden(r, n).map(function (h) { return el('li', null, el('span', null, naam(b, h.ingredientId)), el('span', { class: 'getal' }, alsTekst(h.hoeveelheid.aantal, h.hoeveelheid.eenheid))); }).concat((r.los || []).map(function (x) { return el('li', null, el('span', null, x), el('span', null, 'zelf bepalen')); })))),
        r.stappen.length ? el('section', null, el('h3', null, 'Zo maak je het'), el('ol', null, recept.stappen(r, n, function (i, h) { return recept.inWoorden(b.ctx.ingredienten.get(i), h); }).map(function (x) { return el('li', null, x); }))) : el('p', null, 'Bij dit recept staan nog geen stappen.'),
        r.notities ? el('section', null, el('h3', null, 'Mijn notities'), el('p', { class: 'notities' }, r.notities)) : null,
        r.link && /^https?:\/\//i.test(r.link) ? el('p', null, el('a', { href: r.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open de website van dit recept')) : null,
        r.brontekst ? el('details', null, el('summary', { 'data-focus': 'brontekst' }, 'De tekst die je plakte'), el('pre', { class: 'klein brontekst' }, r.brontekst)) : null,
        r.eigen && !weg ? (s.weg ? vraagWeg(b, r) : knop('Verwijder dit recept', 'tekst', function () { s.weg = true; w.teken(); }, { 'data-focus': 'verwijder' })) : null] };
    }
    function naam(b, id) { return (b.ctx.ingredienten.get(id) || { naam: 'Onbekend' }).naam; }
    function vraagWeg(b, r) {
      const archief = E.inGebruik(b.stand, r.id);
      const l = E.gepland(b.stand, r.id, b.vandaag);
      return el('div', { class: 'kader' }, el('p', null, archief ? 'Dit recept komt voor in je weken. We zetten het in het archief, zodat je geschiedenis blijft kloppen.' + (l.length ? ' Het staat nog ' + (l.length === 1 ? 'één keer' : l.length + ' keer') + ' op je menu en blijft daar staan tot je iets anders kiest.' : '') : 'Het recept verdwijnt van al je gekoppelde apparaten.'),
        el('div', { class: 'knoppen' }, knop(archief ? 'Zet in archief' : 'Verwijder', 'hoofd', async function () { s.weg = false; if (await doe(function (stand) { return E.verwijder(stand, r.id).wijzigingen; }, archief ? r.naam + ' staat in je archief' : r.naam + ' is verwijderd')) { s.gerecht = null; w.teken(true); } }, { 'data-focus': 'verwijder-ja' }), knop('Annuleren', '', function () { s.weg = false; w.teken(); }, { 'data-focus': 'verwijder-nee' })));
    }
    async function doe(maakLijst, tekst) {
      const ok = await app.wijzig(function (blad) { const l = maakLijst(blad.stand); return l.length ? blad.voerUit(l) : null; });
      if (ok && tekst) toast(tekst);
      w.teken();
      return ok;
    }

    // ---------- In je week zetten ----------

    function plannen(b, r) {
      if (!b.plan) return [el('p', null, 'Voor deze week is er nog geen weekmenu.'), knop('Maak een weekmenu', 'hoofd', function () { w.sluit(); app.kiesScherm('menu'); }, { 'data-focus': 'maak-menu' })];
      const kan = W.lijst(b.plan).filter(function (m) { return m.datum >= b.vandaag && !m.klaar && r.soorten.indexOf(m.soort) !== -1; });
      if (!kan.length) return el('p', null, 'In deze week is er geen maaltijd meer over waar dit bij past. Kies een andere week.');
      const nu = b.plan;
      return [el('p', null, 'Kies een dag in week ' + datum.weeknummer(b.week) + '. Het bedrag is het verschil voor je hele bon.'), el('div', { class: 'opties' }, kan.map(function (m) {
        const basis_ = m.wat === 'maken' ? nu : W.zet(nu, m.id, { wat: 'maken', van: null });
        const o = W.beoordeel(basis_, m.id, r, b.ctx);
        const al = m.recept && m.recept.id === r.id && m.recept.versie === r.versie;
        const vroeger = m.recept && b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant);
        const plan = o.ok && !al ? W.kies(basis_, m.id, r, b.ctx) : null;
        const c = plan ? FE.plan.uitleg.samenvat(plan, b.ctx, weekmenu.maakBon(b.stand, plan, b.vandaag, b.levering).uitkomst) : null;
        const verschil = c ? (c.volledig && b.cijfers && b.cijfers.volledig ? (c.cent === b.cijfers.cent ? 'Zelfde prijs' : geld.alsEuro(Math.abs(c.cent - b.cijfers.cent)) + (c.cent < b.cijfers.cent ? ' goedkoper' : ' duurder')) : 'Prijs nog niet compleet') : null;
        return el('button', { type: 'button', class: 'optie', disabled: !plan, 'data-plek': m.id, 'data-focus': 'plek-' + m.id, 'aria-pressed': String(!!al), onclick: async function () {
          if (await app.voorstel.bewaar(plan, { tekst: r.naam + ' staat op ' + W.naamVan(m.id) })) { s.plannen = false; w.teken(true); }
        } }, el('span', null, el('strong', null, W.naamVan(m.id)), el('span', null, al ? 'Staat hier al' : !o.ok ? o.redenen[0].tekst : verschil + '.'),
          vroeger && !al ? el('small', null, (m.vast ? 'Vastgezet: ' : 'Nu: ') + vroeger.naam) : m.wat !== 'maken' ? el('small', null, 'Nu: ' + ({ rest: 'restje', elders: 'elders eten' }[m.wat] || 'niets')) : null));
      }))];
    }
  }

  FE.schermen.receptenboek = { open };
})(FE);
