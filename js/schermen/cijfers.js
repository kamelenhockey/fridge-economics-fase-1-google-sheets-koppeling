/* Uitleg bij je weekmenu: waar het geld heen gaat en waarom dit menu bij je past. */
(function (FE) {
  'use strict';

  const { geld } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { levend } = FE.schermen.velden;
  const { week: W, uitleg, kosten: K } = FE.plan;
  const hoofd = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  /** Het kassabedrag verdeeld over de maaltijden. Alleen wat je gebruikt telt bij de maaltijd, de rest staat apart. */
  function kosten(app) {
    levend(function () {
      const b = app.voorstel.basis();
      const mand = b.uitkomst.manden.vrij;
      if (!b.plan || !mand) return { titel: 'Waar gaat het geld heen?', delen: el('p', null, 'Er is nog geen bon.') };
      const d = K.verdeel(b.uitkomst, mand);
      const alle = W.lijst(b.plan);
      const kopen = mand.regels.reduce(function (n, r) { return n + r.cent; }, 0);
      let buiten = 0;
      const eigen = new Set(alle.map(function (m) { return W.planId(b.week, m.id); }));
      d.perMoment.forEach(function (x, id) { if (!eigen.has(id)) buiten += x.cent; });
      const rijen = W.SOORTEN.map(function (s) {
        const ms = alle.filter(function (m) { return m.soort === s && d.perMoment.has(W.planId(b.week, m.id)); }).map(function (m) { return { m: m, cent: d.perMoment.get(W.planId(b.week, m.id)).cent }; });
        const som = ms.reduce(function (n, x) { return n + x.cent; }, 0);
        const richt = b.ctx.profiel.richtbedragen[s];
        return ms.length ? el('section', { 'data-kosten': s }, el('p', { class: 'bon-rij subtotaal' }, el('span', null, W.SOORTNAAM[s]), el('span', null, geld.alsEuro(som))),
          richt != null ? el('p', { class: som > richt ? 'fout' : 'klein' }, som > richt ? geld.alsEuro(som - richt) + ' boven je richtbedrag van ' + geld.alsEuro(richt) + '.' : 'Binnen je richtbedrag van ' + geld.alsEuro(richt) + '.') : null,
          ms.map(function (x) { return el('p', { class: 'bon-rij' }, el('span', null, hoofd(W.naamVan(x.m.id)) + ', ' + x.m.recept.naam.toLowerCase()), el('span', null, geld.alsEuro(x.cent))); })) : null;
      });
      return { titel: 'Waar gaat het geld heen?', delen: [
        el('p', { class: 'klein' }, 'Een maaltijd betaalt alleen het deel van de verpakking dat je ervoor gebruikt. Wat je uit je voorraad pakt, kost deze week niets.'), rijen,
        buiten ? el('p', { class: 'bon-rij subtotaal' }, el('span', null, 'Andere eetmomenten'), el('span', null, geld.alsEuro(buiten))) : null,
        el('p', { class: 'bon-rij subtotaal' }, el('span', null, 'Blijft over in verpakkingen'), el('span', { id: 'kosten-rest' }, geld.alsEuro(d.restCent))),
        el('p', { class: 'bon-totaal' }, el('span', null, mand.volledig ? 'Kassabedrag' : 'Tot nu toe bekend'), el('strong', null, geld.alsEuro(kopen))),
        voeding(b)] };
    }, { klasse: 'breed' });
  }

  function voeding(b) {
    const gem = function (l) { return l.length ? Math.round(l.reduce(function (n, x) { return n + x; }, 0) / l.length) : null; };
    const rijen = W.SOORTEN.filter(function (s) { return b.cijfers.perSoort[s].eetmomenten; }).map(function (s) {
      const p = b.cijfers.perSoort[s];
      const t = function (x, e) { return x == null ? 'onbekend' : x + e; };
      return el('tr', null, el('th', { scope: 'row' }, W.SOORTNAAM[s], el('small', null, p.kcal.length + ' van ' + p.eetmomenten + ' meegerekend')), el('td', null, t(gem(p.kcal), ' kcal')), el('td', null, t(gem(p.eiwit), ' g')), el('td', null, t(gem(p.groente), ' g')));
    });
    return rijen.length ? el('section', null, el('h3', null, 'Gemiddeld per portie, geschat'), el('table', { class: 'eten-tabel' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Maaltijd'), el('th', { scope: 'col' }, 'Energie'), el('th', { scope: 'col' }, 'Eiwit'), el('th', { scope: 'col' }, 'Groente'))), el('tbody', null, rijen))) : null;
  }

  /** De belangrijkste afwegingen tegenover het goedkoopste menu dat we vonden. */
  function waarom(app) {
    const v = app.voorstel;
    let uit; // undefined: nog aan het rekenen
    const w = levend(function () {
      const b = v.basis();
      const titel = 'Waarom deze week?';
      if (uit === undefined || !b.plan) return { titel: titel, delen: el('p', { class: 'zoekt', role: 'status' }, 'We vergelijken je week met goedkopere menu’s…') };
      if (!uit || !b.cijfers.volledig) return { titel: titel, delen: el('p', null, 'Nog niet alle prijzen zijn bekend. Daarom kunnen we je week niet eerlijk vergelijken.') };
      const extra = b.cijfers.cent - uit.cijfers.cent;
      if (extra <= 0) return { titel: titel, delen: [el('p', { class: 'kernzin' }, 'Dit is de goedkoopste week die we vonden: ' + geld.alsEuro(b.cijfers.cent) + '.'), smaak(b)] };
      const redenen = uitleg.waaromWeek(b.cijfers, uit.cijfers, b.standen);
      return { titel: titel, delen: [
        el('p', { class: 'kernzin' }, 'Het goedkoopste menu dat we vonden kost ' + geld.alsEuro(uit.cijfers.cent) + '. Jij betaalt ' + geld.alsEuro(extra) + ' meer' + (redenen.length ? ', en krijgt daarvoor:' : '. Op kookwerk, afwas, groente en variatie levert dat niets extra op.')),
        redenen.length ? el('ul', { class: 'punten' }, redenen.map(function (r) { return el('li', null, r.tekst); })) : null, smaak(b),
        el('div', { class: 'knoppen' }, knop('Bekijk de goedkoopste week', '', function () { w.sluit(); v.goedkoopste(); }), knop('Pas mijn prioriteiten aan', '', function () { w.sluit(); document.querySelector('.prioriteiten-knop').click(); }))] };
    });
    function smaak(b) {
      const n = Object.keys(b.cijfers.perMoment).filter(function (id) { return uitleg.smaakredenen(b.cijfers.perMoment[id].r, b.ctx).length; }).length;
      return n ? el('p', null, n + (n === 1 ? ' maaltijd past' : ' maaltijden passen') + ' bij wat jij lekker vindt.') : null;
    }
    v.maatstaf(function (m) { uit = m; w.teken(); });
  }

  FE.schermen.cijfers = { kosten, waarom };
})(FE);
