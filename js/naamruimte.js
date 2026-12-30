/* Eén naamruimte voor de hele app. Dit script laadt als eerste. */
(function (wereld) {
  'use strict';
  wereld.FE = {
    versie: '3.0.0',
    fase: 3,
    kern: {},      // bedragen, datums, schema, samenvoegen (geen DOM, geen opslag)
    reken: {},     // behoefte, voorraad, acties, prijzen en winkels (geen DOM, geen opslag, geen klok)
    plan: {},      // recepten, weekmenu, wensen en zoeken (geen DOM, geen opslag, geen klok)
    opslag: {},    // IndexedDB
    google: {},    // toegang en API-aanroepen
    sync: {},      // ophalen, versturen, koppelen, timing
    schermen: {},  // alles wat je ziet
    gegevens: {}   // voorbeeld en eigen keuken
  };
})(typeof window !== 'undefined' ? window : globalThis);
