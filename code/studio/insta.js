// À quoi sert ce fichier : l'onglet Dashboard (statistiques Instagram de Clara, en lecture).
// - Clara fabrique elle-même une clé d'accès sur le site de Meta et la colle ici ; elle reste dans CE navigateur ;
// - le Studio lit ses statistiques directement chez Meta et nulle part ailleurs : graph.facebook.com (clé « Unified login », EAA…) ou graph.instagram.com (ancienne clé, IGAA…) ;
// - il ne publie, ne modifie et ne supprime rien : seulement des lectures (GET).
(() => {
"use strict";
const VER = "v27.0/", K = "ts-insta", KD = "ts-insta-data";
const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)); } };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"], TYPES = { reel: "Reel", carrousel: "Carrousel", photo: "Photo", video: "Vidéo" };
const E = { main: null, msg: "", occupe: false };
const nb = n => n == null ? "—" : Math.round(n).toLocaleString("fr-CH"), pc = v => v == null ? "—" : (v * 100).toFixed(1).replace(".", ",") + " %";
const med = l => { const a = l.filter(x => x != null).sort((x, y) => x - y), n = a.length; return n ? (a[(n - 1) >> 1] + a[n >> 1]) / 2 : null; };
const donnees = () => LS.get(KD, null);

/* ---------- lecture chez Instagram ---------- */
const ancienne = () => /^IG/.test(LS.get(K, {}).jeton || ""), API = () => ancienne() ? "https://graph.instagram.com/" : "https://graph.facebook.com/";
async function lire(chemin, p = {}) {
  let r; try { r = await fetch(API() + chemin + "?" + new URLSearchParams({ ...p, access_token: (LS.get(K, {}) || {}).jeton || "" }), { referrerPolicy: "no-referrer" }); }
  catch { throw new Error("Instagram ne répond pas : vérifie ta connexion internet."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = j.error || {}, x = new Error(e.code === 190 ? "Instagram ne reconnaît pas la clé (mal copiée ou expirée). Refais « Generate token » et colle la nouvelle." : [4, 17, 32, 613].includes(e.code) ? "Instagram limite le nombre de demandes : réessaie dans une heure." : e.code === 10 || e.code === 200 ? "Il manque une autorisation à la clé (instagram_manage_insights, et instagram_basic)." : "Instagram : " + (e.message || "erreur " + r.status)); x.code = e.code; throw x; }
  return j;
}
// la clé dure 60 jours ; elle est prolongée toute seule à la synchro (possible à partir de 24 h)
async function prolonger() {
  const c = LS.get(K, {}); if (!c.jeton || !ancienne() || Date.now() - (c.le || 0) < 7 * 864e5) return;
  try { const j = await lire("refresh_access_token", { grant_type: "ig_refresh_token" }); if (j.access_token) LS.set(K, { jeton: j.access_token, le: Date.now(), fin: Date.now() + (j.expires_in || 5184000) * 1000 }); } catch (e) { if (e.code === 190) throw e; }
}
const valeurs = j => Object.fromEntries((j.data || []).map(m => [m.name, m.total_value ? m.total_value.value : m.values && m.values[0] ? m.values[0].value : null]));
async function statsDe(m) {
  const reel = m.media_product_type === "REELS", base = ["reach", "saved", "shares", "total_interactions"];
  for (const l of [[...base, "views", ...(reel ? ["ig_reels_avg_watch_time", "reels_skip_rate"] : ["follows", "profile_visits"])], [...base, "views"], base]) {
    try { return valeurs(await lire(VER + m.id + "/insights", { metric: l.join(",") })); } catch (e) { if (![100, undefined].includes(e.code)) { if (e.code === 10) return {}; throw e; } }
  }
  return {};
}
// le compte Instagram lié à la clé. Clé « Unified login » : /me n'est pas le compte, il faut demander les comptes confiés à la clé
async function monCompte() {
  if (ancienne()) return { ...await lire(VER + "me", { fields: "user_id,username,account_type,followers_count,media_count" }), chemin: "me" };
  let id = null, err = null;
  try { const j = await lire(VER + "me/assigned_instagram_accounts", { fields: "id,username" }); id = ((j.data || [])[0] || {}).id; } catch (e) { if (e.code === 190) throw e; err = e; }
  if (!id) try { const j = await lire(VER + "me/accounts", { fields: "instagram_business_account" }); id = ((j.data || []).map(p => p.instagram_business_account).find(Boolean) || {}).id; } catch (e) { err = err || e; }
  if (!id) throw err || new Error("La clé fonctionne, mais aucun compte Instagram ne lui est confié : ajoute ton compte Instagram à ton portefeuille, puis refais la clé.");
  return { ...await lire(VER + id, { fields: "username,followers_count,media_count" }), chemin: id };
}
async function synchroniser() {
  if (E.occupe) return; E.occupe = true; dire("Lecture de ton compte…");
  try {
    await prolonger();
    const moi = await monCompte();
    const L = ((await lire(VER + moi.chemin + "/media", { fields: "id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count", limit: "40" })).data || []), posts = [];
    for (let i = 0; i < L.length; i += 4) {
      dire(`Lecture des posts ${Math.min(i + 4, L.length)}/${L.length}…`);
      posts.push(...await Promise.all(L.slice(i, i + 4).map(async m => { const s = await statsDe(m);
        return { id: m.id, quand: m.timestamp, lien: m.permalink, txt: String(m.caption || "").slice(0, 600), type: m.media_product_type === "REELS" ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "carrousel" : m.media_type === "VIDEO" ? "video" : "photo",
          portee: s.reach ?? null, vues: s.views ?? null, partages: s.shares ?? null, enreg: s.saved ?? null, inter: s.total_interactions ?? null, likes: m.like_count ?? null, comm: m.comments_count ?? null,
          vu: s.ig_reels_avg_watch_time != null ? s.ig_reels_avg_watch_time / 1000 : null, saute: s.reels_skip_rate ?? null, abos: s.follows ?? null }; })));   // durée donnée en millièmes de seconde
    }
    const auj = new Date().toISOString().slice(0, 10), suivi = ((donnees() || {}).suivi || []).filter(x => x[0] !== auj).slice(-180);
    if (moi.followers_count != null) suivi.push([auj, moi.followers_count]);
    LS.set(KD, { le: Date.now(), nom: moi.username, compte: moi.account_type, abonnes: moi.followers_count ?? null, suivi, posts });
    E.msg = `✅ ${posts.length} post(s) lus`;
  } catch (e) { E.msg = "⚠️ " + e.message; }
  E.occupe = false; rendre();
}

/* ---------- calculs ---------- */
const taux = (p, k) => p.portee ? (p[k] ?? 0) / p.portee : null;
const jourDe = p => (new Date(p.quand).getDay() + 6) % 7, hashtagsDe = p => [...new Set((p.txt.match(/#[\p{L}\p{N}_]+/gu) || []).map(h => h.toLowerCase()))];
function groupes(posts, cle, min = 2) {
  const G = new Map(); for (const p of posts) for (const k of [].concat(cle(p))) { if (!G.has(k)) G.set(k, []); G.get(k).push(p); }
  return [...G].filter(([, l]) => l.length >= min).map(([k, l]) => ({ k, n: l.length, portee: med(l.map(p => p.portee)), partages: med(l.map(p => taux(p, "partages"))), enreg: med(l.map(p => taux(p, "enreg"))) })).sort((a, b) => (b.portee || 0) - (a.portee || 0));
}
const TRANCHES = [["le matin (avant 11 h)", 0, 11, "07:30"], ["à midi (11 h à 15 h)", 11, 15, "12:15"], ["en fin de journée (15 h à 19 h)", 15, 19, "18:00"], ["le soir (après 19 h)", 19, 24, "19:30"]];
const tranche = p => TRANCHES.findIndex(t => { const h = new Date(p.quand).getHours(); return h >= t[1] && h < t[2]; });
// meilleure heure et meilleurs jours, seulement s'il y a assez de posts pour comparer
function creneaux() {
  const D = donnees(), P = D ? D.posts.filter(p => p.portee != null) : []; if (P.length < 8) return null;
  const h = groupes(P, tranche, 3), j = groupes(P, jourDe, 2);
  return { heure: h.length > 1 ? TRANCHES[h[0].k][3] : null, tranche: h.length > 1 ? TRANCHES[h[0].k][0] : null, jours: j.length > 1 ? j.map(x => x.k) : null, n: P.length };
}
// conseils pour le Calendrier : format gagnant, nombre de posts, heure (null tant qu'il y a moins de 8 posts)
function conseil() {
  const D = donnees(), P = D ? D.posts.filter(p => p.portee != null) : []; if (P.length < 8) return null;
  const de = t => P.filter(p => p.type === t), R = de("reel"), C = de("carrousel"), mr = med(R.map(p => p.portee)), mc = med(C.map(p => p.portee)), assez = R.length >= 4 && C.length >= 4;
  const age = p => (D.le - Date.parse(p.quand)) / 864e5, mois = P.filter(p => age(p) <= 28), avant = P.filter(p => age(p) > 28 && age(p) <= 84), nb4 = mois.length / 4, a = med(mois.map(p => p.portee)), b = med(avant.map(p => p.portee));
  const frequence = nb4 < 2.75 ? `Ces 4 dernières semaines : ${mois.length} post(s). Tiens d'abord 3 par semaine pendant un mois avant d'en ajouter.` : mois.length < 6 || avant.length < 6 ? "Tu tiens tes 3 posts. Il faut encore quelques semaines de chiffres pour savoir si un 4e serait utile." : a >= .9 * b ? "Tu tiens le rythme et ta portée se maintient : tu peux essayer 4 posts par semaine pendant un mois." : "Tu tiens le rythme mais chaque post touche moins de monde qu'avant : reste à 3 et soigne surtout la première image.";
  const cr = creneaux(), heure = cr && cr.tranche && cr.heure !== "19:30" ? `Tes posts publiés ${cr.tranche} ont touché plus de monde que ceux du soir. Si tu peux, programme-les dans Instagram à cette heure-là.` : null;
  return { gagnant: assez && mr >= 1.25 * mc ? "reel" : assez && mc >= 1.25 * mr ? "carrousel" : null, frequence, heure };
}
function lecture(P) {
  const R = []; if (P.length < 6) return ["Moins de 6 posts avec des statistiques : c'est trop peu pour conclure. Suis le Calendrier 2 à 3 semaines, puis reviens ici."];
  const t = groupes(P, p => p.type), h = creneaux(), pr = med(P.map(p => taux(p, "partages"))), re = P.filter(p => p.type === "reel" && p.saute != null);
  if (t.length > 1 && t[0].portee < 1.25 * t[t.length - 1].portee) R.push("Tes différents types de posts touchent à peu près autant de monde.");
  else if (t.length > 1) R.push(`Tes ${TYPES[t[0].k].toLowerCase()}s touchent le plus de monde : ${nb(t[0].portee)} comptes en général, contre ${nb(t[t.length - 1].portee)} pour tes ${TYPES[t[t.length - 1].k].toLowerCase()}s.`);
  if (pr != null) R.push(pr < .005 ? `Presque personne n'envoie tes posts (${pc(pr)} des comptes touchés). C'est le premier point à travailler : vise des posts qu'on envoie à un ami.` : `${pc(pr)} des comptes touchés envoient ton post à quelqu'un. C'est le chiffre à faire monter.`);
  if (re.length > 2) R.push(`En général, ${nb(med(re.map(p => p.saute)))} % des gens passent tes Reels dès le début. Si ce chiffre baisse, ton accroche s'améliore.`);
  if (h && h.tranche) R.push(`Tes posts publiés ${h.tranche} touchent le plus de monde.`);
  return R;
}

// résumé en texte à coller dans la conversation avec Claude : des chiffres et le début des légendes, jamais la clé ni le nom du compte
function resume() {
  const D = donnees(); if (!D) return ""; const v = x => x == null ? "?" : String(Math.round(x * 10) / 10), S = D.suivi, pas = Math.max(1, Math.ceil(S.length / 12));
  return [`MES STATS INSTAGRAM (lues le ${new Date(D.le).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" })})`,
    `Abonnés : ${v(D.abonnes)} · suivi : ${S.filter((_, i) => i % pas === 0 || i === S.length - 1).map(x => x[0] + " = " + x[1]).join(", ")}`,
    "Une ligne par post : date et heure | type | portée | vues | envois | enregistrements | j'aime | commentaires | abonnements gagnés | secondes regardées | % qui passent | début de la légende | hashtags",
    ...D.posts.map(p => [new Date(p.quand).toLocaleString("fr-CH", { weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }), TYPES[p.type], ...[p.portee, p.vues, p.partages, p.enreg, p.likes, p.comm, p.abos, p.vu, p.saute].map(v), p.txt.split("\n")[0].slice(0, 90).replace(/\|/g, "/"), hashtagsDe(p).join(" ") || "aucun"].join(" | ")),
    "(? = Instagram ne donne pas ce chiffre)"].join("\n");
}

/* ---------- écran ---------- */
function dire(t) { E.msg = t; const e = E.main && E.main.querySelector("#igMsg"); if (e) e.textContent = t; }
const connexion = () => `<div class="panel"><h3>Connecter ton Instagram</h3>
  <p class="note">À faire une seule fois, sur ordinateur de préférence. Tu tapes ton mot de passe seulement sur les sites officiels de Meta et d'Instagram, jamais ici. C'est gratuit. Les noms des boutons peuvent varier un peu.</p>
  <h4>A · Préparer Instagram (téléphone)</h4><ol class="ig-etapes">
    <li>Réglages → <b>Type de compte et outils</b> → <b>Passer à un compte professionnel</b> → <b>Créateur</b> (« Entreprise » donne accès à moins de musiques).</li>
    <li>Vérifie que ton compte est <b>public</b> : Meta le demande, et sans ça personne de nouveau ne voit tes posts.</li></ol>
  <h4>B · T'inscrire chez Meta (ordinateur)</h4><ol class="ig-etapes">
    <li>Connecte-toi à Facebook, puis ouvre <a href="https://developers.facebook.com/async/registration" target="_blank" rel="noopener">la page d'inscription de Meta</a>.</li>
    <li>Lis et accepte les conditions (<b>Next</b>), confirme ton téléphone et ton e-mail avec les codes reçus, choisis un métier.</li></ol>
  <h4>C · Créer ton application</h4><ol class="ig-etapes">
    <li>Ouvre <a href="https://developers.facebook.com/apps/creation/" target="_blank" rel="noopener">la page de création</a>. Nom : « Tri Stats » par exemple (évite le mot Instagram). Ton e-mail, puis <b>Next</b>.</li>
    <li>Usage : <b>Other</b> → <b>Next</b>. Type : <b>Business</b> → <b>Next</b>. Si l'écran propose directement un usage Instagram, prends-le.</li>
    <li>Portefeuille : Meta l'exige maintenant. Si tu n'en as pas, crée-le sur <a href="https://business.facebook.com/" target="_blank" rel="noopener">business.facebook.com</a> (gratuit, sans vérification d'entreprise), ajoute-y ton compte Instagram, puis choisis-le ici.</li></ol>
  <h4>D · Obtenir la clé</h4><ol class="ig-etapes">
    <li>Menu de gauche : <b>Instagram → API setup with Unified login</b>. Si un bandeau orange apparaît, connecte d'abord ton portefeuille dans la carte juste en dessous.</li>
    <li>Étape 1, <b>Create new configuration</b> → <b>Edit permissions</b> : ajoute <b>instagram_manage_insights</b> (tes statistiques), garde <b>instagram_basic</b>. Si on te propose une durée, prends la plus longue. Puis <b>Use this configuration</b>.</li>
    <li>Étape 2, <b>Generate a test access token</b> : <b>Add account</b>, ton nom Instagram. Accepte l'invitation sur instagram.com : Réglages → <b>Autorisations de sites web → Apps et sites web → Invitations de test</b>.</li>
    <li>Reviens et touche <b>Generate token</b>. La clé ne s'affiche qu'une fois : copie-la et colle-la ci-dessous.</li></ol>
  <p class="note">Tu n'as besoin ni de publier l'application, ni de demander « App Review » : elle ne lit que ton propre compte.</p>
  <div class="field"><label class="lab" for="igJeton">Clé d'accès</label><input type="password" id="igJeton" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="EAA… ou IGAA…"></div>
  <div class="row-btns"><button type="button" class="btn primary" data-ig="connecter">Connecter</button></div>
  <p class="note">Cette clé est personnelle, comme un mot de passe : ne l'envoie à personne, même pas dans une conversation avec Claude. Elle reste dans ce navigateur : iPhone et Mac se connectent chacun de leur côté.</p></div>`;
function tuile(nom, v, sous = "", ton = "t-blanc", deco = "roue", plus = "") { return `<div class="ig-t ${ton}"><svg class="deco" aria-hidden="true"><use href="#d-${deco}"/></svg><span class="lab">${nom}</span><b>${v}</b><span class="note">${sous}</span>${plus}</div>`; }
function table(titre, col, lignes) { return `<div class="panel"><h3>${titre}</h3>${lignes.length ? `<div class="ig-tab"><table><thead><tr>${col.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${lignes.map(l => `<tr>${l.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="note">Pas encore assez de posts pour comparer.</p>`}</div>`; }
function rendre() {
  if (!E.main || sessionStorage.getItem("ts-onglet") !== "dashboard") return;   // Clara a changé d'onglet pendant la lecture
  const c = LS.get(K, {}), D = donnees(); let h = "";
  if (!c.jeton) h = connexion();
  else {
    h = `<div class="row-btns"><button type="button" class="btn primary" data-ig="sync">⟳ Mettre à jour mes statistiques</button>${D ? `<button type="button" class="btn" data-ig="copier">Copier mes stats pour Claude</button>` : ""}<button type="button" class="btn" data-ig="sortir">Déconnecter</button></div>`;
    if (D) {
      const P = D.posts.filter(p => p.portee != null), v = D.suivi[0], d = D.suivi.length > 1 ? D.abonnes - v[1] : null, mx = Math.max(1, ...P.slice(0, 12).map(p => p.portee));
      const lig = l => l.map(x => [x.nom, x.n, nb(x.portee), pc(x.partages), pc(x.enreg)]), col = ["", "Posts", "Portée", "Envois", "Enreg."];
      const k = n => n >= 1000 ? (n / 1000).toFixed(1).replace(".", ",") + "k" : nb(n), url = p => /^https:\/\/www\.instagram\.com\//.test(p.lien) ? esc(p.lien) : "#", jm = p => new Date(p.quand).toLocaleDateString("fr-CH", { day: "numeric", month: "numeric" });
      const derniers = P.slice(0, 12).reverse(), top = [...P].sort((a, b) => b.portee - a.portee).slice(0, 3), S = D.suivi, mn = Math.min(...S.map(x => x[1])), am = Math.max(1, Math.max(...S.map(x => x[1])) - mn);
      const courbe = S.length > 2 ? `<svg class="ig-courbe" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${S.map((x, i) => `${(i / (S.length - 1) * 100).toFixed(1)},${(27 - (x[1] - mn) / am * 24).toFixed(1)}`).join(" ")}"/></svg>` : "";
      h += `<div class="ig-ts">${tuile("Abonnés", nb(D.abonnes), d == null ? "le suivi commence aujourd'hui" : `${d >= 0 ? "+" : ""}${d} depuis le ${v[0].slice(8)}.${v[0].slice(5, 7)}`, "t-cerise", "etoile", courbe)}${tuile("Portée d'un post", nb(med(P.map(p => p.portee))), "comptes touchés, médiane", "t-beurre", "roue")}${tuile("Envoyé à un ami", pc(med(P.map(p => taux(p, "partages")))), "des comptes touchés", "t-bleu", "onde")}${tuile("Enregistré", pc(med(P.map(p => taux(p, "enreg")))), "des comptes touchés", "t-blanc", "etoile")}</div>
        <div class="panel t-beurre ig-large"><div class="ig-tete"><h3>Portée de tes ${derniers.length} derniers posts</h3><p class="ig-leg"><span><i></i>Reel</span><span><i class="creux"></i>Autre</span></p></div><div class="ig-cols">${derniers.map(p => `<a href="${url(p)}" target="_blank" rel="noopener" aria-label="${jm(p)}, ${TYPES[p.type]}, ${nb(p.portee)} comptes touchés" title="${esc(p.txt.split("\n")[0].slice(0, 60))} · ${nb(p.likes)} j'aime · ${nb(p.partages)} envois · ${nb(p.enreg)} enregistrements"><b>${k(p.portee)}</b><i class="${p.type === "reel" ? "" : "creux"}" style="height:${Math.max(4, p.portee / mx * 100)}%"></i><span>${jm(p)}</span></a>`).join("")}</div></div>
        <div class="panel"><h3>Ce que ça dit</h3><ul class="ig-dit">${lecture(P).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div class="panel"><h3>Tes 3 meilleurs posts</h3><div class="ig-top">${top.map((p, i) => `<a href="${url(p)}" target="_blank" rel="noopener"><b class="ig-rang">${i + 1}</b><span><strong>${esc(p.txt.split("\n")[0].slice(0, 70) || "Sans légende")}</strong><span class="note">${TYPES[p.type]} · ${jm(p)} · ${nb(p.likes)} j'aime${p.vu != null ? ` · regardé ${p.vu.toFixed(1).replace(".", ",")} s` : ""}</span></span><b>${k(p.portee)}</b></a>`).join("")}</div></div>
        ${table("Par type de post", col, lig(groupes(P, p => p.type).map(x => ({ ...x, nom: TYPES[x.k] }))))}
        ${table("Par jour de publication", col, lig(groupes(P, jourDe).map(x => ({ ...x, nom: JOURS[x.k] }))))}
        ${table("Tes hashtags", col, lig(groupes(P, hashtagsDe).slice(0, 10).map(x => ({ ...x, nom: esc(x.k) }))))}
        <p class="note">@${esc(D.nom)} · lu le ${new Date(D.le).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" })} · 40 derniers posts au plus. Les chiffres d'Instagram peuvent avoir 48 h de retard. Chaque valeur est la médiane : le post « du milieu », pour qu'un coup de chance ne fausse pas tout.</p>`;
    }
  }
  E.main.innerHTML = `<div class="ig rl"><p class="xp-status rl-msg" id="igMsg" role="status">${esc(E.msg)}</p>${h}</div>`;
}
function afficher(main) {
  E.main = main; document.querySelector("#info").textContent = "Tes statistiques Instagram, lues directement chez Instagram"; rendre();
  if (main.dataset.ig) return; main.dataset.ig = "1";
  main.addEventListener("click", e => {
    const b = e.target.closest("[data-ig]"); if (!b || E.occupe) return;
    if (b.dataset.ig === "connecter") { const j = main.querySelector("#igJeton").value.replace(/\s/g, ""); if (!/^[\w.-]{60,600}$/.test(j)) return dire("⚠️ Cette clé semble incomplète : copie-la en entier (elle commence en général par EAA)."); LS.set(K, { jeton: j, le: Date.now() }); synchroniser().then(() => { if (!donnees() && /reconnaît pas/.test(E.msg)) { localStorage.removeItem(K); rendre(); } }); }
    if (b.dataset.ig === "sync") synchroniser();
    if (b.dataset.ig === "copier") { const t = resume(); navigator.clipboard.writeText(t).then(() => dire("✅ Copié : colle-le dans la conversation avec Claude (la clé n'est pas dedans)")).catch(() => { dire("Copie ce texte :"); let z = main.querySelector("#igTexte"); if (!z) { z = document.createElement("textarea"); z.id = "igTexte"; z.readOnly = true; z.rows = 8; z.style.width = "100%"; main.querySelector("#igMsg").after(z); } z.value = t; z.focus(); z.select(); }); }
    if (b.dataset.ig === "sortir" && confirm("Oublier la clé et les statistiques dans ce navigateur ? (Ton compte Instagram n'est pas touché.)")) { localStorage.removeItem(K); localStorage.removeItem(KD); E.msg = "Déconnecté"; rendre(); }
  });
}
window.INSTA = { afficher, creneaux, conseil, donnees, connecte: () => !!LS.get(K, {}).jeton };
})();
