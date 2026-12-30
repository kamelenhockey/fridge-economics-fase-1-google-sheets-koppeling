/*
  Van de prijslijst van Jumbo naar jouw eigen prijzen. Dit maakt alleen een voorstel: er verandert pas iets als je het overneemt.
  Prijzen die je zelf hebt ingevuld, blijven staan. Eerder opgehaalde prijzen worden vervangen.
*/
(function (FE) {
  'use strict';

  const { ingredienten, keuken, overdracht, aanbiedingen } = FE.gegevens;
  const { ids } = FE.kern;

  /** Is er iets anders dan wat je nu hebt? De dag waarop de prijs is gezien telt daarbij niet. */
  function anders(stand, al, x) {
    if (!al) return true;
    const v = al.velden;
    const a = keuken.waarde(stand, FE.kern.soorten.aanbiedingId(al.recordId));
    const nu = a && [a.regel, a.periode];
    return ids.stabiel([v.naam, v.prijs.cent, v.inhoud, nu || null]) !== ids.stabiel([x.naam, x.cent, x.inhoud, x.actie ? [x.actie.regel, { van: x.actie.van, tm: x.actie.tm }] : null]);
  }

  /**
   * lijst: van prijslijst.lees.
   * → { groepen: [{ id, naam, eigen, rijen: [{ sleutel, naam, cent, inhoud, ongeveer, actie, gezien, link, was, nieuw, rij }], oud: [record] }], ah: [record] }
   * eigen: hier heb je zelf een prijs ingevuld. oud: eerder opgehaald en nu vervangen. ah: opgehaalde prijzen van Albert Heijn, die niet meer worden bijgewerkt.
   */
  function voorstel(stand, lijst, vandaag) {
    const alle = keuken.levend(stand, 'winkelproduct').filter(function (r) { return r.velden.prijs; });
    const groepen = ingredienten.LIJST.map(function (i) {
      const hier = alle.filter(function (r) { return r.velden.winkel === 'jumbo' && r.velden.ingredientId === i.id; });
      const g = { id: i.id, naam: i.naam, eigen: hier.some(function (r) { return !aanbiedingen.opgehaald(r.velden); }), rijen: [], oud: [] };
      const nieuw = lijst.producten.filter(function (p) { return p.ingredientId === i.id; });
      if (g.eigen || !nieuw.length) return g;
      const mee = new Set();
      g.rijen = nieuw.map(function (p) {
        const link = overdracht.productlink(p.link, 'jumbo');
        const al = hier.find(function (r) { return link && r.velden.productlink === link && !mee.has(r.recordId); });
        if (al) mee.add(al.recordId);
        return Object.assign({}, p, { sleutel: p.link, was: al && al.velden.prijs.cent !== p.cent ? al.velden.prijs.cent : null, nieuw: anders(stand, al, p),
          rij: { winkel: 'jumbo', naam: p.naam, ingredientId: i.id, inhoud: p.inhoud, prijs: { cent: p.cent, per: 'verpakking', soort: 'normaal' }, regel: p.actie ? p.actie.regel : null, tijdelijk: !!p.actie,
            periode: p.actie ? { van: p.actie.van, tm: p.actie.tm } : null, alleenOnline: !!(p.actie && p.actie.online), bron: 'jumbo', link: p.link, gezien: p.gezien, recordId: al ? al.recordId : null } });
      });
      g.oud = hier.filter(function (r) { return !mee.has(r.recordId); });
      return g;
    });
    // Een aanbieding uit de folder die nu nog loopt, blijft staan.
    const loopt = function (r) { const a = keuken.waarde(stand, FE.kern.soorten.aanbiedingId(r.recordId)); return (a && a.periode.tm >= vandaag) || (r.velden.geldig && r.velden.geldig.tm >= vandaag); };
    return { groepen: groepen, ah: alle.filter(function (r) { return r.velden.winkel === 'ah' && aanbiedingen.opgehaald(r.velden) && !loopt(r); }) };
  }

  /** De wijzigingen voor wat je overneemt. rijen: gekozen rijen uit het voorstel. weg: records die verdwijnen. */
  function neemOver(stand, rijen, weg, vandaag) {
    const erin = aanbiedingen.bewaar(stand, rijen.map(function (r) { return r.rij; }), vandaag, true);
    const opnieuw = new Set(erin.map(function (w) { return w.recordId; }));
    // Heeft het nieuwe pak dezelfde plek gekregen als het oude, dan is het al bijgewerkt.
    return weg.filter(function (r) { return !opnieuw.has(r.recordId); }).reduce(function (uit, r) { return uit.concat(FE.gegevens.invullen.wisPrijs(stand, r)); }, []).concat(erin);
  }

  /** De dag van je oudste prijs uit de lijst van Jumbo, of null als je die niet hebt. */
  function peildag(stand) {
    return keuken.levend(stand, 'winkelproduct').reduce(function (d, r) { const v = r.velden; return v.bron === 'jumbo' && v.gecontroleerd && (!d || v.gecontroleerd < d) ? v.gecontroleerd : d; }, null);
  }

  FE.gegevens.prijszoek = { voorstel, neemOver, peildag };
})(FE);
