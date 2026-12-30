/*
  Mijn weken: wat je echt kocht, kookte en at. Rekent alleen met bevestigde gebeurtenissen en hun bewaarde bedragen.
  Een nieuwe winkelprijs verandert hier dus niets. De bedragen staan naast elkaar en worden nooit bij elkaar opgeteld,
  want dezelfde euro kan in twee vergelijkingen zitten.
*/
(function (FE) {
  'use strict';

  const { datum, soorten } = FE.kern;
  const { naarBasis } = FE.reken.eenheden;
  const { keuken } = FE.gegevens;
  const { levend, waarde } = keuken;

  /**
   * Wat kostten de ingrediënten van dit gerecht? Alleen als van alles de betaalde prijs bekend is.
   * Basisproducten tellen niet mee en staan er apart bij.
   * → { cent (niet afgerond) | null, onbekend: [ingredientId], basis: [ingredientId] }
   */
  function kosten(stand, ingredienten, b) {
    const uit = { cent: 0, onbekend: [], basis: b.basis || [] };
    const mist = function (id) { if (uit.onbekend.indexOf(id) === -1) uit.onbekend.push(id); };
    b.gebruikt.forEach(function (g) {
      const p = g.partijId && waarde(stand, g.partijId);
      const a = p && p.aankoopId ? waarde(stand, p.aankoopId) : null;
      const i = ingredienten.get(g.ingredientId);
      const inhoud = a && a.betaaldCent != null && a.inhoud ? naarBasis(a.inhoud, i) : null;
      const n = naarBasis({ aantal: g.aantal, eenheid: g.eenheid }, i);
      if (!inhoud || n == null) mist(g.ingredientId); else uit.cent += a.betaaldCent * n / (inhoud * a.aantal);
    });
    (b.tekort || []).forEach(function (g) { mist(g.ingredientId); });
    if (uit.onbekend.length) uit.cent = null;
    return uit;
  }

  /**
   * De vergelijking met één winkel. Alleen aankopen waarvan het bedrag van toen bekend is.
   * → { winkel, refCent, betaaldCent, cent (onder nul: je betaalde meer), volledig } of null
   */
  function vergelijking(rondes, aankopen) {
    const per = new Map(aankopen.map(function (r) { return [r.recordId, r.velden]; }));
    const gebruikt = new Set();
    const som = {};
    let betaald = 0;
    // Overlappen twee apparaten elkaar, dan telt alleen de grootste aankoop.
    rondes.slice().sort(function (a, b) { return b.velden.aankopen.length - a.velden.aankopen.length || (a.recordId < b.recordId ? -1 : 1); }).forEach(function (r) {
      const ids = r.velden.aankopen;
      const ref = r.velden.referentie || {};
      const geschikt = ids.length && ids.every(function (id) { return per.has(id) && per.get(id).betaaldCent != null && !gebruikt.has(id); });
      if (!geschikt || !Object.keys(ref).some(function (w) { return ref[w] != null; })) return;
      ids.forEach(function (id) { gebruikt.add(id); betaald += per.get(id).betaaldCent; });
      Object.keys(soorten.WINKELNAAM).forEach(function (w) { som[w] = som[w] === null || ref[w] == null ? null : (som[w] || 0) + ref[w]; });
    });
    const vol = Object.keys(som).filter(function (w) { return som[w] != null; }).sort(function (a, b) { return som[a] - som[b] || (a < b ? -1 : 1); });
    if (!vol.length) return null;
    return { winkel: vol[0], refCent: som[vol[0]], betaaldCent: betaald, cent: som[vol[0]] - betaald, volledig: aankopen.every(function (r) { return !r.velden.productId || gebruikt.has(r.recordId); }) };
  }

  /** Alles van één week, eventueel alleen de dagen van van tot en met tm. */
  function week(stand, maandag, van, tm) {
    const binnen = function (r) { return r.velden.week === maandag && (!van || r.velden.datum >= van) && (!tm || r.velden.datum <= tm); };
    const opDag = function (a, b) { return a.velden.datum < b.velden.datum ? -1 : a.velden.datum > b.velden.datum ? 1 : a.recordId < b.recordId ? -1 : 1; };
    const pak = function (type) { return levend(stand, type).filter(binnen).sort(opDag); };
    const ing = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i]; }));
    const aankopen = pak('aankoop');
    const uit = { week: maandag, aankopen: aankopen, bereidingen: [], gegeten: pak('gegeten'), betaaldCent: 0, onbekend: 0, perWinkel: {}, korting: { cent: 0, regels: 0, van: aankopen.length }, voorraadCent: null, porties: { gegeten: 0, bekend: 0, cent: 0 }, basis: [], recepten: [], benut: [] };
    const zet = function (l, x) { if (x && l.indexOf(x) === -1) l.push(x); };
    aankopen.forEach(function (r) {
      const v = r.velden;
      if (v.betaaldCent == null) { uit.onbekend++; return; }
      uit.betaaldCent += v.betaaldCent;
      uit.perWinkel[v.winkel] = (uit.perWinkel[v.winkel] || 0) + v.betaaldCent;
      if (v.normaalCent != null) { uit.korting.cent += Math.max(0, v.normaalCent - v.betaaldCent); uit.korting.regels++; }
    });
    const rondes = pak('ronde');
    uit.vergelijking = vergelijking(rondes, aankopen);
    rondes.forEach(function (r) { if (r.velden.voorraadCent != null && r.velden.aankopen.some(function (id) { return waarde(stand, id); })) uit.voorraadCent = Math.max(uit.voorraadCent || 0, r.velden.voorraadCent); });

    // Een portie telt als gegeten op de dag dat je haar at. Een restje kost evenveel als de portie van die avond.
    const eet = function (b, n) {
      const k = kosten(stand, ing, b);
      uit.porties.gegeten += n;
      if (k.cent == null || !b.porties) return k;
      uit.porties.bekend += n;
      uit.porties.cent += k.cent / b.porties * n;
      k.basis.forEach(function (id) { if (uit.basis.indexOf(id) === -1) uit.basis.push(id); });
      return k;
    };
    uit.bereidingen = pak('bereiding').map(function (r) {
      const v = r.velden;
      zet(uit.recepten, v.receptId || v.naam);
      (v.eerstOp || []).forEach(function (id) { zet(uit.benut, id); }); // stond bij "Eerst opmaken" en is echt gebruikt
      const k = eet(v, Math.min(v.eters == null ? v.porties : v.eters, v.porties));
      return { record: r, naam: v.naam, datum: v.datum, porties: v.porties, eters: v.eters, perPortieCent: k.cent == null || !v.porties ? null : Math.round(k.cent / v.porties), onbekend: k.onbekend };
    });
    levend(stand, 'verbruik').forEach(function (r) {
      const v = r.velden;
      if (v.eerstOp && v.reden === 'gegeten' && datum.maandagVan(v.datum) === maandag && (!van || v.datum >= van) && (!tm || v.datum <= tm)) zet(uit.benut, v.ingredientId);
    });
    uit.gegeten.forEach(function (r) { const b = waarde(stand, r.velden.bereidingId); if (b) eet(b, r.velden.porties); else uit.porties.gegeten += r.velden.porties; });
    uit.porties.gemiddeldCent = uit.porties.bekend ? Math.round(uit.porties.cent / uit.porties.bekend) : null;
    return uit;
  }

  /** De weken met iets erin, nieuwste eerst. van en tm zijn dagen, of null voor alles. */
  function weken(stand, van, tm) {
    const alle = new Set();
    ['aankoop', 'bereiding', 'gegeten'].forEach(function (t) {
      levend(stand, t).forEach(function (r) { if ((!van || r.velden.datum >= van) && (!tm || r.velden.datum <= tm)) alle.add(r.velden.week); });
    });
    return Array.from(alle).sort().reverse().map(function (w) { return week(stand, w, van, tm); });
  }

  /** soort: 'week' | 'maand' | 'kwartaal' → [van, tm] */
  function periode(soort, vandaag) {
    if (soort === 'week') { const m = datum.maandagVan(vandaag); return [m, datum.verschuif(m, 6)]; }
    return [datum.verschuif(vandaag, soort === 'maand' ? -30 : -91), vandaag];
  }

  /** Elk bedrag apart opgeteld over de weken. Er is bewust geen totaal van de verschillende voordelen. */
  function samen(lijst) {
    const uit = { betaaldCent: 0, onbekend: 0, kortingCent: 0, vergelijkCent: null, porties: { gegeten: 0, bekend: 0, cent: 0, gemiddeldCent: null }, gekookt: 0, recepten: new Set(), benut: 0, kortingRegels: 0, regels: 0 };
    lijst.forEach(function (w) {
      uit.betaaldCent += w.betaaldCent; uit.onbekend += w.onbekend; uit.kortingCent += w.korting.cent; uit.gekookt += w.bereidingen.length;
      uit.kortingRegels += w.korting.regels; uit.regels += w.korting.van; uit.benut += w.benut.length;
      w.recepten.forEach(function (x) { uit.recepten.add(x); });
      if (w.vergelijking) uit.vergelijkCent = (uit.vergelijkCent || 0) + w.vergelijking.cent;
      ['gegeten', 'bekend', 'cent'].forEach(function (n) { uit.porties[n] += w.porties[n]; });
    });
    uit.recepten = uit.recepten.size;
    if (uit.porties.bekend) uit.porties.gemiddeldCent = Math.round(uit.porties.cent / uit.porties.bekend);
    return uit;
  }

  FE.gegevens.historie = { week, weken, periode, samen, kosten };
})(FE);
