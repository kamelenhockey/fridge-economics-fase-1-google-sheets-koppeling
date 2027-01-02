/*
  Schermtest voor de bouwer: het weekmenu, de zeven schuifregelaars en de budgetvergelijking via de echte knoppen en velden.
  Start: node tests/e2e/week.js menu   en tegelijk   node tests/e2e/week.js keuze   en   node tests/e2e/week.js samen
  "menu" en "keuze" gebruiken het voorbeeld op laptop en iPhone-emulatie. "samen" synchroniseert twee apparaten met een nagebouwde Google.
  Geen live test en geen echte iPhone.
*/
'use strict';
const { begin, stap, eis } = require('./opzet.js');
const DEEL = process.argv[2] || 'menu';
const recht = function (s) { return s.replace(/\u00a0/g, ' ').trim(); };

(async function () {
  const { google, apparaat, iphone, klaar } = await begin();

  // ---------- Bedienen en aflezen zoals jij het doet ----------

  const gelijk = function (a, b, waar) { eis(a === b || JSON.stringify(a) === JSON.stringify(b), waar + ': verwacht "' + b + '", zag "' + a + '"'); };
  const breid = function (a) {
    a.tekst = async function (plek) { return recht((await a.p.locator(plek).allInnerTexts()).join('\n')).replace(/[ \t]*\n+[ \t]*/g, '\n'); };
    a.bedragen = async function () { return (await a.p.locator('[data-bedrag]').allInnerTexts()).map(recht).join(' | '); };
    a.op = function (focus) { return a.p.locator('[data-focus="' + focus + '"]'); };
    a.klik = async function (focus) { await a.op(focus).click(); };
    a.maal = function (id) { return a.p.locator('[data-moment="' + id + '"]'); };
    a.naam = function (id) { return a.tekst('[data-moment="' + id + '"] .maal-naam'); };
    a.menu = async function () { return (await a.p.locator('.maal .maal-naam').allInnerTexts()).join(' | '); };
    a.telling = function () { return a.tekst('#telling'); };
    /** Op de laptop staat wat er over is op de bon, op de telefoon bovenaan. De rest van de bon is gelijk. */
    a.bonZonderBudget = async function () { const b = await a.p.locator('.bon-papier #budgetregel').count() ? await a.tekst('#budgetregel') : null; const t = await a.tekst('.bon-papier'); return b ? t.replace(b + '\n', '') : t; };
    /** De telling volgt zodra je keuze bewaard is. Wacht daar kort op en vergelijk dan pas. */
    a.telt = async function (begin) {
      await a.p.waitForFunction(function (t) { return document.getElementById('telling').textContent.replace(/\u00a0/g, ' ').startsWith(t); }, begin, { timeout: 4000 }).catch(function () {});
      const t = await a.telling();
      eis(t.startsWith(begin), 'telling is ' + t + ' en moest zijn ' + begin);
    };
    a.sluit = async function () { await a.p.locator('dialog').getByRole('button', { name: 'Sluit', exact: true }).click(); await a.p.locator('dialog').waitFor({ state: 'detached' }); };
    a.weg = function () { return a.p.locator('dialog').waitFor({ state: 'detached' }); };
    a.dlg = function (naam) { return a.p.locator('dialog').getByRole('button', { name: naam, exact: true }); };
    a.uitgezocht = function () { return a.p.waitForFunction(function () { return !document.querySelector('.zoekt') && !FE.app.voorstel.bezig; }, null, { timeout: 20000 }); };
    /** "Week instellen" bewaart eerst en zoekt daarna gerechten voor nieuwe plekken. */
    a.pasInstellingToe = async function () {
      await a.klik('toepassen');
      await a.weg();
      await a.p.locator('#toast').getByText('Week ingesteld').waitFor();
      await a.p.waitForTimeout(60);
      await a.uitgezocht();
    };
    a.zoek = async function () { await a.p.waitForTimeout(450); await a.uitgezocht(); }; // lang genoeg om ook te bewaren
    /** Naar het tabblad "Prioriteiten", iets veranderen, en terug naar het weekmenu. Daar staat dan het voorstel. */
    a.prioriteiten = async function (doe) { await a.scherm('Prioriteiten'); await doe(); await a.zoek(); await a.scherm('Weekmenu'); };
    a.gewoon = function () { return a.p.evaluate(function () { const s = FE.gegevens.weekmenu.standaardStanden(FE.app.blad().stand); return FE.plan.wensen.IDS.map(function (id) { return s[id]; }).join(' '); }); };
    a.gekozen = async function () { return (await a.p.locator('.profielen [aria-pressed="true"]').allInnerTexts()).join(); };
    a.voorstelcent = function () { return a.p.evaluate(function () { return FE.app.voorstel.actief.cijfers.cent; }); };
    /** Zet een schuifregelaar zoals slepen dat doet: veel tussenstanden, daarna loslaten. */
    a.sleep = function (id, naar, los) {
      return a.p.evaluate(function (x) {
        const r = document.getElementById('prio-' + x.id);
        const van = Number(r.value);
        const n = Math.abs(x.naar - van) / 5;
        for (let i = 1; i <= n; i++) { r.value = String(van + Math.sign(x.naar - van) * 5 * i); r.dispatchEvent(new Event('input', { bubbles: true })); }
        if (x.los) r.dispatchEvent(new Event('change', { bubbles: true }));
      }, { id: id, naar: naar, los: los !== false });
    };
    a.standen = async function () { return (await a.p.locator('.prioriteit input').evaluateAll(function (l) { return l.map(function (x) { return x.value; }); })).join(' '); };
    a.menubudget = async function (x) { await a.p.fill('#menu-budget', x); await a.p.press('#menu-budget', 'Enter'); await a.p.waitForTimeout(120); };
    a.opnieuw = async function () { await a.knop('Meer').click(); await a.p.getByRole('button', { name: /^Herstel het voorbeeld/ }).click(); await a.p.waitForFunction(function () { return /15 eetmomenten, 15 porties, 15 keer/.test((document.getElementById('telling') || {}).textContent || ''); }); await a.p.waitForTimeout(80); };
    return a;
  };
  const START = '€ 29,42 | € 30,43 | € 32,57';
  /** Een mislukte stap mag de volgende niet meeslepen: herlaad en begin met een vers voorbeeld. */
  const stapV = function (apparaten) {
    return function (naam, doe) {
      return stap(naam, async function () {
        try { await doe(); } catch (e) {
          await Promise.all(apparaten.map(async function (a) { await a.foto('fout-' + naam.slice(0, 3)); await a.p.reload(); await a.p.waitForTimeout(400); if ((await a.p.locator('#status').textContent()).startsWith('Voorbeeld')) await a.opnieuw().catch(function () {}); else if (await a.p.locator('#naar-menu').count()) await a.scherm('Weekmenu'); }));
          throw e;
        }
      });
    };
  };

  if (DEEL === 'menu') {
    const laptop = breid(await apparaat('laptop', { viewport: { width: 1360, height: 900 } }));
    const tel = breid(await apparaat('telefoon', iphone));
    const beide = function (doe) { return Promise.all([laptop, tel].map(doe)); };
    const doeStap = stapV([laptop, tel]);

    await doeStap('W01 Voorbeeld opent met een volle werkweek: 15 maaltijden voor € 29,42 binnen € 30', async function () {
      await beide(async function (a) {
        await a.status('Voorbeeld');
        await a.p.locator('#telling').waitFor();
        gelijk(await a.p.inputValue('#menu-budget'), '30,00', 'budget');
        await a.telt('15 eetmomenten, 15 porties, 15 keer koken');
        gelijk(await a.bedragen(), START, a.naam);
        gelijk(await a.tekst('#budgetregel'), '€ 0,58 minder dan je budget van € 30,00.', 'ruimte');
        await a.scherm('Voorraad');
        gelijk(await a.tekst('.vak-voorraad [data-partij]:has-text("Penne") [data-aantal]'), '200 g', 'voorraad zichtbaar');
        gelijk(await a.bedragen(), START, 'zelfde bon bij de voorraad');
        await a.scherm('Weekmenu');
      });
    });

    await doeStap('W02 T13 Vier avonden voor 1, 1, 4 en 2 geeft 8 porties. Met ontbijt en lunch 9 en 16, en weer terug', async function () {
      const a = laptop;
      await a.klik('instellen');
      await a.klik('snel-avond');
      for (const id of ['do', 'za', 'zo']) await a.klik('v-' + id + '-diner');
      gelijk(await a.tekst('#instel-telling'), '4 eetmomenten en 4 porties.', 'in het venster');
      await a.klik('toepassen');
      await a.weg();
      const eters = async function (id, n) { await a.maal(id).click(); await a.op('eters-getal').fill(String(n)); await a.op('eters-getal').press('Enter'); await a.p.locator('.gevolg').filter({ hasText: 'De bon' }).waitFor(); await a.sluit(); };
      await eters('wo-diner', 4);
      await eters('vr-diner', 2);
      await a.telt('4 eetmomenten, 8 porties, 4 keer koken');
      const alleenAvond = await a.tekst('.bon-papier');
      await a.klik('instellen');
      for (const id of ['ma-ontbijt', 'di-ontbijt', 'ma-lunch', 'di-lunch', 'wo-lunch']) await a.klik('v-' + id);
      await a.klik('toepassen');
      await a.weg();
      for (const id of ['ma-lunch', 'di-lunch', 'wo-lunch']) await eters(id, 2);
      await a.telt('9 eetmomenten, 16 porties, 9 keer koken');
      eis(await a.tekst('.bon-papier') !== alleenAvond, 'de bon verandert mee');
      await a.klik('instellen');
      await a.klik('s-ontbijt');
      await a.klik('s-lunch');
      await a.klik('toepassen');
      await a.weg();
      await a.telt('4 eetmomenten, 8 porties, 4 keer koken');
      gelijk(await a.tekst('.bon-papier'), alleenAvond, 'zelfde bon als eerst');
      await a.klik('instellen');
      await a.klik('snel-week');
      await a.klik('snel-avond');
      await a.klik('s-diner');
      gelijk(await a.tekst('#instel-telling'), '0 eetmomenten en 0 porties.', 'niets thuis');
      await a.klik('toepassen');
      await a.weg();
      eis((await a.tekst('.bon-papier')).includes('€ 0,00'), 'lege week kost niets: ' + await a.tekst('.bon-papier'));
      await a.opnieuw();
    });

    await doeStap('W03 T15 Alleen naar ontbijt of lunch kijken verandert de bon niet', async function () {
      await beide(async function (a) {
        const bon = await a.tekst('.bon-papier');
        for (const f of ['ontbijt', 'lunch', 'diner']) {
          await a.klik('f-' + f);
          gelijk(String(await a.p.locator('.maal').count()), '5', f);
          gelijk(await a.tekst('.bon-papier'), bon, 'bon bij ' + f);
        }
        await a.klik('f-alles');
        gelijk(String(await a.p.locator('.maal').count()), '15', 'alles');
      });
    });

    await doeStap('W04 T16 "Maak morgen mijn lunch": eerst het verschil, dan één keer koken. Zonder diner volgt een waarschuwing', async function () {
      await beide(async function (a) {
        await a.maal('ma-diner').click();
        await a.p.locator('dialog .optie', { hasText: 'Maak morgen mijn lunch' }).click();
        eis(/Dinsdag lunch is nu wraps met hummus en wortel\. Vervangen door een portie penne met tomatensaus\? De bon wordt € \d+,\d\d/.test(await a.tekst('dialog')), await a.tekst('dialog'));
        gelijk(await a.bedragen(), START, 'nog niets veranderd');
        await a.dlg('Vervang').click();
        await a.p.locator('dialog .gevolg').filter({ hasText: 'De bon' }).waitFor();
        await a.foto('morgen-lunch');
        await a.sluit();
        await a.telt('15 eetmomenten, 15 porties, 14 keer koken');
        gelijk(await a.naam('di-lunch'), 'Restje penne met tomatensaus', 'lunch');
        // Zonder restje blijft er 100 g penne over. De extra portie gebruikt die op, dus er komt geen pak bij.
        eis(!(await a.tekst('.bon-winkel')).includes('Penne'), 'geen tweede aankoop voor dezelfde pasta');
        await a.klik('instellen');
        await a.klik('v-ma-diner');
        eis((await a.tekst('dialog .waarschuwing')).startsWith('Dinsdag lunch is een restje van maandag avondeten.'), 'waarschuwing vooraf');
        await a.klik('toepassen');
        await a.weg();
        await a.p.locator('.fout-melding').waitFor();
        eis(/dinsdag lunch/i.test(await a.tekst('.fout-melding')), 'melding: ' + await a.tekst('.fout-melding'));
        await a.foto('restje-kwijt');
        await a.opnieuw();
      });
    });

    await doeStap('W05 T17 Lunch mee, zonder magnetron en koud te eten: soep valt af. Avond ervoor klaarmaken mag of mag niet', async function () {
      const a = tel;
      await a.maal('wo-lunch').click();
      gelijk(await a.tekst('dialog h3'.concat(' >> nth=0')), 'Tomatensoep met rode linzen', 'soep staat er');
      await a.op('dezekeer').click();
      await a.klik('plek-mee');
      await a.klik('magnetron-nee');
      await a.op('koud').check();
      await a.p.locator('dialog .waarschuwing').first().waitFor();
      await a.klik('alle');
      eis(await a.p.locator('dialog [data-recept^="recept:tomaten-linzensoep"]').count() === 0, 'soep niet te kiezen');
      eis((await a.p.locator('dialog [data-nee="recept:tomaten-linzensoep"]').textContent()).length > 20, 'reden erbij');
      await a.sluit();
      await a.maal('di-ontbijt').click();
      eis((await a.tekst('dialog')).includes('de avond ervoor'), 'staat klaar vanaf de avond ervoor');
      await a.op('dezekeer').click();
      await a.op('g-actief').fill('5');
      await a.op('g-actief').press('Enter');
      gelijk(String(await a.p.locator('dialog .waarschuwing').count()), '0', 'vijf minuten in de ochtend is genoeg');
      await a.op('g-vooraf').uncheck();
      await a.p.locator('dialog .waarschuwing').first().waitFor();
      await a.sluit();
      await a.opnieuw();
    });

    await doeStap('W06 T18 Oven uit en één pit: ovenschotel krijgt een reden, het recept met twee pannen verdwijnt uit de keuzes', async function () {
      const a = laptop;
      await a.knop('Meer').click();
      await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click();
      await a.klik('deel-keuken');
      await a.p.locator('[data-spul=oven] .spul-knop').click();
      for (let i = 0; i < 3; i++) await a.p.locator('[data-spul=kookplaat]').getByRole('button', { name: /één minder/ }).click();
      await a.foto('keuken');
      await a.dlg('Bewaar mijn keuken').click();
      if (await a.p.locator('dialog').count()) await a.sluit();
      await a.p.locator('.fout-melding').first().waitFor();
      eis(/oven/i.test(await a.tekst('.fout-melding')), 'reden: ' + await a.tekst('.fout-melding'));
      await a.maal('vr-diner').click();
      await a.klik('alle');
      const nee = await a.p.locator('dialog .nee-lijst').textContent();
      eis(/Vraagt twee pitten tegelijk, jij hebt er één/.test(nee), 'reden pitten: ' + nee.slice(0, 300));
      eis(await a.p.locator('dialog .optie[data-recept]').count() > 0, 'er is een alternatief');
      await a.sluit();
      await a.opnieuw();
    });

    await doeStap('W07 T19 Hooguit 10 minuten werk en klaar binnen 20: ovenschotel past pas weer bij 50 minuten', async function () {
      const a = laptop;
      await a.maal('vr-diner').click();
      await a.op('dezekeer').click();
      const zet = async function (f, n) { await a.op(f).fill(String(n)); await a.op(f).press('Enter'); await a.p.waitForTimeout(80); };
      await zet('g-actief', 10);
      gelijk(String(await a.p.locator('dialog .waarschuwing').count()), '0', '8 minuten werk past');
      await zet('g-totaal', 20);
      eis(/minuten/.test(await a.tekst('dialog .waarschuwing')), 'wachten duurt te lang');
      await zet('g-totaal', 50);
      gelijk(String(await a.p.locator('dialog .waarschuwing').count()), '0', 'past weer');
      await a.sluit();
      await a.opnieuw();
    });

    await doeStap('W08 T20 Kip nooit: weg uit alle keuzes, restjes en "vanavond", met een melding bij het gerecht dat er al staat', async function () {
      const a = tel;
      await a.knop('Meer').click();
      await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click();
      await a.klik('deel-dieet');
      await a.p.getByLabel('Zoek een ingrediënt').fill('kip');
      for (const n of ['Kipfilet', 'Kipdijfilet']) { await a.p.getByRole('combobox', { name: n, exact: true }).selectOption('nooit'); await a.p.waitForTimeout(80); }
      await a.foto('nooit');
      await a.sluit();
      eis(/Woensdag|kip/i.test(await a.tekst('.fout-melding')), 'melding');
      await a.maal('di-diner').click();
      await a.klik('alle');
      eis(!/kip/i.test((await a.p.locator('dialog .optie[data-recept]').allInnerTexts()).join().replace(/kikker/gi, '')), 'geen kip bij de keuzes');
      await a.sluit();
      await a.klik('vanavond');
      eis(!/kip(filet|shoarma)/i.test(await a.tekst('dialog')), 'geen kip vanavond');
      await a.sluit();
      await a.opnieuw();
    });

    await doeStap('W09 Wisselen: hooguit drie voorstellen met verschil in prijs, werk en vers over. De rest blijft staan', async function () {
      await beide(async function (a) {
        const voor = await a.menu();
        await a.maal('do-diner').click();
        await a.klik('wissel');
        const o = a.p.locator('dialog [data-alternatief]');
        const n = await o.count();
        eis(n >= 1 && n <= 3, n + ' voorstellen');
        for (const t of await o.allInnerTexts()) eis(/(€ \d+,\d\d (goedkoper|duurder)|Zelfde prijs), (\d+ min (meer|minder)|evenveel) werk\./.test(recht(t)) && /over/.test(t), t);
        const naam = await o.first().locator('strong').innerText();
        const beloofd = recht(await o.first().innerText());
        await o.first().click();
        await a.p.locator('dialog [data-focus=wissel]').waitFor();
        const g = await a.tekst('dialog .gevolg');
        await a.sluit();
        const na = (await a.menu()).split(' | ');
        gelijk(await a.naam('do-diner'), naam, 'gewisseld');
        gelijk(String(na.filter(function (x, i) { return x !== voor.split(' | ')[i]; }).length), '1', 'één maaltijd anders');
        const verschil = /€ (\d+,\d\d) (goedkoper|duurder)/.exec(beloofd);
        if (verschil) eis(g.includes('€ ' + verschil[1] + (verschil[2] === 'goedkoper' ? ' minder' : ' meer')), 'beloofd ' + verschil[0] + ', kreeg ' + g);
        await a.klik('ongedaan');
        await a.p.waitForFunction(function (t) { return Array.from(document.querySelectorAll('.maal .maal-naam'), function (x) { return x.innerText; }).join(' | ') === t; }, voor);
        gelijk(await a.bedragen(), START, 'teruggezet');
      });
    });

    await doeStap('W10 Verslepen met de muis op de laptop en verplaatsen met de keuzelijst op de telefoon', async function () {
      const ma = await laptop.naam('ma-diner');
      const wo = await laptop.naam('wo-diner');
      await laptop.klik('klap-meer-keuzes'); // dicht, zoals het begint: dan staan maandag en woensdag samen in beeld
      await laptop.maal('ma-diner').dragTo(laptop.maal('wo-diner'));
      await laptop.p.waitForFunction(function (t) { return document.querySelector('[data-moment=wo-diner] .maal-naam').textContent === t; }, ma);
      gelijk(await laptop.naam('ma-diner'), wo, 'geruild');
      await laptop.klik('klap-meer-keuzes');
      await tel.maal('ma-diner').click();
      await tel.op('verplaats').selectOption('wo-diner');
      await tel.p.locator('dialog .gevolg').filter({ hasText: 'Verplaatst' }).waitFor();
      await tel.sluit();
      gelijk(await tel.naam('wo-diner'), ma, 'telefoon');
      gelijk(await tel.menu(), await laptop.menu(), 'zelfde week');
      gelijk(await tel.bedragen(), await laptop.bedragen(), 'zelfde bon');
      await beide(function (a) { return a.opnieuw(); });
    });

    await doeStap('W11 Recept schaalt mee: 4 personen, hele eieren, en het verschil in verpakkingen, prijs en tijd', async function () {
      const a = tel;
      await a.maal('wo-ontbijt').click();
      await a.op('eters-getal').fill('4');
      await a.op('eters-getal').press('Enter');
      const g = a.p.locator('dialog .gevolg').filter({ hasText: 'De bon wordt' });
      await g.waitFor();
      eis(/De bon wordt € \d+,\d\d, € \d+,\d\d meer\. \d+ verpakking(en)? erbij\. \d+ minuten meer werk\./.test(recht(await g.innerText())), await g.innerText());
      await a.klik('recept');
      const t = await a.tekst('dialog');
      eis(t.includes('Voor 4 porties') && /Eieren\n?\s*\d+ stuks/.test(t), t.slice(0, 500));
      await a.foto('recept');
      await a.sluit();
      await a.opnieuw();
    });

    await doeStap('W12 Wat kan ik vanavond al maken: zonder boodschappen toont alleen wat echt vrij in huis is', async function () {
      await beide(async function (a) {
        await a.klik('vanavond');
        const alle = await a.p.locator('dialog [data-vanavond]').count();
        eis(alle > 3, 'keuzes: ' + alle);
        await a.op('zonder').check();
        const l = a.p.locator('dialog [data-vanavond]');
        for (const t of await l.allInnerTexts()) eis(t.includes('Alles is in huis.'), t);
        eis(await l.count() < alle, 'minder keuzes');
        await a.sluit();
      });
    });

    await doeStap('W13 Eigen vast ontbijt vastleggen, op alle ochtenden zetten en verwijderen zonder de week te breken', async function () {
      const a = laptop;
      await a.knop('Meer').click();
      await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click();
      await a.klik('deel-ontbijt');
      await a.klik('nieuw-ontbijt');
      await a.op('o-naam').fill('Yoghurt met havermout');
      await a.op('o-n0').fill('Halfvolle yoghurt'); await a.op('o-a0').fill('200');
      await a.op('o-n1').fill('Havermout'); await a.op('o-a1').fill('40');
      await a.dlg('Bewaar dit ontbijt').click();
      await a.dlg('Zet in deze week').click();
      await a.weg();
      await a.klik('f-ontbijt');
      gelijk(await a.menu(), Array(5).fill('Yoghurt met havermout').join(' | '), 'vijf ochtenden');
      eis((await a.maal('ma-ontbijt').innerText()).includes('Vast'), 'vastgezet');
      gelijk(await a.p.locator('.afwisseling li').first().innerText(), '5 keer ontbijt, 1 gerecht, 1 keuken', 'afwisseling');
      const bon = await a.tekst('.bon-papier');
      eis(/Halfvolle yoghurt/.test(bon), 'yoghurt op de bon');
      await a.knop('Meer').click();
      await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click();
      await a.klik('deel-ontbijt');
      await a.knop('Yoghurt met havermout verwijderen').click();
      await a.sluit();
      gelijk(await a.tekst('.bon-papier'), bon, 'de week blijft kloppen');
      await a.klik('f-alles');
      await a.opnieuw();
    });

    await doeStap('W14 Winkellijsten: zelfde regels als de bon, vinkjes blijven na herladen, eigen boodschappen blijven staan', async function () {
      await beide(async function (a) {
        const regels = (await a.p.locator('.bon-winkel [data-regel], .bon-winkel .bon-rij').allInnerTexts()).map(recht).filter(function (t) { return /^\d+ ×/.test(t); }).length;
        await a.scherm('Boodschappen');
        gelijk(String(await a.p.locator('.menuregels .regel').count()), String(regels), 'evenveel regels');
        gelijk(await a.tekst('#lijst-titel'), 'Zelf toegevoegd', 'eigen regels apart');
        await a.p.getByLabel('Couscous afvinken').check();
        await a.p.waitForFunction(function () { return /In je mandje: 1 van 12/.test(document.getElementById('menu-lijst').innerText); });
        await a.zetErop('Zout');
        await a.foto('winkellijst');
        await a.p.reload();
        await a.scherm('Boodschappen');
        eis(await a.p.getByLabel('Couscous afvinken').isChecked(), 'vinkje blijft');
        await a.scherm('Weekmenu');
        await a.maal('wo-diner').click();
        await a.klik('wissel');
        await a.p.locator('dialog [data-alternatief]').first().click();
        await a.p.locator('dialog [data-focus=wissel]').waitFor();
        await a.sluit();
        await a.scherm('Boodschappen');
        gelijk(String(await a.p.locator('#lijst .regel').count()), '4', 'drie van het voorbeeld en Zout');
        await a.scherm('Weekmenu');
        await a.opnieuw();
      });
    });

    await doeStap('W15 Weekmenu verwijderen en terugzetten', async function () {
      const a = laptop;
      const voor = await a.menu();
      await a.klik('instellen');
      await a.klik('weg');
      await a.dlg('Ja, verwijder').click();
      await a.p.getByText('Welke maaltijden eet je deze week thuis?').waitFor();
      await a.p.locator('#toast').getByRole('button', { name: 'Ongedaan maken' }).click();
      await a.p.locator('#telling').waitFor();
      gelijk(await a.menu(), voor, 'alles terug');
      gelijk(await a.bedragen(), START, 'zelfde bon');
    });

    await doeStap('W15b Eetprofiel verwijderen zet smaak, dieet en keuken terug. Je weekmenu blijft staan', async function () {
      const a = tel;
      const voor = await a.menu();
      const naar = async function (n) { await a.knop('Meer').click(); await a.p.getByRole('button', { name: n }).click(); };
      await naar(/^Mijn smaak & keuken/);
      await a.klik('deel-dieet');
      await a.klik('dieet-veganistisch');
      await a.sluit();
      eis(await a.p.locator('.fout-rand').count() > 3, 'gerechten met zuivel krijgen een melding');
      await naar(/^Gegevens verwijderen/);
      const t = await a.tekst('dialog');
      eis(/De app gooit je bestand nooit weg/.test(t) && /Stoppen op dit apparaat/.test(t), t);
      await a.dlg('Verwijder mijn eetprofiel').click();
      await a.foto('verwijderen');
      await a.dlg('Ja, verwijder mijn eetprofiel').click();
      await a.p.locator('dialog button:disabled').waitFor();
      await a.sluit();
      gelijk(String(await a.p.locator('.fout-rand').count()), '0', 'geen meldingen meer');
      gelijk(await a.menu(), voor, 'menu');
      gelijk(await a.bedragen(), START, 'bon');
      await a.opnieuw();
    });

    await doeStap('W16 Past op 320 tot 1360 pixels breed, met knoppen van minstens 44 pixels en leesbare velden, ook in elk venster', async function () {
      const smal = breid(await apparaat('smal', { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }));
      await smal.p.locator('#telling').waitFor();
      const meet = function (a) {
        return a.p.evaluate(function () {
          const bak = document.querySelector('dialog') || document.getElementById('scherm-menu');
          const zicht = function (e) { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
          const naam = function (e) { return e.id || e.dataset.focus || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30); };
          const raak = Array.from(bak.querySelectorAll('button, summary, select, input:not([type=checkbox]):not([type=file])')).filter(zicht);
          const klein = raak.filter(function (e) { return e.getBoundingClientRect().height < (e.matches('.bonknop') && matchMedia('(pointer: fine)').matches ? 24 : 43.5) && !(e.classList.contains('tekst') && e.closest('p')); }).map(naam); // met de muis mag een bonregel zo hoog zijn als de regel zelf
          const zoom = raak.filter(function (e) { return /INPUT|SELECT/.test(e.tagName) && e.type !== 'range' && parseFloat(getComputedStyle(e).fontSize) < 16; }).map(naam);
          const zonder = Array.from(bak.querySelectorAll('input, select')).filter(function (e) { return !(e.labels && e.labels.length) && !e.getAttribute('aria-label'); }).map(naam);
          const w = document.documentElement;
          return { klein: klein, zoom: zoom, zonder: zonder, breed: Math.max(w.scrollWidth - w.clientWidth, bak.scrollWidth - bak.clientWidth) };
        });
      };
      const fout = [];
      const kijk = async function (a, waar) { const m = await meet(a); if (m.klein.length || m.zoom.length || m.zonder.length || m.breed > 0) fout.push(a.naam + ' ' + waar + ' ' + JSON.stringify(m)); };
      const wie = function (a) { a.naam = a.naam; return a; };
      await Promise.all([smal, tel, laptop].map(wie).map(async function (a, i) {
        a.naam = ['smal', 'telefoon', 'laptop'][i];
        a.lees = function (id) { return a.tekst('[data-moment="' + id + '"] .maal-naam'); };
        await kijk(a, 'weekmenu');
        await a.scherm('Prioriteiten'); await a.klik('profiel-druk'); await a.zoek(); await kijk(a, 'prioriteiten'); await a.klik('prio-apart'); await kijk(a, 'alleen deze week'); await a.klik('prio-terug'); await a.scherm('Weekmenu');
        await a.maal('wo-lunch').click(); await a.op('dezekeer').click(); await a.klik('plek-mee'); await kijk(a, 'maaltijd');
        for (const d of ['wissel', 'alle', 'recept']) { await a.klik(d); await kijk(a, d); await a.klik('terug'); }
        await a.sluit();
        await a.klik('instellen'); await kijk(a, 'instellen'); await a.sluit();
        await a.klik('budgetten'); await a.p.locator('.verloop').waitFor({ timeout: 20000 }); await kijk(a, 'budgetten'); await a.sluit();
        await a.klik('vanavond'); await kijk(a, 'vanavond'); await a.sluit();
        await a.klik('kosten'); await kijk(a, 'kosten'); await a.sluit();
        await a.knop('Meer').click(); await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click(); await kijk(a, 'profiel');
        for (const d of ['dieet', 'gezond', 'afwisseling', 'moeite', 'ontbijt', 'lunch', 'richt']) { await a.klik('deel-' + d); if (d === 'gezond') await a.klik('doel-diner'); if (d === 'ontbijt') await a.klik('nieuw-ontbijt'); await kijk(a, d); await a.klik('terug'); }
        await a.klik('deel-keuken'); await kijk(a, 'keuken'); await a.dlg('Annuleren').click(); if (await a.p.locator('dialog').count()) await a.sluit();
        await a.knop('Meer').click(); await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click(); await a.klik('deel-smaak'); await a.p.locator('#lekker-zoek').fill('kaas'); await kijk(a, 'lekker');
        await a.p.locator('#lekker-zoek').fill(''); await a.scherm('Voorraad'); await kijk(a, 'voorraad'); await a.scherm('Boodschappen'); await kijk(a, 'boodschappen'); await a.scherm('Weekmenu');
        await a.knop('Meer').click(); await a.p.getByRole('button', { name: /^Gegevens verwijderen/ }).click(); await kijk(a, 'verwijderen');
      }));
      eis(!fout.length, fout.join('\n'));
    });
  }

  if (DEEL === 'keuze') {
    const laptop = breid(await apparaat('laptop', { viewport: { width: 1360, height: 900 } }));
    const tel = breid(await apparaat('telefoon', iphone));
    const beide = function (doe) { return Promise.all([laptop, tel].map(doe)); };
    const doeStap = stapV([laptop, tel]);
    const STANDAARD = '100 70 60 45 60 65 75';
    await doeStap('S01 Schuiven toont meteen een voorstel. Loslaten bewaart je prioriteiten, maar je week blijft staan tot je toepast', async function () {
      await beide(async function (a) {
        await a.p.locator('#telling').waitFor();
        const voor = await a.menu();
        gelijk(await a.tekst('.prioriteiten-knop span'), 'Kosten 100, Lekker 75', 'samenvatting');
        await a.scherm('Prioriteiten');
        gelijk([await a.standen(), await a.gekozen()], [STANDAARD, 'Normaal'], 'beginstanden');
        eis(!(await a.p.locator('.gevolg').isVisible()), 'nog niets veranderd, dus geen balk');
        await a.sleep('kookwerk', 100, false);
        eis((await a.tekst('.live')).length > 10, 'meteen een regel in beeld');
        gelijk(await a.standen(), '100 70 100 45 60 65 75', 'alleen deze greep');
        await a.zoek();
        gelijk([await a.gewoon(), await a.standen()], [STANDAARD, '100 70 100 45 60 65 75'], 'nog niet losgelaten: niets bewaard');
        await a.sleep('kookwerk', 100);
        await a.zoek();
        gelijk([await a.gewoon(), await a.tekst('#profielnaam')], ['100 70 100 45 60 65 75', 'Eigen mix'], 'losgelaten: bewaard');
        eis(/^€ \d+,\d\d in plaats van € 29,42/.test(await a.tekst('.live')), await a.tekst('.live'));
        await a.foto('schuiven');
        await a.klik('balk-voorstel');
        eis(/^€ \d+,\d\d$/.test(await a.tekst('#voorstel-bedrag')), 'bedrag');
        gelijk(await a.tekst('.bon-wissel [data-focus=k-nu] strong'), '€ 29,42', 'je bon van nu blijft zichtbaar');
        await a.klik('k-nu');
        gelijk(await a.bedragen(), START, 'je eigen bon');
        await a.klik('voorstel-terug');
        gelijk([await a.menu(), await a.bedragen()], [voor, START], 'je week is niet veranderd');
        await a.scherm('Prioriteiten');
        await a.klik('prio-terug');
        await a.p.locator('#toast').getByText('Je prioriteiten staan weer zoals ze stonden').waitFor();
        gelijk([await a.standen(), await a.gewoon(), await a.op('prio-terug').count()], [STANDAARD, STANDAARD, 0], 'alles terug');
        eis(!(await a.p.locator('.gevolg').isVisible()), 'balk weg');
        await a.scherm('Weekmenu');
        gelijk([await a.menu(), await a.tekst('.prioriteiten-knop span')], [voor, 'Kosten 100, Lekker 75'], 'ook op het weekmenu');
      });
    });

    await doeStap('S02 Pijltjestoetsen gaan per 5, met zichtbare focus en een waarde die je hoort. Tien stapjes worden één keer bewaard', async function () {
      const a = laptop;
      await a.scherm('Prioriteiten');
      const tel = function () { return a.p.evaluate(function () { return FE.app.blad().opslag.leesBewerkingen('demo').then(function (l) { return l.length; }); }); };
      const voor = await tel();
      await a.p.locator('#prio-afwas').focus();
      for (const t of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) await a.p.keyboard.press(t);
      gelijk(await a.standen(), '100 70 60 50 60 65 75', 'per vijf');
      const f = await a.p.evaluate(function () { const e = document.activeElement; const s = getComputedStyle(e); return { id: e.id, rand: s.outlineStyle + ' ' + s.outlineWidth, naam: e.labels[0].textContent, tekst: e.getAttribute('aria-valuetext'), min: e.min, max: e.max, stap: e.step }; });
      eis(f.id === 'prio-afwas' && /solid 3px/.test(f.rand) && f.naam === 'Weinig afwas' && f.tekst === '50 van 100' && f.min + f.max + f.stap === '01005', JSON.stringify(f));
      await a.zoek();
      gelijk(await a.p.evaluate(function () { return document.activeElement.id; }), 'prio-afwas', 'focus blijft na het zoeken');
      const n = await tel() - voor;
      eis(n >= 1 && n <= 2, 'je gewone prioriteiten en die van deze week, elk één keer: ' + n);
      await a.klik('prio-terug');
      await a.scherm('Weekmenu');
    });

    await doeStap('S03 T23 Snelle weekprofielen zetten precies de afgesproken zeven waarden', async function () {
      const a = tel;
      await a.scherm('Prioriteiten');
      const P = { strak: '100 40 25 20 20 80 35', druk: '80 60 100 90 30 50 55', gezond: '75 100 40 35 95 55 70', koelkast: '85 55 45 50 30 100 60', prijs: '100 0 0 0 0 0 0', normaal: STANDAARD };
      const naam = { strak: 'Strak budget', druk: 'Drukke week', gezond: 'Gezond & gevarieerd', koelkast: 'Koelkast leegmaken', prijs: 'Alleen op prijs', normaal: 'Normaal' };
      const bedrag = {};
      for (const k of Object.keys(P)) {
        await a.p.locator('.profielen').getByRole('button', { name: naam[k], exact: true }).click();
        gelijk([await a.standen(), await a.gekozen()], [P[k], naam[k]], 'gekozen');
        await a.zoek();
        bedrag[k] = await a.voorstelcent();
      }
      eis(Object.keys(bedrag).every(function (k) { return bedrag.prijs <= bedrag[k]; }), 'alleen op prijs is het laagst: ' + JSON.stringify(bedrag));
      await a.scherm('Weekmenu');
      gelijk(await a.p.inputValue('#menu-budget'), '30,00', 'budget blijft');
      if (await a.op('voorstel-terug').count()) await a.klik('voorstel-terug');
    });

    await doeStap('S04 T24 Alles op nul: uitleg en laagste bedrag. Daarna alleen variatie omhoog', async function () {
      const a = laptop;
      await a.scherm('Prioriteiten');
      for (const id of ['kosten', 'gezond', 'kookwerk', 'afwas', 'variatie', 'voorraad', 'smaak']) await a.sleep(id, 0);
      await a.zoek();
      gelijk(await a.tekst('#profielnaam'), 'Geen voorkeuren, laagste kassaprijs eerst', 'melding');
      const laagst = await a.voorstelcent();
      await a.sleep('variatie', 80);
      await a.zoek();
      gelijk(await a.standen(), '0 0 0 0 80 0 0', 'zes andere grepen');
      eis(await a.voorstelcent() >= laagst, 'nooit goedkoper dan het laagste');
      await a.klik('prio-terug');
      await a.scherm('Weekmenu');
      await a.klik('goedkoopste');
      await a.uitgezocht();
      gelijk(await a.voorstelcent(), laagst, 'zelfde als "Toon goedkoopste gevonden week"');
      await a.klik('voorstel-terug');
    });

    await doeStap('S05 T26 Snel heen en weer slepen eindigt altijd bij de laatste stand', async function () {
      const a = laptop;
      const uitkomst = async function () { await a.zoek(); return a.p.evaluate(function () { const x = FE.app.voorstel.actief; return JSON.stringify([x.cijfers.cent, x.wissels]); }); };
      await a.scherm('Prioriteiten');
      await a.sleep('gezond', 100); await a.sleep('smaak', 0);
      const goed = await uitkomst();
      await a.klik('prio-terug'); await a.zoek();
      for (const x of [[0, 100], [90, 20], [15, 85], [100, 0]]) { await a.sleep('gezond', x[0]); await a.sleep('smaak', x[1]); await a.p.waitForTimeout(25); }
      gelijk(await uitkomst(), goed, 'zelfde uitkomst als in één keer');
      gelijk([await a.standen(), await a.gewoon()], ['100 100 60 45 60 65 0', '100 100 60 45 60 65 0'], 'en dat is wat er bewaard is');
      await a.klik('prio-terug');
      await a.scherm('Weekmenu');
    });

    await doeStap('S06 T26 Week 1 op Drukke week, week 2 op Strak budget: los van elkaar, ook na herladen', async function () {
      await beide(async function (a) {
        await a.prioriteiten(async function () { await a.klik('prio-apart'); await a.klik('profiel-druk'); });
        await a.klik('voorstel-toepassen');
        await a.p.locator('#toast').getByText('Weekmenu bijgewerkt').waitFor();
        await a.knop('Volgende week').click();
        await a.p.getByText('Neem vorige week over').click();
        await a.p.locator('#toast').getByText('Vorige week overgenomen').waitFor();
        await a.p.locator('#telling').waitFor();
        gelijk(await a.tekst('.prioriteiten-knop span'), 'Kookwerk 100, Afwas 90', 'overgenomen');
        await a.prioriteiten(async function () { eis((await a.tekst('.geldt')).startsWith('Dit geldt alleen voor week 2.'), await a.tekst('.geldt')); await a.klik('profiel-budget'); });
        gelijk(await a.tekst('.prioriteiten-knop span'), 'Kosten 100, Voorraad 80', 'week 2');
        await a.p.reload();
        await a.p.locator('#telling').waitFor();
        gelijk(await a.tekst('.prioriteiten-knop span'), 'Kookwerk 100, Afwas 90', 'week 1');
        await a.knop('Volgende week').click();
        gelijk(await a.tekst('.prioriteiten-knop span'), 'Kosten 100, Voorraad 80', 'week 2');
        await a.knop('Vorige week').click();
        await a.knop('Vorige week').click();
        gelijk(await a.tekst('.planner-titel h1'), 'Week 53', 'over de jaarwisseling');
        gelijk(await a.gewoon(), STANDAARD, 'je gewone prioriteiten bleven staan');
        await a.scherm('Prioriteiten');
        gelijk([await a.standen(), await a.p.locator('.geldt').isVisible()], [STANDAARD, false], 'een lege week volgt je gewone prioriteiten');
        await a.scherm('Weekmenu');
        await a.knop('Volgende week').click();
        await a.opnieuw();
      });
    });

    await doeStap('S07 T09 Woensdag vast, ander budget, optimaliseren: woensdag blijft. Te laag budget is geen succes', async function () {
      const a = laptop;
      await a.maal('wo-diner').click();
      await a.op('vast').check();
      await a.sluit();
      const wo = await a.naam('wo-diner');
      await a.menubudget('20');
      eis((await a.tekst('#budgetregel')).includes('boven je budget van € 20,00'), 'eerlijk te duur');
      await a.klik('optimaliseer');
      await a.uitgezocht();
      gelijk(await a.naam('wo-diner'), wo, 'woensdag in het voorstel');
      gelijk(String(await a.p.locator('[data-moment="wo-diner"].anders').count()), '0', 'niet gewijzigd');
      eis(Number((await a.tekst('#voorstel-bedrag')).replace(/\D/g, '')) <= 2000, 'binnen € 20');
      await a.klik('voorstel-toepassen');
      await a.p.waitForFunction(function () { return !document.querySelector('.voorstel'); });
      gelijk(await a.naam('wo-diner'), wo, 'woensdag na toepassen');
      await a.menubudget('5');
      await a.klik('optimaliseer');
      await a.uitgezocht();
      const t = await a.tekst('.voorstel');
      eis(/Geen passend menu gevonden binnen € 5,00\. Dit is het voordeligste complete menu dat we vonden, € \d+,\d\d boven je budget\./.test(t), t);
      await a.p.getByText('Dit zou helpen').waitFor({ timeout: 20000 });
      eis(await a.p.locator('.voorstel .punten li').count() >= 1, 'concrete aanpassingen');
      await a.foto('te-duur');
      await a.klik('voorstel-terug');
      await a.opnieuw();
    });

    await doeStap('S08 T33 Budgetten vergelijken: bedrag en budget per optie, wat het verschil oplevert, en annuleren verandert niets', async function () {
      await beide(async function (a) {
        await a.menubudget('18');
        await a.prioriteiten(async function () { await a.klik('profiel-druk'); await a.p.locator('#prio-kosten').fill('20'); }); // let je minder op de kosten, dan levert meer budget echt iets op
        await a.klik('voorstel-toepassen');
        await a.p.locator('#toast').getByText('Weekmenu bijgewerkt').waitFor();
        const voor = await a.menu();
        const bon = await a.bedragen();
        await a.klik('budgetten');
        await a.p.locator('.verloop').waitFor({ timeout: 25000 });
        const kern = await a.tekst('#kernzin');
        const m = /^Voor € (\d+,\d\d) extra: .+\. Je hebt er een budget van € (\d+,\d\d) voor nodig\.$/.exec(kern);
        eis(m, kern);
        const c = function (s) { return Number(s.replace(/\D/g, '')); };
        const eigen = c(await a.tekst('[data-budget="1800"] strong'));
        gelijk(String(c(m[2]) - eigen), String(c(m[1])), 'verschil klopt');
        eis(eigen <= 1800 && c(m[2]) > 1800, 'eigen optie past, de betere niet');
        gelijk(await a.tekst('[data-budget="1300"] strong'), 'Lukt niet', '€ 5 minder');
        eis(await a.op('toepassen').innerText().then(function (t) { return /^Zet mijn budget op € \d+,\d\d en pas toe$/.test(recht(t)); }), 'hoger budget alleen met een duidelijke knop');
        await a.foto('budgetten');
        const totaal = async function () { return a.tekst('.vergelijk tbody tr:first-child td:last-child'); };
        await a.p.locator('.verloop').evaluate(function (e) { e.scrollIntoView({ block: 'center' }); });
        const plek = await a.p.locator('.verloop .punt').last().locator('.stip').boundingBox();
        await a.p.mouse.click(plek.x + 1, plek.y + plek.height / 2);
        while (!await a.op('stip-verder').isDisabled()) await a.klik('stip-verder'); // liggen er stippen vlak naast elkaar, dan kom je met de knop bij de laatste
        const duurst = c(await totaal());
        eis(duurst >= c(m[2]), 'klik op de laatste stip: ' + duurst);
        eis(await a.op('stip-verder').isDisabled(), 'niets duurders');
        const langs = [];
        while (!await a.op('stip-terug').isDisabled()) { await a.klik('stip-terug'); langs.push(c(await totaal())); }
        eis(langs.includes(c(m[2])) || duurst === c(m[2]), 'het betere menu staat in de reeks: ' + langs);
        eis(langs.includes(eigen) && langs.every(function (x, i) { return !i || x < langs[i - 1]; }), 'je eigen menu staat in de reeks, van duur naar goedkoop: ' + langs);
        await a.klik('stip-verder');
        eis(c(await totaal()) > langs[langs.length - 1], 'weer verder');
        await a.klik('dag-wo');
        eis((await a.tekst('#koelkast-dag')).length > 10, 'koelkast op woensdag');
        await a.klik('sluiten');
        await a.weg();
        gelijk(await a.menu(), voor, 'menu blijft');
        gelijk(await a.bedragen(), bon, 'bon blijft');
        gelijk(await a.p.inputValue('#menu-budget'), '18,00', 'budget blijft');
        await a.menubudget('30');
        await a.prioriteiten(function () { return a.klik('profiel-standaard'); });
        await a.klik('voorstel-toepassen');
        await a.p.locator('.voorstel').waitFor({ state: 'detached' });
        await a.klik('budgetten');
        await a.p.locator('.verloop').waitFor({ timeout: 25000 });
        eis((await a.tekst('#kernzin')).includes('Met € 5,00 meer vonden we niets beters. Houd het bij dit menu.'), await a.tekst('#kernzin'));
        await a.p.getByLabel('Eigen verschil in euro’s').fill('50');
        await a.p.getByLabel('Eigen verschil in euro’s').press('Tab');
        await a.p.locator('[data-budget="0"]').waitFor({ timeout: 20000 });
        eis(!/−|-\s*€/.test(await a.tekst('.budgetopties')), 'nooit onder nul');
        await a.klik('sluiten');
        await a.opnieuw();
      });
    });

    await doeStap('S09 Hoger budget kiezen, toepassen en ongedaan maken zet menu en budget samen terug', async function () {
      const a = laptop;
      await a.menubudget('18');
      await a.prioriteiten(async function () { await a.klik('profiel-druk'); await a.p.locator('#prio-kosten').fill('20'); }); // let je minder op de kosten, dan levert meer budget echt iets op
      await a.klik('voorstel-toepassen');
      await a.p.locator('#toast').getByText('Weekmenu bijgewerkt').waitFor();
      const voor = await a.menu();
      await a.klik('budgetten');
      await a.p.locator('.verloop').waitFor({ timeout: 25000 });
      await a.klik('toepassen');
      await a.weg();
      await a.p.waitForFunction(function () { return document.getElementById('menu-budget').value !== '18,00'; });
      const n = Number((await a.p.inputValue('#menu-budget')).replace(/\D/g, ''));
      const vrij = Number((await a.bedragen()).split(' | ')[0].replace(/\D/g, ''));
      eis(vrij <= n && n > 1800, 'past: ' + vrij + ' binnen ' + n);
      await a.klik('ongedaan');
      await a.p.waitForFunction(function () { return document.getElementById('menu-budget').value === '18,00'; });
      gelijk(await a.menu(), voor, 'menu terug');
      await a.opnieuw();
    });

    await doeStap('S10 "Waarom deze week?" en "Waar gaat het geld heen?" kloppen met de bon', async function () {
      const a = tel;
      await a.klik('kosten');
      const t = await a.p.locator('dialog .subtotaal span:last-child').allInnerTexts();
      const som = t.reduce(function (n, x) { return n + Number(x.replace(/\D/g, '')); }, 0);
      gelijk(String(som), '2942', 'maaltijden plus rest is het kassabedrag');
      await a.sluit();
      await a.klik('waarom');
      await a.p.locator('dialog .kernzin').waitFor({ timeout: 20000 });
      const k = /kost € (\d+,\d\d)\. Jij betaalt € (\d+,\d\d) meer/.exec(await a.tekst('dialog .kernzin'));
      eis(k && Number(k[1].replace(',', '')) + Number(k[2].replace(',', '')) === 2942, await a.tekst('dialog .kernzin'));
      await a.sluit();
    });

    await doeStap('S11 21 maaltijden: het scherm blijft reageren terwijl de app zoekt', async function () {
      const a = laptop;
      await a.klik('instellen');
      await a.klik('snel-week');
      await a.pasInstellingToe();
      eis(/Met de gerechten die je al had/.test(await a.tekst('.voorstel')), 'eerlijk over de lege plekken: ' + await a.tekst('.voorstel'));
      await a.klik('voorstel-toepassen');
      await a.p.waitForFunction(function () { return /^21 eetmomenten/.test(document.getElementById('telling').textContent); });
      await a.telt('21 eetmomenten');
      await a.p.evaluate(function () {
        window.gat = []; let vorige = performance.now(); window.meten = true;
        (function lus() { const n = performance.now(); window.gat.push(n - vorige); vorige = n; if (window.meten) setTimeout(lus, 0); })();
      });
      const begin = Date.now();
      await a.klik('optimaliseer');
      await a.uitgezocht();
      const duur = Date.now() - begin;
      const g = await a.p.evaluate(function () { window.meten = false; return window.gat.sort(function (x, y) { return y - x; }).slice(0, 5).map(Math.round); });
      console.log('          21 maaltijden: klaar in ' + duur + ' ms, langste blokkades ' + g.join(', ') + ' ms');
      eis(g[0] < 250, 'langste blokkade ' + g[0] + ' ms');
      eis(/^€ \d+,\d\d$/.test(await a.tekst('#voorstel-bedrag')), 'volledig bedrag');
      await a.klik('voorstel-terug');
    });

    await doeStap('S12 Een open voorstel hoort bij één week: ga je naar een andere week, dan vervalt het', async function () {
      const a = tel;
      await a.klik('instellen');
      await a.klik('snel-week');
      await a.pasInstellingToe();
      eis(await a.p.locator('.voorstel').count() === 1, 'voorstel voor de lege plekken');
      await a.knop('Volgende week').click();
      await a.p.getByText('Welke maaltijden eet je deze week thuis?').waitFor();
      gelijk(String(await a.p.locator('.voorstel').count()), '0', 'weg in week 2');
      await a.knop('Vorige week').click();
      eis((await a.telling()).startsWith('21 eetmomenten'), 'week 1 is bewaard zoals je hem instelde: ' + await a.telling());
      gelijk(String(await a.p.locator('.voorstel').count()), '0', 'en komt niet stilletjes terug');
      await a.klik('goedkoopste');
      await a.uitgezocht();
      await a.scherm('Boodschappen');
      await a.scherm('Weekmenu');
      eis(await a.p.locator('.voorstel').count() === 1, 'blijft staan als je alleen naar je lijst kijkt');
    });
  }

  if (DEEL === 'samen') {
    const laptop = breid(await apparaat('laptop', { viewport: { width: 1360, height: 900 } }));
    const tel = breid(await apparaat('telefoon', iphone));
    const doeStap = stapV([laptop, tel]);
    const schrijf = function () { return google.logboek.filter(function (x) { return x.methode === 'POST'; }).length; };
    const PRIJZEN = [['Penne', '1,10', '500'], ['Passata', '1,30', '500'], ['Uien', '0,90', '500'], ['Knoflook', '0,70', '50'], ['Geraspte kaas', '2,10', '150'], ['Olijfolie', '5,00', '500']];

    await doeStap('G01 Eigen week begint zonder menu en zonder voorbeeldprijzen', async function () {
      await laptop.knop('Mijn eigen week').click();
      await laptop.p.getByText('Welke maaltijden eet je deze week thuis?').waitFor();
      eis(!/€ \d/.test(await laptop.tekst('.bon-papier')), 'geen bedragen');
      await laptop.knop('Koppel Google Sheets').click();
      await laptop.knop('Kies mijn Google-account').click();
      await laptop.knop('Maak mijn privéspreadsheet').click();
      await laptop.status('Bijgewerkt om');
      if (await laptop.knop('Sluit').count()) await laptop.knop('Sluit').click();
    });

    await doeStap('G02 T57 Laptop plant diner voor vier, vastgezet, met een restje als lunch, zeven prioriteiten en echte prijzen', async function () {
      const a = laptop;
      await a.knop('Volgende week').click();
      await a.menubudget('35');
      await a.knop('Zelf kiezen').click();
      for (const id of ['di-diner', 'wo-lunch']) await a.klik('v-' + id);
      await a.pasInstellingToe();
      if (await a.p.locator('.voorstel').count()) await a.klik('voorstel-terug');
      await a.maal('di-diner').click();
      await a.klik('alle');
      await a.p.locator('dialog [data-recept="recept:penne-tomaat"]').click();
      await a.p.locator('dialog [data-focus=wissel]').waitFor();
      await a.op('eters-getal').fill('4');
      await a.op('eters-getal').press('Enter');
      await a.op('eters-terug').waitFor();
      await a.op('vast').check();
      await a.p.locator('dialog .optie', { hasText: 'Maak morgen mijn lunch' }).click();
      if (await a.dlg('Vervang').count()) await a.dlg('Vervang').click();
      await a.p.locator('dialog .optie[aria-pressed=true]', { hasText: 'Tik om los te maken' }).waitFor();
      await a.sluit();
      await a.telt('2 eetmomenten, 5 porties, 1 keer koken');
      gelijk(await a.bedragen(), 'Niet compleet | Niet compleet | Niet compleet', 'zonder prijzen geen totaal');
      eis((await a.tekst('#budgetregel')).startsWith('Nog geen totaal'), 'geen groen bericht');
      await a.scherm('Voorraad');
      for (const x of PRIJZEN) {
        await a.knop('Vul prijs in voor ' + x[0] + ' bij AH').click();
        const d = a.p.locator('dialog');
        await d.getByLabel('Prijs', { exact: true }).fill(x[1]);
        await d.getByLabel('Inhoud van een pak').fill(x[2]);
        await a.dlg('Bewaar').click();
        await a.weg();
      }
      await a.scherm('Weekmenu');
      eis(/^€ \d+,\d\d \| € \d+,\d\d \| Niet compleet$/.test(await a.bedragen()), await a.bedragen());
      await a.scherm('Prioriteiten');
      for (const x of [['kosten', 85], ['gezond', 55], ['kookwerk', 10], ['afwas', 20], ['variatie', 5], ['voorraad', 95], ['smaak', 40]]) await a.sleep(x[0], x[1]);
      await a.zoek();
      eis((await a.tekst('.gevolg .live')).startsWith('Hetzelfde menu blijft het beste'), 'alles staat vast, dus er valt niets te kiezen');
      await a.scherm('Weekmenu');
      gelijk(await a.p.locator('.voorstel').count(), 0, 'zonder wissels geen voorstel');
      await a.p.waitForFunction(function () { return document.querySelector('.prioriteiten-knop span').textContent === 'Voorraad 95, Kosten 85'; });
      await a.verstuurd();
    });

    await doeStap('G03 T57 Telefoon toont precies dezelfde week, bon, winkellijst en prioriteiten, zonder zelf iets te versturen', async function () {
      const a = tel;
      await a.knop('Koppel Google Sheets').tap();
      await a.knop('Kies mijn Google-account').tap();
      await a.status('Bijgewerkt om');
      if (await a.knop('Sluit').count()) await a.knop('Sluit').tap();
      const voor = schrijf();
      await a.scherm('Weekmenu');
      if (await a.knop('Volgende week').count() && !(await a.p.locator('#telling').count())) await a.knop('Volgende week').tap();
      await a.p.locator('#telling').waitFor();
      gelijk(await a.menu(), await laptop.menu(), 'menu');
      gelijk(await a.telling(), await laptop.telling(), 'porties');
      gelijk(await a.bedragen(), await laptop.bedragen(), 'bedragen');
      gelijk(await a.bonZonderBudget(), await laptop.bonZonderBudget(), 'hele bon');
      gelijk(await a.tekst('#budgetregel'), await laptop.tekst('#budgetregel'), 'wat er over is');
      eis((await a.maal('di-diner').innerText()).includes('Vast') && (await a.maal('di-diner').innerText()).includes('4 personen'), 'vast, voor vier');
      gelijk(await a.naam('wo-lunch'), 'Restje penne met tomatensaus', 'restje');
      await a.scherm('Prioriteiten');
      gelijk([await a.standen(), await a.gewoon()], ['85 55 10 20 5 95 40', '85 55 10 20 5 95 40'], 'zeven standen');
      await a.scherm('Weekmenu');
      const lijst = async function (x) { await x.scherm('Boodschappen'); const t = await x.tekst('#menu-lijst'); await x.scherm('Weekmenu'); return t; };
      gelijk(await lijst(a), await lijst(laptop), 'winkellijst');
      await a.p.waitForTimeout(1800);
      gelijk(String(schrijf() - voor), '0', 'niets verstuurd na ontvangen en kijken');
      await a.foto('gedeeld');
    });

    await doeStap('G04 T57 Slepen, zoeken en budgetten vergelijken geven geen gedeelde keuzes. Loslaten deelt alleen je prioriteiten, niet je menu', async function () {
      const a = laptop;
      const voor = schrijf();
      const menu = await a.menu();
      await a.klik('optimaliseer'); await a.uitgezocht(); await a.klik('voorstel-terug');
      await a.klik('budgetten'); await a.p.locator('dialog .kader, dialog .verloop').first().waitFor({ timeout: 20000 }); await a.p.waitForTimeout(600); await a.sluit();
      await a.scherm('Prioriteiten');
      await a.sleep('kosten', 0, false); await a.zoek();
      await a.p.waitForTimeout(1800);
      gelijk(String(schrijf() - voor), '0', 'verstuurd');
      await a.sleep('kosten', 20); await a.sleep('variatie', 100); await a.zoek();
      await a.verstuurd();
      await tel.nu();
      await tel.scherm('Prioriteiten');
      gelijk(await tel.standen(), '20 55 10 20 100 95 40', 'op de telefoon');
      await tel.scherm('Weekmenu');
      gelijk([await a.p.evaluate(function () { return !!FE.app.voorstel.actief; }), await tel.p.locator('.voorstel').count(), await tel.menu()], [true, 0, menu], 'het voorstel blijft op de laptop');
      await a.klik('prio-terug');
      await a.p.waitForTimeout(100);
      await a.scherm('Weekmenu');
      gelijk([await a.menu(), await a.tekst('.prioriteiten-knop span')], [menu, 'Voorraad 95, Kosten 85'], 'terug');
      await a.verstuurd();
    });

    await doeStap('G05 Telefoon wijzigt eters en vinkt af, ook offline. Laptop krijgt dezelfde bon, precies één keer', async function () {
      await tel.p.evaluate(function () { return navigator.serviceWorker.ready; });
      await tel.zetOffline(true);
      await tel.p.reload();
      await tel.p.locator('#telling').waitFor();
      await tel.maal('di-diner').tap();
      await tel.op('eters-getal').fill('2');
      await tel.op('eters-getal').press('Enter');
      await tel.p.waitForFunction(function () { return document.querySelector('[data-focus=eters-getal]').value === '2'; });
      await tel.sluit();
      eis((await tel.telling()).startsWith('2 eetmomenten, 3 porties, 1 keer koken'), await tel.telling());
      await tel.scherm('Boodschappen');
      await tel.p.getByLabel('Passata afvinken').check();
      await tel.scherm('Weekmenu');
      await tel.zetOffline(false);
      await tel.knop('Opnieuw verbinden').tap();
      await tel.verstuurd();
      await laptop.nu();
      await laptop.p.waitForFunction(function () { return /3 porties/.test(document.getElementById('telling').textContent); });
      gelijk(await laptop.bonZonderBudget(), await tel.bonZonderBudget(), 'hele bon');
      await laptop.scherm('Boodschappen');
      eis(await laptop.p.getByLabel('Passata afvinken').isChecked(), 'vinkje');
      await laptop.scherm('Weekmenu');
      const b = Array.from(google.bestanden.keys())[0];
      const rijen = google.blad(b, 'Weekmenu').cellen.map(function (r) { return r.map(function (x) { return x && x.waarde; }); });
      const ids = rijen.slice(1).map(function (r) { return r.find(function (x) { return typeof x === 'string' && /^bew[:-]/.test(x); }) || JSON.stringify(r); });
      gelijk(String(new Set(ids).size), String(ids.length), 'geen dubbele rijen');
    });

    await doeStap('G06 Twee apparaten kiezen voor dezelfde avond iets anders: jij kiest, daarna klopt het op beide', async function () {
      await Promise.all([[laptop, 'recept:groentecurry'], [tel, 'recept:nasi-groente']].map(async function (x) {
        await x[0].klik('instellen');
        if (!(await x[0].op('v-do-diner').isChecked())) await x[0].klik('v-do-diner');
        await x[0].pasInstellingToe();
        if (await x[0].p.locator('.voorstel').count()) await x[0].klik('voorstel-terug');
        await x[0].maal('do-diner').click();
        await x[0].klik('alle');
        await x[0].p.locator('dialog [data-recept="' + x[1] + '"]').click();
        await x[0].p.locator('dialog [data-focus=wissel]').waitFor();
        await x[0].sluit();
      }));
      await laptop.verstuurd(); await tel.verstuurd(); await tel.nu(); await laptop.nu();
      await tel.p.locator('#balk').getByRole('button', { name: /^Controleer 1 verschil/ }).tap();
      const t = await tel.tekst('dialog');
      eis(/donderdag avondeten/.test(t) && /Kikkererwtencurry/.test(t) && /Gebakken rijst/.test(t), t);
      await tel.foto('verschil-menu');
      await tel.p.locator('.keuze', { hasText: 'Kikkererwtencurry' }).tap();
      await tel.verstuurd();
      await laptop.nu();
      for (const a of [laptop, tel]) { await a.status('Bijgewerkt om'); eis((await a.naam('do-diner')).startsWith('Kikkererwtencurry'), a.naam + ': ' + await a.naam('do-diner')); }
      if (await tel.knop('Werk de winkellijst bij').count()) await tel.knop('Werk de winkellijst bij').tap();
      await tel.verstuurd(); await laptop.nu();
      gelijk(await tel.bonZonderBudget(), await laptop.bonZonderBudget(), 'zelfde bon na kiezen');
      gelijk(String(await laptop.knop('Werk de winkellijst bij').count()), '0', 'winkellijst klopt overal');
    });

    await doeStap('G07 Eetprofiel en keuken gaan mee naar het andere apparaat', async function () {
      await laptop.knop('Meer').click();
      await laptop.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).click();
      await laptop.klik('deel-dieet');
      await laptop.klik('dieet-vegetarisch');
      await laptop.klik('terug');
      await laptop.klik('deel-keuken');
      await laptop.p.locator('[data-spul=airfryer] .spul-knop').click();
      await laptop.dlg('Bewaar mijn keuken').click();
      if (await laptop.p.locator('dialog').count()) await laptop.sluit();
      await laptop.scherm('Prioriteiten');
      await laptop.klik('tip-Kip');
      await laptop.scherm('Weekmenu');
      await laptop.verstuurd();
      await tel.nu();
      await tel.knop('Meer').tap();
      await tel.p.locator('dialog[open]').getByRole('button', { name: /^Mijn smaak & keuken/ }).tap();
      const t = await tel.tekst('dialog');
      eis(/Vegetarisch/.test(t) && /Zelf ingesteld/.test(t) && /1 ding op je lijstje/.test(t), t);
      await tel.klik('deel-keuken');
      eis(await tel.p.locator('[data-spul=airfryer].aan').count() === 1, 'airfryer staat aan');
      await tel.dlg('Annuleren').tap();
      if (await tel.p.locator('dialog').count()) await tel.sluit();
    });

    await doeStap('G08 Spelen met het voorbeeldmenu verstuurt niets en komt niet in de Sheet', async function () {
      const a = laptop;
      const eigen = await a.menu();
      const voor = schrijf();
      await a.knop('Meer').click();
      await a.p.getByRole('button', { name: /^Bekijk het voorbeeld/ }).click();
      await a.p.waitForFunction(function () { return /^15 eetmomenten/.test((document.getElementById('telling') || {}).textContent || ''); });
      await a.klik('optimaliseer'); await a.uitgezocht(); await a.klik('voorstel-toepassen');
      await a.p.waitForTimeout(1800);
      gelijk(String(schrijf() - voor), '0', 'verstuurd');
      eis(!JSON.stringify(Array.from(google.bestanden.values())).includes('demo:'), 'geen voorbeeldartikelen in de Sheet');
      await a.knop('Mijn eigen week').click();
      await a.status('Bijgewerkt om');
      gelijk(await a.menu(), eigen, 'eigen week ongewijzigd');
    });

    await doeStap('G09 De spreadsheet is leesbaar: tabblad Weekmenu noemt gerechten en bon', async function () {
      const b = Array.from(google.bestanden.keys())[0];
      const t = JSON.stringify(google.blad(b, 'Weekmenu').cellen);
      eis(/Penne met tomatensaus/i.test(t) && /Bon € /.test(t.replace(/\u00a0/g, ' ')) && /restje van dinsdag avondeten/.test(t), t.slice(0, 600));
    });
  }

  await klaar();
})();
