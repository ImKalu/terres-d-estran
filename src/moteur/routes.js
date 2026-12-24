// Route la plus longue : calcul de longueur et attribution de la carte.
import { autreBout } from '../plateau/topologie.js';
import { MIN_ROUTE_LONGUE } from './constantes.js';

// Plus long chemin sans réutiliser une arête. Un bâtiment adverse arrête le chemin à son sommet.
export function longueurRoute(topo, routes, batiments, joueur) {
  const miennes = topo.aretes.filter((a) => routes[a.id] === joueur);
  if (miennes.length === 0) return 0;
  const barre = (s) => batiments[s] !== undefined && batiments[s].j !== joueur;
  const utilisees = new Set();
  let record = 0;
  const explorer = (sommet, longueur) => {
    if (longueur > record) record = longueur;
    if (longueur > 0 && barre(sommet)) return;
    for (const id of topo.sommets[sommet].aretes) {
      if (routes[id] !== joueur || utilisees.has(id)) continue;
      utilisees.add(id);
      explorer(autreBout(topo.aretes[id], sommet), longueur + 1);
      utilisees.delete(id);
    }
  };
  const departs = new Set(miennes.flatMap((a) => [a.a, a.b]));
  for (const s of departs) explorer(s, 0);
  return record;
}

// longueurs : tableau par joueur. detenteur : identifiant ou null.
// Le détenteur garde la carte tant que personne ne fait strictement mieux.
// S'il est dépassé et que plusieurs joueurs sont à égalité en tête, personne ne l'a.
export function attribuerRouteLongue(longueurs, detenteur) {
  const max = Math.max(...longueurs);
  if (max < MIN_ROUTE_LONGUE) return null;
  if (detenteur !== null && longueurs[detenteur] === max) return detenteur;
  const enTete = longueurs.flatMap((l, j) => (l === max ? [j] : []));
  return enTete.length === 1 ? enTete[0] : null;
}
