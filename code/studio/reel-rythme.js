// À quoi sert ce fichier : trouver le rythme d'une musique (les « temps »), pour caler les coupes du Reel dessus.
// Tout se calcule dans le téléphone, la musique n'est envoyée nulle part.
// 1) on mesure à chaque instant si un son « attaque » (batterie, basse, note) ;
// 2) on cherche l'écart régulier entre les attaques → le tempo ;
// 3) on suit les temps un par un, du début à la fin (même si la musique bouge un peu) ;
// 4) on devine le 1er temps de chaque mesure de 4 (là où les basses sont les plus fortes).
(function (racine) {
"use strict";
const N = 1024, PAS = 220, SR = 22050, DT = PAS / SR;
const CALAGE = 0.007;             // une attaque est vue un peu avant le centre de la fenêtre (mesuré avec des clics de test)

// son (n'importe quelle fréquence) → mono 22 050 Hz
function preparer(canaux, sr) {
  const n = canaux[0].length, r = sr / SR, m = Math.floor(n / r), x = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const a = Math.floor(i * r), b = Math.max(a + 1, Math.min(n, Math.floor((i + 1) * r))); let s = 0;
    for (const c of canaux) for (let k = a; k < b; k++) s += c[k];
    x[i] = s / ((b - a) * canaux.length);
  }
  return x;
}
const COS = new Float32Array(N / 2), SIN = new Float32Array(N / 2), FEN = new Float32Array(N), INV = new Uint16Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = -Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) { FEN[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N); let r = 0; for (let b = 0; b < 10; b++) if (i >> b & 1) r |= 512 >> b; INV[i] = r; }
function fft(re, im) {
  for (let l = 2; l <= N; l <<= 1) { const d = l >> 1, p = N / l;
    for (let i = 0; i < N; i += l) for (let k = 0; k < d; k++) {
      const c = COS[k * p], s = SIN[k * p], q = i + k + d, a = re[q] * c - im[q] * s, b = re[q] * s + im[q] * c;
      re[q] = re[i + k] - a; im[q] = im[i + k] - b; re[i + k] += a; im[i + k] += b;
    } }
}

async function analyser(canaux, sr, progres = () => {}) {
  const x = preparer(canaux, sr), F = Math.floor((x.length - N) / PAS);
  if (F < 400) throw new Error("musique trop courte (il faut au moins 5 secondes)");
  const att = new Float32Array(F), bas = new Float32Array(F), re = new Float32Array(N), im = new Float32Array(N);
  let av = new Float32Array(N / 2), m = new Float32Array(N / 2);
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < N; i++) { re[INV[i]] = x[f * PAS + i] * FEN[i]; im[i] = 0; }
    fft(re, im);
    let s = 0, b = 0;
    for (let i = 1; i < N / 2; i++) { m[i] = Math.log(1 + .4 * Math.hypot(re[i], im[i])); const d = m[i] - av[i]; if (d > 0 && f) { s += d; if (i < 8) b += d; } }
    att[f] = s + 6 * b; bas[f] = b; [av, m] = [m, av];
    if (f % 1500 === 0) { progres(Math.round(f / F * 90)); await new Promise(r => setTimeout(r, 0)); }
  }
  // on enlève la moyenne locale (1 s) : seules les attaques ressortent
  const O = new Float32Array(F), cum = new Float64Array(F + 1); let e2 = 0;
  for (let i = 0; i < F; i++) cum[i + 1] = cum[i] + att[i];
  for (let i = 0; i < F; i++) { const a = Math.max(0, i - 50), b = Math.min(F, i + 50); O[i] = Math.max(0, att[i] - (cum[b] - cum[a]) / (b - a)); e2 += O[i] * O[i]; }
  const ec = Math.sqrt(e2 / F); if (!(ec > 1e-4)) throw new Error("aucun son dans ce fichier");
  for (let i = 0; i < F; i++) O[i] /= ec;
  // tempo : ressemblance du son avec lui-même, décalé d'un temps (préférence autour de 115)
  const L = 420, ac = new Float32Array(L + 1);
  for (let l = 20; l <= L; l++) { let s = 0; for (let i = l; i < F; i++) s += O[i] * O[i - l]; ac[l] = s / (F - l); }
  const a = l => { const k = Math.floor(l), r = l - k; return k + 1 > L ? 0 : ac[k] * (1 - r) + ac[k + 1] * r; };
  let T = 50, best = -1;
  for (let l = 33; l <= 86; l += .1) { const p = Math.exp(-.5 * (Math.log2(60 / (l * DT) / 115) / .6) ** 2), v = p * (a(l) + .5 * a(2 * l) + .25 * a(3 * l) + .5 * a(4 * l)); if (v > best) { best = v; T = l; } }
  // suivi des temps, un par un
  const C = new Float32Array(F), P = new Int32Array(F).fill(-1);
  for (let i = 0; i < F; i++) {
    let b = 0, bp = -1;
    for (let j = Math.max(0, i - Math.round(T * 2)); j <= i - Math.round(T / 2); j++) { const g = Math.log((i - j) / T), v = C[j] - 100 * g * g; if (v > b) { b = v; bp = j; } }
    C[i] = O[i] + b; P[i] = bp;
  }
  let i = F - 1; for (let k = Math.max(0, F - Math.round(T * 1.5)); k < F; k++) if (C[k] > C[i]) i = k;
  const id = []; while (i >= 0) { id.push(i); i = P[i]; } id.reverse();
  const temps = id.map(k => +(k * DT + N / 2 / SR + CALAGE).toFixed(4));
  // 1er temps de la mesure : là où les basses attaquent le plus
  const f4 = [0, 0, 0, 0]; id.forEach((k, n) => { f4[n % 4] += Math.max(bas[k], bas[k - 1] || 0, bas[k + 1] || 0); });
  progres(100);
  return { bpm: bpmDe(temps), temps, mesure: f4.indexOf(Math.max(...f4)), duree: x.length / SR };
}
// tempo = pente moyenne des temps (plus précis qu'un seul écart)
function bpmDe(t) { const n = t.length; if (n < 2) return 0; let sx = 0, sy = 0, sxy = 0, sxx = 0; t.forEach((y, x) => { sx += x; sy += y; sxy += x * y; sxx += x * x; }); return Math.round(600 / ((n * sxy - sx * sy) / (n * sxx - sx * sx))) / 10; }
// rythme tapé au doigt : [instants en s] → tempo
function tape(t) {
  if (t.length < 6) throw new Error("tape au moins 6 fois");
  const e = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b), med = e[e.length >> 1];
  if (e.some(v => v < med * .6 || v > med * 1.6)) throw new Error("rythme irrégulier : recommence en tapant à chaque temps");
  let bpm = bpmDe(t); while (bpm > 175) bpm /= 2; while (bpm < 70) bpm *= 2;
  return Math.round(bpm * 10) / 10;
}
const R = { analyser, tape, bpmDe };
if (typeof module !== "undefined" && module.exports) module.exports = R; else racine.RYTHME = R;
})(typeof window !== "undefined" ? window : globalThis);
