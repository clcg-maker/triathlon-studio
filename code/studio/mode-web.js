// À quoi sert ce fichier : le Studio « sans Mac » (sur l'iPhone, page en ligne).
// Il remplace le mini-serveur du Mac pour Strava :
// - Clara colle une fois l'identifiant et le secret de SON app Strava → gardés seulement dans ce navigateur (localStorage) ;
// - « Connecter Strava » → page officielle de Strava → Clara autorise la LECTURE de ses activités ;
// - « Synchroniser » → la semaine est relue sur Strava et gardée dans ce navigateur.
// Rien n'est envoyé ailleurs qu'à strava.com. Les photos restent dans le téléphone.
// Mode actif : quand la page n'est pas servie par le Mac (localhost), ou avec ?web=1 pour tester sur le Mac.
(() => {
"use strict";
const F = window.STRAVA_FORMAT;
const surLeMac = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const q = new URLSearchParams(location.search);
if (q.get("web") === "1") sessionStorage.setItem("ts-web", "1");
if (q.get("web") === "0") sessionStorage.removeItem("ts-web");
const actif = !surLeMac || sessionStorage.getItem("ts-web") === "1";
window.WEB = { actif };
if (!actif) return;

const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
const K_CLE = "ts-web-strava", K_SEM = "ts-web-semaines";
const cle = () => LS.get(K_CLE, {});
const retour = () => location.origin + location.pathname;   // adresse de retour après la page Strava

/* ---------- données : seulement ce qui a été synchronisé dans CE navigateur ---------- */
// (data.js du Mac n'est pas mis en ligne : ce sont des données privées)
const stockees = LS.get(K_SEM, {});
const cetteSemaine = F.lundiDe(new Date()), avant = F.ajouterJours(cetteSemaine, -7);
for (const du of [avant, cetteSemaine]) if (!stockees[du]) stockees[du] = F.semaineVide(du, [], "pas encore synchronisée");
const semaines = Object.values(stockees).sort((a, b) => a.du.localeCompare(b.du));
window.STRAVA = { genere_le: LS.get("ts-web-maj", new Date().toISOString()), semaines };

/* ---------- connexion Strava (OAuth, lecture seule) ---------- */
function configurer(client_id, client_secret) {
  client_id = String(client_id || "").trim(); client_secret = String(client_secret || "").trim();
  if (!/^\d{1,12}$/.test(client_id) || !/^[a-f0-9]{20,80}$/i.test(client_secret)) throw new Error("Identifiant ou secret au mauvais format (Client ID = des chiffres, Client Secret = 40 lettres/chiffres).");
  LS.set(K_CLE, { client_id, client_secret });            // une nouvelle app efface l'ancienne connexion
}
function urlConnexion() {
  const k = cle(); if (!k.client_id) throw new Error("App Strava pas encore configurée");
  const etat = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
  sessionStorage.setItem("ts-web-etat", etat);
  return "https://www.strava.com/oauth/authorize?" + new URLSearchParams({ client_id: k.client_id, redirect_uri: retour(), response_type: "code", approval_prompt: "auto", scope: "read,activity:read_all", state: etat });
}
async function jeton(corps) {
  const k = cle();
  const r = await fetch("https://www.strava.com/oauth/token", { method: "POST", body: new URLSearchParams({ client_id: k.client_id, client_secret: k.client_secret, ...corps }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error("Strava a refusé la connexion (" + (j.message || r.status) + ")");
  LS.set(K_CLE, { ...k, refresh_token: j.refresh_token || k.refresh_token, access_token: j.access_token, expires_at: j.expires_at });
  return j.access_token;
}
async function acces() {
  const k = cle();
  if (!k.refresh_token) throw new Error("Strava n'est pas encore connecté");
  if (k.access_token && k.expires_at && k.expires_at * 1000 > Date.now() + 60000) return k.access_token;
  return jeton({ refresh_token: k.refresh_token, grant_type: "refresh_token" });
}
async function api(chemin, tok) {
  const r = await fetch("https://www.strava.com/api/v3" + chemin, { headers: { Authorization: "Bearer " + tok } });
  if (r.status === 429) throw new Error("Strava limite le nombre de demandes : réessaie dans 15 minutes");
  if (r.status === 401) throw new Error("Strava ne reconnaît plus la connexion : reconnecte-toi");
  if (!r.ok) throw new Error("Strava : erreur " + r.status + " sur " + chemin.split("?")[0]);
  return r.json();
}
async function synchroniser(du) {
  const tok = await acces(), tout = LS.get(K_SEM, {}), anciens = {};
  for (const s of (tout[du] && tout[du].seances) || []) if (Array.isArray(s.records)) anciens[s.strava_id] = s.records;
  const semaine = await F.construireSemaine(du, chemin => api(chemin, tok), anciens, "Strava (Studio sans Mac)");
  tout[du] = semaine; LS.set(K_SEM, tout); LS.set("ts-web-maj", new Date().toISOString());
  return { semaine: semaine.semaine_prepa, seances: semaine.seances.length, temps_total: semaine.resume.temps_total };
}
const etat = () => { const k = cle(); return { configure: !!(k.client_id && k.client_secret), connecte: !!k.refresh_token }; };
// tout oublier (changer d'app Strava, téléphone prêté…)
const deconnecter = () => { localStorage.removeItem(K_CLE); };

Object.assign(window.WEB, { etat, configurer, urlConnexion, synchroniser, deconnecter, domaine: location.hostname });

/* ---------- retour depuis la page Strava (?code=…&state=…) ---------- */
if (q.has("code") || q.has("error")) {
  const etatAttendu = sessionStorage.getItem("ts-web-etat"); sessionStorage.removeItem("ts-web-etat");
  const fin = msg => { sessionStorage.setItem("ts-msg", msg); location.replace(retour()); };
  if (q.get("error") || !q.get("code")) fin("Strava : connexion annulée ou refusée.");
  else if (!etatAttendu || q.get("state") !== etatAttendu) fin("Strava : retour de connexion non reconnu, recommence « Synchroniser ».");
  else {
    window.WEB.enConnexion = true;
    jeton({ code: q.get("code"), grant_type: "authorization_code" })
      .then(() => fin("✅ Strava connecté. Appuie sur « Synchroniser » pour lire ta semaine."))
      .catch(e => fin("Strava : " + e.message));
  }
}
})();
