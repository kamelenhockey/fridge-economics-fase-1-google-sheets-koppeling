/*
  "Mijn plannen zijn veranderd": eerst de directe gevolgen, daarna alleen opnieuw kiezen wat echt moet.
  Rekent alleen. Wat al is gekocht, gekookt of gegeten, blijft staan zoals het is.

  Wijziging: { soort: 'elders', id } | { soort: 'gasten', id, eters } | { soort: 'tijd', id, minuten } | { soort: 'verplaats', id, naar } | { soort: 'los', id }
  Iets opgemaakt buiten het plan verandert je voorraad. Dat zit al in de context die je meegeeft.
*/
(function (FE) {
  'use strict';

  const { week: W, zoeken, planner, rangschik } = FE.plan;
  const { datum } = FE.kern;

  /** Welke maaltijden kun je nog veranderen? */
  function toekomst(plan, ctx) { return W.lijst(plan).filter(function (m) { return m.datum >= ctx.vandaag && !m.klaar && !(m.vooraf && datum.verschuif(m.datum, -1) < ctx.vandaag); }); }
  function naamVan(plan, id) {
    const m = W.moment(plan, id);
    if (m.wat === 'rest') { const b = m.van && W.moment(plan, m.van); return 'restje' + (b && b.recept ? ' ' + b.recept.naam.toLowerCase() : ''); }
    return m.recept ? m.recept.naam.toLowerCase() : 'nog geen gerecht';
  }

  /**
   * De directe gevolgen, nog zonder iets nieuws te kiezen.
   * → { plan, open: [id], gevolgen: [{ id, tekst }], conflicten: [{ id, tekst, los }] }
   * open: plekken waar een nieuw gerecht moet komen. los: true als je het zelf kunt oplossen door het vaste gerecht los te maken.
   */
  function gevolgen(plan, wijzigingen, ctx) {
    const uit = { plan: plan, open: [], gevolgen: [], conflicten: [] };
    const zeg = function (id, tekst) { uit.gevolgen.push({ id: id, tekst: tekst }); };
    const maakOpen = function (id) { if (uit.open.indexOf(id) === -1) uit.open.push(id); uit.plan = W.zet(uit.plan, id, { wat: 'maken', recept: null, van: null, vooraf: false, vast: false }); };
    const mag = new Set(toekomst(plan, ctx).map(function (m) { return m.id; }));
    const zelf = new Set(); // hier koos jij zelf iets, dus daar zetten we niets anders neer
    const fout = function (id, tekst) { uit.conflicten.push({ id: id, tekst: tekst, los: false }); };

    wijzigingen.filter(function (w) { return w.soort === 'los'; }).forEach(function (w) { uit.plan = W.zet(uit.plan, w.id, { vast: false }); });
    wijzigingen.forEach(function (w) {
      if (w.soort === 'los') return;
      if (!mag.has(w.id) || (w.soort === 'verplaats' && !mag.has(w.naar))) { fout(w.id, hoofd(W.naamVan(mag.has(w.id) ? w.naar : w.id)) + ' is al geweest of gekookt. Dat verandert niet meer.'); return; }
      const m = W.moment(uit.plan, w.id);
      if (w.soort === 'elders') {
        const resten = W.restenVan(uit.plan, w.id);
        if (m.wat === 'rest' && m.van && W.isKlaar(uit.plan, m.van)) zeg(w.id, 'Er blijft een gekookte portie over van ' + naamVan(uit.plan, m.van) + '. Eet die op een ander moment of vries hem in.');
        uit.plan = W.zet(uit.plan, w.id, { wat: 'elders', recept: null, van: null, vooraf: false, vast: false, extra: 0 });
        zelf.add(w.id);
        resten.forEach(function (id) {
          if (!mag.has(id)) return;
          zeg(id, hoofd(W.naamVan(id)) + ' zou een restje zijn van ' + W.naamVan(w.id) + '. Daar is iets anders voor nodig.');
          maakOpen(id);
        });
      } else if (w.soort === 'gasten') {
        if (m.wat === 'rest' && m.van && W.isKlaar(uit.plan, m.van)) { zeg(w.id, 'Je kookte al voor dit restje. Meer porties zijn er niet, dus kiezen we iets anders.'); uit.plan = W.zet(uit.plan, w.id, { eters: w.eters }); maakOpen(w.id); }
        else uit.plan = W.zet(uit.plan, w.id, { eters: w.eters });
      } else if (w.soort === 'tijd') {
        uit.plan = W.zet(uit.plan, w.id, { grenzen: Object.assign({}, m.grenzen, { totaal: w.minuten }) });
      } else if (w.soort === 'verplaats') {
        uit.plan = W.wissel(uit.plan, w.id, w.naar, ctx);
        zelf.add(w.naar);
      }
    });

    // Klopt een ander gerecht nu niet meer? Los mag het weg, vast blijft staan en melden we.
    const eerst = new Set(W.controles(plan, ctx.zoek, ctx).map(function (f) { return f.id + f.code; }));
    W.controles(uit.plan, ctx.zoek, ctx).forEach(function (f) {
      if (f.code === 'gerecht' || f.code === 'variatie' || uit.open.indexOf(f.id) !== -1 || (eerst.has(f.id + f.code) && !wijzigingen.some(function (w) { return w.id === f.id || w.naar === f.id; }))) return;
      if (f.code === 'onbekend') { uit.conflicten.push({ id: f.id, tekst: f.tekst, los: false }); return; }
      if (W.moment(uit.plan, f.id).vast) { uit.conflicten.push({ id: f.id, tekst: f.tekst + ' Dit gerecht staat vast.', los: true }); return; }
      if (zelf.has(f.id)) { uit.conflicten.push({ id: f.id, tekst: f.tekst, los: false }); return; }
      zeg(f.id, f.tekst);
      maakOpen(f.id);
    });
    return uit;
  }
  function hoofd(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /** Hoeveel andere maaltijden wijken af van wat er stond? */
  function anders(plan, was, behalve) {
    return W.IDS.filter(function (id) { const a = W.moment(plan, id); const b = W.moment(was, id); return behalve.indexOf(id) === -1 && JSON.stringify([a.wat, a.van, a.recept]) !== JSON.stringify([b.wat, b.van, b.recept]); });
  }

  /**
   * Zoekt een week die weer klopt.
   * soort 'min': eerst alleen de open plekken. Past dat niet, dan één gerecht erbij wisselen, daarna pas meer. Vast blijft vast.
   * soort 'alles': kies alles wat nog niet vaststaat opnieuw.
   * → { status: 'gevonden' | 'te-duur' | 'onvolledig' | 'geen', plan | null, open, gevolgen, conflicten, extra: [id], tekort }
   */
  function* zoek(plan, wijzigingen, ctx, standen, soort) {
    const g = gevolgen(plan, wijzigingen, ctx);
    const uit = { status: 'geen', plan: null, open: g.open, gevolgen: g.gevolgen, conflicten: g.conflicten, extra: [], tekort: 0, basis: g.plan };
    const referentie = rangschik.referentie(g.plan, ctx);
    const vrij = toekomst(g.plan, ctx).filter(function (m) { return m.wat === 'maken' && !m.vast; }).map(function (m) { return m.id; });
    const open = g.open.concat(vrij.filter(function (id) { return !W.moment(g.plan, id).recept && g.open.indexOf(id) === -1 && soort === 'alles'; }));
    const alleen = function (ids) { return W.IDS.reduce(function (p, id) { const m = W.moment(p, id); return m.wat === 'maken' && !m.vast && ids.indexOf(id) === -1 ? W.zet(p, id, { vast: true }) : p; }, g.plan); };
    // De tijdelijke sloten gaan er weer af: alleen het gerecht op de gekozen plek verandert.
    const over = function (gevonden, ids) {
      return ids.reduce(function (p, id) { const n = W.moment(gevonden, id); return W.zet(p, id, { wat: n.wat, van: n.van, recept: n.recept, vooraf: n.vooraf }); }, g.plan);
    };
    const kies = function* (ids) {
      const z = zoeken.maak(alleen(ids), ctx);
      if (z.leeg.length) return null;
      if (z.open.length) {
        yield* z.zoek({ standen: standen, budget: ctx.budget, referentie: referentie, dubbel: ids.length < 4 });
        yield* z.zoek({ standen: FE.plan.wensen.PROFIELEN[5].standen, budget: null });
      }
      const k = rangschik.kies(z.kandidaten(), standen, ctx.budget, rangschik.maatVan(z.kandidaten(), referentie));
      return k.beste ? { k: k, plan: over(z.pas(k.beste), ids) } : null;
    };
    const neem = function (r) { uit.status = r.k.status; uit.plan = r.plan; uit.tekort = r.k.tekort || 0; uit.extra = anders(r.plan, plan, g.open.concat(wijzigingen.reduce(function (n, w) { return n.concat(w.id, w.naar || []); }, []))); return uit; };

    if (soort === 'alles') {
      const pl = planner.maak(g.plan, ctx, standen);
      yield* pl.bereid();
      yield* pl.verdiep(standen);
      const k = pl.kies(standen);
      if (!k.beste) return uit;
      return neem({ k: k, plan: k.plan });
    }

    const eerste = yield* kies(open);
    if (eerste && eerste.k.status !== 'te-duur') return neem(eerste);
    // Eén ander gerecht erbij wisselen
    const rest = vrij.filter(function (id) { return open.indexOf(id) === -1 && W.moment(g.plan, id).recept; });
    let beste = null;
    for (const id of rest) {
      const r = yield* kies(open.concat(id));
      if (r && r.k.status !== 'te-duur' && (!beste || rangschik.vergelijk(r.k.beste, beste.k.beste, standen, { laagste: 0, referentie: referentie || 1 }) < 0)) beste = r;
      yield;
    }
    if (beste) return neem(beste);
    // Alles wat los staat, en dan de week met de minste veranderingen
    if (rest.length > 1) {
      const ids = open.concat(rest);
      const z = zoeken.maak(alleen(ids), ctx);
      if (!z.leeg.length) {
        yield* z.zoek({ standen: standen, budget: ctx.budget, referentie: referentie });
        yield* z.zoek({ standen: FE.plan.wensen.PROFIELEN[5].standen, budget: null, dubbel: true });
        const goed = z.kandidaten().filter(function (k) { return k.volledig && (ctx.budget == null || k.cent <= ctx.budget); }).map(function (k) { const p = over(z.pas(k), ids); return { k: { status: 'gevonden', beste: k, tekort: 0 }, plan: p, n: anders(p, plan, open).length }; })
          .sort(function (a, b) { return a.n - b.n || rangschik.vergelijk(a.k.beste, b.k.beste, standen, { laagste: 0, referentie: referentie || 1 }); });
        if (goed.length) return neem(goed[0]);
      }
    }
    return eerste ? neem(eerste) : uit;
  }

  FE.plan.veranderd = { gevolgen, zoek, toekomst, anders };
})(FE);
