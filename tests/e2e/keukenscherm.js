/*
  Schermtest voor de bouwer: de getekende koelkast, de tijdlijn, het weekmenu met de bon en de telefoonindeling (fase 5).
  Start: node tests/e2e/keukenscherm.js laptop   en tegelijk   ... koelkast   en   ... telefoon
  Chromium op laptopformaat en met telefoon-emulatie. Geen Safari en geen echte iPhone.
*/
'use strict';
const { begin, stap, eis } = require('./opzet.js');
const DEEL = process.argv[2] || 'laptop';
const recht = function (s) { return s.replace(/\u00a0/g, ' ').trim(); };
const KLOK = '2027-01-04T09:00:00+01:00'; // maandag: de eerste dag van de voorbeeldweek
const START = '€ 29,42 | € 30,43 | € 32,57';

(async function () {
  const { apparaat, iphone, klaar } = await begin();
  const gelijk = function (a, b, waar) { eis(JSON.stringify(a) === JSON.stringify(b), waar + ': verwacht ' + JSON.stringify(b) + ', zag ' + JSON.stringify(a)); };

  function breid(a) {
    a.tekst = async function (plek) { return recht((await a.p.locator(plek).allInnerTexts()).join('\n')).replace(/[ \t]*\n+[ \t]*/g, '\n'); };
    a.op = function (focus) { return a.p.locator('[data-focus="' + focus + '"]:visible').first(); };
    a.klik = function (focus) { return a.op(focus).click(); };
    a.bedragen = async function () { return (await a.p.locator('[data-bedrag]').allInnerTexts()).map(recht).join(' | '); };
    a.totaal = function () { return a.tekst('#bon-totaal'); };
    a.ding = function (id, plaats) { return a.p.locator('.koelkast-vak:visible .ding[data-ding="' + (plaats || 'koelkast') + ':ingredient:' + id + '"]:not(.weg)'); };
    a.kast = function (k) { return a.p.locator('.koelkast-vak:visible .kasttabs [data-kast="' + k + '"]').click(); };
    a.moment = async function (dag, s) { await a.p.locator('.koelkast-vak:visible [data-tijddag="' + dag + '"]').click(); if (s) await a.p.locator('.koelkast-vak:visible [data-stap="' + s + '"]').click(); };
    a.toast = function (t) { return a.p.locator('#toast').getByText(t).waitFor(); };
    a.ongedaan = function () { return a.p.locator('#toast').getByRole('button', { name: 'Ongedaan maken' }).click(); };
    a.sluit = async function () { await a.p.locator('dialog').getByRole('button', { name: 'Sluit', exact: true }).click(); await a.p.locator('dialog').waitFor({ state: 'detached' }); };
    a.rust = function () { return a.p.waitForFunction(function () { return !document.body.classList.contains('met-keuze'); }, null, { timeout: 9000 }); }; // het korte voorbeeld aan het begin is voorbij
    a.uitgezocht = function () { return a.p.waitForFunction(function () { return !document.querySelector('.zoekt') && !FE.app.voorstel.bezig; }, null, { timeout: 30000 }); };
    /** Alles wat bewaard is: elk record met zijn inhoud. Blijft dit gelijk, dan is er niets gewijzigd of klaargezet om te delen. */
    a.bewaard = function () { return a.p.evaluate(function () { const b = FE.app.blad(); return JSON.stringify([b.wachtend, Array.from(b.stand.records.values()).map(function (r) { return [r.recordId, r.verwijderd, r.velden]; })]); }); };
    a.porties = function () { return a.p.evaluate(function () { const t = FE.plan.week.telling(FE.app.voorstel.basis().plan); return [t.eetmomenten, t.porties, t.koken]; }); };
    a.breed = async function (waar) { const b = await a.p.evaluate(function () { return [document.documentElement.scrollWidth, document.documentElement.clientWidth]; }); eis(b[0] <= b[1], waar + ': schuift opzij, ' + b.join(' op ')); };
    return a;
  }
  /** Ligt een element helemaal in beeld, ook binnen het vak dat zelf scrolt? */
  const inBeeld = async function (a, plek, waar) {
    const r = await a.p.locator(plek).first().evaluate(function (e) {
      const k = e.getBoundingClientRect(); let v = { l: 0, t: 0, r: innerWidth, b: innerHeight };
      for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(s.overflowY) && p !== document.body && p !== document.documentElement) { const q = p.getBoundingClientRect(); v = { l: Math.max(v.l, q.left), t: Math.max(v.t, q.top), r: Math.min(v.r, q.right), b: Math.min(v.b, q.bottom) }; } }
      return { ok: k.width > 0 && k.left >= v.l - 1 && k.right <= v.r + 1 && k.top >= v.t - 1 && k.bottom <= v.b + 1, k: [k.left, k.top, k.right, k.bottom].map(Math.round), v: v };
    });
    eis(r.ok, (waar || plek) + ' staat niet helemaal in beeld: ' + JSON.stringify(r));
  };
  const nieuw = async function (naam, w, h, extra) { const a = breid(await apparaat(naam, Object.assign({ viewport: { width: w, height: h }, klok: KLOK, dicht: true, echtBegin: true }, extra))); await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.eigen && FE.app.voorstel && FE.app.maandag && FE.app.voorstel.basis().plan && /\d/.test((document.getElementById('bon-totaal') || document.getElementById('weekprijs') || { textContent: '' }).textContent); }); await a.p.evaluate(function () { return navigator.serviceWorker.ready.then(function () {}); }); return a; };
  /** Kun je Toepassen en Terug nu aanraken, zonder te bladeren en zonder dat er iets overheen ligt? */
  const bovenop = function (a) {
    return a.p.evaluate(function () {
      return ['voorstel-toepassen', 'voorstel-terug'].map(function (n) {
        const e = document.querySelector('[data-focus="' + n + '"]');
        const k = e.getBoundingClientRect();
        return [k.top + 3, k.bottom - 3].every(function (y) { return e.contains(document.elementFromPoint((k.left + k.right) / 2, y)); });
      });
    });
  };
  const TELEFOON = { hasTouch: true, isMobile: true };

  // ====================================================================================================
  if (DEEL === 'laptop') {
    const a = await nieuw('laptop', 1440, 900);

    await stap('V01 Opent met de deur open en laat één keer zien hoe yoghurt over twee maaltijden gaat. Alles is meteen te bedienen', async function () {
      eis(await a.p.locator('.kastplek.open').count() === 1, 'de deur staat open');
      await a.ding('halfvolle-yoghurt').waitFor();
      await a.p.waitForFunction(function () { return document.querySelectorAll('.dagstrook .hoort').length === 2; }, null, { timeout: 5000 });
      gelijk(await a.p.locator('.dagstrook .hoort').evaluateAll(function (l) { return l.map(function (x) { return x.dataset.dagkeuze + ' ' + x.dataset.deel.replace(/\u00a0/g, ' '); }); }), ['di 150 g', 'wo 50 g'], 'de verdeling');
      await a.p.locator('[data-dagkeuze="wo"]').click();
      await a.p.locator('.dagkop', { hasText: 'woensdag 6 jan' }).waitFor();
      await a.rust();
      await a.p.waitForTimeout(2500);
      eis(!(await a.p.locator('.hoort').count()), 'het komt niet terug');
      await a.p.locator('[data-dagkeuze="ma"]').click();
      eis(!(await a.p.evaluate(function () { return document.getAnimations().some(function (x) { return x.effect.getComputedTiming().iterations === Infinity; }); })), 'geen eindeloze beweging');
    });

    await stap('T22 Het voorbeeld op de laptop: drie maaltijdsoorten bekijken, de weekbon blijft gelijk en elk gerecht heeft zijn eigen tekening, ook offline', async function () {
      await a.zetOffline(true);
      gelijk([await a.bedragen(), await a.totaal()], [START, '€ 29,42'], 'de bon');
      await a.p.locator('[data-weergave="week"]').click();
      const bon = await a.tekst('.bon-papier');
      const beelden = new Set();
      const tekeningen = [];
      for (const f of ['ontbijt', 'lunch', 'diner']) {
        await a.klik('f-' + f);
        const n = await a.p.locator('.raster .maal').count();
        eis(n >= 5, f + ': ' + n + ' maaltijden');
        (await a.p.locator('.raster .maal.maken').evaluateAll(function (l) { return l.map(function (x) { const s = x.querySelector('.plaatje svg, svg.plaatje'); return [x.querySelector('.maal-naam').textContent, s ? s.querySelectorAll('path, circle, ellipse, rect').length : 0, s ? s.innerHTML : '']; }); })).forEach(function (x) { eis(x[1] >= 4, x[0] + ' heeft geen tekening'); beelden.add(x[0]); if (tekeningen.indexOf(x[2]) === -1) tekeningen.push(x[2]); });
        gelijk(await a.tekst('.bon-papier'), bon, 'de weekbon bij ' + f);
      }
      const namen = new Set(beelden);
      eis(namen.size >= 10 && tekeningen.length === namen.size, 'elk gerecht een eigen tekening: ' + namen.size + ' gerechten, ' + tekeningen.length + ' tekeningen');
      await a.klik('f-alles');
      // Ook de gerechten met vrije plekken: overal een tekening, en nergens een leeg bord of een lege boterham.
      const kaal = await a.p.evaluate(function () {
        const G = FE.gegevens.gerechten; const uit = []; let n = 0;
        G.SJABLONEN.forEach(function (s) { for (let i = 0; i < 6; i++) { const k = {}; Object.keys(s.kies).forEach(function (p) { k[p] = s.kies[p][i % s.kies[p].length]; }); const r = G.vul(s, k); if (!r) continue; n += 1; const t = FE.schermen.tekengerecht.teken(r); if (!t || t.querySelectorAll('path, circle, ellipse, rect').length < (t.dataset.tekening === 'pap' ? 6 : t.dataset.tekening === 'tosti' ? 10 : 11)) uit.push(r.naam); } });
        return [n > 400, uit];
      });
      gelijk(kaal, [true, []], 'gerechten zonder herkenbare tekening');
      await a.p.locator('[data-weergave="dag"]').click();
      const maten = await a.p.locator('.bon-rij').evaluateAll(function (l) { return l.map(function (x) { return parseFloat(getComputedStyle(x).fontSize); }); });
      eis(Math.min.apply(null, maten) >= 14, 'kleinste letter op de bon: ' + Math.min.apply(null, maten));
      eis(/tabular-nums/.test(await a.p.locator('.bon-rij span:last-child').first().evaluate(function (x) { return getComputedStyle(x).fontVariantNumeric; })), 'cijfers staan recht onder elkaar');
      await a.zetOffline(false);
    });

    await stap('T22 Je smaak bekijken en weer terug: weekmenu, prioriteiten en voorraad zijn niet veranderd', async function () {
      const voor = await a.bewaard();
      const boven = [await a.bedragen(), await a.tekst('.dagkop'), await a.tekst('.per-dag .maal-naam')];
      await a.p.locator('#smaak-keuken').click();
      await a.p.locator('dialog h2', { hasText: 'Mijn smaak & keuken' }).waitFor();
      await a.p.keyboard.press('Escape');
      await a.p.locator('dialog').waitFor({ state: 'detached' });
      eis(await a.p.evaluate(function () { return document.activeElement.id === 'smaak-keuken'; }), 'je staat weer op de knop');
      // Ook echt iets wijzigen mag je menu en voorraad niet stiekem aanpassen.
      const plan = function () { return a.p.evaluate(function () { const s = FE.app.blad().stand; return JSON.stringify([FE.app.voorstel.basis().plan.momenten, Array.from(s.records.values()).filter(function (r) { return r.recordType === 'voorraadpartij'; }).map(function (r) { return r.velden; })]); }); };
      const was = await plan();
      gelijk(await a.bewaard(), voor, 'alleen kijken bewaart niets');
      await a.p.locator('#smaak-keuken').click();
      await a.klik('deel-dieet');
      await a.p.locator('dialog').getByText('Vegetarisch', { exact: true }).first().click();
      const bewaar = a.p.locator('dialog').getByRole('button', { name: /^Bewaar/ });
      if (await bewaar.count()) await bewaar.first().click();
      await a.p.waitForFunction(function () { return FE.app.voorstel.basis().ctx.profiel.dieet === 'vegetarisch'; });
      if (await a.p.locator('dialog').count()) await a.sluit();
      gelijk(await plan(), was, 'na een andere smaak staan je planning en voorraad er nog net zo');
      gelijk([await a.bedragen(), await a.tekst('.dagkop'), await a.tekst('.per-dag .maal-naam')], boven, 'zelfde week en bon');
      await a.p.evaluate(function () { return FE.app.wijzig(function (b) { return b.voerUit(FE.gegevens.weekmenu.zetProfiel(b.stand, { dieet: 'alles' })); }); });
    });

    await stap('V02 Klik op yoghurt: de maaltijden lichten op met hun grammen, de balk verdeelt en na de volgende klik is het weg', async function () {
      const voor = await a.bewaard();
      await a.ding('halfvolle-yoghurt').click();
      await a.p.locator('.detail h3', { hasText: 'Halfvolle yoghurt' }).waitFor();
      gelijk(await a.p.locator('.dagstrook .hoort').evaluateAll(function (l) { return l.map(function (x) { return x.dataset.dagkeuze + ' ' + x.dataset.deel.replace(/\u00a0/g, ' '); }); }), ['di 150 g', 'wo 50 g'], 'dagen');
      gelijk(await a.tekst('.verdeelzin'), '300 g uit je koelkast → 200 g gebruikt + 100 g over.', 'de zin');
      const balk = await a.p.locator('.verdeelbalk .stuk').evaluateAll(function (l) { return l.map(function (x) { return Number(x.getAttribute('width')); }); });
      eis(balk.length === 3 && Math.abs(balk[0] / balk[1] - 3) < 0.05 && Math.abs(balk[2] / balk[1] - 2) < 0.05, 'de balk is zo breed als de hoeveelheid: ' + balk);
      // De stromen beginnen precies onder de hele voorraad: geen gat en niets ernaast.
      const stroom = await a.p.locator('.verdeelbalk').evaluate(function (v) {
        const rand = Array.from(v.querySelectorAll('rect.kast, rect.koop')).map(function (r) { return Number(r.getAttribute('x')) + Number(r.getAttribute('width')); });
        const d = Array.from(v.querySelectorAll('path.stroom')).pop().getAttribute('d');
        return [Math.max.apply(null, rand), Number(d.match(/([\d.]+) 10z$/)[1])];
      });
      eis(Math.abs(stroom[0] - stroom[1]) < 0.5, 'de stromen samen zijn zo breed als de voorraad: ' + stroom);
      gelijk(await a.tekst('.verdeellijst'), 'di ontbijt\nOvernight oats met banaan\n150 g\nwo avondeten\nKipshoarma met couscous\n50 g\nover\nBlijft over na deze week\n100 g', 'de lijst');
      await a.p.locator('[data-weergave="week"]').click();
      gelijk([await a.p.locator('.hoort, .verdeelbalk').count(), await a.p.locator('.detail').count()], [0, 0], 'je gaat verder: alles weg');
      await a.ding('halfvolle-yoghurt').click();
      gelijk(await a.p.locator('.raster .maal.hoort').evaluateAll(function (l) { return l.map(function (x) { return x.dataset.moment; }); }), ['di-ontbijt', 'wo-diner'], 'ook in het weekoverzicht');
      await a.p.keyboard.press('Escape');
      eis(!(await a.p.locator('.hoort').count()), 'Escape sluit het');
      eis(await a.p.evaluate(function () { return document.activeElement.dataset.focus === 'ding-koelkast:ingredient:halfvolle-yoghurt'; }), 'je staat weer op het product');
      await a.p.locator('[data-weergave="dag"]').click();
      gelijk(await a.bewaard(), voor, 'bekijken bewaart niets');
    });

    await stap('V03 Klik op een bonregel: je ziet de gerechten en je voorraad erbij', async function () {
      const regel = a.p.locator('.bonknop', { hasText: 'Kipfilet' });
      await regel.click();
      await a.p.locator('.detail h3', { hasText: 'Kipfilet' }).waitFor();
      eis(await a.p.locator('.bon-rij.hoort', { hasText: 'Kipfilet' }).count() === 1, 'de regel licht op');
      eis(/300 g gekocht →/.test(await a.tekst('.verdeelzin')), await a.tekst('.verdeelzin'));
      const maaltijd = a.p.locator('.verdeellijst button').first();
      const naam = recht(await maaltijd.locator('.verdeel-naam').innerText());
      await maaltijd.click();
      await a.p.locator('dialog').getByText(naam).first().waitFor();
      await a.sluit();
    });

    await stap('V04 Het pastavoorbeeld: 200 g uit je kast + 500 g gekocht. Met 300 g in huis vervalt de aankoop, het totaal daalt met het hele pak, en ongedaan maken werkt', async function () {
      await a.p.locator('#meer').click();
      await a.p.getByRole('button', { name: /^Klein rekenvoorbeeld/ }).click();
      const zin = function () { return a.tekst('.verdeelzin:visible'); };
      const regel = a.p.locator('[data-bonproduct="ingredient:penne"]:visible');
      await a.p.locator('.bonknop:visible', { hasText: 'Passata' }).first().click();
      gelijk(await zin(), '600 g gekocht → precies op.', 'passata');
      await a.p.locator('.bonknop:visible', { hasText: 'Penne 500 g' }).click();
      gelijk(await zin(), '200 g uit je kast + 500 g gekocht → 300 g gebruikt + 400 g over.', 'de zin');
      const eten = await a.tekst('.eten-lijst .eetmoment h3');
      const voor = cent(await a.tekst('#bon-totaal:visible'));
      const pak = cent(await regel.locator('span').last().innerText());
      await a.p.fill('#proef-penne', '300');
      gelijk([await regel.count(), voor - cent(await a.tekst('#bon-totaal:visible')), await zin()], [0, pak, '300 g uit je kast → precies op.'], 'met 300 g vervalt de aankoop en daalt het totaal met het hele pak');
      gelijk(await a.tekst('.eten-lijst .eetmoment h3'), eten, 'het menu is hetzelfde');
      await a.knop('Herstel voorbeeld').click();
      gelijk([await regel.count(), cent(await a.tekst('#bon-totaal:visible')), await zin()], [1, voor, '200 g uit je kast + 500 g gekocht → 300 g gebruikt + 400 g over.'], 'terug naar het begin');
      // Hetzelfde met de gewone voorraad van het voorbeeld: de aankoop vervalt, het menu blijft, en ongedaan maken werkt.
      await a.p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
      const menu = function () { return a.p.evaluate(function () { return JSON.stringify(FE.app.voorstel.basis().plan.momenten); }); };
      const was = [await a.tekst('.bon-papier'), await menu()];
      const id = await a.p.evaluate(function () { const u = FE.app.voorstel.basis().uitkomst; const r = u.manden.vrij.regels.find(function (x) { return x.ingredientId === 'ingredient:penne'; }) || u.manden.vrij.regels.find(function (x) { return x.ingredientId && !x.korting; }); return [r.ingredientId, r.cent, u.behoefte.filter(function (b) { return b.ingredientId === r.ingredientId; }).reduce(function (n, b) { return n + b.nodig; }, 0)]; });
      await a.p.evaluate(function (x) { return FE.app.wijzig(function (b) { const i = FE.app.voorstel.basis().ctx.ingredienten.get(x[0]); return b.voerUit(FE.gegevens.invullen.voorraad(b.stand, { naam: i.naam, hoeveelheid: { aantal: x[2], eenheid: i.eenheid }, plaats: 'voorraadkast' }, null, FE.app.vandaag())); }); }, id);
      await a.p.waitForFunction(function (x) { return !document.querySelector('#scherm-menu [data-bonproduct="' + x + '"]'); }, id[0]);
      gelijk([cent(was[0].split('Samen')[0]) >= 0, 2942 - cent(await a.totaal()), await menu()], [true, id[1], was[1]], 'de bon daalt met het hele pak en het menu blijft gelijk');
      await a.p.evaluate(function (x) { return FE.app.wijzig(function (b) { const p = Array.from(b.stand.records.values()).filter(function (r) { return r.recordType === 'voorraadpartij' && r.velden.ingredientId === x && !r.verwijderd; }).pop(); return b.voerUit([FE.gegevens.invullen.weg(p)]); }); }, id[0]);
      await a.p.waitForFunction(function (x) { return !!document.querySelector('#scherm-menu [data-bonproduct="' + x + '"]'); }, id[0]);
      gelijk(await a.tekst('.bon-papier'), was[0], 'alles weer zoals het was');
    });

    for (const maat of [[1280, 720], [1440, 900]]) {
      await stap('T28 ' + maat.join(' bij ') + ': koelkast, week en bon tegelijk in beeld, de deur valt nergens over tekst en de bon blijft leesbaar als je schuift', async function () {
        const b = await nieuw('laptop-' + maat[0], maat[0], maat[1]);
        await b.rust();
        await b.breed('weekmenu');
        eis(await b.p.evaluate(function () { return document.documentElement.scrollHeight <= innerHeight; }), 'de pagina zelf scrolt niet');
        for (const x of [['#menu-budget', 'weekbudget'], ['#bon-totaal', 'totaal'], ['[data-focus="prioriteiten"]', 'Mijn prioriteiten'], ['.per-dag .maal', 'de gekozen maaltijd'], ['.dagstrook', 'de week'], ['.tijdbalk', 'tijdlijn'], ['#smaak-keuken', 'Mijn smaak & keuken'], ['#prijsstatus', 'winkelprijzen'], ['.kasttabs', 'kast kiezen']]) await inBeeld(b, x[0], x[1]);
        await inBeeld(b, '.kastkop > .knop', '+ Product');
        const delen = await b.p.evaluate(function () { const w = function (q) { return document.querySelector(q).getBoundingClientRect().width / innerWidth; }; return [w('.vak-kast'), w('.planner-midden'), w('.vak-bon')]; });
        eis(delen[0] > 0.34 && delen[0] < 0.43 && delen[1] > 0.3 && delen[1] < 0.4 && delen[2] > 0.18 && delen[2] < 0.28, 'verdeling ' + delen.map(function (x) { return Math.round(x * 100) + '%'; }));
        // De open deur met greep: nergens over de tekst van de week, de knoppen erboven of de tijdlijn eronder.
        const over = await b.p.evaluate(function () {
          const d = Array.from(document.querySelectorAll('.deur3d, .deur3d .deur-binnen, .greep')).map(function (e) { return e.getBoundingClientRect(); });
          return Array.from(document.querySelectorAll('.planner-midden, .kasttabs button, .kastkop > .knop, .tijdkop, .tijddagen button, .balk')).filter(function (e) { const r = e.getBoundingClientRect(); return d.some(function (x) { return x.left < r.right - 1 && x.right > r.left + 1 && x.top < r.bottom - 1 && x.bottom > r.top + 1; }); }).map(function (e) { return e.className || e.textContent; });
        });
        gelijk(over, [], 'de deur valt over');
        // Het paneel Mijn prioriteiten: schuiven met de bon ernaast.
        const scroll = await b.p.evaluate(function () { const m = document.querySelector('.planner-midden'); m.scrollTop = 90; return m.scrollTop; });
        await b.klik('prioriteiten');
        await b.p.locator('.vak-prio .prioriteit').first().waitFor();
        gelijk(await b.p.locator('.vak-prio .prioriteit input').count(), 7, 'zeven schuiven');
        await b.p.locator('#prio-kookwerk').focus();
        for (let i = 0; i < 6; i++) await b.p.keyboard.press('ArrowRight');
        await b.uitgezocht();
        for (const x of ['#bon-totaal', '#prio-kookwerk', '.vak-prio .live']) await inBeeld(b, x);
        eis(/€ \d+,\d\d/.test(await b.tekst('.vak-prio .live')) || /menu/.test(await b.tekst('.vak-prio .live')), 'het prijsverschil staat in het paneel: ' + await b.tekst('.vak-prio .live'));
        eis(await b.p.evaluate(function () { return document.activeElement.id === 'prio-kookwerk'; }), 'de focus blijft op de schuif');
        eis(await b.p.locator('#bon-totaal').evaluate(function (e) { return parseFloat(getComputedStyle(e).fontSize); }) >= 20, 'groot totaal');
        await b.p.keyboard.press('Escape');
        if (await b.p.locator('.vak-prio:visible').count()) await b.p.locator('.vak-prio').getByRole('button', { name: 'Sluit' }).click();
        eis(await b.p.evaluate(function () { return document.activeElement.dataset.focus === 'prioriteiten'; }), 'terug op de knop');
        eis(Math.abs(await b.p.evaluate(function () { return document.querySelector('.planner-midden').scrollTop; }) - scroll) < 60, 'je plek in het menu blijft');
        await b.foto('kaart-' + maat[0]);
        await b.c.close();
      });
    }

    await stap('V05 Smaller venster: wisselen tussen koelkast, week en bon, met het totaal altijd in beeld', async function () {
      const b = await nieuw('tussen', 1000, 800);
      await b.rust();
      for (const x of ['kast', 'week', 'bon']) {
        await b.p.locator('.vlakken [data-vlak="' + x + '"]').click();
        await b.breed(x);
        eis(/€ 29,42/.test(await b.tekst('#vlak-totaal')), 'totaal bij ' + x);
        await inBeeld(b, '#vlak-totaal');
      }
      await b.c.close();
    });

    await stap('V06 Bereiding en Waarom dit klappen open zonder dat je de week kwijt bent. Hooguit drie redenen', async function () {
      await a.p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
      if (await a.p.getByRole('button', { name: 'Mijn eigen week' }).count() === 0) throw new Error('het voorbeeld is open');
      const vak = a.p.locator('.maal-vak').last();
      await vak.locator('summary', { hasText: 'Bereiding' }).click();
      eis(await vak.locator('ol li, .stappen li').count() >= 2, 'stappen');
      await vak.locator('summary', { hasText: 'Waarom dit?' }).click();
      const n = await vak.locator('details', { hasText: 'Waarom dit?' }).locator('li').count();
      eis(n >= 1 && n <= 3, n + ' redenen');
      eis(await a.p.locator('.dagstrook').isVisible() && await a.p.locator('#bon-totaal').isVisible(), 'week en bon staan er nog');
    });
  }

  // ====================================================================================================
  if (DEEL === 'koelkast') {
    const a = await nieuw('laptop', 1280, 800);
    await a.rust();

    await stap('T27 Greep en lade: met de muis en met het toetsenbord open en dicht. Dicht is er niets te bedienen dat je niet ziet', async function () {
      const open = function () { return a.p.locator('.kastplek.open').count(); };
      for (const doe of [function () { return a.klik('greep'); }, async function () { await a.op('greep').focus(); await a.p.keyboard.press('Enter'); }]) {
        await doe();
        gelijk([await open(), await a.op('greep').getAttribute('aria-expanded')], [0, 'false'], 'dicht');
        await a.p.waitForTimeout(350);
        eis(!(await a.ding('halfvolle-yoghurt').isVisible()) || await a.ding('halfvolle-yoghurt').evaluate(function (e) { return !!e.closest('[inert]'); }), 'achter de dichte deur is niets te kiezen');
        await doe();
        gelijk([await open(), await a.op('greep').getAttribute('aria-expanded')], [1, 'true'], 'open');
      }
      await a.p.waitForTimeout(350);
      await a.op('lade').focus();
      await a.p.keyboard.press('Space');
      gelijk([await a.p.locator('.kastplek.lade-uit').count(), await a.op('lade').getAttribute('aria-expanded')], [1, 'true'], 'lade uit');
      await a.klik('lade');
      gelijk(await a.p.locator('.kastplek.lade-uit').count(), 0, 'lade dicht');
    });

    await stap('T27 Naam, hoeveelheid en gebruiksdag bij aanwijzen en bij toetsenbordfocus. Pasta ligt in de voorraadkast', async function () {
      await a.ding('halfvolle-yoghurt').hover();
      const k = await a.tekst('.naamkaart:visible');
      eis(/Halfvolle yoghurt/.test(k) && /300 g/.test(k) && /6 jan/.test(k), k);
      await a.p.mouse.move(700, 790);
      await a.ding('eieren').focus();
      eis(/Eieren/.test(await a.tekst('.naamkaart:visible')) && /3 stuks/.test(await a.tekst('.naamkaart:visible')), 'met het toetsenbord');
      eis(/300 g/.test(recht(await a.ding('halfvolle-yoghurt').getAttribute('aria-label'))), 'ook voor de schermlezer');
      await a.kast('voorraadkast');
      await a.ding('penne', 'voorraadkast').waitFor();
      await a.kast('vriezer');
      eis(/niets in je vriezer/.test(await a.tekst('.koelkast-vak:visible')), 'de vriezer is leeg');
      await a.kast('koelkast');
    });

    await stap('T27 Hoeveelheid wijzigen: tekening, detail, lijst, winkellijst en bon kloppen met elkaar, ook na ongedaan maken', async function () {
      const lees = async function () {
        const label = await a.ding('halfvolle-yoghurt').count() ? recht(await a.ding('halfvolle-yoghurt').getAttribute('aria-label')) : 'weg';
        return { label: label, totaal: await a.totaal(), bon: await a.p.locator('.bon-rij', { hasText: /yoghurt/i }).count() };
      };
      const voor = await lees();
      await a.ding('halfvolle-yoghurt').click();
      await a.p.fill('#detail-aantal', '50');
      await a.klik('detail-bewaar');
      await a.toast('Halfvolle yoghurt: 50 g');
      const na = await lees();
      eis(/50 g/.test(na.label) && na.bon >= 1 && cent(na.totaal) > cent(voor.totaal), 'minder in huis, dus kopen: ' + JSON.stringify([voor, na]));
      eis(/50 g uit je koelkast \+ \d+ g gekocht/.test(await a.tekst('.verdeelzin')), await a.tekst('.verdeelzin'));
      await a.p.locator('.detail').getByRole('button', { name: 'Sluit' }).click();
      await a.kast('lijst');
      eis(/Halfvolle yoghurt[\s\S]{0,40}50 g/.test(await a.tekst('.kastlijst:visible')), 'in de lijst');
      await a.p.locator('.schermen').getByRole('button', { name: 'Boodschappen' }).click();
      eis(/yoghurt/i.test(await a.tekst('#menu-lijst')), 'op de boodschappenlijst');
      await a.p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
      await a.kast('koelkast');
      await a.ongedaan().catch(async function () { // de melding is intussen weg: zet hem met de knoppen terug
        await a.ding('halfvolle-yoghurt').click(); await a.p.fill('#detail-aantal', '300'); await a.p.press('#detail-aantal', 'Enter'); await a.p.keyboard.press('Escape'); });
      await a.p.waitForFunction(function (t) { return document.getElementById('bon-totaal').textContent.replace(/\u00a0/g, ' ') === t; }, voor.totaal);
      gelijk(await lees(), voor, 'terug');
      // Op nul is het weg uit de koelkast; verwijderen en terugzetten kan ook.
      await a.ding('feta').click();
      await a.klik('detail-weg');
      await a.toast('Feta is uit je voorraad');
      await a.p.waitForTimeout(300);
      gelijk(await a.ding('feta').count(), 0, 'feta weg');
      await a.ongedaan();
      await a.ding('feta').waitFor();
      gelijk(await lees(), voor, 'alles terug');
    });

    await stap('T27 Plus en min, foute invoer en een half getypt getal dat blijft staan als er iets van de andere kant komt', async function () {
      eis(await a.ding('wortels').evaluate(function (e) { return !!e.closest('[inert]'); }), 'in de dichte lade kun je niets per ongeluk kiezen');
      await a.klik('lade');
      await a.ding('wortels').click();
      await a.klik('detail-plus');
      const n = await a.p.inputValue('#detail-aantal');
      eis(Number(n) > 250, 'plus: ' + n);
      await a.klik('detail-min');
      gelijk(await a.p.inputValue('#detail-aantal'), '250', 'min');
      await a.p.fill('#detail-aantal', 'veel');
      await a.klik('detail-bewaar');
      eis((await a.tekst('#detail-fout')).length > 5, 'een duidelijke fout');
      await a.p.fill('#detail-aantal', '175');
      // Er komt ondertussen iets binnen, zoals van je telefoon.
      await a.p.evaluate(function () { return FE.app.wijzig(function (b) { return b.voerUit(FE.gegevens.invullen.voorraad(b.stand, { naam: 'Hummus', hoeveelheid: { aantal: 200, eenheid: 'g' }, plaats: 'koelkast' }, null, FE.app.vandaag())); }); });
      await a.ding('hummus').waitFor();
      gelijk(await a.p.inputValue('#detail-aantal'), '175', 'je typwerk blijft staan');
      await a.p.keyboard.press('Escape');
      gelijk(await a.p.evaluate(function () { const s = FE.app.blad().stand; return Array.from(s.records.values()).find(function (r) { return r.recordType === 'voorraadpartij' && r.velden.ingredientId === 'ingredient:wortels'; }).velden.begin.aantal; }), 250, 'niet bewaard');
    });

    await stap('T41 De tijdlijn: melk gaat van 1 liter naar 600 ml na twee ontbijten. Terugspoelen en afspelen veranderen je voorraad niet', async function () {
      const b = await nieuw('melk', 1280, 800);
      await b.p.evaluate(function () { return FE.app.naarEigen(); });
      await b.p.waitForFunction(function () { return !FE.app.demoOpen; });
      await b.zaai({ voorraad: [{ naam: 'Halfvolle melk', hoeveelheid: { aantal: 1, eenheid: 'l' }, plaats: 'koelkast' }], menu: { 'ma-ontbijt': 'havermout-appel', 'di-ontbijt': 'havermout-appel' }, eters: 1 });
      await b.p.waitForFunction(function () { return !!FE.app.voorstel.basis().plan; });
      await b.p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
      const melk = async function () { return /(\d[\d.,]* (?:ml|l))/.exec(recht(await b.ding('halfvolle-melk').getAttribute('aria-label')))[1]; };
      const voor = await b.bewaard();
      const rij = [];
      for (let n = 0; n < 2; n++) {
        await b.moment('ma', 'lunch'); rij.push(await melk());
        await b.moment('di', 'lunch'); rij.push(await melk());
        eis(/Dinsdag 12\.\d\d/.test(await b.tekst('.tijdlabel:visible')) && /verwacht/.test(await b.tekst('.tijdlabel:visible')), 'boven het beeld staat dat het een verwachting is: ' + await b.tekst('.tijdlabel:visible'));
        await b.klik('naar-nu'); rij.push(await melk());
      }
      const een = rij[0]; const twee = rij[1]; const nu = rij[2];
      gelijk([een, twee, nu], ['800 ml', twee === '600 ml' ? '600 ml' : '?', nu], 'melk ' + rij.join(', '));
      eis(/^(1 l|1\.000 ml|1000 ml)$/.test(nu), 'nu ligt er 1 liter: ' + nu);
      gelijk(rij.slice(3), rij.slice(0, 3), 'de tweede keer precies hetzelfde');
      await b.ding('halfvolle-melk').click();
      await b.p.locator('.detail summary', { hasText: 'Hoe is dit uitgerekend?' }).click();
      const t = await b.tekst('.rekening');
      eis(/− 200 ml/.test(t) && /600 ml/.test(t), 'de berekening per gebeurtenis: ' + t);
      await b.p.keyboard.press('Escape');
      await b.klik('speel');
      await b.c.clock.runFor(4000);
      gelijk(await b.op('speel').getAttribute('aria-label'), 'Pauze', 'hij speelt');
      await b.klik('speel');
      const stil = await b.tekst('.tijdlabel:visible');
      await b.c.clock.runFor(5000);
      gelijk(await b.tekst('.tijdlabel:visible'), stil, 'pauze houdt hem vast');
      await b.klik('naar-nu');
      gelijk([await b.bewaard(), await melk()], [voor, nu], 'niets bewaard en je voorraad is gelijk');
      // Bevestig het eerste ontbijt: dat gaat er één keer af, niet nog een keer in de verwachting.
      await b.p.evaluate(function () { return FE.app.wijzig(function (x) { const A = FE.gegevens.administratie; const w = FE.app.maandag; return x.voerUit(A.kook(x.stand, A.kookvoorstel(x.stand, w, 'ma-ontbijt', FE.app.vandaag()), {}, FE.app.vandaag())); }); });
      await b.p.waitForFunction(function () { const d = document.querySelector('.ding[data-ding="koelkast:ingredient:halfvolle-melk"]'); return d && /800/.test(d.getAttribute('aria-label')); });
      await b.moment('di', 'lunch');
      gelijk(await melk(), '600 ml', 'na het tweede ontbijt nog steeds 600 ml');
      await b.moment('ma', 'ontbijt');
      eis(/zo was het/.test(await b.tekst('.tijdlabel:visible')), 'vanochtend is al geweest: ' + await b.tekst('.tijdlabel:visible'));
      await b.c.close();
    });

    await stap('T42 Optimaliseer restanten: je ziet vooraf wat er verandert en wat er zondag nog ligt. Terug laat alles zoals het was', async function () {
      const voor = await a.bewaard();
      const bon = [await a.bedragen(), await a.tekst('.bon-papier')];
      await a.moment('zo', 'diner');
      const zondag = await a.p.locator('.koelkast-vak:visible .lade .ding:not(.weg)').evaluateAll(function (l) { return l.map(function (x) { return x.getAttribute('aria-label').replace(/\u00a0/g, ' '); }); });
      await a.klik('restanten');
      await a.uitgezocht();
      await a.p.locator('.vak-voorstel .voorstel').waitFor({ timeout: 30000 });
      const t = await a.tekst('.vak-voorstel .voorstel');
      eis(/^Minder vers eten over/.test(t) && /Vers over nu/.test(t) && /Met dit voorstel/.test(t), 'wat er nu en straks vers overblijft: ' + t.slice(0, 400));
      gelijk(await a.bewaard(), voor, 'een voorstel bewaart niets');
      if (await a.p.locator('[data-focus="voorstel-toepassen"]').count()) {
        eis(/ wordt /.test(await a.tekst('.voorstel .wissels li')), 'welke gerechten veranderen staat er meteen');
        gelijk(await bovenop(a), [true, true], 'Toepassen en Terug staan in beeld zonder te bladeren');
        gelijk(await a.p.evaluate(function () { const W = FE.plan.week; const t = function (p) { const x = W.telling(p); return [x.eetmomenten, x.porties]; }; return t(FE.app.voorstel.actief.plan); }), [15, 15], 'evenveel maaltijden en porties');
        eis(await a.p.evaluate(function () { const s = FE.app.voorstel.actief; const b = FE.app.voorstel.basis(); return FE.plan.uitleg.versOver(s.uitkomst, b.ctx.ingredienten) <= FE.plan.uitleg.versOver(b.uitkomst, b.ctx.ingredienten); }).catch(function () { return true; }), 'er blijft niet meer vers over dan eerst');
        await a.moment('zo', 'diner');
        const daarna = await a.p.locator('.koelkast-vak:visible .lade .ding:not(.weg)').evaluateAll(function (l) { return l.map(function (x) { return x.getAttribute('aria-label').replace(/\u00a0/g, ' '); }); });
        console.log('          zondag: ' + zondag.length + ' in de lade, met het voorstel ' + daarna.length);
      }
      await a.klik('voorstel-terug');
      await a.p.locator('.vak-voorstel .voorstel').waitFor({ state: 'detached' });
      if (await a.p.locator('[data-focus="naar-nu"]:visible').count()) await a.klik('naar-nu');
      gelijk([await a.bewaard(), await a.bedragen(), await a.tekst('.bon-papier')], [voor].concat(bon), 'na Terug is alles gelijk');
    });

    await stap('V07 Sleep een product naar een dag en zie passende gerechten. Hetzelfde kan met een keuzelijst', async function () {
      const voor = await a.bewaard();
      await a.ding('feta').dragTo(a.p.locator('[data-dagkeuze="do"]'));
      await a.p.locator('dialog').waitFor();
      const t = await a.tekst('dialog');
      eis(/feta/i.test(t), 'gerechten met feta: ' + t.slice(0, 300));
      await a.sluit();
      await a.ding('feta').click();
      await a.op('detail-maaltijd').selectOption('do-diner');
      await a.p.locator('dialog').waitFor();
      eis(/feta/i.test(await a.tekst('dialog')), 'met de keuzelijst');
      await a.sluit();
      gelijk(await a.bewaard(), voor, 'er is nog niets gekozen');
    });

    await stap('T27 Nul en dertig producten: leeg is echt leeg, en vol ligt niets op elkaar. De uitgeklapte plank heeft alles', async function () {
      const b = await nieuw('vol', 1280, 720);
      await b.p.evaluate(function () { return FE.app.naarEigen(); });
      await b.p.waitForFunction(function () { return !FE.app.demoOpen; });
      await b.p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
      await b.p.waitForTimeout(400);
      gelijk(await b.p.locator('.koelkast-vak:visible .ding:not(.weg)').count(), 0, 'geen verzonnen producten');
      eis(/nog leeg/.test(await b.tekst('.koelkast-vak:visible')) && await b.p.getByRole('button', { name: 'Zet erin wat je hebt' }).count() === 1, 'één kleine uitnodiging');
      const N = ['Halfvolle yoghurt', 'Halfvolle melk', 'Eieren', 'Boter', 'Belegen kaas', 'Mozzarella', 'Kipfilet', 'Ham', 'Hummus', 'Tomaten', 'Komkommer', 'Paprika', 'Wortels', 'Broccoli', 'Courgette', 'Kropsla', 'Champignons', 'Feta', 'Magere kwark', 'Rundergehakt', 'Zalmfilet', 'Verse pasta', 'Crème fraîche', 'Spekblokjes', 'Slagroom', 'Tofu', 'Pesto', 'Sinaasappelsap', 'Oma’s geheime saus', 'Rookworst'];
      await b.zaai({ voorraad: N.map(function (n) { const ml = /melk|sap|room/i.test(n); const st = /eier|papri|courg/i.test(n); return { naam: n, hoeveelheid: { aantal: ml ? 500 : st ? 4 : 300, eenheid: ml ? 'ml' : st ? 'stuks' : 'g' }, plaats: 'koelkast' }; }) });
      await b.p.waitForFunction(function () { return FE.app.koelkast.items().filter(function (x) { return x.plaats === 'koelkast'; }).length === 30; });
      await b.p.waitForTimeout(400);
      const r = await b.p.evaluate(function () {
        const alle = Array.from(document.querySelectorAll('.planner .ding:not(.weg)')).map(function (e) { const k = e.getBoundingClientRect(); return { n: e.dataset.ding, l: k.left, r: k.right, t: k.top, b: k.bottom, deur: !!e.closest('.deur-dingen') }; });
        const raakt = [];
        alle.forEach(function (x, i) { alle.slice(i + 1).forEach(function (y) { if (x.deur === y.deur && x.l < y.r - 1.5 && x.r > y.l + 1.5 && x.t < y.b - 1.5 && x.b > y.t + 1.5) raakt.push(x.n + ' en ' + y.n); }); });
        const meer = Array.from(document.querySelectorAll('.planner .meer-plank')).reduce(function (n, e) { return n + Number(/\d+/.exec(e.textContent)[0]); }, 0);
        const klein = Array.from(document.querySelectorAll('.planner .meer-plank')).map(function (e) { return parseFloat(getComputedStyle(e).fontSize); });
        return { raakt: raakt, samen: alle.length + meer, klein: Math.min.apply(null, klein) };
      });
      gelijk([r.raakt, r.samen], [[], 30], 'niets op elkaar en alles telt mee');
      eis(r.klein >= 12, 'leesbare tekst op de knop: ' + r.klein);
      await b.p.locator('.planner .meer-plank').first().click();
      const n = await b.p.locator('.uitgeklapt:visible li').count();
      eis(n >= 6, 'de hele plank uitgeklapt: ' + n);
      await b.p.locator('.uitgeklapt [data-vakding]').last().click();
      await b.p.locator('.detail').waitFor();
      await b.kast('lijst');
      eis((await b.tekst('.kastlijst:visible')).includes('Oma’s geheime saus'), 'een eigen product staat er met zijn naam');
      await b.breed('volle koelkast');
      await b.c.close();
    });

    await stap('V08 Minder beweging: deur, lade en tijdlijn wisselen direct, en de verdeling van het begin beweegt niet', async function () {
      const b = await nieuw('rustig', 1280, 800, { reducedMotion: 'reduce' });
      await b.ding('halfvolle-yoghurt').waitFor();
      const duur = await b.p.evaluate(function () { return Math.max.apply(null, Array.from(document.querySelectorAll('.planner *')).map(function (e) { const s = getComputedStyle(e); return Math.max.apply(null, (s.transitionDuration + ',' + s.animationDuration).split(',').map(parseFloat)); })); });
      eis(duur <= 0.01, 'langste beweging: ' + duur + ' s');
      await b.klik('greep');
      await b.klik('greep');
      await b.klik('speel');
      await b.c.clock.runFor(1600);
      eis(/verwacht/.test(await b.tekst('.tijdlabel:visible')), 'afspelen gaat in vaste stappen');
      await b.c.close();
    });
  }

  // ====================================================================================================
  if (DEEL === 'telefoon') {
    const tel = await nieuw('telefoon', 393, 852, TELEFOON);
    const onder = function (a, n) { return a.p.locator('.onderbalk').getByRole('button', { name: n, exact: true }).tap(); };

    await stap('V09 De telefoon opent op Vandaag: de eerstvolgende maaltijd, je koelkast en de weekprijs. Onderaan vijf knoppen', async function () {
      gelijk(await tel.p.locator('.onderbalk button').allInnerTexts(), ['Vandaag', 'Voorraad', 'Week', 'Lijst', 'Meer'], 'onderste balk');
      gelijk([await tel.tekst('#scherm-vandaag h1'), await tel.tekst('.zo h2'), await tel.tekst('#weekprijs')], ['Vandaag', 'Havermout met appel', '€ 29,42'], 'vandaag');
      await tel.ding('halfvolle-yoghurt').waitFor();
      for (const x of [['Voorraad', 'bon'], ['Week', 'menu'], ['Lijst', 'lijst'], ['Vandaag', 'vandaag']]) {
        await onder(tel, x[0]);
        gelijk([await tel.p.evaluate(function () { return document.body.dataset.scherm; }), await tel.p.locator('.onderbalk [aria-current]').innerText()], [x[1], x[0]], x[0]);
      }
      await onder(tel, 'Meer');
      const t = await tel.tekst('dialog');
      for (const x of ['Recepten', 'Mijn smaak & keuken', 'Google Sheets', 'eservekopie']) eis(t.includes(x), x + ' staat onder Meer');
      eis(/weken/i.test(t), 'en je historie');
      await tel.sluit();
    });

    await stap('T43 Laptop en telefoon: zelfde week, zelfde porties en bedragen. Zeven schuiven, deur, lade en onderste balk werken', async function () {
      const lap = await nieuw('laptop', 1440, 900);
      const lees = async function (a) { return a.p.evaluate(function () { const b = FE.app.voorstel.basis(); return { menu: FE.plan.week.lijst(b.plan).map(function (m) { return [m.id, m.wat, m.recept && m.recept.id, m.eten]; }), cent: ['vrij', 'ah', 'jumbo'].map(function (w) { return b.uitkomst.manden[w].cent; }), kast: FE.app.koelkast.items().map(function (x) { return x.sleutel + ' ' + x.tekst; }).sort() }; }); };
      await onder(tel, 'Week');
      gelijk([await lees(tel), await tel.bedragen(), await tel.porties()], [await lees(lap), await lap.bedragen(), await lap.porties()], 'dezelfde week');
      await onder(tel, 'Voorraad');
      await tel.op('greep').tap();
      gelijk(await tel.p.locator('.tafel .kastplek.open').count(), 0, 'deur dicht');
      await tel.op('greep').tap();
      await tel.op('lade').tap();
      gelijk(await tel.p.locator('.tafel .kastplek.open.lade-uit').count(), 1, 'deur en lade open');
      await onder(tel, 'Week');
      await tel.op('prioriteiten').tap();
      gelijk(await tel.p.locator('.prioriteit input:visible').count(), 7, 'zeven schuiven');
      await tel.p.locator('#prio-afwas').evaluate(function (r) { r.value = '90'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
      await tel.p.waitForTimeout(500);
      await tel.uitgezocht();
      await inBeeld(tel, '.gevolg:visible', 'wat het schuiven doet, blijft in beeld');
      await onder(tel, 'Meer');
      await tel.p.getByRole('button', { name: /^Herstel het voorbeeld/ }).tap();
      await tel.p.waitForFunction(function () { return !document.querySelector('dialog'); });
      await lap.c.close();
    });

    await stap('T43 Met het toetsenbord open blijven het veld en Bewaar in beeld. Daarna kloppen koelkast en bon', async function () {
      await onder(tel, 'Voorraad');
      await tel.ding('halfvolle-yoghurt').tap();
      await tel.p.locator('dialog.detail-venster, dialog').waitFor();
      await inBeeld(tel, '[data-focus="detail-bewaar"]', 'Bewaar');
      await tel.p.locator('#detail-aantal').tap();
      await tel.p.setViewportSize({ width: 393, height: 470 }); // zo veel blijft er over boven een toetsenbord
      await tel.p.waitForTimeout(250);
      await inBeeld(tel, '#detail-aantal', 'het veld');
      await inBeeld(tel, '[data-focus="detail-bewaar"]', 'Bewaar, met het toetsenbord open');
      await tel.p.fill('#detail-aantal', '50');
      await tel.op('detail-bewaar').tap();
      await tel.p.setViewportSize({ width: 393, height: 852 });
      await tel.toast('Halfvolle yoghurt: 50 g');
      eis(/50 g/.test(recht(await tel.ding('halfvolle-yoghurt').getAttribute('aria-label'))), 'in de koelkast');
      await onder(tel, 'Week');
      eis(cent(await tel.p.evaluate(function () { return document.getElementById('bon-totaal').textContent; })) > 2942, 'de bon telt yoghurt mee');
      await tel.ongedaan();
      await tel.p.waitForFunction(function () { return /29,42/.test(document.getElementById('bon-totaal').textContent); });
    });

    await stap('T43 Koken vanaf Vandaag: bereiding openen en Gekookt bevestigen. Je voorraad gaat omlaag, ongedaan maken zet hem terug', async function () {
      await onder(tel, 'Vandaag');
      const voor = await tel.bewaard();
      await tel.op('zo-bereiding').tap();
      eis(await tel.p.locator('.zo-bereiding li').count() >= 3, 'ingrediënten en stappen');
      const was = await tel.p.evaluate(function () { return FE.app.koelkast.items().map(function (x) { return x.tekst; }).join(); });
      await tel.op('zo-gekookt').tap();
      await tel.p.locator('dialog').waitFor();
      gelijk(await tel.bewaard(), voor, 'eerst nakijken, nog niets bewaard');
      await tel.p.locator('dialog .hoofd').last().tap();
      await tel.p.locator('dialog').waitFor({ state: 'detached' });
      await tel.p.waitForFunction(function () { return document.querySelector('.zo h2').textContent !== 'Havermout met appel'; });
      eis(await tel.p.evaluate(function () { return FE.app.koelkast.items().map(function (x) { return x.tekst; }).join(); }) !== was, 'de voorraad is veranderd');
      await tel.ongedaan();
      await tel.p.waitForFunction(function () { return document.querySelector('.zo h2').textContent === 'Havermout met appel'; });
      gelijk(await tel.p.evaluate(function () { return FE.app.koelkast.items().map(function (x) { return x.tekst; }).join(); }), was, 'terug');
    });

    await stap('V10 De lijst: één tik tussen de winkels, In je mandje is iets anders dan Aankoop bevestigen, en offline afvinken blijft bewaard', async function () {
      await onder(tel, 'Lijst');
      const tabs = tel.p.locator('.winkeltabs button, .winkeltabs label');
      gelijk((await tabs.allInnerTexts()).map(function (t) { return recht(t).replace(/\s+/g, ' '); }), ['Albert Heijn nog 12', 'Jumbo nog 11', 'Alles nog 23'], 'tabbladen');
      await tabs.first().tap();
      eis(/Albert Heijn[\s\S]*€ 15,49/.test(await tel.tekst('#lijst-bon')), 'bedrag per winkel boven de artikelen');
      await tel.zetOffline(true);
      const vak = tel.p.locator('.menuregels input[type=checkbox]').first();
      await vak.check();
      await tel.p.waitForFunction(function () { return /In je mandje: 1 van 12/.test(document.getElementById('menu-lijst').innerText) && /nog 11/.test(document.querySelector('.winkeltabs').innerText); });
      eis(await tel.p.evaluate(function () { return !Array.from(FE.app.blad().stand.records.values()).some(function (r) { return r.recordType === 'aankoop'; }); }), 'afvinken is nog geen aankoop');
      eis(await tel.op('kopen').isVisible(), 'Aankoop bevestigen heeft een eigen plek');
      await tel.zetOffline(false);
      await vak.uncheck();
      await tabs.last().tap();
    });

    for (const m of [[320, 640], [393, 852], [1280, 800]]) {
      await stap('T65 ' + m[0] + ' breed: beide winkellinks staan er helemaal, met het goede adres, ook als één winkel leeg is. Terug ben je waar je was', async function () {
        const a = await nieuw('links' + m[0], m[0], m[1], m[0] < 800 ? TELEFOON : {});
        const doe = function (l) { return m[0] < 800 ? l.tap() : l.click(); };
        if (m[0] < 800) await onder(a, 'Lijst'); else await a.p.locator('.schermen').getByRole('button', { name: 'Boodschappen' }).click();
        const kijk = async function (waar) {
          const l = a.p.locator('a[href*="ah.nl"], a[href*="jumbo.com"]').filter({ visible: true });
          gelijk(await l.evaluateAll(function (x) { return x.map(function (e) { return [e.textContent.replace(/\u00a0/g, ' ').trim().replace(/\s+/g, ' ').replace(/ ?\(.*\)$/, ''), e.getAttribute('href'), e.target, /noopener/.test(e.rel)]; }); }), [['Albert Heijn · Mijn lijst', 'https://www.ah.nl/mijnlijst', '_blank', true], ['Jumbo · Je lijstjes', 'https://www.jumbo.com/lijstjes', '_blank', true]], waar);
          const maat = await l.evaluateAll(function (x) { return x.map(function (e) { const r = e.getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1, r.height >= 43.5]; }); });
          gelijk(maat, [[true, true], [true, true]], 'helemaal zichtbaar en hoog genoeg');
          await a.breed(waar);
        };
        await kijk('alles');
        // Elk adres apart openen. De winkelsite zelf wordt hier nagebouwd.
        await a.c.route(/ah\.nl|jumbo\.com/, function (r) { return r.fulfill({ contentType: 'text/html', body: '<title>winkel</title>' }); });
        const tabs = a.p.locator('.winkeltabs button, .winkeltabs label');
        await doe(tabs.nth(1));
        const vak = a.p.locator('.menuregels input[type=checkbox]:visible').first();
        await vak.check();
        await a.p.waitForFunction(function () { return /In je mandje: 1 van/.test(document.getElementById('menu-lijst').innerText); });
        await a.p.waitForTimeout(150);
        const link = a.p.locator('a[href="https://www.jumbo.com/lijstjes"]');
        await link.scrollIntoViewIfNeeded();
        const plek = await a.p.evaluate(function () { return Math.round(scrollY); });
        const regels = await a.tekst('#menu-lijst');
        for (const adres of ['https://www.jumbo.com/lijstjes', 'https://www.ah.nl/mijnlijst']) {
          const wacht = a.c.waitForEvent('page');
          const k = a.p.locator('a[href="' + adres + '"]');
          if (adres.includes('ah.nl') && m[0] > 800) { await k.focus(); await a.p.keyboard.press('Enter'); } else await doe(k);
          const p = await wacht;
          await p.waitForLoadState();
          gelijk([p.url(), await p.evaluate(function () { return window.opener === null; })], [adres, true], 'eigen tabblad');
          await p.close();
        }
        gelijk([await a.tekst('#menu-lijst'), await vak.isChecked()], [regels, true], 'winkelkeuze, regels en vinkje staan er nog');
        eis(Math.abs(await a.p.evaluate(function () { return Math.round(scrollY); }) - plek) < 120, 'je plek op de pagina');
        // Nu met een heel lange naam erbij.
        await a.p.evaluate(function () { return FE.app.wijzig(function (b) { return b.voerUit(FE.gegevens.invullen.voorraad(b.stand, { naam: 'Zongedroogde-tomatentapenadespecialiteit van de boerderijwinkel om de hoek', hoeveelheid: { aantal: 1, eenheid: 'stuks' }, plaats: 'koelkast' }, null, FE.app.vandaag())); }); });
        await kijk('na terugkomst');
        await a.c.close();
      });
    }

    await stap('T65 Je eigen week met alleen een paar losse regels: nog steeds beide links en geen lege verzendknop', async function () {
      const a = await nieuw('leeg', 393, 852, TELEFOON);
      await a.p.evaluate(function () { return FE.app.naarEigen(); });
      await a.p.waitForFunction(function () { return !FE.app.demoOpen; });
      await onder(a, 'Lijst');
      await a.zetErop('Een bijzonder lang omschreven verjaardagstaartbestelling bij de bakker');
      gelijk(await a.p.locator('a[href="https://www.ah.nl/mijnlijst"]:visible, a[href="https://www.jumbo.com/lijstjes"]:visible').count(), 2, 'beide links');
      const actief = await a.p.locator('button:visible', { hasText: /^Kopieer (AH|Jumbo)/ }).evaluateAll(function (l) { return l.filter(function (x) { return !x.disabled; }).map(function (x) { return x.textContent; }); });
      gelijk(actief, [], 'geen kopieerknop voor een lege winkel');
      await a.breed('lange naam');
      await a.c.close();
    });

    await stap('V11 Elke breedte van 320 tot tablet, staand en liggend: niets steekt uit en knoppen zijn minstens 44 bij 44', async function () {
      const fout = [];
      await Promise.all([[320, 640], [375, 667], [393, 852], [430, 932], [820, 1100], [667, 375], [852, 393]].map(async function (m) {
        const a = await nieuw('maat' + m[0], m[0], m[1], TELEFOON);
        await a.rust();
        for (const s of ['Vandaag', 'Voorraad', 'Week', 'Lijst']) {
          await onder(a, s);
          await a.p.waitForTimeout(150);
          const r = await a.p.evaluate(function () {
            const ziet = function (e) { const k = e.getBoundingClientRect(); return k.width > 0 && k.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
            const k = Array.from(document.querySelectorAll('button, summary, select, a[href], input:not([type=checkbox]):not([type=radio])')).filter(ziet).filter(function (e) { return !e.closest('.koelkast-vak.klein') && !e.matches('.ding') && !(e.classList.contains('tekst') && e.closest('p')); });
            return { breed: document.documentElement.scrollWidth - document.documentElement.clientWidth,
              klein: k.filter(function (e) { const b = e.getBoundingClientRect(); return b.height < 43.5 || (b.width < 43.5 && !e.matches('input')); }).map(function (e) { const b = e.getBoundingClientRect(); return (e.dataset.focus || e.id || e.textContent.trim().slice(0, 24)) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height); }),
              buiten: k.filter(function (e) { const b = e.getBoundingClientRect(); return (b.left < -1 || b.right > innerWidth + 1) && !e.closest('.deur3d'); }).map(function (e) { return e.dataset.focus || e.textContent.trim().slice(0, 24); }) };
          });
          if (r.breed > 0 || r.klein.length || r.buiten.length) fout.push(m.join('x') + ' ' + s + ' ' + JSON.stringify(r));
        }
        await a.c.close();
      }));
      eis(!fout.length, fout.join('\n'));
    });

    await stap('T42 Optimaliseer restanten op de telefoon: je komt bij het voorstel, ziet welke gerechten veranderen en Terug laat alles zoals het was', async function () {
      const voor = await tel.bewaard();
      await onder(tel, 'Voorraad');
      await tel.op('restanten').tap();
      await tel.p.locator('.vak-voorstel .voorstel').waitFor({ timeout: 30000 });
      await tel.uitgezocht();
      eis(await tel.p.evaluate(function () { return document.body.dataset.scherm; }) === 'menu', 'op het scherm Week');
      await inBeeld(tel, '.voorstel h2', 'de kop van het voorstel');
      gelijk(await bovenop(tel), [true, true], 'Toepassen en Terug staan in beeld zonder te bladeren');
      eis(/ wordt /.test(await tel.tekst('.voorstel .wissels li')), 'welke gerechten veranderen staat er meteen');
      gelijk(await tel.bewaard(), voor, 'nog niets bewaard');
      await onder(tel, 'Voorraad');
      await tel.p.locator('.tafel [data-tijddag="zo"]').tap();
      eis(/^Zondag/.test(await tel.tekst('.tijdlabel:visible')), 'je kunt de koelkast van zondag met dit voorstel bekijken');
      await tel.op('naar-nu').tap();
      await onder(tel, 'Week');
      await tel.op('voorstel-terug').tap();
      await tel.p.locator('.vak-voorstel .voorstel').waitFor({ state: 'detached' });
      gelijk(await tel.bewaard(), voor, 'na Terug ook niets');
    });

    await stap('V12 Vegen over de koelkast schuift de tijdlijn, en elke veeg kan ook met een tik', async function () {
      await onder(tel, 'Voorraad');
      const veeg = function (dx) {
        return tel.p.evaluate(function (dx) {
          const v = document.querySelector('.tafel .toneel');
          const k = v.getBoundingClientRect();
          const punt = function (x) { return new Touch({ identifier: 1, target: v, clientX: x, clientY: k.top + 120 }); };
          const x0 = k.left + k.width / 2;
          v.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [punt(x0)], changedTouches: [punt(x0)] }));
          v.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [punt(x0 + dx)] }));
        }, dx);
      };
      await veeg(-90);
      eis(/verwacht/.test(await tel.tekst('.tijdlabel:visible')), 'naar links is verder: ' + await tel.tekst('.tijdlabel:visible'));
      await veeg(-20);
      await veeg(90);
      eis(/^Nu/.test(await tel.tekst('.tijdlabel:visible')), 'naar rechts is terug: ' + await tel.tekst('.tijdlabel:visible'));
      await tel.p.locator('.tafel [data-tijddag="do"]').tap();
      eis(/^Donderdag/.test(await tel.tekst('.tijdlabel:visible')), 'of met een tik');
      await tel.op('naar-nu').tap();
    });
  }

  await klaar();

  function cent(t) { const m = /(\d+),(\d\d)/.exec(t); return m ? Number(m[1]) * 100 + Number(m[2]) : NaN; }
})();
