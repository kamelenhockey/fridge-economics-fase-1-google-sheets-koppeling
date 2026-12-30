/*
  Vult een eigen week met verzonnen testgegevens, langs dezelfde functies als de schermen. Draait in de browser van de test.
  o: { voorraad, prijzen, menu: { 'ma-diner': 'penne-tomaat' }, budget (cent), eters }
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
