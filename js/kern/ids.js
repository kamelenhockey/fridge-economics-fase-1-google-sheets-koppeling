/* Unieke kenmerken en een klein controlegetal. Er zit nooit iets persoonlijks in. */
(function (FE) {
  'use strict';

  function uuid() {
    const c = globalThis.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const hex = Array.from(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  }

  /**
   * Controlegetal (53 bits) om een met de hand gewijzigde rij te herkennen.
   * Dit is geen beveiliging, alleen een vangnet tegen vergissingen.
   */
  function controlegetal(tekst) {
    let a = 0xdeadbeef;
    let b = 0x41c6ce57;
    for (let i = 0; i < tekst.length; i++) {
      const c = tekst.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  /** Zelfde inhoud geeft altijd dezelfde tekst, ongeacht de volgorde van de velden. */
  function stabiel(waarde) {
    if (Array.isArray(waarde)) return '[' + waarde.map(stabiel).join(',') + ']';
    if (waarde && typeof waarde === 'object') {
      return '{' + Object.keys(waarde).sort().map(function (k) {
        return JSON.stringify(k) + ':' + stabiel(waarde[k]);
      }).join(',') + '}';
    }
    return JSON.stringify(waarde === undefined ? null : waarde);
  }

  FE.kern.ids = { uuid, controlegetal, stabiel };
})(FE);
