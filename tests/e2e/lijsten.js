/* Verzonnen prijslijsten van AH en Jumbo voor de schermtests. Alle prijzen hierin zijn nep. */
'use strict';
const fs = require('fs');
const path = require('path');
const { ROOT } = require('./opzet.js');

const NU = '2027-01-05';
/** Elk ingrediënt van de app: [naam, eenheid] */
const ING = Array.from(fs.readFileSync(path.join(ROOT, 'js', 'gegevens', 'ingredienten.js'), 'utf8').matchAll(/^\s*\['([^']+)', (G|'ml'|'stuks'), /gm)).map(function (m) { return [m[1], m[2] === 'G' ? 'g' : m[2].slice(1, -1)]; });
const maandag = function (dag) { const d = new Date(dag); return new Date(d - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10); };

/**
 * Van elk ingrediënt een klein en een groot pak bij beide winkels, met verzonnen prijzen: € 1,00 voor het kleine en € 1,80 voor het grote.
 * AH is 10 cent goedkoper bij producten die met een a tot en met k beginnen, en anders 10 cent duurder.
 * o: { dag, uur, plus: centen erbij, prijs: { product: centen erbij }, actie: { ah of jumbo: product }, tekst: van de actie, zonder: [product] }
 */
function lijst(winkel, o) {
  const x = Object.assign({ dag: NU, plus: 0, prijs: {}, actie: {}, zonder: [], tekst: '1 + 1 gratis' }, o);
  return { vorm: 1, winkel: winkel, gemaakt: x.dag + 'T' + (x.uur || '04') + ':23:00.000Z', producten: ING.reduce(function (uit, r, i) {
    if (x.zonder.indexOf(r[0]) !== -1) return uit;
    return uit.concat([0, 1].map(function (groot) {
      const inhoud = r[0] === 'Brood' ? [11, 22][groot] : r[1] === 'stuks' ? [6, 12][groot] : [500, 1000][groot];
      const p = { voor: r[0], pagina: winkel === 'ah' ? 'wi' + (1000 + 2 * i + groot) : 'proef-' + (1000 + 2 * i + groot) + 'ZK', naam: 'Proef ' + r[0].toLowerCase() + ' ' + inhoud + ' ' + r[1], inhoud: inhoud, eenheid: r[1],
        cent: [100, 180][groot] + x.plus + (x.prijs[r[0]] || 0) + (winkel === 'jumbo' ? 0 : /^[a-k]/i.test(r[0]) ? -10 : 10), gezien: winkel === 'ah' ? maandag(x.dag) : x.dag };
      if (x.actie[winkel] === r[0]) p.acties = [{ tekst: x.tekst, van: '2027-01-04', tm: '2027-01-10', online: false }];
      return p;
    }));
  }, []) };
}

module.exports = { NU, ING, maandag, lijst };
