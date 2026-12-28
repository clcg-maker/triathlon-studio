// À quoi sert ce fichier : l'onglet « Fabrique à Reel » : remonter un Reel dans le style d'un exemple.
// 1) Clara glisse une capture d'écran (le style : textes, couleurs, cadrage) ou un enregistrement d'écran (en plus : le rythme des coupes) ;
// 2) le Studio repère les textes et les coupes, ici même, sans rien envoyer ; Clara corrige ;
// 3) elle met SES plans et SES mots ; le MP4 est fabriqué dans l'appareil (video-mp4.js), sans le son.
// L'image et les vidéos de l'exemple ne sont jamais reprises dans le Reel : elles servent seulement de modèle.
(() => {
"use strict";
const L = 1080, H = 1920, IPS = 30, V = window.VIDEO_TEL, K = "ts-fabrique", KC = "fab:exemple";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const POLICES = { titre: ["Titre", '"Clara Gothic Rounded","Anton",sans-serif', 400], simple: ["Simple", '"Inter",sans-serif', 700], main: ["Manuscrit", '"Mynerve",cursive', 400], serif: ["Élégant", '"Instrument Serif",serif', 400] };
const COULEURS = ["#FFFFFF", "#F3E3A0", "#C8412F", "#7A0E13", "#CFDDEE", "#111111"], MEP = { plein: "Plein écran", bande: "Bande", duo: "Deux images" };
const vide = () => ({ plans: [], textes: [], bpm: 120, pas: 2, durees: null, mep: "plein", bande: [.29, .71], attendus: 0, nom: "" });
const E = { main: null, r: null, msg: "", occupe: false, choix: null, pret: null, lecture: null, exemple: null, tapes: [] };
const borne = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d;
const cleF = id => "fab:" + id, garder = () => { try { localStorage.setItem(K, JSON.stringify(E.r)); } catch { E.msg = "⚠️ Mémoire du navigateur pleine."; } };
const lire = () => { try { return Object.assign(vide(), JSON.parse(localStorage.getItem(K))); } catch { return vide(); } };
const texte = (o = {}) => ({ txt: String(o.txt ?? "").slice(0, 300), y: borne(o.y, .03, .95, .4), x: borne(o.x, .1, .9, .5), taille: borne(o.taille, 28, 300, 84), police: POLICES[o.police] ? o.police : "titre", coul: /^#[0-9a-f]{6}$/i.test(o.coul) ? o.coul : "#FFFFFF", fond: !!o.fond, de: Math.round(borne(o.de, 0, 99, 0)), a: Math.round(borne(o.a, 0, 99, 0)), ...(typeof o.vign === "string" && o.vign.startsWith("data:image/jpeg") ? { vign: o.vign } : {}) });
// applique une recette (modèle du Calendrier ou recette écrite par Claude) : seulement des réglages connus, les plans de Clara restent
function appliquer(m, nom, jx) {
  const r = E.r; r.textes = (Array.isArray(m.textes) ? m.textes : []).slice(0, 20).map(t => texte({ ...t, txt: String(t.txt ?? "").replace(/\{jx\}/g, jx ?? "…") }));
  r.mep = MEP[m.mep] ? m.mep : "plein"; r.pas = borne(m.pas, .25, 16, 2); r.bpm = borne(m.bpm, 50, 220, r.bpm); r.attendus = Math.round(borne(m.plans, 0, 60, 0));
  r.durees = Array.isArray(m.durees) && m.durees.length ? m.durees.slice(0, 120).map(d => borne(d, .1, 30, 1)) : null; r.nom = String(nom || "").slice(0, 80); r.modele = ""; E.pret = null; garder();
}
function modele(id, jx) {
  const f = window.TENDANCES.formats.find(x => x.id === id); if (!f) return false; E.r = E.r || lire();
  if (E.r.textes.some(t => t.txt && !t.txt.includes("…")) && E.r.nom !== f.nom.replace("{jx}", jx) && !confirm("Remplacer les textes et le rythme de ta Fabrique par ce modèle ? Tes photos et vidéos restent.")) return false;
  appliquer(f.modele, f.nom.replace("{jx}", jx), jx); E.r.modele = id; E.r.jx = jx; garder(); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; window.PHOTOS.del(KC).catch(() => {}); E.msg = `Modèle « ${E.r.nom} » prêt : ajoute tes plans et complète les « … »`; return true;
}

/* ---------- petits outils image ---------- */
const enBlob = (c, q = .88) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error("image impossible à préparer")), "image/jpeg", q));
function reduire(src, w, h, max) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); return c; }
const images = new Map();
async function image(p, max) {
  const c = images.get(p.id); if (c && c.max >= max) { images.delete(p.id); images.set(p.id, c); return c.b; }
  const f = await window.PHOTOS.get(cleF(p.id + ":img")); if (!f) return null; let b = await createImageBitmap(f);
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
    const r = E.r; r.textes = x.textes; r.mep = x.bande ? "bande" : "plein"; if (x.bande) r.bande = x.bande; r.durees = durees; r.attendus = durees ? durees.length : 0; r.nom = "D'après ton exemple"; E.pret = null; garder();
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
  E.occupe = false; E.pret = null; E.msg = `✅ ${fichiers.length - rates.length} plan(s) ajouté(s)` + (rates.length ? ` · ⚠️ ${rates.length} refusé(s) : ${rates[0]}` : ""); rendre();
}
async function supprimer(id) { E.r.plans = E.r.plans.filter(p => p.id !== id); garder(); for (const k of [id, id + ":img"]) await window.PHOTOS.del(cleF(k)).catch(() => {}); images.delete(id); }

/* ---------- montage : qui apparaît quand (en secondes) ---------- */
function montage() {
  const r = E.r, P = r.plans, duo = r.mep === "duo", nb = duo ? Math.ceil(P.length / 2) : P.length, n = r.durees ? r.durees.length : Math.max(nb, 1), pas = r.pas * 60 / r.bpm, S = []; let t = 0;
  for (let i = 0; i < n; i++) { const d = r.durees ? r.durees[i] : pas, j = nb ? i % nb : 0; S.push({ deb: t, fin: t += d, plans: !P.length ? [] : duo ? [P[j * 2], P[j * 2 + 1]].filter(Boolean) : [P[j]] }); }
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
function arreter() { const l = E.lecture; if (!l) return; E.lecture = null; l.fini = true; cancelAnimationFrame(l.raf); for (const p of l.v.values()) p.then(fermer); const b = E.main && E.main.querySelector("#fbJouer"); if (b) b.textContent = "▶︎ Voir le Reel"; }
const fermer = x => { if (x) { V.fermer(x.vd); URL.revokeObjectURL(x.url); } };
async function ouvrirVideo(p) { let url = null, vd = null; try { const f = await window.PHOTOS.get(cleF(p.id)); if (!f) return null; url = URL.createObjectURL(f); vd = await V.ouvrir(url); return { vd, url, p, lire: V.lecteur(vd) }; } catch { if (vd) V.fermer(vd); if (url) URL.revokeObjectURL(url); return null; } }
async function vue(i = E.vue || 0) {
  const c = E.main && E.main.querySelector("#fbToile"); if (!c) return; const S = montage().S; i = E.vue = Math.min(i, S.length - 1); E.main.querySelectorAll(".fb-nums button").forEach((x, k) => x.setAttribute("aria-pressed", k === i)); await chargerPolices(); const m = []; for (const p of S[i].plans) m.push(await image(p, 800).catch(() => null));
  if (E.lecture || !c.isConnected) return; const g = c.getContext("2d"), e = c.width / L; g.setTransform(e, 0, 0, e, 0, 0); peindre(g, i, m, true);
}
async function jouer() {
  arreter(); const l = E.lecture = { v: new Map(), pret: {}, fini: false }, { S, total } = montage(), b = E.main.querySelector("#fbJouer"), c = E.main.querySelector("#fbToile"); await chargerPolices(); let n = 0;
  for (const p of E.r.plans) { if (l.fini) return; b.textContent = `Chargement ${++n}/${E.r.plans.length}`; await image(p, 800).catch(() => null); }
  const preparer = i => { for (const [k, x] of [...l.v]) if (parseInt(k) < i) { l.v.delete(k); delete l.pret[k]; x.then(fermer); }
    for (const j of [i, i + 1]) (S[j] ? S[j].plans : []).forEach((p, q) => { const k = j + ":" + q; if (p.t !== "v" || l.v.has(k)) return; l.v.set(k, ouvrirVideo(p).then(async x => { if (!x) return null; await V.aller(x.vd, Math.max(.01, p.deb)).catch(() => {}); if (l.v.has(k)) l.pret[k] = x; return x; })); }); };
  preparer(0); await Promise.race([Promise.all([...l.v.values()]), new Promise(r => setTimeout(r, 5000))]); if (l.fini) return;
  b.textContent = "◼︎ Arrêter"; const g = c.getContext("2d"), e = c.width / L, t0 = performance.now(); let i = 0, vu = -1;
  const tour = () => { if (l.fini) return; const t = (performance.now() - t0) / 1000; if (t >= total) { arreter(); vue(0); return; } while (S[i].fin <= t) i++; if (i !== vu) { vu = i; preparer(i); }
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
function fichePlan(p, i) {
  return `<div class="rl-fiche">${p.t === "v" ? `<div class="field"><label class="lab" for="fbDeb">Début du passage : <span id="fbDebT">${s1(p.deb)}</span> s sur ${s1(p.dur)}</label><input type="range" id="fbDeb" data-fp="deb" min="0" max="${Math.max(0, p.dur - .5).toFixed(1)}" step="0.1" value="${p.deb}"></div>` : ""}
    <div class="field"><label class="lab" for="fbZ">Zoom</label><input type="range" id="fbZ" data-fp="z" min="1" max="4" step="0.01" value="${p.z || 1}"></div>
    <div class="fb-2"><div class="field"><label class="lab" for="fbX">Gauche / droite</label><input type="range" id="fbX" data-fp="x" min="0" max="1" step="0.01" value="${p.x ?? .5}"></div><div class="field"><label class="lab" for="fbH">Haut / bas</label><input type="range" id="fbH" data-fp="y" min="0" max="1" step="0.01" value="${p.y ?? .5}"></div></div>
    <div class="row-btns"><button type="button" class="btn" data-fb="avant" ${i ? "" : "disabled"}>← Avant</button><button type="button" class="btn" data-fb="apres" ${i < E.r.plans.length - 1 ? "" : "disabled"}>Après →</button>${E.r.mep === "plein" && p.ar > 1.05 ? `<button type="button" class="btn" data-fb="plein">${p.plein ? "Image entière" : "Remplir l'écran"}</button>` : ""}<button type="button" class="btn" data-fb="supprP">Supprimer</button></div></div>`;
}
// montre un plan où ce texte est visible (l'aperçu suit le texte que Clara règle)
function montrer(t) { if (!t) return; const v = E.vue || 0; if (t.de && v + 1 < t.de) E.vue = t.de - 1; else if (t.a && v + 1 > t.a) E.vue = t.de ? t.de - 1 : t.a - 1; }
function rendre() {
  if (!E.main || !E.main.querySelector(".fb")) return; dessinerEcran();
}
function dessinerEcran() {
  arreter(); const r = E.r, M = montage(), y = scrollY, nb = r.plans.length, F = window.TENDANCES.formats, D = !E.exemple && F.find(f => f.id === r.modele), manque = Math.max(0, r.attendus * (r.mep === "duo" && r.durees ? 2 : 1) - nb);
  E.main.innerHTML = `<div class="fb rl rl-duo"><div class="rl-gauche ep"><div class="ep-in">
    <div class="fb-haut">${E.exemple ? `<figure><div class="fb-ex"><img id="fbEx" src="${E.exemple}" alt="Ton exemple"></div><figcaption class="note">L'exemple</figcaption></figure>` : D ? `<figure><div class="fb-ex">${window.EXEMPLE.html(D, "fbDemo")}</div><figcaption class="note">L'exemple, dessiné</figcaption></figure>` : ""}<figure><canvas id="fbToile" width="540" height="960" role="img" aria-label="Aperçu de ton Reel"></canvas><figcaption class="note">Le tien · ${s1(M.total)} s</figcaption></figure></div>
    <div class="row-btns rl-centre"><button type="button" class="btn primary" id="fbJouer" data-fb="jouer" ${nb ? "" : "disabled"}>▶︎ Voir le Reel</button></div>
    <p class="xp-status rl-msg" id="fbMsg" role="status">${esc(E.msg)}</p>${M.S.length > 1 ? `<div class="fb-nums" role="group" aria-label="Voir un plan">${M.S.slice(0, 24).map((_, i) => `<button type="button" data-fb="voir" data-v="${i}" aria-label="Voir le plan ${i + 1}" aria-pressed="${i === (E.vue || 0)}">${i + 1}</button>`).join("")}</div>` : ""}</div></div><div class="rl-droite">
    <div class="panel"><h3>1 · L'exemple à refaire</h3>
      <div class="row-btns"><label class="btn ${E.exemple || r.nom ? "" : "primary"}" for="fbExemple">${E.exemple ? "Changer d'exemple" : "Glisser une capture ou un enregistrement"}</label><input type="file" id="fbExemple" accept="image/*,video/*" hidden>${E.exemple ? `<button type="button" class="btn" data-fb="sansEx">Retirer l'exemple</button>` : ""}</div>
      <p class="note"><b>Capture d'écran :</b> je reprends la place, la taille et la couleur des textes. <b>Enregistrement d'écran :</b> je reprends aussi le rythme des coupes, qu'une image seule ne montre pas. Coupe-le d'abord dans Photos pour ne garder que le Reel.${E.exemple ? " Il manque un texte ? Touche-le sur l'exemple." : ""}</p>
      <div class="field"><label class="lab" for="fbModele">Ou partir d'un format</label><select id="fbModele"><option value="">${r.nom && !E.exemple ? esc(r.nom) : "Choisir…"}</option>${F.map(f => `<option value="${f.id}">${esc(f.nom.replace(", J-{jx}", ""))}</option>`).join("")}</select></div>
      <details><summary>Coller une recette de Claude</summary><p class="note">Pour un résultat plus fidèle, envoie ta capture à Claude dans la conversation et demande « fais-moi la recette de ce Reel ». Colle sa réponse ici. (Dans ce cas, la capture est envoyée à Claude.)</p><div class="field"><textarea id="fbRecette" aria-label="Recette" placeholder='{"textes":[…]}'></textarea></div><button type="button" class="btn" data-fb="recette">Utiliser cette recette</button></details></div>
    <div class="panel"><h3>2 · Mes plans (${nb})</h3><div class="row-btns"><label class="btn ${nb ? "" : "primary"}" for="fbPlans">＋ Ajouter photos et vidéos</label><input type="file" id="fbPlans" accept="image/*,video/*" multiple hidden></div>
      ${D ? `<p class="note"><b>À filmer, dans cet ordre.</b> Une photo ou une vidéo par numéro. Touche une ligne pour voir le plan.</p>${window.EXEMPLE.liste(D, "fbListe")}` : ""}${manque ? `<p class="note">Ce modèle est prévu pour ${r.attendus} plans : il en manque ${manque}${r.durees && nb ? " (les tiens sont répétés en attendant)" : ""}.</p>` : ""}
      <div class="rl-plans">${r.plans.map((p, i) => `<button type="button" class="rl-p" data-fb="plan" data-v="${p.id}" aria-pressed="${p.id === E.choix}" aria-label="Plan ${i + 1}"><img src="${p.vign}" alt=""><i>${p.t === "v" ? "▶︎ " : ""}${i + 1}</i></button>`).join("")}</div>
      ${r.plans.map((p, i) => p.id === E.choix ? fichePlan(p, i) : "").join("")}
      <div class="field"><span class="lab">Mise en page</span><div class="seg">${Object.entries(MEP).map(([k, n]) => `<button type="button" data-fb="mep" data-v="${k}" aria-pressed="${r.mep === k}">${n}</button>`).join("")}</div></div></div>
    <div class="panel"><h3>3 · Mes textes (${r.textes.length})</h3>${r.textes.map((t, i) => ficheTexte(t, i, M.S.length)).join("")}<div class="row-btns"><button type="button" class="btn" data-fb="texte">＋ Ajouter un texte</button></div></div>
    <div class="panel"><h3>4 · Le rythme</h3>${r.durees ? `<p class="note">${r.modele ? "Coupes du modèle" : "Coupes reprises de l'exemple"} : ${r.durees.length} plans, ${s1(M.total)} s. ${r.modele ? "Choisis une musique rythmée." : "Utilise la même musique, au même passage, pour que ça tombe juste."}</p><div class="row-btns"><button type="button" class="btn" data-fb="regulier">Mettre un rythme régulier</button></div>`
      : `<div class="fb-2"><div class="field"><label class="lab" for="fbBpm">Battements par minute</label><input type="number" id="fbBpm" inputmode="decimal" min="50" max="220" step="0.1" value="${r.bpm}"></div><div class="field"><span class="lab">Ou à l'oreille</span><button type="button" class="btn" id="fbTape">Taper le rythme</button></div></div><div class="field"><span class="lab">Temps de musique par plan</span><div class="seg">${[...new Set([.5, 1, 2, 4, 8, r.pas])].sort((a, b) => a - b).map(n => `<button type="button" data-fb="pas" data-v="${n}" aria-pressed="${r.pas === n}">${n === .5 ? "½" : n}</button>`).join("")}</div></div><p class="note">Un plan dure ${s1(r.pas * 60 / r.bpm)} s. Pour le tempo d'une chanson, cherche « titre + bpm » sur internet.</p>`}</div>
    <div class="panel"><h3>5 · Mon Reel</h3><div class="row-btns"><button type="button" class="btn ${E.pret ? "" : "primary"}" data-fb="fabriquer" ${nb ? "" : "disabled"}>Fabriquer le Reel</button>${E.pret ? `<button type="button" class="btn primary" data-fb="partager">${window.WEB && window.WEB.actif ? "Enregistrer dans Photos" : "Télécharger"}</button>` : ""}<button type="button" class="btn" data-fb="vider">Tout recommencer</button></div>
      <p class="note">Le MP4 sort sans le son : ajoute la musique dans Instagram, en la faisant partir sur un temps fort. Rien n'est envoyé en ligne.</p></div></div></div>`;
  scrollTo(0, y); vue(); if (D) window.EXEMPLE.monter(E.main.querySelector("#fbDemo"), D, r.jx ?? "…", E.main.querySelector("#fbListe"));
}
function afficher(main) {
  E.main = main; E.r = E.r || lire(); document.querySelector("#info").textContent = "Refais un Reel qui te plaît, avec tes plans et tes mots"; dessinerEcran();
  if (!E.exemple) chargerExemple().then(() => { if (E.exemple) rendre(); }); if (main.dataset.fb0) return; main.dataset.fb0 = "1"; brancher(main);
}
function brancher(main) {
  const change = () => { E.pret = null; garder(); }, ok = () => { change(); rendre(); }, plan = () => E.r.plans.find(p => p.id === E.choix);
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
      case "avant": case "apres": { const i = r.plans.indexOf(p), j = i + (d.fb === "avant" ? -1 : 1); if (p && r.plans[j]) { [r.plans[i], r.plans[j]] = [r.plans[j], r.plans[i]]; ok(); } } break;
      case "plein": p.plein = !p.plein; ok(); break; case "supprP": if (p) { E.choix = null; await supprimer(p.id); ok(); } break;
      case "recette": try { const s = main.querySelector("#fbRecette").value, m = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)); if (!Array.isArray(m.textes)) throw 0; appliquer(m, m.nom || "Recette de Claude", null); E.msg = "✅ Recette appliquée"; rendre(); } catch { message("⚠️ Recette illisible : copie toute la réponse de Claude, de { à }."); } break;
      case "sansEx": await window.PHOTOS.del(KC).catch(() => {}); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; ok(); break;
      case "fabriquer": fabriquer(); break; case "partager": partager(); break;
      case "vider": if (confirm("Tout recommencer ? L'exemple, les plans et les textes de la Fabrique sont retirés du Studio (pas de ta galerie, ni de Reel recap).")) { for (const x of [...r.plans]) await supprimer(x.id); await window.PHOTOS.del(KC).catch(() => {}); if (E.exemple) URL.revokeObjectURL(E.exemple); E.exemple = null; E.r = vide(); E.choix = null; E.vue = 0; E.msg = ""; ok(); } break;
    }
  });
  main.addEventListener("pointerdown", e => { if (e.target.id !== "fbTape" || E.occupe) return; e.preventDefault(); const d = E.tapes, t = e.timeStamp / 1000; if (d.length && t - d[d.length - 1] > 2) d.length = 0; d.push(t); e.target.textContent = d.length < 8 ? `Encore (${d.length}/8)` : "Continue ou arrête-toi"; clearTimeout(E.tFin);
    E.tFin = setTimeout(() => { try { if (d.length < 8) throw new Error("tape au moins 8 fois"); E.r.bpm = window.RYTHME.tape(d); E.msg = `✅ ${E.r.bpm} battements par minute`; } catch (x) { E.msg = "Rythme : " + x.message; } d.length = 0; ok(); }, 1600); });
  main.addEventListener("input", e => { const d = e.target.dataset, v = e.target.value; if (d.ft && d.c !== "fond" && e.target.tagName !== "SELECT") { const t = E.r.textes[+d.ft]; t[d.c] = d.c === "txt" ? v : +v; montrer(t); change(); if (!E.lecture) vue(); } if (d.fp) { const p = plan(); p[d.fp] = +v; change(); if (d.fp === "deb") main.querySelector("#fbDebT").textContent = s1(p.deb); else if (!E.lecture) vue(); } });
  main.addEventListener("change", async e => {
    const x = e.target, d = x.dataset;
    if (x.id === "fbExemple") { const f = x.files[0]; x.value = ""; if (f) choisirExemple(f); } if (x.id === "fbPlans") { const f = [...x.files]; x.value = ""; if (f.length) ajouter(f); }
    if (x.id === "fbModele" && x.value) { const j = Math.max(0, Math.round((Date.parse("2027-06-06") - Date.now()) / 864e5)); modele(x.value, j); rendre(); } if (x.id === "fbBpm") { E.r.bpm = borne(x.value, 50, 220, 120); ok(); }
    if (d.ft && (d.c === "fond" || x.tagName === "SELECT")) { E.r.textes[+d.ft][d.c] = d.c === "fond" ? x.checked : +x.value; montrer(E.r.textes[+d.ft]); ok(); }
    if (d.fp === "deb") { const p = plan(), v = await ouvrirVideo(p); if (v) { try { await v.lire(p.deb + .05); const c = reduire(v.vd, v.vd.videoWidth, v.vd.videoHeight, 1920); await window.PHOTOS.put(cleF(p.id + ":img"), await enBlob(c)); p.vign = reduire(c, c.width, c.height, 150).toDataURL("image/jpeg", .6); images.delete(p.id); } finally { fermer(v); } ok(); } }
  });
  main.addEventListener("focusin", e => { const d = e.target.dataset; if (d.ft && !E.lecture) { montrer(E.r.textes[+d.ft]); vue(); } });
  // glisser-déposer (Mac) : sur la page de la Fabrique, le premier fichier devient l'exemple s'il n'y en a pas encore
  main.addEventListener("dragover", e => { if (main.querySelector(".fb")) e.preventDefault(); });
  main.addEventListener("drop", e => { if (!main.querySelector(".fb")) return; e.preventDefault(); const f = [...e.dataTransfer.files].filter(x => /^(image|video)\//.test(x.type)); if (f.length) !E.exemple && f.length === 1 ? choisirExemple(f[0]) : ajouter(f); });
}
window.FABRIQUE = { afficher, quitter: arreter, modele, ecrire, polices: chargerPolices };
})();
