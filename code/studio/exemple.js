// À quoi sert ce fichier : les Reels d'exemple animés (Calendrier et Fabrique). Chaque plan est un petit dessin aux couleurs
// du Studio, avec les textes et le rythme du modèle, pour voir l'idée avant de filmer. Aucune vidéo d'Instagram n'est reprise.
// Les dessins à montrer sont dans tendances.js : « sc » = une scène par plan (deux par plan en mise en page « duo »).
(() => {
"use strict";
const L = 1080, H = 1920, C = "#7A0E13", R = "#C8412F", B = "#F3E3A0", U = "#CFDDEE", N = "#2A0A0C", W = "#F7F2E8", P = "#E3A783";
let nb = false;   // noir et blanc
const k = c => { if (!nb) return c; const [r, v, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), m = Math.round(r * .3 + v * .59 + b * .11); return `rgb(${m},${m},${m})`; };
const fond = (g, a, b, y) => { g.fillStyle = k(a); g.fillRect(0, -500, L, H + 500); if (b) { g.fillStyle = k(b); g.fillRect(0, y, L, H - y); } };
const rond = (g, x, y, r, c) => { g.fillStyle = k(c); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const trait = (g, pts, w, c) => { g.strokeStyle = k(c); g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const boite = (g, x, y, w, h, r, c) => { g.fillStyle = k(c); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const bout = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];
// membre à deux segments : a = angle du haut, b = angle du bas (0 = vers le sol)
const membre = (g, x, y, a, b, l1, l2, w, c1, c2) => { const m = bout(x, y, a, l1), f = bout(m[0], m[1], b, l2); trait(g, [m, f], w, c2 || c1); trait(g, [[x, y], m], w, c1); return f; };
// genou entre la hanche et la pédale
const genou = (a, b, l1, l2) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(l1 + l2 - 1, Math.hypot(dx, dy)), t = Math.atan2(dy, dx) - Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)); return [a[0] + Math.cos(t) * l1, a[1] + Math.sin(t) * l1]; };
const place = (g, x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); };
const defile = (g, t, y, v, pas, f) => { for (let x = -pas + (pas - (t * v) % pas); x < L + pas; x += pas) f(x, y); };

function coureur(g, t, haut = R, bas = N) {   // pieds vers y = 0
  const p = t * 9, s = Math.sin(p), b = Math.abs(Math.cos(p)) * 24; g.translate(0, -b);
  membre(g, 20, -590, -s * .9, -s * .9 + 1.3, 130, 120, 46, P); const j = (q, c) => { const a = Math.sin(q) * .85, f = membre(g, 0, -340, a, a - .25 - Math.max(0, Math.cos(q)) * 1.3, 170, 170, 62, c, P); trait(g, [f, [f[0] + 50, f[1] + 4]], 40, W); }; j(p + Math.PI, bas); j(p, bas);
  trait(g, [[0, -350], [30, -580]], 112, haut); rond(g, 58, -720, 66, P); trait(g, [[10, -765], [98, -765]], 34, C); trait(g, [[-5, -735], [-70, -700 + s * 14]], 34, N); membre(g, 20, -590, s * .9, s * .9 + 1.3, 130, 120, 46, P);
}
function cycliste(g, t, haut = R) {
  const a = t * 7, roue = x => { g.strokeStyle = k(N); g.lineWidth = 20; g.beginPath(); g.arc(x, -165, 160, 0, 7); g.stroke(); for (let i = 0; i < 6; i++) trait(g, [[x, -165], [x + Math.cos(a + i * 1.05) * 150, -165 + Math.sin(a + i * 1.05) * 150]], 4, N); };
  roue(-235); roue(235); const h = [-95, -450], pied = q => [Math.cos(q) * 62, -165 + Math.sin(q) * 62], j = (q, c) => { const f = pied(q), m = genou(h, f, 180, 185); trait(g, [m, f], 50, P); trait(g, [h, m], 62, c); trait(g, [f, [f[0] + 44, f[1]]], 34, W); };
  j(a + Math.PI, N); trait(g, [[-235, -165], [0, -165], [185, -385], [-75, -385], [-235, -165]], 20, B); trait(g, [[0, -165], [-90, -430]], 20, B); trait(g, [[235, -165], [180, -420], [250, -420]], 20, B); j(a, N);
  trait(g, [h, [110, -620]], 108, haut); trait(g, [[110, -610], [150, -500], [245, -430]], 44, P); rond(g, 190, -690, 62, P); g.fillStyle = k(W); g.beginPath(); g.ellipse(180, -725, 84, 50, .2, Math.PI, 0); g.fill();
}
const eau = (g, t, y, c, amp = 16) => { g.fillStyle = k(c); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= L; x += 30) g.lineTo(x, y + Math.sin(x / 90 + t * 3) * amp); g.lineTo(L, H); g.fill(); };
function nageur(g, t, bonnet = R) {
  const a = t * 4; const m = [Math.cos(a) * 190, Math.sin(a) * 190]; if (m[1] < 30) trait(g, [[0, 0], [m[0] * .55 + 10, m[1] * .75], m], 50, P); trait(g, [[-330, 30], [0, 10]], 96, N); rond(g, 110, -18, 66, P); g.fillStyle = k(bonnet); g.beginPath(); g.arc(108, -26, 70, Math.PI * .95, Math.PI * 1.95); g.fill(); trait(g, [[128, -14], [168, -14]], 22, N);
  for (let i = 0; i < 5; i++) rond(g, -370 - i * 26, -Math.abs(Math.sin(t * 11 + i)) * 74, 13, W);
}
const etoiles = (g, t) => { for (let i = 0; i < 26; i++) rond(g, (i * 379) % L, (i * 211) % 900, 3 + Math.abs(Math.sin(t * 2 + i)) * 4, W); };
const sol = (g, t, y, c, v) => defile(g, t, y, v, 260, x => trait(g, [[x, y], [x + 120, y]], 14, c));
const collines = (g, t, y, c, v) => { g.fillStyle = k(c); g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= L; x += 40) { const u = x + t * v; g.lineTo(x, y - 90 * Math.sin(u / 210) - 50 * Math.sin(u / 97)); } g.lineTo(L, H); g.fill(); };

const SCENES = {
  velo(g, t) { fond(g, U); rond(g, 830, 560, 120, B); collines(g, t, 1090, R, 60); fond2(g, 1350, C); sol(g, t, 1560, B, 900); place(g, 520, 1430, 1, () => cycliste(g, t)); },
  course(g, t) { fond(g, B); collines(g, t, 1080, U, 50); fond2(g, 1370, R); sol(g, t, 1590, W, 700); place(g, 530, 1450, .95, () => coureur(g, t, C)); },
  nage(g, t) { fond(g, U); defile(g, t, 700, 60, 220, x => { g.fillStyle = k(R); g.beginPath(); g.moveTo(x, 700); g.lineTo(x + 80, 700); g.lineTo(x + 40, 790); g.fill(); }); trait(g, [[0, 700], [L, 700]], 6, N); eau(g, t, 1130, "#8FB2D6"); place(g, 580, 1140 + Math.sin(t * 3) * 8, 1, () => nageur(g, t)); eau(g, t + 1, 1210, "#6F98C4"); defile(g, t, 1480, 300, 130, x => rond(g, x, 1480, 26, R)); },
  mer(g, t) { fond(g, "#E9A07A"); rond(g, 540, 1040, 190, B); eau(g, t, 1090, "#6F98C4", 22); place(g, 560, 1130 + Math.sin(t * 3) * 14, .9, () => nageur(g, t, B)); eau(g, t + 1, 1190, "#3F648F", 24); },
  nuit(g, t) { fond(g, "#1C1220"); etoiles(g, t); rond(g, 850, 420, 90, B); fond2(g, 1370, "#35222E"); sol(g, t, 1590, B, 700); defile(g, t, 0, 240, 720, x => { trait(g, [[x, 1370], [x, 700], [x + 90, 700]], 16, "#6F5E58"); rond(g, x + 100, 716, 34, B); }); place(g, 530, 1450, .95, () => coureur(g, t, U, C)); for (let i = 0; i < 40; i++) rond(g, ((i * 263 - t * 190) % L + L) % L, (i * 157 + t * 330) % H, 7, W); },
  reveil(g, t) { fond(g, "#1C1220"); etoiles(g, t); place(g, 540 + Math.sin(t * 46) * 9, 1080, 1, () => { rond(g, -170, -260, 80, R); rond(g, 170, -260, 80, R); trait(g, [[-150, 230], [-200, 310]], 34, R); trait(g, [[150, 230], [200, 310]], 34, R); rond(g, 0, 0, 290, R); rond(g, 0, 0, 236, W); trait(g, [[0, 0], bout(0, 0, Math.PI * .83 - Math.PI * 1.0 + .1, 0 + 120)], 26, N); trait(g, [[0, 0], [0, 170]], 18, N); rond(g, 0, 0, 22, C); }); },
  lit(g, t) { fond(g, "#4A2A35"); boite(g, 600, 480, 300, 300, 24, "#1C1220"); rond(g, 780, 600, 50, B); boite(g, 90, 1000, 60, 480, 20, B); boite(g, 90, 1260, 900, 150, 30, B); boite(g, 150, 1140, 260, 130, 50, W); rond(g, 330, 1130, 72, P); boite(g, 380, 1110 - Math.sin(t * 2) * 10, 600, 200, 90, R); g.fillStyle = k(W); for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; g.globalAlpha = 1 - u; g.font = `700 ${60 + u * 70}px "Inter",sans-serif`; g.fillText("z", 400 + u * 130 + i * 20, 1030 - u * 260); } g.globalAlpha = 1; },
  fete(g, t) { fond(g, "#1C1220"); for (let i = 0; i < 4; i++) { const u = (t * .7 + i * .27) % 1, x = 200 + (i * 337) % 760, y = 420 + (i * 149) % 380; g.globalAlpha = 1 - u; for (let j = 0; j < 14; j++) rond(g, x + Math.cos(j * .45) * u * 210, y + Math.sin(j * .45) * u * 210, 12, [R, B, U][i % 3]); g.globalAlpha = 1; } const c = Math.max(0, Math.sin(t * 4)) * 34, verre = (x, s) => place(g, x, 1240, 1, () => { g.rotate(s * .16); trait(g, [[0, 0], [0, 230]], 14, W); trait(g, [[-70, 236], [70, 236]], 14, W); boite(g, -62, -260, 124, 280, 56, B); boite(g, -62, -260, 124, 90, 20, W); }); verre(420 + c, 1); verre(660 - c, -1); },
  foule(g, t) { fond(g, B); fond2(g, 1240, U); defile(g, t, 0, 110, 190, x => place(g, x, 1230, .52, () => coureur(g, t + x, C))); fond2(g, 1600, R); place(g, 1180 - (t * 190) % 1300, 1590, .55, () => { g.scale(-1, 1); coureur(g, t, U); }); },
  table(g, t) { fond(g, U); fond2(g, 1080, C); g.fillStyle = k(W); g.beginPath(); g.ellipse(540, 1250, 400, 150, 0, 0, 7); g.fill(); g.strokeStyle = k("#E2C35F"); g.lineWidth = 26; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(540 + Math.cos(i * 2.1) * 130, 1170 + Math.sin(i * 1.7) * 46, 150, 52, i, 0, 7); g.stroke(); } rond(g, 520, 1080, 54, R); rond(g, 620, 1110, 46, R); const y = -Math.abs(Math.sin(t * 3)) * 190; trait(g, [[800, 1080 + y], [900, 760 + y]], 28, N); for (const d of [-28, 0, 28]) trait(g, [[800 + d, 1080 + y], [780 + d, 1170 + y]], 12, N); },
  pose(g, t) { fond(g, R); for (let i = 0; i < 16; i++) { const a = i * .393 + t * .25; g.fillStyle = k(i % 2 ? "#D65A42" : R); g.beginPath(); g.moveTo(540, 1000); g.lineTo(540 + Math.cos(a) * 1500, 1000 + Math.sin(a) * 1500); g.lineTo(540 + Math.cos(a + .393) * 1500, 1000 + Math.sin(a + .393) * 1500); g.fill(); } place(g, 540, 1500, 1, () => { trait(g, [[-30, -340], [-90, 0]], 66, N); trait(g, [[30, -340], [90, 0]], 66, N); trait(g, [[0, -360], [0, -580]], 130, C); const s = Math.sin(t * 5) * 14; trait(g, [[-40, -600], [-160, -720], [-130, -880 + s]], 48, P); trait(g, [[40, -600], [160, -720], [130, -880 - s]], 48, P); rond(g, 0, -730, 74, P); trait(g, [[-42, -738], [42, -738]], 30, N); trait(g, [[-24, -694], [0, -684], [24, -694]], 10, N); }); const e = (t % 1.6); if (e < .16) { g.globalAlpha = 1 - e / .16; fond(g, "#FFFFFF"); g.globalAlpha = 1; } },
  ko(g, t) { fond(g, U); fond2(g, 1220, B); place(g, 540, 1340, 1, () => { const r = Math.sin(t * 3) * 8; trait(g, [[90, 0], [250, -70], [380, 20]], 62, N); trait(g, [[90, 10], [270, 40], [430, 30]], 62, P); trait(g, [[-130, -8 - r], [90, 0]], 124, C); trait(g, [[-130, 0], [-190, 130], [-60, 170]], 46, P); trait(g, [[-130, -10], [-250, -130], [-380, -110]], 46, P); rond(g, -245, 0, 72, P); trait(g, [[-300, -40], [-272, 34]], 30, N); }); for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; rond(g, 295 + Math.cos(a) * 130, 1190 + Math.sin(a) * 34, 20, R); } },
  arrivee(g, t) { fond(g, U); fond2(g, 1370, C); boite(g, 110, 620, 80, 760, 10, N); boite(g, 890, 620, 80, 760, 10, N); boite(g, 110, 560, 860, 170, 20, R); for (let i = 0; i < 24; i++) { g.fillStyle = k((i + (i / 12 | 0)) % 2 ? W : N); g.fillRect(130 + (i % 12) * 68, 1370 + (i / 12 | 0) * 50, 68, 50); } place(g, 220 + (t * 210) % 640, 1420, .9, () => coureur(g, t, B)); for (let i = 0; i < 34; i++) boite(g, (i * 173) % L, (i * 97 + t * 420) % 1400, 22, 22, 4, [B, R, W][i % 3]); },
  montre(g, t) { fond(g, C); boite(g, 380, 420, 320, 1160, 60, N); boite(g, 290, 730, 500, 540, 110, N); boite(g, 330, 770, 420, 460, 80, W); const a = Math.min(1, (t % 3) / 2.4); g.strokeStyle = k(U); g.lineWidth = 36; g.beginPath(); g.arc(540, 1000, 150, 0, 7); g.stroke(); g.strokeStyle = k(R); g.lineCap = "round"; g.beginPath(); g.arc(540, 1000, 150, -1.57, -1.57 + a * 6.28); g.stroke(); for (let i = 0; i < 3; i++) boite(g, 478 + i * 46, 1040 - 90 * Math.abs(Math.sin(t * 4 + i)), 30, 20 + 90 * Math.abs(Math.sin(t * 4 + i)), 8, C); }
};
function fond2(g, y, c) { g.fillStyle = k(c); g.fillRect(0, y, L, H - y); }
function scene(g, nom, t) { nb = /-nb$/.test(nom); const f = SCENES[nom.replace("-nb", "")] || SCENES.course; g.save(); f(g, t); g.fillStyle = "rgba(20,4,6,.16)"; g.fillRect(-100, -500, L + 200, H + 500); g.restore(); nb = false; }

const duree = f => { const m = f.modele, n = m.mep === "duo" ? Math.ceil(m.plans / 2) : m.plans; return { n, d: m.pas * .5, total: n * m.pas * .5 }; };
let lien = null, police = false;
function peindre(c, f, jx, t) {
  const g = c.getContext("2d"), m = f.modele, { n, d } = duree(f), i = Math.min(n - 1, Math.floor(t / d)), e = c.width / L, S = f.sc, duo = m.mep === "duo"; g.setTransform(e, 0, 0, e, 0, 0);
  if (duo) [0, 1].forEach(q => { g.save(); g.beginPath(); g.rect(0, q * H / 2, L, H / 2); g.clip(); g.translate(0, q * H / 2 - 600); scene(g, S[(i * 2 + q) % S.length], t); g.restore(); });
  else { const z = 1.12 - .1 * Math.min(1, (t - i * d) / Math.min(d, .5)); g.save(); g.translate(L / 2, H / 2); g.scale(z, z); g.translate(-L / 2, -H / 2 + 230); scene(g, S[i % S.length], t); g.restore(); }
  m.textes.forEach((x, q) => { if (x.de && i + 1 < x.de || x.a && i + 1 > x.a) return; const s = ((f.ex || {})[q] || x.txt).replace(/\{jx\}/g, jx); window.FABRIQUE.ecrire(g, x, s); });
}
// lance l'exemple d'un format dans un canvas ; s'arrête tout seul quand le canvas quitte la page ; toucher = pause
function monter(c, f, jx) {
  if (lien) cancelAnimationFrame(lien.raf); const T = duree(f).total, l = lien = { raf: 0 }; let t = 0, avant = 0, marche = !matchMedia("(prefers-reduced-motion:reduce)").matches;
  const barre = c.parentElement.querySelector(".ex-t i"), dessine = () => { peindre(c, f, jx, t); if (barre) barre.style.width = t / T * 100 + "%"; };
  const tour = n => { if (lien !== l || !c.isConnected) return; if (marche) { t = (t + Math.min(.1, (n - (avant || n)) / 1000)) % T; dessine(); } avant = n; l.raf = requestAnimationFrame(tour); };
  c.onclick = () => { marche = !marche; c.setAttribute("aria-pressed", String(!marche)); }; c.onkeydown = e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); c.onclick(); } };
  dessine(); if (!police) window.FABRIQUE.polices().then(() => { police = true; if (lien === l) dessine(); }); l.raf = requestAnimationFrame(tour);
}
const html = (f, id) => `<div class="ex"><canvas id="${id}" width="405" height="720" role="button" tabindex="0" aria-pressed="false" aria-label="Reel d'exemple animé : ${f.nom.replace(/[<>"&]/g, "").replace("{jx}", "…")}. Toucher pour mettre en pause."></canvas><span class="ex-t"><i></i></span></div>`;
window.EXEMPLE = { monter, html, secondes: f => duree(f).total, scenes: Object.keys(SCENES), peindre };
})();
