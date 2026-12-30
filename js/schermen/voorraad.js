/* De voorraad: een getekend koelkastje en een voorraadkast, met daaronder wat erin ligt. */
(function (FE) {
  'use strict';

  const { el } = FE.schermen.dom;
  const { PLAATSEN } = FE.kern.soorten;

  /** perPlaats: { koelkast: [li], voorraadkast: [li], vriezer?: [li] }, leeg: tekst voor een lege plek, extra: knoppen */
  function maak(perPlaats, extra) {
    return [el('h2', { class: 'alleen-lezer' }, 'Voorraad'),
      el('img', { class: 'kasten', src: 'img/voorraad.svg', alt: '', width: '340', height: '210' }),
      el('div', { class: 'planken' }, Object.keys(PLAATSEN).filter(function (p) { return p !== 'vriezer' || (perPlaats.vriezer || []).length; }).map(function (p) {
        const lijst = perPlaats[p] || [];
        return el('section', { class: 'plank ' + p }, el('h3', null, PLAATSEN[p]),
          lijst.length ? el('ul', null, lijst) : el('p', { class: 'klein' }, 'Nog leeg'));
      })), extra];
  }

  FE.schermen.voorraad = { maak };
})(FE);
