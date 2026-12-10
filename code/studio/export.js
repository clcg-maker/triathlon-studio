// À quoi sert ce fichier : exporter une page du carrousel en image PNG 1080 × 1350.
// Comment : la page est recopiée avec son style et ses polices dans une image SVG,
// puis dessinée sur une toile (canvas) et enregistrée en PNG.
// Les éléments propres au Studio (cadres « vide », jauge vide, sélection) sont retirés.
// Enregistrement : dans exports/ via le mini-serveur du Studio, sinon dans Téléchargements.
(() => {
"use strict";

const toDataURL = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(blob); });
const fetchDataURL = async url => toDataURL(await (await fetch(url)).blob());

/* ---------- style + polices, préparés une seule fois ---------- */
let cssPromise = null;
function cssComplet() {
  if (!cssPromise) cssPromise = (async () => {
    let css = await (await fetch("studio.css", { cache: "no-store" })).text();
    css = css.replace(":root{", ":root,.xp{");               // les couleurs de la charte aussi dans l'export
    const link = [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => l.href.includes("fonts.googleapis.com"));
    let fonts = "";
    if (link) {
      const txt = await (await fetch(link.href)).text();
      // on ne garde que les alphabets utiles (latin, latin étendu : accents français)
      const blocs = txt.split(/(?=\/\* )/).filter(b => /^\/\* (latin|latin-ext) \*\//.test(b));
      for (const b of blocs) {
        const m = b.match(/url\((https:[^)]+)\)/);
        fonts += m ? b.replace(m[1], await fetchDataURL(m[1])) : b;
      }
    }
    // polices du projet (police maison) : embarquées dans l'export, depuis assets/fonts/
    for (const m of [...css.matchAll(/url\("?([^")]+\.(?:otf|ttf|woff2?))"?\)/g)])
      css = css.replace(m[0], `url("${await fetchDataURL(new URL(m[1], new URL("studio.css", location.href)).href)}")`);
    return fonts + css;
  })();
  return cssPromise;
}

// photo réduite (les photos de téléphone sont trop lourdes pour être embarquées telles quelles)
async function imageLegere(src, max = 2160, qualite = 0.92) {
  const bmp = await createImageBitmap(await (await fetch(src)).blob());
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();                                                  // libère la mémoire tout de suite (sinon l'export s'essouffle)
  const url = c.toDataURL("image/jpeg", qualite);
  c.width = c.height = 0;
  return url;
}
// photo de fond dessinée directement sur la toile, avec le même cadrage que dans le Studio
// (object-fit: cover + object-position x% y% + zoom autour du même point)
// cadrage = rectangle { l, t, w } (fractions de l'image) choisi avec l'outil « Recadrer » ; sinon centré
async function dessinerFond(ctx, info) {
  const bmp = await createImageBitmap(await (await fetch(info.src)).blob());
  const bw = bmp.width, bh = bmp.height;
  let sx, sy, sw, sh;
  if (info.w) { sw = info.w * bw; sh = sw * 1.25; sx = info.l * bw; sy = info.t * bh; }
  else { const s = Math.min(bw / 1080, bh / 1350); sw = 1080 * s; sh = 1350 * s; sx = (bw - sw) / 2; sy = (bh - sh) / 2; }
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, 1080, 1350);
  bmp.close();
}


/* ---------- une page → PNG ---------- */
// options.crop : recadre l'image autour du sticker (export d'un sticker seul, fond transparent)
async function pagePNG(artHTML, positions, posesion, options = {}) {
  const css = await cssComplet();
  const host = document.createElement("div");
  host.className = "xp" + (posesion ? " t-pos" : "");
  host.style.cssText = "position:fixed;left:-30000px;top:0;width:1080px;height:1350px;overflow:hidden";
  host.innerHTML = artHTML;
  document.body.appendChild(host);
  try {
    // photos : l'aperçu léger du Studio est remplacé par l'original en pleine résolution
    if (options.originaux) host.querySelectorAll("img").forEach(i => { const o = options.originaux[i.getAttribute("src")]; if (o) i.setAttribute("src", o); });
    host.querySelectorAll("[data-el]").forEach(e => {
      const o = positions[e.dataset.el]; e.style.translate = o ? `${o.dx || 0}px ${o.dy || 0}px` : ""; e.classList.remove("sel");
      if (o && o.w && e.firstElementChild) { e.firstElementChild.style.width = o.w + "px"; e.firstElementChild.style.right = "auto"; }   // largeur choisie par Clara
    });
    host.querySelectorAll(".vide, .vide-t, .gauge.empty").forEach(e => e.remove());   // seulement pour le Studio
    // cadre photo resté vide (pas de photo choisie) : retiré, sinon un carré blanc apparaît sur l'image
    host.querySelectorAll(".frameW").forEach(fr => { if (!fr.querySelector("img, video")) (fr.closest("[data-el]") || fr).remove(); });
    // vidéo de fond : retirée → la page devient un calque transparent, posé ensuite sur la vidéo par Remotion
    host.querySelectorAll("video").forEach(v => v.remove());
    // la photo de fond est retirée de la page et sera dessinée directement sur la toile
    const fond = host.querySelector(".art > img.photo");
    const fondInfo = fond ? { src: fond.src, l: +fond.dataset.l || 0, t: +fond.dataset.t || 0, w: +fond.dataset.w || 0 } : null;
    if (fond) fond.remove();
    // photos encadrées (garde B, debrief, repos B, natation B) : PAS embarquées dans l'image de la page
    // (trop lourdes : certains Chrome dessinaient alors un cadre blanc vide). On relève la place du cadre
    // (position, taille, rotation) et la photo est dessinée directement sur la toile, comme la photo de fond.
    const encadrees = [];
    for (const img of host.querySelectorAll(".frameW .in img.photo")) {
      const fr = img.closest(".frameW"), el = fr.closest("[data-el]"), o = el ? positions[el.dataset.el] : null;
      encadrees.push({ src: img.src, x: fr.offsetLeft + ((o && o.dx) || 0), y: fr.offsetTop + ((o && o.dy) || 0), w: fr.offsetWidth, h: fr.offsetHeight, rot: parseFloat(fr.style.rotate) || 0 });
      img.remove();
    }
    // petites images (chaussures, stickers…) : embarquées telles quelles
    for (const img of host.querySelectorAll("img")) img.setAttribute("src", await fetchDataURL(img.src));
    const art = host.querySelector(".art"); art.style.transform = "none";
    let zone = { x: 0, y: 0, w: 1080, h: 1350 };
    if (options.crop) {
      const cible = host.querySelector("[data-el] > *"), r = cible.getBoundingClientRect(), hr = host.getBoundingClientRect(), pad = 48;
      const x = Math.max(0, Math.floor(r.left - hr.left - pad)), y = Math.max(0, Math.floor(r.top - hr.top - pad));
      zone = { x, y, w: Math.min(1080 - x, Math.ceil(r.width + 2 * pad)), h: Math.min(1350 - y, Math.ceil(r.height + 2 * pad)) };
    }
    const copie = host.cloneNode(true);
    // haute définition : la page est rendue en 2160 × 2700 (K = 2), Instagram la réduira proprement.
    // Agrandissement fait en CSS (transform) et non par le viewBox du SVG : certains Chrome ignoraient le viewBox
    // pour ce type d'image, et la page tombait dans le quart haut-gauche.
    const K = options.k || 2;
    copie.style.cssText = `position:relative;width:1080px;height:1350px;overflow:hidden;transform:scale(${K});transform-origin:0 0`;
    const xhtml = new XMLSerializer().serializeToString(copie);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${1080 * K}" height="${1350 * K}"><foreignObject x="0" y="0" width="${1080 * K}" height="${1350 * K}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${1080 * K}px;height:${1350 * K}px;overflow:hidden"><style><![CDATA[${css}]]></style>${xhtml}</div></foreignObject></svg>`;
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await img.decode();
    await new Promise(r => setTimeout(r, 150));                 // laisse le temps aux polices
    const c = document.createElement("canvas"); c.width = zone.w * K; c.height = zone.h * K;
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
    if (fondInfo) { g.save(); g.scale(K, K); await dessinerFond(g, fondInfo); g.restore(); }   // 1) la photo, depuis l'original
    // 2) la page par-dessus, à l'échelle K imposée (on ne se fie pas à la taille que le navigateur donne à l'image :
    //    c'est ce qui la faisait parfois tenir dans le quart haut-gauche)
    g.drawImage(img, -zone.x * K, -zone.y * K, 1080 * K, 1350 * K);
    // 3) les photos encadrées, par-dessus le cadre blanc (bord intérieur de 20 px, coins arrondis de 18 px)
    for (const p of encadrees) {
      const bmp = await createImageBitmap(await (await fetch(p.src)).blob());
      const iw = p.w - 40, ih = p.h - 40, k = Math.max(iw / bmp.width, ih / bmp.height), dw = bmp.width * k, dh = bmp.height * k;
      g.save(); g.scale(K, K); g.translate(p.x + p.w / 2 - zone.x, p.y + p.h / 2 - zone.y); g.rotate(p.rot * Math.PI / 180);
      g.beginPath(); g.roundRect(-iw / 2, -ih / 2, iw, ih, 18); g.clip();
      g.drawImage(bmp, -dw / 2, -dh / 2, dw, dh);
      g.restore(); bmp.close();
    }
    return await new Promise(ok => c.toBlob(ok, "image/png"));
  } finally { host.remove(); }
}

/* ---------- enregistrement ---------- */
// 1) via le mini-serveur du Studio → directement dans exports/ (marche dans tous les navigateurs)
// 2) si le Studio a été ouvert sans le serveur → dans Téléchargements
// 3) option « Aussi dans Photos » : le serveur importe aussi l'image dans l'album Photos « Triathlon Studio »
async function enregistrer(blob, nom, versPhotos, dossier = "") {
  try {
    const r = await fetch("/exporter?nom=" + encodeURIComponent(nom) + (dossier ? "&dossier=" + encodeURIComponent(dossier) : "") + (versPhotos ? "&photos=1" : ""), { method: "POST", headers: { "Content-Type": "image/png" }, body: blob });
    if (r.ok) { const j = await r.json(); return j.photos ? "photos" : "exports"; }
    throw new Error(await r.text());
  } catch (e) {
    if (location.protocol === "http:") console.warn("Export via le serveur impossible, téléchargement à la place :", e);
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return "telechargements";
  }
}

// page vidéo : le calque PNG part au Studio, qui fabrique le MP4 avec Remotion (vidéo choisie dans rushs/)
async function enregistrerVideo(calque, nom, dossier, v, cle, versPhotos) {
  const q = new URLSearchParams({ nom, dossier, video: v.nom, debut: v.debut ?? 0, duree: v.duree ?? 5 });
  if (v.crop && v.ar) { q.set("l", v.crop.l); q.set("t", v.crop.t); q.set("w", v.crop.w); q.set("ar", v.ar); }
  if (versPhotos) q.set("photos", "1");
  const r = await fetch("/exporter-video?" + q, { method: "POST", headers: { "Content-Type": "image/png", "X-Cle": cle }, body: calque });
  const j = await r.json().catch(async () => ({ ok: false, erreur: await r.text() }));
  if (!r.ok || !j.ok) throw new Error(j.erreur || "fabrication de la vidéo impossible");
  return j.photos ? "photos" : "exports";
}

// page vidéo, méthode rapide : Chrome fabrique le MP4 lui-même (image par image, sinon en temps réel)
// v = { nom, debut, duree, crop: { l, t, w } | null } ; calque = PNG transparent 2160 × 2700 de la page
const MIME_MP4 = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.4d0028", "video/mp4;codecs=avc1", "video/mp4"].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
async function enregistrerVideoWeb(calque, nom, dossier, v, cle, versPhotos, progres = () => {}) {
  if (!MIME_MP4) throw new Error("ce Chrome ne sait pas enregistrer en MP4");
  const debut = v.debut ?? 0, duree = v.duree ?? 5;
  const vd = document.createElement("video");
  vd.muted = true; vd.playsInline = true; vd.preload = "auto";
  vd.src = `/rushs-extrait?nom=${encodeURIComponent(v.nom)}&debut=${debut}&duree=${duree}&cle=${cle}`;
  progres("découpe du passage…");
  await new Promise((ok, ko) => { vd.oncanplaythrough = ok; vd.onerror = () => ko(new Error("passage vidéo illisible")); setTimeout(() => ko(new Error("découpe trop longue")), 5 * 60000); });
  const lay = await createImageBitmap(calque);
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  const vw = vd.videoWidth, vh = vd.videoHeight;
  let sx, sy, sw, sh;
  if (v.crop && v.crop.w) { sw = v.crop.w * vw; sh = sw * 1.25; sx = v.crop.l * vw; sy = v.crop.t * vh; }
  else { const k = Math.min(vw / 1080, vh / 1350); sw = 1080 * k; sh = 1350 * k; sx = (vw - sw) / 2; sy = (vh - sh) / 2; }
  const dessiner = () => { g.drawImage(vd, sx, sy, sw, sh, 0, 0, 1080, 1350); g.drawImage(lay, 0, 0, 1080, 1350); };
  // 1er choix : image par image avec l'encodeur H.264 du Mac (WebCodecs) — ne dépend pas de l'affichage de l'onglet
  let brut = null;
  try { brut = await imageParImage(vd, c, dessiner, duree, progres); }
  catch (err) { console.warn("Image par image impossible, enregistrement en direct :", err); }
  if (brut) { vd.removeAttribute("src"); vd.load(); lay.close(); return envoyerVideo(brut, "h264", nom, dossier, cle, versPhotos, progres); }
  dessiner();
  const flux = c.captureStream(30), rec = new MediaRecorder(flux, { mimeType: MIME_MP4, videoBitsPerSecond: 16e6 }), morceaux = [];
  rec.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
  const fini = new Promise(ok => { rec.onstop = ok; });
  progres("enregistrement (" + duree + " s)…");
  vd.currentTime = 0; await vd.play(); rec.start(250);
  await new Promise(ok => {
    const image = () => { dessiner(); if (vd.ended || vd.currentTime >= duree) return ok(); vd.requestVideoFrameCallback(image); };
    vd.requestVideoFrameCallback(image); vd.onended = ok;
  });
  dessiner(); rec.stop(); await fini; vd.pause(); vd.removeAttribute("src"); vd.load(); lay.close();
  return envoyerVideo(new Blob(morceaux, { type: "video/mp4" }), "", nom, dossier, cle, versPhotos, progres);
}

async function envoyerVideo(corps, brut, nom, dossier, cle, versPhotos, progres) {
  progres("enregistrement dans exports/…");
  const q = new URLSearchParams({ nom, dossier }); if (versPhotos) q.set("photos", "1"); if (brut) q.set("brut", brut);
  const r = await fetch("/exporter-video-web?" + q, { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-Cle": cle }, body: corps });
  const j = await r.json().catch(async () => ({ ok: false, erreur: await r.text() }));
  if (!r.ok || !j.ok) throw new Error(j.erreur || "enregistrement de la vidéo impossible");
  return j.photos ? "photos" : "exports";
}

// avance la vidéo image par image (1/30 s), dessine chaque image + le calque, encode en H.264 → Blob d'images « nues »
async function imageParImage(vd, c, dessiner, duree, progres) {
  if (!window.VideoEncoder) throw new Error("WebCodecs absent");
  const config = { codec: "avc1.640028", width: 1080, height: 1350, bitrate: 16e6, framerate: 30, avc: { format: "annexb" } };
  if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error("encodeur H.264 indisponible");
  const morceaux = []; let erreur = null;
  const enc = new VideoEncoder({ output: ch => { const b = new Uint8Array(ch.byteLength); ch.copyTo(b); morceaux.push(b); }, error: e => { erreur = e; } });
  enc.configure(config);
  const total = Math.max(1, Math.floor(Math.min(duree, vd.duration || duree) * 30));
  const aller = t => new Promise((ok, ko) => {
    const fin = setTimeout(() => ko(new Error("image vidéo trop lente à lire")), 15000);
    vd.onseeked = () => { clearTimeout(fin); ok(); }; vd.currentTime = t;
  });
  for (let i = 0; i < total; i++) {
    if (erreur) throw erreur;
    await aller((i + 0.5) / 30);
    dessiner();
    const im = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / 30), duration: Math.round(1e6 / 30) });
    enc.encode(im, { keyFrame: i % 30 === 0 }); im.close();
    while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
    if (i % 15 === 0) progres(`fabrication ${Math.round(i / total * 100)} %…`);
  }
  await enc.flush(); enc.close();
  if (erreur) throw erreur;
  return new Blob(morceaux, { type: "application/octet-stream" });
}

window.EXPORT = { pagePNG, enregistrer, enregistrerVideo, enregistrerVideoWeb };
})();
