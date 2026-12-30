/*
  Wat kosten zoveel verpakkingen aan de kassa? Eén prijsfunctie voor elke winkel en elk scherm.
  Volledige bundels krijgen de actie, losse exemplaren de gewone prijs. Een exemplaar krijgt nooit twee kortingen.
*/
(function (FE) {
  'use strict';

  const { PER, prijsfout } = FE.reken.structuur;
  const { naarBasis } = FE.reken.eenheden;
  const { groepVan } = FE.reken.acties;

  /** Centen voor één verpakking, of null als dat niet zeker is. Nooit nul. */
  function verpakking(product) {
    const p = product.prijs;
    if (prijsfout(p)) return null;
    if (p.per === 'verpakking') return p.cent;
    const inhoud = naarBasis(product.inhoud, { eenheid: PER[p.per] });
    if (!inhoud) return null;
    return Math.max(1, Math.round(p.cent * inhoud / (p.per === 'stuk' ? 1 : 1000)));
  }

  function metProcent(cent, procent) { return Math.round(cent * (100 - procent) / 100); }
  function som(lijst) { return lijst.reduce(function (s, c) { return s + c; }, 0); }

  /**
   * De prijs van exemplaren die samen onder één actie vallen.
   * prijzen: één bedrag in centen per exemplaar. Verschillen ze, dan krijgen de goedkoopste de korting.
   * → { cent, keer, perStuk: [centen, zelfde volgorde], actiestuks, onzeker }
   */
  function onderActie(prijzen, actie, limiet) {
    const r = actie.regel;
    const groep = groepVan(r);
    const volgorde = prijzen.map(function (c, i) { return i; }).sort(function (a, b) { return prijzen[a] - prijzen[b] || a - b; });
    const gelijk = !prijzen.length || prijzen[volgorde[0]] === prijzen[volgorde[prijzen.length - 1]];
    const max = Math.min(Math.floor(prijzen.length / groep), actie.maxKeer == null ? Infinity : actie.maxKeer, limiet == null ? Infinity : limiet);
    let beste = null;
    for (let keer = 0; keer <= max; keer += gelijk ? Math.max(1, max) : 1) { // bij één prijs is het alles of niets
      const perStuk = prijzen.slice();
      const n = r.soort === 'gratis' ? keer * r.gratis : r.soort === 'tweede-halve-prijs' ? keer : keer * groep;
      volgorde.slice(0, n).forEach(function (i, plek) {
        const c = prijzen[i];
        if (r.soort === 'gratis') perStuk[i] = 0;
        else if (r.soort === 'tweede-halve-prijs') perStuk[i] = Math.ceil(c / 2);
        else if (r.soort === 'vaste-prijs') perStuk[i] = Math.min(c, r.cent);
        else if (r.soort === 'percentage') perStuk[i] = metProcent(c, r.procent);
        else perStuk[i] = Math.floor(r.cent / groep) + (plek % groep < r.cent % groep ? 1 : 0); // samen precies r.cent
      });
      const cent = som(perStuk);
      if (!beste || cent < beste.cent) beste = { cent: cent, keer: keer, perStuk: perStuk, actiestuks: keer * groep };
    }
    beste.onzeker = onzekereCent(prijzen, beste, r, gelijk);
    return beste;
  }

  /** Kan de kassa hier anders afronden of een ander exemplaar kiezen? */
  function onzekereCent(prijzen, uit, regel, gelijk) {
    if (!uit.keer) return false;
    if (!gelijk && uit.actiestuks < prijzen.length) return true;
    if (regel.soort === 'tweede-halve-prijs') return prijzen.some(function (c) { return c % 2 === 1; });
    return regel.soort === 'percentage' && uit.actiestuks === prijzen.length && metProcent(som(prijzen), regel.procent) !== uit.cent;
  }

  function herhaal(cent, n) { return Array.from({ length: n }, function () { return cent; }); }

  /**
   * Prijstabel voor één product: index = aantal verpakkingen.
   * Heeft het product meer dan één losse actie, dan krijgt elk exemplaar de gunstigste, maar hooguit één.
   * → [{ cent, delen: [{ actie, keer, actiestuks, onzeker }] }]
   */
  function tabel(los, acties, tot) {
    let rij = [];
    for (let n = 0; n <= tot; n++) rij.push({ cent: n * los, delen: [] });
    acties.forEach(function (actie) {
      const met = rij.map(function (_, n) { return onderActie(herhaal(los, n), actie); });
      rij = rij.map(function (oud, n) {
        let beste = oud;
        for (let j = 1; j <= n; j++) {
          const cent = rij[n - j].cent + met[j].cent;
          if (met[j].keer && cent < beste.cent) {
            beste = { cent: cent, delen: rij[n - j].delen.concat({ actie: actie, keer: met[j].keer, actiestuks: met[j].actiestuks, onzeker: met[j].onzeker }) };
          }
        }
        return beste;
      });
    });
    return rij;
  }

  /**
   * De prijs van meerdere producten onder één actie.
   * lijst: [{ los, aantal }]. Mogen varianten samen, dan vormen ze samen bundels. Mag dat niet, dan delen ze
   * alleen het maximum en krijgt elk product zijn eigen bundels.
   * → { cent, per: [{ cent, keer, actiestuks, onzeker }] } in de volgorde van lijst
   */
  function groepsprijs(lijst, actie) {
    if (actie.combineren) {
      const van = [];
      lijst.forEach(function (x, i) { for (let n = 0; n < x.aantal; n++) van.push(i); });
      const u = onderActie(van.map(function (i) { return lijst[i].los; }), actie);
      return { cent: u.cent, per: lijst.map(function (x, i) {
        const eigen = u.perStuk.filter(function (_, plek) { return van[plek] === i; });
        return { cent: som(eigen), keer: x.aantal ? u.keer : 0, actiestuks: x.aantal ? u.actiestuks : 0, onzeker: x.aantal > 0 && u.onzeker };
      }) };
    }
    let standen = [{ over: actie.maxKeer == null ? Infinity : actie.maxKeer, cent: 0, per: [] }];
    lijst.forEach(function (x) {
      const nieuw = new Map();
      standen.forEach(function (s) {
        for (let k = 0; k <= Math.min(s.over, Math.floor(x.aantal / groepVan(actie.regel))); k++) {
          const u = onderActie(herhaal(x.los, x.aantal), actie, k);
          const kandidaat = { over: s.over - k, cent: s.cent + u.cent, per: s.per.concat(u) };
          if (!nieuw.has(kandidaat.over) || kandidaat.cent < nieuw.get(kandidaat.over).cent) nieuw.set(kandidaat.over, kandidaat);
        }
      });
      standen = Array.from(nieuw.values());
    });
    return standen.reduce(function (a, b) { return b.cent < a.cent ? b : a; });
  }

  /** Minder dan dit kan één exemplaar gemiddeld nooit kosten. Nodig om veilig te kunnen snoeien. */
  function ondergrens(los, actie) {
    const r = actie && actie.regel;
    if (!r) return los;
    if (r.soort === 'gratis') return los * r.betaal / (r.betaal + r.gratis);
    if (r.soort === 'tweede-halve-prijs') return los * 0.75;
    if (r.soort === 'percentage') return Math.min(los, metProcent(los, r.procent));
    return Math.min(los, r.soort === 'vaste-prijs' ? r.cent : Math.floor(r.cent / r.stuks));
  }

  FE.reken.prijs = { verpakking, onderActie, tabel, groepsprijs, ondergrens };
})(FE);
