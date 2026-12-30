/* Datums zijn tekst (JJJJ-MM-DD) in Europe/Amsterdam. Een week heet naar zijn maandag. */
(function (FE) {
  'use strict';

  const ZONE = 'Europe/Amsterdam';
  const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const DAGNAMEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
  const DAG = 86400000;

  function delenIn(moment) {
    const uit = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).formatToParts(moment).forEach(function (d) { uit[d.type] = d.value; });
    return uit;
  }

  function vandaag(moment) {
    const d = delenIn(moment || new Date());
    return d.year + '-' + d.month + '-' + d.day;
  }

  function naarUtc(datum) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
    if (!m) return NaN;
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    return new Date(ms).toISOString().slice(0, 10) === datum ? ms : NaN;
  }

  function isDatum(tekst) {
    return typeof tekst === 'string' && !Number.isNaN(naarUtc(tekst));
  }

  function verschuif(datum, dagen) {
    return new Date(naarUtc(datum) + dagen * DAG).toISOString().slice(0, 10);
  }

  function maandagVan(datum) {
    const dag = (new Date(naarUtc(datum)).getUTCDay() + 6) % 7;
    return verschuif(datum, -dag);
  }

  function isMaandag(tekst) {
    return isDatum(tekst) && maandagVan(tekst) === tekst;
  }

  /** ISO-weeknummer: de week hoort bij het jaar waarin de donderdag valt. */
  function weeknummer(maandag) {
    const donderdag = naarUtc(verschuif(maandag, 3));
    const jaar = new Date(donderdag).getUTCFullYear();
    return { jaar: jaar, week: 1 + Math.floor((donderdag - Date.UTC(jaar, 0, 1)) / (7 * DAG)) };
  }

  function kort(datum) {
    return parseInt(datum.slice(8), 10) + ' ' + MAANDEN[parseInt(datum.slice(5, 7), 10) - 1];
  }

  function dagnaam(datum) { return DAGNAMEN[new Date(naarUtc(datum)).getUTCDay()]; }

  /** "donderdag 7 jan" */
  function lang(datum) { return dagnaam(datum) + ' ' + kort(datum); }

  function periode(maandag) {
    const zondag = verschuif(maandag, 6);
    const zelfdeMaand = maandag.slice(0, 7) === zondag.slice(0, 7);
    return (zelfdeMaand ? parseInt(maandag.slice(8), 10) : kort(maandag)) + ' t/m ' + kort(zondag);
  }

  /** "18.42" in Nederlandse tijd */
  function tijd(moment) {
    const d = delenIn(new Date(moment));
    return d.hour + '.' + d.minute;
  }

  /** "18.42" vandaag, anders "28 dec, 18.42" */
  function tijdstip(moment, nu) {
    const dag = vandaag(new Date(moment));
    return (dag === vandaag(nu) ? '' : kort(dag) + ', ') + tijd(moment);
  }

  FE.kern.datum = {
    ZONE, vandaag, isDatum, isMaandag, verschuif, maandagVan, weeknummer, periode, kort, dagnaam, lang, tijd, tijdstip
  };
})(FE);
