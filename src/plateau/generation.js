// Tirage au sort d'un plateau à partir d'un scénario.
import { creerTopologie, boucleCotes } from './topologie.js';
import { SCENARIOS } from './base.js';

const topologies = new Map();

// La topologie ne dépend que du scénario : on la calcule une fois, elle n'est jamais sauvegardée.
export function topologieDe(scenarioId) {
  if (!topologies.has(scenarioId)) {
    const scenario = SCENARIOS[scenarioId];
    if (!scenario) throw new Error(`Scénario inconnu : ${scenarioId}`);
    topologies.set(scenarioId, creerTopologie(scenario.cases));
  }
  return topologies.get(scenarioId);
}

const deplier = (quantites) =>
  Object.entries(quantites).flatMap(([nom, n]) => Array(n).fill(nom));

export const NON_PRODUCTIFS = ['desert', 'mer'];
export const estRouge = (jeton) => jeton === 6 || jeton === 8;

function placerJetons(topo, terrains, jetons, alea) {
  const cases = topo.hexes.filter((h) => !NON_PRODUCTIFS.includes(terrains[h.id])).map((h) => h.id);
  for (let essai = 0; essai < 20000; essai++) {
    const tirage = alea.melanger(jetons);
    const res = Array(topo.hexes.length).fill(null);
    cases.forEach((h, i) => { res[h] = tirage[i]; });
    const correct = cases.every(
      (h) => !estRouge(res[h]) || !topo.hexes[h].voisins.some((v) => estRouge(res[v])),
    );
    if (correct) return res;
  }
  throw new Error('Impossible de placer les jetons');
}

// Les ports sont tirés au hasard sur la côte, avec trois garde-fous : jamais deux ports sur
// un même sommet, jamais trois ports serrés à la suite, jamais de grande côte sans port.
function placerPorts(topo, terrains, scenario, alea) {
  const types = alea.melanger(deplier(scenario.ports));
  const { min, max } = scenario.ecartPorts;
  const boucle = boucleCotes(topo, (h) => terrains[h] !== 'mer')
    .sort((a, b) => b.length - a.length)[0];
  for (let essai = 0; essai < 100000; essai++) {
    const ecarts = types.map(() => min + alea.entier(max - min + 1));
    if (ecarts.reduce((s, x) => s + x, 0) !== boucle.length) continue;
    if (ecarts.some((x, i) => x === min && ecarts[(i + 1) % ecarts.length] === min)) continue;
    let position = alea.entier(boucle.length);
    return types.map((type, i) => {
      const port = { arete: boucle[position % boucle.length], type };
      position += ecarts[i];
      return port;
    });
  }
  throw new Error('Impossible de placer les ports');
}

export function genererPlateau(scenario, alea) {
  const topo = topologieDe(scenario.id);
  const terrains = alea.melanger(deplier(scenario.terrains));
  return {
    terrains,
    jetons: placerJetons(topo, terrains, scenario.jetons, alea),
    ports: placerPorts(topo, terrains, scenario, alea),
  };
}
