/* Start de app en verbindt opslag, synchronisatie en schermen. */
(function (FE) {
  'use strict';

  const { datum, samenvoegen } = FE.kern;
  const { toast, naLoslaten } = FE.schermen.dom;

  const SCHERMEN = { vandaag: true, menu: true, lijst: true, bon: true, smaak: true };
  // Op de telefoon is er per scherm één hoofdtaak, met een vaste balk onderin. Op een breder scherm staat alles naast elkaar.
  const smal = matchMedia('(max-width: 859px)');
  const begin = function () { return smal.matches ? 'vandaag' : 'menu'; };

  const app = {
    eigen: null, demo: null, verbinding: null, demoOpen: true, maandag: null, nieuweVersie: null,
    scherm: 'menu',  // 'vandaag' (alleen op de telefoon), 'menu' (weekmenu), 'lijst' (boodschappen), 'bon' (voorraad en kassabon) of 'smaak' (het tabblad Prioriteiten)
    weergave: 'dag', // hoe zie je je weekmenu: 'dag' voor dag of de hele 'week'? Hoort bij dit apparaat.
    koelkast: null,  // de getekende koelkast met de tijdlijn. Er is er één, die verhuist mee, zie js/schermen/koelkast.js
    samenhang: null, // welk product heb je nu aangewezen? zie js/schermen/samenhang.js
    kook: null,      // de kookstand met je stappen en timers, zie js/schermen/kookstand.js
    prio: null,      // de zeven regelaars, zie js/schermen/prioriteiten.js
    sleepProduct: null, // het ingrediënt dat je nu naar een dag sleept
    pasta: false,    // het kleine rekenvoorbeeld met pasta, op de plek van 'Voorraad en bon'
    voorstel: null,  // zoeken en het voorstel, zie js/schermen/voorstel.js
    prijzen: null,   // de opgehaalde aanbiedingen op dit apparaat, zie js/prijzen/cache.js
    prijslijsten: [], // alle prijzen van AH en Jumbo, zie js/gegevens/prijslaag.js
    prijsstand: { bezig: false, uitslag: [] }, // hoe ging het ophalen de laatste keer?
    later: new Set(), // voorraadvragen die je op dit apparaat naar later schoof
    winkelkeuze: '', // '' voor beide winkels, of de winkel waar je nu staat

    blad: function () { return app.demoOpen ? app.demo : app.eigen; },
    /** Het voorbeeld speelt altijd in dezelfde week, met zijn eigen verzonnen prijzen. */
    vandaag: function () { return app.demoOpen ? FE.gegevens.weekdemo.VANDAAG : datum.vandaag(); },
    /** De prijzen om mee te rekenen: jouw eigen prijzen en alles uit de winkellijsten. Zijn er nog geen lijsten, dan alleen je eigen prijzen. */
    levering: function () {
      if (app.demoOpen) return FE.gegevens.weekdemo.levering();
      return app.prijslijsten.length ? FE.gegevens.prijslaag.levering(app.eigen.stand, app.prijslijsten, app.vandaag()) : undefined;
    },

    toon: function () { naLoslaten('scherm', app.teken); },
    teken: function () {
      if (app.scherm === 'vandaag' && !smal.matches) app.scherm = 'menu';
      Object.keys(SCHERMEN).forEach(function (naam) {
        const aan = naam === app.scherm;
        document.getElementById('scherm-' + naam).hidden = !aan;
        ['naar-', 'onder-'].forEach(function (waar) {
          const tab = document.getElementById(waar + naam);
          if (!tab) return;
          if (aan) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
        });
      });
      const meer = document.getElementById('onder-meer'); // op de telefoon ligt dit scherm onder Meer
      if (app.scherm === 'smaak') meer.setAttribute('aria-current', 'page'); else meer.removeAttribute('aria-current');
      document.body.dataset.scherm = app.scherm;
      if (app.scherm !== 'menu') menuscherm.verberg();
      if (app.scherm !== 'bon') tafel.verberg(); // er is altijd maar één kassabon op de pagina
      if (app.scherm !== 'smaak') smaakscherm.weg();
      ({ vandaag: vandaagscherm, menu: menuscherm, lijst: weekscherm, bon: tafel, smaak: smaakscherm })[app.scherm].toon();
      if (app.scherm === 'lijst' || app.scherm === 'smaak') app.koelkast.ververs();
      FE.schermen.balk.toon(app);
      FE.schermen.google.ververs();
    },

    /** plek: naar welk deel van het tabblad "Prioriteiten"? */
    kiesScherm: function (naam, plek) {
      smaakscherm.bewaarNu();
      FE.schermen.detail.sluit(true);
      const nu = datum.maandagVan(app.vandaag());
      if (naam === 'vandaag' && app.maandag !== nu) app.kiesWeek(nu); // vandaag gaat altijd over deze week
      if (plek) smaakscherm.springNaar(plek);
      app.scherm = naam;
      app.pasta = false;
      if (!app.demoOpen) app.eigen.opslag.zetInstelling('scherm', naam);
      window.scrollTo(0, 0);
      app.toon();
    },
    toonPrioriteiten: function () { smaakscherm.toonPrioriteiten(); },
    /** Staan de regelaars open naast je weekmenu? */
    paneelOpen: function () { return !!menuscherm && menuscherm.paneelOpen(); },
    /** Je weekmenu, met de kassabon in beeld. */
    naarBon: function () {
      app.kiesScherm('menu');
      menuscherm.toonBon();
      const bon = document.querySelector('#scherm-menu .bon-rol');
      if (bon && smal.matches) { bon.open = true; bon.scrollIntoView({ block: 'start' }); }
    },
    /** Je weekmenu, met het voorstel in beeld. Nodig als je erom vroeg vanaf een scherm waar het niet staat. */
    naarVoorstel: function () {
      if (app.scherm !== 'menu') app.kiesScherm('menu');
      menuscherm.toonVoorstelvak();
    },
    zetWeergave: function (x) {
      app.weergave = x;
      app.eigen.opslag.zetInstelling('weergave', x).catch(function () {});
      app.toon();
    },

    kiesWeek: function (maandag) {
      smaakscherm.bewaarNu();
      FE.schermen.detail.sluit(true);
      weekscherm.vergeetInvoer();
      menuscherm.vergeet();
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
      smaakscherm.bewaarNu();
      app.demoOpen = false;
      app.eigen.opslag.zetInstelling('eigenGestart', true);
      Promise.all([app.eigen.opslag.leesInstelling('laatsteWeek'), app.eigen.opslag.leesInstelling('scherm')]).then(function (r) {
        app.scherm = SCHERMEN[r[1]] ? r[1] : begin();
        app.pasta = false;
        app.kiesWeek(r[0] || datum.maandagVan(datum.vandaag()));
        herstelPlek();
        app.kook.lees();
        app.prijzen.ververs(false); // alleen als wat we hebben te oud is. De app wacht hier niet op.
        app.kijkPrijzen(false);
      });
    },
    naarDemo: async function () {
      smaakscherm.bewaarNu();
      app.demoOpen = true;
      app.scherm = begin();
      app.pasta = false;
      await FE.gegevens.demo.zorgVoor(app.demo);
      app.kiesWeek(FE.gegevens.weekdemo.WEEK);
      app.kook.lees();
    },
    herstelDemo: async function () {
      tafel.herstelPasta();
      await FE.gegevens.demo.zorgVoor(app.demo, true);
      app.kiesWeek(FE.gegevens.weekdemo.WEEK);
    },
    /** Het kleine rekenvoorbeeld uit fase 2: twee pasta's, drie manden. */
    naarPasta: async function () {
      if (!app.demoOpen) await app.naarDemo();
      app.scherm = 'bon';
      app.pasta = true;
      tafel.herstelPasta();
      app.toon();
      window.scrollTo(0, 0);
    },

    /** Voert een wijziging uit op het zichtbare blad. Geeft false en een melding als opslaan mislukt. */
    wijzig: async function (doe) {
      const blad = app.blad();
      try {
        await doe(blad);
        // Je voorraad, prijzen of menu zijn anders: de bon bij je weekmenu gaat mee. Gerechten veranderen nooit vanzelf.
        // Alleen na een eigen wijziging. Wat van een ander apparaat komt, heeft daar al zijn eigen bon gekregen.
        const bonnen = FE.gegevens.weekmenu.werkBonnenBij(blad.stand, app.vandaag(), app.levering());
        if (bonnen.length) await blad.voerUit(bonnen);
      } catch (e) {
        toast('Niet bewaard. ' + (e && e.name === 'QuotaExceededError' ? 'De opslag van dit apparaat is vol.' : e && e.name === 'Error' && e.message ? e.message : 'Er ging iets mis in de app. Er is niets veranderd.'));
        app.toon();
        return false;
      }
      if (blad === app.eigen && navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(function () {}); // vraagt de browser onze opslag niet op te ruimen
      }
      return true;
    },

    /** Dezelfde vraag komt pas terug als de stand van je voorraad verandert. */
    zetLater: function (sleutels, aan) {
      sleutels.forEach(function (x) { if (aan) app.later.add(x); else app.later.delete(x); });
      return onthoud('later', Array.from(app.later).slice(-200));
    },
    zetWinkelkeuze: function (w) {
      app.winkelkeuze = w;
      return onthoud('winkelkeuze', w);
    },

    /** De boodschappenlijst opnieuw uitrekenen, ook als alleen de winkelprijzen anders zijn. */
    werkBonBij: function () {
      return app.wijzig(function (blad) { const l = FE.gegevens.weekmenu.werkBonnenBij(blad.stand, app.vandaag(), app.levering(), true); return l.length ? blad.voerUit(l) : null; });
    },

    /**
     * De nieuwste prijzen van beide winkels ophalen. Dat gebeurt vanzelf: bij het openen en als je na twee uur terugkomt.
     * De app wacht er niet op. Lukt het niet, dan rekent hij verder met de vorige lijst.
     */
    kijkPrijzen: async function (meteen) {
      if (app.demoOpen || !app.prijslijst || app.prijsstand.bezig || (!meteen && (navigator.onLine === false || Date.now() - gekeken < 2 * 3600000))) return;
      gekeken = Date.now();
      app.prijsstand = { bezig: true, uitslag: app.prijsstand.uitslag };
      if (meteen || !app.prijslijsten.length) app.toon();
      const r = await app.prijslijst.haal();
      app.prijsstand = { bezig: false, uitslag: r };
      if (r.every(function (x) { return x.fout; })) gekeken = 0; // de volgende keer weer
      const anders = zetLijsten(r.map(function (x) { return x.lijst; }).filter(Boolean));
      app.toon();
      // Ontbrak er een prijs op je boodschappenlijst, dan vullen we die nu vanzelf aan. Een lijst die al compleet was, blijft zoals hij is.
      const bonnen = anders && !app.demoOpen ? FE.gegevens.weekmenu.vulBonnenAan(app.eigen.stand, app.vandaag(), app.levering()) : [];
      if (bonnen.length) await app.eigen.voerUit(bonnen).catch(function () {}); // lukt bewaren niet, dan staat er bij je lijst dat hij niet meer klopt
    },

    vernieuwApp: function () {
      const sw = app.nieuweVersie;
      navigator.serviceWorker.addEventListener('controllerchange', function () { location.reload(); }, { once: true });
      sw.postMessage('activeer');
    }
  };

  let gekeken = 0;
  /** Is de lijst precies dezelfde als die we al hadden, dan houden we die. Dan hoeft er niets opnieuw uitgerekend. */
  function zetLijsten(l) {
    const zelfde = l.length === app.prijslijsten.length && l.every(function (x, i) { const y = app.prijslijsten[i]; return x.winkel === y.winkel && +x.tijd === +y.tijd && x.producten.length === y.producten.length; });
    if (!zelfde && l.length) app.prijslijsten = l;
    return !zelfde && l.length > 0;
  }

  /** Kom je terug uit de winkelapp en heeft je telefoon de app intussen gesloten, dan sta je weer waar je was. */
  /** Eerst bewaren, dan tekenen. Wat je ziet, staat er dus ook nog als je meteen ververst. */
  async function onthoud(sleutel, waarde) {
    if (!app.demoOpen) await app.eigen.opslag.zetInstelling(sleutel, waarde).catch(function () {});
    app.toon();
  }
  function bewaarPlek() { if (!app.demoOpen && app.maandag) app.eigen.opslag.zetInstelling('plek', { scherm: app.scherm, week: app.maandag, y: Math.round(window.scrollY), tijd: Date.now() }).catch(function () {}); }
  function herstelPlek() {
    app.eigen.opslag.leesInstelling('plek').then(function (p) {
      if (p && p.scherm === app.scherm && p.week === app.maandag && Date.now() - p.tijd < 3 * 3600000) requestAnimationFrame(function () { window.scrollTo(0, p.y); });
    }).catch(function () {});
  }

  let vandaagscherm = null;
  let menuscherm = null;
  let weekscherm = null;
  let tafel = null;
  let smaakscherm = null;

  async function start() {
    app.samenhang = FE.schermen.samenhang.maak(app);
    app.koelkast = FE.schermen.koelkast.maak(app);
    app.kook = FE.schermen.kookstand.maak(app);
    menuscherm = FE.schermen.weekmenu.maak(app);
    vandaagscherm = FE.schermen.vandaag.maak(app);
    weekscherm = FE.schermen.week.maak(app);
    tafel = FE.schermen.tafel.maak(app);
    smaakscherm = FE.schermen.smaak.maak(app);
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
    app.prijzen = FE.prijzen.cache.maak({
      opslag: eigenDb, nu: function () { return new Date(); }, naWijziging: straksTonen,
      bron: FE.prijzen.koopwizer.maak({ fetch: function (url, o) { return window.fetch(url, o); }, nu: function () { return new Date(); } })
    });
    app.prijslijst = FE.prijzen.prijslijst.maak({ opslag: eigenDb, nu: function () { return new Date(); }, fetch: function (url, o) { return window.fetch(url, o); } });
    await app.prijzen.open();
    app.later = new Set((await eigenDb.leesInstelling('later')) || []);
    app.winkelkeuze = (await eigenDb.leesInstelling('winkelkeuze')) || '';
    app.weergave = (await eigenDb.leesInstelling('weergave')) === 'week' ? 'week' : 'dag';
    app.prijslijsten = await app.prijslijst.bewaard();
    FE.schermen.afdruk.luister(app);

    // Een ander venster kan intussen hebben gekoppeld: volg dan dezelfde werkruimte.
    app.eigen.luister(async function () {
      const actief = await eigenDb.leesInstelling('actief');
      if (actief && actief !== app.eigen.wr && !app.verbinding.planner.stand.bezig) app.eigen.kies(actief);
    });

    document.getElementById('merkje').append(FE.schermen.tekenkast.merk());
    if (await eigenDb.leesInstelling('eigenGestart')) app.naarEigen(); else await app.naarDemo();
    app.koelkast.begin();

    Object.keys(SCHERMEN).forEach(function (naam) {
      ['naar-', 'onder-'].forEach(function (waar) { const t = document.getElementById(waar + naam); if (t) t.addEventListener('click', function () { app.kiesScherm(naam); }); });
    });
    ['meer', 'onder-meer'].forEach(function (id) { document.getElementById(id).addEventListener('click', function () { FE.schermen.meer.open(app); }); });
    document.getElementById('smaak-keuken').addEventListener('click', function () { FE.schermen.profiel.open(app); });
    document.getElementById('prijsstatus').addEventListener('click', function () { FE.schermen.prijszoeker.open(app); });
    smal.addEventListener('change', function () { if (app.maandag) app.toon(); });
    document.getElementById('status').addEventListener('click', function () {
      if (app.demoOpen) { FE.schermen.meer.open(app); return; }
      if (app.eigen.stand.verschillen.length) FE.schermen.verschil.open(app); else FE.schermen.google.open(app);
    });
    document.addEventListener('visibilitychange', function () {
      if (omgeving.zichtbaar()) { app.verbinding.planner.wek(); app.kijkPrijzen(false); } else { smaakscherm.bewaarNu(); app.verbinding.planner.rust(); bewaarPlek(); }
    });
    window.addEventListener('pagehide', function () { smaakscherm.bewaarNu(); bewaarPlek(); });
    window.addEventListener('online', function () { app.verbinding.planner.wek(); app.kijkPrijzen(false); straksTonen(); });
    window.addEventListener('offline', function () { app.verbinding.planner.rust(); straksTonen(); });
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
