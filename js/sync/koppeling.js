/*
  De stappen van koppelen: account herkennen, bestand terugvinden, eventueel maken, en vergelijken.
  Elke functie geeft de volgende stap terug. Het scherm toont die stap en vraagt de keuze.
  Een nieuw bestand ontstaat alleen in maak(), en die wordt alleen na een klik aangeroepen.
*/
(function (FE) {
  'use strict';

  const { schema, samenvoegen, ids } = FE.kern;
  const ONZEKER_MS = 60000;

  function heeftGegevens(t) { return t.boodschappen + t.budgetten > 0; }

  function maakKoppeling(opties) {
    const { opslag, api, motor } = opties;
    const nu = opties.nu || function () { return new Date(); };
    const { controleerBestand, onderzoek, richtIn } = FE.google.bestand;
    let ik = null;

    async function identificeer() {
      ik = null;
      ik = await api.wieBenIk();
      return ik;
    }

    /** Na toestemming: welk bestand hoort bij dit account? */
    async function zoek(keuze) {
      const k = keuze || {};
      const actiefId = await opslag.leesInstelling('actief');
      const actief = actiefId ? await opslag.leesWerkruimte(actiefId) : null;
      const vanGoogle = actief && actief.soort === 'google';
      if (vanGoogle && actief.accountId !== ik.accountId && !k.anderAccount) {
        return { stap: 'ander-account', email: ik.email, verwacht: actief.email };
      }
      if (!k.opnieuwZoeken) {
        if (vanGoogle && actief.accountId === ik.accountId) return open(actief.bestandId);
        const bekend = (await opslag.werkruimten()).filter(function (w) {
          return w.soort === 'google' && w.accountId === ik.accountId && w.gekozen;
        }).sort(function (a, b) { return a.gekozen < b.gekozen ? 1 : -1; });
        if (bekend.length) return open(bekend[0].bestandId);
      }
      return verwerkGevonden(await api.zoekBestanden());
    }

    async function verwerkGevonden(bestanden) {
      const sleutel = 'aanmaak:' + ik.accountId;
      if (bestanden.length === 1) return open(bestanden[0].id);
      if (bestanden.length > 1) return { stap: 'meerdere', email: ik.email, bestanden: bestanden };
      const poging = await opslag.leesInstelling(sleutel);
      if (poging && nu().getTime() - Date.parse(poging.tijd) < ONZEKER_MS) return { stap: 'onzeker', email: ik.email };
      return { stap: 'geen', email: ik.email, naam: schema.BESTANDSNAAM, eerderGeprobeerd: !!poging };
    }

    /** Alleen na de knop “Maak mijn privéspreadsheet”. Zoekt eerst nog één keer. */
    async function maak() {
      const bestaand = await api.zoekBestanden();
      if (bestaand.length) return verwerkGevonden(bestaand);
      const sleutel = 'aanmaak:' + ik.accountId;
      const aanmaakId = ids.uuid();
      await opslag.zetInstelling(sleutel, { aanmaakId, tijd: nu().toISOString() });
      let b;
      try {
        b = await api.maakBestand(schema.BESTANDSNAAM, aanmaakId);
      } catch (e) {
        // Weet Google zelf niet zeker of het gelukt is, dan maken we nooit een tweede.
        if (e.onzeker) return { stap: 'onzeker', email: ik.email };
        await opslag.zetInstelling(sleutel, null);
        throw e;
      }
      return maakAf(b.id);
    }

    /** Richt een leeg, eigen bestand in. Werkt ook als een vorige poging halverwege stopte. */
    async function maakAf(bestandId) {
      controleerBestand(await api.leesBestand(bestandId));
      const o = await onderzoek(api, bestandId);
      if (o.status === 'leeg') await richtIn(api, bestandId, o.eersteTab, nu());
      return open(bestandId);
    }

    async function open(bestandId) {
      const b = controleerBestand(await api.leesBestand(bestandId));
      const o = await onderzoek(api, bestandId);
      if (o.status === 'leeg') return { stap: 'onvoltooid', email: ik.email, bestand: b };

      const wrId = 'g:' + ik.accountId + ':' + b.id;
      const eerder = await opslag.leesWerkruimte(wrId);
      await opslag.bewaarWerkruimte(wrId, {
        // De app is intussen bijgewerkt en kent de indeling nu wel.
        pauze: eerder && eerder.pauze && eerder.pauze.reden !== 'schema' ? eerder.pauze : null,
        accountId: ik.accountId, email: ik.email, bestandId: b.id, bestandNaam: b.name, link: b.webViewLink || null,
        gedeeld: !!b.shared, tabIds: o.tabIds, gekoppeld: true
      });
      await opslag.zetInstelling('aanmaak:' + ik.accountId, null);

      if ((await opslag.leesInstelling('actief')) === wrId) return { stap: 'klaar', wr: wrId };
      const r = await motor.haalOp(wrId); // eerst lezen, dan pas overleggen; er wordt nog niets verstuurd
      if (r && r.bezet) return { stap: 'bezet' };

      const bron = await zoekBron(wrId);
      if (!bron) return rondAf(null, wrId, false);
      const lokaal = await opslag.leesBewerkingen(bron);
      const google = await opslag.leesBewerkingen(wrId);
      const standLokaal = samenvoegen.leidAf(lokaal);
      const standGoogle = samenvoegen.leidAf(google);
      return {
        stap: 'vergelijk', wr: wrId, bron: bron, email: ik.email, bestand: b,
        lokaal: samenvoegen.telling(standLokaal), google: samenvoegen.telling(standGoogle),
        verschillen: samenvoegen.leidAf(google.concat(lokaal.filter(function (x) {
          return !google.some(function (y) { return y.operationId === x.operationId; });
        }))).verschillen,
        dubbel: dubbeleNamen(standLokaal, standGoogle)
      };
    }

    /** Lokale gegevens van een ander account komen hier nooit terug. */
    async function zoekBron(doel) {
      const doelWr = await opslag.leesWerkruimte(doel);
      const actief = await opslag.leesInstelling('actief');
      for (const id of ['lokaal', actief]) {
        if (!id || id === doel) continue;
        const w = await opslag.leesWerkruimte(id);
        if (!w || (w.soort === 'google' && w.accountId !== doelWr.accountId)) continue;
        if (heeftGegevens(samenvoegen.telling(samenvoegen.leidAf(await opslag.leesBewerkingen(id))))) return id;
      }
      return null;
    }

    function dubbeleNamen(a, b) {
      const sleutels = function (stand) {
        const m = new Map();
        stand.records.forEach(function (r) {
          if (r.recordType === 'boodschap' && !r.verwijderd) m.set(r.velden.week + '|' + r.velden.naam.trim().toLowerCase(), r.velden.naam);
        });
        return m;
      };
      const links = sleutels(a);
      const rechts = sleutels(b);
      return Array.from(links.keys()).filter(function (k) { return rechts.has(k); }).map(function (k) { return links.get(k); });
    }

    async function rondAf(bron, doel, meenemen) {
      if (bron) await opslag.maakHerstelkopie(bron, meenemen ? 'Vóór samenvoegen met Google' : 'Vóór gebruik van de Google-versie');
      await opslag.bewaarWerkruimte(doel, { gekozen: nu().toISOString() });
      await opslag.stapOver(bron, doel, meenemen);
      return { stap: 'klaar', wr: doel, nieuw: true };
    }

    return {
      get ik() { return ik; },
      vergeet: function () { ik = null; },
      identificeer, zoek, maak, maakAf, open,
      voegSamen: function (v) { return rondAf(v.bron, v.wr, true); },
      gebruikGoogle: function (v) { return rondAf(v.bron, v.wr, false); },
      ontkoppel: async function (wr) {
        ik = null;
        await opslag.bewaarWerkruimte(wr, { gekoppeld: false });
      }
    };
  }

  FE.sync.maakKoppeling = maakKoppeling;
})(FE);
