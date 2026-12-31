/* Wat kan ik vanavond al maken? Alleen wat nog vrij is telt: wat je voor andere maaltijden nodig hebt, blijft liggen. */
(function (FE) {
  'use strict';

  const { week, recept, meten, zoeken } = FE.plan;

  /**
   * plan: het weekmenu van deze week (of een leeg plan), zonder dat vanavond meetelt.
   * → { id, gerechten: [{ r, b, mist: [{ ingredientId, aantal, eenheid }], extraCent | null, smaak }] } met wat je hebt eerst
   */
  function vanavond(plan, ctx) {
    const dag = week.DAGEN[Math.round((Date.parse(ctx.vandaag) - Date.parse(plan.week)) / 86400000)];
    if (!dag) return { id: null, gerechten: [] };
    const id = dag + '-diner';
    const nu = Object.assign({}, ctx, { koopdatum: ctx.vandaag, keuze: Object.assign({}, ctx.keuze, { datum: ctx.vandaag }) });
    const plek = week.zet(plan, id, { wat: 'maken', recept: null, van: null });
    const anders = ctx.andere.concat(week.eetmomenten(plek, ctx.zoek).eetmomenten).filter(function (m) { return m.datum >= ctx.vandaag; });
    const reken = function (eten) { return FE.reken.bereken({ ingredienten: Array.from(ctx.ingredienten.values()), eetmomenten: eten, partijen: ctx.partijen, levering: ctx.levering, keuze: nu.keuze }); };
    const zonder = reken(anders);
    const vrij = new Map();
    ctx.partijen.forEach(function (p) {
      if (p.gebruikVoor && p.gebruikVoor < ctx.vandaag) return;
      const n = zonder.over && zonder.over.get(p.id) != null ? zonder.over.get(p.id) : 0;
      vrij.set(p.ingredientId, (vrij.get(p.ingredientId) || 0) + n);
    });
    const vast = zonder.manden.vrij;
    const lunch = week.families(plan, ctx.zoek, 'lunch').find(function (x) { return x.id === dag + '-lunch'; });
    const gerechten = zoeken.mogelijkheden(plek, id, nu).filter(function (x) { return x.b.ok && !x.b.vooraf && !(lunch && lunch.r && meten.lijktOp(lunch.r, x.r) > 1); }).map(function (x) {
      const porties = week.porties(plek, id);
      const mist = recept.hoeveelheden(x.r, porties).map(function (h) {
        const i = ctx.ingredienten.get(h.ingredientId);
        const n = FE.reken.eenheden.naarBasis(h.hoeveelheid, i);
        return { ingredientId: h.ingredientId, aantal: Math.round((n - (vrij.get(h.ingredientId) || 0)) * 100) / 100, eenheid: i.eenheid };
      }).filter(function (m) { return m.aantal > 0; });
      const met = mist.length ? reken(anders.concat({ id: 'vanavond', week: plan.week, datum: ctx.vandaag, naam: x.r.naam, porties: null, eters: null, ingredienten: recept.hoeveelheden(x.r, porties) })).manden.vrij : vast;
      return { r: x.r, b: x.b, mist: mist, extraCent: !mist.length ? 0 : met && vast && met.volledig && vast.volledig ? met.cent - vast.cent : null, smaak: meten.smaak(x.r, ctx.profiel, ctx.ingredienten).score };
    });
    gerechten.sort(function (a, b) { return a.mist.length - b.mist.length || b.smaak - a.smaak || a.b.tijd.totaal - b.b.tijd.totaal || (a.r.id < b.r.id ? -1 : 1); });
    return { id: id, gerechten: gerechten };
  }

  FE.plan.vanavond = vanavond;
})(FE);
