/* Voert alle tests uit en toont de uitkomst. */
(function () {
  'use strict';
  const EXTERN = [
    ['T49', 'Echte Google Sheet: zeven tabbladen, alleen voor jou, zelfde bestand na hernoemen'],
    ['T50', 'Echte laptop en echte iPhone: € 35 en Penne heen, vinkje terug'],
    ['T51', 'Echte iPhone in vliegtuigstand: wijziging wacht en gaat daarna één keer'],
    ['T52', 'Echte apparaten: verschil in budget kiezen'],
    ['T56', 'Eerste koppeling via de website in Safari en apart via het app-icoon op de iPhone']
  ];
  const cel = function (tekst, klasse) { const c = document.createElement('td'); c.textContent = tekst; if (klasse) c.className = klasse; return c; };
  const rij = function (a, b, c, klasse) { const r = document.createElement('tr'); r.append(cel(a), cel(b), cel(c, klasse)); return r; };

  EXTERN.forEach(function (x) { document.getElementById('extern').append(rij(x[0], x[1], 'nog niet uitgevoerd', 'extern')); });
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
