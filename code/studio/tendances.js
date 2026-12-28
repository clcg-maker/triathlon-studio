// À quoi sert ce fichier : les tendances Instagram relevées par Claude (sons, formats, hashtags), utilisées par
// l'onglet Calendrier et par la Fabrique à Reel. Rien n'est automatique : pour rafraîchir, demander à Claude
// « mets à jour les tendances », il refait le relevé, change la date ci-dessous et republie.
// Règle : aucun ressenti inventé. Les « … » sont à compléter avec les mots de Clara. {jx} = jours avant la course.
(() => {
"use strict";
const t = (txt, y, o = {}) => ({ txt, y, taille: 84, police: "titre", coul: "#FFFFFF", fond: false, de: 0, a: 0, ...o });
window.TENDANCES = {
  releve: "2026-12-28",
  sons: [
    { titre: "Unstoppable", artiste: "Sia", pour: "révéler un objectif ou une réussite", source: "Tengi, en hausse depuis le 27 déc." },
    { titre: "SHINE YOUR LIGHT", artiste: "JVKE & Forrest Frank", pour: "montage de progression", source: "Dash Social, 185 000 Reels au 15 déc." },
    { titre: "Superfriend", artiste: "SOFY", pour: "récap de l'année", source: "Later, 18 déc." },
    { titre: "Time", artiste: "Pink Floyd", pour: "avant / maintenant", source: "Later, 4 déc." },
    { titre: "Mrs Magic (Strings Version)", artiste: "Strawberry Guy", pour: "ce que je laisse en 2026", source: "New Engen, 25 déc." },
    { titre: "vintage vuitton", artiste: "earfzilla", pour: "récap en photos", source: "New Engen et Tengi, 25-27 déc." }
  ],
  // les semaines où le Calendrier les propose sont dans « strategie », plus bas
  // jusqua : dernier jour où le format a du sens (vide = format durable, qui ne dépend pas d'une tendance)
  formats: [
    { id: "laisse", court: "Je laisse en 2026", nom: "Ce que je laisse en 2026", jusqua: "2027-01-06", son: "Mrs Magic (Strings Version), Strawberry Guy", comment: "Une courte liste d'habitudes d'entraînement que tu abandonnes, une par plan.",
      modele: { plans: 4, pas: 4, textes: [t("Ce que je laisse\nen 2026", .42, { taille: 120, a: 1 }), t("1. …", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("2. …", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("3. …", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    { id: "vision", court: "Plan / réalité", nom: "Le plan / la réalité", jusqua: "2027-01-20", son: "ton propre son, ou Unstoppable, Sia", comment: "La séance prévue, puis ce qui s'est vraiment passé. Plus l'écart est grand, plus on l'envoie à ses amis.",
      modele: { plans: 4, pas: 4, textes: [t("Le plan", .3, { taille: 130, coul: "#F3E3A0", de: 1, a: 1 }), t("La réalité", .3, { taille: 130, coul: "#C8412F", de: 2, a: 2 }), t("Le plan", .3, { taille: 130, coul: "#F3E3A0", de: 3, a: 3 }), t("La réalité", .3, { taille: 130, coul: "#C8412F", de: 4, a: 4 })] } },
    { id: "objectif", court: "Vers l'objectif", nom: "Montage vers l'objectif", jusqua: "2027-01-31", son: "Unstoppable, Sia", comment: "8 plans rapides de travail, un par temps ou deux, puis l'objectif en grand.",
      modele: { plans: 8, pas: 2, textes: [t("J-{jx}", .4, { taille: 220, coul: "#C8412F" }), t("Rapperswil 70.3", .52, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "avant", court: "Avant / maintenant", nom: "Avant / maintenant", jusqua: "2027-01-31", son: "Time, Pink Floyd", comment: "Deux images l'une sous l'autre : la même séance ou le même lieu, avant et maintenant.",
      modele: { plans: 4, pas: 4, mep: "duo", textes: [t("Avant", .06, { police: "main", taille: 72, coul: "#F3E3A0" }), t("Maintenant", .56, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "annee", court: "12 plans", nom: "Mon année en 12 plans", jusqua: "2027-01-06", son: "Superfriend, SOFY", comment: "Un plan par mois, dans l'ordre.",
      modele: { plans: 12, pas: 2, textes: [t("2026", .42, { taille: 230, coul: "#C8412F" }), t("en 12 plans", .52, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "savoir", court: "3 choses à savoir", nom: "3 choses à savoir avant un 70.3", son: "un son en hausse vu dans l'appli", comment: "Une info utile par plan. C'est le type de Reel que l'on enregistre et que l'on envoie.",
      modele: { plans: 4, pas: 5, textes: [t("3 choses à savoir\navant un 70.3", .4, { taille: 104, a: 1 }), t("1. …", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("2. …", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("3. …", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    // formats « découverte » (humour, situations où l'on se reconnaît) : une seule idée, 5 à 8 secondes, texte dès la première image
    { id: "petit", court: "Juste un petit tri", nom: "POV : tu as dit « juste un petit triathlon »", son: "un son en hausse vu dans l'appli", comment: "Le texte dès la première image, puis tout ce que ce « petit » triathlon t'a amené à faire. 5 à 8 secondes, une seule idée.",
      modele: { plans: 3, pas: 4, textes: [t("POV : tu as dit\n« juste un petit\ntriathlon »", .36, { taille: 104 })] } },
    { id: "proches", court: "Vu par mes proches", nom: "Ce que mes proches croient que je fais / ce que je fais", son: "un son en hausse vu dans l'appli", comment: "Deux images qui se contredisent. Plus le contraste est grand, plus on l'envoie.",
      modele: { plans: 2, pas: 6, textes: [t("Ce que mes proches\ncroient que je fais", .3, { taille: 92, coul: "#F3E3A0", de: 1, a: 1 }), t("Ce que je fais", .3, { taille: 110, coul: "#C8412F", de: 2, a: 2 })] } },
    { id: "annees", court: "Il t'a fallu … ans", nom: "POV : il t'a fallu … ans pour …", accroche: "POV : il t'a fallu … ans pour …", son: "un son en hausse vu dans l'appli", comment: "Un vrai progrès à toi et le temps qu'il a pris, sans l'embellir. Complète les « … ».",
      modele: { plans: 3, pas: 4, textes: [t("POV : il t'a fallu\n… ans pour …", .38, { taille: 104 })] } },
    { id: "phrases", court: "Les 3 phrases", nom: "Les 3 phrases que tout triathlète dit", son: "un son en hausse vu dans l'appli", comment: "Une phrase par plan, celles que tu entends ou que tu dis vraiment. On identifie ses amis en commentaire.",
      modele: { plans: 4, pas: 4, textes: [t("Les 3 phrases que\ntout triathlète dit", .4, { taille: 100, a: 1 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    { id: "refaire", court: "Meilleur Reel, bis", nom: "Refais ton meilleur Reel, autre situation", accroche: "POV : …", son: "le même son que ton meilleur Reel, ou un son en hausse", comment: "Regarde dans le Dashboard le Reel qui a touché le plus de monde. Garde la même structure et la même longueur, change seulement la situation.",
      modele: { plans: 3, pas: 4, textes: [t("POV : …", .38, { taille: 110 })] } },
    { id: "journee", court: "Ma séance du jour", nom: "Ma séance du jour, J-{jx}", son: "un son en hausse vu dans l'appli", comment: "Une série qui revient chaque semaine : même titre, même place. On te reconnaît, on suit le décompte.",
      modele: { plans: 6, pas: 2, textes: [t("J-{jx}", .2, { taille: 170, coul: "#C8412F" }), t("…", .3, { police: "main", taille: 66, coul: "#F3E3A0" })] } }
  ],
  // plan de Claude du 28 déc. 2026, d'après les statistiques de Clara : semaine de prépa → [mardi, jeudi]. Ensuite, le Calendrier fait tourner « rotation ».
  strategie: { semaines: { 5: ["petit", "laisse"], 6: ["vision", "proches"], 7: ["annees", "phrases"], 8: ["refaire", "avant"] }, rotation: ["petit", "savoir", "proches", "refaire", "phrases", "annees"] },
  // 5 hashtags maximum : limite d'Instagram depuis décembre 2025. Précis plutôt que géants (#reels, #explore sont déconseillés par Instagram).
  hashtags: {
    recap: ["#triathlontraining", "#ironman703", "#swimbikerun", "#triathlonfrance", "#prepatriathlon"],
    carrousel: ["#triathlon", "#halfironman", "#triathlontraining", "#triathlete", "#prepatriathlon"],
    tendance: ["#triathlon", "#ironman703", "#triathlonlife", "#triathlete", "#entrainement"],
    decouverte: ["#triathlon", "#halfironman", "#halfironmantraining", "#triathlonlife"],
    serie: ["#roadto703", "#ironman703", "#triathlontraining", "#swimbikerun", "#rapperswil"],
    utile: ["#triathlon", "#halfironman", "#conseilstriathlon", "#triathlontraining", "#premiertriathlon"]
  },
  regles: [
    ["Être envoyé à quelqu'un", "Les partages en message privé comptent le plus pour toucher des gens qui ne te suivent pas. Demande-toi : « à qui on enverrait ça ? »"],
    ["Retenir dès la première image", "Le titre doit être lisible tout de suite : beaucoup regardent sans le son. Le temps de visionnage est le premier signal."],
    ["Du contenu à toi", "Pas de logo d'une autre appli, pas de vidéo reprise ailleurs : ces Reels sont moins montrés."],
    ["5 hashtags, précis", "Ils aident à classer ton post, ils ne le rendent pas viral. Les mots de ta légende comptent aussi : écris « triathlon », « 70.3 »."],
    ["Répondre dans l'heure", "Un post récent est plus montré. Réponds aux premiers commentaires."],
    ["Reel d'essai", "Si Instagram te propose « Essai » au moment de publier, teste une idée d'abord auprès de gens qui ne te suivent pas."]
  ],
  sources: [["Buffer (combien de posts)", "https://buffer.com/resources/how-often-to-post-on-instagram/"], ["Buffer (algorithme)", "https://buffer.com/resources/instagram-algorithms/"], ["Later", "https://later.com/blog/instagram-reels-trends/"], ["New Engen", "https://newengen.com/insights/instagram-trends/"], ["Tengi", "https://tengi.app/resources/trending-instagram-audio"], ["Dash Social", "https://www.dashsocial.com/blog/trending-instagram-reels-songs"], ["Limite de 5 hashtags", "https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/"]]
};
})();
