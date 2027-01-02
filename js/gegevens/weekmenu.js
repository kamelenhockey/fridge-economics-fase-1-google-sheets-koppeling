/*
  Van bewaarde gegevens naar een weekmenu, en terug. Dit bestand rekent niets zelf uit: dat doen js/plan en js/reken.

  Werkelijk  is wat je hebt bevestigd: je voorraad.
  Gepland    is het bewaarde weekmenu met zijn bon.
  Voorstel   is een plan in het geheugen van het scherm. Dat komt hier pas binnen als je op Toepassen klikt.
*/
(function (FE) {
  'use strict';

  const { soorten, datum, ids, plansoorten } = FE.kern;
  const { week: W, wensen, recept, kansen } = FE.plan;
  const { keuken, invullen, gerechten } = FE.gegevens;
  const { levend, waarde } = keuken;

  // ---------- Profiel, keuken en smaak ----------

  function profiel(stand) {
    const p = Object.assign({}, waarde(stand, soorten.PROFIEL));
    delete p.prioriteiten; // die vraag je op met standen(): anders begint het zoeken opnieuw bij elke schuif
    const k = waarde(stand, soorten.KEUKEN);
    if (k) p.keuken = { spullen: k.spullen, ingesteld: k.ingesteld === true };
    p.voorkeur = { ingredient: {}, recept: {}, keuken: {}, gerecht: {}, smaak: {} };
    levend(stand, 'smaak').forEach(function (r) { const v = r.velden; if (p.voorkeur[v.soort] && v.oordeel !== 'prima') p.voorkeur[v.soort][v.waarde] = v.oordeel; });
    p.geleerd = FE.gegevens.oordelen.geleerd(stand, p.voorkeur);
    return wensen.profiel(p);
  }
  function standaardStanden(stand) { const v = waarde(stand, soorten.PROFIEL); return (v && v.prioriteiten) || wensen.BEGIN; }

  // ---------- Recepten ----------

  /** De laatste versie van elk recept, met je eigen recepten erachter. */
  function recepten(stand) {
    const uit = new Map();
    FE.gegevens.recepten.RECEPTEN.concat(eigen(stand)).forEach(function (r) { const al = uit.get(r.id); if (!al || al.versie < r.versie) uit.set(r.id, r); });
    return Array.from(uit.values()).map(FE.gegevens.oordelen.vergroter(stand));
  }
  function eigen(stand, ookWeg) {
    return Array.from(stand.records.values()).filter(function (r) { return r.recordType === 'eigenrecept' && r.velden.versies && (ookWeg || (!r.verwijderd && !r.velden.gearchiveerd)); }).reduce(function (uit, r) {
      return uit.concat(r.velden.versies.map(function (v) {
        return Object.assign({ familie: r.recordId, keuken: null, gerecht: 'eigen', bereiding: 'koken', smaken: [], pit: 0, mee: false, porties: 1, stappen: [], snijwerk: 0, techniek: 0,
          pitten: 0, spullen: [], handig: [], afwas: [], bewaren: 0, koud: null, koelkast: null, vooraf: null, varianten: [], beeld: { vorm: 'kom', vulling: '#efe3c2', stukjes: ['#c9a25a', '#a9cf8e'], strooi: '#9a6538' },
          hoofd: v.ingredienten.length ? v.ingredienten[0].ingredientId : null }, v, { id: r.recordId, eigen: true });
      }));
    }, []);
  }
  /** Vindt ook een eigen recept dat je hebt verwijderd of gearchiveerd: weken waarin het al stond, blijven kloppen. */
  function zoeker(stand) {
    const alle = new Map(FE.gegevens.recepten.RECEPTEN.concat(eigen(stand, true)).map(function (r) { return [r.id + '@' + r.versie, r]; }));
    const groter = FE.gegevens.oordelen.vergroter(stand);
    return function (id, versie, variant) { const r = groter(alle.get(id + '@' + versie) || gerechten.lees(id, versie)); return r ? recept.maak(r, variant) : null; };
  }

  // ---------- Het bewaarde plan ----------

  function lees(stand, week) {
    const r = stand.records.get(soorten.weekplanId(week));
    if (!r || r.verwijderd) return null;
    const momenten = {};
    plansoorten.PLEKKEN.forEach(function (p) { if (r.velden[p]) momenten[p] = r.velden[p]; });
    const plan = { week: week, eters: r.velden.eters, kookzin: r.velden.kookzin || null, momenten: momenten };
    const klaar = {};
    plansoorten.PLEKKEN.forEach(function (p) { if (waarde(stand, soorten.bereidingId(week, p)) || waarde(stand, soorten.gegetenId(week, p))) klaar[p] = true; });
    if (Object.keys(klaar).length) plan.klaar = klaar;
    return plan;
  }
  function nieuw(stand, week) { return { week: week, eters: profiel(stand).eters, kookzin: null, momenten: {} }; }
  /** Neem je je lunch meestal mee, dan begint een nieuwe lunch met die plek. */
  function lunchplek(p) {
    const l = p.lunchplek || {};
    return l.mee ? { plek: 'mee', lunchplek: { koelkast: l.koelkast == null ? null : l.koelkast, magnetron: l.magnetron == null ? null : l.magnetron, koud: !!l.koud } } : { plek: 'thuis', lunchplek: null };
  }
  /** De standen van deze week. Een nieuwe week begint met je standaard. */
  function standen(stand, week) { const v = waarde(stand, soorten.weekplanId(week)); return (v && v.prioriteiten) || standaardStanden(stand); }
  function bon(stand, week) { const v = waarde(stand, soorten.weekplanId(week)); return (v && v.bon) || null; }

  /** De eetmomenten uit alle weekmenu's tot en met deze week. plan vervangt het bewaarde menu van deze week, null laat het weg. */
  function eetmomenten(stand, week, plan) {
    const zoek = zoeker(stand);
    let uit = [];
    levend(stand, 'weekplan').forEach(function (r) {
      const w = r.velden.week;
      if (w > week || (w === week && plan !== undefined)) return;
      uit = uit.concat(W.eetmomenten(lees(stand, w), zoek).eetmomenten);
    });
    return plan ? uit.concat(W.eetmomenten(plan, zoek).eetmomenten) : uit;
  }

  /**
   * Waar de planner uit kiest. Zijn de winkelprijzen binnen, dan zijn dat de gerechten die nu voordelig zijn, plus je favorieten en wat er al in je menu staat.
   * Vleesvervangers die je niet wilt, doen nergens mee: ook niet als ze nog in je menu staan. Dan verdwijnen ze bij het volgende voorstel.
   * Zonder winkelprijzen valt er niets op prijs te kiezen. Dan zijn het de vaste recepten.
   */
  function kiesbaar(ctx, plan) {
    const op = kansen.kandidaten(ctx, plan);
    const uit = new Map();
    const mee = function (l) { return wensen.zonderVervangers(l.filter(Boolean), ctx.profiel); };
    const vast = mee(ctx.recepten);
    const zet = function (r) { if (r && !uit.has(r.id)) uit.set(r.id, ctx.groter ? ctx.groter(r) : r); };
    (op || vast).forEach(zet);
    if (op) {
      Object.keys(ctx.profiel.voorkeur.recept).sort().forEach(function (id) { if (ctx.profiel.voorkeur.recept[id] === 'favoriet') zet(ctx.recepten.find(function (r) { return r.id === id; }) || gerechten.lees(id)); });
      const g = ctx.profiel.geleerd; // wat je eerder lekker vond doet altijd mee bij het kiezen
      if (g) mee(Object.keys(g.recept).sort().filter(function (id) { return g.recept[id] > 0; }).map(function (id) { return ctx.recepten.find(function (r) { return r.id === id; }) || gerechten.lees(id); })).forEach(zet);
      W.SOORTEN.forEach(function (s) { // is er voor een soort bijna niets te vinden, dan mag alles
        if (Array.from(uit.values()).filter(function (r) { return r.soorten.indexOf(s) !== -1; }).length < 4) vast.forEach(function (r) { if (r.soorten.indexOf(s) !== -1) zet(r); });
      });
    }
    if (plan) W.lijst(plan).forEach(function (m) { if (m.recept) mee([ctx.recepten.find(function (r) { return r.id === m.recept.id; }) || gerechten.lees(m.recept.id, m.recept.versie)]).forEach(zet); });
    return Array.from(uit.values());
  }

  /** Alles wat de planner nodig heeft. vandaag en de prijzen komen van buiten. */
  function context(stand, week, vandaag, levering) {
    const inv = keuken.invoer(stand, week, vandaag, levering, null);
    const ing = new Map(inv.ingredienten.map(function (i) { return [i.id, i]; }));
    const b = waarde(stand, FE.kern.schema.weekbudgetId(week));
    const betaald = levend(stand, 'aankoop').reduce(function (n, r) { return n + (r.velden.week === week ? r.velden.betaaldCent || 0 : 0); }, 0);
    const ctx = {
      profiel: profiel(stand), recepten: recepten(stand), zoek: zoeker(stand), groter: FE.gegevens.oordelen.vergroter(stand), ingredienten: ing, vandaag: vandaag, koopdatum: inv.keuze.datum, zondag: datum.verschuif(week, 6),
      partijen: inv.partijen, levering: inv.levering, keuze: inv.keuze, andere: inv.eetmomenten,
      // Wat je al betaalde is op. De planner verdeelt alleen wat er van je weekbudget over is.
      weekbudget: b ? b.budgetCent : null, betaald: betaald, budget: b && b.budgetCent != null ? Math.max(0, b.budgetCent - betaald) : null,
      inHuis: function (r, porties, dag) {
        return recept.hoeveelheden(r, porties).every(function (h) {
          const n = FE.reken.eenheden.naarBasis(h.hoeveelheid, ing.get(h.ingredientId));
          return n != null && inv.partijen.reduce(function (s, p) { return s + (p.ingredientId === h.ingredientId && (!p.gebruikVoor || p.gebruikVoor >= dag) ? FE.reken.voorraad.aanwezig(p) : 0); }, 0) >= n;
        });
      }
    };
    ctx.kiesbaar = kiesbaar(ctx, lees(stand, week));
    return ctx;
  }

  // ---------- De bon bij het menu ----------

  /** Verandert zodra iets verandert waar de bon van afhangt. De prijslijsten van de winkels staan er niet in: die veranderen elke dag, en je boodschappenlijst verandert daar niet vanzelf door. */
  function vinger(inv) {
    return ids.controlegetal(ids.stabiel([
      inv.eetmomenten.map(function (m) { return [m.id, m.datum, m.porties, m.eters, !!m.alleenVoorraad, m.ingredienten.map(function (x) { return [x.ingredientId, x.hoeveelheid]; })]; }),
      inv.partijen.map(function (p) {
        const extra = [p.eerstOp ? 1 : 0, p.basis ? 1 : 0, p.reserveringen.map(function (r) { return r.aantal; })];
        return [p.id, p.ingredientId, p.begin == null ? null : FE.reken.voorraad.aanwezig(p), p.gebruikVoor].concat(extra[0] || extra[1] || extra[2].length ? [extra] : []);
      }),
      inv.levering.artikelen.filter(eigenPrijs).map(function (p) { return [p.id, p.inhoud, p.prijs]; }),
      inv.levering.aanbiedingen.filter(eigenPrijs).map(function (a) { return [a.id, a.regel, a.van, a.tm, a.kaart, a.maxKeer, a.persoonlijk, a.geactiveerd, a.status, a.productIds]; }), inv.keuze]));
  }

  /**
   * De bon van een plan. vanaf is de dag waarop hij is gemaakt: maaltijden van daarvoor tellen niet meer mee.
   * De regels houden winkel, variant, aantal en artikel vast, zodat elk apparaat dezelfde winkellijsten toont.
   */
  function maakBon(stand, plan, vanaf, levering) {
    const inv = keuken.invoer(stand, plan.week, vanaf, levering, plan);
    const u = FE.reken.bereken(inv);
    const mand = u.manden.vrij;
    return {
      uitkomst: u,
      bon: {
        vinger: vinger(inv), vanaf: vanaf, koopdatum: inv.keuze.datum, kaarten: inv.keuze.kaarten, peildatum: inv.levering.peildatum,
        cent: mand ? mand.cent : null, bekendCent: mand ? mand.bekendCent : 0, volledig: !!mand && mand.volledig, claim: u.claim,
        ontbreekt: mand ? mand.ontbreekt.map(function (x) { return x.ingredientId; }) : u.tekorten.map(function (x) { return x.ingredientId; }),
        regels: mand ? mand.regels.map(function (r) {
          return { productId: r.productId, winkel: r.winkel, artikelnummer: r.artikelnummer, ingredientId: r.ingredientId, naam: r.naam, variant: r.variant, aantal: r.aantal, inhoud: r.inhoud,
            cent: r.cent, volCent: r.volCent, acties: r.acties.map(function (a) { return a.tekst; }), bron: r.bron };
        }) : []
      }
    };
  }

  function eigenPrijs(x) { return !x.live; }
  /** Koop je bij deze twee bonnen precies hetzelfde voor hetzelfde geld? */
  function zelfdeKoop(a, b) {
    const kern = function (x) { return ids.stabiel([x.cent, x.ontbreekt.slice().sort(), x.regels.map(function (r) { return [r.productId, r.aantal, r.cent]; })]); };
    return kern(a) === kern(b);
  }

  /**
   * De bon van deze week, zoals bewaard of opnieuw uitgerekend.
   * → { uitkomst, bon, actueel, prijzen, oud } actueel: de bewaarde winkellijst klopt nog met je menu, voorraad en prijzen
   * prijzen: alleen de winkelprijzen zijn anders. oud is dan de bewaarde bon, en bon wat hetzelfde menu nu kost.
   */
  function huidigeBon(stand, week, vandaag, levering) {
    const plan = lees(stand, week);
    if (!plan) return null;
    const oud = bon(stand, week);
    if (oud && datum.isDatum(oud.vanaf)) {
      const x = maakBon(stand, plan, oud.vanaf, levering);
      if (x.bon.vinger === oud.vinger) {
        const nieuw = !!levering && levering.live && !zelfdeKoop(oud, x.bon);
        return { uitkomst: x.uitkomst, bon: nieuw ? x.bon : oud, actueel: !nieuw, prijzen: nieuw, oud: oud };
      }
    }
    const n = maakBon(stand, plan, vandaag, levering);
    return { uitkomst: n.uitkomst, bon: n.bon, actueel: false, prijzen: false, oud: oud };
  }

  // ---------- Wijzigingen ----------

  /** Eén handeling: het hele menu, de prioriteiten en de bon die erbij hoort. */
  function bewaar(stand, plan, prioriteiten, vandaag, levering) {
    const velden = { week: plan.week, eters: plan.eters, kookzin: plan.kookzin || null };
    if (prioriteiten) velden.prioriteiten = prioriteiten;
    plansoorten.PLEKKEN.forEach(function (p) { if (plan.momenten[p]) velden[p] = plan.momenten[p]; });
    velden.bon = maakBon(stand, plan, vandaag, levering).bon;
    return invullen.zet(stand, 'weekplan', soorten.weekplanId(plan.week), velden);
  }

  /**
   * Na nieuwe voorraad of eigen prijzen: werk de bonnen bij van dit menu en van latere weken. Gerechten blijven staan.
   * Zijn alleen de winkelprijzen anders, dan blijft een complete lijst zoals hij is tot je zelf bijwerkt (alles: true). Anders verspringt je lijst terwijl je in de winkel staat.
   */
  function werkBonnenBij(stand, vandaag, levering, alles) {
    const nu = datum.maandagVan(vandaag);
    return levend(stand, 'weekplan').filter(function (r) { return r.velden.week >= nu; }).reduce(function (uit, r) {
      const h = huidigeBon(stand, r.velden.week, vandaag, levering);
      return h.actueel || (h.prijzen && !alles && h.oud.volledig) ? uit : uit.concat(invullen.zet(stand, 'weekplan', r.recordId, { bon: h.bon }));
    }, []);
  }

  /**
   * Er zijn nieuwe winkelprijzen. Ontbrak er een prijs op een bewaarde lijst en is die er nu, dan vullen we die lijst aan.
   * Een lijst die al compleet was, blijft precies zoals hij is. Ook als je menu of voorraad intussen anders is: dat zie je zelf en werk je zelf bij.
   */
  function vulBonnenAan(stand, vandaag, levering) {
    const nu = datum.maandagVan(vandaag);
    return levend(stand, 'weekplan').filter(function (r) { return r.velden.week >= nu && r.velden.bon && !r.velden.bon.volledig; }).reduce(function (uit, r) {
      const h = huidigeBon(stand, r.velden.week, vandaag, levering);
      return !h || h.actueel || !h.oud || h.bon.ontbreekt.length >= h.oud.ontbreekt.length ? uit : uit.concat(invullen.zet(stand, 'weekplan', r.recordId, { bon: h.bon }));
    }, []);
  }

  function zetProfiel(stand, velden) { return invullen.zet(stand, 'eetprofiel', soorten.PROFIEL, velden); }

  /** Je gewone prioriteiten, en die van elke geplande week vanaf deze week. → { standaard, weken: { maandag: standen } } */
  function prioriteiten(stand, vandaag) {
    const nu = datum.maandagVan(vandaag);
    const weken = {};
    levend(stand, 'weekplan').forEach(function (r) { if (r.velden.week >= nu) weken[r.velden.week] = standen(stand, r.velden.week); });
    return { standaard: standaardStanden(stand), weken: weken };
  }
  function zetWeekstanden(stand, week, s) { return wensen.gelijk(standen(stand, week), s) ? [] : invullen.zet(stand, 'weekplan', soorten.weekplanId(week), { prioriteiten: s }); }
  /**
   * Zet je prioriteiten. Menu's en bonnen blijven staan. o: { week, vandaag, apart }
   * apart: alleen voor die week. Anders worden het je gewone prioriteiten, ook voor die week en voor elke geplande week die tot nu toe met je gewone meeliep.
   * Een week die je eerder apart zette, houdt zijn eigen standen. Weken die voorbij zijn ook.
   */
  function zetPrioriteiten(stand, s, o) {
    const oud = prioriteiten(stand, o.vandaag);
    if (o.apart) return oud.weken[o.week] ? zetWeekstanden(stand, o.week, s) : [];
    return Object.keys(oud.weken).filter(function (w) { return w === o.week || wensen.gelijk(oud.weken[w], oud.standaard); })
      .reduce(function (uit, w) { return uit.concat(zetWeekstanden(stand, w, s)); }, wensen.gelijk(oud.standaard, s) ? [] : zetProfiel(stand, { prioriteiten: s }));
  }
  /** Zet ze terug zoals prioriteiten() ze eerder gaf. Een week die intussen weg is, komt niet terug. */
  function zetPrioriteitenTerug(stand, oud) {
    return Object.keys(oud.weken).filter(function (w) { return lees(stand, w); })
      .reduce(function (uit, w) { return uit.concat(zetWeekstanden(stand, w, oud.weken[w])); }, wensen.gelijk(standaardStanden(stand), oud.standaard) ? [] : zetProfiel(stand, { prioriteiten: oud.standaard }));
  }
  function zetKeuken(stand, spullen) { return invullen.zet(stand, 'keukenspullen', soorten.KEUKEN, { spullen: spullen, ingesteld: true }); }
  /** soort: ingredient | recept | keuken | gerecht | smaak */
  function zetSmaak(stand, soort, waardeId, naam, oordeel, reden) {
    const r = stand.records.get(soorten.smaakId(soort, waardeId));
    if (!r && oordeel === 'prima') return [];
    const v = { soort: soort, waarde: waardeId, naam: naam, oordeel: oordeel };
    if (reden !== undefined) v.reden = reden || null;
    return invullen.zet(stand, 'smaak', soorten.smaakId(soort, waardeId), v);
  }
  /** Een nieuwe versie van je eigen recept. Eerdere weken houden de versie die je toen koos. */
  function zetEigenRecept(stand, id, f, houd) {
    const r = id && stand.records.get(id);
    let oud = (r && r.velden.versies) || [];
    const versie = oud.reduce(function (n, v) { return Math.max(n, v.versie); }, 0) + 1;
    const recordId = id || FE.kern.schema.nieuwId('eigenrecept');
    // De geplakte tekst bewaren we alleen bij de laatste versie. Zo blijft alles in één cel van je spreadsheet passen.
    oud = oud.map(function (v) { if (!v.brontekst) return v; const x = Object.assign({}, v); delete x.brontekst; return x; });
    while (oud.length > 1 && JSON.stringify(oud).length > 24000) {
      const weg = oud.findIndex(function (v, i) { return i < oud.length - 1 && !(houd && houd.has(v.versie)); }); // alleen versies waar geen week naar verwijst
      if (weg === -1) break;
      oud = oud.slice(0, weg).concat(oud.slice(weg + 1));
    }
    return { recordId: recordId, versie: versie, wijzigingen: invullen.zet(stand, 'eigenrecept', recordId, { versies: oud.concat(Object.assign({}, f, { versie: versie })), gearchiveerd: false }) };
  }
  /** Alles van je eetprofiel dat verwijderd kan worden: wensen, smaak en keukenspullen. Eigen recepten niet. */
  function profielRecords(stand) { return Array.from(stand.records.values()).filter(function (r) { return !r.verwijderd && ['eetprofiel', 'smaak', 'keukenspullen'].indexOf(r.recordType) !== -1; }); }
  function zetVinkje(stand, week, regel, aantal) {
    return invullen.zet(stand, 'menuvinkje', soorten.menuvinkjeId(week, regel.productId), { week: week, productId: regel.productId, naam: regel.naam, winkel: regel.winkel, aantal: aantal });
  }

  /**
   * De winkellijsten uit de vastgelegde bon. → { ah: [regel], jumbo: [regel], over: [vinkje zonder regel], bon }
   * Elke regel krijgt gepakt: hoeveel verpakkingen je al afvinkte.
   */
  function winkellijsten(stand, week) {
    const b = bon(stand, week);
    const uit = { bon: b, over: [] };
    Object.keys(soorten.WINKELNAAM).forEach(function (w) { uit[w] = []; });
    const vinkjes = new Map(levend(stand, 'menuvinkje').filter(function (r) { return r.velden.week === week && r.velden.aantal > 0; }).map(function (r) { return [r.velden.productId, r.velden]; }));
    (b ? b.regels : []).forEach(function (r) {
      const v = vinkjes.get(r.productId);
      vinkjes.delete(r.productId);
      if (uit[r.winkel]) uit[r.winkel].push(Object.assign({ gepakt: v ? Math.min(v.aantal, r.aantal) : 0 }, r));
    });
    uit.over = Array.from(vinkjes.values());
    return uit;
  }

  // Na samenvoegen kan een restje zijn bron kwijt zijn: het ene apparaat haalde het diner weg, het andere koppelde een lunch.
  FE.kern.samenvoegen.registreerControle('restjes', function (stand) {
    return levend(stand, 'weekplan').reduce(function (uit, r) {
      const p = lees(stand, r.velden.week);
      return uit.concat(W.lijst(p).filter(function (m) {
        if (m.wat !== 'rest') return false;
        const b = m.van && p.momenten[m.van];
        return !b || b.wat !== 'maken';
      }).map(function (m) { return 'Week ' + datum.weeknummer(p.week) + ': ' + W.naamVan(m.id) + ' was een restje van een maaltijd die niet meer in je menu staat. Kies opnieuw.'; }));
    }, []);
  });

  FE.gegevens.weekmenu = { profiel, standaardStanden, recepten, eigen, zoeker, lees, nieuw, lunchplek, standen, bon, eetmomenten, context, vinger, maakBon, huidigeBon, bewaar, werkBonnenBij, vulBonnenAan, zetProfiel, prioriteiten, zetPrioriteiten, zetPrioriteitenTerug, zetKeuken, zetSmaak, zetEigenRecept, zetVinkje, profielRecords, winkellijsten };
})(FE);
