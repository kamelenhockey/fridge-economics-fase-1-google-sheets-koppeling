/*
  Zoeken naar goede weekmenu's: eerst stapsgewijs opbouwen (beam search), daarna gericht één of twee gerechten wisselen.
  Vaste volgorde en vaste grenzen, dus dezelfde invoer geeft altijd dezelfde uitkomst. Er is geen garantie op het wiskundige minimum:
  daarom heet de uitkomst in het scherm "voordeligste gevonden".

  ctx: { profiel, recepten: [recept], kiesbaar: [recept] waaruit de planner kiest (anders: alle recepten), zoek(id, versie, variant), ingredienten: Map, vandaag, koopdatum, inHuis,
         partijen, levering, keuze, andere: [Eetmoment], budget: cent | null }
  De zoekfuncties zijn generators: ze geven steeds even de beurt terug, zodat het scherm bruikbaar blijft en je kunt stoppen.
*/
(function (FE) {
  'use strict';

  const { week, meten, rangschik, recept, wensen } = FE.plan;
  const { datum } = FE.kern;

  const BREEDTE = 32;      // zoveel halve menu's houden we per stap over
  const AFWIJKEND = 4;     // daarvan zoveel per soort die weinig kosten, voorraad gebruiken of goed bij je voorkeuren passen
  const BEWAAR = 16;       // zoveel complete menu's bewaren we per zoekrichting
  const STARTS = 5;        // en vanaf zoveel eerder gevonden menu's
  const RONDES = 14;       // hooguit zoveel verbeteringen achter elkaar
  const DUBBEL = 3;        // hooguit zoveel keer twee gerechten tegelijk wisselen
  const KANSRIJK = 6;      // bij veel keuze: alleen de beste zoveel wissels per plek ook samen met een andere wissel proberen
  const PORTIE = 150;      // zoveel menu's per beurt

  /** Alle manieren waarop een recept op deze plek kan, elk met zijn beoordeling. Uitrustingvarianten alleen als het gewone niet kan. */
  function mogelijkheden(plan, id, ctx) {
    const soort = week.soortVan(id);
    const uit = [];
    (ctx.kiesbaar || ctx.recepten).filter(function (r) { return r.soorten.indexOf(soort) !== -1; }).forEach(function (r) {
      const manieren = recept.manieren(r).map(function (x) { return { r: x, b: week.beoordeel(plan, id, x, ctx) }; });
      const gewoon = manieren.filter(function (x) { return x.r.soortVariant !== 'ingredient'; });
      uit.push(gewoon.find(function (x) { return x.b.ok; }) || gewoon[0]);
      manieren.forEach(function (x) { if (x.r.soortVariant === 'ingredient') uit.push(x); });
    });
    return uit;
  }

  function maak(plan, ctx) {
    const profiel = ctx.profiel;
    const alle = week.lijst(plan);
    const doet = alle.filter(function (m) { return (m.wat === 'maken' || m.wat === 'rest') && m.datum >= ctx.vandaag; });
    const klaar = function (m) { return m.klaar || (m.vooraf && datum.verschuif(m.datum, -1) < ctx.vandaag); }; // al gekookt, of gisteravond al gemaakt
    const open = doet.filter(function (m) { return m.wat === 'maken' && !m.vast && !klaar(m); });
    const plekVan = new Map(open.map(function (m, i) { return [m.id, i]; }));
    const prijzer = FE.plan.prijzer.maak({ ingredienten: ctx.ingredienten, partijen: ctx.partijen, levering: ctx.levering, keuze: ctx.keuze, andere: ctx.andere, week: plan.week });

    /** Alles wat één gerecht op één plek bijdraagt, ook voor de restjes die eraan hangen. */
    function keuze(m, r, b, n, resten) {
      const vraag = n ? prijzer.vraag({ id: 'x', naam: r.naam, datum: b.vooraf ? datum.verschuif(m.datum, -1) : m.datum, ingredienten: recept.hoeveelheden(r, n) }) : [];
      const v = meten.voeding(r, m.soort, profiel, ctx.ingredienten);
      const bakjes = resten + (m.soort === 'lunch' && m.plek === 'mee' ? 1 : 0);
      return {
        r: r, id: r.id + (r.variant ? '/' + r.variant : ''), vooraf: b.vooraf, vraag: vraag || [], fout: !vraag, actief: b.tijd.actief || 0, minuten: b.tijd,
        werk: meten.kookwerk(r, b, m.kookzin || plan.kookzin || profiel.kookzin, FE.plan.leren.erbij(r, profiel, 'werk')), afwas: meten.afwas(b, bakjes, FE.plan.leren.erbij(r, profiel, 'afwas')),
        voeding: v.score * (1 + resten), groente: v.voeding.groente, smaak: meten.smaak(r, profiel, ctx.ingredienten).score * (1 + resten),
        lekker: meten.lekker(r, profiel, ctx.ingredienten), comfort: meten.comfort(r), vlees: meten.vlees(r, ctx.ingredienten), familie: r.familie, keuken: r.keuken, hoofd: r.hoofd, bereiding: r.bereiding, met: null
      };
    }

    // ---------- Wat al vaststaat ----------

    const vast = { vraag: [], actief: 0, werk: 0, afwas: 0, voeding: 0, smaak: 0, fout: false };
    const vaste = new Map();
    doet.forEach(function (m) {
      if (m.wat !== 'maken' || plekVan.has(m.id) || !m.recept) return;
      const r = ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant);
      if (!r) { vast.fout = true; return; }
      const b = week.beoordeel(plan, m.id, r, ctx);
      b.vooraf = m.vooraf;
      const k = keuze(m, r, b, klaar(m) ? 0 : week.porties(plan, m.id), m.resten.length);
      vaste.set(m.id, k);
      vast.vraag.push(k.vraag);
      ['actief', 'werk', 'afwas', 'voeding', 'smaak'].forEach(function (n) { vast[n] += k[n]; });
      vast.fout = vast.fout || k.fout;
    });

    // ---------- Waar nog gekozen wordt ----------

    const opties = open.map(function (m) {
      const n = week.porties(plan, m.id);
      return mogelijkheden(plan, m.id, ctx).filter(function (x) { return x.b.ok; }).map(function (x) { return keuze(m, x.r, x.b, n, m.resten.length); });
    });
    // De planner mag een lunch vervangen door een restje van de avond ervoor, als jij dat goedvindt.
    if (profiel.restjes) open.forEach(function (m, i) {
      if (m.soort !== 'lunch' || week.dagVan(m.id) === 0) return;
      const vorige = week.DAGEN[week.dagVan(m.id) - 1] + '-diner';
      const d = plekVan.get(vorige);
      if (d == null) return;
      const gekoppeld = week.zet(plan, m.id, { wat: 'rest', van: vorige });
      let kan = false;
      opties[d].forEach(function (o) {
        const b = week.beoordeel(gekoppeld, vorige, o.r, ctx);
        if (!b.ok) return;
        o.met = keuze(open[d], o.r, b, week.porties(gekoppeld, vorige), open[d].resten.length + 1);
        kan = true;
      });
      if (kan) opties[i].push({ rest: d, id: 'rest', van: vorige });
    });
    const leeg = open.filter(function (m, i) { return !opties[i].length; });

    // ---------- Afwisseling ----------

    const groepen = week.SOORTEN.map(function (s) {
      const eis = week.variatie(profiel, s);
      const plekken = doet.filter(function (m) { return m.soort === s; }).map(function (m) {
        if (m.wat === 'rest') return plekVan.has(m.van) ? { open: plekVan.get(m.van), rest: true } : { vast: vaste.get(m.van) || null };
        return plekVan.has(m.id) ? { open: plekVan.get(m.id) } : { vast: vaste.get(m.id) || null };
      });
      const families = new Set();
      open.forEach(function (m, i) { if (m.soort === s) opties[i].forEach(function (o) { if (o.familie) families.add(o.familie); }); });
      plekken.forEach(function (p) { if (p.vast) families.add(p.vast.familie); });
      return { soort: s, eis: eis, ids: doet.filter(function (m) { return m.soort === s; }).map(function (m) { return m.id; }), plekken: plekken, mogelijk: families.size, telt: !eis.zelfde && !eis.hooguit };
    });
    /** Het gerecht op een plek bij deze keuzes. undefined = nog niet gekozen. */
    function gerecht(k, i) {
      if (i >= k.length) return undefined;
      const o = opties[i][k[i]];
      return o.rest != null ? opties[o.rest][k[o.rest]] : o;
    }
    // Lunch en avondeten op dezelfde dag, als we er minstens één van kiezen. Een restje telt als het gerecht waar het van komt.
    const opEenDag = week.DAGEN.map(function (d) {
      return ['lunch', 'diner'].map(function (s) { const i = groepen[week.SOORTEN.indexOf(s)]; return i.plekken[i.ids.indexOf(d + '-' + s)]; });
    }).filter(function (x) { return x[0] && x[1] && (x[0].open != null || x[1].open != null); });
    const gelijkenis = new Map();
    function lijktOp(a, b) {
      let per = gelijkenis.get(a.r);
      if (!per) gelijkenis.set(a.r, per = new Map());
      if (!per.has(b.r)) per.set(b.r, meten.lijktOp(a.r, b.r));
      return per.get(b.r);
    }
    /**
     * vaker: hoeveel gewone grenzen we loslaten omdat het anders niet lukt. 1: hoe vaak een gerecht in de week mag, 2: lunch en avondeten met
     * hetzelfde hoofdingrediënt, 3: lunch en avondeten van dezelfde soort. Hetzelfde gerecht op één dag kan nooit. Wat je zelf instelde blijft gelden.
     */
    function magAfwisseling(k, vaker) {
      for (const d of opEenDag) {
        const a = d[0].open != null ? gerecht(k, d[0].open) : d[0].vast;
        const b = a && (d[1].open != null ? gerecht(k, d[1].open) : d[1].vast);
        if (a && b && lijktOp(a, b) > (vaker === 3 ? 2 : vaker === 2 ? 1 : 0)) return false;
      }
      for (const g of groepen) {
        const e = g.eis;
        const max = e.maxKeer || (vaker ? null : e.gewoon);
        if (!max && !e.minUniek && !e.zelfde && !e.hooguit) continue;
        const tel = new Map();
        const zelf = [];
        let nogOpen = 0;
        for (const p of g.plekken) {
          const o = p.open != null ? gerecht(k, p.open) : p.vast;
          if (o === undefined) { nogOpen++; continue; }
          if (!o) continue;
          tel.set(o.familie, (tel.get(o.familie) || 0) + 1);
          if (p.open != null && !p.rest) zelf.push(o.familie);
        }
        if (max && zelf.some(function (f) { return tel.get(f) > max; })) return false;
        if (e.minUniek && tel.size + nogOpen < Math.min(e.minUniek, g.plekken.length)) return false;
        const soorten = new Set(zelf);
        if (e.zelfde && soorten.size > 1) return false;
        if (e.hooguit && (soorten.size > e.hooguit || (g.mogelijk > 1 && zelf.some(function (f, i) { return i && f === zelf[i - 1]; })))) return false;
      }
      return true;
    }

    // ---------- Schaal: het beste en slechtste dat hier kan. Ligt vast vóór het zoeken begint. ----------

    const maaltijden = Math.max(1, doet.length);
    function schaal(naam, hoger, minstens) {
      let beste = vast[naam];
      let slechtste = vast[naam];
      opties.forEach(function (os) {
        const w = os.filter(function (o) { return o.rest == null; }).map(function (o) { return o[naam]; });
        if (!w.length) return;
        beste += hoger ? Math.max.apply(null, w) : Math.min.apply(null, w);
        slechtste += hoger ? Math.min.apply(null, w) : Math.max.apply(null, w);
      });
      return { beste: beste, breedte: Math.max(Math.abs(slechtste - beste), minstens) };
    }
    const schalen = { werk: schaal('werk', false, 15), afwas: schaal('afwas', false, 4), voeding: schaal('voeding', true, 0.25 * maaltijden), smaak: schaal('smaak', true, 0.25 * maaltijden) };
    const meest = new Map();
    const telMeest = function (vragen) {
      const per = new Map();
      vragen.forEach(function (v) { const eigen = new Map(); v.forEach(function (x) { eigen.set(x.i, (eigen.get(x.i) || 0) + x.n); }); eigen.forEach(function (n, i) { per.set(i, Math.max(per.get(i) || 0, n)); }); });
      per.forEach(function (n, i) { meest.set(i, (meest.get(i) || 0) + n); });
    };
    vast.vraag.forEach(function (v) { telMeest([v]); });
    opties.forEach(function (os) { telMeest(os.filter(function (o) { return o.rest == null; }).map(function (o) { return o.vraag; })); });
    const haalbaar = prijzer.haalbaar(meest);

    // ---------- Wat je lekker vindt ----------

    const doel = groepen.map(function (g) { return meten.comfortDoel(profiel, g.soort, g.plekken.length); }); // zo vaak comfortfood
    const vleesDoel = groepen.map(function (g) { return meten.vleesDoel(profiel, g.soort, g.plekken.length); }); // zo vaak vlees of vis
    const heeftLijstje = doel.some(Boolean) || vleesDoel.some(Boolean) || opties.some(function (os) { return os.some(function (o) { return o.lekker && o.lekker.length; }); });
    // Een cent extra op de bon kost bij de gewone prioriteiten evenveel als deze smaakpunten opleveren.
    // Voor één persoon rekenen we met twee: verpakkingen zijn zelden kleiner.
    const perCent = Math.max(2, plan.eters || profiel.eters) * wensen.BEGIN.kosten / wensen.BEGIN.smaak / Math.max(100, 0.25 * (rangschik.referentie(plan, ctx) || 0));
    /**
     * Extra smaakpunten voor elk ander ding van je lijstje dat deze week langskomt. Een gerecht dat er twee raakt, telt voor één.
     * Daarna voor elke andere soort comfortfood, tot het aantal dat jij wilt. Staat het ook op je lijstje, dan telt het mee voor dat aantal maar niet helemaal dubbel.
     * En voor elke avond met vlees of vis, ook tot het aantal dat jij wilt.
     */
    function lekkers(k) {
      if (!heeftLijstje) return 0;
      let som = 0;
      week.SOORTEN.forEach(function (s, x) {
        const al = new Set();
        let n = 0;
        const comfort = new Map(); // soort comfortfood → telt het al mee via je lijstje?
        let keer = 0;
        let graag = 0;
        let vlees = 0;
        const tel = function (o) {
          if (!o) return;
          if (o.vlees) vlees++;
          const nieuw = o.lekker.some(function (l) { return !al.has(l); });
          if (nieuw) n++;
          o.lekker.forEach(function (l) { al.add(l); });
          if (!o.comfort) return;
          comfort.set(o.comfort, nieuw || comfort.get(o.comfort) === true);
          keer++;
          if (o.lekker.length) graag++;
        };
        groepen[x].plekken.forEach(function (p) { if (!p.rest) tel(p.open != null ? gerecht(k, p.open) : p.vast); });
        som += meten.lekkerCenten(s, n) + meten.vleesCenten(vlees, vleesDoel[x]);
        if (!doel[x]) return;
        let dubbel = 0;
        comfort.forEach(function (c) { if (c) dubbel++; });
        som += meten.comfortCenten(s, comfort.size, keer, doel[x], dubbel, graag);
      });
      return som * perCent;
    }

    // ---------- Eén menu, heel of half, doorrekenen ----------

    /** Weinig vers over is beter. bederf = som van wat je te veel koopt, afgezet tegen wat je nodig hebt. */
    function vers(bederf) { return 8 / (8 + bederf); }
    let gemeten = 0;
    function meet(k) {
      gemeten++;
      const som = { actief: vast.actief, werk: vast.werk, afwas: vast.afwas, voeding: vast.voeding, smaak: vast.smaak };
      const vragen = vast.vraag.slice();
      let fout = vast.fout;
      const metRest = new Set();
      for (let i = 0; i < k.length; i++) { const o = opties[i][k[i]]; if (o.rest != null) { if (!opties[o.rest][k[o.rest]].met) return null; metRest.add(o.rest); } }
      for (let i = 0; i < k.length; i++) {
        let o = opties[i][k[i]];
        if (o.rest != null) continue;
        if (metRest.has(i)) o = o.met;
        som.actief += o.actief; som.werk += o.werk; som.afwas += o.afwas; som.voeding += o.voeding; som.smaak += o.smaak;
        vragen.push(o.vraag);
        fout = fout || o.fout;
      }
      const p = prijzer.reken(vragen);
      const op = function (naam) { return meten.klem(1 - Math.abs(som[naam] - schalen[naam].beste) / schalen[naam].breedte); };
      const nut = haalbaar ? meten.klem(p.nut / haalbaar) : 0;
      const graag = lekkers(k);
      return {
        keuze: k, sleutel: k.map(function (j, i) { return opties[i][j].id; }).join(' '),
        cent: fout ? null : p.cent, bekendCent: p.bekendCent, volledig: p.volledig && !fout, ontbreekt: p.ontbreekt + (fout ? 1 : 0), teVroeg: p.teVroeg, bederf: p.bederf,
        actief: som.actief, afwas: som.afwas, lekkers: graag,
        waarden: {
          gezond: op('voeding'), kookwerk: op('werk'), afwas: op('afwas'), smaak: op('smaak') + graag,
          variatie: meten.variatie(groepen.map(function (g) {
            return { telt: g.telt, mogelijk: g.mogelijk, gerechten: g.plekken.map(function (x) { return x.open != null ? gerecht(k, x.open) : x.vast; }).filter(Boolean) };
          })),
          voorraad: haalbaar ? 0.75 * nut + 0.25 * vers(p.bederf) : vers(p.bederf)
        }
      };
    }

    const gemengd = opties.some(function (os) { return os.some(function (o) { return o.r && o.r.sjabloon; }); }); // ook gerechten met vrije plekken

    // ---------- De verzameling ----------

    const bak = new Map(); // sleutel → kandidaat
    const onthouden = new Map();
    function volledigMenu(k, vaker) {
      const s = k.join() + '+' + (vaker || 0);
      if (!onthouden.has(s)) { const x = magAfwisseling(k, vaker) ? meet(k) : null; onthouden.set(s, x && !x.teVroeg ? x : null); }
      return onthouden.get(s);
    }
    /** De keuzes die nu in je menu staan, of null als een daarvan niet meer kan. */
    const huidig = open.map(function (m, i) {
      if (!m.recept) return -1;
      const id = m.recept.id + (m.recept.variant ? '/' + m.recept.variant : '');
      return opties[i].findIndex(function (o) { return o.id === id && o.r.versie === m.recept.versie; });
    });
    const nu = open.length && huidig.indexOf(-1) === -1 ? volledigMenu(huidig) : null;
    if (nu) bak.set(nu.sleutel, nu);
    if (!open.length) { const x = meet([]); if (!x.teVroeg) bak.set(x.sleutel, x); }

    function kandidaten() { return Array.from(bak.values()).sort(function (a, b) { return a.sleutel < b.sleutel ? -1 : a.sleutel > b.sleutel ? 1 : 0; }); }

    const nummerVan = opties.map(function (os) { return new Map(os.map(function (o, j) { return [o.id, j]; })); }); // per plek: gerecht → nummer

    /** richting: { standen, budget }. Eén zoektocht in één richting. Vult de verzameling aan. */
    function* zoek(richting) {
      if (leeg.length || !open.length) return [];
      const standen = richting.standen;
      const grens = richting.budget == null ? Infinity : richting.budget;
      const g = rangschik.goedkoopste(Array.from(bak.values()));
      const maat = { laagste: g ? g.cent : 0, referentie: richting.referentie || (g ? g.cent : 0) };
      const deler = Math.max(100, 0.25 * maat.referentie);
      const top = [];
      const beter = function (a, b) {
        const x = a.bekendCent > grens;
        const y = b.bekendCent > grens;
        if (x !== y) return x ? 1 : -1;
        if (x && y && a.bekendCent !== b.bekendCent) return a.bekendCent - b.bekendCent;
        return rangschik.vergelijk(a, b, standen, maat);
      };
      const bied = function (x) {
        if (top.some(function (y) { return y.sleutel === x.sleutel; })) return;
        if (top.length === BEWAAR && beter(x, top[top.length - 1]) >= 0) return;
        top.push(x);
        top.sort(beter);
        if (top.length > BEWAAR) top.pop();
      };
      // Halve menu's vergelijken we zonder ondergrens op de prijswaarde, anders lijkt alles boven een bedrag even duur.
      // Daarom bouwen we ook een keer op met de prijs op een kwart: een menu dat duurder is maar veel beter past, blijft dan in beeld.
      const half = function (x, prijsdeel) {
        let som = 0;
        wensen.IDS.forEach(function (id) { if (standen[id]) som += standen[id] * (id === 'kosten' ? -prijsdeel * x.bekendCent / deler : x.waarden[id]); });
        return som - (x.bekendCent > grens ? 1e6 : 0) - (wensen.soort(standen) === 'geen' ? x.bekendCent : 0);
      };
      const wens = function (x) { return wensen.IDS.reduce(function (n, id) { return id === 'kosten' ? n : n + (standen[id] || 0) * x.waarden[id]; }, 0); };

      let teller = 0;
      let vaker = 0;
      const bouw = function* (prijsdeel, alleen) {
        let stapel = [[]];
        for (let i = 0; i < open.length; i++) {
          const nieuw = [];
          for (const k of stapel) {
            for (let j = 0; j < opties[i].length; j++) {
              if (alleen && opties[i][j].rest == null && !alleen(opties[i][j])) continue;
              const x = k.concat(j);
              if (!magAfwisseling(x, vaker)) continue;
              const m = meet(x);
              if (!m || m.teVroeg) continue;
              m.half = half(m, prijsdeel);
              nieuw.push(m);
              if (++teller % PORTIE === 0) yield;
            }
          }
          if (!nieuw.length) return null; // geen enkele combinatie voldoet aan de eisen
          const over = new Map();
          const neem = function (n, op) {
            let nog = n;
            nieuw.slice().sort(function (a, b) { return op(b) - op(a) || (a.sleutel < b.sleutel ? -1 : a.sleutel > b.sleutel ? 1 : 0); }).some(function (m) {
              if (!over.has(m.sleutel)) { over.set(m.sleutel, m.keuze); nog--; }
              return nog <= 0;
            });
          };
          neem(BREEDTE - 3 * AFWIJKEND, function (m) { return m.half; });
          neem(AFWIJKEND, function (m) { return -m.bekendCent; });
          neem(AFWIJKEND, function (m) { return m.waarden.voorraad; });
          neem(AFWIJKEND, wens);
          stapel = Array.from(over.values());
        }
        let eerste = null;
        stapel.forEach(function (k) { const x = volledigMenu(k, vaker); if (x) { bied(x); if (!eerste || beter(x, eerste) < 0) eerste = x; } });
        return eerste;
      };
      const starts = [];
      for (const deel of standen.kosten && wensen.soort(standen) === 'mix' ? [1, 0.25] : [1]) { let x = yield* bouw(deel); while (!x && vaker < 3) { vaker++; x = yield* bouw(deel); } if (x && starts.indexOf(x) === -1) starts.push(x); }
      // Met veel keuze raakt een goed menu van de vaste recepten soms uit beeld. Daarom één keer ook alleen daarmee beginnen.
      if (gemengd && richting.dubbel && !richting.van) { const x = yield* bouw(1, function (o) { return !o.r.sjabloon; }); if (x && starts.indexOf(x) === -1) starts.push(x); }
      if (nu) bied(nu);
      if (!top.length) return [];

      // Eén gerecht wisselen, zolang het beter wordt. Daarna gericht twee tegelijk.
      const verbeter = function* (beste, dubbel) {
        let b = beste;
        const mee = opties.map(function (os, i) {
          const alles = os.map(function (o, j) { return j; }).filter(function (j) { return j !== beste.keuze[i]; });
          if (!dubbel || alles.length <= 2 * KANSRIJK) return alles;
          const los = function (j) { const k = beste.keuze.slice(); k[i] = j; return meet(k); };
          return alles.map(function (j) { return { j: j, x: los(j) }; }).filter(function (y) { return y.x; }).sort(function (y, z) { return beter(y.x, z.x); }).slice(0, KANSRIJK).map(function (y) { return y.j; });
        });
        for (let i = 0; i < open.length; i++) {
          for (const j of mee[i]) {
            const k = beste.keuze.slice();
            k[i] = j;
            if (!dubbel) {
              const x = volledigMenu(k, vaker);
              if (x) { bied(x); if (beter(x, b) < 0) b = x; }
              if (++teller % PORTIE === 0) yield;
              continue;
            }
            for (let p = i + 1; p < open.length; p++) {
              for (const q of mee[p]) {
                const kk = k.slice();
                kk[p] = q;
                const x = volledigMenu(kk, vaker);
                if (x) { bied(x); if (beter(x, b) < 0) b = x; }
                if (++teller % PORTIE === 0) yield;
              }
            }
          }
        }
        return b;
      };
      // Ook verder zoeken vanaf wat andere richtingen opleverden. Zo blijven we minder snel hangen bij het eerste goede menu.
      (richting.van || []).concat(nu || []).sort(beter).slice(0, STARTS).forEach(function (x) { bied(x); if (starts.indexOf(x) === -1) starts.push(x); });
      const klim = function* (x, rondes, dubbel) {
        for (let ronde = 0; ronde < rondes; ronde++) { const y = yield* verbeter(x, dubbel); if (y === x) break; x = y; }
        return x;
      };
      /**
       * Twee plekken tegelijk hetzelfde nieuwe gerecht geven. Een gerecht dat je twee keer eet, maakt je pakken op.
       * Eén keer wisselen lijkt dan nog duurder, dus dat vindt verbeter niet.
       */
      const tweekeer = function* (beste) {
        let b = beste;
        for (let i = 0; i < open.length; i++) {
          for (let p = i + 1; p < open.length; p++) {
            if (open[i].soort !== open[p].soort) continue;
            for (let j = 0; j < opties[i].length; j++) {
              const q = opties[i][j].rest == null ? nummerVan[p].get(opties[i][j].id) : null;
              if (q == null || (j === beste.keuze[i] && q === beste.keuze[p])) continue;
              const k = beste.keuze.slice();
              k[i] = j;
              k[p] = q;
              const x = volledigMenu(k, vaker);
              if (x) { bied(x); if (beter(x, b) < 0) b = x; }
              if (++teller % PORTIE === 0) yield;
            }
          }
        }
        return b;
      };
      for (const x of starts) yield* klim(x, RONDES, false);
      const samen = function* () { for (let ronde = 0; ronde < RONDES; ronde++) { const x = top[0]; const y = yield* tweekeer(x); if (y === x) break; yield* klim(y, RONDES, false); } };
      yield* samen();
      if (richting.dubbel) { const x = top[0]; yield* klim(x, DUBBEL, true); if (top[0] !== x) yield* samen(); }
      top.forEach(function (x) { bak.set(x.sleutel, x); });
      return top;
    }

    /** De gezamenlijke verzameling: goedkoop, jouw standen, en bewust ook menu's die op één doel uitblinken. */
    function* basis(standen) {
      const s = function (velden) { const uit = {}; wensen.IDS.forEach(function (id) { uit[id] = velden[id] || 0; }); return uit; };
      yield* zoek({ standen: s({ kosten: 100 }), budget: null, dubbel: true });
      const referentie = rangschik.referentie(plan, ctx);
      for (const id of wensen.IDS) {
        if (id === 'kosten') continue;
        const v = { kosten: 40 };
        v[id] = 100;
        yield* zoek({ standen: s(v), budget: ctx.budget, referentie: referentie });
      }
      yield* zoek({ standen: standen, budget: ctx.budget, referentie: referentie, dubbel: true, van: kandidaten() });
      if (ctx.budget != null) yield* zoek({ standen: standen, budget: null, referentie: referentie, van: kandidaten() });
    }

    // ---------- Terug naar een weekmenu ----------

    /** Zet een kandidaat in het plan. Vaste gerechten, eters en andere instellingen blijven zoals ze zijn. */
    function pas(kandidaat) {
      let p = plan;
      kandidaat.keuze.forEach(function (j, i) {
        const o = opties[i][j];
        p = week.zet(p, open[i].id, o.rest != null ? { wat: 'rest', van: o.van, recept: null, vooraf: false }
          : { wat: 'maken', van: null, vooraf: o.vooraf, recept: { id: o.r.id, versie: o.r.versie, variant: o.r.variant, naam: o.r.naam } });
      });
      return p;
    }

    return {
      open: open, opties: opties, leeg: leeg, nu: nu, zoek: zoek, basis: basis, kandidaten: kandidaten, pas: pas, meet: volledigMenu, huidig: huidig,
      get gemeten() { return gemeten; }, get mogelijk() { return opties.reduce(function (n, o) { return n * o.length; }, 1); }
    };
  }

  /** Alles in één keer, voor tests en kleine vragen. Het scherm gebruikt dezelfde generators in stukjes. */
  function ineens(gen) { let r = gen.next(); while (!r.done) r = gen.next(); return r.value; }

  FE.plan.zoeken = { maak, mogelijkheden, ineens, BREEDTE };
})(FE);
