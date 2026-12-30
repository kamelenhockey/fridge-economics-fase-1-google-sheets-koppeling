/* "Wat krijg ik voor € 5 extra?" Vergelijkt budgetten met dezelfde week, voorraad, prijzen en prioriteiten. Verkennen verandert niets. */
(function (FE) {
  'use strict';

  const { geld } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { levend, keuzerij } = FE.schermen.velden;
  const { week: W, planner, uitleg } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;
  const { vorm } = FE.schermen.plaatjes;

  /** De grenzen om te vergelijken: jouw budget, een stap lager en een stap hoger. Nooit onder nul. */
  function grenzen(budget, stap) { return Array.from(new Set([Math.max(0, budget - stap), budget, budget + stap])); }

  function open(app) {
    const v = app.voorstel;
    const b = v.basis();
    const standen = v.concept || b.standen;
    const eigen = b.ctx.budget != null;
    let stap = 500;
    let stapFout = '';
    let uit = null;      // { opties, stappen, goedkoopste }
    let pas = null;
    let gekozen = null;  // { cent, kandidaat, budget }
    let dag = W.DAGEN.find(function (d) { return W.datumVan(b.week, d + '-diner') >= b.vandaag; }) || 'zo';
    const cijfers = new Map();
    let budget = eigen ? b.ctx.budget : null;

    function van(k) {
      if (!cijfers.has(k.sleutel)) { const plan = pas(k); const u = weekmenu.maakBon(b.stand, plan, b.vandaag, app.levering()).uitkomst; cijfers.set(k.sleutel, { plan: plan, uitkomst: u, c: uitleg.samenvat(plan, b.ctx, u) }); }
      return cijfers.get(k.sleutel);
    }
    function reken() {
      uit = null;
      w.teken();
      const doe = function () { v.budgetten(grenzen(budget, stap), function (u, p) {
        if (!w.el.open) return;
        uit = u; pas = p;
        const o = u.opties.find(function (x) { return x.budget === budget; });
        const meer = u.opties[u.opties.length - 1];
        const beter = planner.meerwaarde(o.keuze, meer.keuze);
        const k = beter ? meer : o.keuze.status === 'gevonden' ? o : null;
        gekozen = k ? { budget: k.budget, k: k.keuze.beste } : u.goedkoopste ? { budget: null, k: u.goedkoopste } : null;
        w.teken();
      }); };
      if (budget != null) { doe(); return; }
      v.budgetten([1e7], function (u) { budget = u.goedkoopste ? Math.ceil(u.goedkoopste.cent / 100) * 100 : 3000; if (w.el.open) doe(); }); // nog geen budget: begin bij de goedkoopste week
    }

    const w = levend(function () {
      const kop = [el('p', { class: 'klein' }, 'Met dezelfde maaltijden, eters, voorraad, prijzen en prioriteiten. Je week verandert pas als je kiest voor Toepassen.'),
        b.ctx.betaald ? el('p', { class: 'kader' }, 'Je betaalde deze week al ' + geld.alsEuro(b.ctx.betaald) + '. We vergelijken wat je nog kunt uitgeven.') : null,
        !eigen && budget != null ? el('p', { class: 'kader' }, 'Je hebt nog geen weekbudget ingevuld. We vergelijken vanaf ' + geld.alsEuro(budget) + '.') : null, verschilkeuze()];
      if (!uit) return { titel: 'Wat krijg je voor een ander bedrag?', delen: kop.concat(el('p', { class: 'zoekt', role: 'status' }, 'We rekenen verschillende weekmenu’s door…')) };
      if (!uit.goedkoopste) return { titel: 'Wat krijg je voor een ander bedrag?', delen: kop.concat(el('p', { class: 'kader waarschuwing' }, 'Van geen enkel weekmenu zijn alle prijzen bekend. Vul eerst de ontbrekende prijzen in bij Voorraad en bon. Dan kun je budgetten eerlijk vergelijken.')) };
      return { titel: 'Wat krijg je voor een ander bedrag?', delen: kop.concat(opties(), verloop(), detail()) };
    }, { klasse: 'breed' });

    function verschilkeuze() {
      const i = el('input', { inputmode: 'decimal', autocomplete: 'off', value: geld.alsInvoer(stap), 'data-focus': 'stap-eigen', 'aria-label': 'Eigen verschil in euro’s', onchange: function () {
        const r = geld.leesEuro(i.value);
        stapFout = !r.ok ? r.fout : !r.cent ? 'Vul een bedrag boven nul in.' : '';
        if (stapFout) { w.teken(); return; }
        if (r.cent !== stap) { stap = r.cent; reken(); }
      } });
      return el('div', { class: 'verschilkeuze' }, el('span', null, 'Verschil'), keuzerij('Verschil', [[200, '€ 2'], [500, '€ 5'], [1000, '€ 10']], stap, function (n) { stap = n; stapFout = ''; reken(); }, 'stap'), el('span', { class: 'met-eenheid' }, el('span', null, '€'), i), stapFout ? el('p', { class: 'fout', role: 'alert' }, stapFout) : null);
    }

    // ---------- Drie budgetten ----------

    function opties() {
      const lijst = uit.opties.map(function (o) { return { naam: o.budget === budget ? (eigen ? (b.ctx.betaald ? 'Wat je nog over hebt' : 'Jouw budget') : 'Vanaf') : o.budget < budget ? geld.alsEuro(budget - o.budget) + ' minder' : geld.alsEuro(o.budget - budget) + ' meer', budget: o.budget, k: o.keuze.status === 'gevonden' ? o.keuze.beste : null, tekort: o.keuze.tekort }; });
      lijst.push({ naam: 'Goedkoopste gevonden week', budget: null, k: uit.goedkoopste });
      return el('div', { class: 'budgetopties', role: 'group', 'aria-label': 'Kies een budget' }, lijst.map(function (o) {
        const aan = !!gekozen && !!o.k && gekozen.budget === o.budget && gekozen.k.sleutel === o.k.sleutel;
        return el('button', { type: 'button', class: 'optie', 'aria-pressed': String(aan), disabled: !o.k, 'data-focus': 'b-' + o.budget, 'data-budget': o.budget == null ? 'goedkoopste' : o.budget, onclick: function () { gekozen = { budget: o.budget, k: o.k }; w.teken(); } },
          el('span', null, el('span', null, o.naam), el('strong', null, o.k ? geld.alsEuro(o.k.cent) : 'Lukt niet'), el('small', null, o.budget == null ? 'laagste bedrag dat we vonden' : o.k ? 'budget ' + geld.alsEuro(o.budget) : 'budget ' + geld.alsEuro(o.budget) + ', ' + geld.alsEuro(o.tekort) + ' te weinig')));
      }));
    }

    // ---------- Het verloop: per budget het bedrag van het beste menu dat je ermee kunt betalen ----------

    function verloop() {
      const st = uit.stappen;
      if (!st.length) return null;
      const laagste = st[0].vanaf;
      const eind = Math.max(budget + stap, st[st.length - 1].vanaf + 200);
      const van0 = Math.floor(Math.min(laagste, budget - stap) / 100) * 100 - 100;
      const minX = Math.max(0, van0);
      const maxX = Math.ceil(eind / 100) * 100;
      const minY = Math.max(0, Math.floor(laagste / 100) * 100 - 100);
      const maxY = Math.ceil(Math.max.apply(null, st.map(function (s) { return s.kandidaat.cent; })) / 100) * 100 + 100;
      // Op een telefoon smaller getekend, zodat de tekst leesbaar blijft.
      const B = Math.min(640, Math.max(300, innerWidth - 40)); const H = 230; const L = 54; const R = 16; const T = 22; const O = 40;
      const x = function (c) { return L + (c - minX) / (maxX - minX) * (B - L - R); };
      const y = function (c) { return H - O - (c - minY) / (maxY - minY) * (H - T - O); };
      const svg = vorm('svg', { viewBox: '0 0 ' + B + ' ' + H, class: 'verloop', role: 'group', 'aria-label': 'Prijsverloop: het gevonden totaal bij elk budget' });
      const tekst = function (tx, ty, s, e) { const t = vorm('text', Object.assign({ x: tx, y: ty }, e)); t.textContent = s; return t; };
      const euro = function (c) { return '€ ' + Math.round(c / 100); };
      const maatstreep = function (min, max, n) { const span = (max - min) / 100; const stapje = [1, 2, 5, 10, 20, 50, 100].find(function (q) { return span / q <= n; }) || 200; const r = []; for (let c = Math.ceil(min / 100 / stapje) * stapje; c <= max / 100; c += stapje) r.push(c * 100); return r; };
      maatstreep(minY, maxY, 5).forEach(function (c) { svg.append(vorm('line', { x1: L, x2: B - R, y1: y(c), y2: y(c), class: 'as' }), tekst(L - 8, y(c) + 5, euro(c), { 'text-anchor': 'end' })); });
      maatstreep(minX, maxX, B < 500 ? 5 : 8).forEach(function (c) { svg.append(tekst(x(c), H - O + 20, euro(c), { 'text-anchor': 'middle' })); });
      svg.append(tekst(L, 12, 'Gevonden totaal'), tekst(B - R, H - 3, 'Weekbudget', { 'text-anchor': 'end' }));
      let pad = 'M' + x(st[0].vanaf) + ' ' + y(st[0].kandidaat.cent);
      st.forEach(function (s, i) { if (i) pad += 'H' + x(s.vanaf) + 'V' + y(s.kandidaat.cent); });
      pad += 'H' + x(maxX);
      svg.append(vorm('path', { d: pad, class: 'lijn' }));
      if (budget >= minX && budget <= maxX) { const rechts = x(budget) > B - 150; svg.append(vorm('line', { x1: x(budget), x2: x(budget), y1: T, y2: H - O, class: 'grens' }), tekst(x(budget) + (rechts ? -6 : 6), T + 8, (eigen ? 'Jouw budget ' : 'Vanaf ') + geld.alsEuro(budget), { 'text-anchor': rechts ? 'end' : 'start' })); }
      const wijs = el('p', { class: 'verloop-tip', 'aria-hidden': 'true' });
      const vertel = function (s) { wijs.textContent = s ? 'Vanaf ' + geld.alsEuro(s.vanaf) + ' budget: een menu van ' + geld.alsEuro(s.kandidaat.cent) + '.' : uitlegzin(st); };
      const kies = function (s) { gekozen = { budget: s.vanaf, k: s.kandidaat, stap: true }; w.teken(); };
      st.forEach(function (s, i) {
        const aan = !!gekozen && gekozen.k.sleutel === s.kandidaat.sleutel;
        const naam = 'Vanaf ' + geld.alsEuro(s.vanaf) + ' budget: een menu van ' + geld.alsEuro(s.kandidaat.cent);
        const g = vorm('g', { class: 'punt' + (aan ? ' aan' : ''), tabindex: '0', role: 'button', 'aria-pressed': String(aan), 'aria-label': naam, 'data-focus': 'punt-' + i, 'data-vanaf': s.vanaf });
        g.append(vorm('circle', { cx: x(s.vanaf), cy: y(s.kandidaat.cent), r: 15, class: 'raak' }), vorm('circle', { cx: x(s.vanaf), cy: y(s.kandidaat.cent), r: aan ? 8 : 6, class: 'stip' }));
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); kies(s); } });
        g.addEventListener('focus', function () { vertel(s); }); g.addEventListener('blur', function () { vertel(null); });
        svg.append(g);
      });
      // Stippen kunnen vlak naast elkaar staan. Een tik of klik kiest daarom de dichtstbijzijnde.
      const dichtbij = function (e) {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width * B; const py = (e.clientY - r.top) / r.height * H;
        const ver = function (s) { return Math.hypot(x(s.vanaf) - px, y(s.kandidaat.cent) - py); };
        const s = st.reduce(function (a, z) { return ver(z) < ver(a) ? z : a; });
        return ver(s) <= 26 ? s : null;
      };
      svg.addEventListener('click', function (e) { const s = dichtbij(e); if (s) kies(s); });
      svg.addEventListener('pointermove', function (e) { vertel(dichtbij(e)); });
      svg.addEventListener('pointerleave', function () { vertel(null); });
      vertel(null);
      const nu = gekozen ? st.findIndex(function (s) { return s.kandidaat.sleutel === gekozen.k.sleutel; }) : -1;
      const terug = nu !== -1 ? st[nu - 1] : st.filter(function (s) { return gekozen && s.vanaf < gekozen.k.cent; }).pop();
      const verder = nu !== -1 ? st[nu + 1] : st.find(function (s) { return !gekozen || s.vanaf > gekozen.k.cent; });
      const blader = function (naam, teken, s, focus) { return el('button', { type: 'button', class: 'knop rond', 'aria-label': naam, 'data-focus': focus, disabled: !s, onclick: function () { kies(s); } }, teken); };
      return el('figure', { class: 'verloop-vak' }, el('figcaption', null, el('h3', null, 'Zo verandert het menu als je budget groeit')), svg,
        st.length > 1 ? el('div', { class: 'verloop-stap' }, blader('Goedkoper menu', '‹', terug, 'stip-terug'), wijs, blader('Duurder menu', '›', verder, 'stip-verder')) : wijs,
        el('details', null, el('summary', { 'data-focus': 'verloop-tabel' }, 'Bekijk als tabel'), el('table', { class: 'eten-tabel' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Vanaf budget'), el('th', { scope: 'col' }, 'Gevonden totaal'))),
          el('tbody', null, st.map(function (s) { return el('tr', null, el('th', { scope: 'row' }, geld.alsEuro(s.vanaf)), el('td', null, geld.alsEuro(s.kandidaat.cent))); })))));
    }
    function uitlegzin(st) { return st.length === 1 ? 'Meer budget geeft geen ander menu.' : 'Elke stip is een ander menu. Boven ' + geld.alsEuro(st[st.length - 1].vanaf) + ' vonden we niets beters.'; }

    // ---------- Wat is er anders? ----------

    function detail() {
      if (!gekozen) return null;
      const basisoptie = uit.opties.find(function (o) { return o.budget === budget; }).keuze;
      const metJe = basisoptie.status === 'gevonden' ? basisoptie.beste : null;
      const naar = van(gekozen.k);
      const zelfde = metJe && metJe.sleutel === gekozen.k.sleutel;
      const oud = zelfde || !metJe ? { plan: b.plan, c: b.cijfers, uitkomst: b.uitkomst } : van(metJe);
      const verschil = uitleg.verschillen(naar.c, oud.c);
      const plus = !zelfde && metJe ? gekozen.k.cent - metJe.cent : 0;
      const goed = verschil.filter(function (x) { return x.goed && x.code !== 'kosten'; });
      const delen = [];
      const meer = uit.opties[uit.opties.length - 1];
      if (plus > 0) delen.push(el('p', { class: 'kernzin', id: 'kernzin' }, 'Voor ' + geld.alsEuro(plus) + ' extra: ' + (goed.length ? goed.slice(0, 3).map(function (x) { return x.tekst; }).join(', ') : 'een menu dat beter bij je prioriteiten past') + '. Je hebt er een budget van ' + geld.alsEuro(gekozen.k.cent) + ' voor nodig.'));
      else if (plus < 0) delen.push(el('p', { class: 'kernzin', id: 'kernzin' }, geld.alsEuro(-plus) + ' goedkoper dan het beste menu binnen jouw budget' + (verschil.filter(function (x) { return !x.goed; }).length ? '. Je levert in: ' + verschil.filter(function (x) { return !x.goed; }).slice(0, 3).map(function (x) { return x.tekst; }).join(', ') : '') + '.'));
      else if (!metJe) delen.push(el('p', { class: 'kernzin', id: 'kernzin' }, 'Binnen ' + geld.alsEuro(budget) + ' vonden we geen compleet menu. Hiervoor heb je minstens ' + geld.alsEuro(gekozen.k.cent) + ' nodig.'));
      else delen.push(el('p', { class: 'kernzin', id: 'kernzin' }, 'Dit is het beste menu dat we vonden binnen jouw budget.' + (meer.keuze.status === 'gevonden' && meer.keuze.beste.sleutel === metJe.sleutel ? ' Met ' + geld.alsEuro(meer.budget - budget) + ' meer vonden we niets beters. Houd het bij dit menu.' : '')));
      delen.push(el('p', { class: 'klein' }, zelfde || !metJe ? 'Vergeleken met je menu van nu.' : 'Vergeleken met het beste menu binnen ' + geld.alsEuro(budget) + '.'));

      const rij = function (naam, a, z) { return el('tr', null, el('th', { scope: 'row' }, naam), el('td', null, a), el('td', null, z)); };
      const g = function (c) { return c.groente == null ? 'onbekend' : c.groente + ' g'; };
      const uniek = function (c) { return W.SOORTEN.reduce(function (n, s) { return n + c.perSoort[s].gerechten.size; }, 0); };
      const over = function (c) { return c.over.length ? c.over.slice(0, 3).map(function (o) { return o.naam.toLowerCase(); }).join(', ') + (c.over.length > 3 ? ' en ' + (c.over.length - 3) + ' meer' : '') : 'niets'; };
      delen.push(el('table', { class: 'eten-tabel vergelijk' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, ''), el('th', { scope: 'col' }, zelfde || !metJe ? 'Nu' : 'Jouw budget'), el('th', { scope: 'col' }, 'Dit menu'))), el('tbody', null,
        rij('Kassabedrag', oud.c.volledig ? geld.alsEuro(oud.c.cent) : 'onbekend', geld.alsEuro(naar.c.cent)), rij('Kookwerk', oud.c.actief + ' min', naar.c.actief + ' min'), rij('Afwas', oud.c.afwas + ' dingen', naar.c.afwas + ' dingen'),
        rij('Groente per avondmaaltijd', g(oud.c), g(naar.c)), rij('Verschillende gerechten', String(uniek(oud.c)), String(uniek(naar.c))), rij('Vers over', over(oud.c), over(naar.c)))));

      const wissels = uitleg.wissels(naar.plan, oud.plan, b.ctx.zoek);
      delen.push(el('section', null, el('h3', null, wissels.length ? 'Deze maaltijden zijn anders' : 'Dezelfde maaltijden'), wissels.length ? el('ul', { class: 'punten' }, wissels.map(function (x) { return el('li', null, W.naamVan(x.id).replace(/^./, function (c) { return c.toUpperCase(); }) + ': ' + x.naar.charAt(0).toLowerCase() + x.naar.slice(1) + ' in plaats van ' + x.van.charAt(0).toLowerCase() + x.van.slice(1)); })) : null));
      const p = pakken(naar.c, oud.c);
      if (p.erbij.length || p.weg.length) delen.push(el('section', null, el('h3', null, 'Andere verpakkingen'), p.erbij.length ? el('p', null, el('strong', null, 'Erbij: '), p.erbij.join(', ') + '.') : null, p.weg.length ? el('p', null, el('strong', null, 'Niet meer nodig: '), p.weg.join(', ') + '.') : null));

      const d = W.datumVan(b.week, dag + '-diner');
      const inhoud = uitleg.koelkast(naar.uitkomst, d, b.ctx);
      delen.push(el('section', null, el('h3', null, 'Wat ligt er dan in de koelkast?'), keuzerij('Dag', W.DAGEN.filter(function (x) { return W.datumVan(b.week, x + '-diner') >= b.vandaag; }).map(function (x) { return [x, x]; }), dag, function (x) { dag = x; w.teken(); }, 'dag'),
        el('p', { id: 'koelkast-dag' }, inhoud.length ? 'Aan het eind van ' + FE.kern.datum.dagnaam(d).toLowerCase() + ': ' + inhoud.map(function (x) { return alsTekst(x.aantal, x.eenheid) + ' ' + x.naam.toLowerCase(); }).join(', ') + '.' : 'Dan is al het verse eten op.')));

      const anders = uitleg.wissels(naar.plan, b.plan, b.ctx.zoek).length;
      const teVeel = eigen && gekozen.k.cent > budget;
      const nieuw = teVeel ? (gekozen.budget != null && gekozen.budget >= gekozen.k.cent ? gekozen.budget : gekozen.k.cent) : undefined;
      delen.push(el('div', { class: 'knoppen plakkend' }, anders ? knop(teVeel ? 'Zet mijn budget op ' + geld.alsEuro(nieuw + b.ctx.betaald) + ' en pas toe' : 'Toepassen', 'hoofd', async function () { w.sluit(); if (v.actief || v.concept) v.sluitPaneel(); v.bewaar(naar.plan, { standen: standen, budget: nieuw === undefined ? undefined : nieuw + b.ctx.betaald }); }, { 'data-focus': 'toepassen' }) : null, knop('Terug', '', function () { w.sluit(); }, { 'data-focus': 'sluiten' })));
      return delen;
    }
    function pakken(a, z) {
      const kaart = function (c) { return new Map(c.regels.map(function (r) { return [r.productId, r]; })); };
      const A = kaart(a); const Z = kaart(z);
      const lijst = function (x, y) { const uit = []; x.forEach(function (r, id) { const n = r.aantal - (y.has(id) ? y.get(id).aantal : 0); if (n > 0) uit.push((n > 1 ? n + '× ' : '') + r.naam); }); return uit; };
      return { erbij: lijst(A, Z), weg: lijst(Z, A) };
    }
    reken();
  }

  FE.schermen.budgetten = { open, grenzen };
})(FE);
