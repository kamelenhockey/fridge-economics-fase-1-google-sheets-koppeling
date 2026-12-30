/*
  Centrale opslaglaag. Alles wat de app bewaart gaat hier doorheen.

  Werkruimten:
  - 'demo'                        voorbeeld, in een eigen database, wordt nooit verstuurd
  - 'lokaal'                      eigen gegevens zonder koppeling
  - 'g:<accountkenmerk>:<bestand>' eigen gegevens bij één Google-account en één spreadsheet

  Een wijziging en de te versturen bewerking gaan samen in één transactie.
*/
(function (FE) {
  'use strict';

  const { ids, schema, samenvoegen } = FE.kern;
  const { vraag, transactie } = FE.opslag.db;
  const MAX_HERSTELKOPIEEN = 10;
  const KOPIE_FORMAAT = 'fridge-economics-reservekopie';

  function soortApparaat() {
    const nav = globalThis.navigator || {};
    const ua = nav.userAgent || '';
    if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) return 'tablet';
    if (/iPhone|iPod|Android.*Mobile|Mobile.*Firefox/i.test(ua)) return 'telefoon';
    return 'laptop';
  }

  async function open(dbNaam, opties) {
    const o = Object.assign({ nu: function () { return new Date(); }, apparaat: null }, opties);
    let db = await FE.opslag.db.open(dbNaam);
    // iOS sluit de database soms als de app lang op de achtergrond staat. Dan openen we haar opnieuw.
    const doe = async function (namen, wijze, werk) {
      try {
        return await transactie(db, namen, wijze, werk);
      } catch (e) {
        if (!e.verbindingWeg) throw e;
        db = await FE.opslag.db.open(dbNaam);
        return transactie(db, namen, wijze, werk);
      }
    };
    let apparaat = null;

    // ---------- Instellingen van dit apparaat (gaan nooit naar Google) ----------

    async function leesInstelling(sleutel) {
      const r = await doe(['instellingen'], 'readonly', function (s) { return vraag(s.instellingen.get(sleutel)); });
      return r ? r.waarde : null;
    }
    function zetInstelling(sleutel, waarde) {
      return doe(['instellingen'], 'readwrite', function (s) { s.instellingen.put({ sleutel, waarde }); });
    }

    /** Verzendslot voor browsers zonder Web Locks. */
    function neemLease(sleutel, houder, duur) {
      return doe(['instellingen'], 'readwrite', async function (s) {
        const r = await vraag(s.instellingen.get(sleutel));
        const nu = o.nu().getTime();
        if (r && r.waarde.houder !== houder && r.waarde.tot > nu) return false;
        s.instellingen.put({ sleutel, waarde: { houder, tot: nu + duur } });
        return true;
      });
    }
    function laatLeaseLos(sleutel, houder) {
      return doe(['instellingen'], 'readwrite', async function (s) {
        const r = await vraag(s.instellingen.get(sleutel));
        if (r && r.waarde.houder === houder) s.instellingen.delete(sleutel);
      });
    }

    async function ditApparaat() {
      if (!apparaat) {
        apparaat = await doe(['instellingen'], 'readwrite', async function (s) {
          const r = await vraag(s.instellingen.get('apparaat'));
          if (r) return r.waarde;
          const nieuw = { id: 'a-' + ids.uuid(), soort: o.apparaat || soortApparaat() };
          s.instellingen.put({ sleutel: 'apparaat', waarde: nieuw });
          return nieuw;
        });
      }
      return apparaat;
    }

    // ---------- Werkruimten ----------

    function leesWerkruimte(id) {
      return doe(['werkruimten'], 'readonly', function (s) { return vraag(s.werkruimten.get(id)); });
    }
    function werkruimten() {
      return doe(['werkruimten'], 'readonly', function (s) { return vraag(s.werkruimten.getAll()); });
    }
    /** Maakt de werkruimte aan als die nog niet bestaat, en past anders alleen de genoemde velden aan. */
    function bewaarWerkruimte(id, velden) {
      return doe(['werkruimten'], 'readwrite', async function (s) {
        const oud = await vraag(s.werkruimten.get(id));
        const nieuw = Object.assign({ id: id, teller: 0, soort: id.split(':')[0] === 'g' ? 'google' : id }, oud, velden);
        s.werkruimten.put(nieuw);
        return nieuw;
      });
    }

    function leesBewerkingen(wr) {
      return doe(['bewerkingen'], 'readonly', function (s) { return vraag(s.bewerkingen.index('wr').getAll(wr)); });
    }
    async function leesWachtrij(wr) {
      const rij = await doe(['wachtrij'], 'readonly', function (s) { return vraag(s.wachtrij.index('wr').getAll(wr)); });
      return rij.sort(function (a, b) { return a.volgnr - b.volgnr; });
    }
    function leesOnvolledig(wr) {
      return doe(['onvolledig'], 'readonly', function (s) { return vraag(s.onvolledig.index('wr').getAll(wr)); });
    }

    // ---------- Wijzigen ----------

    /**
     * Legt één handeling vast. wijzigingen: [{ recordType, recordId, velden, actie?, basis?, bedrijfsId? }]
     * Meerdere wijzigingen in één aanroep horen bij elkaar: ze worden samen verstuurd en tellen samen mee.
     * basis: de versies die de gebruiker zag (samenvoegen.basisVoor). Zonder basis geldt de bewaarde stand.
     */
    async function voerUit(wr, wijzigingen) {
      const ik = await ditApparaat();
      return doe(['werkruimten', 'bewerkingen', 'wachtrij'], 'readwrite', async function (s) {
        const ruimte = await vraag(s.werkruimten.get(wr));
        if (!ruimte) throw new Error('Onbekende werkruimte: ' + wr);
        const versturen = ruimte.soort === 'google';
        const transactieId = 't-' + ids.uuid();
        const tijd = o.nu().toISOString();
        const uit = [];
        let volgnr = ruimte.teller + 1;

        for (const w of wijzigingen) {
          const eerder = await vraag(s.bewerkingen.index('record').getAll([wr, w.recordId]));
          const record = eerder.length ? samenvoegen.leidRecordAf(eerder) : null;
          const namen = Object.keys(w.velden);
          const b = {
            wr: wr, operationId: 'o-' + ids.uuid(), transactieId: transactieId,
            recordType: w.recordType, recordId: w.recordId, bedrijfsId: w.bedrijfsId || null,
            actie: w.actie || 'zet', basis: w.basis || samenvoegen.basisVoor(record, namen),
            versie: 'v-' + ids.uuid(), apparaatId: ik.id, apparaat: ik.soort, schema: schema.VERSIE,
            tijd: tijd, velden: w.velden, staat: versturen ? 'wacht' : 'lokaal', volgnr: volgnr,
            vorige: null
          };
          if (record) {
            b.vorige = {};
            namen.forEach(function (n) { b.vorige[n] = n in record.velden ? record.velden[n] : null; });
          }

          if (versturen && wijzigingen.length === 1) {
            const oud = await samenvoegbareVoorganger(s, wr, b, eerder);
            if (oud) {
              s.bewerkingen.delete([wr, oud.operationId]);
              s.wachtrij.delete([wr, oud.transactieId]);
              b.basis = Array.from(new Set(oud.basis.concat(b.basis.filter(function (v) { return v !== oud.versie; })))).sort();
              b.velden = Object.assign({}, oud.velden, b.velden);
              b.vorige = oud.vorige;
              b.volgnr = volgnr = oud.volgnr;
              // Terug naar de oude waarde en nog niets verstuurd: dan is er niets te melden.
              if (b.vorige && ids.stabiel(b.vorige) === ids.stabiel(b.velden)) return { transactieId: null, bewerkingen: [] };
            }
          }

          const fout = schema.controleerBewerking(b);
          if (fout) throw new Error('Deze wijziging klopt niet: ' + fout + '.');
          s.bewerkingen.add(b);
          uit.push(b);
        }

        if (versturen) {
          s.wachtrij.add({ wr, transactieId, volgnr, pogingen: 0, samenvoegbaar: true,
            bewerkingen: uit.map(function (b) { return b.operationId; }) });
        }
        if (volgnr > ruimte.teller) { ruimte.teller = volgnr; s.werkruimten.put(ruimte); }
        return { transactieId, bewerkingen: uit };
      });
    }

    /**
     * Snelle aanpassingen van hetzelfde veld worden één wijziging, maar alleen als de vorige gegarandeerd
     * nog nergens anders staat: nooit geprobeerd te versturen, niet in een kopie en door niets opgevolgd.
     */
    async function samenvoegbareVoorganger(s, wr, b, eerder) {
      if (b.actie !== 'zet') return null;
      const oud = eerder.find(function (x) {
        return x.staat === 'wacht' && x.actie === 'zet' && b.basis.indexOf(x.versie) !== -1 &&
          Object.keys(b.velden).every(function (n) { return n in x.velden; });
      });
      if (!oud || eerder.some(function (x) { return x.basis.indexOf(oud.versie) !== -1; })) return null;
      const post = await vraag(s.wachtrij.get([wr, oud.transactieId]));
      return post && post.pogingen === 0 && post.samenvoegbaar && post.bewerkingen.length === 1 ? oud : null;
    }

    // ---------- Synchronisatie ----------

    /** Markeert vóór verzending en geeft de bewerkingen zoals ze op dat moment vaststaan. */
    function markeerPoging(wr, transactieIds) {
      return doe(['wachtrij', 'bewerkingen'], 'readwrite', async function (s) {
        const uit = [];
        for (const id of transactieIds) {
          const post = await vraag(s.wachtrij.get([wr, id]));
          if (!post) continue; // intussen samengevoegd met een nieuwere wijziging
          post.pogingen++;
          s.wachtrij.put(post);
          const lijst = [];
          for (const op of post.bewerkingen) lijst.push(await vraag(s.bewerkingen.get([wr, op])));
          uit.push({ transactieId: id, bewerkingen: lijst });
        }
        return uit;
      });
    }

    /**
     * Verwerkt opgehaalde wijzigingen. Leespositie, gegevens en wachtrij gaan in één transactie,
     * zodat de positie nooit verder staat dan wat echt bewaard is.
     */
    function verwerkOpgehaald(wr, invoer) {
      return doe(['werkruimten', 'bewerkingen', 'wachtrij', 'onvolledig'], 'readwrite', async function (s) {
        let nieuw = 0;
        const bevestigd = new Set();
        for (const b of invoer.bewerkingen) {
          const oud = await vraag(s.bewerkingen.get([wr, b.operationId]));
          if (!oud) {
            s.bewerkingen.add(Object.assign({}, b, { wr: wr, staat: 'bevestigd', volgnr: 0, vorige: null }));
            nieuw++;
          } else if (oud.staat !== 'bevestigd') {
            oud.staat = 'bevestigd';
            s.bewerkingen.put(oud);
            bevestigd.add(b.transactieId);
          }
        }
        for (const id of bevestigd) {
          const post = await vraag(s.wachtrij.get([wr, id]));
          if (!post) continue;
          let open = 0;
          for (const op of post.bewerkingen) {
            const b = await vraag(s.bewerkingen.get([wr, op]));
            if (b && b.staat !== 'bevestigd') open++;
          }
          if (!open) s.wachtrij.delete([wr, id]);
        }
        for (const r of invoer.regelsKlaar) s.onvolledig.delete([wr, r.transactieId, r.deel]);
        for (const r of invoer.regelsBewaren) s.onvolledig.put(Object.assign({}, r, { wr: wr }));
        const ruimte = await vraag(s.werkruimten.get(wr));
        s.werkruimten.put(Object.assign(ruimte, invoer.werkruimte));
        return { nieuw: nieuw, bevestigd: bevestigd.size };
      });
    }

    /** Zet bevestigde bewerkingen die uit de spreadsheet zijn verdwenen opnieuw klaar, met dezelfde ID's. */
    function zetTerugInWachtrij(wr, operationIds) {
      return doe(['werkruimten', 'bewerkingen', 'wachtrij'], 'readwrite', async function (s) {
        const kwijt = new Set(operationIds);
        const alle = await vraag(s.bewerkingen.index('wr').getAll(wr));
        const transacties = new Set(alle.filter(function (b) { return kwijt.has(b.operationId); })
          .map(function (b) { return b.transactieId; }));
        await zetInWachtrij(s, wr, alle.filter(function (b) { return transacties.has(b.transactieId); }));
        return transacties.size;
      });
    }

    async function zetInWachtrij(s, wr, lijst) {
      const ruimte = await vraag(s.werkruimten.get(wr));
      const groepen = new Map();
      lijst.slice().sort(function (a, b) {
        return (a.volgnr - b.volgnr) || (a.tijd < b.tijd ? -1 : a.tijd > b.tijd ? 1 : 0);
      }).forEach(function (b) {
        if (!groepen.has(b.transactieId)) groepen.set(b.transactieId, []);
        groepen.get(b.transactieId).push(b);
      });
      groepen.forEach(function (groep, transactieId) {
        const volgnr = ++ruimte.teller;
        groep.forEach(function (b) { s.bewerkingen.put(Object.assign({}, b, { wr, staat: 'wacht', volgnr })); });
        s.wachtrij.put({ wr, transactieId, volgnr, pogingen: 0, samenvoegbaar: false,
          bewerkingen: groep.map(function (b) { return b.operationId; }) });
      });
      s.werkruimten.put(ruimte);
      return groepen.size;
    }

    // ---------- Kopieën ----------

    /** Reservekopie zonder account, bestandskenmerk of toegangsgegevens. */
    async function exporteer(wr) {
      const lijst = await doe(['bewerkingen', 'wachtrij'], 'readwrite', async function (s) {
        // Wat in een kopie staat mag niet meer worden samengevoegd, anders ontstaat bij terugzetten een schijnverschil.
        (await vraag(s.wachtrij.index('wr').getAll(wr))).forEach(function (p) {
          if (p.samenvoegbaar) { p.samenvoegbaar = false; s.wachtrij.put(p); }
        });
        return vraag(s.bewerkingen.index('wr').getAll(wr));
      });
      return {
        formaat: KOPIE_FORMAAT, versie: 1, schemaversie: schema.VERSIE, gemaakt: o.nu().toISOString(),
        bewerkingen: lijst.map(function (b) {
          const { operationId, transactieId, recordType, recordId, bedrijfsId, actie, basis, versie, apparaatId,
            apparaat: soort, schema: sv, tijd, velden, tab } = b;
          return { operationId, transactieId, recordType, recordId, bedrijfsId, actie, basis, versie, apparaatId,
            apparaat: soort, schema: sv, tijd, velden, tab };
        })
      };
    }

    async function maakHerstelkopie(wr, reden) {
      const inhoud = await exporteer(wr);
      if (!inhoud.bewerkingen.length) return null;
      return doe(['herstelkopieen'], 'readwrite', async function (s) {
        const id = await vraag(s.herstelkopieen.add({ wr, reden, tijd: inhoud.gemaakt, aantal: inhoud.bewerkingen.length, inhoud }));
        const sleutels = await vraag(s.herstelkopieen.getAllKeys());
        sleutels.slice(0, -MAX_HERSTELKOPIEEN).forEach(function (k) { s.herstelkopieen.delete(k); });
        return id;
      });
    }
    function herstelkopieen() {
      return doe(['herstelkopieen'], 'readonly', function (s) { return vraag(s.herstelkopieen.getAll()); });
    }

    function leesKopie(tekst) {
      let k;
      try { k = JSON.parse(tekst); } catch (e) { throw new Error('Dit is geen leesbare reservekopie.'); }
      if (!k || k.formaat !== KOPIE_FORMAAT || !Array.isArray(k.bewerkingen)) {
        throw new Error('Dit is geen reservekopie van Fridge Economics.');
      }
      if (k.schemaversie > schema.VERSIE) throw new Error('Deze reservekopie is van een nieuwere app.');
      k.bewerkingen.forEach(function (b) {
        const fout = schema.controleerBewerking(b);
        if (fout) throw new Error('Deze reservekopie is beschadigd: ' + fout + '.');
      });
      return k;
    }

    /** Voegt een kopie toe. Wat er al is blijft staan, dus twee keer terugzetten verdubbelt niets. */
    function voegKopieToe(wr, kopie) {
      return doe(['werkruimten', 'bewerkingen', 'wachtrij'], 'readwrite', async function (s) {
        return voegToe(s, wr, kopie.bewerkingen);
      });
    }

    async function voegToe(s, wr, lijst) {
      const ruimte = await vraag(s.werkruimten.get(wr));
      const nieuw = [];
      for (const b of lijst) {
        if (!(await vraag(s.bewerkingen.getKey([wr, b.operationId])))) nieuw.push(b);
      }
      if (ruimte.soort === 'google') await zetInWachtrij(s, wr, nieuw);
      else nieuw.forEach(function (b) { s.bewerkingen.add(Object.assign({}, b, { wr, staat: 'lokaal', volgnr: 0, vorige: null })); });
      return nieuw.length;
    }

    /**
     * Stapt over van bron naar doel, in één transactie.
     * meenemen: true voegt de lokale wijzigingen toe aan de wachtrij van het doel.
     * De bron wordt daarna leeggemaakt, zodat dezelfde gegevens nooit bij een tweede account terechtkomen.
     */
    function stapOver(bron, doel, meenemen) {
      return doe(['werkruimten', 'bewerkingen', 'wachtrij', 'instellingen'], 'readwrite', async function (s) {
        let aantal = 0;
        if (bron) {
          const lijst = await vraag(s.bewerkingen.index('wr').getAll(bron));
          if (meenemen) aantal = await voegToe(s, doel, lijst);
          lijst.forEach(function (b) { s.bewerkingen.delete([bron, b.operationId]); });
          (await vraag(s.wachtrij.index('wr').getAllKeys(bron))).forEach(function (k) { s.wachtrij.delete(k); });
          // Leeg is ook echt leeg: bij een latere terugkeer begint het lezen weer vooraan.
          const oud = await vraag(s.werkruimten.get(bron));
          s.werkruimten.put(Object.assign(oud, { posities: null, markering: null }));
        }
        s.instellingen.put({ sleutel: 'actief', waarde: doel });
        return aantal;
      });
    }

    /** Maakt het voorbeeld leeg. Weigert elke andere werkruimte. */
    function wisDemo() {
      return doe(['werkruimten', 'bewerkingen'], 'readwrite', async function (s) {
        if ((await vraag(s.werkruimten.getAll())).some(function (w) { return w.soort !== 'demo'; })) {
          throw new Error('Alleen het voorbeeld mag worden gewist.');
        }
        s.bewerkingen.clear();
      });
    }

    return {
      naam: dbNaam, nu: o.nu, sluit: function () { db.close(); },
      leesInstelling, zetInstelling, ditApparaat, neemLease, laatLeaseLos,
      leesWerkruimte, werkruimten, bewaarWerkruimte, leesBewerkingen, leesWachtrij, leesOnvolledig,
      voerUit, markeerPoging, verwerkOpgehaald, zetTerugInWachtrij,
      exporteer, maakHerstelkopie, herstelkopieen, leesKopie, voegKopieToe, stapOver, wisDemo
    };
  }

  FE.opslag.open = open;
  FE.opslag.soortApparaat = soortApparaat;
})(FE);
