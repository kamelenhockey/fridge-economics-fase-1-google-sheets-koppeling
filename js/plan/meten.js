/*
  Zeven doelen meten. De ruwe getallen blijven altijd bewaard voor de uitleg.
  Een onbekende waarde levert nooit punten op.
*/
(function (FE) {
  'use strict';

  const recept = FE.plan.recept;
  const { geschikt, wensen } = FE.plan;

  // Hoeveel telt als "volop" per persoon? Alleen om gerechten met elkaar te vergelijken.
  const GROENTE = { ontbijt: 100, lunch: 100, diner: 200 };
  const EIWIT = { ontbijt: 15, lunch: 20, diner: 30 };
  const GRAAN = ['havermout', 'muesli', 'brood', 'wraps', 'pitabroodjes', 'naanbrood', 'crackers', 'penne', 'volkoren-penne', 'fusilli', 'macaroni', 'spaghetti', 'volkoren-spaghetti', 'lasagnebladen', 'gnocchi', 'mie', 'noedels', 'couscous', 'bulgur', 'quinoa', 'rijst', 'zilvervliesrijst',
    'verse-pasta', 'gevulde-pasta', 'tagliatelle', 'linguine', 'farfalle', 'rigatoni', 'orzo', 'volkoren-fusilli', 'volkoren-macaroni', 'vermicelli', 'risottorijst', 'sushirijst', 'parelcouscous', 'polenta', 'rijstnoedels', 'udonnoedels', 'rijstvellen', 'voorgekookte-rijst',
    'wit-brood', 'roggebrood', 'stokbrood', 'ciabatta', 'turks-brood', 'afbakbroodjes', 'hamburgerbroodjes', 'beschuit', 'rijstwafels', 'rotivellen', 'pizzabodems', 'pizzadeeg', 'tacoschelpen', 'granola', 'cornflakes'].map(function (x) { return 'ingredient:' + x; });

  function klem(x) { return Math.max(0, Math.min(1, x)); }

  /** Punten voor voeding, met de onderdelen erbij. → { score, voeding } */
  function voeding(r, soort, profiel, ingredienten) {
    const v = recept.voeding(r, ingredienten);
    const wil = function (n) { return (profiel.voeding.wensen || []).indexOf(n) !== -1; };
    let som = 0;
    let gewicht = 0;
    const tel = function (g, w) { gewicht += g; som += g * klem(w); };
    tel(wil('groente') ? 4 : 2, (soort === 'diner' ? v.groente || 0 : (v.groente || 0) + (v.fruit || 0)) / GROENTE[soort]);
    if (r.ingredienten.some(function (x) { return GRAAN.indexOf(x.ingredientId) !== -1; })) tel(wil('volkoren') ? 2 : 1, v.volkoren ? 1 : 0);
    if (soort !== 'ontbijt') tel(wil('peulvrucht') ? 2 : 1, v.peulvrucht ? 1 : 0);
    if (wil('eiwit')) tel(3, (v.eiwit || 0) / EIWIT[soort]);
    geschikt.doelen(r, soort, profiel, ingredienten).forEach(function (d) { if (!d.verplicht) tel(2, d.gehaald ? 1 : d.bekend && d.min ? d.waarde / d.min * 0.8 : 0); });
    return { score: som / gewicht, voeding: v };
  }

  /** Hoe goed past dit bij je smaak? 0,5 is "prima". → { score, redenen: [tekst] } */
  function smaak(r, profiel, ingredienten) {
    const v = profiel.voorkeur;
    const redenen = [];
    let s = 0.5;
    const o = wensen.oordeel(r, v);
    if (o === 'favoriet') { s += 0.35; redenen.push('favoriet gerecht'); }
    if (o === 'liever') { s -= 0.4; redenen.push('dit wil je minder vaak'); }
    let plus = 0;
    let min = 0;
    r.ingredienten.forEach(function (x) {
      const i = ingredienten.get(x.ingredientId);
      let w = v.ingredient[x.ingredientId];
      if (!w && i && i.dier) w = i.dier.map(function (d) { return v.ingredient['groep:' + d]; }).find(Boolean);
      if (w === 'favoriet') { plus += 0.15; redenen.push('met ' + i.naam.toLowerCase()); }
      if (w === 'liever') { min += 0.2; redenen.push('liever geen ' + i.naam.toLowerCase()); }
    });
    const alles = v.ingredient['hoofd:' + r.hoofd];
    if (alles === 'favoriet') { plus += 0.15; redenen.push(wensen.HOOFD['hoofd:' + r.hoofd].toLowerCase()); }
    if (alles === 'liever' || alles === 'nooit') min += 0.2;
    s += Math.min(plus, 0.3) - Math.min(min, 0.4);
    const groep = function (kaart, ids, stap, namen) {
      ids.forEach(function (id) {
        if (kaart[id] === 'favoriet') { s += stap; redenen.push(namen === wensen.KEUKENS ? namen[id] : namen[id].toLowerCase()); }
        if (kaart[id] === 'liever') s -= stap;
      });
    };
    groep(v.keuken, [r.keuken], 0.15, wensen.KEUKENS);
    groep(v.gerecht, r.gerecht, 0.15, wensen.GERECHTEN);
    groep(v.smaak, r.smaken, 0.08, wensen.SMAKEN);
    if (profiel.pit != null) s -= r.pit > profiel.pit ? 0.15 * (r.pit - profiel.pit) : r.gerecht.indexOf('brood') === -1 && r.pit > 0 ? 0.04 * (profiel.pit - r.pit) : 0;
    const g = FE.plan.leren.verschuiving(r, profiel);
    s += g.som;
    if (g.recept > 0.05) redenen.push('dit vond je eerder lekker');
    if (g.algemeen > 0.03) redenen.push('lijkt op wat je vaker lekker vond');
    return { score: klem(s), redenen: redenen };
  }

  /** Wat van je lijstje "lekker" zit hierin? → ['gerecht:lasagne', 'ingredient:zalmfilet', ...] */
  function lekker(r, profiel, ingredienten) {
    const v = profiel.voorkeur;
    const uit = [];
    if (v.recept[r.id] === 'favoriet') uit.push(r.id);
    if (r.sjabloon && v.recept['gerecht:' + r.sjabloon] === 'favoriet') uit.push('gerecht:' + r.sjabloon);
    r.gerecht.forEach(function (g) { if (v.gerecht[g] === 'favoriet') uit.push('soort:' + g); });
    if (v.ingredient['hoofd:' + r.hoofd] === 'favoriet') uit.push('hoofd:' + r.hoofd);
    r.ingredienten.forEach(function (x) {
      const i = ingredienten.get(x.ingredientId);
      if (v.ingredient[x.ingredientId] === 'favoriet') uit.push(x.ingredientId);
      else if (i && i.dier) i.dier.forEach(function (d) { if (v.ingredient['groep:' + d] === 'favoriet' && uit.indexOf('groep:' + d) === -1) uit.push('groep:' + d); });
    });
    if (v.keuken[r.keuken] === 'favoriet') uit.push('keuken:' + r.keuken);
    return uit;
  }
  // Zoveel cent per persoon mag een gerecht van je lijstje duurder zijn dan het voordeligste, bij de gewone prioriteiten. Het eerste in een week het meest.
  // Elk volgend gerecht telt alleen als het iets ánders van je lijstje is. Drie keer hetzelfde telt dus één keer.
  const TREDE = { ontbijt: [60, 40, 30, 20], lunch: [125, 90, 60, 40, 30], diner: [450, 200, 150, 100, 75, 50, 50] };
  function som(lijst, n) { return lijst.slice(0, n).reduce(function (a, b) { return a + b; }, 0); }
  function lekkerCenten(soort, n) { return som(TREDE[soort], n); }

  // Comfortfood werkt net zo, maar dan tot het aantal avonden dat jij koos. Bij de lunch ongeveer half zo vaak en bij het ontbijt hooguit een paar keer.
  const COMFORT = { ontbijt: [50, 40, 30], lunch: [100, 90, 80, 70], diner: [300, 300, 275, 250, 225, 200, 200] };
  const NOGEENS = { ontbijt: 10, lunch: 20, diner: 75 };
  const TEVEEL = { ontbijt: 40, lunch: 70, diner: 175 }; // en zoveel gaat eraf voor elke keer méér dan je wilt
  const DEEL = { ontbijt: 1 / 3, lunch: 1 / 2, diner: 1 };
  const TROOST = ['friet', 'pannenkoek', 'pizza', 'taco', 'pasta', 'tosti'];
  /** Welk soort comfortfood is dit? Alles met friet is hetzelfde soort: drie avonden friet is geen afwisseling. → 'friet', 'pasta', 'pizza'… of null */
  function comfort(r) { return r.gerecht.indexOf('comfort') === -1 ? null : TROOST.find(function (g) { return r.gerecht.indexOf(g) !== -1; }) || r.gerecht[0]; }
  /** Hoe vaak komt er comfortfood in deze week? aantal: zoveel maaltijden van deze soort staan er in het menu. */
  function comfortDoel(profiel, soort, aantal) {
    const v = profiel.voorkeur.gerecht.comfort;
    return !profiel.comfort || v === 'liever' || v === 'nooit' ? 0 : Math.round(profiel.comfort * DEEL[soort] * aantal / 7);
  }
  /**
   * soorten: zoveel verschillende soorten comfortfood, keer: zoveel maaltijden zijn dat samen, doel: zo vaak wil je het. Twee keer hetzelfde telt ook, maar minder.
   * lijstje: zoveel van die soorten staan ook op je lijstje. Die krijgen daar al punten voor en tellen hier dus half. Van je lijstje krijg je nooit te veel: uitLijstje maaltijden.
   */
  function comfortCenten(soort, soorten, keer, doel, lijstje, uitLijstje) {
    const n = Math.min(soorten, doel);
    const half = Math.min(lijstje || 0, n) * COMFORT[soort][0] / 2;
    return Math.max(0, som(COMFORT[soort], n) - half + NOGEENS[soort] * (Math.min(keer, doel) - n) - TEVEEL[soort] * Math.min(keer - (uitLijstje || 0), Math.max(0, keer - doel)));
  }

  // Vlees of vis werkt ook zo, alleen 's avonds en zonder dat het steeds iets anders hoeft te zijn. Vaker dan je koos mag altijd.
  const VLEES = [300, 275, 250, 225, 200, 175, 150];
  const SMAAKMAKER = ['Ansjovis', 'Oestersaus', 'Vissaus', 'Kippenbouillon', 'Runderbouillon', 'Visbouillon']; // maken van groentesoep nog geen vleesgerecht
  function isVlees(i) { return !!i && !!i.dier && (i.dier.indexOf('vlees') !== -1 || i.dier.indexOf('vis') !== -1) && SMAAKMAKER.indexOf(i.naam) === -1; }
  /** Zit er echt vlees of vis in dit gerecht? */
  function vlees(r, ingredienten) { return r.ingredienten.some(function (x) { return isVlees(ingredienten.get(x.ingredientId)); }); }
  /** Op hoeveel van deze avonden wil je vlees of vis? Niet als je vegetarisch eet of allebei uitsloot. */
  function vleesDoel(profiel, soort, aantal) {
    const v = profiel.voorkeur.ingredient;
    return soort !== 'diner' || !profiel.vlees || (profiel.dieet || 'alles') !== 'alles' || (v['groep:vlees'] === 'nooit' && v['groep:vis'] === 'nooit') ? 0 : Math.round(profiel.vlees * aantal / 7);
  }
  function vleesCenten(keer, doel) { return som(VLEES, Math.min(keer, doel)); }

  /** Kookwerk in punten: actieve minuten plus de zwaarte van snijden en techniek. Boven je kookzin telt het werk zwaarder. */
  function kookwerk(r, b, kookzin, erbij) {
    const actief = (b.tijd.actief == null ? 60 : b.tijd.actief) + (erbij || 0); // onbekend levert geen voordeel op
    const zin = wensen.KOOKZIN[kookzin] || wensen.KOOKZIN.normaal;
    const punten = actief + 2 * (r.snijwerk || 0) + 3 * (r.techniek || 0);
    return zin.actief == null ? punten * 0.6 : punten + Math.max(0, actief - zin.actief);
  }

  /** Alles wat bij het koken vuil wordt, plus bakjes om in te bewaren of mee te nemen. */
  function afwas(b, bakjes, erbij) { return b.afwas.length + bakjes + (erbij || 0); }

  /**
   * Afwisseling binnen elke maaltijdsoort, 0 tot 1. groepen: [{ gerechten: [{ familie, keuken, hoofd, bereiding }], mogelijk, telt }]
   * Een ontbijt dat je bewust elke dag hetzelfde wilt, telt niet mee.
   */
  function variatie(groepen) {
    let som = 0;
    let gewicht = 0;
    groepen.forEach(function (g) {
      const n = g.gerechten.length;
      if (!g.telt || n < 2) return;
      const w = function (veld, max) { return spreiding(g.gerechten.map(function (x) { return x[veld]; }), max); };
      let buren = 0;
      for (let i = 1; i < n; i++) buren += (g.gerechten[i].hoofd !== g.gerechten[i - 1].hoofd ? 0.5 : 0) + (g.gerechten[i].keuken !== g.gerechten[i - 1].keuken ? 0.5 : 0);
      som += n * (0.5 * w('familie', g.mogelijk) + 0.2 * w('keuken', 4) + 0.15 * w('bereiding', 4) + 0.15 * buren / (n - 1));
      gewicht += n;
    });
    return gewicht ? som / gewicht : 1;
  }
  /** Kans dat twee willekeurige maaltijden verschillen, afgezet tegen het beste dat met 'max' soorten kan. Vijf keer hetzelfde is 0. */
  function spreiding(waarden, max) {
    const n = waarden.length;
    const per = new Map();
    waarden.forEach(function (x) { per.set(x, (per.get(x) || 0) + 1); });
    let gelijk = 0;
    per.forEach(function (c) { gelijk += c * (c - 1); });
    const soorten = Math.min(n, Math.max(1, max));
    const klein = Math.floor(n / soorten);
    const groter = n % soorten;
    const minst = groter * (klein + 1) * klein + (soorten - groter) * klein * (klein - 1);
    const hoogst = n * (n - 1) - minst;
    return hoogst ? klem((n * (n - 1) - gelijk) / hoogst) : 1;
  }

  // Pasta blijft pasta, welke vorm je ook neemt. Brood telt niet mee: dat eet je vaak bij de lunch en soms ook bij de soep.
  const BASIS = { pasta: 'penne volkoren-penne fusilli macaroni spaghetti volkoren-spaghetti lasagnebladen gnocchi verse-pasta gevulde-pasta tagliatelle linguine farfalle rigatoni orzo volkoren-fusilli volkoren-macaroni linzenpasta', noedels: 'mie noedels rijstnoedels udonnoedels', rijst: 'rijst zilvervliesrijst risottorijst sushirijst voorgekookte-rijst', couscous: 'couscous bulgur quinoa parelcouscous', aardappel: 'aardappelen zoete-aardappelen krieltjes friet zoete-aardappelfriet aardappelpartjes aardappelschijfjes aardappelkroketjes aardappelpuree rosti' };
  const BASISVAN = new Map();
  Object.keys(BASIS).forEach(function (b) { BASIS[b].split(' ').forEach(function (id) { BASISVAN.set('ingredient:' + id, b); }); });
  const NIETS = ['brood', 'eenpans', 'pap', 'comfort'];
  /**
   * Hoeveel lijken twee gerechten op elkaar? Voor lunch en avondeten op één dag.
   * 3 = hetzelfde gerecht, 2 = dezelfde soort (twee keer soep of pasta), 1 = hetzelfde hoofdingrediënt (twee keer kip of rijst), 0 = echt anders
   */
  function lijktOp(a, b) {
    if (a.id === b.id || a.familie === b.familie) return 3;
    if (a.gerecht.some(function (x) { return NIETS.indexOf(x) === -1 && b.gerecht.indexOf(x) !== -1; })) return 2;
    if (a.hoofd === b.hoofd && a.hoofd !== 'brood') return 1;
    const basis = function (r) { return r.ingredienten.map(function (x) { return BASISVAN.get(x.ingredientId); }).filter(Boolean); };
    const bij = basis(b);
    return basis(a).some(function (x) { return bij.indexOf(x) !== -1; }) ? 1 : 0;
  }

  FE.plan.meten = { voeding, smaak, kookwerk, afwas, variatie, klem, lijktOp, lekker, lekkerCenten, comfort, comfortDoel, comfortCenten, isVlees, vlees, vleesDoel, vleesCenten };
})(FE);
