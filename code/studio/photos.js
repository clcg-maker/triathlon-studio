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
    // l'iPhone coupe parfois cette mémoire quand Safari passe en arrière-plan : on la rouvrira à la demande suivante
    r.onsuccess = () => { r.result.onclose = () => { dbPromise = null; }; ok(r.result); };
    r.onerror = () => { dbPromise = null; ko(r.error); };
  });
  return dbPromise;
}
async function tx(store, mode, fn, encore = true) {
  const d = await db();
  let t; try { t = d.transaction(store, mode); } catch (e) { if (!encore) throw e; dbPromise = null; return tx(store, mode, fn, false); }   // mémoire coupée : on rouvre une fois
  return new Promise((ok, ko) => {
    const req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = t.onabort = () => ko(t.error || (req && req.error) || new Error("mémoire du navigateur interrompue"));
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
