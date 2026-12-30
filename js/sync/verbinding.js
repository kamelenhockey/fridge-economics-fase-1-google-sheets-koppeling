/* Knoopt toegang, API, motor, koppeling en planner aan elkaar voor de schermen. */
(function (FE) {
  'use strict';

  /** opties: { opslag, werkblad, toegang, fetch, omgeving, opWijziging() } */
  function maakVerbinding(opties) {
    const { opslag, werkblad, toegang, omgeving } = opties;
    const klok = function () { return opslag.nu().getTime(); };

    const api = FE.google.maakApi({
      fetch: opties.fetch, token: toegang.token, online: omgeving.online, nu: klok,
      opVerlopen: function () { toegang.wis(); }
    });
    const motor = FE.sync.maakMotor({
      opslag, api, nu: opslag.nu, metSlot: FE.sync.maakSlot(opslag),
      identiteit: function () { return toegang.geldig() ? koppeling.ik : null; }
    });
    const koppeling = FE.sync.maakKoppeling({ opslag, api, motor, nu: opslag.nu });

    function gekoppeld() {
      const w = werkblad.werkruimte;
      return !!w && w.soort === 'google' && w.gekoppeld;
    }
    function bevoegd() {
      return gekoppeld() && toegang.geldig() && !!koppeling.ik && koppeling.ik.accountId === werkblad.werkruimte.accountId;
    }

    async function werk(soort) {
      try {
        return soort === 'peil' ? await motor.peil(werkblad.wr) : await motor.synchroniseer(werkblad.wr);
      } finally {
        await werkblad.vernieuw();
        werkblad.meld();
      }
    }

    const planner = FE.sync.maakPlanner({
      omgeving, werk, nu: klok, opWijziging: opties.opWijziging,
      mag: function () { return bevoegd() && !werkblad.werkruimte.pauze; }
    });

    werkblad.naWijziging = planner.naWijziging;

    /** Voert een koppelstap uit en gaat bij 'klaar' meteen over op de gedeelde werkruimte. */
    async function stap(belofte) {
      const r = await belofte;
      if (r.stap === 'klaar') {
        planner.herstart();
        await werkblad.kies(r.wr);
        werkblad.meld();
        await planner.wek();
      }
      return r;
    }

    return {
      api, motor, koppeling, planner, toegang, gekoppeld, bevoegd,
      /** Roep rechtstreeks aan vanuit een klik. */
      verbind: function (vraag, keuze) {
        const toestemming = toegang.vraagToestemming(vraag);
        return stap(toestemming.then(async function () {
          await koppeling.identificeer();
          return koppeling.zoek(keuze);
        }));
      },
      zoek: function (keuze) { return stap(koppeling.zoek(keuze)); },
      maak: function () { return stap(koppeling.maak()); },
      maakAf: function (id) { return stap(koppeling.maakAf(id)); },
      open: function (id) { return stap(koppeling.open(id)); },
      voegSamen: function (v) { return stap(koppeling.voegSamen(v)); },
      gebruikGoogle: function (v) { return stap(koppeling.gebruikGoogle(v)); },
      async ontkoppel() {
        planner.rust();
        planner.herstart();
        await koppeling.ontkoppel(werkblad.wr);
        toegang.wis();
        await werkblad.vernieuw();
        werkblad.meld();
      },
      /** De knop in Meer. Na een pauze wordt alles opnieuw gelezen. */
      async synchroniseerNu() {
        if (werkblad.werkruimte.pauze) return this.herlees();
        return planner.nu();
      },
      async herlees(keuze) {
        try {
          const r = await motor.herlees(werkblad.wr, keuze);
          planner.herstart();
          return r;
        } finally {
          await werkblad.vernieuw();
          werkblad.meld();
          planner.wek();
        }
      },
      status: function () {
        const w = werkblad.werkruimte || {};
        const p = planner.stand;
        return FE.sync.status({
          soort: w.soort, gekoppeld: gekoppeld(), online: omgeving.online(), toegang: bevoegd(), bezig: p.bezig,
          wachtend: werkblad.wachtend, verschillen: werkblad.stand.verschillen.length, pauze: w.pauze || null,
          fout: p.fout, gestopt: p.gestopt, wachtTot: p.wachtTot, laatsteUpdate: w.laatsteUpdate, nu: klok()
        });
      }
    };
  }

  FE.sync.maakVerbinding = maakVerbinding;
})(FE);
