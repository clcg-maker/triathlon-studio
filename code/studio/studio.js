// À quoi sert ce fichier : il fait marcher le Studio.
// - choix de la semaine et des mises en page (garde, course, bilan A/B) ;
// - frise des pages en haut + page en grand au centre ;
// - par séance : titre, ressenti, note, sticker opaque/transparent, sticker record ;
// - photos (choisies par Clara, gardées dans le navigateur) avec cadrage ;
// - déplacement des éléments, « Réinitialiser », export PNG.
// Tout est gardé dans le navigateur (localStorage + IndexedDB), rien n'est envoyé.
(() => {
"use strict";
const $ = s => document.querySelector(s);
const D = window.STRAVA;
const WEB = window.WEB || { actif: false };   // Studio « sans Mac » (iPhone) : voir mode-web.js

if (!D || !D.semaines || !D.semaines.length) {
  $("#main").innerHTML = `<p class="msg">Aucune donnée trouvée. Demande à Claude de lancer <code>node code/studio/preparer-donnees.js</code>, puis recharge la page.</p>`;
  return;
}

/* ---------- semaines manquantes ---------- */
// entre la 1re semaine connue et cette semaine, une semaine jamais lue sur Strava existe quand même (vide) : on peut l'ouvrir et la synchroniser
{ const F = window.STRAVA_FORMAT, connues = new Set(D.semaines.map(w => w.du)), fin = F.lundiDe(new Date());
  for (let du = D.semaines[0].du; du <= fin; du = F.ajouterJours(du, 7)) if (!connues.has(du)) D.semaines.push(F.semaineVide(du, [], "pas encore synchronisée"));
  D.semaines.sort((a, b) => a.du.localeCompare(b.du)); }
// à relire sur Strava : la semaine affichée, celles jamais lues, et celles lues avant d'être finies
const aSynchroniser = () => { const F = window.STRAVA_FORMAT, t = F.isoLocal(new Date()); return D.semaines.filter(w => w.du === wk().du || w.source === "pas encore synchronisée" || w.semaine_complete === false && F.ajouterJours(w.du, 7) <= t).map(w => w.du); };

/* ---------- mémoire du navigateur ---------- */
const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
const S = { w: D.semaines.length - 1, page: null, el: null, pos: LS.get("ts-posesion", false), urls: {}, xpMsg: "", versPhotos: LS.get("ts-vers-photos", true), tab: "carrousel", edit: null };
/* bibliothèque de stickers (commune à toutes les semaines) */
const lib = () => LS.get("ts-stickers", []);
const setLib = l => LS.set("ts-stickers", l);
const tous = () => [...lib(), ...window.PAGES.PRESETS];   // ta bibliothèque + la collection DA
const dateCourse = () => LS.get("ts-date-course", "") || "2027-06-06"; // IRONMAN 70.3 Rapperswil : dimanche 6 juin 2027 (donnée par Clara)
const TYPES_STK = ["record", "etiquette", "pastille", "jx", "donnees", "dossard", "billet", "progression", "trio", "trace", "cercle", "fleche",
  "lettres", "bulle", "gel", "pansement", "medaille", "chrono", "bidon", "banane", "chaussure", "definition", "gribouillis", "fleur", "noeud"];
const NOMS_STK = ["Record", "Étiquette", "Pastille", "J-xx", "Données", "Dossard", "Billet", "Progression", "Swim·Bike·Run", "Tracé GPS", "Cercle main", "Flèche main",
  "Lettres découpées", "Bulle", "Gel", "Pansement", "Médaille", "Chrono", "Bidon", "Banane", "Chaussure", "Définition", "Gribouillis", "Fleur", "Nœud vichy"];
const CHAMPS = [["distance", "Distance"], ["temps", "Temps"], ["allure", "Allure / vitesse"], ["denivele", "D+"], ["fc", "FC moyenne"], ["seances", "Nb de séances (garde/bilan)"]];
const nouveau = (type = "record") => ({ type, nom: "", modele: "kiprun", couleur: type === "record" ? "beurre" : "cerise", fond: ["trace", "cercle", "fleche"].includes(type) ? "sans" : "plein", label: "Nouveau record", distance: "", temps: "", texte: type === "jx" ? "avant Rapperswil" : "", police: "condense", contenu: "semaine", champs: ["distance", "temps", "allure"] });
S.edit = nouveau();
/* clé secrète donnée par « Ouvrir le Studio.command » (seul accès aux vidéos de rushs/) */
(() => { const m = /cle=([a-f0-9]{32})/.exec(location.hash); if (m) { sessionStorage.setItem("ts-cle", m[1]); history.replaceState(null, "", location.pathname); } })();
S.cle = sessionStorage.getItem("ts-cle") || ""; S.videoOK = false; S.rushs = [];
/* l'onglet ouvert reste le même quand la page se recharge (synchro Strava, connexion) */
if (["reel", "fabrique", "stickers", "calendrier", "dashboard"].includes(sessionStorage.getItem("ts-onglet"))) S.tab = sessionStorage.getItem("ts-onglet");
/* retour après une synchro Strava : même semaine + message */
(() => { const du = sessionStorage.getItem("ts-semaine"), i = D.semaines.findIndex(w => w.du === du); if (i >= 0) S.w = i;
  S.xpMsg = sessionStorage.getItem("ts-msg") || ""; sessionStorage.removeItem("ts-semaine"); sessionStorage.removeItem("ts-msg"); })();
const wk = () => D.semaines[S.w];
const kOpt = () => "ts-opt:" + wk().du, kPos = () => "ts-pos:" + wk().du;
const opts = () => { const o = LS.get(kOpt(), {}); for (const k of ["seance", "sticker", "txt", "cadrage", "pr", "videos"]) o[k] = o[k] || {}; return o; };
const setOpts = o => LS.set(kOpt(), o);
const positions = () => LS.get(kPos(), {});
const setPositions = p => LS.set(kPos(), p);
const photoKey = id => wk().du + ":" + id;
// affichage dans le Studio : aperçu léger H.264 fabriqué par le serveur (les vidéos iPhone HEVC/4K ne se lisent pas toujours) ;
// l'export MP4 utilise toujours l'original
// vidéos de l'iPhone (Studio « sans Mac ») : nom → adresse locale ; le fichier est gardé dans le téléphone (IndexedDB)
S.tel = {};
const urlVideo = nom => S.tel[nom] || `/rushs-apercu?nom=${encodeURIComponent(nom)}&cle=${S.cle}`;
const videoDe = (o, id) => { const v = o.videos[id]; return v && v.nom && (WEB.actif ? S.tel[v.nom] : S.videoOK && S.rushs.includes(v.nom)) ? v : null; };
const cleVideo = id => "video:" + photoKey(id);
/* ---------- cadrage : rectangle 4:5 { l, t, w } sur l'image entière (ar = largeur/hauteur de l'image) ---------- */
S.ar = {};   // proportions des photos (par page) et des vidéos (« v:nom »)
const wMax = ar => Math.min(1, 1 / (ar * 1.25));
const hDe = (w, ar) => w * ar * 1.25;
function cropDefaut(ar) { const w = wMax(ar), h = hDe(w, ar); return { l: (1 - w) / 2, t: (1 - h) / 2, w }; }
function cropClamp(c, ar) {
  const w = Math.min(Math.max(c.w, 0.08), wMax(ar)), h = hDe(w, ar);
  return { w: +w.toFixed(4), l: +Math.min(Math.max(c.l, 0), 1 - w).toFixed(4), t: +Math.min(Math.max(c.t, 0), 1 - h).toFixed(4) };
}
// cadrage d'une page : celui enregistré (nouveau format), sinon centré
const cropDe = (o, id, ar) => { const c = o.cadrage[id]; return ar ? cropClamp(c && c.w ? c : cropDefaut(ar), ar) : null; };
const arDe = (o, id) => { const v = videoDe(o, id); return v ? S.ar["v:" + v.nom] : S.ar[id]; };

function pages() {
  const o = opts(); o.photos = {}; o.lib = lib(); o.dateCourse = dateCourse(); o.ajouts = o.ajouts || {};
  for (const [id, url] of Object.entries(S.urls)) o.photos[id] = { url, ar: S.ar[id], crop: cropDe(o, id, S.ar[id]) };
  if (S.videoOK || WEB.actif) for (const id of Object.keys(o.videos)) {
    const v = videoDe(o, id); if (!v) continue;
    const ar = S.ar["v:" + v.nom]; if (!ar) infosVideo(v.nom);
    o.photos[id] = { url: S.urls[id], video: urlVideo(v.nom), nom: v.nom, deb: v.debut ?? 0, duree: v.duree ?? 5, ar, crop: cropDe(o, id, ar) };
  }
  return window.PAGES.build(wk(), o);
}
// Fluidité : le Studio affiche une copie légère de chaque photo (1600 px max) ;
// l'original en pleine résolution (S.orig) sert seulement à l'export.
S.orig = {};
function oublierPhoto(id) {
  if (S.urls[id]) URL.revokeObjectURL(S.urls[id]);
  if (S.orig[id] && S.orig[id] !== S.urls[id]) URL.revokeObjectURL(S.orig[id]);
  delete S.urls[id]; delete S.orig[id];
}
async function poserPhoto(id, b) {
  oublierPhoto(id);
  const orig = URL.createObjectURL(b);
  let apercu = orig;
  try {
    const bmp = await createImageBitmap(b);
    S.ar[id] = bmp.width / bmp.height;
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (k < 1) {
      const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k)), g = c.getContext("2d");
      g.imageSmoothingQuality = "high"; g.drawImage(bmp, 0, 0, c.width, c.height);
      apercu = URL.createObjectURL(await c.convertToBlob({ type: "image/jpeg", quality: 0.85 }));
    }
    bmp.close();
  } catch { /* format illisible : on garde l'original */ }
  S.urls[id] = apercu; S.orig[id] = orig;
}
async function loadPhotos() {
  Object.keys(S.urls).forEach(oublierPhoto);
  for (const nom of Object.keys(S.tel)) { URL.revokeObjectURL(S.tel[nom]); delete S.tel[nom]; }
  const W = wk();
  for (const id of ["garde", "debrief", ...W.seances.map(s => "s-" + s.strava_id), ...pages().filter(p => p.kind === "repos").map(p => p.id)]) {
    const b = await window.PHOTOS.get(W.du + ":" + id).catch(() => null);
    if (b) await poserPhoto(id, b);
    if (WEB.actif) { const x = await window.PHOTOS.get("video:" + W.du + ":" + id).catch(() => null); if (x && x.fichier) S.tel[x.nom] = URL.createObjectURL(x.fichier); }
  }
}
/* ---------- vidéo choisie dans la galerie de l'iPhone (Studio « sans Mac ») ---------- */
async function poserVideo(id, f) {
  setStatus("Ouverture de la vidéo…");
  const nom = "tel-" + Date.now().toString(36) + "-" + id, url = URL.createObjectURL(f), cle = cleVideo(id), semaine = kOpt();
  try { window.VIDEO_TEL.fermer(await window.VIDEO_TEL.ouvrir(url)); }          // lisible ? sinon on ne change rien à la page
  catch (e) { URL.revokeObjectURL(url); throw e; }
  let garde = true;
  try { await window.PHOTOS.put(cle, { nom, fichier: f }); } catch { garde = false; }
  if (semaine !== kOpt()) { URL.revokeObjectURL(url); setStatus("✅ Vidéo ajoutée"); const x = LS.get(semaine, {}); x.videos = { ...(x.videos || {}), [id]: { nom } }; if (x.cadrage) delete x.cadrage[id]; LS.set(semaine, x); return; }
  const o = opts(), avant = (o.videos[id] || {}).nom;
  S.tel[nom] = url; o.videos[id] = { nom }; delete o.cadrage[id]; setOpts(o);
  if (avant && S.tel[avant]) { URL.revokeObjectURL(S.tel[avant]); delete S.tel[avant]; }
  render();
  setStatus(garde ? "✅ Vidéo ajoutée" : "⚠️ Vidéo ajoutée, mais trop lourde pour être gardée : exporte cette page avant de fermer le Studio.");
}
async function retirerVideo(id) {
  const o = opts(), nom = (o.videos[id] || {}).nom; delete o.videos[id]; delete o.cadrage[id]; setOpts(o);
  if (nom && S.tel[nom]) { URL.revokeObjectURL(S.tel[nom]); delete S.tel[nom]; }
  await window.PHOTOS.del(cleVideo(id)).catch(() => {});
}

/* ---------- médias de rushs/Semaine N (seulement avec la clé du Studio de Clara) ---------- */
// Le serveur donne la liste : nom, photo/vidéo, date de prise de vue. Chaque séance reçoit
// automatiquement une photo (sinon une vidéo) prise le même jour ; Clara peut en choisir une autre.
S.medias = []; S.mediaDossier = null; S.mediaTous = S.mediaBroll = false; S.brollMedias = []; S.brollDossier = null; S.mediaBroll = false;
const numSem = () => parseInt(wk().semaine_prepa.replace(/^S/, ""), 10);
const urlPhotoRushs = nom => `/rushs-photo?nom=${encodeURIComponent(nom)}&cle=${S.cle}`;
const urlVignette = nom => `/rushs-vignette?nom=${encodeURIComponent(nom)}&cle=${S.cle}`;   // 240 px : grilles légères
const jourDe = id => { if (id.startsWith("repos-")) return id.slice(6); const s = wk().seances.find(x => "s-" + x.strava_id === id); return s ? s.date.slice(0, 10) : null; };
async function importerPhoto(id, nom) {
  const b = await (await fetch(urlPhotoRushs(nom))).blob();
  await window.PHOTOS.put(wk().du + ":" + id, b);
  await poserPhoto(id, b);
  const o = opts(); delete o.videos[id]; delete o.cadrage[id]; o.auto = { ...(o.auto || {}), [id]: nom }; setOpts(o);   // auto = média de rushs/ utilisé
}
async function chargerMedias() {
  S.medias = []; S.mediaDossier = null; S.brollMedias = []; S.brollDossier = null; S.dossiers = []; S.cacheDossiers = {}; S.bilans = {};
  if (!S.videoOK) return;
  try {
    const j = await (await fetch("/rushs-medias?semaine=" + numSem(), { headers: { "X-Cle": S.cle } })).json();
    S.medias = j.medias || []; S.mediaDossier = j.dossier; S.brollMedias = j.brollMedias || []; S.brollDossier = j.broll; S.dossiers = j.dossiers || [];
  } catch { return; }
  // remplissage automatique : une seule fois par séance (si Clara retire le média, on ne le remet pas)
  for (const s of wk().seances) {
    const id = "s-" + s.strava_id, jour = s.date.slice(0, 10), o = opts(); o.auto = o.auto || {};
    if (o.auto[id] || S.urls[id] || o.videos[id]) continue;
    if (wk().seances.find(x => x.date.slice(0, 10) === jour) !== s) continue;   // 2e séance du jour : même page que la 1re
    const ph = S.medias.find(m => m.date === jour && m.type === "photo" && m.lisible);
    const vd = S.medias.find(m => m.date === jour && m.type === "video");
    if (ph) await importerPhoto(id, ph.nom).catch(() => {});
    else if (vd) { o.videos[id] = { nom: vd.nom }; o.auto[id] = vd.nom; setOpts(o); }
  }
}
// les mêmes médias, pour l'onglet Reel recap ; une vidéo arrive en H.264 (les vidéos de l'iPhone ne se lisent pas toujours dans Chrome)
const rushsReel = () => ({ dossier: S.mediaDossier, medias: S.medias, vignette: urlVignette, actualiser: () => actualiserMedias(true), lire: async m => {
  const r = await fetch(m.type === "photo" ? urlPhotoRushs(m.nom) : `/rushs-extrait?nom=${encodeURIComponent(m.nom)}&debut=0&duree=30&cle=${S.cle}`);
  if (!r.ok) throw new Error("fichier de rushs/ illisible"); const b = await r.blob(); return new File([b], m.nom.split("/").pop().replace(/\.[^.]+$/, m.type === "photo" ? "$&" : ".mp4"), { type: b.type });
} });
// nouvelles photos arrivées par iCloud : relit les dossiers (bouton « Actualiser », ou retour sur la fenêtre du Studio)
let actuEnCours = false;
async function actualiserMedias(avecMessage) {
  if (!S.videoOK || actuEnCours) return;
  actuEnCours = true;
  const avant = S.medias.length, sigAvant = S.medias.map(m => m.nom + m.date).join("|"), tous = S.mediaTous, autre = S.autreDossier;
  try {
    await chargerMedias();
    S.mediaTous = tous; S.autreDossier = autre;
    const n = S.medias.length - avant;
    if (avecMessage) setStatus(n > 0 ? `✅ ${n} nouveau(x) média(s) dans rushs/${S.mediaDossier}` : `Médias à jour (${S.medias.length} dans rushs/${S.mediaDossier || "—"}).`);
    if (avecMessage || S.medias.map(m => m.nom + m.date).join("|") !== sigAvant) render();   // pas de clignotement si rien n'a changé
  } finally { actuEnCours = false; }
}
window.addEventListener("focus", () => actualiserMedias(false));
// vignette vidéo : au survol, la vidéo tourne (en boucle, sans son) ; elle s'arrête quand la souris part
document.addEventListener("mouseover", e => {
  const b = e.target.closest && e.target.closest(".med[data-med-video]");
  if (!b || b.querySelector("video")) return;
  const v = document.createElement("video");
  v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.preload = "auto";
  v.src = urlVideo(b.dataset.medVideo);
  v.style.cssText = "position:absolute;inset:0";
  b.appendChild(v);
  b.addEventListener("mouseleave", () => { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); }, { once: true });
});
// médias de rushs/ réellement utilisés dans le carrousel de la semaine (photo encore en place ou vidéo choisie)
function mediasUtilises() {
  const o = opts(), garder = new Set(Object.values(o.videos).map(v => v && v.nom).filter(Boolean));
  for (const [id, nom] of Object.entries(o.auto || {})) if (S.urls[id] && nom !== "mac") garder.add(nom);
  for (const p of Object.values(LS.get("ts-reel:" + wk().du, {}).plans || {}).flat()) if (p.src) garder.add(p.src);   // et ceux du Reel recap
  return [...garder];
}
// après l'export complet : les médias non utilisés de rushs/Semaine N partent dans rushs/b-roll (rien n'est supprimé)
async function rangerNonUtilises() {
  if (!S.videoOK || !S.mediaDossier) return 0;
  const garder = mediasUtilises();
  if (!S.medias.some(m => !garder.includes(m.nom))) return 0;
  const j = await (await fetch("/rushs-ranger?semaine=" + numSem(), { method: "POST", headers: { "X-Cle": S.cle, "Content-Type": "application/json" }, body: JSON.stringify({ garder }) })).json();
  if (!j.ok) throw new Error(j.erreur);
  await chargerMedias();
  return j.deplaces;
}
// « Autre média » : n'importe quel dossier de rushs/ (b-roll, autres semaines, sous-dossiers…)
S.cacheDossiers = {}; S.autreDossier = null; S.dossiers = []; S.bilans = {};
// explique pourquoi un dossier paraît vide ou incomplet
function bilanHTML(d) {
  const b = S.bilans[d] || {}, msgs = [];
  if (b.erreur) msgs.push(`Lecture du dossier impossible (${escAttr(b.erreur)}).`);
  if (b.icloud) msgs.push(`${b.icloud} fichier(s) sont restés dans iCloud (☁︎, pas encore sur ce Mac) : leur aperçu peut être lent. Pour les avoir tout de suite, dans le Finder : clic droit sur le dossier → « Télécharger maintenant ».`);
  if (b.ignores) msgs.push(`Fichiers ignorés (format non pris en charge) : ${Object.entries(b.ignores).map(([x, n]) => `${n} ${escAttr(x)}`).join(", ")}. Exporte-les en JPEG ou MP4/MOV.`);
  if (b.sousDossiers) msgs.push(`${b.sousDossiers} sous-dossier(s) : choisis-les dans le menu.`);
  return msgs.length ? `<p class="warn">${msgs.join("<br>")}</p>` : "";
}
const nomDossier = d => d === "" ? "rushs/ (racine)" : "rushs/" + d;
async function chargerDossier(d) {
  if (S.cacheDossiers[d]) return;
  S.cacheDossiers[d] = "…";
  try {
    const r = await fetch("/rushs-dossier?dossier=" + encodeURIComponent(d), { headers: { "X-Cle": S.cle } });
    if (!r.ok) throw new Error(r.status === 403 ? "clé refusée : relance « Ouvrir le Studio.command »" : (await r.text()) || "erreur " + r.status);
    const j = await r.json(); S.cacheDossiers[d] = j.medias || []; S.bilans[d] = j.bilan || {};
  } catch (err) { S.cacheDossiers[d] = []; S.bilans[d] = { erreur: err.message }; }
  render();
}
function mediasHTML(p) {
  if (!S.videoOK || !p.photo) return "";
  const n = numSem(), o = opts(), choisi = (o.videos[p.id] || {}).nom || (S.urls[p.id] && o.auto && o.auto[p.id]);
  const tuileB = m => tuile(m, p, choisi);
  const jour = jourDe(p.id);
  // 1) la semaine : les médias du jour de la séance (ou toute la semaine pour la garde et le debrief)
  const semaine = !S.mediaDossier
    ? `<p class="note">Crée le dossier <b>rushs/Semaine ${n}</b> et mets-y tes photos (JPEG) et vidéos : chaque séance prendra celles du même jour.</p>`
    : jour
      ? (S.medias.some(m => m.date === jour) ? `<span class="note">Ce jour-là · rushs/${escAttr(S.mediaDossier)}</span><div class="meds">${S.medias.filter(m => m.date === jour).map(tuileB).join("")}</div>` : `<p class="note">Aucun média de ce jour-là dans rushs/${escAttr(S.mediaDossier)}.</p>`)
      : `<span class="note">rushs/${escAttr(S.mediaDossier)}</span><div class="meds">${S.medias.map(tuileB).join("")}</div>`;
  // 2) autre média : choix du dossier, puis ses photos et vidéos
  let autre = "";
  if (S.dossiers.length) {
    if (!S.mediaTous) autre = `<div class="row-btns"><button type="button" class="btn" data-med-tous>Autre média…</button>${p.photo ? `<label class="btn" for="photoIn">Depuis ma galerie…</label>` : ""}</div>`;
    else {
      const d = S.dossiers.includes(S.autreDossier) ? S.autreDossier : (S.brollDossier ?? S.mediaDossier ?? S.dossiers[0]);
      S.autreDossier = d;
      const liste = d === S.mediaDossier ? S.medias : S.cacheDossiers[d];
      if (!liste) chargerDossier(d);
      autre = `<label class="lab" for="medDossier">Autre média · dossier</label>
        ${p.photo ? `<label class="btn" for="photoIn">Depuis ma galerie (photos du Mac)…</label>` : ""}
        <select id="medDossier">${S.dossiers.map(x => `<option value="${escAttr(x)}" ${x === d ? "selected" : ""}>${escAttr(nomDossier(x))}</option>`).join("")}</select>
        ${!Array.isArray(liste) ? `<p class="note">Chargement…</p>` : liste.length ? `<div class="meds">${liste.map(tuileB).join("")}</div>` : `<p class="note">Aucune photo ni vidéo dans ce dossier.</p>`}
        ${Array.isArray(liste) ? bilanHTML(d) : ""}`;
    }
  }
  const toutes = [...S.medias, ...Object.values(S.cacheDossiers).filter(Array.isArray).flat()];
  return `<div class="field"><span class="lab">Médias <button type="button" class="btn mini" data-med-actu title="Relit les dossiers de rushs/ (nouvelles photos arrivées par iCloud)">↻ Actualiser</button></span>${semaine}${autre}
    ${toutes.some(m => !m.lisible) ? `<p class="note">Les photos HEIC ne s'affichent pas dans Chrome : exporte-les en JPEG depuis Photos.</p>` : ""}
  </div>`;
}
function tuile(m, p, choisi) {
  return m.type === "photo"
    ? `<button type="button" class="med" data-med="${escAttr(m.nom)}" ${m.lisible ? "" : "disabled title=\"HEIC : exporte-la en JPEG\""} aria-pressed="${choisi === m.nom}">${m.lisible ? `<img src="${urlVignette(m.nom)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "<span>HEIC</span>"}</button>`
    : `<button type="button" class="med" data-med-video="${escAttr(m.nom)}" ${p.videoOK ? "" : "disabled title=\"Pas de vidéo sur cette mise en page\""} aria-pressed="${choisi === m.nom}" title="Survole pour voir la vidéo tourner"><img src="${urlVignette(m.nom)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"><i>▶</i></button>`;
}

/* ---------- bouton « Synchroniser Strava » ---------- */
// 1re fois : fenêtre pour coller l'identifiant + le secret de ton app Strava, puis « Connecter Strava ».
// Ensuite : un clic → la semaine affichée et celles qui manquent sont relues sur Strava, puis la page se recharge.
async function stravaSync() {
  try {
    setStatus("Strava : vérification…");
    const e = WEB.actif ? WEB.etat() : await (await fetch("/strava/etat", { headers: { "X-Cle": S.cle } })).json();
    if (!e.configure || !e.connecte) { setStatus(""); return fenetreStrava(e); }
    const L = aSynchroniser(), lues = [];
    for (const du of L) {
      setStatus(`Strava : lecture de S${window.STRAVA_FORMAT.numSemaine(du)}…${L.length > 1 ? ` (${lues.length + 1}/${L.length})` : ""}`);
      let j;
      if (WEB.actif) j = { ok: true, ...(await WEB.synchroniser(du)) };
      else j = await (await fetch("/strava/synchro?du=" + du, { method: "POST", headers: { "X-Cle": S.cle } })).json();
      if (!j.ok) throw new Error(j.erreur + (lues.length ? ` (déjà lues : ${lues.map(x => x.semaine).join(", ")})` : ""));
      lues.push(j);
    }
    sessionStorage.setItem("ts-msg", `✅ Strava à jour : ${lues.map(j => `${j.semaine} (${j.seances} séance(s), ${j.temps_total})`).join(" · ")}`);
    sessionStorage.setItem("ts-semaine", wk().du);
    location.reload();
  } catch (err) { setStatus("Strava : " + err.message); }
}
function fenetreStrava(e) {
  const div = document.createElement("div"); div.className = "cropper"; div.id = "fstrava";
  div.innerHTML = `<div class="crop-card strava-card">
    <div class="crop-head"><b>Relier le Studio à ton Strava</b></div>
    ${!e.configure ? `<ol class="note">
        <li>Va sur <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">strava.com/settings/api</a> et crée une application (gratuit).</li>
        ${WEB.actif
          ? `<li>Si tu as déjà ton app « Triathlon Studio » : ouvre-la et mets le <b>Domaine de rappel : ${escAttr(WEB.domaine)}</b> (le Studio du Mac continue de marcher).</li>
        <li>Copie le <b>Client ID</b> et le <b>Client Secret</b> ci-dessous. Ils restent dans ce téléphone (ce navigateur), Claude ne les lit pas.</li></ol>`
          : `<li>Nom : <i>Triathlon Studio</i> · Catégorie : <i>Visualizer</i> · Site web : <i>http://127.0.0.1</i> · <b>Domaine de rappel : 127.0.0.1</b>.</li>
        <li>Copie le <b>Client ID</b> et le <b>Client Secret</b> ci-dessous. Ils restent sur ton Mac (fichier strava.key), Claude ne les lit pas.</li></ol>`}
      <div class="field"><label class="lab" for="sId">Client ID</label><input id="sId" type="text" inputmode="numeric" autocomplete="off"></div>
      <div class="field"><label class="lab" for="sSecret">Client Secret</label><input id="sSecret" type="password" autocomplete="off"></div>
      <div class="row-btns crop-foot"><span class="xp-status" id="sMsg"></span><span style="flex:1"></span><button type="button" class="btn" data-strava-fermer>Annuler</button><button type="button" class="btn primary" data-strava-config>Enregistrer</button></div>`
    : `<p class="note">Dernière étape : Strava va te demander d'autoriser le Studio à <b>lire</b> tes activités (il ne peut rien publier ni modifier).</p>
      <div class="row-btns crop-foot"><span style="flex:1"></span><button type="button" class="btn" data-strava-fermer>Annuler</button><a class="btn primary" href="${WEB.actif ? escAttr(WEB.urlConnexion()) : `/strava/connexion?cle=${S.cle}`}">Connecter Strava</a></div>`}
  </div>`;
  document.body.appendChild(div);
}
async function stravaConfig() {
  const m = document.getElementById("sMsg");
  if (WEB.actif) {
    try { WEB.configurer(document.getElementById("sId").value, document.getElementById("sSecret").value); }
    catch (err) { m.textContent = err.message; return; }
    document.getElementById("fstrava").remove(); fenetreStrava({ configure: true, connecte: false }); return;
  }
  const r = await fetch("/strava/config", { method: "POST", headers: { "X-Cle": S.cle, "Content-Type": "application/json" }, body: JSON.stringify({ client_id: document.getElementById("sId").value, client_secret: document.getElementById("sSecret").value }) });
  const j = await r.json().catch(() => ({ ok: false, erreur: "réponse illisible" }));
  if (!j.ok) { m.textContent = j.erreur; return; }
  document.getElementById("fstrava").remove(); fenetreStrava({ configure: true, connecte: false });
}

/* ---------- rendu ---------- */
const art = p => `<div class="art">${p.bg}<div class="fg">${p.fg}</div></div>`;
const frame = (p, cls = "") => `<div class="frame c45 ${cls}" data-page="${p.id}">${art(p)}</div>`;
const pressed = b => `aria-pressed="${b}"`;
const seg = (attr, values, current, labels) => `<div class="seg">${values.map((v, i) => `<button type="button" ${attr}="${v}" ${pressed(current === v)}>${labels ? labels[i] : v}</button>`).join("")}</div>`;
const elements = p => [...p.fg.matchAll(/data-el="([^"]+)" data-label="([^"]+)"/g)].map(m => ({ key: m[1], label: m[2] }));
const escAttr = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

function fit() { document.querySelectorAll(".frame").forEach(f => { f.firstElementChild.style.transform = `scale(${f.clientWidth / 1080})`; }); }
new ResizeObserver(fit).observe(document.body);
/* téléphone : quand l'aperçu (Reel, page du carrousel, sticker) sort de l'écran par le haut, il reste épinglé en petit.
   .ep garde sa hauteur (la page ne saute pas), .ep-in passe en position fixe. Le clavier de l'iPhone est pris en compte (visualViewport). */
function epingler() {
  const ep = document.querySelector("#main .ep"); if (!ep) return;
  const vv = window.visualViewport, h = vv ? vv.height : innerHeight, haut = vv ? Math.max(0, vv.offsetTop) : 0, petit = innerWidth < 1000, mini = ep.classList.contains("mini");
  const taille = Math.round(Math.max(120, Math.min(250, h * .32))), oui = petit && ep.getBoundingClientRect().bottom < haut + taille + 20;
  ep.style.setProperty("--ep-h", taille + "px"); ep.style.setProperty("--ep-y", haut + "px");
  if (oui !== mini) { ep.style.height = oui ? ep.offsetHeight + "px" : ""; ep.classList.toggle("mini", oui); }
  if (oui || mini) fit();
}
addEventListener("scroll", epingler, { passive: true }); addEventListener("resize", epingler);
if (window.visualViewport) for (const n of ["resize", "scroll"]) visualViewport.addEventListener(n, epingler);
new MutationObserver(epingler).observe(document.querySelector("#main"), { childList: true });
// un champ touché ne doit pas rester caché derrière l'aperçu épinglé
document.addEventListener("focusin", e => { if (!e.target.matches("#main textarea, #main input, #main select")) return; setTimeout(() => {
  const m = document.querySelector("#main .ep.mini .ep-in"); if (!m || m.contains(e.target) || document.activeElement !== e.target) return;
  const d = e.target.getBoundingClientRect().top - m.getBoundingClientRect().bottom - 34; if (d < 0) scrollBy(0, d); }, 380); });

// blocs de texte dont Clara peut changer la largeur (poignée à droite) ; largeur gardée avec la position : { dx, dy, w }
const TEXTES_LARGEUR = ["ressenti", "texte", "sousTitre", "question"];
const largeurOK = k => TEXTES_LARGEUR.includes(k) || k.startsWith("txt-");   // + textes libres
function largeur(e, o) {
  const c = e.firstElementChild; if (!c) return;
  if (o && o.w) { c.style.width = o.w + "px"; c.style.right = "auto"; }
  else if (c.dataset.wInit !== undefined) { c.style.width = c.dataset.wInit; c.style.right = c.dataset.rInit; }
  if (c.dataset.wInit === undefined && !(o && o.w)) { c.dataset.wInit = c.style.width; c.dataset.rInit = c.style.right; }
}
function finish() {
  const all = positions();
  document.querySelectorAll(".frame").forEach(f => {
    const pos = all[f.dataset.page] || {};
    f.querySelectorAll("[data-el]").forEach(e => {
      const o = pos[e.dataset.el];
      e.style.translate = o ? `${o.dx || 0}px ${o.dy || 0}px` : "";
      largeur(e, o);
      const sel = f.classList.contains("big") && e.dataset.el === S.el;
      e.classList.toggle("sel", sel);
      // poignée pour élargir / rétrécir un bloc de texte (élément sélectionné seulement)
      const c = e.firstElementChild;
      if (c) c.querySelectorAll(":scope > .poignee").forEach(x => x.remove());
      if (sel && c && largeurOK(e.dataset.el)) { const h = document.createElement("span"); h.className = "poignee"; h.title = "Glisse pour élargir ou rétrécir le texte"; c.appendChild(h); }
    });
  });
  // fluidité : les miniatures (frise) n'affichent jamais de vidéo, seulement une image fixe
  document.querySelectorAll(".frame.mini video.photo").forEach(vd => {
    const v = (S.vignettes[vd.dataset.nom] || [])[0], img = document.createElement("img");
    img.className = "photo"; img.alt = ""; img.setAttribute("style", vd.getAttribute("style"));
    if (v) img.src = v; else img.style.background = "#3d4a52";
    vd.replaceWith(img);
  });
  // fluidité : la vidéo de la page en grand est gardée en vie d'un affichage à l'autre (pas de rechargement)
  const vd = document.querySelector(".frame.big video.photo");
  if (vd) {
    if (S.bigVideo && S.bigVideo.getAttribute("src") === vd.getAttribute("src")) {
      S.bigVideo.setAttribute("style", vd.getAttribute("style"));
      for (const k of ["deb", "fin", "l", "t", "w", "ar"]) if (vd.dataset[k] !== undefined) S.bigVideo.dataset[k] = vd.dataset[k];
      vd.replaceWith(S.bigVideo);
      if (S.bigVideo.paused) S.bigVideo.play().catch(() => {});
    } else {
      S.bigVideo = vd; vd.muted = true;
      vd.addEventListener("loadedmetadata", () => { vd.currentTime = +vd.dataset.deb || 0; vd.play().catch(() => {}); }, { once: true });
      vd.addEventListener("timeupdate", () => { const deb = +vd.dataset.deb || 0, fin = +vd.dataset.fin || deb + 5; if (vd.currentTime >= fin || vd.currentTime < deb - 0.3) vd.currentTime = deb; });
      vd.addEventListener("ended", () => { vd.currentTime = +vd.dataset.deb || 0; vd.play().catch(() => {}); });
    }
  } else S.bigVideo = null;
  initTimeline();
  fit();
}

/* ---------- timeline vidéo (façon app de montage) ---------- */
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}${s % 1 >= .05 ? "," + Math.round((s % 1) * 10) : ""}`;
S.durees = {}; S.vignettes = {};
function timelineHTML(v) {
  const dur = S.durees[v.nom];
  if (!dur) { infosVideo(v.nom); return `<div class="tl attente">Chargement de la vidéo…</div>`; }
  const deb = Math.min(v.debut ?? 0, Math.max(0, dur - 1)), duree = Math.min(v.duree ?? 5, 60, dur - deb);
  return `<div class="tl" id="tl" data-dur="${dur}" data-deb="${deb}" data-duree="${duree}">
    <div class="tl-strip">${(S.vignettes[v.nom] || []).map(u => `<img src="${u}" alt="">`).join("")}</div>
    <div class="tl-sel" style="left:${deb / dur * 100}%;width:${duree / dur * 100}%"><i class="h l" data-h="l"></i><i class="h r" data-h="r"></i></div>
  </div>
  <div class="tl-info" id="tlInfo">Début ${fmt(deb)} · durée ${fmt(duree)} · vidéo de ${fmt(dur)}</div>`;
}
// durée + 10 vignettes de la vidéo (calculées dans ton navigateur, rien n'est envoyé)
const enChargement = new Set();
async function infosVideo(nom) {
  if (enChargement.has(nom)) return; enChargement.add(nom);
  let vd;
  if (S.tel[nom]) {
    try { vd = await window.VIDEO_TEL.ouvrir(urlVideo(nom)); }
    catch (e) { enChargement.delete(nom); setStatus("Vidéo : " + e.message); return; }
  } else {
    vd = document.createElement("video"); vd.muted = true; vd.preload = "auto"; vd.src = urlVideo(nom);
    await new Promise(r => vd.addEventListener("loadedmetadata", r, { once: true }));
  }
  S.durees[nom] = vd.duration || 1; S.ar["v:" + nom] = (vd.videoWidth / vd.videoHeight) || 16 / 9; render();
  const c = document.createElement("canvas"), h = 60, w = Math.round(h * (vd.videoWidth / vd.videoHeight || 1.6)); c.width = w; c.height = h;
  const out = [];
  for (let i = 0; i < 10; i++) {
    vd.currentTime = (i + .5) * vd.duration / 10;
    await new Promise(r => vd.addEventListener("seeked", r, { once: true }));
    c.getContext("2d").drawImage(vd, 0, 0, w, h); out.push(c.toDataURL("image/jpeg", .7));
  }
  S.vignettes[nom] = out; vd.removeAttribute("src"); vd.load(); vd.remove(); render();
}
function initTimeline() {
  const tl = document.getElementById("tl"); if (!tl) return;
  const sel = tl.querySelector(".tl-sel"), dur = +tl.dataset.dur;
  // toucher la bande en dehors de la fenêtre jaune : la fenêtre vient s'y centrer (utile au doigt, sur une longue vidéo)
  tl.addEventListener("click", e => {
    if (e.target.closest(".tl-sel") || S.tlGlisse > Date.now() - 300) return;
    const r = tl.getBoundingClientRect(), duree = +tl.dataset.duree, o = opts(), v = o.videos[S.page]; if (!v) return;
    v.debut = Math.round(Math.min(Math.max(0, (e.clientX - r.left) / r.width * dur - duree / 2), dur - duree) * 10) / 10; v.duree = duree;
    setOpts(o); render(); if (S.bigVideo) S.bigVideo.currentTime = v.debut;
  });
  sel.addEventListener("pointerdown", e => {
    e.preventDefault(); sel.setPointerCapture(e.pointerId);
    const mode = e.target.dataset.h || "move", W = tl.clientWidth, x0 = e.clientX;
    let deb = +tl.dataset.deb, duree = +tl.dataset.duree;
    const deb0 = deb, duree0 = duree, vd = document.querySelector(".frame.big video.photo");
    const move = ev => {
      const dt = (ev.clientX - x0) / W * dur;
      if (mode === "move") deb = Math.min(Math.max(0, deb0 + dt), dur - duree0);
      if (mode === "l") { deb = Math.min(Math.max(0, deb0 + dt, deb0 + duree0 - 60), deb0 + duree0 - 1); duree = deb0 + duree0 - deb; }
      if (mode === "r") duree = Math.min(Math.max(1, duree0 + dt), 60, dur - deb0);
      deb = Math.round(deb * 10) / 10; duree = Math.round(duree * 10) / 10;
      sel.style.left = deb / dur * 100 + "%"; sel.style.width = duree / dur * 100 + "%";
      document.getElementById("tlInfo").textContent = `Début ${fmt(deb)} · durée ${fmt(duree)} · vidéo de ${fmt(dur)}`;
      if (vd) { vd.dataset.deb = deb; vd.dataset.fin = deb + duree; vd.currentTime = mode === "r" ? deb + duree - .1 : deb; }
    };
    const up = () => {
      sel.removeEventListener("pointermove", move); sel.removeEventListener("pointerup", up); S.tlGlisse = Date.now();
      const o = opts(), v = o.videos[S.page]; if (v) { v.debut = deb; v.duree = duree; setOpts(o); }
      render();
    };
    sel.addEventListener("pointermove", move); sel.addEventListener("pointerup", up);
  });
}

// applique un cadrage à l'image de fond de la page en grand, sans rien reconstruire (fluide)
function appliquerCadrage(media, c, ar) { media.setAttribute("style", window.PAGES.styleCadrage({ crop: c, ar })); Object.assign(media.dataset, { l: c.l, t: c.t, w: c.w, ar }); }
// molette au-dessus de la page en grand : zoom autour du centre du cadre
let zoomTimer = null;
document.addEventListener("wheel", e => {
  const f = e.target.closest && e.target.closest(".frame.big"); if (!f || S.tab !== "carrousel") return;
  const media = f.querySelector(".art > img.photo, .art > video.photo"), o = opts(), ar = arDe(o, S.page); if (!media || !ar) return;
  e.preventDefault();
  const c = cropDe(o, S.page, ar), h = hDe(c.w, ar), cx = c.l + c.w / 2, cy = c.t + h / 2;
  const w = c.w * (1 + e.deltaY * 0.0015), n = cropClamp({ w, l: cx - w / 2, t: cy - hDe(w, ar) / 2 }, ar);
  o.cadrage[S.page] = n; setOpts(o); appliquerCadrage(media, n, ar);
  clearTimeout(zoomTimer); zoomTimer = setTimeout(() => { document.querySelectorAll(`.frame.mini[data-page="${S.page}"]`).forEach(m => { const p = pages().find(x => x.id === S.page); if (p) { m.innerHTML = art(p); finish(); } }); }, 400);
}, { passive: false });

/* ---------- outil « Recadrer » : l'image entière + le cadre 4:5 du carrousel ---------- */
function ouvrirRecadrage() {
  const o = opts(), id = S.page, v = videoDe(o, id), ar = arDe(o, id);
  if (!ar || (!v && !S.urls[id])) return;
  S.crop = { id, ar, c: cropDe(o, id, ar) };
  const mx = Math.min(innerWidth * 0.86, 1100), my = innerHeight * 0.72;
  const W = Math.min(mx, my * ar), H = W / ar;
  const md = v ? `<video id="cmedia" src="${urlVideo(v.nom)}" muted playsinline></video>` : `<img id="cmedia" src="${S.urls[id]}" alt="">`;
  const div = document.createElement("div"); div.className = "cropper"; div.id = "cropper";
  div.innerHTML = `<div class="crop-card">
      <div class="crop-head"><b>Recadrer ${v ? "la vidéo" : "la photo"}</b><span class="note">Glisse le cadre · coin pour agrandir/réduire · molette pour zoomer. L'assombri ne sera pas dans le carrousel.</span></div>
      <div class="crop-stage" id="cstage" style="width:${W}px;height:${H}px">${md}<div class="crop-box" id="cbox"><i class="g1"></i><i class="g2"></i><i class="g3"></i><i class="g4"></i><span class="cr-h" data-coin="1"></span></div></div>
      <div class="row-btns crop-foot"><button type="button" class="btn" data-crop="centre">Recentrer</button><span style="flex:1"></span>
        <button type="button" class="btn" data-crop="annuler">Annuler</button><button type="button" class="btn primary" data-crop="ok">Valider le cadrage</button></div></div>`;
  document.body.appendChild(div);
  const vd = div.querySelector("video"); if (vd) vd.addEventListener("loadedmetadata", () => { vd.currentTime = v.debut ?? 0; }, { once: true });
  dessinerBoite();
  const stage = div.querySelector("#cstage"), box = div.querySelector("#cbox");
  box.addEventListener("pointerdown", e => {
    e.preventDefault(); box.setPointerCapture(e.pointerId);
    const coin = !!e.target.dataset.coin, x0 = e.clientX, y0 = e.clientY, c0 = { ...S.crop.c }, sw = stage.clientWidth, sh = stage.clientHeight;
    const move = ev => {
      const dx = (ev.clientX - x0) / sw, dy = (ev.clientY - y0) / sh;
      S.crop.c = coin ? cropClamp({ l: c0.l, t: c0.t, w: c0.w + Math.max(dx, dy / (S.crop.ar * 1.25)) }, S.crop.ar)
                      : cropClamp({ w: c0.w, l: c0.l + dx, t: c0.t + dy }, S.crop.ar);
      dessinerBoite();
    };
    const up = () => { box.removeEventListener("pointermove", move); box.removeEventListener("pointerup", up); };
    box.addEventListener("pointermove", move); box.addEventListener("pointerup", up);
  });
  stage.addEventListener("wheel", e => {
    e.preventDefault();
    const c = S.crop.c, ar = S.crop.ar, cx = c.l + c.w / 2, cy = c.t + hDe(c.w, ar) / 2, w = c.w * (1 + e.deltaY * 0.0015);
    S.crop.c = cropClamp({ w, l: cx - w / 2, t: cy - hDe(w, ar) / 2 }, ar); dessinerBoite();
  }, { passive: false });
}
function dessinerBoite() {
  const b = document.getElementById("cbox"); if (!b || !S.crop) return;
  const c = S.crop.c, h = hDe(c.w, S.crop.ar);
  Object.assign(b.style, { left: c.l * 100 + "%", top: c.t * 100 + "%", width: c.w * 100 + "%", height: h * 100 + "%" });
}
function fermerRecadrage(valider) {
  if (valider && S.crop) { const o = opts(); o.cadrage[S.crop.id] = S.crop.c; setOpts(o); }
  const d = document.getElementById("cropper"); if (d) { const vd = d.querySelector("video"); if (vd) { vd.removeAttribute("src"); vd.load(); } d.remove(); }
  S.crop = null; if (valider) render();
}

// met à jour seulement les images des pages (garde le curseur dans les champs)
function refreshFrames() {
  const P = pages();
  document.querySelectorAll(".frame").forEach(f => { const p = P.find(x => x.id === f.dataset.page); if (p) f.innerHTML = art(p); });
  finish();
}
function setStatus(msg) { S.xpMsg = msg; const e = $("#xpst"); if (e) e.textContent = msg; if (S.tab === "stickers" && WEB.actif) majBarreStk(); if (S.tab === "reel") window.REEL.message(msg); }

function render() {
  sessionStorage.setItem("ts-onglet", S.tab);
  document.body.classList.toggle("t-pos", S.pos);
  $("#tabs").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.tab === S.tab));
  document.body.dataset.onglet = S.tab;
  $("#titre").textContent = { carrousel: "Mon carrousel", reel: "Reel recap", fabrique: "Fabrique à Reel", stickers: "Mes stickers", calendrier: "Mon calendrier", dashboard: "Mes stats" }[S.tab] || "Triathlon Studio";
  { const j = Math.max(0, Math.round((Date.parse(dateCourse()) - Date.parse(window.STRAVA_FORMAT.isoLocal(new Date()))) / 864e5)); document.querySelectorAll("[data-jx]").forEach(e => { e.textContent = "J-" + j; }); }
  $("#bar").hidden = $("#friseSec").hidden = S.tab !== "carrousel";
  if (S.tab !== "reel") window.REEL.quitter();
  if (S.tab === "reel") return window.REEL.afficher($("#main"), { W: wk(), semaines: D.semaines, i: S.w, msg: S.xpMsg, synchro: S.videoOK || WEB.actif ? stravaSync : null, rushs: S.videoOK ? rushsReel() : null }), void (S.xpMsg = "");
  if (S.tab !== "fabrique") window.FABRIQUE.quitter();
  if (S.tab === "fabrique") return window.FABRIQUE.afficher($("#main"));
  if (S.tab === "calendrier") return window.CALENDRIER.afficher($("#main"), { course: dateCourse(), aller: (t, du) => { S.tab = t; S.xpMsg = ""; const i = D.semaines.findIndex(w => w.du === du); render(); scrollTo(0, 0);
    if (i >= 0 && i !== S.w) { S.w = i; S.page = null; S.el = null; S.mediaTous = S.mediaBroll = false; loadPhotos().then(chargerMedias).then(render); } } });
  if (S.tab === "dashboard") return window.INSTA.afficher($("#main"));
  if (S.tab === "stickers") return renderStickers();
  const W = wk(), P = pages(), o = opts();
  if (!P.find(p => p.id === S.page)) { S.page = P[0].id; S.el = null; }

  $("#info").textContent = `${W.semaine_prepa} · ${window.PAGES.datesTxt(W)} · ${W.seances.length} séance(s) · données du ${new Date(D.genere_le).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" })}`;

  $("#bar").innerHTML = `
    <div class="grp"><span class="lab">Semaine</span><div class="seg">${D.semaines.map((s, i) =>
      `<button type="button" data-week="${i}" ${pressed(i === S.w)}>${s.semaine_prepa}${s.semaine_complete === false ? " · en cours" : ""}</button>`).join("")}</div></div>
    <div class="grp"><span class="lab">Garde</span>${seg("data-garde", ["A", "B"], o.garde === "B" ? "B" : "A")}</div>
    <div class="grp"><span class="lab">Bilan</span>${seg("data-bilan", ["A", "B"], o.bilan === "B" ? "B" : "A")}</div>
    <div class="grp"><span class="lab">Strava</span><button type="button" class="btn" data-strava-sync ${S.videoOK || WEB.actif ? "" : "disabled title=\"Ouvre le Studio avec « Ouvrir le Studio.command »\""}>⟳ Synchroniser ${W.semaine_prepa}</button></div>
    <label class="chk"><input type="checkbox" id="posesion" ${S.pos ? "checked" : ""}> Titres arrondis (police maison)</label>
    <div class="grp"><span class="lab">Export PNG</span>
      <button type="button" class="btn primary" data-xp="page">Exporter cette page</button>
      <button type="button" class="btn" data-xp="tout">Exporter tout le carrousel</button>
      ${S.videoOK && S.mediaDossier ? `<button type="button" class="btn" data-ranger title="Déplace les photos et vidéos non utilisées de rushs/${escAttr(S.mediaDossier)} vers rushs/${escAttr(S.brollDossier || "b-roll")}">Ranger les non-utilisés → b-roll</button>` : ""}
      ${WEB.actif ? `<span class="xp-status">→ ensuite « Enregistrer dans Photos »</span>${S.partage && S.partage.length ? `<button type="button" class="btn primary" data-partager>Enregistrer dans Photos (${S.partage.length})</button>` : ""}`
        : location.protocol === "http:"
        ? `<label class="chk"><input type="checkbox" id="versPhotos" ${S.versPhotos ? "checked" : ""}> Aussi dans Photos (album « Triathlon Studio », iCloud)</label>`
        : `<span class="xp-status">→ Téléchargements (ouvre le Studio avec « Ouvrir le Studio.command » pour aller dans exports/ et Photos)</span>`}
      <span class="xp-status" id="xpst">${escAttr(S.xpMsg)}</span></div>`;

  $("#frise").innerHTML = P.map((p, i) => `<button type="button" class="fr-item" data-go="${p.id}" aria-current="${p.id === S.page}">
      <span class="fr-n">${i + 1}/${P.length}</span>${frame(p, "mini")}<span class="fr-cap">${p.short}</span></button>`).join("");

  const i = P.findIndex(p => p.id === S.page), p = P[i], pos = positions()[p.id] || {};
  const t = o.txt[p.id] || {}, manuel = t.ressenti !== undefined && t.ressenti !== null;
  const seance = p.kind === "seance", hasPhoto = !!S.urls[p.id], cad = o.cadrage[p.id] || {};

  $("#main").innerHTML = `<div class="ed">
    <div class="ep"><div class="ep-in">
      <div class="ed-nav"><button type="button" class="btn" data-nav="-1" ${i === 0 ? "disabled" : ""}>← Précédente</button>
        <b>${i + 1}/${P.length} · ${p.cap}</b>
        <button type="button" class="btn" data-nav="1" ${i === P.length - 1 ? "disabled" : ""}>Suivante →</button></div>
      ${frame(p, "big")}
      <p class="note">Glisse un élément pour le déplacer. Glisse la photo (à côté des éléments) pour la recadrer. « Réinitialiser » remet un élément à sa place commune.</p>
    </div></div>
    <aside class="ed-side">
      ${p.layouts ? `<div class="grp"><span class="lab">Mise en page</span>${seg("data-layout", p.layouts, p.layout)}</div>` : ""}
      ${p.photo ? `
      <div class="field"><span class="lab">Photo</span>
        <div class="row-btns"><label class="btn" for="photoIn">${hasPhoto ? "Changer la photo" : "Choisir une photo"}</label>
          <input type="file" id="photoIn" accept="image/*" hidden>
          ${hasPhoto ? `<button type="button" class="btn" data-photo-del>Retirer la photo</button>` : ""}</div>
        ${hasPhoto ? "" : `<p class="note">La photo reste dans ton navigateur : elle n'est envoyée nulle part.</p>`}
      </div>` : ""}
      ${p.videoOK && WEB.actif ? (() => { const v = videoDe(o, p.id); return `
      <div class="field"><span class="lab">Vidéo de fond</span>
        <div class="row-btns"><label class="btn" for="videoIn">${v ? "Changer la vidéo" : "Choisir une vidéo"}</label>
          <input type="file" id="videoIn" accept="video/*" hidden>
          ${v ? `<button type="button" class="btn" data-video-del>Retirer la vidéo</button>` : ""}</div>
        ${v ? timelineHTML(v) + `<p class="note">Touche la bande à l'endroit voulu ou glisse la fenêtre jaune pour choisir le moment ; ses bords règlent la durée (1 à 60 s). À l'export, cette page devient une vidéo, sans le son.</p>`
          : `<p class="note">La vidéo reste dans ton téléphone. L'iPhone peut mettre un moment à la préparer après ton choix.</p>`}
      </div>`; })() : ""}
      ${mediasHTML(p)}
      <div class="field"><span class="lab">Textes libres sur cette page</span>
        ${((o.textes || {})[p.id] || []).map((x, k) => `<div class="txl">
          <label class="lab" for="txl-${k}">Texte ${k + 1}</label>
          <textarea id="txl-${k}" data-txl="${x.id}" rows="3" placeholder="Tes mots…">${escAttr(x.texte || "")}</textarea>
          <div class="grp"><span class="lab">Police</span>${seg(`data-txl-police="${x.id}" data-v`, ["main", "serif", "titre"], x.police || "main", ["Manuscrite", "Serif", "Titre"])}</div>
          <div class="grp"><span class="lab">Taille</span>${seg(`data-txl-taille="${x.id}" data-v`, ["S", "M", "L"], x.taille || "M", ["Petit", "Moyen", "Grand"])}</div>
          <div class="grp"><span class="lab">Couleur</span>${seg(`data-txl-couleur="${x.id}" data-v`, ["jaune", "blanc", "rouge", "bleu"], x.couleur || "blanc", ["Jaune", "Blanc", "Rouge", "Bleu"])}</div>
          <div class="row-btns"><label><input type="checkbox" data-txl-ombre="${x.id}" ${x.ombre ? "checked" : ""}> Ombre (lisible sur photo)</label>
            <button type="button" class="btn" data-txl-suppr="${x.id}">Supprimer</button></div>
        </div>`).join("")}
        <button type="button" class="btn" data-txl-ajout>＋ Ajouter un texte</button>
        <p class="note">Glisse le texte sur la page pour le placer ; sélectionne-le pour l'élargir avec la poignée.</p>
      </div>
      <div class="field"><span class="lab">Stickers sur cette page</span>
        ${p.ajouts.map(sid => { const d = tous().find(x => x.id === sid); return `<div class="row-btns"><span>${escAttr(d.nom || d.type)}</span><button type="button" class="btn" data-stk-remove="${sid}">Retirer</button></div>`; }).join("")}
        <button type="button" class="btn ${S.picker ? "" : "primary"}" data-picker>${S.picker ? "Fermer le choix" : "＋ Ajouter un sticker"}</button>
        ${S.picker ? `<p class="note">Clique sur un sticker pour le poser sur la page. Sélectionne-le puis appuie sur « Suppr » pour l'enlever.</p>
        <ul class="lib pick">${tous().map(d => `<li><button type="button" class="pick-btn" data-stk-pick="${d.id}" title="${escAttr(d.nom)}"><div class="mini">${miniArt(d)}</div><span>${escAttr(d.nom || d.type)}</span></button></li>`).join("")}</ul>` : ""}
      </div>
      ${p.videoOK && !WEB.actif ? (S.videoOK ? (() => { const v = o.videos[p.id] || {}; return `
      <div class="field"><span class="lab">Vidéo de fond (rushs/) → export MP4</span>
        ${S.rushs.length ? "" : `<p class="warn">Aucune vidéo trouvée dans rushs/ (formats .mp4, .mov, .m4v, sous-dossiers compris). Ajoute une vidéo puis recharge la page.</p>`}
        <select id="vidNom"><option value="">Pas de vidéo (photo)</option>${S.rushs.map(n => `<option value="${escAttr(n)}" ${v.nom === n ? "selected" : ""}>${escAttr(n)}</option>`).join("")}</select>
        ${v.nom ? timelineHTML(v) + `<p class="note">Glisse la fenêtre jaune pour choisir le moment, et ses poignées pour la durée (1 à 60 s). À l'export, cette page devient un MP4 4:5 (environ 1 min de fabrication).</p>` : ""}
      </div>`; })() : `<p class="warn">Vidéo de fond indisponible : ferme la fenêtre Terminal du Studio, puis relance « Ouvrir le Studio.command » (la clé secrète de cette page n'est pas reconnue).</p>`) : ""}
      ${(hasPhoto || videoDe(o, p.id)) ? `
      <div class="field"><span class="lab">Cadrage ${videoDe(o, p.id) ? "de la vidéo" : "de la photo"}</span>
        <div class="row-btns"><button type="button" class="btn primary" data-crop-open ${arDe(o, p.id) ? "" : "disabled"}>✂︎ Recadrer</button>
          <button type="button" class="btn" data-cadrage-reset>Recentrer</button></div>
        <p class="note">« Recadrer » montre l'image entière avec le cadre du carrousel. Sur la page : glisse l'image pour la déplacer, molette pour zoomer.</p>
      </div>` : ""}
      ${seance && p.titres ? p.titres.map(x => `<div class="grp"><span class="lab">Sticker ${x.n}</span><div class="seg">${["opaque", "transparent"].map((v, i) => `<button type="button" data-sticker-sid="${escAttr(x.id)}" data-fond="${v}" ${pressed(x.fond === v)}>${["Avec fond", "Sans fond"][i]}</button>`).join("")}</div></div>`).join("")
        : seance && p.sticker ? `<div class="grp"><span class="lab">Sticker</span>${seg("data-sticker", ["opaque", "transparent"], p.sticker, ["Opaque", "Transparent"])}</div>` : ""}
      ${seance && p.records.length ? `<label class="chk"><input type="checkbox" id="prOn" ${p.prOn ? "checked" : ""}> Sticker « Nouveau record » (${p.records.map(r => escAttr(r.distance + " · " + r.temps)).join(", ")})</label>` : ""}
      ${p.id === "garde" ? `
      <div class="field">
        <label class="lab" for="sousTitre">Sous-titre / question de la semaine</label>
        <textarea id="sousTitre" rows="2" placeholder="ex. Comment reprendre quand on est malade ?">${escAttr(t.sousTitre || "")}</textarea>
        <p class="note">Elle est aussi rappelée sur la dernière page (Debrief), pour fermer l'histoire.</p>
      </div>
      <div class="field">
        <label class="lab" for="nbSeances">Nombre de séances affiché (pieds de page, bilan)</label>
        <input id="nbSeances" type="number" min="0" max="30" value="${escAttr(t.nbSeances ?? "")}" placeholder="${wk().seances.length} (Strava)">
        <p class="note">Laisse vide pour reprendre le nombre de Strava.</p>
      </div>` : ""}
      ${p.id === "debrief" ? `
      <div class="field">
        <label class="lab" for="debrief">Ton debrief de la semaine</label>
        <textarea id="debrief" rows="7" placeholder="Tes ressentis de la semaine, avec tes mots…">${escAttr(t.texte || "")}</textarea>
        <p class="note">Retour à la ligne = nouvelle ligne sur la page. Laissé vide : rien n'est exporté.</p>
      </div>` : ""}
      ${seance ? `
      ${(p.titres || [{ id: p.id, titre: p.titre, strava: p.titreStrava, manuel: t.titre !== undefined && t.titre !== null }]).map((x, k, l) => `
      <div class="field">
        <label class="lab" for="titre-${k}">${l.length > 1 ? `Titre de la séance ${k + 1} (sticker ${k + 1})` : "Titre de la séance"} ${x.manuel ? "<span class=\"tag\">écrit à la main</span>" : (x.strava ? "<span class=\"tag\">depuis Strava</span>" : "")}</label>
        <input id="titre-${k}" data-titre-sid="${escAttr(x.id)}" type="text" value="${escAttr(x.titre)}" placeholder="Le titre de ta séance">
        ${x.manuel ? `<button type="button" class="btn" data-strava-titre="${escAttr(x.id)}">Revenir au titre Strava</button>` : ""}
      </div>`).join("")}
      <div class="field">
        <label class="lab" for="ressenti">Ressenti ${manuel ? "<span class=\"tag\">écrit à la main</span>" : (p.ressentiStrava ? "<span class=\"tag\">depuis Strava</span>" : "")}</label>
        <textarea id="ressenti" rows="4" placeholder="Tes mots, comme tu les dirais…">${escAttr(p.ressenti)}</textarea>
        <div class="grp"><span class="lab">Couleur du texte</span>${seg("data-coul-txt", ["auto", "jaune", "blanc", "rouge"], (opts().couleurTxt || {})[p.id] || "auto", ["Auto", "Jaune", "Blanc", "Rouge"])}</div>
        ${manuel ? `<button type="button" class="btn" data-strava-txt>Revenir au texte Strava</button>` : ""}
      </div>
      <div class="field">
        <label class="lab" for="note">Jauge de ressenti (10 = top) ${p.noteManuelle ? "<span class=\"tag\">choisie dans le Studio</span>" : (p.noteSource === "curseur" ? "<span class=\"tag\">curseur Strava</span>" : p.noteSource === "texte" ? "<span class=\"tag\">« x/10 » dans ta description</span>" : "")}</label>
        <select id="note"><option value="">${p.effortStrava !== null ? `Depuis Strava (${p.effortStrava}/10)` : "Depuis Strava (rien de renseigné)"}</option>${Array.from({ length: 11 }, (_, n) => `<option value="${n}" ${p.noteManuelle && p.note === n ? "selected" : ""}>${n}/10</option>`).join("")}<option value="off" ${p.note === "off" ? "selected" : ""}>Masquer la jauge</option></select>
      </div>` : ""}
      ${p.kind === "bilan" ? `<div class="field">
        <label class="lab" for="ressenti">Ton ressenti sur la semaine</label>
        <textarea id="ressenti" rows="4" placeholder="Tes mots, comme tu les dirais… (vide = rien sur l'image)">${escAttr(t.ressenti || "")}</textarea>
        <div class="grp"><span class="lab">Couleur du texte</span>${seg("data-coul-txt", ["auto", "jaune", "blanc", "rouge"], (opts().couleurTxt || {})[p.id] || "auto", ["Auto", "Jaune", "Blanc", "Rouge"])}</div>
        <p class="note">Glisse le texte sur la page pour le placer, et élargis-le avec la poignée.</p>
      </div>` : ""}
      ${p.kind === "repos" ? `<div class="grp"><span class="lab">Couleur du fond</span>${seg("data-fond-repos", ["beurre", "cerise", "bleu"], p.fondRepos, ["Beurre", "Cerise", "Bleu"])}</div>
      <p class="note">A : ta photo en plein fond (sans photo : fond de couleur). B : fond de couleur + ta photo en vignette.</p>
      <div class="field">
        <label class="lab" for="ressenti">Tes mots sur ce jour de repos</label>
        <textarea id="ressenti" rows="4" placeholder="Tes mots, comme tu les dirais… (vide = rien sur l'image)">${escAttr(p.ressenti)}</textarea>
        <div class="grp"><span class="lab">Couleur du texte</span>${seg("data-coul-txt", ["auto", "jaune", "blanc", "rouge"], (opts().couleurTxt || {})[p.id] || "auto", ["Auto", "Jaune", "Blanc", "Rouge"])}</div>
      </div>` : ""}
      <div><h3>Éléments de la page</h3></div>
      <ul>${elements(p).map(e => `<li aria-current="${e.key === S.el}">
        <button type="button" class="name" data-pick="${e.key}">${e.label}${pos[e.key] ? `<span class="moved">déplacé</span>` : ""}</button>
        <button type="button" class="btn" data-reset="${e.key}" ${pos[e.key] ? "" : "disabled"}>Réinitialiser</button></li>`).join("")}</ul>
      <button type="button" class="btn" data-reset-page ${Object.keys(pos).length ? "" : "disabled"}>Réinitialiser toute la page</button>
    </aside></div>`;
  bindDrag(p.id);
  finish();
}

/* ---------- onglet Stickers ---------- */
function ctxApercu(x = 64, y = 520) {
  const W = D.semaines[D.semaines.length - 1], toutes = D.semaines.flatMap(w => w.seances);
  return { x, y, seance: toutes[toutes.length - 1], W, dateCourse: dateCourse(), ref: new Date().toISOString().slice(0, 10), polyFallback: [...toutes].reverse().find(s => s.polyline) };
}
const apercuArt = def => `<div class="art"><div class="photo" style="background:${window.PAGES.TYPE_BG}"></div><div class="fg">${window.PAGES.stickerHTML(def, ctxApercu())}</div></div>`;
const miniArt = def => `<div class="art" style="transform:scale(.22)"><div class="photo" style="background:${window.PAGES.TYPE_BG}"></div><div class="fg">${window.PAGES.stickerHTML(def, ctxApercu(40, 40))}</div></div>`;
const recordsStrava = () => D.semaines.flatMap(w => w.seances.flatMap(s => (s.records || []).map(r => ({ ...r, titre: s.titre, date: s.date.slice(0, 10) }))));

function renderStickers() {
  const e = S.edit, L = lib(), recs = recordsStrava();
  const champ = (f, label, ph = "") => `<div class="field"><label class="lab" for="f-${f}">${label}</label><input id="f-${f}" data-f="${f}" type="text" value="${escAttr(e[f])}" placeholder="${ph}"></div>`;
  let specifique = "";
  if (e.type === "record") specifique = `${champ("label", "Intitulé", "Nouveau record")}${champ("distance", "Distance", "ex. 5 km")}${champ("temps", "Temps", "ex. 24:50")}
    <div class="field"><span class="lab">Depuis Strava</span>${recs.length ? `<div class="row-btns">${recs.map((r, i) => `<button type="button" class="btn" data-fill="${i}">${escAttr(r.distance + " · " + r.temps)} (${r.date})</button>`).join("")}</div>` : `<p class="note">Aucun record Strava battu ces dernières semaines : écris-le à la main si besoin.</p>`}</div>`;
  if (e.type === "pastille") specifique = champ("texte", "Texte de la pastille", "ex. Sortie longue");
  if (e.type === "lettres") specifique = champ("texte", "Mot ou chiffres à découper", "ex. LONG RUN");
  if (e.type === "bulle") specifique = champ("texte", "Texte de la bulle", "ex. run club");
  if (e.type === "gel") specifique = champ("texte", "Petit mot sur le gel", "ex. caféine");
  if (e.type === "medaille") specifique = champ("texte", "Texte de la médaille", "70.3");
  if (e.type === "chrono") specifique = champ("texte", "Écran du chrono", "ex. 06:00 ou 4:57");
  if (e.type === "bidon") specifique = champ("texte", "Étiquette du bidon", "H2O");
  if (e.type === "chaussure") specifique = `<div class="grp"><span class="lab">Modèle</span>${seg("data-smod", ["kiprun", "brooks", "mizuno"], e.modele || "kiprun", ["Kiprun Tempo", "Brooks Adrenaline", "Mizuno Wave Daichi"])}</div>`;
  if (e.type === "dossard") specifique = `<div class="grp"><span class="lab">Grand numéro</span>${seg("data-scont", ["semaine", "jx", "texte"], e.contenu || "semaine", ["N° de semaine", "J-xx", "Mon texte"])}</div>${e.contenu === "texte" ? champ("texte", "Texte du dossard", "ex. 70.3") : ""}`;
  if (["billet", "progression", "trio"].includes(e.type)) specifique = `<p class="note">Calculé avec la date de la course (${escAttr(dateCourse())}) et la semaine de prépa du jour.</p>`;
  if (e.type === "trace") specifique = `<p class="note">Sur une page de séance : son tracé. En story : le dernier tracé GPS de tes données.</p>`;
  if (e.type === "etiquette") specifique = `${champ("texte", "Texte", "ex. 1re sortie longue")}<div class="grp"><span class="lab">Écriture</span>${seg("data-spol", ["condense", "manuscrit"], e.police, ["Titre condensé", "Manuscrit"])}</div>`;
  if (e.type === "jx") specifique = `${champ("texte", "Texte sous le compte à rebours", "avant Rapperswil")}
    <div class="field"><label class="lab" for="dateCourse">Date de la course</label><input id="dateCourse" type="date" value="${escAttr(dateCourse())}">
    ${dateCourse() ? `<p class="note">Le J-xx est calculé au dimanche de chaque semaine du carrousel.</p>` : `<p class="warn">Indique la date officielle de l'IRONMAN 70.3 Rapperswil (à vérifier sur le site officiel).</p>`}</div>`;
  if (e.type === "donnees") specifique = `<div class="field"><span class="lab">Données à afficher</span><div class="chks">${CHAMPS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-champ="${k}" ${e.champs.includes(k) ? "checked" : ""}> ${l}</label>`).join("")}</div>
    <p class="note">Sur une page de séance : les chiffres de la séance. Sur la garde ou le bilan : les totaux de la semaine.</p></div>`;

  const editeur = `<div class="panel">
      <h3>${e.id ? "Modifier le sticker" : "Nouveau sticker"}</h3>
      <div class="grp"><span class="lab">Type</span>${seg("data-stype", TYPES_STK, e.type, NOMS_STK)}</div>
      ${champ("nom", "Nom dans ta bibliothèque", "ex. PR 5 km décembre")}
      ${specifique}
      <div class="grp"><span class="lab">Couleur</span>${seg("data-scoul", ["cerise", "beurre", "bleu", "blanc"], e.couleur, ["Cerise", "Beurre", "Bleu", "Blanc"])}</div>
      <div class="grp"><span class="lab">Fond</span>${seg("data-sfond", ["plein", "sans"], e.fond, ["Avec fond", "Sans fond"])}</div>
      <div class="row-btns"><button type="button" class="btn primary" data-stk-save>${e.id ? "Enregistrer les changements" : "Ajouter à ma bibliothèque"}</button>
        ${e.id ? `<button type="button" class="btn" data-stk-new>Annuler</button>` : ""}</div>
      ${WEB.actif ? "" : `<span class="xp-status" id="xpst">${escAttr(S.xpMsg)}</span>`}
    </div>`;
  const apercu = `<div class="ep"><div class="ep-in"><span class="lab">Aperçu (sur une photo type)</span><div class="frame c45 mini" id="stkPrev" data-page="apercu">${apercuArt(e)}</div></div></div>`;
  const biblio = `<div class="panel"><h3>Ma bibliothèque (${L.length})</h3>
      ${L.length ? `<ul class="lib${WEB.actif ? " grid" : ""}">${L.map(d => `<li><div class="mini">${miniArt(d)}</div><b>${escAttr(d.nom || NOMS_STK[TYPES_STK.indexOf(d.type)])}</b>
        <div class="row-btns"><button type="button" class="btn" data-stk-edit="${d.id}">Modifier</button><button type="button" class="btn" data-stk-xp="${d.id}">${WEB.actif ? "Exporter" : "Exporter en PNG"}</button><button type="button" class="btn" data-stk-del="${d.id}">Supprimer</button></div></li>`).join("")}</ul>`
        : `<p class="note">Vide pour l'instant. ${WEB.actif ? "Crée un sticker (« Créer »), ou touche « Ajouter » sous un sticker de la collection." : "Crée un sticker à gauche, ou pioche dans la collection DA ci-dessous."}</p>`}
    </div>`;
  const collection = `<div class="panel coll"><h3>Collection DA · prête pour tes stories</h3>
      <p class="note">« Ajouter » le copie dans ta bibliothèque (tu pourras changer sa couleur ou son texte). ${WEB.actif ? "« Exporter » le prépare tout de suite, fond transparent ; tu peux en choisir plusieurs." : "« PNG » l'exporte tout de suite, fond transparent, dans exports/Stickers."}</p>
      <ul class="lib grid">${window.PAGES.PRESETS.map(d => `<li><div class="mini">${miniArt(d)}</div><b>${escAttr(d.nom)}</b>
        <div class="row-btns"><button type="button" class="btn" data-preset-add="${d.id}">Ajouter</button><button type="button" class="btn" data-preset-xp="${d.id}">${WEB.actif ? "Exporter" : "PNG"}</button></div></li>`).join("")}</ul>
    </div>`;
  if (WEB.actif) {   // téléphone : une vue à la fois + barre fixe en bas (stickers prêts à enregistrer)
    const vue = S.vueStk || "collection";
    $("#main").innerHTML = `<div class="stk-vues">${seg("data-vue-stk", ["collection", "biblio", "creer"], vue, ["Collection", `Mes stickers (${L.length})`, e.id ? "Modifier" : "Créer"])}</div>
      ${vue === "creer" ? `<div class="stk-ed">${apercu}${editeur}</div>` : vue === "biblio" ? biblio : collection}
      <div class="stk-barre" id="stkBarre"></div>`;
    majBarreStk();
  } else $("#main").innerHTML = `<div class="stk-ed">${editeur}${apercu}${biblio}</div>${collection}`;
  fit();
}
// téléphone : barre du bas = message + bouton « Enregistrer / Partager » des stickers préparés
S.stkPrets = [];
function majBarreStk() {
  const b = $("#stkBarre"); if (!b) return;
  const n = S.stkPrets.length; b.hidden = !n && !S.xpMsg;
  b.innerHTML = `<span class="xp-status">${escAttr(S.xpMsg)}</span>${n ? `<div class="row-btns"><button type="button" class="btn primary" data-stk-partager>Enregistrer / Partager (${n})</button><button type="button" class="btn" data-stk-vider>Vider</button></div>` : ""}`;
}
function refreshApercu() { const f = $("#stkPrev"); if (f) { f.innerHTML = apercuArt(S.edit); fit(); } }
const slugNom = s => (String(s || "sticker").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "sticker");
async function exporterSticker(id) {
  const d = lib().find(x => x.id === id) || window.PAGES.PRESETS.find(x => x.id === id); if (!d) return;
  try {
    setStatus("Export du sticker…");
    const html = `<div class="art"><div class="fg"><div class="el" data-el="stk">${window.PAGES.stickerHTML(d, ctxApercu(60, 60))}</div></div></div>`;
    const blob = await window.EXPORT.pagePNG(html, {}, S.pos, { crop: true });
    if (WEB.actif) {   // iPhone : gardé ici, puis menu Partager (Photos, Copier, Instagram…)
      const nom = `sticker_${slugNom(d.nom || d.type)}.png`;
      S.stkPrets = [...S.stkPrets.filter(f => f.name !== nom), new File([blob], nom, { type: "image/png" })];
      setStatus(`✅ « ${d.nom || "Sticker"} » est prêt`); return;
    }
    const ou = await window.EXPORT.enregistrer(blob, `sticker_${slugNom(d.nom || d.type)}.png`, S.versPhotos, "Stickers");
    setStatus(ou === "photos" ? "✅ Sticker dans exports/Stickers et dans Photos" : ou === "exports" ? "✅ Sticker dans exports/Stickers" : "✅ Sticker dans Téléchargements");
  } catch (err) { setStatus("Erreur d'export : " + err.message); console.error(err); }
}

/* ---------- déplacement à la souris ---------- */
function bindDrag(pageId) {
  const f = document.querySelector(".frame.big");
  f.addEventListener("pointerdown", e => {
    const target = e.target.closest("[data-el]");
    if (!target) { dragPhoto(e, f, pageId); return; }
    if (e.target.classList.contains("poignee")) { e.preventDefault(); e.stopPropagation(); redimensionner(e, f, pageId, target); return; }
    e.preventDefault();
    const key = target.dataset.el, scale = f.clientWidth / 1080, start = { x: e.clientX, y: e.clientY };
    const all = positions(), cur = (all[pageId] && all[pageId][key]) || { dx: 0, dy: 0 };
    let dx = cur.dx, dy = cur.dy;
    S.el = key; f.querySelectorAll("[data-el]").forEach(x => x.classList.toggle("sel", x === target));
    f.classList.add("dragging"); f.setPointerCapture(e.pointerId);
    const move = ev => { dx = Math.round(cur.dx + (ev.clientX - start.x) / scale); dy = Math.round(cur.dy + (ev.clientY - start.y) / scale); target.style.translate = `${dx}px ${dy}px`; };
    const up = () => {
      f.removeEventListener("pointermove", move); f.removeEventListener("pointerup", up); f.removeEventListener("pointercancel", up);
      f.classList.remove("dragging");
      const a = positions(); a[pageId] = a[pageId] || {};
      const w = (a[pageId][key] || {}).w;
      if (dx || dy || w) a[pageId][key] = { dx, dy, ...(w ? { w } : {}) }; else delete a[pageId][key];
      setPositions(a); render();
    };
    f.addEventListener("pointermove", move); f.addEventListener("pointerup", up); f.addEventListener("pointercancel", up);
  });
}

// poignée : élargit ou rétrécit le bloc de texte (le bord gauche reste en place)
function redimensionner(e, f, pageId, target) {
  const c = target.firstElementChild, scale = f.clientWidth / 1080, x0 = e.clientX, w0 = c.getBoundingClientRect().width / scale;
  let w = w0;
  f.classList.add("dragging"); f.setPointerCapture(e.pointerId);
  const move = ev => { w = Math.round(Math.min(1080, Math.max(160, w0 + (ev.clientX - x0) / scale))); c.style.width = w + "px"; c.style.right = "auto"; };
  const up = () => {
    f.removeEventListener("pointermove", move); f.removeEventListener("pointerup", up); f.removeEventListener("pointercancel", up);
    f.classList.remove("dragging");
    const a = positions(); a[pageId] = a[pageId] || {};
    a[pageId][target.dataset.el] = { ...(a[pageId][target.dataset.el] || { dx: 0, dy: 0 }), w };
    setPositions(a); render();
  };
  f.addEventListener("pointermove", move); f.addEventListener("pointerup", up); f.addEventListener("pointercancel", up);
}

// clic-glisser sur la photo de fond (hors éléments) : déplace le cadrage de la photo
// l'image suit la souris : déplacer vers la droite montre ce qui était à gauche (comme dans une app photo)
function dragPhoto(e, f, pageId) {
  const media = f.querySelector(".art > img.photo, .art > video.photo"), o = opts(), ar = arDe(o, pageId);
  if (!media || !ar) return;
  e.preventDefault();
  const c0 = cropDe(o, pageId, ar), h0 = hDe(c0.w, ar), x0 = e.clientX, y0 = e.clientY;
  let c = c0;
  f.classList.add("dragging"); f.setPointerCapture(e.pointerId);
  const move = ev => {
    const dx = (ev.clientX - x0) / f.clientWidth, dy = (ev.clientY - y0) / f.clientHeight;
    c = cropClamp({ w: c0.w, l: c0.l - dx * c0.w, t: c0.t - dy * h0 }, ar);
    appliquerCadrage(media, c, ar);
  };
  const up = () => {
    f.removeEventListener("pointermove", move); f.removeEventListener("pointerup", up); f.removeEventListener("pointercancel", up);
    f.classList.remove("dragging");
    const o2 = opts(); o2.cadrage[pageId] = c; setOpts(o2);
    document.querySelectorAll(`.frame.mini[data-page="${pageId}"]`).forEach(m => { const p = pages().find(x => x.id === pageId); if (p) m.innerHTML = art(p); });
    finish();
  };
  f.addEventListener("pointermove", move); f.addEventListener("pointerup", up); f.addEventListener("pointercancel", up);
}

/* ---------- iPhone : menu Partager → « Enregistrer les images » (dans Photos) ---------- */
async function partager(liste = "partage") {
  const fichiers = S[liste] || [], quoi = liste === "partage" ? "page(s)" : "sticker(s)", e = liste === "partage" ? "e" : ""; if (!fichiers.length) return;
  try {
    if (navigator.canShare && navigator.canShare({ files: fichiers })) {
      await navigator.share({ files: fichiers });
      setStatus(`✅ ${fichiers.length} ${quoi} envoyé${e}(s) au menu Partager`);
    } else {   // navigateur sans menu Partager (ordinateur) : téléchargement
      for (const f of fichiers) { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
      setStatus(`✅ ${fichiers.length} ${quoi} téléchargé${e}(s)`);
    }
    S[liste] = []; render();
  } catch (err) { if (err && err.name !== "AbortError") setStatus("Partage impossible : " + err.message); }
}

/* ---------- export PNG ---------- */
async function exporter(quoi) {
  try {
    const W = wk(), P = pages(), all = positions();
    const liste = quoi === "page" ? [P.findIndex(p => p.id === S.page)] : P.map((_, i) => i);
    let n = 0, ou = "exports";
    const o = opts(), dossier = "Semaine " + W.semaine_prepa.replace(/^S/, ""), rates = [];
    if (WEB.actif) S.partage = [];   // iPhone : images gardées ici, puis « Enregistrer dans Photos » (menu Partager)
    const originaux = {}; for (const id of Object.keys(S.urls)) originaux[S.urls[id]] = S.orig[id] || S.urls[id];   // export = photos en pleine résolution
    const delai = (promesse, min) => Promise.race([promesse, new Promise((_, ko) => setTimeout(() => ko(new Error(`pas de réponse après ${min} min`)), min * 60000))]);
    for (const i of liste) {
     try {
      const p = P[i], base = `${W.semaine_prepa}_${String(i + 1).padStart(2, "0")}_${window.PAGES.slug(p)}`;
      const v = o.videos[p.id];
      if (WEB.actif && p.videoOK && videoDe(o, p.id)) {   // iPhone : le MP4 est fabriqué dans le téléphone (video-mp4.js)
        const msg = pc => setStatus(`Export ${n + 1}/${liste.length} : vidéo ${pc} % — garde le Studio affiché.`); msg(0);
        if (S.bigVideo) S.bigVideo.pause();
        const calque = await delai(window.EXPORT.pagePNG(art(p), all[p.id] || {}, S.pos, { originaux, k: 1 }), 3), ar = S.ar["v:" + v.nom];
        const mp4 = await window.VIDEO_TEL.fabriquer(calque, { url: S.tel[v.nom], debut: v.debut, duree: v.duree, crop: ar ? cropDe(o, p.id, ar) : null }, msg);
        S.partage.push(new File([mp4], base + ".mp4", { type: "video/mp4" })); ou = "partage"; n++; continue;
      }
      if (p.videoOK && S.videoOK && v && v.nom && S.rushs.includes(v.nom)) {
        setStatus(`Export ${n + 1}/${liste.length} : fabrication de la vidéo (peut prendre une minute)…`);
        const calque = await window.EXPORT.pagePNG(art(p), all[p.id] || {}, S.pos, { originaux });   // calque transparent, sans la vidéo
        const ar = S.ar["v:" + v.nom];
        const vv = { ...v, ar, crop: ar ? cropDe(o, p.id, ar) : null };
        try {   // méthode rapide (Chrome fabrique le MP4) ; si elle échoue : Remotion, comme avant
          ou = await delai(window.EXPORT.enregistrerVideoWeb(calque, base + ".mp4", dossier, vv, S.cle, S.versPhotos, m => setStatus(`Export ${n + 1}/${liste.length} : vidéo — ${m} Garde cet onglet affiché.`)), 6);
        } catch (err) {
          console.warn("Méthode rapide impossible, Remotion à la place :", err);
          setStatus(`Export ${n + 1}/${liste.length} : fabrication de la vidéo avec Remotion (méthode lente)…`);
          ou = await delai(window.EXPORT.enregistrerVideo(calque, base + ".mp4", dossier, vv, S.cle, S.versPhotos), 10);
        }
      } else {
        setStatus(`Export ${n + 1}/${liste.length}…`);
        const blob = await delai(window.EXPORT.pagePNG(art(p), all[p.id] || {}, S.pos, { originaux }), 3);
        if (WEB.actif) { S.partage.push(new File([blob], base + ".png", { type: "image/png" })); ou = "partage"; n++; continue; }
        ou = await delai(window.EXPORT.enregistrer(blob, base + ".png", S.versPhotos, dossier), 3);
      }
      n++;
     } catch (err) { console.error("Page " + (i + 1), err); rates.push(`page ${i + 1} (${err && err.message || err})`); }   // une page ratée n'arrête pas les suivantes
    }
    // carrousel complet exporté → les médias non utilisés de la semaine partent dans rushs/b-roll
    let range = "";
    if (quoi === "tout" && ou !== "telechargements" && ou !== "partage" && !rates.length) {
      try { const k = await rangerNonUtilises(); if (k) range = ` · ${k} média(s) non utilisé(s) rangé(s) dans rushs/${S.brollDossier || "b-roll"}`; }
      catch (err) { range = " · rangement b-roll impossible : " + err.message; }
    }
    render();
    const dos = "exports/Semaine " + W.semaine_prepa.replace(/^S/, "");
    setStatus((ou === "partage" ? `✅ ${n} page(s) prête(s) : appuie sur « Enregistrer dans Photos »`
      : ou === "photos" ? `✅ ${n} image(s) dans ${dos} · import dans l'album Photos « Triathlon Studio » en cours (en arrière-plan)`
      : ou === "exports" ? `✅ ${n} image(s) enregistrée(s) dans ${dos}${S.versPhotos ? " (Photos : import refusé, voir la fenêtre Terminal)" : ""}`
      : `✅ ${n} image(s) dans Téléchargements`) + range + (rates.length ? ` · ⚠️ non exportée(s) : ${rates.join(", ")}` : ""));
  } catch (e) {
    setStatus(e && e.name === "AbortError" ? "Export annulé." : "Erreur d'export : " + (e && e.message));
    console.error(e);
  }
}

/* ---------- clics et saisies ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  const P = pages(), d = t.dataset, o = opts();
  /* onglets et onglet Stickers */
  if (d.tab) { S.tab = d.tab; S.xpMsg = ""; render(); return; }
  if (d.stype) { S.edit = { ...nouveau(d.stype), id: S.edit.id, nom: S.edit.nom, fond: S.edit.fond }; render(); return; }
  if (d.scoul) { S.edit.couleur = d.scoul; render(); return; }
  if (d.sfond) { S.edit.fond = d.sfond; render(); return; }
  if (d.spol) { S.edit.police = d.spol; render(); return; }
  if (d.scont) { S.edit.contenu = d.scont; render(); return; }
  if (d.smod) { S.edit.modele = d.smod; render(); return; }
  if (d.vueStk) { S.vueStk = d.vueStk; S.xpMsg = ""; render(); scrollTo(0, 0); return; }
  if ("stkPartager" in d) { partager("stkPrets"); return; }
  if ("stkVider" in d) { S.stkPrets = []; setStatus(""); return; }
  if (d.presetXp) { exporterSticker(d.presetXp); return; }
  if (d.presetAdd) { const p = window.PAGES.PRESETS.find(x => x.id === d.presetAdd); if (p) { const L = lib(); L.push({ ...nouveau(p.type), ...JSON.parse(JSON.stringify(p)), id: "k" + Date.now().toString(36) }); setLib(L); S.xpMsg = `✅ « ${p.nom} » ajouté à ta bibliothèque`; } render(); return; }
  if (d.fill) { const r = recordsStrava()[+d.fill]; if (r) { S.edit.distance = r.distance; S.edit.temps = r.temps; } render(); return; }
  if ("stkNew" in d) { S.edit = nouveau(); S.vueStk = "biblio"; render(); return; }
  if (d.stkEdit) { const x = lib().find(s => s.id === d.stkEdit); if (x) S.edit = JSON.parse(JSON.stringify(x)); S.vueStk = "creer"; render(); if (WEB.actif) scrollTo(0, 0); return; }
  if (d.stkDel) { if (confirm("Supprimer ce sticker de ta bibliothèque ? (il disparaîtra aussi des pages où tu l'as ajouté)")) { setLib(lib().filter(s => s.id !== d.stkDel)); if (S.edit.id === d.stkDel) S.edit = nouveau(); } render(); return; }
  if (d.stkXp) { exporterSticker(d.stkXp); return; }
  if ("stkSave" in d) {
    const e = { ...S.edit }, L = lib();
    if (!e.nom) e.nom = e.type === "record" ? `Record ${e.distance}`.trim() : e.type === "etiquette" ? (e.texte || "Étiquette") : e.type === "jx" ? "J-xx Rapperswil" : "Données";
    if (e.id) { const i = L.findIndex(s => s.id === e.id); if (i >= 0) L[i] = e; else L.push(e); }
    else { e.id = "k" + Date.now().toString(36); L.push(e); }
    setLib(L); S.edit = nouveau(); S.xpMsg = `✅ « ${e.nom} » est dans ta bibliothèque`; S.vueStk = "biblio"; render(); if (WEB.actif) scrollTo(0, 0); return;
  }
  /* stickers sur une page du carrousel */
  if ("picker" in d) { S.picker = !S.picker; render(); return; }
  if (d.stkPick) { const sid = d.stkPick; o.ajouts = o.ajouts || {}; const a = o.ajouts[S.page] = o.ajouts[S.page] || []; if (!a.includes(sid)) a.push(sid); setOpts(o); S.el = "stk-" + sid; S.picker = false; render(); return; }
  if (d.stkRemove) { o.ajouts = o.ajouts || {}; o.ajouts[S.page] = (o.ajouts[S.page] || []).filter(x => x !== d.stkRemove); setOpts(o); const a = positions(); if (a[S.page]) delete a[S.page]["stk-" + d.stkRemove]; setPositions(a); render(); return; }
  if ("stravaSync" in d) { stravaSync(); return; }
  if ("partager" in d) { partager(); return; }
  if ("stravaConfig" in d) { stravaConfig(); return; }
  if ("stravaFermer" in d) { document.getElementById("fstrava").remove(); return; }
  if ("medActu" in d) { actualiserMedias(true); return; }
  if ("medTous" in d) { S.mediaTous = true; render(); return; }
  if ("ranger" in d) {
    const garder = mediasUtilises(), k = S.medias.filter(m => !garder.includes(m.nom)).length;
    if (!k) { setStatus(`Rien à ranger : tous les médias de rushs/${S.mediaDossier} sont utilisés.`); return; }
    if (!confirm(`${k} média(s) non utilisé(s) de rushs/${S.mediaDossier} vont être déplacés dans rushs/${S.brollDossier || "b-roll"}.\nRien n'est supprimé. Continuer ?`)) return;
    setStatus("Rangement…");
    rangerNonUtilises().then(n => { setStatus(`✅ ${n} média(s) rangé(s) dans rushs/${S.brollDossier || "b-roll"}`); render(); }).catch(err => setStatus("Rangement impossible : " + err.message));
    return;
  }
  // média choisi → « Autre média » se referme (évite de recharger toutes les vignettes)
  if (d.med) { const id = S.page; S.mediaTous = false; setStatus("Import de la photo…"); importerPhoto(id, d.med).then(() => { setStatus(""); render(); }).catch(err => setStatus("Photo non importée : " + err.message)); return; }
  if (d.medVideo) { S.mediaTous = false; o.videos[S.page] = { nom: d.medVideo }; delete o.cadrage[S.page]; o.auto = { ...(o.auto || {}), [S.page]: d.medVideo }; setOpts(o); render(); return; }
  if ("cropOpen" in d) { ouvrirRecadrage(); return; }
  if (d.crop) {
    if (d.crop === "centre" && S.crop) { S.crop.c = cropDefaut(S.crop.ar); dessinerBoite(); return; }
    fermerRecadrage(d.crop === "ok"); return;
  }
  if (d.week) { S.w = +d.week; S.page = null; S.el = null; S.mediaTous = S.mediaBroll = false; loadPhotos().then(chargerMedias).then(render); return; }
  if (d.xp) { exporter(d.xp); return; }
  if ("videoDel" in d) { retirerVideo(S.page).then(render); return; }
  if ("photoDel" in d) { window.PHOTOS.del(photoKey(S.page)).then(() => { oublierPhoto(S.page); render(); }); return; }
  if (d.garde) { o.garde = d.garde; setOpts(o); }
  else if (d.bilan) { o.bilan = d.bilan; setOpts(o); }
  else if (d.layout) { if (S.page === "garde" || S.page === "bilan") o[S.page] = d.layout; else o.seance[S.page] = d.layout; setOpts(o); }
  else if (d.sticker) { o.sticker[S.page] = d.sticker; setOpts(o); }
  else if ("txlAjout" in d) { o.textes = o.textes || {}; const l = o.textes[S.page] = o.textes[S.page] || []; const id = Date.now().toString(36); l.push({ id, texte: "", police: "main", taille: "M", couleur: "blanc" }); S.el = "txt-" + id; setOpts(o); }
  else if (d.txlSuppr) { o.textes[S.page] = (o.textes[S.page] || []).filter(x => x.id !== d.txlSuppr); const a = positions(); if (a[S.page]) { delete a[S.page]["txt-" + d.txlSuppr]; setPositions(a); } setOpts(o); }
  else if (d.txlPolice || d.txlTaille || d.txlCouleur) { const x = (o.textes[S.page] || []).find(t => t.id === (d.txlPolice || d.txlTaille || d.txlCouleur)); if (x) { if (d.txlPolice) x.police = d.v; if (d.txlTaille) x.taille = d.v; if (d.txlCouleur) x.couleur = d.v; } setOpts(o); }
  else if (d.fondRepos) { o.fondRepos = o.fondRepos || {}; o.fondRepos[S.page] = d.fondRepos; setOpts(o); }
  else if (d.stickerSid) { o.sticker[d.stickerSid] = d.fond; setOpts(o); }   // 2 séances sur la même page : fond réglé pour chaque sticker
  else if (d.coulTxt) { o.couleurTxt = o.couleurTxt || {}; if (d.coulTxt === "auto") delete o.couleurTxt[S.page]; else o.couleurTxt[S.page] = d.coulTxt; setOpts(o); }
  else if ("stravaTxt" in d) { if (o.txt[S.page]) delete o.txt[S.page].ressenti; setOpts(o); }
  else if ("stravaTitre" in d) { const sid = d.stravaTitre || S.page; if (o.txt[sid]) delete o.txt[sid].titre; setOpts(o); }
  else if ("cadrageReset" in d) { delete o.cadrage[S.page]; setOpts(o); }
  else if (d.go) { S.page = d.go; S.el = null; S.mediaTous = S.mediaBroll = false; }
  else if (d.nav) { const i = P.findIndex(p => p.id === S.page) + +d.nav; if (P[i]) { S.page = P[i].id; S.el = null; S.mediaTous = S.mediaBroll = false; } }
  else if (d.pick) { S.el = d.pick; }
  else if (d.reset) { const a = positions(); if (a[S.page]) delete a[S.page][d.reset]; setPositions(a); }
  else if ("resetPage" in d) { const a = positions(); delete a[S.page]; setPositions(a); S.el = null; }
  else return;
  render();
});
// touche Suppr / effacement : retire le sticker sélectionné de la page (pas pendant la saisie d'un texte)
document.addEventListener("keydown", e => {
  if ((e.key !== "Delete" && e.key !== "Backspace") || S.tab !== "carrousel" || !S.el || !S.el.startsWith("stk-")) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
  e.preventDefault();
  const sid = S.el.slice(4), o = opts();
  o.ajouts = o.ajouts || {}; o.ajouts[S.page] = (o.ajouts[S.page] || []).filter(x => x !== sid); setOpts(o);
  const a = positions(); if (a[S.page]) delete a[S.page][S.el]; setPositions(a);
  S.el = null; render();
});
document.addEventListener("input", e => {
  if (e.target.dataset.f) { S.edit[e.target.dataset.f] = e.target.value; refreshApercu(); return; }
  const id = e.target.id, o = opts();
  if (e.target.dataset.txl) { const x = ((o.textes || {})[S.page] || []).find(t => t.id === e.target.dataset.txl); if (x) { x.texte = e.target.value; setOpts(o); refreshFrames(); } return; }
  if (e.target.dataset.titreSid) { const sid = e.target.dataset.titreSid; o.txt[sid] = o.txt[sid] || {}; o.txt[sid].titre = e.target.value; setOpts(o); refreshFrames(); return; }   // un titre par séance (2 séances sur la même page)
  if (id === "nbSeances") { const o = opts(); o.txt.garde = o.txt.garde || {}; if (e.target.value === "") delete o.txt.garde.nbSeances; else o.txt.garde.nbSeances = e.target.value; setOpts(o); refreshFrames(); return; }
  if (id === "ressenti" || id === "titre" || id === "sousTitre") { o.txt[S.page] = o.txt[S.page] || {}; o.txt[S.page][id] = e.target.value; }
  else if (id === "debrief") { o.txt.debrief = o.txt.debrief || {}; o.txt.debrief.texte = e.target.value; }
  else return;
  setOpts(o); refreshFrames();
});
document.addEventListener("change", e => {
  if (e.target.dataset.txlOmbre) { const o = opts(), x = ((o.textes || {})[S.page] || []).find(t => t.id === e.target.dataset.txlOmbre); if (x) { x.ombre = e.target.checked; setOpts(o); render(); } return; }
  const id = e.target.id;
  if (e.target.dataset.champ) { const k = e.target.dataset.champ, c = S.edit.champs = S.edit.champs || []; if (e.target.checked && !c.includes(k)) c.push(k); if (!e.target.checked) S.edit.champs = c.filter(x => x !== k); S.edit.champs.sort((a, b) => CHAMPS.findIndex(x => x[0] === a) - CHAMPS.findIndex(x => x[0] === b)); refreshApercu(); return; }
  if (id === "medDossier") { S.autreDossier = e.target.value; render(); return; }
  if (id === "dateCourse") { LS.set("ts-date-course", e.target.value); render(); return; }
  if (id === "vidNom" || id === "vidDebut" || id === "vidDuree") {
    const o = opts(), v = o.videos[S.page] = o.videos[S.page] || {};
    if (id === "vidNom") { if (e.target.value) v.nom = e.target.value; else delete o.videos[S.page]; }
    if (id === "vidDebut") v.debut = Math.max(0, +e.target.value || 0);
    if (id === "vidDuree") v.duree = Math.min(60, Math.max(1, +e.target.value || 5));
    setOpts(o); render(); return;
  }
  if (id === "posesion") { S.pos = e.target.checked; LS.set("ts-posesion", S.pos); render(); }
  else if (id === "versPhotos") { S.versPhotos = e.target.checked; LS.set("ts-vers-photos", S.versPhotos); }
  else if (id === "note") { const o = opts(); o.txt[S.page] = o.txt[S.page] || {}; o.txt[S.page].note = e.target.value === "" ? null : e.target.value === "off" ? "off" : +e.target.value; setOpts(o); render(); }
  else if (id === "prOn") { const o = opts(); o.pr[S.page] = e.target.checked; setOpts(o); render(); }
  else if (id === "videoIn") {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const page = S.page; e.target.value = "";
    poserVideo(page, f).catch(err => setStatus("Vidéo non ajoutée : " + err.message));
  }
  else if (id === "photoIn") {
    S.mediaTous = false;
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const id = S.page; e.target.value = "";   // même fichier choisi deux fois → quand même pris en compte
    window.PHOTOS.put(photoKey(id), f).then(() => poserPhoto(id, f)).then(() => WEB.actif ? retirerVideo(id) : null).then(() => {
      const o = opts(); delete o.videos[id]; delete o.cadrage[id]; o.auto = { ...(o.auto || {}), [id]: "mac" }; setOpts(o);   // photo prise sur le Mac
      render();
    }).catch(err => setStatus("Photo non enregistrée : " + err.message));
  }
});

(async () => {
  // vidéos de rushs/ : seulement si le serveur reconnaît la clé de ce Studio
  if (S.cle && location.protocol === "http:") {
    try {
      const etat = await (await fetch("/etat?cle=" + S.cle)).json();
      if (etat.video) { S.videoOK = true; S.rushs = (await (await fetch("/rushs-liste", { headers: { "X-Cle": S.cle } })).json()).videos || []; }
    } catch { /* Studio ouvert sans la clé : pas de vidéo */ }
  }
  await loadPhotos();
  render();
  await chargerMedias();
  render();
  if (document.fonts) document.fonts.ready.then(fit);
})();
})();
