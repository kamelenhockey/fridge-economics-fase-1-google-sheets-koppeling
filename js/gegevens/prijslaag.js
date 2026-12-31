/*
  Alle prijzen van Albert Heijn en Jumbo, klaar om mee te rekenen. Je hoeft niets over te nemen: de nieuwste lijst telt meteen.

  Wat voorgaat:
  - Een prijs die je zelf hebt ingevuld of in de winkel hebt betaald, gaat voor de lijstprijs van dat pak. De aanbieding van de winkel telt daar gewoon bij.
  - Een aanbieding uit de folder die je zelf hebt gekozen en die nog loopt, blijft meedoen.
  - Prijzen die een eerdere versie van de app voor je bewaarde, tellen niet meer mee zodra de lijst iets voor dat product heeft.
  Dit bestand bewaart niets. De lijsten staan alleen op je apparaat, niet in je eigen gegevens.
*/
(function (FE) {
  'use strict';

  const { soorten } = FE.kern;
  const { keuken, aanbiedingen, ingredienten, overdracht } = FE.gegevens;
  const { naarBasis } = FE.reken.eenheden;
  const { verpakking, ondergrens } = FE.reken.prijs;

  /** Het nummer van een product, uit zijn adres. Dat blijft gelijk als de winkel de naam verandert. */
  function nummer(link, winkel) {
    if (!link) return null;
    if (winkel === 'ah') { const m = /\/(wi\d+)(?:\/|$)/.exec(link); return m ? m[1] : null; }
    return link.split('/').pop().split('-').pop() || null;
  }
  function productId(p) { return 'winkelproduct:' + p.winkel + '-' + nummer(p.link, p.winkel); }

  /** Het minste dat één pak kan kosten, met de aanbieding erbij. */
  function minst(p) { return p.actie && !p.actie.online ? ondergrens(p.cent, p.actie) : p.cent; }

  /**
   * Een pak dat meer kost terwijl er niet meer in zit, is nooit de voordeligste keuze. Dat laten we weg, en het laagste bedrag blijft precies gelijk.
   * Zo rekent de planner met een handvol pakken per product in plaats van met honderden.
   */
  function zinvol(lijst) {
    const uit = [];
    lijst.slice().sort(function (a, b) { return a.cent - b.cent || b.inhoud.aantal - a.inhoud.aantal || (a.link < b.link ? -1 : 1); }).forEach(function (p) {
      const m = minst(p);
      if (!uit.some(function (q) { return q.cent <= m && q.inhoud.aantal >= p.inhoud.aantal; })) uit.push(p);
    });
    return uit;
  }

  function artikel(p) {
    return { id: productId(p), ingredientId: p.ingredientId, koppeling: 'bevestigd', winkel: p.winkel, naam: p.naam, variant: null, inhoud: p.inhoud, prijs: { cent: p.cent, per: 'verpakking', soort: 'normaal' },
      artikelnummer: null, bronnummer: null, productlink: overdracht.productlink(p.link, p.winkel), geldig: null, herkomst: { bron: p.winkel, gecontroleerd: p.gezien }, live: true };
  }
  function actie(p) {
    const a = p.actie;
    const id = productId(p);
    return { id: soorten.aanbiedingId(id), winkel: p.winkel, naam: p.naam, regel: a.regel, productIds: [id], combineren: false, van: a.van, tm: a.tm, kaart: FE.prijzen.prijslijst.LIJSTEN[p.winkel].kaart, persoonlijk: false, geactiveerd: false,
      alleenOnline: a.online, maxKeer: null, stapelen: false, status: 'bevestigd', herkomst: { bron: p.winkel, gecontroleerd: p.gezien }, live: true };
  }

  /** Welke eigen prijzen blijven meedoen, en welke pakken uit de lijst vervangen ze? */
  function verdeel(stand, lijsten, vandaag) {
    const eigen = keuken.bron(stand).lees();
    const soort = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i]; }));
    const live = lijsten.reduce(function (uit, l) { return uit.concat(l.producten.filter(function (p) { return !p.op; })); }, []);
    const gedekt = new Set(live.map(function (p) { return p.winkel + p.ingredientId; }));
    const loopt = function (id, v) { const a = keuken.waarde(stand, soorten.aanbiedingId(id)); return v.bron === 'koopwizer' && ((!!a && a.status !== 'uit' && a.periode.tm >= vandaag) || (!!v.geldig && v.geldig.tm >= vandaag)); };
    const nummers = new Map(); // winkel en nummer → jouw prijs
    const maten = new Set();
    const artikelen = eigen.artikelen.filter(function (a) {
      const v = keuken.waarde(stand, a.id);
      const opgehaald = aanbiedingen.opgehaald(v);
      if (opgehaald && gedekt.has(a.winkel + a.ingredientId) && !loopt(a.id, v)) return false;
      if (opgehaald) return true;
      const n = nummer(a.productlink, a.winkel);
      const inhoud = a.inhoud && naarBasis(a.inhoud, soort.get(a.ingredientId));
      // Zonder adres weten we niet welk merk het is. Dan geldt jouw prijs voor elk pak met dezelfde inhoud.
      if (n) nummers.set(a.winkel + n, a); else if (inhoud) maten.add([a.winkel, a.ingredientId, inhoud].join('|'));
      return true;
    });
    const doet = new Set(artikelen.map(function (a) { return a.id; }));
    // Heb je voor zo'n pak zelf geen aanbieding ingevuld, dan telt die van de winkel.
    const erbij = live.reduce(function (uit, p) {
      const a = p.actie && nummers.get(p.winkel + nummer(p.link, p.winkel));
      return a && !keuken.waarde(stand, soorten.aanbiedingId(a.id)) ? uit.concat(Object.assign(actie(p), { id: soorten.aanbiedingId(a.id), productIds: [a.id] })) : uit;
    }, []);
    return {
      artikelen: artikelen, aanbiedingen: eigen.aanbiedingen.filter(function (a) { return a.productIds.some(function (id) { return doet.has(id); }); }).concat(erbij),
      live: live.filter(function (p) { return !nummers.has(p.winkel + nummer(p.link, p.winkel)) && !maten.has([p.winkel, p.ingredientId, p.inhoud.aantal].join('|')); })
    };
  }

  const gemaakt = new WeakMap();
  /** Je eigen prijzen en de nieuwste winkelprijzen samen, in de vorm voor de rekenmotor. lijsten: van prijslijst.lees. */
  function levering(stand, lijsten, vandaag) {
    const al = gemaakt.get(stand);
    if (al && al.lijsten === lijsten && al.vandaag === vandaag) return al.uit;
    const d = verdeel(stand, lijsten, vandaag);
    const per = new Map();
    d.live.forEach(function (p) { const s = p.winkel + p.ingredientId; if (!per.has(s)) per.set(s, []); per.get(s).push(p); });
    const mee = Array.from(per.values()).reduce(function (uit, l) { return uit.concat(zinvol(l)); }, []);
    const uit = FE.reken.prijsbron.controleer({
      artikelen: d.artikelen.concat(mee.map(artikel)), aanbiedingen: d.aanbiedingen.concat(mee.filter(function (p) { return p.actie; }).map(actie)),
      peildatum: d.artikelen.map(function (a) { return a.herkomst.gecontroleerd; }).concat(mee.map(function (p) { return p.gezien; })).filter(Boolean).sort()[0] || null, dekking: { ah: 'gedeeltelijk', jumbo: 'gedeeltelijk' }
    });
    uit.live = true;
    // Alle pakken, ook die je nu beter niet kunt kopen. Staat zo'n pak nog op een oudere bon, dan vinden we het hier terug.
    uit.alle = new Map(d.live.map(function (p) { return [productId(p), p]; }));
    gemaakt.set(stand, { lijsten: lijsten, vandaag: vandaag, uit: uit });
    return uit;
  }

  /** Eén pak uit de prijslijst, met zijn aanbieding. → { artikel, aanbieding: null | { … } } of null */
  function vind(l, id) {
    const p = l && l.alle ? l.alle.get(id) : null;
    return p ? { artikel: artikel(p), aanbieding: p.actie ? actie(p) : null } : null;
  }
  /**
   * Het bewaarde product bij dit nummer. Staat het alleen in de prijslijst, dan maken we er een dat je kunt invullen en bewaren (nieuw: true).
   * → record, met actie: { velden } als de winkel nu een aanbieding heeft
   */
  function record(stand, l, id) {
    const r = stand.records.get(id);
    if (r && !r.verwijderd) return r;
    const v = vind(l, id);
    if (!v) return null;
    const a = v.artikel;
    const b = v.aanbieding;
    return { recordId: id, recordType: 'winkelproduct', nieuw: true, verwijderd: false,
      velden: { ingredientId: a.ingredientId, winkel: a.winkel, naam: a.naam, variant: null, inhoud: a.inhoud, prijs: a.prijs, artikelnummer: null, bronnummer: null, productlink: a.productlink, bron: a.winkel, gecontroleerd: a.herkomst.gecontroleerd },
      actie: b ? { velden: { regel: b.regel, periode: { van: b.van, tm: b.tm }, kaart: b.kaart, alleenOnline: b.alleenOnline, maxKeer: null, persoonlijk: false, geactiveerd: false, status: b.status } } : null };
  }

  // ---------- Bekijken en vergelijken ----------

  /** Centen per kilo, liter of stuk. */
  function perMaat(cent, inhoud) { return cent / inhoud.aantal * (inhoud.eenheid === 'stuks' ? 1 : 1000); }

  /** Wat één pak vandaag gemiddeld kost als je de aanbieding gebruikt, of null als die nu niet voor jou geldt. Bij 1+1 gratis is dat de helft: dan koop je er twee. */
  function metActie(p, vandaag, kaarten) {
    const a = p.actie;
    const kaart = FE.prijzen.prijslijst.LIJSTEN[p.winkel].kaart;
    return !a || a.online || a.van > vandaag || a.tm < vandaag || (kaart && !(kaarten || {})[kaart]) ? null : ondergrens(p.cent, a);
  }

  /**
   * Alles wat de app kent, per ingrediënt. → [{ id, naam, eenheid, afdeling, rijen: [{ id: productnummer, winkel, naam, cent, inhoud, ongeveer, actie, nu: prijs met aanbieding | null, per: centen per maat, gezien, link, eigen }], best: { ah: rij, jumbo: rij }, laagste: winkel | null }]
   * De rijen staan op prijs per kilo, liter of stuk. Eigen prijzen staan ertussen.
   */
  function overzicht(stand, lijsten, vandaag) {
    const d = verdeel(stand, lijsten, vandaag);
    const kaarten = keuken.kaarten(stand);
    const soort = new Map(ingredienten.LIJST.map(function (i) { return [i.id, i]; }));
    const per = new Map();
    const zet = function (id, r) { if (!per.has(id)) per.set(id, []); per.get(id).push(r); };
    d.live.forEach(function (p) {
      const nu = metActie(p, vandaag, kaarten);
      zet(p.ingredientId, { id: productId(p), winkel: p.winkel, naam: p.naam, cent: p.cent, inhoud: p.inhoud, ongeveer: p.ongeveer, actie: p.actie, nu: nu, per: perMaat(nu == null ? p.cent : nu, p.inhoud), gezien: p.gezien, link: p.link, eigen: false });
    });
    d.artikelen.forEach(function (a) {
      const i = soort.get(a.ingredientId);
      const cent = verpakking(a);
      const inhoud = i && naarBasis(a.inhoud, i);
      if (cent == null || !inhoud || (a.geldig && (vandaag < a.geldig.van || vandaag > a.geldig.tm))) return;
      const h = { aantal: inhoud, eenheid: i.eenheid };
      const x = d.aanbiedingen.find(function (y) { return y.status !== 'uit' && y.tm >= vandaag && y.productIds.indexOf(a.id) !== -1; });
      const act = x ? { tekst: FE.reken.acties.tekst(x), van: x.van, tm: x.tm, online: x.alleenOnline } : null;
      const nu = x && !x.alleenOnline && x.van <= vandaag && (!x.kaart || kaarten[x.kaart]) && (!x.persoonlijk || x.geactiveerd) ? ondergrens(cent, x) : null;
      zet(a.ingredientId, { id: a.id, winkel: a.winkel, naam: a.naam, cent: cent, inhoud: h, ongeveer: false, actie: act, nu: nu, per: perMaat(nu == null ? cent : nu, h), gezien: a.herkomst.gecontroleerd, link: a.productlink, eigen: true });
    });
    return ingredienten.LIJST.filter(function (i) { return per.has(i.id); }).map(function (i) {
      const rijen = per.get(i.id).sort(function (a, b) { return a.per - b.per || (a.naam < b.naam ? -1 : 1); });
      const best = { ah: rijen.find(function (r) { return r.winkel === 'ah'; }) || null, jumbo: rijen.find(function (r) { return r.winkel === 'jumbo'; }) || null };
      const v = best.ah && best.jumbo ? Math.round(best.ah.per) - Math.round(best.jumbo.per) : null;
      return { id: i.id, naam: i.naam, eenheid: i.eenheid, afdeling: ingredienten.afdelingVan(i.id), rijen: rijen, best: best, laagste: v ? (v < 0 ? 'ah' : 'jumbo') : null };
    });
  }

  /** Prijzen die een eerdere versie voor je bewaarde en die nu niet meer meetellen. → [record] */
  function overbodig(stand, lijsten, vandaag) {
    const doet = new Set(verdeel(stand, lijsten, vandaag).artikelen.map(function (a) { return a.id; }));
    return keuken.levend(stand, 'winkelproduct').filter(function (r) { return !doet.has(r.recordId); });
  }

  FE.gegevens.prijslaag = { levering, vind, record, productId, nummer, zinvol, perMaat, metActie, overzicht, overbodig };
})(FE);
