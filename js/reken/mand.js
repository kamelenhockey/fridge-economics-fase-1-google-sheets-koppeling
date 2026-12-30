/*
  De goedkoopste mand voor vaste tekorten.
  Ingrediënten die niets met elkaar te maken hebben worden apart opgelost (dynamisch programmeren over gehele
  verpakkingen). Koppelt een actie producten aan elkaar, dan worden die samen doorzocht (branch-and-bound).
  Beide zoeken volledig. Alleen bij extreem grote aantallen stopt het zoeken eerder, en dan staat dat in de uitkomst.

  Volgorde van kiezen: laagste kassaprijs, minste bederfelijk overschot, minste overig overschot, vaste volgorde.
*/
(function (FE) {
  'use strict';

  const { rond, naarBasis } = FE.reken.eenheden;
  const { WINKELS, prijsfout, inhoudfout, opWinkel } = FE.reken.structuur;
  const { beoordeel, groepVan } = FE.reken.acties;
  const { verpakking, tabel, groepsprijs, ondergrens } = FE.reken.prijs;

  const MAX_PAKKEN = 200;       // meer verpakkingen van één product rekent de app niet door
  const MAX_STAPPEN = 3000000;  // ruim boven alles wat een week boodschappen vraagt
  const EPS = 1e-9;

  /**
   * Welke producten doen mee, tegen welke prijs en met welke acties?
   * nodig: Map(ingredientId → aantal). → { bruikbaar: [kandidaat], ongeprijsd, controles, vervallen, volledig }
   */
  function bereid(nodig, ingredienten, artikelen, aanbiedingen, keuze) {
    const uit = { bruikbaar: [], ongeprijsd: [], controles: [], vervallen: [], volledig: true };
    artikelen.slice().sort(opWinkel).forEach(function (p) {
      if (!nodig.has(p.ingredientId) || !WINKELS[p.winkel]) return;
      const meld = function (lijst, reden, actie) {
        lijst.push({ productId: p.id, ingredientId: p.ingredientId, winkel: p.winkel, naam: p.naam, actieId: actie ? actie.id : null, reden: reden });
      };
      if (p.koppeling !== 'bevestigd') { meld(uit.controles, 'Controle nodig: past dit product bij je recept?'); return; }
      const inhoud = inhoudfout(p.inhoud) ? null : naarBasis(p.inhoud, ingredienten.get(p.ingredientId));
      if (!inhoud) { meld(uit.controles, 'Controle nodig: de inhoud van de verpakking is onduidelijk'); return; }
      const los = verpakking(p);
      if (p.geldig && (keuze.datum < p.geldig.van || keuze.datum > p.geldig.tm)) { meld(uit.ongeprijsd, 'de actieprijs geldt van ' + FE.kern.datum.kort(p.geldig.van) + ' t/m ' + FE.kern.datum.kort(p.geldig.tm)); return; }
      if (los == null) { meld(uit.ongeprijsd, prijsfout(p.prijs) || 'de prijs is niet om te rekenen'); return; }
      const k = { product: p, id: p.id, winkel: p.winkel, ingredientId: p.ingredientId, inhoud: inhoud, los: los, acties: [], groep: null };
      aanbiedingen.forEach(function (a) {
        const lid = !Array.isArray(a.productIds) || a.productIds.indexOf(p.id) !== -1;
        if (a.winkel !== p.winkel || !lid) return;
        const o = beoordeel(a, p, keuze);
        if (o.telt) k.acties.push(a); else meld(o.status === 'controle' ? uit.controles : uit.vervallen, o.reden, a);
        if (o.telt && a.stapelen) { meld(uit.controles, 'Deze actie mag stapelen. Dat rekent de app nog niet mee', a); }
      });
      k.nodig = nodig.get(p.ingredientId);
      if (Math.ceil(k.nodig / inhoud - EPS) > MAX_PAKKEN) { uit.volledig = false; meld(uit.controles, 'Te veel verpakkingen om door te rekenen'); return; }
      uit.bruikbaar.push(k);
    });

    // Delen producten een actie (samen bundelen of samen één maximum), dan horen ze bij elkaar.
    const leden = new Map();
    uit.bruikbaar.forEach(function (k) {
      k.acties.forEach(function (a) { if (!leden.has(a)) leden.set(a, []); leden.get(a).push(k); });
    });
    leden.forEach(function (ks, a) {
      if (ks.length > 1 && (a.combineren || a.maxKeer != null)) ks.forEach(function (k) { if (!k.groep) k.groep = a; });
    });
    uit.bruikbaar.forEach(function (k) {
      if (k.groep && k.acties.length > 1) uit.volledig = false; // naast een groepsactie telt nu nog geen tweede actie
      if (k.groep) k.acties = [k.groep];
      const g = Math.max.apply(null, [1].concat(k.acties.map(function (a) { return groepVan(a.regel); })));
      // Tot en met de eerstvolgende volledige bundel boven de behoefte. Nog meer kopen is nooit goedkoper.
      k.max = Math.ceil(k.nodig / k.inhoud - EPS) + g - 1;
      k.laagst = Math.min.apply(null, [k.los].concat(k.acties.map(function (a) { return ondergrens(k.los, a); }))) / k.inhoud;
      if (!k.groep) k.tabel = tabel(k.los, k.acties, k.max);
    });
    return uit;
  }

  function volgorde(a, b) { // meer van het eerste product in de vaste volgorde gaat voor
    for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (b[i] || 0) - (a[i] || 0);
    return 0;
  }
  function vergelijk(a, b) {
    if (a.cent !== b.cent) return a.cent - b.cent;
    if (Math.abs(a.bederf - b.bederf) > EPS) return a.bederf - b.bederf;
    if (Math.abs(a.overig - b.overig) > EPS) return a.overig - b.overig;
    return a.aantallen && b.aantallen ? volgorde(a.aantallen, b.aantallen) : 0;
  }

  /** Eén ingrediënt, producten zonder gedeelde actie. Exact, want alleen de gedekte hoeveelheid doet er verder toe. */
  function losEenOp(rest, ks) {
    if (rest <= 0) return { cent: 0, gedekt: 0, aantallen: ks.map(function () { return 0; }) };
    let beste = null;
    let standen = new Map([[0, { cent: 0, gedekt: 0, aantallen: [] }]]);
    ks.forEach(function (k, i) {
      const nieuw = new Map();
      const max = Math.min(k.max, Math.ceil(rest / k.inhoud - EPS) + k.max - Math.ceil(k.nodig / k.inhoud - EPS));
      standen.forEach(function (s) {
        for (let n = 0; n <= max; n++) {
          const x = { cent: s.cent + k.tabel[n].cent, gedekt: rond(s.gedekt + n * k.inhoud), aantallen: s.aantallen.concat(n) };
          if (beste && x.cent > beste.cent) continue;
          if (x.gedekt >= rest) {
            while (x.aantallen.length < ks.length) x.aantallen.push(0);
            if (!beste || x.cent < beste.cent || x.gedekt < beste.gedekt ||
              (x.gedekt === beste.gedekt && volgorde(x.aantallen, beste.aantallen) < 0)) beste = x;
          } else {
            const oud = nieuw.get(x.gedekt);
            if (!oud || x.cent < oud.cent || (x.cent === oud.cent && volgorde(x.aantallen, oud.aantallen) < 0)) nieuw.set(x.gedekt, x);
          }
        }
      });
      standen = nieuw;
    });
    return beste;
  }

  /** Ingrediënten die via acties aan elkaar vastzitten, samen oplossen. */
  function losGroepOp(ids, ks, nodig, ingredienten, teller) {
    const vast = ks.filter(function (k) { return k.groep; });
    const los = new Map(ids.map(function (id) { return [id, ks.filter(function (k) { return !k.groep && k.ingredientId === id; })]; }));
    const acties = Array.from(new Set(vast.map(function (k) { return k.groep; })));
    const onthouden = new Map();
    const aantal = new Map(ks.map(function (k) { return [k, 0]; }));
    let beste = null;

    const restVan = function (gedekt, id) { return Math.max(0, rond(nodig.get(id) - (gedekt.get(id) || 0))); };
    const losOp = function (id, rest) {
      const sleutel = id + '|' + rest;
      if (!onthouden.has(sleutel)) onthouden.set(sleutel, losEenOp(rest, los.get(id)));
      return onthouden.get(sleutel);
    };

    function blad(gedekt) {
      let cent = 0;
      const groepen = acties.map(function (a) {
        const lijst = vast.filter(function (k) { return k.groep === a; });
        const u = groepsprijs(lijst.map(function (k) { return { los: k.los, aantal: aantal.get(k) }; }), a);
        cent += u.cent;
        return { lijst: lijst, u: u };
      });
      const delen = [];
      const over = { bederf: 0, overig: 0 };
      for (const id of ids) {
        const rest = restVan(gedekt, id);
        const d = losOp(id, rest);
        if (!d) return; // met deze keuze is er te weinig
        cent += d.cent;
        delen.push({ id: id, d: d });
        over[ingredienten.get(id).bederfelijk ? 'bederf' : 'overig'] += ((gedekt.get(id) || 0) + d.gedekt - nodig.get(id)) / nodig.get(id);
      }
      const totaal = new Map(aantal);
      delen.forEach(function (x) { los.get(x.id).forEach(function (k, i) { totaal.set(k, x.d.aantallen[i]); }); });
      const x = { cent: cent, bederf: over.bederf, overig: over.overig, aantallen: ks.map(function (k) { return totaal.get(k); }), groepen: groepen };
      if (!beste || vergelijk(x, beste) < 0) beste = x;
    }

    /** Wat er minstens nog bij komt, met alle mogelijke korting meegerekend. */
    function minstensNog(i, gedekt) {
      let som = 0;
      for (const id of ids) {
        const rest = restVan(gedekt, id);
        if (rest <= 0) continue;
        let laagst = Infinity;
        for (let j = i; j < vast.length; j++) if (vast[j].ingredientId === id) laagst = Math.min(laagst, vast[j].laagst);
        los.get(id).forEach(function (k) { laagst = Math.min(laagst, k.laagst); });
        som += rest * laagst;
      }
      return som;
    }

    (function zoek(i, gedekt, minstens) {
      if (teller.stappen++ > MAX_STAPPEN) { teller.volledig = false; return; }
      const grens = minstens + minstensNog(i, gedekt);
      if (grens === Infinity || (beste && grens > beste.cent + 1e-6)) return;
      if (i === vast.length) { blad(gedekt); return; }
      const k = vast[i];
      for (let n = 0; n <= k.max; n++) {
        aantal.set(k, n);
        const g = new Map(gedekt);
        g.set(k.ingredientId, rond((gedekt.get(k.ingredientId) || 0) + n * k.inhoud));
        zoek(i + 1, g, minstens + n * k.laagst * k.inhoud);
      }
      aantal.set(k, 0);
    })(0, new Map(), 0);
    return beste;
  }

  /** Ingrediënten die via een gedeelde actie verbonden zijn, horen in één deel. */
  function delenVan(ids, ks) {
    const deel = new Map(ids.map(function (id) { return [id, id]; }));
    const perActie = new Map();
    ks.forEach(function (k) {
      if (!k.groep) return;
      if (!perActie.has(k.groep)) { perActie.set(k.groep, k.ingredientId); return; }
      const van = deel.get(k.ingredientId);
      const naar = deel.get(perActie.get(k.groep));
      ids.forEach(function (id) { if (deel.get(id) === van) deel.set(id, naar); });
    });
    const uit = new Map();
    ids.forEach(function (id) { const d = deel.get(id); if (!uit.has(d)) uit.set(d, []); uit.get(d).push(id); });
    return Array.from(uit.values());
  }

  /**
   * De goedkoopste mand uit deze kandidaten.
   * → { cent, bekendCent, volledig, bederf, overig, gekozen: [{ kandidaat, aantal, cent, delen }], ontbreekt: [ingredientId], volledigGezocht }
   * cent is null zolang er iets ontbreekt. bekendCent is dan het deel dat wel een prijs heeft.
   */
  function goedkoopste(nodig, kandidaten, ingredienten) {
    const uit = { cent: 0, bekendCent: 0, volledig: true, bederf: 0, overig: 0, gekozen: [], ontbreekt: [], volledigGezocht: true };
    const teller = { stappen: 0, volledig: true };
    const ids = Array.from(nodig.keys()).filter(function (id) {
      const kan = kandidaten.some(function (k) { return k.ingredientId === id; });
      if (!kan) uit.ontbreekt.push(id);
      return kan;
    });
    delenVan(ids, kandidaten).forEach(function (deel) {
      const ks = kandidaten.filter(function (k) { return deel.indexOf(k.ingredientId) !== -1; });
      const u = losGroepOp(deel, ks, nodig, ingredienten, teller);
      if (!u) { uit.ontbreekt = uit.ontbreekt.concat(deel); return; } // alleen mogelijk als het zoeken is afgebroken
      uit.bekendCent += u.cent;
      uit.bederf += u.bederf;
      uit.overig += u.overig;
      ks.forEach(function (k, i) {
        const n = u.aantallen[i];
        if (!n) return;
        if (!k.groep) { uit.gekozen.push({ kandidaat: k, aantal: n, cent: k.tabel[n].cent, delen: k.tabel[n].delen }); return; }
        const g = u.groepen.find(function (x) { return x.lijst.indexOf(k) !== -1; });
        const p = g.u.per[g.lijst.indexOf(k)];
        uit.gekozen.push({ kandidaat: k, aantal: n, cent: p.cent, delen: p.keer && p.cent < n * k.los ? [{ actie: k.groep, keer: p.keer, actiestuks: p.actiestuks, onzeker: p.onzeker }] : [] });
      });
    });
    uit.gekozen.sort(function (a, b) { return opWinkel(a.kandidaat, b.kandidaat); });
    uit.volledig = uit.ontbreekt.length === 0;
    uit.volledigGezocht = teller.volledig;
    uit.cent = uit.volledig ? uit.bekendCent : null;
    return uit;
  }

  FE.reken.mand = { bereid, goedkoopste, vergelijk, MAX_PAKKEN };
})(FE);
