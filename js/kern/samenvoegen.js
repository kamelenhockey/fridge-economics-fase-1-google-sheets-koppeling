/*
  Van losse wijzigingen naar de actuele stand.

  Per veld kijkt de app welke wijziging nog door geen enkele andere is vervangen. Elke wijziging noemt
  namelijk de versies die je op dat moment zag (de basis).
  - Eén laatste wijziging: dat is de waarde.
  - Meer dan één met een verschillende waarde: twee apparaten wisten het niet van elkaar. Dat is een verschil
    en de gebruiker kiest. De klok van een apparaat beslist nooit.
  De volgorde waarin wijzigingen binnenkomen maakt niets uit voor het resultaat.
*/
(function (FE) {
  'use strict';

  const { ids, schema } = FE.kern;
  const VERWIJDERD = schema.VERWIJDERD;

  function opVolgorde(a, b) {
    return a.tijd < b.tijd ? -1 : a.tijd > b.tijd ? 1 : a.versie < b.versie ? -1 : a.versie > b.versie ? 1 : 0;
  }

  function koppenVan(schrijvers) {
    const versies = new Set(schrijvers.map(function (b) { return b.versie; }));
    const vervangen = new Set();
    schrijvers.forEach(function (b) {
      b.basis.forEach(function (v) { if (v !== b.versie && versies.has(v)) vervangen.add(v); });
    });
    const over = schrijvers.filter(function (b) { return !vervangen.has(b.versie); });
    return (over.length ? over : schrijvers).slice().sort(opVolgorde);
  }

  /** Alles wat een wijziging direct of indirect heeft gezien. */
  function voorouders(start, perVersie) {
    const gezien = new Set();
    const stapel = start.slice();
    while (stapel.length) {
      const b = stapel.pop();
      b.basis.forEach(function (v) {
        if (!gezien.has(v)) {
          gezien.add(v);
          if (perVersie.has(v)) stapel.push(perVersie.get(v));
        }
      });
    }
    return gezien;
  }

  function optiesVan(koppen, waardeVan) {
    const groepen = new Map();
    koppen.forEach(function (b) {
      const waarde = waardeVan(b);
      const sleutel = ids.stabiel(waarde);
      if (!groepen.has(sleutel)) groepen.set(sleutel, { waarde: waarde, bronnen: [] });
      groepen.get(sleutel).bronnen.push({ versie: b.versie, apparaat: b.apparaat, apparaatId: b.apparaatId, tijd: b.tijd });
    });
    return Array.from(groepen.values());
  }

  function leidRecordAf(bewerkingen) {
    const perVersie = new Map();
    const perVeld = new Map();
    bewerkingen.forEach(function (b) {
      perVersie.set(b.versie, b);
      Object.keys(b.velden).forEach(function (n) {
        if (!perVeld.has(n)) perVeld.set(n, []);
        perVeld.get(n).push(b);
      });
    });

    const record = {
      recordId: bewerkingen[0].recordId, recordType: bewerkingen[0].recordType,
      velden: {}, koppen: {}, verwijderd: false, verschillen: [],
      begonnen: bewerkingen.reduce(function (t, b) { return b.tijd < t ? b.tijd : t; }, bewerkingen[0].tijd)
    };

    const hoogste = (schema.TYPES[record.recordType] || {}).hoogste || [];
    perVeld.forEach(function (schrijvers, naam) {
      const koppen = koppenVan(schrijvers);
      record.koppen[naam] = koppen.map(function (b) { return b.versie; });
      const opties = optiesVan(koppen, function (b) { return b.velden[naam]; });
      record.velden[naam] = opties[0].waarde;
      if (opties.length > 1 && hoogste.indexOf(naam) !== -1) { // zoals een controledatum: daar valt niets te kiezen
        record.velden[naam] = opties.map(function (o) { return o.waarde; }).sort().pop();
      } else if (opties.length > 1) record.verschillen.push(maakVerschil(record, naam, 'waarde', opties));
    });
    record.verwijderd = record.velden[VERWIJDERD] === true;

    // Verwijderd op het ene apparaat, terwijl het andere (zonder dat te weten) iets wijzigde.
    const al = record.verschillen.some(function (v) { return v.veld === VERWIJDERD; });
    if (record.verwijderd && !al) {
      const wissers = record.koppen[VERWIJDERD].map(function (v) { return perVersie.get(v); });
      const gezien = voorouders(wissers, perVersie);
      const laat = [];
      Object.keys(record.koppen).forEach(function (naam) {
        if (naam === VERWIJDERD) return;
        record.koppen[naam].forEach(function (v) {
          const b = perVersie.get(v);
          if (!gezien.has(v) && laat.indexOf(b) === -1) laat.push(b);
        });
      });
      if (laat.length) {
        record.verschillen = [maakVerschil(record, VERWIJDERD, 'verwijderd-gewijzigd',
          optiesVan(wissers, function () { return true; }).concat(optiesVan(laat, function () { return false; })))];
      }
    } else if (record.verwijderd) {
      record.verschillen = record.verschillen.filter(function (v) { return v.veld === VERWIJDERD; });
    }
    return record;
  }

  function maakVerschil(record, veld, soort, opties) {
    return { id: record.recordId + '/' + veld, recordId: record.recordId, recordType: record.recordType, veld, soort, opties };
  }

  /** bewerkingen → { records: Map, verschillen: [], onbekend: aantal } */
  function leidAf(bewerkingen) {
    const perRecord = new Map();
    for (const b of bewerkingen) {
      if (!perRecord.has(b.recordId)) perRecord.set(b.recordId, []);
      perRecord.get(b.recordId).push(b);
    }
    const stand = { records: new Map(), verschillen: [], onbekend: 0 };
    perRecord.forEach(function (lijst, id) {
      const record = leidRecordAf(lijst);
      if (!schema.TYPES[record.recordType]) { stand.onbekend++; return; } // van een nieuwere app: bewaren, niet tonen
      stand.records.set(id, record);
      stand.verschillen.push.apply(stand.verschillen, record.verschillen);
    });
    stand.verschillen.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    return stand;
  }

  /** De versies waarop een nieuwe wijziging van deze velden voortbouwt. */
  function basisVoor(record, veldnamen) {
    const uit = new Set();
    if (record) {
      const namen = veldnamen.indexOf(VERWIJDERD) === -1 ? veldnamen : Object.keys(record.koppen);
      namen.forEach(function (n) { (record.koppen[n] || []).forEach(function (v) { uit.add(v); }); });
    }
    return Array.from(uit).sort();
  }

  // ---------- Weekoverzicht ----------

  function week(stand, maandag) {
    const budget = stand.records.get(schema.weekbudgetId(maandag)) || null;
    const regels = [];
    stand.records.forEach(function (r) {
      if (r.recordType === 'boodschap' && !r.verwijderd && r.velden.week === maandag) regels.push(r);
    });
    regels.sort(function (a, b) {
      return a.begonnen < b.begonnen ? -1 : a.begonnen > b.begonnen ? 1 : a.recordId < b.recordId ? -1 : 1;
    });
    return {
      maandag: maandag, budget: budget, budgetCent: budget ? budget.velden.budgetCent : null, regels: regels,
      afgevinkt: regels.filter(function (r) { return r.velden.afgevinkt; }).length
    };
  }

  /** Alle weken met gegevens, oplopend. */
  function weken(stand) {
    const uit = new Set();
    stand.records.forEach(function (r) {
      const leegBudget = r.recordType === 'weekbudget' && r.velden.budgetCent == null;
      if (!r.verwijderd && !leegBudget && r.velden.week) uit.add(r.velden.week);
    });
    return Array.from(uit).sort();
  }

  /** Telling voor de samenvatting vóór een eerste samenvoeging. */
  function telling(stand) {
    const t = { boodschappen: 0, budgetten: 0, voorraad: 0, eetmomenten: 0, prijzen: 0, weekmenus: 0, overig: 0, totaal: stand.onbekend, weken: weken(stand) };
    const vak = { boodschap: 'boodschappen', weekbudget: 'budgetten', voorraadpartij: 'voorraad', eetmoment: 'eetmomenten', winkelproduct: 'prijzen', weekplan: 'weekmenus' };
    stand.records.forEach(function (r) {
      if (r.verwijderd || (r.recordType === 'weekbudget' && r.velden.budgetCent == null)) return;
      t[vak[r.recordType] || 'overig']++;
      t.totaal++;
    });
    return t;
  }

  // ---------- Controles na samenvoegen (uitbreidbaar) ----------

  const controles = new Map();

  /**
   * Volgende fases melden hier hun eigen controle aan, bijvoorbeeld "meer verbruikt dan voorraad".
   * functie(stand) geeft een lijst met Nederlandse meldingen terug.
   */
  function registreerControle(naam, functie) { controles.set(naam, functie); }
  function voerControlesUit(stand) {
    const uit = [];
    controles.forEach(function (f) { uit.push.apply(uit, f(stand)); });
    return uit;
  }

  FE.kern.samenvoegen = { leidAf, leidRecordAf, basisVoor, week, weken, telling, registreerControle, voerControlesUit, controles };
})(FE);
