/* Wat elk eetmoment vraagt, wat er in huis is en wat je koopt. Gedeeld door het voorbeeld en je eigen week. */
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const { el } = FE.schermen.dom;
  const { alsTekst } = FE.reken.eenheden;

  function som(lijst, eet, id, veld) {
    return FE.reken.eenheden.rond(lijst.reduce(function (s, r) { return s + (r.eetmomentId === eet && r.ingredientId === id ? r[veld] : 0); }, 0));
  }

  /**
   * naamCel(ingredientId, naam) geeft de eerste cel, zodat je eigen week er een knop van kan maken.
   * Zolang de invoer niet klopt staan er streepjes in plaats van verzonnen getallen.
   */
  function tabel(m, uitkomst, ingredienten, naamCel) {
    return el('table', { class: 'eten-tabel' },
      el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Ingrediënt'), ['Nodig', 'In huis', 'Kopen'].map(function (t) { return el('th', { scope: 'col' }, t); }))),
      el('tbody', null, m.ingredienten.map(function (x) {
        const i = ingredienten.get(x.ingredientId) || { naam: 'Onbekend', eenheid: '' };
        const nodig = som(uitkomst.behoefte, m.id, x.ingredientId, 'nodig');
        const huis = som(uitkomst.toewijzingen, m.id, x.ingredientId, 'aantal');
        const klaar = !uitkomst.problemen.length && uitkomst.behoefte.some(function (r) { return r.eetmomentId === m.id && r.ingredientId === x.ingredientId; });
        const cel = function (n) { return el('td', null, klaar && n ? alsTekst(n, i.eenheid) : '–'); };
        return el('tr', null, el('th', { scope: 'row' }, naamCel ? naamCel(x, i) : i.naam),
          el('td', null, nodig ? alsTekst(nodig, i.eenheid) : '–'), cel(huis), cel(FE.reken.eenheden.rond(nodig - huis)));
      })));
  }

  /** Een kalenderblaadje met de dag. */
  function blaadje(d) {
    return el('p', { class: 'blaadje' }, el('span', null, datum.dagnaam(d)), el('strong', null, String(parseInt(d.slice(8), 10))));
  }

  FE.schermen.eten = { tabel, blaadje };
})(FE);
