/* Het voorbeeld. Volledig verzonnen, in een eigen database en nooit naar Google. */
(function (FE) {
  'use strict';

  const REGELS = [
    ['Penne', 500, 'g', true], ['Tomaten', 6, 'stuks', true], ['Halfvolle melk', 1, 'l', false],
    ['Belegen kaas', 300, 'g', false], ['Eieren', 10, 'stuks', false], ['Sla', 1, 'stuks', false]
  ];

  /** Zorgt dat het voorbeeld altijd de huidige week toont. */
  async function zorgVoor(blad, maandag, opnieuw) {
    if (!opnieuw && FE.kern.samenvoegen.weken(blad.stand).indexOf(maandag) !== -1) return;
    await blad.opslag.wisDemo();
    await blad.vernieuw();
    await blad.zetBudget(maandag, 4000, []);
    for (const r of REGELS) {
      const id = 'boodschap:demo-' + FE.kern.ids.uuid();
      await blad.voerUit([{ recordType: 'boodschap', recordId: id, basis: [], velden: {
        week: maandag, naam: r[0], hoeveelheid: { aantal: r[1], eenheid: r[2] }, afgevinkt: r[3], winkel: null } }]);
    }
  }

  FE.gegevens.demo = { zorgVoor };
})(FE);
