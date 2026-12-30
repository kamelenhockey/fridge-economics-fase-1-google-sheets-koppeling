/*
  De laatst opgehaalde aanbiedingen, alleen op dit apparaat. Ze gaan niet naar je spreadsheet:
  daar komt alleen wat jij voor je eigen week overneemt.
  De twee winkels staan los van elkaar. Valt er één uit, dan blijft de andere gewoon werken.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const SLEUTEL = 'aanbiedingen';
  const WINKELS = ['ah', 'jumbo'];
  const OUD = 6 * 3600000;     // daarna vernieuwen we bij het openen van je eigen week
  const PAUZE = 5 * 60000;     // vaker met de hand ophalen heeft geen zin: de prijzen veranderen 's nachts

  /** o: { opslag, bron, nu: () → Date, naWijziging } */
  function maak(o) {
    let stand = { codes: {}, ah: null, jumbo: null };
    let bezig = null;
    let klaar = null;
    const nu = function () { return o.nu().getTime(); };
    const meld = function () { if (o.naWijziging) o.naWijziging(); };

    function open() {
      if (!klaar) klaar = o.opslag.leesInstelling(SLEUTEL).then(function (w) { if (w && typeof w === 'object') stand = Object.assign({ codes: {}, ah: null, jumbo: null }, w); }, function () {});
      return klaar;
    }
    function bewaar() { return o.opslag.zetInstelling(SLEUTEL, stand).catch(function () {}); }

    function verouderd(w) {
      const x = stand[w];
      if (x && x.wachtTot && x.wachtTot > nu()) return false;
      if (!x || !x.tijd) return !(x && x.poging && nu() - x.poging < 15 * 60000);
      return nu() - x.tijd > OUD || datum.vandaag(new Date(x.tijd)) !== datum.vandaag(o.nu());
    }

    /** dwing: de gebruiker drukte op de knop. Haalt per winkel op en geeft nooit een fout door naar buiten. */
    async function ververs(dwing) {
      await open();
      if (bezig) return bezig;
      const doen = WINKELS.filter(function (w) {
        const x = stand[w];
        if (x && x.wachtTot && x.wachtTot > nu()) return false;
        return dwing ? !(x && x.tijd && !x.fout && nu() - x.tijd < PAUZE) : verouderd(w);
      });
      if (!doen.length) return false;
      bezig = (async function () {
        meld();
        const zetFout = function (w, e) {
          stand[w] = Object.assign({}, stand[w], { poging: nu(), fout: { code: e.code || 'antwoord', tekst: e.message || 'Onbekende fout.' }, wachtTot: e.wacht ? nu() + e.wacht * 1000 : null });
        };
        let codes = stand.codes;
        if (doen.some(function (w) { return !codes[w]; }) || !stand.codesOp || nu() - stand.codesOp > 7 * 86400000) {
          try { codes = Object.assign({}, codes, await o.bron.winkels()); stand.codes = codes; stand.codesOp = nu(); }
          catch (e) { doen.forEach(function (w) { if (!codes[w]) zetFout(w, e); }); }
        }
        await Promise.all(doen.map(async function (w) {
          if (!codes[w]) { if (!stand[w] || !stand[w].fout || stand[w].poging !== nu()) zetFout(w, (stand[w] && stand[w].fout && stand[w].poging === nu()) ? stand[w].fout : new FE.prijzen.koopwizer.Bronfout('winkel', 'KoopWizer heeft deze winkel nu niet.')); return; }
          try {
            const r = await o.bron.aanbiedingen(w, codes[w]);
            stand[w] = { tijd: nu(), poging: nu(), deals: r.deals, totaal: r.totaal, deels: r.deels, dubbel: r.dubbel, verlopen: r.verlopen, onleesbaar: r.onleesbaar, gemaakt: r.gemaakt, bronvermelding: r.bronvermelding,
              fout: r.fout ? { code: r.fout.code, tekst: r.fout.tekst } : null, wachtTot: r.fout && r.fout.wacht ? nu() + r.fout.wacht * 1000 : null };
          } catch (e) { zetFout(w, e); }
        }));
        await bewaar();
        return true;
      })().finally(function () { bezig = null; meld(); });
      return bezig;
    }

    /**
     * Wat weten we van deze winkel?
     * soort: 'online' vandaag opgehaald, 'eerder' uit de cache, 'fout' nog nooit gelukt, 'nooit' nog niet geprobeerd
     */
    function status(w) {
      const x = stand[w];
      const vandaag = datum.vandaag(o.nu());
      const deals = x && x.deals ? x.deals.filter(function (d) { return !d.tm || d.tm >= vandaag; }) : [];
      const vers = !!(x && x.tijd && nu() - x.tijd <= OUD && datum.vandaag(new Date(x.tijd)) === vandaag);
      return { winkel: w, soort: x && x.tijd ? vers && !(x.fout && !x.deels) ? 'online' : 'eerder' : x && x.fout ? 'fout' : 'nooit', tijd: x && x.tijd ? new Date(x.tijd) : null, deals: deals, afgelopen: x && x.deals ? x.deals.length - deals.length + (x.verlopen || 0) : 0,
        totaal: x ? x.totaal : null, deels: !!(x && x.deels), fout: (x && x.fout) || null, wachtTot: x && x.wachtTot && x.wachtTot > nu() ? new Date(x.wachtTot) : null, bronvermelding: (x && x.bronvermelding) || null, bezig: !!bezig };
    }

    /** Eén product gericht opzoeken, alleen na een tik. Vraagt de winkelcodes één keer op als we ze nog niet hebben. */
    async function zoek(term) {
      await open();
      const wacht = Math.max.apply(null, [stand.zoekWacht || 0].concat(WINKELS.map(function (x) { return (stand[x] && stand[x].wachtTot) || 0; })));
      if (wacht > nu()) throw new FE.prijzen.koopwizer.Bronfout('limiet', 'KoopWizer vraagt om even te wachten.');
      try {
        if (!Object.keys(stand.codes).length) { stand.codes = await o.bron.winkels(); stand.codesOp = nu(); await bewaar(); }
        return await o.bron.zoek(term, stand.codes);
      } catch (e) {
        if (e.wacht) { stand.zoekWacht = nu() + e.wacht * 1000; await bewaar(); }
        throw e;
      }
    }

    return { open: open, ververs: ververs, status: status, zoek: zoek, verouderd: function () { return WINKELS.some(verouderd); }, bezig: function () { return !!bezig; } };
  }

  FE.prijzen.cache = { maak, WINKELS };
})(FE);
