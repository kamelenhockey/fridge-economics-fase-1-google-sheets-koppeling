/*
  De koelkast door de week heen. Alles hier wordt uitgerekend en nooit bewaard: kijken verandert dus niets.

  Een gebeurtenis is bevestigd (je deed het echt) of verwacht (het staat in je plan). Een verwachte gebeurtenis
  bestaat alleen zolang je hem niet bevestigde. Daardoor telt niets dubbel.

  Vanaf nu   is de stand wat er echt ligt, met alle verwachte gebeurtenissen tot dat moment.
  Voor nu    is de stand je laatste telling van toen, met alleen wat je bevestigde. Telde je later pas, dan weten we het niet.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const { rond } = FE.reken.eenheden;
  const DAGEN = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
  const STAPPEN = ['boodschappen', 'ontbijt', 'lunch', 'diner'];
  // Boodschappen leg je eerst weg, dan eet je. Bij een maaltijd zie je de stand van vóór het koken.
  const BIJ = { boodschappen: 0, ontbijt: 1, lunch: 2, diner: 3, laat: 3.5 }; // wanneer iets gebeurt
  const KIJK = { boodschappen: 0.5, ontbijt: 1, lunch: 2, diner: 3, eind: 4 }; // wanneer je kijkt
  const KLOK = { boodschappen: '7.30', ontbijt: '8.00', lunch: '12.30', diner: '18.00', eind: '21.00' };

  function voor(d1, r1, d2, r2) { return d1 < d2 || (d1 === d2 && r1 < r2); }
  function opVolgorde(a, b) {
    return a.datum !== b.datum ? (a.datum < b.datum ? -1 : 1) : BIJ[a.stap] !== BIJ[b.stap] ? BIJ[a.stap] - BIJ[b.stap]
      : a.bevestigd !== b.bevestigd ? (a.bevestigd ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  /** De vier stappen van elke dag en het einde van de week. */
  function momenten(week) {
    const uit = [];
    DAGEN.forEach(function (d, i) { STAPPEN.forEach(function (s) { uit.push({ id: d + '-' + s, dag: d, datum: datum.verschuif(week, i), stap: s }); }); });
    return uit.concat({ id: 'eind', dag: 'zo', datum: datum.verschuif(week, 6), stap: 'eind' });
  }

  /**
   * o: { week, vandaag,
   *      partijen:  [{ id, ingredientId, aantal: wat er nu ligt | null, begin: wat je telde, sinds: dag van die telling, gekocht: dag van aankoop | null, herteld, verwerkt: [id] }]
   *      bevestigd: [gebeurtenis], verwacht: [gebeurtenis] }
   * gebeurtenis: { id, soort: 'aankoop' | 'koken' | 'eten' | 'op', datum, stap, naam, plek?,
   *      erbij: [{ partijId, ingredientId, aantal, ... }]                aankoop
   *      eraf:  [{ partijId | null, ingredientId, aantal }]              koken, op
   *      bakje: { id, naam, receptId, porties, vriezer, goedTot }        koken: zoveel porties gaan terug in de koelkast
   *      van, porties }                                                  eten: uit dit bakje
   */
  function maak(o) {
    const alle = momenten(o.week);
    const bevestigd = o.bevestigd.map(function (e) { return Object.assign({ erbij: [], eraf: [] }, e, { bevestigd: true }); }).sort(opVolgorde);
    const verwacht = o.verwacht.map(function (e) { return Object.assign({ erbij: [], eraf: [] }, e, { bevestigd: false }); }).sort(opVolgorde);
    const laatste = bevestigd.filter(function (e) { return e.datum === o.vandaag; }).reduce(function (n, e) { return Math.max(n, BIJ[e.stap]); }, -1);
    /** Ligt dit moment achter ons? Vandaag telt wat je al bevestigde. */
    function geweest(m) { return m.datum < o.vandaag || (m.datum === o.vandaag && KIJK[m.stap] <= laatste); }
    function zoek(id) { return alle.find(function (m) { return m.id === id; }) || null; }
    const nu = alle.find(function (m) { return !geweest(m); }) || null;

    // ---------- Wat er echt ligt ----------

    /** Wat je de avond ervoor klaarmaakte, staat in de koelkast tot je het eet. */
    function nogNiet(m) { return function (b) { return !b.zelf || voor(m.datum, KIJK[m.stap] - 0.1, b.eetdag, BIJ[b.eetstap]); }; }

    function bakjesVan(lijst) {
      const per = new Map();
      lijst.forEach(function (e) {
        if (e.bakje && e.bakje.porties > 0) per.set(e.bakje.id, Object.assign({ bevestigd: e.bevestigd, datum: e.datum }, e.bakje, { koelkast: Math.max(0, e.bakje.porties - (e.bakje.vriezer || 0)), vriezer: Math.min(e.bakje.porties, e.bakje.vriezer || 0) }));
        if (e.soort === 'eten' && per.has(e.van)) { // eerst uit de koelkast, dan pas uit het vriesvak
          const b = per.get(e.van);
          const koud = Math.min(b.koelkast, e.porties);
          b.koelkast -= koud;
          b.vriezer = Math.max(0, b.vriezer - (e.porties - koud));
        }
      });
      return Array.from(per.values()).filter(function (b) { return b.koelkast + b.vriezer > 0; });
    }

    /** De bevestigde stand van dit moment. */
    function echt() {
      return { soort: 'nu', moment: null, aantallen: new Map(o.partijen.map(function (p) { return [p.id, p.aantal]; })), nieuw: [], bakjes: bakjesVan(bevestigd).filter(function (b) { return !b.zelf || b.eetdag >= o.vandaag; }), tekorten: [], onbekend: [], straks: [] };
    }

    // ---------- Straks ----------

    function straks(m) {
      const uit = echt();
      const nieuw = new Map(); // partij die je nog moet kopen → { ..., aantal }
      const gedaan = bevestigd.slice();
      verwacht.forEach(function (e) {
        if (!voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap])) return;
        gedaan.push(e);
        e.erbij.forEach(function (x) { nieuw.set(x.partijId, Object.assign({}, x, { gekocht: x.aantal, datum: e.datum })); });
        e.eraf.forEach(function (x) {
          let nodig = x.aantal;
          if (x.partijId) {
            const ligt = uit.aantallen.get(x.partijId);
            if (ligt === undefined || ligt === null) return; // altijd in huis, of nooit geteld
            const n = Math.min(ligt, nodig);
            uit.aantallen.set(x.partijId, rond(ligt - n));
            nodig = rond(nodig - n);
          } else {
            nieuw.forEach(function (p) {
              if (p.ingredientId !== x.ingredientId || nodig <= 0) return;
              const n = Math.min(p.aantal, nodig);
              p.aantal = rond(p.aantal - n);
              nodig = rond(nodig - n);
            });
          }
          if (nodig > 0) uit.tekorten.push({ ingredientId: x.ingredientId, aantal: nodig, gebeurtenis: e });
        });
      });
      uit.soort = 'verwacht';
      uit.moment = m;
      uit.nieuw = Array.from(nieuw.values());
      uit.bakjes = bakjesVan(gedaan).filter(nogNiet(m));
      return uit;
    }

    // ---------- Toen ----------

    /** Hoeveel lag er toen van deze partij? undefined: die was er nog niet. null: dat weten we niet. */
    function toen(p, m) {
      if (p.gekocht && m.datum < p.gekocht) return undefined;
      if (p.sinds > m.datum || p.begin == null) return null;
      // Telde je die dag opnieuw, dan weten we alleen hoe het ná die telling was.
      if (p.sinds === m.datum && bevestigd.some(function (e) { return (p.verwerkt || []).indexOf(e.id) !== -1 && e.datum === m.datum && BIJ[e.stap] >= KIJK[m.stap]; })) return null;
      return Math.max(0, bevestigd.reduce(function (n, e) {
        if ((p.verwerkt || []).indexOf(e.id) !== -1 || !voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap])) return n;
        return rond(e.eraf.reduce(function (k, x) { return x.partijId === p.id ? k - x.aantal : k; }, n));
      }, p.begin));
    }
    function historie(m) {
      const uit = { soort: 'historie', moment: m, aantallen: new Map(), nieuw: [], bakjes: [], tekorten: [], onbekend: [], straks: [] };
      o.partijen.forEach(function (p) {
        const n = toen(p, m);
        if (n === undefined) return;
        if (n === null) uit.onbekend.push(p.ingredientId); else uit.aantallen.set(p.id, n);
      });
      uit.bakjes = bakjesVan(bevestigd.filter(function (e) { return voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap]); })).filter(nogNiet(m));
      if (!uit.aantallen.size && !uit.bakjes.length) uit.soort = 'geen';
      return uit;
    }

    /** id van een moment, of null voor nu. */
    function stand(id) {
      const m = id ? zoek(id) : null;
      if (!m) return echt();
      const uit = geweest(m) ? historie(m) : straks(m);
      uit.straks = bij(m);
      return uit;
    }

    /** Wat er op dit moment gebeurt: bevestigd of verwacht. */
    function bij(m) {
      const stap = m.stap === 'eind' ? null : m.stap;
      return bevestigd.concat(verwacht).filter(function (e) { return e.datum === m.datum && (e.stap === stap || (e.stap === 'laat' && stap === 'diner')); });
    }
    /** Wat er op dit moment nog moet gebeuren volgens je plan. id null: vanaf nu. */
    function later(id) {
      const m = id ? zoek(id) : null;
      return m ? verwacht.filter(function (e) { return !voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap]); }) : verwacht;
    }
    /** De momenten waar iets gebeurt, om af te spelen. */
    function haltes() { return alle.filter(function (m) { return m.stap === 'eind' || bij(m).length; }); }

    // ---------- De berekening van één product ----------

    /**
     * Van je laatste telling tot dit moment, stap voor stap. → { rijen: [{ soort: 'begin' | 'erbij' | 'eraf' | 'tekort', tekst, datum, aantal, bevestigd, na }], eind, onbekend }
     * id null: tot en met nu.
     */
    function rekening(ingredientId, id) {
      const m = id ? zoek(id) : null;
      const verleden = m && geweest(m);
      const rijen = [];
      const eigen = o.partijen.filter(function (p) { return p.ingredientId === ingredientId; });
      const onbekend = eigen.some(function (p) { return p.begin == null || (verleden && toen(p, m) === null); });
      const mee = new Set();
      eigen.forEach(function (p) {
        if (p.begin == null || (verleden && !(toen(p, m) >= 0))) return;
        mee.add(p.id);
        if (p.gekocht && !p.herteld) rijen.push({ soort: 'erbij', naam: 'Gekocht', datum: p.gekocht, stap: 'boodschappen', id: p.id, aantal: p.begin, bevestigd: true });
        else rijen.push({ soort: 'begin', naam: p.gekocht ? 'Opnieuw geteld' : 'Geteld', datum: p.sinds, stap: 'boodschappen', id: p.id, aantal: p.begin, bevestigd: true });
      });
      const zet = function (e) {
        e.erbij.forEach(function (x) { if (x.ingredientId === ingredientId) { mee.add(x.partijId); rijen.push({ soort: 'erbij', naam: 'Boodschappen', datum: e.datum, stap: e.stap, id: x.partijId, aantal: x.aantal, bevestigd: e.bevestigd }); } });
        e.eraf.forEach(function (x) {
          if (x.ingredientId !== ingredientId || (x.partijId && !mee.has(x.partijId))) return;
          const p = eigen.find(function (y) { return y.id === x.partijId; });
          if (p && (p.verwerkt || []).indexOf(e.id) !== -1) return; // zat al in je telling
          rijen.push({ soort: 'eraf', naam: e.naam, datum: e.datum, stap: e.stap, id: e.id, plek: e.plek || null, aantal: -x.aantal, bevestigd: e.bevestigd });
        });
      };
      bevestigd.forEach(function (e) { if (!verleden || voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap])) zet(e); });
      if (m && !verleden) verwacht.forEach(function (e) { if (voor(e.datum, BIJ[e.stap], m.datum, KIJK[m.stap])) zet(e); });
      const rang = { begin: 0, erbij: 1, eraf: 2 };
      // Alles wat je telde of bevestigde komt eerst. Daarna pas wat we verwachten.
      rijen.sort(function (a, b) { return a.bevestigd !== b.bevestigd ? (a.bevestigd ? -1 : 1) : a.datum !== b.datum ? (a.datum < b.datum ? -1 : 1) : BIJ[a.stap] - BIJ[b.stap] || rang[a.soort] - rang[b.soort]; });
      let er = 0;
      const uit = [];
      rijen.forEach(function (r) {
        if (r.aantal < 0 && er + r.aantal < -0.001) { // er is te weinig: nooit onder nul, maar wel zeggen wat er mist
          if (er > 0) uit.push(Object.assign({}, r, { aantal: -er, na: 0 }));
          uit.push(Object.assign({}, r, { soort: 'tekort', aantal: rond(-(r.aantal + er)), na: 0 }));
          er = 0;
          return;
        }
        er = rond(er + r.aantal);
        uit.push(Object.assign({}, r, { na: er }));
      });
      return { rijen: uit, eind: er, onbekend: onbekend };
    }

    return { momenten: alle, nu: nu, geweest: geweest, zoek: zoek, stand: stand, haltes: haltes, later: later, rekening: rekening, bij: bij, bevestigd: bevestigd, verwacht: verwacht };
  }

  FE.plan.tijdlijn = { DAGEN, STAPPEN, KLOK, momenten, maak };
})(FE);
