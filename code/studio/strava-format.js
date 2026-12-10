// À quoi sert ce fichier : transformer les activités Strava en « semaine » du Studio (même format que la tâche du soir).
// Il sert à deux endroits, pour que les chiffres soient toujours calculés pareil :
// - sur le Mac : le mini-serveur (strava-synchro.js) ;
// - sur l'iPhone : le Studio « sans Mac » (mode-web.js), directement dans le navigateur.
// Règles : la description = les mots de Clara recopiés tels quels ; rien n'est jamais inventé.
(function (racine) {
"use strict";
const S0 = "2026-11-23";                 // lundi de la semaine 0 de la prépa
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const deux = n => String(n).padStart(2, "0");
const duree = s => { s = Math.round(s || 0); return s >= 3600 ? `${Math.floor(s / 3600)}:${deux(Math.floor(s % 3600 / 60))}:${deux(s % 60)}` : `${Math.floor(s / 60)}:${deux(s % 60)}`; };
const hmin = s => `${Math.floor(s / 3600)}h${deux(Math.floor(s % 3600 / 60))}`;
// arrondis comme l'app Strava : allure course arrondie, allure natation tronquée
const allure = (s, tronquer) => { s = tronquer ? Math.floor(s) : Math.round(s); return `${Math.floor(s / 60)}:${deux(s % 60)}`; };
const ajouterJours = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
const numSemaine = du => Math.round((Date.parse(du) - Date.parse(S0)) / 864e5 / 7);
function semaineISO(du) {   // ex. 2026-W49
  const [y, m, d] = du.split("-").map(Number), jeudi = new Date(Date.UTC(y, m - 1, d + 3));   // le jeudi décide de l'année
  const an = jeudi.getUTCFullYear(), jourAn = Math.round((jeudi - Date.UTC(an, 0, 1)) / 864e5) + 1;
  return `${an}-W${deux(Math.floor((jourAn - 1) / 7) + 1)}`;
}
const local = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };   // minuit, heure locale (Suisse)
const isoLocal = t => `${t.getFullYear()}-${deux(t.getMonth() + 1)}-${deux(t.getDate())}`;
const lundiDe = t => { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate()); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoLocal(d); };
function sportDe(t) {
  if (/^(Run|TrailRun|VirtualRun)$/.test(t)) return "course";
  if (/Ride$/.test(t) || t === "Velomobile" || t === "Handcycle") return "velo";
  if (t === "Swim") return "natation";
  return t.toLowerCase();
}
const RECORDS = { "400m": ["Fastest400", "400 m"], "1/2 mile": ["FastestHalfMile", "1/2 mile"], "1K": ["Fastest1k", "1 km"], "1 mile": ["FastestMile", "1 mile"], "2 mile": ["Fastest2Mile", "2 miles"], "5K": ["Fastest5k", "5 km"], "10K": ["Fastest10k", "10 km"], "Half-Marathon": ["FastestHalfMarathon", "semi-marathon"] };

// api(chemin) → réponse JSON de https://www.strava.com/api/v3 + chemin
async function seance(a, api, materiels, anciens = {}) {
  const sp = sportDe(a.sport_type || a.type), dist = a.distance || 0, t = a.moving_time || 0;
  let materiel = null;
  if (a.gear_id) {
    if (!materiels[a.gear_id]) materiels[a.gear_id] = await api("/gear/" + a.gear_id).catch(() => null);
    const g = materiels[a.gear_id];
    if (g) { const nom = [g.brand_name, g.model_name].filter(Boolean).join(" ") || g.name; materiel = { strava_id: String(a.gear_id).replace(/^[bg]/, ""), type: /^b/.test(a.gear_id) ? "velo" : "chaussures", nom, nom_strava: g.name && g.name !== nom ? g.name : null }; }
  }
  // records : ceux déjà validés par la tâche du soir (records de tous les temps) sont gardés ;
  // sinon, seulement les meilleurs temps « de tous les temps » marqués par Strava sur cette séance (pr_rank 1)
  const records = anciens[String(a.id)] || (a.best_efforts || []).filter(b => b.pr_rank === 1 && RECORDS[b.name])
    .map(b => ({ type: RECORDS[b.name][0], distance: RECORDS[b.name][1], temps_s: b.elapsed_time, temps: duree(b.elapsed_time) }));
  return {
    strava_id: String(a.id), date: String(a.start_date_local).replace(/Z$/, ""), jour: JOURS[local(a.start_date_local.slice(0, 10)).getDay()],
    sport: sp, sport_strava: a.sport_type || a.type, virtuel: /^Virtual/.test(a.sport_type || ""),
    titre: a.name || "", description: a.description || "",
    distance_km: Math.round(dist / 10) / 100, duree_s: t, duree: duree(t), denivele_m: Math.round(a.total_elevation_gain || 0),
    vitesse_kmh: t ? Math.round(dist / t * 36) / 10 : 0,
    allure: sp === "course" && dist ? allure(t / (dist / 1000)) + " /km" : sp === "natation" && dist ? allure(t / (dist / 100), true) + " /100m" : null,
    fc_moyenne: a.has_heartrate && a.average_heartrate ? Math.round(a.average_heartrate) : null,
    effort_percu: typeof a.perceived_exertion === "number" ? Math.round(a.perceived_exertion) : null,
    records, materiel, polyline: (a.map && a.map.summary_polyline) || null
  };
}
function resume(seances) {
  const tot = seances.reduce((s, x) => s + x.duree_s, 0), par_sport = {}, par_jour_s = {};
  for (const j of ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]) par_jour_s[j] = 0;
  for (const x of seances) {
    par_jour_s[x.jour] += x.duree_s;
    if (!["velo", "course", "natation"].includes(x.sport)) continue;
    const p = par_sport[x.sport] = par_sport[x.sport] || { seances: 0, distance_km: 0, temps_s: 0 };
    p.seances++; p.distance_km = Math.round((p.distance_km + x.distance_km) * 1000) / 1000; p.temps_s += x.duree_s; p.temps = hmin(p.temps_s);
  }
  return { nombre_seances: seances.length, temps_total_s: tot, temps_total: hmin(tot), denivele_total_m: seances.reduce((s, x) => s + x.denivele_m, 0), par_sport, par_jour_s };
}

// semaine (lundi du) : vide, ou remplie avec les séances
function semaineVide(du, seances = [], source = "") {
  const aujourdhui = new Date();
  return {
    semaine_prepa: "S" + numSemaine(du), du, au: ajouterJours(du, 6), semaine_calendrier: semaineISO(du),
    recupere_le: isoLocal(aujourdhui), semaine_complete: aujourdhui >= local(ajouterJours(du, 7)),
    source, seances, resume: resume(seances)
  };
}
// relit une semaine sur Strava ; anciens = records déjà validés { strava_id: records }
async function construireSemaine(du, api, anciens = {}, source = "Strava") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(du) || local(du).getDay() !== 1) throw new Error("La semaine doit commencer un lundi");
  const apres = Math.floor(local(du).getTime() / 1000), avant = Math.floor(local(ajouterJours(du, 7)).getTime() / 1000);
  const liste = await api(`/athlete/activities?after=${apres}&before=${avant}&per_page=100`);
  liste.sort((a, b) => String(a.start_date_local).localeCompare(b.start_date_local));
  const materiels = {}, seances = [];
  for (const a of liste) seances.push(await seance(await api(`/activities/${a.id}?include_all_efforts=false`), api, materiels, anciens));
  return semaineVide(du, seances, source);
}

const F = { S0, JOURS, ajouterJours, numSemaine, semaineISO, local, isoLocal, lundiDe, sportDe, seance, resume, semaineVide, construireSemaine };
if (typeof module === "object" && module.exports) module.exports = F; else racine.STRAVA_FORMAT = F;
})(typeof window !== "undefined" ? window : globalThis);
