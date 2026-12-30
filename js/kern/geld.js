/* Bedragen: altijd hele eurocenten. Nooit rekenen met kommagetallen. */
(function (FE) {
  'use strict';

  const MAX_CENT = 10000000; // € 100.000,00 is ruim genoeg voor een weekbudget

  /**
   * Leest Nederlandse invoer zoals "35", "35,5", "€ 1.234,50" of "35.50".
   * Geeft { ok: true, cent } of { ok: false, fout }. Lege invoer geeft cent: null.
   */
  function leesEuro(tekst) {
    const schoon = String(tekst == null ? '' : tekst).replace(/[\s\u00a0\u202f€]/g, '');
    if (schoon === '') return { ok: true, cent: null };
    if (/^-/.test(schoon)) return { ok: false, fout: 'Een budget kan niet negatief zijn.' };

    let euros = null;
    let centen = '';
    let m;
    if ((m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{0,2}))?$/.exec(schoon))) {
      euros = m[1].replace(/\./g, '');
      centen = m[2] || '';
    } else if ((m = /^(\d+)\.(\d{1,2})$/.exec(schoon))) {
      euros = m[1];
      centen = m[2];
    } else {
      return { ok: false, fout: 'Vul een bedrag in, bijvoorbeeld 35 of 35,50.' };
    }
    const cent = parseInt(euros, 10) * 100 + parseInt((centen + '00').slice(0, 2), 10);
    if (!Number.isSafeInteger(cent) || cent > MAX_CENT) {
      return { ok: false, fout: 'Dit bedrag is te hoog.' };
    }
    return { ok: true, cent: cent };
  }

  /** Een winkelprijs is nooit leeg, nul of negatief. Geeft { ok: true, cent } of { ok: false, fout }. */
  function leesPrijs(tekst) {
    if (/^\s*[€\s]*-/.test(String(tekst == null ? '' : tekst))) return { ok: false, fout: 'Een prijs kan niet negatief zijn.' };
    const r = leesEuro(tekst);
    if (!r.ok) return { ok: false, fout: r.fout.replace('35 of 35,50', '1,90') };
    if (r.cent == null) return { ok: false, fout: 'Vul een prijs in.' };
    return r.cent > 0 ? r : { ok: false, fout: 'Een prijs van € 0,00 kan niet kloppen.' };
  }

  function metPunten(getal) {
    return String(getal).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  /** 3500 → "35,00" */
  function alsInvoer(cent) {
    if (cent == null) return '';
    const plus = Math.abs(cent);
    return (cent < 0 ? '-' : '') + metPunten(Math.floor(plus / 100)) + ',' +
      String(plus % 100).padStart(2, '0');
  }

  /** 3500 → "€ 35,00" (met harde spatie, zodat het niet afbreekt) */
  function alsEuro(cent) {
    return cent == null ? '' : '€\u00a0' + alsInvoer(cent);
  }

  function isCent(waarde) {
    return Number.isSafeInteger(waarde) && waarde >= 0 && waarde <= MAX_CENT;
  }

  FE.kern.geld = { leesEuro, leesPrijs, alsInvoer, alsEuro, isCent, MAX_CENT };
})(FE);
