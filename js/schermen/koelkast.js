/*
  De koelkast die je kunt openen, met daarin je echte voorraad. Er is één koelkast; die verhuist mee naar het scherm dat openstaat.
  Dit scherm rekent niets uit: wat er ligt komt uit js/gegevens/inhoud.js, wanneer het er ligt uit de tijdlijn.
  Kijken, de deur openen of de tijdlijn afspelen verandert nooit iets aan je gegevens.
*/
(function (FE) {
  'use strict';

  const { el, knop } = FE.schermen.dom;
  const { datum } = FE.kern;
  const { tijdlijn, inhoud } = FE.gegevens;
  const { tekenkast, tekenproduct, plaatjes } = FE.schermen;
  const TABS = [['koelkast', 'Koelkast'], ['vriezer', 'Vriezer'], ['voorraadkast', 'Voorraadkast'], ['lijst', 'Alles als lijst']];
  const VAK = 46;        // smaller dan dit wordt een plek voor een product nooit, dan kun je hem met je vinger aantikken
  const LEEG = { koelkast: 'Je koelkast is nog leeg.', vriezer: 'Er ligt niets in je vriezer.', voorraadkast: 'Je voorraadkast is nog leeg.' };
  const rustig = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  const breed = matchMedia('(min-width: 860px)');

  /** Wanneer moet het op? Zoals je het zelf zou zeggen. */
  function gebruiksdag(x, vandaag) {
    if (!x.gebruikVoor) return '';
    return x.gebruikVoor < vandaag ? 'had op gemoeten ' + datum.kort(x.gebruikVoor) : x.gebruikVoor === vandaag ? 'vandaag opmaken' : 'gebruiken t/m ' + datum.lang(x.gebruikVoor);
  }

  function maak(app) {
    let plaats = 'koelkast';
    let open = true;       // de deur
    let uit = false;       // de groentelade
    let vak = null;        // een volle plank die je hebt uitgeklapt
    let moment = null;     // een moment van de tijdlijn, of null voor nu
    let week = null;
    let maat = null;       // { b, h, soort }
    let lijn = { b: null, a: undefined, T: null };
    let nu = { stand: null, items: [] };
    let hoe = {};          // wat wil het scherm waar de koelkast nu staat? { lijst: de lijst staat er altijd onder, klein: alleen een blik }
    const plekken = { koelkast: new Map(), vriezer: new Map(), voorraadkast: new Map() }; // wat waar stond, zodat niets verspringt
    const dingen = new Map();  // sleutel → de knop op het scherm

    // ---------- Vaste onderdelen ----------

    const tabs = el('div', { class: 'kasttabs', role: 'group', 'aria-label': 'Wat wil je zien?' }, TABS.map(function (t) {
      return el('button', { type: 'button', 'data-kast': t[0], 'data-focus': 'kast-' + t[0], onclick: function () { kies(t[0]); } }, t[1]);
    }));
    const erbij = knop('+ Product', 'klein-knop', function () { FE.schermen.invoer.veel(app); }, { 'data-focus': 'product-erbij', 'aria-label': 'Product toevoegen' });
    const kaartje = el('div', { class: 'naamkaart', 'aria-hidden': 'true', hidden: true });
    const binnen = el('div', { class: 'kastdingen' });
    const ladeIn = el('div', { class: 'lade-inhoud' });
    const ladeKnop = el('button', { type: 'button', class: 'lade-voor', 'data-focus': 'lade', onclick: function () { uit = !uit; stand(); } });
    const ladeBak = el('div', { class: 'lade-bak' });
    const lade = el('div', { class: 'lade' }, ladeBak, ladeIn, ladeKnop);
    const deurIn = el('div', { class: 'deur-dingen' });
    const deurBinnen = el('div', { class: 'deur-binnen' });
    const deurVoor = el('div', { class: 'deur-voor', onclick: function () { beweeg(); } });
    const greep = el('button', { type: 'button', class: 'greep', 'data-focus': 'greep', onclick: function () { beweeg(); } }, el('span'));
    const deur = el('div', { class: 'deur3d' }, deurBinnen, el('div', { class: 'deur-zij' }), deurVoor, greep);
    const romp = el('div', { class: 'romp' });
    const kastplek = el('div', { class: 'kastplek' }, romp, binnen, lade, deur);
    const uitgeklapt = el('div', { class: 'uitgeklapt', hidden: true });
    const leeg = el('div', { class: 'kast-leeg', hidden: true });
    const toneel = el('div', { class: 'toneel' }, el('div', { class: 'grondschaduw' }), kastplek, uitgeklapt, leeg, kaartje);
    const lijst = el('div', { class: 'kastlijst', hidden: true });
    const melding = el('p', { class: 'kastmelding', role: 'status' });
    const balk = FE.schermen.tijdbalk.maak(app, { kies: function (id) { moment = id; toonInhoud(); }, opTeken: function () { meet(); } });
    const detail = el('div', { class: 'detailplek' });
    const wortel = el('section', { class: 'koelkast-vak', 'aria-label': 'Koelkast, vriezer en voorraadkast' }, el('div', { class: 'kastkop' }, tabs, erbij), toneel, melding, balk.el, lijst, detail);
    const lijstje = FE.schermen.voorraadlijst.maak(app);
    const k = { el: wortel, toon: toon, ververs: ververs, kiesProduct: kiesProduct, sluit: sluit, items: function () { return nu.items; }, tijd: function () { return lijn.T; }, moment: function () { return moment; }, zetMoment: function (id) { balk.zet(id); }, item: item, openen: openen, lijst: lijstje };

    // ---------- Deur, lade en plaats ----------

    function kies(p) {
      vak = null;
      sluit();
      plaats = p;
      maat = null;
      toonInhoud();
      if (k.opWissel) k.opWissel(p);
    }
    function beweeg() { open = !open; if (!open) { vak = null; sluit(); } stand(); }
    /** Alleen de houding: niets wordt opnieuw getekend, dus de deur kan rustig draaien. */
    function stand() {
      const koel = plaats === 'koelkast';
      kastplek.classList.toggle('open', open && koel);
      kastplek.classList.toggle('lade-uit', uit);
      greep.setAttribute('aria-expanded', String(open));
      greep.setAttribute('aria-label', open ? 'Koelkastdeur dichtdoen' : 'Koelkastdeur openen');
      const n = ladeIn.querySelectorAll('.ding').length;
      ladeKnop.setAttribute('aria-expanded', String(uit));
      ladeKnop.setAttribute('aria-label', 'Groentelade, ' + (n ? n + (n === 1 ? ' product' : ' producten') : 'leeg') + (uit ? ', dichtdoen' : ', openen'));
      binnen.inert = koel && !open;
      deurIn.inert = koel && !open;
      ladeIn.inert = !uit || !open;
      ladeKnop.disabled = !open;
      toonVak();
      plaatsKast();
      verbergKaart();
    }

    // ---------- Maten ----------

    /** Hoe groot past de kast hier? De open deur steekt naar links uit, en lijkt dichtbij iets groter. */
    function meet() {
      if (plaats === 'lijst' || !wortel.isConnected) return;
      const W = toneel.clientWidth;
      const H = toneel.clientHeight;
      if (!W || !H) return;
      const koel = plaats === 'koelkast';
      const hoek = W < 430 ? 116 : 124;
      const c = Math.cos(hoek * Math.PI / 180);
      const s = 9 / (9 - Math.sin(hoek * Math.PI / 180));
      const links = (0.5 - c) * s - 0.5 + 0.05; // zoveel keer de breedte steekt de open deur uit
      let b = koel ? Math.min(W / (1.03 + links), H / 1.12 / 1.36) : Math.min(W * 0.96, H / 1.04 / 0.98, 460);
      b = Math.floor(b);
      const h = Math.floor(Math.min(H / (koel ? 1.12 : 1.04), b * (koel ? 1.72 : 1.25)));
      if (maat && maat.b === b && maat.h === h && maat.soort === plaats && maat.W === W && maat.H === H) return;
      maat = { b: b, h: h, soort: plaats, W: W, H: H, links: links, hoek: hoek, m: tekenkast.maten(h / b * 100, plaats) };
      wortel.style.setProperty('--b', b + 'px');
      wortel.style.setProperty('--hoek', -hoek + 'deg');
      tekenKast();
      plaatsKast();
      zetDingen();
    }
    /** Is de deur dicht, dan staat de koelkast in het midden. Open schuift hij op, zodat de deur erbij past. */
    function plaatsKast() {
      if (!maat) return;
      const ruim = maat.W - maat.b;
      const dicht = ruim / 2;
      const deurRuimte = maat.links * maat.b;
      const x = plaats === 'koelkast' && open ? Math.min(ruim - 4, Math.max(deurRuimte, dicht + deurRuimte / 2)) : dicht;
      const y = maat.H - maat.h * (plaats === 'koelkast' ? 1.065 : 1.02);
      kastplek.style.cssText = 'width:' + maat.b + 'px;height:' + maat.h + 'px;left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px';
      toneel.style.setProperty('--kastx', Math.round(x + maat.b / 2) + 'px');
      toneel.style.setProperty('--kasty', Math.round(y + maat.h * 0.34) + 'px');
      toneel.style.setProperty('--vloer', Math.round(maat.H - y - maat.h) + 'px');
    }
    function tekenKast() {
      const m = maat.m;
      const koel = plaats === 'koelkast';
      romp.replaceChildren(koel ? tekenkast.koelkast(m) : plaats === 'vriezer' ? tekenkast.vriezer(m) : tekenkast.voorraadkast(m));
      kastplek.dataset.kast = plaats;
      deur.hidden = lade.hidden = !koel;
      if (koel) {
        const D = m.H - 4;
        deurVoor.replaceChildren(tekenkast.deurVoor(D));
        deurBinnen.replaceChildren(tekenkast.deurBinnen(m, D), deurIn, tekenkast.deurRand(m, D));
        ladeKnop.replaceChildren(tekenkast.ladeVoor(m.lade.h));
        ladeBak.replaceChildren(tekenkast.ladeBak(m.lade.h));
        const px = maat.b / 100;
        deur.style.height = D * px + 'px';
        lade.style.cssText = 'top:' + m.lade.y * px + 'px;height:' + m.lade.h * px + 'px';
      }
      const bak = kastplek.querySelector('.bakken');
      if (bak) bak.remove();
      if (plaats === 'vriezer') kastplek.insertBefore(tekenkast.vriesbak(m), lade);
    }

    // ---------- Producten ----------

    function tekening(x) {
      if (x.soort === 'bakje') return tekenproduct.bakje(beeldVan(x.bakje));
      return tekenproduct.teken(x.ingredient, { aantal: x.aantal, inhoud: x.inhoud });
    }
    function recept(id) { const b = app.voorstel.basis(); return id ? b.ctx.recepten.find(function (r) { return r.id === id; }) || FE.gegevens.gerechten.lees(id) : null; }
    function beeldVan(bakje) { const r = recept(bakje.receptId); return r ? r.beeld : null; }

    /** Alles wat je hoort als je erop staat: naam, hoeveelheid, wat ervan voor je weekmenu is en wanneer het op moet. */
    function zin(x) {
      const deel = [x.naam, x.tekst];
      if (x.gepland) deel.push(x.vrij || x.opzij ? eenheid(x, x.gepland) + ' voor je weekmenu' : 'alles voor je weekmenu');
      if (x.opzij) deel.push(eenheid(x, x.opzij) + ' opzij');
      const d = gebruiksdag(x, app.vandaag());
      if (d) deel.push(d);
      if (x.nieuw.length && !x.partijen.length) deel.push('nog te kopen');
      return deel;
    }
    function eenheid(x, n) { return FE.reken.eenheden.alsTekst(n, x.eenheid); }

    function ding(x) {
      let d = dingen.get(x.sleutel);
      if (!d) {
        d = el('button', { type: 'button', class: 'ding', 'data-ding': x.sleutel, 'data-focus': 'ding-' + x.sleutel, onclick: function () { kiesProduct(d.dataset.ding); },
          onmouseenter: function () { toonKaart(d); }, onfocus: function () { if (d.matches(':focus-visible')) toonKaart(d); }, onmouseleave: verbergKaart, onblur: verbergKaart,
          ondragstart: function (e) { const y = item(d.dataset.ding); if (!y || !y.ingredientId) { e.preventDefault(); return; } app.sleepProduct = y.ingredientId; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', y.naam); document.body.classList.add('sleept'); verbergKaart(); },
          ondragend: function () { app.sleepProduct = null; document.body.classList.remove('sleept'); document.querySelectorAll('.doel').forEach(function (y) { y.classList.remove('doel'); }); } });
        dingen.set(x.sleutel, d);
      }
      return d;
    }
    /** Tekent het product in zijn vak. breedte en hoogte zijn de ruimte, schaal is de hoogte van een plank in beeldpunten. */
    function vul(d, x, breedte, hoogte, schaal) {
      const vinger = [x.aantal, x.inhoud, x.gepland, x.opzij, x.naam, x.gebruikVoor, x.eerstOp, breedte, hoogte, schaal, x.partijen.length, x.nieuw.length, x.eerstOp, app.vandaag()].join('|');
      if (d.dataset.vinger === vinger) return;
      d.dataset.vinger = vinger;
      const t = tekening(x);
      const n = Math.min(3, t.pakken || 1);
      const extra = (n - 1) * 6;
      const f = Math.min(schaal / 76, (breedte - 2 - extra) / t.w, (hoogte - 8) / t.h);
      const svgs = [];
      for (let i = n - 1; i >= 0; i--) {
        const s = i ? t.svg.cloneNode(true) : t.svg;
        s.style.cssText = 'width:' + (t.w * f).toFixed(1) + 'px;height:' + (t.h * f).toFixed(1) + 'px;margin-left:' + (i * 6 - extra / 2).toFixed(1) + 'px;bottom:' + (6 + i * 3) + 'px';
        svgs.push(s);
      }
      d.replaceChildren.apply(d, [el('span', { class: 'contact', style: 'width:' + Math.round(t.w * f * 0.94 + extra) + 'px' })].concat(svgs, [
        t.onbekend && x.soort !== 'bakje' ? el('span', { class: 'etiket', style: 'bottom:' + Math.round(8 + t.h * f * 0.22) + 'px;max-width:' + Math.round(Math.max(40, t.w * f * 0.84)) + 'px' }, x.naam) : null,
        t.pakken > 1 ? el('span', { class: 'keer' }, t.pakken + '×') : null, balkje(x)].filter(Boolean)));
      d.setAttribute('aria-label', zin(x).join(', '));
      d.classList.toggle('straks', x.nieuw.length > 0 && !x.partijen.length);
      d.classList.toggle('haast', !!x.gebruikVoor && x.gebruikVoor <= app.vandaag());
      d.draggable = !!x.ingredientId;
    }
    /** Het randje onder een product: donker is vrij, geel is voor je weekmenu, gestreept ligt opzij. */
    function balkje(x) {
      if (!x.aantal || x.soort !== 'product') return null;
      const deel = function (n, klas) { return n ? el('i', { class: klas, style: 'width:' + (n / x.aantal * 100).toFixed(1) + '%' }) : null; };
      return el('span', { class: 'verdeling-klein' }, deel(x.vrij, 'vrij'), deel(x.gepland, 'gepland'), deel(x.opzij, 'opzij'));
    }

    function zetDingen() {
      if (!maat || plaats === 'lijst' || maat.soort !== plaats) return;
      const m = maat.m;
      const px = maat.b / 100;
      const hier = nu.items.filter(function (x) { return x.plaats === plaats; });
      const koel = plaats === 'koelkast';
      const n = Math.max(2, Math.floor(maat.b * 0.87 / VAK));
      const perDeur = Math.max(1, Math.floor(maat.b * 0.82 * Math.abs(Math.cos(maat.hoek * Math.PI / 180)) / 42));
      const ruimte = {};
      Object.keys(m.rijen).forEach(function (z) { ruimte[z] = n; });
      if (koel) ruimte.deur = perDeur * 3;
      const s = inhoud.schik(hier, ruimte, plekken[plaats]);
      plekken[plaats] = s.waar;
      const schaal = m.plank * px;
      const gezet = new Set();
      const zet = function (houder, e, x, links, breedte, voet, hoogte) {
        const was = e.parentElement === houder;
        e.style.cssText = 'left:' + links.toFixed(1) + 'px;width:' + breedte.toFixed(1) + 'px;top:' + (voet - hoogte).toFixed(1) + 'px;height:' + hoogte.toFixed(1) + 'px';
        if (!was) { houder.append(e); e.classList.add('nieuw'); setTimeout(function () { e.classList.remove('nieuw'); }, 260); }
        gezet.add(e);
      };
      const meer = function (houder, z, links, breedte, voet, hoogte) {
        const e = el('button', { type: 'button', class: 'meer-plank', 'data-plank': z, 'data-focus': 'plank-' + z, 'aria-expanded': String(vak === z), onclick: function () { vak = vak === z ? null : z; toonVak(); } }, el('strong', null, '+' + s.rest[z].length), el('span', null, 'meer'));
        e.setAttribute('aria-label', 'Nog ' + s.rest[z].length + ' op ' + inhoud.ZONES[plaats][z].toLowerCase() + ', laat alles zien');
        const oud = houder.querySelector(':scope > .meer-plank[data-plank="' + z + '"]');
        if (oud) oud.replaceWith(e);
        zet(houder, e, null, links, breedte, voet, hoogte);
        e.classList.remove('nieuw');
      };
      Object.keys(m.rijen).forEach(function (z) {
        const r = m.rijen[z];
        const houder = koel && z === 'lade' ? ladeIn : binnen;
        const boven = houder === ladeIn ? m.lade.y : 0;
        const rand = houder === ladeIn ? 2 : 6.5;
        const br = ((houder === ladeIn ? 90 : 100) - 2 * rand) * px / n;
        const hoog = (r.hoog * (z === 'lade' ? 0.9 : 0.93)) * px;
        s.plekken[z].forEach(function (x, i) {
          if (!x) return;
          const e = ding(x);
          vul(e, x, br, hoog, z === 'lade' ? Math.min(schaal, hoog) : schaal);
          zet(houder, e, x, rand * px + i * br, br, (r.voet - boven) * px, hoog);
        });
        if (s.rest[z].length) meer(houder, z, rand * px + (n - 1) * br, br, (r.voet - boven) * px, hoog);
      });
      if (koel) {
        const br = 82 * px / perDeur;
        s.plekken.deur.forEach(function (x, i) {
          if (!x) return;
          const d = m.deur[2 - Math.floor(i / perDeur)]; // de onderste plank eerst, daar staan de grote flessen
          const e = ding(x);
          vul(e, x, br, d.hoog * 0.96 * px, schaal);
          zet(deurIn, e, x, 9 * px + (i % perDeur) * br, br, (d.y - 0.6) * px, d.hoog * 0.96 * px);
        });
        if (s.rest.deur.length) { const d = m.deur[0]; meer(deurIn, 'deur', 9 * px + (perDeur - 1) * br, br, (d.y - 0.6) * px, d.hoog * 0.96 * px); }
      }
      [binnen, ladeIn, deurIn].forEach(function (h) { Array.from(h.children).forEach(function (e) { if (!gezet.has(e) && !e.classList.contains('weg')) weg(e); }); });
      const alle = new Set(nu.items.map(function (x) { return x.sleutel; }));
      dingen.forEach(function (e, id) { if (!alle.has(id)) dingen.delete(id); });
      rest = s.rest;
      leeg.hidden = hier.length > 0;
      if (!hier.length) leeg.replaceChildren(el('p', null, nu.stand.soort === 'geen' ? 'Geen gegevens van dit moment.' : moment ? 'Dan ligt hier niets.' : LEEG[plaats]), moment ? '' : knop('Zet erin wat je hebt', '', function () { FE.schermen.invoer.veel(app); }, { 'data-focus': 'leeg-vullen' }));
      merk();
      stand();
    }
    function weg(e) {
      if (rustig() || e.classList.contains('meer-plank')) { e.remove(); return; }
      e.classList.add('weg');
      dingen.delete(e.dataset.ding);
      setTimeout(function () { e.remove(); }, 200);
    }
    let rest = {};

    /** Een volle plank, uitgeklapt: alles naast elkaar met de naam erbij. */
    function toonVak() {
      const l = vak && plaats !== 'lijst' ? hierOp(vak) : [];
      if (!l.length || (plaats === 'koelkast' && !open)) { vak = null; uitgeklapt.hidden = true; uitgeklapt.replaceChildren(); return; }
      uitgeklapt.hidden = false;
      uitgeklapt.replaceChildren(el('div', { class: 'uitgeklapt-kop' }, el('h3', null, inhoud.ZONES[plaats][vak]), knop('Sluit', 'stil', function () { const z = vak; vak = null; toonVak(); const t = wortel.querySelector('[data-plank="' + z + '"]'); if (t) t.focus(); }, { 'data-focus': 'vak-sluit' })),
        el('ul', null, l.map(function (x) {
          const t = tekening(x);
          const f = Math.min(56 / t.h, 62 / t.w);
          t.svg.style.cssText = 'width:' + (t.w * f).toFixed(1) + 'px;height:' + (t.h * f).toFixed(1) + 'px';
          return el('li', null, el('button', { type: 'button', 'data-vakding': x.sleutel, 'data-focus': 'vak-' + x.sleutel, onclick: function () { kiesProduct(x.sleutel); } }, el('span', { class: 'vak-beeld' }, t.svg), el('strong', null, x.naam), el('span', null, x.tekst)));
        })));
    }
    function hierOp(z) { // wat op deze plank staat en wat er niet meer bij paste
      const waar = plekken[plaats];
      return nu.items.filter(function (x) { return x.plaats === plaats && ((waar.get(x.sleutel) || '').split(':')[0] === z || (rest[z] || []).indexOf(x) !== -1); });
    }

    // ---------- Naamkaartje ----------

    function toonKaart(d) {
      const x = item(d.dataset.ding);
      if (!x) return;
      const z = zin(x);
      kaartje.replaceChildren(el('strong', null, z[0]), el('span', null, z.slice(1).join(', ')));
      kaartje.hidden = false;
      const r = d.getBoundingClientRect();
      const t = toneel.getBoundingClientRect();
      const b = kaartje.offsetWidth;
      const top = r.top - t.top - kaartje.offsetHeight - 4;
      kaartje.style.left = Math.round(Math.max(2, Math.min(t.width - b - 2, r.left - t.left + r.width / 2 - b / 2))) + 'px';
      kaartje.style.top = Math.round(top < 0 ? r.bottom - t.top + 4 : top) + 'px';
    }
    function verbergKaart() { kaartje.hidden = true; }

    // ---------- Eén product ----------

    function item(sleutel) { return nu.items.find(function (x) { return x.sleutel === sleutel; }) || null; }
    /** Opent het detail. id mag ook een ingrediënt zijn: dan de plek waar het meeste ligt. */
    function kiesProduct(id) {
      reken(); // op de telefoon staat de koelkast niet op elk scherm
      const x = item(id) || nu.items.filter(function (y) { return y.ingredientId === id; }).sort(function (y, z) { return (z.aantal || 0) - (y.aantal || 0); })[0];
      verbergKaart();
      FE.schermen.detail.open(app, k, detail, x ? x.sleutel : null, x ? x.ingredientId : id);
    }
    function sluit() { FE.schermen.detail.sluit(); }
    /** Laat zien waar dit ligt: de goede kast, met de deur of de lade open. */
    function openen(x) {
      if (plaats !== x.plaats) { plaats = x.plaats; maat = null; vak = null; toonInhoud(); }
      if (plaats === 'koelkast') { open = true; if (x.zone === 'lade') uit = true; stand(); }
    }
    function merk() {
      const gekozen = app.samenhang ? app.samenhang.gekozen() : null;
      dingen.forEach(function (e, id) { const x = item(id); e.classList.toggle('gekozen', !!gekozen && !!x && (x.ingredientId === gekozen || id === gekozen)); });
    }
    k.merk = merk;

    // ---------- Tekenen ----------

    /** Wat ligt er op dit moment waar? Alleen rekenen, nog niets tekenen. */
    function reken() {
      const v = app.voorstel;
      const b = v.basis();
      const a = v.actief && v.actief.plan && v.kijk !== 'nu' ? v.actief : null;
      if (lijn.b !== b || lijn.a !== a) lijn = { b: b, a: a, T: tijdlijn.maak(b, a) };
      if (week !== b.week) { week = b.week; moment = null; balk.stop(); ['koelkast', 'vriezer', 'voorraadkast'].forEach(function (p) { plekken[p] = new Map(); }); }
      nu = inhoud.maak(b, lijn.T, moment);
      return { b: b, a: a };
    }
    function toonInhoud() {
      const r = reken();
      const b = r.b;
      const a = r.a;
      wortel.dataset.tijd = nu.stand.soort;
      Array.from(tabs.children).forEach(function (t) {
        const p = t.dataset.kast;
        const n = nu.items.filter(function (x) { return x.plaats === p; }).length;
        t.setAttribute('aria-pressed', String(p === plaats));
        if (p !== 'lijst') t.setAttribute('aria-label', TABS.find(function (y) { return y[0] === p; })[1] + ', ' + (n ? n + (n === 1 ? ' product' : ' producten') : 'leeg'));
      });
      const alsLijst = plaats === 'lijst';
      const metLijst = alsLijst || !!hoe.lijst;
      toneel.hidden = alsLijst;
      lijst.hidden = !metLijst;
      wortel.classList.toggle('als-lijst', alsLijst);
      if (metLijst) {
        const terug = FE.schermen.dom.onthoudFocus();
        lijst.replaceChildren.apply(lijst, [lijstDelen(b)].flat(4).filter(Boolean));
        terug(lijst);
      }
      balk.toon(b, lijn.T, moment, a);
      toonMelding(b);
      if (!alsLijst) { maat = maat && maat.soort === plaats ? maat : null; meet(); zetDingen(); }
      FE.schermen.detail.ververs(app, k);
      if (k.naTekenen) k.naTekenen(moment);
    }
    /** De lijst. Nu kun je alles wijzigen, op een ander moment kun je alleen kijken. */
    function lijstDelen(b) {
      return moment ? alleenKijken(nu) : lijstje.delen(b.stand, b.ctx.partijen, b.ctx.ingredienten, b.vandaag);
    }
    function alleenKijken(x) {
      if (!x.items.length) return [el('p', { class: 'klein' }, x.stand.soort === 'geen' ? 'Geen gegevens van dit moment.' : 'Dan is alles op.')];
      return ['koelkast', 'vriezer', 'voorraadkast'].map(function (p) {
        const l = x.items.filter(function (y) { return y.plaats === p && y.soort !== 'basis'; });
        return l.length ? el('section', { class: 'plank ' + p }, el('h3', null, FE.kern.soorten.PLAATSEN[p]), el('ul', { class: 'kijklijst' }, l.map(function (y) { return el('li', null, knop(y.naam, 'tekst', function () { kiesProduct(y.sleutel); }, { 'data-focus': 'kijk-' + y.sleutel }), el('span', { class: 'getal' }, y.tekst)); }))) : null;
      });
    }
    function toonMelding(b) {
      const t = nu.stand.tekorten;
      const naam = function (id) { const i = b.ctx.ingredienten.get(id); return i ? i.naam.toLowerCase() : 'een ingrediënt'; };
      const per = new Map();
      t.forEach(function (x) { per.set(x.ingredientId, (per.get(x.ingredientId) || 0) + x.aantal); });
      const zinnen = [];
      if (per.size) zinnen.push('Te weinig: ' + Array.from(per).slice(0, 3).map(function (x) { const i = b.ctx.ingredienten.get(x[0]); return FE.reken.eenheden.alsTekst(FE.reken.eenheden.rond(x[1]), i ? i.eenheid : 'stuks') + ' ' + naam(x[0]); }).join(', ') + (per.size > 3 ? ' en nog ' + (per.size - 3) : '') + '.');
      if (nu.stand.onbekend.length) zinnen.push('Geen gegevens van toen over ' + Array.from(new Set(nu.stand.onbekend)).slice(0, 3).map(naam).join(', ') + '.');
      if (melding.textContent !== zinnen.join(' ')) melding.textContent = zinnen.join(' ');
      melding.hidden = !zinnen.length;
      melding.classList.toggle('tekort', per.size > 0);
    }

    /** host: het vak op het open scherm waar de koelkast nu hoort. */
    function toon(host, o) {
      hoe = o || {};
      if (wortel.parentElement !== host) { host.append(wortel); maat = null; }
      wortel.classList.toggle('klein', !!hoe.klein);
      if (hoe.klein && (plaats === 'lijst' || moment)) { if (plaats === 'lijst') plaats = 'koelkast'; moment = null; balk.stop(); }
      toonInhoud();
    }
    /** De koelkast staat nu niet in beeld, maar een open detail moet wel blijven kloppen. */
    function ververs() {
      if (wortel.parentElement) wortel.remove();
      if (!FE.schermen.detail.bezig()) return;
      reken();
      FE.schermen.detail.ververs(app, k);
    }
    lijstje.naTik.push(function () { if (wortel.isConnected) toonInhoud(); });

    // ---------- Het openen ----------

    /** Eén keer bij het begin: de deur stond al bijna open en komt tot stilstand. Je kunt meteen alles doen. */
    k.begin = function () {
      if (rustig()) return;
      kastplek.classList.add('begin');
      requestAnimationFrame(function () { requestAnimationFrame(function () { kastplek.classList.add('komt'); kastplek.classList.remove('begin'); setTimeout(function () { kastplek.classList.remove('komt'); }, 600); }); });
      laatZien();
    };
    /** Eén keer, heel kort: hoe één product over twee maaltijden gaat. Raak je iets aan, dan is het meteen weg. */
    function laatZien() {
      const T = lijn.T;
      const b = lijn.b;
      if (!T || !b || !b.plan) return;
      const x = nu.items.find(function (y) { return y.soort === 'product' && y.plaats === 'koelkast' && y.gepland && FE.schermen.samenhang.verdeling(T, b, y.ingredientId).delen.length === 2; });
      if (!x) return;
      const klok = setTimeout(function () { app.samenhang.kies(x.ingredientId, FE.schermen.samenhang.verdeling(T, b, x.ingredientId), x.eenheid); }, 900);
      const weg = function () { clearTimeout(klok); clearTimeout(eind); document.removeEventListener('pointerdown', weg, true); document.removeEventListener('keydown', weg, true); if (!FE.schermen.detail.bezig()) app.samenhang.wis(); };
      const eind = setTimeout(weg, 3400);
      document.addEventListener('pointerdown', weg, true);
      document.addEventListener('keydown', weg, true);
    }

    [toneel, balk.el.children[1], balk.el.children[2]].forEach(balk.veegbaar);
    new ResizeObserver(function () { meet(); }).observe(toneel);
    breed.addEventListener('change', function () { sluit(); maat = null; });
    wortel.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (vak) { vak = null; toonVak(); e.stopPropagation(); } else verbergKaart();
    });
    return k;
  }

  FE.schermen.koelkast = { maak, gebruiksdag };
})(FE);
