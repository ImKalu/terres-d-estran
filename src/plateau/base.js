// Description des plateaux, uniquement sous forme de données : l'île de base, la grande île à 5 ou 6 joueurs,
// et la variante Marins, avec un archipel différent à 3, à 4 et à 5 ou 6 joueurs.

const rangee = (r, qDebut, n) => Array.from({ length: n }, (_, i) => ({ q: qDebut + i, r }));

export const SCENARIO_BASE = {
  id: 'base',
  nom: "L'île",
  joueurs: { min: 3, max: 4 },
  objectif: { min: 10, max: 15, defaut: 10 },
  // Rangées de 3, 4, 5, 4 et 3 cases.
  cases: [
    ...rangee(-2, 0, 3), ...rangee(-1, -1, 4), ...rangee(0, -2, 5),
    ...rangee(1, -2, 4), ...rangee(2, -2, 3),
  ],
  terrains: { bois: 4, cereales: 4, betail: 4, terre: 3, minerais: 3, desert: 1 },
  jetons: [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
  ports: { generique: 4, bois: 1, cereales: 1, betail: 1, terre: 1, minerais: 1 },
  // Écart, en arêtes de côte, entre deux ports qui se suivent. 2 = proches mais sans sommet commun.
  ecartPorts: { min: 2, max: 5 },
  banque: 19,
  pieces: { route: 15, colonie: 5, ville: 4 },
  developpement: { chevalier: 14, point: 5, routes: 2, innovation: 2, monopole: 2 },
};

// À 5 ou 6 joueurs : une île plus grande, plus de cartes, et des tours jumelés. Après chaque tour, le troisième
// joueur en partant de la gauche joue à son tour, sans lancer les dés. Le nombre de pièces par joueur ne change pas.
export const SCENARIO_GRAND = {
  id: 'grand',
  nom: 'La grande île',
  joueurs: { min: 5, max: 6 },
  objectif: { min: 10, max: 15, defaut: 10 },
  // Rangées de 3, 4, 5, 6, 5, 4 et 3 cases.
  cases: [
    ...rangee(-3, 0, 3), ...rangee(-2, -1, 4), ...rangee(-1, -2, 5), ...rangee(0, -3, 6),
    ...rangee(1, -3, 5), ...rangee(2, -3, 4), ...rangee(3, -3, 3),
  ],
  terrains: { bois: 6, cereales: 6, betail: 6, terre: 5, minerais: 5, desert: 2 },
  jetons: [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12],
  ports: { generique: 5, bois: 1, cereales: 1, betail: 2, terre: 1, minerais: 1 },
  ecartPorts: { min: 2, max: 5 },
  banque: 24,
  pieces: { route: 15, colonie: 5, ville: 4 },
  developpement: { chevalier: 20, point: 5, routes: 3, innovation: 3, monopole: 3 },
  jumeau: 3,
};

// ---------------------------------------------------------------- Marins

// Un archipel se dessine rangée par rangée : M pour la grande île, ~ pour la mer, un chiffre pour chaque petite île.
// La forme des îles ne change jamais ; seuls les terrains et les numéros sont tirés au sort, île principale à part.
function archipel(...rangees) {
  const milieu = (rangees.length - 1) / 2;
  const decalage = (rangees[milieu].length - 1) % 2 ? -0.5 : 0;
  return rangees.flatMap((texte, i) => {
    const r = i - milieu;
    return rangee(r, decalage - r / 2 - (texte.length - 1) / 2, texte.length)
      .map((c, k) => ({ ...c, ile: texte[k] === 'M' ? 0 : texte[k] === '~' ? -1 : Number(texte[k]) }));
  });
}
const MARINS = {
  marins: true,
  objectif: { min: 10, max: 16, defaut: 14 },
  prime: 2, // points de la première colonie d'un joueur sur chaque petite île
  pieces: { route: 15, bateau: 15, colonie: 5, ville: 4 },
};
// À 3 joueurs : la même grande île qu'à 4, pour ne pas s'y marcher dessus, et une tuile de moins au large.
export const SCENARIO_MARINS_3 = {
  ...SCENARIO_BASE, ...MARINS,
  id: 'marins3g',
  nom: 'L’archipel',
  joueurs: { min: 3, max: 3 },
  cases: archipel('MMM~1', 'MMMM~1', 'MMMMM~~', '~MMMM~2~', '~MMM~2~', '~~~~22', '33~~~'),
  ilots: { terrains: { or: 2, cereales: 1, terre: 2, minerais: 2, betail: 1 }, jetons: [3, 4, 4, 5, 8, 9, 10, 12] },
};
// L'archipel à 3 joueurs d'avant, sur 14 tuiles : il ne sert plus qu'à finir les parties déjà commencées.
export const SCENARIO_MARINS_3_ANCIEN = {
  ...SCENARIO_BASE, ...MARINS,
  id: 'marins3',
  nom: 'L’archipel',
  joueurs: { min: 3, max: 3 },
  cases: archipel('MM~1', 'MMM~1', 'MMMM~~', '~MMM~2~', '~MM~2~', '~~~22', '33~~'),
  terrains: { bois: 3, cereales: 3, betail: 4, terre: 2, minerais: 2 },
  jetons: [2, 3, 4, 5, 5, 6, 6, 8, 8, 9, 10, 10, 11, 11],
  ilots: { terrains: { or: 2, cereales: 1, terre: 2, minerais: 2, betail: 1 }, jetons: [3, 4, 4, 5, 8, 9, 10, 12] },
  ports: { generique: 3, bois: 1, cereales: 1, betail: 1, terre: 1, minerais: 1 },
  voleurSur: 12, // pas de désert à 3 joueurs : le voleur attend sur le 12 d'une petite île
};
export const SCENARIO_MARINS_4 = {
  ...SCENARIO_BASE, ...MARINS,
  id: 'marins4',
  nom: 'L’archipel',
  joueurs: { min: 4, max: 4 },
  cases: archipel('MMM~1', 'MMMM~1', 'MMMMM~~', '~MMMM~2~', '~MMM~2~', '~~~~22', '33~2~'),
  ilots: { terrains: { or: 2, bois: 1, cereales: 1, terre: 2, minerais: 2, betail: 1 }, jetons: [2, 3, 4, 5, 6, 8, 9, 10, 11] },
};
export const SCENARIO_MARINS_6 = {
  ...SCENARIO_GRAND, ...MARINS,
  id: 'marins6',
  nom: 'Le grand archipel',
  cases: archipel('1~MMM~4', '1~MMMM~~', '1~MMMMM~5', '~~MMMMMM~~', '2~MMMMM~6', '2~MMMM~~', '2~MMM~3'),
  ilots: { terrains: { or: 3, bois: 1, cereales: 1, terre: 2, minerais: 2, betail: 1 }, jetons: [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] },
};

export const SCENARIOS = Object.fromEntries([SCENARIO_BASE, SCENARIO_GRAND, SCENARIO_MARINS_3, SCENARIO_MARINS_4, SCENARIO_MARINS_6, SCENARIO_MARINS_3_ANCIEN].map((s) => [s.id, s]));
export const scenarioPour = (nbJoueurs, marins = false) =>
  Object.values(SCENARIOS).find((s) => nbJoueurs >= s.joueurs.min && nbJoueurs <= s.joueurs.max && Boolean(s.marins) === marins)?.id;
