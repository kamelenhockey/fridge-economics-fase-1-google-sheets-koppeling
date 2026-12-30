/*
  Noodopslag in het geheugen, voor als de browser het bewaren van gegevens blokkeert (bijvoorbeeld in een streng privévenster).
  Kent precies het deel van IndexedDB dat opslag.js gebruikt. Alles verdwijnt zodra je het venster sluit:
  de app zegt dat duidelijk en biedt een reservekopie aan.
*/
(function (FE) {
  'use strict';

  const kopie = function (w) { return w === undefined ? undefined : JSON.parse(JSON.stringify(w)); };
  const naam = function (sleutel) { return JSON.stringify(sleutel); };

  /** Zelfde volgorde als IndexedDB: getallen voor tekst, lijsten per onderdeel. */
  function vergelijk(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.min(a.length, b.length); i++) { const v = vergelijk(a[i], b[i]); if (v) return v; }
      return a.length - b.length;
    }
    if (typeof a !== typeof b) return typeof a === 'number' ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function verzoek(doe) {
    const v = { result: undefined, error: null, onsuccess: null, onerror: null };
    Promise.resolve().then(function () {
      try { v.result = doe(); } catch (e) { v.error = e; if (v.onerror) v.onerror(); return; }
      if (v.onsuccess) v.onsuccess();
    });
    return v;
  }

  function maakWinkel(keyPath, autoIncrement, indexen) {
    let rijen = new Map(); // sleutel als tekst → { sleutel, waarde }
    let teller = 0;
    const sleutelVan = function (w) { return Array.isArray(keyPath) ? keyPath.map(function (k) { return w[k]; }) : w[keyPath]; };
    const alle = function () { return Array.from(rijen.values()).sort(function (a, b) { return vergelijk(a.sleutel, b.sleutel); }); };
    const zet = function (w, alleenNieuw) {
      const x = kopie(w);
      if (autoIncrement && x[keyPath] == null) x[keyPath] = ++teller;
      const s = sleutelVan(x);
      if (alleenNieuw && rijen.has(naam(s))) throw new Error('Deze rij bestaat al.');
      rijen.set(naam(s), { sleutel: s, waarde: x });
      return s;
    };
    return {
      bewaar: function () { return { rijen: new Map(rijen), teller: teller }; },
      herstel: function (s) { rijen = s.rijen; teller = s.teller; },
      get: function (s) { return verzoek(function () { const r = rijen.get(naam(s)); return r && kopie(r.waarde); }); },
      getKey: function (s) { return verzoek(function () { const r = rijen.get(naam(s)); return r && r.sleutel; }); },
      getAll: function () { return verzoek(function () { return alle().map(function (r) { return kopie(r.waarde); }); }); },
      getAllKeys: function () { return verzoek(function () { return alle().map(function (r) { return r.sleutel; }); }); },
      put: function (w) { const s = zet(w, false); return verzoek(function () { return s; }); },
      add: function (w) { const s = zet(w, true); return verzoek(function () { return s; }); },
      delete: function (s) { rijen.delete(naam(s)); return verzoek(function () {}); },
      clear: function () { rijen = new Map(); return verzoek(function () {}); },
      index: function (n) {
        const pad = indexen[n];
        const waarde = function (w) { return Array.isArray(pad) ? pad.map(function (k) { return w[k]; }) : w[pad]; };
        const zoek = function (s) { return alle().filter(function (r) { return naam(waarde(r.waarde)) === naam(s); }); };
        return {
          getAll: function (s) { return verzoek(function () { return zoek(s).map(function (r) { return kopie(r.waarde); }); }); },
          getAllKeys: function (s) { return verzoek(function () { return zoek(s).map(function (r) { return r.sleutel; }); }); }
        };
      }
    };
  }

  /** indeling: { winkelnaam: { keyPath, autoIncrement, indexen: { naam: pad } } }, dezelfde als in db.js */
  function maak(indeling) {
    const winkels = {};
    Object.keys(indeling).forEach(function (n) { winkels[n] = maakWinkel(indeling[n].keyPath, indeling[n].autoIncrement, indeling[n].indexen || {}); });
    let rij = Promise.resolve();
    return {
      geheugen: true,
      close: function () {},
      /** Eén voor één, en alles of niets. */
      transactie: function (namen, werk) {
        const uit = rij.then(async function () {
          const stores = {};
          const eerder = {};
          namen.forEach(function (n) { stores[n] = winkels[n]; eerder[n] = winkels[n].bewaar(); });
          try { return await werk(stores); } catch (e) { namen.forEach(function (n) { winkels[n].herstel(eerder[n]); }); throw e; }
        });
        rij = uit.catch(function () {});
        return uit;
      }
    };
  }

  FE.opslag.geheugen = { maak };
})(FE);
