/*
  Welke gerechten zijn nu voordelig? Hier draait de app het om: eerst kijken wat goedkoop is, dan pas een gerecht kiezen.

  Van elk gerecht met vrije plekken (js/gegevens/gerechten.js) berekenen we alle vullingen met de prijzen van nu, en houden we de beste over.
  Die gaan samen met de vaste recepten naar de planner. De planner rekent daarna de hele week precies uit, met hele verpakkingen en je voorraad.
  Dit bestand rekent alleen en geeft bij dezelfde invoer altijd hetzelfde antwoord.

  ctx: zie js/plan/zoeken.js
*/
(function (FE) {
  'use strict';

  const { ingredientId } = FE.kern.soorten;
  const { naarBasis } = FE.reken.eenheden;
  const { verpakking, ondergrens } = FE.reken.prijs;
  const { beoordeel, tekst } = FE.reken.acties;
  const { recept, geschikt, meten, week } = FE.plan;

  const AANTAL = { diner: 18, lunch: 9, ontbijt: 7 }; // zoveel van de goedkoopste
  const EXTRA = 2;     // en zoveel die gezonder, sneller of lekkerder zijn
  const PER_SJABLOON = 2;
  const PER_HOOFD = 5; // niet alleen maar gehakt
  const VERS = 0.5;    // zoveel telt de rest van een aangebroken pak mee als het kan bederven
  const DROOG = 0.15;  // en zoveel als het blijft liggen

  /** De prijs van elk ingrediënt, met de aanbiedingen die op je boodschappendag voor jou gelden. */
  function prijzen(ctx) {
    const acties = new Map();
    ctx.levering.aanbiedingen.forEach(function (a) { (a.productIds || []).forEach(function (id) { if (!acties.has(id)) acties.set(id, []); acties.get(id).push(a); }); });
    const per = new Map();
    ctx.levering.artikelen.forEach(function (p) {
      const i = ctx.ingredienten.get(p.ingredientId);
      const los = verpakking(p);
      const inhoud = i && p.koppeling === 'bevestigd' ? naarBasis(p.inhoud, i) : null;
      if (los == null || !inhoud || (p.geldig && (ctx.keuze.datum < p.geldig.van || ctx.keuze.datum > p.geldig.tm))) return;
      const x = { artikel: p, inhoud: inhoud, gewoon: los, cent: los, actie: null };
      (acties.get(p.id) || []).forEach(function (a) {
        const c = beoordeel(a, p, ctx.keuze).telt ? ondergrens(los, a) : los;
        if (c < x.cent) { x.cent = c; x.actie = a; }
      });
      x.per = x.cent / inhoud;
      if (!per.has(p.ingredientId)) per.set(p.ingredientId, []);
      per.get(p.ingredientId).push(x);
    });
    per.forEach(function (l) { l.sort(function (a, b) { return a.per - b.per || a.cent - b.cent || (a.artikel.id < b.artikel.id ? -1 : 1); }); });
    const huis = new Map();
    ctx.partijen.forEach(function (p) { const n = FE.reken.voorraad.aanwezig(p); if (n > 0) huis.set(p.ingredientId, (huis.get(p.ingredientId) || 0) + n); });

    return {
      /** Het voordeligste pak per kilo, liter of stuk, of null als er geen prijs is. */
      beste: function (id) { const l = per.get(id); return l ? l[0] : null; },
      /** → { cent: naar rato, telt: met een deel van wat je overhoudt, huis: ligt er al } of null als de prijs onbekend is */
      kost: function (id, n) {
        const rest = Math.max(0, n - (huis.get(id) || 0));
        if (!rest) return { cent: 0, telt: 0, huis: true };
        const l = per.get(id);
        if (!l) return null;
        const rato = rest * l[0].per;
        const heel = l.reduce(function (m, x) { return Math.min(m, Math.ceil(rest / x.inhoud - 1e-9) * x.cent); }, Infinity);
        const w = ctx.ingredienten.get(id).bederfelijk ? VERS : DROOG;
        return { cent: rato, telt: rato + w * Math.max(0, heel - rato), huis: false };
      }
    };
  }

  /** Wat kost dit recept per persoon, naar rato van wat je uit elk pak gebruikt? → { cent, waarom: [{ id, naam, winkel, actie: tekst }] } of null als een prijs ontbreekt */
  function perPersoon(r, eters, ctx, bron) {
    const p = bron || prijzen(ctx);
    let cent = 0;
    const waarom = [];
    for (const h of recept.hoeveelheden(r, eters)) {
      const i = ctx.ingredienten.get(h.ingredientId);
      const n = i ? naarBasis(h.hoeveelheid, i) : null;
      const k = n == null ? null : p.kost(h.ingredientId, n);
      if (!k) return null;
      cent += k.cent;
      const b = k.huis ? null : p.beste(h.ingredientId);
      if (k.huis && ctx.partijen.some(function (x) { return x.ingredientId === h.ingredientId && !x.basis; })) waarom.push({ id: h.ingredientId, naam: i.naam, huis: true, winst: 1e6 });
      if (b && b.actie) waarom.push({ id: h.ingredientId, naam: i.naam, winkel: b.artikel.winkel, actie: tekst(b.actie), winst: n * (b.gewoon - b.cent) / b.inhoud });
    }
    waarom.sort(function (a, b) { return b.winst - a.winst; });
    return { cent: Math.round(cent / eters), waarom: waarom };
  }

  /** Alle vullingen van één sjabloon op prijs, met wat jij wel en niet eet. → [{ keuze, telt }] */
  function vullingen(s, p, ctx, eters, mag) {
    const G = FE.gegevens.gerechten;
    const voorkeur = ctx.profiel.voorkeur.ingredient;
    const weeg = function (regel) {
      const id = ingredientId(regel[0]);
      const k = mag(regel[0]) ? p.kost(id, regel[3] ? Math.ceil(regel[1] * eters - 1e-9) : regel[1] * eters) : null;
      return k && k.telt * (voorkeur[id] === 'liever' ? 1.6 : voorkeur[id] === 'favoriet' ? 0.8 : 1) + (voorkeur[id] === 'liever' ? 40 * eters : 0);
    };
    let vast = 0;
    for (const x of s.vast) { const k = weeg(x); if (k == null) return []; vast += k; }
    const plekken = Object.keys(s.kies);
    let uit = [{ keuze: {}, telt: vast }];
    plekken.forEach(function (plek) {
      const kan = s.kies[plek].map(function (naam) { return { naam: naam, telt: weeg(G.regel(s, plek, naam)) }; }).filter(function (x) { return x.telt != null; });
      const nieuw = [];
      uit.forEach(function (v) { kan.forEach(function (x) { const k = Object.assign({}, v.keuze); k[plek] = x.naam; nieuw.push({ keuze: k, telt: v.telt + x.telt }); }); });
      uit = nieuw;
    });
    return uit.filter(function (v) { return G.past(s, v.keuze); }).map(function (v) { v.sleutel = plekken.map(function (x) { return v.keuze[x]; }).join('.'); return v; })
      .sort(function (a, b) { return a.telt - b.telt || (a.sleutel < b.sleutel ? -1 : 1); });
  }

  /**
   * De voordeligste gerechten per maaltijdsoort, het goedkoopst eerst. Alleen met de prijslijsten van nu: zonder prijzen valt er niets te kiezen.
   * De vaste recepten doen gewoon mee op prijs.
   * o: { per: zoveel per sjabloon, kan(recept, soort): past het in je keuken en je tijd, term: zoek op naam of ingrediënt }
   * → [{ r: recept, telt: centen per persoon, met een deel van wat je overhoudt }]
   */
  function zoek(ctx, soort, o) {
    if (!ctx.levering.live) return [];
    const G = FE.gegevens.gerechten;
    const p = (o && o.prijzen) || prijzen(ctx);
    const eters = ctx.profiel.eters;
    const eetbaar = new Map();
    const mag = function (naam) {
      if (!eetbaar.has(naam)) {
        let ok = true;
        const i = ctx.ingredienten.get(ingredientId(naam));
        geschikt.etenswaar({ id: '', ingredienten: [{ ingredientId: ingredientId(naam), aantal: 1, eenheid: i ? i.eenheid : 'g' }] }, ctx, function () { ok = false; }, []);
        eetbaar.set(naam, ok);
      }
      return eetbaar.get(naam);
    };
    const uit = [];
    const term = o && o.term ? o.term.toLowerCase() : '';
    const raakt = function (r) { return !term || r.naam.toLowerCase().indexOf(term) !== -1 || r.ingredienten.some(function (x) { const i = ctx.ingredienten.get(x.ingredientId); return !!i && i.naam.toLowerCase().indexOf(term) !== -1; }); };
    G.SJABLONEN.forEach(function (s) {
      if ((s.soort || 'diner') !== soort) return;
      const vast = (s.naam + ' ' + s.vast.map(function (x) { return x[0]; }).join(' ')).toLowerCase();
      const kan = function (keuze) { return !term || vast.indexOf(term) !== -1 || Object.keys(keuze).some(function (x) { return keuze[x].toLowerCase().indexOf(term) !== -1; }); };
      const gekozen = [];
      for (const v of vullingen(s, p, ctx, eters, mag)) {
        if (gekozen.length >= ((o && o.per) || PER_SJABLOON)) break;
        // Een tweede keuze moet echt anders zijn: andere groente en ander vlees, of wat er ook op die plekken hoort.
        // Zoek je op een ingrediënt, dan mag dat ingrediënt natuurlijk vaker.
        const anders = Object.keys(s.kies).filter(function (x) { return x !== 'basis' && x !== 'bonen' && x !== 'graan'; });
        if (gekozen.some(function (g) { return anders.some(function (x) { return g.keuze[x] === v.keuze[x] && !(term && v.keuze[x].toLowerCase().indexOf(term) !== -1); }); })) continue;
        if (!kan(v.keuze)) continue;
        const ruw = G.vul(s, v.keuze);
        const r = ruw && recept.maak(G.lees(ruw.id), null);
        if (!r || !raakt(r) || ctx.profiel.voorkeur.recept[r.id] === 'nooit' || (o && o.kan && !o.kan(r, soort))) continue;
        gekozen.push(v);
        uit.push({ r: r, telt: v.telt / eters });
      }
    });
    ctx.recepten.forEach(function (ruw) {
      if (ruw.soorten.indexOf(soort) === -1 || ruw.sjabloon || ctx.profiel.voorkeur.recept[ruw.id] === 'nooit') return;
      let beste = null;
      recept.manieren(ruw).forEach(function (r) {
        if (o && o.kan && !o.kan(r, soort)) return;
        let telt = 0;
        for (const h of recept.hoeveelheden(r, eters)) {
          const i = ctx.ingredienten.get(h.ingredientId);
          const n = i && mag(i.naam) ? naarBasis(h.hoeveelheid, i) : null;
          const k = n == null ? null : p.kost(h.ingredientId, n);
          if (!k) return;
          telt += k.telt;
        }
        if (!beste || telt / eters < beste.telt) beste = { r: r, telt: telt / eters };
      });
      if (beste && raakt(beste.r)) uit.push(beste);
    });
    uit.sort(function (a, b) { return a.telt - b.telt || (a.r.id < b.r.id ? -1 : 1); });
    return uit;
  }

  /**
   * De recepten waaruit de planner kiest: de goedkoopste van nu, en een paar die op een ander doel uitblinken.
   * plan: het weekmenu, zodat we alleen gerechten nemen die op minstens één plek passen.
   */
  function kandidaten(ctx, plan) {
    if (!ctx.levering.live) return null;
    const p = prijzen(ctx);
    const plekken = plan ? week.lijst(plan).filter(function (m) { return m.wat === 'maken' && !m.klaar && m.datum >= ctx.vandaag; }) : [];
    const kan = function (r, soort) {
      const hier = plekken.filter(function (m) { return m.soort === soort; });
      return hier.length ? hier.some(function (m) { return week.beoordeel(plan, m.id, r, ctx).ok; }) : !geschikt.past(r, ctx.profiel.eters, ctx.profiel.keuken.spullen).redenen.length;
    };
    return week.SOORTEN.reduce(function (uit, soort) {
      const alle = zoek(ctx, soort, { prijzen: p, kan: kan });
      const mee = new Set();
      const hoofd = new Map();
      alle.forEach(function (x) { const n = hoofd.get(x.r.hoofd) || 0; if (mee.size < AANTAL[soort] && n < PER_HOOFD) { mee.add(x); hoofd.set(x.r.hoofd, n + 1); } });
      const top = function (punten) { alle.filter(function (x) { return !mee.has(x); }).map(function (x) { return { x: x, n: punten(x.r) }; }).sort(function (a, b) { return b.n - a.n || a.x.telt - b.x.telt; }).slice(0, EXTRA).forEach(function (y) { mee.add(y.x); }); };
      top(function (r) { return meten.voeding(r, soort, ctx.profiel, ctx.ingredienten).score; });
      top(function (r) { return meten.smaak(r, ctx.profiel, ctx.ingredienten).score; });
      top(function (r) { return -(r.tijd.actief + 2 * r.afwas.length); });
      return uit.concat(alle.filter(function (x) { return mee.has(x); }));
    }, []).map(function (x) { return x.r.sjabloon ? FE.gegevens.gerechten.lees(x.r.id) : ctx.recepten.find(function (r) { return r.id === x.r.id; }); });
  }

  FE.plan.kansen = { prijzen, perPersoon, zoek, kandidaten, AANTAL };
})(FE);
