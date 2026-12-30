/*
  Eén vast menu, drie manden: alles bij AH, alles bij Jumbo en vrij kiezen.
  Dit is de enige berekening. Het voorbeeld, je eigen week, de gekopieerde bon en de tests roepen allemaal bereken() aan.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const { rond } = FE.reken.eenheden;
  const { WINKELS } = FE.reken.structuur;
  const { tekst } = FE.reken.acties;
  const { bereid, goedkoopste, vergelijk } = FE.reken.mand;

  function perIngredient(regels, veld) {
    const m = new Map();
    regels.forEach(function (r) { m.set(r.ingredientId, rond((m.get(r.ingredientId) || 0) + r[veld])); });
    return m;
  }

  /**
   * invoer: { ingredienten: [Ingredient], eetmomenten, partijen, levering: Levering, keuze: Keuze }
   * Een eetmoment met alleenVoorraad: true gaat voor bij de voorraad, maar hoort niet op deze bon.
   * → {
   *   keuze, behoefte, toewijzingen, tekorten: [{ ingredientId, aantal }], eersteTekort: datum | null,
   *   problemen: [tekst]          de invoer klopt nog niet, dus er zijn geen bedragen
   *   controles, vervallen, ongeprijsd   wat niet is meegeteld, met de reden
   *   manden: { ah, jumbo, vrij } zie maakMand
   *   voordeel: { cent, winkel } | null  van vrij kiezen, tegenover de goedkoopste volledige winkel
   *   claim: 'laagste' | 'laagste-bekende' | null
   * }
   */
  function bereken(invoer) {
    const ingredienten = new Map(invoer.ingredienten.map(function (i) { return [i.id, i]; }));
    const levering = invoer.levering;
    const keuze = { datum: invoer.keuze.datum, kaarten: Object.assign({}, invoer.keuze.kaarten) };
    const behoefte = FE.reken.behoefte.bepaal(invoer.eetmomenten, ingredienten);
    const problemen = behoefte.problemen.map(function (p) { return p.tekst; });
    const goed = invoer.partijen.filter(function (p) {
      const fout = ingredienten.has(p.ingredientId) ? FE.reken.voorraad.fout(p) : 'dit ingrediënt is onbekend';
      if (fout) problemen.push('Controleer je voorraad ' + (ingredienten.has(p.ingredientId) ? ingredienten.get(p.ingredientId).naam.toLowerCase() : '') + ': ' + fout + '.');
      return !fout;
    });
    const verdeling = FE.reken.voorraad.verdeel(behoefte.regels, goed);
    const elders = new Set(invoer.eetmomenten.filter(function (m) { return m.alleenVoorraad; }).map(function (m) { return m.id; }));
    const hier = function (r) { return !elders.has(r.eetmomentId); };
    const tekorten = verdeling.tekorten.filter(hier);
    const vraag = behoefte.regels.filter(hier);
    const nodig = perIngredient(tekorten, 'aantal');
    const eersteTekort = tekorten.reduce(function (d, t) { return !d || t.datum < d ? t.datum : d; }, null);

    if (!datum.isDatum(keuze.datum)) problemen.push('Kies de dag waarop je boodschappen doet.');
    else if (eersteTekort && keuze.datum > eersteTekort) {
      problemen.push('Je kookt al op ' + datum.kort(eersteTekort) + '. Doe je boodschappen uiterlijk die dag.');
    }

    const uit = {
      keuze: keuze, behoefte: vraag, toewijzingen: verdeling.toewijzingen.filter(hier), over: verdeling.over,
      tekorten: Array.from(nodig, function (x) { return { ingredientId: x[0], aantal: x[1] }; }),
      eersteTekort: eersteTekort, problemen: problemen, controles: [], vervallen: [], ongeprijsd: [],
      manden: { ah: null, jumbo: null, vrij: null }, voordeel: null, claim: null, volledigGezocht: true
    };
    if (problemen.length) return uit;

    const k = bereid(nodig, ingredienten, levering.artikelen, levering.aanbiedingen, keuze);
    Object.assign(uit, { controles: k.controles, vervallen: k.vervallen, ongeprijsd: k.ongeprijsd });
    const uitVoorraad = restVoorraad(goed, verdeling.over, vraag);
    const ruw = {};
    Object.keys(WINKELS).forEach(function (w) {
      ruw[w] = goedkoopste(nodig, k.bruikbaar.filter(function (x) { return x.winkel === w; }), ingredienten);
    });
    ruw.vrij = goedkoopste(nodig, k.bruikbaar, ingredienten);
    // Een volledige mand bij één winkel is altijd ook een vrije keuze.
    Object.keys(WINKELS).forEach(function (w) {
      if (ruw[w].volledig && (!ruw.vrij.volledig || vergelijk(ruw[w], ruw.vrij) < 0)) ruw.vrij = ruw[w];
    });
    ['ah', 'jumbo', 'vrij'].forEach(function (soort) { uit.manden[soort] = maakMand(soort, ruw[soort], nodig, ingredienten, uitVoorraad); });

    const vol = Object.keys(WINKELS).filter(function (w) { return ruw[w].volledig; }).sort(function (a, b) { return ruw[a].cent - ruw[b].cent; });
    if (ruw.vrij.volledig && vol.length) uit.voordeel = { cent: ruw[vol[0]].cent - ruw.vrij.cent, winkel: vol[0] };
    uit.volledigGezocht = k.volledig && Object.keys(ruw).every(function (s) { return ruw[s].volledigGezocht; });
    if (ruw.vrij.volledig) {
      const zeker = uit.volledigGezocht && !uit.controles.length && !uit.ongeprijsd.length &&
        Object.keys(WINKELS).every(function (w) { return (levering.dekking || {})[w] === 'volledig'; });
      uit.claim = zeker ? 'laagste' : 'laagste-bekende';
    }
    return uit;
  }

  /** Wat er na dit menu nog in huis ligt en dan nog goed is. */
  function restVoorraad(partijen, over, regels) {
    const laatste = regels.reduce(function (d, r) { return r.datum > d ? r.datum : d; }, '');
    const m = new Map();
    const basis = new Set(partijen.filter(function (p) { return p.basis; }).map(function (p) { return p.ingredientId; })); // altijd in huis: geen restant
    partijen.forEach(function (p) {
      if (p.basis) return;
      if (!p.gebruikVoor || p.gebruikVoor >= laatste) m.set(p.ingredientId, rond((m.get(p.ingredientId) || 0) + over.get(p.id)));
    });
    return { over: m, nodig: Array.from(new Set(regels.map(function (r) { return r.ingredientId; }))).filter(function (id) { return !basis.has(id); }) };
  }

  /**
   * De mand zoals het scherm, de gekopieerde bon en latere fasen hem krijgen:
   * { soort, cent | null, bekendCent, volledig, winkels, ontbreekt: [{ ingredientId, aantal }],
   *   regels: [{ productId, winkel, artikelnummer, ingredientId, naam, variant, aantal, inhoud, hoeveelheid, cent, volCent, korting,
   *              acties: [{ actieId, tekst, keer, actiestuks }], onzeker, bron }],
   *   resten: [{ ingredientId, naam, eenheid, uitAankoop, uitVoorraad, totaal }] }
   * aantal is wat je meeneemt, dus met de gratis verpakkingen erbij.
   */
  function maakMand(soort, m, nodig, ingredienten, voorraad) {
    const gekocht = new Map();
    const regels = m.gekozen.map(function (g) {
      const p = g.kandidaat.product;
      const hoeveel = rond(g.aantal * g.kandidaat.inhoud);
      gekocht.set(p.ingredientId, rond((gekocht.get(p.ingredientId) || 0) + hoeveel));
      return {
        productId: p.id, winkel: p.winkel, artikelnummer: p.artikelnummer || null, ingredientId: p.ingredientId, naam: p.naam,
        variant: p.variant || null, aantal: g.aantal, inhoud: p.inhoud, hoeveelheid: hoeveel, cent: g.cent,
        volCent: g.aantal * g.kandidaat.los, korting: g.aantal * g.kandidaat.los - g.cent,
        acties: g.delen.map(function (d) { return { actieId: d.actie.id, tekst: tekst(d.actie), keer: d.keer, actiestuks: d.actiestuks }; }),
        onzeker: g.delen.some(function (d) { return d.onzeker; }), bron: (p.herkomst || {}).bron || null, prijsVan: (p.herkomst || {}).gecontroleerd || null
      };
    });
    return {
      soort: soort, cent: m.cent, bekendCent: m.bekendCent, volledig: m.volledig, regels: regels,
      winkels: Object.keys(WINKELS).filter(function (w) { return regels.some(function (r) { return r.winkel === w; }); }),
      ontbreekt: m.ontbreekt.map(function (id) { return { ingredientId: id, aantal: nodig.get(id) }; }),
      resten: voorraad.nodig.map(function (id) {
        const i = ingredienten.get(id);
        const koop = gekocht.has(id) ? rond(gekocht.get(id) - nodig.get(id)) : 0;
        const huis = voorraad.over.get(id) || 0;
        return { ingredientId: id, naam: i.naam, eenheid: i.eenheid, uitAankoop: koop, uitVoorraad: huis, totaal: rond(koop + huis) };
      })
    };
  }

  FE.reken.bereken = bereken;
})(FE);
