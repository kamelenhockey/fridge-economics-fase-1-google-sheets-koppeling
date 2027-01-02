/*
  Schermtests voor versie 4.6 tot en met 4.9: het tabblad Prioriteiten, nooit twee keer hetzelfde op één dag, rustige schermen, comfortfood, en vlees en vis.
    node tests/e2e/lekker.js
  De prijslijsten zijn verzonnen. De klok staat vast op dinsdag 5 januari 2027. Ingeklapte delen blijven hier dicht, zoals bij een gebruiker.
*/
'use strict';
const { begin, stap, eis } = require('./opzet.js');
const { lijst } = require('./lijsten.js');

const KLOK = '2027-01-05T10:00:00+01:00';
const recht = function (s) { return s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(); };
const gelijk = function (a, b, wat) { eis(JSON.stringify(a) === JSON.stringify(b), (wat || '') + ': verwacht ' + JSON.stringify(b) + ', zag ' + JSON.stringify(a)); };

(async function () {
  const { apparaat, iphone, klaar } = await begin();
  const telefoon = Object.assign({}, iphone, { klok: KLOK, dicht: true });
  const laptop = { viewport: { width: 1360, height: 900 }, klok: KLOK, dicht: true };

  const maak = async function (naam, soort) {
    const a = await apparaat(naam, soort);
    a.prijslijst = function (w) { return { json: lijst(w) }; };
    a.op = function (focus) { return a.p.locator('[data-focus="' + focus + '"]'); };
    a.klik = async function (focus) { await a.op(focus).first().click(); };
    a.tekst = async function (s) { return recht(await a.p.locator(s).first().innerText()); };
    a.toast = function (t) { return a.p.locator('#toast').getByText(t).first().waitFor(); };
    a.rust = async function () { await a.p.waitForTimeout(300); await a.p.waitForFunction(function () { return !document.querySelector('.zoekt') && !FE.app.voorstel.bezig; }, null, { timeout: 40000 }); };
    a.lijstje = function () { return a.p.locator('.lekker-lijst [data-lekker] strong').allInnerTexts(); };
    a.begin = async function () {
      await a.knop('Mijn eigen week').click();
      await a.p.waitForFunction(function () { return FE.app && !FE.app.demoOpen && FE.app.prijslijsten.length === 2 && !FE.app.prijsstand.bezig; });
    };
    /** De hele week op volgorde: [dag, lunch, avondeten], met hoeveel ze op elkaar lijken. */
    a.dagen = function () { return a.p.evaluate(function () {
      const b = FE.app.voorstel.basis();
      const W = FE.plan.week;
      return W.DAGEN.map(function (d) {
        const r = ['lunch', 'diner'].map(function (s) { const m = W.moment(b.plan, d + '-' + s); const x = m.wat === 'rest' ? W.moment(b.plan, m.van) : m; return x.recept ? b.ctx.zoek(x.recept.id, x.recept.versie, x.recept.variant) : null; });
        return { dag: d, lunch: r[0] && r[0].naam, diner: r[1] && r[1].naam, lijkt: r[0] && r[1] ? FE.plan.meten.lijktOp(r[0], r[1]) : 0 };
      });
    }); };
    a.past = async function (waar) { const m = await a.p.evaluate(function () { const w = document.documentElement; return w.scrollWidth - w.clientWidth; }); eis(m <= 0, waar + ' is ' + m + ' pixels te breed'); };
    return a;
  };

  const tel = await maak('telefoon', telefoon);

  await stap('K01 Lekker: iets opzoeken, op je lijstje zetten, de prijs van deze week zien, eraf halen en terugzetten. Na herladen staat het er nog', async function () {
    const a = tel;
    await a.begin();
    await a.scherm('Prioriteiten');
    eis(/Je lijstje is nog leeg/.test(await a.tekst('.lekker-lijst')), await a.tekst('.lekker-lijst'));
    await a.klik('tip-Kip');
    await a.toast('Kip staat op je lijstje');
    gelijk(await a.lijstje(), ['Kip'], 'na aantikken');
    eis(/Avondeten vanaf € \d,\d\d per persoon/.test(await a.tekst('.lekker-lijst')), await a.tekst('.lekker-lijst'));
    await a.p.fill('#lekker-zoek', 'lasa');
    await a.p.getByRole('button', { name: 'Lasagne vind ik lekker' }).click();
    await a.toast('Lasagne staat op je lijstje');
    gelijk(await a.p.locator('#lekker-zoek').inputValue(), '', 'zoekveld leeg');
    await a.p.fill('#lekker-zoek', 'xyzzy');
    eis(/De app kent geen gerecht of ingrediënt met “xyzzy”/.test(await a.tekst('.gevonden')), 'eerlijk als er niets is');
    await a.p.fill('#lekker-zoek', '');
    gelijk((await a.lijstje()).sort(), ['Kip', 'Lasagne'], 'twee dingen');
    await a.p.getByRole('button', { name: 'Kip van je lijstje halen' }).click();
    await a.toast('Kip is van je lijstje af');
    gelijk(await a.lijstje(), ['Lasagne'], 'eraf');
    await a.p.locator('#toast').getByRole('button', { name: 'Zet terug' }).click();
    await a.p.waitForFunction(function () { return document.querySelectorAll('.lekker-lijst [data-lekker]').length === 2; });
    await a.past('Prioriteiten');
    await a.p.reload();
    await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && !FE.app.demoOpen; });
    await a.scherm('Prioriteiten');
    gelijk((await a.lijstje()).sort(), ['Kip', 'Lasagne'], 'na herladen');
  });

  await stap('K02 Je weekmenu geeft voorrang aan je lijstje en zegt welke dingen erin zitten. Bij die gerechten staat een hartje', async function () {
    const a = tel;
    await a.p.waitForFunction(function () { return FE.app.prijslijsten.length === 2 && !FE.app.prijsstand.bezig; });
    await a.scherm('Weekmenu');
    await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    eis(/^Van je lijstje: .*kip/.test(await a.tekst('.voorstel [data-lekker]')), 'met de gewone prioriteiten: ' + await a.tekst('.voorstel [data-lekker]'));
    await a.klik('voorstel-terug');
    // Lasagne is een stuk duurder. Telt de prijs minder zwaar, dan komt alles van je lijstje erin.
    await a.scherm('Prioriteiten');
    await a.p.locator('#prio-kosten').fill('40');
    await a.rust();
    await a.scherm('Weekmenu');
    if (!(await a.p.locator('#voorstel-bedrag').count())) await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    const zin = await a.tekst('.voorstel [data-lekker]');
    eis(/^Van je lijstje: /.test(zin) && /kip/.test(zin) && /lasagne/.test(zin), zin);
    await a.klik('voorstel-toepassen');
    await a.toast('Weekmenu bijgewerkt');
    const goed = await a.p.evaluate(function () { return Array.from(document.querySelectorAll('.maal .maal-naam.graag'), function (x) { return [x.textContent, x.closest('.maal').getAttribute('aria-label') || '']; }); });
    eis(goed.length >= 2 && goed.every(function (x) { return /, van je lijstje/.test(x[1]); }), JSON.stringify(goed));
    eis(goed.some(function (x) { return /lasagne/i.test(x[0]); }) && goed.some(function (x) { return /kip/i.test(x[0]); }), JSON.stringify(goed));
  });

  await stap('K03 Wat je nooit eet, komt nergens meer langs. Nooit varkensvlees geldt ook voor spek, ham en half-om-half', async function () {
    const a = tel;
    await a.scherm('Prioriteiten');
    await a.p.fill('#lekker-zoek', 'varken');
    await a.p.getByRole('button', { name: 'Varkensvlees eet ik liever niet' }).click();
    await a.toast('Varkensvlees eet je liever niet');
    await a.p.locator('[data-niet]').getByRole('button', { name: 'Nooit' }).click();
    await a.p.locator('[data-niet] [aria-pressed="true"]', { hasText: 'Nooit' }).waitFor();
    const mis = await a.p.evaluate(function () {
      const ctx = FE.app.voorstel.basis().ctx;
      const varken = /spek|ham\b|hamlappen|half-om-half|slavink|rookworst|varken|procureur|chorizo|salami|bacon|pancetta/i;
      return ['diner', 'lunch'].reduce(function (uit, s) { return uit.concat(FE.plan.kansen.zoek(ctx, s, { prijzen: FE.plan.kansen.prijzen(ctx), per: 6, term: '' }).filter(function (x) { return x.r.ingredienten.some(function (i) { const n = ctx.ingredienten.get(i.ingredientId).naam; return varken.test(n) && !/vega/i.test(n); }); }).map(function (x) { return x.r.naam; })); }, []);
    });
    gelijk(mis, [], 'gerechten met varkensvlees');
    await a.p.getByRole('button', { name: 'Varkensvlees van je lijstje halen' }).click();
    await a.toast('Varkensvlees is van je lijstje af');
  });

  await stap('K04 Zit er niets van je lijstje in, dan zegt de app dat. Met Kies zelf iets zie je alleen gerechten van je lijstje', async function () {
    const a = await maak('niets', telefoon);
    await a.begin();
    await a.p.evaluate(function () { return FE.app.wijzig(function (b) { const h = FE.gegevens.ingredienten.LIJST.find(function (i) { return i.naam === 'Muesli'; }); return b.voerUit(FE.gegevens.weekmenu.zetSmaak(b.stand, 'ingredient', h.id, h.naam, 'favoriet')); }); });
    await a.scherm('Weekmenu');
    await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    eis(/^Er zit deze keer niets van je lijstje bij\. Kies zelf iets$/.test(await a.tekst('.voorstel [data-lekker]')), await a.tekst('.voorstel [data-lekker]'));
    await a.klik('kies-lekker');
    await a.p.locator('dialog', { hasText: 'Voor deze maaltijd staat er niets op je lijstje.' }).waitFor();
    await a.p.locator('dialog').getByRole('button', { name: 'Ontbijt', exact: true }).click();
    await a.p.locator('dialog [data-gerecht]').first().waitFor();
    const namen = await a.p.locator('dialog [data-gerecht] strong').allInnerTexts();
    eis(namen.length && namen.filter(function (n) { return !/^€/.test(n); }).every(function (n) { return /muesli/i.test(n); }), namen.join(' | '));
    await a.c.close();
  });

  await stap('K05 Een hele week: lunch en avondeten zijn op geen enkele dag hetzelfde. Zet je het zelf toch zo neer, dan zegt de app het', async function () {
    const a = await maak('laptop', laptop);
    await a.begin();
    await a.scherm('Weekmenu');
    await a.knop('Hele week').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    await a.klik('voorstel-toepassen');
    await a.toast('Weekmenu bijgewerkt');
    const dagen = await a.dagen();
    eis(dagen.filter(function (d) { return d.lunch && d.diner; }).length >= 5, 'er zijn dagen met lunch en avondeten: ' + JSON.stringify(dagen));
    gelijk(dagen.filter(function (d) { return d.lijkt >= 2; }), [], 'dagen met twee keer hetzelfde');
    // Zelf twee keer bijna hetzelfde neerzetten mag, maar je krijgt het te horen.
    const namen = await a.p.evaluate(async function () {
      const v = FE.app.voorstel; const b = v.basis(); const W = FE.plan.week;
      const p = FE.plan.kansen.prijzen(b.ctx);
      const l = ['lunch', 'diner'].map(function (s) { return FE.plan.kansen.zoek(b.ctx, s, { prijzen: p, per: 6, term: 'soep' }).map(function (x) { return x.r; }); });
      let paar = null;
      l[0].forEach(function (x) { l[1].forEach(function (y) { if (!paar && FE.plan.meten.lijktOp(x, y) >= 2) paar = [x, y]; }); });
      await v.bewaar(W.kies(W.kies(b.plan, 'do-lunch', paar[0], b.ctx), 'do-diner', paar[1], b.ctx), {});
      return paar.map(function (x) { return x.naam.toLowerCase(); });
    });
    await a.p.getByText('Donderdag lijken lunch en avondeten op elkaar: ' + namen[0] + ' en ' + namen[1] + '.').first().waitFor();
    // Laat de app het daarna oplossen.
    await a.klik('optimaliseer');
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    await a.klik('voorstel-toepassen');
    await a.p.waitForFunction(function () { const b = FE.app.voorstel.basis(); return !FE.app.voorstel.actief && !FE.plan.week.controles(b.plan, b.ctx.zoek, b.ctx).some(function (x) { return x.code === 'zelfde-dag'; }) && !/lijken lunch en avondeten op elkaar/.test(document.getElementById('scherm-menu').innerText); });
    gelijk((await a.dagen()).filter(function (d) { return d.lijkt >= 2; }), [], 'na optimaliseren');
    // Op de laptop staat de kassabon er altijd.
    eis(await a.p.locator('#scherm-menu .bon-papier').isVisible() && !(await a.p.locator('#scherm-menu .bon-rol > summary').isVisible()), 'de bon staat er op de laptop altijd');
    await a.c.close();
  });

  await stap('K06 Rustig scherm op de telefoon: bon en extra keuzes zijn dicht, een bedrag aantikken opent de bon, en wat je opent blijft open', async function () {
    const a = tel;
    await a.scherm('Weekmenu');
    const zicht = function (s) { return a.p.locator(s).first().isVisible(); };
    gelijk([await zicht('#scherm-menu .bon-papier'), await zicht('[data-focus="budgetten"]'), await zicht('[data-focus="optimaliseer"]'), await zicht('[data-bedrag="vrij"]')], [false, false, true, true], 'begin');
    const knoppen = await a.p.locator('#scherm-menu .planner-knoppen button:visible').allInnerTexts();
    eis(knoppen.length <= 3, 'hooguit drie knoppen boven het menu: ' + knoppen.join(', '));
    await a.p.locator('#scherm-menu input[name="menu-bon"][value="ah"]').click();
    await a.p.locator('#scherm-menu .bon-papier').waitFor();
    await a.klik('klap-meer-keuzes');
    await a.p.locator('[data-focus="budgetten"]').waitFor();
    await a.p.fill('#menu-budget', '40'); await a.p.press('#menu-budget', 'Enter');
    await a.p.locator('#budgetregel', { hasText: /van €\s?40,00/ }).waitFor();
    gelijk([await zicht('#scherm-menu .bon-papier'), await zicht('[data-focus="budgetten"]')], [true, true], 'blijft open na een wijziging');
    await a.klik('klap-menu-bon');
    await a.klik('klap-meer-keuzes');
    gelijk([await zicht('#scherm-menu .bon-papier'), await zicht('[data-focus="budgetten"]')], [false, false], 'weer dicht');
    await a.past('Weekmenu');
    await a.scherm('Voorraad');
    eis(!(await zicht('[data-focus="plak"]')), 'prijzen en aanbiedingen zijn dicht');
    await a.op('klap-winkel').focus();
    await a.p.keyboard.press('Enter');
    await a.p.locator('[data-focus="plak"]').waitFor();
    await a.past('Voorraad');
  });

  await stap('K07 Boodschappen: waar de prijs vandaan komt staat één keer per winkel, en alleen een andere bron staat bij het product zelf', async function () {
    const a = tel;
    await a.scherm('Boodschappen');
    const koppen = (await a.p.locator('.herkomst').allInnerTexts()).map(recht);
    eis(koppen.length && koppen.every(function (t) { return /^Prijzen: (AH Prijsindex, uit de week van maandag 4 jan|Jumbo\.com, van dinsdag 5 jan)$/.test(t); }), koppen.join(' | '));
    eis(!/AH Prijsindex|Jumbo\.com/.test((await a.p.locator('[data-winkel] .regel').allInnerTexts()).join(' ')), 'niet nog eens bij elk product');
    // Een eigen prijs die lager is, wint. Dan staat dat erbij.
    const naam = await a.p.evaluate(async function () {
      const id = document.querySelector('[data-winkel="ah"] [data-product]').dataset.product;
      const p = FE.app.levering().artikelen ? FE.app.levering().artikelen.find(function (x) { return x.id === id; }) : null;
      const i = FE.gegevens.ingredienten.PER_ID.get(p.ingredientId);
      await FE.app.wijzig(function (blad) { return blad.voerUit(FE.gegevens.aanbiedingen.bewaar(blad.stand, [{ winkel: 'ah', naam: 'Mijn vondst', ingredientId: i.id, inhoud: { aantal: 1000, eenheid: i.eenheid }, prijs: { cent: 15, per: 'verpakking', soort: 'normaal' }, regel: null, tijdelijk: false, periode: null, bron: 'zelf', gezien: '2027-01-05', link: null }], '2027-01-05', true)); });
      return i.naam;
    });
    await a.p.locator('.regel', { hasText: 'Mijn vondst' }).waitFor();
    eis(/eigen prijs|zelf/i.test(await a.tekst('.regel:has-text("Mijn vondst") small')), naam + ': ' + await a.tekst('.regel:has-text("Mijn vondst")'));
    eis(await a.op('kopieer-ah').isVisible(), 'de kopieerknop staat meteen bij de producten van die winkel');
    await a.past('Boodschappen');
  });

  const doe = function (a, velden) { return a.p.evaluate(function (v) { return FE.app.wijzig(function (blad) { return blad.voerUit(FE.gegevens.weekmenu.zetProfiel(blad.stand, v)); }); }, velden); };
  const gekozen = function (a) { return a.p.locator('.comfort [aria-pressed="true"]').allInnerTexts(); };
  const avonden = function (a) { return a.p.evaluate(function () {
    const b = FE.app.voorstel.basis();
    return FE.plan.week.lijst(b.plan).filter(function (m) { return m.soort === 'diner' && m.recept; }).filter(function (m) { return FE.plan.meten.comfort(b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant)); }).length;
  }); };

  await stap('K08 Comfortfood: je kiest hoeveel avonden, je weekmenu houdt zich eraan en zegt welke gerechten het zijn. Na herladen staat je keuze er nog', async function () {
    const a = await maak('comfort', telefoon);
    await a.open();
    await a.scherm('Prioriteiten');
    eis(!(await a.p.locator('.comfort').isVisible()), 'in het voorbeeld staat de keuze er niet');
    await a.scherm('Weekmenu');
    await a.begin();
    await a.scherm('Prioriteiten');
    gelijk(await gekozen(a), ['3'], 'je begint met drie avonden');
    await a.past('Prioriteiten');
    for (const n of [3, 1, 0]) {
      await a.scherm('Prioriteiten');
      await a.klik('comfort-' + n);
      await a.p.waitForFunction(function (x) { return document.querySelector('.comfort [aria-pressed="true"]').textContent === x; }, n ? String(n) : 'Maakt niet uit');
      await a.scherm('Weekmenu');
      await a.knop('Alleen avondeten').click();
      await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
      await a.rust();
      const regel = a.p.locator('.voorstel [data-comfort]');
      if (n) {
        const t = recht(await regel.innerText());
        eis(new RegExp('^' + n + (n === 1 ? ' avond' : ' avonden') + ' comfortfood: [a-z].*\\.$').test(t) && !/te duur|paste/.test(t), n + ' avonden: ' + t);
        gelijk(await regel.getAttribute('data-comfort'), String(n), 'geteld');
        await a.past('Weekmenu');
      } else gelijk(await regel.count(), 0, 'geen wens, geen regel');
      if (n === 1) { await a.klik('comfort-aanpassen'); await a.p.locator('.comfort').waitFor(); await a.scherm('Weekmenu'); await a.rust(); }
      await a.klik('voorstel-toepassen');
      await a.p.waitForFunction(function () { return !FE.app.voorstel.actief && FE.plan.week.lijst(FE.app.voorstel.basis().plan).filter(function (m) { return m.soort === 'diner' && m.recept; }).length; });
      if (n) gelijk(await avonden(a), n, 'avonden comfortfood in je week');
      await a.knop('Volgende week').click();
    }
    await a.p.reload();
    await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && !FE.app.demoOpen; });
    await a.scherm('Prioriteiten');
    gelijk(await gekozen(a), ['Maakt niet uit'], 'na herladen');
    await a.c.close();
  });

  await stap('K09 Comfortfood opzoeken: op prijs bekijken, zoeken op je eigen woorden, en liever niet en een aantal spreken elkaar nooit tegen', async function () {
    const a = tel;
    await a.scherm('Prioriteiten');
    await a.klik('comfort-prijzen');
    await a.p.locator('dialog h2', { hasText: 'Comfortfood op prijs' }).waitFor();
    const klopt = async function () { return a.p.evaluate(function () {
      const ids = Array.from(document.querySelectorAll('dialog [data-gerecht]')).map(function (x) { return x.dataset.gerecht; });
      const r = ids.map(function (id) { return FE.plan.recept.maak(FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === id; }) || FE.gegevens.gerechten.lees(id, 1), null); });
      const per = {};
      r.forEach(function (x) { per[x.familie] = (per[x.familie] || 0) + 1; });
      return { n: r.length, comfort: r.every(function (x) { return FE.plan.meten.comfort(x); }), vaakst: Math.max.apply(null, Object.values(per)) };
    }); };
    let k = await klopt();
    eis(k.n >= 8 && k.comfort && k.vaakst <= 2, 'alleen comfortfood, hooguit twee keer hetzelfde: ' + JSON.stringify(k));
    await a.past('Comfortfood op prijs');
    await a.p.keyboard.press('Escape');
    await a.scherm('Weekmenu');
    await a.klik('goedkoop');
    await a.p.locator('dialog [data-focus="comfort"]').click();
    await a.p.waitForFunction(function () { return Array.from(document.querySelectorAll('dialog [data-gerecht]')).every(function (x) { return FE.plan.meten.comfort(FE.plan.recept.maak(FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === x.dataset.gerecht; }) || FE.gegevens.gerechten.lees(x.dataset.gerecht, 1), null)); }); });
    k = await klopt();
    eis(k.n >= 8 && k.vaakst <= 2, 'ook met de schakelaar bij Goedkope gerechten: ' + JSON.stringify(k));
    await a.p.keyboard.press('Escape');
    await a.scherm('Prioriteiten');
    await a.p.fill('#lekker-zoek', 'comfort food');
    await a.p.getByRole('button', { name: 'Comfortfood eet ik liever niet' }).click();
    await a.toast('Comfortfood eet je liever niet');
    gelijk(await gekozen(a), ['Maakt niet uit'], 'liever niet: geen aantal meer');
    eis(/Dit eet ik liever niet/.test(await a.tekst('.comfort')), 'en de app zegt waarom');
    await a.klik('comfort-2');
    await a.p.waitForFunction(function () { const p = FE.gegevens.weekmenu.profiel(FE.app.eigen.stand); return p.comfort === 2 && !p.voorkeur.gerecht.comfort; });
    gelijk(await gekozen(a), ['2'], 'kies je een aantal, dan is liever niet weg');
  });

  await stap('K10 Comfortfood blijft binnen je budget en je tijd. Lukt het aantal niet, dan zegt de app dat', async function () {
    const a = await maak('krap', laptop);
    await a.open();
    await a.begin();
    await doe(a, { comfort: 5 });
    await a.scherm('Weekmenu');
    await a.p.fill('#menu-budget', '9'); await a.p.press('#menu-budget', 'Enter');
    await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    const t = await a.tekst('.voorstel');
    const bedrag = Number((await a.tekst('#voorstel-bedrag')).replace(/[^\d,]/g, '').replace(',', '.'));
    eis(/\d van de 5 avonden comfortfood: .*Vaker werd te duur|paste deze keer niet/.test(t), 'de app zegt dat het niet lukte: ' + t.slice(0, 400));
    eis(bedrag <= 9 || /boven je budget|niet binnen/i.test(t), 'binnen budget: ' + t.slice(0, 400));
    await a.past('Weekmenu');
    await a.c.close();
  });

  /** Hoeveel gerechten staan er in het venster, hoeveel met vlees of vis en hoeveel met een vleesvervanger? */
  const inLijst = function (a) { return a.p.evaluate(function () {
    const ctx = FE.app.voorstel.basis().ctx;
    const nep = FE.plan.wensen.VERVANGERS.map(FE.kern.soorten.ingredientId);
    const l = Array.from(document.querySelectorAll('dialog [data-gerecht]')).map(function (x) { return FE.plan.recept.maak(FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === x.dataset.gerecht; }) || FE.gegevens.gerechten.lees(x.dataset.gerecht, 1), null); });
    return { n: l.length, vlees: l.filter(function (r) { return FE.plan.meten.vlees(r, ctx.ingredienten); }).length, nep: l.filter(function (r) { return r.ingredienten.some(function (y) { return nep.indexOf(y.ingredientId) !== -1; }); }).length };
  }); };

  await stap('K11 Vlees en vis: je kiest hoeveel avonden en je weekmenu houdt zich eraan. Na herladen staat je keuze er nog. Eet je vegetarisch, dan is de vraag weg', async function () {
    const a = await maak('vlees', telefoon);
    await a.open();
    await a.scherm('Prioriteiten');
    eis(!(await a.p.locator('.smaak-rest .vlees').isVisible()), 'in het voorbeeld staat de keuze er niet');
    await a.scherm('Weekmenu');
    await a.begin();
    await a.scherm('Prioriteiten');
    const gekozenVlees = function () { return a.p.locator('.vlees [aria-pressed="true"]').allInnerTexts(); };
    gelijk(await gekozenVlees(), ['5'], 'je begint met vijf avonden');
    eis(!(await a.op('vervangers').isChecked()), 'vleesvervangers staan uit');
    await a.past('Prioriteiten');
    await doe(a, { comfort: 0 });
    for (const x of [[5, 4], [7, 7], [0, 0]]) { // het is dinsdag: van de eerste week zijn nog zes avonden over
      const n = x[0];
      await a.scherm('Prioriteiten');
      await a.klik('vlees-' + n);
      await a.p.waitForFunction(function (x) { return document.querySelector('.vlees [aria-pressed="true"]').textContent === x; }, n ? String(n) : 'Maakt niet uit');
      await a.scherm('Weekmenu');
      await a.knop('Alleen avondeten').click();
      await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
      await a.rust();
      const regel = a.p.locator('.voorstel [data-vlees]');
      if (n) {
        const keer = Number(await regel.getAttribute('data-vlees'));
        eis(keer >= x[1], n + ' avonden per week zijn er nu ' + x[1] + ', zag ' + keer);
        gelijk(recht(await regel.innerText()), keer + ' avonden met vlees of vis.', 'de regel bij het voorstel');
        gelijk(await a.p.evaluate(function () { const v = FE.app.voorstel; const b = v.basis(); return FE.plan.week.lijst(v.actief.plan).filter(function (m) { return m.soort === 'diner' && m.recept && FE.plan.meten.vlees(b.ctx.zoek(m.recept.id, m.recept.versie, m.recept.variant), b.ctx.ingredienten); }).length; }), keer, 'geteld in het voorstel');
      } else gelijk(await regel.count(), 0, 'geen wens, geen regel');
      await a.past('Weekmenu');
      await a.klik('voorstel-toepassen');
      await a.p.waitForFunction(function () { return !FE.app.voorstel.actief && FE.plan.week.lijst(FE.app.voorstel.basis().plan).some(function (m) { return m.soort === 'diner' && m.recept; }); });
      await a.knop('Volgende week').click();
    }
    await a.p.reload();
    await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag; });
    await a.scherm('Prioriteiten');
    gelijk(await gekozenVlees(), ['Maakt niet uit'], 'na herladen');
    await doe(a, { dieet: 'vegetarisch', vlees: 5 });
    await a.p.waitForFunction(function () { return document.querySelector('.smaak-vaak .vlees').hidden; });
    await a.c.close();
  });

  await stap('K12 Goedkope gerechten begint met vlees en vis, en zonder vleesvervangers. Zoek je erop of zet je ze aan, dan zijn ze er', async function () {
    const a = await maak('zonder-vega', laptop);
    await a.open();
    await a.begin();
    await a.scherm('Weekmenu');
    await a.klik('goedkoop');
    await a.p.locator('dialog .prijsgerecht').first().waitFor();
    eis(await a.op('vlees').isChecked(), 'de schakelaar staat aan');
    let l = await inLijst(a);
    eis(l.n >= 8 && l.vlees === l.n, 'alles met vlees of vis: ' + JSON.stringify(l));
    await a.klik('vlees');
    await a.p.waitForFunction(function () { return !document.querySelector('dialog [data-focus="vlees"]').checked; });
    while (await a.op('meer').count()) await a.klik('meer');
    l = await inLijst(a);
    eis(l.n > 40 && l.vlees < l.n, 'nu ook zonder vlees: ' + JSON.stringify(l));
    gelijk(l.nep, 0, 'nergens een vleesvervanger');
    await a.p.fill('dialog [data-focus="zoek"]', 'vegaburger');
    await a.p.waitForFunction(function () { return document.querySelector('dialog [data-gerecht]'); });
    eis((await inLijst(a)).nep > 0, 'zoek je erop, dan vind je ze');
    gelijk(await a.op('vlees').count(), 0, 'bij zoeken kijkt de app in alles');
    await a.p.locator('dialog').getByRole('button', { name: 'Sluit', exact: true }).click(); // Escape in een zoekveld wist eerst wat je typte
    await a.scherm('Prioriteiten');
    await a.klik('vervangers');
    await a.p.waitForFunction(function () { return FE.app.voorstel.basis().ctx.profiel.vervangers; });
    eis(/doen nu mee/.test(await a.tekst('.vlees')), 'de tekst klopt mee');
    await a.scherm('Weekmenu');
    await a.klik('goedkoop');
    await a.p.locator('dialog .prijsgerecht').first().waitFor();
    await a.klik('vlees');
    while (await a.op('meer').count()) await a.klik('meer');
    eis((await inLijst(a)).nep > 0, 'aangezet: ze doen mee');
    await a.p.keyboard.press('Escape');
    await a.c.close();
  });

  await stap('K13 Vlees en vis blijft binnen je budget. Lukt het aantal niet, dan zegt de app dat', async function () {
    const a = await maak('krap-vlees', telefoon);
    await a.open();
    // Vlees en vis zijn hier € 9 per pak duurder dan de rest.
    const duur = await a.p.evaluate(function () { return FE.gegevens.ingredienten.LIJST.filter(FE.plan.meten.isVlees).reduce(function (u, i) { u[i.naam] = 900; return u; }, {}); });
    a.prijslijst = function (w) { return { json: lijst(w, { prijs: duur }) }; };
    await a.begin();
    await doe(a, { comfort: 0, vlees: 7 });
    await a.scherm('Weekmenu');
    await a.p.fill('#menu-budget', '14'); await a.p.press('#menu-budget', 'Enter');
    await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    const t = await a.tekst('.voorstel');
    eis(/\d van de 6 avonden met vlees of vis\. Vaker werd te duur|Vlees of vis paste deze keer niet/.test(t), 'de app zegt dat het niet lukte: ' + t.slice(0, 400));
    await a.past('Weekmenu');
    await a.c.close();
  });

  // ---------- Alles op één tabblad ----------

  const standen = async function (a) { return (await a.p.locator('.prioriteit input').evaluateAll(function (l) { return l.map(function (x) { return x.value; }); })).join(' '); };
  /** Wat er echt bewaard is: je gewone prioriteiten, en die van elke week. */
  const bewaard = function (a) { return a.p.evaluate(function () { const s = FE.gegevens.weekmenu.prioriteiten(FE.app.blad().stand, FE.app.vandaag()); const rij = function (x) { return FE.plan.wensen.IDS.map(function (id) { return x[id]; }).join(' '); }; return [rij(s.standaard)].concat(Object.keys(s.weken).sort().map(function (w) { return rij(s.weken[w]); })); }); };
  const menu = function (a) { return a.p.evaluate(function () { const p = FE.app.voorstel.basis().plan; return FE.plan.week.lijst(p).filter(function (m) { return m.recept; }).map(function (m) { return m.id + ' ' + m.recept.naam; }).join(' | '); }); };
  const schuif = async function (a, id, n) { await a.p.locator('#prio-' + id).fill(String(n)); await a.p.waitForFunction(function () { return !FE.app.voorstel.concept; }); await a.rust(); };
  const NORMAAL = '100 70 60 45 60 65 75';
  /** Een week met alleen avondeten, al toegepast. */
  const metWeek = async function (a) {
    await a.scherm('Weekmenu');
    await a.knop('Alleen avondeten').click();
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    await a.klik('voorstel-toepassen');
    await a.p.waitForFunction(function () { return !FE.app.voorstel.actief && FE.plan.week.lijst(FE.app.voorstel.basis().plan).some(function (m) { return m.recept; }); });
  };

  await stap('K14 Alles op één tabblad: schuiven, hoe vaak, lekker en liever niet. Schuiven is meteen bewaard, je menu verandert pas na Toepassen', async function () {
    await Promise.all([telefoon, laptop].map(async function (soort, i) {
      const a = await maak('prio-' + i, soort);
      await a.open();
      await a.begin();
      await a.scherm('Prioriteiten');
      gelijk(await a.p.locator('#scherm-smaak h1, #scherm-smaak h2').allInnerTexts(), ['Mijn prioriteiten', 'Wat vind ik belangrijk?', 'Hoe vaak?', 'Wat vind ik lekker?', 'Dit eet ik liever niet'], 'alles staat er');
      gelijk([await standen(a), await a.p.locator('.gevolg').isVisible(), await a.p.locator('.geldt').isVisible()], [NORMAAL, false, false], 'begin, nog zonder menu');
      await schuif(a, 'variatie', 80);
      gelijk([await bewaard(a), await a.tekst('.live'), await a.tekst('.gevolg button')], [['100 70 60 45 80 65 75'], 'Bewaard. Je volgende weekmenu houdt er rekening mee.', 'Naar je weekmenu'], 'ook zonder menu bewaard');
      await metWeek(a);
      const voor = await menu(a);
      gelijk(await bewaard(a), ['100 70 60 45 80 65 75', '100 70 60 45 80 65 75'], 'de nieuwe week gebruikt ze');
      await a.klik('klap-meer-keuzes');
      eis(!(await a.p.locator('#scherm-menu .prioriteit').count()), 'geen tweede plek met schuiven');
      await a.scherm('Prioriteiten');
      await schuif(a, 'kosten', 0);
      await schuif(a, 'kookwerk', 100);
      eis(/^€ \d+,\d\d in plaats van € \d+,\d\d/.test(await a.tekst('.live')), 'de balk zegt wat het doet: ' + await a.tekst('.live'));
      gelijk([await bewaard(a), await menu(a)], [['0 70 100 45 80 65 75', '0 70 100 45 80 65 75'], voor], 'bewaard, menu nog hetzelfde');
      await a.past('Prioriteiten');
      await a.klik('balk-voorstel');
      await a.p.locator('.voorstel').waitFor();
      eis(await a.p.locator('#voorstel-bedrag').evaluate(function (e) { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'het voorstel staat meteen in beeld');
      await a.klik('voorstel-toepassen');
      await a.p.locator('.voorstel').waitFor({ state: 'detached' });
      eis(await menu(a) !== voor, 'nu wel een ander menu');
      await a.scherm('Prioriteiten');
      eis(!(await a.p.locator('.gevolg').isVisible()), 'je menu past er nu bij, dus geen balk');
      await a.p.reload();
      await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && !FE.app.demoOpen; });
      await a.scherm('Prioriteiten');
      gelijk([await standen(a), await a.p.locator('.gevolg').isVisible()], ['0 70 100 45 80 65 75', false], 'na herladen');
      await a.c.close();
    }));
  });

  await stap('K15 Alleen deze week anders: de andere weken houden je gewone prioriteiten. Daarna toch voor elke week, of weer terug', async function () {
    const a = await maak('prio-week', telefoon);
    await a.open();
    await a.begin();
    await metWeek(a);
    await a.knop('Volgende week').click();
    await metWeek(a);
    gelijk(await bewaard(a), [NORMAAL, NORMAAL, NORMAAL], 'twee weken, allebei gewoon');
    await a.scherm('Prioriteiten');
    eis((await a.tekst('.geldt')).startsWith('Dit geldt voor elke week.'), await a.tekst('.geldt'));
    await schuif(a, 'afwas', 90);
    gelijk(await bewaard(a), ['100 70 60 90 60 65 75', '100 70 60 90 60 65 75', '100 70 60 90 60 65 75'], 'geldt voor elke week, ook voor weken die al gepland zijn');
    await a.klik('prio-apart');
    eis((await a.tekst('.geldt')).startsWith('Dit geldt alleen voor week 2.'), await a.tekst('.geldt'));
    await a.klik('profiel-druk');
    await a.p.waitForFunction(function () { return !FE.app.voorstel.concept; });
    await a.rust();
    gelijk(await bewaard(a), ['100 70 60 90 60 65 75', '100 70 60 90 60 65 75', '80 60 100 90 30 50 55'], 'alleen week 2');
    await a.scherm('Weekmenu');
    await a.knop('Vorige week').click();
    await a.scherm('Prioriteiten');
    gelijk([await standen(a), (await a.tekst('.geldt')).slice(0, 25)], ['100 70 60 90 60 65 75', 'Dit geldt voor elke week.'], 'week 1 heeft je gewone');
    await schuif(a, 'gezond', 20);
    gelijk(await bewaard(a), ['100 20 60 90 60 65 75', '100 20 60 90 60 65 75', '80 60 100 90 30 50 55'], 'je gewone veranderen laat de aparte week met rust');
    await a.scherm('Weekmenu');
    await a.knop('Volgende week').click();
    await a.scherm('Prioriteiten');
    gelijk([await standen(a), (await a.tekst('.geldt')).slice(0, 29)], ['80 60 100 90 30 50 55', 'Dit geldt alleen voor week 2.'], 'week 2 is nog apart');
    await a.past('Prioriteiten');
    await a.klik('prio-gewoon');
    await a.toast('Je gewone prioriteiten gelden weer');
    gelijk([await bewaard(a), await standen(a)], [['100 20 60 90 60 65 75', '100 20 60 90 60 65 75', '100 20 60 90 60 65 75'], '100 20 60 90 60 65 75'], 'weer gewoon');
    await a.klik('prio-apart');
    await schuif(a, 'kosten', 50);
    await a.klik('prio-elke');
    await a.toast('Dit geldt nu voor elke week');
    gelijk(await bewaard(a), ['50 20 60 90 60 65 75', '50 20 60 90 60 65 75', '50 20 60 90 60 65 75'], 'toch voor elke week');
    await a.klik('prio-terug');
    await a.toast('Je prioriteiten staan weer zoals ze stonden');
    gelijk(await bewaard(a), ['100 20 60 90 60 65 75', '100 20 60 90 60 65 75', '80 60 100 90 30 50 55'], 'terug naar hoe het was');
    await schuif(a, 'kosten', 0);
    await schuif(a, 'kookwerk', 20);
    eis(await a.p.evaluate(function () { return FE.app.voorstel.actief.wissels.length > 0; }), 'nu is er een ander menu te kiezen');
    await a.scherm('Weekmenu');
    await a.knop('Vorige week').click();
    await a.scherm('Prioriteiten');
    gelijk([await a.p.locator('[data-focus="prio-terug"]').count(), await a.p.locator('.gevolg').isVisible()], [0, false], 'in een andere week begin je opnieuw');
    await a.c.close();
  });

  await stap('K16 Verander je hoe vaak of wat je lekker vindt, dan gaat het voorstel mee. Zonder voorstel vraag je er een met één knop', async function () {
    const a = await maak('prio-mee', telefoon);
    await a.open();
    await a.begin();
    await metWeek(a);
    const voor = await menu(a);
    await a.klik('klap-meer-keuzes');
    await a.klik('prioriteiten');
    await a.klik('vlees-0');
    await a.op('balk-zoek').waitFor();
    eis(/verandert pas als jij dat wilt/.test(await a.tekst('.live')), await a.tekst('.live'));
    await a.klik('vlees-5');
    await a.p.waitForFunction(function () { return document.querySelector('.gevolg').hidden; });
    await schuif(a, 'gezond', 80);
    const een = await a.p.evaluate(function () { return FE.app.voorstel.actief.sleutel; });
    await schuif(a, 'kosten', 40);
    const met = await a.p.evaluate(function () { return FE.app.voorstel.actief.sleutel; });
    gelijk(met, een, 'schuiven hergebruikt wat al is uitgerekend');
    await a.klik('comfort-0');
    await a.p.waitForFunction(function (x) { const v = FE.app.voorstel; return v.actief && v.actief.sleutel !== x && !v.bezig; }, met, { timeout: 40000 });
    eis(!/vervallen/.test(await a.p.locator('#toast').innerText()), 'geen melding dat het voorstel vervallen is');
    gelijk(await a.p.evaluate(function () { const v = FE.app.voorstel; return [v.basis().ctx.profiel.comfort, v.actief.standen.kosten]; }), [0, 40], 'het nieuwe voorstel kent allebei');
    gelijk(await menu(a), voor, 'je menu zelf bleef staan');
    await a.scherm('Weekmenu');
    await a.klik('voorstel-terug');
    await a.scherm('Prioriteiten');
    await a.klik('comfort-3');
    await a.klik('balk-zoek');
    await a.p.locator('#voorstel-bedrag').waitFor({ timeout: 40000 });
    await a.rust();
    await a.c.close();
  });

  await stap('K17 Ga je meteen na het schuiven weg, dan is het toch bewaard. Het menu dat je net koos kun je daarna nog ongedaan maken', async function () {
    const a = await maak('prio-snel', laptop);
    await a.open();
    await a.begin();
    await metWeek(a);
    await a.p.locator('.prioriteiten-knop').evaluate(function (k) { k.click(); });
    const snel = function (id, n, dan) { return a.p.evaluate(function (x) { const r = document.getElementById('prio-' + x[0]); r.value = String(x[1]); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById(x[2]).click(); }, [id, n, dan]); };
    await snel('gezond', 30, 'naar-lijst');
    await a.p.waitForFunction(function () { return !FE.app.voorstel.concept; });
    gelijk(await bewaard(a), ['100 30 60 45 60 65 75', '100 30 60 45 60 65 75'], 'bewaard');
    await a.scherm('Weekmenu');
    if (await a.op('voorstel-terug').count()) await a.klik('voorstel-terug');
    await a.klik('ongedaan');
    await a.toast('Teruggezet');
    gelijk([await menu(a), await bewaard(a)], ['', ['100 30 60 45 60 65 75', '100 30 60 45 60 65 75']], 'het menu is weg, je prioriteiten niet');
    // Zonder te wachten naar het voorbeeld, en weer terug.
    await a.scherm('Prioriteiten');
    await a.p.evaluate(function () { const r = document.getElementById('prio-afwas'); r.value = '80'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); return FE.app.naarDemo(); });
    await a.p.waitForTimeout(500);
    gelijk([await a.p.evaluate(function () { return FE.app.demoOpen; }), (await bewaard(a))[0]], [true, NORMAAL], 'het voorbeeld krijgt jouw prioriteiten niet');
    await a.p.evaluate(function () { FE.app.naarEigen(); });
    await a.p.waitForFunction(function () { return !FE.app.demoOpen; });
    gelijk(await bewaard(a), ['100 30 60 80 60 65 75', '100 30 60 80 60 65 75'], 'in je eigen week is het bewaard');
    await a.p.reload();
    await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && !FE.app.demoOpen; });
    await a.scherm('Prioriteiten');
    await schuif(a, 'variatie', 90);
    gelijk(await a.p.locator('[data-focus="prio-terug"]').count(), 1, 'hier kun je terug');
    await a.p.evaluate(function () { return FE.app.naarDemo(); });
    await a.scherm('Prioriteiten');
    gelijk([await standen(a), await a.p.locator('[data-focus="prio-terug"]').count()], [NORMAAL, 0], 'in het voorbeeld is er niets om terug te zetten');
    await a.c.close();
  });

  await stap('K18 De schuiven leggen zichzelf uit: wat doet Lekker eten op 0, en waarom verandert er soms niets. Alles past op een kleine telefoon', async function () {
    const a = await maak('prio-smal', Object.assign({}, telefoon, { viewport: { width: 320, height: 568 } }));
    await a.open();
    await a.begin();
    await a.scherm('Prioriteiten');
    const let0 = function () { return a.p.locator('[data-telt="niet"]:visible').count(); };
    gelijk(await let0(), 0, 'eerst geen melding');
    await schuif(a, 'smaak', 0);
    gelijk(await let0(), 2, 'bij Hoe vaak en bij Lekker staat dat het niet meetelt');
    await schuif(a, 'smaak', 75);
    gelijk(await let0(), 0, 'melding weg');
    await metWeek(a);
    await a.scherm('Prioriteiten');
    await schuif(a, 'kosten', 95);
    const t = await a.tekst('.live');
    eis(/^Hetzelfde menu blijft het beste: € \d+,\d\d\. Zet Kosten laag houden lager, dan krijgt de rest meer ruimte\.$/.test(t), t);
    await a.scherm('Weekmenu');
    gelijk(await a.p.locator('.voorstel').count(), 0, 'hetzelfde menu is geen voorstel');
    await a.scherm('Prioriteiten');
    gelijk([await a.p.locator('.gevolg').isVisible(), await a.p.locator('[data-focus="prio-terug"]').count(), await a.p.locator('#prio-kosten').inputValue()], [false, 0, '95'], 'dit is vanaf nu het begin');
    await a.past('Prioriteiten');
    const boven = function (s) { return a.p.locator(s).first().evaluate(function (e) { return Math.round(e.getBoundingClientRect().top); }); };
    await a.klik('ga-lekker');
    await a.p.waitForTimeout(100);
    eis(Math.abs(await boven('#lekker-kop')) < 60, 'de knop Lekker springt naar je lijstje: ' + await boven('#lekker-kop'));
    const klein = await a.p.evaluate(function () { return Array.from(document.querySelectorAll('#scherm-smaak button, #scherm-smaak input')).filter(function (e) { const r = e.getBoundingClientRect(); return r.width && r.height < 43.5 && !e.classList.contains('klein') && e.type !== 'checkbox' && !(e.classList.contains('tekst') && e.closest('p')); }).map(function (e) { return (e.textContent || e.id) + ' ' + Math.round(e.getBoundingClientRect().height); }); });
    gelijk(klein, [], 'knoppen groot genoeg voor je duim');
    await a.c.close();
  });

  await klaar();
})();
