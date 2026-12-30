/* Hoeveelheid en eenheid horen altijd bij elkaar: "500 g" wordt nooit per ongeluk "500 pak". */
(function (FE) {
  'use strict';

  const EENHEDEN = ['stuks', 'pak', 'g', 'kg', 'ml', 'l', 'blik', 'pot', 'zak', 'bos'];

  /** Leest "2", "1,5" of "" (leeg = geen hoeveelheid). */
  function lees(tekst, eenheid) {
    const schoon = String(tekst == null ? '' : tekst).trim().replace(',', '.');
    if (schoon === '') return { ok: true, waarde: null };
    if (!/^\d+(\.\d{1,3})?$/.test(schoon)) {
      return { ok: false, fout: 'Vul een getal in, bijvoorbeeld 2 of 1,5.' };
    }
    const waarde = { aantal: Number(schoon), eenheid: eenheid };
    return isGeldig(waarde) ? { ok: true, waarde: waarde }
      : { ok: false, fout: 'De hoeveelheid moet tussen 0 en 100.000 liggen.' };
  }

  function isGeldig(w) {
    return w === null || (!!w && typeof w === 'object' && Number.isFinite(w.aantal) && w.aantal > 0 &&
      w.aantal <= 100000 && EENHEDEN.indexOf(w.eenheid) !== -1);
  }

  function getal(aantal) { return String(aantal).replace('.', ','); }

  function alsTekst(w) {
    if (!w) return '';
    return getal(w.aantal) + ' ' + (w.eenheid === 'stuks' && w.aantal === 1 ? 'stuk' : w.eenheid);
  }

  FE.kern.hoeveelheid = { EENHEDEN, lees, isGeldig, getal, alsTekst };
})(FE);
