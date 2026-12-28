// À quoi sert ce fichier : l'onglet Calendrier, un vrai calendrier mensuel avec les posts à faire :
// - disponibilités de Clara (28 déc.) : dimanche 20 h = récap de la semaine, mardi 20 h, jeudi 20 h ; vendredi en 4e post facultatif ;
// - mardi et jeudi : Reels « découverte » (humour), choisis dans TENDANCES.strategie d'après les statistiques de Clara ;
// - récap du dimanche : Reel et carrousel en alternance, puis le format qui marche le mieux d'après le Dashboard ;
// - les jours passés montrent les vrais posts lus par le Dashboard (dans ce navigateur seulement).
// Rien n'est publié tout seul : le Studio prépare, Clara poste.
(() => {
"use strict";
const F = window.STRAVA_FORMAT, T = window.TENDANCES, K = "ts-calendrier", DEBUT = "2026-12-28";   // 1er lundi du plan
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lire = () => { try { let c; return c = { rythme: 3, fait: {}, ...JSON.parse(localStorage.getItem(K)) }, c.rythme = Math.min(4, c.rythme), c; } catch { return { rythme: 3, fait: {} }; } }, garder = c => localStorage.setItem(K, JSON.stringify(c));
const E = { main: null, o: null, jour: null, mois: null, msg: "" };
const ecart = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5), jx = iso => Math.max(0, ecart(E.o.course, iso)), auj = () => F.isoLocal(new Date());
const dt = (iso, o) => F.local(iso).toLocaleDateString("fr-CH", o), ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
// [jour (0 = lundi), heure, moment, à partir de combien de posts par semaine]
const GRILLE = [[1, "20:00", "mardi", 3], [3, "20:00", "jeudi", 3], [4, "20:00", "serie", 4], [6, "20:00", "recap", 3]];
const GENRES = { reel: "Reel récap", carrousel: "Carrousel récap", decouverte: "Reel découverte", serie: "Reel bonus" }, TON = { reel: "t-beurre", carrousel: "t-beurre", decouverte: "t-cerise", serie: "t-bleu" };
const TYPES = { reel: ["Reel", "reel"], carrousel: ["Carrousel", "carrousel"], photo: ["Photo", "photo"], video: ["Vidéo", "reel"] };
const format = id => T.formats.find(q => q.id === id), modele = x => x.format ? format(x.format) : x.genre === "reel" ? T.recap : null;   // exemple animé et plans à filmer du post
// Reel découverte de la semaine n (k : 0 = mardi, 1 = jeudi) : le plan s'il couvre la semaine et n'est pas périmé, sinon la rotation
function decouverte(n, k, date) { const f = format((T.strategie.semaines[n] || [])[k]), R = T.strategie.rotation; return f && (!f.jusqua || f.jusqua >= date) ? f : format(R[(2 * n + k) % R.length]); }
// les posts prévus de la semaine qui commence le lundi « du »
function semaine(du, c, co) {
  const n = F.numSemaine(du), L = []; if (du < DEBUT) return L;
  for (const [j, heure, moment, min] of GRILLE) {
    const date = F.ajouterJours(du, j); if (c.rythme < min || date >= E.o.course) continue;
    const genre = moment === "recap" ? co && co.gagnant || (n % 2 ? "carrousel" : "reel") : moment === "serie" ? "serie" : "decouverte", x = { id: date, date, genre, heure, tags: T.hashtags[genre === "reel" ? "recap" : genre] };
    if (genre === "reel") Object.assign(x, { titre: `Récap de la semaine ${n} en Reel`, court: `Récap S${n}`, icone: "reel", idee: "Pour les gens qui te suivent déjà. Toujours la même structure, et ton plan le plus drôle ou le plus fort en premier.", onglet: "reel", du, accroche: `Semaine ${n} de ma prépa 70.3, J-${jx(date)}` });
    else if (genre === "carrousel") Object.assign(x, { titre: `Récap de la semaine ${n} en carrousel`, court: `Récap S${n}`, icone: "carrousel", idee: "Pour les gens qui te suivent déjà : ils s'arrêtent, lisent et répondent. Première page : une situation drôle ou un chiffre, pas « semaine " + n + " ». Dernière page : une question facile à répondre.", onglet: "carrousel", du, accroche: `Ma semaine ${n} en chiffres, à J-${jx(date)} de Rapperswil` });
    else { const f = genre === "serie" ? format(T.strategie.bonus[n % T.strategie.bonus.length]) : decouverte(n, moment === "mardi" ? 0 : 1, date), nom = s => s.replace("{jx}", jx(date));
      Object.assign(x, { titre: nom(f.nom), court: f.court, icone: "reel", idee: f.comment, son: f.son, format: f.id, onglet: "fabrique", accroche: nom(f.accroche || f.nom), verifier: !!f.jusqua && ecart(date, auj()) > 14 }); }
    L.push(x);
  }
  return L;
}
// la légende reste courte et sans « envoie-le », « enregistre » : Clara veut une voix humaine
const legende = x => `${x.accroche}\n\n… (une phrase à toi, comme tu l'écrirais à une amie)\n\nPrépa 70.3 Rapperswil, J-${jx(x.date)}${x.genre === "carrousel" ? "\nEt toi, quelle a été ta séance de la semaine ?" : ""}\n\n${x.tags.join(" ")}`;
// vrais posts lus par le Dashboard, rangés par jour
function vrais() { const D = window.INSTA.donnees(), R = {}; for (const p of D ? D.posts : []) (R[F.isoLocal(new Date(p.quand))] = R[F.isoLocal(new Date(p.quand))] || []).push(p); return R; }
const duJour = iso => semaine(F.lundiDe(F.local(iso)), lire(), window.INSTA.conseil()).find(x => x.date === iso);
function avenir(n) { const c = lire(), co = window.INSTA.conseil(), a = auj(), L = []; for (let du = F.lundiDe(new Date()), i = 0; i < 6 && L.length < n; i++, du = F.ajouterJours(du, 7)) L.push(...semaine(du, c, co).filter(x => x.date >= a && !c.fait[x.id])); return L.slice(0, n); }

/* ---------- écran ---------- */
function fiche(iso, c, R) {
  const x = duJour(iso), P = R[iso] || [], quand = `<span class="cal-quand">${dt(iso, { weekday: "long", day: "numeric", month: "long" })}</span>`;
  if (iso === E.o.course) return `<div class="cal-f t-cerise"><svg class="deco" aria-hidden="true"><use href="#d-etoile"/></svg>${quand}<h2>Jour J</h2><p>IRONMAN 70.3 Rapperswil. Aujourd'hui, on nage, on roule, on court.</p></div>`;
  if (P.length && (iso < auj() || !x)) return P.map(p => { const t = TYPES[p.type] || TYPES.photo, n = v => v == null ? "—" : v.toLocaleString("fr-CH");
    return `<div class="cal-f t-blanc">${quand}<span class="lab">${t[0]} publié</span><h2>${esc(p.txt.split("\n")[0].slice(0, 80) || "Sans légende")}</h2><div class="cal-ch">${[["Portée", p.portee], ["J'aime", p.likes], ["Envois", p.partages], ["Enreg.", p.enreg]].map(([a, b]) => `<div><b>${n(b)}</b><span>${a}</span></div>`).join("")}</div>${/^https:\/\/www\.instagram\.com\//.test(p.lien) ? `<a class="btn" href="${esc(p.lien)}" target="_blank" rel="noopener">Voir sur Instagram</a>` : ""}</div>`; }).join("");
  if (!x) return `<div class="cal-f t-blanc">${quand}<h2>Rien de prévu</h2><p>Choisis un jour en couleur pour voir le post à préparer.</p></div>`;
  const f = c.fait[x.id], m = modele(x);
  return `<div class="cal-f ${TON[x.genre]}"><svg class="deco" aria-hidden="true"><use href="#d-${x.onglet === "fabrique" ? "etoile" : "roue"}"/></svg>${quand}<span class="lab">${GENRES[x.genre]} · ${x.heure}</span><h2>${esc(x.titre)}</h2><p>${esc(x.idee)}</p>
    ${m ? `<div class="cal-ex">${window.EXEMPLE.html(m, "calEx")}<div><span class="lab">L'exemple</span><p class="cal-or">${m.plans.length} plans en ${window.EXEMPLE.secondes(m).toFixed(0)} s. Touche-le pour le mettre en pause.</p>${m.note ? `<p class="cal-or">${esc(m.note)}</p>` : ""}</div></div><h3 class="cal-lf">Plans à filmer</h3><p class="cal-or">Touche une ligne pour voir le plan en grand.</p>${window.EXEMPLE.liste(m, "calPlans")}` : ""}${m && m.origine ? `<p class="cal-or"><b>D'où ça vient :</b> ${esc(m.origine)}</p>` : ""}${x.son ? `<p><b>Son :</b> ${esc(x.son)}</p>` : ""}${x.verifier ? `<p><b>À revérifier :</b> cette tendance aura peut-être passé d'ici là.</p>` : ""}<p class="cal-tags">${x.tags.map(t => `<span>${t}</span>`).join("")}</p>
    <div class="row-btns"><button type="button" class="btn plein" data-cal="faire" data-id="${x.id}">${x.onglet === "fabrique" ? "Monter ce Reel" : x.onglet === "reel" ? "Ouvrir Reel recap" : "Ouvrir le carrousel"}</button><button type="button" class="btn" data-cal="copier" data-id="${x.id}">Copier la légende</button><button type="button" class="btn" data-cal="fait" data-id="${x.id}">${f ? "Pas encore posté" : "C'est posté"}</button></div></div>`;
}
function grille(c, co, R) {
  const [a, m] = E.mois.split("-").map(Number), un = `${E.mois}-01`, fin = F.isoLocal(new Date(a, m, 0)), t = auj(); let h = "";
  for (let du = F.lundiDe(F.local(un)); du <= fin; du = F.ajouterJours(du, 7)) {
    const S = semaine(du, c, co);
    for (let j = 0; j < 7; j++) {
      const iso = F.ajouterJours(du, j), x = S.find(q => q.date === iso), P = iso < t || !x ? R[iso] || [] : [], p = P[0], course = iso === E.o.course, f = x && c.fait[x.id];
      const cls = course ? "t-cerise" : p ? "publie" : x ? `${TON[x.genre]}${f ? " fait" : iso < t ? " passe" : ""}` : "", nom = course ? "Jour J" : p ? (TYPES[p.type] || TYPES.photo)[0] : x ? x.court : "";
      const dit = course ? "course, Jour J" : p ? `${nom} publié` : x ? `${GENRES[x.genre]}, ${x.titre}${f ? ", posté" : ""}` : "rien de prévu";
      h += `<button type="button" class="cal-j ${iso.startsWith(E.mois) ? "" : "hors"} ${iso === t ? "auj" : ""}" data-cal="jour" data-iso="${iso}" aria-pressed="${iso === E.jour}" aria-label="${esc(dt(iso, { weekday: "long", day: "numeric", month: "long" }) + " : " + dit)}"><span class="cal-n">${+iso.slice(8)}</span>${nom ? `<span class="cal-p ${cls}">${ic(course ? "drapeau" : p ? (TYPES[p.type] || TYPES.photo)[1] : f ? "ok" : x.icone)}<em>${esc(nom)}</em></span>` : ""}</button>`;
    }
  }
  return h;
}
function rendre() {
  const c = lire(), co = window.INSTA.conseil(), R = vrais(), y = scrollY, age = ecart(auj(), T.releve), suite = avenir(5), [a, m] = E.mois.split("-").map(Number), titre = new Date(a, m - 1, 1).toLocaleDateString("fr-CH", { month: "long", year: "numeric" });
  if (!E.jour) E.jour = suite[0] ? suite[0].date : auj();
  E.main.innerHTML = `<div class="cal"><p class="xp-status rl-msg" id="calMsg" role="status">${esc(E.msg)}</p>
    <div class="cal-duo"><section class="cal-m" aria-label="Calendrier du mois">
      <div class="cal-tete"><h2>${titre}</h2><button type="button" class="btn rond" data-cal="mois" data-v="-1" aria-label="Mois précédent">${ic("gauche")}</button><button type="button" class="btn" data-cal="auj">Aujourd'hui</button><button type="button" class="btn rond" data-cal="mois" data-v="1" aria-label="Mois suivant">${ic("droite")}</button></div>
      <div class="cal-g" aria-hidden="true">${["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map(j => `<span class="cal-js">${j}</span>`).join("")}</div>
      <div class="cal-g">${grille(c, co, R)}</div>
      <div class="cal-leg"><span><i class="t-cerise"></i>Découverte</span><span><i class="t-beurre"></i>Récap</span>${c.rythme === 4 ? `<span><i class="t-bleu"></i>Bonus</span>` : ""}<span><i class="publie"></i>Publié</span><span class="cal-ry">Posts / semaine <span class="seg">${[3, 4].map(n => `<button type="button" data-cal="rythme" data-v="${n}" aria-pressed="${n === c.rythme}">${n}</button>`).join("")}</span></span></div>
    </section><section class="cal-d" id="calFiche" aria-label="Post du jour choisi" aria-live="polite">${fiche(E.jour, c, R)}</section></div>
    <h2 class="cal-h">À venir</h2>
    <div class="cal-suite">${suite.map(x => `<button type="button" class="${TON[x.genre]}" data-cal="jour" data-iso="${x.date}"><span class="cal-gd">${+x.date.slice(8)}<small>${dt(x.date, { weekday: "short" })} ${dt(x.date, { month: "short" })}</small></span><strong>${esc(x.titre)}</strong><span class="lab">${ic(x.icone)}${x.heure}</span></button>`).join("")}</div>
    <h2 class="cal-h">Mon plan</h2>
    <div class="cal-trio"><div class="t-cerise"><svg class="deco" aria-hidden="true"><use href="#d-etoile"/></svg><span class="lab">Mardi et jeudi</span><b>Se faire découvrir</b><p>Un Reel d'humour de 5 à 8 secondes, une seule idée, le texte dès la première image.</p></div>
      <div class="t-beurre"><svg class="deco" aria-hidden="true"><use href="#d-roue"/></svg><span class="lab">Dimanche</span><b>Créer le lien</b><p>Le récap de ta semaine, avec une situation drôle ou un chiffre en ouverture.</p></div>
      <div class="t-bleu"><svg class="deco" aria-hidden="true"><use href="#d-onde"/></svg><span class="lab">Ton profil</span><b>Donner envie de suivre</b><p>Une bio qui dit ta course et sa date, 3 posts épinglés. Le chiffre à suivre : les abonnés gagnés par semaine.</p></div></div>
    <p class="note">${co ? esc(co.frequence) : "3 posts par semaine suffisent pour démarrer. Une fois le Dashboard connecté, je te dirai s'il faut passer à 4."}${co && co.heure ? " " + esc(co.heure) : ""}</p>
    <h2 class="cal-h">Sons du moment</h2>
    <p class="note">Relevés le ${dt(T.releve, { day: "numeric", month: "long", year: "numeric" })}.${age > 10 ? " ⚠️ C'est ancien : demande à Claude « mets à jour les tendances »." : ""} Avant de poster, cherche le son dans Instagram : une petite flèche ↗ veut dire qu'il monte.</p>
    <div class="cal-sons">${T.sons.map(s => `<div><b>${esc(s.titre)}</b><span>${esc(s.artiste)}</span><em>${esc(s.pour)}</em></div>`).join("")}</div>
    <details class="panel"><summary>Ce qui aide vraiment un post</summary><ul class="ig-dit">${T.regles.map(([a, b]) => `<li><b>${esc(a)}.</b> ${esc(b)}</li>`).join("")}</ul></details>
    <details class="panel"><summary>Reel ou carrousel ?</summary><ul class="ig-dit"><li><b>Le Reel te fait découvrir.</b> Il touche environ 36 % de comptes en plus.</li><li><b>Le carrousel crée le lien.</b> Il obtient environ 12 % d'interactions en plus : on le lit, on l'enregistre, on commente.</li></ul>
      <p class="note">${co && co.gagnant ? `D'après tes statistiques, tes ${co.gagnant === "reel" ? "Reels" : "carrousels"} touchent nettement plus de monde : le dimanche passe en ${co.gagnant === "reel" ? "Reel" : "carrousel"}.` : "Le dimanche alterne les deux, à la même heure, pour les comparer honnêtement. Dès qu'il y a 4 posts de chaque et un écart net, il prend le meilleur."} (Moyennes mesurées par Buffer sur beaucoup de comptes.)</p></details>
    <p class="note">Sources : ${T.sources.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</p></div>`;
  const ex = E.main.querySelector("#calEx"), xj = ex && duJour(E.jour); if (xj) window.EXEMPLE.monter(ex, modele(xj), jx(xj.date), E.main.querySelector("#calPlans"));
  scrollTo(0, y);
}
async function copier(t) { try { await navigator.clipboard.writeText(t); E.msg = "✅ Légende copiée : remplace la ligne « … » par tes mots avant de poster"; } catch { prompt("Copie ce texte :", t); } rendre(); }
// au départ : le mois du dimanche de cette semaine (le 28 déc. montre donc janvier, avec la semaine en cours en 1re ligne)
const moisCourant = () => F.ajouterJours(F.lundiDe(new Date()), 6).slice(0, 7);
function afficher(main, o) {
  E.main = main; E.o = o; E.msg = ""; E.jour = null; E.mois = moisCourant(); document.querySelector("#info").textContent = "Quoi poster, quel jour, à quelle heure"; rendre();
  if (main.dataset.cal) return; main.dataset.cal = "1";
  main.addEventListener("click", e => {
    const b = e.target.closest("[data-cal]"); if (!b || b === main) return; const d = b.dataset, c = lire(), x = d.id && duJour(d.id); E.msg = "";
    if (d.cal === "rythme") { c.rythme = +d.v; garder(c); rendre(); }
    if (d.cal === "mois") { const [a, m] = E.mois.split("-").map(Number); E.mois = F.isoLocal(new Date(a, m - 1 + +d.v, 1)).slice(0, 7); rendre(); E.main.querySelector(`[data-cal=mois][data-v="${d.v}"]`).focus({ preventScroll: true }); }
    if (d.cal === "auj") { E.mois = moisCourant(); E.jour = null; rendre(); }
    if (d.cal === "jour") { const loin = !b.classList.contains("cal-j"); E.jour = d.iso; if (loin) E.mois = d.iso.slice(0, 7); rendre(); const j = E.main.querySelector(`.cal-j[data-iso="${d.iso}"]`); if (j) j.focus({ preventScroll: true }); document.querySelector("#calFiche").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
    if (d.cal === "fait") { c.fait[d.id] ? delete c.fait[d.id] : c.fait[d.id] = 1; garder(c); rendre(); }
    if (d.cal === "copier") copier(legende(x));
    if (d.cal === "faire") { if (x.format && !window.FABRIQUE.modele(x.format, jx(x.date))) return; E.o.aller(x.onglet, x.du); }
  });
}
window.CALENDRIER = { afficher };
})();
