/*
  Wat kost één maaltijd? Alleen het deel van de verpakking dat je ervoor gebruikt.
  Wat je overhoudt van een aangebroken verpakking staat apart. Samen is dat precies het kassabedrag.
*/
(function (FE) {
  'use strict';

  /**
   * uitkomst: van FE.reken.bereken, mand: een van de drie manden.
   * → { perMoment: Map(eetmomentId → { cent, uitHuis: aantal ingrediënten uit je voorraad }), restCent, totaalCent }
   */
  function verdeel(uitkomst, mand) {
    const perMoment = new Map();
    const pak = function (id) { if (!perMoment.has(id)) perMoment.set(id, { cent: 0, uitHuis: 0 }); return perMoment.get(id); };
    const uit = new Map();
    uitkomst.toewijzingen.forEach(function (t) { const s = t.eetmomentId + '|' + t.ingredientId; uit.set(s, (uit.get(s) || 0) + t.aantal); });
    const betaald = new Map();
    mand.regels.forEach(function (r) {
      const b = betaald.get(r.ingredientId) || { cent: 0, hoeveel: 0 };
      b.cent += r.cent; b.hoeveel += r.hoeveelheid;
      betaald.set(r.ingredientId, b);
    });
    // Eerst exact in delen van een cent, daarna eerlijk afronden zodat de som klopt.
    const delen = new Map();
    let rest = 0;
    betaald.forEach(function (b, id) {
      let gebruikt = 0;
      uitkomst.behoefte.forEach(function (r) {
        if (r.ingredientId !== id) return;
        const koop = Math.max(0, r.nodig - (uit.get(r.eetmomentId + '|' + id) || 0));
        gebruikt += koop;
        delen.set(r.eetmomentId, (delen.get(r.eetmomentId) || 0) + b.cent * koop / b.hoeveel);
      });
      rest += b.cent * Math.max(0, b.hoeveel - gebruikt) / b.hoeveel;
    });
    uitkomst.behoefte.forEach(function (r) { const m = pak(r.eetmomentId); if (uit.has(r.eetmomentId + '|' + r.ingredientId)) m.uitHuis++; });
    const rijen = Array.from(delen, function (x) { return { id: x[0], x: x[1] }; }).concat({ id: null, x: rest });
    const totaal = mand.bekendCent;
    let som = 0;
    rijen.forEach(function (r) { r.cent = Math.floor(r.x + 1e-9); som += r.cent; });
    rijen.slice().sort(function (a, b) { return (b.x - b.cent) - (a.x - a.cent); }).forEach(function (r) { if (som < totaal) { r.cent++; som++; } });
    rijen.forEach(function (r) { if (r.id) pak(r.id).cent = r.cent; });
    return { perMoment: perMoment, restCent: rijen[rijen.length - 1].cent, totaalCent: totaal };
  }

  FE.plan.kosten = { verdeel };
})(FE);
