// Sauvegarde dans le navigateur. Une sauvegarde illisible ou incohérente est ignorée.
import { VERSION_ETAT, anomalies, etatMarin } from '../moteur/moteur.js';
import { SCENARIOS } from '../plateau/base.js';

const CLE_PARTIE = 'terres-estran:partie';
const CLE_REGLAGES = 'terres-estran:reglages';

function lire(cle) {
  try { return JSON.parse(localStorage.getItem(cle)); } catch { return null; }
}
function ecrire(cle, valeur) {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); return true; } catch { return false; }
}

export const sauverPartie = (partie) => ecrire(CLE_PARTIE, partie);
export function chargerPartie() {
  const p = lire(CLE_PARTIE);
  try {
    if (p?.etat?.version !== VERSION_ETAT || !SCENARIOS[p.etat.scenario] || !p.meta) return null;
    p.etat = { ...etatMarin(), ...p.etat }; // partie commencée avant l'arrivée des Marins
    return anomalies(p.etat).length === 0 ? p : null;
  } catch { return null; }
}
export const sauverReglages = (r) => ecrire(CLE_REGLAGES, r);
export const chargerReglages = () => lire(CLE_REGLAGES) || {};
