/*
  Kleine laag om IndexedDB.

  Migratie naar een volgende databaseversie:
  1. verhoog DB_VERSIE, 2. voeg in MIGRATIES één functie toe voor die versie.
  Elke stap draait precies één keer, in één transactie. Mislukt hij, dan blijft de oude database intact.
*/
(function (FE) {
  'use strict';

  const DB_VERSIE = 1;

  const MIGRATIES = {
    1: function (db) {
      db.createObjectStore('instellingen', { keyPath: 'sleutel' });
      db.createObjectStore('werkruimten', { keyPath: 'id' });
      const b = db.createObjectStore('bewerkingen', { keyPath: ['wr', 'operationId'] });
      b.createIndex('wr', 'wr');
      b.createIndex('record', ['wr', 'recordId']);
      const w = db.createObjectStore('wachtrij', { keyPath: ['wr', 'transactieId'] });
      w.createIndex('wr', 'wr');
      const d = db.createObjectStore('onvolledig', { keyPath: ['wr', 'transactieId', 'deel'] });
      d.createIndex('wr', 'wr');
      db.createObjectStore('herstelkopieen', { keyPath: 'id', autoIncrement: true });
    }
  };

  function open(naam) {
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
    return new Promise(function (ok, fout) {
      const v = indexedDB.deleteDatabase(naam);
      v.onsuccess = v.onblocked = function () { ok(); };
      v.onerror = function () { fout(v.error); };
    });
  }

  FE.opslag.db = { open, vraag, transactie, verwijder, DB_VERSIE };
})(FE);
