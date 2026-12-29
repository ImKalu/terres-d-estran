// Statistiques d'une partie, calculées uniquement à partir du journal.
import { CHANCES, taille } from './constantes.js';

export function statistiques(journal, nbJoueurs) {
  const lancers = Object.fromEntries(Object.keys(CHANCES).map((n) => [n, 0]));
  const joueurs = Array.from({ length: nbJoueurs }, () => ({ blocages: 0, cartesPerdues: 0, recues: 0 }));
  let total = 0;
  for (const ev of journal) {
    if (ev.t === 'des') { lancers[ev.total] += 1; total += 1; }
    if (ev.t !== 'production') continue;
    for (const [j, lot] of Object.entries(ev.gains)) joueurs[j].recues += taille(lot);
    // Les parties sauvegardées avant l'ajout de cette mesure n'ont pas ce champ.
    for (const [j, lot] of Object.entries(ev.bloque || {})) {
      joueurs[j].blocages += 1;
      joueurs[j].cartesPerdues += taille(lot) + (lot.or || 0);
    }
  }
  // Fréquence attendue de chaque total, pour comparer avec ce qui est vraiment sorti.
  const attendu = Object.fromEntries(Object.entries(CHANCES).map(([n, c]) => [n, (total * c) / 36]));
  return { lancers, attendu, total, joueurs };
}
