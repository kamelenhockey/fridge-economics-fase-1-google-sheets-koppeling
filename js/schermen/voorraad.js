/* De voorraad als lijst: per plek wat erin ligt. */
(function (FE) {
  'use strict';

  const { el } = FE.schermen.dom;
  const { PLAATSEN } = FE.kern.soorten;

  /** perPlaats: { koelkast: [li], voorraadkast: [li], vriezer?: [li] }, extra: knoppen */
  function maak(perPlaats, extra) {
    return [el('h2', { class: 'alleen-lezer' }, 'Voorraad'),
      el('div', { class: 'planken' }, Object.keys(PLAATSEN).filter(function (p) { return p !== 'vriezer' || (perPlaats.vriezer || []).length; }).map(function (p) {
        const lijst = perPlaats[p] || [];
        return el('section', { class: 'plank ' + p }, el('h3', null, PLAATSEN[p]),
          lijst.length ? el('ul', null, lijst) : el('p', { class: 'klein' }, 'Nog leeg'));
      })), extra];
  }

  FE.schermen.voorraad = { maak };
})(FE);
