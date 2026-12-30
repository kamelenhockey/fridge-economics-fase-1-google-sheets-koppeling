/*
  Je eigen keuken: van bewaarde gegevens naar invoer voor de rekenmotor.
  Dit bestand rekent niets uit en bewaart niets. Wijzigen staat in invullen.js.
*/
(function (FE) {
  'use strict';

  const { soorten } = FE.kern;
  const { naarBasis } = FE.reken.eenheden;

  function levend(stand, type) {
    const uit = [];
    stand.records.forEach(function (r) { if (r.recordType === type && !r.verwijderd) uit.push(r); });
    return uit.sort(function (a, b) { return a.begonnen < b.begonnen ? -1 : a.begonnen > b.begonnen ? 1 : a.recordId < b.recordId ? -1 : 1; });
  }
  function waarde(stand, id) { const r = stand.records.get(id); return r && !r.verwijderd ? r.velden : null; }

  // ---------- Van gegevens naar rekenmodel ----------

  /** Je zelf ingevulde prijzen als prijsbron. Ze dekken nooit een hele winkel. */
  function bron(stand) {
    return {
      id: 'zelf', naam: 'Je eigen prijzen',
      lees: function () {
        const producten = levend(stand, 'winkelproduct');
        const herkomst = function (v) { return { bron: v.bron || 'zelf', gecontroleerd: v.gecontroleerd || null }; };
        return {
          artikelen: producten.map(function (r) {
            const v = r.velden;
            return { id: r.recordId, ingredientId: v.ingredientId, koppeling: 'bevestigd', winkel: v.winkel, naam: v.naam, variant: v.variant || null,
              inhoud: v.inhoud, prijs: v.prijs, artikelnummer: v.artikelnummer || null, bronnummer: v.bronnummer || null, herkomst: herkomst(v) };
          }),
          aanbiedingen: levend(stand, 'aanbieding').map(function (r) {
            const v = r.velden;
            return { id: r.recordId, winkel: v.winkel, naam: v.naam, regel: v.regel, productIds: v.productIds, combineren: !!v.combineren,
              van: v.periode.van, tm: v.periode.tm, kaart: v.kaart || null, persoonlijk: !!v.persoonlijk, geactiveerd: !!v.geactiveerd,
              alleenOnline: !!v.alleenOnline, maxKeer: v.maxKeer == null ? null : v.maxKeer, stapelen: !!v.stapelen, status: v.status, herkomst: herkomst(v) };
          }),
          peildatum: producten.reduce(function (d, r) { const g = r.velden.gecontroleerd; return g && (!d || g < d) ? g : d; }, null),
          dekking: { ah: 'gedeeltelijk', jumbo: 'gedeeltelijk' }
        };
      }
    };
  }

  /** Jouw eigen ingrediënten, aangevuld met wat de recepten kennen. */
  function ingredienten(stand) {
    return FE.gegevens.ingredienten.metEigen(eigenIngredienten(stand));
  }
  function eigenIngredienten(stand) {
    return levend(stand, 'ingredient').map(function (r) {
      return { id: r.recordId, naam: r.velden.naam, eenheid: r.velden.eenheid, bederfelijk: r.velden.bederfelijk === true };
    });
  }

  function eetmomenten(stand) {
    const per = new Map(levend(stand, 'eetmoment').map(function (r) {
      return [r.recordId, { id: r.recordId, week: r.velden.week, datum: r.velden.datum, naam: r.velden.naam,
        porties: r.velden.porties == null ? null : r.velden.porties, eters: r.velden.eters == null ? null : r.velden.eters, ingredienten: [], record: r }];
    }));
    levend(stand, 'behoefte').forEach(function (r) {
      const m = per.get(r.velden.eetmomentId); // hoort het bij een verwijderd eetmoment, dan telt het niet mee
      if (m) m.ingredienten.push({ ingredientId: r.velden.ingredientId, hoeveelheid: r.velden.hoeveelheid, record: r });
    });
    return Array.from(per.values()).sort(FE.reken.behoefte.opDatum);
  }

  function partijen(stand, alle) {
    const soort = new Map(alle.map(function (i) { return [i.id, i]; }));
    return levend(stand, 'voorraadpartij').map(function (r) {
      const v = r.velden;
      return { id: r.recordId, ingredientId: v.ingredientId, plaats: v.plaats, begin: naarBasis(v.begin, soort.get(v.ingredientId)),
        mutaties: [], reserveringen: [], gebruikVoor: v.gebruikVoor || null, record: r };
    });
  }

  /** De gekozen boodschappendag van deze week. Zonder keuze: vandaag, of de maandag van een latere week. */
  function boodschappendag(stand, week, vandaag) {
    const v = waarde(stand, soorten.boodschappendagId(week));
    return v ? v.datum : vandaag > week ? vandaag : week;
  }

  function kaarten(stand) {
    const uit = {};
    Object.keys(soorten.KAARTNAAM).forEach(function (k) { const v = waarde(stand, soorten.klantkaartId(k)); uit[k] = !!v && v.actief === true; });
    return uit;
  }

  /**
   * Alles voor de bon van één week. vandaag gaat expliciet mee.
   * Eetmomenten die al geweest zijn tellen niet meer mee. Eerdere geplande weken nemen eerst uit de voorraad,
   * maar hun boodschappen horen op de bon van hun eigen week.
   * plan: een ander weekmenu voor deze week dan het bewaarde, bijvoorbeeld een voorstel. null rekent zonder weekmenu.
   */
  function invoer(stand, week, vandaag, levering, plan) {
    const alle = ingredienten(stand);
    const eten = eetmomenten(stand).concat(FE.gegevens.weekmenu.eetmomenten(stand, week, plan))
      .filter(function (m) { return m.datum >= vandaag && m.week <= week; });
    return {
      ingredienten: alle, partijen: partijen(stand, alle),
      eetmomenten: eten.map(function (m) { return Object.assign({ alleenVoorraad: m.week < week }, m); }),
      levering: levering || FE.reken.prijsbron.controleer(bron(stand).lees()),
      keuze: { datum: boodschappendag(stand, week, vandaag), kaarten: kaarten(stand) }
    };
  }

  FE.gegevens.keuken = { levend, waarde, bron, ingredienten, eigenIngredienten, eetmomenten, partijen, boodschappendag, kaarten, invoer };
})(FE);
