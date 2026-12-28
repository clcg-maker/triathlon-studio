// À quoi sert ce fichier : l'onglet Reel du Studio (vertical 9:16), pensé pour l'iPhone, identique sur le Mac.
// - Clara ajoute ses photos/vidéos (rangées par jour d'après leur date de prise de vue) et une musique ;
// - reel-rythme.js trouve les temps de la musique, reel-trame.js pose la trame fixe dessus ;
// - ici : l'écran, l'aperçu avec la musique, le dessin des textes et la fabrication du MP4 (video-mp4.js).
// Tout reste dans le navigateur (IndexedDB + localStorage) : aucune photo, vidéo ou musique n'est envoyée.
(() => {
"use strict";
const enBande = p => p.cadre ? p.cadre === "bande" : p.ar > 1.05;   // paysage → bande sur fond noir ; portrait → plein écran
const L = 1080, H = 1920, IPS = 30, ROUGE = "#C8412F", BEURRE = "#F3E3A0";
const T = window.TRAME, V = window.VIDEO_TEL;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const GROUPES = [["intro", "Ouverture"], ["pause", "Respiration (1 plan calme)"], ...T.JOURS.map((j, i) => ["j" + i, j[0].toUpperCase() + j.slice(1)]), ["chute", "Chute (1 ou 2 images)"]];
const E = { W: null, r: null, main: null, msg: "", choix: null, occupe: false, pret: null, lecture: null, son: null, sonCle: "", tapes: [], cible: "auto" };

/* ---------- mémoire (une fiche par semaine) ---------- */
const cle = () => "ts-reel:" + E.W.du, cleF = id => "reel:" + E.W.du + ":" + id;
const vide = () => ({ plans: {}, textes: { jours: {} }, rythme: null, depart: 0, decalage: 0, intro: "rapide" });
function lire() { let r = null; try { r = JSON.parse(localStorage.getItem(cle())); } catch { /* fiche illisible */ } return Object.assign(vide(), r || {}); }
function garder() { try { localStorage.setItem(cle(), JSON.stringify(E.r)); } catch { E.msg = "⚠️ Mémoire du navigateur pleine : vide un ancien Reel."; } }
const tousPlans = () => Object.values(E.r.plans).flat();
const trouver = id => { for (const [g, l] of Object.entries(E.r.plans)) { const i = l.findIndex(p => p.id === id); if (i >= 0) return { g, i, p: l[i] }; } return null; };
const montage = () => T.monter(E.W, E.r.plans, E.r.textes, E.r.intro);
const horloge = () => T.horloge(E.r.rythme || { bpm: 120 }, E.r.depart, E.r.decalage);

/* ---------- date de prise de vue (lue dans le fichier) ---------- */
async function dateDe(f) {
  try {
    if (/^image\//.test(f.type) || /\.jpe?g$/i.test(f.name)) {      // photo JPEG : EXIF « DateTimeOriginal »
      const b = new DataView(await f.slice(0, 262144).arrayBuffer()); let p = 2;
      while (b.getUint16(0) === 0xFFD8 && p + 10 < b.byteLength && b.getUint8(p) === 0xFF) {
        const n = b.getUint16(p + 2);
        if (b.getUint16(p) === 0xFFE1 && b.getUint32(p + 4) === 0x45786966) {
          const o = p + 10, le = b.getUint16(o) === 0x4949, u2 = q => b.getUint16(o + q, le), u4 = q => b.getUint32(o + q, le);
          const val = (ifd, tag) => { for (let i = 0, k = u2(ifd); i < k; i++) if (u2(ifd + 2 + i * 12) === tag) return u4(ifd + 10 + i * 12); return 0; };
          const ex = val(u4(4), 0x8769), d = ex && val(ex, 0x9003); if (!d) break;
          let s = ""; for (let i = 0; i < 10; i++) s += String.fromCharCode(b.getUint8(o + d + i));
          if (/^\d{4}:\d\d:\d\d$/.test(s)) return s.replace(/:/g, "-");
        }
        p += 2 + n;
      }
    } else {                                                          // vidéo MP4/MOV : date écrite dans « mvhd »
      let p = 0;
      for (let k = 0; k < 40 && p + 16 <= f.size; k++) {
        const b = new DataView(await f.slice(p, p + 16).arrayBuffer()); let n = b.getUint32(0); if (n === 1) n = Number(b.getBigUint64(8));
        if (b.getUint32(4) === 0x6D6F6F76) {
          const m = new DataView(await f.slice(p, p + 256).arrayBuffer());
          for (let q = 8; q < 200; q++) if (m.getUint32(q) === 0x6D766864) { const s = m.getUint8(q + 4) ? Number(m.getBigUint64(q + 8)) : m.getUint32(q + 8); if (s > 3e9) return isoLocal(new Date((s - 2082844800) * 1000)); }
          break;
        }
        if (n < 8) break; p += n;
      }
    }
  } catch { /* date illisible */ }
  return f.lastModified && Date.now() - f.lastModified > 600000 ? isoLocal(new Date(f.lastModified)) : null;
}
const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ---------- ajout de photos et vidéos ---------- */
const enBlob = (c, q = .88) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error("image impossible à préparer")), "image/jpeg", q));
function reduire(src, w, h, max) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height); return c; }
// image fixe d'une vidéo (sert aux plans éclair et aux vignettes)
async function affiche(p, vd, cl = cleF) { await V.lecteur(vd)(p.deb + .05); const c = reduire(vd, vd.videoWidth, vd.videoHeight, 1920); await window.PHOTOS.put(cl(p.id + ":img"), await enBlob(c)); p.vign = reduire(c, c.width, c.height, 150).toDataURL("image/jpeg", .6); images.delete(p.id); c.width = 0; }
// fichiers : ceux de la galerie, ou { m, g } = un média de rushs/ (Mac) à mettre dans le groupe g
async function ajouter(fichiers, cible) {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // demande au navigateur de ne pas effacer les plans
  if (E.occupe) return; E.occupe = true; arreter();
  const W = E.W, r = E.r, rates = [], K = cle(), cl = id => "reel:" + W.du + ":" + id; let n = 0, ranges = 0, sansDate = 0, mis = 0;
  // si Clara a changé de semaine entre-temps, le plan va quand même dans la bonne fiche
  const noter = (g, p) => { const z = E.W.du === W.du ? E.r : Object.assign(vide(), JSON.parse(localStorage.getItem(K) || "{}")); (z.plans[g] = z.plans[g] || []).push(p); if (cible === "rushs") (z.auto = z.auto || {})[g] = 1; localStorage.setItem(K, JSON.stringify(z)); mis++; };
  for (let f of fichiers) {
    if (E.W.du !== W.du) break;
    n++; const src = f.m || null, gm = f.g; message(`Préparation ${n}/${fichiers.length}…`);
    const id = Date.now().toString(36) + n, p = { id, deb: 0 };
    let vd = null, url = null;
    try {
      if (src) { p.src = src.nom; f = await E.rushs.lire(src); }
      const iso = cible === "auto" ? await dateDe(f) : null;
      if (/^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name)) {
        p.t = "v"; url = URL.createObjectURL(f); vd = await V.ouvrir(url);
        p.dur = +vd.duration.toFixed(2); p.ar = +(vd.videoWidth / vd.videoHeight).toFixed(4); p.deb = +Math.max(0, Math.min(p.dur * .25, p.dur - 4)).toFixed(1);
        await window.PHOTOS.put(cl(id), f); await affiche(p, vd, cl);
      } else {
        const b = await createImageBitmap(f); p.t = "p"; p.ar = +(b.width / b.height).toFixed(4);
        const c = reduire(b, b.width, b.height, 1920); b.close();
        await window.PHOTOS.put(cl(id + ":img"), await enBlob(c)); p.vign = reduire(c, c.width, c.height, 150).toDataURL("image/jpeg", .6); c.width = 0;
      }
      let g = src ? gm : cible;
      if (cible === "auto") { const j = iso ? Math.round((Date.parse(iso) - Date.parse(W.du)) / 864e5) : -1; g = j >= 0 && j < 7 ? "j" + j : "intro"; g === "intro" ? sansDate++ : ranges++; }
      noter(g, p);
    } catch (e) { console.error(e); if (src && cible === "rushs" && E.r === r) { (r.auto = r.auto || {})[gm] = 1; garder(); } rates.push(e.name === "QuotaExceededError" ? "plus de place dans le navigateur" : e.message || "fichier illisible"); }
    finally { if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); }
  }
  E.occupe = false; E.pret = null;
  E.msg = (cible === "rushs" ? `✅ ${mis} plan(s) proposé(s) d'après tes séances : garde, retire ou ajoute` : cible === "auto" ? `✅ ${ranges} plan(s) rangé(s) par jour${sansDate ? ` · ${sansDate} sans date de cette semaine, mis dans « Ouverture » : touche-les pour les déplacer` : ""}` : `✅ ${fichiers.length - rates.length} plan(s) ajouté(s)`) + (rates.length ? ` · ⚠️ ${rates.length} refusé(s) : ${rates[0]}` : "");
  if (E.main.querySelector(".rl")) { rendre(); proposer(); }   // (pas si Clara est partie sur un autre onglet)
}
/* ---------- médias de rushs/Semaine N, comme dans le carrousel (Studio du Mac seulement) ---------- */
const jourIso = j => window.STRAVA_FORMAT.ajouterJours(E.W.du, j);
const duJour = j => E.rushs ? E.rushs.medias.filter(m => m.date === jourIso(j)) : [];
// une seule fois par jour de séance : une vidéo et une photo du même jour (sinon deux du même genre). Ce que Clara retire ne revient pas.
function proposer() {
  if (!E.rushs || E.occupe) return; const L = [], faits = E.r.auto || {};
  for (let j = 0; j < 7; j++) {
    const g = "j" + j; if (faits[g] || (E.r.plans[g] || []).length || !E.W.seances.some(s => s.date.slice(0, 10) === jourIso(j))) continue;
    const M = duJour(j).filter(m => m.lisible), v = M.find(m => m.type === "video"), p = M.find(m => m.type === "photo"), deux = [v, p, ...M.filter(m => m !== v && m !== p)].filter(Boolean).slice(0, 2);
    L.push(...deux.map(m => ({ m, g })));
  }
  if (L.length) ajouter(L, "rushs");
}
function mediasJour(j) {
  const M = duJour(j); if (!M.length) return ""; const pris = new Set(tousPlans().map(p => p.src));
  return `<span class="note">Ce jour-là · rushs/${esc(E.rushs.dossier)}</span><div class="meds">${M.map(m => `<button type="button" class="med" data-rl="media" data-nom="${esc(m.nom)}" data-j="${j}" aria-pressed="${pris.has(m.nom)}" aria-label="${m.type === "video" ? "Vidéo" : "Photo"} ${esc(m.nom.split("/").pop())}" ${m.lisible ? "" : `disabled title="HEIC : exporte-la en JPEG"`}>${m.lisible ? `<img src="${esc(E.rushs.vignette(m.nom))}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : "<span>HEIC</span>"}${m.type === "video" ? "<i>▶</i>" : ""}</button>`).join("")}</div>`;
}
async function supprimer(id) { const x = trouver(id); if (!x) return; E.r.plans[x.g].splice(x.i, 1); garder(); for (const k of [id, id + ":img"]) await window.PHOTOS.del(cleF(k)).catch(() => {}); images.delete(id); }

/* ---------- musique ---------- */
let audio = null;
const contexte = () => { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* vieux Safari */ } return audio || (audio = new (window.AudioContext || window.webkitAudioContext)()); };
async function decoder(blob) { return contexte().decodeAudioData(await blob.arrayBuffer()); }
async function choisirMusique(f, web) {   // web = chanson trouvée par son nom (musique-web.js)
  if (E.occupe) return; E.occupe = true; arreter();
  try {
    message("Lecture de la musique…"); if (web) f = await window.MUSIQUE.lire(web);
    const b = await decoder(f).catch(() => { throw new Error("ce fichier ne contient pas de son lisible"); });
    const canaux = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).subarray(0, b.sampleRate * 360));
    const x = await window.RYTHME.analyser(canaux, b.sampleRate, p => message(`Recherche du rythme ${p} %…`));
    E.r.rythme = { nom: f.name || "musique", bpm: x.bpm, temps: x.temps.map(t => +t.toFixed(3)), mesure: x.mesure, duree: +x.duree.toFixed(1), ...(web ? { web: { nom: web.nom, artiste: web.artiste, url: web.url, lien: web.lien, dz: web.dz || 0 } } : {}) }; E.r.depart = 0; E.r.decalage = 0;
    E.son = b; E.sonCle = cle(); garder();
    await (web ? window.PHOTOS.del(cleF("musique")) : window.PHOTOS.put(cleF("musique"), f)).catch(() => {});
    E.msg = `✅ Rythme trouvé : ${x.bpm} battements par minute`;
  } catch (e) { console.error(e); E.msg = "Musique non ajoutée : " + e.message; }
  E.occupe = false; E.pret = null; rendre();
}
async function son() {
  if (!E.r.rythme || !E.r.rythme.temps) return null;
  if (E.son && E.sonCle === cle()) return E.son;
  const w = E.r.rythme.web, f = await (w ? window.MUSIQUE.lire(w) : window.PHOTOS.get(cleF("musique"))).catch(() => null); if (!f) return null;
  E.son = await decoder(f).catch(() => null); E.sonCle = cle(); return E.son;
}
function taper(t) {
  const d = E.tapes; if (d.length && t - d[d.length - 1] > 2) d.length = 0; d.push(t); if (d.length > 24) d.shift();
  const b = E.main.querySelector("#rlTape"); if (b) b.textContent = d.length < 8 ? `Tape encore (${d.length}/8)` : "Continue, ou arrête-toi";
  clearTimeout(E.tFin); E.tFin = setTimeout(() => {
    if (d.length >= 8) try { E.r.rythme = { bpm: window.RYTHME.tape(d) }; E.r.decalage = 0; garder(); E.msg = `✅ Rythme tapé : ${E.r.rythme.bpm} battements par minute`; } catch (e) { E.msg = "Rythme : " + e.message; }
    else E.msg = "Tape au moins 8 fois, à chaque temps."; d.length = 0; E.pret = null; rendre();
  }, 1600);
}

/* ---------- dessin d'une image du Reel ---------- */
const POL = { titre: '"Clara Gothic Rounded","Anton",sans-serif', main: '"Mynerve",cursive', sous: '"Bricolage Grotesque","Inter",sans-serif' };
let polices = null;
const chargerPolices = () => polices || (polices = Promise.all([`90px ${POL.titre}`, `50px ${POL.main}`, `700 40px ${POL.sous}`].map(f => document.fonts.load(f, "SEMAINE 3 àéè").catch(() => {}))));
function ecrire(g, txt, y, px, pol, coul, x = L / 2, align = "center", max = 960, poids = "400") {
  if (!txt) return; g.font = `${poids} ${px}px ${POL[pol]}`; const w = g.measureText(txt).width; if (w > max) g.font = `${poids} ${px * max / w}px ${POL[pol]}`;
  g.textAlign = align; g.textBaseline = "alphabetic"; g.fillStyle = coul; g.fillText(txt, x, y);
}
// titre rouge + discipline à la machine à écrire + corps de séance ; k = temps écoulés depuis le début du bloc
function textes(g, k, haut, gros, bas, tGros = 118, kBas = null) {
  g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 14 * g.getTransform().a;
  ecrire(g, gros.toUpperCase(), 940, tGros, "titre", ROUGE);
  // machine à écrire : une lettre tous les 1/6 de temps, le texte entier ne bouge pas (il est calé à gauche dès le début)
  const h = haut.toUpperCase(), n = Math.max(0, Math.floor((k - .5) * Math.max(6, h.length / 2)) + 1);
  if (h && n > 0) { let px = 50; g.font = `400 ${px}px ${POL.main}`; let w = g.measureText(h).width; if (w > 940) { px *= 940 / w; w = 940; } ecrire(g, h.slice(0, n), 804, px, "main", BEURRE, (L - w) / 2, "left", 2000); }
  if (bas && k >= (kBas ?? Math.min(3, Math.max(1, Math.ceil(.5 + h.length / Math.max(6, h.length / 2)))))) ecrire(g, bas, 1006, 44, "sous", BEURRE, L / 2, "center", 940, "700");
  g.restore();
}
// cadrage d'un plan : z = zoom (1 à 4), x et y = partie visible (0 à 1, 0.5 = centre)
const taille = (mw, mh, p) => { const k = (enBande(p) ? Math.min : Math.max)(L / mw, H / mh) * (p.z || 1); return [mw * k, mh * k]; };
function poser(g, m, p) {
  const mw = m.videoWidth || m.width, mh = m.videoHeight || m.height; if (!mw) return;
  const [w, h] = taille(mw, mh, p);
  g.drawImage(m, (L - w) * (w > L ? p.x ?? .5 : .5), (H - h) * (h > H ? p.y ?? .5 : .5), w, h);
}
const hm = s => s >= 3600 ? Math.floor(s / 3600) + "h" + String(Math.floor(s % 3600 / 60)).padStart(2, "0") : Math.round(s / 60) + " min";
function recap(g, k) {
  const R = E.W.resume || {}, P = R.par_sport || {}, J = R.par_jour_s || {}, av = Math.min(1, k / 1.5), a = 1 - (1 - av) ** 3;
  const g1 = (t, x, y, px, al = "left") => ecrire(g, t, y, px, "titre", ROUGE, x, al, 700), pt = (t, x, y, al = "left") => ecrire(g, t, y, 26, "sous", ROUGE, x, al, 400, "700");
  ecrire(g, window.PAGES.datesTxt(E.W), 432, 74, "main", ROUGE, 80, "left"); g1("RÉCAP", 76, 640, 190);
  pt("TEMPS TOTAL", 80, 770); g1(hm(R.temps_total_s || 0).toUpperCase(), 78, 890, 130); pt("SÉANCES", 520, 800); g1(String(R.nombre_seances || 0), 518, 890, 84); pt("DÉNIVELÉ", 740, 800); g1((R.denivele_total_m || 0) + " M", 738, 890, 84);
  const sp = [["NATATION", P.natation, 1], ["VÉLO", P.velo], ["COURSE", P.course]], mx = Math.max(1, ...sp.map(x => (x[1] || {}).temps_s || 0));
  sp.forEach(([n, o, eau], i) => { const y = 1030 + i * 84; pt(n, 80, y + 9); g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.roundRect(270, y - 11, 350, 22, 11); g.fill();
    if (o) { g.fillStyle = ROUGE; g.beginPath(); g.roundRect(270, y - 11, Math.max(22, 350 * o.temps_s / mx * a), 22, 11); g.fill(); }
    g1(o ? (eau ? Math.round(o.distance_km * 1000).toLocaleString("fr-FR").replace(/\s/g, " ") + " M" : o.distance_km.toFixed(1).replace(".", ",") + " KM") + " · " + hm(o.temps_s).toUpperCase() : "—", 1000, y + 17, 46, "right"); });
  const mj = Math.max(1, ...T.JOURS.map(j => J[j] || 0));
  T.JOURS.forEach((j, i) => { const x = 80 + i * 134, h = J[j] ? Math.max(10, 170 * J[j] / mj * a) : 4; g.fillStyle = ROUGE; g.beginPath(); g.roundRect(x, 1490 - h, 90, h, J[j] ? 8 : 2); g.fill(); pt(j[0].toUpperCase(), x + 45, 1530, "center"); });
}
// k = position en temps de musique ; media = image ou vidéo déjà prête (ou null)
function peindre(g, M, k, seg, media) {
  g.fillStyle = "#000"; g.fillRect(0, 0, L, H);
  if (media && seg.plan) poser(g, media, seg.plan);
  const b = M.blocs.find(x => k < x.fin) || M.blocs[M.blocs.length - 1], q = k - b.deb, tx = E.r.textes;
  if (b.partie === "ouverture") textes(g, q, tx.ouverture || "", "Semaine " + E.W.semaine_prepa.replace(/^S/, ""), tx.sous ?? "en prépa 70.3", 138, 4);
  if (b.partie === "jour") textes(g, q, b.sport, b.titre, b.corps);
  if (b.partie === "chute") { const i = q < 2 ? 0 : 1; g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 12; ecrire(g, b.phrases[i], 1390, 48, "sous", BEURRE, L / 2, "center", 940, "700"); g.restore(); }
  if (b.partie === "fin") ecrire(g, b.texte.toUpperCase(), 1000, 150, "titre", ROUGE);
  if (b.partie === "recap") recap(g, q);
}

/* ---------- images et vidéos prêtes à dessiner ---------- */
const images = new Map();   // petite réserve : les plus anciennes sont libérées (mémoire de l'iPhone)
const APERCU = 800;         // taille des images pour l'aperçu (l'export repart de la grande)
let fileImages = Promise.resolve();   // une seule image ouverte à la fois : 40 grandes photos d'un coup saturent l'iPhone
const dejaPrete = (p, max) => { const c = images.get(p.id); if (!c || c.max < max) return null; images.delete(p.id); images.set(p.id, c); return c.b; };
function image(p, max) {
  const c = dejaPrete(p, max); if (c) return Promise.resolve(c);
  const r = fileImages.then(() => dejaPrete(p, max) || ouvrirImage(p, max)); fileImages = r.catch(() => {}); return r;
}
async function ouvrirImage(p, max) {
  const f = await window.PHOTOS.get(cleF(p.id + ":img")); if (!f) return null;
  let b = await createImageBitmap(f);
  if (max < 1920) { const t = reduire(b, b.width, b.height, max); b.close(); b = t; }
  const vieux = images.get(p.id); if (vieux) liberer(vieux); images.delete(p.id); images.set(p.id, { b, max });
  while (images.size > (max < 1920 ? 90 : 6)) { const [k0, v0] = images.entries().next().value; images.delete(k0); liberer(v0); }
  return b;
}
const liberer = v => { if (v.b.close) v.b.close(); else v.b.width = 0; };
function viderImages() { for (const v of images.values()) liberer(v); images.clear(); }
const estVideo = s => s.plan && s.plan.t === "v" && !s.fixe;

/* ---------- aperçu (calé sur la musique) ---------- */
function arreter() {
  if (E.main && E.main.querySelector("#rlToile")) window.MUSIQUE.silence();
  const l = E.lecture; if (!l) return; E.lecture = null; l.fini = true; cancelAnimationFrame(l.raf);
  try { if (l.src) l.src.stop(); } catch { /* déjà arrêtée */ }
  for (const v of l.videos.values()) if (v) v.then(x => { if (x) { V.fermer(x.vd); URL.revokeObjectURL(x.url); } });
  const b = E.main && E.main.querySelector("#rlJouer"); if (b) b.textContent = "▶︎ Voir le Reel";
}
async function jouer(depuis = 0) {
  arreter();
  // le son n'est ouvert que s'il y a un fichier de musique : sinon il couperait Spotify, et l'aperçu pourrait rester figé
  const ctx = E.r.rythme && E.r.rythme.temps ? contexte() : null; if (ctx) ctx.resume().catch(() => {});   // dans le geste de Clara, sinon l'iPhone reste muet
  const l = E.lecture = { videos: new Map(), pretes: {}, fini: false }, M = montage(), Q = horloge(), toile = E.main.querySelector("#rlToile");
  const bouton = E.main.querySelector("#rlJouer"); bouton.textContent = "Chargement…";
  const [buf] = await Promise.all([son(), chargerPolices()]);
  const plans = [...new Map(M.segs.filter(s => s.plan).map(s => [s.plan.id, s.plan])).values()]; let nb = 0, rates = 0;
  for (const p of plans) { if (l.fini) return; bouton.textContent = `Chargement ${++nb}/${plans.length}`; if (!(await image(p, APERCU).catch(() => null))) rates++; }
  if (l.fini) return;
  if (rates) message(`⚠️ ${rates} plan(s) illisible(s) : ils apparaîtront en noir. Ferme et rouvre le Studio, puis réessaie.`);
  const fermerVideo = (k, v) => { l.videos.delete(k); delete l.pretes[k]; v.then(x => { if (x) { V.fermer(x.vd); URL.revokeObjectURL(x.url); } }); };
  const preparer = async k => {
    const s = M.segs[k]; let url = null, vd = null;
    try {
      const f = await window.PHOTOS.get(cleF(s.plan.id)); if (!f || l.fini || !l.videos.has(k)) return null;
      url = URL.createObjectURL(f); vd = await V.ouvrir(url); await V.aller(vd, Math.max(.01, s.plan.deb));
      const x = { vd, url }; if (l.videos.has(k)) l.pretes[k] = x; return x;
    } catch { if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); return null; }   // l'image fixe de la vidéo reste affichée
  };
  const suivre = i => { for (const [k, v] of [...l.videos]) if (k < i) fermerVideo(k, v);
    let n = 0; for (let k = i; k < M.segs.length && n < 3; k++) if (estVideo(M.segs[k])) { if (!l.videos.has(k)) { l.videos.set(k, null); l.videos.set(k, preparer(k)); } n++; } };
  let i = Math.max(0, M.segs.findIndex(s => s.fin > depuis)); suivre(i); await Promise.race([Promise.all([...l.videos.values()]), new Promise(r => setTimeout(r, 6000))]);
  if (l.fini) return;
  const t0 = Q.sec(depuis), fin = Q.sec(M.total), seconde = () => performance.now() / 1000; let depart = seconde(), auSon = false;
  if (buf && ctx.state === "running") {
    const dep = ctx.currentTime + .08, retard = ctx.outputLatency || 0; auSon = () => ctx.currentTime - dep - retard;
    l.src = ctx.createBufferSource(); l.src.buffer = buf; const vol = ctx.createGain(); l.src.connect(vol); vol.connect(ctx.destination); l.src.start(dep, Q.debut + t0, fin - t0); vol.gain.setValueAtTime(1, dep + fin - t0 - .4); vol.gain.linearRampToValueAtTime(0, dep + fin - t0);
  } else if (buf) message("⚠️ Le son est bloqué par l'iPhone : aperçu sans musique. Mets les autres applications en pause et réessaie.");
  bouton.textContent = "◼︎ Arrêter";
  const g = toile.getContext("2d"), ech = toile.width / L; let joue = -1, ennui = false;
  const tour = () => {
    if (l.fini) return;
    // si le son s'interrompt (appel, autre application), l'image continue avec l'horloge du téléphone
    let e = seconde() - depart; if (auSon) { if (ctx.state === "running") { e = auSon(); depart = seconde() - e; } else auSon = false; }
    const t = Math.max(t0, t0 + e); if (t >= fin) { arreter(); return; }
    try {
      while (i < M.segs.length - 1 && Q.sec(M.segs[i].fin) <= t) i++;
      const s = M.segs[i], a = Q.sec(s.deb), k = s.deb + (s.fin - s.deb) * (t - a) / (Q.sec(s.fin) - a); let m = s.plan ? (images.get(s.plan.id) || {}).b : null;
      if (s.plan && !m && !rates) image(s.plan, APERCU).catch(() => {});
      if (i !== joue) { joue = i; suivre(i); marquer(k); }
      const x = estVideo(s) ? l.pretes[i] : null;
      if (x) {   // une vidéo prête en retard démarre quand même, au bon endroit
        if (!x.lancee) { x.lancee = true; if (t - a > .15) x.vd.currentTime = Math.min(s.plan.deb + t - a, Math.max(0, x.vd.duration - .05)); x.vd.play().catch(() => {}); }
        if (x.vd.readyState >= 2 && !x.vd.seeking) m = x.vd;
      }
      g.setTransform(ech, 0, 0, ech, 0, 0); peindre(g, M, k, s, m);
    } catch (err) { if (!ennui) { ennui = true; console.error(err); message("⚠️ Aperçu : " + err.message); } }   // une image ratée n'arrête plus tout
    l.raf = requestAnimationFrame(tour);
  };
  tour();
}
// petit écran de cadrage dans la fiche du plan : l'image telle qu'elle sera, avec ses textes
async function vueCadre() {
  const c = E.main.querySelector("#rlCadre"), x = E.choix && trouver(E.choix); if (!c || !x) return;
  const m = await image(x.p, APERCU).catch(() => null); await chargerPolices(); if (!c.isConnected || !m) return;
  const M = montage(), s = M.segs.find(q => q.plan && q.plan.id === x.p.id && !q.fixe) || M.segs.find(q => q.plan && q.plan.id === x.p.id), g = c.getContext("2d"), e = c.width / L; g.setTransform(e, 0, 0, e, 0, 0);
  if (s) peindre(g, M, (M.blocs.find(b => s.deb < b.fin) || s).partie === "jour" ? M.blocs.find(b => s.deb < b.fin).fin - .01 : s.fin - .01, { ...s, plan: x.p }, m);
  else { g.fillStyle = "#000"; g.fillRect(0, 0, L, H); poser(g, m, x.p); }
}
function marquer(k) { E.main.querySelectorAll(".rl-bloc").forEach(b => b.setAttribute("aria-current", String(k >= +b.dataset.deb && k < +b.dataset.fin))); }
// image fixe (quand rien ne joue)
async function vue(k = E.vue || 7) {
  E.vue = k; const toile = E.main.querySelector("#rlToile"); if (!toile) return;
  const M = montage(), s = M.segs.find(x => k < x.fin) || M.segs[M.segs.length - 1]; await chargerPolices(); const m = s.plan ? await image(s.plan, APERCU).catch(() => null) : null;
  if (E.lecture || !toile.isConnected) return; const g = toile.getContext("2d"), e = toile.width / L; g.setTransform(e, 0, 0, e, 0, 0); peindre(g, M, k, s, m); marquer(k);
}

/* ---------- fabrication du MP4 ---------- */
async function fabriquer() {
  if (E.occupe) return; arreter(); E.occupe = true; E.pret = null; const t00 = Date.now(); let ouverte = null;
  const lacher = () => { if (ouverte) { V.fermer(ouverte.vd); URL.revokeObjectURL(ouverte.url); ouverte = null; } };
  try {
    message("Fabrication 0 % — garde le Studio affiché."); await chargerPolices(); viderImages();
    const M = montage(), Q = horloge(), bornes = M.segs.map(s => Math.round(Q.sec(s.fin) * IPS)), total = bornes[bornes.length - 1]; let i = 0;
    const mp4 = await V.encoder(L, H, total, async (g, n) => {
      while (n >= bornes[i] && i < M.segs.length - 1) i++;
      const s = M.segs[i], n0 = i ? bornes[i - 1] : 0, k = s.deb + (s.fin - s.deb) * (n - n0) / Math.max(1, bornes[i] - n0); let m = null;
      if (estVideo(s)) {
        if (!ouverte || ouverte.i !== i) { lacher(); const f = await window.PHOTOS.get(cleF(s.plan.id)); if (f) { const url = URL.createObjectURL(f), vd = await V.ouvrir(url); ouverte = { i, vd, url, lire: V.lecteur(vd) }; } }
        if (ouverte) { await ouverte.lire(s.plan.deb + (n - n0 + .5) / IPS); m = ouverte.vd; }
      } else if (s.plan) m = await image(s.plan, 1920);
      g.setTransform(1, 0, 0, 1, 0, 0); peindre(g, M, k, s, m);
    }, p => message(`Fabrication ${p} % — garde le Studio affiché.`));
    E.pret = new File([mp4], `${E.W.semaine_prepa}_reel.mp4`, { type: "video/mp4" });
    E.msg = `✅ Reel prêt (${(total / IPS).toFixed(1).replace(".", ",")} s, fabriqué en ${Math.round((Date.now() - t00) / 1000)} s)`;
  } catch (e) { console.error(e); E.msg = "Reel non fabriqué : " + (e.message || e); }
  lacher(); viderImages(); E.occupe = false; rendre();
}
async function partager() {
  const f = E.pret; if (!f) return;
  try {
    if (window.WEB && window.WEB.actif && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); message("✅ Reel téléchargé (dossier Téléchargements)"); }
  } catch (e) { if (e.name !== "AbortError") message("Partage impossible : " + e.message); }
}

/* ---------- écran ---------- */
function message(t) { E.msg = t; const e = E.main && E.main.querySelector("#rlMsg"); if (e) e.textContent = t; }
const mmss = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
function fichePlan() {
  const x = E.choix && trouver(E.choix); if (!x) return ""; const p = x.p, n = E.r.plans[x.g].length, bande = enBande(p);
  return `<div class="rl-fiche"><div class="field"><label class="lab" for="rlGroupe">Place dans le Reel</label><select id="rlGroupe">${GROUPES.map(([g, nom]) => `<option value="${g}" ${g === x.g ? "selected" : ""}>${nom}</option>`).join("")}</select></div>
    ${p.t === "v" ? `<div class="field"><label class="lab" for="rlDeb">Début du passage : <span id="rlDebT">${mmss(p.deb)}</span> sur ${mmss(p.dur)}</label><input type="range" id="rlDeb" min="0" max="${Math.max(0, p.dur - 1).toFixed(1)}" step="0.1" value="${p.deb}"></div>` : ""}
    <div class="rl-cadrage"><canvas id="rlCadre" width="360" height="640" role="img" aria-label="Cadrage du plan : glisse pour déplacer"></canvas>
      <div class="rl-cote"><div class="field"><label class="lab" for="rlZoom">Zoom</label><input type="range" id="rlZoom" min="1" max="4" step="0.01" value="${p.z || 1}"></div>
        <button type="button" class="btn" data-rl="cadre">${bande ? "Remplir l'écran" : "Mettre en bande"}</button>
        ${p.z || p.cadre || p.x !== undefined || p.y !== undefined ? `<button type="button" class="btn" data-rl="recentrer">Cadrage d'origine</button>` : ""}
        <p class="note">Zoome ou remplis l'écran, puis glisse l'image avec le doigt pour choisir la partie visible.</p></div></div>
    <div class="row-btns"><button type="button" class="btn" data-rl="avant" ${x.i ? "" : "disabled"}>← Avant</button><button type="button" class="btn" data-rl="apres" ${x.i < n - 1 ? "" : "disabled"}>Après →</button>
      <button type="button" class="btn" data-rl="suppr">Supprimer</button></div></div>`;
}
function rendre() {
  if (!E.main || !E.W) return; arreter();
  const r = E.r, M = montage(), Q = horloge(), ry = r.rythme, tx = r.textes, y = window.scrollY, nb = tousPlans().length;
  const champ = (k, nom, v, ph) => `<div class="field"><label class="lab" for="rt-${k}">${nom}</label><input type="text" id="rt-${k}" data-rtx="${k}" value="${esc(v ?? "")}" placeholder="${esc(ph)}"></div>`;
  const nomBloc = b => b.partie === "jour" ? T.JOURS[b.j].slice(0, 3) : { ouverture: "Début", chute: "Chute", fin: "Fin", recap: "Récap" }[b.partie];
  E.main.innerHTML = `<div class="rl rl-duo"><div class="rl-gauche ep"><div class="ep-in">
    <div class="grp"><span class="lab">Semaine</span><div class="seg">${E.semaines.map((s, i) => `<button type="button" data-week="${i}" aria-pressed="${i === E.i}">${s.semaine_prepa}</button>`).join("")}</div>${E.synchro ? `<button type="button" class="btn" data-rl="sync">⟳ Synchroniser avec Strava</button>` : ""}</div>
    <div class="rl-haut"><canvas id="rlToile" width="540" height="960" role="img" aria-label="Aperçu du Reel"></canvas>
      <div class="rl-frise">${M.blocs.map(b => `<button type="button" class="rl-bloc" data-deb="${b.deb}" data-fin="${b.fin}" style="flex:${b.fin - b.deb}">${nomBloc(b)}</button>`).join("")}</div>
      <div class="row-btns rl-centre"><button type="button" class="btn primary" id="rlJouer" data-rl="jouer">▶︎ Voir le Reel</button><span class="note">${Q.sec(M.total).toFixed(0)} s · ${ry ? ry.temps ? Q.bpm + " bpm" : ry.bpm + " bpm (au doigt)" : "sans musique : 120 bpm"}</span></div></div>
    <p class="xp-status rl-msg" id="rlMsg" role="status">${esc(E.msg)}</p></div></div><div class="rl-droite">

    <div class="panel"><h3>1 · La musique</h3>${window.MUSIQUE.html("reel")}
      <div class="row-btns"><label class="btn" for="rlMusique">Ou un fichier</label><input type="file" id="rlMusique" accept="audio/*,video/*,.m4a,.mp3,.wav" hidden>
        <button type="button" class="btn" id="rlTape">Taper le rythme</button></div>
      ${ry && ry.temps ? `<div class="field"><label class="lab" for="rlDepart">Passage : commence à <span id="rlDepartT">${mmss(Q.debut)}</span></label><input type="range" id="rlDepart" min="0" max="${Math.max(0, ry.duree - 15).toFixed(0)}" step="0.5" value="${r.depart}"></div>
        <div class="row-btns"><button type="button" class="btn" data-rl="moins">← 1 temps</button><button type="button" class="btn" data-rl="plus">1 temps →</button>
          <button type="button" class="btn" data-rl="vite">${ry.facteur === 2 || ry.facteur === .5 ? "Vitesse normale" : "Coupes 2× plus rapides"}</button>${ry.facteur ? "" : `<button type="button" class="btn" data-rl="lent">2× plus lentes</button>`}</div>
        <p class="note">${ry.web ? `Dans Instagram, cherche cette chanson et cale-la à l'oreille sur le passage entendu ici. ${window.MUSIQUE.credit(ry.web)}` : `Dans Instagram, fais démarrer cette musique à <b>${mmss(Q.debut)}</b> : les coupes tomberont juste.`}</p>`
        : `<p class="note">Un fichier audio, ou une vidéo qui contient la musique : le rythme est trouvé tout seul. Sans fichier : lance la chanson ailleurs et tape à chaque temps sur « Taper le rythme » (8 fois minimum)${ry ? ". Dans Instagram, fais démarrer la musique pile sur un temps fort" : ""}.</p>`}
      <div class="field"><span class="lab">Rythme de l'intro</span><div class="seg">${[["calme", "Calme"], ["moyenne", "Moyenne"], ["rapide", "Rapide"]].map(([v, n]) => `<button type="button" data-rl="intro" data-v="${v}" aria-pressed="${v === r.intro}">${n}</button>`).join("")}</div></div>
      <p class="note">${{ calme: "2 plans, un tous les 2 temps : pour une musique qui démarre doucement.", moyenne: "4 plans, un par temps.", rapide: "Plans éclair, comme ton Reel de la semaine 3 (6 images ou plus pour l'effet complet)." }[r.intro]}</p>
    </div>

    <div class="panel"><h3>2 · Mes photos et vidéos (${nb})</h3>
      <div class="row-btns"><label class="btn ${nb ? "" : "primary"}" for="rlPlans" data-cible="auto">＋ Ajouter ma semaine</label><input type="file" id="rlPlans" accept="image/*,video/*" multiple hidden></div>
      ${E.rushs ? `<p class="note">${E.rushs.dossier ? `Sous chaque jour, tes photos et vidéos de <b>rushs/${esc(E.rushs.dossier)}</b> prises ce jour-là. Les jours de séance se remplissent tout seuls ; touche une vignette pour l'ajouter ou la retirer. Une vidéo : ses 30 premières secondes.` : `Crée le dossier <b>rushs/Semaine ${esc(E.W.semaine_prepa.replace(/^S/, ""))}</b> et mets-y tes photos (JPEG) et vidéos : chaque jour prendra les siennes.`} <button type="button" class="btn mini" data-rl="actu">↻ Actualiser</button></p>` : `<p class="note">Choisis tout d'un coup : chaque plan est rangé au bon jour d'après sa date.</p>`}<p class="note">Touche un plan pour le régler.</p>
      ${GROUPES.map(([g, nom]) => { const P = r.plans[g] || [], j = /^j\d/.test(g) ? T.jourStrava(E.W, +g[1]) : null; return `<div class="rl-g"><div class="rl-gt"><b>${nom}</b>${j ? `<span class="note">${esc(j.sport)}</span>` : g === "intro" && !P.length ? `<span class="note">vide = tes plans de la semaine</span>` : ""}</div>
        <div class="rl-plans">${P.map(p => `<button type="button" class="rl-p" data-plan="${p.id}" aria-pressed="${p.id === E.choix}" aria-label="Plan ${p.t === "v" ? "vidéo" : "photo"}">${p.vign ? `<img src="${p.vign}" alt="">` : ""}${p.t === "v" ? "<i>▶︎</i>" : ""}</button>`).join("")}<label class="rl-p rl-plus" for="rlPlans" data-cible="${g}" aria-label="Ajouter dans ${nom}">＋</label></div>${/^j\d/.test(g) ? mediasJour(+g[1]) : ""}
        ${E.choix && P.some(p => p.id === E.choix) ? fichePlan() : ""}</div>`; }).join("")}
    </div>

    <div class="panel"><h3>3 · Mes mots</h3>
      ${champ("ouverture", "Phrase d'ouverture", tx.ouverture, "ex. La semaine des tests !")}${champ("sous", "Sous « Semaine " + esc(E.W.semaine_prepa.replace(/^S/, "")) + " »", tx.sous ?? "en prépa 70.3", "")}
      ${T.JOURS.map((n, j) => { const s = T.jourStrava(E.W, j), t = (tx.jours || {})[j] || {}; return `<div class="rl-j"><b>${n[0].toUpperCase() + n.slice(1)}</b><input type="text" data-rj="${j}" data-c="sport" aria-label="Discipline de ${n}" value="${esc(t.sport ?? s.sport)}"><input type="text" data-rj="${j}" data-c="corps" aria-label="Corps de séance de ${n}" value="${esc(t.corps ?? s.corps)}" placeholder="${s.repos ? "" : "ex. 3x400"}"></div>`; }).join("")}
      <p class="note">Discipline et corps de séance viennent de Strava (ta description, sinon ton titre). Corrige-les ici si besoin : tes corrections restent même après une synchronisation, sauf si tu touches le bouton ci-dessous.</p>
      <button type="button" class="btn" data-rl="strava">Reprendre les textes de Strava</button>
      ${champ("chute1", "Chute : 1re phrase", tx.chute1, "tes mots (vide = rien)")}${champ("chute2", "Chute : 2e phrase", tx.chute2, "tes mots (vide = rien)")}${champ("fin", "Mot de la fin", tx.fin, "tes mots (vide = pas de page)")}
    </div>

    <div class="panel"><h3>4 · Mon Reel</h3>
      <div class="row-btns"><button type="button" class="btn ${E.pret ? "" : "primary"}" data-rl="fabriquer" ${nb ? "" : "disabled"}>Fabriquer le Reel</button>${E.pret ? `<button type="button" class="btn primary" data-rl="partager">${window.WEB && window.WEB.actif ? "Enregistrer dans Photos" : "Télécharger"}</button>` : ""}${nb ? `<button type="button" class="btn" data-rl="vider">Vider ce Reel</button>` : ""}</div>
      <p class="note">Le MP4 sort sans le son : ajoute la musique dans Instagram. Rien n'est envoyé en ligne.</p></div></div></div>`;
  window.scrollTo(0, y); vue(); vueCadre();
}
function afficher(main, o) {
  const change = !E.W || E.W.du !== o.W.du; E.main = main; E.semaines = o.semaines; E.i = o.i; E.W = o.W; E.synchro = o.synchro; E.rushs = o.rushs || null;
  if (change) { arreter(); viderImages(); E.r = lire(); E.choix = null; E.pret = null; E.son = null; E.msg = ""; E.vue = 7; }
  if (o.msg) E.msg = o.msg;
  document.querySelector("#info").textContent = `${o.W.semaine_prepa} · ${window.PAGES.datesTxt(o.W)} · ${o.W.seances.length} séance(s)`;
  rendre(); if (!main.dataset.reel) { main.dataset.reel = "1"; brancher(main); }
  proposer();
}
function quitter() { arreter(); }

function brancher(main) {
  const actif = () => main.querySelector(".rl");
  main.addEventListener("pointerdown", e => { if (actif() && e.target.id === "rlTape" && !E.occupe) { e.preventDefault(); taper(e.timeStamp / 1000); } });
  main.addEventListener("click", e => {
    if (!actif()) return; const lab = e.target.closest("label[data-cible]"); if (lab) { E.cible = lab.dataset.cible; if (E.occupe) e.preventDefault(); return; }
    const b = e.target.closest("button"); if (!b || E.occupe) return; const d = b.dataset, r = E.r;
    if (d.plan) { E.choix = E.choix === d.plan ? null : d.plan; const s = montage().segs.find(x => x.plan && x.plan.id === d.plan && !x.fixe); if (s) E.vue = s.deb + .9 * (s.fin - s.deb); rendre(); return; }
    if (b.classList.contains("rl-bloc")) { const k = +d.deb; if (E.lecture) jouer(k); else vue(+d.fin - .1); return; }
    const x = E.choix && trouver(E.choix), ok = () => { E.pret = null; garder(); rendre(); };
    switch (d.rl) {
      case "jouer": E.lecture ? (arreter(), vue()) : jouer(0).catch(err => { arreter(); message("Aperçu impossible : " + err.message); }); break;
      case "moins": r.decalage--; ok(); break;
      case "plus": r.decalage++; ok(); break;
      case "vite": r.rythme.facteur = r.rythme.facteur ? 0 : 2; ok(); break;
      case "lent": r.rythme.facteur = .5; ok(); break;
      case "avant": case "apres": if (x) { const l = r.plans[x.g], n = x.i + (d.rl === "avant" ? -1 : 1); if (l[n]) { [l[x.i], l[n]] = [l[n], l[x.i]]; ok(); } } break;
      case "cadre": if (x) { x.p.cadre = enBande(x.p) ? "plein" : "bande"; delete x.p.z; delete x.p.x; delete x.p.y; ok(); } break;
      case "recentrer": if (x) { for (const k of ["cadre", "z", "x", "y"]) delete x.p[k]; ok(); } break;
      case "sync": if (E.synchro) { arreter(); E.synchro(); } break;
      case "actu": if (E.rushs) E.rushs.actualiser(); break;
      case "media": { const deja = tousPlans().find(p => p.src === d.nom), m = E.rushs && E.rushs.medias.find(q => q.nom === d.nom); (r.auto = r.auto || {})["j" + d.j] = 1;
        if (deja) { if (E.choix === deja.id) E.choix = null; supprimer(deja.id).then(ok); } else if (m) { garder(); ajouter([{ m, g: "j" + d.j }], "j" + d.j); } break; }
      case "suppr": if (x) { E.choix = null; supprimer(x.p.id).then(ok); } break;
      case "intro": r.intro = d.v; E.vue = 3; ok(); break;
      case "strava": r.textes.jours = {}; ok(); break;
      case "fabriquer": fabriquer(); break;
      case "partager": partager(); break;
      case "vider": if (confirm("Vider ce Reel ? Les photos et vidéos ajoutées ici sont retirées du Studio (pas de ta galerie).")) (async () => { for (const p of tousPlans()) await supprimer(p.id); await window.PHOTOS.del(cleF("musique")).catch(() => {}); E.r = { ...vide(), textes: E.r.textes, intro: E.r.intro, auto: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(j => ["j" + j, 1])) }; E.son = null; E.choix = null; E.msg = "Reel vidé"; ok(); })(); break;
    }
  });
  // glisser l'image dans le petit écran de cadrage
  let gl = null;
  main.addEventListener("pointerdown", e => { const x = E.choix && trouver(E.choix); if (e.target.id !== "rlCadre" || !x || E.occupe) return; e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch { /* facultatif */ }
    const [w, h] = taille(x.p.ar, 1, x.p); gl = { p: x.p, id: e.pointerId, X: e.clientX, Y: e.clientY, x: x.p.x ?? .5, y: x.p.y ?? .5, w, h, f: L / e.target.clientWidth }; });
  main.addEventListener("pointermove", e => { if (!gl || e.pointerId !== gl.id) return; const b = v => Math.max(0, Math.min(1, v));
    if (gl.w > L + 1) gl.p.x = +b(gl.x + (e.clientX - gl.X) * gl.f / (L - gl.w)).toFixed(4); if (gl.h > H + 1) gl.p.y = +b(gl.y + (e.clientY - gl.Y) * gl.f / (H - gl.h)).toFixed(4); vueCadre(); });
  const lacherCadre = e => { if (!gl || e.pointerId !== gl.id) return; gl = null; E.pret = null; garder(); rendre(); };
  main.addEventListener("pointerup", lacherCadre); main.addEventListener("pointercancel", lacherCadre);
  // l'aperçu montre le moment du Reel où apparaît le texte que Clara modifie
  const montrer = d => { if (E.lecture) return; const B = montage().blocs, b = d.rj !== undefined ? B.find(x => x.j === +d.rj) : B.find(x => x.partie === { ouverture: "ouverture", sous: "ouverture", chute1: "chute", chute2: "chute", fin: "fin" }[d.rtx]); if (b) vue(d.rtx === "ouverture" ? b.deb + 3 : d.rtx === "chute1" ? b.deb + .45 * (b.fin - b.deb) : b.fin - .1); };
  main.addEventListener("focusin", e => { const d = e.target.dataset; if (actif() && (d.rtx || d.rj !== undefined)) montrer(d); });
  main.addEventListener("input", e => {
    if (!actif()) return; const t = e.target, r = E.r;
    if (t.id === "rlZoom") { const x = trouver(E.choix); if (x) { x.p.z = +t.value; vueCadre(); } return; }
    if (t.dataset.rtx) { r.textes[t.dataset.rtx] = t.value; E.pret = null; garder(); montrer(t.dataset); }
    else if (t.dataset.rj) { const j = r.textes.jours = r.textes.jours || {}; j[t.dataset.rj] = { ...(j[t.dataset.rj] || {}), [t.dataset.c]: t.value }; E.pret = null; garder(); const b = montage().blocs.find(x => x.j === +t.dataset.rj); if (b && !E.lecture) vue(b.fin - .1); }
    else if (t.id === "rlDepart") { r.depart = +t.value; const q = horloge(); main.querySelector("#rlDepartT").textContent = mmss(q.debut); }
    else if (t.id === "rlDeb") { const x = trouver(E.choix); if (x) { x.p.deb = +t.value; main.querySelector("#rlDebT").textContent = mmss(x.p.deb); } }
  });
  main.addEventListener("change", async e => {
    if (!actif()) return; const t = e.target;
    if (t.id === "rlPlans") { const f = [...t.files], c = E.cible; t.value = ""; if (f.length) ajouter(f, c); }
    else if (t.id === "rlMusique") { const f = t.files[0]; t.value = ""; if (f) choisirMusique(f); }
    else if (t.id === "rlDepart" || t.id === "rlZoom") { E.pret = null; garder(); rendre(); }
    else if (t.id === "rlGroupe") { const x = trouver(E.choix); if (x) { E.r.plans[x.g].splice(x.i, 1); (E.r.plans[t.value] = E.r.plans[t.value] || []).push(x.p); E.pret = null; garder(); rendre(); } }
    else if (t.id === "rlDeb") { const x = trouver(E.choix); if (!x || E.occupe) return; E.occupe = true; let vd = null, url = null; try { const f = await window.PHOTOS.get(cleF(x.p.id)); url = URL.createObjectURL(f); vd = await V.ouvrir(url); await affiche(x.p, vd); } catch (err) { E.msg = "Passage : " + err.message; } if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); E.occupe = false; E.pret = null; garder(); rendre(); }
    else if (t.dataset.rtx) rendre();
  });
}
window.MUSIQUE.cibles.reel = choisirMusique;
window.REEL = { afficher, quitter, message };
})();
