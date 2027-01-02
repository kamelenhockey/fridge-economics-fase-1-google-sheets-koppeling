/* Je voorraad naast je plan: wat er ligt, wat je gebruikt, wat je nog koopt en wat er overblijft. Met een idee voor elk restje. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { keuzerij, levend } = FE.schermen.velden;
  const { week: W, uitleg, restgerecht } = FE.plan;
  const { alsTekst, rond } = FE.reken.eenheden;
  const voorraad = FE.reken.voorraad;

  /** → [{ id, naam, eenheid, basis, huis, opzij, plan, koop, over }] in dezelfde eenheid. huis is wat er nu echt ligt. */
  function regels(ctx, u) {
    const per = new Map();
    const rij = function (id) {
      if (!per.has(id)) { const i = ctx.ingredienten.get(id); per.set(id, { id: id, naam: i ? i.naam : 'Onbekend', eenheid: i ? i.eenheid : '', basis: false, onzeker: false, huis: 0, opzij: 0, plan: 0, koop: 0, over: 0 }); }
      return per.get(id);
    };
    const basis = new Set(ctx.partijen.filter(function (p) { return p.basis; }).map(function (p) { return p.id; }));
    ctx.partijen.forEach(function (p) {
      const r = rij(p.ingredientId);
      if (p.basis) { r.basis = true; return; }
      r.huis = rond(r.huis + (p.begin == null ? 0 : voorraad.aanwezig(p)));
      if (p.tot !== undefined) r.onzeker = true;
      r.opzij = rond(r.opzij + (p.reserveringen || []).filter(function (x) { return !x.eetmomentId; }).reduce(function (n, x) { return n + x.aantal; }, 0));
    });
    u.toewijzingen.forEach(function (t) { if (!basis.has(t.partijId)) { const r = rij(t.ingredientId); r.plan = rond(r.plan + t.aantal); } });
    u.tekorten.forEach(function (t) { const r = rij(t.ingredientId); r.koop = rond(r.koop + t.aantal); });
    const m = u.manden.vrij;
    const rest = new Map((m ? m.resten : []).map(function (r) { return [r.ingredientId, r.totaal]; }));
    per.forEach(function (r) { r.over = rest.has(r.id) ? rest.get(r.id) : rond(Math.max(0, r.huis - r.plan)); });
    return Array.from(per.values()).filter(function (r) { return r.huis || r.plan || r.koop || r.basis || r.over; }).sort(function (a, b) { return a.naam < b.naam ? -1 : 1; });
  }

  function dagkiezer(b, dag, op) {
    return keuzerij('Dag', W.DAGEN.filter(function (x) { return W.datumVan(b.week, x + '-diner') >= b.vandaag; }).map(function (x) { return [x, x]; }), dag, op, 'dag');
  }
  /** Wat ligt er aan het eind van die dag? */
  function koelkastzin(u, b, dag) {
    const d = W.datumVan(b.week, dag + '-diner');
    const l = uitleg.koelkast(u, d, b.ctx);
    return l.length ? 'Aan het eind van ' + datum.dagnaam(d).toLowerCase() + ': ' + l.map(function (x) { return alsTekst(x.aantal, x.eenheid) + ' ' + x.naam.toLowerCase(); }).join(', ') + '.' : 'Dan is al het verse eten op.';
  }
  function eersteDag(b) { return W.DAGEN.find(function (d) { return W.datumVan(b.week, d + '-diner') >= b.vandaag; }) || 'zo'; }

  function plan(app) {
    let dag = null;
    levend(function (w) {
      const b = app.voorstel.basis();
      const u = b.uitkomst;
      if (!dag) dag = eersteDag(b);
      const alle = regels(b.ctx, u);
      const n = function (x, e) { return x ? alsTekst(x, e) : '–'; };
      return { titel: 'Je voorraad en je plan', delen: [
        el('p', { class: 'klein' }, 'Alleen kopen, koken en tellen veranderen wat er echt ligt. Plannen niet.'),
        alle.length ? el('div', { class: 'tabelvak' }, el('table', { class: 'eten-tabel plantabel', role: 'table' }, el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, el('th', { scope: 'col', role: 'columnheader' }, 'Product'), ['In huis', 'Gereserveerd', 'Nog te koop', 'Verwacht over'].map(function (t) { return el('th', { scope: 'col', role: 'columnheader' }, t); }))),
          el('tbody', { role: 'rowgroup' }, alle.map(function (r) {
            return el('tr', { 'data-product': r.id, role: 'row' }, el('th', { scope: 'row', role: 'rowheader' }, r.naam, r.opzij ? el('small', null, alsTekst(r.opzij, r.eenheid) + ' opzijgezet') : null, r.onzeker ? el('small', null, 'geschat') : null),
              r.basis && !r.huis ? el('td', { colspan: '4', role: 'cell' }, 'Altijd in huis') : [n(r.huis, r.eenheid), n(r.plan, r.eenheid), n(r.koop, r.eenheid), n(r.over, r.eenheid)].map(function (t) { return el('td', { role: 'cell' }, t); }));
          })))) : el('p', null, 'Er staat nog niets in je voorraad of op je plan.'),
        el('section', null, el('h3', null, 'Zo loopt je koelkast leeg'), dagkiezer(b, dag, function (x) { dag = x; w.teken(); }), el('p', { id: 'koelkast-dag' }, koelkastzin(u, b, dag))),
        el('div', { class: 'knoppen' }, knop('Wat maak ik van de restjes?', '', function () { w.sluit(); restjes(app); }, { 'data-focus': 'restjes' }))] };
    }, { klasse: 'breed' });
  }

  function restjes(app) {
    const b = app.voorstel.basis();
    const leeg = { week: b.week, eters: b.ctx.profiel.eters, kookzin: null, momenten: {} };
    const alle = restgerecht.ideeen(b.plan || leeg, b.ctx, b.uitkomst);
    const volgende = datum.verschuif(b.week, 7);
    levend(function (w) {
      return { titel: 'Na deze week over', delen: [
        el('p', null, 'Dit bederft het eerst. Bij elk product staat één gerecht voor volgende week.'),
        alle.length ? el('ul', { class: 'restjes' }, alle.map(function (r) {
          const i = r.idee;
          return el('li', { 'data-rest': r.ingredientId }, i ? FE.schermen.plaatjes.gerecht(i.r.beeld, i.r) : FE.schermen.plaatjes.gerecht({ vorm: 'leeg' }), el('div', null,
            el('strong', null, alsTekst(r.aantal, r.eenheid) + ' ' + r.naam.toLowerCase()),
            el('p', null, r.gebruikVoor ? 'Te gebruiken t/m ' + datum.lang(r.gebruikVoor) + '.' : 'Geen datum bekend. Kijk zelf op de verpakking.'),
            i ? el('p', null, i.r.naam + ' voor ' + i.porties + (i.porties === 1 ? ' persoon' : ' personen') + '. ' + (i.extra.length ? 'Nog nodig: ' + i.extra.map(function (x) { return alsTekst(x.aantal, x.eenheid) + ' ' + x.naam.toLowerCase(); }).join(', ') + '. ' + (i.cent == null ? 'Niet van alles is de prijs bekend.' : 'Dat kost ' + geld.alsEuro(i.cent) + ' aan hele verpakkingen.') : 'De rest heb je dan al in huis.'))
              : el('p', null, r.kort ? 'Eet of vries dit nog deze week in.' : 'Hier past nu geen gerecht bij. Eet het zelf op of vries het in.')));
        })) : el('p', { class: 'kader' }, 'Er blijft niets over dat snel bederft.'),
        el('p', { class: 'klein' }, 'Wat er echt ligt, gaat vanzelf mee naar volgende week. Kijk voor je iets eet altijd zelf of het nog goed is.'),
        el('div', { class: 'knoppen' }, knop('Plan volgende week', 'hoofd', function () { w.sluit(); app.kiesScherm('menu'); app.kiesWeek(volgende); }), knop('Sluiten', '', function () { w.sluit(); }))] };
    }, { klasse: 'breed' });
  }

  FE.schermen.overzicht = { plan, restjes, regels, koelkastzin, dagkiezer, eersteDag };
})(FE);
