// Petits graphiques : totaux des dés et blocages par le voleur.
import { COULEURS_JOUEURS } from './icones.js';
import { nomJoueur } from './textes.js';

const fr = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export function grapheDes(stats, hauteur = 70) {
  const max = Math.max(1, ...Object.values(stats.lancers), ...Object.values(stats.attendu));
  const h = (n) => Math.round((n / max) * hauteur);
  const colonnes = Object.entries(stats.lancers).map(([total, n]) => {
    const attendu = stats.attendu[total];
    return `<div class="col" title="${total} : sorti ${n} fois, moyenne théorique ${fr(attendu)}"><b>${n}</b>
      <span class="fut" style="height:${hauteur}px"><i style="height:${h(n)}px"></i>${stats.total ? `<u style="bottom:${h(attendu)}px"></u>` : ''}</span><span>${total}</span></div>`;
  }).join('');
  return `<div class="histo" role="img" aria-label="Nombre de sorties de chaque total : ${Object.entries(stats.lancers).map(([t, n]) => `${t}, ${n} fois`).join(' ; ')}">${colonnes}</div>
    <p class="legende"><u></u> moyenne théorique pour ${pluriel(stats.total, 'lancer')} (simple repère)</p>`;
}

export function grapheBlocages(e, stats, moi) {
  const max = Math.max(1, ...stats.joueurs.map((s) => s.blocages));
  return `<div class="blocages">${stats.joueurs.map((s, j) => `<div title="${pluriel(s.cartesPerdues, 'carte')} non reçues à cause du voleur">
    <span class="nom">${nomJoueur(e, j, moi)}</span><span class="rail"><i style="width:${(s.blocages / max) * 100}%;--c:${COULEURS_JOUEURS[e.joueurs[j].couleur].base}"></i></span>
    <span class="valeur"><b>${s.blocages}</b> fois · ${pluriel(s.cartesPerdues, 'carte')}</span></div>`).join('')}</div>`;
}
