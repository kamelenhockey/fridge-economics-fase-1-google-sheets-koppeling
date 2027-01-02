/*
  Wat er op een moment in je koelkast, vriezer en voorraadkast ligt, en op welke plek. Tekent niets en bewaart niets.
  De tekening, de lijst en het detailvenster gebruiken allemaal deze inhoud. Daardoor zeggen ze altijd hetzelfde.
*/
(function (FE) {
  'use strict';

  const { rond, alsTekst } = FE.reken.eenheden;
  const { soorten } = FE.kern;

  /** De vaste plekken, van boven naar onder. */
  const ZONES = {
    koelkast: { zuivel: 'Bovenste plank', midden: 'Middelste plank', onder: 'Onderste plank', lade: 'Groentelade', deur: 'Deur' },
    voorraadkast: { droog: 'Pasta, rijst en granen', blik: 'Blik en pot', fles: 'Flessen en kruiden', brood: 'Brood, aardappels en fruit' },
    vriezer: { groente: 'Bovenste la', vlees: 'Middelste la', rest: 'Onderste la' }
  };
  // Is een plek vol, dan schuift het door naar hier. Is het daar ook vol, dan gaat de rest achter een knop.
  const DOOR = { zuivel: ['onder', 'midden'], midden: ['onder'], deur: ['onder'], onder: ['midden'], droog: ['brood', 'fles'], blik: ['brood', 'fles'], fles: ['brood'], brood: ['fles'], groente: ['rest'], vlees: ['rest'] };

  const POT = /currypasta|misopasta|currysaus|pastasaus|pizzasaus|tacosaus|satésaus|tomatensaus/i;
  const DROOG = /pasta$|^penne|spaghetti|^fusilli|^macaroni|^tagliatelle|^linguine|^farfalle|^rigatoni|^orzo|^vermicelli|noedels|^mie$|rijst|couscous|^bulgur|^quinoa|^polenta|^lasagne|^havermout|^muesli|^granola|^cornflakes|^crackers|^beschuit|^paneermeel|bloem$|bakmeel|mix$|^maizena|^suiker|^rode linzen|^spliterwten|^gnocchi|noten$|^amandelen|^pinda’s|pitten$|zaad$|^geraspte kokos|^rozijnen|^gedroogde|^gebakken uitjes|^kroepoek|^tacoschelpen/i;
  const FLES = /kruiden$|poeder$|olie$|azijn$|saus$|^ketjap|^sriracha|ketchup$|^mayonaise|dressing$|^kaneel|^komijn|^kurkuma|^oregano|^tijm|^laurier|^nootmuskaat|^chilivlokken|^garam|^ras el|^gemalen|^rozemarijn|^zout$|^peper$/i;

  /** Op welke plank hoort dit? i: { naam, afdeling } */
  function zone(i, plaats) {
    const n = i.naam;
    if (plaats === 'vriezer') return i.afdeling === 'Groente en fruit' || /spinazie|erwten|bonen|edamame|boerenkool|fruit$|groente/i.test(n) ? 'groente' : i.afdeling === 'Vlees, vis en vega' || /vis|garnalen|friet|aardappel|rösti/i.test(n) ? 'vlees' : 'rest';
    if (plaats === 'voorraadkast') return i.afdeling === 'Groente en fruit' || i.afdeling === 'Brood' ? 'brood' : POT.test(n) ? 'blik' : DROOG.test(n) ? 'droog' : FLES.test(n) ? 'fles' : 'blik';
    if (i.afdeling === 'Groente en fruit') return /^aardappelpuree/i.test(n) ? 'onder' : 'lade';
    if (i.afdeling === 'Zuivel en eieren') return 'zuivel';
    if (i.afdeling === 'Vlees, vis en vega') return 'midden';
    return i.afdeling === 'Voorraadkast' && !/^(verse|gevulde) pasta/i.test(n) ? 'deur' : 'onder';
  }

  /**
   * b: de basis uit js/schermen/voorstel.js. T: de tijdlijn. moment: het id van een moment, of null voor nu.
   * → { stand, items }. Een item is een product (alles van één soort op één plek) of een bakje met klaargemaakte porties.
   *   { sleutel, soort: 'product' | 'bakje' | 'basis', plaats, zone, naam, aantal | null, tekst, gepland, opzij, vrij, gebruikVoor, eerstOp, partijen, nieuw, rang }
   */
  function maak(b, T, moment) {
    const S = T.stand(moment);
    const verleden = S.soort === 'historie' || S.soort === 'geen';
    const ing = b.ctx.ingredienten;
    const per = new Map();
    const rang = new Map(Array.from(ing.keys()).map(function (id, n) { return [id, n]; }));

    const bij = function (ingredientId, plaats) {
      const sleutel = plaats + ':' + ingredientId;
      if (!per.has(sleutel)) {
        const i = ing.get(ingredientId) || { naam: 'Onbekend', eenheid: 'stuks', afdeling: 'Overig' };
        per.set(sleutel, { sleutel: sleutel, soort: 'product', ingredientId: ingredientId, ingredient: i, naam: i.naam, eenheid: i.eenheid, plaats: plaats, zone: zone(i, plaats), rang: rang.has(ingredientId) ? rang.get(ingredientId) : 9999,
          aantal: 0, gepland: 0, opzij: 0, vrij: 0, gebruikVoor: null, eerstOp: false, schatting: false, partijen: [], nieuw: [] });
      }
      return per.get(sleutel);
    };

    b.ctx.partijen.forEach(function (p) {
      if (p.basis) {
        if (verleden) return;
        const i = ing.get(p.ingredientId);
        const plaats = (i && i.plaats) || 'voorraadkast';
        per.set('basis:' + p.ingredientId, { sleutel: 'basis:' + p.ingredientId, soort: 'basis', ingredientId: p.ingredientId, ingredient: i, naam: i.naam, eenheid: i.eenheid, plaats: plaats, zone: zone(i, plaats), rang: rang.get(p.ingredientId), aantal: null, tekst: 'altijd in huis', gepland: 0, opzij: 0, vrij: 0, gebruikVoor: null, eerstOp: false, partijen: [], nieuw: [] });
        return;
      }
      const n = S.aantallen.get(p.id);
      const geschat = p.tot !== undefined;
      if (n === undefined || (!n && !geschat && n !== null) || (geschat && p.tot !== null && !FE.reken.voorraad.hooguit(p))) return;
      const x = bij(p.ingredientId, soorten.PLAATSEN[p.plaats] ? p.plaats : 'voorraadkast');
      if (n !== null) x.aantal = rond(x.aantal + n);
      if (geschat || n === null) x.schatting = true;
      x.partijen.push({ id: p.id, aantal: n, partij: p, inhoud: FE.gegevens.tijdlijn.pakinhoud(b.stand, p, ing.get(p.ingredientId)) });
      if (!verleden) x.opzij = rond(x.opzij + Math.min(n || 0, (p.reserveringen || []).reduce(function (s, r) { return s + r.aantal; }, 0)));
      if (p.gebruikVoor && (!x.gebruikVoor || p.gebruikVoor < x.gebruikVoor)) x.gebruikVoor = p.gebruikVoor;
      if (p.eerstOp) x.eerstOp = true;
    });
    S.nieuw.forEach(function (k) {
      if (!k.aantal) return;
      const x = bij(k.ingredientId, k.plaats);
      x.aantal = rond(x.aantal + k.aantal);
      x.nieuw.push(k);
    });

    // Hoeveel hiervan is al voor een maaltijd? Alleen wat nog moet gebeuren telt.
    if (!verleden) {
      const waar = new Map();
      per.forEach(function (x) { x.partijen.forEach(function (p) { waar.set(p.id, x); }); });
      T.later(moment).forEach(function (e) {
        e.eraf.forEach(function (r) {
          const x = r.partijId ? waar.get(r.partijId) : Array.from(per.values()).find(function (y) { return y.ingredientId === r.ingredientId && y.nieuw.length; });
          if (x) x.gepland = rond(x.gepland + r.aantal);
        });
      });
    }
    per.forEach(function (x) {
      if (x.soort !== 'product') return;
      x.gepland = Math.min(x.gepland, rond(x.aantal - x.opzij));
      x.vrij = Math.max(0, rond(x.aantal - x.opzij - x.gepland));
      // Het pak waar je nu uit gebruikt, met zijn inhoud. Weten we die niet, dan tekenen we geen vulstand.
      const inhoud = x.partijen.map(function (p) { return p.inhoud; }).concat(x.nieuw.map(function (k) { return k.inhoud; }));
      x.inhoud = inhoud.length && inhoud.every(function (n) { return n && n === inhoud[0]; }) ? inhoud[0] : null;
      x.tekst = x.schatting ? (x.partijen.length === 1 && !x.partijen[0].partij.mutaties.length && !x.nieuw.length ? soorten.voorraadtekst(x.partijen[0].partij.record.velden.begin) : x.aantal ? 'minstens ' + alsTekst(x.aantal, x.eenheid) : 'hoeveelheid onbekend') : alsTekst(x.aantal, x.eenheid);
      if (x.tekst === 'weet ik niet') x.tekst = 'hoeveelheid onbekend';
      if (x.schatting && !x.aantal) x.aantal = null;
    });
    const bakjes = [];
    S.bakjes.forEach(function (k) {
      [['koelkast', k.koelkast], ['vriezer', k.vriezer]].forEach(function (y) {
        if (!y[1]) return;
        bakjes.push({ sleutel: 'bakje:' + k.id + ':' + y[0], soort: 'bakje', naam: k.naam, plaats: y[0], zone: y[0] === 'koelkast' ? 'midden' : 'rest', rang: 10000, bakje: k, porties: y[1], aantal: y[1], tekst: y[1] + (y[1] === 1 ? ' portie' : ' porties'),
          gepland: 0, opzij: 0, vrij: y[1], gebruikVoor: y[0] === 'koelkast' ? k.goedTot : null, eerstOp: false, partijen: [], nieuw: [] });
      });
    });
    return { stand: S, items: Array.from(per.values()).concat(bakjes).sort(function (x, y) { return x.rang - y.rang || (x.sleutel < y.sleutel ? -1 : 1); }) };
  }

  /**
   * Geeft elk ding een vaste plek. ruimte: { zone: aantal plekken }. vorige: Map(sleutel → 'zone:plek') van de keer hiervoor.
   * Wat al ergens stond, blijft daar staan. Past niet alles, dan komt op de laatste plek een knop voor de rest.
   * → { plekken: { zone: [item | null, ...] }, rest: { zone: [item, ...] }, waar: Map }
   */
  function schik(items, ruimte, vorige) {
    const plekken = {};
    const rest = {};
    const waar = new Map();
    const oud = vorige || new Map();
    Object.keys(ruimte).forEach(function (z) { plekken[z] = new Array(ruimte[z]).fill(null); rest[z] = []; });
    const zet = function (x, z, n) { plekken[z][n] = x; waar.set(x.sleutel, z + ':' + n); };
    const over = items.filter(function (x) {
      const w = oud.get(x.sleutel);
      if (!w) return true;
      const z = w.split(':')[0];
      const n = Number(w.split(':')[1]);
      if (!plekken[z] || n >= plekken[z].length || plekken[z][n]) return true;
      zet(x, z, n);
      return false;
    });
    over.forEach(function (x) {
      const z = [x.zone].concat(DOOR[x.zone] || []).find(function (k) { return plekken[k] && plekken[k].indexOf(null) !== -1; });
      if (z) zet(x, z, plekken[z].indexOf(null)); else (rest[x.zone] || rest[Object.keys(ruimte)[0]]).push(x);
    });
    Object.keys(rest).forEach(function (z) { // de laatste plek is voor de knop, dus wat daar stond schuift mee
      if (!rest[z].length) return;
      const n = plekken[z].length - 1;
      const x = plekken[z][n];
      if (x) { waar.delete(x.sleutel); rest[z].unshift(x); plekken[z][n] = null; }
    });
    return { plekken: plekken, rest: rest, waar: waar };
  }

  FE.gegevens.inhoud = { ZONES, zone, maak, schik };
})(FE);
