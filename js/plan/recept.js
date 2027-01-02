/* Eén recept uitrekenen: varianten, hoeveelheden, tijd en voeding. Rekent alleen; weet niets van je week of je scherm. */
(function (FE) {
  'use strict';

  const { ingredientId } = FE.kern.soorten;
  const { rond, naarBasis } = FE.reken.eenheden;

  function ingredientregels(lijst) {
    return lijst.map(function (x) {
      return { ingredientId: x.ingredientId || ingredientId(x[0]), aantal: x.aantal || x[1], eenheid: x.eenheid || x[2], heel: x.heel === true || x[3] === 'heel' };
    });
  }

  const gemaakt = new WeakMap();
  /** Het volledig uitgewerkte recept, met of zonder variant. Een onbekende variant geeft null. */
  function maak(recept, variantId) {
    let per = gemaakt.get(recept);
    if (!per) gemaakt.set(recept, per = new Map());
    const sleutel = variantId || '';
    if (!per.has(sleutel)) per.set(sleutel, bouw(recept, variantId));
    return per.get(sleutel);
  }
  function bouw(recept, variantId) {
    const v = variantId ? (recept.varianten || []).find(function (x) { return x.id === variantId; }) : null;
    if (variantId && !v) return null;
    let lijst = recept.ingredienten;
    if (v && v.wissel) lijst = lijst.map(function (x) { return v.wissel[x[0]] || x; });
    const uit = Object.assign({}, recept, v, { id: recept.id, versie: recept.versie, variant: variantId || null, soortVariant: v ? v.soort : null });
    uit.ingredienten = ingredientregels(lijst);
    uit.gerecht = [uit.gerecht].concat(uit.ookGerecht || []);
    delete uit.varianten; delete uit.wissel; delete uit.soort;
    return uit;
  }

  /** Alle manieren om dit recept te maken: eerst de gewone. */
  function manieren(recept) {
    return [maak(recept, null)].concat((recept.varianten || []).map(function (v) { return maak(recept, v.id); }));
  }

  /** Hoeveelheden voor zoveel porties. Eieren, sneetjes en wraps gaan naar boven naar hele stuks. */
  function hoeveelheden(r, porties) {
    return r.ingredienten.map(function (x) {
      const n = rond(x.aantal * porties / r.porties);
      return { ingredientId: x.ingredientId, hoeveelheid: { aantal: x.heel ? Math.ceil(n - 1e-9) : n, eenheid: x.eenheid } };
    });
  }

  /** Meer eters geeft alleen het extra werk van dit recept, geen vermenigvuldiging. Elke extra ronde kost wel de volle rondetijd. */
  function tijd(r, porties, rondes) {
    if (!r.tijd || r.tijd.actief == null) return { actief: null, totaal: null };
    const erbij = (r.tijd.extra || 0) * Math.max(0, porties - r.porties * (r.groter || 1));
    const extraRondes = Math.max(0, (rondes || 1) - 1);
    const ronde = r.ronde ? r.ronde.minuten : 0;
    return {
      actief: Math.round(r.tijd.actief + erbij + extraRondes),
      totaal: r.tijd.totaal == null ? null : Math.round(Math.max(r.tijd.totaal + erbij + extraRondes * ronde, (rondes || 1) * ronde))
    };
  }

  /**
   * Schatting per persoon. ingredienten: Map(id → ingrediënt). Ontbreekt een waarde voor meer dan 5 gram, dan is het geheel onbekend (null).
   * → { kcal, eiwit, vezels, groente, fruit, volkoren, peulvrucht }
   */
  function voeding(r, ingredienten) {
    const som = { kcal: 0, eiwit: 0, vezels: 0, groente: 0, fruit: 0 };
    const uit = { volkoren: false, peulvrucht: false };
    r.ingredienten.forEach(function (x) {
      const i = ingredienten.get(x.ingredientId);
      const inGram = i && gram(x, i);
      const per = inGram == null ? null : inGram / r.porties;
      ['kcal', 'eiwit', 'vezels'].forEach(function (n) {
        const w = i && i.voeding ? i.voeding[n] : null;
        if (per != null && per <= 5 && w == null) return;
        som[n] = som[n] == null || w == null || per == null ? null : som[n] + w * per / 100;
      });
      ['groente', 'fruit'].forEach(function (n) {
        if (!i || !('telt' in i) || (i.telt === n && per == null)) som[n] = null;
        else if (i.telt === n && som[n] != null) som[n] += per;
      });
      if (i && i.volkoren) uit.volkoren = true;
      if (i && i.peulvrucht) uit.peulvrucht = true;
    });
    Object.keys(som).forEach(function (n) { uit[n] = som[n] == null ? null : n === 'eiwit' || n === 'vezels' ? Math.round(som[n]) : Math.round(som[n] / 5) * 5; });
    return uit;
  }
  function gram(x, i) {
    if (x.eenheid === 'g' || x.eenheid === 'ml') return x.aantal;
    if (x.eenheid === 'stuks') return i.weegt ? x.aantal * i.weegt : null;
    return naarBasis(x, i);
  }

  /** De stappen met de juiste hoeveelheden erin. tekst(ingredientId, hoeveelheid) → "100 g penne" */
  const DEEL = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
  /** Zoals je het zegt: "½ courgette", "2 sneetjes brood", "150 g penne". i: het ingrediënt, h: { aantal, eenheid } */
  const ENKEL = { Uien: ['ui', 'uien'], 'Rode uien': ['rode ui', 'rode uien'], Sjalotten: ['sjalot', 'sjalotten'], Bosui: ['bosui', 'bosuien'], Tomaten: ['tomaat', 'tomaten'], Cherrytomaten: ['cherrytomaat', 'cherrytomaten'], Komkommer: ['komkommer', 'komkommers'],
    Wortels: ['wortel', 'wortels'], Aardappelen: ['aardappel', 'aardappelen'], Broccoli: ['broccoli', 'broccoli’s'], Bloemkool: ['bloemkool', 'bloemkolen'], Spitskool: ['spitskool', 'spitskolen'], Prei: ['prei', 'preien'], Venkel: ['venkel', 'venkels'], Pastinaak: ['pastinaak', 'pastinaken'] };
  function inWoorden(i, h) {
    const naam = (i && i.naam ? i.naam : 'onbekend').toLowerCase();
    const stuk = i && (i.stuk || ENKEL[i.naam]);
    if (h.eenheid !== 'stuks' || !stuk) return FE.reken.eenheden.alsTekst(h.aantal, h.eenheid) + ' ' + naam;
    const heel = Math.floor(h.aantal);
    const deel = DEEL[Math.round((h.aantal - heel) * 1000) / 1000];
    const n = deel ? (heel || '') + deel : h.aantal.toLocaleString('nl-NL', { maximumFractionDigits: 2 });
    const woord = stuk[h.aantal <= 1 ? 0 : 1];
    const zelf = !i.stuk || stuk.some(function (w) { return w === naam || naam.indexOf(w) === 0; });
    return n + '\u00a0' + woord + (zelf ? '' : ' ' + naam);
  }

  function stappen(r, porties, tekst) {
    const per = new Map(hoeveelheden(r, porties).map(function (x) { return [x.ingredientId, x.hoeveelheid]; }));
    return (r.stappen || []).map(function (s) {
      return s.replace(/\{([^}]+)\}/g, function (heel, naam) { const id = ingredientId(naam); return per.has(id) ? tekst(id, per.get(id)) : naam.toLowerCase(); });
    });
  }

  FE.plan.recept = { maak, manieren, hoeveelheden, tijd, voeding, stappen, inWoorden };
})(FE);
