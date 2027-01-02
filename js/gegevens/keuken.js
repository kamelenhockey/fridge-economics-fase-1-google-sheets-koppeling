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
              inhoud: v.inhoud, prijs: v.prijs, artikelnummer: v.artikelnummer || null, bronnummer: v.bronnummer || null, productlink: v.productlink || null, geldig: v.geldig || null, herkomst: herkomst(v) };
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
      return { id: r.recordId, naam: r.velden.naam, eenheid: r.velden.eenheid, bederfelijk: r.velden.bederfelijk === true, dier: r.velden.dier || null };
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
    per.forEach(function (m) { m.klaar = !!waarde(stand, soorten.bereidingId(m.week, m.id)); }); // al gekookt
    return Array.from(per.values()).sort(FE.reken.behoefte.opDatum);
  }

  const gelezen = new WeakMap();
  /** Wat er van elke partij af ging door koken of los verbruik. → Map(partijId → [{ id, aantal, eenheid, datum }]) met aantallen onder nul */
  function mutaties(stand) {
    let uit = gelezen.get(stand);
    if (uit) return uit;
    gelezen.set(stand, uit = new Map());
    const zet = function (id, r, aantal, eenheid) {
      if (!id) return;
      if (!uit.has(id)) uit.set(id, []);
      uit.get(id).push({ id: r.recordId, aantal: -aantal, eenheid: eenheid, datum: r.velden.datum });
    };
    levend(stand, 'bereiding').forEach(function (r) { r.velden.gebruikt.forEach(function (g) { zet(g.partijId, r, g.aantal, g.eenheid); }); });
    levend(stand, 'verbruik').forEach(function (r) { zet(r.velden.partijId, r, r.velden.aantal, r.velden.eenheid); });
    return uit;
  }

  /** Je echte voorraad. Wat je altijd in huis zegt te hebben, komt er als onbeperkte partij bij. */
  function partijen(stand, alle) {
    const soort = new Map(alle.map(function (i) { return [i.id, i]; }));
    const af = mutaties(stand);
    const uit = levend(stand, 'voorraadpartij').map(function (r) {
      const v = r.velden;
      const i = soort.get(v.ingredientId);
      const b = v.begin || {};
      const p = { id: r.recordId, ingredientId: v.ingredientId, plaats: v.plaats, begin: naarBasis(b, i),
        mutaties: (af.get(r.recordId) || []).filter(function (m) { return (b.verwerkt || []).indexOf(m.id) === -1; }).map(function (m) { return { id: m.id, aantal: naarBasis({ aantal: m.aantal, eenheid: m.eenheid }, i) || 0 }; }),
        reserveringen: v.gereserveerd ? [{ eetmomentId: null, aantal: naarBasis(v.gereserveerd, i) || 0, voor: v.gereserveerd.voor }] : [], gebruikVoor: v.gebruikVoor || null, record: r };
      if (b.schatting) p.tot = b.schatting.tot === null ? null : naarBasis({ aantal: b.schatting.tot, eenheid: b.eenheid }, i);
      if (v.eerstOp) p.eerstOp = true;
      return p;
    });
    levend(stand, 'basisproduct').forEach(function (r) {
      if (r.velden.aanwezig && soort.has(r.velden.ingredientId)) uit.push({ id: 'basis:' + r.velden.ingredientId, ingredientId: r.velden.ingredientId, plaats: 'basis', begin: 1e6, mutaties: [], reserveringen: [], gebruikVoor: null, basis: true, record: r });
    });
    return uit;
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
      .filter(function (m) { return m.datum >= vandaag && m.week <= week && !m.klaar; });
    return {
      ingredienten: alle, partijen: partijen(stand, alle),
      eetmomenten: eten.map(function (m) { return Object.assign({ alleenVoorraad: m.week < week }, m); }),
      levering: levering || FE.reken.prijsbron.controleer(bron(stand).lees()),
      keuze: { datum: boodschappendag(stand, week, vandaag), kaarten: kaarten(stand) }
    };
  }

  FE.gegevens.keuken = { levend, waarde, bron, ingredienten, eigenIngredienten, eetmomenten, mutaties, partijen, boodschappendag, kaarten, invoer };
})(FE);
