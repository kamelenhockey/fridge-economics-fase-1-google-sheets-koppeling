/* Een mand als gewone tekst, om te kopiëren. Rekent niets uit: alles komt uit bereken(). */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { WINKELS } = FE.reken.structuur;

  /** "2 × Passata 200 g" */
  function regelnaam(r) { return r.aantal + ' × ' + r.naam + ' ' + FE.kern.hoeveelheid.alsTekst(r.inhoud); }

  function bontekst(uitkomst, soort) {
    const m = uitkomst.manden[soort];
    if (!m) return uitkomst.problemen.join('\n');
    const uit = ['Boodschappen voor ' + datum.kort(uitkomst.keuze.datum)];
    m.winkels.forEach(function (w) {
      const regels = m.regels.filter(function (r) { return r.winkel === w; });
      uit.push('', WINKELS[w].naam);
      regels.forEach(function (r) {
        uit.push(regelnaam(r) + '  ' + geld.alsEuro(r.cent) + (r.acties.length ? '  (' + r.acties.map(function (a) { return a.tekst; }).join(', ') + ')' : '') + (r.bron === 'schatting' ? '  (richtprijs)' : ''));
      });
      uit.push('Samen ' + geld.alsEuro(regels.reduce(function (s, r) { return s + r.cent; }, 0)));
    });
    uit.push('', m.volledig ? 'Totaal ' + geld.alsEuro(m.cent) : 'Nog niet compleet: van ' + m.ontbreekt.length + ' product' + (m.ontbreekt.length === 1 ? '' : 'en') + ' ontbreekt een prijs');
    return uit.join('\n').replace(/\u00a0/g, ' ');
  }

  FE.reken.bontekst = { bontekst, regelnaam };
})(FE);
