/*
  Complete weekmenu's op volgorde zetten.

  Kandidaat { cent | null, bekendCent, volledig, ontbreekt, bederf, sleutel, lekkers, waarden: { gezond, kookwerk, afwas, variatie, voorraad, smaak } }
  Elke waarde loopt van 0 tot 1 en hoger is beter. Smaak kan hoger uitkomen: elk ding van je lijstje "lekker" telt extra mee. De prijswaarde rekenen we hier uit, want die hangt af van de goedkoopste kandidaat.
  maat { laagste, referentie } blijft gelijk zolang je vergelijkt.
*/
(function (FE) {
  'use strict';

  const { wensen, week } = FE.plan;
  const GEWOON = { ontbijt: 100, lunch: 175, diner: 350 }; // centen per persoon: ongeveer wat een gewone maaltijd kost

  function klem(x) { return Math.max(0, Math.min(1, x)); }
  /** begrens(1 − (weekprijs − laagste gevonden prijs) / max(100, 0,25 × referentiebudget), 0, 1), in centen */
  function prijswaarde(cent, maat) { return klem(1 - (cent - maat.laagste) / Math.max(100, 0.25 * maat.referentie)); }
  /**
   * Wat je lekker vindt mag iets kosten, maar niet alles. De prijswaarde stopt bij 0: daarna zou elke euro extra gratis lijken.
   * Is een menu nog duurder, dan smelten de extra punten voor je lijstje weg met hetzelfde gewicht als de prijs.
   */
  function smaakwaarde(k, standen, maat) {
    if (!k.lekkers || !standen.kosten || !k.volledig) return k.waarden.smaak;
    const teDuur = Math.max(0, (k.cent - maat.laagste) / Math.max(100, 0.25 * maat.referentie) - 1);
    return k.waarden.smaak - Math.min(k.lekkers, teDuur * standen.kosten / standen.smaak);
  }

  function score(k, standen, maat) {
    let som = 0;
    let gewicht = 0;
    wensen.IDS.forEach(function (id) {
      if (!standen[id]) return;
      gewicht += standen[id];
      som += standen[id] * (id === 'kosten' ? (k.volledig ? prijswaarde(k.cent, maat) : 0) : id === 'smaak' ? smaakwaarde(k, standen, maat) : k.waarden[id]);
    });
    return gewicht ? som / gewicht : 0;
  }

  function opSleutel(a, b) { return a.sleutel < b.sleutel ? -1 : a.sleutel > b.sleutel ? 1 : 0; }
  /** Volledig gaat voor. Dan de score, de laagste prijs, het minste bederfelijke overschot en een vaste volgorde. */
  function vergelijk(a, b, standen, maat) {
    if (a.volledig !== b.volledig) return a.volledig ? -1 : 1;
    if (wensen.soort(standen) === 'mix') {
      const s = score(b, standen, maat) - score(a, standen, maat);
      if (Math.abs(s) > 1e-9) return s;
    }
    if (!a.volledig && a.ontbreekt !== b.ontbreekt) return a.ontbreekt - b.ontbreekt;
    if (a.bekendCent !== b.bekendCent) return a.bekendCent - b.bekendCent;
    if (Math.abs(a.bederf - b.bederf) > 1e-9) return a.bederf - b.bederf;
    return opSleutel(a, b);
  }

  /** De maat voor deze verzameling: de goedkoopste volledige kandidaat, vóór elk budgetfilter. */
  function maatVan(kandidaten, referentie) {
    const vol = kandidaten.filter(function (k) { return k.volledig; });
    const laagste = vol.length ? Math.min.apply(null, vol.map(function (k) { return k.cent; })) : 0;
    return { laagste: laagste, referentie: referentie == null ? laagste : referentie };
  }
  /**
   * Waar we een prijsverschil tegen afzetten: je weekbudget, of anders wat zo'n week ongeveer kost.
   * Met alleen de laagste prijs als maat zou elke euro extra te zwaar tellen en kreeg je zeven keer hetzelfde goedkoopste gerecht.
   */
  function referentie(plan, ctx) {
    if (ctx.budget != null) return ctx.budget;
    return week.lijst(plan).reduce(function (n, m) { return m.wat === 'maken' && m.datum >= ctx.vandaag ? n + GEWOON[m.soort] * week.porties(plan, m.id) : n; }, 0) || null;
  }
  function goedkoopste(kandidaten) {
    return kandidaten.filter(function (k) { return k.volledig; }).reduce(function (g, k) { return !g || vergelijk(k, g, { kosten: 100 }, null) < 0 ? k : g; }, null);
  }

  /**
   * Kiest binnen het budget. budget null = geen grens.
   * → { status, beste, goedkoopste, tekort }
   * status: 'gevonden'      een compleet menu binnen budget
   *         'te-duur'       wel complete menu's, maar allemaal boven het budget. beste is de goedkoopste, tekort het verschil.
   *         'onvolledig'    van geen enkel menu zijn alle prijzen bekend
   *         'geen'          niets gevonden
   */
  function kies(kandidaten, standen, budget, maat) {
    const m = maat || maatVan(kandidaten, budget);
    const uit = { status: 'geen', beste: null, goedkoopste: goedkoopste(kandidaten), tekort: 0, maat: m };
    if (!kandidaten.length) return uit;
    const beste = function (lijst) { return lijst.reduce(function (b, k) { return !b || vergelijk(k, b, standen, m) < 0 ? k : b; }, null); };
    if (!uit.goedkoopste) { uit.status = 'onvolledig'; uit.beste = beste(kandidaten); return uit; }
    const binnen = kandidaten.filter(function (k) { return k.volledig && (budget == null || k.cent <= budget); });
    if (binnen.length) { uit.status = 'gevonden'; uit.beste = beste(binnen); return uit; }
    uit.status = 'te-duur';
    uit.beste = uit.goedkoopste;
    uit.tekort = uit.goedkoopste.cent - budget;
    return uit;
  }

  /**
   * Wat verandert er als je budget groter of kleiner is? Eén verzameling, één maat en dezelfde standen.
   * → [{ vanaf: kassabedrag waarbij dit menu mogelijk wordt, kandidaat }] van goedkoop naar duur. Elke stap past beter bij je standen.
   */
  function verloop(kandidaten, standen, maat) {
    const uit = [];
    kandidaten.filter(function (k) { return k.volledig; }).sort(function (a, b) { return a.cent - b.cent || vergelijk(a, b, standen, maat); }).forEach(function (k) {
      const vorige = uit[uit.length - 1];
      if (!vorige || vergelijk(k, vorige.kandidaat, standen, maat) < 0) uit.push({ vanaf: k.cent, kandidaat: k });
    });
    return uit;
  }

  FE.plan.rangschik = { prijswaarde, score, vergelijk, maatVan, referentie, kies, verloop, goedkoopste };
})(FE);
