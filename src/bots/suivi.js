// Estimation des mains adverses, à partir des seuls événements publics du journal.
// Une carte volée inconnue est répartie selon ce que la victime avait probablement.
import { RESSOURCES, COUTS, lotVide } from '../moteur/constantes.js';

export function estimerMains(vue) {
  const mains = vue.joueurs.map(lotVide);
  const bouger = (j, lot, signe) => {
    for (const r of RESSOURCES) if (lot[r]) mains[j][r] = Math.max(0, mains[j][r] + signe * lot[r]);
  };
  for (const ev of vue.journal) {
    switch (ev.t) {
      case 'depart':
      case 'production':
        for (const [j, lot] of Object.entries(ev.gains)) bouger(Number(j), lot, 1);
        break;
      case 'or': bouger(ev.j, ev.lot, 1); break;
      case 'route':
      case 'bateau':
      case 'colonie':
        if (!ev.gratuit) bouger(ev.j, COUTS[ev.t], -1);
        break;
      case 'ville': bouger(ev.j, COUTS.ville, -1); break;
      case 'achatDev': bouger(ev.j, COUTS.developpement, -1); break;
      case 'banque':
        bouger(ev.j, { [ev.donne]: ev.nombre }, -1);
        bouger(ev.j, { [ev.recoit]: 1 }, 1);
        break;
      case 'echange':
        bouger(ev.j, ev.donne, -1); bouger(ev.avec, ev.donne, 1);
        bouger(ev.avec, ev.recoit, -1); bouger(ev.j, ev.recoit, 1);
        break;
      case 'defausse': bouger(ev.j, ev.cartes, -1); break;
      case 'vol': {
        if (ev.prive) {
          bouger(ev.cible, { [ev.prive.ressource]: 1 }, -1);
          bouger(ev.j, { [ev.prive.ressource]: 1 }, 1);
        } else {
          const main = mains[ev.cible];
          const total = RESSOURCES.reduce((s, r) => s + main[r], 0);
          if (total <= 0) break;
          const part = Object.fromEntries(RESSOURCES.map((r) => [r, main[r] / total]));
          bouger(ev.cible, part, -1);
          bouger(ev.j, part, 1);
        }
        break;
      }
      case 'dev':
        if (ev.type === 'innovation') bouger(ev.j, ev.lot, 1);
        if (ev.type === 'monopole') {
          for (const [j, n] of Object.entries(ev.pris)) {
            mains[j][ev.ressource] = 0;
            mains[ev.j][ev.ressource] += n;
          }
        }
        break;
      default:
    }
  }
  // Recalage sur le nombre de cartes réellement visible.
  return mains.map((main, j) => {
    if (vue.joueurs[j].ressources) return { ...vue.joueurs[j].ressources };
    const total = RESSOURCES.reduce((s, r) => s + main[r], 0);
    const vrai = vue.joueurs[j].nbCartes;
    if (total <= 0) return Object.fromEntries(RESSOURCES.map((r) => [r, vrai / 5]));
    return Object.fromEntries(RESSOURCES.map((r) => [r, (main[r] * vrai) / total]));
  });
}
