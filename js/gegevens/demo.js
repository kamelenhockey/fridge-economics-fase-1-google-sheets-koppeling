/* Het voorbeeld als gewone gegevens. Volledig verzonnen, in een eigen database en nooit naar Google. */
(function (FE) {
  'use strict';

  const EXTRA = [['Keukenpapier', 1, 'stuks'], ['Koffie', 250, 'g'], ['Sinaasappels', 6, 'stuks']];
  // Wat het voorbeeld lekker vindt. Zonder voorkeuren doet de regelaar “Favoriete smaken” niets.
  const SMAAK = [['keuken', 'italiaans', 'Italiaans', 'favoriet'], ['keuken', 'indiaas', 'Indiaas', 'favoriet'],
    ['ingredient', 'ingredient:feta', 'Feta', 'favoriet'], ['ingredient', 'ingredient:rookworst', 'Rookworst', 'liever']];

  /** Zet het voorbeeld klaar. Bestaat het al, dan blijven je eigen proefwijzigingen staan. */
  async function zorgVoor(blad, opnieuw) {
    const { weekmenu, invullen, weekdemo } = FE.gegevens;
    const { WEEK, VANDAAG, BUDGET } = weekdemo;
    if (!opnieuw && weekmenu.lees(blad.stand, WEEK)) return;
    await blad.opslag.wisDemo(); // ook een voorbeeld van een oudere versie begint opnieuw
    await blad.vernieuw();
    const stand = blad.stand;
    let nr = 0;
    let uit = [];
    weekdemo.voorraad().forEach(function (v) {
      uit = uit.concat(invullen.voorraad(stand, v, null, VANDAAG).map(function (w) { return w.recordType === 'voorraadpartij' ? Object.assign(w, { recordId: 'voorraadpartij:demo-' + (++nr) }) : w; }));
    });
    SMAAK.forEach(function (s) { uit = uit.concat(weekmenu.zetSmaak(stand, s[0], s[1], s[2], s[3])); });
    uit = uit.concat(invullen.kaart(stand, 'ahBonus', true), weekmenu.zetProfiel(stand, { eters: 1, vlees: 0, vervangers: true }),
      { recordType: 'weekbudget', recordId: FE.kern.schema.weekbudgetId(WEEK), basis: [], velden: { week: WEEK, budgetCent: BUDGET } },
      EXTRA.map(function (r, n) {
        return { recordType: 'boodschap', recordId: 'boodschap:demo-' + (n + 1), basis: [], velden: { week: WEEK, naam: r[0], hoeveelheid: { aantal: r[1], eenheid: r[2] }, afgevinkt: false, winkel: null } };
      }));
    await blad.voerUit(uit);
    await blad.voerUit(weekmenu.bewaar(blad.stand, { week: WEEK, eters: 1, kookzin: null, momenten: weekdemo.momenten() }, null, VANDAAG, weekdemo.levering()));
  }

  FE.gegevens.demo = { zorgVoor };
})(FE);
