/*
  Dezelfde bedragen als FE.reken.bereken, maar dan snel genoeg voor duizenden weekmenu's.
  Eén ingrediënt met dezelfde vraag krijgt altijd dezelfde prijs, dus die uitkomst onthouden we. Ingrediënten die samen
  in één actie zitten, rekenen we samen. Test Z02 vergelijkt de uitkomst cent voor cent met de gewone berekening.
*/
(function (FE) {
  'use strict';

  const { rond } = FE.reken.eenheden;
  const { bereid, goedkoopste } = FE.reken.mand;

  /** basis: { ingredienten: Map, partijen, levering, keuze, andere: [Eetmoment], week } */
  function maak(basis) {
    const zondag = FE.kern.datum.verschuif(basis.week, 6);
    const nummers = new Map();
    const per = []; // per ingrediënt: { id, regels (van andere eetmomenten), partijen, deel }
    function nummer(id) {
      if (!nummers.has(id)) { nummers.set(id, per.length); per.push({ id: id, regels: [], partijen: [], deel: per.length, cache: new Map() }); }
      return nummers.get(id);
    }
    basis.ingredienten.forEach(function (_, id) { nummer(id); });

    /** Wat vraagt dit eetmoment? → [{ i, datum, n }] of null als een hoeveelheid niet is om te rekenen */
    function vraag(m) {
      const b = FE.reken.behoefte.bepaal([m], basis.ingredienten);
      return b.problemen.length ? null : b.regels.map(function (r) { return { i: nummer(r.ingredientId), datum: r.datum, n: r.nodig }; });
    }

    let fout = false;
    basis.andere.forEach(function (m) {
      const b = FE.reken.behoefte.bepaal([m], basis.ingredienten);
      if (b.problemen.length) fout = true;
      b.regels.forEach(function (r) { per[nummer(r.ingredientId)].regels.push(Object.assign({ elders: !!m.alleenVoorraad }, r)); });
    });
    basis.partijen.forEach(function (p) {
      if (!basis.ingredienten.has(p.ingredientId) || FE.reken.voorraad.fout(p)) { fout = true; return; }
      const heeft = FE.reken.voorraad.aanwezig(p);
      const i = basis.ingredienten.get(p.ingredientId);
      per[nummer(p.ingredientId)].partijen.push({ p: p, heeft: heeft, gewicht: heeft <= 0 || p.basis ? 0 : p.eerstOp || (p.gebruikVoor && p.gebruikVoor <= zondag) ? 3 : i.bederfelijk ? 2 : 1 });
    });
    const metAndere = per.filter(function (x) { return x.regels.length; }).map(function (x) { return nummers.get(x.id); });

    // Ingrediënten die via een actie aan elkaar vastzitten.
    basis.levering.aanbiedingen.forEach(function (a) {
      if (!a.combineren && a.maxKeer == null) return;
      const leden = basis.levering.artikelen.filter(function (p) { return p.winkel === a.winkel && (!Array.isArray(a.productIds) || a.productIds.indexOf(p.id) !== -1); });
      const is = Array.from(new Set(leden.map(function (p) { return nummer(p.ingredientId); })));
      is.forEach(function (i) { const van = per[i].deel; const naar = per[is[0]].deel; if (van !== naar) per.forEach(function (x) { if (x.deel === van) x.deel = naar; }); });
    });
    const artikelen = new Map();
    basis.levering.artikelen.forEach(function (p) {
      const i = nummers.get(p.ingredientId);
      if (i == null) return;
      const d = per[i].deel;
      if (!artikelen.has(d)) artikelen.set(d, []);
      artikelen.get(d).push(p);
    });

    /** Tekort en benutte voorraad van één ingrediënt. dagen: [[datum, aantal]] op volgorde. */
    function tekort(x, dagen, sleutel) {
      let u = x.cache.get(sleutel);
      if (u) return u;
      const regels = x.regels.concat(dagen.map(function (d) { return { eetmomentId: 'weekplan', datum: d[0], ingredientId: x.id, nodig: rond(d[1]) }; }))
        .sort(function (a, b) { return a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.eetmomentId < b.eetmomentId ? -1 : a.eetmomentId > b.eetmomentId ? 1 : 0; })
        .map(function (r, n) { return Object.assign({}, r, { eetmomentId: r.eetmomentId + n }); });
      const elders = new Set(regels.filter(function (r) { return r.elders; }).map(function (r) { return r.eetmomentId; }));
      const v = FE.reken.voorraad.verdeel(regels, x.partijen.map(function (p) { return p.p; }));
      u = { aantal: 0, eerste: null, nut: 0 };
      v.tekorten.forEach(function (t) {
        if (elders.has(t.eetmomentId)) return;
        u.aantal = rond(u.aantal + t.aantal);
        if (!u.eerste || t.datum < u.eerste) u.eerste = t.datum;
      });
      x.partijen.forEach(function (p) { if (p.gewicht) u.nut += p.gewicht * (p.heeft - v.over.get(p.p.id)) / p.heeft; });
      x.cache.set(sleutel, u);
      return u;
    }

    /** Niets in huis en geen andere eetmomenten: dan is wat je nodig hebt precies wat je tekortkomt. */
    function allesTekort(dagen) {
      const u = { aantal: 0, eerste: null, nut: 0 };
      for (let n = 0; n < dagen.length; n++) {
        const nodig = rond(dagen[n][1]);
        if (nodig <= 0) continue;
        u.aantal = rond(u.aantal + nodig);
        if (!u.eerste) u.eerste = dagen[n][0]; // de dagen staan op volgorde
      }
      return u;
    }

    const prijzen = new Map();
    const los = per.map(function () { return new Map(); }); // de meeste ingrediënten staan los van de rest: aantal → prijs
    /** De goedkoopste mand voor de tekorten van één deel, over beide winkels samen. */
    function koop(deel, tekorten) {
      const een = tekorten.length === 1 ? los[tekorten[0][0]] : null;
      if (een && een.has(tekorten[0][1])) return een.get(tekorten[0][1]);
      const sleutel = deel + '|' + tekorten.map(function (t) { return t[0] + '=' + t[1]; }).join(',');
      let u = prijzen.get(sleutel);
      if (u) return u;
      const nodig = new Map(tekorten.map(function (t) { return [per[t[0]].id, t[1]]; }));
      const k = bereid(nodig, basis.ingredienten, artikelen.get(deel) || [], basis.levering.aanbiedingen, basis.keuze);
      const m = goedkoopste(nodig, k.bruikbaar, basis.ingredienten);
      u = { cent: m.bekendCent, ontbreekt: m.ontbreekt.length, bederf: m.bederf };
      if (een) een.set(tekorten[0][1], u); else prijzen.set(sleutel, u);
      return u;
    }

    /**
     * vragen: [[{ i, datum, n }]] van alle gerechten in het menu.
     * → { cent | null, bekendCent, volledig, ontbreekt, bederf, nut, teVroeg }
     */
    function reken(vragen) {
      const dagen = new Map();
      metAndere.forEach(function (i) { dagen.set(i, []); });
      vragen.forEach(function (v) {
        v.forEach(function (r) {
          let d = dagen.get(r.i);
          if (!d) dagen.set(r.i, d = []);
          const al = d.find(function (x) { return x[0] === r.datum; });
          if (al) al[1] += r.n; else d.push([r.datum, r.n]);
        });
      });
      const uit = { cent: null, bekendCent: 0, volledig: !fout, ontbreekt: 0, bederf: 0, nut: 0, teVroeg: false };
      const perDeel = new Map();
      dagen.forEach(function (d, i) {
        const x = per[i];
        if (d.length > 1) d.sort(opDag);
        let t;
        if (!x.partijen.length && !x.regels.length) t = allesTekort(d);
        else {
          let sleutel = '';
          for (let n = 0; n < d.length; n++) sleutel += d[n][0] + rond(d[n][1]) + ';';
          t = tekort(x, d, sleutel);
        }
        uit.nut += t.nut;
        if (!t.aantal) return;
        if (t.eerste < basis.keuze.datum) uit.teVroeg = true;
        const lijst = perDeel.get(x.deel);
        if (lijst) lijst.push([i, t.aantal]); else perDeel.set(x.deel, [[i, t.aantal]]);
      });
      perDeel.forEach(function (tekorten, deel) {
        if (tekorten.length > 1) tekorten.sort(function (a, b) { return a[0] - b[0]; });
        const u = koop(deel, tekorten);
        uit.bekendCent += u.cent;
        uit.ontbreekt += u.ontbreekt;
        uit.bederf += u.bederf;
      });
      uit.volledig = uit.volledig && !uit.ontbreekt && !uit.teVroeg;
      uit.cent = uit.volledig ? uit.bekendCent : null;
      return uit;
    }
    function opDag(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }

    /** Hoeveel van je voorraad kan er hooguit op? Daartegen zetten we af wat een menu echt gebruikt. */
    function haalbaar(meest) {
      let som = 0;
      per.forEach(function (x, i) {
        const heeft = x.partijen.reduce(function (n, p) { return n + (p.p.basis ? 0 : p.heeft); }, 0);
        const nodig = (meest.get(i) || 0) + x.regels.reduce(function (n, r) { return n + r.nodig; }, 0);
        const deel = heeft ? Math.min(1, nodig / heeft) : 0;
        x.partijen.forEach(function (p) { som += p.gewicht * deel; });
      });
      return som;
    }

    return { vraag: vraag, reken: reken, haalbaar: haalbaar, fout: fout };
  }

  FE.plan.prijzer = { maak };
})(FE);
