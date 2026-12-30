/* Klein testraamwerk zonder installatie. */
(function (wereld) {
  'use strict';

  const tests = [];
  let teller = 0;
  const opruimen = [];

  const t = {
    waar: function (w, uitleg) { if (!w) throw new Error(uitleg || 'verwacht: waar'); },
    gelijk: function (a, b, uitleg) {
      const x = FE.kern.ids.stabiel(a);
      const y = FE.kern.ids.stabiel(b);
      if (x !== y) throw new Error((uitleg ? uitleg + ': ' : '') + 'verwacht ' + y + ', kreeg ' + x);
    },
    faalt: async function (doe, soort) {
      try { await doe(); } catch (e) {
        if (soort && e.soort !== soort) throw new Error('verwachtte fout "' + soort + '", kreeg "' + e.soort + '": ' + e.message);
        return e;
      }
      throw new Error('verwachtte een fout' + (soort ? ' "' + soort + '"' : ''));
    }
  };

  /** Een klok die alleen loopt als de test dat zegt. */
  function maakKlok(begin) {
    let nu = Date.parse(begin || '2026-12-29T17:00:00Z');
    let taken = [];
    let nr = 0;
    return {
      nu: function () { return nu; },
      datum: function () { return new Date(nu); },
      later: function (f, ms) { taken.push({ id: ++nr, om: nu + ms, f: f }); return nr; },
      wis: function (id) { taken = taken.filter(function (x) { return x.id !== id; }); },
      get open() { return taken.length; },
      /** Laat de tijd verstrijken en voer alles uit wat dan aan de beurt is. */
      loop: async function (ms, rust) {
        const eind = nu + ms;
        for (;;) {
          const volgende = taken.filter(function (x) { return x.om <= eind; }).sort(function (a, b) { return a.om - b.om; })[0];
          if (!volgende) break;
          nu = Math.max(nu, volgende.om);
          taken = taken.filter(function (x) { return x !== volgende; });
          volgende.f();
          await rust();
        }
        nu = eind;
      }
    };
  }

  /**
   * Een los testapparaat met eigen opslag. Twee apparaten delen alleen de testbron.
   * Zonder google is het een apparaat dat nog nooit is gekoppeld.
   */
  async function maakApparaat(google, soort, opties) {
    const o = Object.assign({ klok: maakKlok(), db: 'fe-test-' + Date.now() + '-' + (++teller), account: null }, opties);
    const opslag = await FE.opslag.open(o.db, { nu: o.klok.datum, apparaat: soort });
    await opslag.bewaarWerkruimte('lokaal', {});
    const blad = FE.opslag.maakWerkblad(opslag, o.kanaal);
    await blad.kies((await opslag.leesInstelling('actief')) || 'lokaal');
    const a = {
      db: o.db, klok: o.klok, opslag, blad, online: true, zichtbaar: true, token: null, verlooptOp: Infinity, account: o.account, meldingen: 0
    };
    const toegang = {
      geldig: function () { return !!a.token && o.klok.nu() < a.verlooptOp; },
      token: function () { return toegang.geldig() ? a.token : null; },
      wis: function () { a.token = null; },
      vraagToestemming: async function () {
        if (a.weiger) throw new FE.google.Fout('geweigerd', 'Je hebt geen toestemming gegeven.');
        a.token = google.token(a.account);
        return true;
      },
      belemmering: function () { return null; }
    };
    a.verbinding = FE.sync.maakVerbinding({
      opslag, werkblad: blad, toegang, opWijziging: function () { a.meldingen++; },
      fetch: function (u, r) { if (!a.online) return Promise.reject(new TypeError('Failed to fetch')); return google.fetch(u, r); },
      omgeving: {
        zichtbaar: function () { return a.zichtbaar; }, online: function () { return a.online; },
        later: o.klok.later, wis: o.klok.wis, toeval: function () { return 0.5; }
      }
    });
    /** Wacht tot er niets meer loopt. */
    a.rust = async function () {
      for (let i = 0; i < 400; i++) {
        await new Promise(function (ok) { setTimeout(ok, 2); });
        if (!a.verbinding.planner.stand.bezig && i > 3) return;
      }
      throw new Error('het apparaat blijft bezig');
    };
    a.loop = async function (ms) { await o.klok.loop(ms, a.rust); await a.rust(); };
    a.verbind = function (keuze) { return a.verbinding.verbind({}, keuze); };
    a.week = function (m) { return FE.kern.samenvoegen.week(blad.stand, m || MAANDAG); };
    a.regel = function (naam) { return a.week().regels.find(function (r) { return r.velden.naam === naam; }); };
    a.status = function () { return a.verbinding.status().tekst; };
    a.sluit = function () { blad.sluit(); opslag.sluit(); };
    /** App sluiten en opnieuw openen: zelfde opslag, geen token. */
    a.heropen = async function () {
      a.sluit();
      return maakApparaat(google, soort, { klok: o.klok, db: o.db, account: a.account, kanaal: o.kanaal });
    };
    opruimen.push(async function () { a.sluit(); await FE.opslag.db.verwijder(o.db); });
    return a;
  }

  const MAANDAG = '2026-12-28';

  async function draai() {
    const uit = [];
    const alleen = new URLSearchParams(location.search).get('alleen'); // ?alleen=T1|K0 draait een deel
    for (const x of tests.filter(function (y) { return !alleen || new RegExp('^(' + alleen + ')').test(y.nr); })) {
      const begin = performance.now();
      let fout = null;
      try { await x.doe(t); } catch (e) { fout = e; }
      while (opruimen.length) { try { await opruimen.pop()(); } catch (e) { /* al opgeruimd */ } }
      uit.push({ nr: x.nr, naam: x.naam, geslaagd: !fout, fout: fout ? fout.message : null, ms: Math.round(performance.now() - begin) });
      wereld.testVoortgang && wereld.testVoortgang(uit);
    }
    return uit;
  }

  Object.assign(wereld, {
    test: function (nr, naam, doe) { tests.push({ nr, naam, doe }); },
    draaiTests: draai, maakApparaat, maakKlok, MAANDAG
  });
})(window);
