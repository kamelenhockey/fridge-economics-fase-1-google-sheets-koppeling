/*
  Het weekmenu als gegeven: 21 vaste plekken, van ma-ontbijt tot en met zo-diner. Rekent alleen.

  Plan    { week: maandag, eters, kookzin, momenten: { 'ma-diner': Moment } }
  Moment  { wat: 'maken' | 'rest' | 'elders' | 'over',
            eters: null | aantal      null volgt het gebruikelijke aantal van deze week
            recept: { id, versie, variant, naam } | null,
            vast                      de planner blijft hier vanaf
            van: id | null            bij een restje: het moment waarop het wordt gekookt
            extra                     porties extra die nog geen bestemming hebben
            vooraf                    de avond ervoor klaarmaken
            plek: 'thuis' | 'mee', lunchplek: { koelkast, magnetron, koud } | null,
            kookzin, grenzen }        alleen als dit moment afwijkt
  Een plek die niet is ingevuld telt als overgeslagen.
  klaar { 'ma-diner': true } zegt wat je al hebt gekookt of gegeten. Dat vraagt niets meer van je voorraad en verandert niet meer.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const { recept, geschikt } = FE.plan;
  const DAGEN = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
  const SOORTEN = ['ontbijt', 'lunch', 'diner'];
  const SOORTNAAM = { ontbijt: 'Ontbijt', lunch: 'Lunch', diner: 'Avondeten' };
  const IDS = DAGEN.reduce(function (uit, d) { return uit.concat(SOORTEN.map(function (s) { return d + '-' + s; })); }, []);
  const LEEG = { wat: 'over', eters: null, recept: null, vast: false, van: null, extra: 0, vooraf: false, plek: 'thuis', lunchplek: null, kookzin: null, grenzen: null };

  function dagVan(id) { return DAGEN.indexOf(id.slice(0, 2)); }
  function soortVan(id) { return id.slice(3); }
  function datumVan(week, id) { return datum.verschuif(week, dagVan(id)); }
  function moment(plan, id) { return Object.assign({}, LEEG, plan.momenten[id]); }
  function eters(plan, m) { return m.eters == null ? plan.eters : m.eters; }

  /** Eén moment aanpassen geeft een nieuw plan. Het oude blijft staan. */
  function zet(plan, id, velden) {
    const n = {};
    n[id] = Object.assign(moment(plan, id), velden);
    return Object.assign({}, plan, { momenten: Object.assign({}, plan.momenten, n) });
  }

  /** Kiest een gerecht op deze plek. Of je het de avond ervoor klaarmaakt, volgt uit de beoordeling. r: uitgewerkt recept */
  function kies(plan, id, r, ctx) {
    const p = zet(plan, id, { wat: 'maken', van: null, recept: { id: r.id, versie: r.versie, variant: r.variant, naam: r.naam } });
    return zet(p, id, { vooraf: beoordeel(p, id, r, ctx).vooraf });
  }
  /** Verplaatst een gerecht naar een andere dag en zet terug wat daar stond. Eters en grenzen horen bij de dag en blijven staan. */
  function wissel(plan, a, b, ctx) {
    const x = moment(plan, a);
    const y = moment(plan, b);
    const inhoud = function (m) { return { wat: m.wat, recept: m.recept, van: m.van, vast: m.vast, extra: m.extra, vooraf: m.vooraf }; };
    let p = zet(zet(plan, a, inhoud(y)), b, inhoud(x));
    // Restjes blijven bij hun gerecht horen, ook als dat naar een andere dag gaat.
    IDS.forEach(function (id) { const m = p.momenten[id]; if (m && m.wat === 'rest' && (m.van === a || m.van === b)) p = zet(p, id, { van: m.van === a ? b : a }); });
    [a, b].forEach(function (id) {
      const m = moment(p, id);
      const r = m.wat === 'maken' && m.recept ? ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant) : null;
      if (r) p = zet(p, id, { vooraf: beoordeel(p, id, r, ctx).vooraf });
    });
    return p;
  }

  /** Alle 21 plekken op volgorde, met datum, soort en het werkelijke aantal eters en porties. */
  function lijst(plan) {
    return IDS.map(function (id) {
      const m = moment(plan, id);
      return Object.assign(m, { id: id, soort: soortVan(id), datum: datumVan(plan.week, id), eten: eters(plan, m), standaardEters: m.eters == null, resten: restenVan(plan, id), klaar: isKlaar(plan, id) });
    });
  }
  function isKlaar(plan, id) { return !!(plan.klaar && plan.klaar[id]); }
  /** De momenten die een restje van dit moment eten. */
  function restenVan(plan, id) {
    return IDS.filter(function (x) { const m = plan.momenten[x]; return m && m.wat === 'rest' && m.van === id; });
  }
  /** Zoveel porties kook je: voor nu, voor de gekoppelde restjes en eventueel los extra. */
  function porties(plan, id) {
    const m = moment(plan, id);
    return eters(plan, m) + (m.extra || 0) + restenVan(plan, id).reduce(function (n, x) { return n + eters(plan, moment(plan, x)); }, 0);
  }

  /** Eetmomenten, gegeten porties en keren koken zijn drie verschillende aantallen. */
  function telling(plan) {
    const t = { eetmomenten: 0, porties: 0, koken: 0, elders: 0, zonderGerecht: 0, over: 0, perSoort: {} };
    SOORTEN.forEach(function (s) { t.perSoort[s] = { eetmomenten: 0, gerechten: new Set(), keukens: new Set() }; });
    lijst(plan).forEach(function (m) {
      if (m.wat === 'elders') t.elders++;
      if (m.wat !== 'maken' && m.wat !== 'rest') return;
      t.eetmomenten++;
      t.porties += m.eten;
      t.perSoort[m.soort].eetmomenten++;
      if (m.wat === 'maken') { t.koken++; t.over += m.extra || 0; if (!m.recept) t.zonderGerecht++; }
    });
    return t;
  }

  /**
   * Het plan als invoer voor de rekenmotor. zoek(id, versie, variant) → uitgewerkt recept of null.
   * Wat je de avond ervoor klaarmaakt, haalt zijn ingrediënten ook die avond uit je voorraad.
   * → { eetmomenten, onbekend: [moment] }
   */
  function eetmomenten(plan, zoek) {
    const uit = { eetmomenten: [], onbekend: [] };
    lijst(plan).forEach(function (m) {
      if (m.wat !== 'maken' || !m.recept || m.klaar) return;
      const r = zoek(m.recept.id, m.recept.versie, m.recept.variant);
      if (!r) { uit.onbekend.push(m); return; }
      const n = porties(plan, m.id);
      if (!n) return;
      uit.eetmomenten.push({ id: planId(plan.week, m.id), week: plan.week, moment: m.id, datum: m.vooraf ? datum.verschuif(m.datum, -1) : m.datum, eetdatum: m.datum,
        naam: r.naam, porties: null, eters: null, aantal: n, ingredienten: recept.hoeveelheden(r, n) });
    });
    return uit;
  }
  function planId(week, id) { return 'weekplan:' + week + ':' + id; }

  // ---------- Controleren ----------

  /** De eisen waaraan een gerecht op deze plek moet voldoen, ook voor de restjes die eraan hangen. */
  function beoordeel(plan, id, r, ctx) {
    const m = lijst(plan).find(function (x) { return x.id === id; });
    const b = geschikt.beoordeel(r, m, porties(plan, id), ctx);
    m.resten.forEach(function (x) {
      const doel = lijst(plan).find(function (y) { return y.id === x; });
      geschikt.rest(r, m, doel, ctx).forEach(function (reden) {
        if (b.redenen.some(function (y) { return y.code === reden.code && y.tekst === reden.tekst; })) return;
        b.redenen.push({ code: 'rest', tekst: 'Restje voor ' + naamVan(x) + ': ' + reden.tekst });
      });
    });
    b.ok = !b.redenen.length;
    return b;
  }
  function naamVan(id) { return datum.dagnaam(datum.verschuif('2024-01-01', dagVan(id))).toLowerCase() + ' ' + SOORTNAAM[soortVan(id)].toLowerCase(); }

  /**
   * Wat klopt er niet in dit menu? → [{ id, code, tekst, reden: [..] }]
   * code: 'gerecht' geen gerecht gekozen, 'onbekend' recept van een nieuwere app, 'koppeling' restje zonder bron, 'eis' past niet bij een harde eis, 'variatie', 'zelfde-dag' lunch en avondeten zijn hetzelfde
   */
  function controles(plan, zoek, ctx) {
    const uit = [];
    const alle = lijst(plan);
    alle.forEach(function (m) {
      if (m.datum < ctx.vandaag || m.klaar) return;
      if (m.wat === 'rest') {
        const bron = m.van && alle.find(function (x) { return x.id === m.van; });
        if (!bron || bron.wat !== 'maken' || !bron.recept) {
          uit.push({ id: m.id, code: 'koppeling', tekst: hoofdletter(naamVan(m.id)) + ' was een restje' + (bron ? ' van ' + naamVan(bron.id) : '') + ', maar dat wordt niet meer gekookt.' });
          return;
        }
        const r = zoek(bron.recept.id, bron.recept.versie, bron.recept.variant);
        const redenen = r ? geschikt.rest(r, bron, m, ctx) : [];
        if (redenen.length) uit.push({ id: m.id, code: 'koppeling', tekst: hoofdletter(naamVan(m.id)) + ' kan geen restje ' + r.naam.toLowerCase() + ' zijn: ' + klein(redenen[0].tekst), redenen: redenen });
        return;
      }
      if (m.wat !== 'maken' || (m.vooraf && datum.verschuif(m.datum, -1) < ctx.vandaag)) return;
      if (!m.recept) { uit.push({ id: m.id, code: 'gerecht', tekst: hoofdletter(naamVan(m.id)) + ' heeft nog geen gerecht.' }); return; }
      const r = zoek(m.recept.id, m.recept.versie, m.recept.variant);
      if (!r) { uit.push({ id: m.id, code: 'onbekend', tekst: '“' + m.recept.naam + '” kent deze versie van de app niet. Vernieuw de app.' }); return; }
      const redenen = beoordeel(plan, m.id, r, ctx).redenen.filter(function (x) { return x.code !== 'rest'; });
      if (redenen.length) uit.push({ id: m.id, code: 'eis', vast: m.vast, tekst: hoofdletter(naamVan(m.id)) + ', ' + r.naam.toLowerCase() + ': ' + klein(redenen[0].tekst), redenen: redenen });
    });
    return uit.concat(variatiefouten(plan, zoek, ctx.profiel), dagfouten(plan, zoek, ctx));
  }
  /** Lunch en avondeten op één dag horen niet hetzelfde te zijn. In een voorstel kan dat niet, maar zelf neerzetten wel. */
  function dagfouten(plan, zoek, ctx) {
    const lunch = families(plan, zoek, 'lunch');
    return families(plan, zoek, 'diner').map(function (d) {
      const l = lunch.find(function (x) { return dagVan(x.id) === dagVan(d.id); });
      if (!l || !l.r || !d.r || datumVan(plan.week, d.id) < ctx.vandaag || (moment(plan, l.id).klaar && moment(plan, d.id).klaar)) return null;
      const n = FE.plan.meten.lijktOp(l.r, d.r);
      if (n < 2) return null;
      const dag = datum.dagnaam(datumVan(plan.week, d.id));
      return { id: d.vast && !l.vast ? l.id : d.id, code: 'zelfde-dag', tekst: hoofdletter(dag) + (n === 3 ? ' eet je bij de lunch en ’s avonds hetzelfde: ' + d.naam.toLowerCase() + '.' : ' lijken lunch en avondeten op elkaar: ' + l.naam.toLowerCase() + ' en ' + d.naam.toLowerCase() + '.') };
    }).filter(Boolean);
  }
  function hoofdletter(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function klein(s) { return s.charAt(0).toLowerCase() + s.slice(1); }

  /** Welk gerecht eet je op elk moment? Een restje is hetzelfde gerecht als zijn bron. */
  function families(plan, zoek, soort) {
    const alle = lijst(plan);
    return alle.filter(function (m) { return m.soort === soort && (m.wat === 'maken' || m.wat === 'rest'); }).map(function (m) {
      const bron = m.wat === 'rest' ? alle.find(function (x) { return x.id === m.van && x.wat === 'maken'; }) : m;
      const r = bron && bron.recept ? zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      return { id: m.id, vast: m.vast || m.klaar || m.wat === 'rest', familie: r ? r.familie : null, naam: r ? r.naam : null, r: r };
    });
  }
  const GEWOON = { ontbijt: 4, lunch: 3, diner: 2 }; // zo vaak mag hetzelfde gerecht in een voorstel, als je zelf niets hebt ingesteld
  /**
   * De harde eisen voor afwisseling per soort maaltijd: { maxKeer, minUniek, zelfde, hooguit, gewoon }
   * gewoon: de grens die geldt zolang je zelf niets koos. Alleen voor voorstellen, en alleen als er genoeg te kiezen is. Wat je zelf neerzet mag altijd.
   */
  function variatie(profiel, soort) {
    const v = Object.assign({ maxKeer: null, minUniek: null }, (profiel.variatie || {})[soort]);
    const ritme = soort === 'ontbijt' ? (profiel.ontbijt || {}).ritme : null;
    return { maxKeer: ritme === 'anders' ? 1 : ritme ? null : v.maxKeer, minUniek: ritme ? null : v.minUniek, zelfde: ritme === 'zelfde', hooguit: ritme === 'twee' ? 2 : null, gewoon: ritme || 'maxKeer' in ((profiel.variatie || {})[soort] || {}) ? null : GEWOON[soort] };
  }
  function variatiefouten(plan, zoek, profiel) {
    const uit = [];
    SOORTEN.forEach(function (s) {
      const eis = variatie(profiel, s);
      const lijst = families(plan, zoek, s).filter(function (x) { return x.familie; });
      const per = new Map();
      lijst.forEach(function (x) { per.set(x.familie, (per.get(x.familie) || []).concat(x)); });
      if (eis.maxKeer) per.forEach(function (xs) {
        if (xs.length > eis.maxKeer) uit.push({ id: xs[xs.length - 1].id, code: 'variatie', vast: xs.every(function (x) { return x.vast; }), tekst: xs[0].naam + ' staat ' + xs.length + ' keer bij ' + SOORTNAAM[s].toLowerCase() + '. Jouw maximum is ' + eis.maxKeer + ' keer.' });
      });
      if (eis.minUniek && lijst.length && per.size < Math.min(eis.minUniek, lijst.length)) uit.push({ id: lijst[lijst.length - 1].id, code: 'variatie', tekst: SOORTNAAM[s] + ' heeft ' + per.size + ' verschillende gerechten. Jij wilt er minstens ' + Math.min(eis.minUniek, lijst.length) + '.' });
    });
    return uit;
  }

  FE.plan.week = { GEWOON, DAGEN, SOORTEN, SOORTNAAM, IDS, LEEG, dagVan, soortVan, datumVan, moment, eters, isKlaar, zet, kies, wissel, lijst, restenVan, porties, telling, eetmomenten, planId, beoordeel, controles, families, variatie, naamVan };
})(FE);
