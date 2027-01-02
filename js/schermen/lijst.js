/* De boodschappen van je weekmenu: per winkel en afdeling, met de rekensom achter elke regel en de bedragen eronder. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { levend, uitklap, klapOpen } = FE.schermen.velden;
  const { week: W } = FE.plan;
  const { keuken, weekmenu, administratie, ingredienten, overdracht } = FE.gegevens;
  const { alsTekst, rond } = FE.reken.eenheden;
  const { WINKELNAAM, KAARTNAAM } = soorten;
  const WINKELS = Object.keys(WINKELNAAM);
  const KORT = { zelf: 'eigen prijs', winkel: 'prijs in jouw winkel', geplakt: 'geplakte prijs', ah: 'AH Prijsindex', jumbo: 'Jumbo.com', koopwizer: 'KoopWizer', schatting: 'richtprijs', demo: 'voorbeeldprijs', voorbeeld: 'voorbeeldprijs', test: 'testprijs' };

  // ---------- Opzoeken ----------

  const open = new Set(); // uitgeklapte delen blijven open als het scherm opnieuw tekent
  function klap(naam, klasse, titel, inhoud) { return el('details', { class: klasse, open: open.has(naam), ontoggle: function (e) { if (e.target.open) open.add(naam); else open.delete(naam); } }, el('summary', { 'data-focus': naam }, titel), inhoud); }

  let bewaard = null;
  /** De prijzen en acties van nu, op nummer. */
  function prijzen(app) {
    const stand = app.blad().stand;
    if (!bewaard || bewaard.stand !== stand || bewaard.demo !== app.demoOpen || bewaard.lijsten !== app.prijslijsten || bewaard.dag !== app.vandaag() || bewaard.week !== app.maandag) {
      const nu = app.levering();
      const l = nu || FE.reken.prijsbron.controleer(keuken.bron(stand).lees());
      const actie = new Map();
      l.aanbiedingen.forEach(function (a) { a.productIds.forEach(function (id) { actie.set(id, a); }); });
      const artikel = new Map(l.artikelen.map(function (a) { return [a.id, a]; }));
      // Op je lijst kan een pak staan dat nu niet meer het voordeligst is.
      (weekmenu.bon(stand, app.maandag) || { regels: [] }).regels.forEach(function (r) { const x = artikel.has(r.productId) ? null : FE.gegevens.prijslaag.vind(nu, r.productId); if (x) { artikel.set(r.productId, x.artikel); if (x.aanbieding) actie.set(r.productId, x.aanbieding); } });
      bewaard = { stand: stand, demo: app.demoOpen, lijsten: app.prijslijsten, dag: app.vandaag(), week: app.maandag, artikel: artikel, actie: actie };
    }
    return bewaard;
  }
  /** "1+1 gratis met Bonuskaart, t/m 3 januari" */
  function actietekst(r, a, metDatum) {
    if (!r.acties || !r.acties.length) return '';
    return Array.from(new Set(r.acties)).join(' en ') + (a && a.kaart ? ' met ' + KAARTNAAM[a.kaart] : '') + (metDatum && a ? ', geldig t/m ' + datum.kort(a.tm) : '');
  }
  function bronnaam(r) { return KORT[r.bron] || 'eigen prijs'; }

  // ---------- De lijst per winkel ----------

  /** los(record) tekent een eigen boodschap, zoals onder "Zelf toegevoegd". */
  function winkels(app, w, los) {
    const stand = app.blad().stand;
    const week = app.maandag;
    const l = weekmenu.winkellijsten(stand, week);
    const p = prijzen(app);
    const uit = [];
    const h = l.bon ? weekmenu.huidigeBon(stand, week, app.vandaag(), app.levering()) : null;
    if (h && !h.actueel && week >= datum.maandagVan(app.vandaag()) && (h.bon.regels.length || l.bon.regels.length)) uit.push(el('div', { class: 'menu-let', 'data-let': h.prijzen ? 'prijzen' : 'menu' }, el('p', null, FE.schermen.weekmenu.bijwerktekst(h)), knop('Werk bij', '', app.werkBonBij, { 'data-focus': 'werk-lijst-bij' })));
    WINKELS.forEach(function (x) {
      const eigen = w.regels.filter(function (r) { return r.velden.winkel === x; });
      if (!l[x].length && !eigen.length) return;
      const klaar = l[x].filter(function (r) { return r.gepakt >= r.aantal; }).length + eigen.filter(function (r) { return r.velden.afgevinkt; }).length;
      const per = new Map(ingredienten.AFDELINGEN.map(function (a) { return [a, []]; }));
      l[x].forEach(function (r) { const a = ingredienten.afdelingVan(r.ingredientId); if (!per.has(a)) per.set(a, []); per.get(a).push(r); });
      const gewoon = meestal(l[x].map(function (r) { return r.bron; }));
      const groepen = Array.from(per).filter(function (g) { return g[1].length; }).map(function (g) { return [g[0], g[1].map(function (r) { return regel(app, week, r, p, gewoon); })]; });
      if (eigen.length) groepen.push(['Zelf toegevoegd', eigen.map(los)]);
      uit.push(el('section', { class: 'winkeldeel', 'data-winkeldeel': x, 'aria-label': WINKELNAAM[x] }, el('div', { class: 'briefje-kop' }, el('h2', null, WINKELNAAM[x]), el('p', null, 'In je mandje: ' + klaar + ' van ' + (l[x].length + eigen.length))), l[x].length ? el('p', { class: 'herkomst', 'data-herkomst': gewoon }, herkomstregel(l[x], gewoon, p)) : null,
        el('ul', { class: 'menuregels', 'data-winkel': x }, groepen.map(function (g) { return el('li', { class: 'afdeling' }, el('h3', null, g[0]), el('ul', null, g[1])); })),
        FE.schermen.overdracht.knoppen(app, x)));
    });
    if (l.bon && l.bon.ontbreekt.length) {
      const namen = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i.naam]; }));
      uit.push(el('div', { class: 'menu-let' }, el('p', null, 'Nog zonder prijs, dus nog niet bij een winkel: ' + l.bon.ontbreekt.map(function (id) { return (namen.get(id) || '').toLowerCase(); }).join(', ') + '.'), el('div', { class: 'knoppen' }, FE.schermen.prijszoeker.startknop(app), knop('Vul de prijs zelf in', '', function () { klapOpen('winkel'); app.kiesScherm('bon'); }, { 'data-focus': 'naar-prijzen' }))));
    }
    if (l.over.length) uit.push(el('div', { class: 'menu-let' }, el('p', null, 'Je vinkte ook af: ' + l.over.map(function (v) { return v.naam; }).join(', ') + '. Dat hoort niet meer bij je menu.')));
    return uit;
  }

  /** Waar komen de meeste prijzen vandaan? Dat staat één keer boven de lijst. Alleen wat anders is, staat bij het product zelf. */
  function meestal(bronnen) {
    const tel = new Map();
    bronnen.forEach(function (b) { tel.set(b, (tel.get(b) || 0) + 1); });
    return Array.from(tel).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; })[0];
  }
  function herkomstregel(regels, bron, p) {
    const dag = bron === 'ah' || bron === 'jumbo' ? regels.filter(function (r) { return r.bron === bron; }).map(function (r) { const a = p.artikel.get(r.productId); return a && a.herkomst ? a.herkomst.gecontroleerd : null; }).filter(Boolean).sort()[0] : null;
    return 'Prijzen: ' + bronnaam({ bron: bron }) + (dag ? ', ' + FE.schermen.prijszoeker.wanneer(bron, dag) : '');
  }

  function regel(app, week, r, p, gewoon) {
    const klaar = r.gepakt >= r.aantal;
    const vink = el('input', { type: 'checkbox', checked: klaar, 'data-focus': 'mv-' + r.productId, 'aria-label': r.naam + ' afvinken', onchange: function (e) {
      const aan = e.target.checked;
      app.wijzig(function (blad) { const l = weekmenu.zetVinkje(blad.stand, week, r, aan ? r.aantal : 0); return l.length ? blad.voerUit(l) : null; });
    } });
    const inhoud = hoeveelheid.alsTekst(r.inhoud).replace(' ', '\u00a0'); // het getal en de maat blijven samen op één regel
    const pakken = r.aantal === 1 ? inhoud : r.aantal + ' keer ' + inhoud;
    const a = p.actie.get(r.productId);
    const actie = actietekst(r, a);
    const bedrag = r.cent ? geld.alsEuro(r.cent) : 'gratis';
    const bij = [r.aantal > 1 ? geld.alsEuro(Math.round(r.volCent / r.aantal)) + ' per stuk' : null, r.bron === gewoon ? null : bronnaam(r)].filter(Boolean).join(', ');
    return el('li', { class: 'regel' + (klaar ? ' klaar' : ''), 'data-product': r.productId }, el('label', { class: 'vink' }, vink),
      el('p', { class: 'regel-tekst', onclick: function () { vink.click(); } }, el('strong', null, r.naam), el('span', null, pakken + (r.gepakt && !klaar ? ', nog ' + (r.aantal - r.gepakt) + ' pakken' : '')),
        bij ? el('small', null, bij) : null, actie ? el('span', { class: 'actielabel' }, actie) : null),
      el('button', { type: 'button', class: 'regel-prijs getal', 'data-focus': 'mp-' + r.productId, 'aria-label': bedrag + ' voor ' + r.naam + '. Reken na of verbeter de prijs', onclick: function () { rekenNa(app, r.productId); } }, bedrag));
  }

  // ---------- Eén regel narekenen ----------

  /** Waarom staat dit op je lijst? → { rijen: [{ naam, aantal }], nodig, uit, koop, inpak, over, eenheid } */
  function herkomst(app, ingredientId) {
    const b = app.voorstel.basis();
    const u = b.uitkomst;
    const inv = keuken.invoer(b.stand, b.week, b.bon && b.actueel ? b.bon.vanaf : b.vandaag, app.levering());
    const eten = new Map(inv.eetmomenten.map(function (m) { return [m.id, m]; }));
    const i = b.ctx.ingredienten.get(ingredientId);
    const per = u.behoefte.filter(function (r) { return r.ingredientId === ingredientId; });
    const som = function (l, veld) { return rond(l.reduce(function (n, x) { return n + x[veld]; }, 0)); };
    const pak = (u.manden.vrij ? u.manden.vrij.regels : []).filter(function (r) { return r.ingredientId === ingredientId; });
    return { naam: i.naam, eenheid: i.eenheid, rijen: per.map(function (r) { const m = eten.get(r.eetmomentId); return { naam: m ? m.naam : 'Een maaltijd', datum: r.datum, aantal: r.nodig }; }), nodig: som(per, 'nodig'),
      uit: som(u.toewijzingen.filter(function (t) { return t.ingredientId === ingredientId; }), 'aantal'), koop: som(u.tekorten.filter(function (t) { return t.ingredientId === ingredientId; }), 'aantal'), pakken: pak,
      over: ((u.manden.vrij ? u.manden.vrij.resten : []).find(function (r) { return r.ingredientId === ingredientId; }) || { totaal: 0 }).totaal };
  }
  function rij(links, rechts, soort) { return el('p', { class: 'bon-rij' + (soort ? ' ' + soort : '') }, el('span', null, links), el('span', null, rechts)); }

  function rekenNa(app, productId) {
    levend(function (w) {
      const r = (weekmenu.bon(app.blad().stand, app.maandag) || { regels: [] }).regels.find(function (x) { return x.productId === productId; });
      if (!r) return null;
      const p = prijzen(app);
      const art = p.artikel.get(productId);
      const a = p.actie.get(productId);
      const h = herkomst(app, r.ingredientId);
      const korting = r.volCent - r.cent;
      const per = Math.round(r.volCent / r.aantal);
      const link = overdracht.productlink(art && art.productlink, r.winkel);
      const naam = overdracht.regel(r);
      return { titel: r.naam + (r.variant ? ' ' + r.variant : ''), delen: [
        el('section', null, el('h3', null, 'Zo komt de prijs tot stand'), rij(r.aantal + ' × ' + geld.alsEuro(per) + ' voor ' + hoeveelheid.alsTekst(r.inhoud), geld.alsEuro(r.volCent)),
          korting ? rij(actietekst(r, a, true), '−\u00a0' + geld.alsEuro(korting), 'korting') : r.acties.length ? el('p', { class: 'klein' }, actietekst(r, a, true) + '. Met dit aantal levert dat niets op.') : null,
          rij('Samen bij ' + WINKELNAAM[r.winkel], geld.alsEuro(r.cent), 'subtotaal'),
          el('p', { class: 'klein' }, 'Bron: ' + bronnaam(r) + (art && art.herkomst && art.herkomst.gecontroleerd ? (FE.gegevens.aanbiedingen.opgehaald({ bron: r.bron, productlink: art.productlink || undefined }) ? (r.bron === 'ah' ? ', prijs uit de week van ' : ', prijs van ') : ', nagekeken op ') + datum.kort(art.herkomst.gecontroleerd) : '') + '.' + (art && art.prijs.per !== 'verpakking' ? ' Berekend uit ' + geld.alsEuro(art.prijs.cent) + ' ' + soorten.prijsuitleg(art.prijs) + '.' : '') + (art && art.prijs.soort === 'verkoop' ? ' Dit is al een actieprijs. De normale prijs weten we niet.' : ''))),
        el('section', null, el('h3', null, 'Waarom staat dit op je lijst?'), h.rijen.map(function (x) { return rij(datum.dagnaam(x.datum) + ': ' + x.naam, alsTekst(x.aantal, h.eenheid)); }),
          rij('Samen nodig', alsTekst(h.nodig, h.eenheid), 'subtotaal'), h.uit ? rij('Uit je voorraad', '−\u00a0' + alsTekst(h.uit, h.eenheid)) : null, rij('Nog te kopen', alsTekst(h.koop, h.eenheid)),
          h.pakken.length ? el('p', { class: 'klein' }, 'Je koopt hele verpakkingen: ' + h.pakken.map(function (x) { return x.aantal + ' × ' + hoeveelheid.alsTekst(x.inhoud); }).join(' en ') + '.' + (h.over ? ' Na dit menu is er ' + alsTekst(h.over, h.eenheid) + ' over.' : ' Dat gaat precies op.') + (h.rijen.length > 1 ? ' ' + h.rijen.length + ' maaltijden delen dit product.' : '')) : null),
        el('div', { class: 'knoppen' }, app.demoOpen ? null : knop('Verbeter de prijs', 'hoofd', function () { verbeter(app, r); w.sluit(); }, { 'data-focus': 'verbeter' }),
          knop('Kopieer productnaam', '', function () { FE.schermen.overdracht.kopieer(naam, 'Productnaam gekopieerd'); }, { 'data-focus': 'kopieer-naam' }),
          link ? el('a', { class: 'knop', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Bekijk bij ' + WINKELNAAM[r.winkel]) : null)] };
    });
  }
  function verbeter(app, r) {
    const stand = app.blad().stand;
    const i = keuken.ingredienten(stand).find(function (x) { return x.id === r.ingredientId; });
    FE.schermen.vragen.prijs(app, i, r.winkel, FE.gegevens.prijslaag.record(stand, app.levering(), r.productId) || undefined);
  }

  // ---------- De bedragen, elk apart ----------

  let laatst = null;
  function lees(app) {
    const b = app.voorstel.basis();
    if (laatst && laatst.b === b && laatst.p === prijzen(app)) return laatst.uit;
    const bon = weekmenu.bon(b.stand, b.week);
    const pay = administratie.betaald(b.stand, b.week);
    const p = prijzen(app);
    const uit = { nog: bon ? (bon.volledig ? bon.cent : null) : 0, bekend: bon ? bon.bekendCent : 0, bon: bon, betaald: pay, weekbudget: b.ctx.weekbudget, korting: 0, deels: false, voorraad: null };
    if (bon) {
      uit.korting = bon.regels.reduce(function (n, r) { return n + r.volCent - r.cent; }, 0);
      uit.deels = !bon.volledig || bon.regels.some(function (r) { const a = p.artikel.get(r.productId); return a && a.prijs.soort === 'verkoop'; });
      // Na een aankoop telt de vergelijking van toen. Je beginvoorraad is dan al deels op.
      const toen = keuken.levend(b.stand, 'ronde').filter(function (r) { return r.velden.week === b.week && r.velden.voorraadCent != null; }).map(function (r) { return r.velden.voorraadCent; });
      uit.voorraad = toen.length ? Math.max.apply(null, toen) : administratie.voorraadvoordeel(keuken.invoer(b.stand, b.week, b.bon && b.actueel ? b.bon.vanaf : b.vandaag, app.levering()), b.uitkomst);
    }
    laatst = { b: b, p: p, uit: uit };
    return uit;
  }
  /** Losse regels, nooit één grote besparing. */
  function bedragen(app) {
    const x = lees(app);
    if (!x.bon && !x.betaald.cent && !x.betaald.onbekend) return null;
    if (x.bon && !x.bon.regels.length && !x.bon.ontbreekt.length && !x.betaald.cent) return null;
    const samen = x.nog == null ? null : x.nog + x.betaald.cent;
    const over = samen == null || x.weekbudget == null ? null : x.weekbudget - samen;
    const per = x.bon ? WINKELS.map(function (w) { const l = x.bon.regels.filter(function (r) { return r.winkel === w; }); return l.length ? rij(overdracht.LINKS[w].kop, geld.alsEuro(l.reduce(function (n, r) { return n + r.cent; }, 0)), 'bon-per-winkel') : null; }) : null;
    return el('section', { class: 'bedragen', 'aria-label': 'Bedragen' }, el('div', { class: 'bon-kop' }, el('h2', null, 'Aan de kassa'), el('p', null, 'week ' + datum.weeknummer(app.maandag).week)), per,
      rij('Al betaald', geld.alsEuro(x.betaald.cent)), rij('Nog te kopen', x.nog == null ? 'niet compleet' : geld.alsEuro(x.nog)), rij('Samen', samen == null ? 'niet compleet' : geld.alsEuro(samen), 'subtotaal'),
      x.betaald.onbekend ? el('p', { class: 'klein' }, 'Van ' + x.betaald.onbekend + (x.betaald.onbekend === 1 ? ' aankoop' : ' aankopen') + ' weet je het bedrag niet. Die tellen niet mee.') : null,
      over == null ? (x.nog == null && x.weekbudget != null ? el('p', { class: 'budgetregel te-veel' }, 'Niet elke prijs is bekend. We weten dus nog niet of dit binnen je budget past.') : null)
        : el('p', { class: 'budgetregel' + (over < 0 ? ' te-veel' : ''), 'data-budget': String(over) }, over < 0 ? geld.alsEuro(-over) + ' boven je weekbudget van ' + geld.alsEuro(x.weekbudget) + '.' : geld.alsEuro(over) + ' over van je weekbudget van ' + geld.alsEuro(x.weekbudget) + '.'),
      x.korting || x.voorraad ? klap('vergelijkingen', null, 'Wat levert het op?', [
        x.korting ? rij('Korting op deze mand' + (x.deels ? ', gedeeltelijk' : ''), geld.alsEuro(x.korting), 'los') : null, x.voorraad ? rij('Voordeel van je voorraad', geld.alsEuro(x.voorraad), 'los') : null,
        el('p', { class: 'klein' }, [x.korting ? 'De korting is het verschil met dezelfde verpakkingen zonder actie.' + (x.deels ? ' Niet van alles kennen we de normale prijs.' : '') : null, x.voorraad ? 'Zonder je voorraad van vóór deze week had je dit menu voor zoveel meer moeten kopen.' : null, 'Deze bedragen vergelijken elk iets anders. Tel ze niet bij elkaar op.'].filter(Boolean).join(' '))]) : null);
  }

  /** Wat je deze week al bevestigde. Tik om een bedrag of aantal te verbeteren. */
  function gekocht(app) {
    const l = keuken.levend(app.blad().stand, 'aankoop').filter(function (r) { return r.velden.week === app.maandag; });
    if (!l.length) return null;
    return klap('gekocht', 'gekocht', 'Al gekocht: ' + l.length + (l.length === 1 ? ' product' : ' producten'), el('ul', null, l.map(function (r) {
      const v = r.velden;
      return el('li', null, el('button', { type: 'button', class: 'aankoopregel', 'data-focus': 'a-' + r.recordId, onclick: function () { FE.schermen.aankoop.corrigeer(app, r.recordId); } },
        el('span', null, (v.aantal > 1 ? v.aantal + ' × ' : '') + v.naam + (v.inhoud ? ' ' + hoeveelheid.alsTekst(v.inhoud) : ''), el('small', null, datum.lang(v.datum) + (WINKELNAAM[v.winkel] ? ', ' + WINKELNAAM[v.winkel] : ''))), el('span', { class: 'getal' }, v.betaaldCent == null ? 'onbekend' : geld.alsEuro(v.betaaldCent))));
    })));
  }

  /** De hele weekbon met en zonder deze maaltijd. De rest van je week blijft gelijk. → cent | null */
  function extraKosten(app, id) {
    const b = app.voorstel.basis();
    if (!b.plan || !b.cijfers || !b.cijfers.volledig) return null;
    let p = W.zet(b.plan, id, { wat: 'over', recept: null, van: null, vast: false, extra: 0 });
    W.restenVan(b.plan, id).forEach(function (x) { p = W.zet(p, x, { wat: 'over', recept: null, van: null, vast: false, extra: 0 }); });
    const m = weekmenu.maakBon(b.stand, p, b.bon && b.actueel ? b.bon.vanaf : b.vandaag, app.levering()).uitkomst.manden.vrij;
    return m && m.volledig ? b.cijfers.cent - m.cent : null;
  }

  FE.schermen.lijst = { winkels, rekenNa, herkomst, bedragen, gekocht, extraKosten, prijzen, actietekst, bronnaam, KORT };
})(FE);
