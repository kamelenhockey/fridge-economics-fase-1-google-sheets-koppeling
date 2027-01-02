/*
  Beoordelingen: wat vond je van een maaltijd die je echt at? Eén gebeurtenis per maaltijd, met een vast kenmerk.
  Beoordeel je hem op twee apparaten, dan blijft het er één. Wat de app ervan leert, rekent js/plan/leren.js telkens opnieuw uit.
*/
(function (FE) {
  'use strict';

  const { soorten } = FE.kern;
  const { leren } = FE.plan;
  const { invullen } = FE.gegevens;
  const UIT_OORDEEL = 'Na je beoordeling'; // zo herkennen we een blokkering of grotere portie die hier vandaan komt
  const GROTER = 1.25;

  function levend(stand, soort) { return Array.from(stand.records.values()).filter(function (r) { return r.recordType === soort && !r.verwijderd; }); }
  function waarde(stand, id) { const r = stand.records.get(id); return r && !r.verwijderd ? r.velden : null; }
  function van(stand, maaltijdId) { const r = stand.records.get(soorten.beoordelingId(maaltijdId)); return r && !r.verwijderd ? r : null; }

  /** De gegevens van de gegeten maaltijd. Een restje hoort bij het gerecht dat je eerder kookte. */
  function maaltijd(stand, maaltijdId) {
    const r = stand.records.get(maaltijdId);
    if (!r || r.verwijderd) return null;
    const v = r.velden;
    const b = r.recordType === 'gegeten' ? (stand.records.get(v.bereidingId) || { velden: {} }).velden : v;
    return { id: maaltijdId, week: v.week, plek: v.plek || null, datum: v.datum, naam: v.naam || b.naam, receptId: b.receptId || null, receptversie: b.receptversie || null, familie: b.familie || null, rest: r.recordType === 'gegeten' };
  }

  /** Alle beoordelingen van maaltijden die er nog zijn, met de kenmerken van het gerecht. De nieuwste eerst. */
  function lijst(stand, zoeker) {
    const rs = levend(stand, 'beoordeling');
    if (!rs.length) return [];
    const zoek = zoeker || FE.gegevens.weekmenu.zoeker(stand);
    return rs.filter(function (r) { return waarde(stand, r.velden.maaltijdId); }).map(function (r) {
      const v = r.velden;
      const x = v.receptId ? zoek(v.receptId, v.receptversie || 1, null) : null;
      return { id: r.recordId, maaltijdId: v.maaltijdId, datum: v.datum, naam: v.naam, receptId: v.receptId || v.maaltijdId, oordeel: v.oordeel, redenen: v.redenen || [], r: x,
        familie: x ? (x.van ? x.van.id.replace(/^(gerecht:[^:]+):.*$/, '$1') : x.sjabloon ? 'gerecht:' + x.sjabloon : x.id) : v.receptId || v.maaltijdId,
        kenmerken: x ? { keuken: x.keuken ? [x.keuken] : [], gerecht: x.gerecht, smaak: x.smaken } : { keuken: [], gerecht: [], smaak: [] } };
    }).sort(function (a, b) { return a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : a.id < b.id ? 1 : -1; });
  }
  function genegeerd(stand) { return new Set(levend(stand, 'smaak').filter(function (r) { return r.velden.soort === 'negeer' && r.velden.oordeel !== 'prima'; }).map(function (r) { return r.velden.waarde; })); }
  function leertMee(stand) { const p = waarde(stand, soorten.PROFIEL); return !p || p.leren !== false; }
  /** Alles wat uit je beoordelingen volgt. Ook als leren uit staat, zodat het scherm kan laten zien wat er dan zou tellen. */
  function gevolgen(stand, voorkeur) { return leren.bereken(lijst(stand), { voorkeur: voorkeur, negeer: genegeerd(stand) }); }
  function geleerd(stand, voorkeur) { return leertMee(stand) && levend(stand, 'beoordeling').length ? gevolgen(stand, voorkeur) : null; }

  function zetSmaak(stand, soort, id, naam, oordeel, reden) { return FE.gegevens.weekmenu.zetSmaak(stand, soort, id, naam, oordeel, reden); }
  /** Haalt een blokkering weg die uit een beoordeling kwam, als er geen andere beoordeling meer achter staat. */
  function losmaken(stand, v, behalve) {
    const s = waarde(stand, soorten.smaakId('recept', v.receptId));
    if (!s || s.oordeel !== 'nooit' || s.reden !== UIT_OORDEEL) return [];
    if (levend(stand, 'beoordeling').some(function (r) { return r.recordId !== behalve && r.velden.receptId === v.receptId && r.velden.oordeel === 'nooit'; })) return [];
    return zetSmaak(stand, 'recept', v.receptId, v.naam, 'prima', null);
  }

  /** Bewaart of verbetert een beoordeling. Nooit meer voorstellen blokkeert precies dit gerecht, en geen enkel ingrediënt. */
  function bewaar(stand, maaltijdId, oordeel, redenen) {
    const m = maaltijd(stand, maaltijdId);
    if (!m) return [];
    const id = soorten.beoordelingId(maaltijdId);
    const oud = waarde(stand, id);
    const v = { maaltijdId: maaltijdId, week: m.week, datum: m.datum, naam: m.naam, receptId: m.receptId, receptversie: m.receptversie, oordeel: oordeel, redenen: leren.REDENEN.map(function (x) { return x[0]; }).filter(function (x) { return redenen.indexOf(x) !== -1; }) };
    const uit = invullen.zet(stand, 'beoordeling', id, v);
    if (oordeel === 'nooit' && m.receptId && (!oud || oud.oordeel !== 'nooit')) return uit.concat(zetSmaak(stand, 'recept', m.receptId, m.naam, 'nooit', UIT_OORDEEL));
    return oordeel !== 'nooit' && oud && oud.oordeel === 'nooit' ? uit.concat(losmaken(stand, oud, id)) : uit;
  }
  function wis(stand, id) {
    const r = stand.records.get(id);
    if (!r || r.verwijderd) return [];
    return [invullen.weg(r)].concat(r.velden.oordeel === 'nooit' ? losmaken(stand, r.velden, id) : []);
  }
  function geblokkeerd(stand) { return levend(stand, 'smaak').filter(function (r) { return r.velden.soort === 'recept' && r.velden.oordeel === 'nooit'; }).map(function (r) { return { id: r.velden.waarde, naam: r.velden.naam || r.velden.waarde, uitOordeel: r.velden.reden === UIT_OORDEEL }; }); }
  function groot(stand) { return levend(stand, 'smaak').filter(function (r) { return r.velden.soort === 'portie' && r.velden.oordeel === 'groter'; }).map(function (r) { return { id: r.velden.waarde, naam: r.velden.naam || r.velden.waarde }; }); }

  /** Alles wissen: beoordelingen, genegeerde gevolgen, en de blokkeringen en grotere porties die eruit kwamen. Wat je zelf instelde blijft. */
  function wisAlles(stand) {
    return levend(stand, 'beoordeling').map(function (r) { return invullen.weg(r); }).concat(levend(stand, 'smaak').filter(function (r) { const v = r.velden; return v.soort === 'negeer' || v.soort === 'portie' || (v.soort === 'recept' && v.oordeel === 'nooit' && v.reden === UIT_OORDEEL); }).map(function (r) { return invullen.weg(r); }));
  }
  function negeer(stand, sleutel, naam, aan) { return zetSmaak(stand, 'negeer', sleutel, naam, aan ? 'negeer' : 'prima'); }
  function zetGroter(stand, receptId, naam, aan) { return zetSmaak(stand, 'portie', receptId, naam, aan ? 'groter' : 'prima', aan ? UIT_OORDEEL : null); }

  /** Een kwart meer van alles: hetzelfde recept, maar dan voor minder mensen. Zo schalen stappen, prijs en voeding vanzelf mee. */
  const vergroot = new WeakMap();
  function vergroter(stand) {
    const ids = new Set(groot(stand).map(function (x) { return x.id; }));
    return function (r) {
      if (!r || !ids.has(r.id) || r.groter) return r;
      if (!vergroot.has(r)) vergroot.set(r, Object.assign({}, r, { porties: r.porties / GROTER, groter: GROTER }));
      return vergroot.get(r);
    };
  }
  /** Wat kost een kwart meer van dit gerecht, naar rato? → { cent | null, onbekend: [naam] } */
  function meerprijs(r, porties, ctx) {
    const { recept, kansen } = FE.plan;
    const gewoon = r.groter ? Object.assign({}, r, { porties: r.porties * r.groter, groter: null }) : r;
    const p = kansen.prijzen(ctx);
    const basis = new Set(ctx.partijen.filter(function (x) { return x.basis; }).map(function (x) { return x.ingredientId; }));
    const onbekend = [];
    let cent = 0;
    const nu = recept.hoeveelheden(gewoon, porties);
    recept.hoeveelheden(Object.assign({}, gewoon, { porties: gewoon.porties / GROTER }), porties).forEach(function (h, i) {
      const ing = ctx.ingredienten.get(h.ingredientId);
      const meer = h.hoeveelheid.aantal - nu[i].hoeveelheid.aantal;
      if (!(meer > 0) || basis.has(h.ingredientId)) return;
      const n = ing && FE.reken.eenheden.naarBasis({ aantal: meer, eenheid: h.hoeveelheid.eenheid }, ing);
      const b = p.beste(h.ingredientId);
      if (!b || n == null) { onbekend.push(ing ? ing.naam : 'een ingrediënt'); return; }
      cent += n * b.per;
    });
    return { cent: onbekend.length ? null : Math.round(cent), onbekend: onbekend };
  }

  /** De laatste maaltijd van vandaag of gisteren die je nog niet beoordeelde of oversloeg. */
  function vraag(stand, vandaag, overgeslagen) {
    const vanaf = FE.kern.datum.verschuif(vandaag, -1);
    return levend(stand, 'bereiding').concat(levend(stand, 'gegeten')).filter(function (r) { return r.velden.datum >= vanaf && r.velden.datum <= vandaag && !van(stand, r.recordId) && !(overgeslagen && overgeslagen.has(r.recordId)); })
      .sort(function (a, b) { return a.velden.datum < b.velden.datum ? 1 : a.velden.datum > b.velden.datum ? -1 : a.recordId < b.recordId ? 1 : -1; })[0] || null;
  }

  FE.gegevens.oordelen = { GROTER, van, maaltijd, lijst, leertMee, gevolgen, geleerd, bewaar, wis, wisAlles, geblokkeerd, groot, negeer, zetGroter, vergroter, meerprijs, vraag };
})(FE);
