/* Wat blijft er na deze week over, en wat kun je er nog van maken? Eén gerecht per restant, met wat je er nog bij moet kopen. */
(function (FE) {
  'use strict';

  const { zoeken, week, recept, meten } = FE.plan;
  const { datum } = FE.kern;

  /** Wat er aan het einde nog ligt, als losse partijen met hun eigen datum. */
  function partijenNa(ctx, uitkomst) {
    const uit = [];
    ctx.partijen.forEach(function (p) {
      if (p.basis) { uit.push(p); return; }
      const n = uitkomst.over && uitkomst.over.get(p.id) != null ? uitkomst.over.get(p.id) : FE.reken.voorraad.aanwezig(p);
      const opzij = (p.reserveringen || []).filter(function (r) { return !r.eetmomentId; }).reduce(function (s, r) { return s + r.aantal; }, 0);
      if (n > 0) uit.push(Object.assign({}, p, { begin: n, tot: undefined, mutaties: [], reserveringen: opzij ? [{ eetmomentId: null, aantal: opzij }] : [] }));
    });
    const mand = uitkomst.manden.vrij;
    (mand ? mand.resten : []).forEach(function (r) { if (r.uitAankoop > 0) uit.push({ id: 'koop:' + r.ingredientId, ingredientId: r.ingredientId, begin: r.uitAankoop, mutaties: [], reserveringen: [], gebruikVoor: null }); });
    return uit;
  }

  /**
   * → [{ ingredientId, naam, aantal, eenheid, gebruikVoor | null, zelfKijken, idee: { r, porties, extra: [{ naam, aantal, eenheid }], cent | null, gebruikt } | null }]
   * Alleen wat kan bederven. dag: de eerste dag waarop je het restant weer kunt gebruiken.
   */
  function ideeen(plan, ctx, uitkomst) {
    const mand = uitkomst.manden.vrij;
    if (!mand) return [];
    const zondag = datum.verschuif(plan.week, 6);
    const dag = datum.verschuif(plan.week, 7);
    const na = partijenNa(ctx, uitkomst);
    const morgen = Object.assign({}, ctx, { vandaag: dag, koopdatum: dag, partijen: na, andere: [], keuze: Object.assign({}, ctx.keuze, { datum: dag }), inHuis: function () { return false; } });
    const leeg = { week: dag, eters: plan.eters, kookzin: null, momenten: {} };
    const plek = week.zet(leeg, 'ma-diner', { wat: 'maken' });
    const porties = Math.max(1, week.porties(plek, 'ma-diner'));
    const gerechten = zoeken.mogelijkheden(plek, 'ma-diner', morgen).filter(function (x) { return x.b.ok; });
    const alle = Array.from(ctx.ingredienten.values());
    // Ook wat deze week helemaal niet in je menu voorkomt, blijft over.
    const los = new Map();
    na.forEach(function (p) { if (!p.basis && !mand.resten.some(function (r) { return r.ingredientId === p.ingredientId; }) && ctx.ingredienten.has(p.ingredientId)) los.set(p.ingredientId, (los.get(p.ingredientId) || 0) + p.begin); });
    const resten = mand.resten.concat(Array.from(los, function (x) { const i = ctx.ingredienten.get(x[0]); return { ingredientId: x[0], naam: i.naam, eenheid: i.eenheid, uitAankoop: 0, uitVoorraad: x[1], totaal: x[1] }; }));
    // Bederfelijk is wat in jouw koelkast ligt of een datum heeft. Wat je hebt ingevroren, wacht wel.
    const telt = function (r) {
      const i = ctx.ingredienten.get(r.ingredientId);
      const ps = na.filter(function (p) { return p.ingredientId === r.ingredientId && !p.basis; });
      if (r.totaal <= 0 || !i || (ps.length && ps.every(function (p) { return p.plaats === 'vriezer'; }))) return false;
      return (i.bederfelijk && i.plaats !== 'vriezer') || ps.some(function (p) { return p.plaats === 'koelkast' || p.gebruikVoor; });
    };
    return resten.filter(telt).map(function (r) {
      const delen = na.filter(function (p) { return p.ingredientId === r.ingredientId && !p.basis; });
      const dagen = delen.map(function (p) { return p.gebruikVoor; }).filter(Boolean).sort();
      const uit = { ingredientId: r.ingredientId, naam: r.naam, aantal: r.totaal, eenheid: r.eenheid, gebruikVoor: dagen[0] || null, zelfKijken: delen.some(function (p) { return !p.gebruikVoor; }), idee: null };
      if (delen.length && delen.every(function (p) { return p.gebruikVoor && p.gebruikVoor < dag; })) { uit.kort = delen.every(function (p) { return p.gebruikVoor <= zondag; }); return uit; }
      uit.idee = gerechten.map(function (x) {
        const h = recept.hoeveelheden(x.r, porties);
        const zelf = h.find(function (y) { return y.ingredientId === r.ingredientId; });
        const n = zelf && FE.reken.eenheden.naarBasis(zelf.hoeveelheid, ctx.ingredienten.get(r.ingredientId));
        if (!n) return null;
        const u = FE.reken.bereken({ ingredienten: alle, partijen: na, levering: ctx.levering, keuze: morgen.keuze, eetmomenten: [{ id: 'rest', datum: dag, naam: x.r.naam, porties: null, eters: null, ingredienten: h }] });
        const m = u.manden.vrij;
        return { r: x.r, porties: porties, gebruikt: Math.min(n, r.totaal), deel: Math.min(n, r.totaal) / r.totaal, smaak: meten.smaak(x.r, ctx.profiel, ctx.ingredienten).score, cent: m && m.volledig ? m.cent : null,
          extra: u.tekorten.map(function (t) { const i = ctx.ingredienten.get(t.ingredientId); return { naam: i.naam, aantal: t.aantal, eenheid: i.eenheid }; }) };
      }).filter(Boolean).sort(function (a, b) { return a.extra.length - b.extra.length || b.deel - a.deel || (a.cent == null ? 1 : 0) - (b.cent == null ? 1 : 0) || a.cent - b.cent || b.smaak - a.smaak || (a.r.id < b.r.id ? -1 : 1); })[0] || null;
      return uit;
    });
  }

  FE.plan.restgerecht = { ideeen, partijenNa };
})(FE);
