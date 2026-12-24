// À quoi sert ce fichier : fabriquer une page vidéo (MP4) directement dans le navigateur, sans le Mac.
// Il sert au Studio « sans Mac » (iPhone). Rien n'est envoyé : tout se passe dans le téléphone.
// 1) la vidéo choisie avance image par image (30 par seconde) ;
// 2) chaque image est dessinée avec la page (textes, stickers) par-dessus ;
// 3) l'encodeur H.264 de l'appareil (WebCodecs) compresse les images ;
// 4) emballerMP4 les range dans un vrai fichier .mp4 (sans logiciel extérieur).
(() => {
"use strict";
const L = 1080, H = 1350, IPS = 30;

/* ---------- ouvrir une vidéo (Safari exige qu'elle soit dans la page) ---------- */
async function ouvrir(url) {
  const vd = document.createElement("video");
  vd.muted = true; vd.defaultMuted = true; vd.playsInline = true; vd.setAttribute("playsinline", ""); vd.preload = "auto";
  vd.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1";
  document.body.appendChild(vd);
  try {
    await new Promise((ok, ko) => {
      const fin = setTimeout(() => ko(new Error("la vidéo met trop de temps à s'ouvrir")), 30000);
      vd.onloadedmetadata = () => { clearTimeout(fin); ok(); };
      vd.onerror = () => { clearTimeout(fin); ko(new Error("ce format de vidéo n'est pas lisible ici")); };
      vd.src = url; vd.load();
    });
    if (!vd.videoWidth) throw new Error("ce fichier ne contient pas d'image vidéo lisible");
    // réveille le décodeur de l'iPhone (sans ça, les images peuvent rester noires)
    await Promise.race([vd.play().then(() => vd.pause()).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
    vd.pause();
    return vd;
  } catch (e) { fermer(vd); throw e; }
}
function fermer(vd) { vd.onerror = null; vd.pause(); vd.removeAttribute("src"); vd.load(); vd.remove(); }
function aller(vd, t) {
  return new Promise((ok, ko) => {
    const fin = setTimeout(() => ko(new Error("image vidéo trop lente à lire")), 15000);
    vd.addEventListener("seeked", () => { clearTimeout(fin); ok(); }, { once: true });
    vd.currentTime = t;
  });
}

/* ---------- le fichier MP4 ---------- */
const u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], u16 = n => [n >>> 8 & 255, n & 255];
const txt = s => [...s].map(c => c.charCodeAt(0)), zeros = n => new Array(n).fill(0);
function boite(type, ...contenus) {
  const taille = contenus.reduce((s, c) => s + c.length, 8), b = new Uint8Array(taille);
  b.set(u32(taille)); b.set(txt(type), 4); let p = 8;
  for (const c of contenus) { b.set(c, p); p += c.length; }
  return b;
}
const MATRICE = [1, 0, 0, 0, 1, 0, 0, 0, 0x4000].flatMap((v, i) => u32(i === 8 ? 0x40000000 : v * 0x10000));
// images = [{ data, cle, ordre }] dans l'ordre d'encodage ; ordre = numéro de l'image à l'affichage
function emballerMP4(images, avcC, l = L, h = H, ips = IPS) {
  const ech = 90000, pas = ech / ips, n = images.length, duree = n * pas;
  const decal = Math.max(0, ...images.map((im, i) => i - im.ordre));      // > 0 seulement si l'encodeur réordonne les images
  const reordonne = images.some((im, i) => im.ordre !== i);
  const avc1 = boite("avc1", zeros(6), u16(1), zeros(16), u16(l), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), [255, 255], boite("avcC", avcC));
  const cles = images.flatMap((im, i) => im.cle ? [i + 1] : []);
  const moov = debut => boite("moov",
    boite("mvhd", u32(0), u32(0), u32(0), u32(ech), u32(duree), u32(0x10000), u16(0x100), zeros(10), MATRICE, zeros(24), u32(2)),
    boite("trak",
      boite("tkhd", u32(3), u32(0), u32(0), u32(1), u32(0), u32(duree), zeros(8), zeros(8), MATRICE, u32(l * 0x10000), u32(h * 0x10000)),
      ...(decal ? [boite("edts", boite("elst", u32(0), u32(1), u32(duree), u32(decal * pas), u32(0x10000)))] : []),
      boite("mdia",
        boite("mdhd", u32(0), u32(0), u32(0), u32(ech), u32(duree), u16(0x55c4), u16(0)),
        boite("hdlr", u32(0), u32(0), txt("vide"), zeros(12), txt("Video"), [0]),
        boite("minf", boite("vmhd", u32(1), zeros(8)), boite("dinf", boite("dref", u32(0), u32(1), boite("url ", u32(1)))),
          boite("stbl",
            boite("stsd", u32(0), u32(1), avc1),
            boite("stts", u32(0), u32(1), u32(n), u32(pas)),
            ...(reordonne ? [boite("ctts", u32(0), u32(n), images.flatMap((im, i) => [...u32(1), ...u32((im.ordre - i + decal) * pas)]))] : []),
            boite("stss", u32(0), u32(cles.length), cles.flatMap(u32)),
            boite("stsc", u32(0), u32(1), u32(1), u32(n), u32(1)),
            boite("stsz", u32(0), u32(0), u32(n), images.flatMap(im => u32(im.data.length))),
            boite("stco", u32(0), u32(1), u32(debut)))))));
  const ftyp = boite("ftyp", txt("isom"), u32(0x200), txt("isomiso2avc1mp41"));
  const entete = ftyp.length + moov(0).length + 8, poids = images.reduce((s, im) => s + im.data.length, 0);
  return new Blob([ftyp, moov(entete), new Uint8Array([...u32(poids + 8), ...txt("mdat")]), ...images.map(im => im.data)], { type: "video/mp4" });
}

/* ---------- encodeur H.264 de l'appareil ---------- */
async function choisirConfig(l = L, h = H) {
  if (!window.VideoEncoder || !window.VideoFrame) throw new Error("ce téléphone doit être mis à jour (iOS 16.4 ou plus récent) pour fabriquer des vidéos");
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.420028"]) {
    const c = { codec, width: l, height: h, bitrate: 12e6, framerate: IPS, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* suivant */ }
  }
  throw new Error("ce navigateur ne sait pas encoder la vidéo (H.264)");
}

// fabrique un MP4 image par image : dessiner(g, i) peint l'image n° i sur la toile (l × h)
async function encoder(l, h, total, dessiner, progres = () => {}) {
  const config = await choisirConfig(l, h);
  let verrou = null; try { verrou = await navigator.wakeLock.request("screen"); } catch { /* facultatif : garde l'écran allumé */ }
  let enc = null;
  try {
    const c = document.createElement("canvas"); c.width = l; c.height = h;
    const g = c.getContext("2d", { alpha: false }); g.imageSmoothingQuality = "high";
    const images = []; let avcC = null, erreur = null;
    enc = new VideoEncoder({
      output: (ch, meta) => {
        const b = new Uint8Array(ch.byteLength); ch.copyTo(b);
        images.push({ data: b, cle: ch.type === "key", ordre: Math.round(ch.timestamp * IPS / 1e6) });
        const d = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (d && !avcC) avcC = ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      },
      error: e => { erreur = e; }
    });
    enc.configure(config);
    for (let i = 0; i < total; i++) {
      if (erreur) throw erreur;
      await dessiner(g, i);
      const im = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / IPS), duration: Math.round(1e6 / IPS) });
      enc.encode(im, { keyFrame: i % IPS === 0 }); im.close();
      while (enc.encodeQueueSize > 4 && !erreur) await new Promise(r => setTimeout(r, 5));
      if (i % 10 === 0) { progres(Math.round(i / total * 100)); await new Promise(r => setTimeout(r, 0)); }
    }
    await enc.flush();
    if (erreur) throw erreur;
    if (!avcC || !images.length) throw new Error("l'encodeur du téléphone n'a rien produit");
    return emballerMP4(images, avcC, l, h);
  } finally {
    if (enc && enc.state !== "closed") enc.close();
    if (verrou) verrou.release().catch(() => {});
  }
}
// lecteur précis : amène la vidéo sur une image et attend qu'elle soit vraiment affichée
// (Safari annonce parfois « arrivé » avant d'avoir changé l'image : on attend aussi l'image quand il sait la signaler)
function lecteur(vd) {
  let signale = !!vd.requestVideoFrameCallback, rates = 0;
  return async t => {
    t = Math.min(t, Math.max(0, vd.duration - 0.02));
    if (Math.abs(vd.currentTime - t) <= 0.001) return;
    let image = null, id = 0;
    if (signale) image = new Promise(ok => { id = vd.requestVideoFrameCallback(() => ok(true)); });
    await aller(vd, t);
    if (image && !(await Promise.race([image, new Promise(r => setTimeout(() => r(false), 80))]))) { if (++rates >= 5) signale = false; }
    else rates = 0;
    if (id) vd.cancelVideoFrameCallback(id);
  };
}
// page vidéo du carrousel. calque = PNG transparent de la page ; v = { url, debut, duree, crop: { l, t, w } | null } → Blob MP4
async function fabriquer(calque, v, progres = () => {}) {
  let vd = null, lay = null;
  try {
    vd = await ouvrir(v.url); lay = await createImageBitmap(calque);
    const vw = vd.videoWidth, vh = vd.videoHeight; let sx, sy, sw, sh;
    if (v.crop && v.crop.w) { sw = v.crop.w * vw; sh = sw * 1.25; sx = v.crop.l * vw; sy = v.crop.t * vh; }
    else { const k = Math.min(vw / L, vh / H); sw = L * k; sh = H * k; sx = (vw - sw) / 2; sy = (vh - sh) / 2; }
    const debut = Math.min(v.debut || 0, Math.max(0, vd.duration - 0.5));
    const total = Math.max(1, Math.floor(Math.min(v.duree || 5, vd.duration - debut) * IPS)), lire = lecteur(vd);
    return await encoder(L, H, total, async (g, i) => { await lire(debut + (i + 0.5) / IPS); g.drawImage(vd, sx, sy, sw, sh, 0, 0, L, H); g.drawImage(lay, 0, 0, L, H); }, progres);
  } finally { if (lay) lay.close(); if (vd) fermer(vd); }
}
window.VIDEO_TEL = { ouvrir, fermer, aller, lecteur, encoder, fabriquer };
})();
