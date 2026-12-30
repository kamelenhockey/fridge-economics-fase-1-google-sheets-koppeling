/* Wat vragen de eetmomenten? Per eetmoment en ingrediënt, op volgorde van datum. */
(function (FE) {
  'use strict';

  const { rond, naarBasis } = FE.reken.eenheden;

  function opDatum(a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }

  /** De hoeveelheden gelden voor 'porties' personen. Eten er 'eters' mee, dan rekent de app om. */
  function factorVan(m) {
    if (m.eters == null) return 1;
    return Number.isFinite(m.eters) && m.eters >= 0 && m.porties > 0 ? m.eters / m.porties : null;
  }

  /**
   * ingredienten: Map(id → Ingredient)
   * → { regels: [{ eetmomentId, datum, ingredientId, nodig }], problemen: [{ ingredientId, tekst }] }
   */
  function bepaal(eetmomenten, ingredienten) {
    const regels = [];
    const problemen = [];
    eetmomenten.slice().sort(opDatum).forEach(function (m) {
      const factor = factorVan(m);
      const per = new Map();
      m.ingredienten.forEach(function (x) {
        const ingredient = ingredienten.get(x.ingredientId);
        const n = naarBasis(x.hoeveelheid, ingredient);
        if (n == null || n < 0 || factor == null || !FE.kern.datum.isDatum(m.datum)) {
          problemen.push({ ingredientId: x.ingredientId, tekst: 'Vul in hoeveel ' + (ingredient ? ingredient.naam.toLowerCase() : 'je') +
            ' nodig is voor ' + m.naam + '.' });
          return;
        }
        per.set(x.ingredientId, (per.get(x.ingredientId) || 0) + n * factor);
      });
      per.forEach(function (n, id) {
        if (rond(n) > 0) regels.push({ eetmomentId: m.id, datum: m.datum, ingredientId: id, nodig: rond(n) });
      });
    });
    return { regels, problemen };
  }

  FE.reken.behoefte = { bepaal, opDatum };
})(FE);
