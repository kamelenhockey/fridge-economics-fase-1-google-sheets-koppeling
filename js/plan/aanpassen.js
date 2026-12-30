/*
  Lukt het niet binnen je budget of je eisen? Dan rekenen we een paar concrete aanpassingen echt door.
  Er verandert niets: de gebruiker kiest zelf.
*/
(function (FE) {
  'use strict';

  const { week, zoeken, rangschik, wensen } = FE.plan;
  const { geld } = FE.kern;
  const ALLEEN_PRIJS = wensen.PROFIELEN[5].standen;

  function reken(plan, ctx, kaarten) {
    const eten = ctx.andere.concat(week.eetmomenten(plan, ctx.zoek).eetmomenten).filter(function (m) { return m.datum >= ctx.vandaag; });
    const u = FE.reken.bereken({ ingredienten: Array.from(ctx.ingredienten.values()), eetmomenten: eten, partijen: ctx.partijen, levering: ctx.levering, keuze: kaarten ? { datum: ctx.keuze.datum, kaarten: kaarten } : ctx.keuze });
    return u.manden.vrij && u.manden.vrij.volledig ? u.manden.vrij.cent : null;
  }
  function* goedkoopste(plan, ctx) {
    const z = zoeken.maak(plan, ctx);
    yield* z.zoek({ standen: ALLEEN_PRIJS, budget: null });
    return rangschik.goedkoopste(z.kandidaten());
  }

  /**
   * beste: het voordeligste complete weekmenu dat we vonden, met zijn bedrag.
   * → [{ code, tekst, cent, past }] past: valt dan binnen je budget
   */
  function* bijTeDuur(plan, ctx, beste, cent) {
    const uit = [];
    const zeg = function (code, tekst, bedrag) {
      if (bedrag == null || (code !== 'budget' && bedrag >= cent)) return;
      uit.push({ code: code, tekst: tekst, cent: bedrag, past: bedrag <= ctx.budget || code === 'budget' });
    };
    zeg('budget', 'Verhoog je weekbudget naar ' + geld.alsEuro(cent) + '.', cent);
    yield;
    let laagst = null;
    for (const m of week.lijst(beste)) {
      if (m.wat !== 'maken' || !m.recept || m.datum < ctx.vandaag || m.resten.length) continue;
      const c = reken(week.zet(beste, m.id, { wat: 'elders' }), ctx);
      if (c != null && (!laagst || c < laagst.cent)) laagst = { id: m.id, cent: c };
      yield;
    }
    if (laagst) zeg('elders', 'Eet ' + week.naamVan(laagst.id) + ' ergens anders. Dan kost de week ' + geld.alsEuro(laagst.cent) + '.', laagst.cent);
    const vaste = week.lijst(plan).filter(function (m) { return m.vast && m.wat === 'maken' && m.datum >= ctx.vandaag; });
    if (vaste.length) {
      const los = vaste.reduce(function (p, m) { return week.zet(p, m.id, { vast: false }); }, plan);
      const g = yield* goedkoopste(los, ctx);
      if (g) zeg('vast', (vaste.length === 1 ? 'Maak ' + week.naamVan(vaste[0].id) + ' los' : 'Maak je ' + vaste.length + ' vaste gerechten los') + '. Dan kan het voor ' + geld.alsEuro(g.cent) + '.', g.cent);
    }
    if (Object.keys(ctx.profiel.variatie || {}).some(function (s) { const v = ctx.profiel.variatie[s] || {}; return v.maxKeer || v.minUniek; })) {
      const g = yield* goedkoopste(plan, Object.assign({}, ctx, { profiel: Object.assign({}, ctx.profiel, { variatie: {} }) }));
      if (g) zeg('variatie', 'Laat meer herhaling toe. Dan kan het voor ' + geld.alsEuro(g.cent) + '.', g.cent);
    }
    const { KAARTEN } = FE.reken.structuur;
    for (const k of Object.keys(KAARTEN)) {
      if (ctx.keuze.kaarten[k]) continue;
      const kaarten = Object.assign({}, ctx.keuze.kaarten);
      kaarten[k] = true;
      zeg('kaart', 'Met een ' + KAARTEN[k].naam + ' kost dit menu ' + geld.alsEuro(reken(beste, ctx, kaarten)) + '.', reken(beste, ctx, kaarten));
      yield;
    }
    return uit.sort(function (a, b) { return (a.code === 'budget' ? 1 : 0) - (b.code === 'budget' ? 1 : 0) || a.cent - b.cent; });
  }

  /** Geen enkele combinatie mogelijk. Per soort maaltijd uitleggen waarom, als de afwisseling de reden is. */
  function afwisselingKlem(plan, ctx, zoek) {
    const uit = [];
    week.SOORTEN.forEach(function (s) {
      const eis = week.variatie(ctx.profiel, s);
      const plekken = zoek.open.map(function (m, i) { return { m: m, o: zoek.opties[i] }; }).filter(function (x) { return x.m.soort === s; });
      if (!plekken.length) return;
      const families = new Set();
      plekken.forEach(function (x) { x.o.forEach(function (o) { if (o.familie) families.add(o.familie); }); });
      const naam = week.SOORTNAAM[s].toLowerCase();
      if (eis.maxKeer && families.size * eis.maxKeer < plekken.length) uit.push({ soort: s, tekst: 'Voor ' + naam + ' passen ' + families.size + ' verschillende gerechten bij je eisen. Voor ' + plekken.length + ' keer zonder meer dan ' + eis.maxKeer + ' keer hetzelfde heb je er meer nodig.' });
      if (eis.minUniek && families.size < Math.min(eis.minUniek, plekken.length)) uit.push({ soort: s, tekst: 'Voor ' + naam + ' passen ' + families.size + ' verschillende gerechten bij je eisen, en jij wilt er minstens ' + Math.min(eis.minUniek, plekken.length) + '.' });
    });
    return uit;
  }

  FE.plan.aanpassen = { bijTeDuur, afwisselingKlem, goedkoopste, reken };
})(FE);
