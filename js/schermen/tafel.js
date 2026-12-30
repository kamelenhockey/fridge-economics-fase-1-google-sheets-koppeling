/* Het scherm "Voorraad en bon": links de voorraad, midden het eten en de winkel, rechts de kassabon. */
(function (FE) {
  'use strict';

  const { el } = FE.schermen.dom;

  function maak(app) {
    const houder = document.getElementById('scherm-bon');
    const bladen = { demo: FE.schermen.proef.maak(), eigen: FE.schermen.keuken.maak(app) };
    let zichtbaar = null;

    function bouw(b) {
      houder.replaceChildren(
        el('div', { class: 'tafel-kop' }, b.kop),
        el('section', { class: 'vak-voorraad', 'aria-label': 'Voorraad' }, b.delen.voorraad),
        el('section', { class: 'vak-eten', 'aria-label': 'Eetmomenten' }, b.delen.eten),
        el('section', { class: 'vak-winkel', 'aria-label': 'Winkel en prijzen' }, b.delen.winkel),
        el('section', { class: 'vak-bon', 'aria-label': 'Kassabon' }, b.delen.bon));
    }

    return {
      toon: function () {
        const b = app.demoOpen ? bladen.demo : bladen.eigen;
        if (b !== zichtbaar) { bouw(b); zichtbaar = b; }
        if (b.toon) b.toon();
      },
      herstelDemo: bladen.demo.herstel
    };
  }

  FE.schermen.tafel = { maak };
})(FE);
