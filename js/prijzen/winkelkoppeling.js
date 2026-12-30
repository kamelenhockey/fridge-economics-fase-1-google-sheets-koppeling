/*
  Rechtstreeks op je lijst bij de winkel zetten. Dat mag alleen met een officiële koppeling waarvoor deze website toegang heeft.
  Die is er nu voor geen van beide winkels. Daarom is er niets aangesloten en gebruikt de app kopiëren, delen en de winkellink.

  Een koppeling is { bestemming: 'lijst' | 'winkelmandje', past(regel) → null | reden, voegToe(regels) → belofte van { overgenomen: [{ sleutel, aantal }] } }.
  Dit bestand bewaakt wat er moet gebeuren als zo'n koppeling faalt: nooit dubbel toevoegen en alleen de rest overhouden.
*/
(function (FE) {
  'use strict';

  /** koppelingen: { ah?, jumbo? }. o: { wachttijd } */
  function maak(koppelingen, o) {
    const wacht = (o && o.wachttijd) || 15000;
    const bezig = new Set();
    const over = {};   // winkel → Map(sleutel → aantal dat aantoonbaar is overgenomen)
    const uitkomst = {};
    const heeft = function (w) { return !!koppelingen[w] && !(uitkomst[w] && uitkomst[w].status !== 'klaar'); };

    /** De regels die nog met de hand moeten: alles min wat aantoonbaar al is overgenomen. */
    function rest(w, regels) {
      const m = over[w] || new Map();
      return regels.map(function (r) { return Object.assign({}, r, { aantal: r.aantal - Math.min(r.aantal, m.get(r.sleutel) || 0) }); }).filter(function (r) { return r.aantal > 0; });
    }

    /**
     * Zet de regels op de lijst van de winkel. Alleen na een tik van de gebruiker.
     * → { status: 'klaar' | 'deels' | 'mislukt' | 'onzeker' | 'bezig' | 'geen', over: [regel], niet: [{ regel, reden }], tekst }
     */
    async function zetOp(w, regels) {
      if (!koppelingen[w]) return { status: 'geen', over: rest(w, regels), niet: [], tekst: 'Deze winkel heeft geen koppeling met de app.' };
      if (bezig.has(w)) return { status: 'bezig', over: rest(w, regels), niet: [], tekst: 'Even wachten, we zijn al bezig.' };
      if (uitkomst[w] && uitkomst[w].status === 'onzeker') return Object.assign({}, uitkomst[w], { over: rest(w, regels) }); // eerst zelf controleren
      const open = rest(w, regels);
      const niet = [];
      const goed = open.filter(function (r) { const reden = koppelingen[w].past(r); if (reden) niet.push({ regel: r, reden: reden }); return !reden; });
      if (!goed.length) return uitkomst[w] = { status: open.length ? 'mislukt' : 'klaar', over: open, niet: niet, tekst: open.length ? 'Geen van deze producten kan rechtstreeks.' : 'Alles staat al op je lijst.' };
      bezig.add(w);
      let klok;
      try {
        const antwoord = await Promise.race([koppelingen[w].voegToe(goed), new Promise(function (ok) { klok = setTimeout(function () { ok({ teLaat: true }); }, wacht); })]);
        if (antwoord && antwoord.teLaat) return uitkomst[w] = { status: 'onzeker', over: open, niet: niet, tekst: 'We weten niet of het is gelukt. Kijk eerst in je lijst bij de winkel wat er al staat.' };
        const m = over[w] || (over[w] = new Map());
        ((antwoord && antwoord.overgenomen) || []).forEach(function (x) {
          const r = goed.find(function (y) { return y.sleutel === x.sleutel; });
          if (r && Number.isInteger(x.aantal) && x.aantal > 0) m.set(r.sleutel, (m.get(r.sleutel) || 0) + Math.min(x.aantal, r.aantal));
        });
        const over2 = rest(w, regels);
        return uitkomst[w] = { status: over2.length ? 'deels' : 'klaar', over: over2, niet: niet, tekst: over2.length ? 'Niet alles is overgenomen. De rest staat hieronder.' : 'Alles staat op je lijst.' };
      } catch (e) {
        return uitkomst[w] = { status: 'mislukt', over: open, niet: niet, tekst: 'Het is niet gelukt. Kopieer of deel je lijst.' };
      } finally { clearTimeout(klok); bezig.delete(w); }
    }

    /** De gebruiker heeft in de winkel gekeken en zegt wat er nog ontbreekt. */
    function gecontroleerd(w, regels, ontbreekt) {
      const m = new Map();
      regels.forEach(function (r) { const nog = ontbreekt.find(function (x) { return x.sleutel === r.sleutel; }); m.set(r.sleutel, r.aantal - (nog ? nog.aantal : 0)); });
      over[w] = m;
      uitkomst[w] = { status: ontbreekt.length ? 'deels' : 'klaar', over: ontbreekt, niet: [], tekst: '' };
    }

    return { heeft: heeft, bestemming: function (w) { return koppelingen[w] ? koppelingen[w].bestemming : null; }, isBezig: function (w) { return bezig.has(w); }, uitkomst: function (w) { return uitkomst[w] || null; }, rest: rest, zetOp: zetOp, gecontroleerd: gecontroleerd };
  }

  FE.prijzen.winkelkoppeling = { maak, AANGESLOTEN: {} };
})(FE);
