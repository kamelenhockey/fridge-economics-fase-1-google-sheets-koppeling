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
  const GEZOCHT = 'zoekresultaten';
  const PER_MINUUT = 40;       // de bron staat 60 vragen per minuut toe. Zo blijft er ruimte voor de aanbiedingen.
  const PAUZE = 5 * 60000;     // vaker met de hand ophalen heeft geen zin: de prijzen veranderen 's nachts

  /** o: { opslag, bron, nu: () → Date, naWijziging, wacht: (ms) → Promise } */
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

    let vragen = []; // wanneer we de laatste zoekvragen stelden
    async function rustig(h) {
      for (;;) {
        vragen = vragen.filter(function (t) { return nu() - t < 60000 && t <= nu(); });
        if (vragen.length < PER_MINUUT || (h.stop && h.stop())) return;
        if (h.wacht) h.wacht(Math.ceil((60000 - (nu() - vragen[0])) / 1000));
        await (o.wacht || function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); })(1000);
      }
    }
    /**
     * Een rijtje producten na elkaar opzoeken, alleen na een tik. Wat vandaag al is gevonden, vragen we niet nog eens.
     * lijst: [{ id, termen: [tekst], sorteer }]. h: { stap(n, id), wacht(seconden), stop() → waar om te stoppen, passend(id, resultaten) }
     * → { gevonden: Map id → resultaten, mislukt: [id], fout | null, gestopt }. Bij een fout houd je wat er al was.
     */
    async function zoekAlles(lijst, h) {
      const vandaag = datum.vandaag(o.nu());
      const uit = { gevonden: new Map(), mislukt: [], fout: null, gestopt: false };
      let oud = await o.opslag.leesInstelling(GEZOCHT).catch(function () { return null; });
      if (!oud || oud.dag !== vandaag || !oud.per) oud = { dag: vandaag, per: {} };
      let nieuw = false;
      for (let n = 0; n < lijst.length; n++) {
        const v = lijst[n];
        const sleutel = v.termen.join('|');
        if (h.stop && h.stop()) { uit.gestopt = true; break; }
        if (h.stap) h.stap(n, v.id);
        const al = oud.per[v.id];
        if (al && al.sleutel === sleutel) { uit.gevonden.set(v.id, al.lijst); continue; }
        try {
          let l = [];
          for (const t of v.termen) { await rustig(h); if (h.stop && h.stop()) break; l = l.concat(await zoek(t, v.sorteer)); }
          if (h.stop && h.stop()) { uit.gestopt = true; break; }
          if (h.passend) l = h.passend(v.id, l);
          uit.gevonden.set(v.id, l);
          oud.per[v.id] = { sleutel: sleutel, lijst: l };
          nieuw = true;
        } catch (e) {
          uit.mislukt.push(v.id);
          uit.fout = { code: e.code || 'antwoord', tekst: e.message || 'Zoeken lukte niet.' };
          if (['storing', 'antwoord', 'geweigerd'].indexOf(uit.fout.code) === -1 || uit.mislukt.length > 2) { uit.gestopt = true; break; } // offline of de limiet: verder vragen heeft geen zin
        }
      }
      if (nieuw) await o.opslag.zetInstelling(GEZOCHT, oud).catch(function () {});
      return uit;
    }

    /** Eén product gericht opzoeken, alleen na een tik. Vraagt de winkelcodes één keer op als we ze nog niet hebben. */
    async function zoek(term, sorteer) {
      await open();
      const wacht = Math.max.apply(null, [stand.zoekWacht || 0].concat(WINKELS.map(function (x) { return (stand[x] && stand[x].wachtTot) || 0; })));
      if (wacht > nu()) throw new FE.prijzen.koopwizer.Bronfout('limiet', 'KoopWizer vraagt om even te wachten.');
      try {
        if (!Object.keys(stand.codes).length) { stand.codes = await o.bron.winkels(); stand.codesOp = nu(); await bewaar(); }
        vragen.push(nu());
        return await o.bron.zoek(term, stand.codes, sorteer);
      } catch (e) {
        if (e.wacht) { stand.zoekWacht = nu() + e.wacht * 1000; await bewaar(); }
        throw e;
      }
    }

    return { open: open, ververs: ververs, status: status, zoek: zoek, zoekAlles: zoekAlles, verouderd: function () { return WINKELS.some(verouderd); }, bezig: function () { return !!bezig; } };
  }

  FE.prijzen.cache = { maak, WINKELS };
})(FE);
