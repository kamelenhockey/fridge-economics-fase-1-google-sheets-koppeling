/*
  Bepaalt wanneer er wordt gesynchroniseerd.
  Alleen als de app zichtbaar is, er internet is en Google toegang gaf. Nooit op de achtergrond.
*/
(function (FE) {
  'use strict';

  // Een ronde leest twee keer. Google staat 60 leesverzoeken per minuut per gebruiker toe, over alle apparaten
  // samen. Daarom mogen er na wijzigingen drie rondes vlak na elkaar, en daarna één per vijf seconden.
  // Twee apparaten blijven zo samen onder de grens, ook als je een minuut lang doortikt.
  const VOORAF = 2;
  const TIJDEN = { bundelen: 1000, tussen: 5000, peilen: 30000, bezet: 2000, onbevestigd: 5000, eersteFout: 5000, maxFout: 300000, maxPogingen: 6 };

  /**
   * opties: {
   *   omgeving: { zichtbaar(), online(), later(f, ms), wis(id), toeval() }, nu(),
   *   mag(): mag automatisch werken nu, werk(soort): Promise, opWijziging()
   * }
   */
  function maakPlanner(opties) {
    const { omgeving, werk, mag, nu } = opties;
    const s = { bezig: false, fouten: 0, gestopt: false, wachtTot: 0, moetWachten: false, fout: null };
    let wekker = null;
    let gepland = null; // { om, soort }
    let nogEens = false;
    let verbruiktTot = 0; // schuift per ronde vijf seconden op en loopt met de klok weer leeg

    function kan() { return omgeving.zichtbaar() && omgeving.online() && mag(); }

    function naBundelen() { return Math.max(TIJDEN.bundelen, verbruiktTot - VOORAF * TIJDEN.tussen - nu(), s.wachtTot - nu()); }

    function annuleer() {
      if (wekker !== null) omgeving.wis(wekker);
      wekker = null;
      gepland = null;
    }

    function plan(ms, soort) {
      const om = nu() + ms;
      if (gepland && gepland.om <= om && (gepland.soort === 'alles' || soort === 'peil')) return;
      if (gepland && gepland.soort === 'alles') soort = 'alles';
      annuleer();
      gepland = { om, soort };
      wekker = omgeving.later(function () { wekker = null; gepland = null; ronde(soort); }, ms);
    }

    async function ronde(soort) {
      if (s.bezig) { nogEens = nogEens || soort === 'alles'; return; }
      if (!kan() || s.gestopt) { opties.opWijziging(); return; }
      if (nu() < s.wachtTot) { plan(s.wachtTot - nu(), 'alles'); return; }
      annuleer();
      s.bezig = true;
      if (soort === 'alles') verbruiktTot = Math.max(verbruiktTot, nu()) + TIJDEN.tussen;
      opties.opWijziging();
      let volgende = { ms: TIJDEN.peilen, soort: 'peil' };
      try {
        const r = await werk(soort);
        s.fouten = 0; s.fout = null; s.wachtTot = 0; s.moetWachten = false;
        if (r && r.bezet) volgende = { ms: TIJDEN.bezet, soort: 'alles' };
        else if (r && r.wachtend) volgende = { ms: TIJDEN.onbevestigd, soort: 'alles' };
      } catch (e) {
        s.fout = e;
        if (e.tijdelijk) {
          s.fouten++;
          const oplopend = Math.min(TIJDEN.maxFout, TIJDEN.eersteFout * Math.pow(2, s.fouten - 1));
          const wacht = Math.max(Math.round(oplopend * (0.75 + omgeving.toeval() * 0.5)), e.wachtMs || 0);
          s.wachtTot = nu() + wacht;
          s.moetWachten = !!e.wachtMs;
          s.gestopt = s.fouten >= TIJDEN.maxPogingen;
          volgende = { ms: wacht, soort: 'alles' };
        } else {
          volgende = null; // opnieuw proberen helpt niet: de gebruiker is aan zet
        }
      }
      s.bezig = false;
      if (nogEens) { nogEens = false; if (volgende && !s.fout) volgende = { ms: naBundelen(), soort: 'alles' }; }
      if (volgende && !s.gestopt && kan()) plan(volgende.ms, volgende.soort);
      opties.opWijziging();
    }

    return {
      stand: s,
      /** Na een bevestigde wijziging: kort wachten om snelle tikken te bundelen. Zie ook VOORAF. */
      naWijziging: function () {
        if (s.bezig) { nogEens = true; return; }
        if (kan() && !s.gestopt) plan(naBundelen(), 'alles');
      },
      /** App geopend, weer zichtbaar, weer online of net verbonden. */
      wek: function () {
        if (!kan()) { annuleer(); opties.opWijziging(); return Promise.resolve(); }
        // Je bent terug of hebt weer internet: de situatie is veranderd, dus een nieuwe kans.
        if (s.gestopt && !s.moetWachten) { s.gestopt = false; s.fouten = 0; s.wachtTot = 0; }
        return ronde('alles');
      },
      /** Verborgen of offline: niets meer plannen. */
      rust: function () { annuleer(); opties.opWijziging(); },
      /** De knop “Nu synchroniseren”. Alleen een uitdrukkelijke wachttijd van Google houdt dit tegen. */
      nu: function () {
        if (s.moetWachten && nu() < s.wachtTot) return Promise.resolve();
        s.gestopt = false; s.fouten = 0; s.wachtTot = 0; s.fout = null;
        return ronde('alles');
      },
      /** Begin opnieuw na wisselen van account of werkruimte. */
      herstart: function () {
        annuleer();
        Object.assign(s, { fouten: 0, gestopt: false, wachtTot: 0, moetWachten: false, fout: null });
      },
      get gepland() { return gepland; }
    };
  }

  FE.sync.maakPlanner = maakPlanner;
  FE.sync.TIJDEN = TIJDEN;
})(FE);
