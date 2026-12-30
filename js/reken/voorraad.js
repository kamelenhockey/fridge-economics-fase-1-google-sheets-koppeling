/*
  Verdeelt de voorraad over de eetmomenten, partij voor partij en op volgorde van datum.
  Een planning verandert de voorraad nooit: begin, bevestigde mutaties en gepland gebruik blijven apart.
*/
(function (FE) {
  'use strict';

  const { rond } = FE.reken.eenheden;

  /** Wat er nu echt ligt: beginvoorraad plus alleen bevestigde mutaties. */
  function aanwezig(partij) {
    return Math.max(0, rond((partij.mutaties || []).reduce(function (s, m) { return s + m.aantal; }, partij.begin)));
  }

  /** null als de partij klopt, anders wat eraan mist. */
  function fout(partij) {
    if (!Number.isFinite(partij.begin) || partij.begin < 0) return 'de hoeveelheid is niet ingevuld';
    if (partij.gebruikVoor != null && !FE.kern.datum.isDatum(partij.gebruikVoor)) return 'de gebruiksdag klopt niet';
    return null;
  }

  /** De bovengrens van een schatting: hoeveel er hooguit ligt. Infinity als je het niet weet. */
  function hooguit(partij) {
    if (partij.tot === undefined) return aanwezig(partij);
    if (partij.tot === null) return Infinity;
    return Math.max(0, rond((partij.mutaties || []).reduce(function (s, m) { return s + m.aantal; }, partij.tot)));
  }

  /** Eerst wat jij als eerste wilt opmaken, dan wat het eerst weg moet. Een basisproduct is altijd de laatste keus. */
  function opGebruiksdag(a, b) {
    if (!!a.basis !== !!b.basis) return a.basis ? 1 : -1;
    if (!!a.eerstOp !== !!b.eerstOp) return a.eerstOp ? -1 : 1;
    const x = a.gebruikVoor || '9999-12-31';
    const y = b.gebruikVoor || '9999-12-31';
    return x < y ? -1 : x > y ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  /**
   * regels: uitkomst van behoefte.bepaal, op datum
   * partij: { id, ingredientId, begin, mutaties: [{ aantal }], gebruikVoor, reserveringen: [{ eetmomentId, aantal }], tot, eerstOp, basis }
   * Een schatting telt voor de ondergrens. basis: true is een basisproduct dat je altijd in huis hebt.
   * Een reservering is alleen voor dat eetmoment. Zonder eetmoment is ze voor iets buiten de planning.
   * → { toewijzingen, tekorten, over: Map(partijId → aantal na dit menu) }
   */
  function verdeel(regels, partijen) {
    const stand = partijen.slice().sort(opGebruiksdag).map(function (p) {
      const reserveringen = (p.reserveringen || []).map(function (r) { return { eetmomentId: r.eetmomentId || null, aantal: r.aantal }; });
      return { p: p, reserveringen: reserveringen, over: aanwezig(p) };
    });
    const vrij = function (s) {
      return Math.max(0, rond(s.over - s.reserveringen.reduce(function (n, r) { return n + r.aantal; }, 0)));
    };
    const toewijzingen = [];
    const tekorten = [];

    regels.forEach(function (r) {
      let nodig = r.nodig;
      const bruikbaar = stand.filter(function (s) {
        return s.p.ingredientId === r.ingredientId && (!s.p.gebruikVoor || s.p.gebruikVoor >= r.datum);
      });
      const neem = function (s, max) {
        const n = rond(Math.min(nodig, max, s.over));
        if (n <= 0) return 0;
        nodig = rond(nodig - n);
        s.over = rond(s.over - n);
        toewijzingen.push({ eetmomentId: r.eetmomentId, datum: r.datum, ingredientId: r.ingredientId, partijId: s.p.id, aantal: n });
        return n;
      };
      bruikbaar.forEach(function (s) { // eerst wat voor dit eetmoment is weggelegd
        s.reserveringen.forEach(function (v) { if (v.eetmomentId === r.eetmomentId) v.aantal = rond(v.aantal - neem(s, v.aantal)); });
      });
      bruikbaar.forEach(function (s) { neem(s, vrij(s)); });
      stand.forEach(function (s) { // wat van een reservering overblijft, komt na dit eetmoment vrij
        if (s.p.ingredientId === r.ingredientId) {
          s.reserveringen = s.reserveringen.filter(function (v) { return v.eetmomentId !== r.eetmomentId; });
        }
      });
      if (nodig > 0) tekorten.push({ eetmomentId: r.eetmomentId, datum: r.datum, ingredientId: r.ingredientId, aantal: nodig });
    });

    return { toewijzingen, tekorten, over: new Map(stand.map(function (s) { return [s.p.id, s.over]; })) };
  }

  FE.reken.voorraad = { aanwezig, hooguit, fout, opGebruiksdag, verdeel };
})(FE);
