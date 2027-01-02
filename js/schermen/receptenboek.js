/* Het receptenboek: alle gerechten bekijken, met wat je nodig hebt en hoe je het maakt. Verandert niets aan je week. */
(function (FE) {
  'use strict';

  const { el, knop } = FE.schermen.dom;
  const { keuzerij, levend } = FE.schermen.velden;
  const { kansen, recept } = FE.plan;
  const { alsTekst } = FE.reken.eenheden;
  const plaatje = FE.schermen.plaatjes.gerecht;
  const PER_KEER = 12;

  function open(app) {
    const s = { soort: 'diner', term: '', gerecht: null, aantal: PER_KEER };

    /** De vaste recepten en die van jou. Zoek je iets, dan komen ook de gerechten met een vrije keuze erbij. */
    function lijst(b) {
      const term = s.term.trim().toLowerCase();
      const past = function (r) {
        return !term || r.naam.toLowerCase().indexOf(term) !== -1 || r.ingredienten.some(function (x) { const i = b.ctx.ingredienten.get(x.ingredientId); return i && i.naam.toLowerCase().indexOf(term) !== -1; });
      };
      const uit = new Map(b.ctx.recepten.filter(function (r) { return r.soorten.indexOf(s.soort) !== -1 && past(r); }).map(function (r) { return [r.id, r]; }));
      if (term && !app.demoOpen) kansen.zoek(b.ctx, s.soort, { per: 2, term: term }).slice(0, 30).forEach(function (x) { if (!uit.has(x.r.id)) uit.set(x.r.id, x.r); });
      return Array.from(uit.values());
    }
    const w = levend(function () { const b = app.voorstel.basis(); return s.gerecht ? een(b) : alles(b); }, { klasse: 'breed' });

    function alles(b) {
      const l = lijst(b);
      const veld = el('input', { type: 'search', value: s.term, 'data-focus': 'zoek', placeholder: 'Zoek op naam of ingrediënt', 'aria-label': 'Zoek een recept', oninput: function () {
        s.term = veld.value;
        s.aantal = PER_KEER;
        const p = veld.selectionStart;
        w.teken();
        w.el.querySelector('[data-focus="zoek"]').setSelectionRange(p, p);
      } });
      return { titel: 'Recepten', delen: [
        keuzerij('Welke maaltijd?', [['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Avondeten']], s.soort, function (x) { s.soort = x; s.aantal = PER_KEER; w.teken(); }, 'soort'), veld,
        l.length ? el('div', { class: 'opties', 'data-recepten': String(l.length) }, l.slice(0, s.aantal).map(function (r) {
          const t = recept.tijd(r, 1);
          return el('button', { type: 'button', class: 'optie', 'data-recept': r.id, 'data-focus': 'r-' + r.id, onclick: function () { s.gerecht = r; w.teken(true); } }, plaatje(r.beeld, r),
            el('span', null, el('strong', null, r.naam), t.actief == null ? null : el('small', null, t.actief + ' min werk, klaar na ' + t.totaal + ' min')));
        })) : el('p', null, 'Geen recept gevonden met “' + s.term.trim() + '”.'),
        l.length > s.aantal ? knop('Toon meer', '', function () { s.aantal += PER_KEER; w.teken(); }, { 'data-focus': 'meer' }) : null,
        app.demoOpen ? null : el('p', { class: 'klein' }, 'Wil je de gerechten op prijs zien? ', knop('Goedkope gerechten', 'tekst', function () { w.sluit(); FE.schermen.goedkoop.open(app); }, { 'data-focus': 'op-prijs' }))] };
    }
    function een(b) {
      const r = s.gerecht;
      const n = b.ctx.profiel.eters;
      const t = recept.tijd(r, 1);
      const naam = function (i) { return (b.ctx.ingredienten.get(i) || { naam: 'onbekend' }).naam.toLowerCase(); };
      return { titel: r.naam, delen: [knop('Terug naar de recepten', 'tekst', function () { s.gerecht = null; w.teken(true); }, { 'data-focus': 'terug' }),
        el('div', { class: 'gekozen-kop' }, plaatje(r.beeld, r), el('p', null, t.actief == null ? 'Tijd onbekend' : t.actief + ' minuten werk, klaar na ' + t.totaal + ' minuten')),
        el('section', null, el('h3', null, 'Voor ' + n + (n === 1 ? ' persoon' : ' personen')), el('ul', { class: 'ingredienten' }, recept.hoeveelheden(r, n).map(function (h) { return el('li', null, el('span', null, (b.ctx.ingredienten.get(h.ingredientId) || { naam: 'Onbekend' }).naam), el('span', { class: 'getal' }, alsTekst(h.hoeveelheid.aantal, h.hoeveelheid.eenheid))); }))),
        r.stappen.length ? el('section', null, el('h3', null, 'Zo maak je het'), el('ol', null, recept.stappen(r, n, function (i, h) { return alsTekst(h.aantal, h.eenheid) + ' ' + naam(i); }).map(function (x) { return el('li', null, x); }))) : null] };
    }
  }

  FE.schermen.receptenboek = { open };
})(FE);
