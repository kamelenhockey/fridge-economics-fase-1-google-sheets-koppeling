/* Het pastavoorbeeld met knoppen. Alles blijft in het geheugen: niets wordt bewaard of verstuurd. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { alsTekst } = FE.reken.eenheden;
  const pasta = FE.gegevens.pasta;
  const STAP = 50;

  function maak() {
    let stand = pasta.begin();
    const fouten = {};           // veld → uitleg, zolang de invoer niet klopt
    let gekozen = 'ingredient:penne';  // waarvan zie je waar het blijft? Tik op een bonregel voor een ander product
    const bon = FE.schermen.kassabon.maak('proef-bon', false, null, true, function (id) { gekozen = id; reken(); waarheen.scrollIntoView({ block: 'nearest' }); });
    const waarheen = el('section', { class: 'proef-verdeling', 'aria-live': 'polite', 'aria-label': 'Waar blijft dit product?' });
    const eten = el('div', { class: 'eten-lijst' });
    const foutvak = el('div', { class: 'fout', role: 'alert' });
    const velden = el('div', { class: 'proef-winkel' });
    const penne = el('input', { id: 'proef-penne', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Penne in huis, in gram', 'aria-describedby': 'proef-penne-fout', oninput: leesPenne });
    const penneFout = el('p', { class: 'fout', id: 'proef-penne-fout', role: 'alert' });

    // ---------- Voorraad ----------

    function leesPenne() {
      const r = hoeveelheid.leesVoorraad(penne.value);
      stand.penne = r.ok ? r.aantal : null;
      penne.setAttribute('aria-invalid', String(!r.ok));
      penneFout.textContent = r.ok ? '' : r.fout;
      reken();
    }
    function stapPenne(n) {
      return function () { penne.value = hoeveelheid.getal(Math.max(0, (stand.penne == null ? 0 : stand.penne) + n)); leesPenne(); };
    }
    const voorraad = FE.schermen.voorraad.maak({
      koelkast: [el('li', null, el('span', null, 'Geraspte kaas'), el('span', { class: 'getal' }, alsTekst(150, 'g')))],
      voorraadkast: [
        el('li', { class: 'proef-penne' }, el('span', null, 'Penne'),
          el('span', { class: 'stapper' }, knop('−', 'rond', stapPenne(-STAP), { 'aria-label': STAP + ' gram minder penne' }), penne,
            el('span', { 'aria-hidden': 'true' }, 'g'), knop('+', 'rond', stapPenne(STAP), { 'aria-label': STAP + ' gram meer penne' })), penneFout),
        el('li', null, el('span', null, 'Olijfolie'), el('span', { class: 'getal' }, alsTekst(500, 'ml'))),
        el('li', { class: 'op' }, el('span', null, 'Passata'), el('span', { class: 'getal' }, 'op'))
      ]
    });

    // ---------- Winkel ----------

    function toonFouten() { foutvak.replaceChildren.apply(foutvak, Object.keys(fouten).map(function (k) { return el('p', null, fouten[k]); })); }

    function prijsvakken(p) {
      const x = stand.prijzen[p.id];
      const wat = p.naam + ' bij ' + FE.reken.structuur.WINKELS[p.winkel].naam;
      const lees = function (invoer, sleutel, r, zet) {
        if (r.ok) delete fouten[sleutel]; else fouten[sleutel] = wat + ': ' + r.fout.charAt(0).toLowerCase() + r.fout.slice(1);
        zet(r.ok);
        invoer.setAttribute('aria-invalid', String(!r.ok));
        toonFouten();
        reken();
      };
      const prijs = el('input', { value: geld.alsInvoer(x.cent), inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Prijs ' + wat, 'data-prijs': p.id,
        oninput: function () { const r = geld.leesPrijs(prijs.value); lees(prijs, p.id + '/prijs', r, function (ok) { x.cent = ok ? r.cent : null; }); } });
      const inhoud = el('input', { value: hoeveelheid.getal(x.inhoud), inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'Inhoud verpakking ' + wat + ', in gram', 'data-inhoud': p.id,
        oninput: function () {
          let r = hoeveelheid.leesVoorraad(inhoud.value);
          if (!r.ok || !r.aantal) r = { ok: false, fout: 'Vul in hoeveel gram er in een pak zit.' };
          lees(inhoud, p.id + '/inhoud', r, function (ok) { x.inhoud = ok ? r.aantal : null; });
        } });
      return el('td', null, el('span', { class: 'prijsvak' }, el('span', { 'aria-hidden': 'true' }, '€'), prijs),
        el('span', { class: 'prijsvak inhoud' }, el('span', { 'aria-hidden': 'true' }, 'per'), inhoud, el('span', { 'aria-hidden': 'true' }, 'g')),
        p.id === 'demo:ah-passata' ? el('span', { class: 'actielabel' }, '1+1 gratis, één keer') : null);
    }

    function dagen() {
      return el('fieldset', { class: 'dagen' }, el('legend', null, 'Boodschappen doen op'),
        pasta.DAGEN.map(function (d) {
          return el('label', null, el('input', { type: 'radio', name: 'proef-dag', value: d, checked: d === stand.datum, onchange: function () { stand.datum = d; reken(); } }),
            el('span', null, datum.dagnaam(d).slice(0, 2), ' ', String(parseInt(d.slice(8), 10))));
        }),
        el('p', { class: 'actieband' }, 'Passata 1+1 bij AH t/m ' + datum.kort(pasta.ACTIE.tm)));
    }

    function bouwWinkel() {
      const kaarten = FE.reken.structuur.KAARTEN;
      velden.replaceChildren(
        el('div', { class: 'winkel-keuzes' }, dagen(),
          el('fieldset', { class: 'kaarten' }, el('legend', null, 'Je hebt een'), Object.keys(kaarten).map(function (k) {
            return el('label', { class: 'schakelaar' }, el('input', { type: 'checkbox', checked: stand.kaarten[k], onchange: function (e) { stand.kaarten[k] = e.target.checked; reken(); } }), kaarten[k].naam);
          }))),
        el('table', { class: 'prijzen' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, el('span', { class: 'alleen-lezer' }, 'Product')), el('th', { scope: 'col' }, 'AH'), el('th', { scope: 'col' }, 'Jumbo'))),
          el('tbody', null, [['Penne', 'penne'], ['Passata', 'passata']].map(function (r) {
            return el('tr', null, el('th', { scope: 'row' }, r[0]), ['ah', 'jumbo'].map(function (w) {
              return prijsvakken(pasta.PRODUCTEN.find(function (p) { return p.id === 'demo:' + w + '-' + r[1]; }));
            }));
          }))),
        foutvak);
    }

    // ---------- Rekenen en tonen ----------

    function reken() {
      const invoer = pasta.invoer(stand);
      const u = FE.reken.bereken(invoer);
      const namen = new Map(invoer.ingredienten.map(function (i) { return [i.id, i]; }));
      eten.replaceChildren.apply(eten, invoer.eetmomenten.map(function (m) {
        return el('article', { class: 'eetmoment' }, FE.schermen.eten.blaadje(m.datum), el('h3', null, m.naam), FE.schermen.eten.tabel(m, u, namen));
      }));
      bon.toon(u);
      toonVerdeling(invoer, u, namen.get(gekozen));
    }

    /** Wat je had en kocht, en waar het heen gaat. Dezelfde zin en balk als bij je eigen producten. */
    function toonVerdeling(invoer, u, i) {
      const partij = invoer.partijen.find(function (p) { return p.ingredientId === i.id; });
      const delen = invoer.eetmomenten.map(function (m) { const x = m.ingredienten.find(function (y) { return y.ingredientId === i.id; }); return { id: m.id, naam: m.naam, datum: m.datum, aantal: x ? x.hoeveelheid.aantal : 0 }; }).filter(function (d) { return d.aantal; });
      const gebruikt = delen.reduce(function (n, d) { return n + d.aantal; }, 0);
      const rest = u.manden.vrij ? u.manden.vrij.resten.find(function (r) { return r.ingredientId === i.id; }) : null;
      const kast = partij ? partij.begin : 0;
      if (kast == null || !rest || rest.totaal == null) { waarheen.replaceChildren(el('h3', null, i.naam), el('p', null, 'Vul eerst alles in. Dan zie je waar het blijft.')); return; }
      const v = { kast: kast, koop: Math.max(0, rest.totaal + gebruikt - kast), delen: delen, gebruikt: gebruikt, over: rest.totaal, tekort: 0 };
      waarheen.replaceChildren(el('h3', null, 'Waar blijft de ' + i.naam.toLowerCase() + '?'), el('p', { class: 'verdeelzin', 'data-verdeling': i.id }, FE.schermen.samenhang.zin(v, i.eenheid, partij ? partij.plaats : 'voorraadkast') + '.'), FE.schermen.samenhang.balk(v),
        el('ul', { class: 'verdeellijst' }, delen.map(function (d) { return el('li', null, el('span', null, el('span', { class: 'verdeel-dag' }, datum.dagnaam(d.datum).slice(0, 2)), el('span', { class: 'verdeel-naam' }, d.naam), el('span', { class: 'getal' }, alsTekst(d.aantal, i.eenheid)))); })));
    }

    function herstel() {
      stand = pasta.begin();
      gekozen = 'ingredient:penne';
      Object.keys(fouten).forEach(function (k) { delete fouten[k]; });
      penne.value = hoeveelheid.getal(stand.penne);
      penne.setAttribute('aria-invalid', 'false');
      penneFout.textContent = '';
      toonFouten();
      bouwWinkel();
      reken();
    }
    herstel();

    return {
      kop: [el('h1', null, 'Demoweek'), el('p', null, datum.periode(pasta.DEMOWEEK) + ', alles is verzonnen'),
        knop('Herstel voorbeeld', '', function () { herstel(); toast('Het voorbeeld staat weer in de beginstand'); })],
      delen: { voorraad: voorraad, eten: [el('h2', null, 'Twee keer eten'), waarheen, eten], winkel: [el('h2', null, 'In de winkel'), velden], bon: bon.delen },
      herstel: herstel
    };
  }

  FE.schermen.proef = { maak };
})(FE);
