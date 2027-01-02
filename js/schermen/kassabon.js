/* De kassabon. Toont precies wat de rekenmotor teruggeeft en rekent zelf niets uit. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop, venster, toast } = FE.schermen.dom;
  const { uitklap } = FE.schermen.velden;
  const { WINKELS } = FE.reken.structuur;
  const { alsTekst } = FE.reken.eenheden;
  const { bontekst, regelnaam } = FE.reken.bontekst;

  const SOORTEN = [['vrij', 'Vrij kiezen'], ['ah', 'Alles bij AH'], ['jumbo', 'Alles bij Jumbo']];

  function rij(links, rechts, soort, extra) { return el('p', Object.assign({ class: 'bon-rij' + (soort ? ' ' + soort : '') }, extra), el('span', null, links), el('span', null, rechts)); }

  /** Geeft { delen, toon(uitkomst, leeg) }. leeg is de tekst als er nog niets te kopen valt. kort: laat weg wat precies opgaat.
   *  mist(): een knop voor onder een bon waar nog een prijs op ontbreekt. open: ook op de telefoon meteen uitgeklapt.
   *  kies(ingredientId): je tikt op een regel en wilt weten waar het voor is. */
  function maak(naam, kort, mist, open, kies) {
    let gekozen = 'vrij';
    let laatst = null;
    let vorige = null;  // wat stond er net op de bon? Alleen wat anders is, licht kort op.
    const bedragen = {};
    const keuze = el('div', { class: 'bon-keuze', role: 'radiogroup', 'aria-label': 'Welke bon wil je zien?' }, SOORTEN.map(function (s) {
      bedragen[s[0]] = el('strong', { 'data-bedrag': s[0] });
      return el('label', null, el('input', { type: 'radio', name: naam, value: s[0], checked: s[0] === 'vrij', onchange: function () {
        gekozen = s[0];
        vorige = null;
        toon(laatst.uitkomst, laatst.leeg, laatst.budget, laatst.week);
        rol.open = true;
        if (matchMedia('(max-width: 859px)').matches) papier.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      } }), el('span', null, s[1]), bedragen[s[0]]);
    }));
    const papier = el('div', { class: 'bon-papier' });
    // Op de telefoon klap je de bon zelf open. De drie bedragen staan altijd in beeld. Op de laptop is er ruimte genoeg.
    const breed = matchMedia('(min-width: 860px)');
    const rol = uitklap(naam, 'Bekijk de kassabon', null, papier, { klasse: 'bon-rol', open: open });
    const pasAan = function () { if (breed.matches) rol.open = true; };
    breed.addEventListener('change', pasAan);
    pasAan();
    const melding = el('p', { class: 'alleen-lezer', role: 'status' }); // leest een nieuw totaal voor

    /** budget: een blokje dat bij het eindtotaal hoort. week: andere week, andere bon, dus dan licht er niets op. */
    function toon(uitkomst, leeg, budget, week) {
      laatst = { uitkomst: uitkomst, leeg: leeg, budget: budget, week: week };
      SOORTEN.forEach(function (s) {
        const m = uitkomst.manden[s[0]];
        bedragen[s[0]].textContent = m && !leeg ? (m.volledig ? geld.alsEuro(m.cent) : 'Niet compleet') : '–';
      });
      papier.replaceChildren.apply(papier, inhoud(uitkomst, leeg, budget).flat(3).filter(Boolean));
      licht(week);
      const m = leeg ? null : uitkomst.manden[gekozen];
      const zin = m ? 'Totaal ' + (m.volledig ? geld.alsEuro(m.cent) : 'niet compleet') : '';
      if (zin !== melding.textContent) melding.textContent = zin;
    }

    /** Vergelijkt met de vorige bon van deze week. */
    function licht(week) {
      const regels = new Map();
      papier.querySelectorAll('[data-regel], .bon-totaal').forEach(function (r) { regels.set(r.dataset.regel || 'totaal', r); });
      const nieuw = { week: week, soort: gekozen, tekst: new Map(Array.from(regels, function (x) { return [x[0], x[1].textContent]; })) };
      if (vorige && vorige.week === week && vorige.soort === gekozen && vorige.tekst.size) regels.forEach(function (r, id) { if (vorige.tekst.get(id) !== nieuw.tekst.get(id)) r.classList.add('verandert'); });
      vorige = nieuw;
    }

    function inhoud(u, leeg, budget) {
      const kop = el('div', { class: 'bon-kop' }, el('h2', null, 'Kassabon'), el('p', null, datum.isDatum(u.keuze.datum) ? datum.lang(u.keuze.datum) : ''));
      if (leeg) return [kop, el('p', { class: 'bon-leeg' }, leeg)];
      if (u.problemen.length) {
        return [kop, el('div', { class: 'bon-leeg', role: 'alert' }, el('p', null, 'Er is nog geen bedrag.'), u.problemen.map(function (p) { return el('p', { class: 'fout' }, p); }))];
      }
      const m = u.manden[gekozen];
      return [kop, m.regels.length || m.ontbreekt.length ? m.winkels.map(function (w) { return winkel(m, w, kies); }) : el('p', { class: 'bon-leeg' }, 'Je hebt alles al in huis.'),
        ontbrekend(m, u), el('div', { class: 'bon-slot' }, totaal(m), budget || null, el('p', { class: 'bon-advies' }, advies(u, m))), !m.volledig && mist ? mist() : null, belangrijk(m), resten(m, kort), opmerkingen(u, m),
        m.regels.length ? knop('Kopieer bon', 'stil', function () { kopieer(bontekst(u, gekozen)); }) : null];
    }

    return { delen: [keuze, rol, melding], toon: toon };
  }

  /** Het getal en de maat blijven samen op één regel: niet "520" en daaronder "g". */
  function heleMaat(tekst) { return tekst.replace(/(\d) (?=\S+$)/, '$1\u00a0'); }

  /** Voor welk ingrediënt is deze regel? Kocht je één pak voor twee dingen, dan het eerste. */
  function productVan(r) { return r.ingredientId || null; }

  function winkel(m, w, kies) {
    const regels = m.regels.filter(function (r) { return r.winkel === w; });
    return el('section', { class: 'bon-winkel', 'data-winkel': w }, el('h3', null, WINKELS[w].naam),
      regels.map(function (r) {
        const id = productVan(r);
        const tekst = r.bron === 'schatting' ? [heleMaat(regelnaam(r)), el('small', { class: 'richt' }, ' richtprijs')] : heleMaat(regelnaam(r));
        return [rij(kies && id ? el('button', { type: 'button', class: 'bonknop', 'data-focus': 'bon-' + w + id, title: 'Waar is dit voor?', onclick: function () { kies(id); } }, tekst) : tekst, geld.alsEuro(r.volCent), null, { 'data-bonproduct': id, 'data-regel': w + '|' + (r.productId || r.naam) }),
          r.korting ? rij(r.acties.map(function (a) { return a.tekst; }).join(', '), '−\u00a0' + geld.alsEuro(r.korting), 'korting') : null];
      }),
      rij('Samen bij ' + WINKELS[w].naam, geld.alsEuro(regels.reduce(function (s, r) { return s + r.cent; }, 0)), 'subtotaal'));
  }

  function naamVan(m, id) { const r = m.resten.find(function (x) { return x.ingredientId === id; }); return r ? r.naam : 'Een ingrediënt'; }

  function ontbrekend(m, u) {
    return m.ontbreekt.map(function (x) {
      const waar = m.soort === 'vrij' ? '' : ' bij ' + WINKELS[m.soort].naam;
      const eenheid = m.resten.find(function (r) { return r.ingredientId === x.ingredientId; }).eenheid;
      return rij(naamVan(m, x.ingredientId) + ', ' + alsTekst(x.aantal, eenheid), 'geen prijs' + waar, 'mist');
    });
  }

  function totaal(m) {
    return m.volledig
      ? el('p', { class: 'bon-totaal' }, el('span', null, 'Totaal'), el('strong', { id: 'bon-totaal' }, geld.alsEuro(m.cent)))
      : el('p', { class: 'bon-totaal open' }, el('span', null, 'Totaal'), el('strong', { id: 'bon-totaal' }, 'Niet compleet'));
  }

  function advies(u, m) {
    if (!m.volledig) return [m.ontbreekt.length === 1 ? 'Vul de ontbrekende prijs in om het totaal te zien.' : 'Van ' + m.ontbreekt.length + ' producten ontbreekt nog een prijs. Zonder die prijzen is er geen totaal.'];
    if (!m.regels.length) return ['Voor dit menu hoef je niets te kopen.'];
    if (m.soort !== 'vrij') {
      const duurder = m.cent - u.manden.vrij.cent;
      return [duurder ? geld.alsEuro(duurder) + ' duurder dan vrij kiezen.' : 'Dit is ook de voordeligste bon.'];
    }
    const v = u.voordeel;
    const ander = v && (v.winkel === 'ah' ? 'jumbo' : 'ah');
    if (v && !v.cent && !u.manden[ander].volledig) return ['Alles komt van ' + WINKELS[v.winkel].naam + '. Van ' + WINKELS[ander].naam + ' ontbreken prijzen, dus vergelijken kan nog niet.'];
    const kop = !v ? 'Geen van beide winkels heeft voor alles een bekende prijs.'
      : v.cent ? geld.alsEuro(v.cent) + ' goedkoper dan alles bij ' + WINKELS[v.winkel].naam + '.'
        : 'Alles bij ' + WINKELS[v.winkel].naam + ' is het voordeligst.';
    return [kop, u.claim === 'laagste' ? null : el('small', null, 'De laagste prijs met de prijzen die de app kent. Er kan iets goedkopers zijn.')];
  }

  function resten(m, kort) {
    const alle = m.resten.filter(function (r) { return !m.ontbreekt.some(function (o) { return o.ingredientId === r.ingredientId; }); });
    const op = kort ? alle.filter(function (r) { return !r.totaal; }) : [];
    const klaar = kort ? alle.filter(function (r) { return r.totaal; }) : alle;
    return alle.length ? uitklap('bon-resten', 'Blijft over na dit menu', null, el('section', { class: 'bon-resten' }, klaar.map(function (r) {
      return el('p', { class: 'bon-rij', 'data-rest': r.ingredientId }, el('span', null, r.naam), el('span', null, alsTekst(r.totaal, r.eenheid)));
    }), op.length ? el('p', { class: 'klein' }, 'Precies op: ' + op.map(function (r) { return r.naam.toLowerCase(); }).join(', ') + '.') : null)) : null;
  }

  /** Wat je moet weten voor je naar de winkel gaat. Dit staat altijd in beeld. */
  function belangrijk(m) {
    const uit = [];
    const richt = m.regels.filter(function (r) { return r.bron === 'schatting'; }).length;
    if (richt) uit.push((richt === 1 ? 'Eén prijs is een richtprijs' : richt + ' prijzen zijn een richtprijs') + '. Het bedrag in de winkel kan dus anders zijn.');
    [['ah', -9], ['jumbo', -7]].forEach(function (x) {
      const dag = oudste(m, x[0]);
      if (dag && dag < datum.verschuif(datum.vandaag(), x[1])) uit.push('De prijzen van ' + WINKELS[x[0]].naam + ' zijn al wat ouder. Kijk eerst of er nieuwe prijzen zijn.');
    });
    if (m.regels.some(function (r) { return r.bron === 'koopwizer' && !r.acties.length; })) uit.push('Hier staan nog oude prijzen van KoopWizer bij. De prijs in de winkel kan anders zijn.');
    return lijstje(uit);
  }
  function oudste(m, winkel) { return m.regels.filter(function (r) { return r.bron === winkel && r.prijsVan; }).map(function (r) { return r.prijsVan; }).sort()[0]; }
  function lijstje(uit) { return uit.length ? el('ul', { class: 'bon-opmerkingen' }, uit.map(function (t) { return el('li', null, t); })) : null; }

  /** Waar de prijzen vandaan komen en waarom iets niet meetelt. Hooguit één keer per reden. */
  function opmerkingen(u, m) {
    const uit = [];
    const zet = function (t) { if (uit.indexOf(t) === -1) uit.push(t); };
    u.vervallen.concat(u.controles).forEach(function (x) {
      if (m.soort === 'vrij' || m.soort === x.winkel) zet((x.actieId ? 'Actie op ' : '') + x.naam + ' bij ' + WINKELS[x.winkel].naam + ' telt niet mee: ' + x.reden.charAt(0).toLowerCase() + x.reden.slice(1) + '.');
    });
    const acties = uit.length;
    // Hoe vers zijn de prijzen? Die uit de prijslijsten krijgen hun dag of week erbij.
    [['ah', 'Prijzen van AH volgens AH Prijsindex, '], ['jumbo', 'Prijzen van Jumbo.com ']].forEach(function (x) {
      const dag = oudste(m, x[0]);
      if (dag) zet(x[1] + FE.schermen.prijszoeker.wanneer(x[0], dag) + '.');
    });
    if (m.regels.some(function (r) { return r.onzeker; })) zet('De kassa kan door afronding een cent anders uitkomen.');
    if (!u.volledigGezocht) zet('Niet alle combinaties zijn doorgerekend.');
    return uit.length ? uitklap('bon-over', 'Over deze prijzen', !acties ? null : acties === 1 ? 'Eén prijs of aanbieding telt niet mee' : acties + ' prijzen of aanbiedingen tellen niet mee', lijstje(uit)) : null;
  }

  async function kopieer(tekst) {
    try {
      await navigator.clipboard.writeText(tekst);
      toast('Bon gekopieerd');
    } catch (e) {
      venster('Kopieer je bon', function () { return el('pre', { class: 'bon-kopie', tabindex: '0' }, tekst); });
    }
  }

  FE.schermen.kassabon = { maak };
})(FE);
