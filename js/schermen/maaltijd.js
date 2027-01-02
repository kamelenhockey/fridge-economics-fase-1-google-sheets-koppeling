/* Het venster van één maaltijd: kiezen, wisselen, vastzetten, verplaatsen, restjes en uitzonderingen voor deze keer. */
(function (FE) {
  'use strict';

  const { geld, datum, soorten } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { stapper, keuzerij, schakel, lijst, getal, levend } = FE.schermen.velden;
  const { week: W, wensen, recept, geschikt, zoeken, planner, uitleg, kosten, kansen } = FE.plan;
  const { weekmenu, gerechten } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;
  const plaatje = FE.schermen.plaatjes.gerecht;
  const klein = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };
  const hoofd = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  const REDENEN = ['te veel werk', 'lust ik niet', 'te duur', 'te vaak gegeten'];
  const WAAR = [['maken', 'Zelf maken'], ['rest', 'Restje van…'], ['elders', 'Elders eten'], ['over', 'Overslaan']];

  function pakken(c) { return c.regels.reduce(function (n, r) { return n + r.aantal; }, 0); }

  /** Wat deed deze wijziging met de bon? Alleen echte verschillen. */
  function gevolg(nieuw, oud) {
    const uit = [];
    if (nieuw.volledig && oud.volledig) uit.push(nieuw.cent === oud.cent ? 'De bon blijft ' + geld.alsEuro(nieuw.cent) : 'De bon wordt ' + geld.alsEuro(nieuw.cent) + ', ' + geld.alsEuro(Math.abs(nieuw.cent - oud.cent)) + (nieuw.cent > oud.cent ? ' meer' : ' minder'));
    else if (!nieuw.volledig) uit.push('Van deze bon is nog niet elke prijs bekend');
    const p = pakken(nieuw) - pakken(oud);
    if (p) uit.push(Math.abs(p) + (Math.abs(p) === 1 ? ' verpakking ' : ' verpakkingen ') + (p > 0 ? 'erbij' : 'minder'));
    const t = nieuw.actief - oud.actief;
    if (t) uit.push(Math.abs(t) + ' minuten ' + (t > 0 ? 'meer' : 'minder') + ' werk');
    return uit.join('. ') + '.';
  }

  /** Waarom past dit gerecht bij je? Alleen dingen die echt in je gegevens staan. ruim: ook wat er al in huis is en hoeveel werk het is. */
  function redenen(b, r, ruim) {
    const uit = uitleg.smaakredenen(r, b.ctx).map(function (x) { return 'jouw smaak: ' + x; });
    const op = uitleg.opmaken(r, b.ctx);
    if (op) uit.push('gebruikt je ' + op + ', die snel op moet');
    const vd = recept.voeding(r, b.ctx.ingredienten);
    if (vd.peulvrucht) uit.push('met peulvruchten');
    if (vd.volkoren) uit.push('volkoren');
    if (!ruim) return uit;
    const in_ = r.ingredienten.filter(function (x) { return b.ctx.partijen.some(function (p) { return p.ingredientId === x.ingredientId && (p.basis || FE.reken.voorraad.aanwezig(p) > 0); }); }).length;
    if (in_) uit.push((in_ === r.ingredienten.length ? 'alle' : in_ + ' van de') + ' ' + r.ingredienten.length + ' ingrediënten liggen al in huis');
    const t = recept.tijd(r, 1);
    if (t.actief != null) uit.push(t.actief + ' minuten werk, klaar na ' + t.totaal);
    return uit;
  }

  /** begin: { zoek: naam van een ingrediënt } opent meteen de gerechten waar dat in zit. { deel } opent een ander deel. */
  function open(app, id, begin) {
    const v = app.voorstel;
    let deel = begin && begin.zoek ? 'alle' : (begin && begin.deel) || 'maaltijd';
    let gevolgTekst = '';
    let vraag = null;       // { tekst, ja, nee }: eerst een keuze, dan pas veranderen
    let zoekterm = begin && begin.zoek ? begin.zoek : '';
    if (!v.basis().plan) return;

    let stand = null;
    const w = levend(function () {
      const b = v.basis();
      stand = b.stand;
      if (!b.plan) return null;
      const m = W.lijst(b.plan).find(function (x) { return x.id === id; });
      const titel = hoofd(W.naamVan(id));
      const status = el('p', { class: 'gevolg', role: 'status' }, gevolgTekst);
      if (vraag) return { titel: titel, delen: vraagDelen() };
      const inhoud = { maaltijd: maaltijd, wissel: wisselen, alle: zelfKiezen, recept: receptblad }[deel](b, m);
      return { titel: titel, delen: [status, deel !== 'maaltijd' ? knop('Terug naar de maaltijd', 'tekst', function () { naar('maaltijd'); }, { 'data-focus': 'terug' }) : null, inhoud] };
    }, { klasse: 'breed' });
    // Draai je iets terug vanuit een melding of een ander venster, dan klopt dit venster meteen weer.
    const stop = app.blad().luister(function () { if (app.blad().stand !== stand && !vraag) w.teken(); });
    w.el.addEventListener('close', stop);

    function naar(d) { deel = d; w.teken(true); }
    /** Bewaart meteen, laat het gevolg zien en houdt het venster open. */
    async function pas(plan, o) {
      const oud = v.basis().cijfers;
      if (!(await v.bewaar(plan, Object.assign({ tekst: null }, o)))) return false;
      gevolgTekst = gevolg(v.basis().cijfers, oud);
      w.teken();
      return true;
    }
    function zet(velden) { return pas(W.zet(v.basis().plan, id, velden)); }

    // ---------- Eerst een vraag ----------

    function vraagDelen() {
      return [el('p', null, vraag.tekst), el('div', { class: 'knoppen' }, vraag.knoppen.map(function (k) { return knop(k[0], k[1], function () { const f = k[2]; vraag = null; if (f) f(); else w.teken(); }); }))];
    }
    /** Een gekoppeld restje loslaten: wil je die portie nog koken? */
    function losVan(m, verder) {
      const b = v.basis();
      const bron = m.wat === 'rest' && m.van ? W.moment(b.plan, m.van) : null;
      if (!bron || bron.wat !== 'maken') { verder(b.plan); return; }
      const n = m.eten;
      vraag = { tekst: hoofd(W.naamVan(m.van)) + ' kookt nu ' + n + (n === 1 ? ' portie' : ' porties') + ' extra voor deze maaltijd. Wil je die nog meekoken?', knoppen: [
        ['Nee, kook minder', 'hoofd', function () { verder(b.plan); }],
        ['Ja, houd ' + (n === 1 ? 'de portie' : 'de porties'), '', function () { verder(W.zet(b.plan, m.van, { extra: (bron.extra || 0) + n })); }], ['Annuleren', '', null]] };
      w.teken(true);
    }
    /** Iets in het menu overschrijven, met het echte verschil erbij. */
    function kiesWat(m, wat) {
      if (wat === 'rest') { deel = 'maaltijd'; losVan(m, function (p) { pas(W.zet(p, id, { wat: 'rest', van: null, vast: false, extra: 0, vooraf: false })); }); return; }
      losVan(m, function (p) {
        const n = W.zet(p, id, { wat: wat, van: null, vast: wat === 'maken' ? m.vast : false });
        if (wat !== 'maken' && m.resten.length) {
          vraag = { tekst: 'Van deze maaltijd eet je ook ' + m.resten.map(W.naamVan).join(' en ') + '. Die ' + (m.resten.length === 1 ? 'maaltijd heeft' : 'maaltijden hebben') + ' dan geen eten meer.', knoppen: [
            ['Toch wijzigen', 'hoofd', function () { pas(n); }], ['Annuleren', '', null]] };
          w.teken(true);
          return;
        }
        pas(n);
      });
    }

    // ---------- Maaltijd ----------

    function maaltijd(b, m) {
      const r = m.wat === 'maken' && m.recept ? b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant) : null;
      const geweest = m.datum < b.vandaag;
      const fouten = b.fouten.filter(function (f) { return f.id === id && f.code !== 'gerecht'; });
      if (m.klaar) return [gedaan(b, m, r), m.wat === 'maken' && m.resten.length ? el('p', { class: 'klein' }, 'Hier hoort nog bij: ' + m.resten.map(W.naamVan).join(' en ') + '.') : null, m.wat === 'maken' && r ? oordeel(b, r) : null];
      const kan = W.datumVan(b.week, 'ma-ontbijt') <= b.vandaag; // koken bevestigen kan zodra de week is begonnen
      return [
        geweest ? el('p', { class: 'kader' }, 'Deze dag is geweest. Hij telt niet meer mee op de bon.' + (r ? ' Heb je dit wel gemaakt? Tik dan op Gekookt.' : '')) : null,
        kan && ((m.wat === 'maken' && r) || (m.wat === 'rest' && m.van)) || m.datum === b.vandaag ? el('div', { class: 'knoppen' },
          m.wat === 'maken' && r && kan ? FE.schermen.kookstand.startknop(app, { week: b.week, plek: id, recept: m.recept, porties: W.porties(b.plan, id) }, 'hoofd', 'koken-knop', w.sluit) : null,
          m.wat === 'maken' && r && kan ? knop('Gekookt', '', function () { FE.schermen.aankoop.koken(app, b.week, id, function () { gevolgTekst = ''; w.teken(true); }); }, { 'data-focus': 'gekookt-knop' }) : null,
          m.wat === 'rest' && m.van && kan ? knop('Restje gegeten', 'hoofd', function () { FE.schermen.aankoop.restje(app, b.week, id).then(function () { w.teken(true); }); }, { 'data-focus': 'gegeten-knop' }) : null,
          m.datum === b.vandaag && (m.wat === 'maken' || m.wat === 'rest') ? knop('Mijn plannen zijn veranderd', '', function () { w.sluit(); FE.schermen.veranderd.open(app, id); }, { 'data-focus': 'veranderd' }) : null) : null,
        keuzerij('Wat doe je?', WAAR, m.wat, function (x) { kiesWat(m, x); }, 'wat'),
        fouten.map(function (f) { return el('p', { class: 'kader waarschuwing', 'data-fout': f.code }, f.tekst); }),
        m.wat === 'maken' ? (r ? gekozen(b, m, r) : nogKiezen(b, m)) : null,
        m.wat === 'rest' ? restKeuze(b, m) : null,
        m.wat === 'maken' || m.wat === 'rest' ? eters(b, m) : null,
        m.wat === 'maken' && r ? [meekoken(b, m, r), verplaatsen(b, m)] : null,
        m.wat === 'maken' ? dezeKeer(b, m) : null,
        m.wat === 'maken' && r ? oordeel(b, r) : null
      ];
    }

    /** Gekookt of gegeten staat vast. Terugdraaien kan altijd. */
    function gedaan(b, m, r) {
      const { aankoop } = FE.schermen;
      const rec = m.wat === 'rest' ? aankoop.gegeten(b.stand, b.week, id) : aankoop.gekookt(b.stand, b.week, id);
      const x = rec ? rec.velden : null;
      const eet = m.wat === 'rest';
      const naam = x ? x.naam : r ? r.naam : 'Deze maaltijd';
      return el('section', { class: 'gekozen' }, el('div', { class: 'gekozen-kop' }, plaatje(r ? r.beeld : { vorm: 'leeg' }, r), el('div', null, el('h3', null, (eet ? 'Restje ' + klein(naam) : naam)),
        el('p', null, (eet ? 'Gegeten' : 'Gekookt') + (x ? ' op ' + datum.lang(x.datum) + (x.porties ? ', ' + x.porties + (x.porties === 1 ? ' portie' : ' porties') : '') : '') + '.'))),
        el('p', { class: 'klein' }, eet ? 'Dit restje vraagt geen nieuwe boodschappen.' : 'De ingrediënten zijn van je voorraad af. Deze maaltijd verandert niet meer vanzelf.'),
        el('div', { class: 'knoppen' }, knop('Draai terug', '', function () { aankoop.terug(app, [rec.recordId], null, naam + ' staat weer op je menu'); }, { 'data-focus': 'draai-terug', disabled: !rec }), r && !eet ? knop('Bekijk recept', '', function () { naar('recept'); }, { 'data-focus': 'recept' }) : null),
        rec ? FE.schermen.beoordeling.blok(app, rec, function () { w.teken(); }) : null);
    }

    function feiten(b, m, r) {
      const x = b.cijfers.perMoment[id];
      const vd = recept.voeding(r, b.ctx.ingredienten);
      const toon = function (n, e) { return n == null ? 'onbekend' : n + e; };
      const k = b.uitkomst.manden.vrij && b.uitkomst.manden.vrij.volledig ? kosten.verdeel(b.uitkomst, b.uitkomst.manden.vrij).perMoment.get(W.planId(b.week, id)) : null;
      const t = x && x.b ? x.b.tijd : recept.tijd(r, 1);
      const rij = [['Werk', toon(t.actief, ' minuten')], ['Klaar na', x && x.b && x.b.vooraf ? 'de avond ervoor' : toon(t.totaal, ' minuten') + (x && x.b && x.b.rondes > 1 ? ', in ' + x.b.rondes + ' rondes' : '')],
        ['Afwas', x && x.b ? x.b.afwas.length + (x.b.afwas.length === 1 ? ' ding' : ' dingen') : '–'], ['Per persoon', 'ongeveer ' + toon(vd.kcal, ' kcal') + ', ' + toon(vd.eiwit, ' g eiwit') + ', ' + toon(vd.groente, ' g groente') + (vd.fruit ? ', ' + vd.fruit + ' g fruit' : '')]];
      if (k) rij.push(['Deel van de bon', geld.alsEuro(k.cent)]);
      const extra = m.datum >= b.vandaag ? FE.schermen.lijst.extraKosten(app, id) : null;
      if (extra != null) rij.push(['Extra kosten van dit gerecht', geld.alsEuro(extra)]);
      return [el('dl', { class: 'feiten' }, rij.map(function (y) { return [el('dt', null, y[0]), el('dd', null, y[1])]; })),
        extra != null ? el('p', { class: 'klein' }, 'Zoveel lager wordt je hele weekbon zonder deze maaltijd' + (m.resten.length ? ' en de restjes ervan' : '') + '. De rest blijft gelijk. Gerechten delen verpakkingen, dus tel deze bedragen niet bij elkaar op.') : null];
    }
    function waarom(b, m, r) {
      const uit = redenen(b, r);
      return uit.length ? el('p', null, el('strong', null, 'Waarom dit? '), hoofd(uit.slice(0, 3).join(', ')) + '.') : null;
    }
    function gekozen(b, m, r) {
      const x = b.cijfers.perMoment[id];
      const kijk = x && x.b ? Array.from(new Set(x.b.kijk)) : [];
      return el('section', { class: 'gekozen' }, el('div', { class: 'gekozen-kop' }, plaatje(r.beeld, r), el('div', null, el('h3', null, r.naam), waarom(b, m, r))), feiten(b, m, r),
        kijk.length ? el('ul', { class: 'punten klein' }, kijk.map(function (t) { return el('li', null, t); })) : null,
        el('div', { class: 'knoppen' }, knop('Wissel gerecht', 'hoofd', function () { naar('wissel'); }, { 'data-focus': 'wissel' }), knop('Zelf kiezen', '', function () { naar('alle'); }, { 'data-focus': 'alle' }), knop('Bekijk recept', '', function () { naar('recept'); }, { 'data-focus': 'recept' })),
        schakel('Zet dit gerecht vast', m.vast, function (aan) { zet({ vast: aan }); }, 'vast'));
    }
    function nogKiezen(b, m) {
      return [m.recept ? null : el('p', null, 'Hier staat nog geen gerecht.'), el('div', { class: 'knoppen' }, knop('Stel iets voor', 'hoofd', function () { naar('wissel'); }, { 'data-focus': 'wissel' }), knop('Zelf kiezen', '', function () { naar('alle'); }, { 'data-focus': 'alle' }))];
    }
    function eters(b, m) {
      return el('section', { class: 'rijtje' }, el('h3', null, 'Hoeveel personen eten mee?'), stapper('Aantal personen', m.eten, 1, 12, function (n) { zet({ eters: n === b.plan.eters ? null : n }); }, 'eters'),
        m.standaardEters ? el('p', { class: 'klein' }, 'Zoals gebruikelijk deze week.') : knop('Weer zoals gebruikelijk: ' + b.plan.eters, 'tekst', function () { zet({ eters: null }); }, { 'data-focus': 'eters-terug' }),
        m.extra ? el('p', null, m.extra + (m.extra === 1 ? ' extra portie' : ' extra porties') + ' zonder plan. ', knop('Kook die niet mee', 'tekst', function () { zet({ extra: 0 }); })) : null);
    }

    // ---------- Restjes ----------

    function restKeuze(b, m) {
      const bronnen = W.lijst(b.plan).filter(function (x) { return x.wat === 'maken' && x.recept && x.datum <= m.datum && x.id !== id; }).reverse().map(function (x) {
        const r = b.ctx.zoek(x.recept.id, x.recept.versie, x.recept.variant);
        return { m: x, r: r, nee: r ? geschikt.rest(r, x, m, b.ctx) : [{ tekst: 'Dit recept kent deze app niet.' }] };
      }).filter(function (x) { return x.nee.every(function (y) { return y.code !== 'volgorde'; }); });
      return el('section', null, el('h3', null, 'Restje van welke maaltijd?'), bronnen.length ? el('div', { class: 'opties' }, bronnen.map(function (x) {
        return el('button', { type: 'button', class: 'optie', disabled: !!x.nee.length, 'aria-pressed': String(m.van === x.m.id), 'data-focus': 'bron-' + x.m.id, onclick: function () { zet({ wat: 'rest', van: x.m.id, recept: null, vast: false }); } },
          plaatje(x.r && x.r.beeld, x.r), el('span', null, el('strong', null, x.r ? x.r.naam : x.m.recept.naam), el('span', null, hoofd(W.naamVan(x.m.id))), x.nee.length ? el('small', null, x.nee[0].tekst) : el('small', null, 'Dan kook je ' + (W.porties(b.plan, x.m.id) + (m.van === x.m.id ? 0 : m.eten)) + ' porties.')));
      })) : el('p', { class: 'klein' }, 'Er staat eerder in de week geen maaltijd waarvan je iets kunt bewaren.'));
    }

    /** "Kook extra voor…" en "Maak morgen mijn lunch": eerst het echte verschil, dan pas kiezen. */
    function meekoken(b, m, r) {
      const later = W.lijst(b.plan).filter(function (x) { return x.id !== id && x.datum >= m.datum && (x.datum > m.datum || W.SOORTEN.indexOf(x.soort) > W.SOORTEN.indexOf(m.soort)) && x.wat !== 'elders'; });
      const mag = later.map(function (x) {
        const p = W.zet(b.plan, x.id, { wat: 'rest', van: id, recept: null, vast: false, extra: 0, vooraf: false });
        const fout = geschikt.rest(r, m, x, b.ctx).concat(W.beoordeel(p, id, r, b.ctx).redenen.filter(function (y) { return !W.beoordeel(b.plan, id, r, b.ctx).redenen.some(function (z) { return z.code === y.code; }); }));
        return { m: x, plan: p, nee: fout };
      }).filter(function (x) { return !x.nee.length && !x.m.vast && !x.m.resten.length; });
      if (!mag.length && !m.resten.length) return null;
      const morgen = datum.verschuif(m.datum, 1);
      return el('section', null, el('h3', null, 'Kook extra voor…'), el('div', { class: 'opties' }, mag.slice(0, 4).map(function (x) {
        const al = m.resten.indexOf(x.m.id) !== -1;
        const c = al ? null : cijfersVan(b, x.plan);
        const oud = x.m.wat === 'maken' && x.m.recept ? x.m.recept.naam : null;
        const naam = m.soort === 'diner' && x.m.soort === 'lunch' && x.m.datum === morgen ? 'Maak morgen mijn lunch' : hoofd(W.naamVan(x.m.id));
        return el('button', { type: 'button', class: 'optie', 'aria-pressed': String(al), 'data-focus': 'extra-' + x.m.id, onclick: function () {
          if (al) { losVan(x.m, function (p) { pas(W.zet(p, x.m.id, { wat: 'maken', van: null, recept: null })); }); return; }
          const doe = function () { pas(x.plan); };
          if (!oud) { doe(); return; }
          vraag = { tekst: hoofd(W.naamVan(x.m.id)) + ' is nu ' + klein(oud) + '. Vervangen door een portie ' + klein(r.naam) + '? ' + gevolg(c, b.cijfers), knoppen: [['Vervang', 'hoofd', doe], ['Annuleren', '', null]] };
          w.teken(true);
        } }, el('span', null, el('strong', null, naam), el('span', null, al ? 'Je kookt deze ' + (x.m.eten === 1 ? 'portie' : x.m.eten + ' porties') + ' mee. Tik om los te maken.' : (oud ? 'Nu ' + klein(oud) + '. ' : '') + gevolg(c, b.cijfers))));
      })));
    }
    function cijfersVan(b, plan) { return uitleg.samenvat(plan, b.ctx, weekmenu.maakBon(b.stand, plan, b.vandaag, b.levering).uitkomst); }

    function verplaatsen(b, m) {
      const dagen = W.DAGEN.map(function (d) { return d + '-' + m.soort; }).filter(function (x) { return x !== id && W.datumVan(b.week, x) >= b.vandaag; });
      if (!dagen.length || m.datum < b.vandaag) return null;
      return lijst('Verplaats naar', [['', 'Kies een dag']].concat(dagen.map(function (x) { const y = W.moment(b.plan, x); return [x, datum.dagnaam(W.datumVan(b.week, x)) + (y.wat === 'maken' && y.recept ? ', ruil met ' + klein(y.recept.naam) : '')]; })), '', function (x) {
        if (!x) return;
        pas(W.wissel(v.basis().plan, id, x, b.ctx)).then(function (ok) { if (ok) { id = x; gevolgTekst = 'Verplaatst. ' + gevolgTekst; w.teken(true); } });
      }, 'verplaats');
    }

    // ---------- Alleen deze keer ----------

    function dezeKeer(b, m) {
      const g = geschikt.grenzen(m, b.ctx.profiel);
      const eigen = m.grenzen || {};
      const zetGrens = function (naam, x) { const n = Object.assign({}, eigen); if (x == null || x === false) n[naam] = naam === 'eenPan' ? false : null; else n[naam] = x; zet({ grenzen: n }); };
      const dagdeel = geschikt.dagdeel(m);
      const anders = Object.keys(eigen).length || m.kookzin;
      return el('details', { class: 'deze-keer', open: !!anders || dezeKeer.open, ontoggle: function (e) { dezeKeer.open = e.target.open; } }, el('summary', { 'data-focus': 'dezekeer' }, 'Alleen deze keer anders'),
        lijst('Kookzin', [['', 'Zoals deze week: ' + wensen.KOOKZIN[b.plan.kookzin || b.ctx.profiel.kookzin].naam.toLowerCase()]].concat(Object.keys(wensen.KOOKZIN).map(function (k) { return [k, wensen.KOOKZIN[k].naam + ', ' + klein(wensen.KOOKZIN[k].uitleg)]; })), m.kookzin || '', function (x) { zet({ kookzin: x || null }); }, 'kookzin'),
        el('div', { class: 'velden' }, getal('Hooguit zoveel werk', g.actief, { max: 240, eenheid: 'min', leeg: 'geen grens' }, function (n) { zetGrens('actief', n); }, 'g-actief'),
          getal('Klaar binnen', g.totaal, { max: 600, eenheid: 'min', leeg: 'geen grens' }, function (n) { zetGrens('totaal', n); }, 'g-totaal')),
        schakel('Alles in één pan', g.eenPan, function (x) { zetGrens('eenPan', x); }, 'g-pan'),
        m.soort !== 'diner' ? schakel('Mag de avond ervoor klaar', g.vooraf, function (x) { const n = Object.assign({}, eigen, { vooraf: x }); zet({ grenzen: n }); }, 'g-vooraf') : null,
        m.soort === 'lunch' ? lunchplek(b, m) : null,
        anders ? el('div', { class: 'knoppen' },
          knop('Bewaar als standaard', '', async function () {
            const p = b.ctx.profiel;
            const velden = {};
            if (m.kookzin) velden.kookzin = m.kookzin;
            if ('actief' in eigen) { velden.tijd = Object.assign({}, p.tijd); velden.tijd[dagdeel] = eigen.actief; }
            if ('totaal' in eigen || 'eenPan' in eigen || 'pannen' in eigen) velden.grenzen = Object.assign({}, p.grenzen, 'totaal' in eigen ? { totaal: eigen.totaal } : null, 'eenPan' in eigen ? { eenPan: eigen.eenPan } : null);
            if ('vooraf' in eigen) velden.vooraf = eigen.vooraf;
            if (await app.wijzig(function (blad) { return blad.voerUit(weekmenu.zetProfiel(blad.stand, velden)); })) { gevolgTekst = 'Dit geldt nu voor al je maaltijden.'; w.teken(); }
          }, { 'data-focus': 'als-standaard' }),
          knop('Terug naar mijn standaard', '', function () { zet({ grenzen: null, kookzin: null }); }, { 'data-focus': 'weg-uitzondering' })) : null);
    }
    function lunchplek(b, m) {
      const l = m.lunchplek || {};
      const zetPlek = function (x) { zet({ lunchplek: Object.assign({ koelkast: null, magnetron: null, koud: false }, l, x) }); };
      const JN = [['ja', 'Ja'], ['nee', 'Nee'], ['', 'Weet ik niet']];
      const lees = function (x) { return x === 'ja' ? true : x === 'nee' ? false : null; };
      const toon = function (x) { return x === true ? 'ja' : x === false ? 'nee' : ''; };
      return el('div', { class: 'blok' }, keuzerij('Waar eet je?', [['thuis', 'Thuis'], ['mee', 'Meenemen']], m.plek, function (x) { zet(x === 'mee' ? { plek: 'mee', lunchplek: Object.assign({ koelkast: null, magnetron: null, koud: false }, weekmenu.lunchplek({ lunchplek: Object.assign({}, b.ctx.profiel.lunchplek, { mee: true }) }).lunchplek) } : { plek: 'thuis', lunchplek: null }); }, 'plek'),
        m.plek === 'mee' ? [el('p', null, 'Is daar een koelkast?'), keuzerij('Koelkast', JN, toon(l.koelkast), function (x) { zetPlek({ koelkast: lees(x) }); }, 'koelkast'),
          el('p', null, 'En een magnetron?'), keuzerij('Magnetron', JN, toon(l.magnetron), function (x) { zetPlek({ magnetron: lees(x) }); }, 'magnetron'), schakel('Ik wil het koud kunnen eten', l.koud, function (x) { zetPlek({ koud: x }); }, 'koud')] : null);
    }

    // ---------- Wat vind je ervan? ----------

    function oordeel(b, r) {
      const nu = b.ctx.profiel.voorkeur.recept[r.id] || 'prima';
      const basisId = r.id;
      const naam = r.naam;
      const zetOordeel = async function (x, reden) { if (await app.wijzig(function (blad) { return blad.voerUit(weekmenu.zetSmaak(blad.stand, 'recept', basisId, naam, x, reden)); })) { gevolgTekst = x === 'nooit' ? 'We stellen dit gerecht niet meer voor. Kies hieronder iets anders.' : 'Bewaard bij je smaak.'; w.teken(); } };
      const rec = b.stand.records.get(soorten.smaakId('recept', basisId));
      const reden = rec && !rec.verwijderd ? rec.velden.reden : null;
      return el('section', null, el('h3', null, 'Wat vind je van dit gerecht?'), keuzerij('Oordeel', [['favoriet', 'Favoriet'], ['prima', 'Prima'], ['liever', 'Minder vaak'], ['nooit', 'Nooit meer']], nu, function (x) { zetOordeel(x, null); }, 'oordeel'),
        nu === 'liever' || nu === 'nooit' ? [el('p', { class: 'klein' }, 'Waarom? Dat hoeft niet.'), keuzerij('Reden', REDENEN.map(function (x) { return [x, hoofd(x)]; }), reden, function (x) { zetOordeel(nu, x); }, 'reden')] : null);
    }

    // ---------- Wisselen en zelf kiezen ----------

    function optie(b, x, c, klik, extra) {
      const t = c ? [c.volledig && b.cijfers.volledig ? (c.cent === b.cijfers.cent ? 'Zelfde prijs' : geld.alsEuro(Math.abs(c.cent - b.cijfers.cent)) + (c.cent < b.cijfers.cent ? ' goedkoper' : ' duurder')) : 'Prijs nog niet bekend',
        c.actief === b.cijfers.actief ? 'evenveel werk' : Math.abs(c.actief - b.cijfers.actief) + ' min ' + (c.actief < b.cijfers.actief ? 'minder' : 'meer') + ' werk'].join(', ') + '.' : '';
      const nieuw = c ? c.over.filter(function (o) { const oud = b.cijfers.over.find(function (y) { return y.ingredientId === o.ingredientId; }); return !oud || o.totaal > oud.totaal; }) : [];
      const minder = c ? b.cijfers.over.filter(function (o) { return !c.over.some(function (y) { return y.ingredientId === o.ingredientId; }); }) : [];
      const over = nieuw.length ? 'Vers over: ' + nieuw.slice(0, 2).map(function (o) { return alsTekst(o.totaal, o.eenheid) + ' ' + o.naam.toLowerCase(); }).join(' en ') + '.' : minder.length ? 'Er blijft geen ' + minder.slice(0, 2).map(function (o) { return o.naam.toLowerCase(); }).join(' of ') + ' meer over.' : c ? 'Geen extra vers over.' : '';
      return el('button', Object.assign({ type: 'button', class: 'optie', onclick: klik }, extra), plaatje(x.r.beeld, x.r), el('span', null, el('strong', null, x.r.naam), el('span', null, t), over ? el('small', null, over) : null));
    }
    async function kies(plan) { if (await pas(plan)) naar('maaltijd'); }

    function wisselen(b) {
      const alt = planner.alternatieven(b.plan, id, b.ctx, b.standen);
      if (!alt.length) {
        const l = uitleg.waaromLeeg(b.plan, id, b.ctx);
        return [el('p', null, 'Er past nu geen ander gerecht op deze plek.'), l.versoepel.length ? el('ul', { class: 'punten' }, l.versoepel.map(function (x) { return el('li', null, x.gerecht + ': ' + klein(x.tekst)); })) : null, knop('Bekijk alle gerechten', '', function () { naar('alle'); })];
      }
      return [el('p', null, 'De rest van je week blijft staan. Dit is het verschil voor de hele bon.'), el('div', { class: 'opties' }, alt.map(function (x) { return optie(b, x, cijfersVan(b, x.plan), function () { kies(x.plan); }, { 'data-alternatief': x.r.id }); })),
        knop('Optimaliseer de rest', '', async function () { if (await v.bewaar(W.zet(b.plan, id, { vast: true }), { tekst: null })) { w.sluit(); v.optimaliseer(); } }, { 'data-focus': 'rest-optimaliseren' }),
        el('p', { class: 'klein' }, '“Optimaliseer de rest” zet het gerecht van nu vast en zoekt daarna andere gerechten eromheen.')];
    }
    function zelfKiezen(b, m) {
      const term = zoekterm.trim().toLowerCase();
      // Zoek je iets, dan kijken we in alle gerechten. Anders zie je wat nu voordelig is en de vaste recepten.
      const gevonden = term ? kansen.zoek(b.ctx, m.soort, { per: 4, term: term }).slice(0, 40).map(function (x) { return gerechten.lees(x.r.id); }).filter(Boolean) : [];
      const samen = new Map(b.ctx.kiesbaar.concat(term ? b.ctx.recepten : wensen.zonderVervangers(b.ctx.recepten, b.ctx.profiel), gevonden).map(function (r) { return [r.id, r]; }));
      const alle = zoeken.mogelijkheden(m.wat === 'maken' ? b.plan : W.zet(b.plan, id, { wat: 'maken' }), id, Object.assign({}, b.ctx, { kiesbaar: Array.from(samen.values()) })).filter(function (x) { return !term || x.r.naam.toLowerCase().indexOf(term) !== -1 || x.r.ingredienten.some(function (y) { const i = b.ctx.ingredienten.get(y.ingredientId); return i && i.naam.toLowerCase().indexOf(term) !== -1; }); });
      const kan = alle.filter(function (x) { return x.b.ok; });
      const nee = alle.filter(function (x) { return !x.b.ok; });
      const veld = el('input', { type: 'search', value: zoekterm, 'data-focus': 'zoek', placeholder: 'Zoek op naam of ingrediënt', 'aria-label': 'Zoek een gerecht', oninput: function () { zoekterm = veld.value; const p = veld.selectionStart; w.teken(); const n = w.el.querySelector('[data-focus="zoek"]'); n.setSelectionRange(p, p); } });
      return [veld, el('div', { class: 'opties' }, kan.map(function (x) {
        const plan = W.kies(b.plan, id, x.r, b.ctx);
        const nu = m.recept && m.recept.id === x.r.id && (m.recept.variant || null) === x.r.variant;
        return optie(b, x, nu ? null : cijfersVan(b, plan), function () { kies(plan); }, { 'aria-pressed': String(!!nu), 'data-recept': x.r.id + (x.r.variant ? '/' + x.r.variant : '') });
      })), kan.length ? null : el('p', null, 'Geen passend gerecht gevonden.'), nee.length ? el('details', null, el('summary', { 'data-focus': 'nee' }, nee.length + (nee.length === 1 ? ' gerecht past niet' : ' gerechten passen niet')), el('ul', { class: 'nee-lijst' }, nee.map(function (x) {
        const ander = recept.manieren(b.ctx.recepten.find(function (y) { return y.id === x.r.id; }) || { ingredienten: [], varianten: [], id: x.r.id }).map(function (y) { return { r: y, b: W.beoordeel(b.plan, id, y, b.ctx) }; }).find(function (y) { return y.b.ok; });
        return el('li', { 'data-nee': x.r.id }, el('strong', null, x.r.naam), el('span', null, x.b.redenen[0].tekst), ander ? knop('Kies ' + klein(ander.r.naam), 'tekst', function () { kies(W.kies(b.plan, id, ander.r, b.ctx)); }) : null);
      }))) : null];
    }

    // ---------- Recept ----------

    function receptblad(b, m) {
      const r = m.recept && b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant);
      if (!r) return el('p', null, 'Er is geen recept gekozen.');
      const n = W.porties(b.plan, id);
      const naam = function (i) { return (b.ctx.ingredienten.get(i) || { naam: 'onbekend' }).naam; };
      const { PER_ID } = FE.gegevens.spullen;
      const manieren = recept.manieren(b.ctx.recepten.find(function (x) { return x.id === r.id && x.versie === r.versie; }) || { ingredienten: [], varianten: [], id: r.id });
      return [el('div', { class: 'gekozen-kop' }, plaatje(r.beeld, r), el('div', null, el('h3', null, r.naam), el('p', { class: 'klein' }, 'Voor ' + n + (n === 1 ? ' portie' : ' porties')))),
        manieren.length > 1 ? el('section', null, el('h3', null, 'Zo kun je het ook maken'), el('div', { class: 'opties' }, manieren.map(function (x) {
          const o = W.beoordeel(b.plan, id, x, b.ctx);
          return el('button', { type: 'button', class: 'optie', 'aria-pressed': String((x.variant || null) === (r.variant || null)), disabled: !o.ok, 'data-focus': 'variant-' + x.variant, onclick: function () { pas(W.kies(b.plan, id, x, b.ctx)); } }, el('span', null, el('strong', null, x.naam), o.ok ? null : el('small', null, o.redenen[0].tekst)));
        }))) : null,
        el('section', null, el('h3', null, 'Nodig'), el('ul', { class: 'ingredienten' }, recept.hoeveelheden(r, n).map(function (x) { return el('li', null, el('span', null, naam(x.ingredientId)), el('span', { class: 'getal' }, alsTekst(x.hoeveelheid.aantal, x.hoeveelheid.eenheid))); }).concat((r.los || []).map(function (x) { return el('li', null, el('span', null, x), el('span', null, 'zelf bepalen')); })))),
        r.stappen.length ? el('section', null, el('h3', null, 'Zo maak je het'), el('ol', null, recept.stappen(r, n, function (i, h) { return recept.inWoorden(b.ctx.ingredienten.get(i), h); }).map(function (s) { return el('li', null, s); }))) : null,
        r.spullen.length ? el('p', { class: 'klein' }, 'Spullen: ' + r.spullen.map(function (s) { return PER_ID.get(s[0]).naam.toLowerCase(); }).join(', ') + '.' + (r.handig.length ? ' Handig, niet nodig: ' + r.handig.map(function (s) { return PER_ID.get(s).naam.toLowerCase(); }).join(', ') + '.' : '')) : null,
        el('p', { class: 'klein' }, 'Voedingswaarden zijn schattingen. Bij een allergie: lees altijd zelf de verpakking.')];
    }
  }

  FE.schermen.maaltijd = { open, gevolg, redenen };
})(FE);
