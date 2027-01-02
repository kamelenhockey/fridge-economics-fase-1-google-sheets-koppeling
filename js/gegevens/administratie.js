/*
  Kopen, koken en terugdraaien. Dit is de enige plek waar je echte voorraad en je uitgaven veranderen.

  Elke functie geeft een lijst wijzigingen die je in één keer bewaart met blad.voerUit(lijst).
  De kenmerken liggen vast zodra het venster opengaat. Twee keer tikken, een pagina verversen of hetzelfde
  bevestigen op een tweede apparaat geeft daarom nog steeds één aankoop of één bereiding.
*/
(function (FE) {
  'use strict';

  const { soorten } = FE.kern;
  const { rond, naarBasis } = FE.reken.eenheden;
  const { week: W, recept } = FE.plan;
  const { keuken, invullen, weekmenu } = FE.gegevens;
  const laag = function () { return FE.gegevens.prijslaag; }; // dat bestand laadt later dan dit
  const { levend, waarde } = keuken;
  const WINKELS = Object.keys(soorten.WINKELNAAM);

  // ---------- Prijzen ----------

  /** Wat kosten zoveel stuks van dit product aan de kassa, met de actie van die dag? null als de prijs onbekend is. */
  function kassaprijs(inv, productId, aantal) {
    const l = inv.levering;
    const los = l.artikelen.some(function (x) { return x.id === productId; }) ? null : laag().vind(l, productId);
    const p = los ? los.artikel : l.artikelen.find(function (x) { return x.id === productId; });
    const ing = new Map(inv.ingredienten.map(function (i) { return [i.id, i]; }));
    const inhoud = p && naarBasis(p.inhoud, ing.get(p.ingredientId));
    if (!inhoud) return null;
    const k = FE.reken.mand.bereid(new Map([[p.ingredientId, rond(inhoud * aantal)]]), ing, [p], los ? [los.aanbieding].filter(Boolean) : l.aanbiedingen, inv.keuze).bruikbaar[0];
    return k ? { cent: FE.reken.prijs.tabel(k.los, k.acties, aantal)[aantal].cent, volCent: k.los * aantal } : null;
  }

  /** De aanbieding uit de prijslijst voor dit pak, in dezelfde vorm als een bewaarde. */
  function lopend(l, id) {
    const a = l && (l.aanbiedingen.find(function (x) { return x.live && x.productIds.indexOf(id) !== -1; }) || (laag().vind(l, id) || {}).aanbieding);
    return a ? { status: a.status, periode: { van: a.van, tm: a.tm } } : null;
  }

  function betaald(stand, week) {
    const uit = { cent: 0, onbekend: 0 };
    levend(stand, 'aankoop').forEach(function (r) { if (r.velden.week === week) { if (r.velden.betaaldCent == null) uit.onbekend++; else uit.cent += r.velden.betaaldCent; } });
    return uit;
  }

  // ---------- Kopen ----------

  function volgnummer(stand, week, productId) {
    let n = 1;
    while (stand.records.has(soorten.aankoopId(week, productId, n))) n++;
    return n;
  }

  /**
   * De open regels van deze week, klaar om te bevestigen. Heb je iets afgevinkt, dan staan alleen die regels aan.
   * → { week, inv, regels: [{ id, soort: 'menu' | 'los', kies, open, aantal, cent, volCent, regel }] }
   */
  function kassa(stand, week, vandaag, levering) {
    const inv = keuken.invoer(stand, week, vandaag, levering);
    inv.keuze = Object.assign({}, inv.keuze, { datum: vandaag > inv.keuze.datum ? vandaag : inv.keuze.datum });
    const l = weekmenu.winkellijsten(stand, week);
    const los = FE.kern.samenvoegen.week(stand, week).regels;
    const gepakt = WINKELS.some(function (w) { return l[w].some(function (r) { return r.gepakt; }); }) || los.some(function (r) { return r.velden.afgevinkt && !gekochteLosse(stand, week).has(r.recordId); });
    const regels = [];
    WINKELS.forEach(function (w) {
      l[w].forEach(function (r) {
        const n = gepakt ? r.gepakt : r.aantal;
        regels.push({ id: soorten.aankoopId(week, r.productId, volgnummer(stand, week, r.productId)), soort: 'menu', kies: n > 0, open: r.aantal, aantal: n || r.aantal, winkel: w, regel: r });
      });
    });
    const al = gekochteLosse(stand, week);
    los.forEach(function (r) {
      if (al.has(r.recordId)) return;
      const v = r.velden;
      regels.push({ id: soorten.aankoopId(week, r.recordId, volgnummer(stand, week, r.recordId)), soort: 'los', kies: gepakt ? !!v.afgevinkt : false, open: 1, aantal: 1, winkel: v.winkel || null,
        regel: { productId: null, ingredientId: null, naam: v.naam, variant: v.variant || null, inhoud: v.hoeveelheid || null, boodschapId: r.recordId, record: r } });
    });
    return { week: week, inv: inv, regels: regels };
  }
  /** De eigen boodschappen waar al een aankoop bij hoort. */
  function gekochteLosse(stand, week) {
    return new Set(levend(stand, 'aankoop').filter(function (r) { return r.velden.week === week && r.velden.boodschapId; }).map(function (r) { return r.velden.boodschapId; }));
  }

  /** Het voorgestelde bedrag voor zoveel stuks van deze regel. Voor alles tegelijk is dat precies het bedrag op je bon. */
  function bedrag(k, regel, aantal) {
    if (regel.soort !== 'menu') return null;
    if (aantal === regel.regel.aantal && regel.regel.cent != null) return { cent: regel.regel.cent, volCent: regel.regel.volCent };
    return kassaprijs(k.inv, regel.regel.productId, aantal);
  }

  /**
   * Je betaalde iets anders dan de app dacht. Wat kost één pak dan in jouw winkel? → { record, naam, winkel, cent, was } of null als dat niet zeker is.
   * Met een aanbieding, of als het bedrag niet door het aantal te delen is, weten we de gewone prijs niet. Een heel ander bedrag is vaak een tikfout.
   */
  function winkelprijs(stand, regel, aantal, cent, dag, levering) {
    const r = regel.soort === 'menu' ? laag().record(stand, levering, regel.regel.productId) : null;
    if (!r || r.verwijderd || !(cent > 0) || !(aantal > 0) || cent % aantal) return null;
    const v = r.velden;
    const a = waarde(stand, soorten.aanbiedingId(r.recordId)) || lopend(levering, r.recordId);
    const pak = cent / aantal;
    if (!v.prijs || v.prijs.per !== 'verpakking' || v.prijs.soort !== 'normaal' || (a && a.status !== 'uit' && a.periode.van <= dag && a.periode.tm >= dag) || v.geldig) return null;
    if (pak === v.prijs.cent || pak < v.prijs.cent / 2 || pak > v.prijs.cent * 2) return null;
    return { record: r, naam: v.naam, winkel: v.winkel, cent: pak, was: v.prijs.cent };
  }

  /**
   * k: van kassa(). gekozen: [{ regel, aantal, cent | null, gebruikVoor, winkel, voorraad: null | { naam, hoeveelheid }, onthoud: bewaar de betaalde prijs als prijs van jouw winkel }]
   * voorraad is alleen voor een eigen boodschap: zo komt die ook in je voorraad.
   * Aankoop, voorraad, vinkjes en vergelijking horen bij elkaar en gaan in één keer.
   */
  function koop(stand, k, gekozen, dag) {
    const nieuw = gekozen.filter(function (g) { return g.aantal > 0 && !waarde(stand, g.regel.id); });
    if (!nieuw.length) return [];
    let uit = [];
    const gemaakt = new Set();
    const ingredient = function (naam, eenheid) {
      const i = invullen.ingredient(stand, naam, eenheid, false);
      if (!gemaakt.has(i.id)) { gemaakt.add(i.id); uit = uit.concat(i.wijzigingen); }
      return i.id;
    };
    const namen = new Map(k.inv.ingredienten.map(function (i) { return [i.id, i]; }));
    const partijen = [];
    nieuw.forEach(function (g) {
      const r = g.regel.regel;
      let ing = r.ingredientId;
      let begin = null;
      if (ing) {
        begin = { aantal: rond(r.inhoud.aantal * g.aantal), eenheid: r.inhoud.eenheid };
        const i = namen.get(ing);
        if (i && !stand.records.has(ing)) ingredient(i.naam, i.eenheid);
      } else if (g.voorraad) {
        begin = g.voorraad.hoeveelheid;
        ing = ingredient(g.voorraad.naam, begin.eenheid);
      }
      const prijs = bedrag(k, g.regel, g.aantal);
      uit = uit.concat(invullen.zet(stand, 'aankoop', g.regel.id, {
        week: k.week, datum: dag, winkel: g.winkel || g.regel.winkel || 'onbekend', productId: r.productId, ingredientId: ing || null, naam: r.naam, variant: r.variant || null, inhoud: r.inhoud || (g.voorraad ? g.voorraad.hoeveelheid : null),
        aantal: g.aantal, betaaldCent: g.cent == null ? null : g.cent, normaalCent: prijs ? prijs.volCent : null, acties: (r.acties || []).slice(0, 20), bron: r.bron || null, boodschapId: r.boodschapId || null }));
      if (begin) {
        const i = FE.gegevens.ingredienten.PER_ID.get(ing);
        const p = { ingredientId: ing, begin: begin, plaats: (i && i.plaats) || 'koelkast', gebruikVoor: g.gebruikVoor || null, bevestigdOp: dag, eerstOp: false, gereserveerd: null, aankoopId: g.regel.id };
        partijen.push({ id: soorten.partijVanAankoop(g.regel.id), ingredientId: ing, begin: naarBasis(begin, namen.get(ing)), mutaties: [], reserveringen: [], gebruikVoor: p.gebruikVoor });
        uit = uit.concat(invullen.zet(stand, 'voorraadpartij', soorten.partijVanAankoop(g.regel.id), p));
      }
      const eigen = g.onthoud ? winkelprijs(stand, g.regel, g.aantal, g.cent, dag, k.inv.levering) : null;
      if (eigen) {
        const prijs = { prijs: { cent: eigen.cent, per: 'verpakking', soort: 'normaal' }, bron: 'winkel', gecontroleerd: dag };
        uit = uit.concat(eigen.record.nieuw ? invullen.zet(stand, 'winkelproduct', eigen.record.recordId, Object.assign({}, eigen.record.velden, prijs)) : invullen.gewijzigd(eigen.record, prijs));
      }
      if (r.productId) {
        const v = stand.records.get(soorten.menuvinkjeId(k.week, r.productId));
        if (v && !v.verwijderd && v.velden.aantal) uit = uit.concat(invullen.gewijzigd(v, { aantal: 0 }));
      } else if (!r.record.velden.afgevinkt) uit = uit.concat(invullen.gewijzigd(r.record, { afgevinkt: true }));
    });

    const menu = nieuw.filter(function (g) { return g.regel.soort === 'menu'; });
    if (menu.length) uit = uit.concat(invullen.zet(stand, 'ronde', soorten.rondeId(k.week, menu.map(function (g) { return g.regel.id; })), Object.assign({ week: k.week, datum: dag, aankopen: menu.map(function (g) { return g.regel.id; }).sort() }, vergelijk(k.inv, partijen, menu))));
    return uit;
  }

  /**
   * Wat had precies deze aankoop gekost bij één winkel, met de acties van die dag?
   * Dat is wat er per winkel van de open boodschappen af ging: vóór de aankoop min erna.
   */
  function vergelijk(inv, partijen, menu) {
    const dekt = new Set(menu.map(function (g) { return g.regel.regel.ingredientId; }));
    const nu = FE.reken.bereken(inv);
    const erna = FE.reken.bereken(Object.assign({}, inv, { partijen: inv.partijen.concat(partijen.filter(function (p) { return dekt.has(p.ingredientId) && p.begin != null; })) }));
    const ref = {};
    WINKELS.forEach(function (w) { const a = nu.manden[w]; const b = erna.manden[w]; ref[w] = a && b && a.volledig && b.volledig ? Math.max(0, a.cent - b.cent) : null; });
    return { referentie: ref, voorraadCent: voorraadvoordeel(inv, nu), peildatum: inv.levering.peildatum || null, bronnen: Array.from(new Set(menu.map(function (g) { return g.regel.regel.bron; }).filter(Boolean))).slice(0, 20) };
  }
  /** Zoveel meer zou je nu moeten kopen zonder de voorraad die je al had. null als er een prijs ontbreekt. */
  function voorraadvoordeel(inv, u) {
    const nu = (u || FE.reken.bereken(inv)).manden.vrij;
    const zonder = FE.reken.bereken(Object.assign({}, inv, { partijen: inv.partijen.filter(function (p) { return p.basis || (p.record && p.record.velden.aankoopId); }) })).manden.vrij;
    return nu && zonder && nu.volledig && zonder.volledig ? Math.max(0, zonder.cent - nu.cent) : null;
  }

  // ---------- Koken ----------

  /**
   * Wat gaat er van je voorraad af? Je mag alles nog aanpassen voor je bevestigt.
   * plek: 'ma-diner' of het ID van een los eetmoment.
   * → { id, week, plek, eetmomentId, naam, receptId, familie, porties, eters, regels: [{ partijId, ingredientId, naam, aantal, eenheid }], tekort: [...], basis: [ingredientId] } of null
   */
  function kookvoorstel(stand, week, plek, vandaag, o) {
    const alle = keuken.ingredienten(stand);
    const ing = new Map(alle.map(function (i) { return [i.id, i]; }));
    const uit = { id: soorten.bereidingId(week, plek), week: week, plek: null, eetmomentId: null, receptId: null, receptversie: null, familie: null };
    let vraag;
    if (o && o.recept) {
      // Los gekookt, zonder plek in je weekmenu: uit het receptenboek.
      const r = weekmenu.zoeker(stand)(o.recept.id, o.recept.versie, o.recept.variant);
      if (!r) return null;
      Object.assign(uit, { naam: r.naam, receptId: r.id, receptversie: r.versie, familie: r.familie, porties: o.porties, eters: Math.min(o.porties, o.eters || o.porties) });
      vraag = { id: 'nu', datum: vandaag, naam: r.naam, porties: null, eters: null, ingredienten: recept.hoeveelheden(r, o.porties) };
    } else if (W.IDS.indexOf(plek) !== -1) {
      const plan = weekmenu.lees(stand, week);
      const m = plan && W.moment(plan, plek);
      const r = m && m.wat === 'maken' && m.recept ? weekmenu.zoeker(stand)(m.recept.id, m.recept.versie, m.recept.variant) : null;
      if (!r) return null;
      const n = (o && o.porties) || W.porties(plan, plek);
      Object.assign(uit, { plek: plek, naam: r.naam, receptId: r.id, receptversie: r.versie, familie: r.familie, porties: n, eters: Math.min(n, W.eters(plan, m)) });
      vraag = { id: 'nu', datum: vandaag, naam: r.naam, porties: null, eters: null, ingredienten: recept.hoeveelheden(r, n) };
    } else {
      const m = keuken.eetmomenten(stand).find(function (x) { return x.id === plek; });
      if (!m || !m.ingredienten.length) return null;
      Object.assign(uit, { eetmomentId: plek, naam: m.naam, porties: m.eters || m.porties || 1, eters: m.eters || m.porties || 1 });
      vraag = Object.assign({}, m, { id: 'nu', datum: vandaag });
    }
    const b = FE.reken.behoefte.bepaal([vraag], ing);
    if (b.problemen.length) return null;
    const partijen = keuken.partijen(stand, alle).filter(function (p) { return p.begin != null; });
    const v = FE.reken.voorraad.verdeel(b.regels, partijen);
    const erbij = [];
    const regels = v.toewijzingen.filter(function (t) { return !/^basis:/.test(t.partijId); });
    // Zegt je schatting dat er meer kan liggen, dan ging het tekort waarschijnlijk daarvan af.
    v.tekorten.forEach(function (t) {
      let nog = t.aantal;
      partijen.filter(function (p) { return p.ingredientId === t.ingredientId && p.tot !== undefined && (!p.gebruikVoor || p.gebruikVoor >= vandaag); }).forEach(function (p) {
        const n = rond(Math.min(nog, FE.reken.voorraad.hooguit(p) - FE.reken.voorraad.aanwezig(p)));
        if (n <= 0) return;
        nog = rond(nog - n);
        const al = regels.find(function (x) { return x.partijId === p.id; });
        if (al) al.aantal = rond(al.aantal + n); else regels.push({ partijId: p.id, ingredientId: p.ingredientId, aantal: n });
      });
      if (nog > 0) erbij.push({ partijId: null, ingredientId: t.ingredientId, aantal: nog });
    });
    const maak = function (x) { const i = ing.get(x.ingredientId); return { partijId: x.partijId, ingredientId: x.ingredientId, naam: i.naam, aantal: x.aantal, eenheid: i.eenheid }; };
    return Object.assign(uit, { regels: regels.map(maak), tekort: erbij.map(maak), partijen: partijen,
      basis: Array.from(new Set(v.toewijzingen.filter(function (t) { return /^basis:/.test(t.partijId); }).map(function (t) { return t.ingredientId; }))) });
  }

  /** f: { regels, tekort, porties, eters, eerstOp } zoals je ze in het venster bevestigt */
  function kook(stand, v, f, dag) {
    if (waarde(stand, v.id)) return [];
    const schoon = function (x) { return { partijId: x.partijId, ingredientId: x.ingredientId, aantal: x.aantal, eenheid: x.eenheid }; };
    return invullen.zet(stand, 'bereiding', v.id, {
      week: v.week, plek: v.plek, eetmomentId: v.eetmomentId, datum: dag, naam: v.naam, receptId: v.receptId, receptversie: v.receptversie, familie: v.familie, porties: f.porties == null ? v.porties : f.porties, eters: f.eters == null ? v.eters : f.eters,
      gebruikt: (f.regels || v.regels).filter(function (x) { return x.aantal > 0; }).map(schoon), tekort: (f.tekort || v.tekort).filter(function (x) { return x.aantal > 0; }).map(schoon), basis: v.basis,
      eerstOp: Array.from(new Set(v.partijen.filter(function (p) { return p.eerstOp && (f.regels || v.regels).some(function (x) { return x.partijId === p.id && x.aantal > 0; }); }).map(function (p) { return p.ingredientId; }))) });
  }

  /** Een gekoppeld restje opeten. Lukt alleen als het gerecht al is gekookt. */
  function eetRestje(stand, week, plek, dag) {
    const plan = weekmenu.lees(stand, week);
    const m = plan && W.moment(plan, plek);
    const id = soorten.gegetenId(week, plek);
    const b = m && m.wat === 'rest' && m.van ? stand.records.get(soorten.bereidingId(week, m.van)) : null;
    if (!b || b.verwijderd || waarde(stand, id)) return [];
    return invullen.zet(stand, 'gegeten', id, { week: week, plek: plek, datum: dag, bereidingId: b.recordId, naam: b.velden.naam, porties: Math.max(1, W.eters(plan, m)) });
  }

  /** Wat gebeurt er met de porties die over zijn? f: { vriezer: zoveel porties in het vriesvak } of { op: true }. Wat je kookte en gebruikte blijft staan. */
  function bewaarPorties(stand, id, f) {
    const r = stand.records.get(id);
    return r && !r.verwijderd && r.recordType === 'bereiding' ? invullen.gewijzigd(r, f) : [];
  }

  // ---------- Tellen en los verbruiken ----------

  /** Een nieuwe telling vervangt alles wat er eerder af ging. hoeveelheid mag een schatting hebben. */
  function tel(stand, record, hoeveelheid, vandaag, extra) {
    const al = (keuken.mutaties(stand).get(record.recordId) || []).map(function (m) { return m.id; });
    const begin = { aantal: hoeveelheid.aantal, eenheid: hoeveelheid.eenheid };
    if (hoeveelheid.schatting) begin.schatting = hoeveelheid.schatting;
    if (al.length) begin.verwerkt = Array.from(new Set(al)).sort();
    const w = invullen.gewijzigd(record, Object.assign({ begin: begin }, extra));
    return w.length ? invullen.gewijzigd(record, Object.assign({ begin: begin, bevestigdOp: vandaag }, extra)) : [];
  }
  function verbruik(stand, partij, aantal, eenheid, reden, dag) {
    return [{ recordType: 'verbruik', recordId: FE.kern.schema.nieuwId('verbruik'), basis: [], velden: { datum: dag, partijId: partij.id, ingredientId: partij.ingredientId, aantal: aantal, eenheid: eenheid, reden: reden, eerstOp: !!partij.eerstOp } }];
  }

  // ---------- Terugdraaien ----------

  /** Welke gebeurtenissen bouwen voort op deze? Die moeten mee terug, de laatste eerst. */
  function afhankelijk(stand, record) {
    const uit = [];
    const zoek = function (r) {
      let volgt = [];
      if (r.recordType === 'aankoop') {
        const p = soorten.partijVanAankoop(r.recordId);
        volgt = levend(stand, 'bereiding').filter(function (x) { return x.velden.gebruikt.some(function (g) { return g.partijId === p; }); }).concat(levend(stand, 'verbruik').filter(function (x) { return x.velden.partijId === p; }));
      } else if (r.recordType === 'bereiding') volgt = levend(stand, 'gegeten').filter(function (x) { return x.velden.bereidingId === r.recordId; });
      volgt.forEach(function (x) { if (uit.indexOf(x) === -1) { zoek(x); uit.push(x); } });
    };
    zoek(record);
    return uit;
  }

  /** Draait een aankoop, bereiding, restje of los verbruik terug, met alles wat erop voortbouwt. */
  function terug(stand, records) {
    const weg = new Map();
    records.forEach(function (r) { afhankelijk(stand, r).concat(r).forEach(function (x) { if (!x.verwijderd) weg.set(x.recordId, x); }); });
    let uit = [];
    weg.forEach(function (r) {
      uit.push(invullen.weg(r));
      if (r.recordType === 'bereiding' || r.recordType === 'gegeten') uit = uit.concat(FE.gegevens.oordelen.wis(stand, soorten.beoordelingId(r.recordId)));
      if (r.recordType !== 'aankoop') return;
      const p = stand.records.get(soorten.partijVanAankoop(r.recordId));
      if (p && !p.verwijderd) uit.push(invullen.weg(p));
      const b = r.velden.boodschapId && stand.records.get(r.velden.boodschapId);
      if (b && !b.verwijderd && b.velden.afgevinkt) uit = uit.concat(invullen.gewijzigd(b, { afgevinkt: false }));
    });
    levend(stand, 'ronde').forEach(function (r) {
      if (r.velden.aankopen.every(function (id) { return weg.has(id) || !waarde(stand, id); })) uit.push(invullen.weg(r));
    });
    return uit;
  }

  // Twee apparaten kunnen samen meer hebben gebruikt dan er lag. Dat zeggen we, zonder zelf iets te verzinnen.
  FE.kern.samenvoegen.registreerControle('verbruikt', function (stand) {
    if (!stand.records.size) return [];
    const alle = keuken.ingredienten(stand);
    const namen = new Map(alle.map(function (i) { return [i.id, i]; }));
    return keuken.partijen(stand, alle).filter(function (p) {
      return !p.basis && p.begin != null && p.mutaties.length && p.tot === undefined && p.mutaties.reduce(function (n, m) { return n + m.aantal; }, p.begin) < -0.001;
    }).map(function (p) { return 'Van ' + namen.get(p.ingredientId).naam.toLowerCase() + ' is meer gebruikt dan er lag. Tel even na wat je nog hebt.'; });
  });

  FE.gegevens.administratie = { WINKELS, kassaprijs, betaald, kassa, bedrag, winkelprijs, gekochteLosse, koop, voorraadvoordeel, kookvoorstel, kook, eetRestje, bewaarPorties, tel, verbruik, afhankelijk, terug };
})(FE);
