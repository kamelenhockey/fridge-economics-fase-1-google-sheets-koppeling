/*
  Je bent aan het koken. Dit bestand houdt bij welke stap klaar is en welke timers lopen, en rekent uit wanneer je kunt eten.
  Het kijkt nooit zelf op de klok: elk moment (nu, in milliseconden) komt van buiten. Alles blijft op dit apparaat.

  Een timer bewaart het moment waarop hij afloopt. Daarom klopt hij ook nog als je telefoon op slot was of de app dicht.
  { id, taak, naam, duur, staat: 'loopt' | 'pauze' | 'gezien' | 'gestopt', eind: moment | null, rest: ms bij pauze }
  Elke functie geeft een nieuwe sessie terug en laat de oude met rust.
*/
(function (FE) {
  'use strict';

  const { vrij } = FE.plan.koken;
  const MIN = 60000;
  const BEWAAR = 24 * 60 * MIN; // een vergeten sessie ruimen we na een dag op

  function begin(o, nu) {
    // o: { id, naam, recept, porties, week, plek, plan, start }
    const start = o.start == null ? nu : o.start;
    return {
      id: o.id, naam: o.naam, recept: o.recept, beeld: o.beeld || null, porties: o.porties, week: o.week || null, plek: o.plek || null, pitten: o.pitten || 1, nodig: o.nodig || [], start: start, vast: !!o.vast, gemaakt: nu, stap: 0, teller: 0, bron: o.plan.bron,
      tafel: o.plan.duur == null ? null : start + o.plan.duur * MIN, geboekt: null,
      taken: o.plan.taken.map(function (t, i) {
        return { id: t.id, nr: i + 1, tekst: t.tekst, naam: t.naam, met: t.met, op: t.op, na: t.na, wek: t.wek, timers: t.timers, ronde: t.ronde, erbij: t.erbij || [], bezig: t.bezig, wacht: t.wacht,
          begin: t.begin == null ? null : start + t.begin * MIN, eind: t.eind == null ? null : start + t.eind * MIN, gestart: null, af: null };
      }),
      timers: []
    };
  }

  function met(s, velden) { return Object.assign({}, s, velden); }
  function metTaak(s, id, velden) { return met(s, { taken: s.taken.map(function (t) { return t.id === id ? Object.assign({}, t, velden) : t; }) }); }
  function metTimer(s, id, velden) { return met(s, { timers: s.timers.map(function (t) { return t.id === id ? Object.assign({}, t, velden) : t; }) }); }
  function taak(s, id) { return s.taken.find(function (t) { return t.id === id; }) || null; }
  function timer(s, id) { return s.timers.find(function (t) { return t.id === id; }) || null; }
  function actief(t) { return t.staat === 'loopt' || t.staat === 'pauze'; }

  // ---------- Timers ----------

  /** Nog zoveel milliseconden. Onder nul is hij al zo lang geleden afgegaan. */
  function rest(t, nu) { return t.staat === 'loopt' ? t.eind - nu : t.rest; }
  function afgegaan(t, nu) { return t.staat === 'loopt' && t.eind <= nu; }
  function timersVan(s, id) { return s.timers.filter(function (t) { return t.taak === id && t.staat !== 'gestopt'; }); }

  /** Start een timer bij een stap, of een losse timer als taakId leeg is. Dezelfde timer start niet per ongeluk twee keer. */
  function startTimer(s, taakId, minuten, naam, nu) {
    if (!(minuten > 0)) return s;
    if (taakId && s.timers.some(function (t) { return t.taak === taakId && t.naam === naam && actief(t); })) return s;
    const n = s.teller + 1;
    const nieuw = { id: 't' + n, taak: taakId || null, naam: naam, duur: Math.round(minuten * MIN), staat: 'loopt', eind: nu + Math.round(minuten * MIN), rest: null };
    const uit = met(s, { teller: n, timers: s.timers.concat(nieuw) });
    const t = taakId && taak(s, taakId);
    return t && !t.gestart ? metTaak(uit, taakId, { gestart: nu }) : uit;
  }
  function pauzeer(s, id, nu) { const t = timer(s, id); return t && t.staat === 'loopt' && t.eind > nu ? metTimer(s, id, { staat: 'pauze', rest: t.eind - nu, eind: null }) : s; }
  function hervat(s, id, nu) { const t = timer(s, id); return t && t.staat === 'pauze' ? metTimer(s, id, { staat: 'loopt', eind: nu + t.rest, rest: null }) : s; }
  /** Langer of korter, alleen als jij dat vraagt. Korter dan nu kan niet. Ook een timer die al afging, kun je zo nog even laten doorlopen. */
  function verzet(s, id, minuten, nu) {
    const t = timer(s, id);
    if (!t || !actief(t)) return s;
    if (t.staat === 'pauze') return metTimer(s, id, { rest: Math.max(0, t.rest + minuten * MIN), duur: Math.max(MIN, t.duur + minuten * MIN) });
    return metTimer(s, id, { eind: Math.max(nu, Math.max(t.eind, nu) + minuten * MIN), duur: Math.max(MIN, t.duur + minuten * MIN) });
  }
  function stop(s, id) { return timer(s, id) ? metTimer(s, id, { staat: 'gestopt', eind: null, rest: null }) : s; }
  /** Je hebt gezien dat hij afging. De stap is daarmee klaar, als er geen andere timer meer bij loopt. */
  function gezien(s, id, nu) {
    const t = timer(s, id);
    if (!t || !afgegaan(t, nu)) return s;
    const uit = metTimer(s, id, { staat: 'gezien', rest: 0 });
    return t.taak && !timersVan(uit, t.taak).some(actief) && s.bron === 'tijden' ? klaar(uit, t.taak, nu) : uit;
  }

  // ---------- Stappen ----------

  function klaar(s, id, nu) {
    const t = taak(s, id);
    if (!t || t.af) return s;
    return met(metTaak(s, id, { af: nu, gestart: t.gestart || nu }), { timers: s.timers.map(function (x) { return x.taak === id && actief(x) ? Object.assign({}, x, { staat: 'gestopt', eind: null, rest: null }) : x; }) });
  }
  function nietKlaar(s, id) { return taak(s, id) ? metTaak(s, id, { af: null }) : s; }
  /** Alleen kijken. Er verandert niets aan je stappen, timers of voorraad. */
  function naar(s, stap) { return met(s, { stap: Math.max(0, Math.min(s.taken.length, stap)) }); }
  function aantalKlaar(s) { return s.taken.filter(function (t) { return t.af; }).length; }

  /**
   * Wanneer gebeurt elke stap, zoals het er nu voor staat? Wat klaar is of loopt, ligt vast. De rest houdt zijn plek in de planning,
   * tot iets ervoor uitloopt of jij of de pit nog bezet is. nu null: alleen de planning, zonder te kijken hoe laat het is.
   * → { tafel | null, taken: Map(id → { begin, eind }) }
   */
  function verwacht(s, nu) {
    const uit = new Map();
    if (s.bron === 'volgorde') {
      const over = s.taken.some(function (t) { return !t.af; });
      const laat = s.timers.filter(actief).map(function (t) { return t.staat === 'loopt' ? t.eind : (nu || s.start) + t.rest; });
      return { tafel: s.tafel == null ? null : Math.max.apply(null, [s.tafel].concat(nu && over ? [nu] : [], laat)), taken: uit };
    }
    const kok = [];
    const bezet = { pit: [], oven: [] };
    const eindeVan = function (t) {
      if (t.af) return t.af;
      const lopend = timersVan(s, t.id).filter(actief);
      if (lopend.length) return Math.max.apply(null, lopend.map(function (x) { return Math.max(x.staat === 'loopt' ? x.eind : (nu || t.begin) + x.rest, nu || 0); }));
      return Math.max(t.eind, nu || 0);
    };
    s.taken.filter(function (t) { return t.af || t.gestart; }).forEach(function (t) {
      const e = eindeVan(t);
      uit.set(t.id, { begin: t.gestart || t.begin, eind: e });
      if (t.af) return;
      if (t.op) bezet[t.op].push([t.gestart, e]);
      if (!t.wacht || !timersVan(s, t.id).length) kok.push([t.gestart, Math.max(t.gestart, e - t.wacht * MIN)]);
    });
    // Ben je eerder klaar dan gepland, dan schuift alles wat nog komt samen naar voren. Niet als je zelf koos hoe laat je wilt eten.
    const over = s.taken.filter(function (t) { return !uit.has(t.id); });
    const bezet_tot = kok.reduce(function (n, b) { return Math.max(n, b[1]); }, nu || 0);
    const eerder = nu == null || s.vast || !over.length ? 0 : Math.max(0, Math.min.apply(null, over.map(function (t) { return t.begin - t.na.reduce(function (n, x) { return uit.has(x) ? Math.max(n, uit.get(x).eind) : n; }, Math.max(bezet_tot, t.vanaf || 0)); })));
    const open = over.slice().sort(function (a, b) { return a.begin - b.begin || a.nr - b.nr; });
    while (open.length) {
      const i = open.findIndex(function (t) { return t.na.every(function (n) { return uit.has(n); }); });
      const t = open.splice(i === -1 ? 0 : i, 1)[0];
      let van = t.na.reduce(function (n, x) { return Math.max(n, uit.has(x) ? uit.get(x).eind : 0); }, Math.max(t.begin - eerder, nu || 0));
      const past = function () { return vrij(kok, van, van + t.bezig * MIN, 1) && (!t.op || vrij(bezet[t.op], van, van + (t.bezig + t.wacht) * MIN, t.op === 'pit' ? s.pitten : 1)); };
      const botst = function () { return kok.concat(t.op ? bezet[t.op] : []).map(function (b) { return b[1]; }).filter(function (e) { return e > van; }).sort(function (a, b) { return a - b; })[0]; };
      while (!past()) { const e = botst(); if (e == null) break; van = e; }
      const tot = van + (t.bezig + t.wacht) * MIN;
      uit.set(t.id, { begin: van, eind: tot });
      kok.push([van, van + t.bezig * MIN]);
      if (t.op) bezet[t.op].push([van, tot]);
    }
    return { tafel: Math.max.apply(null, Array.from(uit.values()).map(function (x) { return x.eind; })), taken: uit };
  }

  /** Welke stap is nu aan de beurt? De eerste die nog niet klaar is en waar geen timer bij loopt. */
  function aanDeBeurt(s, nu) {
    const open = s.taken.filter(function (t) { return !t.af && !timersVan(s, t.id).some(actief); });
    if (s.bron === 'volgorde') return open[0] || null;
    const v = verwacht(s, nu).taken;
    return open.sort(function (a, b) { return v.get(a.id).begin - v.get(b.id).begin || a.nr - b.nr; })[0] || null;
  }

  /**
   * "Ik loop vijf minuten achter." De stap waar je mee bezig bent schuift op. Wat daarvan afhangt schuift mee, en alleen zover als nodig.
   * Een timer die loopt blijft precies zoals hij is, en geen enkele bak- of kooktijd wordt langer.
   * → { sessie, verschoven: [taak], van: oude eettijd, naar: nieuwe eettijd }
   */
  function achter(s, minuten, nu) {
    const oud = verwacht(s, nu);
    if (s.bron === 'volgorde') { const n = met(s, { tafel: s.tafel == null ? null : oud.tafel + minuten * MIN }); return { sessie: n, verschoven: [], van: oud.tafel, naar: n.tafel }; }
    const t = aanDeBeurt(s, nu);
    if (!t) return { sessie: s, verschoven: [], van: oud.tafel, naar: oud.tafel };
    const plek = oud.taken.get(t.id);
    // Eerst vastleggen hoe het er nu voor staat, dan deze stap opschuiven. Zo telt de vertraging nooit dubbel of half.
    const vast = met(s, { taken: s.taken.map(function (x) { return x.af || x.gestart ? x : Object.assign({}, x, oud.taken.get(x.id)); }) });
    let n = metTaak(vast, t.id, t.gestart ? { eind: plek.eind + minuten * MIN } : { begin: plek.begin + minuten * MIN, eind: plek.eind + minuten * MIN, vanaf: plek.begin + minuten * MIN });
    const v = verwacht(n, nu);
    const verschoven = [];
    n = met(n, { tafel: v.tafel, taken: n.taken.map(function (x) {
      const w = v.taken.get(x.id);
      if (x.af || (x.gestart && x.id !== t.id) || w.begin === oud.taken.get(x.id).begin) return x;
      verschoven.push(x);
      return x.gestart ? x : Object.assign({}, x, { begin: w.begin, eind: w.eind });
    }) });
    return { sessie: n, verschoven: verschoven, van: oud.tafel, naar: v.tafel };
  }

  /** Kun je op dit moment aan tafel? → { kan, start, eerst: het vroegste moment dat wel kan } Zonder bekende duur kunnen we niets beloven: kan null. */
  function aanTafelOm(duur, tafel, nu) {
    if (duur == null) return { kan: null, start: nu, eerst: null };
    const eerst = nu + duur * MIN;
    return tafel >= eerst - MIN / 2 ? { kan: true, start: Math.max(nu, tafel - duur * MIN), eerst: eerst } : { kan: false, start: nu, eerst: eerst };
  }

  /** Een bewaarde sessie na herladen. Alles wat niet klopt, geven we niet door: dan begin je gewoon opnieuw. */
  function lees(x, nu) {
    const goed = x && typeof x === 'object' && Array.isArray(x.taken) && Array.isArray(x.timers) && typeof x.id === 'string' && Number.isFinite(x.gemaakt) && nu - Math.max(x.gemaakt, x.tafel || 0) < BEWAAR &&
      x.taken.every(function (t) { return t && typeof t.id === 'string' && Array.isArray(t.na); }) && x.timers.every(function (t) { return t && (t.staat !== 'loopt' || Number.isFinite(t.eind)) && (t.staat !== 'pauze' || Number.isFinite(t.rest)); });
    return goed ? x : null;
  }

  FE.plan.kooksessie = { MIN, begin, rest, actief, afgegaan, timersVan, startTimer, pauzeer, hervat, verzet, stop, gezien, klaar, nietKlaar, naar, aantalKlaar, verwacht, aanDeBeurt, achter, aanTafelOm, lees, taak, timer };
})(FE);
