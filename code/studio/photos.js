// À quoi sert ce fichier : ranger les photos choisies par Clara dans la mémoire interne
// du navigateur (IndexedDB), pour les retrouver à la prochaine ouverture du Studio.
// Les photos ne quittent jamais le navigateur : ni Claude, ni internet ne les voient.
(() => {
"use strict";
let dbPromise = null;
function db() {
  if (!dbPromise) dbPromise = new Promise((ok, ko) => {
    const r = indexedDB.open("triathlon-studio", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("photos"); r.result.createObjectStore("reglages"); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return dbPromise;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((ok, ko) => {
    const t = d.transaction(store, mode), req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = () => ko(t.error);
  });
}
window.PHOTOS = {
  get: key => tx("photos", "readonly", s => s.get(key)),
  put: (key, blob) => tx("photos", "readwrite", s => s.put(blob, key)),
  del: key => tx("photos", "readwrite", s => s.delete(key)),
  getReglage: key => tx("reglages", "readonly", s => s.get(key)),
  putReglage: (key, v) => tx("reglages", "readwrite", s => s.put(v, key))
};
})();
