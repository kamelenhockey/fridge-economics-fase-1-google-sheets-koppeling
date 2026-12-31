/*
  Van een ingevuld formulier naar wijzigingen voor het werkblad.
  Elke functie geeft een lijst die in één keer wordt bewaard: blad.voerUit(lijst). Een lege lijst betekent: niets veranderd.
  Wijzigingen bouwen voort op het record dat de gebruiker zag. Zo valt een wijziging op een ander apparaat op.
*/
(function (FE) {
  'use strict';

  const { schema, samenvoegen, soorten, datum, ids } = FE.kern;
  const { waarde } = FE.gegevens.keuken;

  function gewijzigd(record, velden) {
    const anders = {};
    Object.keys(velden).forEach(function (n) { if (ids.stabiel(velden[n]) !== ids.stabiel(record.velden[n])) anders[n] = velden[n]; });
    const namen = Object.keys(anders);
    if (!namen.length) return [];
    // Zijn alle velden nieuw, zoals een maaltijd erbij in een bestaande week, dan bouwt de wijziging voort op het hele record.
    const basis = samenvoegen.basisVoor(record, namen);
    return [{ recordType: record.recordType, recordId: record.recordId, velden: anders, basis: basis.length ? basis : samenvoegen.basisVoor(record, Object.keys(record.koppen)) }];
  }
  function weg(record) {
    const v = {}; v[schema.VERWIJDERD] = true;
    return { recordType: record.recordType, recordId: record.recordId, actie: 'verwijder', velden: v, basis: samenvoegen.basisVoor(record, [schema.VERWIJDERD]) };
  }
  /** Maakt een record aan, werkt het bij, of haalt het terug als het eerder is verwijderd. */
  function zet(stand, type, id, velden) {
    const r = stand.records.get(id);
    if (!r) return [{ recordType: type, recordId: id, velden: velden, basis: [] }];
    if (!r.verwijderd) return gewijzigd(r, velden);
    const v = Object.assign({}, velden); v[schema.VERWIJDERD] = false;
    return [{ recordType: type, recordId: id, velden: v, basis: samenvoegen.basisVoor(r, [schema.VERWIJDERD]) }];
  }

  /** Hoe ziet de stand eruit als je dit zou bewaren? Alleen om mee te rekenen: er wordt niets opgeslagen. */
  function schijn(stand, lijst) {
    const records = new Map(stand.records);
    lijst.forEach(function (w) {
      const r = records.get(w.recordId);
      const velden = Object.assign({}, r && r.velden, w.velden);
      const wis = velden[schema.VERWIJDERD];
      delete velden[schema.VERWIJDERD];
      records.set(w.recordId, Object.assign({ recordType: w.recordType, recordId: w.recordId, koppen: {}, verschillen: [], begonnen: '9' }, r, { velden: velden, verwijderd: wis === undefined ? !!(r && r.verwijderd) : !!wis }));
    });
    return Object.assign({}, stand, { records: records });
  }

  /** Zoekt het ingrediënt op naam of maakt het aan. Een bestaand ingrediënt houdt zijn eenheid. */
  function ingredient(stand, naam, eenheid, bederfelijk) {
    const id = soorten.ingredientId(naam);
    const bestaat = waarde(stand, id);
    if (bestaat) return { id: id, naam: bestaat.naam, eenheid: bestaat.eenheid, wijzigingen: [] };
    const kent = FE.gegevens.ingredienten.PER_ID.get(id);
    const past = kent && FE.reken.eenheden.naarBasis({ aantal: 1, eenheid: eenheid }, kent) != null; // dan rekenen we zoals de recepten
    const basis = past ? kent.eenheid : (FE.reken.eenheden.BASIS[eenheid] || [eenheid])[0];
    return { id: id, naam: naam, eenheid: basis, wijzigingen: zet(stand, 'ingredient', id, { naam: naam, eenheid: basis, bederfelijk: kent ? kent.bederfelijk : !!bederfelijk }) };
  }

  /** f: { naam, hoeveelheid, plaats, gebruikVoor, eerstOp } */
  function voorraad(stand, f, record, vandaag) {
    const velden = { begin: f.hoeveelheid, plaats: f.plaats, gebruikVoor: f.gebruikVoor || null };
    if (f.eerstOp) velden.eerstOp = true;
    if (record) {
      const w = gewijzigd(record, velden);
      return w.length ? gewijzigd(record, Object.assign(velden, { bevestigdOp: vandaag })) : [];
    }
    const i = ingredient(stand, f.naam, f.hoeveelheid.eenheid, f.plaats === 'koelkast');
    return i.wijzigingen.concat({ recordType: 'voorraadpartij', recordId: schema.nieuwId('voorraadpartij'), basis: [],
      velden: Object.assign({ ingredientId: i.id, bevestigdOp: vandaag }, velden) });
  }

  /** f: { naam, datum, eters }. Nieuwe hoeveelheden gelden voor het aantal eters van dat moment. */
  function eetmoment(f, record) {
    const velden = { datum: f.datum, naam: f.naam, eters: f.eters };
    if (record) return gewijzigd(record, velden); // een andere dag blijft binnen dezelfde week
    return [{ recordType: 'eetmoment', recordId: schema.nieuwId('eetmoment'), basis: [],
      velden: Object.assign({ week: datum.maandagVan(f.datum), porties: f.eters }, velden) }];
  }
  /** Met het eetmoment gaan ook zijn ingrediënten weg. */
  function wisEetmoment(eet) { return [weg(eet.record)].concat(eet.ingredienten.map(function (x) { return weg(x.record); })); }

  /** f: { naam, hoeveelheid } voor zoveel eters als er nu mee-eten */
  function behoefte(stand, eet, f, record) {
    // Bewaard wordt altijd per 'porties', zodat een extra eter later goed meetelt.
    const factor = eet.eters && eet.porties ? eet.porties / eet.eters : 1;
    const h = { aantal: Math.round(f.hoeveelheid.aantal * factor * 1e6) / 1e6, eenheid: f.hoeveelheid.eenheid };
    if (record) return gewijzigd(record, { hoeveelheid: h });
    const i = ingredient(stand, f.naam, h.eenheid, false);
    return i.wijzigingen.concat(zet(stand, 'behoefte', soorten.behoefteId(eet.id, i.id),
      { week: eet.week, eetmomentId: eet.id, ingredientId: i.id, hoeveelheid: h }));
  }

  /** Zelfde winkel, ingrediënt en inhoud geeft op elk apparaat hetzelfde nummer. Een tweede soort krijgt een eigen nummer. */
  function productId(stand, winkel, ingredientId, inhoud) {
    const id = 'winkelproduct:' + winkel + '-' + ingredientId.replace(/^ingredient:/, '') + '-' + String(inhoud.aantal).replace('.', '_') + inhoud.eenheid;
    const r = stand.records.get(id);
    return r && !r.verwijderd ? schema.nieuwId('winkelproduct') : id;
  }

  /**
   * f: { ingredientId, winkel, naam, inhoud, prijs, bron: 'zelf' | 'schatting', actie: null | { regel, periode, kaart, maxKeer, persoonlijk, geactiveerd } }
   * Opslaan is de bevestiging: jij hebt de prijs en de actie zelf nagekeken.
   */
  function prijs(stand, f, record, vandaag) {
    const id = record ? record.recordId : productId(stand, f.winkel, f.ingredientId, f.inhoud);
    const velden = { ingredientId: f.ingredientId, winkel: f.winkel, naam: f.naam, inhoud: f.inhoud, prijs: f.prijs, bron: f.bron || 'zelf' };
    const vast = { variant: null, artikelnummer: null, bronnummer: null, gecontroleerd: vandaag };
    let uit = [];
    if (!record || record.nieuw) uit = zet(stand, 'winkelproduct', id, Object.assign(vast, record ? record.velden : null, velden, record ? { gecontroleerd: vandaag } : null)); // nieuw: een pak uit de prijslijst, dat houdt zijn adres
    else if (gewijzigd(record, velden).length) uit = gewijzigd(record, Object.assign({ gecontroleerd: vandaag }, velden));

    const actieId = soorten.aanbiedingId(id);
    const oud = stand.records.get(actieId);
    if (!f.actie) return oud && !oud.verwijderd ? uit.concat(weg(oud)) : uit;
    const a = Object.assign({ winkel: f.winkel, naam: f.naam, productIds: [id], combineren: false, stapelen: false, alleenOnline: false,
      status: 'bevestigd', bron: 'zelf' }, f.actie);
    if (oud && !oud.verwijderd && !gewijzigd(oud, a).length) return uit;
    return uit.concat(zet(stand, 'aanbieding', actieId, Object.assign({ gecontroleerd: vandaag }, a)));
  }
  function wisPrijs(stand, record) {
    const a = stand.records.get(soorten.aanbiedingId(record.recordId));
    return [weg(record)].concat(a && !a.verwijderd ? weg(a) : []);
  }

  /** Wat je altijd in huis hebt, telt niet mee op je lijst. Dat geldt alleen voor wat je hier zelf aanvinkt. lijst: [{ naam, aanwezig }] */
  function basisproducten(stand, lijst) {
    return lijst.reduce(function (uit, x) {
      const id = soorten.ingredientId(x.naam);
      const r = stand.records.get(soorten.basisproductId(id));
      return !r && !x.aanwezig ? uit : uit.concat(zet(stand, 'basisproduct', soorten.basisproductId(id), { ingredientId: id, naam: x.naam, aanwezig: x.aanwezig }));
    }, []);
  }

  function kaart(stand, naam, actief) { return zet(stand, 'klantkaart', soorten.klantkaartId(naam), { kaart: naam, actief: actief }); }
  function boodschappendag(stand, week, dag) { return zet(stand, 'boodschappendag', soorten.boodschappendagId(week), { week: week, datum: dag }); }

  FE.gegevens.invullen = { weg, zet, gewijzigd, schijn, ingredient, voorraad, eetmoment, wisEetmoment, behoefte, prijs, wisPrijs, basisproducten, kaart, boodschappendag };
})(FE);
