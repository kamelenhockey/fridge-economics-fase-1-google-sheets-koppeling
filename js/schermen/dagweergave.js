/* Eén dag tegelijk: een strook met zeven dagen en daaronder ontbijt, lunch en avondeten, met de bereiding op dezelfde plek. */
(function (FE) {
  'use strict';

  const { datum, soorten } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { vorm } = FE.schermen.plaatjes;
  const { week: W, recept, uitleg } = FE.plan;
  const plaatjes = FE.schermen.plaatjes;
  const open = new Set(); // welke bereiding of uitleg heb je opengeklapt? Die blijft open als het scherm opnieuw tekent.

  function slot(vast) {
    const s = vorm('svg', { viewBox: '0 0 20 20', class: 'slotje', 'aria-hidden': 'true', focusable: 'false' });
    s.append(vorm('path', { d: vast ? 'M6 9V6.500a4 4 0 0 1 8 0V9' : 'M6 9V6.500a4 4 0 0 1 7.700-1.500', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }), vorm('rect', { x: 4, y: 9, width: 12, height: 8.500, rx: 2, fill: vast ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': 1.800 }));
    return s;
  }

  /**
   * De strook met dagen. o: { dag, kies(dag), doel(dag, e): mag je hier iets neerleggen?, drop(dag, e) }
   * Onder elke dag staat klein het avondeten, zodat je in één blik de week ziet.
   */
  function strook(b, plan, o) {
    const alle = W.lijst(plan);
    return el('div', { class: 'dagstrook', role: 'group', 'aria-label': 'Kies een dag' }, W.DAGEN.map(function (d, i) {
      const dag = datum.verschuif(plan.week, i);
      const eigen = alle.filter(function (m) { return W.dagVan(m.id) === i && m.wat !== 'over'; });
      const m = eigen.find(function (x) { return x.soort === 'diner'; }) || eigen[0];
      const bron = m && m.wat === 'rest' && m.van ? W.moment(plan, m.van) : m;
      const r = bron && bron.recept && m.wat !== 'elders' ? b.ctx.zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      return el('button', { type: 'button', 'data-dagkeuze': d, 'data-focus': 'dag-' + d, 'aria-pressed': String(o.dag === d), class: (dag === b.vandaag ? 'vandaag' : '') + (dag < b.vandaag ? ' geweest' : '') + ((o.anders || []).some(function (w) { return W.dagVan(w.id) === i; }) ? ' anders' : ''),
        'aria-label': datum.lang(dag) + (dag === b.vandaag ? ', vandaag' : '') + (r ? ', ' + r.naam.toLowerCase() : eigen.length ? '' : ', niets gepland'), onclick: function () { o.kies(d); },
        ondragover: function (e) { if (o.doel(d)) { e.preventDefault(); e.currentTarget.classList.add('doel'); } }, ondragleave: function (e) { e.currentTarget.classList.remove('doel'); }, ondrop: function (e) { e.currentTarget.classList.remove('doel'); if (o.doel(d)) { e.preventDefault(); o.drop(d); } } },
      el('span', null, d), el('b', null, String(Number(dag.slice(8)))), plaatjes.gerecht(r ? r.beeld : m && m.wat === 'elders' ? { vorm: 'elders' } : { vorm: 'leeg' }, r));
    }));
  }

  /** Alles wat je bij één maaltijd kunt doen zonder de week kwijt te raken. o: { app, vast(aan), wissel() } */
  function bij(b, plan, m, r, o) {
    if (!r || m.wat !== 'maken') return null;
    const s = 'bereid-' + m.id;
    const w = 'waarom-' + m.id;
    const klap = function (id) { return function (e) { if (e.target.open) open.add(id); else open.delete(id); }; };
    const klaar = !!m.klaar;
    const kan = !klaar && m.datum >= b.vandaag && !o.alleenKijken;
    const redenen = FE.schermen.maaltijd.redenen(b, r, true).slice(0, 3);
    return el('div', { class: 'maal-bij' },
      kan ? el('div', { class: 'maal-knoppen' },
        b.week <= b.vandaag ? FE.schermen.kookstand.startknop(o.app, { week: b.week, plek: m.id, recept: m.recept, porties: W.porties(plan, m.id) }, 'klein-knop', 'koken-' + m.id) : null,
        el('button', { type: 'button', class: 'knop klein-knop vastknop', 'aria-pressed': String(!!m.vast), 'data-focus': 'vast-' + m.id, 'aria-label': (m.vast ? 'Maak los: ' : 'Zet vast: ') + r.naam.toLowerCase(), title: m.vast ? 'Staat vast, tik om los te maken' : 'Zet vast', onclick: function () { o.vast(!m.vast); } }, slot(m.vast)),
        knop('Wissel', 'klein-knop', o.wissel, { 'data-focus': 'wissel-' + m.id, 'aria-label': 'Wissel ' + r.naam.toLowerCase() })) : null,
      klaar && !o.alleenKijken ? FE.schermen.beoordeling.knopje(o.app, soorten.bereidingId(b.week, m.id), r.naam) : null,
      r.stappen.length ? el('details', { open: open.has(s), ontoggle: klap(s) }, el('summary', { 'data-focus': s }, 'Bereiding'), bereiding(b, plan, m, r)) : null,
      redenen.length ? el('details', { open: open.has(w), ontoggle: klap(w) }, el('summary', { 'data-focus': w }, 'Waarom dit?'), el('ul', { class: 'punten' }, redenen.map(function (x) { return el('li', null, x.charAt(0).toUpperCase() + x.slice(1) + '.'); }))) : null);
  }

  /** Wat je nodig hebt en hoe je het maakt, voor het aantal porties van deze maaltijd. */
  function bereiding(b, plan, m, r) {
    const n = W.porties(plan, m.id);
    return el('div', { class: 'bereiding' },
      el('p', null, el('strong', null, 'Voor ' + n + (n === 1 ? ' portie: ' : ' porties: ')), recept.hoeveelheden(r, n).map(function (x) { return recept.inWoorden(b.ctx.ingredienten.get(x.ingredientId), x.hoeveelheid); }).join(', ') + '.'),
      el('ol', null, recept.stappen(r, n, function (i, h) { return recept.inWoorden(b.ctx.ingredienten.get(i), h); }).map(function (x) { return el('li', null, x); })));
  }

  /** "5 diners · 8 porties · meestal snel" */
  function samenvatting(plan, cijfers) {
    const l = W.lijst(plan);
    const diners = l.filter(function (m) { return m.soort === 'diner' && (m.wat === 'maken' || m.wat === 'rest'); }).length;
    const t = W.telling(plan);
    const per = t.koken && cijfers && cijfers.actief ? cijfers.actief / t.koken : null;
    return [diners ? diners + (diners === 1 ? ' diner' : ' diners') : t.eetmomenten + (t.eetmomenten === 1 ? ' maaltijd' : ' maaltijden'), t.porties + (t.porties === 1 ? ' portie' : ' porties'),
      per == null ? null : per <= 15 ? 'meestal snel' : per <= 25 ? 'gewoon koken' : 'neemt de tijd'].filter(Boolean).join(' · ');
  }

  FE.schermen.dagweergave = { strook, bij, bereiding, samenvatting, slot };
})(FE);
