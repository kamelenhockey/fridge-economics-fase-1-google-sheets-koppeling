/* Je eetprofiel: vaste voorkeuren die je één keer instelt. Alles begint met een standaard en is later te wijzigen. */
(function (FE) {
  'use strict';

  const { geld } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { stapper, keuzerij, schakel, lijst, getal, levend } = FE.schermen.velden;
  const { week: W, wensen, recept } = FE.plan;
  const { weekmenu, invullen, keuken } = FE.gegevens;
  const plaatje = FE.schermen.plaatjes.gerecht;
  const namen = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); };

  function open(app, eerste) {
    let deel = eerste || null;
    let zoekterm = '';
    let ontbijtje = null; // het formulier voor je eigen vaste ontbijt

    levend(function (w) {
      const stand = app.blad().stand;
      const p = weekmenu.profiel(stand);
      const zet = async function (velden) { if (await app.wijzig(function (blad) { const l = weekmenu.zetProfiel(blad.stand, velden); return l.length ? blad.voerUit(l) : null; })) w.teken(); };
      const zetIn = function (vak, velden) { const x = {}; x[vak] = Object.assign({}, p[vak], velden); return zet(x); };
      const smaak = async function (soort, id, naam, oordeel) { if (await app.wijzig(function (blad) { const l = weekmenu.zetSmaak(blad.stand, soort, id, naam, oordeel); return l.length ? blad.voerUit(l) : null; })) w.teken(); };
      const naar = function (d) { deel = d; w.teken(true); };
      const favorieten = function () {
        const v = p.voorkeur;
        const uit = [];
        [['keuken', wensen.KEUKENS], ['gerecht', wensen.GERECHTEN]].forEach(function (g) { Object.keys(v[g[0]]).forEach(function (k) { if (v[g[0]][k] === 'favoriet' && g[1][k]) uit.push(g[1][k]); }); });
        return uit.length ? uit.slice(0, 3).join(', ') : 'Nog niets gekozen';
      };
      const nooit = Object.keys(p.voorkeur.ingredient).filter(function (k) { return p.voorkeur.ingredient[k] === 'nooit'; }).length;

      const DELEN = [
        ['smaak', 'Wat vind ik lekker?', favorieten(), smaakdeel],
        ['dieet', 'Wat eet ik niet?', wensen.DIETEN[p.dieet] + (nooit ? ', ' + nooit + ' uitgesloten' : ''), dieetdeel],
        ['gezond', 'Hoe gezond wil ik het?', p.voeding.wensen.length ? p.voeding.wensen.map(function (x) { return wensen.WENSEN[x]; }).join(', ') : 'Geen eigen doelen', gezonddeel],
        ['afwisseling', 'Hoeveel afwisseling?', Object.keys(p.variatie).some(function (s) { return p.variatie[s]; }) ? 'Eigen grenzen' : 'Hooguit ' + W.GEWOON.diner + ' keer hetzelfde diner', afwisseldeel],
        ['moeite', 'Hoeveel moeite?', wensen.KOOKZIN[p.kookzin].naam, moeitedeel],
        ['ontbijt', 'Ontbijt', { zelfde: 'Elke ochtend hetzelfde', twee: 'Wisselen tussen twee', anders: 'Elke dag anders' }[p.ontbijt.ritme] || 'Geen vast ritme', ontbijtdeel],
        ['lunch', 'Lunch', p.lunchplek.mee ? 'Meestal mee' : 'Meestal thuis', lunchdeel],
        ['keuken', 'Mijn keuken', p.keuken.ingesteld ? 'Zelf ingesteld' : 'Aangenomen: gewone keuken', null],
        ['richt', 'Richtbedragen', Object.keys(p.richtbedragen).some(function (s) { return p.richtbedragen[s] != null; }) ? 'Ingevuld' : 'Niet ingevuld', richtdeel]
      ];
      const gekozen = DELEN.find(function (d) { return d[0] === deel; });
      if (gekozen && gekozen[3]) return { titel: gekozen[1], delen: [knop('Terug naar mijn eetprofiel', 'tekst', function () { naar(null); }, { 'data-focus': 'terug' })].concat(gekozen[3]()) };

      return { titel: 'Mijn eetprofiel', delen: [
        el('p', { class: 'klein' }, 'Dit geldt voor al je weken. Afwijken voor één maaltijd kan bij die maaltijd zelf.'),
        el('div', { class: 'rijtje' }, el('h3', null, 'Gewoonlijk aantal personen'), stapper('Gewoonlijk aantal personen', p.eters, 1, 12, function (n) { zet({ eters: n }); }, 'eters')),
        el('div', { class: 'menu' }, DELEN.map(function (d) {
          return knop([d[1], el('span', null, d[2])], '', function () { if (d[0] === 'keuken') { w.sluit(); FE.schermen.inventaris.open(app, function () { open(app); }); } else naar(d[0]); }, { 'data-focus': 'deel-' + d[0] });
        }))
      ] };

      // ---------- Smaak ----------

      function voorbeeld(test) { const r = FE.gegevens.recepten.RECEPTEN.find(test); return r ? r.beeld : { vorm: 'leeg' }; }
      function tegels(soort, kaart, test) {
        return el('div', { class: 'smaaktegels' }, namen(kaart).map(function (x) {
          const nu = p.voorkeur[soort][x[0]] || 'prima';
          return el('div', { class: 'smaaktegel ' + nu }, el('button', { type: 'button', 'aria-pressed': String(nu === 'favoriet'), 'data-focus': soort + '-' + x[0], onclick: function () { smaak(soort, x[0], x[1], nu === 'favoriet' ? 'prima' : 'favoriet'); } }, plaatje(voorbeeld(function (r) { return test(r, x[0]); })), el('strong', null, x[1])),
            knop(nu === 'liever' ? 'Liever niet' : 'Liever niet?', 'tekst klein', function () { smaak(soort, x[0], x[1], nu === 'liever' ? 'prima' : 'liever'); }, { 'aria-pressed': String(nu === 'liever'), 'aria-label': x[1] + ' liever niet', 'data-focus': soort + '-min-' + x[0] }));
        }));
      }
      function smaakdeel() {
        return [el('p', { class: 'klein' }, 'Tik aan wat je lekker vindt. Je mag meer dan één ding kiezen.'),
          el('h3', null, 'Keukens'), tegels('keuken', wensen.KEUKENS, function (r, k) { return r.keuken === k; }),
          el('h3', null, 'Gerechten'), tegels('gerecht', wensen.GERECHTEN, function (r, k) { return r.gerecht === k || (r.ookGerecht || []).indexOf(k) !== -1; }),
          el('h3', null, 'Smaken'), el('div', { class: 'keuzerij los', role: 'group', 'aria-label': 'Smaken' }, namen(wensen.SMAKEN).map(function (x) { const aan = p.voorkeur.smaak[x[0]] === 'favoriet'; return el('button', { type: 'button', 'aria-pressed': String(aan), 'data-focus': 'smaak-' + x[0], onclick: function () { smaak('smaak', x[0], x[1], aan ? 'prima' : 'favoriet'); } }, x[1]); })),
          el('h3', null, 'Hoe pittig?'), keuzerij('Pittigheid', [['', 'Maakt niet uit']].concat(wensen.PIT.map(function (t, i) { return [String(i), t]; })), p.pit == null ? '' : String(p.pit), function (x) { zet({ pit: x === '' ? null : Number(x) }); }, 'pit'),
          el('h3', null, 'Ingrediënten'), ingredienten(), gerechten()];
      }
      function ingredienten() {
        const alle = keuken.ingredienten(stand);
        const t = zoekterm.trim().toLowerCase();
        const v = p.voorkeur.ingredient;
        const zichtbaar = alle.filter(function (i) { return t ? i.naam.toLowerCase().indexOf(t) !== -1 : v[i.id]; });
        const tips = t ? [] : ['Kip', 'Zalm', 'Kikkererwten', 'Champignons', 'Feta', 'Spinazie'].map(function (n) { return alle.find(function (i) { return i.naam.toLowerCase().indexOf(n.toLowerCase()) === 0 && !v[i.id]; }); }).filter(Boolean);
        const veld = el('input', { type: 'search', value: zoekterm, placeholder: 'Zoek een ingrediënt', 'aria-label': 'Zoek een ingrediënt', 'data-focus': 'zoek', oninput: function () { zoekterm = veld.value; const plek = veld.selectionStart; w.teken(); w.el.querySelector('[data-focus="zoek"]').setSelectionRange(plek, plek); } });
        return [veld, tips.length ? el('div', { class: 'knoppen' }, tips.map(function (i) { return knop(i.naam, 'klein-knop', function () { zoekterm = i.naam; w.teken(); }); })) : null,
          el('div', { class: 'oordelen' }, zichtbaar.slice(0, 12).map(function (i) { return lijst(i.naam, namen(wensen.OORDELEN), v[i.id] || 'prima', function (x) { smaak('ingredient', i.id, i.naam, x); }, 'ing-' + i.id); })),
          t && !zichtbaar.length ? el('p', { class: 'klein' }, 'Dat ingrediënt komt niet voor in de recepten van deze app.') : null];
      }
      function gerechten() {
        const v = p.voorkeur.recept;
        const vast = weekmenu.recepten(stand);
        const lijstje = Object.keys(v).map(function (id) { return vast.find(function (r) { return r.id === id; }) || FE.gegevens.gerechten.lees(id); }).filter(Boolean);
        return lijstje.length ? [el('h3', null, 'Recepten'), el('div', { class: 'oordelen' }, lijstje.map(function (r) { return lijst(r.naam, [['favoriet', 'Favoriet'], ['prima', 'Prima'], ['liever', 'Minder vaak'], ['nooit', 'Nooit meer']], v[r.id], function (x) { smaak('recept', r.id, r.naam, x); }, 'rec-' + r.id); }))] : null;
      }

      // ---------- Dieet, gezond, afwisseling, moeite ----------

      function dieetdeel() {
        return [keuzerij('Wat eet je?', namen(wensen.DIETEN), p.dieet, function (x) { zet({ dieet: x }); }, 'dieet'), el('h3', null, 'Dit gebruik ik nooit'),
          namen(wensen.GROEPEN).map(function (x) { return schakel(x[1], p.voorkeur.ingredient[x[0]] === 'nooit', function (aan) { smaak('ingredient', x[0], x[1], aan ? 'nooit' : 'prima'); }, x[0]); }),
          el('h3', null, 'Of zoek een ingrediënt'), ingredienten(),
          el('p', { class: 'kader' }, 'De app kijkt naar wat er van de ingrediënten bekend is, ook in bouillon en saus. Merken verschillen. Heb je een allergie, lees dan altijd zelf de verpakking: de app kan je veiligheid niet garanderen.')];
      }
      function gezonddeel() {
        const doel = function (s) {
          const d = p.voeding.doelen[s] || {};
          const zetDoel = function (n, x) { const nieuw = Object.assign({}, d); nieuw[n] = Object.assign({}, d[n], x); const alle = Object.assign({}, p.voeding.doelen); alle[s] = nieuw; zetIn('voeding', { doelen: alle }); };
          const k = d.kcal || {};
          return el('details', { open: Object.keys(d).length ? true : null }, el('summary', { 'data-focus': 'doel-' + s }, 'Doelen voor ' + W.SOORTNAAM[s].toLowerCase()),
            [['groente', s === 'ontbijt' ? 'Minstens zoveel groente en fruit per persoon' : 'Minstens zoveel groente per persoon', 1000], ['eiwit', 'Minstens zoveel eiwit per persoon', 200]].map(function (x) {
              const nu = d[x[0]] || {};
              return el('div', { class: 'doel' }, getal(x[1], nu.min, { max: x[2], eenheid: 'g', leeg: 'geen doel' }, function (n) { zetDoel(x[0], { min: n, verplicht: !!nu.verplicht }); }, 'd-' + s + x[0]), nu.min != null ? schakel('Verplicht', nu.verplicht, function (aan) { zetDoel(x[0], { verplicht: aan }); }, 'dv-' + s + x[0]) : null);
            }),
            el('div', { class: 'velden' }, getal('Energie vanaf', k.van, { max: 3000, eenheid: 'kcal' }, function (n) { zetDoel('kcal', { van: n }); }, 'kv-' + s), getal('Energie tot', k.tot, { max: 3000, eenheid: 'kcal' }, function (n) { zetDoel('kcal', { tot: n }); }, 'kt-' + s)),
            k.van != null || k.tot != null ? schakel('Energie verplicht', k.verplicht, function (aan) { zetDoel('kcal', { verplicht: aan }); }, 'kp-' + s) : null);
        };
        return [el('p', { class: 'klein' }, 'Hoe zwaar dit telt, bepaal je per week met de regelaar “Gezond eten”. Een verplicht doel geldt altijd.'),
          namen(wensen.WENSEN).map(function (x) { const aan = p.voeding.wensen.indexOf(x[0]) !== -1; return schakel(x[1], aan, function (y) { zetIn('voeding', { wensen: y ? p.voeding.wensen.concat(x[0]) : p.voeding.wensen.filter(function (z) { return z !== x[0]; }) }); }, 'wens-' + x[0]); }),
          W.SOORTEN.map(doel), el('p', { class: 'klein' }, 'Alle waarden zijn schattingen per portie. Is een waarde onbekend, dan haalt een gerecht een verplicht doel niet.')];
      }
      function afwisseldeel() {
        const keren = [['', 'Geen grens']].concat([1, 2, 3, 4, 5].map(function (n) { return [String(n), 'Hooguit ' + n + ' keer']; }));
        const uniek = [['', 'Geen minimum']].concat([2, 3, 4, 5, 6, 7].map(function (n) { return [String(n), 'Minstens ' + n]; }));
        return [el('p', { class: 'klein' }, 'Hoe zwaar variatie telt, bepaal je per week met de regelaar “Veel variatie”. Hier stel je harde grenzen in voor de voorstellen van de app. Een restje telt als hetzelfde gerecht.'),
          W.SOORTEN.map(function (s) {
            const nu = Object.assign({ maxKeer: W.GEWOON[s], minUniek: null }, p.variatie[s]);
            const zetV = function (x) { const alle = Object.assign({}, p.variatie); alle[s] = Object.assign({}, nu, x); zet({ variatie: alle }); };
            const vast = s === 'ontbijt' && p.ontbijt.ritme;
            const n = aantalGerechten(s);
            return el('section', null, el('h3', null, W.SOORTNAAM[s]), vast ? el('p', { class: 'klein' }, 'Je koos bij Ontbijt al een vast ritme. Dat gaat voor.') : el('div', { class: 'velden' },
              lijst('Hetzelfde gerecht', keren, nu.maxKeer, function (x) { zetV({ maxKeer: x ? Number(x) : null }); }, 'max-' + s), lijst('Verschillende gerechten', uniek, nu.minUniek, function (x) { zetV({ minUniek: x ? Number(x) : null }); }, 'min-' + s)),
              nu.minUniek > n ? el('p', { class: 'fout' }, 'De app heeft nu ' + n + ' gerechten voor ' + W.SOORTNAAM[s].toLowerCase() + '. Meer verschillende kan dus niet.') : null);
          }),
          schakel('De app mag extra porties koken voor de lunch van morgen', p.restjes, function (x) { zet({ restjes: x }); }, 'restjes')];
      }
      /** Met winkelprijzen kiest de app ook uit alle gerechten die je op prijs kunt samenstellen. */
      function aantalGerechten(s) {
        const past = function (r) { return r.soorten.indexOf(s) !== -1; };
        const l = app.levering();
        return new Set(weekmenu.recepten(stand).filter(past).map(function (r) { return r.familie; }).concat(l && l.live ? FE.gegevens.gerechten.SJABLONEN.filter(past).map(function (x) { return x.id; }) : [])).size;
      }
      function moeitedeel() {
        return [el('h3', null, 'Kookzin'), el('div', { class: 'opties' }, Object.keys(wensen.KOOKZIN).map(function (k) { return el('button', { type: 'button', class: 'optie', 'aria-pressed': String(p.kookzin === k), 'data-focus': 'kz-' + k, onclick: function () { zet({ kookzin: k }); } }, el('span', null, el('strong', null, wensen.KOOKZIN[k].naam), el('span', null, wensen.KOOKZIN[k].uitleg))); })),
          el('p', { class: 'klein' }, 'Kookzin is een wens. Hieronder zet je harde grenzen.'),
          el('div', { class: 'velden drie' }, [['ochtend', 'Werk ’s ochtends'], ['middag', 'Werk ’s middags'], ['avond', 'Werk ’s avonds']].map(function (x) { return getal(x[1], p.tijd[x[0]], { max: 240, eenheid: 'min', leeg: 'geen grens' }, function (n) { const y = {}; y[x[0]] = n; zetIn('tijd', y); }, 'tijd-' + x[0]); })),
          el('div', { class: 'velden' }, getal('Alles klaar binnen', p.grenzen.totaal, { max: 600, eenheid: 'min', leeg: 'geen grens' }, function (n) { zetIn('grenzen', { totaal: n }); }, 'totaal'), getal('Hooguit zoveel pannen', p.grenzen.pannen, { min: 1, max: 6, leeg: 'geen grens' }, function (n) { zetIn('grenzen', { pannen: n }); }, 'pannen')),
          schakel('Alles in één pan', p.grenzen.eenPan, function (x) { zetIn('grenzen', { eenPan: x }); }, 'eenpan'), schakel('De avond ervoor voorbereiden mag', p.vooraf !== false, function (x) { zet({ vooraf: x }); }, 'vooraf')];
      }

      // ---------- Ontbijt en lunch ----------

      function ontbijtdeel() {
        const eigen = weekmenu.recepten(stand).filter(function (r) { return r.eigen; });
        return [el('h3', null, 'Ritme'), keuzerij('Ritme', [['', 'Maakt niet uit'], ['zelfde', 'Elke ochtend hetzelfde'], ['twee', 'Wissel tussen mijn twee favorieten'], ['anders', 'Elke dag anders']], p.ontbijt.ritme || '', function (x) { zetIn('ontbijt', { ritme: x || null }); }, 'ritme'),
          el('h3', null, 'Smaak'), keuzerij('Smaak', [['beide', 'Beide'], ['zoet', 'Zoet'], ['hartig', 'Hartig']], p.ontbijt.smaak, function (x) { zetIn('ontbijt', { smaak: x }); }, 'osmaak'),
          el('h3', null, 'Warm of koud'), keuzerij('Warm of koud', [['beide', 'Beide'], ['koud', 'Koud'], ['warm', 'Warm']], p.ontbijt.warmte, function (x) { zetIn('ontbijt', { warmte: x }); }, 'owarm'),
          schakel('Ik neem mijn ontbijt mee', p.ontbijt.mee, function (x) { zetIn('ontbijt', { mee: x }); }, 'omee'),
          getal('Zoveel werk ’s ochtends', p.tijd.ochtend, { max: 240, eenheid: 'min', leeg: 'geen grens' }, function (n) { zetIn('tijd', { ochtend: n }); }, 'otijd'),
          el('h3', null, 'Mijn eigen vaste ontbijt'),
          eigen.map(function (r) { return el('div', { class: 'rij-tussen' }, el('span', null, r.naam), el('span', { class: 'knoppen' }, knop('Wijzig', '', function () { ontbijtje = formulier(r); w.teken(); }, { 'aria-label': r.naam + ' wijzigen' }), knop('Zet in deze week', '', function () { toepassen(r); }), knop('Verwijder', 'tekst', async function () {
              if (await app.wijzig(function (blad) { return blad.voerUit([invullen.weg(blad.stand.records.get(r.id))]); })) { toast(r.naam + ' is verwijderd. Weken waarin het al stond, blijven zo.'); w.teken(); }
            }, { 'aria-label': r.naam + ' verwijderen' }))); }),
          ontbijtje ? ontbijtformulier() : knop(eigen.length ? 'Nog een ontbijt vastleggen' : 'Leg mijn ontbijt vast', '', function () { ontbijtje = formulier(null); w.teken(); }, { 'data-focus': 'nieuw-ontbijt' })];
      }
      function formulier(r) {
        return { id: r ? r.id : null, naam: r ? r.naam : '', minuten: r && r.tijd ? r.tijd.actief : 5, regels: (r ? r.ingredienten : [{}, {}]).map(function (x) { const i = x.ingredientId && keuken.ingredienten(stand).find(function (y) { return y.id === x.ingredientId; }); return { naam: i ? i.naam : '', aantal: x.aantal == null ? '' : FE.kern.hoeveelheid.getal(x.aantal), eenheid: x.eenheid || 'g' }; }), fout: '' };
      }
      function ontbijtformulier() {
        const f = ontbijtje;
        const bekend = keuken.ingredienten(stand);
        const veld = function (tekst, x, sleutel, extra) { const i = el('input', Object.assign({ value: x[sleutel], autocomplete: 'off', oninput: function () { x[sleutel] = i.value; } }, extra)); return el('label', { class: 'veld' }, tekst, i); };
        return el('form', { class: 'kader formulier', novalidate: true, onsubmit: function (e) { e.preventDefault(); bewaarOntbijt(); } },
          veld('Naam', f, 'naam', { maxlength: '120', placeholder: 'Mijn ontbijt', 'data-focus': 'o-naam' }), el('datalist', { id: 'ontbijt-ing' }, bekend.map(function (i) { return el('option', { value: i.naam }); })),
          f.regels.map(function (x, n) {
            return el('div', { class: 'ontbijtregel' }, veld('Ingrediënt', x, 'naam', { list: 'ontbijt-ing', 'data-focus': 'o-n' + n }), veld('Per persoon', x, 'aantal', { inputmode: 'decimal', 'data-focus': 'o-a' + n }),
              lijst('Eenheid', ['g', 'kg', 'ml', 'l', 'stuks'].map(function (y) { return [y, y]; }), x.eenheid, function (y) { x.eenheid = y; }, 'o-e' + n));
          }), knop('Nog een ingrediënt', 'tekst', function () { f.regels.push({ naam: '', aantal: '', eenheid: 'g' }); w.teken(); }, { 'data-focus': 'o-meer' }),
          getal('Hoeveel minuten werk?', f.minuten, { max: 120, eenheid: 'min', leeg: '5' }, function (n) { f.minuten = n; }, 'o-min'), el('p', { class: 'fout', role: 'alert' }, f.fout),
          el('div', { class: 'knoppen' }, el('button', { class: 'knop hoofd' }, 'Bewaar dit ontbijt'), knop('Annuleren', '', function () { ontbijtje = null; w.teken(); })));
      }
      async function bewaarOntbijt() {
        const f = ontbijtje;
        const regels = f.regels.filter(function (x) { return x.naam.trim(); });
        const klaar = [];
        let l = [];
        f.fout = !f.naam.trim() ? 'Geef je ontbijt een naam.' : !regels.length ? 'Vul minstens één ingrediënt in.' : '';
        regels.forEach(function (x) {
          const h = FE.kern.hoeveelheid.lees(x.aantal, x.eenheid);
          if (!f.fout && (!h.ok || !h.waarde || !h.waarde.aantal)) f.fout = 'Vul in hoeveel ' + x.naam.trim().toLowerCase() + ' je per persoon gebruikt.';
          if (f.fout) return;
          const i = invullen.ingredient(stand, x.naam.trim(), x.eenheid, false);
          if (FE.reken.eenheden.naarBasis(h.waarde, i) == null) { f.fout = i.naam + ' telt de app in ' + i.eenheid + '. Vul het ook zo in.'; return; }
          l = l.concat(FE.gegevens.ingredienten.PER_ID.has(i.id) ? [] : i.wijzigingen);
          klaar.push({ ingredientId: i.id, aantal: h.waarde.aantal, eenheid: h.waarde.eenheid });
        });
        if (f.fout) { w.teken(); return; }
        const r = weekmenu.zetEigenRecept(stand, f.id, { naam: f.naam.trim(), soorten: ['ontbijt'], porties: 1, ingredienten: klaar, tijd: { actief: f.minuten == null ? 5 : f.minuten, totaal: f.minuten == null ? 5 : f.minuten, extra: 0 } });
        if (!(await app.wijzig(function (blad) { return blad.voerUit(l.concat(r.wijzigingen)); }))) return;
        ontbijtje = null;
        toast(f.naam.trim() + ' is bewaard');
        w.teken();
      }
      /** Op alle ochtenden waarop je deze week thuis ontbijt, en vastgezet. */
      async function toepassen(r) {
        const v = app.voorstel;
        const b = v.basis();
        const plekken = b.plan ? W.lijst(b.plan).filter(function (m) { return m.soort === 'ontbijt' && m.wat === 'maken' && m.datum >= b.vandaag; }) : [];
        if (!plekken.length) { toast('Je hebt deze week geen ontbijt gepland.'); return; }
        const uit = recept.maak(r, null);
        const plan = plekken.reduce(function (x, m) { return W.zet(W.kies(x, m.id, uit, b.ctx), m.id, { vast: true }); }, b.plan);
        w.sluit();
        v.bewaar(plan, { tekst: r.naam + ' staat op ' + plekken.length + (plekken.length === 1 ? ' ochtend' : ' ochtenden') });
      }
      function lunchdeel() {
        const l = p.lunchplek;
        const JN = [['ja', 'Ja'], ['nee', 'Nee'], ['', 'Weet ik niet']];
        const toon = function (x) { return x === true ? 'ja' : x === false ? 'nee' : ''; };
        const lees = function (x) { return x === 'ja' ? true : x === 'nee' ? false : null; };
        return [keuzerij('Waar lunch je meestal?', [['thuis', 'Thuis'], ['mee', 'Ik neem mee']], l.mee ? 'mee' : 'thuis', function (x) { zetIn('lunchplek', { mee: x === 'mee' }); }, 'lplek'),
          el('p', { class: 'klein' }, 'Dit geldt voor nieuwe lunches. Bij elke lunch kun je het apart wijzigen.'),
          l.mee ? [el('h3', null, 'Is daar een koelkast?'), keuzerij('Koelkast', JN, toon(l.koelkast), function (x) { zetIn('lunchplek', { koelkast: lees(x) }); }, 'lkoel'), el('h3', null, 'Is daar een magnetron?'), keuzerij('Magnetron', JN, toon(l.magnetron), function (x) { zetIn('lunchplek', { magnetron: lees(x) }); }, 'lmag'),
            schakel('Ik wil het koud kunnen eten', l.koud, function (x) { zetIn('lunchplek', { koud: x }); }, 'lkoud')] : null];
      }
      function richtdeel() {
        return [el('p', { class: 'klein' }, 'Een richtbedrag is geen grens. Je ziet bij “Waar gaat het geld heen?” of je erboven zit.'), W.SOORTEN.map(function (s) {
          const fout = el('small', { class: 'fout', role: 'alert' });
          const i = el('input', { inputmode: 'decimal', autocomplete: 'off', value: geld.alsInvoer(p.richtbedragen[s] == null ? null : p.richtbedragen[s]), placeholder: 'geen', 'data-focus': 'richt-' + s, onchange: function () { const r = geld.leesEuro(i.value); fout.textContent = r.ok ? '' : r.fout; if (r.ok) { const x = Object.assign({}, p.richtbedragen); x[s] = r.cent; zet({ richtbedragen: x }); } } });
          return el('label', { class: 'veld' }, W.SOORTNAAM[s] + ' per week', el('span', { class: 'met-eenheid' }, el('span', null, '€'), i), fout);
        })];
      }
    }, { klasse: 'breed' });
  }

  FE.schermen.profiel = { open };
})(FE);
