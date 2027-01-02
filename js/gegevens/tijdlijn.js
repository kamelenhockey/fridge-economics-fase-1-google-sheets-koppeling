/*
  Van je voorraad, je plan en je administratie naar de gebeurtenissen van de tijdlijn. Bewaart niets.
  Wat je bevestigde staat in je administratie. Wat we verwachten komt uit dezelfde berekening als je kassabon.
*/
(function (FE) {
  'use strict';

  const { soorten, datum } = FE.kern;
  const { naarBasis, rond } = FE.reken.eenheden;
  const { week: W, tijdlijn } = FE.plan;
  const { keuken, weekmenu } = FE.gegevens;
  const { levend, waarde } = keuken;

  /** Zoveel dagen bewaar je een bakje als het recept niets zegt. */
  const BEWAAR = 2;
  /** Een bakje dat al zo lang over zijn tijd is, staat er vast niet meer. */
  const VERGETEN = 7;

  function soortVan(plek) { return plek ? W.soortVan(plek) : 'diner'; }

  /** Zoveel dagen blijft een klaargemaakte portie goed. */
  function bewaardagen(stand, v) {
    const r = v.receptId ? weekmenu.recepten(stand).find(function (x) { return x.id === v.receptId; }) || FE.gegevens.gerechten.lees(v.receptId) : null;
    return r && r.bewaren ? r.bewaren : BEWAAR;
  }

  /** Alles wat je bevestigde, in alle weken. */
  function bevestigd(stand, ing, vandaag) {
    const uit = [];
    const af = function (x) { return { partijId: x.partijId || null, ingredientId: x.ingredientId, aantal: naarBasis({ aantal: x.aantal, eenheid: x.eenheid }, ing.get(x.ingredientId)) || 0 }; };
    levend(stand, 'aankoop').forEach(function (r) {
      const v = r.velden;
      uit.push({ id: r.recordId, soort: 'aankoop', datum: v.datum, stap: 'boodschappen', naam: v.naam });
    });
    levend(stand, 'bereiding').forEach(function (r) {
      const v = r.velden;
      const eetdag = v.plek ? W.datumVan(v.week, v.plek) : v.datum;
      const vooraf = v.datum < eetdag; // de avond ervoor klaargemaakt: dan staat alles nog in de koelkast
      const eters = v.eters == null ? v.porties : Math.min(v.eters, v.porties);
      const goedTot = datum.verschuif(v.datum, bewaardagen(stand, v));
      const e = { id: r.recordId, soort: 'koken', datum: v.datum, stap: vooraf ? 'laat' : soortVan(v.plek), naam: v.naam, plek: v.plek || null, week: v.week, eraf: v.gebruikt.filter(function (x) { return x.partijId; }).map(af) };
      const over = v.porties - eters;
      if (!v.op && over > 0 && (v.vriezer || datum.verschuif(goedTot, VERGETEN) >= vandaag)) e.bakje = { id: r.recordId, naam: v.naam, receptId: v.receptId || null, porties: over, vriezer: v.vriezer || 0, goedTot: goedTot, plek: v.plek || null, week: v.week };
      uit.push(e);
      if (vooraf && eters) uit.push({ id: r.recordId + ':zelf', soort: 'koken', datum: v.datum, stap: 'laat', naam: v.naam, bakje: { id: r.recordId + ':zelf', zelf: true, eetdag: eetdag, eetstap: soortVan(v.plek), naam: v.naam, receptId: v.receptId || null, porties: eters, vriezer: 0, goedTot: goedTot, plek: v.plek, week: v.week } });
    });
    levend(stand, 'gegeten').forEach(function (r) { const v = r.velden; uit.push({ id: r.recordId, soort: 'eten', datum: v.datum, stap: soortVan(v.plek), naam: v.naam, plek: v.plek, van: v.bereidingId, porties: v.porties }); });
    levend(stand, 'verbruik').forEach(function (r) {
      const v = r.velden;
      uit.push({ id: r.recordId, soort: 'op', datum: v.datum, stap: 'laat', naam: soorten.REDEN[v.reden] ? soorten.REDEN[v.reden].charAt(0).toUpperCase() + soorten.REDEN[v.reden].slice(1) : 'Opgemaakt', eraf: [af(v)] });
    });
    return uit;
  }

  /**
   * Wat er volgens het plan nog gebeurt. b: { plan, uitkomst, vandaag, week, zoek, ing, partijen }
   * uitkomst is die van de kassabon. Zo horen koelkast, menu en bon altijd bij dezelfde berekening.
   */
  function verwacht(stand, b) {
    const uit = [];
    const u = b.uitkomst;
    const mand = u && u.manden ? u.manden.vrij : null;
    const koop = [];
    (mand ? mand.regels : []).forEach(function (r) {
      const i = b.ing.get(r.ingredientId);
      const per = naarBasis(r.inhoud, i);
      if (per) koop.push({ partijId: 'koop:' + r.productId, ingredientId: r.ingredientId, aantal: rond(per * r.aantal), inhoud: per, pakken: r.aantal, naam: r.naam, winkel: r.winkel, plaats: (i && i.plaats) || 'koelkast' });
    });
    (mand ? mand.ontbreekt : u ? u.tekorten : []).forEach(function (x) {
      const i = b.ing.get(x.ingredientId);
      if (i) koop.push({ partijId: 'koop:' + x.ingredientId, ingredientId: x.ingredientId, aantal: x.aantal, inhoud: null, pakken: null, naam: i.naam, winkel: null, plaats: i.plaats || 'koelkast' });
    });
    if (koop.length) uit.push({ id: 'koop', soort: 'aankoop', datum: u.keuze.datum > b.vandaag ? u.keuze.datum : b.vandaag, stap: 'boodschappen', naam: 'Boodschappen', erbij: koop });

    const per = new Map(); // eetmoment → wat het uit je voorraad en uit je boodschappen haalt
    const zet = function (id, x) { if (!per.has(id)) per.set(id, []); per.get(id).push(x); };
    (u ? u.toewijzingen : []).forEach(function (t) { if (!/^basis:/.test(t.partijId)) zet(t.eetmomentId, { partijId: t.partijId, ingredientId: t.ingredientId, aantal: t.aantal }); });
    (u ? u.behoefte : []).forEach(function (r) { // wat je voorraad niet dekt, komt uit je boodschappen
      const mist = rond(r.nodig - u.toewijzingen.reduce(function (n, t) { return n + (t.eetmomentId === r.eetmomentId && t.ingredientId === r.ingredientId ? t.aantal : 0); }, 0));
      if (mist > 0) zet(r.eetmomentId, { partijId: null, ingredientId: r.ingredientId, aantal: mist });
    });
    // Kijk je naar een latere week, dan is er eerst nog gegeten volgens je plan van de weken ervoor.
    const eerder = b.partijen.filter(function (p) { return !p.basis && p.begin != null && u && u.over.has(p.id); }).map(function (p) {
      return { partijId: p.id, ingredientId: p.ingredientId, aantal: rond(FE.reken.voorraad.aanwezig(p) - u.over.get(p.id) - u.toewijzingen.reduce(function (n, t) { return n + (t.partijId === p.id ? t.aantal : 0); }, 0)) };
    }).filter(function (x) { return x.aantal > 0; });
    if (eerder.length) uit.push({ id: 'eerder', soort: 'op', datum: datum.verschuif(b.week, -1), stap: 'laat', naam: 'Je plan voor deze week', eraf: eerder });
    const eten = new Map();
    weekmenu.eetmomenten(stand, b.week, b.plan).concat(keuken.eetmomenten(stand)).forEach(function (m) { eten.set(m.id, m); });
    Array.from(new Set((u ? u.behoefte : []).map(function (r) { return r.eetmomentId; }))).forEach(function (id) {
      const m = eten.get(id);
      if (m) uit.push({ id: 'plan:' + id, soort: 'koken', datum: m.datum, stap: m.eetdatum && m.eetdatum > m.datum ? 'laat' : soortVan(m.moment), naam: m.naam, plek: m.moment || null, week: m.week, eraf: per.get(id) || [] });
    });

    // Restjes: bij het koken komen er bakjes bij, bij het opeten gaat alleen het bakje eraf.
    if (b.plan) {
      const alle = W.lijst(b.plan);
      alle.forEach(function (m) {
        if (m.klaar) { // al klaargemaakt, maar nog niet opgegeten: dan staat het nog in de koelkast
          const id = soorten.bereidingId(b.week, m.id);
          const v = m.wat === 'maken' ? waarde(stand, id) : null;
          if (v && v.datum < m.datum && m.datum >= b.vandaag) uit.push({ id: 'plan:zelf:' + m.id, soort: 'eten', datum: m.datum, stap: m.soort, naam: v.naam, plek: m.id, van: id + ':zelf', porties: v.eters == null ? v.porties : v.eters });
          return;
        }
        if (m.wat === 'maken' && m.recept) {
          const e = uit.find(function (x) { return x.plek === m.id && x.week === b.week; });
          if (!e) return;
          const r = b.zoek(m.recept.id, m.recept.versie, m.recept.variant);
          const goedTot = datum.verschuif(e.datum, r && r.bewaren ? r.bewaren : BEWAAR);
          const over = W.porties(b.plan, m.id) - m.eten;
          const basis = { naam: e.naam, receptId: m.recept.id, vriezer: 0, goedTot: goedTot, plek: m.id, week: b.week };
          if (over > 0) e.bakje = Object.assign({ id: soorten.bereidingId(b.week, m.id), porties: over }, basis);
          if (e.stap === 'laat' && m.eten) uit.push({ id: e.id + ':zelf', soort: 'koken', datum: e.datum, stap: 'laat', naam: e.naam, bakje: Object.assign({ id: soorten.bereidingId(b.week, m.id) + ':zelf', zelf: true, eetdag: m.datum, eetstap: m.soort, porties: m.eten }, basis) });
          if (e.stap === 'laat' && m.eten) uit.push({ id: e.id + ':eten', soort: 'eten', datum: m.datum, stap: m.soort, naam: e.naam, plek: m.id, van: soorten.bereidingId(b.week, m.id) + ':zelf', porties: m.eten });
        } else if (m.wat === 'rest' && m.van && m.datum >= b.vandaag) {
          const bron = alle.find(function (x) { return x.id === m.van; });
          if (bron && bron.recept) uit.push({ id: 'plan:rest:' + m.id, soort: 'eten', datum: m.datum, stap: m.soort, naam: 'Restje ' + bron.recept.naam.toLowerCase(), plek: m.id, van: soorten.bereidingId(b.week, m.van), porties: m.eten });
        }
      });
    }
    return uit;
  }

  function partijen(lijst, stand) {
    return lijst.filter(function (p) { return !p.basis; }).map(function (p) {
      const v = p.record.velden;
      const a = v.aankoopId ? waarde(stand, v.aankoopId) : null;
      const sinds = v.bevestigdOp || (a && a.datum) || '0000-00-00';
      const verwerkt = (v.begin && v.begin.verwerkt) || [];
      return { id: p.id, ingredientId: p.ingredientId, aantal: p.begin == null ? null : FE.reken.voorraad.aanwezig(p), begin: p.begin, sinds: sinds, gekocht: a ? a.datum : null, herteld: !!a && (verwerkt.length > 0 || sinds > a.datum || kleiner(v, a)), verwerkt: verwerkt };
    });
  }
  /** Ligt er een ander aantal dan je kocht, dan heb je het later geteld. */
  function kleiner(v, a) { return !!(v.begin && a.inhoud && a.inhoud.eenheid === v.begin.eenheid && Math.abs(a.inhoud.aantal * a.aantal - v.begin.aantal) > 0.001); }

  /**
   * b is de basis uit js/schermen/voorstel.js. anders: { plan, uitkomst } van een voorstel, om te bekijken zonder iets te veranderen.
   */
  function maak(b, anders) {
    const x = anders || b;
    return tijdlijn.maak({ week: b.week, vandaag: b.vandaag, partijen: partijen(b.ctx.partijen, b.stand), bevestigd: bevestigd(b.stand, b.ctx.ingredienten, b.vandaag),
      verwacht: datum.verschuif(b.week, 6) < b.vandaag ? [] : verwacht(b.stand, { plan: x.plan, uitkomst: x.uitkomst, vandaag: b.vandaag, week: b.week, zoek: b.ctx.zoek, ing: b.ctx.ingredienten, partijen: b.ctx.partijen }) });
  }

  /** Hoeveel zit er in één pak van wat je kocht? null als we dat niet weten. */
  function pakinhoud(stand, partij, ing) {
    const a = partij.record && partij.record.velden.aankoopId ? waarde(stand, partij.record.velden.aankoopId) : null;
    return a && a.inhoud ? naarBasis(a.inhoud, ing) : null;
  }

  FE.gegevens.tijdlijn = { maak, pakinhoud, partijen, bewaardagen };
})(FE);
