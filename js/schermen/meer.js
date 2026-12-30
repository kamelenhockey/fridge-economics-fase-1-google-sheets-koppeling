/* Het menu “Meer”: Google Sheets, reservekopie en het voorbeeld. */
(function (FE) {
  'use strict';

  const { datum, samenvoegen } = FE.kern;
  const { el, knop, venster, toast, download } = FE.schermen.dom;

  function regel(titel, uitleg, klik) { return knop([titel, el('span', null, uitleg)], '', klik); }

  function open(app) {
    venster('Meer', function (v) {
      const naar = function (f) { return function () { v.sluit(); f(); }; };
      const eigen = app.eigen;
      return el('div', { class: 'menu' },
        regel('Mijn eetprofiel', 'Smaak, dieet, moeite en keuken', naar(function () { FE.schermen.profiel.open(app); })),
        regel('Google Sheets', app.verbinding.status().tekst, naar(function () { app.naarEigen(); FE.schermen.google.open(app); })),
        app.demoOpen
          ? [regel('Mijn eigen week', 'Je eigen weekmenu, boodschappen en voorraad', naar(app.naarEigen)),
            regel('Herstel het voorbeeld', 'Begin opnieuw met de verzonnen gegevens', naar(app.herstelDemo)),
            regel('Klein rekenvoorbeeld', 'Twee pasta’s, om te zien hoe de kassabon rekent', naar(app.naarPasta))]
          : regel('Bekijk het voorbeeld', 'Verzonnen gegevens, los van je eigen week', naar(app.naarDemo)),
        regel('Reservekopie downloaden', 'Een JSON-bestand met je eigen gegevens', async function () {
          const kopie = await eigen.opslag.exporteer(eigen.wr);
          if (!kopie.bewerkingen.length) { toast('Je hebt nog geen eigen gegevens'); return; }
          download('fridge-economics-' + datum.vandaag() + '.json', kopie);
        }),
        regel('Reservekopie terugzetten', 'Voegt toe wat hier ontbreekt en verdubbelt niets', naar(function () { kiesKopie(app); })),
        regel('Herstelkopieën', 'Automatisch gemaakt vóór samenvoegen of herlezen', naar(function () { toonHerstel(app); })),
        el('p', { class: 'klein' }, 'Versie ' + FE.versie + ', fase ' + FE.fase + ' van 7'));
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

  FE.schermen.meer = { open };
})(FE);
