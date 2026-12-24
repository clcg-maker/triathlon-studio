// À quoi sert ce fichier : il fabrique les pages du carrousel (DA « Finale »)
// à partir d'une semaine de data/strava/. Mises en page reprises du Labo DA :
// garde A/B, course A/B, natation, vélo, bilan A/B.
// Règles : le ressenti = la description Strava de Clara, ou le texte qu'elle écrit dans le Studio.
// Jamais de texte inventé. La note /10 n'apparaît que si Clara l'a choisie.
(() => {
"use strict";

/* ---------- petits outils ---------- */
const JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
const MOIS = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fr = (n, d = 1) => Number(n || 0).toFixed(d).replace(".", ",");
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
function duree(s){
  s = Math.round(s || 0);
  if (s >= 3600) return Math.floor(s / 3600) + "h" + String(Math.floor(s % 3600 / 60)).padStart(2, "0");
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
const tempsSemaine = s => s >= 3600 ? duree(s) : Math.round((s || 0) / 60) + " min";
function jour(iso){
  const [y, m, j] = iso.slice(0, 10).split("-").map(Number);
  return { nom: JOURS[new Date(y, m - 1, j).getDay()], j, m, mois: MOIS[m - 1] };
}
function datesTxt(W){
  const a = jour(W.du), b = jour(W.au);
  return a.m === b.m ? `${a.j} → ${b.j} ${b.mois}` : `${a.j} ${a.mois} → ${b.j} ${b.mois}`;
}
const nbSeances = n => n + (n > 1 ? " séances" : " séance");
const numero = W => W.semaine_prepa.replace(/^S/, "");

/* ---------- briques graphiques ---------- */
const TYPE_BG = "radial-gradient(60% 30% at 70% 22%,rgba(255,236,206,.85),rgba(255,236,206,0) 70%),linear-gradient(180deg,#c9b79c 0%,#a7a3a0 30%,#7f8f9c 46%,#5d6f7c 52%,#3d4a52 60%,#2f3a33 72%,#1f2622 100%)";
// photo de Clara (choisie dans le Studio, jamais vue par Claude) avec cadrage zoom/position, sinon fond neutre
// Cadrage = un rectangle 4:5 posé sur l'image entière (comme dans une app photo) :
// crop = { l, t, w } en fractions de l'image (gauche, haut, largeur), ar = largeur/hauteur de l'image.
// La hauteur du rectangle se déduit : h = w × ar × 1,25 (format 1080 × 1350).
// Sans cadrage enregistré : image centrée qui remplit la page (comme « object-fit: cover »).
function styleCadrage(ph, ratio = 0.8) {   // ratio = largeur/hauteur du cadre (0,8 pour une page 4:5)
  const c = ph && ph.crop, ar = ph && ph.ar;
  if (!c || !ar || !c.w) return "width:100%;height:100%;object-fit:cover;object-position:50% 50%";
  const W = 100 / c.w, H = ratio / (c.w * ar) * 100;
  return `max-width:none;inset:auto;object-fit:fill;width:${W.toFixed(3)}%;height:${H.toFixed(3)}%;left:${(-c.l * W).toFixed(3)}%;top:${(-c.t * H).toFixed(3)}%`;
}
const attrsCadrage = ph => ph && ph.crop && ph.ar ? `data-l="${ph.crop.l}" data-t="${ph.crop.t}" data-w="${ph.crop.w}" data-ar="${ph.ar}"` : "";
// vidéo de fond (rushs/, via le Studio de Clara uniquement) > photo > fond neutre
const media = (ph, ratio = 0.8) => (ph && ph.video)
  ? `<video class="photo" src="${ph.video}" muted autoplay playsinline data-nom="${esc(ph.nom || "")}" data-deb="${ph.deb ?? 0}" data-fin="${(ph.deb ?? 0) + (ph.duree ?? 5)}" ${ratio === 0.8 ? attrsCadrage(ph) : ""} style="${ratio === 0.8 ? styleCadrage(ph) : styleCadrage(null)}"></video>`
  : (ph && ph.url)
  ? `<img class="photo" src="${ph.url}" alt="" ${ratio === 0.8 ? attrsCadrage(ph) : ""} style="${ratio === 0.8 ? styleCadrage(ph) : styleCadrage(null)}">`
  : `<div class="photo" style="background:${TYPE_BG}"></div>`;
// cadre photo (garde B, debrief) : toujours la PHOTO, jamais une vidéo (l'export PNG ne peut pas dessiner une vidéo :
// le cadre restait blanc quand une vidéo avait été choisie en mise en page A)
const photoSeule = ph => ph && ph.url ? { url: ph.url } : null;
// sticker « Nouveau record » : seulement des records Strava réels (jamais inventés)
const prSticker = (recs, x, y) => `<div class="pr" style="left:${x}px;top:${y}px"><span class="pr-k">Nouveau record</span>${recs.map(r => `<span class="pr-v">${esc(r.distance)} · ${esc(r.temps)}</span>`).join("")}</div>`;
const fill = c => `<div class="fill" style="background:${c}"></div>`;
const grain = `<div class="grain"></div>`, veil = `<div class="veil"></div>`;

function decode(str){let i=0,lat=0,lng=0;const pts=[];while(i<str.length){let b,sh=0,r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32&&i<str.length);lat+=(r&1)?~(r>>1):(r>>1);sh=0;r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32&&i<str.length);lng+=(r&1)?~(r>>1):(r>>1);pts.push([lat/1e5,lng/1e5])}return pts}
function route(poly, size, x, y, color, w = 9){
  if (!poly) return "";
  const pts = decode(poly); if (pts.length < 2) return "";
  const k = Math.cos(pts[0][0] * Math.PI / 180), xy = pts.map(([la, lo]) => [lo * k, -la]);
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; xy.forEach(([a,b])=>{x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)});
  const pad=16, s=Math.min((size-2*pad)/(x1-x0||1e-9),(size-2*pad)/(y1-y0||1e-9)), ox=(size-(x1-x0)*s)/2, oy=(size-(y1-y0)*s)/2;
  const P = xy.map(([a,b]) => [ox+(a-x0)*s, oy+(b-y0)*s]), e = P[P.length-1];
  return `<svg class="route" style="left:${x}px;top:${y}px;--rc:${color};--rw:${w}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><path d="M${P.map(p=>p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" L")}"/><circle cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="${w*1.5}"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="${w}"/></svg>`;
}
const top3 = (y, color, a, b, c) => `<span class="lbl" style="left:64px;top:${y}px;color:${color}">${a}</span><span class="lbl" style="left:0;right:0;text-align:center;top:${y-6}px;color:${color}">${b}</span><span class="lbl" style="right:64px;top:${y}px;color:${color}">${c}</span>`;
const loop = (x, y, w, h, color, rot = 0) => `<svg class="svgline" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;rotate:${rot}deg;--sc:${color}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M8 52 C 6 18, 60 4, 90 26 C 104 40, 92 84, 50 92 C 14 98, 2 70, 14 40 C 22 22, 44 14, 62 16"/></svg>`;
const sw = (k, v, c, size = 84) => `<div><div class="lbl" style="position:static;color:${c}">${k}</div><div class="cond" style="font-size:${size}px;color:${c};margin-top:8px">${v}</div></div>`;

// jauge de ressenti : affichée par défaut. Pas encore de note → jauge vide « –/10 » (jamais de note inventée).
// note === "off" → jauge masquée sur cette page.
const gauge = (note, c) => {
  if (note === "off") return "";
  const has = typeof note === "number";
  return `<div class="gauge ${has ? "" : "empty"}" style="color:${c}"><div class="gz">${Array.from({ length: 10 }, (_, i) => `<i class="${has && i < note ? "on" : ""}"></i>`).join("")}</div><span class="gn">${has ? note : "–"}/10</span></div>`;
};

// sticker séance compact : 4 chiffres sur une ligne. Opaque (carte blanche) ou transparent (texte sans fond).
// Le titre de la séance est toujours présent (sinon un cadre « Titre vide », visible seulement dans le Studio).
function st(x, y, o){
  const name = o.name ? `<div class="cond nm">${o.name}</div>` : `<div class="nm vide-t">Titre vide : écris-le à droite</div>`;
  const grid = `<div class="grid">${o.stats.map(([k, v]) => `<div class="kv"><b>${k}</b><span>${v}</span></div>`).join("")}</div>`;
  return `<div class="st ${o.transparent ? "tr" : ""}" style="left:${x}px;top:${y}px">${name}${grid}</div>`;
}

// un élément déplaçable = un calque avec un nom
const el = (key, label, html) => html ? `<div class="el" data-el="${key}" data-label="${label}">${html}</div>` : "";

// chaussure : seulement si la séance a été faite avec une paire dont on a l'image
function shoeSrc(s){
  if (window.SANS_CHAUSSURES) return null;   // version en ligne publiée sans les images de chaussures
  const n = ((s.materiel && s.materiel.nom) || "").toLowerCase();
  if (n.includes("kiprun")) return "../../assets/chaussures/kiprun.png";
  if (n.includes("brooks")) return "../../assets/chaussures/brooks.png";
  if (n.includes("mizuno") || /dai(ch|t)i/.test(n)) return "../../assets/chaussures/mizuno.png";
  return null;
}

/* ---------- pages ---------- */
// opts = { garde, bilan, seance:{id:"A"|"B"}, sticker:{id:"opaque"|"transparent"}, txt:{id:{ressenti, note}} }
function build(W, opts){
  opts = opts || {};
  const seances = W.seances || [], R = W.resume || {};
  // séances du même jour → une seule page (décision de Clara, 6 déc.) : une page par JOUR d'entraînement
  const jours = [];
  seances.forEach(s => { const j = (s.date || "").slice(0, 10), g = jours.find(x => x.j === j); g ? g.liste.push(s) : jours.push({ j, liste: [s] }); });
  // jours de repos (décision de Clara, 6 déc.) : une page aussi, à sa place dans la semaine.
  // Semaine en cours : seulement les jours déjà passés (aujourd'hui compris).
  if (W.du) {
    const [y, m, d0] = W.du.split("-").map(Number), auj = new Date(), aujIso = `${auj.getFullYear()}-${String(auj.getMonth() + 1).padStart(2, "0")}-${String(auj.getDate()).padStart(2, "0")}`;
    for (let k = 0; k < 7; k++) {
      const dt = new Date(y, m - 1, d0 + k), iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      if (!W.semaine_complete && iso > aujIso) break;
      if (!jours.some(g => g.j === iso)) jours.push({ j: iso, liste: [] });
    }
    jours.sort((a, b) => a.j.localeCompare(b.j));
  }
  const N = jours.length + 3;   // garde + jours (séances et repos) + bilan + debrief
  // nombre de séances affiché : celui de Strava, sauf si Clara l'a changé (champ de la page de garde)
  const nbChoisi = parseInt((opts.txt && opts.txt.garde && opts.txt.garde.nbSeances) || "", 10);
  const nbSea = Number.isFinite(nbChoisi) && nbChoisi >= 0 ? nbChoisi : seances.length;
  const sem = esc(W.semaine_prepa), dates = datesTxt(W), count = nbSeances(nbSea);
  const H = c => top3(60, c, "Half Ironman", "<i>Rapperswil 70.3</i>", sem);
  const F = (c, left, i) => `<span class="lbl" style="left:64px;top:1268px;color:${c}">${left}</span><span class="lbl" style="right:64px;top:1268px;color:${c}">${i}/${N} ${i < N ? "→" : ""}</span>`;
  // bloc titre des séances (plus petit) + jauge en dessous
  const TS = (soft, title, c, sh, note) => {
    const size = title.length <= 9 ? 124 : title.length <= 12 ? 108 : 92;
    return `<div class="ab ${sh ? "sh" : ""}" style="left:64px;top:118px;width:900px;color:${c}"><div class="serif" style="font-size:64px">${soft}</div><div class="cond" style="font-size:${size}px">${title}</div>${gauge(note, c)}</div>`;
  };
  // bloc titre du bilan (taille d'origine)
  const T = (soft, title, c) => `<div class="ab" style="left:64px;top:118px;width:952px;color:${c}"><div class="serif" style="font-size:92px">${soft}</div><div class="cond" style="font-size:190px">${title}</div></div>`;
  // ressenti : écriture manuscrite seule, en bas de page. Vide → cadre visible seulement dans le Studio.
  // couleur du texte choisie par Clara (jaune / blanc / rouge), sinon celle de la mise en page
  const COUL = { jaune: "var(--butter)", blanc: "#FFFFFF", rouge: "var(--cherry)" };
  const ZONE = (txt, c, sh = false, dark = false, id = null) => (c = COUL[(opts.couleurTxt || {})[id]] || c, txt)
    ? el("ressenti", "Ressenti", `<div class="ab hand ${sh ? "sh" : ""}" style="left:64px;right:64px;bottom:112px;font-size:40px;white-space:pre-line;color:${c}">${esc(txt)}</div>`)
    : el("ressenti", "Ressenti (vide)", `<div class="ab vide ${dark ? "dark" : ""}" style="left:64px;right:64px;bottom:112px;height:110px">Ressenti vide : écris-le à droite ou sur Strava</div>`);

  const pages = [];
  const ph = id => (opts.photos || {})[id];
  const txt = id => (opts.txt && opts.txt[id]) || {};

  /* 1 · garde (+ sous-titre / question de la semaine, écrit par Clara) */
  const g = opts.garde === "B" ? "B" : "A";
  const sousTitre = (txt("garde").sousTitre || "").trim();
  const ST = (style, c, sh) => sousTitre
    ? el("sousTitre", "Sous-titre", `<div class="ab serif ${sh ? "sh" : ""}" style="${style};text-align:center;font-size:64px;line-height:1.05;white-space:pre-line;color:${c}">${esc(sousTitre)}</div>`)
    : el("sousTitre", "Sous-titre (vide)", `<div class="ab vide" style="${style};height:96px">Sous-titre / question de la semaine : écris-le à droite</div>`);
  pages.push(g === "A"
    ? { id: "garde", kind: "garde", photo: true, videoOK: true, layouts: ["A", "B"], layout: "A", cap: "Garde A", short: "Garde", bg: media(ph("garde")) + veil, fg: `${H("#FFFFFF")}
        ${el("titre", "Titre", `<div class="ab sh" style="left:0;right:0;top:690px;text-align:center;color:var(--butter)"><div class="serif" style="font-size:104px">la semaine</div><div class="cond" style="font-size:300px;margin-top:-4px">N°${esc(numero(W))}</div></div>`)}
        ${el("cercle", "Cercle", loop(70, 560, 940, 640, "var(--butter)", -3))}
        ${ST("left:110px;right:110px;top:1110px", "#FFFFFF", true)}
        ${F("#FFFFFF", dates + " · " + count, 1)}` }
    : { id: "garde", kind: "garde", photo: true, layouts: ["A", "B"], layout: "B", cap: "Garde B", short: "Garde", bg: fill("var(--cherry)") + grain, fg: `${H("#FFFFFF")}
        ${el("titre", "Titre", `<div class="ab cond" style="left:0;right:0;top:150px;text-align:center;font-size:180px;color:#fff">La semaine</div>`)}
        ${el("numero", "Numéro", `<div class="ab hand" style="left:650px;top:280px;font-size:120px;color:var(--butter);rotate:-8deg">n°${esc(numero(W))}</div>`)}
        ${ST("left:110px;right:110px;top:410px", "var(--butter)", false)}
        ${el("photo", "Photo", `<div class="frameW" style="left:250px;top:560px;width:580px;height:620px;rotate:3deg"><div class="in">${media(photoSeule(ph("garde")), 580 / 620)}</div></div>`)}
        ${F("#FFFFFF", dates + " · " + count, 1)}` });

  /* 2… · une page par séance (ou par journée s'il y a plusieurs séances ce jour-là) */
  const pageSeance = (s, i) => {
    const d = jour(s.date), soft = `${d.nom} ${d.j}`, when = `${cap1(d.nom)} ${d.j} ${d.mois}`;
    const id = "s-" + s.strava_id, fc = s.fc_moyenne ? s.fc_moyenne + " bpm" : "—";
    const t = (opts.txt && opts.txt[id]) || {};
    // note de ressenti écrite dans la description Strava, ex. « 8/10 » : reprise pour la jauge et retirée du texte
    const mNote = /(^|\s)(10|[0-9])\s*\/\s*10(?=\s|$|[.,!])/.exec(s.description || "");
    const descSansNote = mNote ? (s.description.slice(0, mNote.index) + s.description.slice(mNote.index + mNote[0].length)).replace(/[ \t]+\n/g, "\n").trim() : (s.description || "");
    const ressenti = (t.ressenti !== undefined && t.ressenti !== null) ? t.ressenti : descSansNote;
    // jauge de RESSENTI (10/10 = top) : choix dans le Studio > curseur Strava (1–10) > « x/10 » dans la description > vide
    const effort = typeof s.effort_percu === "number" ? Math.round(s.effort_percu) : (mNote ? +mNote[2] : null);
    const noteManuelle = t.note !== undefined && t.note !== null;
    const note = noteManuelle ? t.note : effort;
    const transp = (opts.sticker && opts.sticker[id]) === "transparent";
    const titreTxt = (t.titre !== undefined && t.titre !== null) ? t.titre : (s.titre || ""); // titre Strava, ou écrit à la main
    const nameIfNeeded = esc(titreTxt);                             // le sticker affiche toujours le titre
    const recs = Array.isArray(s.records) ? s.records : [];
    const prOn = recs.length > 0 && !(opts.pr && opts.pr[id] === false);
    const PR = (x, y) => prOn ? el("record", "Sticker record", prSticker(recs, x, y)) : "";
    const base = { id, kind: "seance", records: recs, prOn, sticker: transp ? "transparent" : "opaque", ressentiStrava: descSansNote, ressenti, note, noteManuelle, effortStrava: effort, noteSource: typeof s.effort_percu === "number" ? "curseur" : (mNote ? "texte" : null), titre: titreTxt, titreStrava: s.titre || "" };

    if (s.sport === "course") {
      const pace = (s.allure || "").replace(/\s*\/km$/, ""), dist = fr(s.distance_km);
      const lay = (opts.seance && opts.seance[id]) === "A" ? "A" : "B";   // B = mise en page par défaut (choix de Clara)
      const src = shoeSrc(s), foot = F("#FFFFFF", "Course · " + when, i);
      if (lay === "A") pages.push({ ...base, photo: true, videoOK: true, layouts: ["A", "B"], layout: "A", cap: `Course A · ${when}`, short: "Course · " + soft, bg: media(ph(id)) + veil, fg: `${H("#FFFFFF")}
        ${el("titre", "Titre", TS(soft, "Course à pied", "var(--butter)", true, note))}
        ${src ? el("chaussure", "Chaussure", `<img class="shoe cut" src="${src}" alt="" style="left:760px;top:150px;width:200px;rotate:-8deg">`) : ""}
        ${PR(700, 380)}
        ${el("sticker", "Sticker", st(64, 870, { name: nameIfNeeded, transparent: transp,
            stats: [["Distance", dist + " km"], ["Allure", pace + " /km"], ["Temps", duree(s.duree_s)], ["FC moy.", fc]] }))}
        ${ZONE(ressenti, "#FFFFFF", true, false, id)}
        ${foot}` });
      else pages.push({ ...base, photo: true, videoOK: true, sticker: null, layouts: ["A", "B"], layout: "B", cap: `Course B · ${when}`, short: "Course · " + soft, bg: media(ph(id)) + veil + `<div class="fill" style="background:rgba(0,0,0,.18)"></div>`, fg: `${H("#FFFFFF")}
        ${el("titre", "Titre", TS(soft, "Course à pied", "var(--butter)", true, note))}
        ${PR(64, 560)}
        ${el("trace", "Tracé GPS", route(s.polyline, 530, 520, 110, "var(--butter)", 12))}
        ${el("stats", "Données", `<div class="ab sh" style="left:64px;right:64px;top:1060px;display:grid;grid-template-columns:repeat(3,1fr);gap:20px">${sw("Distance", dist + " km", "var(--butter)", 72)}${sw("Allure", pace + " /km", "var(--butter)", 72)}${sw("Temps", duree(s.duree_s), "var(--butter)", 72)}</div>`)}
        ${ZONE(ressenti, "#FFFFFF", true, false, id)}
        ${foot}` });

    } else if (s.sport === "velo") {
      const dist = fr(s.distance_km), speed = fr(s.vitesse_kmh);
      pages.push({ ...base, photo: true, videoOK: true, layouts: null, cap: `Vélo · ${when}`, short: "Vélo · " + soft, bg: media(ph(id)) + veil, fg: `${H("#FFFFFF")}
        ${el("titre", "Titre", TS(soft, "Vélo", "var(--butter)", true, note))}
        ${PR(64, 700)}
        ${el("trace", "Tracé GPS", route(s.polyline, 280, 740, 130, "var(--butter)", 8))}
        ${el("sticker", "Sticker", st(64, 870, { name: nameIfNeeded, transparent: transp,
            stats: [["Distance", dist + " km"], ["D+", (s.denivele_m || 0) + " m"], ["Temps", duree(s.duree_s)], ["Moyenne", speed + " km/h"]] }))}
        ${ZONE(ressenti, "#FFFFFF", true, false, id)}
        ${F("#FFFFFF", "Vélo · " + when + (s.virtuel ? " · virtuel" : ""), i)}` });

    } else {
      // natation (et tout autre sport) : fond bleu + sticker
      const swim = s.sport === "natation", label = swim ? "Natation" : cap1(s.sport || "Séance");
      const m = Math.round((s.distance_km || 0) * 1000).toLocaleString("fr-FR");
      const pace = (s.allure || "").replace(/\s*\/100\s*m$/, "");
      const stats = swim
        ? [["Distance", m + " m"], ["Temps", duree(s.duree_s)], ["Allure", pace ? pace + " /100 m" : "—"], ["FC moy.", fc]]
        : [["Distance", fr(s.distance_km) + " km"], ["Temps", duree(s.duree_s)], ["D+", (s.denivele_m || 0) + " m"], ["FC moy.", fc]];
      const lay = (opts.seance && opts.seance[id]) === "B" ? "B" : "A";
      // B : fond bleu + photo dans un cadre blanc penché (façon scrapbook)
      if (lay === "B") pages.push({ ...base, photo: true, layouts: ["A", "B"], layout: "B", cap: `${label} B · ${when}`, short: label + " · " + soft, bg: fill("var(--blue)") + grain, fg: `${H("var(--cherry)")}
        ${el("titre", "Titre", TS(soft, label, "var(--cherry)", false, note))}
        ${el("photo", "Photo", `<div class="frameW" style="left:590px;top:150px;width:430px;height:530px;rotate:4deg"><div class="in">${media(ph(id) && ph(id).url ? { url: ph(id).url } : null, 430 / 530)}</div></div>`)}
        ${el("sticker", "Sticker", st(64, 640, { name: nameIfNeeded, transparent: transp, stats }))}
        ${PR(64, 440)}
        ${ZONE(ressenti, "var(--cherry)", false, true, id)}
        ${F("var(--cherry)", label + " · " + when, i)}` });
      // A : fond bleu par défaut ; photo ou vidéo en plein fond si Clara en choisit une
      const fondPerso = ph(id) && (ph(id).url || ph(id).video);
      if (lay === "A") pages.push({ ...base, photo: true, videoOK: true, layouts: ["A", "B"], layout: "A", cap: `${label} A · ${when}`, short: label + " · " + soft, bg: fondPerso ? media(ph(id)) + veil : fill("var(--blue)") + grain, fg: `${H("var(--cherry)")}
        ${el("titre", "Titre", TS(soft, label, "var(--cherry)", false, note))}
        ${el("sticker", "Sticker", st(64, 520, { name: nameIfNeeded, transparent: transp, stats }))}
        ${PR(64, 860)}
        ${ZONE(ressenti, "var(--cherry)", false, true, id)}
        ${F("var(--cherry)", label + " · " + when, i)}` });
    }
  };

  // plusieurs séances le même jour : une page, un sticker par séance (titre Strava de chacune), ressentis à la suite
  const LABEL = { course: "Course à pied", velo: "Vélo", natation: "Natation" };
  const pageJournee = (liste, i) => {
    const s0 = liste[0], d = jour(s0.date), soft = `${d.nom} ${d.j}`, when = `${cap1(d.nom)} ${d.j} ${d.mois}`;
    const id = "s-" + s0.strava_id, t = txt(id);
    const infos = liste.map(s => {
      const ts = txt("s-" + s.strava_id), mNote = /(^|\s)(10|[0-9])\s*\/\s*10(?=\s|$|[.,!])/.exec(s.description || "");
      const desc = mNote ? (s.description.slice(0, mNote.index) + s.description.slice(mNote.index + mNote[0].length)).replace(/[ \t]+\n/g, "\n").trim() : (s.description || "").trim();
      const effort = typeof s.effort_percu === "number" ? Math.round(s.effort_percu) : (mNote ? +mNote[2] : null);
      const titre = (ts.titre !== undefined && ts.titre !== null) ? ts.titre : (s.titre || "");
      const fc = s.fc_moyenne ? s.fc_moyenne + " bpm" : "—";
      const stats = s.sport === "course" ? [["Distance", fr(s.distance_km) + " km"], ["Allure", (s.allure || "").replace(/\s*\/km$/, "") + " /km"], ["Temps", duree(s.duree_s)], ["FC moy.", fc]]
        : s.sport === "velo" ? [["Distance", fr(s.distance_km) + " km"], ["D+", (s.denivele_m || 0) + " m"], ["Temps", duree(s.duree_s)], ["Moyenne", fr(s.vitesse_kmh) + " km/h"]]
        : s.sport === "natation" ? [["Distance", Math.round((s.distance_km || 0) * 1000).toLocaleString("fr-FR") + " m"], ["Temps", duree(s.duree_s)], ["Allure", s.allure ? s.allure.replace(/\s*\/100\s*m$/, "") + " /100 m" : "—"], ["FC moy.", fc]]
        : [["Distance", fr(s.distance_km) + " km"], ["Temps", duree(s.duree_s)], ["D+", (s.denivele_m || 0) + " m"], ["FC moy.", fc]];
      return { s, desc, effort, titre, stats, mNote };
    });
    const ressentiStrava = infos.map(x => x.desc).filter(Boolean).join("\n\n");
    const ressenti = (t.ressenti !== undefined && t.ressenti !== null) ? t.ressenti : ressentiStrava;
    const effort = (infos.find(x => typeof x.effort === "number") || {}).effort ?? null;
    const noteManuelle = t.note !== undefined && t.note !== null, note = noteManuelle ? t.note : effort;
    const transp = (opts.sticker && opts.sticker[id]) === "transparent";
    const recs = liste.flatMap(s => Array.isArray(s.records) ? s.records : []);
    const prOn = recs.length > 0 && !(opts.pr && opts.pr[id] === false);
    const sports = [...new Set(liste.map(s => LABEL[s.sport] || cap1(s.sport || "Séance")))], label = sports.join(" + ");
    const fond = ph(id) && (ph(id).url || ph(id).video), c = fond ? "var(--butter)" : "var(--cherry)", cTxt = fond ? "#FFFFFF" : "var(--cherry)";
    const shoe = liste.map(shoeSrc).find(Boolean);
    pages.push({ id, ids: liste.map(s => "s-" + s.strava_id), kind: "seance", journee: true, photo: true, videoOK: true, layouts: null,
      records: recs, prOn, sticker: transp ? "transparent" : "opaque", ressentiStrava, ressenti, note, noteManuelle, effortStrava: effort,
      noteSource: typeof s0.effort_percu === "number" ? "curseur" : (infos[0].mNote ? "texte" : null), titre: infos[0].titre, titreStrava: s0.titre || "",
      titres: infos.map((x, k) => { const sid = "s-" + x.s.strava_id, ts = txt(sid); return { id: sid, titre: x.titre, strava: x.s.titre || "", manuel: ts.titre !== undefined && ts.titre !== null, n: k + 1, fond: (opts.sticker && opts.sticker[sid]) === "transparent" ? "transparent" : "opaque" }; }),
      cap: `${label} · ${when} · ${liste.length} séances`, short: label + " · " + soft,
      bg: fond ? media(ph(id)) + veil : fill("var(--blue)") + grain, fg: `${H(cTxt)}
        ${el("titre", "Titre", TS(soft, esc(label), c, !!fond, note))}
        ${shoe && fond ? el("chaussure", "Chaussure", `<img class="shoe cut" src="${shoe}" alt="" style="left:760px;top:150px;width:200px;rotate:-8deg">`) : ""}
        ${prOn ? el("record", "Sticker record", prSticker(recs, 700, 380)) : ""}
        ${infos.map((x, k) => el(k ? "sticker" + (k + 1) : "sticker", "Sticker " + (k + 1), st(64, 470 + k * 250, { name: esc(x.titre), transparent: (opts.sticker && opts.sticker["s-" + x.s.strava_id]) === "transparent", stats: x.stats }))).join("")}
        ${ZONE(ressenti, cTxt, !!fond, !fond, id)}
        ${F(cTxt, label + " · " + when, i)}` });
  };
  // jour de repos : photo (facultative) + « Repos » + les mots de Clara écrits dans le Studio (sinon cadre vide, jamais exporté)
  // jour de repos, 2 mises en page :
  //   A = photo (ou vidéo) en plein fond — sans photo : fond de couleur ;
  //   B = fond de couleur + photo dans un cadre blanc penché (vignette).
  // Couleur du fond au choix (beurre / cerise / bleu). Texte = seulement les mots de Clara écrits dans le Studio.
  const FONDS = { beurre: ["var(--butter)", "var(--cherry)", "var(--cherry)"], cerise: ["var(--cherry)", "var(--butter)", "#FFFFFF"], bleu: ["var(--blue)", "var(--cherry)", "var(--cherry)"] };
  const pageRepos = (iso, i) => {
    const d = jour(iso), soft = `${d.nom} ${d.j}`, when = `${cap1(d.nom)} ${d.j} ${d.mois}`, id = "repos-" + iso;
    const t = txt(id), ressenti = (t.ressenti || "").trim();
    const lay = (opts.seance && opts.seance[id]) === "B" ? "B" : "A";
    const couleur = FONDS[(opts.fondRepos || {})[id]] ? (opts.fondRepos || {})[id] : "beurre", [bgc, titreC, txtC] = FONDS[couleur];
    const photo = ph(id) && (ph(id).url || ph(id).video), plein = lay === "A" && photo;
    const c = plein ? "var(--butter)" : titreC, cTxt = plein ? "#FFFFFF" : txtC;
    const base = { id, kind: "repos", photo: true, videoOK: lay === "A", layouts: ["A", "B"], layout: lay, fondRepos: couleur, ressenti, short: "Repos · " + soft };
    if (lay === "A") pages.push({ ...base, cap: `Repos A · ${when}`, bg: plein ? media(ph(id)) + veil : fill(bgc) + grain, fg: `${H(cTxt)}
        ${el("titre", "Titre", TS(soft, "Repos", c, !!plein, "off"))}
        ${ZONE(ressenti, cTxt, !!plein, false, id)}
        ${F(cTxt, "Repos · " + when, i)}` });
    else pages.push({ ...base, cap: `Repos B · ${when}`, bg: fill(bgc) + grain, fg: `${H(cTxt)}
        ${el("titre", "Titre", TS(soft, "Repos", c, false, "off"))}
        ${el("photo", "Photo", `<div class="frameW" style="left:470px;top:330px;width:500px;height:620px;rotate:4deg"><div class="in">${media(ph(id) && ph(id).url ? { url: ph(id).url } : null, 500 / 620)}</div></div>`)}
        ${ZONE(ressenti, cTxt, false, false, id)}
        ${F(cTxt, "Repos · " + when, i)}` });
  };
  jours.forEach((g, k) => !g.liste.length ? pageRepos(g.j, k + 2) : g.liste.length > 1 ? pageJournee(g.liste, k + 2) : pageSeance(g.liste[0], k + 2));

  /* dernière page · bilan */
  const P = R.par_sport || {}, v = P.velo || {}, c = P.course || {}, n = P.natation || {};
  const total = tempsSemaine(R.temps_total_s);
  const val = (o, unit) => o.seances ? `${unit === "m" ? Math.round(o.distance_km * 1000).toLocaleString("fr-FR") + " m" : fr(o.distance_km) + " km"}<br>${tempsSemaine(o.temps_s)}` : "repos";
  const b = opts.bilan === "B" ? "B" : "A";
  const ressentiBilan = (txt("bilan").ressenti || "").trim();   // ressenti de la semaine : seulement les mots de Clara
  if (b === "A") pages.push({ id: "bilan", kind: "bilan", layouts: ["A", "B"], layout: "A", cap: "Bilan A (annoté)", short: "Bilan", bg: fill("var(--butter)") + grain, fg: `${H("var(--cherry)")}
    ${el("titre", "Titre", T("semaine " + esc(numero(W)), "Bilan", "var(--cherry)"))}
    ${el("cercles", "Cercles", `<svg class="svgline" style="left:90px;top:440px;width:900px;height:760px;--sc:var(--cherry)" viewBox="0 0 900 760" aria-hidden="true"><ellipse cx="300" cy="260" rx="250" ry="235" transform="rotate(-4 300 260)"/><ellipse cx="600" cy="260" rx="250" ry="232" transform="rotate(5 600 260)"/><ellipse cx="450" cy="470" rx="245" ry="220" transform="rotate(-2 450 470)"/></svg>
      <div class="ab" style="left:150px;top:540px;width:300px;text-align:center;color:var(--cherry)"><div class="lbl" style="position:static">Vélo</div><div class="hand" style="font-size:52px;margin-top:8px">${val(v)}</div></div>
      <div class="ab" style="left:630px;top:540px;width:300px;text-align:center;color:var(--cherry)"><div class="lbl" style="position:static">Course</div><div class="hand" style="font-size:52px;margin-top:8px">${val(c)}</div></div>
      <div class="ab" style="left:390px;top:1000px;width:300px;text-align:center;color:var(--cherry)"><div class="lbl" style="position:static">Natation</div><div class="hand" style="font-size:52px;margin-top:8px">${val(n, "m")}</div></div>
      <div class="ab cond" style="left:0;right:0;top:720px;text-align:center;font-size:96px;color:var(--cherry)">${total}</div>`)}
    ${ZONE(ressentiBilan, "var(--cherry)", false, false, "bilan")}
    ${F("var(--cherry)", count + " · " + dates, N - 1)}` });
  else {
    const sports = [["Natation", n, "m"], ["Vélo", v], ["Course", c]];
    const maxT = Math.max(1, ...sports.map(([, o]) => o.temps_s || 0));
    const pj = R.par_jour_s || {}, DAYS = [["L","lundi"],["M","mardi"],["M","mercredi"],["J","jeudi"],["V","vendredi"],["S","samedi"],["D","dimanche"]];
    const maxJ = Math.max(1, ...DAYS.map(([, k]) => pj[k] || 0));
    pages.push({ id: "bilan", kind: "bilan", layouts: ["A", "B"], layout: "B", cap: "Bilan B (données)", short: "Bilan", bg: fill("var(--blue)") + grain, fg: `${H("var(--cherry)")}
      ${el("titre", "Titre", T(dates, "Récap", "var(--cherry)"))}
      ${el("totaux", "Totaux", `<div class="ab" style="left:64px;right:64px;top:470px;display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:20px;align-items:end">${sw("Temps total", total, "var(--cherry)", 150)}${sw("Séances", String(nbSea), "var(--cherry)")}${sw("Dénivelé", (R.denivele_total_m || 0) + " m", "var(--cherry)")}</div>`)}
      ${el("sports", "Barres par sport", `<div class="ab" style="left:64px;right:64px;top:720px;display:grid;gap:26px;color:var(--cherry)">${sports.map(([k, o, u]) => `<div style="display:grid;grid-template-columns:170px 1fr 300px;gap:24px;align-items:center"><span class="lbl" style="position:static;opacity:1">${k}</span><div class="bar3"><i style="width:${((o.temps_s || 0) / maxT * 100).toFixed(1)}%"></i></div><span class="cond" style="font-size:48px;text-align:right">${o.seances ? (u === "m" ? Math.round(o.distance_km * 1000).toLocaleString("fr-FR") + " m" : fr(o.distance_km) + " km") + " · " + tempsSemaine(o.temps_s) : "—"}</span></div>`).join("")}</div>`)}
      ${el("jours", "Barres par jour", `<div class="ab" style="left:64px;right:64px;top:990px;height:220px;display:grid;grid-template-columns:repeat(7,1fr);gap:22px;align-items:end;color:var(--cherry)">${DAYS.map(([d, k]) => { const t = pj[k] || 0; return `<div style="display:grid;gap:10px;justify-items:center;align-content:end;height:100%"><div style="width:70%;height:${t ? Math.max(12, Math.round(t / maxJ * 150)) : 6}px;background:${t ? "var(--cherry)" : "rgba(122,14,19,.2)"};border-radius:10px"></div><span class="lbl" style="position:static;opacity:1">${d}</span></div>`; }).join("")}</div>`)}
      ${ZONE(ressentiBilan, "var(--cherry)", false, false, "bilan")}
      ${F("var(--cherry)", "Prépa 70.3 Rapperswil · données Strava", N - 1)}` });
  }

  /* toute dernière page · debrief : même allure que la garde B, pour « refermer le livre ».
     Texte = uniquement les mots écrits par Clara dans le Studio (sinon cadre vide, jamais exporté). */
  const debrief = (txt("debrief").texte || "").trim();
  pages.push({ id: "debrief", kind: "debrief", photo: true, layouts: null, cap: "Debrief de la semaine", short: "Debrief", bg: fill("var(--cherry)") + grain, fg: `${H("#FFFFFF")}
    ${el("titre", "Titre", `<div class="ab cond" style="left:0;right:0;top:150px;text-align:center;font-size:180px;color:#fff">Debrief</div>`)}
    ${el("numero", "Numéro", `<div class="ab hand" style="left:90px;top:290px;font-size:110px;color:var(--butter);rotate:-8deg">n°${esc(numero(W))}</div>`)}
    ${el("photo", "Photo", `<div class="frameW" style="left:80px;top:470px;width:430px;height:520px;rotate:-4deg"><div class="in">${media(photoSeule(ph("debrief")), 430 / 520)}</div></div>`)}
    ${sousTitre ? el("question", "Question de la garde", `<div class="ab serif" style="left:570px;right:64px;top:470px;font-size:52px;line-height:1.05;white-space:pre-line;color:var(--butter)">${esc(sousTitre)}</div>`) : ""}
    ${debrief
      ? el("texte", "Debrief", `<div class="ab hand" style="left:570px;right:64px;top:${sousTitre ? 640 : 480}px;font-size:46px;white-space:pre-line;color:#fff">${esc(debrief)}</div>`)
      : el("texte", "Debrief (vide)", `<div class="ab vide" style="left:570px;right:64px;top:${sousTitre ? 640 : 480}px;height:420px">Ton debrief de la semaine : écris-le à droite</div>`)}
    ${F("#FFFFFF", "Debrief · " + dates, N)}` });

  /* textes libres ajoutés par Clara (ses mots à elle) : police manuscrite, serif ou titre ; couleur et taille au choix */
  const TX_POL = { main: "hand", serif: "serif", titre: "cond" }, TX_COUL = { jaune: "var(--butter)", blanc: "#FFFFFF", rouge: "var(--cherry)", bleu: "var(--blue)" };
  const TX_TAILLE = { main: { S: 34, M: 46, L: 64 }, serif: { S: 40, M: 56, L: 80 }, titre: { S: 64, M: 96, L: 140 } };
  pages.forEach(p => {
    (((opts.textes || {})[p.id]) || []).forEach((x, k) => {
      const pol = TX_POL[x.police] ? x.police : "main", taille = (TX_TAILLE[pol] || {})[x.taille] || TX_TAILLE[pol].M;
      p.fg += x.texte && x.texte.trim()
        ? el("txt-" + x.id, "Texte libre " + (k + 1), `<div class="ab ${TX_POL[pol]} ${x.ombre ? "sh" : ""}" style="left:64px;top:${560 + k * 90}px;width:600px;font-size:${taille}px;line-height:1.1;white-space:pre-line;color:${TX_COUL[x.couleur] || TX_COUL.blanc}">${esc(x.texte)}</div>`)
        : el("txt-" + x.id, "Texte libre " + (k + 1) + " (vide)", `<div class="ab vide" style="left:64px;top:${560 + k * 90}px;width:600px;height:80px">Texte libre : écris-le à droite</div>`);
    });
  });

  /* stickers de la bibliothèque ajoutés par Clara sur chaque page */
  const lib = [...(opts.lib || []), ...PRESETS], aj = opts.ajouts || {};   // bibliothèque + collection DA
  pages.forEach(p => {
    p.ajouts = (aj[p.id] || []).filter(sid => lib.some(d => d.id === sid));
    const s = seances.find(x => "s-" + x.strava_id === p.id);
    p.ajouts.forEach((sid, k) => {
      const def = lib.find(d => d.id === sid);
      p.fg += el("stk-" + sid, "Sticker : " + esc(def.nom || def.type), stickerHTML(def, { x: 64 + k * 24, y: 430 + k * 170, seance: s, W, dateCourse: opts.dateCourse, ref: W.au, polyFallback: seances.find(x => x.polyline) }));
    });
  });
  return pages;
}

/* ---------- stickers personnalisés (onglet Stickers) ---------- */
// def = { id, nom, type: "record"|"etiquette"|"jx"|"donnees", couleur: "cerise"|"beurre"|"bleu"|"blanc", fond: "plein"|"sans", ... }
const COUL = { cerise: ["var(--cherry)", "#fff"], beurre: ["var(--butter)", "var(--cherry)"], bleu: ["var(--blue)", "var(--cherry)"], blanc: ["#fff", "var(--cherry)"] };
const TXT = { cerise: "var(--cherry)", beurre: "var(--butter)", bleu: "var(--blue)", blanc: "#fff" };
function joursAvant(dateCourse, ref) {
  if (!dateCourse || !ref) return null;
  return Math.round((new Date(dateCourse + "T00:00:00") - new Date(String(ref).slice(0, 10) + "T00:00:00")) / 864e5);
}
// valeurs « données » : celles de la séance de la page, sinon les totaux de la semaine
function donnees(champs, s, W) {
  const out = [];
  if (s) {
    const swim = s.sport === "natation";
    for (const c of champs) {
      if (c === "distance") out.push(["Distance", swim ? Math.round((s.distance_km || 0) * 1000).toLocaleString("fr-FR") + " m" : fr(s.distance_km) + " km"]);
      if (c === "temps") out.push(["Temps", duree(s.duree_s)]);
      if (c === "allure") out.push(s.sport === "velo" ? ["Moyenne", fr(s.vitesse_kmh) + " km/h"] : ["Allure", s.allure || "—"]);
      if (c === "denivele") out.push(["D+", (s.denivele_m || 0) + " m"]);
      if (c === "fc" && s.fc_moyenne) out.push(["FC moy.", s.fc_moyenne + " bpm"]);
    }
  } else if (W) {
    const R = W.resume || {}, P = R.par_sport || {};
    const km = (P.velo?.distance_km || 0) + (P.course?.distance_km || 0) + (P.natation?.distance_km || 0);
    for (const c of champs) {
      if (c === "distance") out.push(["Distance", fr(km) + " km"]);
      if (c === "temps") out.push(["Temps total", tempsSemaine(R.temps_total_s)]);
      if (c === "denivele") out.push(["D+", (R.denivele_total_m || 0) + " m"]);
      if (c === "seances") out.push(["Séances", String(R.nombre_seances || 0)]);
    }
  }
  return out;
}
// semaine de prépa d'une date (S0 = semaine du lundi 23 nov. 2026)
const numSemaine = ref => Math.floor((new Date(String(ref).slice(0, 10) + "T00:00:00") - new Date("2026-11-23T00:00:00")) / (7 * 864e5));
const DIST703 = [["Swim", "1,9 km"], ["Bike", "90 km"], ["Run", "21,1 km"]];
function dateLongue(iso) {
  if (!iso) return "";
  const [y, m, j] = iso.split("-").map(Number), d = new Date(y, m - 1, j);
  return `${JOURS[d.getDay()]} ${j} ${["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"][m - 1]} ${y}`;
}
/* ---------- stickers « scrapbook » course à pied (dessinés en code, couleurs de la charte) ---------- */
const HEX = { cerise: "#7A0E13", beurre: "#F3E3A0", bleu: "#CFDDEE", blanc: "#FFFFFF" };
const CONTRASTE = { cerise: "#FFFFFF", beurre: "#7A0E13", bleu: "#7A0E13", blanc: "#7A0E13" };
// petit hasard « fixe » : le même texte donne toujours le même collage
const hasard = (seed, i) => { const x = Math.sin((seed + 1) * 9301 + i * 49297) * 10000; return x - Math.floor(x); };
const graine = s => [...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0);
function gribouillis() {
  let d = "", a = 0;
  for (let i = 0; i < 260; i++) {
    a += 0.42 + hasard(7, i) * 0.25;
    const r = 70 + 60 * hasard(3, i), x = 160 + Math.cos(a) * r * 1.25 + (hasard(5, i) - .5) * 40, y = 130 + Math.sin(a) * r * .9 + (hasard(9, i) - .5) * 40;
    d += (i ? " L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
  }
  return d;
}
const GRIB = gribouillis();
function scrap(def, ctx) {
  const at = `left:${ctx.x}px;top:${ctx.y}px`, main = HEX[def.couleur] || HEX.cerise, contre = CONTRASTE[def.couleur] || "#fff";
  const t = esc(def.texte || "");
  switch (def.type) {
    case "lettres": { // lettres découpées façon collage
      const s = graine(def.texte || ""), fonds = ["#FFFFFF", "#EFE6D2", "#F3E3A0", "#7A0E13", "#CFDDEE", "#1E1B19"], polices = ["cond", "serif", "anton", "hand", "cond"];
      return `<div class="lettres" style="${at}">${[...(def.texte || "")].map((ch, i) => {
        if (ch === " ") return `<span class="esp"></span>`;
        const f = fonds[Math.floor(hasard(s, i) * fonds.length)], c = ["#7A0E13", "#1E1B19"].includes(f) ? "#FFFFFF" : (hasard(s, i + 50) > .5 ? "#7A0E13" : "#1E1B19");
        return `<span class="l ${polices[Math.floor(hasard(s, i + 9) * polices.length)]}" style="background:${f};color:${c};rotate:${((hasard(s, i + 3) - .5) * 14).toFixed(1)}deg;translate:0 ${((hasard(s, i + 7) - .5) * 14).toFixed(0)}px">${esc(ch)}</span>`;
      }).join("")}</div>`;
    }
    case "bulle": return `<div class="bulle" style="${at};background:${main};color:${contre}"><i style="background:${main}"></i>${t}</div>`;
    case "gribouillis": return `<svg class="ill" style="${at};width:320px;height:260px" viewBox="0 0 320 260" aria-hidden="true"><path d="${GRIB}" fill="none" stroke="${def.couleur === "blanc" ? "#fff" : main}" stroke-width="2.2" stroke-linejoin="round"/></svg>`;
    case "pansement": return `<div class="pansement" style="${at}"><span class="pad"><svg viewBox="0 0 24 22" width="38" height="34" aria-hidden="true"><path d="M12 21 C 5 15 1 11 1 6.5 C 1 3.4 3.4 1 6.4 1 C 8.7 1 10.7 2.4 12 4.4 C 13.3 2.4 15.3 1 17.6 1 C 20.6 1 23 3.4 23 6.5 C 23 11 19 15 12 21 Z" fill="${main === "#FFFFFF" ? "#7A0E13" : main}"/></svg></span></div>`;
    case "gel": return `<svg class="ill ombre" style="${at};width:230px;height:350px;rotate:-8deg" viewBox="0 0 230 350" aria-hidden="true">
      <path d="M28 14 H202 V58 L214 72 V312 Q214 336 190 336 H40 Q16 336 16 312 V72 L28 58 Z" fill="${main}" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>
      <path d="M30 40 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10 l10 10 l10 -10" fill="none" stroke="${contre}" stroke-width="3" opacity=".5"/>
      <path d="M202 58 l-16 0 l8 -12 z" fill="#fff"/>
      <rect x="40" y="112" width="150" height="150" rx="18" fill="#fff"/>
      <text x="115" y="196" text-anchor="middle" class="svg-cond" font-size="68" fill="#7A0E13">GEL</text>
      <text x="115" y="236" text-anchor="middle" class="svg-hand" font-size="26" fill="#7A0E13">${t || "énergie"}</text></svg>`;
    case "medaille": return `<svg class="ill ombre" style="${at};width:260px;height:400px" viewBox="0 0 260 400" aria-hidden="true">
      <path d="M60 0 H120 L150 170 H100 Z" fill="#7A0E13"/><path d="M140 0 H200 L160 170 H110 Z" fill="#CFDDEE"/><path d="M128 0 h4 l-2 170 z" fill="#fff" opacity=".6"/>
      <circle cx="130" cy="260" r="112" fill="#D9B649"/><circle cx="130" cy="260" r="92" fill="#F3E3A0" stroke="#C9A43A" stroke-width="6"/>
      <text x="130" y="282" text-anchor="middle" class="svg-cond" font-size="70" fill="#7A0E13">${t || "70.3"}</text>
      <text x="130" y="318" text-anchor="middle" class="svg-cond" font-size="22" fill="#7A0E13" letter-spacing="3">FINISHER</text></svg>`;
    case "chrono": return `<svg class="ill ombre" style="${at};width:280px;height:420px" viewBox="0 0 280 420" aria-hidden="true">
      <rect x="85" y="0" width="110" height="130" rx="20" fill="#1E1B19"/><rect x="85" y="290" width="110" height="130" rx="20" fill="#1E1B19"/>
      <circle cx="140" cy="210" r="122" fill="${main}"/><circle cx="140" cy="210" r="100" fill="#fff"/>
      <rect x="258" y="190" width="18" height="40" rx="6" fill="${main}"/>
      <text x="140" y="232" text-anchor="middle" class="svg-cond" font-size="64" fill="#7A0E13">${t || "06:00"}</text></svg>`;
    case "bidon": return `<svg class="ill ombre" style="${at};width:190px;height:400px;rotate:6deg" viewBox="0 0 190 400" aria-hidden="true">
      <rect x="70" y="0" width="50" height="40" rx="10" fill="#F3E3A0"/><path d="M50 40 H140 L150 80 H40 Z" fill="#F3E3A0"/>
      <path d="M40 80 H150 Q172 160 150 200 Q172 260 150 330 Q148 392 95 392 Q42 392 40 330 Q18 260 40 200 Q18 160 40 80 Z" fill="${main === "#FFFFFF" ? "#CFDDEE" : main}" opacity=".95"/>
      <rect x="40" y="210" width="110" height="80" fill="#fff"/><text x="95" y="262" text-anchor="middle" class="svg-cond" font-size="40" fill="#7A0E13">${t || "H2O"}</text></svg>`;
    case "banane": return `<svg class="ill ombre" style="${at};width:360px;height:220px;rotate:-12deg" viewBox="0 0 360 220" aria-hidden="true">
      <path d="M20 40 C 60 170 260 210 340 90 C 300 150 120 150 40 30 Z" fill="#F3D35A" stroke="#C9A43A" stroke-width="4"/>
      <path d="M40 30 C 120 140 290 140 330 96" fill="none" stroke="#E0B93A" stroke-width="5"/><path d="M14 26 l20 4 l-4 16 z" fill="#5A4220"/><circle cx="342" cy="88" r="7" fill="#5A4220"/></svg>`;
    case "fleur": return `<svg class="ill ombre" style="${at};width:240px;height:240px" viewBox="-120 -120 240 240" aria-hidden="true">
      ${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-58" rx="40" ry="58" transform="rotate(${r})" fill="${def.couleur === "beurre" ? "#F3E3A0" : def.couleur === "cerise" ? "#A3262C" : "#9DB8DC"}" stroke="#fff" stroke-width="5"/>`).join("")}
      <circle r="26" fill="${def.couleur === "beurre" ? "#7A0E13" : "#F3C94F"}"/></svg>`;
    case "noeud": return `<svg class="ill ombre" style="${at};width:320px;height:260px" viewBox="0 0 320 260" aria-hidden="true">
      <defs><pattern id="vichy" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#fff"/><rect width="12" height="24" fill="${main === "#FFFFFF" ? "#7A0E13" : main}" opacity=".55"/><rect width="24" height="12" fill="${main === "#FFFFFF" ? "#7A0E13" : main}" opacity=".55"/></pattern></defs>
      <path d="M160 100 C 110 20 20 20 30 90 C 40 150 120 140 160 110 Z" fill="url(#vichy)" stroke="#5A0A0E" stroke-width="3"/>
      <path d="M160 100 C 210 20 300 20 290 90 C 280 150 200 140 160 110 Z" fill="url(#vichy)" stroke="#5A0A0E" stroke-width="3"/>
      <path d="M150 112 L110 240 L140 226 L150 250 L165 118 Z" fill="url(#vichy)" stroke="#5A0A0E" stroke-width="3"/>
      <path d="M170 112 L210 240 L180 226 L170 250 L155 118 Z" fill="url(#vichy)" stroke="#5A0A0E" stroke-width="3"/>
      <rect x="140" y="88" width="40" height="34" rx="10" fill="url(#vichy)" stroke="#5A0A0E" stroke-width="3"/></svg>`;
    case "definition": return `<div class="defi" style="${at}"><p><b>tri·ath·lon</b> <span>[tri-at-lon]</span> <i>n. m.</i></p>
      <p>Épreuve qui enchaîne <mark>natation</mark>, vélo et course à pied. <i>Half</i> : 1,9 km · 90 km · 21,1 km.</p></div>`;
    case "chaussure": if (window.SANS_CHAUSSURES) return null; return `<img class="shoe cut" src="../../assets/chaussures/${["brooks", "mizuno"].includes(def.modele) ? def.modele : "kiprun"}.png" alt="" style="${at};width:380px;rotate:-10deg">`;
  }
  return null;
}

function stickerHTML(def, ctx) {
  const sc = scrap(def, ctx); if (sc !== null) return sc;
  const plein = def.fond !== "sans", [bg, fgc] = COUL[def.couleur] || COUL.cerise;
  const col = plein ? fgc : (TXT[def.couleur] || "#fff");
  const box = (inner, cls = "") => `<div class="stk ${cls} ${plein ? "" : "sans" + (def.couleur === "cerise" ? "" : " sh")}" style="left:${ctx.x}px;top:${ctx.y}px;${plein ? `background:${bg};` : ""}color:${col}">${inner}</div>`;
  const n = numSemaine(ctx.ref || new Date().toISOString()), j = joursAvant(ctx.dateCourse, ctx.ref);
  const jx = j === null ? "J-?" : j >= 0 ? "J-" + j : "J+" + (-j);
  if (def.type === "pastille") return box(`<span class="stk-p">${esc(def.texte || "")}</span>`, "pill");
  if (def.type === "dossard") {
    const big = def.contenu === "jx" ? jx : def.contenu === "texte" ? esc(def.texte || "") : String(n);
    return `<div class="bib" style="left:${ctx.x}px;top:${ctx.y}px"><div class="top"><span>Half Ironman</span><i>prépa 70.3</i><span>S${n}</span></div>
      <div class="num">${big}</div>
      <div class="row">${DIST703.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join("")}</div>
      <span class="pin" style="left:14px;top:80px"></span><span class="pin" style="right:14px;top:80px"></span><span class="pin" style="left:14px;bottom:14px"></span><span class="pin" style="right:14px;bottom:14px"></span></div>`;
  }
  if (def.type === "billet") return `<div class="billet" style="left:${ctx.x}px;top:${ctx.y}px;background:${plein ? bg : "#fff"};color:${plein ? fgc : "var(--cherry)"}">
      <div class="b-k">Billet · Half Ironman</div><div class="b-t">Rapperswil <span>70.3</span></div><div class="b-d">${dateLongue(ctx.dateCourse)}</div>
      <div class="b-sep"></div><div class="b-r">${DIST703.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join("")}</div></div>`;
  if (def.type === "progression") {
    const total = ctx.dateCourse ? numSemaine(ctx.dateCourse) : 27;
    return box(`<span class="stk-k">Prépa 70.3 · Rapperswil</span><span class="stk-v">Semaine ${Math.max(0, n)} / ${total}</span>
      <div class="ticks">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>`);
  }
  if (def.type === "trio") return `<div class="trio" style="left:${ctx.x}px;top:${ctx.y}px">${DIST703.map(([k, v], i) => `<span class="t${i}"><b>${k}</b>${v}</span>`).join("")}</div>`;
  if (def.type === "trace") {
    const s = (ctx.seance && ctx.seance.polyline) ? ctx.seance : (ctx.polyFallback || null);
    return s ? route(s.polyline, 420, ctx.x, ctx.y, TXT[def.couleur] || "var(--butter)", 10) : box(`<span class="stk-k">Pas de tracé GPS</span>`);
  }
  if (def.type === "cercle") return loop(ctx.x, ctx.y, 520, 300, TXT[def.couleur] || "var(--butter)", -3).replace('class="svgline"', 'class="svgline epais"');
  if (def.type === "fleche") return `<svg class="svgline epais" style="left:${ctx.x}px;top:${ctx.y}px;width:300px;height:200px;--sc:${TXT[def.couleur] || "#fff"}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M6 86 C 22 40, 52 18, 92 22 M92 22 l-15 -9 M92 22 l-11 13"/></svg>`;
  if (def.type === "record") return box(`<span class="stk-k">${esc(def.label || "Nouveau record")}</span><span class="stk-v">${esc(def.distance || "")}${def.temps ? " · " + esc(def.temps) : ""}</span>`);
  if (def.type === "etiquette") return box(def.police === "manuscrit" ? `<span class="stk-h">${esc(def.texte || "")}</span>` : `<span class="stk-v">${esc(def.texte || "")}</span>`);
  if (def.type === "jx") { const j = joursAvant(ctx.dateCourse, ctx.ref); return box(`<span class="stk-v">${j === null ? "J-?" : j >= 0 ? "J-" + j : "J+" + (-j)}</span><span class="stk-k">${esc(def.texte ?? "avant Rapperswil")}</span>`); }
  if (def.type === "donnees") {
    const d = donnees(def.champs || [], ctx.seance, ctx.W);
    return box(`<div class="stk-grid">${d.map(([k, v]) => `<div class="kv"><b>${k}</b><span>${esc(v)}</span></div>`).join("") || `<span class="stk-k">Aucune donnée</span>`}</div>`);
  }
  return "";
}

// Collection DA : stickers prêts à l'emploi pour les stories (aucun ressenti inventé : seulement des
// types de séance, des repères de prépa et des données réelles)
const PRESETS = [
  { id: "p-jx", nom: "J-xx avant Rapperswil", type: "jx", couleur: "cerise", fond: "plein", texte: "avant Rapperswil" },
  { id: "p-jx2", nom: "J-xx sans fond", type: "jx", couleur: "beurre", fond: "sans", texte: "avant Rapperswil" },
  { id: "p-dossard", nom: "Dossard de la semaine", type: "dossard", couleur: "cerise", fond: "plein", contenu: "semaine" },
  { id: "p-dossard-jx", nom: "Dossard J-xx", type: "dossard", couleur: "cerise", fond: "plein", contenu: "jx" },
  { id: "p-billet", nom: "Billet Rapperswil 70.3", type: "billet", couleur: "beurre", fond: "plein" },
  { id: "p-prog", nom: "Progression de la prépa", type: "progression", couleur: "bleu", fond: "plein" },
  { id: "p-trio", nom: "Swim · Bike · Run", type: "trio", couleur: "cerise", fond: "plein" },
  { id: "p-jour", nom: "Séance du jour", type: "pastille", couleur: "cerise", fond: "plein", texte: "Séance du jour" },
  { id: "p-repos", nom: "Jour de repos", type: "pastille", couleur: "bleu", fond: "plein", texte: "Jour de repos" },
  { id: "p-longue", nom: "Sortie longue", type: "pastille", couleur: "beurre", fond: "plein", texte: "Sortie longue" },
  { id: "p-frac", nom: "Fractionné", type: "pastille", couleur: "blanc", fond: "plein", texte: "Fractionné" },
  { id: "p-ht", nom: "Home trainer", type: "pastille", couleur: "cerise", fond: "plein", texte: "Home trainer" },
  { id: "p-brick", nom: "Enchaînement vélo-course", type: "pastille", couleur: "beurre", fond: "plein", texte: "Enchaînement vélo → course" },
  { id: "p-prepa", nom: "prépa 70.3 (manuscrit)", type: "etiquette", couleur: "beurre", fond: "sans", texte: "prépa 70.3", police: "manuscrit" },
  { id: "p-data", nom: "Données de la séance", type: "donnees", couleur: "cerise", fond: "plein", champs: ["distance", "temps", "allure"] },
  { id: "p-trace", nom: "Tracé GPS", type: "trace", couleur: "beurre", fond: "sans" },
  { id: "p-cercle", nom: "Cercle tracé main", type: "cercle", couleur: "beurre", fond: "sans" },
  { id: "p-fleche", nom: "Flèche tracée main", type: "fleche", couleur: "blanc", fond: "sans" },
  // scrapbook course à pied
  { id: "p-gel", nom: "Gel énergétique", type: "gel", couleur: "cerise", texte: "caféine" },
  { id: "p-gel2", nom: "Gel citron", type: "gel", couleur: "beurre", texte: "citron" },
  { id: "p-pansement", nom: "Pansement anti-ampoule", type: "pansement", couleur: "cerise" },
  { id: "p-medaille", nom: "Médaille finisher", type: "medaille", couleur: "cerise", texte: "70.3" },
  { id: "p-chrono", nom: "Chrono", type: "chrono", couleur: "cerise", texte: "06:00" },
  { id: "p-bidon", nom: "Bidon", type: "bidon", couleur: "bleu", texte: "H2O" },
  { id: "p-banane", nom: "Banane", type: "banane", couleur: "beurre" },
  { id: "p-chaussure", nom: "Chaussure Kiprun détourée", type: "chaussure", modele: "kiprun" },
  { id: "p-chaussure2", nom: "Chaussure Brooks détourée", type: "chaussure", modele: "brooks" },
  { id: "p-chaussure3", nom: "Chaussure Mizuno détourée", type: "chaussure", modele: "mizuno" },
  { id: "p-lettres1", nom: "Lettres découpées LONG RUN", type: "lettres", texte: "LONG RUN" },
  { id: "p-lettres2", nom: "Lettres découpées KM", type: "lettres", texte: "KM" },
  { id: "p-lettres3", nom: "Lettres découpées 70.3", type: "lettres", texte: "70.3" },
  { id: "p-lettres4", nom: "Lettres découpées PR", type: "lettres", texte: "PR" },
  { id: "p-bulle", nom: "Bulle « run club »", type: "bulle", couleur: "cerise", texte: "run club" },
  { id: "p-bulle2", nom: "Bulle « km 18 »", type: "bulle", couleur: "bleu", texte: "km 18" },
  { id: "p-grib", nom: "Gribouillis", type: "gribouillis", couleur: "cerise" },
  { id: "p-defi", nom: "Définition tri·ath·lon", type: "definition", couleur: "beurre" },
  { id: "p-fleur", nom: "Fleur bleue", type: "fleur", couleur: "bleu" },
  { id: "p-noeud", nom: "Nœud vichy cerise", type: "noeud", couleur: "cerise" }
];

// nom de fichier d'export : S1_02_course.png
const slug = p => p.id === "garde" ? "garde" : p.id === "bilan" ? "bilan" : (p.short.split(" · ")[0] || "seance").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "page";
window.PAGES = { build, datesTxt, slug, stickerHTML, joursAvant, TYPE_BG, PRESETS, styleCadrage };
})();
