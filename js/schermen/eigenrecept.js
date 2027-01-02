/*
  Een eigen recept maken: plakken, zelf typen of een bestaand gerecht aanpassen. Alles wat je invult blijft als concept op dit apparaat staan
  tot je het opslaat. Wat onduidelijk is, vragen we; er wordt niets ingevuld dat er niet stond.
*/
(function (FE) {
  'use strict';

  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, lijst, getal, uitklap, levend, stapper } = FE.schermen.velden;
  const { eigenrecepten: E, lezen, receptlezer } = FE.gegevens;
  const { geld, hoeveelheid, soorten } = FE.kern;
  const wensen = FE.plan.wensen;
  const MAALTIJD = [['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Avondeten']];
  const EENHEID = [['g', 'gram'], ['ml', 'ml'], ['stuks', 'stuks']];
  const JN = [['', 'Weet ik niet'], ['ja', 'Ja'], ['nee', 'Nee']];
  const TEKENING = { pasta: 'Pasta', rijst: 'Rijst', kom: 'Kom', soep: 'Soep', salade: 'Salade', curry: 'Curry', stoof: 'Stoofpot', stamppot: 'Stamppot', aardappel: 'Aardappels met groente', ovenschotel: 'Ovenschotel', roerbak: 'Roerbak', couscous: 'Couscous', risotto: 'Risotto', pizza: 'Pizza', quiche: 'Hartige taart', burger: 'Burger', friet: 'Friet', wrap: 'Wrap', taco: 'Taco', sate: 'Saté', brood: 'Brood', tosti: 'Tosti', ei: 'Ei uit de pan', pap: 'Pap of yoghurt', pannenkoek: 'Pannenkoek' };

  function jn(x) { return x === true ? 'ja' : x === false ? 'nee' : ''; }
  function uitJn(x) { return x === 'ja' ? true : x === 'nee' ? false : null; }
  /** "½", "1/2", "0,5" of leeg → getal, null of undefined als het geen getal is. */
  function leesAantal(t) {
    const s = t.trim();
    if (!s) return null;
    const m = /^(\d*)\s*([½¼¾⅓⅔])$/.exec(s);
    const b = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(s);
    const n = m ? Number(m[1] || 0) + FE.gegevens.woorden.BREUK[m[2]] : b && +b[3] ? Number(b[1] || 0) + b[2] / b[3] : Number(s.replace(',', '.'));
    return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 1000) / 1000 : undefined;
  }

  /** o: { concept } | { recept, kopie } | {} voor een nieuw recept. klaar(receptId) na opslaan. */
  function open(app, o, klaar) {
    const opslag = app.blad().opslag;
    const basis = function () { return app.voorstel.basis(); };
    let c = o.concept || (o.recept ? E.uitRecept(o.recept, !!o.kopie, basis().ctx.ingredienten) : null);
    let plak = '';
    let fout = '';
    let gewijzigd = false;
    let vraagToekomst = null;
    let bezig = false;
    let opgeslagen = false;
    const openRegels = new Set(); // regels die je zelf openklapte
    const w = levend(function () { return c ? bewerk() : begin(); }, { klasse: 'breed', bijSluiten: function () {
      if (!c || opgeslagen || !gewijzigd) return;
      toast('Je recept staat bij Concepten op dit apparaat');
      if (o.bijConcept) o.bijConcept();
    } });
    w.el.classList.add('recept-maken');

    function onthoud() { gewijzigd = true; E.bewaarConcept(opslag, c, Date.now()).catch(function () { toast('Het concept kon niet worden bewaard op dit apparaat'); }); }
    function zet(velden) { Object.assign(c, velden); onthoud(); w.teken(); }
    function zetRegel(r, velden) { Object.assign(r, velden); onthoud(); w.teken(); }

    // ---------- Beginnen ----------

    function begin() {
      const veld = el('textarea', { rows: '12', 'data-focus': 'plak', 'aria-label': 'Tekst van het recept', oninput: function () { plak = veld.value; } });
      veld.value = plak;
      return { titel: 'Nieuw recept', delen: [
        el('p', null, 'Kopieer de tekst van een recept en plak hem hieronder. We lezen hem hier op je apparaat en vragen wat niet duidelijk is.'), veld,
        fout ? el('p', { class: 'kader waarschuwing', role: 'alert' }, fout) : null,
        el('div', { class: 'knoppen' }, knop('Lees dit recept', 'hoofd', function () {
          const t = plak.trim();
          if (!t) { fout = 'Plak eerst de tekst van een recept.'; w.teken(); return; }
          if (/^https?:\/\/\S+$/i.test(t)) { fout = 'Een link alleen kunnen we niet lezen. Open de website, kopieer de tekst van het recept en plak die hier.'; w.teken(); return; }
          c = E.uitTekst(t, FE.gegevens.keuken.eigenIngredienten(app.blad().stand));
          onthoud();
          w.teken(true);
        }, { 'data-focus': 'lees' }), knop('Zelf typen', '', function () { c = E.nieuw({ regels: [E.legeRegel()], stappen: [E.legeStap()], porties: basis().ctx.profiel.eters }); w.teken(true); }, { 'data-focus': 'typen' }))] };
    }

    // ---------- Nakijken en aanpassen ----------

    function tekstveld(label, waarde, op, focus, extra) { const i = el('input', Object.assign({ type: 'text', value: waarde, autocomplete: 'off', 'data-focus': focus, onchange: function () { op(i.value); } }, extra)); return el('label', { class: 'veld' }, label, i); }

    function bewerk() {
      const b = basis();
      const ing = b.ctx.ingredienten;
      const mist = E.mist(c, ing);
      const letOp = mist.length ? [] : E.letOp(c, ing);
      const mistOp = function (plek) { return mist.find(function (m) { return m.plek === plek; }); };
      const vraag = function (plek) { const m = mistOp(plek); return m ? el('p', { class: 'recept-vraag' }, m.tekst) : null; };
      const titel = c.receptId ? 'Recept wijzigen' : 'Nieuw recept';
      if (vraagToekomst) return { titel: titel, delen: toekomst() };
      const proef = Object.assign({ id: c.receptId || c.id, naam: c.naam, tekening: c.tekening, gerecht: [c.gerecht || 'eigen'], ingredienten: c.regels.filter(function (r) { return r.ingredientId; }).map(function (r) { return { ingredientId: r.ingredientId }; }) });
      return { titel: titel, delen: [
        el('div', { class: 'recept-vlak' + (c.tekst ? ' met-bron' : '') },
          c.tekst ? el('aside', { class: 'recept-bron' }, uitklap('recept-bron', 'Jouw tekst', null, el('pre', { tabindex: '0', 'aria-label': 'De tekst die je plakte' }, c.tekst), { open: window.innerWidth >= 1000 })) : null,
          el('div', { class: 'recept-velden' },
            el('div', { class: 'gekozen-kop' }, FE.schermen.plaatjes.gerecht({ vorm: 'kom', vulling: '#efe3c2', stukjes: ['#c9a25a', '#a9cf8e'], strooi: '#9a6538' }, proef),
              tekstveld('Naam', c.naam, function (x) { zet({ naam: x }); }, 'naam', { maxlength: '120' })), vraag('naam'),
            c.van ? el('p', { class: 'klein' }, 'Gemaakt van ' + c.van.naam + '. Dat gerecht blijft zoals het is.') : null,
            el('div', { class: 'blok' }, el('p', null, 'Voor hoeveel personen is de lijst hieronder?'), c.porties ? stapper('Personen', c.porties, 1, 24, function (n) { zet({ porties: n }); }, 'porties')
              : keuzerij('Personen', [1, 2, 3, 4, 6].map(function (n) { return [n, String(n)]; }), null, function (n) { zet({ porties: n, portiesVraag: null }); }, 'porties'), vraag('porties')),
            el('div', { class: 'blok' }, el('p', null, 'Wanneer eet je dit?'), el('div', { class: 'keuzerij', role: 'group', 'aria-label': 'Maaltijd' }, MAALTIJD.map(function (m) { return aanUit(m[1], c.soorten.indexOf(m[0]) !== -1, function () { zet({ soorten: wissel(c.soorten, m[0]) }); }, 'maaltijd-' + m[0]); })), vraag('soorten')),
            el('section', { class: 'recept-regels' }, el('h3', null, 'Ingrediënten'), vraag('regels'), ingredientkeuze(ing), el('ul', null, c.regels.map(function (r, n) { return regel(r, n, b); })),
              knop('Ingrediënt erbij', '', function () { c.regels.push(E.legeRegel()); openRegels.add(c.regels.length - 1); onthoud(); w.teken(); const i = w.el.querySelector('[data-focus="naam-' + (c.regels.length - 1) + '"]'); if (i) i.focus(); }, { 'data-focus': 'regel-erbij' })),
            (c.overig || []).length ? el('details', null, el('summary', { 'data-focus': 'overig' }, c.overig.length + (c.overig.length === 1 ? ' regel' : ' regels') + ' konden we niet plaatsen'), el('ul', { class: 'punten klein' }, c.overig.map(function (x) { return el('li', null, x); }))) : null,
            stappen(), meer(proef),
            mist.length ? el('div', { class: 'kader waarschuwing', 'data-mist': String(mist.length) }, el('p', null, el('strong', null, mist.length === 1 ? 'Nog één vraag' : 'Nog ' + mist.length + ' vragen')), el('ul', { class: 'recept-mist' }, mist.slice(0, 6).map(function (m) { return el('li', null, knop(m.tekst, 'tekst', function () { naarPlek(m.plek); }, { 'data-focus': 'mist-' + m.plek })); })))
              : letOp.length ? el('ul', { class: 'punten klein' }, letOp.map(function (t) { return el('li', null, t); })) : null)),
        el('div', { class: 'knoppen plakkend' }, mist.length ? knop('Bewaar als concept', 'hoofd', function () { onthoud(); w.sluit(); }, { 'data-focus': 'concept' }) : knop(c.receptId ? 'Bewaar nieuwe versie' : 'Bewaar recept', 'hoofd', function () { bewaar(null); }, { 'data-focus': 'bewaar' }),
          knop('Gooi weg', 'tekst', gooiWeg, { 'data-focus': 'weggooien' }))] };
    }
    function wissel(l, x) { return l.indexOf(x) === -1 ? l.concat(x) : l.filter(function (y) { return y !== x; }); }
    function aanUit(tekst, aan, op, focus) { return el('button', { type: 'button', 'aria-pressed': String(aan), 'data-focus': focus, onclick: op }, tekst); }
    function naarPlek(plek) {
      const m = /^regel-(\d+)$/.exec(plek);
      const t = w.el.querySelector(m ? '[data-regel="' + m[1] + '"] input, [data-regel="' + m[1] + '"] button' : '[data-focus^="' + plek + '"]');
      if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); }
    }
    async function gooiWeg() {
      opgeslagen = true;
      const oud = c;
      await E.wisConcept(opslag, c.id).catch(function () {});
      w.sluit();
      if (o.bijConcept) o.bijConcept();
      if (gewijzigd || o.concept) toast(c.receptId ? 'Wijziging weggegooid. Het recept is niet veranderd' : 'Concept weggegooid', 'Ongedaan maken', function () { E.bewaarConcept(opslag, oud, Date.now()).then(function () { if (o.bijConcept) o.bijConcept(); }); });
    }

    // ---------- Eén ingrediënt ----------

    function ingredientkeuze(ing) { return el('datalist', { id: 'ingredientnamen' }, Array.from(ing.values()).map(function (i) { return i.naam; }).sort().map(function (n) { return el('option', { value: n }); })); }
    function zoekNaam(t) {
      const kent = FE.gegevens.keuken.eigenIngredienten(app.blad().stand);
      const v = receptlezer.regel('1 ' + t, kent);
      return v.ingredientId ? v : null;
    }
    function regel(r, n, b) {
      const ing = b.ctx.ingredienten;
      const v = E.vraagBij(r, ing);
      const i = r.nieuw ? null : ing.get(r.ingredientId);
      const weg = knop('Haal weg', 'tekst', function () { c.regels.splice(n, 1); openRegels.clear(); onthoud(); w.teken(); }, { 'data-focus': 'weg-' + n, 'aria-label': 'Haal ' + (r.naam || 'deze regel') + ' weg' });
      const bron = r.bron ? el('p', { class: 'regel-bron' }, '“' + r.bron + '”') : null;
      if (r.los) return el('li', { 'data-regel': String(n) }, bron, el('p', null, r.bron ? 'Telt niet mee in je boodschappen.' : r.naam + ' telt niet mee in je boodschappen.'), el('div', { class: 'regel-knoppen' }, knop('Wel meetellen', 'tekst', function () { zetRegel(r, { los: false }); openRegels.add(n); w.teken(); }, { 'data-focus': 'los-' + n }), weg));
      if (!v && !openRegels.has(n)) {
        return el('li', { 'data-regel': String(n), class: 'klopt' }, bron, el('p', null, el('strong', null, r.nieuw ? hoeveelheid.alsTekst(r) + ' ' + r.naam.toLowerCase() : FE.plan.recept.inWoorden(i, r)), ' ', el('span', { class: 'regel-prijs' }, r.nieuw ? nieuwTekst(r) : winkels(r.ingredientId, b))), r.let ? el('p', { class: 'klein' }, r.let) : null,
          el('div', { class: 'regel-knoppen' }, knop('Wijzig', 'tekst', function () { openRegels.add(n); w.teken(); }, { 'data-focus': 'wijzig-' + n, 'aria-label': 'Wijzig ' + r.naam }), weg));
      }
      const eenheden = r.nieuw ? [[r.nieuw.eenheid, EENHEID.find(function (e) { return e[0] === r.nieuw.eenheid; })[1]]] : EENHEID.filter(function (e) { return !i || FE.reken.eenheden.naarBasis({ aantal: 1, eenheid: e[0] }, i) != null; });
      const aantal = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: r.aantal == null ? '' : hoeveelheid.getal(r.aantal), 'data-focus': 'aantal-' + n, onchange: function () {
        const x = leesAantal(aantal.value);
        if (x === undefined) { aantal.setAttribute('aria-invalid', 'true'); return; }
        zetRegel(r, { aantal: x, vraag: x == null ? r.vraag : r.zeker ? null : r.vraag, let: null });
      } });
      // Alleen veelgebruikte maten om op te tikken. Zonder tik blijft het leeg.
      const tik = !r.nieuw && i && r.zeker && r.aantal == null ? (/scheut/i.test(r.bron) && i.eenheid === 'ml' ? [5, 10, 15] : /snuf/i.test(r.bron) && i.eenheid === 'g' ? [0.5, 1] : []) : [];
      return el('li', { 'data-regel': String(n), class: v ? 'vraag' : 'open' }, bron, v ? el('p', { class: 'recept-vraag' }, v) : null,
        !r.zeker && i ? el('div', { class: 'regel-knoppen' }, knop('Ja, ' + i.naam.toLowerCase(), '', function () { zetRegel(r, { zeker: true, vraag: null }); }, { 'data-focus': 'ja-' + n })) : null,
        el('div', { class: 'regel-velden' },
          tekstveld('Ingrediënt', r.naam, function (x) {
            const g = x.trim() ? zoekNaam(x.trim()) : null;
            const e = g ? ing.get(g.ingredientId) : null;
            zetRegel(r, g ? { naam: e.naam, woord: r.bron ? r.woord : x.trim().toLowerCase(), ingredientId: g.ingredientId, zeker: g.zeker, vraag: g.zeker ? null : 'Bedoel je ' + e.naam.toLowerCase() + '?', nieuw: null, eenheid: FE.reken.eenheden.naarBasis({ aantal: 1, eenheid: r.eenheid }, e) == null ? e.eenheid : r.eenheid }
              : { naam: x.trim(), woord: r.bron ? r.woord : x.trim().toLowerCase(), ingredientId: null, zeker: true, vraag: x.trim() ? 'Welk product is dit?' : null, nieuw: null });
          }, 'naam-' + n, { list: 'ingredientnamen', maxlength: '80' }),
          el('label', { class: 'veld' }, 'Hoeveel', aantal),
          lijst('Eenheid', eenheden.some(function (e) { return e[0] === r.eenheid; }) ? eenheden : eenheden.concat([[r.eenheid, r.eenheid]]), r.eenheid, function (x) { zetRegel(r, { eenheid: x, let: null }); }, 'eenheid-' + n)),
        tik.length ? keuzerij('Ongeveer', tik.map(function (x) { return [x, hoeveelheid.getal(x) + ' ' + i.eenheid]; }), null, function (x) { zetRegel(r, { aantal: x, eenheid: i.eenheid, vraag: null }); }, 'tik-' + n) : null,
        !i && !r.nieuw && r.naam ? el('div', { class: 'regel-knoppen' },
          knop('Voeg toe als nieuw product', '', function () { const e = ['g', 'ml', 'stuks'].indexOf(r.eenheid) === -1 ? 'stuks' : r.eenheid; zetRegel(r, { eenheid: e, vraag: null, zeker: true, nieuw: { eenheid: e, bederfelijk: false, dier: null, prijs: null } }); }, { 'data-focus': 'nieuw-' + n }),
          knop('Telt niet mee', '', function () { zetRegel(r, { los: true }); }, { 'data-focus': 'tel-' + n })) : null,
        r.nieuw ? nieuwProduct(r, n) : null,
        el('div', { class: 'regel-knoppen' }, v ? null : knop('Klaar', '', function () { openRegels.delete(n); w.teken(); }, { 'data-focus': 'klaar-' + n }), i && r.aantal == null ? knop('Telt niet mee', 'tekst', function () { zetRegel(r, { los: true }); }, { 'data-focus': 'tel-' + n }) : null, weg));
    }
    function winkels(id, b) {
      const l = Array.from(new Set(b.ctx.levering.artikelen.filter(function (p) { return p.ingredientId === id; }).map(function (p) { return soorten.WINKELNAAM[p.winkel]; }))).sort();
      const thuis = b.ctx.partijen.some(function (p) { return p.ingredientId === id && (p.basis || FE.reken.voorraad.aanwezig(p) > 0); });
      return [thuis ? 'ligt in huis' : null, l.length ? 'prijs bekend bij ' + l.join(' en ') : 'prijs nog onbekend'].filter(Boolean).join(', ');
    }
    function nieuwTekst(r) { const p = r.nieuw.prijs; return 'nieuw product, ' + (p && p.cent != null && p.aantal ? geld.alsEuro(p.cent) + ' voor ' + hoeveelheid.alsTekst({ aantal: p.aantal, eenheid: r.nieuw.eenheid }) + ' bij ' + soorten.WINKELNAAM[p.winkel] : 'prijs nog onbekend'); }
    function nieuwProduct(r, n) {
      const x = r.nieuw;
      const p = x.prijs || { winkel: 'ah', aantal: null, cent: null };
      const zetN = function (velden) { zetRegel(r, { nieuw: Object.assign({}, x, velden), eenheid: velden.eenheid || r.eenheid }); };
      const zetP = function (velden) { zetN({ prijs: Object.assign({}, p, velden) }); };
      const inhoud = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: p.aantal == null ? '' : hoeveelheid.getal(p.aantal), 'data-focus': 'inhoud-' + n, onchange: function () { const a = leesAantal(inhoud.value); if (a === undefined) inhoud.setAttribute('aria-invalid', 'true'); else zetP({ aantal: a }); } });
      const prijs = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: p.cent == null ? '' : geld.alsEuro(p.cent).replace(/^€\s*/, ''), 'data-focus': 'prijs-' + n, onchange: function () { if (!prijs.value.trim()) { zetP({ cent: null }); return; } const g = geld.leesPrijs(prijs.value); if (!g.ok) prijs.setAttribute('aria-invalid', 'true'); else zetP({ cent: g.cent }); } });
      const erin = x.dier || [];
      return el('div', { class: 'nieuw-product' }, el('p', null, el('strong', null, 'Nieuw product')),
        keuzerij('Waarin reken je?', EENHEID, x.eenheid, function (e) { zetN({ eenheid: e }); }, 'rekent-' + n),
        el('p', null, 'Zit hier iets van een dier in?'), el('div', { class: 'keuzerij', role: 'group', 'aria-label': 'Zit hier iets van een dier in?' }, [['vlees', 'Vlees'], ['vis', 'Vis'], ['ei', 'Ei'], ['zuivel', 'Zuivel']].map(function (d) { return aanUit(d[1], erin.indexOf(d[0]) !== -1, function () { zetN({ dier: wissel(erin, d[0]) }); }, 'dier-' + d[0] + '-' + n); }).concat(
          aanUit('Niets daarvan', !!x.dier && !x.dier.length, function () { zetN({ dier: x.dier && !x.dier.length ? null : [] }); }, 'dier-niets-' + n))),
        schakel('Moet in de koelkast en blijft kort goed', x.bederfelijk, function (aan) { zetN({ bederfelijk: aan }); }, 'vers-' + n),
        el('p', null, 'Weet je de prijs? Dat mag je ook later invullen.'),
        el('div', { class: 'regel-velden' }, lijst('Winkel', Object.keys(soorten.WINKELNAAM).map(function (k) { return [k, soorten.WINKELNAAM[k]]; }), p.winkel, function (k) { zetP({ winkel: k }); }, 'winkel-' + n),
          el('label', { class: 'veld' }, 'Inhoud (' + x.eenheid + ')', inhoud), el('label', { class: 'veld' }, 'Prijs (€)', prijs)));
    }

    // ---------- Stappen ----------

    function stappen() {
      return el('section', { class: 'recept-stappen' }, el('h3', null, 'Zo maak je het'),
        el('ol', null, c.stappen.map(function (s, n) {
          const t = el('textarea', { rows: String(Math.min(6, Math.max(2, Math.ceil(s.tekst.length / 60)))), 'aria-label': 'Stap ' + (n + 1), 'data-focus': 'stap-' + n, onchange: function () { s.tekst = t.value; onthoud(); w.teken(); } });
          t.value = s.tekst;
          const min = function (naam, veld) { return getal(naam, s[veld], { max: 600, eenheid: 'min', leeg: '' }, function (x) { s[veld] = x; onthoud(); w.teken(); }, veld + '-' + n); };
          return el('li', null, t, el('div', { class: 'stap-tijden' }, min('Bezig', 'bezig'), min('Wachten', 'wacht')),
            n ? schakel('Kan tegelijk met stap ' + n, s.tegelijk, function (aan) { s.tegelijk = aan; onthoud(); w.teken(); }, 'tegelijk-' + n) : null,
            el('div', { class: 'regel-knoppen' }, n ? knop('Omhoog', 'tekst', function () { c.stappen.splice(n - 1, 0, c.stappen.splice(n, 1)[0]); c.stappen[0].tegelijk = false; onthoud(); w.teken(); }, { 'data-focus': 'omhoog-' + n, 'aria-label': 'Zet stap ' + (n + 1) + ' eerder' }) : null,
              knop('Haal weg', 'tekst', function () { c.stappen.splice(n, 1); if (c.stappen[0]) c.stappen[0].tegelijk = false; onthoud(); w.teken(); }, { 'data-focus': 'stapweg-' + n, 'aria-label': 'Haal stap ' + (n + 1) + ' weg' })));
        })),
        knop('Stap erbij', '', function () { c.stappen.push(E.legeStap()); onthoud(); w.teken(); const t = w.el.querySelector('[data-focus="stap-' + (c.stappen.length - 1) + '"]'); if (t) t.focus(); }, { 'data-focus': 'stap-erbij' }),
        el('p', { class: 'klein' }, 'Vul je bij elke stap de minuten in, dan rekent de kookstand uit wanneer je moet beginnen. Anders houden we deze volgorde aan.'));
    }

    // ---------- De rest ----------

    function meer(proef) {
      const t = E.tijdVan(c);
      const S = FE.gegevens.spullen.SPULLEN;
      const nu = FE.schermen.tekengerecht.hoe(Object.assign({}, proef, { tekening: null }), proef.ingredienten.map(function (x) { const i = basis().ctx.ingredienten.get(x.ingredientId); return i ? i.naam : ''; }));
      return el('div', null,
        uitklap('recept-tijd', 'Tijd en spullen', t.totaal == null ? 'Tijd onbekend' : (t.actief == null ? '' : t.actief + ' min werk, ') + 'klaar na ' + t.totaal + ' min', [
          el('div', { class: 'velden' }, getal('Zelf bezig', c.actief, { max: 600, eenheid: 'min', leeg: t.actief == null ? 'onbekend' : String(t.actief) }, function (x) { zet({ actief: x }); }, 'actief'), getal('Klaar na', c.totaal, { max: 1440, eenheid: 'min', leeg: t.totaal == null ? 'onbekend' : String(t.totaal) }, function (x) { zet({ totaal: x }); }, 'totaal')),
          el('p', null, 'Wat heb je ervoor nodig?'), el('div', { class: 'keuzerij', role: 'group', 'aria-label': 'Spullen' }, S.filter(function (s) { return s.id !== 'kookplaat' && s.id !== 'weegschaal' && s.id !== 'maatbeker'; }).map(function (s) { return aanUit(s.naam, c.spullen.indexOf(s.id) !== -1, function () { zet({ spullen: wissel(c.spullen, s.id) }); }, 'spul-' + s.id); })),
          getal('Geschikt voor hooguit', c.maxPorties, { min: 1, max: 24, eenheid: 'porties', leeg: 'geen grens' }, function (x) { zet({ maxPorties: x }); }, 'max-porties')]),
        uitklap('recept-smaak', 'Soort gerecht en bewaren', 'Helpt om het op de goede dag te plannen', [
          el('div', { class: 'velden' }, lijst('Soort gerecht', [['', 'Weet ik niet']].concat(Object.keys(wensen.GERECHTEN).map(function (k) { return [k, wensen.GERECHTEN[k]]; })), c.gerecht, function (x) { zet({ gerecht: x || null }); }, 'gerecht'),
            lijst('Keuken', [['', 'Weet ik niet']].concat(Object.keys(wensen.KEUKENS).map(function (k) { return [k, wensen.KEUKENS[k]]; })), c.keuken, function (x) { zet({ keuken: x || null }); }, 'keuken')),
          el('p', null, 'Hoe smaakt het?'), el('div', { class: 'keuzerij', role: 'group', 'aria-label': 'Smaak' }, Object.keys(wensen.SMAKEN).map(function (k) { return aanUit(wensen.SMAKEN[k], c.smaken.indexOf(k) !== -1, function () { zet({ smaken: wissel(c.smaken, k) }); }, 'smaak-' + k); })),
          getal('Restje blijft goed', c.bewaren || null, { max: 7, eenheid: 'dagen', leeg: 'niet bewaren' }, function (x) { zet({ bewaren: x || 0 }); }, 'bewaren'),
          c.soorten.indexOf('lunch') !== -1 ? el('div', { class: 'velden' }, lijst('Kun je het koud eten?', JN, jn(c.koud), function (x) { zet({ koud: uitJn(x) }); }, 'koud'), lijst('Moet het gekoeld blijven?', JN, jn(c.koelkast), function (x) { zet({ koelkast: uitJn(x) }); }, 'koelkast')) : null]),
        uitklap('recept-beeld', 'Tekening', nu || c.tekening ? 'We tekenen: ' + (TEKENING[c.tekening || nu] || 'een bord').toLowerCase() : 'Kies hoe het eruitziet',
          lijst('Hoe ziet het eruit?', [['', 'Kies zelf voor mij']].concat(FE.schermen.tekengerecht.SOORTEN.filter(function (k) { return TEKENING[k]; }).map(function (k) { return [k, TEKENING[k]]; })), c.tekening, function (x) { zet({ tekening: x || null }); }, 'tekening')),
        uitklap('recept-notities', 'Link en notities', c.link ? 'Met link' : null, [tekstveld('Link naar het recept', c.link, function (x) { zet({ link: x.trim() }); }, 'link', { type: 'url', maxlength: '500', placeholder: 'https://' }), notitie()]));
    }
    function notitie() { const t = el('textarea', { rows: '3', maxlength: '2000', 'data-focus': 'notities', onchange: function () { zet({ notities: t.value }); } }); t.value = c.notities; return el('label', { class: 'veld' }, 'Mijn notities', t); }

    // ---------- Opslaan ----------

    function toekomst() {
      const l = vraagToekomst;
      return [el('p', null, c.naam + ' staat nog ' + (l.length === 1 ? 'één keer' : l.length + ' keer') + ' op je menu: ' + l.slice(0, 5).map(function (x) { return FE.plan.week.naamVan(x.id) + (x.week === app.maandag ? '' : ' (week ' + FE.kern.datum.weeknummer(x.week) + ')'); }).join(', ') + (l.length > 5 ? ' en verder' : '') + '.'),
        el('p', null, 'Wat je al hebt gekookt, blijft hoe dan ook zoals het was.'),
        el('div', { class: 'knoppen' }, knop('Ook daar de nieuwe versie', 'hoofd', function () { bewaar(true); }, { 'data-focus': 'toekomst-ja' }), knop('Laat die staan zoals ze zijn', '', function () { bewaar(false); }, { 'data-focus': 'toekomst-nee' }), knop('Terug', 'tekst', function () { vraagToekomst = null; w.teken(); }, { 'data-focus': 'toekomst-terug' }))];
    }
    async function bewaar(metToekomst) {
      if (bezig) return;
      const stand = app.blad().stand;
      if (c.receptId && metToekomst === null) { const l = E.gepland(stand, c.receptId, app.vandaag()); if (l.length) { vraagToekomst = l; w.teken(true); return; } }
      bezig = true;
      let r = null;
      const ok = await app.wijzig(function (blad) { r = E.bewaar(blad.stand, c, { vandaag: app.vandaag(), levering: app.levering(), toekomst: metToekomst === true }); return blad.voerUit(r.wijzigingen); });
      bezig = false;
      if (!ok) return;
      opgeslagen = true;
      await E.wisConcept(opslag, c.id).catch(function () {});
      w.sluit();
      toast(c.receptId ? c.naam.trim() + ' is bijgewerkt' : c.naam.trim() + ' staat bij je recepten');
      if (klaar) klaar(r.recordId);
    }
  }

  FE.schermen.eigenrecept = { open, leesAantal };
})(FE);
