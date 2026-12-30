/*
  De synchronisatiemotor: ophalen, versturen en controleren.

  Vaste volgorde: eerst ophalen, dan versturen, dan weer ophalen. Pas als een wijziging echt in de
  spreadsheet is teruggelezen, verdwijnt ze uit de wachtrij. Na een time-out wordt dus nooit blind herhaald.
  Komt een rij toch dubbel binnen, dan telt dezelfde bewerking-ID maar één keer.
*/
(function (FE) {
  'use strict';

  const { schema, ids, samenvoegen } = FE.kern;
  const MAX_RIJEN = 200;

  /** opties: { opslag, api, identiteit(): { accountId } of null, metSlot, nu() } */
  function maakMotor(opties) {
    const { opslag, api, metSlot } = opties;
    const nu = opties.nu || function () { return new Date(); };
    const bestand = FE.google.bestand;
    const Fout = FE.google.Fout;

    /** Laatste controle vóór elk contact: alleen de eigen, gekoppelde werkruimte van dit account. */
    async function magWerken(wrId) {
      const wr = await opslag.leesWerkruimte(wrId);
      if (!wr || wr.soort !== 'google') throw new Fout('account', 'Deze gegevens staan alleen op dit apparaat.');
      const ik = opties.identiteit();
      if (!ik) throw new Fout('toegang', 'Verbind opnieuw met Google.');
      if (ik.accountId !== wr.accountId) {
        throw new Fout('account', 'Je bent verbonden met een ander Google-account. Er is niets verstuurd.');
      }
      if (!wr.gekoppeld) throw new Fout('ontkoppeld', 'De koppeling met Google staat uit.');
      return wr;
    }

    async function pauzeer(wrId, pauze) {
      await opslag.bewaarWerkruimte(wrId, { pauze: Object.assign({ tijd: nu().toISOString() }, pauze) });
      return new Fout(pauze.reden === 'schema' ? 'schema' : 'structuur', pauze.uitleg);
    }

    /** Leest alle tabbladen vanaf de bewaarde positie (of alles) en controleert de structuur. */
    async function lees(wr, volledig) {
      const posities = volledig ? null : wr.posities;
      const bereiken = [schema.BEHEER.naam + '!A1:B7'];
      const plan = schema.TABS.map(function (t) {
        const vanaf = posities ? posities[t.naam].rij : 1;
        const kop = vanaf > 1 ? bereiken.push(t.naam + '!A1:' + t.laatsteKolom + '1') - 1 : null;
        const data = bereiken.push(t.naam + '!A' + vanaf + ':' + t.laatsteKolom) - 1;
        return { t, vanaf, kop, data };
      });

      let antwoord;
      try {
        antwoord = await api.leesBereiken(wr.bestandId, bereiken);
      } catch (e) {
        if (e.soort === 'ongeldig') throw new Fout('structuur', 'Een tabblad ontbreekt, is hernoemd of is korter geworden.');
        throw e;
      }

      const beheer = bestand.leesBeheer(antwoord[0]);
      if (wr.administratieId && beheer.administratieId !== wr.administratieId) {
        throw new Fout('structuur', 'Dit is niet dezelfde administratie als eerst.');
      }
      const uit = { regels: [], ongeldig: [], posities: {}, markering: beheer.markering, administratieId: beheer.administratieId };
      plan.forEach(function (p) {
        const rijen = antwoord[p.data];
        bestand.controleerKop(p.t, (p.kop === null ? rijen : antwoord[p.kop])[0]);
        if (p.vanaf > 1 && (!rijen[0] || schema.ankerVan(p.t.naam, rijen[0]) !== posities[p.t.naam].anker)) {
          throw new Fout('structuur', 'In het tabblad ' + p.t.naam + ' zijn rijen verdwenen of verplaatst.');
        }
        for (let i = 1; i < rijen.length; i++) {
          const r = schema.vanRij(p.t.naam, rijen[i]);
          const plek = { tab: p.t.naam, rij: p.vanaf + i, kenmerk: ids.controlegetal(p.t.naam + ids.stabiel(rijen[i])) };
          if (r.teNieuw) throw new Fout('schema', 'Er staan wijzigingen in van een nieuwere versie van de app. Vernieuw de app op dit apparaat.');
          if (r.regel) uit.regels.push(Object.assign(r.regel, { plek: plek }));
          else uit.ongeldig.push(Object.assign(plek, { fout: r.fout }));
        }
        uit.posities[p.t.naam] = {
          rij: p.vanaf + Math.max(0, rijen.length - 1),
          anker: schema.ankerVan(p.t.naam, rijen[rijen.length - 1] || [])
        };
      });
      return uit;
    }

    /** Voegt losse regels samen tot complete handelingen. Onvolledige delen blijven bewaard. */
    async function stelSamen(wrId, gelezen, volledig) {
      const oud = await opslag.leesOnvolledig(wrId);
      const groepen = new Map();
      const doe = function (r) {
        if (!groepen.has(r.transactieId)) groepen.set(r.transactieId, []);
        groepen.get(r.transactieId).push(r);
      };
      if (!volledig) oud.forEach(doe);
      gelezen.regels.forEach(doe);

      const uit = { bewerkingen: [], regelsKlaar: oud, regelsBewaren: [], ongeldig: gelezen.ongeldig.slice() };
      groepen.forEach(function (regels) {
        const s = schema.voegRegelsSamen(regels);
        if (s.fout) regels.forEach(function (r) { uit.ongeldig.push(Object.assign({ fout: s.fout }, r.plek)); });
        else if (s.compleet) uit.bewerkingen.push.apply(uit.bewerkingen, s.bewerkingen);
        else uit.regelsBewaren.push.apply(uit.regelsBewaren, regels);
      });
      return uit;
    }

    /**
     * Haalt nieuwe rijen op en verwerkt ze.
     * opties: { volledig, overslaan: onbekende rijen negeren, herstel: ontbrekende rijen opnieuw klaarzetten }
     */
    async function haalOp(wrId, keuze) {
      const k = keuze || {};
      const wr = await magWerken(wrId);
      const volledig = !!k.volledig || !wr.posities;
      let gelezen;
      try {
        gelezen = await lees(wr, volledig);
      } catch (e) {
        if (e.soort === 'structuur' || e.soort === 'schema') throw await pauzeer(wrId, { reden: e.soort, uitleg: e.message });
        throw e;
      }

      const samen = await stelSamen(wrId, gelezen, volledig);
      const bekend = new Set(wr.overgeslagen || []);
      const lastig = samen.ongeldig.filter(function (x) { return !bekend.has(x.kenmerk); });
      if (lastig.length && !k.overslaan) {
        throw await pauzeer(wrId, { reden: 'rijen', aantal: lastig.length,
          uitleg: lastig.length === 1 ? 'Eén rij in de spreadsheet is onleesbaar.' : lastig.length + ' rijen in de spreadsheet zijn onleesbaar.',
          details: lastig.slice(0, 5).map(function (x) { return x.tab + ', rij ' + x.rij + ': ' + x.fout; }) });
      }
      lastig.forEach(function (x) { bekend.add(x.kenmerk); });

      let kwijt = [];
      if (volledig) {
        const inSheet = new Set(samen.bewerkingen.concat(samen.regelsBewaren).map(function (b) { return b.operationId; }));
        kwijt = (await opslag.leesBewerkingen(wrId)).filter(function (b) {
          return b.staat === 'bevestigd' && !inSheet.has(b.operationId);
        }).map(function (b) { return b.operationId; });
        if (kwijt.length && !k.herstel) {
          throw await pauzeer(wrId, { reden: 'ontbrekend', aantal: kwijt.length,
            uitleg: (kwijt.length === 1 ? 'Eén wijziging is' : kwijt.length + ' wijzigingen zijn') +
              ' uit de spreadsheet verdwenen. Op dit apparaat staan ze nog wel.' });
        }
      }

      const r = await opslag.verwerkOpgehaald(wrId, {
        bewerkingen: samen.bewerkingen, regelsBewaren: samen.regelsBewaren, regelsKlaar: samen.regelsKlaar,
        werkruimte: {
          posities: gelezen.posities, markering: gelezen.markering, administratieId: gelezen.administratieId,
          laatsteUpdate: nu().toISOString(), overgeslagen: Array.from(bekend), pauze: null
        }
      });
      if (kwijt.length) await opslag.zetTerugInWachtrij(wrId, kwijt);
      return r;
    }

    /** Verstuurt de oudste groep wachtende handelingen in één ondeelbare aanvraag. */
    async function verstuurGroep(wrId) {
      const wr = await magWerken(wrId);
      if (wr.pauze) throw new Fout('structuur', wr.pauze.uitleg);
      const rij = await opslag.leesWachtrij(wrId);
      if (!rij.length) return 0;

      const alle = await opslag.leesBewerkingen(wrId);
      const stand = samenvoegen.leidAf(alle);
      const standVan = function (id) { const r = stand.records.get(id); return r ? r.velden : null; };
      const kandidaten = [];
      let rijen = 0;
      for (const post of rij) { // een samenhangende handeling wordt nooit gesplitst
        if (kandidaten.length && rijen + post.bewerkingen.length > MAX_RIJEN) break;
        kandidaten.push(post.transactieId);
        rijen += post.bewerkingen.length;
      }

      const groep = await opslag.markeerPoging(wrId, kandidaten);
      if (!groep.length) return 0;
      const perTab = new Map();
      groep.forEach(function (t) {
        schema.naarRijen(t.bewerkingen, standVan).forEach(function (r) {
          if (!perTab.has(r.tab)) perTab.set(r.tab, []);
          perTab.get(r.tab).push({ values: r.waarden.map(bestand.naarCel) });
        });
      });
      const opdrachten = Array.from(perTab, function (p) {
        return { appendCells: { sheetId: wr.tabIds[p[0]], rows: p[1], fields: 'userEnteredValue,userEnteredFormat.numberFormat' } };
      });
      opdrachten.push({ updateCells: {
        start: { sheetId: wr.tabIds[schema.BEHEER.naam], rowIndex: schema.BEHEER.markeringRij - 1, columnIndex: 1 },
        rows: [{ values: [{ userEnteredValue: { stringValue: 'm-' + ids.uuid() } }] }],
        fields: 'userEnteredValue'
      } });

      try {
        await api.werkBij(wr.bestandId, opdrachten);
      } catch (e) {
        if (e.soort === 'ongeldig') {
          throw await pauzeer(wrId, { reden: 'geweigerd', uitleg: 'Google weigerde een wijziging. Je gegevens staan veilig op dit apparaat.' });
        }
        throw e;
      }
      return groep.length;
    }

    async function alles(wrId, keuze) {
      let r = await haalOp(wrId, keuze);
      let nieuw = r.nieuw;
      let wachtend = (await opslag.leesWachtrij(wrId)).length;
      for (let ronde = 0; wachtend > 0 && ronde < 50; ronde++) {
        await verstuurGroep(wrId);
        r = await haalOp(wrId);
        nieuw += r.nieuw;
        if (!r.bevestigd) break; // niet teruggezien: volgende keer opnieuw controleren, niet blijven sturen
        wachtend = (await opslag.leesWachtrij(wrId)).length;
      }
      return { nieuw: nieuw, wachtend: (await opslag.leesWachtrij(wrId)).length };
    }

    return {
      /** Volledige ronde: ophalen, versturen, controleren. Geeft BEZET als een ander tabblad al bezig is. */
      synchroniseer(wrId, keuze) {
        return metSlot(wrId, function () { return alles(wrId, keuze); });
      },
      /** Alleen ophalen, bijvoorbeeld voor de vergelijking vóór een eerste samenvoeging. */
      haalOp(wrId, keuze) {
        return metSlot(wrId, function () { return haalOp(wrId, keuze); });
      },
      /** Kleine controle: is er iets veranderd? Alleen dan volgt een volledige ronde. */
      async peil(wrId) {
        const wr = await magWerken(wrId);
        if (wr.pauze) return { nieuw: 0, gepauzeerd: true };
        if (!wr.markering || (await opslag.leesWachtrij(wrId)).length) return this.synchroniseer(wrId);
        const [cel] = await api.leesBereiken(wr.bestandId, [schema.BEHEER.naam + '!B' + schema.BEHEER.markeringRij]);
        if (String((cel[0] || [])[0]) !== wr.markering) return this.synchroniseer(wrId);
        await opslag.bewaarWerkruimte(wrId, { laatsteUpdate: nu().toISOString() });
        return { nieuw: 0, wachtend: 0 };
      },
      /** Leest alles opnieuw na een probleem. Bewaart eerst een herstelkopie. */
      async herlees(wrId, keuze) {
        await opslag.maakHerstelkopie(wrId, 'Vóór opnieuw lezen');
        return this.synchroniseer(wrId, Object.assign({ volledig: true }, keuze));
      }
    };
  }

  FE.sync.maakMotor = maakMotor;
})(FE);
