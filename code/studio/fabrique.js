// À quoi sert ce fichier : l'onglet « Fabrique à Reel » : remonter un Reel dans le style d'un exemple.
// 1) Clara glisse une capture d'écran (le style : textes, couleurs, cadrage) ou un enregistrement d'écran (en plus : le rythme des coupes) ;
// 2) le Studio repère les textes et les coupes, ici même, sans rien envoyer ; Clara corrige ;
// 3) elle met SES plans et SES mots ; le MP4 est fabriqué dans l'appareil (video-mp4.js), sans le son.
// Ou bien : elle décrit son idée, choisit ses plans en vrac et une musique, et Claude fait le montage (derush.js).
// L'image et les vidéos de l'exemple ne sont jamais reprises dans le Reel : elles servent seulement de modèle.
(() => {
"use strict";
const L = 1080, H = 1920, IPS = 30, V = window.VIDEO_TEL, K = "ts-fabrique", KC = "fab:exemple", KM = "fab:musique", Z = window.DERUSH;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const POLICES = { titre: ["Titre", '"Clara Gothic Rounded","Anton",sans-serif', 400], simple: ["Simple", '"Inter",sans-serif', 700], main: ["Manuscrit", '"Mynerve",cursive', 400], serif: ["Élégant", '"Instrument Serif",serif', 400] };
const COULEURS = ["#FFFFFF", "#F3E3A0", "#C8412F", "#7A0E13", "#CFDDEE", "#111111"], MEP = { plein: "Plein écran", bande: "Bande", duo: "Deux images" };
const vide = () => ({ plans: [], textes: [], bpm: 120, pas: 2, durees: null, mep: "plein", bande: [.29, .71], attendus: 0, nom: "", idee: "", mode: "", montage: null, rythme: null, depart: 0 });
const E = { main: null, r: null, msg: "", occupe: false, choix: null, pret: null, lecture: null, exemple: null, tapes: [], planches: null, son: null };
const borne = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d;
const cleF = id => "fab:" + id, garder = () => { try { localStorage.setItem(K, JSON.stringify(E.r)); } catch { E.msg = "⚠️ Mémoire du navigateur pleine."; } };
const lire = () => { try { const r = Object.assign(vide(), JSON.parse(localStorage.getItem(K))); if (!r.cote && (r.modele || r.nom === "D'après ton exemple")) r.mode = "exemple"; return r; } catch { return vide(); } };   // (ancienne fiche : les réglages de l'exemple retournent dans son onglet)
const texte = (o = {}) => ({ txt: String(o.txt ?? "").slice(0, 300), y: borne(o.y, .03, .95, .4), x: borne(o.x, .1, .9, .5), taille: borne(o.taille, 28, 300, 84), police: POLICES[o.police] ? o.police : "titre", coul: /^#[0-9a-f]{6}$/i.test(o.coul) ? o.coul : "#FFFFFF", fond: !!o.fond, de: Math.round(borne(o.de, 0, 99, 0)), a: Math.round(borne(o.a, 0, 99, 0)), ...(typeof o.vign === "string" && o.vign.startsWith("data:image/jpeg") ? { vign: o.vign } : {}) });
// « Je décris » et « Je refais un exemple » ont chacun leurs textes, leur rythme et leur montage ; les plans et la musique sont communs
const PROPRE = ["textes", "durees", "pas", "mep", "bande", "attendus", "nom", "modele", "jx", "montage", "note"];
const modeDe = () => E.r.mode || (E.exemple || E.r.modele || E.r.durees ? "exemple" : "idee");
function changerMode(m) {
  const r = E.r, avant = modeDe(); r.mode = m; if (m === avant) return; const c = r.cote = r.cote || {}, v = c[m] || {}, neuf = vide(); c[avant] = Object.fromEntries(PROPRE.map(k => [k, r[k]]));
  for (const k of PROPRE) r[k] = v[k] ?? neuf[k]; delete c[m]; E.choix = null; E.vue = 0; E.pret = null; E.msg = "";
}
// applique une recette (modèle du Calendrier ou recette écrite par Claude) : seulement des réglages connus, les plans de Clara restent
function appliquer(m, nom, jx) {
  const r = E.r; r.textes = (Array.isArray(m.textes) ? m.textes : []).slice(0, 20).map(t => texte({ ...t, txt: String(t.txt ?? "").replace(/\{jx\}/g, jx ?? "…") }));
  r.mep = MEP[m.mep] ? m.mep : "plein"; r.pas = borne(m.pas, .25, 16, 2); r.bpm = borne(m.bpm, 50, 220, r.bpm); r.attendus = Math.round(borne(m.plans, 0, 60, 0));
  r.montage = null; r.durees = Array.isArray(m.durees) && m.durees.length ? m.durees.slice(0, 120).map(d => borne(d, .1, 30, 1)) : null; r.nom = String(nom || "").slice(0, 80); r.modele = ""; E.pret = null; garder();
}
function modele(id, jx) {
  const f = window.TENDANCES.formats.find(x => x.id === id); if (!f) return false; E.r = E.r || lire(); changerMode("exemple");
  if (E.r.textes.some(t => t.txt && !t.txt.includes("…")) && E.r.nom !== f.nom.replace("{jx}", jx) && !confirm("Remplacer les textes et le rythme de ta Fabrique par ce modèle ? Tes photos et vidéos restent.")) return false;
  appliquer(f.modele, f.nom.replace("{jx}", jx), jx); E.r.modele = id; E.r.jx = jx; lacherImages(); garder(); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; window.PHOTOS.del(KC).catch(() => {}); E.msg = `Modèle « ${E.r.nom} » prêt : ajoute tes plans et complète les « … »`; return true;
}

/* ---------- petits outils image ---------- */
const enBlob = (c, q = .88) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error("image impossible à préparer")), "image/jpeg", q));
function reduire(src, w, h, max) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; }
const images = new Map();
async function image(p, max) {
  const c = images.get(p.id); if (c && c.max >= max) { images.delete(p.id); images.set(p.id, c); return c.b; }
  const f = await window.PHOTOS.get(cleF((p.vid && p.t === "p" ? p.vid : p.id) + ":img")); if (!f) return null; let b = await createImageBitmap(f);
  if (max < 1920) { const t = reduire(b, b.width, b.height, max); b.close(); b = t; }
  images.set(p.id, { b, max }); while (images.size > (max < 1920 ? 60 : 6)) { const [k, v] = images.entries().next().value; images.delete(k); v.b.close ? v.b.close() : v.b.width = 0; } return b;
}
const viderImages = () => { for (const v of images.values()) v.b.close ? v.b.close() : v.b.width = 0; images.clear(); };

/* ---------- lecture de l'exemple ---------- */
// partie « Reel » d'une capture : en haut, 9:16 (sous le Reel, un iPhone montre encore la barre d'Instagram)
const hauteurReel = (w, h) => Math.min(h, w * 16 / 9);
const hex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
// point « de texte » : très clair, ou de couleur vive
const estVif = D => i => { const r = D[i], v = D[i + 1], u = D[i + 2], M = Math.max(r, v, u); return r * .3 + v * .59 + u * .11 > 200 || M > 165 && M - Math.min(r, v, u) > 95; };
function analyser(src, w, h) {
  const l = 270, hh = hauteurReel(w, h), ht = Math.round(l * hh / w), c = document.createElement("canvas"); c.width = l; c.height = ht;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(src, 0, 0, w, hh, 0, 0, l, ht); const D = g.getImageData(0, 0, l, ht).data, x0 = 20, x1 = Math.round(l * .84);
  // bandes noires en haut ET en bas → vidéo en bande
  const sombre = y => { let n = 0; for (let x = x0; x < x1; x++) { const i = (y * l + x) * 4; if (D[i] + D[i + 1] + D[i + 2] < 75) n++; } return n > (x1 - x0) * .8; };
  let a = Math.round(ht * .5), b = a; while (a > 0 && !(sombre(a) && sombre(a - 1) && sombre(a - 2))) a--; while (b < ht - 1 && !(sombre(b) && sombre(b + 1) && sombre(b + 2))) b++;
  const bande = a > ht * .12 && b < ht * .88 && b - a > ht * .15 && sombre(Math.round(a * .6)) ? [a / ht, b / ht] : null;
  // lignes de texte : beaucoup d'allers-retours entre une couleur vive ou très claire et le fond
  const vif = estVif(D), R = [];
  for (let y = Math.round(ht * .09); y < ht * .76; y++) { let t = 0, p = false; for (let x = x0; x < x1; x++) { const q = vif((y * l + x) * 4); if (q !== p) t++; p = q; } if (t >= 8) { const d = R[R.length - 1]; if (d && y - d.b <= 3) { d.b = y; d.t += t; } else R.push({ a: y, b: y, t }); } }
  const blocs = R.filter(z => z.b - z.a >= 6 && z.b - z.a < ht * .2).sort((p, q) => q.t / (q.b - q.a + 4) - p.t / (p.b - p.a + 4)).slice(0, 4).sort((p, q) => p.a - q.a);
  const textes = blocs.map(z => couleurEtVignette(c, g, vif, D, l, ht, z.a, z.b, x0, x1));
  c.width = 0; return { bande, textes };
}
function couleurEtVignette(c, g, vif, D, l, ht, a, b, x0, x1) {
  const S = new Map(); for (let y = a; y <= b; y++) for (let x = x0; x < x1; x++) { const i = (y * l + x) * 4; if (!vif(i)) continue; const k = (D[i] >> 5) * 64 + (D[i + 1] >> 5) * 8 + (D[i + 2] >> 5), s = S.get(k) || [0, 0, 0, 0]; s[0]++; s[1] += D[i]; s[2] += D[i + 1]; s[3] += D[i + 2]; S.set(k, s); }
  const m = [...S.values()].sort((p, q) => q[0] - p[0])[0] || [1, 255, 255, 255], v = document.createElement("canvas"), h = Math.min(ht, b - a + 14); v.width = l; v.height = h; v.getContext("2d").drawImage(c, 0, Math.max(0, a - 7), l, h, 0, 0, l, h);
  return texte({ y: (a + b) / 2 / ht, taille: Math.round((b - a) * 1920 / ht * 1.25), coul: hex(m[1] / m[0], m[2] / m[0], m[3] / m[0]), vign: v.toDataURL("image/jpeg", .6) });
}
// enregistrement d'écran : cherche les changements brusques d'image → durée de chaque plan
async function coupes(vd) {
  const aller = V.lecteur(vd), c = document.createElement("canvas"); c.width = 27; c.height = 40; const g = c.getContext("2d", { willReadFrequently: true }), fin = Math.min(60, vd.duration);
  const vue = async t => { await aller(t); const w = vd.videoWidth, h = hauteurReel(w, vd.videoHeight); g.drawImage(vd, w * .05, h * .1, w * .75, h * .65, 0, 0, 27, 40); return g.getImageData(0, 0, 27, 40).data; };
  const ecart = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (27 * 40 * 3); };
  const C = [0]; let p = await vue(.02), recents = [];
  for (let t = .12; t < fin; t += .1) {
    const q = await vue(t), e = ecart(p, q), moy = recents.length ? recents.reduce((a, b) => a + b, 0) / recents.length : 0;
    if (e > 20 && e > moy * 2.5 && t - C[C.length - 1] > .15) {   // coupe : on affine à une image près
      let av = p, mieux = 0, ou = t; for (const u of [t - .067, t - .033, t]) { const z = await vue(u), d = ecart(av, z); if (d > mieux) { mieux = d; ou = u; } av = z; } C.push(+ou.toFixed(3)); recents = [];
    } else { recents.push(e); if (recents.length > 6) recents.shift(); }
    p = q; if (Math.round(t * 10) % 10 === 1) message(`Recherche des coupes ${Math.round(t / fin * 100)} %…`);
  }
  const D = C.map((t, i) => +((C[i + 1] ?? fin) - t).toFixed(3)); return D.length > 1 && D[D.length - 1] < .1 ? D.slice(0, -1) : D;
}
async function choisirExemple(f) {
  if (E.occupe) return; E.occupe = true; arreter(); let vd = null, url = null;
  try {
    message("Lecture de l'exemple…"); let c, durees = null;
    if (/^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name)) {
      url = URL.createObjectURL(f); vd = await V.ouvrir(url); const D = await coupes(vd); if (D.length > 1) durees = D;
      await V.lecteur(vd)(Math.min(.6, vd.duration / 2)); c = reduire(vd, vd.videoWidth, vd.videoHeight, 1600);
    } else { const b = await createImageBitmap(f); c = reduire(b, b.width, b.height, 1600); b.close(); }
    const x = analyser(c, c.width, c.height); await window.PHOTOS.put(KC, await enBlob(c)); c.width = 0; await chargerExemple();
    changerMode("exemple"); const r = E.r; r.textes = x.textes; r.mep = x.bande ? "bande" : "plein"; if (x.bande) r.bande = x.bande; r.montage = null; lacherImages(); r.durees = durees; r.attendus = durees ? durees.length : 0; r.nom = "D'après ton exemple"; E.pret = null; garder();
    E.msg = `✅ ${x.textes.length ? x.textes.length + " zone(s) de texte repérée(s)" : "Aucun texte repéré : touche-le sur l'image"}${x.bande ? " · image en bande" : ""}${durees ? ` · ${durees.length} plans, coupes reprises` : ""}`;
  } catch (e) { console.error(e); E.msg = "⚠️ Exemple non lu : " + e.message; }
  if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); E.occupe = false; rendre();
}
async function chargerExemple() { if (E.exemple) URL.revokeObjectURL(E.exemple); const b = await window.PHOTOS.get(KC).catch(() => null); E.exemple = b ? URL.createObjectURL(b) : null; }

/* ---------- les plans de Clara ---------- */
async function ajouter(fichiers) {
  if (E.occupe) return; E.occupe = true; arreter(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const rates = []; let n = 0;
  for (const f of fichiers) {
    message(`Préparation ${++n}/${fichiers.length}…`); const id = Date.now().toString(36) + n, p = { id, deb: 0 }; let vd = null, url = null, c;
    try {
      if (/^video\//.test(f.type) || /\.(mov|mp4|m4v)$/i.test(f.name)) { p.t = "v"; url = URL.createObjectURL(f); vd = await V.ouvrir(url); p.dur = +vd.duration.toFixed(2); p.ar = vd.videoWidth / vd.videoHeight; p.deb = +Math.max(0, Math.min(p.dur * .25, p.dur - 4)).toFixed(1); await window.PHOTOS.put(cleF(id), f); await V.lecteur(vd)(p.deb + .05); c = reduire(vd, vd.videoWidth, vd.videoHeight, 1920); }
      else { const b = await createImageBitmap(f); p.t = "p"; p.ar = b.width / b.height; c = reduire(b, b.width, b.height, 1920); b.close(); }
      await window.PHOTOS.put(cleF(id + ":img"), await enBlob(c)); p.vign = reduire(c, c.width, c.height, 150).toDataURL("image/jpeg", .6); c.width = 0; E.r.plans.push(p); garder();
    } catch (e) { console.error(e); rates.push(e.name === "QuotaExceededError" ? "plus de place dans le navigateur" : e.message); }
    finally { if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); }
  }
  E.occupe = false; E.pret = null; oublierPlanches(); E.msg = `✅ ${fichiers.length - rates.length} plan(s) ajouté(s)` + (rates.length ? ` · ⚠️ ${rates.length} refusé(s) : ${rates[0]}` : ""); rendre();
}
async function supprimer(id) { oublierPlanches(); for (const c of [E.r, ...Object.values(E.r.cote || {})]) if (c.montage) { c.montage = c.montage.filter(q => q.id !== id && q.vid !== id); if (!c.montage.length) c.montage = null; } E.r.plans = E.r.plans.filter(p => p.id !== id); garder(); for (const k of [id, id + ":img"]) await window.PHOTOS.del(cleF(k)).catch(() => {}); images.delete(id); }

/* ---------- musique (sert à l'aperçu et aux coupes ; elle ne sort jamais du Studio) ---------- */
let audio = null;
const contexte = () => { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* vieux Safari */ } return audio || (audio = new (window.AudioContext || window.webkitAudioContext)()); };
const decoder = async f => contexte().decodeAudioData(await f.arrayBuffer());
// f = fichier, ou web = chanson trouvée par son nom (musique-web.js) : son extrait est relu en ligne, jamais enregistré
async function choisirMusique(f, web) {
  if (E.occupe) return; E.occupe = true; arreter();
  try {
    message("Lecture de la musique…"); if (web) f = await window.MUSIQUE.lire(web); const b = await decoder(f).catch(() => { throw new Error("ce fichier ne contient pas de son lisible"); });
    const x = await window.RYTHME.analyser(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).subarray(0, b.sampleRate * 360)), b.sampleRate, p => message(`Recherche du rythme ${p} %…`));
    if (x.temps.length < 12) throw new Error("extrait trop court, il faut au moins 10 secondes");
    const r = E.r; r.rythme = { nom: String(f.name || "musique").slice(0, 80), bpm: x.bpm, temps: x.temps.map(t => +t.toFixed(3)), mesure: x.mesure, duree: +x.duree.toFixed(1), energie: Z.energie(b, x.temps, x.mesure), ...(web ? { web: { nom: web.nom, artiste: web.artiste, url: web.url, lien: web.lien, dz: web.dz || 0 } } : {}) }; r.departMain = false; r.depart = Z.fort(r); E.son = b; E.pret = null; garder();
    await (web ? window.PHOTOS.del(KM) : window.PHOTOS.put(KM, f)).catch(() => {}); E.msg = `✅ ${x.bpm} battements par minute. Le passage le plus fort est choisi, tu peux le changer.`;
  } catch (e) { console.error(e); E.msg = "⚠️ Musique non ajoutée : " + e.message; }
  E.occupe = false; rendre();
}
async function son() { if (!E.r.rythme) return null; if (E.son) return E.son; const w = E.r.rythme.web, f = await (w ? window.MUSIQUE.lire(w) : window.PHOTOS.get(KM)).catch(() => null); return f ? E.son = await decoder(f).catch(() => null) : null; }
// musiques déjà choisies dans Reel recap
function dejaLa() { const L = new Map(); for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("ts-reel:")) try { const y = JSON.parse(localStorage.getItem(k)).rythme; if (y && y.temps && y.nom) L.set(y.nom, [y.nom, "reel:" + k.slice(8) + ":musique", y.web || null]); } catch { /* fiche illisible */ } } if (E.r.rythme) L.delete(E.r.rythme.nom); return [...L.values()]; }
const horloge = () => E.r.rythme ? window.TRAME.horloge(E.r.rythme, E.r.depart || 0, 0) : { debut: 0, sec: k => k * 60 / E.r.bpm, bpm: E.r.bpm };

/* ---------- montage par Claude ---------- */
function oublierPlanches() { if (E.planches) E.planches.forEach(q => URL.revokeObjectURL(q.url)); E.planches = null; }
// images fixes des plans montés (une par plan) : on enlève celles qui ne servent plus
function lacherImages() { const garde = new Set([E.r, ...Object.values(E.r.cote || {})].flatMap(c => c.montage || []).map(q => q.id)); for (const id of E.r.montes || []) if (!garde.has(id)) { window.PHOTOS.del(cleF(id + ":img")).catch(() => {}); images.delete(id); } E.r.montes = [...garde]; }
async function preparer() { oublierPlanches(); const F = await Z.planches(E.r.plans, { ouvrir: ouvrirVideo, fermer, image }, message); garder(); E.planches = F.map(f => ({ f, url: URL.createObjectURL(f) })); }
async function monter(L) {
  const r = E.r, M = [], parPlan = new Map(), base = Date.now().toString(36); r.montes = r.montes || []; let n = 0;
  L.forEach((q, i) => { const { vues, no, ...p } = q.p, d = { ...p, id: "m" + base + i, vid: p.id, n: q.n, z: q.z, x: q.x, y: q.y, plein: q.plein || p.plein, deb: 0 }; if (p.t === "v") { d.deb = +Math.max(0, Math.min(q.deb, p.dur - .2)).toFixed(2); if (!parPlan.has(p)) parPlan.set(p, []); parPlan.get(p).push(d); } M.push(d); });
  r.montage = M; let k = 0; const Q = horloge();   // un plan ne dépasse pas la fin de sa vidéo
  for (const d of M) { const s = Q.sec(k + d.n) - Q.sec(k); k += d.n; if (d.t === "v" && d.deb + s > d.dur) d.deb = +Math.max(0, d.dur - s - .05).toFixed(2); }
  for (const [p, D] of parPlan) { const v = await ouvrirVideo(p); if (!v) continue; try { for (const d of D) { message(`Montage ${++n}/${M.length}…`); await fixer(d, v); r.montes.push(d.id); } } finally { fermer(v); } }
  lacherImages(); E.choix = null; E.vue = 0; E.pret = null; garder();
}
async function fixer(p, v) { await v.lire(p.deb + .05); const c = reduire(v.vd, v.vd.videoWidth, v.vd.videoHeight, 1920); await window.PHOTOS.put(cleF(p.id + ":img"), await enBlob(c)); p.vign = reduire(c, c.width, c.height, 150).toDataURL("image/jpeg", .6); c.width = 0; images.delete(p.id); }
async function occuper(f) { if (E.occupe) return; E.occupe = true; arreter(); try { await f(); } catch (e) { console.error(e); E.msg = "⚠️ " + (e.message || e); } E.occupe = false; rendre(); }
const reponse = s => occuper(async () => {
  let m; try { m = Z.decouper(s); } catch { throw new Error("Réponse illisible : copie toute la réponse de Claude, de { à }."); }
  if (!Array.isArray(m.plans)) { if (!Array.isArray(m.textes)) throw new Error("Cette réponse ne contient pas de montage."); appliquer(m, m.nom || "Recette de Claude", null); lacherImages(); E.msg = "✅ Recette appliquée"; return; }
  const r = E.r; if (!r.plans.some(p => p.no)) r.plans.forEach((p, i) => p.no = i + 1); const { L, inconnus } = Z.plansDe(m, r); if (!L.length) throw new Error("Claude parle de plans qui ne sont pas ici. Prépare à nouveau les planches.");
  if (r.rythme && !r.departMain && Number.isFinite(+m.mesure) && +m.mesure >= 1) r.depart = Z.departDe(r, +m.mesure);
  r.textes = (Array.isArray(m.textes) ? m.textes : []).slice(0, 20).map(texte); r.mep = m.mep === "bande" ? "bande" : "plein"; r.durees = null; r.attendus = 0; r.modele = ""; r.nom = String(m.nom || "Montage de Claude").slice(0, 80); r.note = String(m.note || "").slice(0, 400);
  await monter(L); oublierPlanches(); E.msg = `✅ Monté : ${r.montage.length} plans, ${s1(montage().total)} s${inconnus ? ` · ${inconnus} plan(s) inconnu(s) ignoré(s)` : ""}. Touche « Voir le Reel ».`;
});
const consigne = () => Z.consigne(E.r, horloge());
// iPhone : la consigne est copiée et la feuille de partage s'ouvre avec les planches, dans le même geste
async function envoyer() {
  const F = E.planches.map(q => q.f), copie = navigator.clipboard ? navigator.clipboard.writeText(consigne()).then(() => true, () => false) : Promise.resolve(false);
  if (window.WEB && window.WEB.actif && navigator.canShare && navigator.canShare({ files: F })) { try { await navigator.share({ files: F }); } catch (e) { if (e.name !== "AbortError") { message("Partage impossible : " + e.message); return; } } }
  else for (const q of E.planches) { const a = document.createElement("a"); a.href = q.url; a.download = q.f.name; a.click(); await new Promise(r => setTimeout(r, 400)); }
  message(await copie ? "✅ Consigne copiée : colle-la dans Claude sous les planches, puis envoie." : "⚠️ Touche aussi « Copier la consigne ».");
}

/* ---------- montage : qui apparaît quand (en secondes) ---------- */
function montage() {
  const r = E.r, P = r.montage || r.plans, duo = r.mep === "duo" && !r.montage, nb = duo ? Math.ceil(P.length / 2) : P.length, D = r.montage ? null : r.durees, n = D ? D.length : Math.max(nb, 1), Q = horloge(), S = []; let k = 0, t = 0;
  for (let i = 0; i < n; i++) {
    const deb = t, j = nb ? i % nb : 0;
    if (D && !r.rythme) t += D[i]; else { k += r.montage ? P[i].n : D ? Math.max(.5, Math.round(D[i] * Q.bpm / 30) / 2) : r.pas; t = Q.sec(k); }   // avec une musique, chaque coupe tombe sur un temps ou un demi-temps
    S.push({ deb, fin: t, plans: !P.length ? [] : duo ? [P[j * 2], P[j * 2 + 1]].filter(Boolean) : [P[j]] });
  }
  return { S, total: t };
}
function cases() { const r = E.r; return r.mep === "duo" ? [[0, H / 2], [H / 2, H / 2]] : r.mep === "bande" ? [[r.bande[0] * H, (r.bande[1] - r.bande[0]) * H]] : [[0, H]]; }
function peindre(g, i, medias, repere) {
  g.fillStyle = "#000"; g.fillRect(0, 0, L, H); const S = montage().S[i], r = E.r;
  cases().forEach(([y, h], k) => { const p = S.plans[k], m = medias[k]; if (!p || !m) return; const mw = m.videoWidth || m.width, mh = m.videoHeight || m.height; if (!mw) return;
    const z = (r.mep === "plein" && p.ar > 1.05 && !p.plein ? Math.min : Math.max)(L / mw, h / mh) * (p.z || 1), w = mw * z, q = mh * z;
    g.save(); g.beginPath(); g.rect(0, y, L, h); g.clip(); g.drawImage(m, (L - w) * (w > L ? p.x ?? .5 : .5), y + (h - q) * (q > h ? p.y ?? .5 : .5), w, q); g.restore(); });
  r.textes.forEach((t, k) => { if (t.de && i + 1 < t.de || t.a && i + 1 > t.a) return; let s = t.txt.trim(); if (!s) { if (!repere) return; s = `(texte ${k + 1})`; } ecrire(g, t, s); });
}
function ecrire(g, t, s) {
  const [, fam, gras] = POLICES[t.police], maj = t.police === "titre", X = (t.x || .5) * L; g.save(); g.font = `${gras} ${t.taille}px ${fam}`; g.textAlign = "center"; g.textBaseline = "middle"; const lignes = [];
  for (const l of (maj ? s.toUpperCase() : s).split("\n")) { let u = ""; for (const m of l.split(" ")) { const v = u ? u + " " + m : m; if (u && g.measureText(v).width > 930) { lignes.push(u); u = m; } else u = v; } lignes.push(u); }
  const large = Math.max(...lignes.map(l => g.measureText(l).width)), px = large > 960 ? t.taille * 960 / large : t.taille, hl = px * (maj ? 1.08 : 1.22); g.font = `${gras} ${px}px ${fam}`; const y0 = t.y * H - (lignes.length - 1) * hl / 2;
  if (t.fond) { const [r, v, b] = [1, 3, 5].map(i => parseInt(t.coul.slice(i, i + 2), 16)); g.fillStyle = t.coul; lignes.forEach((l, i) => { const w = g.measureText(l).width + px * .7; if (l) { g.beginPath(); g.roundRect(X - w / 2, y0 + i * hl - hl * .56, w, hl * 1.12, px * .25); g.fill(); } }); g.fillStyle = r * .3 + v * .59 + b * .11 > 140 ? "#111" : "#fff"; }
  else { g.fillStyle = t.coul; g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 16 * g.getTransform().a; }
  lignes.forEach((l, i) => g.fillText(l, X, y0 + i * hl)); g.restore();
}
let polices = null; const chargerPolices = () => polices || (polices = Promise.all(Object.values(POLICES).map(([, f, w]) => document.fonts.load(`${w} 60px ${f}`, "Aéè 1").catch(() => {}))));

/* ---------- aperçu ---------- */
function arreter() { const l = E.lecture; if (!l) return; E.lecture = null; l.fini = true; cancelAnimationFrame(l.raf); try { if (l.src) l.src.stop(); } catch { /* déjà arrêtée */ } for (const p of l.v.values()) p.then(fermer); const b = E.main && E.main.querySelector("#fbJouer"); if (b) b.textContent = "▶︎ Voir le Reel"; }
const fermer = x => { if (x) { V.fermer(x.vd); URL.revokeObjectURL(x.url); } };
async function ouvrirVideo(p) { let url = null, vd = null; try { const f = await window.PHOTOS.get(cleF(p.vid || p.id)); if (!f) return null; url = URL.createObjectURL(f); vd = await V.ouvrir(url); return { vd, url, p, lire: V.lecteur(vd) }; } catch { if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); return null; } }
async function vue(i = E.vue || 0) {
  const c = E.main && E.main.querySelector("#fbToile"); if (!c) return; const S = montage().S; i = E.vue = Math.min(i, S.length - 1); E.main.querySelectorAll(".fb-nums button").forEach((x, k) => x.setAttribute("aria-pressed", k === i)); await chargerPolices(); const m = []; for (const p of S[i].plans) m.push(await image(p, 800).catch(() => null));
  if (E.lecture || !c.isConnected) return; const g = c.getContext("2d"), e = c.width / L; g.setTransform(e, 0, 0, e, 0, 0); peindre(g, i, m, true);
}
async function jouer() {
  arreter(); const ctx = E.r.rythme ? contexte() : null; if (ctx) ctx.resume().catch(() => {});   // dans le geste de Clara, sinon l'iPhone reste muet
  const l = E.lecture = { v: new Map(), pret: {}, fini: false }, { S, total } = montage(), b = E.main.querySelector("#fbJouer"), c = E.main.querySelector("#fbToile"); const [buf] = await Promise.all([son(), chargerPolices()]), P = E.r.montage || E.r.plans; let n = 0;
  for (const p of P) { if (l.fini) return; b.textContent = `Chargement ${++n}/${P.length}`; await image(p, 800).catch(() => null); }
  const preparer = i => { for (const [k, x] of [...l.v]) if (parseInt(k) < i) { l.v.delete(k); delete l.pret[k]; x.then(fermer); }
    for (const j of [i, i + 1, i + 2]) (S[j] ? S[j].plans : []).forEach((p, q) => { const k = j + ":" + q; if (p.t !== "v" || l.v.has(k)) return; l.v.set(k, ouvrirVideo(p).then(async x => { if (!x) return null; await V.aller(x.vd, Math.max(.01, p.deb)).catch(() => {}); if (l.v.has(k)) l.pret[k] = x; return x; })); }); };
  preparer(0); await Promise.race([Promise.all([...l.v.values()]), new Promise(r => setTimeout(r, 5000))]); if (l.fini) return;
  b.textContent = "◼︎ Arrêter"; const g = c.getContext("2d"), e = c.width / L, seconde = () => performance.now() / 1000; let i = 0, vu = -1, depart = seconde(), auSon = null;
  if (buf && ctx.state === "running") {
    const dep = ctx.currentTime + .08, retard = ctx.outputLatency || 0, vol = ctx.createGain(); auSon = () => ctx.currentTime - dep - retard; l.src = ctx.createBufferSource(); l.src.buffer = buf; l.src.connect(vol); vol.connect(ctx.destination); l.src.start(dep, horloge().debut, total);
    vol.gain.setValueAtTime(1, dep + Math.max(0, total - .4)); vol.gain.linearRampToValueAtTime(0, dep + total);
  } else if (E.r.rythme) message(buf ? "⚠️ Le son est bloqué : aperçu sans musique. Mets les autres applications en pause et réessaie." : E.r.rythme.web ? "⚠️ Extrait non chargé (internet ?) : aperçu sans musique." : "⚠️ Musique introuvable : choisis-la à nouveau.");
  const tour = () => { if (l.fini) return; let u = seconde() - depart; if (auSon) { if (ctx.state === "running") { u = auSon(); depart = seconde() - u; } else auSon = null; } const t = Math.max(0, u); if (t >= total) { arreter(); vue(0); return; } while (S[i].fin <= t) i++; if (i !== vu) { vu = i; preparer(i); }
    const m = S[i].plans.map((p, q) => { const x = l.pret[i + ":" + q]; if (x) { if (!x.lance) { x.lance = true; if (t - S[i].deb > .15) x.vd.currentTime = Math.min(p.deb + t - S[i].deb, Math.max(0, p.dur - .05)); x.vd.play().catch(() => {}); } if (x.vd.readyState >= 2 && !x.vd.seeking) return x.vd; } return (images.get(p.id) || {}).b; });
    g.setTransform(e, 0, 0, e, 0, 0); peindre(g, i, m, true); l.raf = requestAnimationFrame(tour); }; tour();
}

/* ---------- fabrication ---------- */
async function fabriquer() {
  const pts = E.r.textes.filter(t => t.txt.includes("…")).length; if (pts && !confirm(`${pts} texte(s) contiennent encore « … ». Fabriquer quand même ?`)) return;
  if (E.occupe) return; arreter(); E.occupe = true; E.pret = null; let ouvertes = [], seg = -1; const lacher = () => { ouvertes.forEach(fermer); ouvertes = []; };
  try {
    await chargerPolices(); viderImages(); const { S } = montage(), F = S.map(s => Math.round(s.fin * IPS)), total = F[F.length - 1]; let i = 0;
    const mp4 = await V.encoder(L, H, total, async (g, n) => {
      while (n >= F[i] && i < S.length - 1) i++; const n0 = i ? F[i - 1] : 0, m = [];
      if (seg !== i) { lacher(); seg = i; for (const p of S[i].plans) ouvertes.push(p.t === "v" ? await ouvrirVideo(p) : null); }
      for (const [k, p] of S[i].plans.entries()) { const x = ouvertes[k]; if (x) { await x.lire(p.deb + (n - n0 + .5) / IPS); m.push(x.vd); } else m.push(await image(p, 1920)); }
      g.setTransform(1, 0, 0, 1, 0, 0); peindre(g, i, m, false);
    }, p => message(`Fabrication ${p} % — garde le Studio affiché.`));
    E.pret = new File([mp4], "reel.mp4", { type: "video/mp4" }); E.msg = `✅ Reel prêt (${(total / IPS).toFixed(1).replace(".", ",")} s)`;
  } catch (e) { console.error(e); E.msg = "⚠️ Reel non fabriqué : " + (e.message || e); }
  lacher(); viderImages(); E.occupe = false; rendre();
}
async function partager() {
  const f = E.pret; if (!f) return; try { if (window.WEB && window.WEB.actif && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); message("✅ Reel téléchargé"); } } catch (e) { if (e.name !== "AbortError") message("Partage impossible : " + e.message); }
}

/* ---------- écran ---------- */
function message(t) { E.msg = t; const e = E.main && E.main.querySelector("#fbMsg"); if (e) e.textContent = t; }
const s1 = v => v.toFixed(1).replace(".", ",");
function ficheTexte(t, i, n) {
  const opt = (v, zero) => [`<option value="0">${zero}</option>`, ...Array.from({ length: Math.max(n, t.de, t.a) }, (_, k) => `<option value="${k + 1}" ${v === k + 1 ? "selected" : ""}>${k + 1}</option>`)].join("");
  return `<div class="rl-g">${t.vign ? `<img class="fb-v" src="${t.vign}" alt="Le texte ${i + 1} dans l'exemple">` : ""}<div class="field"><label class="lab" for="fbT${i}">Texte ${i + 1}</label><textarea id="fbT${i}" data-ft="${i}" data-c="txt" rows="2" placeholder="Tes mots">${esc(t.txt)}</textarea></div>
    <div class="seg">${Object.entries(POLICES).map(([k, [nom]]) => `<button type="button" data-fb="police" data-i="${i}" data-v="${k}" aria-pressed="${t.police === k}">${nom}</button>`).join("")}</div>
    <div class="fb-c">${[...new Set([...COULEURS, t.coul])].map(c => `<button type="button" data-fb="coul" data-i="${i}" data-v="${c}" aria-pressed="${t.coul === c}" aria-label="Couleur ${c}" style="background:${c}"></button>`).join("")}<label class="chk"><input type="checkbox" data-ft="${i}" data-c="fond" ${t.fond ? "checked" : ""}> Étiquette</label></div>
    <div class="fb-2"><div class="field"><label class="lab" for="fbY${i}">Hauteur</label><input type="range" id="fbY${i}" data-ft="${i}" data-c="y" min="0.05" max="0.92" step="0.005" value="${t.y}"></div><div class="field"><label class="lab" for="fbS${i}">Taille</label><input type="range" id="fbS${i}" data-ft="${i}" data-c="taille" min="32" max="260" step="2" value="${t.taille}"></div></div>
    <div class="fb-2"><div class="field"><label class="lab" for="fbD${i}">Du plan</label><select id="fbD${i}" data-ft="${i}" data-c="de">${opt(t.de, "début")}</select></div><div class="field"><label class="lab" for="fbA${i}">Au plan</label><select id="fbA${i}" data-ft="${i}" data-c="a">${opt(t.a, "fin")}</select></div></div>
    <div class="row-btns"><button type="button" class="btn" data-fb="supprT" data-i="${i}">Supprimer ce texte</button></div></div>`;
}
function fichePlan(p, i, P) {
  if (E.r.montage && !p.vid) return `<div class="rl-fiche"><div class="row-btns"><button type="button" class="btn" data-fb="ajoutM">＋ Mettre dans le montage</button><button type="button" class="btn" data-fb="supprP">Supprimer</button></div></div>`;
  return `<div class="rl-fiche">${p.vid ? `<div class="field"><span class="lab">Temps de musique</span><div class="seg">${[...new Set([.5, 1, 2, 4, 8, p.n])].sort((a, b) => a - b).map(n => `<button type="button" data-fb="duree" data-v="${n}" aria-pressed="${p.n === n}">${n === .5 ? "½" : String(n).replace(".", ",")}</button>`).join("")}</div></div>` : ""}${p.t === "v" ? `<div class="field"><label class="lab" for="fbDeb">Début du passage : <span id="fbDebT">${s1(p.deb)}</span> s sur ${s1(p.dur)}</label><input type="range" id="fbDeb" data-fp="deb" min="0" max="${Math.max(0, p.dur - .5).toFixed(1)}" step="0.1" value="${p.deb}"></div>` : ""}
    <div class="field"><label class="lab" for="fbZ">Zoom</label><input type="range" id="fbZ" data-fp="z" min="1" max="4" step="0.01" value="${p.z || 1}"></div>
    <div class="fb-2"><div class="field"><label class="lab" for="fbX">Gauche / droite</label><input type="range" id="fbX" data-fp="x" min="0" max="1" step="0.01" value="${p.x ?? .5}"></div><div class="field"><label class="lab" for="fbH">Haut / bas</label><input type="range" id="fbH" data-fp="y" min="0" max="1" step="0.01" value="${p.y ?? .5}"></div></div>
    <div class="row-btns"><button type="button" class="btn" data-fb="avant" ${i ? "" : "disabled"}>← Avant</button><button type="button" class="btn" data-fb="apres" ${i < P.length - 1 ? "" : "disabled"}>Après →</button>${E.r.mep === "plein" && p.ar > 1.05 ? `<button type="button" class="btn" data-fb="plein">${p.plein ? "Image entière" : "Remplir l'écran"}</button>` : ""}<button type="button" class="btn" data-fb="supprP">${p.vid ? "Retirer du montage" : "Supprimer"}</button></div></div>`;
}
// montre un plan où ce texte est visible (l'aperçu suit le texte que Clara règle)
function montrer(t) { if (!t) return; const v = E.vue || 0; if (t.de && v + 1 < t.de) E.vue = t.de - 1; else if (t.a && v + 1 > t.a) E.vue = t.de ? t.de - 1 : t.a - 1; }
function rendre() {
  if (!E.main || !E.main.querySelector(".fb")) return; dessinerEcran();
}
const mmss = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
function tuiles(P) {
  return `<div class="rl-plans">${P.map((p, i) => `<button type="button" class="rl-p" data-fb="plan" data-v="${p.id}" aria-pressed="${p.id === E.choix}" aria-label="Plan ${i + 1}"><img src="${p.vign}" alt=""><i>${p.t === "v" ? "▶︎ " : ""}${i + 1}</i></button>`).join("")}</div>${P.map((p, i) => p.id === E.choix ? fichePlan(p, i, P) : "").join("")}`;
}
function dessinerEcran() {
  const web = window.WEB && window.WEB.actif, mode = modeDe();
  arreter(); const r = E.r, M = montage(), y = scrollY, nb = r.plans.length, F = window.TENDANCES.formats, D = mode === "exemple" && !E.exemple && F.find(f => f.id === r.modele), manque = Math.max(0, r.attendus * (r.mep === "duo" && r.durees ? 2 : 1) - nb);
  E.main.innerHTML = `<div class="fb rl rl-duo"><div class="rl-gauche ep"><div class="ep-in">
    <div class="fb-haut">${mode === "exemple" && E.exemple ? `<figure><div class="fb-ex"><img id="fbEx" src="${E.exemple}" alt="Ton exemple"></div><figcaption class="note">L'exemple</figcaption></figure>` : D ? `<figure><div class="fb-ex">${window.EXEMPLE.html(D, "fbDemo")}</div><figcaption class="note">L'exemple, dessiné</figcaption></figure>` : ""}<figure><canvas id="fbToile" width="540" height="960" role="img" aria-label="Aperçu de ton Reel"></canvas><figcaption class="note">Le tien · ${s1(M.total)} s</figcaption></figure></div>
    <div class="row-btns rl-centre"><button type="button" class="btn primary" id="fbJouer" data-fb="jouer" ${nb ? "" : "disabled"}>▶︎ Voir le Reel</button></div>
    <p class="xp-status rl-msg" id="fbMsg" role="status">${esc(E.msg)}</p>${M.S.length > 1 ? `<div class="fb-nums" role="group" aria-label="Voir un plan">${M.S.slice(0, 24).map((_, i) => `<button type="button" data-fb="voir" data-v="${i}" aria-label="Voir le plan ${i + 1}" aria-pressed="${i === (E.vue || 0)}">${i + 1}</button>`).join("")}</div>` : ""}</div></div><div class="rl-droite">
    <div class="panel"><h3>1 · Mon idée</h3><div class="seg">${[["idee", "Je décris"], ["exemple", "Je refais un exemple"]].map(([k, n]) => `<button type="button" data-fb="mode" data-v="${k}" aria-pressed="${mode === k}">${n}</button>`).join("")}</div>
${mode === "idee" ? `<div class="field"><label class="lab" for="fbIdee">Décris ton Reel avec tes mots</label><textarea id="fbIdee" rows="4" maxlength="3000" placeholder="Ex. : 10 secondes, je prépare mon sac la veille, plans très courts, puis un long plan du lac. Texte au début : « veille de sortie longue »">${esc(r.idee)}</textarea></div>` : `      <div class="row-btns"><label class="btn ${E.exemple || r.nom ? "" : "primary"}" for="fbExemple">${E.exemple ? "Changer d'exemple" : "Glisser une capture ou un enregistrement"}</label><input type="file" id="fbExemple" accept="image/*,video/*" hidden>${E.exemple ? `<button type="button" class="btn" data-fb="sansEx">Retirer l'exemple</button>` : ""}</div>
      <p class="note"><b>Capture d'écran :</b> je reprends la place, la taille et la couleur des textes. <b>Enregistrement d'écran :</b> je reprends aussi le rythme des coupes, qu'une image seule ne montre pas. Coupe-le d'abord dans Photos pour ne garder que le Reel.${E.exemple ? " Il manque un texte ? Touche-le sur l'exemple." : ""}</p>
      <div class="field"><label class="lab" for="fbModele">Ou partir d'un format</label><select id="fbModele"><option value="">${r.nom && !E.exemple ? esc(r.nom) : "Choisir…"}</option>${F.map(f => `<option value="${f.id}">${esc(f.nom.replace(", J-{jx}", ""))}</option>`).join("")}</select></div>`}</div>
    <div class="panel"><h3>2 · Mes plans (${nb})</h3><div class="row-btns"><label class="btn ${nb ? "" : "primary"}" for="fbPlans">＋ Choisir dans ma galerie</label><input type="file" id="fbPlans" accept="image/*,video/*" multiple hidden></div><p class="note">Prends tout en vrac, sans trier : photos et vidéos.</p>
      ${D && !r.montage ? `<p class="note"><b>À filmer, dans cet ordre.</b> Une photo ou une vidéo par numéro. Touche une ligne pour voir le plan.</p>${window.EXEMPLE.liste(D, "fbListe")}` : ""}${manque && !r.montage ? `<p class="note">Ce modèle est prévu pour ${r.attendus} plans : il en manque ${manque}${r.durees && nb ? " (les tiens sont répétés en attendant)" : ""}.</p>` : ""}
      ${tuiles(r.plans)}</div>
    <div class="panel"><h3>3 · La musique</h3>${window.MUSIQUE.html("fabrique")}<div class="row-btns"><label class="btn" for="fbMusique">Ou un fichier</label><input type="file" id="fbMusique" accept="audio/*,video/*,.m4a,.mp3,.wav" hidden>${r.rythme ? `<button type="button" class="btn" data-fb="sansMus">Retirer</button>` : ""}</div>${dejaLa().length ? `<div class="row-btns">${dejaLa().map(([n, k]) => `<button type="button" class="btn" data-fb="reprendre" data-v="${esc(k)}" data-n="${esc(n)}">♪ ${esc(n)}</button>`).join("")}</div>` : ""}
      ${r.rythme ? `<p class="note"><b>${esc(r.rythme.nom)}</b> · ${r.rythme.bpm} bpm. Tu l'entends dans l'aperçu, le MP4 sort sans le son. ${r.rythme.web ? `Dans Instagram, cherche cette chanson et cale-la à l'oreille sur le passage entendu ici. ${window.MUSIQUE.credit(r.rythme.web)}` : `Dans Instagram, fais-la démarrer à <b>${mmss(horloge().debut)}</b>.`}</p><div class="field"><label class="lab" for="fbDepart">Le Reel commence à <span id="fbDepartT">${mmss(horloge().debut)}</span> dans ${r.rythme.web ? "l'extrait" : "la musique"}</label><input type="range" id="fbDepart" min="0" max="${Math.max(0, r.rythme.duree - 8).toFixed(1)}" step="0.5" value="${r.depart}"></div><div class="row-btns"><button type="button" class="btn" data-fb="fort">Passage le plus fort</button></div>` : `<p class="note">Tape le nom, ou colle un lien Spotify : j'utilise un extrait de 30 secondes pour l'aperçu et le rythme. Un fichier donne la chanson entière.</p>`}
      ${r.montage ? "" : `<details ${r.rythme ? "" : "open"}><summary>Régler le rythme moi-même</summary>${r.durees ? `<p class="note">${r.modele ? "Coupes du modèle" : "Coupes reprises de l'exemple"} : ${r.durees.length} plans, ${s1(M.total)} s. ${r.modele ? "Choisis une musique rythmée." : "Utilise la même musique, au même passage, pour que ça tombe juste."}</p><div class="row-btns"><button type="button" class="btn" data-fb="regulier">Mettre un rythme régulier</button></div>`
      : `${r.rythme ? "" : `<div class="fb-2"><div class="field"><label class="lab" for="fbBpm">Battements par minute</label><input type="number" id="fbBpm" inputmode="decimal" min="50" max="220" step="0.1" value="${r.bpm}"></div><div class="field"><span class="lab">Ou à l'oreille</span><button type="button" class="btn" id="fbTape">Taper le rythme</button></div></div>`}<div class="field"><span class="lab">Temps de musique par plan</span><div class="seg">${[...new Set([.5, 1, 2, 4, 8, r.pas])].sort((a, b) => a - b).map(n => `<button type="button" data-fb="pas" data-v="${n}" aria-pressed="${r.pas === n}">${n === .5 ? "½" : n}</button>`).join("")}</div></div><p class="note">Un plan dure ${s1(r.pas * 60 / horloge().bpm)} s.${r.rythme ? "" : " Pour le tempo d'une chanson, cherche « titre + bpm » sur internet."}</p>`}</details>`}</div>
    <div class="panel"><h3>4 · Le montage</h3>${r.montage ? `${r.note ? `<p class="note"><b>Claude :</b> ${esc(r.note)}</p>` : ""}<p class="note">${r.montage.length} plans, ${s1(M.total)} s. Touche un plan pour changer son moment, sa durée ou sa place.</p>${tuiles(r.montage)}<div class="row-btns"><button type="button" class="btn" data-fb="sansMontage">Annuler ce montage</button></div>` : ""}
      ${E.planches ? `<div class="fb-pl">${E.planches.map((q, i) => `<img src="${q.url}" alt="Planche ${i + 1}">`).join("")}</div><ol class="fb-pas"><li><b>Envoie</b> ${web ? "les planches : choisis Claude dans la feuille de partage" : "les planches : elles se téléchargent, glisse-les dans Claude"}. La consigne se copie toute seule.</li><li>Dans Claude, <b>colle</b> et envoie. Puis <b>copie</b> sa réponse.</li><li>Reviens ici et <b>colle la réponse</b>.</li></ol><div class="row-btns"><button type="button" class="btn primary" data-fb="envoyer">1 · Envoyer à Claude</button><button type="button" class="btn" data-fb="consigne">Copier la consigne</button></div>` : `<div class="row-btns"><button type="button" class="btn ${nb && !r.montage ? "primary" : ""}" data-fb="planches" ${nb ? "" : "disabled"}>${r.montage ? "Redemander à Claude" : "Faire monter par Claude"}</button><button type="button" class="btn" data-fb="rapide" ${nb ? "" : "disabled"}>Montage rapide, sans Claude</button></div>`}
      <div class="row-btns"><button type="button" class="btn ${E.planches ? "primary" : ""}" data-fb="coller">${E.planches ? "2 · " : ""}Coller la réponse de Claude</button></div><details id="fbMain"><summary>Coller à la main</summary><div class="field"><textarea id="fbRecette" aria-label="Réponse de Claude" placeholder='{"plans":[…]}'></textarea></div><button type="button" class="btn" data-fb="recette">Utiliser cette réponse</button></details>
      <p class="note">Claude reçoit de petites images fixes de tes plans et ton idée, seulement quand tu les envoies. Tes vidéos et ta musique restent ici. Pour corriger, dis-lui ce qui ne va pas dans la même conversation, puis colle sa nouvelle réponse.</p>
      <div class="field"><span class="lab">Mise en page</span><div class="seg">${Object.entries(MEP).filter(([k]) => k !== "duo" || !r.montage).map(([k, n]) => `<button type="button" data-fb="mep" data-v="${k}" aria-pressed="${r.mep === k}">${n}</button>`).join("")}</div></div></div>
    <div class="panel"><h3>5 · Mes textes (${r.textes.length})</h3>${r.textes.map((t, i) => ficheTexte(t, i, M.S.length)).join("")}<div class="row-btns"><button type="button" class="btn" data-fb="texte">＋ Ajouter un texte</button></div></div>
    <div class="panel"><h3>6 · Mon Reel</h3><div class="row-btns"><button type="button" class="btn ${E.pret ? "" : "primary"}" data-fb="fabriquer" ${nb ? "" : "disabled"}>Fabriquer le Reel</button>${E.pret ? `<button type="button" class="btn primary" data-fb="partager">${window.WEB && window.WEB.actif ? "Enregistrer dans Photos" : "Télécharger"}</button>` : ""}<button type="button" class="btn" data-fb="vider">Tout recommencer</button></div>
      <p class="note">Le MP4 sort sans le son : ajoute la musique dans Instagram${r.rythme && !r.rythme.web ? `, à partir de ${mmss(horloge().debut)}` : ", en la faisant partir sur un temps fort"}. Il est fabriqué dans ton appareil.</p></div></div></div>`;
  scrollTo(0, y); vue(); if (D && E.main.querySelector("#fbDemo")) window.EXEMPLE.monter(E.main.querySelector("#fbDemo"), D, r.jx ?? "…", E.main.querySelector("#fbListe"));
}
function afficher(main) {
  E.main = main; E.r = E.r || lire(); document.querySelector("#info").textContent = "Décris un Reel, choisis tes plans et ta musique : Claude monte"; dessinerEcran();
  if (!E.exemple) chargerExemple().then(() => { if (E.exemple) rendre(); }); if (main.dataset.fb0) return; main.dataset.fb0 = "1"; brancher(main);
}
function brancher(main) {
  const change = () => { E.pret = null; garder(); }, ok = () => { change(); rendre(); }, plan = () => [...E.r.plans, ...(E.r.montage || [])].find(p => p.id === E.choix);
  main.addEventListener("click", async e => {
    if (e.target.id === "fbEx" && !E.occupe) {   // touche un texte sur l'exemple → une zone de texte au même endroit, de la même couleur
      const im = e.target, b = im.getBoundingClientRect(), w = im.naturalWidth, h = im.naturalHeight, hh = hauteurReel(w, h), py = (e.clientY - b.top) / b.height * h; if (py > hh) return;
      const c = document.createElement("canvas"), l = 270, ht = Math.round(l * hh / w); c.width = l; c.height = ht; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, w, hh, 0, 0, l, ht); const y = Math.round(py / hh * ht), D = g.getImageData(0, 0, l, ht).data;
      const t = couleurEtVignette(c, g, estVif(D), D, l, ht, Math.max(0, y - 9), Math.min(ht - 1, y + 9), 20, Math.round(l * .84)); t.taille = 84; t.y = borne(py / hh, .05, .92, .4); E.r.textes.push(t); E.msg = `Texte ${E.r.textes.length} ajouté : écris-le plus bas`; ok(); return;
    }
    const b = e.target.closest("[data-fb]"); if (!b || E.occupe) return; const d = b.dataset, r = E.r, t = r.textes[+d.i], p = plan();
    switch (d.fb) {
      case "jouer": E.lecture ? (arreter(), vue()) : jouer().catch(err => { arreter(); message("Aperçu impossible : " + err.message); }); break;
      case "police": t.police = d.v; montrer(t); ok(); break; case "coul": t.coul = d.v; montrer(t); ok(); break; case "supprT": r.textes.splice(+d.i, 1); ok(); break;
      case "texte": r.textes.push(texte({ y: .4 })); ok(); break; case "mep": r.mep = d.v; ok(); break; case "pas": r.pas = +d.v; ok(); break; case "regulier": r.durees = null; r.attendus = 0; ok(); break;
      case "plan": E.choix = E.choix === d.v ? null : d.v; { const k = montage().S.findIndex(s => s.plans.some(x => x.id === d.v)); if (k >= 0) E.vue = k; } rendre(); break;
      case "voir": if (E.lecture) arreter(); vue(+d.v); break;
      case "avant": case "apres": { const P = r.montage || r.plans, i = P.indexOf(p), j = i + (d.fb === "avant" ? -1 : 1); if (p && i >= 0 && P[j]) { [P[i], P[j]] = [P[j], P[i]]; E.vue = j; ok(); } } break;
      case "plein": p.plein = !p.plein; ok(); break; case "supprP": if (p) { E.choix = null; if (p.vid) { r.montage = r.montage.filter(q => q !== p); if (!r.montage.length) r.montage = null; lacherImages(); } else await supprimer(p.id); ok(); } break;
      case "mode": changerMode(d.v); ok(); break; case "duree": p.n = +d.v; ok(); break;
      case "ajoutM": occuper(async () => { const q = { ...p, id: "m" + Date.now().toString(36), vid: p.id, n: 2 }; delete q.vues; delete q.no; if (q.t === "v") { const v = await ouvrirVideo(p); if (v) try { await fixer(q, v); } finally { fermer(v); } } r.montage.push(q); (r.montes = r.montes || []).push(q.id); E.choix = q.id; E.vue = r.montage.length - 1; E.pret = null; garder(); }); break;
      case "planches": occuper(async () => { await preparer(); E.msg = `✅ ${E.planches.length} planche(s) prête(s) : envoie-les à Claude`; }); break;
      case "rapide": occuper(async () => { if (r.plans.some(q => !q.no || q.t === "v" && !q.vues)) { await preparer(); oublierPlanches(); } const L = Z.rapide(r); if (!L.length) throw new Error("aucun moment assez net"); r.note = ""; r.durees = null; r.attendus = 0; r.modele = ""; if (r.mep === "duo") r.mep = "plein"; await monter(L); E.msg = `✅ Monté sans Claude : ${r.montage.length} plans, ${s1(montage().total)} s`; }); break;
      case "envoyer": envoyer(); break; case "consigne": navigator.clipboard.writeText(consigne()).then(() => message("✅ Consigne copiée"), () => message("⚠️ Copie refusée par le navigateur")); break;
      case "coller": { let x = ""; try { x = await navigator.clipboard.readText(); } catch { /* refusé : on colle à la main */ } if (x.includes("{")) reponse(x); else { message("Colle la réponse de Claude dans le cadre, puis touche « Utiliser cette réponse »."); main.querySelector("#fbMain").open = true; main.querySelector("#fbRecette").focus(); } break; }
      case "recette": reponse(main.querySelector("#fbRecette").value); break;
      case "sansMontage": r.montage = null; r.note = ""; E.choix = null; lacherImages(); ok(); break;
      case "fort": r.departMain = true; r.depart = Z.fort(r); ok(); break; case "sansMus": r.bpm = r.rythme.bpm; r.rythme = null; r.depart = 0; E.son = null; await window.PHOTOS.del(KM).catch(() => {}); ok(); break;
      case "reprendre": { const y = dejaLa().find(q => q[1] === d.v); if (y && y[2]) { choisirMusique(null, y[2]); break; } const f = await window.PHOTOS.get(d.v).catch(() => null); if (f) choisirMusique(new File([f], d.n, { type: f.type })); else message("⚠️ Cette musique n'est plus dans le Studio : choisis-la à nouveau."); break; }
      case "sansEx": await window.PHOTOS.del(KC).catch(() => {}); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; ok(); break;
      case "fabriquer": fabriquer(); break; case "partager": partager(); break;
      case "vider": if (confirm("Tout recommencer ? L'idée, l'exemple, les plans, la musique et les textes de la Fabrique sont retirés du Studio (pas de ta galerie, ni de Reel recap).")) { r.montage = null; r.cote = {}; lacherImages(); for (const x of [...r.plans]) await supprimer(x.id); await window.PHOTOS.del(KM).catch(() => {}); E.son = null; await window.PHOTOS.del(KC).catch(() => {}); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; E.r = vide(); E.choix = null; E.vue = 0; E.msg = ""; ok(); } break;
    }
  });
  main.addEventListener("pointerdown", e => { if (e.target.id !== "fbTape" || E.occupe) return; e.preventDefault(); const d = E.tapes, t = e.timeStamp / 1000; if (d.length && t - d[d.length - 1] > 2) d.length = 0; d.push(t); e.target.textContent = d.length < 8 ? `Encore (${d.length}/8)` : "Continue ou arrête-toi"; clearTimeout(E.tFin);
    E.tFin = setTimeout(() => { try { if (d.length < 8) throw new Error("tape au moins 8 fois"); E.r.bpm = window.RYTHME.tape(d); E.msg = `✅ ${E.r.bpm} battements par minute`; } catch (x) { E.msg = "Rythme : " + x.message; } d.length = 0; ok(); }, 1600); });
  main.addEventListener("input", e => { const d = e.target.dataset, v = e.target.value; if (e.target.id === "fbIdee") { E.r.idee = v; garder(); } if (e.target.id === "fbDepart") { E.r.depart = +v; E.r.departMain = true; change(); main.querySelector("#fbDepartT").textContent = mmss(horloge().debut); } if (d.ft && d.c !== "fond" && e.target.tagName !== "SELECT") { const t = E.r.textes[+d.ft]; t[d.c] = d.c === "txt" ? v : +v; montrer(t); change(); if (!E.lecture) vue(); } if (d.fp) { const p = plan(); p[d.fp] = +v; change(); if (d.fp === "deb") main.querySelector("#fbDebT").textContent = s1(p.deb); else if (!E.lecture) vue(); } });
  main.addEventListener("change", async e => {
    const x = e.target, d = x.dataset;
    if (x.id === "fbExemple") { const f = x.files[0]; x.value = ""; if (f) choisirExemple(f); } if (x.id === "fbMusique") { const f = x.files[0]; x.value = ""; if (f) choisirMusique(f); } if (x.id === "fbDepart") ok(); if (x.id === "fbPlans") { const f = [...x.files]; x.value = ""; if (f.length) ajouter(f); }
    if (x.id === "fbModele" && x.value) { const j = Math.max(0, Math.round((Date.parse("2027-06-06") - Date.now()) / 864e5)); modele(x.value, j); rendre(); } if (x.id === "fbBpm") { E.r.bpm = borne(x.value, 50, 220, 120); ok(); }
    if (d.ft && (d.c === "fond" || x.tagName === "SELECT")) { E.r.textes[+d.ft][d.c] = d.c === "fond" ? x.checked : +x.value; montrer(E.r.textes[+d.ft]); ok(); }
    if (d.fp === "deb") { const p = plan(), v = await ouvrirVideo(p); if (v) { try { await fixer(p, v); } finally { fermer(v); } ok(); } }
  });
  main.addEventListener("focusin", e => { const d = e.target.dataset; if (d.ft && !E.lecture) { montrer(E.r.textes[+d.ft]); vue(); } });
  // glisser-déposer (Mac) : sur la page de la Fabrique, le premier fichier devient l'exemple s'il n'y en a pas encore
  main.addEventListener("dragover", e => { if (main.querySelector(".fb")) e.preventDefault(); });
  main.addEventListener("drop", e => { if (!main.querySelector(".fb")) return; e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /^(image|video)\//.test(x.type)); if (f.length) E.r.mode === "exemple" && !E.exemple && f.length === 1 ? choisirExemple(f[0]) : ajouter(f); });
}
window.MUSIQUE.cibles.fabrique = choisirMusique;
window.FABRIQUE = { afficher, quitter: () => { arreter(); if (E.main && E.main.querySelector(".fb")) window.MUSIQUE.silence(); }, modele, ecrire, polices: chargerPolices };
})();
