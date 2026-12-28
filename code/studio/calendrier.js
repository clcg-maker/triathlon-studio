// À quoi sert ce fichier : l'onglet Calendrier. Il propose 4 semaines de posts à partir :
// - d'un rythme choisi par Clara (3, 4 ou 5 posts par semaine) ;
// - des tendances relevées dans tendances.js ; - des meilleures heures trouvées dans le Dashboard (si assez de posts).
// Rien n'est publié tout seul : le Studio prépare, Clara poste.
(() => {
"use strict";
const F = window.STRAVA_FORMAT, T = window.TENDANCES, K = "ts-calendrier";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lire = () => { try { return { rythme: 3, fait: {}, ...JSON.parse(localStorage.getItem(K)) }; } catch { return { rythme: 3, fait: {} }; } }, garder = c => localStorage.setItem(K, JSON.stringify(c));
const E = { main: null, o: null, ouvert: null, msg: "" };
const jx = iso => Math.max(0, Math.round((Date.parse(E.o.course) - Date.parse(iso)) / 864e5));
// [jour, heure de départ, genre, à partir de combien de posts par semaine]
const GRILLE = [[1, "18:30", "carrousel", 3], [3, "18:30", "tendance", 3], [4, "12:15", "serie", 4], [5, "10:00", "utile", 5], [6, "19:00", "recap", 3]];
const GENRES = { recap: "Reel récap", carrousel: "Carrousel", tendance: "Reel tendance", serie: "Reel série", utile: "Carrousel utile" };
function plan() {
  const c = lire(), cr = window.INSTA.creneaux(), L = [], lundi = F.lundiDe(new Date()), durables = T.formats.filter(f => !f.jusqua), pris = [];
  for (let s = 0; s < 4; s++) for (const [j, h, genre, min] of GRILLE) {
    if (c.rythme < min) continue; const du = F.ajouterJours(lundi, 7 * s), date = F.ajouterJours(du, j), n = F.numSemaine(du), x = { id: date + genre, date, s, genre, heure: cr && cr.heure || h, tags: T.hashtags[genre] };
    if (genre === "recap") Object.assign(x, { titre: `Récap de la semaine ${n}`, idee: "Toujours la même structure : c'est ton rendez-vous. Commence par ton plan le plus fort, pas par le plus joli.", onglet: "reel", accroche: `Semaine ${n} de ma prépa 70.3, J-${jx(date)}` });
    if (genre === "carrousel") Object.assign(x, { titre: `Carrousel de la semaine ${n - 1}`, idee: "Première page : une question ou un chiffre, pas seulement un titre. Dernière page : une question à laquelle on a envie de répondre.", onglet: "carrousel", accroche: `Ma semaine ${n - 1} en chiffres, à J-${jx(date)} de Rapperswil` });
    if (genre === "utile") Object.assign(x, { titre: ["Mon sac de natation", "Une semaine type de prépa", "Ce que je mange sur le vélo", "Mes chaussures et pourquoi"][s], idee: "Une info concrète par page, que l'on a envie d'enregistrer. Avec tes vraies habitudes.", onglet: "carrousel", accroche: "À garder pour ta prochaine prépa" });
    if (genre === "tendance" || genre === "serie") {
      const f = genre === "serie" ? T.formats.find(q => q.id === "journee") : T.formats.find(q => q.jusqua && q.jusqua >= date && !pris.includes(q.id)) || durables[s % durables.length]; if (genre === "tendance") pris.push(f.id);
      Object.assign(x, { titre: f.nom.replace("{jx}", jx(date)), idee: f.comment, son: f.son, format: f.id, onglet: "fabrique", accroche: f.nom.replace("{jx}", jx(date)), verifier: genre === "tendance" && s > 1 && !!f.jusqua });
    }
    L.push(x);
  }
  return { L, c, cr };
}
const legende = x => `${x.accroche}\n\n… (tes mots)\n\nPrépa triathlon, IRONMAN 70.3 Rapperswil, 6 juin 2027.\n${x.genre === "utile" ? "Enregistre ce post pour plus tard." : "Envoie-le à la personne avec qui tu t'entraînes."}\n\n${x.tags.join(" ")}`;
function rendre() {
  const { L, c, cr } = plan(), auj = F.isoLocal(new Date()), y = scrollY, age = Math.floor((Date.parse(auj) - Date.parse(T.releve)) / 864e5), dt = (iso, o) => F.local(iso).toLocaleDateString("fr-CH", o), prochain = L.find(x => x.date >= auj && !c.fait[x.id]);
  const carte = x => { const o = E.ouvert === x.id || (E.ouvert === null && prochain && prochain.id === x.id), f = c.fait[x.id];
    return `<div class="cal-c ${f ? "fait" : ""}"><button type="button" class="cal-t" data-cal="ouvrir" data-id="${x.id}" aria-expanded="${!!o}"><span class="cal-d"><b>${dt(x.date, { weekday: "short" })}</b>${dt(x.date, { day: "numeric" })}</span><span><span class="lab">${GENRES[x.genre]} · ${x.heure}</span><strong>${esc(x.titre)}</strong></span><span aria-hidden="true">${f ? "✓" : o ? "–" : "+"}</span></button>
      ${o ? `<div class="cal-x"><p>${esc(x.idee)}</p>${x.son ? `<p><b>Son :</b> ${esc(x.son)}</p>` : ""}${x.verifier ? `<p class="note">Cette tendance aura peut-être passé d'ici là : elle sera à revérifier.</p>` : ""}<p><b>Hashtags :</b> ${x.tags.join(" ")}</p>
        <div class="row-btns"><button type="button" class="btn primary" data-cal="faire" data-id="${x.id}">${x.onglet === "fabrique" ? "Monter ce Reel" : x.onglet === "reel" ? "Ouvrir Reel recap" : "Ouvrir le carrousel"}</button><button type="button" class="btn" data-cal="copier" data-id="${x.id}">Copier la légende</button><button type="button" class="btn" data-cal="fait" data-id="${x.id}">${f ? "Pas encore posté" : "C'est posté"}</button></div></div>` : ""}</div>`; };
  E.main.innerHTML = `<div class="cal rl"><p class="xp-status rl-msg" id="calMsg" role="status">${esc(E.msg)}</p>
    <div class="grp"><span class="lab">Posts par semaine</span><div class="seg">${[3, 4, 5].map(n => `<button type="button" data-cal="rythme" data-v="${n}" aria-pressed="${n === c.rythme}">${n}</button>`).join("")}</div></div>
    <p class="note">${cr && cr.heure ? `Heures réglées sur tes statistiques (${cr.n} posts).` : "Les heures sont un point de départ. Dès que le Dashboard a assez de posts (8), elles se règlent sur tes vrais résultats."} Mieux vaut 3 posts tenus chaque semaine que 5 pendant quinze jours.</p>
    ${[0, 1, 2, 3].map(s => `<div class="cal-s"><h3>Semaine du ${dt(F.ajouterJours(F.lundiDe(new Date()), 7 * s), { day: "numeric", month: "long" })}</h3>${L.filter(x => x.s === s).map(carte).join("")}</div>`).join("")}
    <div class="panel"><h3>Ce qui aide vraiment un post</h3><ul class="ig-dit">${T.regles.map(([a, b]) => `<li><b>${esc(a)}.</b> ${esc(b)}</li>`).join("")}</ul></div>
    <div class="panel"><h3>Sons du moment</h3><p class="note">Relevés le ${dt(T.releve, { day: "numeric", month: "long", year: "numeric" })}.${age > 10 ? " ⚠️ C'est ancien : demande à Claude « mets à jour les tendances »." : ""} J'ai laissé de côté les chansons de Noël, presque terminées.</p>
      <ul class="ig-dit">${T.sons.map(s => `<li><b>${esc(s.titre)}</b>, ${esc(s.artiste)} : ${esc(s.pour)} <span class="note">(${esc(s.source)})</span></li>`).join("")}</ul>
      <p class="note">Avant de poster, cherche le son dans Instagram : une petite flèche ↗ à côté du nom veut dire qu'il monte. Certaines chansons manquent sur les comptes « Entreprise ».</p>
      <p class="note">Sources : ${T.sources.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</p></div></div>`;
  scrollTo(0, y);
}
async function copier(t) { try { await navigator.clipboard.writeText(t); E.msg = "✅ Légende copiée : remplace « … (tes mots) » avant de poster"; } catch { prompt("Copie ce texte :", t); } rendre(); }
function afficher(main, o) {
  E.main = main; E.o = o; E.msg = ""; document.querySelector("#info").textContent = `J-${jx(F.isoLocal(new Date()))} avant Rapperswil · tes 4 prochaines semaines de posts`; rendre();
  if (main.dataset.cal) return; main.dataset.cal = "1";
  main.addEventListener("click", e => {
    const b = e.target.closest("[data-cal]"); if (!b || b === main) return; const d = b.dataset, c = lire(), x = plan().L.find(q => q.id === d.id);
    if (d.cal === "rythme") { c.rythme = +d.v; garder(c); rendre(); }
    if (d.cal === "ouvrir") { E.ouvert = b.getAttribute("aria-expanded") === "true" ? "" : d.id; rendre(); }
    if (d.cal === "fait") { c.fait[d.id] ? delete c.fait[d.id] : c.fait[d.id] = 1; garder(c); E.ouvert = null; rendre(); }
    if (d.cal === "copier") copier(legende(x));
    if (d.cal === "faire") { if (x.format && !window.FABRIQUE.modele(x.format, jx(x.date))) return; E.o.aller(x.onglet); }
  });
}
window.CALENDRIER = { afficher };
})();
