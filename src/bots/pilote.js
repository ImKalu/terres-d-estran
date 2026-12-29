// Fait jouer un bot en toute sécurité : chaque action passe par le moteur, le nombre d'actions
// par tour est borné, et toute erreur est remplacée par une action simple toujours légale.
import { appliquer, vue } from '../moteur/moteur.js';
import * as L from '../moteur/lecture.js';
import { RESSOURCES } from '../moteur/constantes.js';
import { decider } from './bot.js';

export const MAX_ACTIONS_PAR_TOUR = 40;

export function actionDeSecours(e, j) {
  switch (e.phase) {
    case 'placementColonie': return { type: 'construireColonie', joueur: j, sommet: L.sommetsColonie(e, j)[0] };
    case 'placementRoute':
    case 'routesGratuites': {
      const a = e.joueurs[j].pieces.route > 0 ? L.aretesRoute(e, j)[0] : undefined;
      return a !== undefined ? { type: 'construireRoute', joueur: j, arete: a } : { type: 'construireBateau', joueur: j, arete: L.aretesBateau(e, j)[0] };
    }
    case 'or': {
      const dispo = RESSOURCES.flatMap((r) => Array(e.banque[r]).fill(r));
      return { type: 'choisirOr', joueur: j, ressources: dispo.slice(0, e.or[0].n) };
    }
    case 'lancer': return { type: 'lancer', joueur: j };
    case 'defausse': {
      const cartes = {};
      let reste = e.defausses[j];
      for (const r of RESSOURCES) {
        cartes[r] = Math.min(reste, e.joueurs[j].ressources[r]);
        reste -= cartes[r];
      }
      return { type: 'defausser', joueur: j, cartes };
    }
    case 'voleur': return { type: 'deplacerVoleur', joueur: j, hex: L.hexesVoleur(e)[0] };
    case 'vol': return { type: 'voler', joueur: j, cible: e.victimes[0] };
    case 'echange': return e.offre.de === j
      ? { type: 'annulerEchange', joueur: j } : { type: 'repondreEchange', joueur: j, accepte: false };
    case 'construction': return { type: 'passer', joueur: j };
    default: return { type: 'finTour', joueur: j };
  }
}

// `compteur` est un objet { tour, actions } conservé par l'appelant. Un tour jumelé compte à part.
export function jouerBot(etat, j, niveau, alea, compteur, decideur = decider) {
  const tour = etat.phase === 'construction' ? `${etat.tour}+${j}` : etat.tour;
  if (compteur.tour !== tour) { compteur.tour = tour; compteur.actions = 0; }
  compteur.actions += 1;
  let incident = null;
  if (compteur.actions > MAX_ACTIONS_PAR_TOUR) incident = "trop d'actions dans le tour";
  else {
    try {
      const action = decideur(vue(etat, j), j, niveau, alea);
      if (action?.joueur !== j) throw new Error('action au nom d’un autre joueur');
      const r = appliquer(etat, action, alea);
      if (r.ok) return { etat: r.etat, action, incident: null };
      incident = `${action.type} : ${r.erreur}`;
    } catch (err) {
      incident = String(err?.stack || err);
    }
  }
  const action = actionDeSecours(etat, j);
  const r = appliquer(etat, action, alea);
  if (!r.ok) throw new Error(`Action de secours refusée (${etat.phase}) : ${r.erreur}`);
  return { etat: r.etat, action, incident };
}
