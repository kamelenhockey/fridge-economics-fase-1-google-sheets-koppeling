/*
  Eén planning voorbereiden en er voorstellen uit halen.

  Eerst zoeken we een gezamenlijke verzameling weekmenu's (bereid). Schuiven met de prioriteiten zet die verzameling alleen
  opnieuw op volgorde, dus dat gaat meteen. Daarna zoeken we per stand nog gericht verder (verdiep).
  Wat we bij de ene stand vinden telt niet mee bij de andere. Zo geven dezelfde standen altijd hetzelfde voorstel, hoe je er ook kwam.
*/
(function (FE) {
  'use strict';

  const { zoeken, rangschik, wensen, week } = FE.plan;

  function maak(plan, ctx, begin) {
    const zoek = zoeken.maak(plan, ctx);
    const referentie = rangschik.referentie(plan, ctx);
    let basis = zoek.kandidaten();
    const extra = new Map(); // standen → gevonden weekmenu's
    const sleutel = function (standen) { return wensen.IDS.map(function (id) { return standen[id]; }).join(); };

    function samen(lijsten) {
      const uit = new Map();
      lijsten.forEach(function (l) { l.forEach(function (k) { uit.set(k.sleutel, k); }); });
      return Array.from(uit.values()).sort(function (a, b) { return a.sleutel < b.sleutel ? -1 : a.sleutel > b.sleutel ? 1 : 0; });
    }
    function verzameling(standen) { return samen([basis, extra.get(sleutel(standen)) || []]); }

    function* bereid() { yield* zoek.basis(begin); basis = zoek.kandidaten(); extra.set(sleutel(begin), []); }
    function* verdiep(standen) {
      const s = sleutel(standen);
      if (extra.has(s) || wensen.soort(standen) !== 'mix') return;
      let gevonden = yield* zoek.zoek({ standen: standen, budget: ctx.budget, referentie: referentie, dubbel: true, van: basis });
      if (ctx.budget != null) gevonden = gevonden.concat(yield* zoek.zoek({ standen: standen, budget: null, referentie: referentie, van: basis }));
      extra.set(s, gevonden);
    }

    /** Het beste gevonden weekmenu bij deze standen en dit budget. Zonder budget is er geen grens. */
    function kies(standen, budget) {
      const k = verzameling(standen);
      const uit = rangschik.kies(k, standen, budget === undefined ? ctx.budget : budget, rangschik.maatVan(k, referentie));
      uit.leeg = zoek.leeg.map(function (m) { return m.id; });
      uit.gelijk = !!uit.beste && !!zoek.nu && uit.beste.sleutel === zoek.nu.sleutel;
      uit.plan = uit.beste ? zoek.pas(uit.beste) : null;
      return uit;
    }

    /**
     * Budgetten vergelijken: één verzameling en één maat voor alle grenzen. Het referentiebudget blijft je eigen weekbudget.
     * → { opties: [{ budget, keuze }], stappen: [{ vanaf, kandidaat }], maat }
     */
    function* vergelijkBudgetten(standen, grenzen) {
      let gevonden = [];
      if (wensen.soort(standen) === 'mix') {
        for (const g of Array.from(new Set(grenzen)).sort(function (a, b) { return a - b; })) {
          gevonden = gevonden.concat(yield* zoek.zoek({ standen: standen, budget: g, referentie: referentie, van: samen([basis, gevonden]) }));
        }
      }
      const alles = samen([verzameling(standen), gevonden]);
      return budgetten(alles, standen, grenzen, referentie);
    }

    return { zoek: zoek, bereid: bereid, verdiep: verdiep, kies: kies, verzameling: verzameling, vergelijkBudgetten: vergelijkBudgetten, pas: zoek.pas };
  }

  /** Los van het zoeken, zodat de test een vaste verzameling kan geven. */
  function budgetten(kandidaten, standen, grenzen, referentie) {
    const maat = rangschik.maatVan(kandidaten, referentie);
    return {
      opties: grenzen.map(function (g) { return { budget: g, keuze: rangschik.kies(kandidaten, standen, g, maat) }; }),
      stappen: rangschik.verloop(kandidaten, standen, maat), goedkoopste: rangschik.goedkoopste(kandidaten), maat: maat
    };
  }

  /** Wat levert een hoger budget echt op? van en naar zijn uitkomsten van kies. → { extra, grens } of null als meer geld niets beters geeft */
  function meerwaarde(van, naar) {
    if (van.status !== 'gevonden' || naar.status !== 'gevonden' || van.beste.sleutel === naar.beste.sleutel || naar.beste.cent <= van.beste.cent) return null;
    return { extra: naar.beste.cent - van.beste.cent, grens: naar.beste.cent };
  }

  /**
   * Voert een generator in korte beurten uit, zodat het scherm ondertussen reageert. Een nieuwe opdracht stopt de vorige.
   * omgeving: { nu(), later(functie) }. klaar(uitkomst) wordt alleen voor de laatste opdracht aangeroepen.
   */
  function loper(omgeving, beurtMs) {
    let nummer = 0;
    return {
      get bezig() { return this.loopt; }, loopt: false,
      start: function (generator, klaar, stuk) {
        const ik = ++nummer;
        const zelf = this;
        zelf.loopt = true;
        (function beurt() {
          if (ik !== nummer) return;
          const begin = omgeving.nu();
          try {
            let r;
            do { r = generator.next(); } while (!r.done && omgeving.nu() - begin < (beurtMs || 10));
            if (r.done) { zelf.loopt = false; klaar(r.value); return; }
          } catch (e) { zelf.loopt = false; if (stuk) stuk(e); else throw e; return; }
          omgeving.later(beurt);
        })();
      },
      stop: function () { nummer++; this.loopt = false; }
    };
  }

  /** Wissel één gerecht: hooguit drie haalbare alternatieven. De rest van de week blijft staan. → [{ r, plan, vooraf, meting }] */
  function alternatieven(plan, id, ctx, standen, hoeveel) {
    const anders = week.IDS.reduce(function (p, x) { const m = week.moment(p, x); return x === id || m.wat !== 'maken' ? p : week.zet(p, x, { vast: true }); }, week.zet(plan, id, { wat: 'maken', vast: false, van: null }));
    const z = zoeken.maak(anders, ctx);
    if (z.leeg.length || !z.open.length) return [];
    const nu = plan.momenten[id] && plan.momenten[id].recept;
    let alle = [];
    for (let vaker = 0; !alle.length && vaker <= 3; vaker++) alle = z.opties[0].map(function (o, j) { return { o: o, k: z.meet([j], vaker) }; }).filter(function (x) { return x.k && !(nu && nu.id === x.o.r.id && (nu.variant || null) === x.o.r.variant); });
    const maat = rangschik.maatVan(alle.map(function (x) { return x.k; }), rangschik.referentie(anders, ctx));
    alle.sort(function (a, b) { return rangschik.vergelijk(a.k, b.k, standen, maat); });
    return alle.slice(0, hoeveel || 3).map(function (x) {
      return { r: x.o.r, meting: x.k, plan: week.zet(plan, id, { wat: 'maken', van: null, vooraf: x.o.vooraf, recept: { id: x.o.r.id, versie: x.o.r.versie, variant: x.o.r.variant, naam: x.o.r.naam } }) };
    });
  }

  FE.plan.planner = { maak, budgetten, meerwaarde, loper, alternatieven };
})(FE);
