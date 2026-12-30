/* Eén verzendproces tegelijk per apparaat en werkruimte, ook met meerdere tabbladen open. */
(function (FE) {
  'use strict';

  const BEZET = { bezet: true };
  const LEASE_MS = 60000;

  /** Voert werk uit als niemand anders bezig is. Anders is het resultaat BEZET. */
  function maakSlot(opslag, vergrendelaar) {
    const locks = vergrendelaar === undefined ? (globalThis.navigator && navigator.locks) : vergrendelaar;

    return async function metSlot(naam, werk) {
      const sleutel = 'slot:' + opslag.naam + ':' + naam;
      if (locks) {
        return locks.request(sleutel, { ifAvailable: true }, function (slot) { return slot ? werk() : BEZET; });
      }
      // Oudere browser: een briefje in de database met een verlooptijd.
      const houder = FE.kern.ids.uuid();
      if (!(await opslag.neemLease(sleutel, houder, LEASE_MS))) return BEZET;
      const klok = setInterval(function () { opslag.neemLease(sleutel, houder, LEASE_MS); }, LEASE_MS / 3);
      try { return await werk(); } finally {
        clearInterval(klok);
        await opslag.laatLeaseLos(sleutel, houder);
      }
    };
  }

  FE.sync.maakSlot = maakSlot;
  FE.sync.BEZET = BEZET;
})(FE);
