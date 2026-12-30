/* De afdruk: je boodschappen per winkel en een kort weekmenu, zonder knoppen. Via het printvenster kun je er ook een pdf van maken. */
(function (FE) {
  'use strict';

  const { geld, datum, soorten } = FE.kern;
  const { el } = FE.schermen.dom;
  const { week: W } = FE.plan;
  const { weekmenu, overdracht, administratie } = FE.gegevens;
  const { WINKELNAAM } = soorten;

  function blokje(aan) { return el('span', { class: 'druk-vak' + (aan ? ' aan' : ''), 'aria-hidden': 'true' }); }

  function maak(app) {
    const stand = app.blad().stand;
    const week = app.maandag;
    const l = weekmenu.winkellijsten(stand, week);
    const al = administratie.gekochteLosse(stand, week);
    const eigen = FE.kern.samenvoegen.week(stand, week).regels.filter(function (r) { return !al.has(r.recordId); });
    const p = FE.schermen.lijst.prijzen(app);
    const los = function (r) { const v = r.velden; return el('tr', null, el('td', null, blokje(v.afgevinkt)), el('td', null, overdracht.regel({ naam: v.naam, inhoud: v.hoeveelheid || null, aantal: 1, los: true })), el('td', null, '')); };
    const delen = [el('h1', null, 'Boodschappen week ' + datum.weeknummer(week).week), el('p', null, datum.periode(week) + (app.demoOpen ? '. Voorbeeld met verzonnen prijzen.' : ''))];
    let som = 0;
    overdracht.WINKELS.forEach(function (w) {
      const zelf = eigen.filter(function (r) { return r.velden.winkel === w; });
      if (!l[w].length && !zelf.length) return;
      const sub = l[w].reduce(function (n, r) { return n + r.cent; }, 0);
      som += sub;
      delen.push(el('section', { 'data-druk': w }, el('h2', null, WINKELNAAM[w]), el('table', { class: 'druk-lijst' }, el('tbody', null, l[w].map(function (r) {
        const actie = FE.schermen.lijst.actietekst(r, p.actie.get(r.productId), true);
        return el('tr', { 'data-cent': String(r.cent) }, el('td', null, blokje(r.gepakt >= r.aantal)), el('td', null, overdracht.regel(r), actie ? el('small', null, actie) : null), el('td', { class: 'getal' }, r.cent ? geld.alsEuro(r.cent) : 'gratis'));
      }), zelf.map(los)),
      l[w].length ? el('tfoot', null, el('tr', null, el('td', { colspan: '2' }, 'Samen bij ' + WINKELNAAM[w]), el('td', { class: 'getal' }, geld.alsEuro(sub)))) : null)));
    });
    const geen = eigen.filter(function (r) { return !WINKELNAAM[r.velden.winkel]; });
    if (geen.length) delen.push(el('section', null, el('h2', null, 'Nog geen winkel gekozen'), el('table', { class: 'druk-lijst' }, el('tbody', null, geen.map(los)))));
    if (l.bon && (l.ah.length || l.jumbo.length)) delen.push(el('p', { class: 'druk-totaal' }, l.bon.volledig ? 'Totaal ' + geld.alsEuro(som) : 'Nog niet compleet: van ' + l.bon.ontbreekt.length + (l.bon.ontbreekt.length === 1 ? ' product' : ' producten') + ' ontbreekt een prijs.'));
    const plan = weekmenu.lees(stand, week);
    if (plan) delen.push(menu(plan, weekmenu.zoeker(stand)));
    return el('div', { class: 'druk' }, delen);
  }

  /** Drie kolommen. Kook je voor later mee, dan staat dat erbij. */
  function menu(plan, zoek) {
    const alle = W.lijst(plan);
    const cel = function (id) {
      const m = alle.find(function (x) { return x.id === id; });
      if (m.wat === 'over') return '';
      if (m.wat === 'elders') return 'Elders';
      const bron = m.wat === 'rest' && m.van ? W.moment(plan, m.van) : m;
      const r = bron.recept && zoek(bron.recept.id, bron.recept.versie, bron.recept.variant);
      const naam = r ? r.naam : bron.recept ? bron.recept.naam : 'Nog kiezen';
      if (m.wat === 'rest') return 'Restje ' + naam.toLowerCase();
      const n = W.porties(plan, id);
      return [naam, m.resten.length || m.extra ? el('small', null, 'Kook ' + n + ' porties' + (m.resten.length ? ', ook voor ' + m.resten.map(W.naamVan).join(' en ') : '')) : null, m.vooraf ? el('small', null, 'Maak dit de avond ervoor') : null];
    };
    return el('section', { class: 'druk-menu' }, el('h2', null, 'Weekmenu'), el('table', null, el('thead', null, el('tr', null, ['', 'Ontbijt', 'Lunch', 'Avondeten'].map(function (t) { return el('th', { scope: 'col' }, t); }))),
      el('tbody', null, W.DAGEN.map(function (d, i) { return el('tr', null, el('th', { scope: 'row' }, datum.dagnaam(datum.verschuif(plan.week, i))), W.SOORTEN.map(function (s) { return el('td', null, cel(d + '-' + s)); })); }))));
  }

  function vul(app) { const vak = document.getElementById('afdruk'); vak.replaceChildren(maak(app)); vak.hidden = false; }
  function leeg() { const vak = document.getElementById('afdruk'); vak.replaceChildren(); vak.hidden = true; }
  function druk(app) { vul(app); window.print(); }

  /** Ook Ctrl+P en Deel, Druk af op de telefoon geven deze nette versie. */
  function luister(app) {
    window.addEventListener('beforeprint', function () { if (app.maandag) vul(app); });
    window.addEventListener('afterprint', leeg);
  }

  FE.schermen.afdruk = { maak, druk, luister };
})(FE);
