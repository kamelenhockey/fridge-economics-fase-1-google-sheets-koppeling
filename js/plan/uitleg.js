/* Van getallen naar gewone zinnen. Een verschil noemen we alleen als de uitkomsten het laten zien. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { week, recept, geschikt, meten } = FE.plan;

  /**
   * De ruwe getallen van één weekmenu. uitkomst: die van FE.reken.bereken.
   * → { cent, bekendCent, volledig, actief, afwas, dingen: [naam], groente, perSoort: { diner: { eetmomenten, gerechten, keukens } }, over, regels, perMoment }
   */
  function samenvat(plan, ctx, uitkomst) {
    const uit = { cent: null, bekendCent: 0, volledig: false, actief: 0, afwas: 0, dingen: [], groente: null, perSoort: {}, over: [], regels: [], perMoment: {}, voeding: {} };
    const alle = week.lijst(plan);
    const groente = [];
    week.SOORTEN.forEach(function (s) { uit.perSoort[s] = { eetmomenten: 0, gerechten: new Set(), keukens: new Set(), kcal: [], eiwit: [], groente: [] }; });
    alle.forEach(function (m) {
      if (m.wat !== 'maken' && m.wat !== 'rest') return;
      const s = uit.perSoort[m.soort];
      s.eetmomenten++;
      const bron = m.wat === 'rest' ? alle.find(function (x) { return x.id === m.van; }) : m;
      const r = bron && bron.recept ? ctx.zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      if (!r) return;
      s.gerechten.add(r.familie);
      s.keukens.add(r.keuken);
      const v = recept.voeding(r, ctx.ingredienten);
      ['kcal', 'eiwit', 'groente'].forEach(function (n) { if (v[n] != null) s[n].push(v[n]); });
      if (m.soort === 'diner' && v.groente != null) groente.push(v.groente);
      if (m.wat === 'rest') { uit.afwas++; uit.dingen.push('bewaarbakje'); uit.perMoment[m.id] = { r: r, rest: true }; return; }
      const b = week.beoordeel(plan, m.id, r, ctx);
      uit.actief += b.tijd.actief || 0;
      const bakje = m.soort === 'lunch' && m.plek === 'mee' ? ['meeneembakje'] : [];
      uit.dingen = uit.dingen.concat(b.afwas, bakje);
      uit.afwas += b.afwas.length + bakje.length;
      uit.perMoment[m.id] = { r: r, b: b, porties: week.porties(plan, m.id), vooraf: m.vooraf };
    });
    if (groente.length) uit.groente = Math.round(groente.reduce(function (n, x) { return n + x; }, 0) / groente.length);
    const mand = uitkomst && uitkomst.manden.vrij;
    if (mand) {
      uit.cent = mand.cent; uit.bekendCent = mand.bekendCent; uit.volledig = mand.volledig; uit.regels = mand.regels;
      uit.over = mand.resten.filter(function (x) { const i = ctx.ingredienten.get(x.ingredientId); return i && i.bederfelijk && x.totaal > 0; });
    }
    return uit;
  }

  function meer(n, een, veel) { return Math.abs(n) + ' ' + (Math.abs(n) === 1 ? een : veel); }
  function uniek(s) { return week.SOORTEN.reduce(function (n, x) { return n + s.perSoort[x].gerechten.size; }, 0); }

  /** Wat is er echt anders? → [{ code, tekst, goed }] op volgorde van belang */
  function verschillen(nieuw, oud) {
    const uit = [];
    const zeg = function (code, tekst, goed) { uit.push({ code: code, tekst: tekst, goed: goed }); };
    if (nieuw.volledig && oud.volledig && nieuw.cent !== oud.cent) zeg('kosten', geld.alsEuro(Math.abs(nieuw.cent - oud.cent)) + (nieuw.cent < oud.cent ? ' goedkoper' : ' duurder'), nieuw.cent < oud.cent);
    const a = nieuw.actief - oud.actief;
    if (a) zeg('kookwerk', Math.abs(a) + ' min ' + (a < 0 ? 'minder' : 'meer') + ' kookwerk', a < 0);
    const w = nieuw.afwas - oud.afwas;
    if (w) zeg('afwas', meer(w, 'ding', 'dingen') + ' ' + (w < 0 ? 'minder' : 'meer') + ' af te wassen', w < 0);
    const u = uniek(nieuw) - uniek(oud);
    if (u) zeg('variatie', meer(u, 'verschillend gerecht', 'verschillende gerechten') + (u > 0 ? ' erbij' : ' minder'), u > 0);
    if (nieuw.groente != null && oud.groente != null && Math.abs(nieuw.groente - oud.groente) >= 10) {
      const g = nieuw.groente - oud.groente;
      zeg('gezond', Math.abs(g) + ' g ' + (g > 0 ? 'meer' : 'minder') + ' groente per avondmaaltijd', g > 0);
    }
    return uit;
  }

  /** Hoeveel gram vers eten blijft er over? Een stuk telt voor zijn gewicht, of voor 60 gram als we dat niet weten. */
  function versOver(c, ctx) {
    return Math.round(c.over.reduce(function (n, o) {
      const i = ctx.ingredienten.get(o.ingredientId);
      const per = o.eenheid === 'stuks' ? (i && i.omrekening && i.omrekening.g ? 1 / i.omrekening.g : 60) : 1;
      return n + o.totaal * per;
    }, 0));
  }

  /** Komt er vaker langs wat jij wilt: comfortfood, vlees of vis, of iets van je lijstje? Alleen wat je zelf hebt ingesteld. → als verschillen() */
  function lekkerder(nieuw, oud, ctx) {
    const avonden = function (c) { return week.IDS.filter(function (id) { return week.soortVan(id) === 'diner' && c.perMoment[id] && c.perMoment[id].r; }).map(function (id) { return c.perMoment[id].r; }); };
    const uit = [];
    const zeg = function (code, past, doel, wat) { // meer dan je vroeg telt niet als winst
      const tel = function (c) { return Math.min(doel, avonden(c).filter(past).length); };
      const n = tel(nieuw) - tel(oud);
      if (n) uit.push({ code: code, tekst: meer(n, 'avond', 'avonden') + ' ' + (n > 0 ? 'meer ' : 'minder ') + wat, goed: n > 0 });
    };
    const hoeveel = avonden(nieuw).length;
    const dingen = function (c) { return new Set([].concat.apply([], avonden(c).map(function (r) { return FE.gegevens.lekker.inGerecht(r, ctx.profiel, ctx.ingredienten); }))).size; }; // twee keer kip is één ding
    const d = dingen(nieuw) - dingen(oud);
    if (d) uit.push({ code: 'lijstje', tekst: meer(d, 'ding', 'dingen') + ' ' + (d > 0 ? 'meer' : 'minder') + ' van je lijstje', goed: d > 0 });
    zeg('comfort', function (r) { return !!meten.comfort(r); }, meten.comfortDoel(ctx.profiel, 'diner', hoeveel), 'comfortfood');
    zeg('vlees', function (r) { return meten.vlees(r, ctx.ingredienten); }, meten.vleesDoel(ctx.profiel, 'diner', hoeveel), 'vlees of vis');
    return uit;
  }

  /** Welke maaltijden wisselen? → [{ id, van, naar }] met de namen van de gerechten */
  function wissels(nieuw, oud, zoek) {
    const naam = function (plan, id) {
      const m = week.moment(plan, id);
      if (m.wat === 'rest') { const b = m.van && week.moment(plan, m.van); return 'Restje' + (b && b.recept ? ' ' + b.recept.naam.toLowerCase() : ''); }
      if (m.wat === 'elders') return 'Elders eten';
      if (m.wat === 'over') return 'Overslaan';
      const r = m.recept && zoek(m.recept.id, m.recept.versie, m.recept.variant);
      return r ? r.naam : m.recept ? m.recept.naam : 'Nog kiezen';
    };
    return week.IDS.map(function (id) { return { id: id, van: naam(oud, id), naar: naam(nieuw, id) }; }).filter(function (x) { return x.van !== x.naar; });
  }

  /** Waarom deze wissel? Alleen wat voor deze twee gerechten echt verschilt. → [tekst] */
  function waaromWissel(id, nieuw, oud, ctx) {
    const a = nieuw.perMoment[id];
    const b = oud.perMoment[id];
    if (!a || !a.b) return a && a.rest ? ['geen extra keer koken'] : [];
    const soort = week.soortVan(id);
    const uit = smaakredenen(a.r, ctx).slice(0, 1);
    if (b && b.b) {
      const d = a.b.tijd.actief - b.b.tijd.actief;
      if (d <= -3) uit.push(-d + ' min minder werk');
      const w = a.b.afwas.length - b.b.afwas.length;
      if (w < 0) uit.push(meer(w, 'ding', 'dingen') + ' minder afwas');
      const va = recept.voeding(a.r, ctx.ingredienten);
      const vb = recept.voeding(b.r, ctx.ingredienten);
      const groen = function (v) { return v.groente == null ? null : v.groente + (soort === 'ontbijt' ? v.fruit || 0 : 0); };
      if (groen(va) != null && groen(vb) != null && groen(va) - groen(vb) >= 20) uit.push(groen(va) - groen(vb) + ' g meer groente' + (soort === 'ontbijt' ? ' en fruit' : ''));
    }
    const op = opmaken(a.r, ctx);
    if (op) uit.push('maakt je ' + op + ' op');
    if (!uit.length) uit.push('past goedkoper bij de rest van de week');
    return uit.slice(0, 2);
  }
  function smaakredenen(r, ctx) { return meten.smaak(r, ctx.profiel, ctx.ingredienten).redenen.filter(function (x) { return !/^(liever|dit wil)/.test(x); }); }
  function opmaken(r, ctx) {
    const zondag = ctx.zondag || '9999-12-31';
    const p = ctx.partijen.filter(function (x) { return !x.basis && FE.reken.voorraad.aanwezig(x) > 0 && (x.eerstOp || (x.gebruikVoor && x.gebruikVoor <= zondag)) && (!x.gebruikVoor || x.gebruikVoor >= ctx.vandaag) && r.ingredienten.some(function (y) { return y.ingredientId === x.ingredientId; }); })
      .sort(FE.reken.voorraad.opGebruiksdag)[0];
    return p ? ctx.ingredienten.get(p.ingredientId).naam.toLowerCase() : null;
  }

  /** Geen gerecht mogelijk op deze plek: wat houdt het tegen en wat zou helpen? → { redenen: [{ tekst, keer }], versoepel: [{ code, tekst, gerecht }] } */
  function waaromLeeg(plan, id, ctx) {
    const lijst = FE.plan.zoeken.mogelijkheden(plan, id, ctx).filter(function (x) { return !x.b.redenen.some(function (r) { return r.code === 'recept'; }); });
    const per = new Map();
    const versoepel = [];
    lijst.forEach(function (x) {
      x.b.redenen.forEach(function (r) { const v = per.get(r.code) || { code: r.code, tekst: r.tekst, keer: 0 }; v.keer++; per.set(r.code, v); });
      if (x.b.redenen.length === 1) versoepel.push({ code: x.b.redenen[0].code, tekst: x.b.redenen[0].tekst, gerecht: x.r.naam, tijd: x.b.tijd });
    });
    const orde = { actief: 0, totaal: 1, vooraf: 2, pannen: 3, eenPan: 4 };
    versoepel.sort(function (a, b) { return (orde[a.code] == null ? 9 : orde[a.code]) - (orde[b.code] == null ? 9 : orde[b.code]) || a.tijd.totaal - b.tijd.totaal; });
    return { redenen: Array.from(per.values()).sort(function (a, b) { return b.keer - a.keer; }), versoepel: versoepel.slice(0, 3), aantal: lijst.length };
  }

  /** "5 keer avondeten, 4 gerechten, 3 keukens" */
  function afwisseling(s) {
    return week.SOORTEN.filter(function (x) { return s.perSoort[x].eetmomenten; }).map(function (x) {
      const p = s.perSoort[x];
      return { soort: x, tekst: p.eetmomenten + ' keer ' + week.SOORTNAAM[x].toLowerCase() + ', ' + p.gerechten.size + (p.gerechten.size === 1 ? ' gerecht' : ' verschillende gerechten') + ', ' + p.keukens.size + (p.keukens.size === 1 ? ' keuken' : ' keukens') };
    });
  }

  /** Wat moet je op welke dag klaarzetten, meenemen of apart houden? → { '2027-01-04': [{ code, tekst }] } */
  function dagtaken(plan, ctx) {
    const uit = {};
    const alle = week.lijst(plan);
    const zeg = function (dag, code, tekst) { (uit[dag] = uit[dag] || []).push({ code: code, tekst: tekst }); };
    alle.forEach(function (m) {
      const bron = m.wat === 'rest' ? alle.find(function (x) { return x.id === m.van; }) : m.wat === 'maken' ? m : null;
      const r = bron && bron.recept ? ctx.zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      if (!r) return;
      if (m.wat === 'maken' && m.vooraf) {
        const t = week.beoordeel(plan, m.id, r, ctx).tijd;
        zeg(datum.verschuif(m.datum, -1), 'vooraf', 'Vanavond klaarmaken voor ' + (m.soort === 'ontbijt' ? 'het ontbijt' : 'de lunch') + ' van morgen: ' + r.naam.toLowerCase() + (t.actief ? ', ' + t.actief + ' min' : '') + '.');
      }
      if (m.wat === 'maken' && m.resten.length) zeg(m.datum, 'restje', 'Bewaar ' + m.resten.map(function (id) { const n = week.eters(plan, week.moment(plan, id)); return n + (n === 1 ? ' portie' : ' porties') + ' voor ' + week.naamVan(id); }).join(' en ') + '.');
      if (m.soort === 'lunch' && m.plek === 'mee') zeg(m.datum, 'mee', 'Neem je lunch mee: ' + r.naam.toLowerCase() + (r.koelkast ? ', gekoeld' : '') + '.');
    });
    return uit;
  }

  /** Wat ligt er aan het eind van een dag nog in de koelkast als je dit menu volgt? → [{ naam, aantal, eenheid }] */
  function koelkast(uitkomst, dag, ctx) {
    const per = new Map();
    const doe = function (id, n) { per.set(id, (per.get(id) || 0) + n); };
    ctx.partijen.forEach(function (p) { if (!p.basis && (!p.gebruikVoor || p.gebruikVoor >= dag)) doe(p.ingredientId, FE.reken.voorraad.aanwezig(p)); });
    if (ctx.koopdatum <= dag) (uitkomst.manden.vrij ? uitkomst.manden.vrij.regels : []).forEach(function (r) { doe(r.ingredientId, r.hoeveelheid); });
    const verlopen = new Set(ctx.partijen.filter(function (p) { return p.gebruikVoor && p.gebruikVoor < dag; }).map(function (p) { return p.id; }));
    const weg = new Map();
    uitkomst.toewijzingen.forEach(function (t) { if (verlopen.has(t.partijId)) weg.set(t.eetmomentId + '|' + t.ingredientId, (weg.get(t.eetmomentId + '|' + t.ingredientId) || 0) + t.aantal); });
    uitkomst.behoefte.forEach(function (r) { if (r.datum <= dag) doe(r.ingredientId, -(r.nodig - (weg.get(r.eetmomentId + '|' + r.ingredientId) || 0))); });
    return Array.from(per, function (x) { const i = ctx.ingredienten.get(x[0]); return { id: x[0], naam: i ? i.naam : x[0], eenheid: i ? i.eenheid : '', plaats: i ? i.plaats : null, bederfelijk: !!(i && i.bederfelijk), aantal: Math.round(x[1] * 100) / 100 }; })
      .filter(function (x) { return x.aantal > 0 && (x.plaats === 'koelkast' || x.bederfelijk) && x.plaats !== 'vriezer'; }).sort(function (a, b) { return a.naam < b.naam ? -1 : 1; });
  }

  /** De twee of drie belangrijkste afwegingen tegenover een goedkoper menu, op volgorde van je eigen standen. */
  function waaromWeek(dit, goedkoper, standen) {
    return verschillen(dit, goedkoper).filter(function (v) { return v.goed; }).sort(function (a, b) { return (standen[b.code] || 0) - (standen[a.code] || 0); }).slice(0, 3);
  }

  FE.plan.uitleg = { versOver, dagtaken, koelkast, waaromWeek, samenvat, verschillen, lekkerder, wissels, waaromWissel, waaromLeeg, afwisseling, smaakredenen, opmaken, doelen: geschikt.doelen };
})(FE);
