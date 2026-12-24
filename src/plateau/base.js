// Description du jeu de base, uniquement sous forme de données.
// Un futur scénario (plusieurs îles, mer, or…) serait un autre objet du même genre.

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

export const SCENARIOS = { base: SCENARIO_BASE };
