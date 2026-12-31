/*
  Van de prijslijsten van Albert Heijn en Jumbo naar jouw eigen prijzen. Dit maakt alleen een voorstel: er verandert pas iets als je het overneemt.
  Prijzen die je zelf hebt ingevuld of in de winkel hebt betaald, blijven staan. Eerder opgehaalde prijzen worden vervangen.
*/
(function (FE) {
  'use strict';

  const { ingredienten, keuken, overdracht, aanbiedingen } = FE.gegevens;
  const { ids, soorten, datum } = FE.kern;
  const LIJSTPRIJS = ['ah', 'jumbo']; // deze bronnen komen uit een prijslijst

  /** Het adres van een product zonder de naam erachter: Albert Heijn zet die er soms bij. */
  function pagina(link) { return link ? link.replace(/(\/product\/wi\d+)\/.*$/, '$1') : null; }

  /** Is er iets anders dan wat je nu hebt? De dag waarop de prijs is gezien telt daarbij niet. */
  function anders(stand, al, x) {
    if (!al) return true;
    const v = al.velden;
    const a = keuken.waarde(stand, soorten.aanbiedingId(al.recordId));
    const nu = a && [a.regel, a.periode];
    return ids.stabiel([v.naam, v.prijs.cent, v.inhoud, nu || null]) !== ids.stabiel([x.naam, x.cent, x.inhoud, x.actie ? [x.actie.regel, { van: x.actie.van, tm: x.actie.tm }] : null]);
  }

  /** Wat één pak kost als je de aanbieding van vandaag gebruikt. Bij 1+1 gratis is dat de helft, want dan koop je er twee. */
  function metActie(r, vandaag, kaarten) {
    const a = r.actie;
    if (!a || a.online || a.van > vandaag || a.tm < vandaag || (r.rij.kaart && !kaarten[r.rij.kaart])) return null;
    const g = a.regel;
    return g.soort === 'vaste-prijs' ? g.cent : g.soort === 'percentage' ? r.cent * (1 - g.procent / 100) : g.soort === 'gratis' ? r.cent * g.betaal / (g.betaal + g.gratis) : g.soort === 'x-voor-y' ? g.cent / g.stuks : r.cent * 0.75;
  }
  /** Centen per kilo, liter of stuk. */
  function perMaat(cent, inhoud) { return cent / inhoud.aantal * (inhoud.eenheid === 'stuks' ? 1 : 1000); }

  /** Bij welke winkel is dit product per kilo, liter of stuk het goedkoopst? → { winkel: 'ah' | 'jumbo' | null bij gelijk, sleutel } of null als er maar één winkel is */
  function laagste(groep, vandaag, kaarten) {
    const best = {};
    groep.rijen.forEach(function (r) {
      if (r.op) return;
      const actie = metActie(r, vandaag, kaarten);
      const cent = r.vast ? r.vast.cent : actie == null ? r.cent : Math.min(actie, r.cent); // je eigen prijs gaat voor
      const per = Math.round(perMaat(cent, (r.vast || r).inhoud));
      if (!best[r.winkel] || per < best[r.winkel].per) best[r.winkel] = { winkel: r.winkel, sleutel: r.sleutel, per: per };
    });
    if (!best.ah || !best.jumbo) return null;
    return best.ah.per === best.jumbo.per ? { winkel: null, sleutel: null } : best.ah.per < best.jumbo.per ? best.ah : best.jumbo;
  }

  /**
   * lijsten: van prijslijst.lees, één per winkel.
   * → { groepen: [{ id, naam, eigen: [winkel], rijen: [{ sleutel, winkel, naam, cent, inhoud, ongeveer, actie, gezien, link, was, nieuw, al, vast, rij }], oud: [record] }], rest: [record] }
   * eigen: bij deze winkels heb je zelf een prijs ingevuld voor een ander pak dan in de lijst. Dan blijft de lijst daar weg.
   * vast: { cent, inhoud, dag } is jouw prijs voor precies dit pak. Die blijft staan, tenzij je de lijstprijs kiest. oud: eerder opgehaald en nu vervangen. rest: oude opgehaalde prijzen waarvoor de lijst niets nieuws heeft.
   */
  function voorstel(stand, lijsten, vandaag) {
    const alle = keuken.levend(stand, 'winkelproduct').filter(function (r) { return r.velden.prijs; });
    // Een aanbieding uit de folder die je zelf hebt gekozen en die nu nog loopt, blijft staan.
    const loopt = function (r) { const a = keuken.waarde(stand, soorten.aanbiedingId(r.recordId)); return LIJSTPRIJS.indexOf(r.velden.bron) === -1 && ((!!a && a.periode.tm >= vandaag) || (!!r.velden.geldig && r.velden.geldig.tm >= vandaag)); };
    const vervangbaar = function (r) { return aanbiedingen.opgehaald(r.velden) && !loopt(r); };
    const gedekt = new Set();
    const groepen = ingredienten.LIJST.map(function (i) {
      const g = { id: i.id, naam: i.naam, eigen: [], rijen: [], oud: [] };
      lijsten.forEach(function (lijst) {
        const winkel = lijst.winkel;
        const hier = alle.filter(function (r) { return r.velden.winkel === winkel && r.velden.ingredientId === i.id; });
        const nieuw = lijst.producten.filter(function (p) { return p.ingredientId === i.id; });
        const adres = function (p) { return pagina(overdracht.productlink(p.link, winkel)); };
        const inLijst = new Set(nieuw.map(adres).filter(Boolean));
        const vanJou = hier.filter(function (r) { return !aanbiedingen.opgehaald(r.velden); });
        if (vanJou.some(function (r) { return r.velden.prijs.per !== 'verpakking' || !inLijst.has(pagina(r.velden.productlink)); })) { g.eigen.push(winkel); return; }
        if (!nieuw.length) return;
        gedekt.add(winkel + i.id);
        const mee = new Set();
        g.rijen = g.rijen.concat(nieuw.map(function (p) {
          const link = adres(p);
          const zelfde = function (r) { return !!link && pagina(r.velden.productlink) === link && !mee.has(r.recordId); };
          const jouw = vanJou.find(zelfde);
          const al = jouw || hier.find(zelfde);
          if (al) mee.add(al.recordId);
          const v = jouw && jouw.velden;
          return Object.assign({}, p, { sleutel: p.link, al: !!al, was: al && !jouw && al.velden.prijs.cent !== p.cent ? al.velden.prijs.cent : null, nieuw: !jouw && anders(stand, al, p), vast: v ? { cent: v.prijs.cent, inhoud: v.inhoud, dag: v.gecontroleerd || null } : null,
            rij: { vervang: !!jouw, winkel: winkel, naam: p.naam, ingredientId: i.id, inhoud: p.inhoud, prijs: { cent: p.cent, per: 'verpakking', soort: 'normaal' }, regel: p.actie ? p.actie.regel : null, tijdelijk: !!p.actie,
              periode: p.actie ? { van: p.actie.van, tm: p.actie.tm } : null, kaart: p.actie ? FE.prijzen.prijslijst.LIJSTEN[winkel].kaart : null, alleenOnline: !!(p.actie && p.actie.online), bron: winkel, link: p.link, gezien: p.gezien, recordId: al ? al.recordId : null } });
        }));
        g.oud = g.oud.concat(hier.filter(function (r) { return !mee.has(r.recordId) && vervangbaar(r); }));
      });
      return g;
    });
    const winkels = lijsten.map(function (l) { return l.winkel; });
    const grens = datum.verschuif(vandaag, -14);
    return { groepen: groepen, rest: alle.filter(function (r) {
      const v = r.velden;
      return winkels.indexOf(v.winkel) !== -1 && !gedekt.has(v.winkel + v.ingredientId) && vervangbaar(r) && (LIJSTPRIJS.indexOf(v.bron) === -1 || v.gecontroleerd < grens);
    }) };
  }

  /** De wijzigingen voor wat je overneemt. rijen: gekozen rijen uit het voorstel. weg: records die verdwijnen. */
  function neemOver(stand, rijen, weg, vandaag) {
    const erin = aanbiedingen.bewaar(stand, rijen.map(function (r) { return r.rij; }), vandaag, true);
    const opnieuw = new Set(erin.map(function (w) { return w.recordId; }));
    // Heeft het nieuwe pak dezelfde plek gekregen als het oude, dan is het al bijgewerkt.
    return weg.filter(function (r) { return !opnieuw.has(r.recordId); }).reduce(function (uit, r) { return uit.concat(FE.gegevens.invullen.wisPrijs(stand, r)); }, []).concat(erin);
  }

  /** De dag van je oudste prijs uit de lijst van deze winkel, of null als je die niet hebt. */
  function peildag(stand, winkel) {
    return keuken.levend(stand, 'winkelproduct').reduce(function (d, r) { const v = r.velden; return v.bron === winkel && v.gecontroleerd && (!d || v.gecontroleerd < d) ? v.gecontroleerd : d; }, null);
  }

  /** Zo herkennen we een regel uit de lijst terug, zolang de prijs en de aanbieding gelijk blijven. */
  function merkteken(r) { return [r.winkel, r.link, r.cent, r.actie ? r.actie.tekst + ' ' + r.actie.van : ''].join(' '); }
  /** De regels die je zag maar niet overnam. Daar begint de app niet steeds opnieuw over. */
  function overgeslagen(stand, lijsten, vandaag) {
    return voorstel(stand, lijsten, vandaag).groepen.reduce(function (uit, g) { return uit.concat(g.rijen.filter(function (r) { return r.nieuw; }).map(merkteken)); }, []);
  }
  /** Wat is er in de lijsten anders dan wat jij hebt? gezien: Set uit overgeslagen(). → { anders: andere prijs of aanbieding, erbij: nog niet bij jou, winkels: waar er iets bij komt } */
  function nieuws(stand, lijsten, vandaag, gezien) {
    const uit = { anders: 0, erbij: 0, winkels: [] };
    voorstel(stand, lijsten, vandaag).groepen.forEach(function (g) {
      g.rijen.forEach(function (r) {
        if (!r.nieuw || (gezien && gezien.has(merkteken(r)))) return;
        if (r.al) uit.anders++; else { uit.erbij++; if (uit.winkels.indexOf(r.winkel) === -1) uit.winkels.push(r.winkel); }
      });
    });
    return uit;
  }

  FE.gegevens.prijszoek = { nieuws, overgeslagen, voorstel, neemOver, peildag, laagste, metActie, perMaat };
})(FE);
