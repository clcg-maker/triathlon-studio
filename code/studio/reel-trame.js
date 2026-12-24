// À quoi sert ce fichier : la TRAME fixe du Reel « récap de la semaine » (docs/trame-reel.md).
// Il ne dessine rien : il décide QUOI apparaît et QUAND, toujours sur un temps de la musique.
// Ouverture rapide → respiration → 7 jours → chute → mot de la fin → récap.
// Textes : jour, discipline et corps de séance viennent de Strava ; le reste = les mots de Clara, jamais inventés.
(function (racine) {
"use strict";
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const AUTRES = { WeightTraining: "renfo", Workout: "renfo", Crossfit: "crossfit", Yoga: "yoga", Pilates: "pilates", Walk: "marche", Hike: "rando", AlpineSki: "ski", BackcountrySki: "ski de rando", NordicSki: "ski de fond", Snowboard: "snowboard", Snowshoe: "raquettes", IceSkate: "patinage", Rowing: "rameur", RockClimbing: "escalade" };
const discipline = s => s.sport === "natation" ? "natation" : s.sport === "course" ? "course à pied" : s.sport === "velo" ? (s.virtuel ? "home trainer" : "vélo") : AUTRES[s.sport_strava] || String(s.sport_strava || s.sport || "séance").toLowerCase();

const SERIE = /\d+\s*[x×]\s*\(?\s*\d+/i;
const GENERIQUE = /^(course à pied|course|sortie|vélo|natation|nage|footing|marche|entraînement|séance|activité|home trainer|morning|lunch|afternoon|evening|night)( à vélo| à pied)?( virtuelle?)?( (dans|pendant|le|du|de|en|au|run|ride|swim|walk|workout)\b.*)?$/i;
const propre = t => String(t || "").replace(/^[\s•·*–—-]+/, "").replace(/[\s.!]+$/, "").replace(/\s+/g, " ").trim();
const sansSport = t => propre(t).replace(/^(home trainer|home traîner|natation|nat|course à pied|cap|vélo|run|swim)\s*[-–—:]\s*/i, "");
// corps d'une séance → { txt, rang } ; rang petit = plus parlant (sert quand il y a plusieurs séances du même sport)
function corps(s) {
  const lignes = String(s.description || "").split(/\n/).map(propre).filter(l => SERIE.test(l) && l.length <= 40);
  if (lignes.length) return { txt: lignes.length > 1 && (lignes[0] + lignes[1]).length <= 34 ? lignes[0] + " · " + lignes[1] : lignes[0], rang: 0 };
  const t = sansSport(s.titre);
  if (SERIE.test(t) && t.length <= 40) return { txt: t, rang: 0 };
  if (/\b(test|course officielle|compétition)\b/i.test(t) && t.length <= 40) return { txt: t, rang: 1 };
  if (t && t.length <= 32 && !GENERIQUE.test(propre(s.titre))) return { txt: t, rang: 2 };
  const km = s.sport === "natation" ? Math.round((s.distance_km || 0) * 1000) + " m" : String(s.distance_km || 0).replace(".", ",").replace(/(,\d)\d$/, "$1") + " km";
  return { txt: s.distance_km ? km + (s.allure ? " · " + s.allure : "") : s.duree || "", rang: 3 };
}
// un jour → { titre, sport, corps } d'après Strava
function jourStrava(W, j) {
  const du = String(W.du).split("-").map(Number), iso = new Date(Date.UTC(du[0], du[1] - 1, du[2] + j)).toISOString().slice(0, 10);
  const L = (W.seances || []).filter(s => String(s.date).slice(0, 10) === iso), sports = [...new Set(L.map(discipline))];
  if (!L.length) return { titre: JOURS[j], sport: "repos", corps: "", repos: true };
  const parSport = sports.map(n => L.filter(s => discipline(s) === n).map(s => ({ ...corps(s), d: s.duree_s || 0 })).sort((a, b) => a.rang - b.rang || b.d - a.d)[0].txt);
  return { titre: JOURS[j], sport: sports.join(" + "), corps: parSport.filter(Boolean).slice(0, 2).join(" · "), repos: false };
}

/* ---------- découpage en temps ---------- */
// plans : { intro:[], pause:[], j0…j6:[], chute:[] } ; textes : mots de Clara
// → { segs:[{ deb, fin, partie, plan, fixe }], blocs:[{ deb, fin, partie, … }], total } (tout en temps de musique)
// intro : "rapide" (plans éclair), "moyenne" (1 plan par temps) ou "calme" (2 plans de 2 temps, vidéos animées)
function monter(W, plans, textes, intro = "rapide") {
  const segs = [], blocs = []; let t = 0;
  const pl = k => plans[k] || [], bloc = (partie, n, x = {}) => { const b = { partie, deb: t, fin: t + n, ...x }; blocs.push(b); t += n; return b; };
  const seg = (deb, fin, partie, plan, fixe) => segs.push({ deb, fin, partie, plan: plan || null, fixe: !!fixe });
  const semaine = [0, 1, 2, 3, 4, 5, 6].flatMap(j => pl("j" + j));
  // ouverture : 4 temps de plans éclair (2 par temps, puis 4 par temps). Sans plans choisis : ceux de la semaine, mélangés.
  const melange = semaine.filter((_, i) => i % 2 === 0).concat(semaine.filter((_, i) => i % 2));
  const eclair = pl("intro").length ? pl("intro") : melange;
  const o = bloc("ouverture", 8); let n = 0;
  const pas = intro === "calme" ? [2, 2] : intro === "moyenne" ? [1, 1, 1, 1] : eclair.length >= 6 ? [.5, .5, .5, .5, .25, .25, .25, .25, .25, .25, .25, .25] : eclair.length >= 3 ? Array(8).fill(.5) : [1, 1, 1, 1];
  let u = o.deb; for (const p of pas) { seg(u, u + p, "ouverture", eclair.length ? eclair[n++ % eclair.length] : null, intro !== "calme"); u += p; }
  // respiration : 4 temps sur un plan calme
  seg(o.deb + 4, o.fin, "respiration", pl("pause")[0] || eclair[n % (eclair.length || 1)] || null, false);
  // les 7 jours : 4 temps, plus s'il y a beaucoup de plans ; chaque plan garde un nombre entier de temps
  for (let j = 0; j < 7; j++) {
    const P = pl("j" + j), s = jourStrava(W, j), tx = (textes.jours || {})[j] || {};
    const nb = P.length <= 2 ? 4 : P.length === 3 ? 6 : 8, b = bloc("jour", nb, { j, titre: s.titre, sport: tx.sport ?? s.sport, corps: tx.corps ?? s.corps });
    const G = P.slice(0, nb); if (!G.length) { seg(b.deb, b.fin, "jour", null); continue; }
    let d = b.deb; G.forEach((p, i) => { const f = b.deb + Math.round((i + 1) * nb / G.length); seg(d, f, "jour", p); d = f; });
  }
  // chute : 2 temps par image (4 s'il n'y en a qu'une), avec les phrases de Clara
  const C = pl("chute").slice(0, 2), ph = [textes.chute1, textes.chute2].map(x => (x || "").trim());
  if (C.length || ph[0] || ph[1]) { const b = bloc("chute", 4, { phrases: ph }); if (C.length === 2) { seg(b.deb, b.deb + 2, "chute", C[0]); seg(b.deb + 2, b.fin, "chute", C[1]); } else seg(b.deb, b.fin, "chute", C[0]); }
  if ((textes.fin || "").trim()) { const b = bloc("fin", 4, { texte: textes.fin.trim() }); seg(b.deb, b.fin, "fin", null); }
  const r = bloc("recap", 4); seg(r.deb, r.fin, "recap", null);
  return { segs, blocs, total: t };
}

/* ---------- temps de musique → secondes ---------- */
// rythme : { temps:[s…], mesure, bpm } (fichier) ou { bpm } (doigt) ; depart = seconde où commence le passage choisi
function horloge(rythme, depart = 0, decalage = 0) {
  let T = rythme.temps && rythme.temps.length > 8 ? rythme.temps.slice() : null, mes = rythme.mesure || 0;
  if (!T) { const p = 60 / rythme.bpm; return { debut: 0, sec: k => k * p, bpm: rythme.bpm }; }
  if (rythme.facteur === 2) { T = T.flatMap((t, i) => i + 1 < T.length ? [t, (t + T[i + 1]) / 2] : [t]); mes = mes * 2 % 4; }
  if (rythme.facteur === .5) { T = T.filter((_, i) => i % 2 === mes % 2); mes = mes >> 1; }
  mes = ((mes + decalage) % 4 + 4) % 4;
  // premier début de mesure à partir du passage choisi (avec un peu de marge)
  let i0 = mes; while (i0 + 4 < T.length && T[i0] < depart - .15) i0 += 4;
  const pas = (T[T.length - 1] - T[0]) / (T.length - 1);
  const abs = k => { const x = i0 + k, i = Math.floor(x); if (i + 1 < T.length) return T[i] + (T[i + 1] - T[i]) * (x - i); return T[T.length - 1] + (x - T.length + 1) * pas; };
  return { debut: T[i0], sec: k => abs(k) - T[i0], bpm: Math.round(600 / pas) / 10 };
}
const X = { JOURS, discipline, corps, jourStrava, monter, horloge };
if (typeof module !== "undefined" && module.exports) module.exports = X; else racine.TRAME = X;
})(typeof window !== "undefined" ? window : globalThis);
