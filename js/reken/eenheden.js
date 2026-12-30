/* Rekenen in gram, milliliter of stuks. Alleen bekende omrekeningen: is die er niet, dan is de uitkomst null. */
(function (FE) {
  'use strict';

  const BASIS = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], stuks: ['stuks', 1] };

  /** Houdt optellingen van kommagetallen schoon, op een duizendste nauwkeurig. */
  function rond(x) { return Math.round(x * 1000) / 1000; }

  /**
   * { aantal, eenheid } → aantal in de basiseenheid van het ingrediënt, of null.
   * Een ingrediënt kan eigen, bekende omrekeningen hebben: { stuks: 60 } betekent dat één stuk 60 g weegt.
   */
  function naarBasis(hoeveelheid, ingredient) {
    if (!hoeveelheid || !ingredient || !Number.isFinite(hoeveelheid.aantal)) return null;
    const b = BASIS[hoeveelheid.eenheid];
    if (b && b[0] === ingredient.eenheid) return rond(hoeveelheid.aantal * b[1]);
    const f = (ingredient.omrekening || {})[hoeveelheid.eenheid];
    return Number.isFinite(f) && f > 0 ? rond(hoeveelheid.aantal * f) : null;
  }

  /** De eenheden waarin je dit ingrediënt kunt invullen. */
  function passend(eenheid) { return Object.keys(BASIS).filter(function (e) { return BASIS[e][0] === eenheid; }); }

  /** 1250, 'g' → "1.250 g" */
  function alsTekst(aantal, eenheid) {
    if (aantal == null) return 'onbekend';
    return aantal.toLocaleString('nl-NL', { maximumFractionDigits: 3 }) + '\u00a0' + (eenheid === 'stuks' && aantal === 1 ? 'stuk' : eenheid);
  }

  FE.reken.eenheden = { BASIS, rond, naarBasis, passend, alsTekst };
})(FE);
