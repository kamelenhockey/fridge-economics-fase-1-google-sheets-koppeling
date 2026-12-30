/* Eén naamruimte voor de hele app. Dit script laadt als eerste. */
(function (wereld) {
  'use strict';
  wereld.FE = {
    versie: '1.0.0',
    fase: 1,
    kern: {},      // rekenen, datums, schema, samenvoegen (geen DOM, geen opslag)
    opslag: {},    // IndexedDB
    google: {},    // toegang en API-aanroepen
    sync: {},      // ophalen, versturen, koppelen, timing
    schermen: {},  // alles wat je ziet
    gegevens: {}   // demo
  };
})(typeof window !== 'undefined' ? window : globalThis);
