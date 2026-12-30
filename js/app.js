/* Start de app en verbindt opslag, synchronisatie en schermen. */
(function (FE) {
  'use strict';

  const { datum, samenvoegen } = FE.kern;
  const { toast } = FE.schermen.dom;

  const app = {
    eigen: null, demo: null, verbinding: null, demoOpen: true, maandag: null, nieuweVersie: null,
    scherm: 'lijst', // 'lijst' (boodschappen) of 'bon' (voorraad en kassabon)

    blad: function () { return app.demoOpen ? app.demo : app.eigen; },

    toon: function () {
      const bon = app.scherm === 'bon';
      document.getElementById('scherm-lijst').hidden = bon;
      document.getElementById('scherm-bon').hidden = !bon;
      [['naar-lijst', !bon], ['naar-bon', bon]].forEach(function (x) {
        if (x[1]) document.getElementById(x[0]).setAttribute('aria-current', 'page'); else document.getElementById(x[0]).removeAttribute('aria-current');
      });
      if (bon) tafel.toon(); else weekscherm.toon();
      FE.schermen.balk.toon(app);
      FE.schermen.google.ververs();
    },

    kiesScherm: function (naam) {
      app.scherm = naam;
      if (!app.demoOpen) app.eigen.opslag.zetInstelling('scherm', naam);
      app.toon();
      window.scrollTo(0, 0);
    },

    kiesWeek: function (maandag) {
      weekscherm.vergeetInvoer();
      app.maandag = maandag;
      if (!app.demoOpen) app.eigen.opslag.zetInstelling('laatsteWeek', maandag);
      app.toon();
    },

    /** Na koppelen of terugzetten: toon een week waar iets in staat, liefst deze. */
    kiesWeekMetGegevens: function () {
      const weken = samenvoegen.weken(app.eigen.stand);
      if (!weken.length || weken.indexOf(app.maandag) !== -1) return;
      const nu = datum.maandagVan(datum.vandaag());
      app.kiesWeek(weken.find(function (w) { return w >= nu; }) || weken[weken.length - 1]);
    },

    naarEigen: function () {
      if (!app.demoOpen) return;
      app.demoOpen = false;
      app.eigen.opslag.zetInstelling('eigenGestart', true);
      Promise.all([app.eigen.opslag.leesInstelling('laatsteWeek'), app.eigen.opslag.leesInstelling('scherm')]).then(function (r) {
        app.scherm = r[1] === 'bon' ? 'bon' : 'lijst';
        app.kiesWeek(r[0] || datum.maandagVan(datum.vandaag()));
      });
    },
    naarDemo: async function () {
      app.demoOpen = true;
      app.scherm = 'bon'; // het voorbeeld begint bij de kassabon
      tafel.herstelDemo();
      await FE.gegevens.demo.zorgVoor(app.demo, datum.maandagVan(datum.vandaag()));
      app.kiesWeek(datum.maandagVan(datum.vandaag()));
    },
    herstelDemo: async function () {
      tafel.herstelDemo();
      await FE.gegevens.demo.zorgVoor(app.demo, datum.maandagVan(datum.vandaag()), true);
      app.kiesWeek(datum.maandagVan(datum.vandaag()));
    },

    /** Voert een wijziging uit op het zichtbare blad. Geeft false en een melding als opslaan mislukt. */
    wijzig: async function (doe) {
      const blad = app.blad();
      try {
        await doe(blad);
      } catch (e) {
        toast('Niet bewaard. ' + (e && e.name === 'QuotaExceededError' ? 'De opslag van dit apparaat is vol.' : (e && e.message) || ''));
        app.toon();
        return false;
      }
      if (blad === app.eigen && navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(function () {}); // vraagt de browser onze opslag niet op te ruimen
      }
      return true;
    },

    vernieuwApp: function () {
      const sw = app.nieuweVersie;
      navigator.serviceWorker.addEventListener('controllerchange', function () { location.reload(); }, { once: true });
      sw.postMessage('activeer');
    }
  };

  let weekscherm = null;
  let tafel = null;

  async function start() {
    weekscherm = FE.schermen.week.maak(app);
    tafel = FE.schermen.tafel.maak(app);
    const eigenDb = await FE.opslag.open('fridge-economics');
    const demoDb = await FE.opslag.open('fridge-economics-demo');
    await eigenDb.bewaarWerkruimte('lokaal', {});
    await demoDb.bewaarWerkruimte('demo', {});
    app.eigen = FE.opslag.maakWerkblad(eigenDb, 'fridge-economics');
    app.demo = FE.opslag.maakWerkblad(demoDb, 'fridge-economics-demo');
    await app.eigen.kies((await eigenDb.leesInstelling('actief')) || 'lokaal');
    await app.demo.kies('demo');

    const omgeving = {
      zichtbaar: function () { return document.visibilityState === 'visible'; },
      online: function () { return navigator.onLine !== false; },
      later: function (f, ms) { return setTimeout(f, ms); },
      wis: function (id) { clearTimeout(id); },
      toeval: Math.random
    };
    let gevraagd = false;
    const straksTonen = function () { // meerdere meldingen kort na elkaar worden één keer tekenen
      if (gevraagd) return;
      gevraagd = true;
      Promise.resolve().then(function () { gevraagd = false; if (app.maandag) app.toon(); });
    };
    const instellingen = window.FRIDGE_ECONOMICS_CONFIG || {};
    app.verbinding = FE.sync.maakVerbinding({
      opslag: eigenDb, werkblad: app.eigen, omgeving: omgeving, opWijziging: straksTonen,
      fetch: function (url, o) { return window.fetch(url, o); },
      toegang: FE.google.maakToegang({
        clientId: String(instellingen.GOOGLE_CLIENT_ID || '').trim(), protocol: location.protocol, document: document,
        opWijziging: straksTonen
      })
    });
    app.eigen.luister(straksTonen);
    app.demo.luister(straksTonen);

    // Een ander venster kan intussen hebben gekoppeld: volg dan dezelfde werkruimte.
    app.eigen.luister(async function () {
      const actief = await eigenDb.leesInstelling('actief');
      if (actief && actief !== app.eigen.wr && !app.verbinding.planner.stand.bezig) app.eigen.kies(actief);
    });

    if (await eigenDb.leesInstelling('eigenGestart')) app.naarEigen(); else await app.naarDemo();

    document.getElementById('naar-lijst').addEventListener('click', function () { app.kiesScherm('lijst'); });
    document.getElementById('naar-bon').addEventListener('click', function () { app.kiesScherm('bon'); });
    document.getElementById('meer').addEventListener('click', function () { FE.schermen.meer.open(app); });
    document.getElementById('status').addEventListener('click', function () {
      if (app.demoOpen) { FE.schermen.meer.open(app); return; }
      if (app.eigen.stand.verschillen.length) FE.schermen.verschil.open(app); else FE.schermen.google.open(app);
    });
    document.addEventListener('visibilitychange', function () {
      if (omgeving.zichtbaar()) app.verbinding.planner.wek(); else app.verbinding.planner.rust();
    });
    window.addEventListener('online', function () { app.verbinding.planner.wek(); });
    window.addEventListener('offline', function () { app.verbinding.planner.rust(); });
    installeerOffline();
  }

  function installeerOffline() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(function (r) {
      const meld = function (sw) {
        if (sw && navigator.serviceWorker.controller) { app.nieuweVersie = sw; app.toon(); }
      };
      meld(r.waiting);
      r.addEventListener('updatefound', function () {
        const sw = r.installing;
        sw.addEventListener('statechange', function () { if (sw.state === 'installed') meld(sw); });
      });
    }).catch(function () { /* zonder offline kopie werkt de app gewoon online */ });
  }

  FE.app = app;
  start().catch(function (e) {
    const p = document.createElement('p');
    p.className = 'balk waarschuwing';
    p.setAttribute('role', 'alert');
    p.textContent = 'De app kan op dit apparaat niets bewaren. Gebruik geen privévenster en controleer of websites gegevens mogen opslaan. ' +
      (e && e.message ? '(' + e.message + ')' : '');
    document.getElementById('balk').replaceChildren(p);
    document.getElementById('status').textContent = 'Niet gestart';
  });
})(FE);
