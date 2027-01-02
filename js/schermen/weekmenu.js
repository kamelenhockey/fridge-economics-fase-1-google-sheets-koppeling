/* Het scherm "Weekmenu": je budget boven, de week als raster, de kassabon ernaast. Rekent zelf niets uit. */
(function (FE) {
  'use strict';

  const { geld, datum, samenvoegen, soorten } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { uitklap, keuzeregel } = FE.schermen.velden;
  const { week: W, wensen, uitleg, meten } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const plaatjes = FE.schermen.plaatjes;
  const { dagweergave } = FE.schermen;
  // Op een ruim scherm staan koelkast, weekmenu en kassabon naast elkaar. Op een kleiner scherm wissel je, met het totaal altijd in beeld.
  const ruim = matchMedia('(min-width: 1180px)');
  const naast = matchMedia('(min-width: 860px)');
  const telwoord = function (n, een, veel) { return n + ' ' + (n === 1 ? een : veel); };
  const hoofdletter = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  /** Waarom klopt de bewaarde winkellijst niet meer? x: { prijzen, oud, bon } */
  function bijwerktekst(x) {
    if (!x.prijzen) return 'Je menu, je voorraad of een prijs is veranderd sinds deze winkellijst is gemaakt.';
    if (!x.oud.volledig || !x.bon.volledig) return 'De prijzen in de winkel zijn veranderd sinds deze winkellijst is gemaakt.';
    return 'De prijzen in de winkel zijn veranderd. ' + (x.oud.cent === x.bon.cent ? 'Je betaalt evenveel, maar voor andere pakken.' : 'Je boodschappen kostten ' + geld.alsEuro(x.oud.cent) + ' en kosten nu ' + geld.alsEuro(x.bon.cent) + '.');
  }

  function maak(app) {
    const houder = document.getElementById('scherm-menu');
    const v = app.voorstel = FE.schermen.voorstel.maak(app, function () { if (app.scherm === 'menu') toon(); else if (app.scherm === 'smaak') app.toonPrioriteiten(); else app.toon(); });
    const bon = FE.schermen.kassabon.maak('menu-bon', true, function () { return FE.schermen.prijszoeker.startknop(app, '', 'bon-prijzen'); }, false, function (id) { app.koelkast.kiesProduct(id); });
    let filter = 'alles';
    let kijk = 'voorstel'; // of 'nu': wat laat het raster zien zolang er een voorstel is
    let sleep = null;
    let dag = null;        // de dag die je bekijkt
    let dagWeek = null;
    let vlak = 'week';     // op een middelgroot scherm: 'kast', 'week' of 'bon'
    let paneel = false;    // staat 'Mijn prioriteiten' open naast je weekmenu?

    // ---------- Vaste onderdelen ----------

    const titel = el('h1');
    const periode = el('p');
    const veld = el('input', { id: 'menu-budget', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', placeholder: '0,00', 'aria-describedby': 'menu-budget-fout', onchange: function () { bewaarBudget(); } });
    const regelaar = el('input', { type: 'range', id: 'menu-budget-regelaar', min: '0', step: '1', 'aria-label': 'Weekbudget in hele euro’s', 'data-focus': 'regelaar', oninput: function () { veld.value = geld.alsInvoer(regelaar.value * 100); }, onchange: function () { bewaarBudget(); } });
    const budgetFout = el('p', { class: 'fout', id: 'menu-budget-fout', role: 'alert' });
    const kiesBudget = knop('', 'let-op', function () { FE.schermen.verschil.open(app); }, { hidden: true });
    const budgetstand = el('div', { class: 'budgetstand' }); // hoeveel is er over?
    let budgetGetoond = '';
    let budgetBasis = [];
    const knoppen = el('div', { class: 'planner-knoppen' });
    // Alles wat je niet elke keer nodig hebt, zit achter één regel.
    const keuzes = el('div', { class: 'keuzes' });
    const schuif = el('div', { class: 'keuze-budget' }, el('label', { for: 'menu-budget-regelaar' }, 'Schuif je weekbudget'), regelaar);
    const meer = uitklap('meer-keuzes', 'Meer keuzes', null, [schuif, keuzes], { klasse: 'meer-keuzes' });
    const vakVoorstel = el('div', { class: 'vak-voorstel' });
    const vakRaster = el('div', { class: 'vak-raster' });
    const boven = el('div', { class: 'bon-boven' });
    const onder = el('div', { class: 'bon-onder' });
    const samen = el('p', { class: 'weeksamenvatting' });
    const prioknop = knop('', 'prioriteiten-knop', function () { if (naast.matches) zetPaneel(!paneel); else app.kiesScherm('smaak'); }, { 'data-focus': 'prioriteiten' });
    const weergave = el('div', { class: 'keuzerij weergave', role: 'group', 'aria-label': 'Hoe wil je je week zien?' }, [['dag', 'Dag', 'Per dag'], ['week', 'Week', 'Hele week']].map(function (x) {
      return el('button', { type: 'button', 'data-weergave': x[0], 'data-focus': 'weergave-' + x[0], 'aria-label': x[2], onclick: function () { app.zetWeergave(x[0]); } }, x[1]);
    }));
    const vakKast = el('section', { class: 'vak-kast' });
    const vakPrio = el('section', { class: 'vak-prio', 'aria-label': 'Mijn prioriteiten', hidden: true });
    const vlakken = el('div', { class: 'vlakken', role: 'group', 'aria-label': 'Wat wil je zien?' }, [['kast', 'Koelkast'], ['week', 'Weekmenu'], ['bon', 'Kassabon']].map(function (x) {
      return el('button', { type: 'button', 'data-vlak': x[0], 'data-focus': 'vlak-' + x[0], onclick: function () { zetVlak(x[0]); } }, el('span', null, x[1]), x[0] === 'bon' ? el('strong', { id: 'vlak-totaal' }) : null);
    }));

    const weekkop = el('div', { class: 'planner-titel' }, titel, periode, el('div', { class: 'weekkiezer', role: 'group', 'aria-label': 'Week kiezen' },
      knop('‹', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, -7)); }, { 'aria-label': 'Vorige week' }),
      knop('›', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, 7)); }, { 'aria-label': 'Volgende week' })));
    const budgetvak = el('form', { class: 'planner-budget', novalidate: true, onsubmit: function (e) { e.preventDefault(); veld.blur(); } },
      el('label', { for: 'menu-budget' }, 'Weekbudget'), el('span', { class: 'budget-veld' }, el('span', { 'aria-hidden': 'true' }, '€'), veld), kiesBudget, budgetstand, budgetFout);
    const plannerkop = el('div', { class: 'planner-kop' });
    const midden = el('div', { class: 'planner-midden' }, el('div', { class: 'menu-kop' }, samen, weergave), el('div', { class: 'prio-rij' }, prioknop, knoppen), vakVoorstel, vakRaster, meer);
    const vakBon = el('section', { class: 'vak-bon', 'aria-label': 'Kassabon' }, boven, bon.delen[0], el('div', { class: 'bon-schuif' }, bon.delen.slice(1), onder));
    const alles = [plannerkop, vakKast, vakPrio, midden, vakBon];

    /** Op een ruim scherm staat de week in de bovenrand en het budget boven de bon. Het zijn dezelfde velden, alleen op een andere plek. */
    function schik() {
      const kop = document.getElementById('kop-week');
      const t = ruim.matches ? kop : plannerkop;
      if (weekkop.parentElement !== t) t.prepend(weekkop);
      if (ruim.matches) { if (budgetvak.parentElement !== vakBon) vakBon.prepend(budgetvak); } else if (budgetvak.parentElement !== plannerkop) weekkop.after(budgetvak);
      if (vlakken.parentElement !== plannerkop) plannerkop.append(vlakken);
      houder.dataset.vlak = vlak;
      vlakken.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.vlak === vlak)); });
    }
    function zetVlak(x) { vlak = x; if (x === 'kast') sluitPaneel(); toon(); }
    ruim.addEventListener('change', function () { if (app.scherm === 'menu' && app.maandag) toon(); });
    naast.addEventListener('change', function () { if (!naast.matches) sluitPaneel(); if (app.scherm === 'menu' && app.maandag) toon(); });

    // ---------- Mijn prioriteiten, naast je weekmenu ----------

    const paneelkop = el('div', { class: 'paneel-kop' }, el('h2', { tabindex: '-1' }, 'Mijn prioriteiten'), knop('Sluit', 'stil', function () { zetPaneel(false); }, { 'data-focus': 'paneel-sluit', 'aria-label': 'Sluit mijn prioriteiten' }));
    const paneellive = el('p', { class: 'live', role: 'status' });
    const paneelplek = el('div', { class: 'paneel-plek' });
    vakPrio.append(paneelkop, paneellive, paneelplek, el('div', { class: 'paneel-onder' }, knop('Wat ik lekker vind en hoe vaak', 'tekst', function () { sluitPaneel(); app.kiesScherm('smaak', 'lekker'); }, { 'data-focus': 'paneel-lekker' })));
    function zetPaneel(aan) {
      if (aan === paneel) return;
      if (!aan) { sluitPaneel(); toon(); prioknop.focus({ preventScroll: true }); return; }
      paneel = true;
      if (vlak !== 'week') vlak = 'week';
      FE.schermen.detail.sluit();
      toon();
      paneelkop.firstChild.focus({ preventScroll: true });
    }
    function sluitPaneel() {
      if (!paneel) return;
      paneel = false;
      app.prio.bewaarNu();
      app.prio.klaar();
    }
    function toonPaneel(b) {
      vakPrio.hidden = !paneel;
      houder.classList.toggle('met-paneel', paneel);
      prioknop.setAttribute('aria-expanded', naast.matches ? String(paneel) : 'false');
      if (!paneel) return;
      if (app.prio.el.parentElement !== paneelplek) paneelplek.append(app.prio.el);
      app.prio.toon(b);
      const regels = v.tePlannen(b) && (v.actief || v.bezig || v.concept) ? app.prio.gevolg(b) : ['Schuif en je ziet hiernaast wat er met je week en je bon gebeurt.'];
      const tekst = regels.filter(Boolean).join('|');
      if (paneellive.dataset.tekst !== tekst) { paneellive.dataset.tekst = tekst; paneellive.replaceChildren(el('strong', null, regels[0]), regels[1] ? el('span', null, regels[1]) : ''); }
    }

    // ---------- Budget ----------

    function toonBudget(b) {
      const record = samenvoegen.week(b.stand, b.week).budget;
      const verschil = record && record.verschillen.find(function (x) { return x.veld === 'budgetCent'; });
      kiesBudget.hidden = !verschil;
      veld.parentElement.hidden = schuif.hidden = !!verschil;
      if (verschil) kiesBudget.textContent = 'Kies: ' + verschil.opties.map(function (o) { return o.waarde == null ? 'leeg' : geld.alsEuro(o.waarde); }).join(' of ');
      if (document.activeElement !== veld || veld.value === budgetGetoond) {
        veld.value = budgetGetoond = geld.alsInvoer(b.ctx.weekbudget);
        budgetBasis = samenvoegen.basisVoor(record, ['week', 'budgetCent']);
        const euro = Math.round((b.ctx.weekbudget || 0) / 100);
        if (document.activeElement !== regelaar || Number(regelaar.max) < euro) regelaar.max = String(Math.max(60, Math.ceil(euro * 1.5 / 10) * 10));
        regelaar.value = String(euro);
      }
    }
    async function bewaarBudget() {
      if (veld.value === budgetGetoond) { budgetFout.textContent = ''; return; }
      const r = geld.leesEuro(veld.value);
      budgetFout.textContent = r.ok ? '' : r.fout;
      if (!r.ok) return;
      const basis = budgetBasis;
      budgetGetoond = veld.value = geld.alsInvoer(r.cent);
      if (r.cent === v.basis().ctx.weekbudget) return;
      if (await app.wijzig(function (blad) { return blad.zetBudget(app.maandag, r.cent, basis); })) toast(r.cent == null ? 'Weekbudget leeggemaakt' : 'Weekbudget bewaard: ' + geld.alsEuro(r.cent));
    }

    // ---------- Voorstel ----------

    function lijstje(delen, klasse) { return delen.length ? el('ul', { class: klasse }, delen.map(function (d) { return el('li', { class: d.goed ? 'goed' : d.goed === false ? 'minder' : null }, d.tekst); })) : null; }

    function toonVoorstel(b) {
      const a = v.actief;
      if (!a) { vakVoorstel.replaceChildren(); vakVoorstel.hidden = !v.bezig; if (v.bezig) vakVoorstel.replaceChildren(el('p', { class: 'zoekt', role: 'status' }, 'We rekenen verschillende weekmenu’s door…')); return; }
      vakVoorstel.hidden = false;
      const terug = function (tekst) { return knop(tekst || 'Terug', '', v.terug, { 'data-focus': 'voorstel-terug' }); };
      if (a.status === 'geen') {
        vakVoorstel.replaceChildren(el('section', { class: 'voorstel klem', 'aria-label': 'Voorstel' }, el('h2', null, 'Geen passend menu gevonden'),
          a.leeg.map(function (x) { return leegUitleg(x); }), a.klem.map(function (x) { return el('p', null, x.tekst); }),
          !a.leeg.length && !a.klem.length ? el('p', null, 'Geen combinatie voldoet aan al je eisen tegelijk. Versoepel een eis bij je smaak & keuken of maak een vast gerecht los.') : null,
          el('div', { class: 'knoppen' }, knop('Bekijk mijn smaak & keuken', 'hoofd', function () { FE.schermen.profiel.open(app); }), terug())));
        return;
      }
      const wasLeeg = !b.plan || !W.lijst(b.plan).some(function (m) { return m.recept; }); // stond er nog niets, dan valt er niets te vergelijken
      const anders = wasLeeg ? [] : uitleg.verschillen(a.cijfers, b.cijfers);
      const koppen = { restanten: 'Minder vers eten over', goedkoopste: 'Goedkoopste gevonden week', vullen: 'Voorstel voor de lege plekken', budget: 'Voorstel bij een ander budget' };
      const zoeken = a.cijfers.volledig ? null : FE.schermen.prijszoeker.startknop(app);
      const bedrag = a.cijfers.volledig ? geld.alsEuro(a.cijfers.cent) : 'Nog niet compleet';
      const delen = [el('div', { class: 'voorstel-kop' }, el('h2', null, koppen[a.soort] || 'Voorstel'), el('p', { class: 'voorstel-bedrag' }, el('strong', { id: 'voorstel-bedrag' }, bedrag), !wasLeeg && b.cijfers.eetmomenten !== 0 && b.cijfers.volledig ? el('span', null, 'nu ' + geld.alsEuro(b.cijfers.cent)) : null))];
      if (!a.cijfers.volledig) delen.push(el('p', { class: 'let' }, 'Van ' + telwoord(a.uitkomst.manden.vrij ? a.uitkomst.manden.vrij.ontbreekt.length : 0, 'product', 'producten') + ' is de prijs nog niet bekend. Dit is dus geen totaal.'), zoeken);
      if (a.status === 'te-duur') {
        const vullen = a.soort === 'vullen';
        delen.push(el('p', { class: 'let' }, 'Geen passend menu gevonden binnen ' + (b.ctx.betaald ? 'de ' : '') + geld.alsEuro(b.ctx.budget) + (b.ctx.betaald ? ' die over is van je weekbudget' : '') + '. ' + (vullen ? 'Met de gerechten die je al had, kom je ' + geld.alsEuro(a.tekort) + ' boven je budget. Ook andere gerechten laten wisselen kan goedkoper zijn.' : 'Dit is het voordeligste complete menu dat we vonden, ' + geld.alsEuro(a.tekort) + ' boven je budget.')));
        if (a.ideeen) delen.push(el('div', null, el('h3', null, 'Dit zou helpen'), el('ul', { class: 'punten' }, a.ideeen.slice(0, 4).map(function (i) { return el('li', null, i.tekst, i.past ? '' : ' Dat is nog te veel.'); }))));
      }
      const acties = a.cijfers.volledig ? metActie(a.uitkomst) : null;
      if (acties) delen.push(acties);
      const fijn = lekkerRegel(a, b);
      if (fijn) delen.push(fijn);
      const troost = avondenRegel(a, b);
      if (troost) delen.push(troost);
      if (a.soort === 'restanten' && a.wissels.length) delen.push(restRegel(a));
      if (!a.wissels.length) delen.push(el('p', null, a.soort === 'restanten' ? 'We vonden binnen je budget geen menu waarbij minder vers eten overblijft.' : a.soort === 'goedkoopste' ? 'Je hebt de goedkoopste gevonden week al.' : 'Je huidige menu blijft ook met deze prioriteiten het beste dat we vonden.'));
      else delen.push(wasLeeg ? null : lijstje(anders, 'verschillen'), wisselLijst(a, b, wasLeeg));
      if (v.bezig) delen.push(el('p', { class: 'klein', role: 'status' }, 'We zoeken nog verder…'));
      const geldig = a.wissels.length;
      if (geldig) delen.push(el('div', null, knop(kijk === 'nu' ? 'Laat het voorstel zien' : 'Laat mijn huidige menu zien', 'tekst', function () { kijk = kijk === 'nu' ? 'voorstel' : 'nu'; toon(); }, { 'data-focus': 'voorstel-kijk' })));
      delen.push(el('div', { class: 'knoppen voorstel-knoppen' },
        geldig ? knop('Toepassen', zoeken ? '' : 'hoofd', v.toepassen, { 'data-focus': 'voorstel-toepassen' }) : null,
        a.soort === 'vullen' ? knop('Optimaliseer de hele week', '', v.optimaliseer, { 'data-focus': 'hele-week' }) : null,
        terug()));
      vakVoorstel.replaceChildren(el('section', { class: 'voorstel', 'aria-label': 'Voorstel' }, delen.flat(3).filter(Boolean)));
    }
    /** Breng het voorstel in beeld, ook als je nu naar de koelkast of de bon kijkt. */
    function toonVoorstelvak() {
      if (!ruim.matches && vlak !== 'week') { vlak = 'week'; toon(); }
      vakVoorstel.scrollIntoView({ block: 'nearest' });
    }
    /** Wat blijft er vers over, nu en met dit voorstel? */
    function restRegel(a) {
      const l = function (o) { return o.length ? o.slice(0, 5).map(function (x) { return FE.reken.eenheden.alsTekst(x.totaal, x.eenheid) + ' ' + x.naam.toLowerCase(); }).join(', ') + (o.length > 5 ? ' en nog ' + (o.length - 5) : '') : 'niets'; };
      return el('dl', { class: 'feiten', 'data-restanten': String(a.cijfers.over.length) }, el('dt', null, 'Vers over nu'), el('dd', null, l(a.restnu)), el('dt', null, 'Met dit voorstel'), el('dd', null, l(a.cijfers.over)));
    }
    /** Wat staat er van je lijstje "lekker" in dit voorstel? Zit er niets in, dan zeggen we dat ook. */
    function lekkerRegel(a, b) {
      if (!b.ctx.kiesbaar || !FE.plan.kansen.dingen(b.ctx.profiel.voorkeur).length) return null;
      const l = [];
      W.lijst(a.plan).forEach(function (m) { const c = a.cijfers.perMoment[m.id]; if (c && c.r) mijn(c.r, b.ctx).forEach(function (n) { if (l.indexOf(n) === -1) l.push(n); }); });
      return el('p', { class: 'klein', 'data-lekker': String(l.length) }, l.length ? 'Van je lijstje: ' + l.slice(0, 5).join(', ').toLowerCase() + (l.length > 5 ? ' en nog ' + (l.length - 5) : '') + '.'
        : 'Er zit deze keer niets van je lijstje bij. ', l.length ? null : FE.schermen.goedkoop.kiesknop(app));
    }
    /** Hoeveel avonden comfortfood, en hoeveel met vlees of vis? Lukte het niet vaak genoeg, dan zegt de app dat. */
    function avondenRegel(a, b) {
      if (!b.ctx.levering.live) return null;
      const avonden = W.lijst(a.plan).map(function (m) { const c = a.cijfers.perMoment[m.id]; return m.soort === 'diner' ? c && c.r : null; }).filter(Boolean);
      const tel = function (n, doel) { return n + (n < doel ? ' van de ' + doel : '') + (Math.max(n, doel) === 1 ? ' avond' : ' avonden'); };
      const TE_WEINIG = ' Vaker werd te duur of paste niet in je tijd.';
      const uit = [];
      const comfort = meten.comfortDoel(b.ctx.profiel, 'diner', avonden.length);
      if (comfort) {
        const l = avonden.filter(meten.comfort);
        const n = Array.from(new Set(l.map(function (r) { const t = FE.gegevens.lekker.TITELS.get('gerecht:' + r.sjabloon) || r.naam; return t.charAt(0).toLowerCase() + t.slice(1); })));
        uit.push(el('p', { class: 'klein', 'data-comfort': String(l.length) }, l.length ? tel(l.length, comfort) + ' comfortfood: ' + (n.length > 1 ? n.slice(0, -1).join(', ') + ' en ' + n[n.length - 1] : n[0]) + '.' + (l.length < comfort ? TE_WEINIG : '')
          : 'Comfortfood paste deze keer niet in je budget of je tijd.'));
      }
      const vlees = meten.vleesDoel(b.ctx.profiel, 'diner', avonden.length);
      if (vlees) {
        const n = avonden.filter(function (r) { return meten.vlees(r, b.ctx.ingredienten); }).length;
        uit.push(el('p', { class: 'klein', 'data-vlees': String(n) }, n ? tel(n, vlees) + ' met vlees of vis.' + (n < vlees ? TE_WEINIG : '') : 'Vlees of vis paste deze keer niet in je budget of je tijd.'));
      }
      return uit.length ? uit.concat(el('div', null, knop('Vaker of minder vaak', 'tekst', function () { app.kiesScherm('smaak', 'vaak'); }, { 'data-focus': 'comfort-aanpassen' }))) : null;
    }
    /** Welke dingen van je lijstje zitten er in dit gerecht? → [naam] */
    function mijn(r, ctx) { return FE.gegevens.lekker.inGerecht(r, ctx.profiel, ctx.ingredienten); }
    /** Welke aanbiedingen maken dit voorstel goedkoper? */
    function metActie(u) {
      const l = u.manden.vrij.regels.filter(function (r) { return r.volCent > r.cent; }).sort(function (x, y) { return (y.volCent - y.cent) - (x.volCent - x.cent); });
      if (!l.length) return null;
      const som = l.reduce(function (n, r) { return n + r.volCent - r.cent; }, 0);
      return el('p', { class: 'klein', 'data-acties': String(l.length) }, 'Met ' + geld.alsEuro(som) + ' voordeel uit aanbiedingen: ' + l.slice(0, 3).map(function (r) { return r.naam + ' bij ' + soorten.WINKELNAAM[r.winkel]; }).join(', ') + (l.length > 3 ? ' en nog ' + (l.length - 3) : '') + '.');
    }
    let wisselsOpen = false;
    function wisselLijst(a, b, nieuw) {
      return el('details', { class: 'wissels', open: wisselsOpen || a.soort === 'restanten', ontoggle: function (e) { if (a.soort !== 'restanten') wisselsOpen = e.target.open; } }, el('summary', { 'data-focus': 'wissels' }, nieuw ? 'Bekijk ' + telwoord(a.wissels.length, 'gekozen maaltijd', 'gekozen maaltijden') : telwoord(a.wissels.length, 'maaltijd wisselt', 'maaltijden wisselen')),
        el('ul', null, a.wissels.map(function (w) {
          const waarom = nieuw ? [] : uitleg.waaromWissel(w.id, a.cijfers, b.cijfers, b.ctx);
          return el('li', null, el('strong', null, hoofdletter(W.naamVan(w.id))), el('span', null, nieuw ? w.naar : w.van + ' wordt ' + w.naar.charAt(0).toLowerCase() + w.naar.slice(1) + '.'), waarom.length ? el('small', null, hoofdletter(waarom.join(', ')) + '.') : null);
        })));
    }
    function leegUitleg(x) {
      return el('div', { class: 'klem-regel' }, el('p', null, el('strong', null, hoofdletter(W.naamVan(x.id))), ': geen van de ' + x.aantal + ' gerechten past. ' + (x.redenen[0] ? 'Meestal hierom: ' + x.redenen[0].tekst.charAt(0).toLowerCase() + x.redenen[0].tekst.slice(1) : '')),
        x.versoepel.length ? el('ul', { class: 'punten' }, x.versoepel.map(function (r) { return el('li', null, r.gerecht + ' kan wel als je dit loslaat: ' + r.tekst.charAt(0).toLowerCase() + r.tekst.slice(1)); })) : null,
        knop('Pas deze maaltijd aan', 'tekst', function () { FE.schermen.maaltijd.open(app, x.id); }));
    }

    // ---------- Raster ----------

    function info(m, cijfers) {
      const c = cijfers.perMoment[m.id];
      const eten = m.eten !== 1 ? telwoord(m.eten, 'persoon', 'personen') : null;
      if (!c || !c.b) return eten;
      const t = c.b.tijd;
      if (app.weergave !== 'dag') return [t.actief == null ? null : t.actief + ' min werk', eten].filter(Boolean).join(', ');
      return [t.actief == null ? 'tijd onbekend' : t.totaal > t.actief ? t.actief + ' min werk, klaar na ' + t.totaal : t.actief + ' min', telwoord(m.eten, 'portie', 'porties')].filter(Boolean).join(', ');
    }
    function cel(m, plan, cijfers, b, anders, fouten) {
      const soort = W.SOORTNAAM[m.soort];
      const bron = m.wat === 'rest' && m.van ? W.moment(plan, m.van) : m;
      const r = (m.wat === 'maken' || m.wat === 'rest') && bron.recept ? b.ctx.zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      const naam = m.wat === 'over' ? 'Niets gepland' : m.wat === 'elders' ? 'Elders eten' : r ? (m.wat === 'rest' ? 'Restje ' + r.naam.toLowerCase() : r.naam) : bron.recept ? bron.recept.naam : m.wat === 'rest' ? 'Restje, kies opnieuw' : 'Nog kiezen';
      const beeld = r ? r.beeld : m.wat === 'elders' ? { vorm: 'elders' } : { vorm: 'leeg' };
      const fout = fouten.find(function (f) { return f.id === m.id; });
      const klaar = m.klaar ? (m.wat === 'rest' ? 'Gegeten' : 'Gekookt') : null;
      const merk = [klaar, m.vast && !klaar ? 'Vast' : null, m.wat === 'maken' && m.vooraf ? 'Avond ervoor' : null, m.soort === 'lunch' && m.plek === 'mee' && m.wat !== 'over' && m.wat !== 'elders' ? 'Mee' : null].filter(Boolean);
      const geweest = m.datum < b.vandaag;
      const graag = r ? mijn(r, b.ctx) : [];
      const x = el('button', {
        type: 'button', class: 'maal ' + m.wat + (anders ? ' anders' : '') + (fout ? ' fout-rand' : '') + (geweest ? ' geweest' : '') + (klaar ? ' gedaan' : ''), 'data-moment': m.id, 'data-focus': 'm-' + m.id, draggable: m.wat === 'maken' && m.recept && !v.actief && !geweest && !klaar ? 'true' : null,
        'aria-label': datum.dagnaam(m.datum) + ' ' + soort.toLowerCase() + ': ' + naam + (merk.length ? ', ' + merk.join(', ').toLowerCase() : '') + (graag.length ? ', van je lijstje' : '') + (anders ? ', nieuw in het voorstel' : ''),
        onclick: function () { if (v.actief) { toast('Kies eerst Toepassen of Terug.'); return; } FE.schermen.maaltijd.open(app, m.id); },
        ondragstart: function (e) { sleep = m.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', m.id); },
        ondragend: function () { sleep = null; vakRaster.querySelectorAll('.doel').forEach(function (y) { y.classList.remove('doel'); }); },
        ondragover: function (e) { if (mag(m) || magProduct(m)) { e.preventDefault(); e.currentTarget.classList.add('doel'); } },
        ondragleave: function (e) { e.currentTarget.classList.remove('doel'); },
        ondrop: function (e) { e.currentTarget.classList.remove('doel'); if (magProduct(m)) { e.preventDefault(); metProduct(m.id); return; } if (!mag(m)) return; e.preventDefault(); const van = sleep; sleep = null; verplaats(van, m.id); }
      }, plaatjes.gerecht(beeld, r), el('span', { class: 'maal-tekst' }, el('span', { class: 'maal-soort' }, soort), el('span', { class: 'maal-naam' + (graag.length ? ' graag' : ''), title: graag.length ? 'Van je lijstje: ' + graag.join(', ').toLowerCase() : null }, naam), el('span', { class: 'maal-info' }, info(m, cijfers)),
        anders ? el('span', { class: 'maal-was' }, 'was ' + anders.van.charAt(0).toLowerCase() + anders.van.slice(1)) : null,
        merk.length ? el('span', { class: 'maal-merken' }, merk.map(function (t) { return el('span', { class: t === klaar ? 'merk-klaar' : null }, t); })) : null));
      return x;
    }
    function mag(m) { return !!sleep && sleep !== m.id && W.soortVan(sleep) === m.soort && m.datum >= v.basis().vandaag && !m.klaar; }
    /** Sleep je een product uit de koelkast hierheen, dan zoeken we gerechten waar het in zit. */
    function magProduct(m) { return !!app.sleepProduct && !v.actief && m.datum >= v.basis().vandaag && !m.klaar; }
    function metProduct(id) { const i = v.basis().ctx.ingredienten.get(app.sleepProduct); app.sleepProduct = null; if (i) FE.schermen.maaltijd.open(app, id, { zoek: i.naam }); }
    function verplaats(van, naar) {
      const b = v.basis();
      const plan = W.wissel(b.plan, van, naar, b.ctx);
      const nieuw = W.controles(plan, b.ctx.zoek, b.ctx).filter(function (f) { return (f.id === van || f.id === naar) && !b.fouten.some(function (g) { return g.id === f.id && g.tekst === f.tekst; }); });
      v.bewaar(plan, { tekst: nieuw.length ? 'Verplaatst. Let op: ' + nieuw[0].tekst : 'Verplaatst naar ' + W.naamVan(naar) });
    }

    function toonRaster(b) {
      const a = v.actief && v.actief.plan && kijk === 'voorstel' ? v.actief : null;
      const plan = a ? a.plan : b.plan;
      if (!plan) { vakRaster.replaceChildren(leeg(b)); return; }
      const cijfers = a ? a.cijfers : b.cijfers;
      const fouten = a ? [] : b.fouten;
      const taken = uitleg.dagtaken(plan, b.ctx);
      const alle = W.lijst(plan);
      const gepland = W.SOORTEN.filter(function (s) { return alle.some(function (m) { return m.soort === s && m.wat !== 'over'; }); });
      if (gepland.length < 2 || (filter !== 'alles' && gepland.indexOf(filter) === -1)) filter = 'alles';
      const soorten = W.SOORTEN.filter(function (s) { return filter === 'alles' || filter === s; });
      const zichtbaar = soorten.filter(function (s) { return gepland.indexOf(s) !== -1; });
      const t = W.telling(plan);
      const kiezer = el('div', { class: 'kiezer', role: 'group', 'aria-label': 'Welke maaltijden wil je zien?' }, [['alles', 'Alles'], ['ontbijt', 'Ontbijt'], ['lunch', 'Lunch'], ['diner', 'Avondeten']].filter(function (x) { return x[0] === 'alles' || gepland.indexOf(x[0]) !== -1; }).map(function (x) {
        return el('button', { type: 'button', 'aria-pressed': String(filter === x[0]), 'data-focus': 'f-' + x[0], onclick: function () { filter = x[0]; toon(); } }, x[1]);
      }));
      const perDag = app.weergave === 'dag';
      const soortkeuze = el('select', { class: 'dagfilter', 'aria-label': 'Welke maaltijden wil je zien?', 'data-focus': 'dagfilter', onchange: function () { filter = soortkeuze.value; toon(); } },
        [['alles', 'Alles']].concat(gepland.map(function (s) { return [s, 'Alleen ' + W.SOORTNAAM[s].toLowerCase()]; })).map(function (x) { return el('option', { value: x[0], selected: filter === x[0] }, x[1]); }));
      if (dagWeek !== plan.week) { dagWeek = plan.week; dag = null; }
      if (!dag) dag = eersteDag(b, plan);
      const wissel = function (id) { return a ? a.wissels.find(function (w) { return w.id === id; }) : null; };
      const vak = function (d, i) {
        const datumDag = datum.verschuif(plan.week, i);
        const vanDag = alle.filter(function (m) { return W.dagVan(m.id) === i; });
        const cellen = vanDag.filter(function (m) { return zichtbaar.indexOf(m.soort) !== -1; });
        const niets = vanDag.every(function (m) { return m.wat === 'over'; });
        return el('section', { class: 'dag' + (datumDag < b.vandaag ? ' geweest' : '') + (datumDag === b.vandaag ? ' vandaag' : '') + (niets ? ' vrij' : ''), 'data-dag': d, 'aria-label': datum.lang(datumDag) },
          perDag ? el('div', { class: 'dagrij' }, el('h2', { class: 'dagkop' }, datum.lang(datumDag), datumDag === b.vandaag ? el('small', null, 'vandaag') : null), gepland.length > 1 ? soortkeuze : null) : FE.schermen.eten.blaadje(datumDag),
          niets ? knop('Maaltijd plannen', 'tekst vrije-dag', function () { FE.schermen.weekinstellen.open(app); }, { 'data-focus': 'd-' + d, 'aria-label': datum.dagnaam(datumDag) + ', maaltijd plannen' })
            : cellen.map(function (m) { const c = cel(m, plan, cijfers, b, wissel(m.id), fouten); return perDag ? el('div', { class: 'maal-vak' }, c, extra(b, plan, m, a)) : c; }),
          (taken[datumDag] || []).length ? el('ul', { class: 'dagtaken' }, taken[datumDag].map(function (x) { return el('li', { 'data-taak': x.code }, x.tekst); })) : null);
      };
      vakRaster.replaceChildren.apply(vakRaster, [
        meldingen(b, a, t),
        perDag ? dagweergave.strook(b, plan, { dag: dag, anders: a ? a.wissels : [], kies: function (d) { dag = d; toon(); }, doel: doelDag, drop: dropDag }) : null,
        gepland.length > 1 && !perDag ? el('div', { class: 'raster-kop' }, kiezer) : null,
        el('div', { class: 'raster' + (perDag ? ' per-dag' : ''), 'data-kolommen': String(Math.max(1, zichtbaar.length)) }, perDag ? vak(dag, W.DAGEN.indexOf(dag)) : W.DAGEN.map(vak)),
        el('p', { class: 'telling', id: 'telling' }, telwoord(t.eetmomenten, 'eetmoment', 'eetmomenten') + ', ' + telwoord(t.porties, 'portie', 'porties') + ', ' + t.koken + ' keer koken' + (cijfers.actief ? ', ' + cijfers.actief + ' minuten werk' : '') + '.'),
        uitklap('afwisseling', 'Hoeveel afwisseling?', null, el('ul', { class: 'afwisseling' }, uitleg.afwisseling(cijfers).map(function (x) { return el('li', null, x.tekst); })))
      ].flat().filter(Boolean));
    }

    /** Waar begin je te kijken? Vandaag, of de eerste dag waarop nog iets staat. */
    function eersteDag(b, plan) {
      const m = W.lijst(plan).filter(function (x) { return x.wat !== 'over'; });
      const eerst = m.find(function (x) { return x.datum >= b.vandaag && !x.klaar; }) || m[0];
      const nu = W.DAGEN.findIndex(function (x, i) { return datum.verschuif(plan.week, i) === b.vandaag; });
      return nu !== -1 && m.some(function (x) { return W.dagVan(x.id) === nu; }) ? W.DAGEN[nu] : eerst ? W.DAGEN[W.dagVan(eerst.id)] : 'ma';
    }
    function extra(b, plan, m, a) {
      const r = m.recept ? b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant) : null;
      return dagweergave.bij(b, plan, m, r, { app: app, alleenKijken: !!a, vast: function (aan) { v.bewaar(W.zet(v.basis().plan, m.id, { vast: aan }), { tekst: aan ? 'Staat vast' : 'Mag weer wisselen' }); }, wissel: function () { FE.schermen.maaltijd.open(app, m.id, { deel: 'wissel' }); } });
    }
    /** Een maaltijd of een product op een dag in de strook neerleggen, kan als daar nog iets open staat. */
    function opDag(d) { const b = v.basis(); return b.plan ? W.lijst(b.plan).filter(function (m) { return W.DAGEN[W.dagVan(m.id)] === d && m.wat !== 'elders'; }) : []; }
    function doelDag(d) { return opDag(d).some(function (m) { return mag(m) || (m.wat !== 'over' && magProduct(m)); }); }
    function dropDag(d) {
      if (app.sleepProduct) {
        const l = opDag(d).filter(function (m) { return m.wat !== 'over' && magProduct(m); });
        const m = l.find(function (x) { return x.soort === 'diner'; }) || l[0];
        dag = d;
        toon();
        if (m) metProduct(m.id);
        return;
      }
      const naar = opDag(d).find(mag);
      if (naar) { const van = sleep; sleep = null; dag = d; verplaats(van, naar.id); }
    }

    function meldingen(b, a, t) {
      const uit = [];
      if (a) return null;
      if (!b.actueel) uit.push(el('div', { class: 'melding', 'data-let': b.prijzen ? 'prijzen' : 'menu' }, el('p', null, bijwerktekst(b)), knop('Werk de winkellijst bij', '', function () { app.werkBonBij(); }, { 'data-focus': 'werkbij' })));
      const mist = b.plan && b.uitkomst.manden.vrij ? b.uitkomst.manden.vrij.ontbreekt.length : 0;
      if (mist && !app.demoOpen) uit.push(el('div', { class: 'melding' }, el('p', null, 'Van ' + telwoord(mist, 'product', 'producten') + ' in je menu is de prijs nog niet bekend.'), FE.schermen.prijszoeker.startknop(app)));
      const leeg = b.fouten.filter(function (f) { return f.code === 'gerecht'; });
      if (leeg.length) uit.push(el('div', { class: 'melding' }, el('p', null, telwoord(leeg.length, 'maaltijd heeft', 'maaltijden hebben') + ' nog geen gerecht.'), knop('Vul aan', 'hoofd', function () { v.vulAan(); }, { 'data-focus': 'vulaan', disabled: v.bezig })));
      b.fouten.filter(function (f) { return f.code !== 'gerecht'; }).slice(0, 4).forEach(function (f) {
        uit.push(el('div', { class: 'melding fout-melding', 'data-fout': f.code }, el('p', null, f.tekst), knop('Bekijk', '', function () { FE.schermen.maaltijd.open(app, f.id); }, { 'aria-label': 'Bekijk ' + W.naamVan(f.id) })));
      });
      return uit;
    }

    // ---------- Een nieuwe week ----------

    const SNEL = [['week', 'Hele week', W.DAGEN, W.SOORTEN], ['werk', 'Werkdagen', W.DAGEN.slice(0, 5), W.SOORTEN], ['avond', 'Alleen avondeten', W.DAGEN, ['diner']]];
    function leeg(b) {
      const vorige = weekmenu.lees(b.stand, datum.verschuif(b.week, -7));
      const begin = function (dagen, soorten) {
        let p = weekmenu.nieuw(b.stand, b.week);
        dagen.forEach(function (d) { soorten.forEach(function (s) { const id = d + '-' + s; if (W.datumVan(b.week, id) >= b.vandaag) p = W.zet(p, id, Object.assign({ wat: 'maken' }, s === 'lunch' ? weekmenu.lunchplek(b.ctx.profiel) : null)); }); });
        return p;
      };
      return el('section', { class: 'nieuwe-week' }, el('h2', null, 'Welke maaltijden eet je deze week thuis?'),
        el('p', null, app.demoOpen ? 'Kies een begin. Daarna zoeken we gerechten die bij je passen. Je kunt alles nog veranderen.' : 'Kies een begin. Daarna zoeken we met de prijzen van nu de gerechten die voordelig zijn en bij je passen. Je kunt alles nog veranderen.'),
        el('div', { class: 'knoppen' }, SNEL.map(function (s) { return knop(s[1], s[0] === 'werk' ? 'hoofd' : '', async function () { const p = begin(s[2], s[3]); if (!Object.keys(p.momenten).length) { toast('Deze dagen zijn al voorbij. Kies de volgende week.'); return; } if (await v.bewaar(p, { tekst: null })) v.optimaliseer(); }); }),
          knop('Zelf kiezen', '', function () { FE.schermen.weekinstellen.open(app); })),
        vorige ? el('p', null, knop('Neem vorige week over', 'tekst', function () { v.bewaar(Object.assign({}, vorige, { week: b.week }), { standen: weekmenu.standen(b.stand, vorige.week), tekst: 'Vorige week overgenomen' }); })) : null,
        el('p', { class: 'klein' }, 'We gaan uit van ' + telwoord(b.ctx.profiel.eters, 'persoon', 'personen') + (b.ctx.profiel.keuken.ingesteld ? '' : ' en een gewone keuken met oven en vier pitten') + '. ', knop('Pas je smaak & keuken aan', 'tekst', function () { FE.schermen.profiel.open(app); })));
    }

    // ---------- Bon ----------

    function toonBon(b) {
      const a = v.actief && v.actief.plan && kijk === 'voorstel' ? v.actief : null;
      const u = a ? a.uitkomst : b.uitkomst;
      const c = a ? a.cijfers : b.cijfers;
      const budget = b.ctx.weekbudget;
      const betaald = b.ctx.betaald;
      const delen = [];
      const staat = [];
      if (v.actief && v.actief.plan && v.actief.wissels.length) {
        delen.push(el('div', { class: 'bon-wissel', role: 'group', 'aria-label': 'Welk menu wil je op de bon zien?' }, [['nu', 'Nu', b.cijfers], ['voorstel', 'Voorstel', v.actief.cijfers]].map(function (x) {
          return el('button', { type: 'button', 'aria-pressed': String(kijk === x[0]), 'data-focus': 'k-' + x[0], onclick: function () { kijk = x[0]; toon(); } }, el('span', null, x[1]), el('strong', null, x[2].volledig ? geld.alsEuro(x[2].cent) : '–'));
        })));
      }
      if (c && c.volledig && budget != null && u.behoefte.length) {
        const over = budget - betaald - c.cent;
        staat.push(el('p', { class: 'budgetregel' + (over < 0 ? ' te-veel' : ''), id: 'budgetregel' }, betaald ? 'Samen met de ' + geld.alsEuro(betaald) + ' die je al betaalde: ' : '', over < 0 ? geld.alsEuro(-over) + ' boven je budget van ' + geld.alsEuro(budget) + '.' : geld.alsEuro(over) + ' minder dan je budget van ' + geld.alsEuro(budget) + '.'));
      } else if (c && !c.volledig && u.behoefte.length) staat.push(el('p', { class: 'budgetregel te-veel', id: 'budgetregel' }, 'Nog geen totaal, want niet elke prijs is bekend.'));
      budgetstand.replaceChildren.apply(budgetstand, staat);
      const kortTotaal = vlakken.querySelector('#vlak-totaal');
      kortTotaal.textContent = c && u.behoefte.length ? (c.volledig ? geld.alsEuro(c.cent) : 'niet compleet') : '';
      boven.replaceChildren.apply(boven, delen);
      bon.toon(u, u.behoefte.length || u.problemen.length ? null : b.plan ? (u.manden.vrij && !W.telling(b.plan).eetmomenten ? 'Je hebt niets gepland. Dan hoef je ook niets te kopen: € 0,00.' : !W.telling(b.plan).zonderGerecht ? 'Voor deze week hoef je niets meer te kopen.' : 'Kies gerechten. Dan zie je hier wat je moet kopen en wat het kost.') : 'Plan eerst je week. Dan zie je hier wat je moet kopen en wat het kost.', ruim.matches ? budgetstand : null, b.week);
      if (!ruim.matches && budgetstand.parentElement !== budgetvak) budgetFout.before(budgetstand);
      onder.replaceChildren.apply(onder, b.plan && u.behoefte.length && !v.actief ? [
        knop('Je voorraad en je plan', 'tekst', function () { FE.schermen.overzicht.plan(app); }, { 'data-focus': 'voorraad-plan' }),
        knop('Waar gaat het geld heen?', 'tekst', function () { FE.schermen.cijfers.kosten(app); }, { 'data-focus': 'kosten' }),
        knop('Waarom deze week?', 'tekst', function () { FE.schermen.cijfers.waarom(app); }, { 'data-focus': 'waarom' })] : []);
    }

    function toonKnoppen(b) {
      const kan = v.tePlannen(b);
      knoppen.replaceChildren.apply(knoppen, [
        kan && !v.actief ? knop(v.bezig ? 'Zoeken…' : 'Optimaliseer mijn week', 'hoofd', function () { kijk = 'voorstel'; v.optimaliseer(); }, { 'data-focus': 'optimaliseer', disabled: v.bezig }) : null,
        !v.actief ? FE.schermen.goedkoop.startknop(app) : null,
        v.kanTerug() && !v.actief ? knop('Ongedaan maken', 'tekst', v.ongedaan, { 'data-focus': 'ongedaan' }) : null
      ].filter(Boolean));
      knoppen.hidden = !knoppen.children.length;
      const a = v.actief && v.actief.plan && kijk === 'voorstel' ? v.actief : null;
      samen.textContent = b.plan ? dagweergave.samenvatting(a ? a.plan : b.plan, a ? a.cijfers : b.cijfers) : 'Nog geen weekmenu';
      weergave.hidden = !b.plan;
      weergave.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.weergave === app.weergave)); });
      prioknop.replaceChildren(el('strong', null, 'Mijn prioriteiten'), el('span', null, wensen.samenvatting(v.concept || b.standen)));
      meer.hidden = !b.plan; // zonder menu is er nog niets te kiezen
      keuzes.replaceChildren.apply(keuzes, [
        b.plan ? keuzeregel('Week instellen', 'Welke maaltijden eet je thuis, en met hoeveel mensen?', function () { FE.schermen.weekinstellen.open(app); }, 'instellen') : null,
        b.plan ? keuzeregel('Wat kan ik vanavond al maken?', 'Met wat je al in huis hebt', function () { FE.schermen.vanavond.open(app); }, 'vanavond') : null,
        kan && !v.actief ? keuzeregel('Mijn plannen zijn veranderd', 'Later thuis, meer eters of toch geen zin', function () { FE.schermen.veranderd.open(app); }, 'veranderd') : null,
        kan ? keuzeregel('Vergelijk budgetten', 'Wat krijg je voor meer of minder geld?', function () { FE.schermen.budgetten.open(app); }, 'budgetten') : null,
        kan && (!v.actief || v.actief.soort !== 'goedkoopste') ? keuzeregel('Toon goedkoopste gevonden week', 'Los van je andere wensen', function () { kijk = 'voorstel'; v.goedkoopste(); }, 'goedkoopste') : null
      ].filter(Boolean));
    }

    // ---------- Alles samen ----------

    function toon() {
      if (houder.children.length !== alles.length) houder.replaceChildren.apply(houder, alles);
      schik();
      const terug = FE.schermen.dom.onthoudFocus();
      const b = v.basis();
      if (!v.actief) kijk = 'voorstel';
      v.kijk = kijk;
      houder.dataset.weergave = app.weergave;
      titel.textContent = 'Week ' + datum.weeknummer(b.week).week;
      periode.textContent = datum.periode(b.week);
      toonBudget(b);
      toonVoorstel(b);
      toonKnoppen(b);
      toonRaster(b);
      toonBon(b);
      toonPaneel(b);
      // De koelkast staat alleen in beeld als er plek voor is. Op de telefoon heeft hij zijn eigen scherm.
      if (naast.matches && !paneel && (ruim.matches || vlak === 'kast')) app.koelkast.toon(vakKast, {}); else app.koelkast.ververs();
      app.samenhang.merk();
      terug(document);
    }

    return {
      toon: toon, verberg: function () { sluitPaneel(); houder.replaceChildren(); if (weekkop.parentElement === document.getElementById('kop-week')) weekkop.remove(); },
      vergeet: function () { v.stop(); v.terugweg = null; dag = null; budgetGetoond = veld.value; budgetFout.textContent = ''; },
      paneelOpen: function () { return paneel; }, toonBon: function () { if (!ruim.matches) { vlak = 'bon'; toon(); } }, toonVoorstelvak: toonVoorstelvak, kiesDag: function (d) { dag = d; }
    };
  }

  FE.schermen.weekmenu = { maak, bijwerktekst };
})(FE);
