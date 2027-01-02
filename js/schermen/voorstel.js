/*
  Zoeken naar een beter weekmenu en het voorstel bewaren zolang je kijkt. Tekent niets.
  Een voorstel staat alleen in het geheugen van dit scherm. Pas toepassen() schrijft iets op, in één handeling.
*/
(function (FE) {
  'use strict';

  const { ids, schema } = FE.kern;
  const { week: W, planner, uitleg, rangschik, aanpassen } = FE.plan;
  const { weekmenu, keuken, invullen, administratie } = FE.gegevens;
  const { toast } = FE.schermen.dom;
  const RUST = 220; // zo lang stil met slepen en we zoeken verder

  function maak(app, teken) {
    const loper = planner.loper({ nu: function () { return performance.now(); }, later: function (f) { setTimeout(f, 0); } }, 9);
    let gelezen = null;
    let laatste = null;  // waar je het laatst naar zocht
    let sessie = null; // { sleutel, pl, klaar, daarna }
    let pauze = null;

    const v = {
      concept: null,   // standen waarmee je schuift, nog niet bewaard
      standenVoor: null, // je prioriteiten van voordat je eraan begon te schuiven, voor "Terug naar hoe het was"
      actief: null,    // het voorstel: { soort, status, plan, standen, uitkomst, cijfers, tekort, leeg, ... }
      bezig: false, terugweg: null, tijd: null
    };

    /** Alles over de gekozen week, één keer uitgerekend per stand. */
    v.basis = function () {
      const stand = app.blad().stand;
      const vandaag = app.vandaag();
      // Zoeken we nog, of sta je naar een voorstel te kijken, dan rekenen we door met de prijzen waarmee we begonnen. Nieuwe prijzen tellen daarna.
      const levering = (v.actief || v.bezig || loper.bezig) && gelezen && gelezen.levering && gelezen.levering.live && !app.demoOpen && gelezen.stand === stand && gelezen.week === app.maandag && gelezen.vandaag === vandaag ? gelezen.levering : app.levering();
      if (gelezen && gelezen.stand === stand && gelezen.week === app.maandag && gelezen.vandaag === vandaag && gelezen.levering === levering) return gelezen;
      const plan = weekmenu.lees(stand, app.maandag);
      const ctx = weekmenu.context(stand, app.maandag, vandaag, levering);
      const h = plan ? weekmenu.huidigeBon(stand, app.maandag, vandaag, levering) : null;
      const b = {
        stand: stand, week: app.maandag, vandaag: vandaag, levering: levering, plan: plan, ctx: ctx, standen: weekmenu.standen(stand, app.maandag), standaard: weekmenu.standaardStanden(stand),
        bon: h && h.bon, actueel: !h || h.actueel, prijzen: !!h && h.prijzen, oud: h ? h.oud : null, uitkomst: h ? h.uitkomst : FE.reken.bereken(keuken.invoer(stand, app.maandag, vandaag, levering)),
        fouten: plan ? W.controles(plan, ctx.zoek, ctx) : [],
        sleutel: ids.controlegetal(ids.stabiel([app.demoOpen, plan, ctx.profiel, ctx.budget, vandaag, weekmenu.vinger(keuken.invoer(stand, app.maandag, vandaag, levering, plan)), (levering && levering.live ? levering.peildatum + ' ' + levering.artikelen.length : ''), ctx.kiesbaar.map(function (r) { return [r.id, r.versie]; })]))
      };
      b.cijfers = plan ? uitleg.samenvat(plan, ctx, b.uitkomst) : null;
      const binnen = !app.demoOpen && gelezen && gelezen.stand === stand && gelezen.week === b.week && !(gelezen.levering && gelezen.levering.live) && !!levering && levering.live;
      gelezen = b;
      if ((sessie && sessie.sleutel !== b.sleutel) || (v.actief && v.actief.sleutel !== b.sleutel)) { // de week is veranderd, hier of op een ander apparaat
        const had = !!v.actief;
        const bezig = had || v.bezig;
        stop();
        // Zocht je al terwijl de winkelprijzen er nog niet waren, dan beginnen we opnieuw, nu met die prijzen.
        // Verander je op het tabblad "Prioriteiten" nog iets, bijvoorbeeld hoe vaak je vlees wilt, dan gaat het voorstel mee.
        const mee = (app.scherm === 'smaak' || app.paneelOpen()) && v.tePlannen(b);
        if ((binnen || mee) && bezig && laatste && !v.concept) { v.bezig = true; Promise.resolve().then(function () { zoekVerder(mee ? b.standen : laatste.standen, mee ? 'prioriteiten' : laatste.soort); }); }
        else if (had) toast('Je week is veranderd. Het voorstel is vervallen.');
        if (v.concept) Promise.resolve().then(function () { if (v.concept) zoekVerder(v.concept, 'prioriteiten'); });
      }
      return b;
    };

    function stop() {
      clearTimeout(pauze);
      loper.stop();
      sessie = null;
      v.actief = null;
      v.bezig = false;
    }
    function stuk(e) { v.bezig = false; toast('Zoeken lukte niet. ' + (e && e.message ? e.message : '')); teken(); }

    /** Eerst de gezamenlijke verzameling, daarna 'daarna'. De laatste opdracht telt. */
    function metVerzameling(daarna) {
      const b = v.basis();
      if (sessie && sessie.klaar) { daarna(); return; }
      if (sessie) { sessie.daarna = daarna; return; }
      const s = sessie = { sleutel: b.sleutel, pl: planner.maak(b.plan, b.ctx, b.standen), klaar: false, daarna: daarna };
      v.bezig = true;
      const begin = performance.now();
      loper.start(s.pl.bereid(), function () { s.klaar = true; v.bezig = false; v.tijd = Math.round(performance.now() - begin); s.daarna(); }, stuk);
    }

    /** Maakt van een gevonden weekmenu een voorstel met zijn eigen bon. */
    function voorstel(soort, plan, standen, k) {
      const b = v.basis();
      const u = weekmenu.maakBon(b.stand, plan, b.vandaag, b.levering);
      v.actief = { soort: soort, sleutel: b.sleutel, status: k ? k.status : 'gevonden', tekort: k ? k.tekort : 0, plan: plan, standen: standen, uitkomst: u.uitkomst, cijfers: uitleg.samenvat(plan, b.ctx, u.uitkomst),
        wissels: uitleg.wissels(plan, b.plan, b.ctx.zoek), goedkoopste: k && k.goedkoopste ? k.goedkoopste.cent : null, ideeen: null };
      return v.actief;
    }
    function toonKeuze(standen, soort) {
      const k = sessie.pl.kies(standen);
      if (!k.beste) {
        const b = v.basis();
        v.actief = { soort: soort, sleutel: b.sleutel, status: 'geen', plan: null, standen: standen, wissels: [], leeg: k.leeg.map(function (id) { return Object.assign({ id: id }, uitleg.waaromLeeg(b.plan, id, b.ctx)); }),
          klem: aanpassen.afwisselingKlem(b.plan, b.ctx, sessie.pl.zoek) };
        return;
      }
      voorstel(soort, k.plan, standen, k);
    }
    function zoekVerder(standen, soort) {
      laatste = { standen: standen, soort: soort };
      metVerzameling(function () {
        const s = sessie;
        toonKeuze(standen, soort);
        v.bezig = true;
        teken();
        loper.start(s.pl.verdiep(standen), function () {
          v.bezig = false;
          toonKeuze(standen, soort);
          teken();
          if (v.actief.status === 'te-duur') zoekIdeeen(v.actief);
        }, stuk);
      });
      teken();
    }
    function zoekIdeeen(a) {
      const b = v.basis();
      loper.start(aanpassen.bijTeDuur(b.plan, b.ctx, a.plan, a.cijfers.cent), function (lijst) { if (v.actief === a) { a.ideeen = lijst; teken(); } }, stuk);
    }

    // ---------- Wat het scherm kan vragen ----------

    /** Valt er deze week nog iets te kiezen? */
    v.tePlannen = function (b) { return !!b.plan && W.lijst(b.plan).some(function (m) { return m.wat === 'maken' && !m.klaar && m.datum >= b.vandaag; }); };
    /** Tijdens slepen: meteen op volgorde zetten wat er al is. Na een korte rust, of bij loslaten, verder zoeken. */
    v.schuif = function (standen, losgelaten) {
      v.concept = standen;
      clearTimeout(pauze);
      if (!v.basis().plan) { teken(); return; }
      if (sessie && sessie.klaar) { loper.stop(); v.bezig = false; toonKeuze(standen, 'prioriteiten'); }
      teken();
      const verder = function () { if (v.concept) zoekVerder(v.concept, 'prioriteiten'); };
      if (losgelaten) verder(); else pauze = setTimeout(verder, RUST);
    };
    v.optimaliseer = function () { zoekVerder(v.concept || v.basis().standen, 'zoek'); };
    v.goedkoopste = function () {
      metVerzameling(function () {
        const g = rangschik.goedkoopste(sessie.pl.verzameling(v.basis().standen));
        if (g) { voorstel('goedkoopste', sessie.pl.pas(g), v.basis().standen, { status: v.basis().ctx.budget == null || g.cent <= v.basis().ctx.budget ? 'gevonden' : 'te-duur', tekort: g.cent - (v.basis().ctx.budget || 0), goedkoopste: g }); } else toonKeuze(v.basis().standen, 'goedkoopste');
        teken();
        if (v.actief.status === 'te-duur') zoekIdeeen(v.actief);
      });
      teken();
    };
    /**
     * Met dezelfde maaltijden zo min mogelijk vers eten over. Kijkt alleen naar complete menu's die binnen je budget passen
     * en bij je voorkeuren horen. Verandert niets: je krijgt een voorstel, en pas Toepassen schrijft iets op.
     */
    v.restanten = function () {
      metVerzameling(function () {
        const s = sessie;
        const standen = v.concept || v.basis().standen;
        v.bezig = true;
        loper.start(s.pl.verdiep(standen), function () {
          v.bezig = false;
          const b = v.basis();
          const nu = b.cijfers;
          const past = s.pl.verzameling(standen).filter(function (x) { return x.volledig && (b.ctx.budget == null || x.cent <= b.ctx.budget); })
            .sort(function (x, y) { return x.bederf - y.bederf || x.cent - y.cent; }).slice(0, 24);
          // Van de beste rekenen we precies na wat er vers overblijft, ook van wat je al in huis hebt.
          const gram = nu && nu.volledig ? uitleg.versOver(nu, b.ctx) : Infinity;
          const beste = past.map(function (x) { const plan = s.pl.pas(x); const c = uitleg.samenvat(plan, b.ctx, weekmenu.maakBon(b.stand, plan, b.vandaag, b.levering).uitkomst); return { plan: plan, over: uitleg.versOver(c, b.ctx), cent: c.cent, mag: c.volledig }; })
            .filter(function (x) { return x.mag && x.over < gram; }).sort(function (x, y) { return x.over - y.over || x.cent - y.cent; })[0];
          voorstel('restanten', beste ? beste.plan : b.plan, b.standen, null);
          v.actief.restnu = nu ? nu.over : [];
          teken();
        }, stuk);
      });
      teken();
    };
    /** Alleen de lege plekken vullen. Wat je zelf koos blijft staan. */
    v.vulAan = function () {
      const b = v.basis();
      const vast = W.IDS.reduce(function (p, id) { const m = W.moment(p, id); return m.wat === 'maken' && m.recept ? W.zet(p, id, { vast: true }) : p; }, b.plan);
      const pl = planner.maak(vast, b.ctx, b.standen);
      if (sessie && !sessie.klaar) sessie = null; // er loopt maar één zoektocht tegelijk
      v.bezig = true;
      teken();
      loper.start(pl.bereid(), function () {
        const k = pl.kies(b.standen);
        v.bezig = false;
        if (v.basis().sleutel !== b.sleutel) { teken(); return; }
        if (!k.beste) { metVerzameling(function () { toonKeuze(b.standen, 'zoek'); teken(); }); return; }
        const plan = W.IDS.reduce(function (p, id) { const m = W.moment(p, id); if (m.wat !== 'maken' || m.recept) return p; const n = W.moment(k.plan, id); return W.zet(p, id, { wat: n.wat, van: n.van, recept: n.recept, vooraf: n.vooraf }); }, b.plan);
        voorstel('vullen', plan, b.standen, k);
        teken();
      }, stuk);
    };
    /** Vergelijkt budgetten met één verzameling. klaar(uitkomst, pas) */
    v.budgetten = function (grenzen, klaar) {
      metVerzameling(function () {
        const s = sessie;
        const b = v.basis();
        const standen = v.concept || b.standen;
        v.bezig = false;
        loper.start((function* () { yield* s.pl.verdiep(standen); return yield* s.pl.vergelijkBudgetten(standen, grenzen); })(), function (u) { klaar(u, function (k) { return s.pl.pas(k); }); }, stuk);
      });
    };
    /** De goedkoopste gevonden week als maatstaf voor "Waarom deze week?". klaar({ plan, cijfers } | null) */
    v.maatstaf = function (klaar) {
      metVerzameling(function () {
        const b = v.basis();
        const g = rangschik.goedkoopste(sessie.pl.verzameling(b.standen));
        if (!g) { klaar(null); return; }
        const plan = sessie.pl.pas(g);
        klaar({ plan: plan, cijfers: uitleg.samenvat(plan, b.ctx, weekmenu.maakBon(b.stand, plan, b.vandaag, b.levering).uitkomst) });
      });
    };

    v.terug = function () { clearTimeout(pauze); loper.stop(); v.bezig = false; if (sessie && !sessie.klaar) sessie = null; v.actief = null; teken(); };
    v.stop = function () { clearTimeout(pauze); stop(); v.concept = null; v.standenVoor = null; gelezen = null; };

    // ---------- Bewaren ----------

    /** Bewaart een plan met één handeling en onthoudt de weg terug. o: { standen, budget, tekst, mee: wijzigingen die erbij horen } */
    v.bewaar = async function (plan, o) {
      const b = v.basis();
      const extra = o || {};
      const voor = { week: b.week, plan: b.plan, standen: b.standen, budget: b.ctx.weekbudget, metBudget: extra.budget !== undefined, demo: app.demoOpen, mee: (extra.mee || []).map(function (x) { return x.recordId; }) };
      const gelukt = await app.wijzig(function (blad) {
        const mee = extra.mee || [];
        let lijst = weekmenu.bewaar(mee.length ? invullen.schijn(blad.stand, mee) : blad.stand, plan, extra.standen || (b.plan ? null : b.standen), app.vandaag(), app.levering());
        if (extra.budget !== undefined) lijst = lijst.concat(invullen.zet(blad.stand, 'weekbudget', schema.weekbudgetId(plan.week), { week: plan.week, budgetCent: extra.budget }));
        lijst = mee.concat(lijst);
        return lijst.length ? blad.voerUit(lijst) : null;
      });
      if (!gelukt) return false;
      voor.na = merk(b.week);
      v.terugweg = voor;
      app.toon();
      if (extra.tekst !== null) toast(extra.tekst || 'Weekmenu bijgewerkt', 'Ongedaan maken', v.ongedaan);
      return true;
    };
    /** Haalt het hele weekmenu weg, op al je gekoppelde apparaten. Voorraad, budget en eigen boodschappen blijven. */
    v.verwijder = async function () {
      const b = v.basis();
      if (!b.plan) return;
      const voor = { week: b.week, plan: b.plan, standen: b.standen, budget: null, metBudget: false, demo: app.demoOpen, mee: [] };
      if (!(await app.wijzig(function (blad) { return blad.voerUit([invullen.weg(blad.stand.records.get(FE.kern.soorten.weekplanId(b.week)))]); }))) return;
      voor.na = merk(b.week);
      v.terugweg = voor;
      app.toon();
      toast('Weekmenu verwijderd', 'Ongedaan maken', v.ongedaan);
    };
    v.toepassen = async function () {
      const a = v.actief;
      if (!a || !a.plan) return;
      const standen = a.standen;
      v.concept = null;
      v.actief = null;
      if (await v.bewaar(a.plan, { standen: standen, budget: a.budget })) v.standenVoor = null; else { v.actief = a; teken(); }
    };
    /** Bewaart je prioriteiten. doe(stand) geeft de wijzigingen. Je menu blijft staan, en een menu dat je net koos kun je nog steeds ongedaan maken. */
    v.zetStanden = async function (doe) {
      const blad = app.blad();
      const voor = weekmenu.prioriteiten(blad.stand, app.vandaag());
      const t = v.terugweg;
      const klopt = t && t.demo === app.demoOpen && merk(t.week) === t.na;
      if (!(await app.wijzig(function (x) { const l = doe(x.stand); return l.length ? x.voerUit(l) : null; }))) return false;
      if (app.blad() !== blad) return true;
      if (!v.standenVoor) v.standenVoor = voor;
      if (klopt && v.terugweg === t) { t.standen = weekmenu.standen(blad.stand, t.week); t.na = merk(t.week); }
      return true;
    };
    v.kanTerug = function () { return !!v.terugweg && v.terugweg.week === app.maandag && v.terugweg.demo === app.demoOpen; };
    v.ongedaan = async function () {
      const t = v.terugweg;
      if (!t || t.demo !== app.demoOpen) return;
      const stand = app.blad().stand;
      if (merk(t.week) !== t.na) {
        v.terugweg = null;
        toast('Je week is daarna nog veranderd. Ongedaan maken kan niet meer.');
        teken();
        return;
      }
      v.terugweg = null;
      const gelukt = await app.wijzig(function (blad) {
        let lijst = t.plan ? weekmenu.bewaar(blad.stand, volledig(t.plan), t.standen, app.vandaag(), app.levering()) : [invullen.weg(blad.stand.records.get(FE.kern.soorten.weekplanId(t.week)))];
        if (t.metBudget) lijst = lijst.concat(invullen.zet(blad.stand, 'weekbudget', schema.weekbudgetId(t.week), { week: t.week, budgetCent: t.budget }));
        const mee = t.mee.map(function (id) { return blad.stand.records.get(id); }).filter(function (r) { return r && !r.verwijderd; });
        if (mee.length) lijst = lijst.concat(administratie.terug(blad.stand, mee));
        return blad.voerUit(lijst);
      });
      if (gelukt) { app.toon(); toast('Teruggezet'); }
    };
    /** Hieraan zien we of een week intussen is veranderd. */
    function merk(week) { const s = app.blad().stand; return ids.stabiel([weekmenu.lees(s, week), weekmenu.standen(s, week)]); }
    /** Een plek die er later bij kwam, gaat bij ongedaan maken weer op overslaan. */
    function volledig(plan) {
      const nu = weekmenu.lees(app.blad().stand, plan.week);
      const uit = Object.assign({}, plan, { momenten: Object.assign({}, plan.momenten) });
      Object.keys(nu ? nu.momenten : {}).forEach(function (id) { if (!uit.momenten[id]) uit.momenten[id] = Object.assign({}, W.LEEG); });
      return uit;
    }
    return v;
  }

  FE.schermen.voorstel = { maak };
})(FE);
