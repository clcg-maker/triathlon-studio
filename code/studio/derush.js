// À quoi sert ce fichier : aider Claude à monter un Reel à partir des plans de Clara (onglet « Fabrique à Reel »).
// 1) planches : quelques petites images tirées de chaque vidéo, numérotées (V3 · 4,5 s), réunies sur une ou plusieurs grandes images ;
// 2) consigne : l'idée de Clara, le rythme de la musique et la forme de réponse attendue ;
// 3) lire : la réponse de Claude → une liste de plans (quelle vidéo, à partir de quand, combien de temps de musique).
// Rien ne part tout seul : c'est Clara qui envoie les planches à Claude. Les vidéos, le son et la musique ne partent jamais.
(() => {
"use strict";
const LARGE = 1500, HAUT = 1500, AIRE = 45000, ETI = 26, MAX = 150, fr = v => v.toFixed(1).replace(".", ",");
const nomDe = p => (p.t === "v" ? "V" : "P") + p.no;

/* ---------- planches ---------- */
// netteté (contours) et lumière d'une petite image
function mesurer(c) {
  const l = 96, h = Math.max(8, Math.round(l * c.height / c.width)), k = document.createElement("canvas"); k.width = l; k.height = h; const g = k.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, l, h);
  const D = g.getImageData(0, 0, l, h).data, Y = new Float32Array(l * h); let lum = 0, net = 0; for (let i = 0; i < Y.length; i++) lum += Y[i] = D[i * 4] * .3 + D[i * 4 + 1] * .59 + D[i * 4 + 2] * .11;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < l - 1; x++) { const i = y * l + x, v = 4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - l] - Y[i + l]; net += v * v; } return { lum: lum / Y.length, net: net / Y.length };
}
const petite = (m, w, h) => { const z = Math.sqrt(AIRE / (w * h)), c = document.createElement("canvas"); c.width = Math.round(w * z); c.height = Math.round(h * z); c.getContext("2d").drawImage(m, 0, 0, c.width, c.height); return c; };
async function planches(plans, { ouvrir, fermer, image }, dire) {
  const F = [], veut = plans.map(p => p.t === "v" ? Math.min(14, Math.max(3, Math.round(p.dur / 1.2))) : 1), trop = Math.min(1, MAX / veut.reduce((a, b) => a + b, 0)); let c, g, x, y, ht;
  const clore = async () => { if (!c) return; const f = document.createElement("canvas"); f.width = LARGE; f.height = y + ht; f.getContext("2d").drawImage(c, 0, 0); const b = await new Promise(r => f.toBlob(r, "image/jpeg", .82)); f.width = c.width = 0; c = null; if (!b) throw new Error("planche impossible à préparer"); F.push(new File([b], `planche-${F.length + 1}.jpg`, { type: "image/jpeg" })); };
  const poser = async (im, nom, alerte) => {
    if (c && x + im.width > LARGE) { x = 0; y += ht + 6; ht = 0; } if (c && y + im.height + ETI > HAUT) await clore();
    if (!c) { c = document.createElement("canvas"); c.width = LARGE; c.height = HAUT + 60; g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.font = "700 19px Arial,sans-serif"; g.textBaseline = "middle"; x = y = ht = 0; }
    g.fillStyle = alerte ? "#C00000" : "#000"; g.fillText(alerte ? `${nom} ${alerte}` : nom, x + 2, y + ETI / 2, im.width - 4); g.drawImage(im, x, y + ETI); x += im.width + 6; ht = Math.max(ht, im.height + ETI); im.width = 0;
  };
  for (const [i, p] of plans.entries()) {
    dire(`Je regarde tes plans ${i + 1}/${plans.length}…`); p.no = i + 1; p.vues = [];
    if (p.t !== "v") { const m = await image(p, 800).catch(() => null); if (m) await poser(petite(m, m.width, m.height), nomDe(p), ""); continue; }
    const v = await ouvrir(p); if (!v) continue; const n = Math.max(2, Math.floor(veut[i] * trop)), L = [];
    try { for (let j = 0; j < n; j++) { const t = +(p.dur * (j + .5) / n).toFixed(1); await v.lire(t); const im = petite(v.vd, v.vd.videoWidth, v.vd.videoHeight); L.push({ t, im, ...mesurer(im) }); } } finally { fermer(v); }
    const med = L.map(q => q.net).sort((a, b) => a - b)[L.length >> 1];
    for (const q of L) { const al = q.lum < 24 ? "sombre" : q.net < med * .35 ? "flou" : ""; p.vues.push([q.t, al ? 0 : 1, Math.round(q.net)]); await poser(q.im, `${nomDe(p)} · ${fr(q.t)} s`, al); }
  }
  await clore(); if (!F.length) throw new Error("aucun plan lisible"); return F;
}

/* ---------- consigne pour Claude ---------- */
function consigne(r, Q) {
  const ry = r.rythme, vus = r.plans.filter(p => p.no), pas = 60 / Q.bpm, L = [];
  L.push("Monte mon Reel Instagram (vertical, sans parole) à partir de mes plans. Les images jointes sont des planches : de petites images fixes tirées de mes plans. Chaque étiquette donne le plan et l'instant, par exemple « V3 · 4,5 s ». « flou » et « sombre » (en rouge) sont à éviter.", "",
    "MON IDÉE", (r.idee || "").trim() || "Pas d'idée précise : propose le montage le plus fort avec ces plans.", "", "MES PLANS", ...vus.map(p => p.t === "v" ? `${nomDe(p)} : vidéo de ${fr(p.dur)} s, ${p.ar > 1.05 ? "horizontale" : "verticale"}` : `${nomDe(p)} : photo ${p.ar > 1.05 ? "horizontale" : "verticale"}`), "", "LA MUSIQUE", `${Q.bpm} battements par minute : 1 temps = ${pas.toFixed(3)} s, 1 mesure = 4 temps.`);
  if (ry && ry.energie) {
    const m = mesureDe(r); L.push("Intensité de chaque mesure, de 1 (calme) à 9 (fort) :", ry.energie.map((e, i) => `m${i + 1}:${e}`).join(" "));
    if (ry.web) L.push(`C'est un extrait de ${Math.round(ry.duree)} secondes : le Reel doit finir avant la fin de l'extrait.`);
    L.push(r.departMain ? `J'ai choisi le passage : le Reel commence à la mesure ${m}. Garde "mesure": ${m}.` : `Choisis la mesure où le Reel commence, pour que le meilleur moment tombe sur une montée ou un passage fort. Il doit rester assez de musique après.`);
  } else L.push("Je n'ai pas de fichier : cale-toi sur ce tempo.");
  L.push("", "TON TRAVAIL", "1. Dérushe : regarde tous les plans, garde seulement les bons moments (nets, vivants, utiles à mon idée). Tu peux prendre plusieurs moments d'une même vidéo, et laisser des plans de côté.",
    "2. Monte : une image forte dès le début, un ordre qui raconte mon idée, des tailles de plan qui changent, pas deux images semblables à la suite. Des coupes courtes quand la musique est forte, plus longues quand elle est calme.",
    "3. Chaque plan dure un multiple de 0,5 temps. Durée totale : celle que je demande, sinon entre 7 et 15 secondes. Un plan ne doit pas dépasser la fin de sa vidéo.",
    "4. Textes : seulement mes mots, repris de mon idée. N'invente aucun ressenti, aucun chiffre, aucune phrase à ma place. S'il faut un texte que je n'ai pas donné, écris « … ». Aucun texte est très bien aussi.", "",
    "TA RÉPONSE : uniquement ce JSON, dans un bloc de code, sans rien autour.",
    `{"nom":"titre court du montage","mesure":1,"mep":"plein","plans":[{"v":"V1","deb":3.2,"temps":2},{"v":"V2","deb":0.5,"temps":1}],"textes":[{"txt":"mes mots","de":1,"a":2,"y":0.35,"taille":100,"police":"titre","coul":"#FFFFFF","fond":false}],"note":"en une ou deux phrases : ce que tu as choisi, et le plan qui manque s'il en manque un"}`,
    `Précisions : "deb" = seconde de départ dans la vidéo (0 pour une photo). "temps" = durée en temps de musique, de 0.5 à 16. "mep" = "plein" ou "bande" (image au milieu, noir au-dessus et en dessous). Pour un plan horizontal, ajoute "plein":true s'il doit remplir l'écran, avec "x" de 0 (gauche) à 1 (droite) pour garder le sujet dans le cadre. "z" = zoom de 1 à 2. Textes : "de" et "a" = du plan n° … au plan n° … de ton montage ; "y" = hauteur de 0.12 à 0.72 ; "police" = titre, simple, main ou serif ; "taille" de 50 à 200 ; couleurs préférées #FFFFFF, #F3E3A0, #C8412F, #CFDDEE.`);
  return L.join("\n");
}
// mesure (à partir de 1) où commence le passage choisi, et l'inverse
const mesureDe = r => { const { temps: T, mesure: m } = r.rythme; let b = 0; while (m + b * 4 + 4 < T.length && T[m + b * 4] < (r.depart || 0) - .15) b++; return b + 1; };
const departDe = (r, n) => { const { temps: T, mesure: m } = r.rythme, b = Math.max(0, Math.min(Math.floor((T.length - 5 - m) / 4), Math.round(n) - 1)); return T[m + b * 4]; };
// intensité de chaque mesure (1 à 9)
function energie(b, temps, m) {
  const D = b.getChannelData(0), sr = b.sampleRate, E = []; for (let i = m; i + 4 < temps.length; i += 4) { let s = 0, n = 0; for (let k = Math.floor(temps[i] * sr), f = Math.min(D.length, Math.floor(temps[i + 4] * sr)); k < f; k += 7) { s += D[k] * D[k]; n++; } E.push(Math.sqrt(s / Math.max(1, n))); }
  const bas = Math.min(...E), haut = Math.max(...E); return E.map(e => haut - bas < haut * .08 ? 5 : 1 + Math.round(8 * (e - bas) / (haut - bas)));
}
// passage fort : la plus grande montée ; on part une mesure avant
function fort(r) {
  const e = r.rythme.energie, moy = (a, b) => { const s = e.slice(Math.max(0, a), b); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : 0; }; let mieux = 0, ou = 1; const T = r.rythme.temps, reste = Math.min(14, r.rythme.duree / 2);   // il faut garder assez de musique pour le Reel
  for (let i = 1; i + 4 <= e.length && r.rythme.duree - T[r.rythme.mesure + (i - 1) * 4] >= reste; i++) { const v = moy(i, i + 4) * 1.2 - moy(i - 2, i); if (v > mieux + .01) { mieux = v; ou = i; } } return departDe(r, ou);
}

/* ---------- réponse de Claude → plans ---------- */
const borne = (v, a, b, d) => v !== null && v !== "" && Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d;
function decouper(s) { const t = s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1); try { return JSON.parse(t); } catch { return JSON.parse(t.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, "$1")); } }
// → [{ p: plan de Clara, deb, n (temps), z, x, y, plein }] ; un plan inconnu est ignoré et compté
function plansDe(m, r) {
  const L = []; let inconnus = 0;
  for (const q of m.plans.slice(0, 80)) { const no = +((/\d+/.exec(String(q && q.v)) || [])[0]), p = r.plans.find(x => x.no === no); if (!p) { inconnus++; continue; }
    L.push({ p, deb: borne(q.deb, 0, 1e5, 0), n: Math.max(.5, Math.round(borne(q.temps, .5, 16, 2) * 2) / 2), z: borne(q.z, 1, 4, 1), x: borne(q.x, 0, 1, .5), y: borne(q.y, 0, 1, .5), plein: q.plein === true }); }
  return { L, inconnus };
}
// montage simple, sans Claude : les moments les plus nets, dans l'ordre des plans, plus rapide quand la musique est forte
function rapide(r) {
  const C = r.plans.map(p => p.t === "v" ? (p.vues || []).filter(v => v[1]).sort((a, b) => b[2] - a[2]).map(v => ({ p, deb: v[0] })) : [{ p, deb: 0 }]), e = r.rythme && r.rythme.energie, m0 = e ? mesureDe(r) - 1 : 0, D = []; let k = 0; const nb = C.reduce((a, c) => a + c.length, 0), but = Math.max(16, Math.min(32, r.plans.length * 2));
  for (let b = 0; k < but; b++) { const v = e ? e[Math.min(e.length - 1, m0 + b)] : 5; for (const d of v >= 7 ? [1, 1, 1, 1] : v >= 4 ? [2, 2] : [4]) { D.push(d); k += d; } }
  const pris = []; for (let t = 0; pris.length < Math.min(D.length, nb) && t < 20; t++) C.forEach((c, i) => { if (c[t] && pris.length < D.length) pris.push({ ...c[t], i }); });
  return pris.sort((a, b) => a.i - b.i || a.deb - b.deb).map((q, i) => ({ p: q.p, deb: q.deb, n: D[i], z: 1, x: .5, y: .5, plein: false }));
}
window.DERUSH = { planches, consigne, energie, fort, departDe, decouper, plansDe, rapide };
})();
