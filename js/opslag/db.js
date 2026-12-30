/*
  Kleine laag om IndexedDB.

  Migratie naar een volgende databaseversie:
  1. verhoog DB_VERSIE, 2. voeg in MIGRATIES één functie toe voor die versie.
  Elke stap draait precies één keer, in één transactie. Mislukt hij, dan blijft de oude database intact.
*/
(function (FE) {
  'use strict';

  const DB_VERSIE = 1;

  // De indeling staat één keer hier. Ook de noodopslag in het geheugen gebruikt haar.
  const INDELING = {
    instellingen: { keyPath: 'sleutel' },
    werkruimten: { keyPath: 'id' },
    bewerkingen: { keyPath: ['wr', 'operationId'], indexen: { wr: 'wr', record: ['wr', 'recordId'] } },
    wachtrij: { keyPath: ['wr', 'transactieId'], indexen: { wr: 'wr' } },
    onvolledig: { keyPath: ['wr', 'transactieId', 'deel'], indexen: { wr: 'wr' } },
    herstelkopieen: { keyPath: 'id', autoIncrement: true }
  };
  const MIGRATIES = {
    1: function (db) {
      Object.keys(INDELING).forEach(function (n) {
        const i = INDELING[n];
        const s = db.createObjectStore(n, { keyPath: i.keyPath, autoIncrement: !!i.autoIncrement });
        Object.keys(i.indexen || {}).forEach(function (x) { s.createIndex(x, i.indexen[x]); });
      });
    }
  };

  // Bij deze fouten mag de app helemaal niets bewaren. Andere fouten (zoals een nieuwere database) melden we gewoon.
  const GEBLOKKEERD = ['SecurityError', 'InvalidStateError', 'UnknownError', 'NotAllowedError', 'NotSupportedError'];
  const tijdelijk = new Map();

  /** Mag de browser niets bewaren, dan werkt de sessie verder in het geheugen. api.tijdelijk zegt dat dan. */
  async function open(naam) {
    if (tijdelijk.has(naam)) return tijdelijk.get(naam);
    try {
      return await openEcht(naam);
    } catch (e) {
      if (!ontbreekt() && GEBLOKKEERD.indexOf(e && e.name) === -1) throw e;
      const db = FE.opslag.geheugen.maak(INDELING);
      tijdelijk.set(naam, db);
      api.tijdelijk = true;
      return db;
    }
  }

  function ontbreekt() { try { return typeof indexedDB === 'undefined' || !indexedDB; } catch (e) { return true; } }

  function openEcht(naam) {
    return new Promise(function (ok, fout) {
      const v = indexedDB.open(naam, DB_VERSIE);
      v.onupgradeneeded = function (e) {
        for (let n = e.oldVersion + 1; n <= DB_VERSIE; n++) MIGRATIES[n](v.result, v.transaction);
      };
      v.onsuccess = function () {
        const db = v.result;
        // Een ander tabblad met een nieuwere app mag de database bijwerken.
        db.onversionchange = function () { db.close(); };
        ok(db);
      };
      v.onerror = function () { fout(v.error); };
      v.onblocked = function () { fout(new Error('Sluit andere vensters van Fridge Economics en probeer opnieuw.')); };
    });
  }

  function vraag(verzoek) {
    return new Promise(function (ok, fout) {
      verzoek.onsuccess = function () { ok(verzoek.result); };
      verzoek.onerror = function () { fout(verzoek.error); };
    });
  }

  /**
   * Voert werk uit in één transactie: alles wordt opgeslagen, of niets.
   * werk(stores) mag alleen wachten op vraag(...) en niet op netwerk of timers.
   */
  async function transactie(db, namen, wijze, werk) {
    if (db.geheugen) return db.transactie(namen, werk);
    let tx;
    try {
      tx = db.transaction(namen, wijze);
    } catch (e) {
      e.verbindingWeg = true; // nog niets gedaan, dus veilig om opnieuw te openen
      throw e;
    }
    const klaar = new Promise(function (ok, fout) {
      tx.oncomplete = function () { ok(); };
      tx.onabort = function () { fout(tx.error || new Error('Opslaan is afgebroken.')); };
    });
    klaar.catch(function () {}); // de fout komt hieronder terug
    const stores = {};
    namen.forEach(function (n) { stores[n] = tx.objectStore(n); });
    let uitkomst;
    try {
      uitkomst = await werk(stores);
    } catch (e) {
      try { tx.abort(); } catch (_) { /* al gestopt */ }
      throw e;
    }
    await klaar;
    return uitkomst;
  }

  function verwijder(naam) {
    if (tijdelijk.delete(naam)) return Promise.resolve();
    return new Promise(function (ok, fout) {
      const v = indexedDB.deleteDatabase(naam);
      v.onsuccess = v.onblocked = function () { ok(); };
      v.onerror = function () { fout(v.error); };
    });
  }

  const api = { open, vraag, transactie, verwijder, DB_VERSIE, tijdelijk: false };
  FE.opslag.db = api;
})(FE);
