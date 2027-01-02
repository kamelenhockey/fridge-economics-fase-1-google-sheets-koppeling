/* Je voorraad als lijst: alles per plek onder elkaar, met plus en min. Hoort bij de getekende koelkast en gebruikt dezelfde voorraad. */
(function (FE) {
  'use strict';

  const { datum, hoeveelheid } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { alsTekst } = FE.reken.eenheden;
  const { keuken, administratie } = FE.gegevens;
  const { voorraadtekst } = FE.kern.soorten;
  const voorraad = FE.reken.voorraad;

  function maak(app) {
    function link(tekst, klik, focus, label) { return knop(tekst, 'tekst', klik, { 'data-focus': focus, 'aria-label': label }); }

    const tikken = new Map(); // partij → het aantal dat je nu aantikt. Pas na een korte stilte wordt het één wijziging.

    /** Typte je "2 uien", dan tellen we hier uien en geen grammen. */
    function maat(p, i) {
      const e = p.record.velden.begin.eenheid;
      const per = e !== i.eenheid && e === 'stuks' ? FE.reken.eenheden.naarBasis({ aantal: 1, eenheid: e }, i) : null;
      const n = tikken.has(p.id) ? tikken.get(p.id).aantal : FE.reken.eenheden.rond(voorraad.aanwezig(p) / (per || 1));
      return { aantal: n, eenheid: per ? e : i.eenheid };
    }
    function hoeveel(p, i) {
      if (p.begin == null || !i) return voorraadtekst(p.record.velden.begin);
      if (p.tot !== undefined && !tikken.has(p.id)) return p.mutaties.length ? 'minstens ' + alsTekst(voorraad.aanwezig(p), i.eenheid) : voorraadtekst(p.record.velden.begin);
      const m = maat(p, i);
      return m.aantal ? hoeveelheid.alsTekst(m) : 'op';
    }
    function stapVan(eenheid, er) { return eenheid === 'stuks' ? 1 : er > 500 ? 100 : er > 100 ? 50 : 10; }
    function tik(p, i, richting, vak, min) {
      const t = tikken.get(p.id) || maat(p, i);
      const stap = stapVan(t.eenheid, richting < 0 ? t.aantal - 0.001 : t.aantal);
      t.aantal = Math.max(0, FE.reken.eenheden.rond(richting < 0 ? Math.ceil(t.aantal / stap) * stap - stap : Math.floor(t.aantal / stap) * stap + stap));
      clearTimeout(t.klok);
      t.klok = setTimeout(function () { bewaarTik(p.id); }, 900);
      tikken.set(p.id, t);
      vak.textContent = hoeveel(p, i);
      min.disabled = !t.aantal;
    }
    async function bewaarTik(id) {
      const t = tikken.get(id);
      if (!t) return;
      clearTimeout(t.klok);
      await app.wijzig(function (blad) {
        const p = keuken.partijen(blad.stand, keuken.ingredienten(blad.stand)).find(function (x) { return x.id === id; });
        if (!p || p.begin == null) return null;
        const l = administratie.tel(blad.stand, p.record, { aantal: t.aantal, eenheid: t.eenheid }, app.vandaag());
        return l.length ? blad.voerUit(l) : null;
      });
      if (tikken.get(id) === t) tikken.delete(id);
      lijst.naTik.forEach(function (f) { f(); });
    }
    window.addEventListener('pagehide', function () { Array.from(tikken.keys()).forEach(bewaarTik); });

    function partijregel(p, i, vandaag) {
      const naam = i ? i.naam : 'Onbekend';
      const vak = el('span', { class: 'getal', 'data-aantal': p.id });
      vak.textContent = hoeveel(p, i);
      const v = p.record.velden;
      const laat = p.gebruikVoor && p.gebruikVoor < vandaag;
      const opmerkingen = [p.gebruikVoor ? el('small', { class: laat ? 'te-laat' : p.gebruikVoor <= datum.verschuif(vandaag, 2) ? 'snel' : null }, (laat ? 'was t/m ' : 't/m ') + datum.kort(p.gebruikVoor)) : null,
        p.eerstOp ? el('small', { class: 'snel' }, 'eerst opmaken') : null, v.gereserveerd ? el('small', null, hoeveelheid.alsTekst(v.gereserveerd) + ' opzij voor ' + v.gereserveerd.voor) : null];
      const kan = i && p.begin != null && p.tot === undefined;
      const min = kan ? el('button', { type: 'button', class: 'knop rond', 'aria-label': 'Minder ' + naam.toLowerCase(), 'data-focus': 'min-' + p.id, disabled: !voorraad.aanwezig(p) && !tikken.has(p.id), onclick: function () { tik(p, i, -1, vak, min); } }, '−') : null;
      return el('li', { 'data-partij': p.id, class: kan && !voorraad.aanwezig(p) ? 'leeg' : null },
        el('span', { class: 'partij-naam' }, link(naam, async function () { await bewaarTik(p.id); FE.schermen.invoer.een(app, p.id); }, 'p-' + p.id, naam + ' in huis wijzigen'), opmerkingen),
        kan ? el('span', { class: 'telknoppen', role: 'group', 'aria-label': 'Aantal ' + naam.toLowerCase() }, min, vak, el('button', { type: 'button', class: 'knop rond', 'aria-label': 'Meer ' + naam.toLowerCase(), 'data-focus': 'plus-' + p.id, onclick: function () { tik(p, i, 1, vak, min); } }, '+')) : vak);
    }

    /** Alles onder elkaar, per plek. partijen: uit js/gegevens/keuken.js, namen: Map van ingrediënt-id naar ingrediënt. */
    function delen(stand, partijen, namen, vandaag) {
      const per = {};
      const { invoer: scherm, overzicht } = FE.schermen;
      const rang = function (p) { return (p.eerstOp ? '0' : '1') + (p.gebruikVoor || '9999') + (namen.get(p.ingredientId) || { naam: '' }).naam; };
      const eigen = partijen.filter(function (p) { return !p.basis; }).sort(function (a, b) { return rang(a) < rang(b) ? -1 : 1; });
      // Wat op is staat niet meer in de weg, tenzij je het net zelf op nul zette.
      const op = eigen.filter(function (p) { return p.begin != null && p.tot === undefined && !voorraad.aanwezig(p) && !tikken.has(p.id); });
      eigen.forEach(function (p) { if (op.indexOf(p) === -1) (per[p.plaats] = per[p.plaats] || []).push(partijregel(p, namen.get(p.ingredientId), vandaag)); });
      const basis = partijen.filter(function (p) { return p.basis; }).map(function (p) { return namen.get(p.ingredientId).naam.toLowerCase(); }).sort();
      return FE.schermen.voorraad.maak(per, [
        op.length ? el('details', { class: 'op-lijst' }, el('summary', { 'data-focus': 'op' }, 'Op (' + op.length + ')'), el('ul', null, op.map(function (p) { return partijregel(p, namen.get(p.ingredientId), vandaag); }))) : null,
        el('p', { class: 'klein' }, basis.length ? 'Altijd in huis: ' + basis.join(', ') + '. ' : 'Zout, olie en kruiden hoef je niet te tellen. ', link(basis.length ? 'Wijzig' : 'Vink aan wat je altijd hebt', function () { scherm.basis(app); }, 'basis', 'Wat je altijd in huis hebt')),
        el('div', { class: 'knoppen' }, knop('Zet in voorraad', 'hoofd', function () { scherm.veel(app); }, { 'data-focus': 'voorraad-nieuw' }),
          knop('Je voorraad en je plan', '', function () { overzicht.plan(app); }, { 'data-focus': 'voorraad-plan' }), knop('Wat maak ik van de restjes?', '', function () { overzicht.restjes(app); }, { 'data-focus': 'restjes' }))]);
    }

    const lijst = { delen: delen, maat: maat, stapVan: stapVan, naTik: [] }; // naTik: wie wil weten dat er geteld is?
    return lijst;
  }

  FE.schermen.voorraadlijst = { maak };
})(FE);
