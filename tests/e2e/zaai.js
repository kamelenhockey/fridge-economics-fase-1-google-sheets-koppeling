/*
  Vult een eigen week met verzonnen testgegevens, langs dezelfde functies als de schermen. Draait in de browser van de test.
  o: { prijzen: true, artikelen: [[winkel, ingrediënt, aantal, eenheid, cent, { regel, kaart, maxKeer }?]], voorraad, basis: [naam], kaart: 'ahBonus',
       eet: [{ naam, dagen, eters, ingredienten: [[naam, aantal, eenheid]] }], menu: { 'ma-diner': 'penne-tomaat' }, budget (cent), eters }
*/
'use strict';
module.exports = async function zaai(o) {
  const FE = window.FE;
  const app = FE.app;
  const g = FE.gegevens;
  const vandaag = app.vandaag();
  const week = app.maandag;
  if (o.prijzen) {
    await app.wijzig(function (blad) {
      return blad.voerUit(g.aanbiedingen.bewaar(blad.stand, g.weekdemo.levering().artikelen.map(function (a) {
        return { winkel: a.winkel, naam: a.naam, ingredientId: a.ingredientId, inhoud: a.inhoud, prijs: a.prijs, regel: null, periode: null, tijdelijk: false, bron: 'geplakt' };
      }), vandaag, false));
    });
  }
  if (o.artikelen) {
    await app.wijzig(function (blad) {
      return blad.voerUit(g.aanbiedingen.bewaar(blad.stand, o.artikelen.map(function (a) {
        const e = a[5] || {};
        return { winkel: a[0], naam: a[1], ingredientId: FE.kern.soorten.ingredientId(a[1]), inhoud: { aantal: a[2], eenheid: a[3] }, prijs: { cent: a[4], per: 'verpakking', soort: 'normaal' }, regel: e.regel || null,
          kaart: e.kaart || null, maxKeer: e.maxKeer || null, periode: { van: week, tm: FE.kern.datum.verschuif(week, 6) }, tijdelijk: false, bron: 'geplakt' };
      }), vandaag, false));
    });
  }
  if (o.kaart) await app.wijzig(function (blad) { return blad.voerUit(g.invullen.kaart(blad.stand, o.kaart, true)); });
  if (o.basis) await app.wijzig(function (blad) { return blad.voerUit(g.invullen.basisproducten(blad.stand, o.basis.map(function (n) { return { naam: n, aanwezig: true }; }))); });
  for (const e of o.eet || []) {
    await app.wijzig(function (blad) { return blad.voerUit(g.invullen.eetmoment({ naam: e.naam, datum: FE.kern.datum.verschuif(week, e.dagen), eters: e.eters || 1 })); });
    for (const i of e.ingredienten) {
      await app.wijzig(function (blad) { return blad.voerUit(g.invullen.behoefte(blad.stand, g.keuken.eetmomenten(blad.stand).find(function (m) { return m.naam === e.naam; }), { naam: i[0], hoeveelheid: { aantal: i[1], eenheid: i[2] } })); });
    }
  }
  if (o.voorraad) await app.wijzig(function (blad) { return blad.voerUit(o.voorraad.reduce(function (l, v) { return l.concat(g.invullen.voorraad(blad.stand, v, null, vandaag).filter(function (x) { return x.recordType !== 'ingredient' || !l.some(function (y) { return y.recordId === x.recordId; }); })); }, [])); });
  if (o.menu) {
    await app.wijzig(function (blad) {
      const W = FE.plan.week;
      let plan = g.weekmenu.nieuw(blad.stand, week);
      if (o.eters) plan = Object.assign({}, plan, { eters: o.eters });
      Object.keys(o.menu).forEach(function (id) {
        const m = o.menu[id];
        const kort = typeof m === 'string' ? m : m.recept;
        const r = kort && g.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:' + kort; });
        plan = W.zet(plan, id, Object.assign(r ? { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } } : {}, typeof m === 'object' ? m.velden : null));
      });
      return blad.voerUit(g.weekmenu.bewaar(blad.stand, plan, null, vandaag, app.levering()));
    });
  }
  if (o.budget != null) await app.wijzig(function (blad) { return blad.zetBudget(week, o.budget); });
};
