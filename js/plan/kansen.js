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
  const LEKKER = { ontbijt: 5, lunch: 7, diner: 14 }; // zoveel extra gerechten met wat jij lekker vindt
  const COMFORT = { ontbijt: 3, lunch: 5, diner: 12 }; // en zoveel comfortgerechten, als je die wilt
  const PER_COMFORT = 2;
  const VLEES = 12;    // en zoveel met vlees of vis, als je dat wilt
  const PER_VLEES = 3; // waarvan hooguit zoveel met bijvoorbeeld kip
  const PER_SJABLOON = 2;
  const PER_HOOFD = 5; // niet alleen maar gehakt
  const VERS = 0.5;    // zoveel telt de rest van een aangebroken pak mee als het kan bederven
  const DROOG = 0.15;  // en zoveel als het blijft liggen
  const POGINGEN = 60; // past een gerecht na zoveel vullingen nog niet in je keuken of je tijd, dan slaan we het over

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

  /**
   * De vullingen van één sjabloon, het goedkoopst eerst, met wat jij wel en niet eet. Geeft ze één voor één: { keuze, telt }.
   * Zo hoeven we van de tienduizenden combinaties alleen de voorste echt te maken.
   */
  function* vullingen(s, p, ctx, eters, mag, met) {
    const G = FE.gegevens.gerechten;
    const voorkeur = ctx.profiel.voorkeur.ingredient;
    const weeg = function (regel) {
      const id = ingredientId(regel[0]);
      const k = mag(regel[0]) ? p.kost(id, regel[3] ? Math.ceil(regel[1] * eters - 1e-9) : regel[1] * eters) : null;
      return k && k.telt * (voorkeur[id] === 'liever' ? 1.6 : voorkeur[id] === 'favoriet' ? 0.8 : 1) + (voorkeur[id] === 'liever' ? 40 * eters : 0);
    };
    let vast = 0;
    for (const x of s.vast) { const k = weeg(x); if (k == null) return; vast += k; }
    const plekken = Object.keys(s.kies);
    // Per plek de keuzes op prijs. Een vulling is een rij nummers: overal nummer 0 is de goedkoopste.
    const kan = plekken.map(function (plek) {
      return (met && met[plek] || s.kies[plek]).map(function (naam) { return { naam: naam, telt: weeg(G.regel(s, plek, naam)) }; }).filter(function (x) { return x.telt != null; })
        .sort(function (a, b) { return a.telt - b.telt || (a.naam < b.naam ? -1 : 1); });
    });
    if (kan.some(function (l) { return !l.length; })) return;
    const maak = function (nr, vanaf) {
      const v = { nr: nr, vanaf: vanaf, telt: nr.reduce(function (n, x, i) { return n + kan[i][x].telt; }, vast), sleutel: nr.map(function (x, i) { return kan[i][x].naam; }).join('.') };
      return v;
    };
    const eerder = function (a, b) { return a.telt - b.telt || (a.sleutel < b.sleutel ? -1 : 1); };
    // Een wachtrij met steeds de goedkoopste vooraan. Vanuit elke vulling maken we de volgende: op één plek één stapje duurder.
    const rij = [maak(plekken.map(function () { return 0; }), 0)];
    const erin = function (v) { let i = rij.push(v) - 1; while (i) { const b = (i - 1) >> 1; if (eerder(rij[b], v) <= 0) break; rij[i] = rij[b]; i = b; } rij[i] = v; };
    const eruit = function () {
      const eerste = rij[0];
      const v = rij.pop();
      if (!rij.length) return eerste;
      let i = 0;
      for (;;) { let k = 2 * i + 1; if (k >= rij.length) break; if (k + 1 < rij.length && eerder(rij[k + 1], rij[k]) < 0) k++; if (eerder(v, rij[k]) <= 0) break; rij[i] = rij[k]; i = k; }
      rij[i] = v;
      return eerste;
    };
    while (rij.length) {
      const v = eruit();
      for (let i = v.vanaf; i < plekken.length; i++) if (v.nr[i] + 1 < kan[i].length) { const nr = v.nr.slice(); nr[i]++; erin(maak(nr, i)); }
      const keuze = {};
      plekken.forEach(function (plek, i) { keuze[plek] = kan[i][v.nr[i]].naam; });
      if (G.past(s, keuze)) yield { keuze: keuze, telt: v.telt };
    }
  }

  /**
   * De voordeligste gerechten per maaltijdsoort, het goedkoopst eerst. Alleen met de prijslijsten van nu: zonder prijzen valt er niets te kiezen.
   * De vaste recepten doen gewoon mee op prijs.
   * o: { per: zoveel per sjabloon, kan(recept, soort): past het in je keuken en je tijd, term: zoek op naam of ingrediënt,
   *      eters: voor hoeveel mensen, anders het aantal uit je profiel,
   *      ding: { soort, id }: alleen gerechten met dit ding dat je lekker vindt, zie js/gegevens/lekker.js. { soort: 'vlees' }: alles met vlees of vis }
   * → [{ r: recept, telt: centen per persoon, met een deel van wat je overhoudt }]
   */
  function zoek(ctx, soort, o) {
    if (!ctx.levering.live) return [];
    const G = FE.gegevens.gerechten;
    const p = (o && o.prijzen) || prijzen(ctx);
    const eters = (o && o.eters) || ctx.profiel.eters;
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
    const vraag = o && o.ding && o.ding.soort === 'ingredient' ? o.ding.id : null;
    /** Vleesvervangers laten we weg, behalve als je er hier zelf naar vraagt. */
    const wil = function (naam) {
      const id = ingredientId(naam);
      return !FE.plan.wensen.vervanger(id, ctx.profiel) || (!!term && naam.toLowerCase().indexOf(term) !== -1) || (!!vraag && (vraag === id || FE.plan.wensen.valtOnder(vraag, id)));
    };
    const neem = function (naam) { return mag(naam) && wil(naam); };
    const met = o && o.ding ? metDing(ctx, o.ding) : null;
    const raakt = function (r) { return o && o.ding && !heeftDing(ctx, r, o.ding) ? false : !term || r.naam.toLowerCase().indexOf(term) !== -1 || r.ingredienten.some(function (x) { const i = ctx.ingredienten.get(x.ingredientId); return !!i && i.naam.toLowerCase().indexOf(term) !== -1; }); };
    G.SJABLONEN.forEach(function (s) {
      if ((s.soort || 'diner') !== soort || FE.plan.wensen.nooit(s, ctx.profiel.voorkeur)) return;
      const vast = (s.naam + ' ' + s.vast.map(function (x) { return x[0]; }).join(' ')).toLowerCase();
      const kan = function (keuze) { return !term || vast.indexOf(term) !== -1 || Object.keys(keuze).some(function (x) { return keuze[x].toLowerCase().indexOf(term) !== -1; }); };
      const gekozen = [];
      // Een tweede keuze moet echt anders zijn: andere groente en ander vlees, of wat er ook op die plekken hoort.
      const anders = Object.keys(s.kies).filter(function (x) { return G.BIJZAAK.indexOf(x) === -1; });
      let pogingen = 0;
      if (term && vast.indexOf(term) === -1 && !Object.keys(s.kies).some(function (x) { return s.kies[x].some(function (n) { return n.toLowerCase().indexOf(term) !== -1; }); })) return;
      const alleen = met ? met(s) : true;
      if (!alleen) return;
      for (const v of vullingen(s, p, ctx, eters, neem, alleen)) {
        if (gekozen.length >= ((o && o.per) || PER_SJABLOON)) break;
        // Zoek je op een ingrediënt, dan mag dat ingrediënt natuurlijk vaker.
        if (gekozen.some(function (g) { return anders.some(function (x) { return g.keuze[x] === v.keuze[x] && !(term && v.keuze[x].toLowerCase().indexOf(term) !== -1) && !(alleen !== true && alleen[x]); }); })) continue;
        if (!kan(v.keuze)) continue;
        if (++pogingen > POGINGEN + gekozen.length) break;
        const ruw = G.vul(s, v.keuze);
        const r = ruw && recept.maak(G.lees(ruw.id), null);
        if (!r || !raakt(r) || FE.plan.wensen.oordeel(r, ctx.profiel.voorkeur) === 'nooit' || (o && o.kan && !o.kan(r, soort))) continue;
        gekozen.push(v);
        uit.push({ r: r, telt: v.telt / eters });
      }
    });
    ctx.recepten.forEach(function (ruw) {
      if (ruw.soorten.indexOf(soort) === -1 || ruw.sjabloon || ctx.profiel.voorkeur.recept[ruw.id] === 'nooit' || FE.plan.wensen.nooit(ruw, ctx.profiel.voorkeur)) return;
      const zelf = ruw.eigen || FE.plan.wensen.oordeel(ruw, ctx.profiel.voorkeur) === 'favoriet' || (o && o.ding && o.ding.id === ruw.id);
      let beste = null;
      recept.manieren(ruw).forEach(function (r) {
        if (o && o.kan && !o.kan(r, soort)) return;
        let telt = 0;
        for (const h of recept.hoeveelheden(r, eters)) {
          const i = ctx.ingredienten.get(h.ingredientId);
          const n = i && mag(i.naam) && (zelf || wil(i.naam)) ? naarBasis(h.hoeveelheid, i) : null;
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

  /** Welke gerechten met vrije plekken passen bij dit ding? → met(sjabloon): false slaat over, true mag alles, { plek: [namen] } alleen met deze ingrediënten op die plek */
  function metDing(ctx, ding) {
    const id = ding.id;
    if (ding.soort === 'vlees') {
      const is = function (naam) { return meten.isVlees(ctx.ingredienten.get(ingredientId(naam))); };
      return function (s) {
        if (s.vast.some(function (x) { return is(x[0]); })) return true;
        const plek = Object.keys(s.kies).find(function (x) { return s.kies[x].some(is); });
        if (!plek) return false;
        const m = {};
        m[plek] = s.kies[plek].filter(is);
        return m;
      };
    }
    if (ding.soort === 'recept') { const d = id.split(':'); return function (s) { return d[0] === 'gerecht' && d.length === 2 && s.id === d[1]; }; }
    if (ding.soort === 'gerecht' && id !== 'comfort') return function (s) { return s.gerecht === id || (s.ook || []).indexOf(id) !== -1; };
    if (ding.soort === 'keuken') return function (s) { return s.keuken === id; };
    if (ding.soort === 'smaak') return function (s) { return s.smaken.indexOf(id) !== -1; };
    const T = FE.gegevens.gerechten.TABEL;
    if (ding.soort === 'gerecht') { // comfortfood: dezelfde lasagne met linzen hoort daar niet bij
      const licht = FE.gegevens.comfortGerechten.LICHT;
      return function (s) { return (s.ook || []).indexOf(id) !== -1 && (s.hoofd || !s.kies.eiwit ? true : { eiwit: s.kies.eiwit.filter(function (n) { return licht.indexOf(T.eiwit[n].hoofd) === -1; }) }); };
    }
    const hoofd = id.indexOf('hoofd:') === 0 ? id.slice(6) : null;
    const groep = id.indexOf('groep:') === 0 ? id.slice(6) : null;
    const hoort = function (naam) { const i = ingredientId(naam); return groep ? ((ctx.ingredienten.get(i) || {}).dier || []).indexOf(groep) !== -1 : i === id; };
    return function (s) {
      if (hoofd ? s.hoofd === hoofd : s.vast.some(function (x) { return hoort(x[0]); })) return true;
      for (const plek of Object.keys(s.kies)) {
        const l = s.kies[plek].filter(function (n) { return hoofd ? (T[plek] && T[plek][n] || {}).hoofd === hoofd : hoort(n); });
        if (l.length) { const m = {}; m[plek] = l; return m; }
      }
      return false;
    };
  }
  /** Zit dit ding echt in dit recept? */
  function heeftDing(ctx, r, ding) {
    if (ding.soort === 'vlees') return meten.vlees(r, ctx.ingredienten);
    if (ding.soort === 'smaak') return r.smaken.indexOf(ding.id) !== -1;
    const v = { recept: {}, gerecht: {}, ingredient: {}, keuken: {}, smaak: {} };
    v[ding.soort][ding.id] = 'favoriet';
    return meten.lekker(r, { voorkeur: v }, ctx.ingredienten).length > 0;
  }
  /** Alles wat je lekker vindt → [{ soort, id }], altijd in dezelfde volgorde */
  function dingen(voorkeur) {
    return ['recept', 'gerecht', 'ingredient', 'keuken'].reduce(function (uit, soort) {
      return uit.concat(Object.keys(voorkeur[soort]).filter(function (id) { return voorkeur[soort][id] === 'favoriet'; }).sort().map(function (id) { return { soort: soort, id: id }; }));
    }, []);
  }
  /**
   * Bij elk ding dat je lekker vindt het voordeligste gerecht, ook als dat niet bij de allergoedkoopste hoort. Anders zou zalm of lasagne nooit langskomen.
   * → [{ r, telt }] hooguit o.max per maaltijdsoort, om de beurt van elk ding één
   */
  function lekker(ctx, soort, o) {
    const max = (o && o.max) || LEKKER[soort];
    const uit = dingen(ctx.profiel.voorkeur).map(function (d) { return zoek(ctx, soort, Object.assign({ per: 1 }, o, { ding: d })).slice(0, 3); });
    const klaar = new Map();
    for (let n = 0; n < 3; n++) uit.forEach(function (l) { if (l[n] && klaar.size < max && !klaar.has(l[n].r.id)) klaar.set(l[n].r.id, l[n]); });
    return Array.from(klaar.values());
  }
  const PER_DING = 6; // zoveel vullingen per gerecht. Het scherm Goedkope gerechten kijkt net zo ver, zodat de prijzen kloppen met elkaar.
  /** Wat kost dit ding nu, op zijn goedkoopst? Eerst het avondeten, dan de lunch, dan het ontbijt. → { r, soort, cent } of null */
  function vanaf(ctx, ding, bron) {
    const p = bron || prijzen(ctx);
    for (const soort of ['diner', 'lunch', 'ontbijt']) {
      const l = zoek(ctx, soort, { prijzen: p, per: PER_DING, ding: ding }).map(function (x) { return { r: x.r, soort: soort, cent: perPersoon(x.r, ctx.profiel.eters, ctx, p).cent }; });
      if (l.length) return l.reduce(function (a, b) { return b.cent < a.cent ? b : a; });
    }
    return null;
  }

  /**
   * De recepten waaruit de planner kiest: de goedkoopste van nu, en een paar die op een ander doel uitblinken.
   * plan: het weekmenu, zodat we alleen gerechten nemen die op minstens één plek passen.
   */
  function kandidaten(ctx, plan) {
    if (!ctx.levering.live) return null;
    const p = prijzen(ctx);
    const eters = (plan && plan.eters) || ctx.profiel.eters;
    const plekken = plan ? week.lijst(plan).filter(function (m) { return m.wat === 'maken' && !m.klaar && m.datum >= ctx.vandaag; }) : [];
    const kan = function (r, soort) {
      const hier = plekken.filter(function (m) { return m.soort === soort; });
      return hier.length ? hier.some(function (m) { return week.beoordeel(plan, m.id, r, ctx).ok; }) : !geschikt.past(r, eters, ctx.profiel.keuken.spullen).redenen.length;
    };
    return week.SOORTEN.reduce(function (uit, soort) {
      const alle = zoek(ctx, soort, { prijzen: p, kan: kan, eters: eters });
      const mee = new Set();
      const hoofd = new Map();
      alle.forEach(function (x) { const n = hoofd.get(x.r.hoofd) || 0; if (mee.size < AANTAL[soort] && n < PER_HOOFD) { mee.add(x); hoofd.set(x.r.hoofd, n + 1); } });
      const top = function (punten) { alle.filter(function (x) { return !mee.has(x); }).map(function (x) { return { x: x, n: punten(x.r) }; }).sort(function (a, b) { return b.n - a.n || a.x.telt - b.x.telt; }).slice(0, EXTRA).forEach(function (y) { mee.add(y.x); }); };
      top(function (r) { const k = perPersoon(r, eters, ctx, p); return k ? -k.cent : -Infinity; }); // zuinig als de rest van het pak ook opgaat, dus als je het vaker eet
      top(function (r) { return meten.voeding(r, soort, ctx.profiel, ctx.ingredienten).score; });
      top(function (r) { return meten.smaak(r, ctx.profiel, ctx.ingredienten).score; });
      top(function (r) { return -(r.tijd.actief + 2 * r.afwas.length); });
      const erin = alle.filter(function (x) { return mee.has(x); });
      lekker(ctx, soort, { prijzen: p, kan: kan, eters: eters }).forEach(function (x) { if (!erin.some(function (y) { return y.r.id === x.r.id; })) erin.push(x); });
      const wil = plekken.filter(function (m) { return m.soort === soort; }).length;
      if (meten.comfortDoel(ctx.profiel, soort, wil)) {
        const per = {}; // van elke soort een paar, anders is het alleen maar friet
        zoek(ctx, soort, { prijzen: p, kan: kan, eters: eters, per: 1, ding: { soort: 'gerecht', id: 'comfort' } }).filter(function (x) { const c = meten.comfort(x.r); per[c] = (per[c] || 0) + 1; return per[c] <= PER_COMFORT; }).slice(0, COMFORT[soort])
          .forEach(function (x) { if (!erin.some(function (y) { return y.r.id === x.r.id; })) erin.push(x); });
      }
      if (meten.vleesDoel(ctx.profiel, soort, wil)) {
        const per = {};
        zoek(ctx, soort, { prijzen: p, kan: kan, eters: eters, per: 1, ding: { soort: 'vlees' } }).filter(function (x) { per[x.r.hoofd] = (per[x.r.hoofd] || 0) + 1; return per[x.r.hoofd] <= PER_VLEES; }).slice(0, VLEES)
          .forEach(function (x) { if (!erin.some(function (y) { return y.r.id === x.r.id; })) erin.push(x); });
      }
      return uit.concat(erin);
    }, []).map(function (x) { return x.r.sjabloon ? FE.gegevens.gerechten.lees(x.r.id) : ctx.recepten.find(function (r) { return r.id === x.r.id; }); });
  }

  FE.plan.kansen = { prijzen, perPersoon, zoek, kandidaten, lekker, dingen, vanaf, PER_DING, AANTAL };
})(FE);
