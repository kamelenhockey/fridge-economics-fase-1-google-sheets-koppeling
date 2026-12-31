/*
  Van een gelezen of opgehaalde aanbieding naar je eigen prijzen. Alles gaat eerst langs jou.

  Bronnen: 'zelf' typte je in, 'winkel' betaalde je echt bij je aankoop, 'geplakt' las de app uit tekst, 'jumbo' komt van Jumbo.com, 'ah' komt van AH Prijsindex, 'koopwizer' is een aanbieding uit de folder, 'schatting' is een richtprijs.
  Dezelfde winkel, hetzelfde ingrediënt en dezelfde inhoud geeft altijd hetzelfde record. Nog eens plakken werkt dus bij en maakt niets dubbel.
*/
(function (FE) {
  'use strict';

  const { soorten, datum, ids } = FE.kern;
  const { invullen, keuken, lezen, woorden } = FE.gegevens;
  const { waarde, levend } = keuken;
  const BRON = { zelf: 'zelf ingevuld', winkel: 'betaald in jouw winkel', geplakt: 'geplakt en nagekeken', ah: 'AH Prijsindex', jumbo: 'Jumbo.com', koopwizer: 'KoopWizer, door jou nagekeken', schatting: 'richtprijs', demo: 'verzonnen voorbeeldprijs', voorbeeld: 'verzonnen voorbeeldprijs', test: 'testprijs' };

  function kenmerk(winkel, ingredientId, inhoud) { return 'winkelproduct:' + winkel + '-' + ingredientId.replace(/^ingredient:/, '') + '-' + String(inhoud.aantal).replace('.', '_') + inhoud.eenheid; }
  /** Heeft de app deze prijs opgehaald? Dan mag een nieuwe hem vervangen. Wat jij zelf hebt ingevuld niet. Een richtprijs die versie 4.1 opzocht heeft het veld productlink, soms leeg. Je eigen schatting heeft dat veld niet. */
  function opgehaald(v) { return v.bron === 'ah' || v.bron === 'jumbo' || v.bron === 'koopwizer' || (v.bron === 'schatting' && v.productlink !== undefined); }
  /** Een ander merk met dezelfde inhoud krijgt een eigen, vast kenmerk. erbij: Map id → naam van wat we in dezelfde keer toevoegen. */
  function productId(stand, r, erbij) {
    const id = kenmerk(r.winkel, r.ingredientId, r.inhoud);
    const al = waarde(stand, id) || (erbij && erbij.has(id) ? { naam: erbij.get(id) } : null);
    const naam = function (x) { return woorden.normaal(woorden.kaal(x)); };
    if (!al || naam(al.naam) === naam(r.naam) || al.bron === 'schatting') return id;
    return (id + '-' + woorden.normaal(r.naam).replace(/[^a-z0-9]+/g, '-')).slice(0, 118).replace(/-+$/, '');
  }

  /** Een opgehaalde deal in dezelfde vorm als een geplakte regel, met alles wat nog onduidelijk is. */
  function vanDeal(d, eigen, vandaag) {
    const r = lezen.aanbieding([d.naam, d.inhoud].filter(Boolean).join(' | '), eigen, vandaag);
    r.winkel = d.winkel; r.naam = d.inhoud ? woorden.zonderInhoud(d.naam) || d.naam : d.naam; r.bron = 'koopwizer'; r.nummer = d.nummer; r.link = d.link;
    const g = woorden.zoek(d.naam, eigen) || (r.ingredient ? { ingredient: r.ingredient, zeker: false } : null);
    r.ingredient = g ? g.ingredient : null; r.zeker = !!g && g.zeker;
    const samen = d.samen || 1;
    // De normale prijs in de folder geldt voor evenveel pakken als de actieprijs. Per pak moet dat precies uitkomen, anders vragen we het.
    const normaal = d.normaalCent && d.normaalCent % samen === 0 ? d.normaalCent / samen : null;
    const per = d.perKilo && r.ingredient && r.ingredient.eenheid === 'g' ? 'kg' : 'verpakking';
    const gewoon = normaal ? { cent: normaal, per: per, soort: 'normaal' } : null;
    if (d.regel && d.regel.soort !== 'vaste-prijs') { r.regel = d.regel; r.prijs = gewoon; }
    else if (samen > 1 && d.actieCent) { r.regel = { soort: 'x-voor-y', stuks: samen, cent: d.actieCent }; r.prijs = gewoon; }
    else if (d.actieCent && gewoon && per === 'verpakking') { r.regel = { soort: 'vaste-prijs', cent: d.actieCent }; r.prijs = gewoon; }
    else { r.regel = null; r.prijs = d.actieCent || normaal ? { cent: d.actieCent || normaal, per: per, soort: d.actieCent ? 'verkoop' : 'normaal' } : null; }
    r.kaart = !!d.kaart;
    r.let = [d.uitleg ? 'Folder: ' + d.uitleg.replace(/[. ]+$/, '') + '.' : null, d.dagen ? 'Alleen geldig: ' + d.dagen + '.' : null, d.opIsOp ? 'Op is op.' : null].filter(Boolean).join(' ') || null;
    // Zonder begindatum weten we alleen dat de actie er vandaag al was.
    r.periode = { van: d.van || vandaag, tm: d.tm };
    r.mist = [].concat(r.ingredient ? (r.zeker ? [] : ['koppeling']) : ['ingredient'], r.inhoud ? [] : ['inhoud'], r.prijs ? [] : ['prijs'], d.tm ? [] : ['periode'], d.duidelijk && !d.dagen ? [] : ['voorwaarde']);
    return r;
  }


  /** Wat ontbreekt er nog voordat deze regel mee mag tellen? → [tekst] */
  function mist(r) {
    const uit = [];
    if (!r.winkel) uit.push('Kies de winkel.');
    if (!r.ingredientId && !r.nieuw) uit.push('Bij welk ingrediënt hoort dit?');
    if (!r.inhoud || !(r.inhoud.aantal > 0)) uit.push('Hoeveel zit er in één verpakking?');
    if (!r.prijs || !r.prijs.cent) uit.push('Wat kost één verpakking zonder actie?');
    if (r.tijdelijk && (!r.periode || !datum.isDatum(r.periode.van) || !datum.isDatum(r.periode.tm))) uit.push('Van wanneer tot wanneer geldt dit?');
    else if (r.tijdelijk && r.periode.van > r.periode.tm) uit.push('De einddatum ligt voor de begindatum.');
    return uit;
  }

  /**
   * rijen: [{ winkel, naam, ingredientId | nieuw: { naam, eenheid }, inhoud, prijs: { cent, per, soort }, regel | null, periode, tijdelijk, kaart, persoonlijk, geactiveerd, alleenOnline, maxKeer, combineren, bron, link, gezien: dag waarop de bron de prijs zag }]
   * behoud: true laat records staan die jij zelf hebt ingevuld of verbeterd (bij verversen), behalve als een rij vervang: true heeft.
   */
  function bewaar(stand, rijen, vandaag, behoud) {
    let uit = [];
    const gemaakt = new Set();
    const gezien = new Map();
    rijen.forEach(function (r) {
      if (mist(r).length) return;
      let ing = r.ingredientId;
      const kent = ing && FE.gegevens.ingredienten.PER_ID.get(ing);
      const i = invullen.ingredient(stand, r.nieuw ? r.nieuw.naam : (waarde(stand, ing) || kent || {}).naam || r.naam, r.nieuw ? r.nieuw.eenheid : (kent || {}).eenheid || r.inhoud.eenheid, false);
      if (!gemaakt.has(i.id)) { gemaakt.add(i.id); uit = uit.concat(i.wijzigingen); }
      ing = i.id;
      const id = r.recordId || productId(stand, Object.assign({}, r, { ingredientId: ing }), gezien);
      if (gezien.has(id)) return; // twee keer dezelfde regel geplakt
      gezien.set(id, r.naam);
      const al = waarde(stand, id);
      if (behoud && al && !opgehaald(al) && !r.vervang) return;
      const zonderActie = r.tijdelijk && !r.regel;
      uit = uit.concat(invullen.zet(stand, 'winkelproduct', id, { ingredientId: ing, winkel: r.winkel, naam: r.naam, variant: r.variant || null, inhoud: r.inhoud, prijs: { cent: r.prijs.cent, per: r.prijs.per || 'verpakking', soort: r.prijs.soort || 'normaal' },
        artikelnummer: r.artikelnummer || null, bronnummer: r.nummer || null, bron: r.bron || 'zelf', gecontroleerd: r.gezien || vandaag, geldig: zonderActie ? { van: r.periode.van, tm: r.periode.tm } : null, productlink: FE.gegevens.overdracht.productlink(r.link, r.winkel) }));
      const a = soorten.aanbiedingId(id);
      const oud = stand.records.get(a);
      if (!r.regel) { if (oud && !oud.verwijderd) uit = uit.concat(invullen.weg(oud)); return; }
      // Dezelfde aanbieding die jij hebt uitgezet, blijft uit.
      const uitgezet = behoud && oud && !oud.verwijderd && oud.velden.status === 'uit' && ids.stabiel([oud.velden.regel, oud.velden.periode]) === ids.stabiel([r.regel, { van: r.periode.van, tm: r.periode.tm }]);
      uit = uit.concat(invullen.zet(stand, 'aanbieding', a, { winkel: r.winkel, naam: r.naam, regel: r.regel, productIds: [id], periode: { van: r.periode.van, tm: r.periode.tm }, kaart: r.kaart || null, maxKeer: r.maxKeer || null,
        persoonlijk: !!r.persoonlijk, geactiveerd: !!r.geactiveerd, alleenOnline: !!r.alleenOnline, combineren: false, stapelen: false, status: uitgezet ? 'uit' : 'bevestigd', bron: r.bron || 'zelf', gecontroleerd: vandaag }));
    });
    return uit;
  }

  function schakel(stand, actieRecord, aan) { return invullen.gewijzigd(actieRecord, { status: aan ? 'bevestigd' : 'uit' }); }

  /** Hoeveel van je eigen prijzen en acties zijn per winkel nu bruikbaar? */
  function telling(stand, winkel, vandaag) {
    const uit = { prijzen: 0, richtprijzen: 0, acties: 0, verlopen: 0, uit: 0 };
    levend(stand, 'winkelproduct').forEach(function (r) { if (r.velden.winkel === winkel && r.velden.prijs) { if (r.velden.bron === 'schatting') uit.richtprijzen++; else uit.prijzen++; } });
    levend(stand, 'aanbieding').forEach(function (r) {
      const v = r.velden;
      if (v.winkel !== winkel) return;
      if (v.status === 'uit') uit.uit++; else if (v.periode.tm < vandaag) uit.verlopen++; else uit.acties++;
    });
    return uit;
  }

  FE.gegevens.aanbiedingen = { BRON, opgehaald, kenmerk, productId, vanDeal, mist, bewaar, schakel, telling };
})(FE);
