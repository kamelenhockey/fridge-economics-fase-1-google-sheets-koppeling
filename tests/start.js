/* Voert alle tests uit en toont de uitkomst. */
(function () {
  'use strict';
  const EXTERN = [
    ['Fase 3, T57', 'Echte laptop en iPhone: zelfde weekmenu, zeven prioriteiten en restjeslunch via je eigen Google Sheet', 'nog niet uitgevoerd'],
    ['Fase 3, T57', 'Echte laptop en iPhone: een schuifregelaar slepen of annuleren verandert niets op het andere apparaat', 'nog niet uitgevoerd'],
    ['Fase 3', 'Voorbeeldweek op een echte iPhone: schuifregelaars met je vinger, budgetgrafiek en maaltijdvenster', 'nog niet uitgevoerd'],
    ['Fase 3', 'Van versie 2 naar versie 3 op je eigen apparaten: lijst, budget, voorraad en koppeling staan er nog', 'nog niet uitgevoerd'],
    ['Fase 2', 'Echte laptop en iPhone: hoeveelheid op het ene apparaat wijzigen, dezelfde bon op het andere', 'nog niet uitgevoerd'],
    ['Fase 2', 'Voorbeeld op een echte iPhone: € 5,90, € 4,30 en € 7,30', 'nog niet uitgevoerd'],
    ['T52', 'Echte apparaten: verschil in budget kiezen', 'nog niet uitgevoerd'],
    ['T49', 'Echte Google Sheet: hetzelfde bestand na hernoemen', 'nog niet uitgevoerd'],
    ['T50, T51', 'Echte laptop en iPhone: lijst, vinkje en offline werken (versie 1.0.0)', 'geslaagd volgens jou, 30 december 2026']
  ];
  const cel = function (tekst, klasse) { const c = document.createElement('td'); c.textContent = tekst; if (klasse) c.className = klasse; return c; };
  const rij = function (a, b, c, klasse) { const r = document.createElement('tr'); r.append(cel(a), cel(b), cel(c, klasse)); return r; };

  EXTERN.forEach(function (x) { document.getElementById('extern').append(rij(x[0], x[1], x[2], /^geslaagd/.test(x[2]) ? 'ja' : 'extern')); });
  window.testVoortgang = function (uit) {
    const x = uit[uit.length - 1];
    document.getElementById('uitkomsten').append(rij(x.nr, x.naam, x.geslaagd ? 'geslaagd' : 'mislukt: ' + x.fout, x.geslaagd ? 'ja' : 'nee'));
  };
  draaiTests().then(function (uit) {
    const mis = uit.filter(function (x) { return !x.geslaagd; }).length;
    document.getElementById('samenvatting').textContent = mis ? mis + ' van ' + uit.length + ' tests mislukt' : 'Alle ' + uit.length + ' tests geslaagd';
    window.TESTRESULTAAT = uit;
  });
})();
