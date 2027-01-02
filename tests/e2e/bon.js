/*
  Schermtest voor de bouwer: het pastavoorbeeld en je eigen kassabon via de echte knoppen en velden.
  Start: node tests/e2e/bon.js
  Laptop en iPhone-emulatie met een nagebouwde Google. Geen live test en geen echte iPhone.
*/
'use strict';
const { begin, stap, eis, ANNE } = require('./opzet.js');

const recht = function (s) { return s.replace(/\u00a0/g, ' '); };

(async function () {
  const { google, apparaat, iphone, klaar } = await begin();
  const laptop = await apparaat('laptop', { viewport: { width: 1280, height: 800 } });
  const tel = await apparaat('telefoon', iphone);
  const beide = function (doe) { return Promise.all([laptop, tel].map(doe)); };

  // ---------- Aflezen zoals jij het ziet ----------

  const bedragen = async function (a) { return (await a.p.locator('[data-bedrag]').allInnerTexts()).map(recht).join(' | '); };
  const tekst = async function (a, plek) { return recht((await a.p.locator(plek).allInnerTexts()).join('\n')).replace(/[ \t]*\n+[ \t]*/g, '\n').trim(); };
  const gelijk = function (a, b, waar) { eis(a === b, waar + ': verwacht "' + b + '", zag "' + a + '"'); };
  const rest = function (a, id) { return tekst(a, '[data-rest="ingredient:' + id + '"]'); };
  const herstel = async function (a) { await a.knop('Herstel voorbeeld').click(); gelijk(await bedragen(a), '€ 5,90 | € 6,70 | € 7,30', a.naam + ' na herstel'); };

  /** Het kleine rekenvoorbeeld uit fase 2 staat sinds fase 3 onder Meer. */
  const naarPasta = async function (a) {
    await a.status('Voorbeeld');
    await a.knop('Meer').click();
    await a.p.getByRole('button', { name: /^Klein rekenvoorbeeld/ }).click();
  };

  // ---------- Het rekenvoorbeeld ----------

  await stap('B01 Voorbeeld: € 5,90 vrij, € 6,70 AH, € 7,30 Jumbo, met producten per winkel en 400 g penne over', async function () {
    await beide(async function (a) {
      await naarPasta(a);
      gelijk(await bedragen(a), '€ 5,90 | € 6,70 | € 7,30', a.naam);
      gelijk(await tekst(a, '#bon-totaal'), '€ 5,90', 'totaal');
      gelijk(await tekst(a, '[data-winkel=ah]'), 'AH\n2 × Passata 200 g\n€ 4,80\n1+1 gratis\n− € 2,40\nSamen bij AH\n€ 2,40', 'AH');
      gelijk(await tekst(a, '[data-winkel=jumbo]'), 'Jumbo\n1 × Passata 200 g\n€ 1,90\n1 × Penne 500 g\n€ 1,60\nSamen bij Jumbo\n€ 3,50', 'Jumbo');
      gelijk(await rest(a, 'penne'), 'Penne\n400 g', 'over');
      eis((await tekst(a, '.bon-advies')).startsWith('€ 0,80 goedkoper dan alles bij AH.'), 'voordeel');
      await a.foto('demo-590');
    });
  });

  await stap('B02 Voorraad penne naar 300 g: € 4,30 en geen penne over', async function () {
    await beide(async function (a) {
      if (a === laptop) { await a.knop('50 gram meer penne').click(); await a.knop('50 gram meer penne').click(); }
      else await a.p.fill('#proef-penne', '300');
      gelijk(await a.p.inputValue('#proef-penne'), '300', 'veld');
      gelijk(await tekst(a, '#bon-totaal'), '€ 4,30', a.naam);
      gelijk(await rest(a, 'penne'), 'Penne\n0 g', 'over');
      eis(!(await tekst(a, '.bon-winkel')).includes('Penne'), 'geen penne op de bon');
      await a.foto('demo-430');
      await herstel(a);
    });
  });

  await stap('B03 Kaart uit, of een dag na de actie: € 7,30 bij Jumbo', async function () {
    await beide(async function (a) {
      const jumbo = async function (hoe) {
        gelijk(await tekst(a, '#bon-totaal'), '€ 7,30', a.naam + ' ' + hoe);
        gelijk(await a.p.locator('.bon-winkel').count(), 1, 'één winkel');
        eis((await tekst(a, '[data-winkel=jumbo]')).includes('3 × Passata 200 g\n€ 5,70'), 'drie passata bij Jumbo');
        eis((await tekst(a, '.bon-opmerkingen')).includes('telt niet mee'), 'de reden staat erbij');
      };
      await a.p.getByLabel('AH Bonuskaart').click();
      await jumbo('kaart uit');
      await a.foto('demo-730');
      await herstel(a);
      await a.p.getByRole('radio', { name: 'do 7' }).check();
      await jumbo('donderdag');
      await a.p.getByRole('radio', { name: 'wo 6' }).check();
      gelijk(await tekst(a, '#bon-totaal'), '€ 5,90', 'woensdag is de laatste actiedag');
      await herstel(a);
    });
  });

  await stap('B04 Lege, onleesbare of nulprijs geeft nooit € 0,00', async function () {
    const a = laptop;
    for (const x of ['', '0', '0,00', 'abc', '-1', '1,234']) {
      await a.p.fill('[data-prijs="demo:jumbo-penne"]', x);
      gelijk(await bedragen(a), '€ 6,20 | € 6,70 | Niet compleet', 'prijs "' + x + '"');
      eis(await a.p.getAttribute('[data-prijs="demo:jumbo-penne"]', 'aria-invalid') === 'true' && (await tekst(a, '.vak-winkel .fout')).includes('Penne bij Jumbo'), 'uitleg bij het veld');
    }
    await a.p.fill('[data-prijs="demo:ah-penne"]', '');
    gelijk(await bedragen(a), 'Niet compleet | Niet compleet | Niet compleet', 'nergens een prijs');
    eis((await tekst(a, '.bon-papier')).includes('geen prijs'), 'ontbrekende prijs op de bon');
    await a.foto('demo-ongeldig');
    await herstel(a);
    for (const x of ['', '0', 'veel']) {
      await a.p.fill('[data-inhoud="demo:jumbo-passata"]', x);
      gelijk(await bedragen(a), '€ 6,40 | € 6,70 | Niet compleet', 'inhoud "' + x + '"');
    }
    await herstel(a);
    for (const x of ['', '-5', 'x']) {
      await a.p.fill('#proef-penne', x);
      gelijk(await bedragen(a), '– | – | –', 'voorraad "' + x + '"');
      eis(!(await tekst(a, '.bon-papier')).includes('€'), 'geen bedrag zonder geldige voorraad');
    }
    await herstel(a);
  });

  await stap('B05 Prijs en verpakkingsgrootte werken door terwijl je typt, zonder focus te verliezen', async function () {
    const a = tel;
    const veld = a.p.locator('[data-prijs="demo:ah-penne"]');
    await veld.click();
    await veld.fill('');
    await a.p.keyboard.type('1,00');
    gelijk(await a.p.evaluate(function () { return document.activeElement.dataset.prijs; }), 'demo:ah-penne', 'focus');
    gelijk(await bedragen(a), '€ 5,30 | € 5,80 | € 7,30', 'nieuwe prijs');
    await a.p.fill('[data-inhoud="demo:jumbo-passata"]', '600');
    gelijk(await bedragen(a), '€ 2,90 | € 5,80 | € 3,50', 'groter pak');
    await a.p.getByLabel('Alles bij AH').check();
    gelijk(await tekst(a, '#bon-totaal'), '€ 5,80', 'andere bon gekozen');
    gelijk(await a.p.locator('[data-winkel=jumbo]').count(), 0, 'alleen AH op de bon');
    await a.p.getByLabel('Vrij kiezen').check();
    await herstel(a);
  });

  await stap('B06 Kopieer bon geeft dezelfde bedragen', async function () {
    await laptop.c.grantPermissions(['clipboard-read', 'clipboard-write']);
    await laptop.knop('Kopieer bon').click();
    const t = recht(await laptop.p.evaluate(function () { return navigator.clipboard.readText(); }));
    eis(t.includes('€ 5,90') && t.includes('2 × Passata') && t.includes('AH') && t.includes('Jumbo'), t);
  });

  // ---------- Je eigen bon op twee apparaten ----------

  const bewaar = async function (a) { await a.knop('Bewaar').click(); await a.p.locator('dialog').waitFor({ state: 'detached' }); };
  const voegIn = async function (a, knop, velden) {
    await a.knop(knop).click();
    for (const v of velden) {
      const d = a.p.locator('dialog');
      if (v[2]) await d.getByRole('combobox', { name: v[0], exact: true }).selectOption(v[1]); else await d.getByLabel(v[0], { exact: true }).fill(v[1]);
    }
    await bewaar(a);
  };
  const vandaag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date());

  await stap('B07 Eigen week begint leeg: niets uit het voorbeeld komt mee', async function () {
    await laptop.p.fill('#proef-penne', '300');
    await laptop.knop('Mijn eigen week').click();
    await laptop.status('Alleen op dit apparaat');
    await laptop.scherm('Voorraad en bon');
    eis(!/penne|passata/i.test(await tekst(laptop, '#scherm-bon')), 'demo in eigen week');
    gelijk(await bedragen(laptop), '– | – | –', 'geen bedragen');
    await laptop.foto('eigen-leeg');
  });

  await stap('B08 Laptop koppelt en vult voorraad, eetmoment en prijzen in', async function () {
    const a = laptop;
    await a.knop('Koppel Google Sheets').click();
    await a.knop('Kies mijn Google-account').click();
    await a.knop('Maak mijn privéspreadsheet').click();
    await a.status('Bijgewerkt om');
    if (await a.knop('Sluit').count()) await a.knop('Sluit').click();
    await a.knop('Zet in voorraad').click();
    await a.p.getByLabel('Wat heb je in huis?').fill('100 g rijst');
    await a.knop('Kijk na').click();
    gelijk(await a.p.getByLabel('Hoeveelheid van Rijst').inputValue(), '100', 'gelezen hoeveelheid');
    await a.knop('Bewaar in voorraad').click();
    await a.p.locator('dialog').waitFor({ state: 'detached' });
    await voegIn(a, 'Nieuw eetmoment', [['Wat eet je?', 'Curry'], ['Dag', vandaag, 1], ['Aantal eters', '2']]);
    await voegIn(a, 'Ingrediënt erbij voor Curry', [['Wat heb je nodig?', 'Rijst'], ['Hoeveel voor 2', '350']]);
    await voegIn(a, 'Ingrediënt erbij voor Curry', [['Wat heb je nodig?', 'Kokosmelk'], ['Hoeveel voor 2', '750'], ['Eenheid', 'ml', 1]]);
    gelijk(await bedragen(a), 'Niet compleet | Niet compleet | Niet compleet', 'nog zonder prijzen');
    await voegIn(a, 'Vul prijs in voor Rijst bij AH', [['Prijs', '1,80'], ['Inhoud van een pak', '500']]);
    await voegIn(a, 'Vul prijs in voor Rijst bij Jumbo', [['Prijs', '1,95'], ['Inhoud van een pak', '500']]);
    await voegIn(a, 'Vul prijs in voor Kokosmelk bij Jumbo', [['Prijs', '1,20'], ['Inhoud van een pak', '250']]);
    await a.knop('Vul prijs in voor Kokosmelk bij AH').click();
    const d = a.p.locator('dialog');
    await d.getByLabel('Prijs', { exact: true }).fill('0');
    await d.getByLabel('Inhoud van een pak').fill('250');
    await a.knop('Bewaar').click();
    eis((await tekst(a, 'dialog .fout')).length > 5, 'nulprijs geweigerd');
    await d.getByLabel('Prijs', { exact: true }).fill('1,60');
    await d.getByRole('combobox', { name: 'Aanbieding', exact: true }).selectOption('1+1');
    await d.getByLabel('Geldig t/m').fill(vandaag);
    await d.getByLabel('Alleen met AH Bonuskaart').check();
    await d.getByLabel(/Hooguit hoe vaak/).fill('1');
    await a.foto('eigen-prijs');
    await bewaar(a);
    // 3 kokosmelk: zonder kaart 3 × 1,20. Rijst 180.
    gelijk(await bedragen(a), '€ 5,40 | € 6,60 | € 5,55', 'zonder kaart');
    await a.p.getByLabel('AH Bonuskaart').click();
    await a.p.waitForFunction(function () { return document.querySelector('[data-bedrag=vrij]').textContent.includes('4,60'); });
    gelijk(await bedragen(a), '€ 4,60 | € 5,00 | € 5,55', 'met kaart');
    await a.verstuurd();
    await a.foto('eigen-bon');
  });

  await stap('B09 Telefoon toont dezelfde bon. Hoeveelheid daar wijzigen geeft op de laptop dezelfde bon', async function () {
    await tel.knop('Koppel Google Sheets').tap();
    await tel.knop('Kies mijn Google-account').tap();
    await tel.status('Bijgewerkt om');
    if (await tel.knop('Sluit').count()) await tel.knop('Sluit').tap();
    await tel.scherm('Voorraad en bon');
    await tel.p.locator('#bon-totaal').waitFor();
    gelijk(await bedragen(tel), '€ 4,60 | € 5,00 | € 5,55', 'telefoon');
    gelijk(await tekst(tel, '.bon-papier'), await tekst(laptop, '.bon-papier'), 'hele bon');
    await tel.foto('eigen-bon');
    await tel.knop('Rijst in huis wijzigen').tap();
    await tel.p.getByLabel('Hoeveel is er nu?').fill('400');
    await tel.foto('eigen-voorraad');
    await bewaar(tel);
    gelijk(await bedragen(tel), '€ 2,80 | € 3,20 | € 3,60', 'genoeg rijst');
    await tel.verstuurd();
    await laptop.nu();
    await laptop.p.waitForFunction(function () { return document.querySelector('[data-bedrag=vrij]').textContent.includes('2,80'); });
    gelijk(await tekst(laptop, '.bon-papier'), await tekst(tel, '.bon-papier'), 'hele bon na wijziging');
    await laptop.knop('Curry wijzigen').click();
    await laptop.p.getByLabel('Aantal eters').fill('4');
    await bewaar(laptop);
    await laptop.verstuurd();
    await tel.nu();
    await tel.p.waitForFunction(function () { return document.querySelector('.eetmoment small').textContent === 'voor 4'; });
    gelijk(await bedragen(tel), '€ 8,20 | € 9,80 | € 9,15', 'vier eters: 700 g rijst, 1500 ml kokosmelk');
    gelijk(await tekst(tel, '.bon-papier'), await tekst(laptop, '.bon-papier'), 'hele bon na extra eters');
  });

  await stap('B10 Eigen bon blijft offline en na herladen, en de app opent op het laatst gebruikte scherm', async function () {
    await tel.p.evaluate(function () { return navigator.serviceWorker.ready; });
    await tel.zetOffline(true);
    await tel.p.reload();
    await tel.p.locator('#bon-totaal').waitFor();
    gelijk(await bedragen(tel), '€ 8,20 | € 9,80 | € 9,15', 'offline');
    eis(await tel.p.evaluate(function () { return document.querySelectorAll('#scherm-bon .kastplek svg path').length > 5; }), 'getekende koelkast offline');
    await tel.zetOffline(false);
  });

  await stap('B11 Spelen met het voorbeeld verstuurt niets en komt niet in de Sheet of bij je eigen gegevens', async function () {
    const schrijf = function () { return google.logboek.filter(function (x) { return x.methode === 'POST'; }).length; };
    const voor = schrijf();
    const eigen = await tekst(laptop, '.bon-papier');
    await laptop.knop('Meer').click();
    await laptop.p.getByRole('button', { name: /^Bekijk het voorbeeld/ }).click();
    gelijk(await bedragen(laptop), '€ 29,42 | € 30,43 | € 32,57', 'het voorbeeld opent met de werkweek');
    await naarPasta(laptop);
    gelijk(await bedragen(laptop), '€ 5,90 | € 6,70 | € 7,30', 'het rekenvoorbeeld begint altijd vers');
    await laptop.p.fill('#proef-penne', '300');
    await laptop.p.getByLabel('AH Bonuskaart').click();
    await laptop.p.waitForTimeout(1800);
    eis(schrijf() === voor, 'er is iets verstuurd');
    eis(!/penne|passata|demo/i.test(JSON.stringify(Array.from(google.bestanden.values()))), 'demo in de Sheet');
    await laptop.knop('Mijn eigen week').click();
    await laptop.scherm('Voorraad en bon');
    gelijk(await tekst(laptop, '.bon-papier'), eigen, 'eigen bon ongewijzigd');
  });

  await stap('B12 Past op smalle schermen, met knoppen van minstens 44 pixels en leesbare velden', async function () {
    const smal = await apparaat('smal', { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
    await naarPasta(smal);
    const meet = function (a) {
      return a.p.evaluate(function () {
        const zicht = function (e) { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const naam = function (e) { return e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30); };
        const klein = Array.from(document.querySelectorAll('#scherm-bon button, .schermen button, .onderbalk button, #scherm-bon .dagen label, #scherm-bon .schakelaar, #scherm-bon .bon-keuze label'))
          .filter(zicht).filter(function (e) { return e.getBoundingClientRect().height < (e.matches('.bonknop') && matchMedia('(pointer: fine)').matches ? 24 : 43.5); }).map(naam); // met de muis mag een regel op de bon zo hoog zijn als de regel zelf
        const zoom = Array.from(document.querySelectorAll('#scherm-bon input:not([type=radio]):not([type=checkbox]), #scherm-bon select')).filter(zicht)
          .filter(function (e) { return parseFloat(getComputedStyle(e).fontSize) < 16; }).map(naam);
        const zonder = Array.from(document.querySelectorAll('#scherm-bon input, #scherm-bon select')).filter(function (e) { return !e.labels.length && !e.getAttribute('aria-label'); }).length;
        const w = document.documentElement;
        return { klein: klein, zoom: zoom, zonder: zonder, breed: w.scrollWidth - w.clientWidth };
      });
    };
    for (const a of [smal, tel, laptop]) {
      const m = await meet(a);
      eis(!m.klein.length && !m.zoom.length && !m.zonder && m.breed <= 0, a.naam + ' ' + JSON.stringify(m));
    }
    await smal.foto('demo');
    await smal.c.close();
  });

  await klaar();
})();
