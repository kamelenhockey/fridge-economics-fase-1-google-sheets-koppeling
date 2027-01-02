/*
  Koken plannen: welke stap doe je wanneer? Rekent alleen, in hele minuten. Weet niets van je scherm, je opslag of de klok.

  Een taak bestaat uit twee delen. Eerst ben jij bezig, daarna kan hij wachten: water dat kookt, een schaal in de oven.
  { id, tekst, naam, bezig, wacht, na: [id], op: 'pit' | 'oven' | null, met: [gerei], wek: naam van de timer | null, ronde: zoveel keer }
  Tijdens het wachten ben jij vrij, maar de pit of de oven blijft bezet.

  Bij de vaste recepten staan de tijden in js/gegevens/kookstappen.js, bij je eigen recepten in het recept zelf (kook).
  Zijn er geen betrouwbare tijden per stap, dan blijft de opgegeven volgorde staan (bron: 'volgorde') en staan alleen de tijden die in de tekst staan klaar als timer.
*/
(function (FE) {
  'use strict';

  const recept = FE.plan.recept;
  const WOORDTIJD = { een: 1, één: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, twaalf: 12, vijftien: 15, twintig: 20, vijfentwintig: 25, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, anderhalf: 1.5 };
  const GETAL = '(\\d{1,3}(?:,5)?|' + Object.keys(WOORDTIJD).join('|') + ')';
  const TIJD = new RegExp('(?<!laatste )(?<![\\wé])(?:(?:' + GETAL + '(?: (?:tot|à|a) | ?[-–] ?))?' + GETAL + ' ?(minuten|minuut|min|uur|uren)|(een kwartier|een half uur|een halfuur|drie kwartier|anderhalf uur))(?![\\wé])', 'gi');
  const VAST = { 'een kwartier': 15, 'een half uur': 30, 'een halfuur': 30, 'drie kwartier': 45, 'anderhalf uur': 90 };

  /** Alle tijden die letterlijk in een stap staan, in minuten. Bij "10 tot 12 minuten" nemen we de kortste: daarna kijk je zelf. "De laatste vijf minuten" is geen eigen timer. */
  function tijdenIn(tekst) {
    const uit = [];
    String(tekst || '').replace(TIJD, function (heel, van, tot, maat, vast) {
      const n = function (w) { return w == null ? null : /^\d/.test(w) ? Number(w.replace(',', '.')) : WOORDTIJD[w.toLowerCase()]; };
      const min = vast ? VAST[vast.toLowerCase()] : (n(van) == null ? n(tot) : n(van)) * (/^u/i.test(maat) ? 60 : 1);
      if (min > 0 && min <= 24 * 60) uit.push(Math.round(min * 2) / 2);
      return heel;
    });
    return uit;
  }

  /** Een korte titel uit de stap zelf: "Kook {Penne} in 10 minuten gaar." wordt "Kook penne". */
  function kort(tekst) {
    const s = tekst.replace(/\{([^}]+)\}/g, function (h, n) { return n.toLowerCase(); }).split(/[.,;:!?(]/)[0].trim();
    const w = s.split(' ');
    const stop = w.findIndex(function (x, i) { return i > 1 && /^(?:in|tot|met|en|op|voor|ongeveer|circa|zodat|gedurende|door|onder|\d+)$/i.test(x); });
    const uit = (stop === -1 ? w : w.slice(0, stop)).slice(0, 6).join(' ');
    return uit.length > 2 ? uit.charAt(0).toUpperCase() + uit.slice(1) : '';
  }
  /** Bij een eigen recept staat per stap hoeveel werk en wachttijd je invulde, en of hij tegelijk met de vorige kan. */
  function eigenStappen(r) {
    if (!(r.stappen || []).length) return null;
    const k = r.kook || [];
    let na = [];
    let groep = []; // stappen die tegelijk kunnen. De stap erna wacht tot ze allemaal klaar zijn
    return r.stappen.map(function (tekst, i) {
      const x = k[i] || {};
      if (i && !x.tegelijk) { na = groep; groep = []; }
      groep.push('s' + (i + 1));
      const naam = kort(tekst);
      const met = x.met || [];
      const pan = met.some(function (g) { const d = FE.gegevens.spullen.PER_ID.get(g); return !!d && !!d.pan; });
      return { id: 's' + (i + 1), tekst: tekst, naam: naam, bezig: x.bezig == null ? null : x.bezig, wacht: x.wacht || 0, na: na, met: met, op: met.indexOf('oven') !== -1 ? 'oven' : pan ? 'pit' : null, wek: x.wacht ? naam || 'Stap ' + (i + 1) : null, timer: x.wacht || null };
    });
  }
  /** De taken van een uitgewerkt recept (zie recept.maak), met de tijden voor dit aantal porties. → { bron, taken } */
  function taken(r, porties, rondes) {
    const lijst = r.eigen ? eigenStappen(r) : r.kook || FE.gegevens.kookstappen.van(r);
    if (!lijst || !lijst.length || lijst.some(function (t) { return t.bezig == null; })) {
      return { bron: 'volgorde', taken: (r.stappen || []).map(function (s, i) {
        const t = lijst && lijst[i] ? lijst[i] : {};
        const timers = t.timer ? [t.timer] : tijdenIn(s);
        return { id: 's' + (i + 1), tekst: s, naam: t.naam || kort(s) || 'Stap ' + (i + 1), bezig: null, wacht: null, na: i ? ['s' + i] : [], op: null, met: t.met || [], wek: null, timers: timers, ronde: 1 };
      }) };
    }
    // Meer eters geeft meer snijden en voorbereiden. Een bak- of kooktijd wordt nooit vanzelf langer.
    const erbij = Math.max(0, Math.round((r.tijd && r.tijd.extra || 0) * Math.max(0, porties - r.porties * (r.groter || 1))));
    const rekbaar = lijst.filter(function (t) { return t.bezig > 1 && !(t.wek && !t.wacht); });
    const som = rekbaar.reduce(function (n, t) { return n + t.bezig; }, 0);
    let gezien = 0;
    let gegeven = 0;
    return { bron: 'tijden', taken: lijst.map(function (t) {
      let bezig = t.bezig;
      if (som && rekbaar.indexOf(t) !== -1) { gezien += t.bezig; const n = Math.round(erbij * gezien / som); bezig += n - gegeven; gegeven = n; }
      const keer = rondes > 1 && r.ronde && (t.met || []).indexOf(r.ronde.in) !== -1 && (t.wek || t.wacht) ? rondes : 1;
      return { id: t.id, tekst: t.tekst, naam: t.naam || t.wek || t.id, bezig: t.wacht ? bezig : bezig * keer, wacht: (t.wacht || 0) * keer, na: t.na || [], op: t.op || null, met: t.met || [], wek: t.wek || null,
        timers: t.wek ? [t.wacht || t.bezig] : r.eigen ? tijdenIn(t.tekst) : [], ronde: keer };
    }) };
  }

  /** Klopt de lijst? Elk kenmerk één keer, alleen verwijzen naar bestaande stappen en nooit in een kring. → [fout] */
  function controleer(lijst) {
    const uit = [];
    const per = new Map();
    lijst.forEach(function (t) { if (per.has(t.id)) uit.push('dubbel: ' + t.id); per.set(t.id, t); });
    lijst.forEach(function (t) { t.na.forEach(function (n) { if (!per.has(n)) uit.push(t.id + ' wacht op onbekende stap ' + n); }); });
    const stand = new Map();
    const loop = function (id) {
      if (stand.get(id) === 2 || !per.has(id)) return;
      if (stand.get(id) === 1) { uit.push('kring bij ' + id); return; }
      stand.set(id, 1);
      per.get(id).na.forEach(loop);
      stand.set(id, 2);
    };
    lijst.forEach(function (t) { loop(t.id); });
    return uit;
  }

  /** Is er tussen van en tot nog een plek vrij, als er al 'bezet' ligt? */
  function vrij(bezet, van, tot, plekken) {
    if (tot <= van) return true;
    const punten = [van].concat(bezet.map(function (b) { return b[0]; }).filter(function (x) { return x > van && x < tot; }));
    return punten.every(function (p) { return bezet.filter(function (b) { return b[0] <= p && b[1] > p; }).length < plekken; });
  }

  const PROEVEN = 4000; // zoveel volgordes bekijken we hooguit. Een recept heeft er meestal minder dan honderd.
  /**
   * Legt alle taken zo laat mogelijk, geteld vanaf het moment dat je aan tafel gaat. Zo komt alles tegelijk warm op tafel.
   * plekken: { pit, oven }. Jij kunt maar één ding tegelijk. → { duur, taken: Map(id → { begin, eind }) } met 0 als begin
   */
  function plan(lijst, plekken) {
    const fout = controleer(lijst);
    if (fout.length) throw new Error('Deze stappen kloppen niet: ' + fout[0]);
    const p = { pit: Math.max(1, (plekken && plekken.pit) || 1), oven: Math.max(1, (plekken && plekken.oven) || 1) };
    const volgers = new Map(lijst.map(function (t) { return [t.id, lijst.filter(function (x) { return x.na.indexOf(t.id) !== -1; }).map(function (x) { return x.id; })]; }));
    let beste = null;
    let proeven = 0;
    // Achteruit: x telt de minuten vóór het eten. Het wachten ligt dichter bij het eten dan het werk.
    const leg = function (gelegd, kok, bezet) {
      if (beste && 10 * Math.max.apply(null, [0].concat(Array.from(gelegd.values()).map(function (g) { return g.tot; }))) >= beste.kosten) return;
      if (gelegd.size === lijst.length) {
        const duur = Math.max.apply(null, Array.from(gelegd.values()).map(function (g) { return g.tot; }));
        // Eten dat na een timer blijft staan wordt te gaar: dat kost meer dan een paar minuten later eten. Water dat even doorkookt is niet erg.
        const gat = lijst.reduce(function (n, t) { const v = volgers.get(t.id); return n + (t.wek && v.length ? (/^(Water|Oven)/.test(t.wek) ? 2 : 35) * (gelegd.get(t.id).van - Math.max.apply(null, v.map(function (x) { return gelegd.get(x).tot; }))) : 0); }, 0);
        const kosten = duur * 10 + gat;
        if (!beste || kosten < beste.kosten) beste = { kosten: kosten, duur: duur, gelegd: new Map(gelegd) };
        proeven++;
        return;
      }
      for (let i = lijst.length - 1; i >= 0 && proeven < PROEVEN; i--) {
        const t = lijst[i];
        if (gelegd.has(t.id) || !volgers.get(t.id).every(function (v) { return gelegd.has(v); })) continue;
        let van = volgers.get(t.id).reduce(function (n, v) { return Math.max(n, gelegd.get(v).tot); }, 0);
        const past = function () { return vrij(kok, van + t.wacht, van + t.wacht + t.bezig, 1) && (!t.op || vrij(bezet[t.op] || [], van, van + t.wacht + t.bezig, p[t.op] || 1)); };
        while (!past()) van++;
        const tot = van + t.wacht + t.bezig;
        const nieuw = Object.assign({}, bezet);
        if (t.op) nieuw[t.op] = (bezet[t.op] || []).concat([[van, tot]]);
        gelegd.set(t.id, { van: van, tot: tot });
        leg(gelegd, kok.concat([[van + t.wacht, tot]]), nieuw);
        gelegd.delete(t.id);
      }
    };
    if (lijst.length) leg(new Map(), [], {});
    const uit = new Map();
    if (beste) lijst.forEach(function (t) { const g = beste.gelegd.get(t.id); uit.set(t.id, { begin: beste.duur - g.tot, eind: beste.duur - g.van }); });
    return { duur: beste ? beste.duur : 0, taken: uit };
  }

  /** Alles om te beginnen: de taken op volgorde, met hun tijd vanaf het begin. → { bron, duur | null, taken: [{ …taak, begin, eind }] } */
  function bereidVoor(r, porties, spullen, rondes) {
    const t = taken(r, porties, rondes);
    const tijd = recept.tijd(r, porties, rondes);
    if (t.bron === 'volgorde') return { bron: t.bron, duur: tijd.totaal, taken: t.taken.map(function (x) { return Object.assign({ begin: null, eind: null }, x); }) };
    const s = spullen || {};
    const p = plan(t.taken, { pit: s.kookplaat ? s.kookplaat.aantal : r.pitten, oven: 1 });
    return { bron: t.bron, duur: p.duur, taken: t.taken.map(function (x, i) { return Object.assign({ plek: i }, x, p.taken.get(x.id)); }).sort(function (a, b) { return a.begin - b.begin || a.plek - b.plek; }) };
  }

  FE.plan.koken = { taken, tijdenIn, controleer, vrij, plan, bereidVoor };
})(FE);
