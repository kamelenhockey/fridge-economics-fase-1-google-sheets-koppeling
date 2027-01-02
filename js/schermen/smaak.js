/*
  Het tabblad "Prioriteiten": alles wat jij belangrijk vindt op één plek. De zeven regelaars, hoe vaak je comfortfood en vlees wilt,
  je lijstje met wat je lekker vindt en wat je liever niet eet. Alles is meteen bewaard. Je weekmenu verandert pas als jij dat wilt:
  onderin zie je wat het met je week doet.
*/
(function (FE) {
  'use strict';

  const { geld, ids } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, uitklap, keuzeregel } = FE.schermen.velden;
  const { wensen, kansen } = FE.plan;
  const { weekmenu, keuken, lekker } = FE.gegevens;
  const COMFORT = { soort: 'gerecht', waarde: 'comfort', naam: FE.plan.wensen.GERECHTEN.comfort };
  const plaatje = FE.schermen.plaatjes.gerecht;
  const BIJ = { diner: 'Avondeten', lunch: 'Lunch', ontbijt: 'Ontbijt' };
  const TIPS = ['Kip', 'Pasta', 'Pizza', 'Zalm', 'Curry', 'Soep'];

  function maak(app) {
    const houder = document.getElementById('scherm-smaak');
    const veld = el('input', { type: 'search', id: 'lekker-zoek', 'data-focus': 'lekker-zoek', placeholder: 'Bijvoorbeeld zalm of lasagne', autocomplete: 'off', enterkeyhint: 'done', oninput: function () { toonGevonden(); } });
    const vakGevonden = el('div', { class: 'gevonden' });
    const vakLijst = el('div');
    const vakNiet = el('section', { class: 'smaak-niet' });
    const vakSnel = el('div', { class: 'snelkeuzes' });
    const vakComfort = el('div', { class: 'comfort' });
    const vakVlees = el('div', { class: 'vlees' });
    const vakOver = el('div', { class: 'over-mij' });
    const kolom = el('div', { class: 'smaak-kolom' });
    // De regelaars bestaan één keer. Naast je weekmenu gaan ze open in een paneel, daarna komen ze hier weer terug.
    const prio = app.prio = FE.schermen.prioriteiten.maak(app, function () { if (app.scherm === 'menu') app.toon(); else toonPrioriteiten(); });
    kolom.append(prio.el);
    prio.klaar = function () { kolom.append(prio.el); prio.vergeet(); };
    const telt = [0, 1].map(function () { return el('p', { class: 'let', 'data-telt': 'niet', hidden: true }, 'Dit telt nu niet mee, want Lekker eten staat op 0.'); });
    const vakVaak = el('section', { class: 'smaak-vaak', 'aria-labelledby': 'vaak-titel' }, el('h2', { id: 'vaak-titel' }, 'Hoe vaak?'), telt[0], vakComfort, vakVlees);
    const vakLekker = el('section', { class: 'smaak-lekker', 'aria-labelledby': 'lekker-kop' }, el('h2', { id: 'lekker-kop' }, 'Wat vind ik lekker?'),
      telt[1], el('p', null, 'Je weekmenu geeft dit voorrang, ook als het iets duurder is.'),
      el('form', { class: 'smaak-zoek', role: 'search', novalidate: true, onsubmit: function (e) { e.preventDefault(); veld.blur(); } }, el('label', { for: 'lekker-zoek' }, 'Zoek een ingrediënt, gerecht of keuken'), veld, vakGevonden),
      el('div', { class: 'briefje lekker-lijst' }, vakLijst), vakSnel);
    const springen = el('nav', { class: 'springen', 'aria-label': 'Ga naar' });
    const balk = el('div', { class: 'gevolg', hidden: true });
    const live = el('p', { class: 'live', role: 'status' });
    const balkKnop = el('div');
    balk.append(live, balkKnop);
    const PLEKKEN = { vaak: ['Hoe vaak', vakVaak], lekker: ['Lekker', vakLekker], niet: ['Liever niet', vakNiet] };
    const alles = [
      el('div', { class: 'smaak-kop' }, el('h1', null, 'Mijn prioriteiten'), el('p', null, 'Wat vind jij belangrijk, en wat eet je graag? Je weekmenu houdt er rekening mee.'), springen),
      kolom, el('div', { class: 'smaak-kolom' }, vakVaak, vakLekker, vakNiet, vakOver), balk
    ];
    let gemeten = null; // de prijzen horen bij één stand van zaken
    let open = false;
    let begin = null;   // zo stond alles bij het menu dat je nu hebt
    let spring = null;  // hier wil je naartoe zodra het tabblad er staat

    async function zet(x, oordeel) {
      return app.wijzig(function (blad) { const l = weekmenu.zetSmaak(blad.stand, x.soort, x.waarde, x.naam, oordeel); return l.length ? blad.voerUit(l) : null; });
    }
    function oordeelVan(x) { return weekmenu.profiel(app.blad().stand).voorkeur[x.soort][x.waarde] || 'prima'; }
    async function erop(x, oordeel) {
      const was = oordeelVan(x);
      if (!(await zet(x, oordeel))) return;
      toast(x.naam + (oordeel === 'favoriet' ? ' staat op je lijstje' : ' eet je liever niet'), 'Ongedaan maken', function () { zet(x, was); });
    }
    async function eraf(x) {
      if (await zet(x, 'prima')) toast(x.naam + ' is van je lijstje af', 'Zet terug', function () { zet(x, x.oordeel); });
    }

    // ---------- Zoeken ----------

    function toonGevonden() {
      const t = veld.value.trim();
      const stand = app.blad().stand;
      if (t.length < 2) { vakGevonden.replaceChildren(); return; }
      const l = lekker.zoek(t, keuken.ingredienten(stand), weekmenu.recepten(stand), 8);
      vakGevonden.replaceChildren(l.length ? el('ul', { 'aria-label': 'Gevonden' }, l.map(function (x) {
        const nu = oordeelVan(x);
        const kies = function (oordeel) { return async function () { if (nu === oordeel) await eraf(Object.assign({ oordeel: nu }, x)); else { await erop(x, oordeel); veld.value = ''; toonGevonden(); veld.focus({ preventScroll: true }); } }; };
        return el('li', { 'data-gevonden': x.waarde }, el('span', { class: 'ding-naam' }, el('strong', null, x.naam), el('small', null, x.wat)),
          knop('Lekker', nu === 'favoriet' ? 'hoofd' : '', kies('favoriet'), { 'aria-pressed': String(nu === 'favoriet'), 'aria-label': x.naam + ' vind ik lekker', 'data-focus': 'ja-' + x.waarde }),
          knop('Liever niet', nu === 'liever' || nu === 'nooit' ? 'hoofd' : 'stil', kies('liever'), { 'aria-pressed': String(nu === 'liever' || nu === 'nooit'), 'aria-label': x.naam + ' eet ik liever niet', 'data-focus': 'nee-' + x.waarde }));
      })) : el('p', { role: 'status' }, 'De app kent geen gerecht of ingrediënt met “' + t + '”. Probeer een ander woord.'));
    }

    // ---------- Je lijstjes ----------

    function naamVan(soort, id) {
      const stand = app.blad().stand;
      if (soort === 'ingredient') { const i = keuken.ingredienten(stand).find(function (x) { return x.id === id; }); return i ? i.naam : null; }
      const r = weekmenu.recepten(stand).find(function (x) { return x.id === id; }) || FE.gegevens.gerechten.lees(id);
      return r ? r.naam : null;
    }
    /** Wat kost dit nu? Alleen met de echte prijzen van deze week, nooit in het voorbeeld. */
    function kost(x) {
      const lev = app.levering();
      if (app.demoOpen || !lev || !lev.live || x.soort === 'smaak') return null;
      const b = app.voorstel.basis();
      if (!gemeten || gemeten.ctx !== b.ctx) gemeten = { ctx: b.ctx, prijzen: kansen.prijzen(b.ctx), per: new Map() };
      const sleutel = x.soort + '|' + x.waarde;
      if (!gemeten.per.has(sleutel)) gemeten.per.set(sleutel, kansen.vanaf(b.ctx, { soort: x.soort, id: x.waarde }, gemeten.prijzen));
      return { uit: gemeten.per.get(sleutel) };
    }
    function weg(x) { return knop('×', 'rond weg', function () { eraf(x); }, { 'aria-label': x.naam + ' van je lijstje halen', 'data-focus': 'weg-' + x.waarde }); }

    function toonLijst(voorkeur) {
      const l = lekker.lijst(voorkeur, naamVan, ['favoriet']);
      vakLijst.replaceChildren(el('div', { class: 'briefje-kop' }, el('h3', null, 'Mijn lijstje'), l.length ? el('p', null, l.length + (l.length === 1 ? ' ding' : ' dingen')) : null),
        l.length ? el('ul', { class: 'dingen' }, l.map(function (x) {
          const k = kost(x);
          return el('li', { 'data-lekker': x.waarde }, el('span', { class: 'ding-naam' }, el('strong', null, x.naam),
            k && k.uit ? knop(BIJ[k.uit.soort] + ' vanaf ' + geld.alsEuro(k.uit.cent) + ' per persoon', 'tekst klein', function () { FE.schermen.goedkoop.open(app, { ding: x, soort: k.uit.soort }); }, { 'data-focus': 'prijs-' + x.waarde, 'aria-label': 'Gerechten met ' + x.naam + ' bekijken, ' + BIJ[k.uit.soort].toLowerCase() + ' vanaf ' + geld.alsEuro(k.uit.cent) + ' per persoon' })
              : el('small', null, k ? 'Nu geen gerecht dat bij je past' : lekker.WAT[x.soort])), weg(x));
        })) : el('div', { class: 'lekker-leeg' }, el('p', null, 'Je lijstje is nog leeg. Zoek hierboven iets op, of begin hiermee:'), el('div', { class: 'knoppen' }, TIPS.map(function (t) {
          return knop(t, '', function () { const x = lekker.zoek(t, keuken.ingredienten(app.blad().stand), [], 1)[0]; if (x) erop(x, 'favoriet'); }, { 'data-focus': 'tip-' + t, 'aria-label': t + ' vind ik lekker' });
        }))));
    }
    function toonNiet(voorkeur) {
      const l = lekker.lijst(voorkeur, naamVan, ['liever', 'nooit']);
      vakNiet.replaceChildren.apply(vakNiet, [el('h2', null, 'Dit eet ik liever niet'),
        l.length ? el('ul', { class: 'dingen' }, l.map(function (x) {
          return el('li', { 'data-niet': x.waarde }, el('span', { class: 'ding-naam' }, el('strong', null, x.naam),
            x.soort === 'smaak' ? el('small', null, 'Liever niet') : keuzerij('Hoe erg is ' + x.naam + '?', [['liever', 'Liever niet'], ['nooit', 'Nooit']], x.oordeel, function (o) { zet(x, o); }, 'erg-' + x.waarde)), weg(x));
        })) : el('p', { class: 'klein' }, 'Nog niets. Zoek iets op en tik op Liever niet. Eet je het nooit, dan kun je dat hier daarna aangeven.'),
        knop('Dieet en wat ik nooit gebruik', 'tekst', function () { FE.schermen.profiel.open(app, 'dieet'); }, { 'data-focus': 'naar-dieet' })]);
    }

    // ---------- Comfortfood ----------

    /** Hoeveel avonden per week? Stond comfortfood bij "liever niet", dan halen we dat meteen weg. Anders spreekt de ene keuze de andere tegen. */
    function toonComfort(p) {
      const nee = p.voorkeur.gerecht.comfort === 'liever' || p.voorkeur.gerecht.comfort === 'nooit';
      const nu = nee ? 0 : p.comfort;
      vakComfort.replaceChildren(el('h3', null, 'Comfortfood'), el('p', null, 'Mac and cheese, patatje oorlog, pizza of pannenkoeken. Hoeveel avonden per week mag dat?'),
        keuzerij('Avonden comfortfood', [[0, 'Maakt niet uit']].concat([1, 2, 3, 4, 5].map(function (n) { return [n, String(n)]; })), nu, function (n) {
          app.wijzig(function (blad) { const l = weekmenu.zetProfiel(blad.stand, { comfort: n }).concat(nee && n ? weekmenu.zetSmaak(blad.stand, 'gerecht', 'comfort', wensen.GERECHTEN.comfort, 'prima') : []); return l.length ? blad.voerUit(l) : null; });
        }, 'comfort'),
        el('p', { class: 'klein' }, nee ? 'Je zette comfortfood bij “Dit eet ik liever niet”. Kies je hier een aantal, dan gaat het daar weg.' : nu ? 'Bij de lunch zit het er ongeveer half zo vaak in. Comfortfood kost vaak iets meer, maar je weekbudget blijft de grens.' : 'De app kiest dan vooral op prijs en gezondheid. Comfortfood komt zo weinig langs.'),
        knop('Bekijk comfortfood op prijs', 'tekst', function () { FE.schermen.goedkoop.open(app, { ding: COMFORT }); }, { 'data-focus': 'comfort-prijzen' }));
    }

    // ---------- Vlees en vis ----------

    /** Hoeveel avonden vlees of vis, en mogen er vleesvervangers in? Wie vegetarisch eet, krijgt deze vraag niet. */
    function toonVlees(p) {
      vakVlees.hidden = p.dieet !== 'alles';
      const zet = function (velden) { app.wijzig(function (blad) { const l = weekmenu.zetProfiel(blad.stand, velden); return l.length ? blad.voerUit(l) : null; }); };
      vakVlees.replaceChildren(el('h3', null, 'Vlees en vis'), el('p', null, 'Op hoeveel avonden per week wil je vlees of vis?'),
        keuzerij('Avonden met vlees of vis', [[0, 'Maakt niet uit']].concat([3, 4, 5, 6, 7].map(function (n) { return [n, String(n)]; })), p.vlees, function (n) { zet({ vlees: n }); }, 'vlees'),
        el('p', { class: 'klein' }, p.vlees === 7 ? 'Lukt dat niet binnen je budget of je tijd, dan zie je dat bij het voorstel.' : p.vlees ? 'De andere avonden kiest de app wat voordelig is, bijvoorbeeld pasta met tomatensaus of een soep met bonen.' : 'De app kiest dan op prijs. Dat is vaak iets met bonen, linzen of pasta.'),
        schakel('Vleesvervangers mogen ook', p.vervangers, function (aan) { zet({ vervangers: aan }); }, 'vervangers'),
        el('p', { class: 'klein' }, p.vervangers ? 'Vegaburgers, vegagehakt, tofu en tempeh doen nu mee als ze voordelig zijn.' : 'Vegaburgers, vegagehakt, tofu en tempeh laat de app nu weg. Zoek je er zelf op, dan vind je ze nog wel.'));
    }

    // ---------- Snel aantikken ----------

    const beelden = new Map();
    /** Een plaatje van een gerecht dat hierbij hoort. */
    function voorbeeld(soort, id) {
      if (!beelden.has(id)) {
        const G = FE.gegevens.gerechten;
        const past = function (r) { return soort === 'keuken' ? r.keuken === id : r.gerecht === id; };
        const vast = FE.gegevens.recepten.RECEPTEN.find(past);
        const s = vast ? null : G.SJABLONEN.find(past) || G.SJABLONEN.find(function (x) { return (x.ook || []).indexOf(id) !== -1; });
        const v = s ? G.vul(s, Object.keys(s.kies).reduce(function (k, plek) { k[plek] = s.kies[plek][0]; return k; }, {})) || G.vul(s, G.vullingen(s)[0]) : null;
        beelden.set(id, vast || v || null);
      }
      return beelden.get(id);
    }
    function tegels(soort, kaart, voorkeur) {
      return el('div', { class: 'smaaktegels' }, Object.keys(kaart).filter(function (id) { return id !== 'comfort'; }).map(function (id) { // daar is een eigen keuze voor
        const nu = voorkeur[soort][id] || 'prima';
        const x = { soort: soort, waarde: id, naam: kaart[id], oordeel: nu };
        return el('button', { type: 'button', class: 'smaaktegel ' + nu, 'aria-pressed': String(nu === 'favoriet'), 'data-focus': soort + '-' + id, onclick: function () { zet(x, nu === 'favoriet' ? 'prima' : 'favoriet'); } }, (function (r) { return plaatje(r ? r.beeld : { vorm: 'leeg' }, r); })(voorbeeld(soort, id)), el('strong', null, x.naam));
      }));
    }
    function toonSnel(p) {
      const v = p.voorkeur;
      const gekozen = function (soort, kaart) { return Object.keys(kaart).filter(function (id) { return v[soort][id] === 'favoriet'; }).map(function (id) { return kaart[id]; }).slice(0, 3).join(', '); };
      const pit = p.pit == null ? '' : wensen.PIT[p.pit];
      vakSnel.replaceChildren(el('h3', null, 'Snel aantikken'),
        uitklap('snel-gerecht', 'Soorten eten', gekozen('gerecht', wensen.GERECHTEN) || 'Pasta, soep, wraps…', tegels('gerecht', wensen.GERECHTEN, v)),
        uitklap('snel-keuken', 'Keukens', gekozen('keuken', wensen.KEUKENS) || 'Italiaans, Mexicaans, Indiaas…', tegels('keuken', wensen.KEUKENS, v)),
        uitklap('snel-smaak', 'Smaken en hoe pittig', [gekozen('smaak', wensen.SMAKEN), pit].filter(Boolean).join(', ') || 'Romig, fris, kruidig…', [
          el('div', { class: 'keuzerij', role: 'group', 'aria-label': 'Smaken' }, Object.keys(wensen.SMAKEN).map(function (id) { const aan = v.smaak[id] === 'favoriet'; return el('button', { type: 'button', 'aria-pressed': String(aan), 'data-focus': 'smaak-' + id, onclick: function () { zet({ soort: 'smaak', waarde: id, naam: wensen.SMAKEN[id] }, aan ? 'prima' : 'favoriet'); } }, wensen.SMAKEN[id]); })),
          el('h4', null, 'Hoe pittig?'), keuzerij('Pittigheid', [['', 'Maakt niet uit']].concat(wensen.PIT.map(function (t, i) { return [String(i), t]; })), p.pit == null ? '' : String(p.pit), function (x) { app.wijzig(function (blad) { const l = weekmenu.zetProfiel(blad.stand, { pit: x === '' ? null : Number(x) }); return l.length ? blad.voerUit(l) : null; }); }, 'pit')]));
    }

    // ---------- Wat doet het met je week? ----------

    function toonBalk(b) {
      const v = app.voorstel;
      const nu = ids.stabiel([b.ctx.profiel, v.concept || b.standen, b.standaard]);
      const waar = ids.stabiel([app.demoOpen, app.blad().wr, b.week, b.plan]); // een ander menu is een nieuw begin
      if (!begin || begin.waar !== waar) begin = { waar: waar, was: nu };
      const kijk = v.tePlannen(b) && (v.actief || v.bezig || v.concept);
      balk.hidden = !kijk && begin.was === nu;
      if (balk.hidden) return;
      const regels = kijk ? prio.gevolg(b) : [v.tePlannen(b) ? 'Je menu verandert pas als jij dat wilt.' : 'Bewaard. Je volgende weekmenu houdt er rekening mee.'];
      const tekst = regels.filter(Boolean).join('|');
      if (live.dataset.tekst !== tekst) { live.dataset.tekst = tekst; live.replaceChildren(el('strong', null, regels[0]), regels[1] ? el('span', null, regels[1]) : ''); }
      const naarMenu = function () { app.kiesScherm('menu'); };
      const naarVoorstel = function () { const vak = document.querySelector('.vak-voorstel'); if (vak && vak.getBoundingClientRect().top > innerHeight / 2) vak.scrollIntoView({ block: 'start' }); }; // staat Meer keuzes open, dan zou je het niet zien
      balkKnop.replaceChildren.apply(balkKnop, [
        !v.tePlannen(b) ? knop('Naar je weekmenu', '', naarMenu, { 'data-focus': 'balk-menu' })
          : !kijk ? knop('Maak een nieuw voorstel', 'hoofd', function () { naarMenu(); v.optimaliseer(); naarVoorstel(); }, { 'data-focus': 'balk-zoek' })
            : v.actief && (v.actief.status === 'geen' || v.actief.wissels.length) ? knop('Bekijk het voorstel', 'hoofd', function () { naarMenu(); naarVoorstel(); }, { 'data-focus': 'balk-voorstel' }) : null].filter(Boolean));
    }
    /** Alleen de regelaars en de balk. Tijdens het slepen hoeft de rest niet opnieuw. */
    function toonPrioriteiten() {
      if (!prio.el.isConnected) return;
      const terug = FE.schermen.dom.onthoudFocus();
      const b = app.voorstel.basis();
      prio.toon(b);
      const smaak = (app.voorstel.concept || b.standen).smaak;
      telt.forEach(function (x) { x.hidden = smaak > 0; });
      toonBalk(b);
      terug(houder);
    }

    function toon() {
      open = true;
      if (houder.children.length !== alles.length) houder.replaceChildren.apply(houder, alles);
      const terug = FE.schermen.dom.onthoudFocus();
      const p = weekmenu.profiel(app.blad().stand);
      vakVaak.hidden = app.demoOpen; // in het voorbeeld kiest de app uit een handvol vaste recepten
      springen.replaceChildren.apply(springen, Object.keys(PLEKKEN).filter(function (x) { return !PLEKKEN[x][1].hidden; }).map(function (x) { return knop(PLEKKEN[x][0], '', function () { ga(x); }, { 'data-focus': 'ga-' + x }); }));
      toonPrioriteiten();
      toonGevonden();
      toonLijst(p.voorkeur);
      toonComfort(p);
      toonVlees(p);
      toonSnel(p);
      toonNiet(p.voorkeur);
      vakOver.replaceChildren(keuzeregel('Mijn smaak & keuken', 'Aantal personen, dieet, kooktijd en keukenspullen', function () { FE.schermen.profiel.open(app); }, 'naar-profiel'),
        keuzeregel('Wat heb ik van jou geleerd?', 'Wat de app opmaakt uit je beoordelingen, en welke gerechten je nooit meer wilt', function () { FE.schermen.beoordeling.open(app); }, 'naar-geleerd'));
      terug(houder);
      if (spring) { const x = spring; spring = null; ga(x); }
    }
    function ga(x) { PLEKKEN[x][1].scrollIntoView({ block: 'start' }); }
    return {
      toon: toon, toonPrioriteiten: toonPrioriteiten, bewaarNu: prio.bewaarNu,
      springNaar: function (x) { spring = x; },
      weg: function () {
        if (!open) return;
        open = false;
        prio.vergeet();
        const v = app.voorstel;
        if (v.actief && !v.bezig && v.actief.soort === 'prioriteiten' && v.actief.status === 'gevonden' && !v.actief.wissels.length) { // hetzelfde menu, dat stond al in de balk: dit is vanaf nu het begin
          begin = null;
          v.standenVoor = null;
          v.terug();
        }
      }
    };
  }

  FE.schermen.smaak = { maak };
})(FE);
