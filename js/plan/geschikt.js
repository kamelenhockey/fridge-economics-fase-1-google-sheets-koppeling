/*
  Past een gerecht bij dit eetmoment? Hier staan alle harde eisen. Een eis die we niet kunnen controleren is nooit vanzelf gehaald.

  moment: zie week.js. ctx: { profiel, ingredienten: Map, vandaag, koopdatum, inHuis(recept, porties, datum) }
  → { ok, redenen: [{ code, tekst }], kijk: [tekst], tijd: { actief, totaal }, rondes, vooraf, afwas }
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const recept = FE.plan.recept;
  const DAGDEEL = { ochtend: '’s ochtends', middag: '’s middags', avond: '’s avonds' };
  const DIER = { vlees: 'vlees', vis: 'vis', ei: 'ei', zuivel: 'zuivel', stremsel: 'dierlijk stremsel' };
  const VERBODEN = { alles: [], vegetarisch: ['vlees', 'vis'], veganistisch: ['vlees', 'vis', 'ei', 'zuivel'] };
  const TELWOORD = ['geen', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes'];
  const woord = function (n) { return TELWOORD[n] || String(n); };

  function dagdeel(m) { return m.soort === 'diner' ? 'avond' : m.soort === 'ontbijt' || m.plek === 'mee' ? 'ochtend' : 'middag'; }

  /** De grenzen voor dit moment: eerst "alleen deze keer", anders je profiel. */
  function grenzen(m, profiel) {
    const g = m.grenzen || {};
    const pak = function (naam, anders) { return naam in g ? g[naam] : anders == null ? null : anders; };
    const vast = profiel.grenzen || {};
    return {
      actief: pak('actief', (profiel.tijd || {})[dagdeel(m)]), totaal: pak('totaal', vast.totaal),
      pannen: pak('pannen', vast.pannen), eenPan: !!pak('eenPan', vast.eenPan), vooraf: pak('vooraf', profiel.vooraf) !== false
    };
  }

  // ---------- Keuken ----------

  /** Verdeelt je pannen en apparaten over dit recept. Passen de porties niet in één pan, dan mogen er meer pannen bij op vrije pitten. */
  function past(r, porties, spullen) {
    const { PER_ID, VERVANGT } = FE.gegevens.spullen;
    const redenen = [];
    const zeg = function (code, tekst) { redenen.push({ code: code, tekst: tekst }); };
    const vrij = [];
    Object.keys(spullen).forEach(function (id) { for (let n = 0; n < (id === 'kookplaat' ? 0 : spullen[id].aantal); n++) vrij.push({ id: id, porties: spullen[id].porties }); });
    let pitten = r.pitten || 0;
    let rondes = 1;
    const extra = [];
    const heeft = (spullen.kookplaat || { aantal: 0 }).aantal;

    (r.spullen || []).forEach(function (s) {
      const ding = PER_ID.get(s[0]);
      if (!ding) return;
      for (let n = 0; n < s[1]; n++) {
        const mag = [s[0]].concat(VERVANGT[s[0]] || []);
        const kan = vrij.filter(function (x) { return mag.indexOf(x.id) !== -1; });
        if (!kan.length) { zeg(s[0], 'Vraagt een ' + ding.naam.toLowerCase() + (s[1] > 1 ? ' extra' : '') + '. Die heb je niet.'); return; }
        if (!ding.porties) { vrij.splice(vrij.indexOf(kan[0]), 1); continue; }
        kan.sort(function (a, b) { return a.porties - b.porties || mag.indexOf(a.id) - mag.indexOf(b.id); });
        const genoeg = kan.find(function (x) { return x.porties >= porties; });
        if (genoeg) { vrij.splice(vrij.indexOf(genoeg), 1); continue; }
        if (r.ronde && r.ronde.in === s[0]) {
          const grootst = kan[kan.length - 1];
          rondes = Math.ceil(porties / grootst.porties);
          vrij.splice(vrij.indexOf(grootst), 1);
          continue;
        }
        let rest = porties;
        let eerste = true;
        kan.slice().reverse().forEach(function (x) {
          if (rest <= 0) return;
          rest -= x.porties;
          vrij.splice(vrij.indexOf(x), 1);
          if (!eerste) { extra.push(PER_ID.get(x.id).naam.toLowerCase()); if (ding.pan) pitten++; }
          eerste = false;
        });
        if (rest > 0) zeg('capaciteit', 'Voor ' + porties + ' porties past het niet in je ' + ding.naam.toLowerCase() + '.');
      }
    });
    if (pitten > heeft) zeg('pitten', heeft ? 'Vraagt ' + woord(pitten) + ' pitten tegelijk, jij hebt er ' + woord(heeft) + '.' : 'Vraagt een kookplaat. Die heb je niet.');
    return { redenen: redenen, rondes: rondes, extra: extra };
  }
  function aantalPannen(r, extra) {
    const { PER_ID } = FE.gegevens.spullen;
    return (r.spullen || []).reduce(function (n, s) { const d = PER_ID.get(s[0]); return n + (d && (d.pan || s[0] === 'ovenschaal') ? s[1] : 0); }, 0) + extra.length;
  }

  // ---------- Wat je eet ----------

  function etenswaar(r, ctx, zeg, kijk) {
    const p = ctx.profiel;
    const nooit = (p.voorkeur || {}).ingredient || {};
    const verboden = VERBODEN[p.dieet || 'alles'] || [];
    const groepen = Object.keys(nooit).filter(function (id) { return nooit[id] === 'nooit' && id.indexOf('groep:') === 0; }).map(function (id) { return id.slice(6); });
    if (FE.plan.wensen.oordeel(r, p.voorkeur) === 'nooit') zeg('recept', 'Dit recept heb je geblokkeerd.');
    const soort = FE.plan.wensen.nooit(r, p.voorkeur);
    if (soort) zeg('uitgesloten', 'Dit hoort bij ' + soort + '. Dat eet je nooit.');
    const hoofden = Object.keys(nooit).filter(function (id) { return nooit[id] === 'nooit' && id.indexOf('hoofd:') === 0; });
    r.ingredienten.forEach(function (x) {
      const i = ctx.ingredienten.get(x.ingredientId);
      const naam = i ? i.naam.toLowerCase() : 'een onbekend ingrediënt';
      if (FE.reken.eenheden.naarBasis(x, i) == null) zeg('eenheid', i ? 'Het recept rekent ' + naam + ' in ' + x.eenheid + ', maar jij telt in ' + i.eenheid + '.' : 'Bevat een onbekend ingrediënt.');
      if (nooit[x.ingredientId] === 'nooit') { zeg('uitgesloten', 'Bevat ' + naam + '. Dat gebruik je nooit.'); return; }
      const onder = hoofden.find(function (h) { return FE.plan.wensen.valtOnder(h, x.ingredientId); });
      if (onder) { zeg('uitgesloten', 'Bevat ' + naam + '. Je eet nooit iets met ' + FE.plan.wensen.HOOFD[onder].replace('Gerechten met ', '').toLowerCase() + '.'); return; }
      const dier = i && i.dier ? i.dier : null;
      const mis = verboden.concat(groepen).find(function (d) { return dier && dier.indexOf(d) !== -1; });
      if (mis) { zeg(verboden.indexOf(mis) !== -1 ? 'dieet' : 'uitgesloten', 'Bevat ' + naam + ' en past niet bij je keuze ' + (verboden.indexOf(mis) !== -1 ? p.dieet : 'geen ' + DIER[mis]) + '.'); return; }
      if (!verboden.length && !groepen.length) return;
      if (!dier && r.eigen) { zeg('onbekend', 'Van ' + naam + ' is niet bekend wat erin zit. Vul dat in bij je recept.'); return; } // in je eigen recept vul je het zelf in, dus daar gokken we niet
      if (!dier) { kijk.push('Van ' + naam + ' is niet bekend wat erin zit. Kijk op de verpakking.'); return; }
      const misschien = (i.controle || []).filter(function (d) { return groepen.indexOf(d) !== -1 || (verboden.length && (d === 'stremsel' || verboden.indexOf(d) !== -1)); });
      if (misschien.length) kijk.push('Kijk op de verpakking van ' + naam + ': er kan ' + misschien.map(function (d) { return DIER[d]; }).join(' of ') + ' in zitten.');
    });
  }

  const DOEL = { groente: ['groente', ' g groente'], eiwit: ['eiwit', ' g eiwit'] };
  /** Haalt dit gerecht de doelen? → [{ naam, verplicht, gehaald, bekend, waarde, min, van, tot }] */
  function doelen(r, soort, profiel, ingredienten) {
    const d = ((profiel.voeding || {}).doelen || {})[soort] || {};
    const v = recept.voeding(r, ingredienten);
    const uit = [];
    Object.keys(DOEL).forEach(function (n) {
      if (!d[n] || d[n].min == null) return;
      const w = n === 'groente' && v.groente != null && soort === 'ontbijt' && v.fruit != null ? v.groente + v.fruit : v[n];
      uit.push({ naam: n, min: d[n].min, verplicht: !!d[n].verplicht, bekend: w != null, waarde: w, gehaald: w != null && w >= d[n].min,
        tekst: w == null ? 'Hoeveel ' + DOEL[n][0] + ' erin zit is onbekend.' : 'Heeft ' + w + DOEL[n][1] + ' per persoon, jij wilt er minstens ' + d[n].min + '.' });
    });
    if (d.kcal && (d.kcal.van != null || d.kcal.tot != null)) {
      const ok = v.kcal != null && (d.kcal.van == null || v.kcal >= d.kcal.van) && (d.kcal.tot == null || v.kcal <= d.kcal.tot);
      uit.push({ naam: 'kcal', verplicht: !!d.kcal.verplicht, bekend: v.kcal != null, waarde: v.kcal, gehaald: ok,
        tekst: v.kcal == null ? 'Hoeveel energie erin zit is onbekend.' : 'Heeft ongeveer ' + v.kcal + ' kcal per persoon. Dat valt buiten jouw bereik.' });
    }
    return uit;
  }

  function wensenOntbijt(r, p, zeg) {
    const o = p.ontbijt || {};
    if (o.smaak && o.smaak !== 'beide' && r.smaken.indexOf(o.smaak) === -1) zeg('ontbijt', 'Is niet ' + o.smaak + '.');
    if (o.warmte && o.warmte !== 'beide' && (r.bereiding === 'koud') !== (o.warmte === 'koud')) zeg('ontbijt', 'Is niet ' + o.warmte + '.');
    if (o.mee && !r.mee) zeg('ontbijt', 'Kun je niet makkelijk meenemen.');
  }

  /** Kun je dit op je lunchplek eten? Ook gebruikt voor restjes. */
  function plek(r, m, zeg, kijk) {
    if (m.plek !== 'mee') return;
    const p = m.lunchplek || {};
    if (!r.mee) zeg('plek', 'Kun je niet goed meenemen.');
    if ((p.magnetron === false || p.koud) && !r.koud) zeg('plek', p.koud ? 'Is alleen warm lekker, en jij wilt het koud kunnen eten.' : 'Is alleen warm lekker, en er is geen magnetron.');
    if (p.koelkast === false && r.koelkast) zeg('plek', 'Moet gekoeld blijven, en er is geen koelkast.');
    if (p.koelkast == null && r.koelkast) kijk.push('Moet gekoeld blijven. Je hebt niet ingevuld of er een koelkast is.');
    if (r.koelkast == null) kijk.push('Of dit gekoeld moet blijven is onbekend.');
  }

  // ---------- Alles samen ----------

  function beoordeel(r, m, porties, ctx) {
    const redenen = [];
    const kijk = [];
    const zeg = function (code, tekst) { redenen.push({ code: code, tekst: tekst }); };
    const p = ctx.profiel;
    const g = grenzen(m, p);

    if (r.soorten.indexOf(m.soort) === -1) zeg('soort', 'Dit is geen ' + { ontbijt: 'ontbijt', lunch: 'lunch', diner: 'avondeten' }[m.soort] + '.');
    etenswaar(r, ctx, zeg, kijk);
    if (m.soort === 'ontbijt') wensenOntbijt(r, p, zeg);
    if (m.soort === 'lunch') plek(r, m, zeg, kijk);

    const keuken = past(r, r.groter ? Math.ceil(porties * r.groter - 1e-9) : porties, p.keuken.spullen); // een kwart meer past ook in een kwart minder pan
    redenen.push.apply(redenen, keuken.redenen);
    if (r.maxPorties && porties > r.maxPorties) zeg('capaciteit', 'Dit recept is geschikt voor hooguit ' + r.maxPorties + ' porties.');
    const t = recept.tijd(r, porties, keuken.rondes);
    const deel = dagdeel(m);

    // Op tijd klaar, of de avond ervoor als dat mag en kan.
    let vooraf = false;
    if (r.vooraf && (r.vooraf.moet || (g.actief != null && t.actief != null && t.actief > g.actief && g.vooraf))) {
      vooraf = true;
      const dag = datum.verschuif(m.datum, -1);
      const avond = (p.tijd || {}).avond;
      if (!g.vooraf) zeg('vooraf', 'Moet de avond ervoor klaar, en dat wil je niet.');
      else if (dag < ctx.vandaag) zeg('vooraf', 'Moet de avond ervoor klaar. Dat kan niet meer.');
      else if (dag < ctx.koopdatum && !(ctx.inHuis && ctx.inHuis(r, porties, dag))) zeg('vooraf', 'Moet de avond ervoor klaar, maar dan heb je de boodschappen nog niet.');
      if (g.actief != null && r.vooraf.ochtend > g.actief) zeg('actief', 'Vraagt ' + DAGDEEL[deel] + ' nog ' + r.vooraf.ochtend + ' minuten werk.');
      if (avond != null && t.actief != null && t.actief > avond) zeg('actief', 'Vraagt de avond ervoor ' + t.actief + ' minuten werk. Jouw grens is ' + avond + '.');
    } else if (g.actief != null && (t.actief == null || t.actief > g.actief)) {
      zeg('actief', t.actief == null ? 'Hoeveel werk het is, is onbekend.' : 'Vraagt ' + t.actief + ' minuten werk. Jouw grens is ' + g.actief + '.');
    }
    if (!vooraf && m.datum < ctx.koopdatum && !(ctx.inHuis && ctx.inHuis(r, porties, m.datum))) zeg('boodschappen', 'Je hebt dan nog geen boodschappen gedaan, en niet alles is in huis.');
    if (!vooraf && g.totaal != null && (t.totaal == null || t.totaal > g.totaal)) {
      zeg('totaal', t.totaal == null ? 'Hoelang het duurt is onbekend.' : 'Duurt ' + t.totaal + ' minuten in totaal. Jouw grens is ' + g.totaal + '.');
    }
    const pannen = aantalPannen(r, keuken.extra);
    if (g.pannen != null && pannen > g.pannen) zeg('pannen', 'Gebruikt ' + pannen + ' pannen. Jouw grens is ' + g.pannen + '.');
    if (g.eenPan && pannen > 1) zeg('eenPan', 'Kan niet in één pan.');
    doelen(r, m.soort, p, ctx.ingredienten).forEach(function (d) { if (d.verplicht && !d.gehaald) zeg('voeding', d.tekst); });

    return { ok: !redenen.length, redenen: redenen, kijk: kijk, tijd: t, rondes: keuken.rondes, vooraf: vooraf, pannen: pannen, afwas: (r.afwas || []).concat(keuken.extra) };
  }

  /** Mag een portie van 'bron' (recept r) later als 'doel' worden gegeten? → lijst met redenen, leeg = ja */
  function rest(r, bron, doel, ctx) {
    const redenen = [];
    const zeg = function (code, tekst) { redenen.push({ code: code, tekst: tekst }); };
    const dagen = Math.round((Date.parse(doel.datum) - Date.parse(bron.datum)) / 86400000);
    const volgorde = ['ontbijt', 'lunch', 'diner'];
    if (dagen < 0 || (dagen === 0 && volgorde.indexOf(doel.soort) <= volgorde.indexOf(bron.soort))) zeg('volgorde', 'Dit eetmoment is eerder dan het koken.');
    else if (dagen > (r.bewaren || 0)) zeg('bewaren', r.bewaren ? 'Een portie blijft ' + r.bewaren + (r.bewaren === 1 ? ' dag' : ' dagen') + ' goed, en dit is ' + dagen + ' dagen later.' : 'Dit gerecht kun je niet goed bewaren.');
    if (doel.soort === 'lunch') plek(r, doel, zeg, []);
    etenswaar(r, ctx, zeg, []);
    return redenen;
  }

  FE.plan.geschikt = { etenswaar, beoordeel, rest, grenzen, doelen, dagdeel, past };
})(FE);
