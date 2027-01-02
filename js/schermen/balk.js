/* De balk onder de kop: hooguit één melding tegelijk, met de knop die erbij hoort. */
(function (FE) {
  'use strict';

  const { el, knop } = FE.schermen.dom;

  function toon(app) {
    const vak = document.getElementById('balk');
    const s = app.demoOpen ? FE.sync.status({ demo: true }) : app.verbinding.status();
    const chip = document.getElementById('status');
    if (chip.textContent !== s.tekst) chip.textContent = s.tekst;
    chip.dataset.toon = s.toon;
    const p = FE.schermen.prijszoeker.kort(app);
    const prijs = document.getElementById('prijsstatus');
    if (prijs.textContent !== p.tekst) prijs.textContent = p.tekst;
    prijs.dataset.toon = p.toon;
    prijs.title = p.uitleg;
    prijs.disabled = app.demoOpen;
    vak.replaceChildren.apply(vak, [inhoud(app, s)].filter(Boolean));
  }

  function balk(soort, tekst, knoppen) {
    return el('section', { class: 'balk ' + soort, 'aria-label': 'Melding' }, el('p', null, tekst), el('div', { class: 'knoppen' }, knoppen));
  }

  function inhoud(app, s) {
    const naarGoogle = function () { FE.schermen.google.open(app); };
    if (app.nieuweVersie) {
      return balk('', 'Er is een nieuwe versie van de app. Je gegevens blijven bewaard.', knop('Vernieuwen', 'hoofd', app.vernieuwApp));
    }
    const kook = app.kook.stand();
    if (kook) return balk(kook.let_op ? 'waarschuwing' : '', kook.tekst, knop('Verder koken', 'hoofd', app.kook.open, { 'data-focus': 'balk-koken' }));
    if (app.demoOpen) {
      return balk('', 'Dit is een voorbeeld met verzonnen prijzen en boodschappen.', [
        knop('Mijn eigen week', 'hoofd', app.naarEigen),
        knop('Koppel Google Sheets', '', function () { app.naarEigen(); naarGoogle(); })]);
    }
    if (FE.opslag.db.tijdelijk) {
      return balk('waarschuwing', 'Je browser bewaart hier niets. Alles verdwijnt als je dit venster sluit. Download eerst een reservekopie.', knop('Download reservekopie', 'hoofd', function () { FE.schermen.meer.reservekopie(app); }));
    }
    const w = app.eigen.werkruimte;
    if (w.soort !== 'google') {
      return balk('rustig', 'Wil je dit ook op je telefoon of laptop zien?', knop('Koppel Google Sheets', '', naarGoogle));
    }
    if (app.eigen.stand.verschillen.length) {
      return balk('waarschuwing', s.uitleg, knop(s.tekst, 'hoofd', function () { FE.schermen.verschil.open(app); }));
    }
    if (w.pauze && app.verbinding.bevoegd()) return balk('waarschuwing', s.uitleg, knop('Bekijk en herstel', 'hoofd', naarGoogle));
    if (w.gekoppeld && !app.verbinding.bevoegd() && navigator.onLine && !app.verbinding.toegang.belemmering()) {
      return opnieuwVerbinden(app, s, w, naarGoogle);
    }
    if (app.eigen.meldingen.length) return balk('waarschuwing', app.eigen.meldingen.join(' '), null);
    return null;
  }

  /** Eén tik is genoeg: de bibliotheek wordt alvast geladen en de knop opent direct het Google-venster. */
  function opnieuwVerbinden(app, s, w, naarGoogle) {
    const t = app.verbinding.toegang;
    if (t.bibliotheek === 'niet-geladen') t.laadBibliotheek();
    if (t.bibliotheek === 'fout') {
      return balk('rustig', 'De aanmelding van Google laadt niet. Je kunt gewoon doorwerken.', knop('Probeer opnieuw', '', function () { t.laadBibliotheek(); }));
    }
    if (t.wacht) return balk('rustig', 'Ga verder in het Google-venster.', knop('Annuleren', '', t.annuleer));
    return balk('rustig', s.uitleg, knop(t.bibliotheek === 'klaar' ? 'Opnieuw verbinden' : 'Google laden…', 'hoofd', function () {
      app.verbinding.verbind({ hint: w.email }).then(function (r) {
        if (r.stap !== 'klaar') naarGoogle();
      }, function (e) {
        if (e.soort !== 'afgebroken') FE.schermen.dom.toast(e.message);
      });
    }, { disabled: t.bibliotheek !== 'klaar' }));
  }

  FE.schermen.balk = { toon };
})(FE);
