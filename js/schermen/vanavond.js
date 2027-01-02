/* "Wat kan ik vanavond al maken?" Sorteert op wat je nog moet kopen, dan op smaak en tijd. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { schakel, levend } = FE.schermen.velden;
  const { week: W } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;

  function open(app) {
    let zonder = false;
    levend(function (w) {
      const stand = app.blad().stand;
      const vandaag = app.vandaag();
      const week = datum.maandagVan(vandaag);
      const plan = weekmenu.lees(stand, week) || weekmenu.nieuw(stand, week);
      const ctx = weekmenu.context(stand, week, vandaag, app.levering());
      const uit = FE.plan.vanavond(plan, ctx);
      const nu = W.moment(plan, uit.id);
      const lijst = uit.gerechten.filter(function (x) { return !zonder || !x.mist.length; });
      return { titel: 'Wat kan ik vanavond al maken?', delen: [
        el('p', { class: 'klein' }, datum.lang(vandaag) + ', voor ' + W.porties(W.zet(plan, uit.id, { wat: 'maken' }), uit.id) + (W.porties(W.zet(plan, uit.id, { wat: 'maken' }), uit.id) === 1 ? ' portie' : ' porties') + '. Wat je voor andere maaltijden nodig hebt, tellen we niet mee.' + (nu.wat === 'maken' && nu.recept ? ' Nu staat er ' + nu.recept.naam.toLowerCase() + '.' : '')),
        schakel('Zonder boodschappen', zonder, function (x) { zonder = x; w.teken(); }, 'zonder'),
        lijst.length ? el('div', { class: 'opties' }, lijst.map(function (x) {
          return el('button', { type: 'button', class: 'optie', 'data-vanavond': x.r.id, 'aria-pressed': String(!!(nu.wat === 'maken' && nu.recept && nu.recept.id === x.r.id && (nu.recept.variant || null) === x.r.variant)), onclick: async function () {
            if (app.maandag !== week) app.kiesWeek(week);
            w.sluit();
            app.voorstel.bewaar(W.kies(plan, uit.id, x.r, ctx), { tekst: 'Vanavond: ' + x.r.naam.toLowerCase() });
          } }, FE.schermen.plaatjes.gerecht(x.r.beeld, x.r), el('span', null, el('strong', null, x.r.naam), el('span', null, 'Klaar in ' + x.b.tijd.totaal + ' min, ' + x.b.tijd.actief + ' min werk.'),
            el('small', null, !x.mist.length ? 'Alles is in huis.' : 'Nog nodig: ' + x.mist.map(function (m) { return alsTekst(m.aantal, m.eenheid) + ' ' + ctx.ingredienten.get(m.ingredientId).naam.toLowerCase(); }).join(', ') + '.' + (x.extraCent != null ? ' ' + geld.alsEuro(Math.max(0, x.extraCent)) + ' extra op je bon.' : ''))));
        })) : el('p', { class: 'kader' }, zonder ? 'Met wat er nu vrij in huis is, kun je geen van deze gerechten helemaal maken.' : 'Geen gerecht past vanavond bij je smaak, tijd en keuken.'),
        zonder && !lijst.length ? knop('Laat ook gerechten met boodschappen zien', '', function () { zonder = false; w.teken(); }) : null] };
    }, { klasse: 'breed' });
  }

  FE.schermen.vanavond = { open };
})(FE);
