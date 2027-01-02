/* Het menu “Meer”: je weken, Google Sheets, reservekopie en het voorbeeld. */
(function (FE) {
  'use strict';

  const { datum, samenvoegen } = FE.kern;
  const { el, knop, venster, toast, download } = FE.schermen.dom;

  function regel(titel, uitleg, klik) { return knop([titel, el('span', null, uitleg)], '', klik); }

  async function reservekopie(app) {
    const kopie = await app.eigen.opslag.exporteer(app.eigen.wr);
    if (!kopie.bewerkingen.length) { toast('Je hebt nog geen eigen gegevens'); return; }
    download('fridge-economics-' + datum.vandaag() + '.json', kopie);
  }

  function open(app) {
    venster('Meer', function (v) {
      const naar = function (f) { return function () { v.sluit(); f(); }; };
      return el('div', { class: 'menu' },
        regel('Mijn weken', 'Wat je echt kocht, kookte en betaalde', naar(function () { FE.schermen.weken.open(app); })),
        regel('Mijn prioriteiten', 'Wat vind je belangrijk, en wat eet je graag?', naar(function () { app.kiesScherm('smaak'); })),
        regel('Recepten', 'Zoek een gerecht of blader door de gerechten die de app kent', naar(function () { FE.schermen.receptenboek.open(app); })),
        regel('Mijn smaak & keuken', 'Je vaste instellingen: smaak, dieet, moeite en keukenspullen', naar(function () { FE.schermen.profiel.open(app); })),
        regel('Google Sheets', app.verbinding.status().tekst, naar(function () { app.naarEigen(); FE.schermen.google.open(app); })),
        app.demoOpen
          ? [regel('Mijn eigen week', 'Je eigen weekmenu, boodschappen en voorraad', naar(app.naarEigen)),
            regel('Herstel het voorbeeld', 'Begin opnieuw met de verzonnen gegevens', naar(app.herstelDemo)),
            regel('Klein rekenvoorbeeld', 'Twee pasta’s, om te zien hoe de kassabon rekent', naar(app.naarPasta))]
          : regel('Bekijk het voorbeeld', 'Verzonnen gegevens, los van je eigen week', naar(app.naarDemo)),
        regel('Reservekopie downloaden', 'Een JSON-bestand met je eigen gegevens', function () { reservekopie(app); }),
        regel('Reservekopie terugzetten', 'Voegt toe wat hier ontbreekt en verdubbelt niets', naar(function () { kiesKopie(app); })),
        regel('Herstelkopieën', 'Automatisch gemaakt vóór samenvoegen of herlezen', naar(function () { toonHerstel(app); })),
        regel('Gegevens verwijderen', 'Op dit apparaat, op al je apparaten, of je spreadsheet', naar(function () { toonVerwijderen(app); })),
        el('p', { class: 'klein' }, 'Versie ' + FE.versie + ', fase ' + FE.fase + ' van 7'));
    });
  }

  /** Drie verschillende dingen, die de app nooit door elkaar haalt. */
  function toonVerwijderen(app) {
    const { invullen, weekmenu } = FE.gegevens;
    let vraag = false;
    FE.schermen.velden.levend(function (w) {
      const stand = app.blad().stand;
      const n = weekmenu.profielRecords(stand).length;
      const gekoppeld = app.eigen.werkruimte && app.eigen.werkruimte.gekoppeld;
      return { titel: 'Gegevens verwijderen', delen: [
        el('section', null, el('h3', null, 'Stoppen op dit apparaat'),
          el('p', null, gekoppeld ? 'Ontkoppel dit apparaat. Je spreadsheet en je andere apparaten blijven zoals ze zijn.' : 'Dit apparaat is niet gekoppeld. Je gegevens staan alleen hier.'),
          gekoppeld ? knop('Naar Google Sheets om te ontkoppelen', '', function () { w.sluit(); app.naarEigen(); FE.schermen.google.open(app); }) : null),
        el('section', null, el('h3', null, 'Iets verwijderen op al je apparaten'),
          el('p', null, 'Een boodschap, voorraad of eigen ontbijt verwijder je op de plek waar je die wijzigt. Een heel weekmenu verwijder je bij Week instellen. In de spreadsheet blijft in de geschiedenis staan dat het er was.'),
          vraag ? el('div', { class: 'kader waarschuwing' }, el('p', null, 'Je smaak, dieet, grenzen, standaard prioriteiten en keukenspullen verdwijnen. Je weekmenu’s blijven staan.'), el('div', { class: 'knoppen' },
            knop('Ja, verwijder mijn eetprofiel', 'hoofd', async function () {
              if (await app.wijzig(function (blad) { return blad.voerUit(weekmenu.profielRecords(blad.stand).map(invullen.weg)); })) { vraag = false; toast('Eetprofiel verwijderd'); w.teken(); }
            }), knop('Nee, bewaar', '', function () { vraag = false; w.teken(); })))
            : knop(n ? 'Verwijder mijn eetprofiel' : 'Je hebt nog geen eigen eetprofiel', '', function () { vraag = true; w.teken(); }, { disabled: !n })),
        el('section', null, el('h3', null, 'De spreadsheet zelf'),
          el('p', null, 'Die verwijder je zelf in Google Drive. De app gooit je bestand nooit weg. Ontkoppel eerst je apparaten, dan blijven je gegevens daar bruikbaar.'))
      ] };
    });
  }

  function kiesKopie(app) {
    const invoer = el('input', { type: 'file', accept: '.json,application/json', onchange: async function () {
      if (!invoer.files[0]) return;
      try { bevestig(app, app.eigen.opslag.leesKopie(await invoer.files[0].text())); } catch (e) { melding(e.message); }
    } });
    invoer.click();
  }

  function melding(tekst) {
    venster('Dat lukte niet', function () { return el('p', { role: 'alert' }, tekst); });
  }

  function bevestig(app, kopie) {
    const eigen = app.eigen;
    const t = samenvoegen.telling(samenvoegen.leidAf(kopie.bewerkingen));
    venster('Reservekopie terugzetten', function (v) {
      return [
        el('p', null, 'In deze kopie van ' + datum.tijdstip(kopie.gemaakt) + ' staat: ' + FE.schermen.google.inhoudTekst(t) + '.'),
        el('p', null, 'Wat al op dit apparaat staat, blijft staan.'),
        eigen.werkruimte.soort === 'google'
          ? el('p', { class: 'kader' }, 'Nieuwe gegevens uit de kopie gaan ook naar je spreadsheet van ' + eigen.werkruimte.email + '.') : null,
        el('div', { class: 'knoppen' }, knop('Zet terug', 'hoofd', async function () {
          try {
            await eigen.opslag.maakHerstelkopie(eigen.wr, 'Vóór terugzetten van een kopie');
            const n = await eigen.opslag.voegKopieToe(eigen.wr, kopie);
            await eigen.vernieuw();
            eigen.meld();
            v.sluit();
            app.naarEigen();
            app.kiesWeekMetGegevens();
            app.verbinding.planner.naWijziging();
            toast(n ? n + (n === 1 ? ' wijziging' : ' wijzigingen') + ' toegevoegd' : 'Alles uit deze kopie stond er al');
          } catch (e) { v.sluit(); melding(e.message); }
        }), knop('Annuleren', '', v.sluit))
      ];
    });
  }

  async function toonHerstel(app) {
    const lijst = (await app.eigen.opslag.herstelkopieen()).reverse();
    venster('Herstelkopieën', function () {
      if (!lijst.length) return el('p', null, 'Er zijn nog geen herstelkopieën. De app maakt er een voordat je gegevens worden samengevoegd.');
      return [el('p', null, 'De laatste tien blijven op dit apparaat staan. Download een kopie en kies daarna “Reservekopie terugzetten” om haar te gebruiken.'),
        el('div', { class: 'menu' }, lijst.map(function (k) {
          return regel(datum.tijdstip(k.tijd), k.reden, function () {
            download('fridge-economics-herstel-' + k.tijd.slice(0, 16).replace(/[:T]/g, '-') + '.json', k.inhoud);
          });
        }))];
    });
  }

  FE.schermen.meer = { open, reservekopie };
})(FE);
