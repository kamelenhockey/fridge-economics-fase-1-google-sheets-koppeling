/* Hoeveelheid en eenheid horen altijd bij elkaar: "500 g" wordt nooit per ongeluk "500 pak". */
(function (FE) {
  'use strict';

  const EENHEDEN = ['stuks', 'pak', 'g', 'kg', 'ml', 'l', 'blik', 'pot', 'zak', 'bos'];

  /** Punten voor duizendtallen gaan eruit: "1.250" is twaalfhonderdvijftig, "1,25" is één en een kwart. */
  function getypt(tekst) {
    const t = String(tekst == null ? '' : tekst).trim();
    return (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, '') : t).replace(',', '.');
  }

  /** Voor voorraad: nul mag ("op"), leeg niet. Geeft { ok: true, aantal } of { ok: false, fout }. */
  function leesVoorraad(tekst) {
    const schoon = getypt(tekst);
    if (schoon === '') return { ok: false, fout: 'Vul in hoeveel er is. Is het op, vul dan 0 in.' };
    if (!/^\d+(\.\d{1,3})?$/.test(schoon)) return { ok: false, fout: 'Vul een getal in, bijvoorbeeld 200.' };
    return Number(schoon) <= 100000 ? { ok: true, aantal: Number(schoon) } : { ok: false, fout: 'Dit is te veel. Vul hooguit 100.000 in.' };
  }

  /** Leest "2", "1,5" of "" (leeg = geen hoeveelheid). */
  function lees(tekst, eenheid) {
    const schoon = getypt(tekst);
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

  function getal(aantal) { return String(Math.round(aantal * 1000) / 1000).replace('.', ','); }

  function alsTekst(w) {
    if (!w) return '';
    return getal(w.aantal) + ' ' + (w.eenheid === 'stuks' && w.aantal === 1 ? 'stuk' : w.eenheid);
  }

  FE.kern.hoeveelheid = { EENHEDEN, lees, leesVoorraad, isGeldig, getal, alsTekst };
})(FE);
