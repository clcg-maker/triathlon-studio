// À quoi sert ce fichier : trouver une chanson par son nom (Fabrique à Reel et Reel recap).
// Spotify interdit de lire ses morceaux. On cherche donc dans le catalogue public d'Apple Music, ou de Deezer si Apple ne répond pas
// (cas fréquent dans Safari sur iPhone). Ils prêtent un extrait de 30 secondes :
// il sert à l'aperçu et à trouver le rythme. Il est relu en ligne à chaque fois, jamais enregistré, et n'est jamais mis dans le MP4.
// Seul le nom tapé part chez Apple ou Deezer (ou le lien collé chez Spotify, pour lire le titre) : aucune photo, vidéo ni donnée Strava.
(() => {
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cibles = {}; let R = [], lecteur = null, tour = 0;
const apple = u => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)(apple\.com|mzstatic\.com|deezer\.com|dzcdn\.net)$/.test(x.hostname) ? x.href : ""; } catch { return ""; } };
const OPT = { credentials: "omit", referrerPolicy: "no-referrer" };
const limite = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error("trop lent")), ms))]);
async function json(u) { const r = await fetch(u, OPT); if (!r.ok) throw new Error("réponse " + r.status); return r.json(); }
// Deezer ne répond qu'à un « script » : on le lance dans un cadre isolé, qui ne peut rien lire du Studio (ni photos, ni Strava)
function deezer(chemin) {
  return new Promise((ok, ko) => {
    const f = document.createElement("iframe"); f.setAttribute("sandbox", "allow-scripts"); f.style.display = "none";
    const fin = (j, e) => { clearTimeout(t); removeEventListener("message", recu); f.remove(); j && !j.error ? ok(j) : ko(new Error(e || "Deezer ne répond pas")); }, recu = e => { if (e.source === f.contentWindow) fin(e.data); }, t = setTimeout(() => fin(null), 9000);
    addEventListener("message", recu); const u = "https://api.deezer.com/" + chemin + (chemin.includes("?") ? "&" : "?") + "output=jsonp&callback=cb";
    f.srcdoc = `<script>function cb(j){parent.postMessage(j,"*")}<\/script><script src="${esc(u)}" onerror="cb(null)"><\/script>`; document.body.appendChild(f);
  });
}
const surDeezer = async q => ((await deezer("search?limit=12&q=" + encodeURIComponent(q))).data || []).map(x => ({ nom: x.title, artiste: (x.artist || {}).name, url: apple(x.preview), lien: apple(x.link), img: apple((x.album || {}).cover_small), dz: +x.id || 0 }));
const surApple = async q => ((await limite(json("https://itunes.apple.com/search?media=music&entity=song&country=CH&limit=12&term=" + encodeURIComponent(q)), 6000)).results || []).map(x => ({ nom: x.trackName, artiste: x.artistName, url: apple(x.previewUrl), lien: apple(x.trackViewUrl), img: apple(x.artworkUrl60) }));
let applePanne = false;
async function catalogue(q) {
  if (!applePanne) try { const L = await surApple(q); if (L.length) return L; } catch (e) { console.warn("Apple Music :", e.message); applePanne = true; }
  try { return await surDeezer(q); } catch (e) { console.warn(e.message); if (!applePanne) return []; throw new Error(navigator.onLine ? "Apple Music et Deezer ne répondent pas. Désactive un bloqueur de publicité s'il y en a un, ou choisis un fichier." : "Pas de connexion internet."); }
}
async function titreSpotify(id) {
  const u = "/oembed?url=" + encodeURIComponent("https://open.spotify.com/track/" + id);
  for (const h of ["https://open.spotify.com", "https://embed.spotify.com"]) try { const t = String((await limite(json(h + u), 6000)).title || "").trim(); if (t) return t; } catch (e) { console.warn("Spotify :", e.message); }
  throw new Error(navigator.onLine ? "Spotify ne donne pas le titre de ce lien. Tape le titre et l'artiste." : "Pas de connexion internet.");
}
async function chercher(q) {
  q = q.trim(); const sp = /(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?track\/|spotify:track:)(\w+)/.exec(q); let titre = "";
  if (sp) q = titre = await titreSpotify(sp[1]);
  else if (/https?:|spotify\.link/.test(q)) throw new Error("Ce lien n'est pas celui d'un morceau Spotify. Tape le titre et l'artiste.");
  if (!q) throw new Error("Tape le nom de la chanson.");
  const vus = new Set(), L = (await catalogue(q.slice(0, 120))).filter(x => { const k = (x.nom + "|" + x.artiste).toLowerCase(); if (!x.url || vus.has(k)) return false; vus.add(k); return true; }).slice(0, 8);
  return { L, titre };
}
async function charger(u) { if (!apple(u)) throw new Error("extrait introuvable"); const r = await fetch(u, OPT); if (!r.ok) throw new Error("extrait indisponible"); return r.blob(); }
async function lire(w) {
  let b = null;
  if (!w.dz) b = await limite(charger(w.url), 15000).catch(() => null);
  if (!b) try {   // les adresses de Deezer expirent : on en redemande une à chaque fois
    const x = w.dz ? await deezer("track/" + +w.dz) : (await deezer("search?limit=1&q=" + encodeURIComponent(`${w.nom} ${w.artiste}`))).data[0]; b = await limite(charger(x.preview), 15000);
  } catch (e) { console.warn(e); throw new Error(navigator.onLine ? "l'extrait ne se charge pas, choisis un autre résultat ou un fichier" : "pas de connexion internet"); }
  return new File([b], `${w.nom} · ${w.artiste}`, { type: b.type || "audio/mpeg" });
}
function silence() { if (lecteur) { lecteur.pause(); lecteur = null; } document.querySelectorAll('.mw [data-mw="ecouter"]').forEach(b => { b.textContent = "▶︎"; b.setAttribute("aria-pressed", "false"); }); }
const liste = () => R.map((x, i) => `<div class="mw-l">${x.img ? `<img src="${esc(x.img)}" alt="" width="44" height="44" referrerpolicy="no-referrer">` : ""}<span><b>${esc(x.nom)}</b><br>${esc(x.artiste)}</span><button type="button" class="btn mini" data-mw="ecouter" data-i="${i}" aria-pressed="false" aria-label="Écouter ${esc(x.nom)}">▶︎</button><button type="button" class="btn mini primary" data-mw="prendre" data-i="${i}" aria-label="Choisir ${esc(x.nom)}">Choisir</button></div>`).join("");
// cible = l'onglet qui reçoit la musique : "fabrique" ou "reel"
const html = cible => `<form class="mw" data-cible="${cible}"><label class="lab" for="mwQ">Chercher une chanson</label><div class="mw-q"><input type="search" id="mwQ" enterkeyhint="search" autocomplete="off" placeholder="Titre et artiste, ou lien Spotify"><button class="btn primary">Chercher</button></div><p class="note mw-m" role="status"></p><div class="mw-r"></div></form>`;
const credit = w => `<a href="${esc(apple(w.lien))}" target="_blank" rel="noopener noreferrer">Extrait de 30 s : ${w.dz ? "Deezer" : "Apple Music"}</a>`;
document.addEventListener("submit", async e => {
  const f = e.target.closest(".mw"); if (!f) return; e.preventDefault(); silence(); const n = ++tour, m = f.querySelector(".mw-m"), z = f.querySelector(".mw-r"); f.querySelector("input").blur(); m.textContent = "Recherche…"; z.innerHTML = "";
  try { const { L, titre } = await chercher(f.querySelector("input").value); if (n !== tour) return; R = L; m.textContent = L.length ? titre ? `« ${titre} » : choisis la bonne version. Pas là ? Ajoute l'artiste.` : "" : "Rien trouvé : ajoute l'artiste, ou vérifie l'orthographe."; if (titre) f.querySelector("input").value = titre; z.innerHTML = liste(); } catch (x) { if (n === tour) m.textContent = "⚠️ " + x.message; }
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-mw]"); if (!b) return; const x = R[+b.dataset.i], actif = b.getAttribute("aria-pressed") === "true"; silence(); if (!x) return;
  if (b.dataset.mw === "ecouter") { if (actif) return; const a = lecteur = new Audio(x.url); a.onended = silence; b.textContent = "◼︎"; b.setAttribute("aria-pressed", "true"); a.play().catch(() => { if (lecteur === a) silence(); }); }
  else cibles[b.closest(".mw").dataset.cible](null, x);
});
window.MUSIQUE = { cibles, html, lire, credit, silence };
})();
