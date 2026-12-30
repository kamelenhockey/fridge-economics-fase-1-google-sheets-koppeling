/*
  Het werkblad houdt de actieve werkruimte in het geheugen en rekent de stand uit.
  Schermen lezen alleen werkblad.stand en wijzigen alleen via werkblad.voerUit.
*/
(function (FE) {
  'use strict';

  const { samenvoegen, schema } = FE.kern;

  function maakWerkblad(opslag, kanaalnaam) {
    const luisteraars = new Set();
    const kanaal = kanaalnaam && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(kanaalnaam) : null;
    let bezig = null;
    let nogEens = false;

    const blad = {
      opslag: opslag, wr: null, werkruimte: null, stand: samenvoegen.leidAf([]), wachtend: 0, onvolledig: 0,
      meldingen: [],
      naWijziging: null, // de synchronisatie haakt hier in, zodat elke wijziging vanzelf wordt verstuurd

      async kies(wr) {
        blad.wr = wr;
        await blad.vernieuw();
      },

      /** Leest de bewaarde stand opnieuw. Tegelijk aangevraagde verversingen worden er één. */
      vernieuw() {
        if (bezig) { nogEens = true; return bezig; }
        bezig = (async function () {
          do {
            nogEens = false;
            const wr = blad.wr;
            const [ruimte, lijst, rij, los] = await Promise.all([opslag.leesWerkruimte(wr), opslag.leesBewerkingen(wr),
              opslag.leesWachtrij(wr), opslag.leesOnvolledig(wr)]);
            if (wr !== blad.wr) { nogEens = true; continue; }
            blad.werkruimte = ruimte;
            blad.stand = samenvoegen.leidAf(lijst);
            blad.wachtend = rij.length;
            blad.onvolledig = new Set(los.map(function (r) { return r.transactieId; })).size;
            blad.meldingen = samenvoegen.voerControlesUit(blad.stand);
          } while (nogEens);
        })().finally(function () { bezig = null; });
        return bezig.then(function () { luisteraars.forEach(function (f) { f(blad); }); });
      },

      async voerUit(wijzigingen) {
        const uit = await opslag.voerUit(blad.wr, wijzigingen);
        await blad.vernieuw();
        blad.meld();
        if (blad.naWijziging) blad.naWijziging();
        return uit;
      },

      /** Laat andere open vensters weten dat er iets is veranderd. */
      meld() { if (kanaal) kanaal.postMessage('gewijzigd'); },
      luister(f) { luisteraars.add(f); return function () { luisteraars.delete(f); }; },

      // ---------- Handelingen van fase 1 ----------

      zetBudget(maandag, cent, basis) {
        const recordId = schema.weekbudgetId(maandag);
        const velden = blad.stand.records.has(recordId) ? { budgetCent: cent } : { week: maandag, budgetCent: cent };
        return blad.voerUit([{ recordType: 'weekbudget', recordId, velden, basis }]);
      },
      voegBoodschapToe(maandag, naam, hoeveelheid) {
        return blad.voerUit([{ recordType: 'boodschap', recordId: schema.nieuwId('boodschap'),
          velden: { week: maandag, naam, hoeveelheid, afgevinkt: false, winkel: null }, basis: [] }]);
      },
      pasAan(record, velden) {
        return blad.voerUit([{ recordType: record.recordType, recordId: record.recordId, velden,
          basis: samenvoegen.basisVoor(record, Object.keys(velden)) }]);
      },
      verwijder(record) {
        const v = {}; v[schema.VERWIJDERD] = true;
        return blad.voerUit([{ recordType: record.recordType, recordId: record.recordId, actie: 'verwijder', velden: v,
          basis: samenvoegen.basisVoor(record, [schema.VERWIJDERD]) }]);
      },
      zetTerug(recordId) {
        const record = blad.stand.records.get(recordId);
        const v = {}; v[schema.VERWIJDERD] = false;
        return blad.voerUit([{ recordType: record.recordType, recordId, actie: 'herstel', velden: v,
          basis: samenvoegen.basisVoor(record, [schema.VERWIJDERD]) }]);
      },
      /** Legt de keuze vast als nieuwe versie met alle voorgangers. */
      losOp(verschil, waarde) {
        const record = blad.stand.records.get(verschil.recordId);
        const v = {}; v[verschil.veld] = waarde;
        return blad.voerUit([{ recordType: record.recordType, recordId: record.recordId, actie: 'oplossing', velden: v,
          basis: samenvoegen.basisVoor(record, [verschil.veld]) }]);
      },
      sluit() { if (kanaal) kanaal.close(); luisteraars.clear(); }
    };

    if (kanaal) kanaal.onmessage = function () { if (blad.wr) blad.vernieuw(); };
    return blad;
  }

  FE.opslag.maakWerkblad = maakWerkblad;
})(FE);
