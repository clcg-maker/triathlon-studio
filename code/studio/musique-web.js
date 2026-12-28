// À quoi sert ce fichier : trouver une chanson par son nom (Fabrique à Reel et Reel recap).
// Spotify interdit de lire ses morceaux. On cherche donc dans le catalogue public d'Apple Music, qui prête un extrait de 30 secondes :
// il sert à l'aperçu et à trouver le rythme. Il est relu en ligne à chaque fois, jamais enregistré, et n'est jamais mis dans le MP4.
// Seul le nom tapé part chez Apple (ou le lien collé chez Spotify, pour lire le titre) : aucune photo, vidéo ni donnée Strava.
(() => {
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cibles = {}; let R = [], lecteur = null, tour = 0;
const apple = u => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)(apple\.com|mzstatic\.com)$/.test(x.hostname) ? x.href : ""; } catch { return ""; } };
async function json(u) { const r = await fetch(u, { credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? "trop de recherches d'un coup, attends une minute" : "le catalogue ne répond pas"); return r.json(); }
async function chercher(q) {
  q = q.trim(); const sp = /https:\/\/open\.spotify\.com\/(?:intl-\w+\/)?track\/(\w+)/.exec(q);
  if (sp) q = String((await json("https://open.spotify.com/oembed?url=" + encodeURIComponent("https://open.spotify.com/track/" + sp[1]))).title || "");
  else if (/^https?:/.test(q)) throw new Error("colle le lien d'un morceau Spotify, ou tape son nom");
  if (!q) throw new Error("tape le nom de la chanson");
  const j = await json("https://itunes.apple.com/search?media=music&entity=song&country=CH&limit=12&term=" + encodeURIComponent(q.slice(0, 120))), vus = new Set();
  return (j.results || []).map(x => ({ nom: x.trackName, artiste: x.artistName, url: apple(x.previewUrl), lien: apple(x.trackViewUrl), img: apple(x.artworkUrl60) })).filter(x => { const k = (x.nom + "|" + x.artiste).toLowerCase(); if (!x.url || vus.has(k)) return false; vus.add(k); return true; }).slice(0, 8);
}
async function lire(w) {
  const u = apple(w.url); if (!u) throw new Error("extrait introuvable"); const r = await fetch(u, { credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => { throw new Error("pas de connexion internet"); }); if (!r.ok) throw new Error("extrait indisponible");
  return new File([await r.blob()], `${w.nom} · ${w.artiste}`, { type: "audio/mp4" });
}
function silence() { if (lecteur) { lecteur.pause(); lecteur = null; } document.querySelectorAll('.mw [data-mw="ecouter"]').forEach(b => { b.textContent = "▶︎"; b.setAttribute("aria-pressed", "false"); }); }
const liste = () => R.map((x, i) => `<div class="mw-l">${x.img ? `<img src="${esc(x.img)}" alt="" width="44" height="44" referrerpolicy="no-referrer">` : ""}<span><b>${esc(x.nom)}</b><br>${esc(x.artiste)}</span><button type="button" class="btn mini" data-mw="ecouter" data-i="${i}" aria-pressed="false" aria-label="Écouter ${esc(x.nom)}">▶︎</button><button type="button" class="btn mini primary" data-mw="prendre" data-i="${i}" aria-label="Choisir ${esc(x.nom)}">Choisir</button></div>`).join("");
// cible = l'onglet qui reçoit la musique : "fabrique" ou "reel"
const html = cible => `<form class="mw" data-cible="${cible}"><label class="lab" for="mwQ">Chercher une chanson</label><div class="mw-q"><input type="search" id="mwQ" enterkeyhint="search" autocomplete="off" placeholder="Titre et artiste, ou lien Spotify"><button class="btn primary">Chercher</button></div><p class="note mw-m" role="status"></p><div class="mw-r"></div></form>`;
const credit = w => `<a href="${esc(apple(w.lien))}" target="_blank" rel="noopener noreferrer">Extrait de 30 s : Apple Music</a>`;
document.addEventListener("submit", async e => {
  const f = e.target.closest(".mw"); if (!f) return; e.preventDefault(); silence(); const n = ++tour, m = f.querySelector(".mw-m"), z = f.querySelector(".mw-r"); f.querySelector("input").blur(); m.textContent = "Recherche…"; z.innerHTML = "";
  try { const L = await chercher(f.querySelector("input").value); if (n !== tour) return; R = L; m.textContent = L.length ? "" : "Rien trouvé : ajoute l'artiste, ou vérifie l'orthographe."; z.innerHTML = liste(); } catch (x) { if (n === tour) m.textContent = "⚠️ " + (x instanceof TypeError ? "Pas de connexion internet" : x.message); }
});
document.addEventListener("click", e => {
  const b = e.target.closest("[data-mw]"); if (!b) return; const x = R[+b.dataset.i], actif = b.getAttribute("aria-pressed") === "true"; silence(); if (!x) return;
  if (b.dataset.mw === "ecouter") { if (actif) return; const a = lecteur = new Audio(x.url); a.onended = silence; b.textContent = "◼︎"; b.setAttribute("aria-pressed", "true"); a.play().catch(() => { if (lecteur === a) silence(); }); }
  else cibles[b.closest(".mw").dataset.cible](null, x);
});
window.MUSIQUE = { cibles, html, lire, credit, silence };
})();
