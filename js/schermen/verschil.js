/* Twee apparaten wijzigden hetzelfde. Hier kiest de gebruiker wat klopt. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, schema, soorten } = FE.kern;
  const { el, venster, toast } = FE.schermen.dom;

  const VELDNAMEN = { budgetCent: 'weekbudget', naam: 'naam', hoeveelheid: 'hoeveelheid', afgevinkt: 'vinkje', week: 'week', winkel: 'winkel' };

  function waardeTekst(verschil, waarde) {
    if (verschil.veld === schema.VERWIJDERD) return waarde ? 'Verwijderen' : 'Houden, met de wijziging';
    if (verschil.veld === 'budgetCent') return waarde == null ? 'Geen budget' : geld.alsEuro(waarde);
    if (verschil.veld === 'hoeveelheid') return hoeveelheid.alsTekst(waarde) || 'Geen hoeveelheid';
    if (verschil.veld === 'afgevinkt') return waarde ? 'Afgevinkt' : 'Niet afgevinkt';
    if (verschil.veld === 'week') return 'Week ' + datum.weeknummer(waarde).week;
    const veld = soorten.VELDEN[verschil.veld];
    if (veld && veld[1]) return veld[1](waarde);
    return waarde == null ? 'Leeg' : String(waarde);
  }

  function bronTekst(optie, eigenId) {
    const namen = optie.bronnen.map(function (b) {
      return (b.apparaatId === eigenId ? 'dit apparaat' : 'je ' + b.apparaat) + ', ' + datum.tijdstip(b.tijd);
    });
    return 'Van ' + Array.from(new Set(namen)).join(' en van ');
  }

  function kopTekst(stand, verschil) {
    const record = stand.records.get(verschil.recordId);
    const week = record.velden.week ? 'week ' + datum.weeknummer(record.velden.week).week : '';
    const standVan = function (id) { const r = stand.records.get(id); return r ? r.velden : null; };
    if (verschil.veld === 'budgetCent') return 'Weekbudget voor ' + week;
    const wat = verschil.veld === schema.VERWIJDERD ? 'verwijderd en gewijzigd' : VELDNAMEN[verschil.veld] || (soorten.VELDEN[verschil.veld] || [verschil.veld])[0];
    return schema.TYPES[record.recordType].omschrijf(record.velden, standVan) + ' (' + [wat, week].filter(Boolean).join(', ') + ')';
  }

  /** Losse beschrijving, ook gebruikt in de samenvatting vóór het samenvoegen. */
  function beschrijf(verschil) {
    return verschil.opties.map(function (o) { return waardeTekst(verschil, o.waarde); }).join(' of ');
  }

  async function open(app) {
    const eigen = (await app.eigen.opslag.ditApparaat()).id;
    venster('Controleer het verschil', function (v) {
      const vul = function () {
        const stand = app.eigen.stand;
        const verschil = stand.verschillen[0];
        if (!verschil) { v.sluit(); toast('Alles klopt weer'); return; }
        const n = stand.verschillen.length;
        v.toon(n === 1 ? 'Controleer 1 verschil' : 'Controleer ' + n + ' verschillen', [
          el('p', null, 'Op twee apparaten is hetzelfde gewijzigd. Beide keuzes zijn bewaard. Kies welke geldt.'),
          el('h3', null, kopTekst(stand, verschil)),
          verschil.opties.map(function (o) {
            return el('button', { type: 'button', class: 'keuze', onclick: async function () {
              if (await app.wijzig(function (blad) { return blad.losOp(verschil, o.waarde); })) vul();
            } }, el('strong', null, waardeTekst(verschil, o.waarde)), el('span', null, bronTekst(o, eigen)));
          })
        ]);
      };
      vul();
    });
  }

  FE.schermen.verschil = { open, beschrijf, kopTekst, waardeTekst, bronTekst };
})(FE);
