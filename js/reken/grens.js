/*
  Welke telling maakt echt iets uit? Voor elk onzeker product rekenen we de bon uit met weinig en met veel voorraad.
  Blijft de bon gelijk, dan vragen we niets. Anders zoeken we het laagste aantal waarbij er iets verandert.
  Zolang je niet antwoordt, plant de app met de ondergrens. Er komt nooit vanzelf een aantal bij.
*/
(function (FE) {
  'use strict';

  const { rond } = FE.reken.eenheden;
  const { aanwezig, hooguit } = FE.reken.voorraad;

  function met(inv, id, aantal) {
    return Object.assign({}, inv, { partijen: inv.partijen.map(function (p) { return p.id !== id ? p : Object.assign({}, p, { begin: aantal, tot: undefined, mutaties: [] }); }) });
  }
  /** Alles wat jij aan de bon merkt: welke pakken, bij welke winkel, en of er iets ontbreekt. */
  function merkbaar(u) {
    const m = u.manden.vrij;
    if (!m) return 'geen';
    return JSON.stringify([m.regels.map(function (r) { return [r.productId, r.aantal, r.cent]; }), m.ontbreekt.map(function (x) { return x.ingredientId; }), u.eersteTekort == null]);
  }
  function onzeker(p) { return !p.basis && p.tot !== undefined && hooguit(p) > aanwezig(p); }

  /**
   * inv: de invoer van FE.reken.bereken.
   * → { vragen: [{ partijId, ingredientId, naam, eenheid, min, tot, grens, sleutel, cent | null, lost, pakken }], nu, aannameCent | null }
   * grens: "heb je nog minstens zoveel?". cent: wat je dan minder betaalt. lost: dan mist er iets minder.
   * aannameCent: zoveel kost het hooguit dat we van de ondergrens uitgaan.
   */
  function vragen(inv) {
    const nu = FE.reken.bereken(inv);
    const uit = { vragen: [], nu: nu, aannameCent: null };
    const mand = nu.manden.vrij;
    if (!mand) return uit;
    const basis = merkbaar(nu);
    const namen = new Map(inv.ingredienten.map(function (i) { return [i.id, i]; }));
    const wensen = inv.partijen.filter(onzeker);
    let ruim = inv;
    wensen.forEach(function (p) {
      const tekort = nu.tekorten.filter(function (t) { return t.ingredientId === p.ingredientId; }).reduce(function (n, t) { return n + t.aantal; }, 0);
      if (!tekort) return; // deze week al genoeg, of niet nodig
      const min = aanwezig(p);
      const opzij = (p.reserveringen || []).reduce(function (n, r) { return n + r.aantal; }, 0);
      // Meer dan het tekort maakt geen verschil. Zo is "weet ik niet" ook door te rekenen.
      const top = Math.min(hooguit(p), rond(min + tekort + opzij));
      ruim = met(ruim, p.id, top);
      const anders = function (x) { return merkbaar(FE.reken.bereken(met(inv, p.id, x))) !== basis; };
      if (!anders(top)) return;
      let laag = Math.floor(min);      // hier verandert er nog niets
      let hoog = Math.floor(top);      // hier misschien wel
      let grens = top;
      if (hoog > laag && anders(hoog)) {
        while (hoog - laag > 1) { const midden = Math.floor((laag + hoog) / 2); if (midden > min && anders(midden)) hoog = midden; else laag = midden; }
        grens = hoog;
      }
      const dan = FE.reken.bereken(met(inv, p.id, grens)).manden.vrij;
      const som = function (m) { return m.regels.reduce(function (n, r) { return n + r.aantal; }, 0); };
      uit.vragen.push({ partijId: p.id, ingredientId: p.ingredientId, naam: namen.get(p.ingredientId).naam, eenheid: namen.get(p.ingredientId).eenheid, min: min, tot: p.tot === null ? null : hooguit(p), grens: grens,
        sleutel: [p.id, min, p.tot === null ? null : hooguit(p), grens].join('|'),
        cent: mand.volledig && dan.volledig ? mand.cent - dan.cent : mand.ontbreekt.length === dan.ontbreekt.length ? mand.bekendCent - dan.bekendCent : null,
        lost: dan.ontbreekt.length < mand.ontbreekt.length, pakken: som(mand) - som(dan) });
    });
    uit.vragen.sort(function (a, b) { return (b.lost ? 1 : 0) - (a.lost ? 1 : 0) || (b.cent || 0) - (a.cent || 0) || b.pakken - a.pakken || (a.partijId < b.partijId ? -1 : 1); });
    if (uit.vragen.length) { const r = FE.reken.bereken(ruim).manden.vrij; if (r && r.volledig && mand.volledig) uit.aannameCent = Math.max(0, mand.cent - r.cent); }
    return uit;
  }

  /**
   * Een antwoord maakt de schatting smaller. Alleen als er nog één mogelijkheid over is, wordt het een exact aantal.
   * → { aantal, schatting: { tot } | undefined }
   */
  function antwoord(vraag, ja) {
    const min = ja ? vraag.grens : vraag.min;
    const tot = ja ? vraag.tot : Math.max(vraag.min, rond(vraag.grens - 1));
    return tot !== null && tot <= min ? { aantal: min } : { aantal: min, schatting: { tot: tot } };
  }

  FE.reken.grens = { vragen, antwoord };
})(FE);
