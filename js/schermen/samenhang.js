/*
  Wat hoort bij elkaar? Kies je een product, dan lichten de maaltijden en de bonregels op die het gebruiken,
  met een balk die laat zien hoe de hoeveelheid zich verdeelt. Ga je verder, dan is het weer weg. Bewaart niets.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const { el } = FE.schermen.dom;
  const { vorm } = FE.schermen.plaatjes;
  const { alsTekst, rond } = FE.reken.eenheden;
  const W = FE.plan.week;
  const SOORT = { ontbijt: 'ontbijt', lunch: 'lunch', diner: 'avondeten' };
  const WAAR = { koelkast: 'uit je koelkast', vriezer: 'uit je vriezer', voorraadkast: 'uit je kast' };

  /**
   * Waar blijft dit product de rest van deze week? T is de tijdlijn.
   * → { kast, koop, delen: [{ id, naam, datum, stap, plek, aantal }], gebruikt, over, tekort, onbekend }
   */
  function verdeling(T, b, ingredientId) {
    const nu = T.rekening(ingredientId);
    const per = new Map();
    let koop = 0;
    T.verwacht.forEach(function (e) {
      e.erbij.forEach(function (x) { if (x.ingredientId === ingredientId) koop = rond(koop + x.aantal); });
      e.eraf.forEach(function (x) {
        if (x.ingredientId !== ingredientId) return;
        if (!per.has(e.id)) per.set(e.id, { id: e.id, naam: e.naam, datum: e.datum, stap: e.stap, plek: e.plek || null, aantal: 0 });
        per.get(e.id).aantal = rond(per.get(e.id).aantal + x.aantal);
      });
    });
    // Zout, olie en andere dingen die je altijd in huis hebt: die gaan nergens van af, maar je gebruikt ze wel.
    const basis = b.ctx.partijen.some(function (p) { return p.basis && p.ingredientId === ingredientId; });
    if (basis) {
      b.uitkomst.behoefte.filter(function (r) { return r.ingredientId === ingredientId; }).forEach(function (r) {
        const e = T.verwacht.find(function (x) { return x.id === 'plan:' + r.eetmomentId; });
        if (e && !per.has(e.id)) per.set(e.id, { id: e.id, naam: e.naam, datum: e.datum, stap: e.stap, plek: e.plek || null, aantal: r.nodig });
      });
    }
    const delen = Array.from(per.values());
    const gebruikt = delen.reduce(function (n, d) { return rond(n + d.aantal); }, 0);
    const er = rond(nu.eind + koop);
    return { kast: nu.eind, koop: koop, delen: delen, gebruikt: gebruikt, over: Math.max(0, rond(er - gebruikt)), tekort: basis ? 0 : Math.max(0, rond(gebruikt - er)), onbekend: nu.onbekend, basis: basis };
  }

  /** "200 g uit je kast + 500 g gekocht → 300 g gebruikt + 400 g over" */
  function zin(v, eenheid, plaats) {
    const t = function (n) { return alsTekst(n, eenheid); };
    const in_ = [v.kast ? t(v.kast) + ' ' + (WAAR[plaats] || 'in huis') : null, v.koop ? t(v.koop) + ' gekocht' : null].filter(Boolean);
    const uit = [v.gebruikt ? t(v.gebruikt) + ' gebruikt' : null, v.over ? t(v.over) + ' over' : null, v.tekort ? t(v.tekort) + ' te weinig' : null].filter(Boolean);
    if (!v.gebruikt) return v.kast || v.koop ? t(rond(v.kast + v.koop)) + ', deze week nergens voor nodig' : '';
    return in_.join(' + ') + ' → ' + (v.over || v.tekort ? uit.join(' + ') : 'precies op');
  }

  /** De balk die zich opsplitst: boven wat er is, onder waar het heen gaat. Elk stuk is zo breed als de hoeveelheid. */
  function balk(v) {
    const som = Math.max(rond(v.kast + v.koop), v.gebruikt);
    if (!som || !v.gebruikt || v.basis) return null;
    const B = 320;
    const GAT = 5;
    const stukken = v.delen.map(function (d) { return { n: d.aantal, klas: 'deel' }; }).concat(v.over ? [{ n: v.over, klas: 'over' }] : []);
    const ruim = B - GAT * (stukken.length - 1);
    const svg = vorm('svg', { viewBox: '0 0 ' + B + ' 44', class: 'verdeelbalk', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    const kast = Math.min(v.kast, som) / som * B;
    const koop = Math.min(v.koop, som - Math.min(v.kast, som)) / som * B;
    if (v.tekort) svg.append(vorm('rect', { x: kast + koop, y: 0.5, width: B - kast - koop, height: 9, class: 'tekort' }));
    if (kast) svg.append(vorm('rect', { x: 0, y: 0, width: kast, height: 10, class: 'kast' }));
    if (koop) svg.append(vorm('rect', { x: kast, y: 0, width: koop, height: 10, class: 'koop' }));
    let boven = 0;
    let onder = 0;
    stukken.forEach(function (s) {
      const b = s.n / som * B;
      const o = s.n / som * ruim;
      svg.append(vorm('path', { d: 'M' + boven + ' 10C' + boven + ' 22 ' + onder + ' 20 ' + onder + ' 32H' + (onder + o) + 'C' + (onder + o) + ' 20 ' + (boven + b) + ' 22 ' + (boven + b) + ' 10z', class: 'stroom ' + s.klas }),
        vorm('rect', { x: onder, y: 32, width: Math.max(1, o), height: 11, class: 'stuk ' + s.klas }));
      boven += b;
      onder += o + GAT;
    });
    return svg;
  }

  /** "ma ontbijt". Maak je het de avond ervoor, dan telt de dag waarop je het eet. */
  function wanneer(d) { return (d.plek ? d.plek.split('-')[0] : datum.dagnaam(d.datum).slice(0, 2).toLowerCase()) + ' ' + (d.plek ? SOORT[W.soortVan(d.plek)] : d.stap === 'laat' ? 'avond' : SOORT[d.stap] || ''); }

  function maak(app) {
    let gekozen = null;
    let eenheid = 'g';
    let per = new Map();

    /** Zet de merktekens op alles wat nu op het scherm staat. Ook na opnieuw tekenen. */
    function merk() {
      document.querySelectorAll('[data-deel]').forEach(function (x) { x.removeAttribute('data-deel'); });
      document.querySelectorAll('.hoort').forEach(function (x) { x.classList.remove('hoort'); });
      document.body.classList.toggle('met-keuze', !!gekozen && per.size > 0);
      if (app.koelkast) app.koelkast.merk();
      if (!gekozen) return;
      const dagen = new Map();
      per.forEach(function (n, plek) { const d = plek.split('-')[0]; dagen.set(d, rond((dagen.get(d) || 0) + n)); });
      dagen.forEach(function (n, d) { document.querySelectorAll('[data-dagkeuze="' + d + '"]').forEach(function (x) { x.classList.add('hoort'); x.dataset.deel = alsTekst(n, eenheid); }); });
      per.forEach(function (n, plek) { document.querySelectorAll('[data-moment="' + plek + '"]').forEach(function (x) { x.classList.add('hoort'); x.dataset.deel = alsTekst(n, eenheid); }); });
      document.querySelectorAll('[data-bonproduct]').forEach(function (x) { x.classList.toggle('hoort', x.dataset.bonproduct === gekozen); });
    }
    return {
      gekozen: function () { return gekozen; },
      merk: merk,
      kies: function (ingredientId, v, e) {
        gekozen = ingredientId;
        eenheid = e;
        per = new Map();
        (v ? v.delen : []).forEach(function (d) { if (d.plek) per.set(d.plek, rond((per.get(d.plek) || 0) + d.aantal)); });
        merk();
      },
      wis: function () { if (!gekozen) return; gekozen = null; per = new Map(); merk(); }
    };
  }

  /** De maaltijden onder elkaar, met hun hoeveelheid. klik(plek) opent de maaltijd. */
  function lijst(v, e, klik) {
    return el('ul', { class: 'verdeellijst' }, v.delen.map(function (d) {
      const inhoud = [el('span', { class: 'verdeel-dag' }, wanneer(d)), el('span', { class: 'verdeel-naam' }, d.naam), el('span', { class: 'getal' }, alsTekst(d.aantal, e))];
      return el('li', null, d.plek ? el('button', { type: 'button', 'data-focus': 'deel-' + d.id, onclick: function () { klik(d.plek); } }, inhoud) : el('span', null, inhoud));
    }), v.over && v.delen.length ? el('li', { class: 'over' }, el('span', null, el('span', { class: 'verdeel-dag' }, 'over'), el('span', { class: 'verdeel-naam' }, 'Blijft over na deze week'), el('span', { class: 'getal' }, alsTekst(v.over, e)))) : null);
  }

  FE.schermen.samenhang = { maak, verdeling, zin, balk, lijst, wanneer };
})(FE);
