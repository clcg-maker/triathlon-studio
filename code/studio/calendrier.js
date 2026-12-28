// À quoi sert ce fichier : l'onglet Calendrier. Il propose 4 semaines de posts à partir :
// - des disponibilités de Clara (28 déc.) : dimanche 20 h = récap de la semaine, mardi 20 h, jeudi 20 h ; vendredi en 4e post facultatif ;
// - récap du dimanche : Reel et carrousel en alternance, puis le format qui marche le mieux d'après le Dashboard ;
// - des tendances relevées dans tendances.js ; - des conseils tirés du Dashboard (si assez de posts).
// Rien n'est publié tout seul : le Studio prépare, Clara poste.
(() => {
"use strict";
const F = window.STRAVA_FORMAT, T = window.TENDANCES, K = "ts-calendrier";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lire = () => { try { let c; return c = { rythme: 3, fait: {}, ...JSON.parse(localStorage.getItem(K)) }, c.rythme = Math.min(4, c.rythme), c; } catch { return { rythme: 3, fait: {} }; } }, garder = c => localStorage.setItem(K, JSON.stringify(c));
const E = { main: null, o: null, ouvert: null, msg: "" };
const jx = iso => Math.max(0, Math.round((Date.parse(E.o.course) - Date.parse(iso)) / 864e5));
// [jour (0 = lundi), heure, moment, à partir de combien de posts par semaine]
const GRILLE = [[1, "20:00", "mardi", 3], [3, "20:00", "tendance", 3], [4, "20:00", "serie", 4], [6, "20:00", "recap", 3]];
const GENRES = { reel: "Reel récap", carrousel: "Carrousel récap", tendance: "Reel tendance", serie: "Reel série" };
function plan() {
  const c = lire(), co = window.INSTA.conseil(), L = [], lundi = F.lundiDe(new Date()), durables = T.formats.filter(f => !f.jusqua && f.id !== "journee");
  const dimanche = n => co && co.gagnant || (n % 2 ? "carrousel" : "reel");   // récap du dimanche de la semaine n
  for (let s = 0; s < 4; s++) for (const [j, heure, moment, min] of GRILLE) {
    if (c.rythme < min) continue; const du = F.ajouterJours(lundi, 7 * s), date = F.ajouterJours(du, j), n = F.numSemaine(du);
    // le mardi complète le dimanche d'avant : après un Reel, le carrousel de la même semaine ; après un carrousel, un Reel
    const genre = moment === "recap" ? dimanche(n) : moment === "mardi" ? (dimanche(n - 1) === "reel" ? "carrousel" : "serie") : moment, x = { id: date, date, s, genre, heure, tags: T.hashtags[genre === "reel" ? "recap" : genre] };
    if (genre === "reel") Object.assign(x, { titre: `Récap de la semaine ${n} en Reel`, idee: "Pour toucher de nouvelles personnes. Toujours la même structure, et ton plan le plus fort en premier.", onglet: "reel", du, accroche: `Semaine ${n} de ma prépa 70.3, J-${jx(date)}` });
    if (genre === "carrousel") { const m = moment === "recap" ? n : n - 1; Object.assign(x, { titre: `${moment === "recap" ? "Récap de la semaine " + m + " en carrousel" : "La semaine " + m + " en détail"}`, idee: (moment === "recap" ? "Pour les gens qui te suivent déjà : ils s'arrêtent, lisent et répondent." : "Le Reel de dimanche donne envie, le carrousel raconte : séances, chiffres, ressenti.") + " Première page : une question ou un chiffre. Dernière page : une question facile à répondre.", onglet: "carrousel", du: F.ajouterJours(du, 7 * (m - n)), accroche: `Ma semaine ${m} en chiffres, à J-${jx(date)} de Rapperswil` }); }
    if (genre === "tendance" || genre === "serie") {
      const f = genre === "serie" ? T.formats.find(q => q.id === "journee") : T.formats.find(q => q.semaine === n && q.jusqua >= date) || durables[n % durables.length];
      Object.assign(x, { titre: f.nom.replace("{jx}", jx(date)), idee: f.comment, son: f.son, format: f.id, onglet: "fabrique", accroche: f.nom.replace("{jx}", jx(date)), verifier: genre === "tendance" && s > 1 && !!f.jusqua });
    }
    L.push(x);
  }
  return { L, c, co };
}
const legende = x => `${x.accroche}\n\n… (tes mots)\n\nPrépa triathlon, IRONMAN 70.3 Rapperswil, 6 juin 2027.\n${x.genre === "carrousel" ? "Et toi, quelle a été ta séance de la semaine ?" : "Envoie-le à la personne avec qui tu t'entraînes."}\n\n${x.tags.join(" ")}`;
function rendre() {
  const { L, c, co } = plan(), auj = F.isoLocal(new Date()), y = scrollY, age = Math.floor((Date.parse(auj) - Date.parse(T.releve)) / 864e5), dt = (iso, o) => F.local(iso).toLocaleDateString("fr-CH", o), prochain = L.find(x => x.date >= auj && !c.fait[x.id]);
  const carte = x => { const o = E.ouvert === x.id || (E.ouvert === null && prochain && prochain.id === x.id), f = c.fait[x.id];
    return `<div class="cal-c ${f ? "fait" : ""}"><button type="button" class="cal-t" data-cal="ouvrir" data-id="${x.id}" aria-expanded="${!!o}"><span class="cal-d"><b>${dt(x.date, { weekday: "short" })}</b>${dt(x.date, { day: "numeric" })}</span><span><span class="lab">${GENRES[x.genre]} · ${x.heure}</span><strong>${esc(x.titre)}</strong></span><span aria-hidden="true">${f ? "✓" : o ? "–" : "+"}</span></button>
      ${o ? `<div class="cal-x"><p>${esc(x.idee)}</p>${x.son ? `<p><b>Son :</b> ${esc(x.son)}</p>` : ""}${x.verifier ? `<p class="note">Cette tendance aura peut-être passé d'ici là : elle sera à revérifier.</p>` : ""}<p><b>Hashtags :</b> ${x.tags.join(" ")}</p>
        <div class="row-btns"><button type="button" class="btn primary" data-cal="faire" data-id="${x.id}">${x.onglet === "fabrique" ? "Monter ce Reel" : x.onglet === "reel" ? "Ouvrir Reel recap" : "Ouvrir le carrousel"}</button><button type="button" class="btn" data-cal="copier" data-id="${x.id}">Copier la légende</button><button type="button" class="btn" data-cal="fait" data-id="${x.id}">${f ? "Pas encore posté" : "C'est posté"}</button></div></div>` : ""}</div>`; };
  E.main.innerHTML = `<div class="cal rl"><p class="xp-status rl-msg" id="calMsg" role="status">${esc(E.msg)}</p>
    <div class="grp"><span class="lab">Posts par semaine</span><div class="seg">${[3, 4].map(n => `<button type="button" data-cal="rythme" data-v="${n}" aria-pressed="${n === c.rythme}">${n}</button>`).join("")}</div></div>
    <p class="note">${c.rythme === 4 ? "Le 4e post est le vendredi à 20 h. " : ""}${co ? esc(co.frequence) : "3 par semaine suffisent pour démarrer : c'est le bas de la fourchette conseillée (3 à 5). Une fois le Dashboard connecté, je te dirai s'il faut passer à 4."}</p>
    ${co && co.heure ? `<p class="note">${esc(co.heure)}</p>` : ""}
    <div class="panel"><h3>Reel ou carrousel ?</h3><ul class="ig-dit"><li><b>Le Reel te fait découvrir.</b> Il touche environ 36 % de comptes en plus : c'est lui qui va chercher les gens qui ne te suivent pas encore.</li><li><b>Le carrousel crée le lien.</b> Il obtient environ 12 % d'interactions en plus : on le lit, on l'enregistre, on commente.</li></ul>
      <p class="note">${co && co.gagnant ? `D'après tes statistiques, tes ${co.gagnant === "reel" ? "Reels" : "carrousels"} touchent nettement plus de monde : le dimanche passe en ${co.gagnant === "reel" ? "Reel" : "carrousel"}.` : "Le dimanche alterne un Reel et un carrousel, à la même heure, pour les comparer honnêtement. Dès que tu as 4 posts de chaque dans le Dashboard et un écart net, le dimanche prend le meilleur."} (Moyennes mesurées par Buffer sur beaucoup de comptes ; les tiens peuvent être différents.)</p></div>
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
    if (d.cal === "faire") { if (x.format && !window.FABRIQUE.modele(x.format, jx(x.date))) return; E.o.aller(x.onglet, x.du); }
  });
}
window.CALENDRIER = { afficher };
})();
