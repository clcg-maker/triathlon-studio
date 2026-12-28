// À quoi sert ce fichier : les tendances Instagram relevées par Claude (sons, formats, hashtags), utilisées par
// l'onglet Calendrier et par la Fabrique à Reel. Rien n'est automatique : pour rafraîchir, demander à Claude
// « mets à jour les tendances », il refait le relevé, change la date ci-dessous et republie.
// PLANS (en bas) = le découpage de chaque format ; ex = textes montrés dans l'exemple seulement ; origine = d'où vient le format.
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
    // formats du moment (relevé du 28 déc.) : une seule idée, 8 à 12 secondes, un petit texte posé au milieu de l'image
    { id: "verrou", court: "Pendant la fête", nom: "Pendant qu'ils font la fête", jusqua: "2027-01-10", origine: "Tendance « While they're out partying » (Virlo, au plus haut fin décembre)", son: "un son de respiration rythmée, ou « Huss huss huss » dans l'appli", comment: "Tout le monde trinque, puis toi à l'entraînement. Le contraste fait tout : pas besoin d'autre texte.",
      modele: { plans: 2, pas: 8, textes: [t("pendant qu'ils\nfont la fête", .42, { police: "simple", taille: 60, a: 1 }), t("moi, à J-{jx}", .42, { police: "simple", taille: 60, de: 2 })] } },
    { id: "instavs", court: "Insta / réalité", nom: "Le triathlon sur Insta… et en vrai", origine: "Contraste « image / réalité » (Vision Board vs. Reality, New Engen, 25 déc.)", son: "une musique épique, coupée net au changement de plan", comment: "Un plan superbe en noir et blanc, puis la vraie vie en couleur. Le passage doit être brutal.",
      modele: { plans: 4, pas: 5, textes: [t("Le triathlon sur Insta…", .45, { police: "simple", taille: 62, a: 1 }), t("… en vrai", .45, { police: "simple", taille: 62, de: 2 })] } },
    { id: "voix", court: "La voix dans ma tête", nom: "POV : la voix dans ma tête par 2 °C", origine: "Format POV à voix décalée, repéré dans tes inspirations", son: "un extrait parlé drôle, cherche « voix » ou « POV » dans l'appli", comment: "Le froid, la couette, les lacets quand même, puis un long plan de dos. C'est le son qui fait la blague.",
      modele: { plans: 1, pas: 16, textes: [t("POV : la voix dans ma tête\nquand je pars courir par 2 °C", .3, { police: "simple", taille: 58 })] } },
    { id: "monde", court: "Dans un monde où…", nom: "Dans un monde où tout le monde s'inscrit à un triathlon", accroche: "Dans un monde où tout le monde s'inscrit à un triathlon…", origine: "Phrase sérieuse, puis la chute : repéré dans tes inspirations", son: "une musique dramatique de bande-annonce", comment: "Tu poses la phrase comme une bande-annonce, puis tu avoues que tu as fait pareil.",
      modele: { plans: 2, pas: 9, textes: [t("Dans un monde où tout le monde\ns'inscrit à un triathlon,\nose être différent", .45, { police: "serif", taille: 70, a: 1 }), t("moi, inscrite\ncomme tout le monde", .4, { police: "simple", taille: 62, de: 2 })] } },
    { id: "aussi", court: "Triathlète, mais aussi…", nom: "Je suis triathlète, mais je suis aussi…", origine: "Les mots qui envahissent l'image : repéré dans tes inspirations", son: "un son doux qui s'emballe", comment: "Un titre élégant, puis le même mot qui apparaît partout. Le mot est à toi : change-le.",
      modele: { plans: 4, pas: 4, textes: [t("JE SUIS TRIATHLÈTE", .42, { police: "serif", taille: 104 }), t("mais je suis aussi", .47, { police: "serif", taille: 74, coul: "#F3E3A0" }), t("K.O.", .24, { police: "serif", taille: 74, x: .24, de: 2 }), t("K.O.", .62, { police: "serif", taille: 74, x: .72, de: 2 }), t("K.O.", .3, { police: "serif", taille: 74, x: .7, de: 3 }), t("K.O.", .7, { police: "serif", taille: 74, x: .3, de: 3 }), t("K.O.", .56, { police: "serif", taille: 74, x: .2, de: 4 }), t("K.O.", .17, { police: "serif", taille: 74, x: .52, de: 4 })] } },
    { id: "photo", court: "La photo / la vérité", nom: "La photo de course… et ce qui se passait vraiment", origine: "Format « photo de course », repéré dans tes inspirations", son: "une chanson triomphale, coupée net", comment: "Ta plus belle photo de course, puis la suite, beaucoup moins belle.",
      modele: { plans: 3, pas: 6, textes: [t("Moi sur la photo\nde course", .24, { police: "simple", taille: 62, a: 1 }), t("ce qui se passait\nvraiment", .24, { police: "simple", taille: 62, de: 2 })] } },
    { id: "etude", court: "Étude inventée", nom: "Selon une étude que je viens d'inventer", origine: "Tendance « A study I just made up » (New Engen, 25 déc.)", son: "ton propre son, ou une musique calme", comment: "Une fausse étude, évidemment absurde, sur les triathlètes. On l'envoie à la personne concernée.", ex: { 0: "Les gens qui font du triathlon\nsont 73 % plus fatigants à table,\nselon une étude\nque je viens d'inventer" },
      modele: { plans: 1, pas: 14, textes: [t("Les gens qui font du triathlon\nsont …,\nselon une étude\nque je viens d'inventer", .42, { police: "simple", taille: 58, fond: true })] } },
    { id: "langues", court: "Tu parles quoi ?", nom: "« Tu parles quelles langues ? »", origine: "Tendance « What languages do you speak » (Later, 11 déc.)", son: "Let Me Think About It (Club Mix), Fedde Le Grand et Ida Corr", comment: "La question, puis des « langues » de triathlète en plans éclair, sur les temps forts.", ex: { 1: "l'allure au kilo", 2: "les watts", 3: "le chlore", 4: "les pâtes" },
      modele: { plans: 5, pas: 3, textes: [t("Tu parles\nquelles langues ?", .2, { taille: 110, a: 1 }), ...[2, 3, 4, 5].map(n => t("…", .2, { taille: 120, coul: "#F3E3A0", de: n, a: n }))] } },
    { id: "presente", court: "On se suit ?", nom: "Tu ne me connais pas encore", origine: "Format « présentation » en Reel d'essai, repéré dans tes inspirations", son: "une musique douce, sans paroles", comment: "Tes phrases arrivent une par une sur tes plus beaux plans : qui tu es, ton objectif, et l'invitation à suivre. À publier en « Essai » si Instagram te le propose.",
      modele: { plans: 1, pas: 18, textes: [t("Tu ne me connais pas encore.\n\nJe prépare un 70.3 :\nRapperswil, le 6 juin 2027.\n\nIl reste {jx} jours.\n…\n\nTu me suis jusqu'à la ligne ?", .42, { police: "serif", taille: 64 })] , }, ex: { 0: "Tu ne me connais pas encore.\n\nJe prépare un 70.3 :\nRapperswil, le 6 juin 2027.\n\nIl reste {jx} jours.\n(une phrase à toi)\n\nTu me suis jusqu'à la ligne ?" } },
    { id: "laisse", court: "Je laisse en 2026", nom: "Ce que je laisse en 2026", jusqua: "2027-01-06", son: "Mrs Magic (Strings Version), Strawberry Guy", comment: "Une courte liste d'habitudes d'entraînement que tu abandonnes, une par plan.", ex: { 1: "1. Partir trop vite", 2: "2. Sauter les étirements", 3: "3. Oublier de manger" },
      modele: { plans: 4, pas: 4, textes: [t("Ce que je laisse\nen 2026", .42, { taille: 120, a: 1 }), t("1. …", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("2. …", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("3. …", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    { id: "objectif", court: "Vers l'objectif", nom: "Montage vers l'objectif", jusqua: "2027-01-31", son: "Unstoppable, Sia", comment: "8 plans rapides de travail, un par temps ou deux, puis l'objectif en grand.",
      modele: { plans: 8, pas: 2, textes: [t("J-{jx}", .4, { taille: 220, coul: "#C8412F" }), t("Rapperswil 70.3", .52, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "avant", court: "Avant / maintenant", nom: "Avant / maintenant", jusqua: "2027-01-31", son: "Time, Pink Floyd", comment: "Deux images l'une sous l'autre : la même séance ou le même lieu, avant et maintenant.",
      modele: { plans: 4, pas: 4, mep: "duo", textes: [t("Avant", .06, { police: "main", taille: 72, coul: "#F3E3A0" }), t("Maintenant", .56, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "annee", court: "12 plans", nom: "Mon année en 12 plans", jusqua: "2027-01-06", son: "Superfriend, SOFY", comment: "Un plan par mois, dans l'ordre.",
      modele: { plans: 12, pas: 2, textes: [t("2026", .42, { taille: 230, coul: "#C8412F" }), t("en 12 plans", .52, { police: "main", taille: 72, coul: "#F3E3A0" })] } },
    { id: "savoir", court: "3 choses à savoir", nom: "3 choses à savoir avant un 70.3", son: "un son en hausse vu dans l'appli", comment: "Une info utile par plan. C'est le type de Reel que l'on enregistre et que l'on envoie.", ex: { 1: "1. Nage en eau libre avant", 2: "2. Entraîne-toi à enchaîner", 3: "3. Teste ton ravitaillement" },
      modele: { plans: 4, pas: 5, textes: [t("3 choses à savoir\navant un 70.3", .4, { taille: 104, a: 1 }), t("1. …", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("2. …", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("3. …", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    // formats « découverte » (humour, situations où l'on se reconnaît) : une seule idée, 5 à 8 secondes, texte dès la première image
    { id: "petit", court: "Juste un petit tri", nom: "POV : tu as dit « juste un petit triathlon »", son: "un son en hausse vu dans l'appli", comment: "Le texte dès la première image, puis tout ce que ce « petit » triathlon t'a amené à faire. 5 à 8 secondes, une seule idée.",
      modele: { plans: 3, pas: 4, textes: [t("POV : tu as dit\n« juste un petit\ntriathlon »", .36, { taille: 104 })] } },
    { id: "proches", court: "Vu par mes proches", nom: "Ce que mes proches croient que je fais / ce que je fais", son: "un son en hausse vu dans l'appli", comment: "Deux images qui se contredisent. Plus le contraste est grand, plus on l'envoie.",
      modele: { plans: 2, pas: 6, textes: [t("Ce que mes proches\ncroient que je fais", .3, { taille: 92, coul: "#F3E3A0", de: 1, a: 1 }), t("Ce que je fais", .3, { taille: 110, coul: "#C8412F", de: 2, a: 2 })] } },
    { id: "annees", court: "Il t'a fallu … ans", nom: "POV : il t'a fallu … ans pour …", accroche: "POV : il t'a fallu … ans pour …", son: "un son en hausse vu dans l'appli", comment: "Un vrai progrès à toi et le temps qu'il a pris, sans l'embellir. Complète les « … ».", ex: { 0: "POV : il t'a fallu\n2 ans pour courir\n10 km sans marcher" },
      modele: { plans: 3, pas: 4, textes: [t("POV : il t'a fallu\n… ans pour …", .38, { taille: 104 })] } },
    { id: "phrases", court: "Les 3 phrases", nom: "Les 3 phrases que tout triathlète dit", son: "un son en hausse vu dans l'appli", comment: "Une phrase par plan, celles que tu entends ou que tu dis vraiment. On identifie ses amis en commentaire.", ex: { 1: "« Demain, c'est repos »", 2: "« J'ai le droit, j'ai roulé »", 3: "« C'est la dernière paire »" },
      modele: { plans: 4, pas: 4, textes: [t("Les 3 phrases que\ntout triathlète dit", .4, { taille: 100, a: 1 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 2, a: 2 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 3, a: 3 }), t("« … »", .45, { fond: true, police: "simple", taille: 64, de: 4, a: 4 })] } },
    { id: "refaire", court: "Meilleur Reel, bis", nom: "Refais ton meilleur Reel, autre situation", accroche: "POV : …", son: "le même son que ton meilleur Reel, ou un son en hausse", comment: "Regarde dans le Dashboard le Reel qui a touché le plus de monde. Garde la même structure et la même longueur, change seulement la situation.", ex: { 0: "POV : ta situation\ndrôle ici" },
      modele: { plans: 3, pas: 4, textes: [t("POV : …", .38, { taille: 110 })] } },
    { id: "journee", court: "Ma séance du jour", nom: "Ma séance du jour, J-{jx}", son: "un son en hausse vu dans l'appli", comment: "Une série qui revient chaque semaine : même titre, même place. On te reconnaît, on suit le décompte.", ex: { 1: "home trainer, 1 h" },
      modele: { plans: 6, pas: 2, textes: [t("J-{jx}", .2, { taille: 170, coul: "#C8412F" }), t("…", .3, { police: "main", taille: 66, coul: "#F3E3A0" })] } }
  ],
  // plan de Claude du 28 déc. 2026, d'après les statistiques de Clara : semaine de prépa → [mardi, jeudi]. Ensuite, le Calendrier fait tourner « rotation ».
  strategie: { semaines: { 5: ["petit", "verrou"], 6: ["instavs", "presente"], 7: ["voix", "monde"], 8: ["photo", "aussi"] }, rotation: ["instavs", "savoir", "etude", "langues", "refaire", "phrases", "petit", "voix"] },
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
  sources: [["Buffer (combien de posts)", "https://buffer.com/resources/how-often-to-post-on-instagram/"], ["Buffer (algorithme)", "https://buffer.com/resources/instagram-algorithms/"], ["Later", "https://later.com/blog/instagram-reels-trends/"], ["Virlo", "https://virlo.ai/instagram-trends"], ["New Engen", "https://newengen.com/insights/instagram-trends/"], ["Tengi", "https://tengi.app/resources/trending-instagram-audio"], ["Dash Social", "https://www.dashsocial.com/blog/trending-instagram-reels-songs"], ["Limite de 5 hashtags", "https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/"]]
};

/* Le découpage de chaque format, plan par plan : [dessin (voir exemple.js), secondes, ce qu'il faut filmer].
   Sans 3e valeur, le plan appartient à la consigne d'avant (ex. un objet de plus sur la même photo).
   « textes » remplace ceux du modèle quand le découpage change leur moment d'apparition (de / a = numéros de plans). */
const p6 = { police: "simple", taille: 60 }, haut = .2;
const suite = (nom, a, b, d, dit) => { const L = []; for (let i = a; a < b ? i <= b : i >= b; i += a < b ? 1 : -1) L.push(L.length ? [`${nom}:${i}`, d] : [`${nom}:${i}`, d, dit]); return L; };
const SAC = suite("sac", 0, 7, .32, "Ton sac ouvert par terre, vu du dessus. Téléphone immobile : une photo, tu ajoutes un objet, une photo…");
const ASSIETTE = suite("assiette", 4, 0, .3, "Ton assiette vue du dessus, qui se vide toute seule : une photo toutes les deux bouchées, téléphone immobile");
const PLANS = {
  petit: { plans: [["reveil", .8, "Ton réveil qui sonne, en très gros plan"], ["reveil:1", .5, "Ta main qui l'écrase"], ...SAC, ["bonnet", .8, "Toi qui te bats avec le bonnet de bain"], ["plongeon", .9, "Le saut dans l'eau"], ["pedale", .6, "Ton pied qui pédale, de tout près"], ["dos", .7, "Toi qui cours, de dos"], ["ko", 1.2, "Toi, à plat ventre sur le tapis"]],
    textes: [t("POV : tu as dit\n« juste un petit\ntriathlon »", haut, { taille: 100 })] },
  verrou: { plans: [["verres", .7, "Deux verres qui trinquent, de tout près"], ["amis", .7, "Tes amis qui dansent ou qui rient"], ["bougies", .5, "Les bougies ou un feu d'artifice"], ["lacets", .7, "Tes mains qui serrent tes lacets, au ras du sol"], ["montre", .5, "Ton doigt qui lance la montre"], ["porte", .8, "La porte qui s'ouvre sur la nuit"], ["dos-nuit", 2.4, "Toi qui t'éloignes, de dos"]],
    textes: [t("pendant qu'ils\nfont la fête", .24, { ...p6, a: 3 }), t("moi, à J-{jx}", .24, { ...p6, de: 4 })] },
  instavs: { plans: [["velo-nb", 1.3, "Ton plus beau plan de vélo, en noir et blanc"], ["dos-nb", 1, "Toi qui cours de dos, en noir et blanc"], ["bonnet", .7, "En couleur : le bonnet de bain qui résiste"], ["combi", .8, "Toi qui sautilles pour enfiler ta combinaison"], ["visage:grimace", .7, "Ta tête en plein effort, téléphone tout près"], ...ASSIETTE, ["escalier", 1.1, "Toi qui descends l'escalier, les jambes raides"]],
    textes: [t("Le triathlon sur Insta…", .24, { ...p6, a: 2 }), t("… en vrai", .24, { ...p6, de: 3 })] },
  presente: { plans: [["visage:sourire", 1.2, "Toi, face caméra"], ["lacets", .9, "Tes lacets que tu serres"], ["plongeon", 1, "Le saut dans l'eau"], ["pedale", .9, "Ton pied qui pédale"], ["guidon", 1.1, "La route vue depuis ton guidon"], ["dos", 1.1, "Toi qui cours, de dos"], ["montre", .9, "Ta montre pendant une séance"], ["mer", 1.9, "Un lac ou un beau ciel, plan calme pour finir"]],
    textes: [t("Tu ne me connais pas encore.", .2, { police: "serif", taille: 68 }), t("Je prépare un 70.3 :\nRapperswil, le 6 juin 2027.", .28, { police: "serif", taille: 64, de: 3 }), t("Il reste {jx} jours.\n…", .37, { police: "serif", taille: 64, de: 5 }), t("Tu me suis jusqu'à la ligne ?", .46, { police: "serif", taille: 68, coul: "#F3E3A0", de: 7 })], ex: { 2: "Il reste {jx} jours.\n(une phrase à toi)" } },
  voix: { plans: [["fenetre", 1, "Le froid par la fenêtre, ou la température sur ton téléphone"], ["visage:choc", .6, "Ta tête quand tu la vois"], ["lit", .8, "Toi qui retournes sous la couette"], ["lacets", .6, "Tes lacets, quand même"], ["porte", .7, "La porte qui s'ouvre"], ["dos-nuit", 3, "Toi qui cours, de dos, un plan long"]],
    textes: [t("POV : la voix dans ma tête\nquand je pars courir par 2 °C", .2, { police: "simple", taille: 58 })] },
  monde: { plans: [["velo", 1.2, "Toi à vélo, l'air très inspiré"], ["dos", 1, "Toi qui cours, de dos, au ralenti"], ["visage:serieux", 1.1, "Ton regard au loin, très sérieux"], ["clic", .8, "Ton doigt au-dessus du bouton « Je m'inscris »"], ["clic:1", .5, "Le clic"], ["foule", 1.8, "Une foule de coureurs (photo d'un départ, ou la rue)"]],
    textes: [t("Dans un monde où tout le monde\ns'inscrit à un triathlon,\nose être différent", .24, { police: "serif", taille: 70, a: 3 }), t("moi, inscrite\ncomme tout le monde", .22, { ...p6, de: 4 })] },
  aussi: { plans: [["course", 1.2, "Toi qui cours, de profil"], ["velo", .8, "Toi à vélo, de profil"], ["escalier", .9, "Toi qui descends l'escalier, les jambes raides"], ["visage:dort", .6, "Toi qui piques du nez à table"], ["lit", .7, "Toi sous la couette"], ["ko", 1.8, "Toi, à plat ventre sur le tapis"]],
    textes: [t("JE SUIS TRIATHLÈTE", .22, { police: "serif", taille: 104 }), t("mais je suis aussi", .27, { police: "serif", taille: 74, coul: "#F3E3A0" }), ...[[.24, .36, 3], [.74, .5, 3], [.7, .36, 4], [.22, .56, 4], [.5, .43, 5], [.78, .64, 5], [.3, .69, 6], [.55, .14, 6]].map(([x, y, de]) => t("K.O.", y, { police: "serif", taille: 78, x, de }))] },
  photo: { plans: [["pose", 1.1, "Ta plus belle photo de course"], ["pose:1", .5, "La même, zoomée sur ton sourire"], ["visage:grimace", .7, "Ta pire photo de course, zoomée"], ["combi", .7, "Toi coincée dans ta combinaison"], ["escalier", 1, "Toi qui descends l'escalier le lendemain"], ["ko", 1.3, "Toi, à plat ventre sur le tapis"]],
    textes: [t("Moi sur la photo\nde course", .2, { ...p6, a: 2 }), t("ce qui se passait\nvraiment", .2, { ...p6, de: 3 })] },
  etude: { plans: [["parle", 1.6, "Toi qui parles avec les mains, les autres qui décrochent"], ...ASSIETTE, ["parle:1", 1, "Toi qui montres ta montre à quelqu'un"], ["amis:1", .7, "Le regard de tes proches"], ["visage:sourire", 1.4, "Toi, très contente de toi"]],
    textes: [t("Les gens qui font du triathlon\nsont …,\nselon une étude\nque je viens d'inventer", .22, { police: "simple", taille: 54, fond: true })] },
  langues: { plans: [["visage:serieux", 1.3, "Toi, face caméra, l'air d'écouter une question"], ["montre", .8, "Ta montre pendant une séance"], ["pedale", .8, "Ton pied qui pédale"], ["plongeon", .8, "Le saut dans l'eau"], ["assiette:4", .8, "Une énorme assiette de pâtes"], ["visage:sourire", .9, "Toi, face caméra, sourire en coin"]] },
  laisse: { plans: [["visage:serieux", 1.2, "Toi, face caméra"], ["dos", 1.2, "Un plan pour la 1re habitude"], ["ko", 1.2, "Un plan pour la 2e habitude"], ["assiette:0", 1.2, "Un plan pour la 3e habitude"], ["porte", 1.2, "Toi qui sors et fermes la porte"]] },
  objectif: { plans: [["reveil", .5, "Ton réveil"], ["lacets", .4, "Tes lacets"], ["plongeon", .6, "Le saut dans l'eau"], ["nage", .5, "Une longueur"], ["pedale", .4, "Ton pied qui pédale"], ["guidon", .5, "La route depuis ton guidon"], ["dos-nuit", .6, "Une sortie de nuit, de dos"], ["visage:grimace", .5, "L'effort, de tout près"], ["ko", .6, "Toi, à plat"], ["arrivee", 1.6, "Une arche d'arrivée, ou toi les bras levés"]],
    textes: [t("J-{jx}", .2, { taille: 220, coul: "#C8412F" }), t("Rapperswil 70.3", .29, { police: "main", taille: 72, coul: "#F3E3A0" })] },
  avant: { plans: [[["bonnet", "nage"], 1.6, "En haut : tes débuts dans l'eau. En bas : maintenant"], [["ko", "course"], 1.6, "En haut : tes débuts en course. En bas : maintenant"], [["combi", "velo"], 1.6, "En haut : un vieux souvenir. En bas : la même chose, mieux"]] },
  annee: { plans: ["dos-nuit", "lacets", "plongeon", "pedale", "course", "mer", "pose", "assiette:3", "guidon", "bonnet", "visage:grimace", "verres"].map((x, i) => i ? [x, .55] : [x, .55, "Un plan ou une photo par mois, de janvier à décembre"]),
    textes: [t("2026", .18, { taille: 230, coul: "#C8412F" }), t("en 12 plans", .27, { police: "main", taille: 72, coul: "#F3E3A0" })] },
  savoir: { plans: [["visage:sourire", 1.6, "Toi, face caméra"], ["mer", 1.2, "Toi en eau libre"], ["bonnet", 1, "Un détail du matériel de natation"], ["pedale", 1, "Ton pied qui pédale"], ["lacets", 1.2, "Tes baskets que tu enfiles juste après"], ["assiette:4", 1, "Ce que tu manges"], ["guidon", 1.2, "Ta gourde ou ton gel sur le vélo"]],
    textes: [t("3 choses à savoir\navant un 70.3", haut, { taille: 104, a: 1 }), t("1. …", haut, { ...p6, fond: true, de: 2, a: 3 }), t("2. …", haut, { ...p6, fond: true, de: 4, a: 5 }), t("3. …", haut, { ...p6, fond: true, de: 6, a: 7 })] },
  proches: { plans: [["pose", .8, "Toi, bras levés, en tenue"], ["arrivee", 1, "Une ligne d'arrivée"], ["mer", .8, "Un lac au lever du soleil"], ["bonnet", .7, "Le bonnet de bain qui résiste"], ["combi", .8, "Toi qui sautilles dans ta combinaison"], ...ASSIETTE, ["ko", 1.3, "Toi, à plat ventre sur le tapis"]],
    textes: [t("Ce que mes proches\ncroient que je fais", haut, { taille: 92, coul: "#F3E3A0", a: 3 }), t("Ce que je fais", haut, { taille: 110, coul: "#C8412F", de: 4 })] },
  annees: { plans: [["ko", .9, "Un vieux plan pas glorieux"], ["lacets", .5, "Tes lacets"], ["dos", .6, "Une sortie, de dos"], ["dos-nuit", .6, "Une sortie de nuit"], ["visage:grimace", .6, "L'effort, de tout près"], ["montre", .7, "Le chiffre sur ta montre"], ["pose", 1.8, "Toi qui fêtes ça"]],
    textes: [t("POV : il t'a fallu\n… ans pour …", haut, { taille: 104 })] },
  phrases: { plans: [["visage:serieux", 1.3, "Toi, face caméra"], ["lit", .8, "Toi sous la couette"], ["reveil", .7, "Le réveil qui sonne quand même"], ...ASSIETTE, ...suite("paires", 1, 5, .3, "Tes paires de baskets qui s'alignent toutes seules : une photo par paire, téléphone immobile")],
    textes: [t("Les 3 phrases que\ntout triathlète dit", haut, { taille: 100, a: 1 }), t("« … »", haut, { ...p6, fond: true, de: 2, a: 3 }), t("« … »", haut, { ...p6, fond: true, de: 4, a: 8 }), t("« … »", haut, { ...p6, fond: true, de: 9, a: 13 })] },
  refaire: { plans: [["visage:choc", .9, "La même suite de plans que ton meilleur Reel, avec une autre situation"], ["porte", .8], ["dos", 1.2], ["ko", 1.4]], textes: [t("POV : …", haut, { taille: 110 })] },
  journee: { plans: [["reveil", .6, "L'heure du départ"], ...SAC, ["montre", .5, "Ton doigt qui lance la montre"], ["pedale", .6, "L'effort, de tout près"], ["guidon", .8, "Ce que tu vois"], ["visage:grimace", .6, "Ta tête à la fin"], ["assiette:4", .8, "Ce que tu manges après"]] }
};
for (const f of window.TENDANCES.formats) { const q = PLANS[f.id]; f.plans = q.plans; if (q.textes) f.modele.textes = q.textes; if (q.ex) f.ex = q.ex; f.modele.durees = q.plans.map(x => x[1]); f.modele.plans = q.plans.length; }
// Reel récap du dimanche : monté dans Reel recap (pas dans la Fabrique) ; ici, seulement l'exemple et la liste des plans à filmer dans la semaine
window.TENDANCES.recap = { id: "recap", nom: "Récap de la semaine", note: "L'exemple est raccourci : ton récap dure environ 20 s, avec tes 7 jours.",
  plans: [["reveil", .28, "Ouverture : 6 plans très courts de ta semaine, tous différents"], ["pedale", .28], ["bonnet", .28], ["dos", .28], ["assiette:4", .28], ["visage:grimace", .28], ["mer", 1.2, "Un plan calme, qui respire : le ciel, l'eau, la route"],
    ["plongeon", .8, "Un jour de natation : le saut, puis une longueur"], ["nage", .8], ["guidon", .8, "Un jour de vélo : ta vue depuis le guidon, puis ton pied qui pédale"], ["pedale", .7], ["lacets", .7, "Un jour de course : tes lacets, puis toi de dos"], ["dos", .9], ["lit", 1, "Un jour de repos : la couette, le canapé, le café"], ["ko", 1.4, "La chute : ton plan le plus drôle de la semaine"]],
  modele: { textes: [t("Ma semaine", .2, { taille: 130, coul: "#C8412F", a: 7 }), ...[["Mardi", "natation", 8, 9], ["Jeudi", "vélo", 10, 11], ["Samedi", "course", 12, 13], ["Dimanche", "repos", 14, 14]].flatMap(([j, d, de, a]) => [t(j, .18, { taille: 130, de, a }), t(d, .25, { police: "main", taille: 70, coul: "#F3E3A0", de, a })]), t("Ta phrase drôle", .2, { ...p6, de: 15 })] } };
})();
