/* Het scherm "Weekmenu": budget en prioriteiten boven, de week als raster, de kassabon ernaast. Rekent zelf niets uit. */
(function (FE) {
  'use strict';

  const { geld, datum, samenvoegen, soorten } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { uitklap, keuzeregel } = FE.schermen.velden;
  const { week: W, wensen, uitleg, meten } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const plaatjes = FE.schermen.plaatjes;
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
    const v = app.voorstel = FE.schermen.voorstel.maak(app, function () { if (app.scherm === 'menu') toon(); });
    const bon = FE.schermen.kassabon.maak('menu-bon', true, function () { return FE.schermen.prijszoeker.startknop(app, '', 'bon-prijzen'); });
    const paneel = FE.schermen.prioriteiten.maak(app, v);
    let filter = 'alles';
    let kijk = 'voorstel'; // of 'nu': wat laat het raster zien zolang er een voorstel is
    let sleep = null;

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
    const prioriteitenKnop = el('button', { type: 'button', class: 'keuzeregel prioriteiten-knop', 'aria-expanded': 'false', 'aria-controls': 'prioriteiten', onclick: function () { paneel.wissel(); } });
    const knoppen = el('div', { class: 'planner-knoppen' });
    // Alles wat je niet elke keer nodig hebt, zit achter één regel.
    const keuzes = el('div', { class: 'keuzes' });
    const schuif = el('div', { class: 'keuze-budget' }, el('label', { for: 'menu-budget-regelaar' }, 'Schuif je weekbudget'), regelaar);
    const meer = uitklap('meer-keuzes', 'Meer keuzes', null, [schuif, prioriteitenKnop, keuzes], { klasse: 'meer-keuzes' });
    const vakVoorstel = el('div', { class: 'vak-voorstel' });
    const vakRaster = el('div', { class: 'vak-raster' });
    const boven = el('div', { class: 'bon-boven' });
    const onder = el('div', { class: 'bon-onder' });

    const alles = [
      el('div', { class: 'planner-kop' },
        el('div', { class: 'planner-titel' }, titel, periode, el('div', { class: 'weekkiezer', role: 'group', 'aria-label': 'Week kiezen' },
          knop('‹', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, -7)); }, { 'aria-label': 'Vorige week' }),
          knop('›', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, 7)); }, { 'aria-label': 'Volgende week' }))),
        el('form', { class: 'planner-budget', novalidate: true, onsubmit: function (e) { e.preventDefault(); veld.blur(); } },
          el('label', { for: 'menu-budget' }, 'Weekbudget'), el('span', { class: 'budget-veld' }, el('span', { 'aria-hidden': 'true' }, '€'), veld), kiesBudget, budgetstand, budgetFout)),
      el('div', { class: 'planner-midden' }, knoppen, meer, paneel.el, vakVoorstel, vakRaster),
      el('section', { class: 'vak-bon', 'aria-label': 'Kassabon' }, boven, bon.delen, onder)
    ];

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
      if (!a) { vakVoorstel.replaceChildren(); vakVoorstel.hidden = !v.bezig || paneel.open; if (v.bezig && !paneel.open) vakVoorstel.replaceChildren(el('p', { class: 'zoekt', role: 'status' }, 'We rekenen verschillende weekmenu’s door…')); return; }
      vakVoorstel.hidden = false;
      const terug = function (tekst) { return knop(tekst || 'Terug', '', function () { if (paneel.open) paneel.sluit(); else v.terug(); }, { 'data-focus': 'voorstel-terug' }); };
      if (a.status === 'geen') {
        vakVoorstel.replaceChildren(el('section', { class: 'voorstel klem', 'aria-label': 'Voorstel' }, el('h2', null, 'Geen passend menu gevonden'),
          a.leeg.map(function (x) { return leegUitleg(x); }), a.klem.map(function (x) { return el('p', null, x.tekst); }),
          !a.leeg.length && !a.klem.length ? el('p', null, 'Geen combinatie voldoet aan al je eisen tegelijk. Versoepel een eis in je eetprofiel of maak een vast gerecht los.') : null,
          el('div', { class: 'knoppen' }, knop('Bekijk mijn eetprofiel', 'hoofd', function () { FE.schermen.profiel.open(app); }), terug())));
        return;
      }
      const wasLeeg = !b.plan || !W.lijst(b.plan).some(function (m) { return m.recept; }); // stond er nog niets, dan valt er niets te vergelijken
      const anders = wasLeeg ? [] : uitleg.verschillen(a.cijfers, b.cijfers);
      const koppen = { goedkoopste: 'Goedkoopste gevonden week', vullen: 'Voorstel voor de lege plekken', budget: 'Voorstel bij een ander budget' };
      const standenAnders = v.concept && !wensen.gelijk(v.concept, b.standen);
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
      if (!a.wissels.length) delen.push(el('p', null, a.soort === 'goedkoopste' ? 'Je hebt de goedkoopste gevonden week al.' : 'Je huidige menu blijft ook met deze prioriteiten het beste dat we vonden.'));
      else delen.push(wasLeeg ? null : lijstje(anders, 'verschillen'), wisselLijst(a, b, wasLeeg));
      if (v.bezig) delen.push(el('p', { class: 'klein', role: 'status' }, 'We zoeken nog verder…'));
      const geldig = a.wissels.length;
      delen.push(el('div', { class: 'knoppen' },
        geldig ? knop('Toepassen', zoeken ? '' : 'hoofd', function () { paneel.klap(); v.toepassen(); }, { 'data-focus': 'voorstel-toepassen' })
          : standenAnders ? knop('Bewaar deze prioriteiten', 'hoofd', function () { paneel.klap(); v.bewaarStanden(); }, { 'data-focus': 'voorstel-toepassen' }) : null,
        a.soort === 'vullen' ? knop('Optimaliseer de hele week', '', v.optimaliseer, { 'data-focus': 'hele-week' }) : null,
        terug(), geldig ? knop(kijk === 'nu' ? 'Laat het voorstel zien' : 'Laat mijn huidige menu zien', 'tekst', function () { kijk = kijk === 'nu' ? 'voorstel' : 'nu'; toon(); }, { 'data-focus': 'voorstel-kijk' }) : null));
      vakVoorstel.replaceChildren(el('section', { class: 'voorstel', 'aria-label': 'Voorstel' }, delen.flat(3).filter(Boolean)));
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
      return uit.length ? uit.concat(el('div', null, knop('Vaker of minder vaak', 'tekst', function () { app.kiesScherm('smaak'); }, { 'data-focus': 'comfort-aanpassen' }))) : null;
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
      return el('details', { class: 'wissels', open: wisselsOpen, ontoggle: function (e) { wisselsOpen = e.target.open; } }, el('summary', { 'data-focus': 'wissels' }, nieuw ? 'Bekijk ' + telwoord(a.wissels.length, 'gekozen maaltijd', 'gekozen maaltijden') : telwoord(a.wissels.length, 'maaltijd wisselt', 'maaltijden wisselen')),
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
      return [c.b.tijd.actief == null ? null : c.b.tijd.actief + ' min werk', eten].filter(Boolean).join(', ');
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
        ondragover: function (e) { if (mag(m)) { e.preventDefault(); e.currentTarget.classList.add('doel'); } },
        ondragleave: function (e) { e.currentTarget.classList.remove('doel'); },
        ondrop: function (e) { if (!mag(m)) return; e.preventDefault(); const van = sleep; sleep = null; verplaats(van, m.id); }
      }, plaatjes.gerecht(beeld), el('span', { class: 'maal-tekst' }, el('span', { class: 'maal-soort' }, soort), el('span', { class: 'maal-naam' + (graag.length ? ' graag' : ''), title: graag.length ? 'Van je lijstje: ' + graag.join(', ').toLowerCase() : null }, naam), el('span', { class: 'maal-info' }, info(m, cijfers)),
        anders ? el('span', { class: 'maal-was' }, 'was ' + anders.van.charAt(0).toLowerCase() + anders.van.slice(1)) : null,
        merk.length ? el('span', { class: 'maal-merken' }, merk.map(function (t) { return el('span', { class: t === klaar ? 'merk-klaar' : null }, t); })) : null));
      return x;
    }
    function mag(m) { return !!sleep && sleep !== m.id && W.soortVan(sleep) === m.soort && m.datum >= v.basis().vandaag && !m.klaar; }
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
      vakRaster.replaceChildren.apply(vakRaster, [
        gepland.length > 1 ? el('div', { class: 'raster-kop' }, kiezer) : null,
        meldingen(b, a, t),
        el('div', { class: 'raster', 'data-kolommen': String(Math.max(1, zichtbaar.length)) }, W.DAGEN.map(function (d, i) {
          const dag = datum.verschuif(plan.week, i);
          const cellen = alle.filter(function (m) { return W.dagVan(m.id) === i && zichtbaar.indexOf(m.soort) !== -1; });
          const niets = alle.filter(function (m) { return W.dagVan(m.id) === i; }).every(function (m) { return m.wat === 'over'; });
          return el('section', { class: 'dag' + (dag < b.vandaag ? ' geweest' : '') + (dag === b.vandaag ? ' vandaag' : '') + (niets ? ' vrij' : ''), 'data-dag': d, 'aria-label': datum.lang(dag) }, FE.schermen.eten.blaadje(dag),
            niets ? knop('Maaltijd plannen', 'tekst vrije-dag', function () { FE.schermen.weekinstellen.open(app); }, { 'data-focus': 'd-' + d, 'aria-label': datum.dagnaam(dag) + ', maaltijd plannen' })
              : cellen.map(function (m) { return cel(m, plan, cijfers, b, a ? a.wissels.find(function (w) { return w.id === m.id; }) : null, fouten); }),
            (taken[dag] || []).length ? el('ul', { class: 'dagtaken' }, taken[dag].map(function (x) { return el('li', { 'data-taak': x.code }, x.tekst); })) : null);
        })),
        el('p', { class: 'telling', id: 'telling' }, telwoord(t.eetmomenten, 'eetmoment', 'eetmomenten') + ', ' + telwoord(t.porties, 'portie', 'porties') + ', ' + t.koken + ' keer koken' + (cijfers.actief ? ', ' + cijfers.actief + ' minuten werk' : '') + '.'),
        uitklap('afwisseling', 'Hoeveel afwisseling?', null, el('ul', { class: 'afwisseling' }, uitleg.afwisseling(cijfers).map(function (x) { return el('li', null, x.tekst); })))
      ].flat().filter(Boolean));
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
        el('p', { class: 'klein' }, 'We gaan uit van ' + telwoord(b.ctx.profiel.eters, 'persoon', 'personen') + (b.ctx.profiel.keuken.ingesteld ? '' : ' en een gewone keuken met oven en vier pitten') + '. ', knop('Pas je eetprofiel aan', 'tekst', function () { FE.schermen.profiel.open(app); })));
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
      boven.replaceChildren.apply(boven, delen);
      bon.toon(u, u.behoefte.length || u.problemen.length ? null : b.plan ? (u.manden.vrij && !W.telling(b.plan).eetmomenten ? 'Je hebt niets gepland. Dan hoef je ook niets te kopen: € 0,00.' : !W.telling(b.plan).zonderGerecht ? 'Voor deze week hoef je niets meer te kopen.' : 'Kies gerechten. Dan zie je hier wat je moet kopen en wat het kost.') : 'Plan eerst je week. Dan zie je hier wat je moet kopen en wat het kost.');
      onder.replaceChildren.apply(onder, b.plan && u.behoefte.length && !v.actief ? [
        knop('Je voorraad en je plan', 'tekst', function () { FE.schermen.overzicht.plan(app); }, { 'data-focus': 'voorraad-plan' }),
        knop('Waar gaat het geld heen?', 'tekst', function () { FE.schermen.cijfers.kosten(app); }, { 'data-focus': 'kosten' }),
        knop('Waarom deze week?', 'tekst', function () { FE.schermen.cijfers.waarom(app); }, { 'data-focus': 'waarom' })] : []);
    }

    function tePlannen(b) { return !!b.plan && W.lijst(b.plan).some(function (m) { return m.wat === 'maken' && !m.klaar && m.datum >= b.vandaag; }); }

    function toonKnoppen(b) {
      const kan = tePlannen(b);
      knoppen.replaceChildren.apply(knoppen, [
        kan && !v.actief ? knop(v.bezig && !paneel.open ? 'Zoeken…' : 'Optimaliseer mijn week', 'hoofd', function () { kijk = 'voorstel'; v.optimaliseer(); }, { 'data-focus': 'optimaliseer', disabled: v.bezig && !paneel.open }) : null,
        !v.actief ? FE.schermen.goedkoop.startknop(app) : null,
        v.kanTerug() && !v.actief ? knop('Ongedaan maken', 'tekst', v.ongedaan, { 'data-focus': 'ongedaan' }) : null
      ].filter(Boolean));
      knoppen.hidden = !knoppen.children.length;
      meer.hidden = !b.plan; // zonder menu is er nog niets te kiezen
      keuzes.replaceChildren.apply(keuzes, [
        b.plan ? keuzeregel('Week instellen', 'Welke maaltijden eet je thuis, en met hoeveel mensen?', function () { FE.schermen.weekinstellen.open(app); }, 'instellen') : null,
        b.plan ? keuzeregel('Wat kan ik vanavond al maken?', 'Met wat je al in huis hebt', function () { FE.schermen.vanavond.open(app); }, 'vanavond') : null,
        kan && !v.actief ? keuzeregel('Mijn plannen zijn veranderd', 'Later thuis, meer eters of toch geen zin', function () { FE.schermen.veranderd.open(app); }, 'veranderd') : null,
        kan ? keuzeregel('Vergelijk budgetten', 'Wat krijg je voor meer of minder geld?', function () { FE.schermen.budgetten.open(app); }, 'budgetten') : null,
        kan && (!v.actief || v.actief.soort !== 'goedkoopste') ? keuzeregel('Toon goedkoopste gevonden week', 'Los van je andere wensen', function () { kijk = 'voorstel'; if (paneel.open) paneel.klap(); v.concept = null; v.goedkoopste(); }, 'goedkoopste') : null
      ].filter(Boolean));
    }

    // ---------- Alles samen ----------

    function toon() {
      if (houder.children.length !== alles.length) houder.replaceChildren.apply(houder, alles);
      const terug = FE.schermen.dom.onthoudFocus();
      const b = v.basis();
      if (!v.actief) kijk = 'voorstel';
      titel.textContent = 'Week ' + datum.weeknummer(b.week).week;
      periode.textContent = datum.periode(b.week);
      toonBudget(b);
      prioriteitenKnop.replaceChildren(el('strong', null, 'Mijn prioriteiten'), el('span', null, wensen.samenvatting(v.concept || b.standen)));
      prioriteitenKnop.setAttribute('aria-expanded', String(paneel.open));
      paneel.toon(b);
      toonVoorstel(b);
      toonKnoppen(b);
      toonRaster(b);
      toonBon(b);
      terug(houder);
    }

    return { toon: toon, verberg: function () { houder.replaceChildren(); }, vergeet: function () { paneel.klap(); v.stop(); v.terugweg = null; budgetGetoond = veld.value; budgetFout.textContent = ''; } };
  }

  FE.schermen.weekmenu = { maak, bijwerktekst };
})(FE);
