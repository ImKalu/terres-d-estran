// Animations : lancer de dés, cartes qui volent. Chaque scène est une promesse que le
// contrôleur attend avant de continuer. `vivant()` devient faux si la scène est abandonnée.
import { face } from './panneaux.js';
import { pause, mouvementReduit } from './temps.js';

const $ = (id) => document.getElementById(id);
const centre = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
};
// Sécurité : si le navigateur suspend une animation (onglet caché), on continue quand même.
const terminer = (anim, ms) => Promise.race([anim.finished.catch(() => {}), pause(ms + 500)]);

export function rangerScenes() {
  $('lancer').hidden = true;
  $('envol').replaceChildren();
}

// Les dés roulent au milieu du plateau, s'arrêtent, puis rejoignent le joueur qui les a lancés.
export async function sceneDes({ j, des, total }, f, vivant, auResultat) {
  const boite = $('lancer');
  const dessiner = (a, b, somme) => {
    boite.innerHTML = `<span>${face(a)}</span><span>${face(b)}</span><b class="${total === 7 ? 'sept' : ''}" ${somme ? '' : 'style="visibility:hidden"'}>${total}</b>`;
  };
  dessiner(...des, false);
  boite.hidden = false;
  boite.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  if (!mouvementReduit()) {
    const duree = 1050 * f;
    const debut = performance.now();
    boite.animate([{ transform: 'translate(-50%, 190px) scale(.7)', opacity: 0 }, { transform: 'translate(-50%, -78%) scale(1.12)', opacity: 1, offset: 0.4 },
      { transform: 'translate(-50%, -42%) scale(.98)', offset: 0.75 }, { transform: 'translate(-50%, -50%) scale(1)' }], { duration: duree, easing: 'ease-out' });
    const hasard = () => 1 + Math.floor(Math.random() * 6); // faces de passage, purement décoratives
    let tour = 0;
    while (performance.now() - debut < duree * 0.86) {
      dessiner(hasard(), hasard(), false);
      boite.querySelectorAll('span').forEach((s, i) => { s.style.transform = `rotate(${(tour * (i ? -67 : 53)) % 360}deg)`; });
      tour += 1;
      await pause(75);
      if (!vivant()) return;
    }
  }
  dessiner(...des, true);
  auResultat?.();
  await pause(1150 * f);
  if (!vivant()) return;
  const place = document.querySelector(`.siege[data-j="${j}"] .place-des`);
  if (place && !mouvementReduit()) {
    const [a, b] = [centre(boite), centre(place)];
    const k = Math.min(0.42, Math.max(0.2, b.w / a.w));
    const anim = boite.animate([{ transform: 'translate(-50%, -50%) scale(1)' },
      { transform: `translate(calc(-50% + ${b.x - a.x}px), calc(-50% + ${b.y - a.y}px)) scale(${k})` }],
    { duration: 620 * f, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
    await terminer(anim, 620 * f);
  }
}

// Une carte ou une ressource voyage d'un point de l'écran à un autre.
function envoler(html, de, vers, f, delai) {
  const el = document.createElement('div');
  el.className = 'vole';
  el.innerHTML = html;
  el.style.left = `${de.x}px`;
  el.style.top = `${de.y}px`;
  $('envol').append(el);
  const [dx, dy] = [vers.x - de.x, vers.y - de.y];
  const anim = el.animate([
    { transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 },
    { transform: 'translate(-50%, -110%) scale(1.35)', opacity: 1, offset: 0.24 },
    { transform: 'translate(-50%, -100%) scale(1.2)', opacity: 1, offset: 0.42 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: 1, offset: 0.96 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.3)`, opacity: 0 },
  ], { duration: 1250 * f, delay: delai * f, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'both' });
  return terminer(anim, (1250 + delai) * f).then(() => el.remove());
}

// trajets : [{ html, de, vers }] ; ils partent l'un après l'autre et se recouvrent.
export function envolee(trajets, f) {
  if (mouvementReduit()) return pause(500 * f);
  return Promise.all(trajets.map((t, i) => envoler(t.html, t.de, t.vers, f, i * 130)));
}

// Point d'arrivée des cartes d'un joueur : sa main en bas pour l'humain, son panneau pour les autres.
export function positionJoueur(j, humain, ressource) {
  const el = (j === humain && ressource && document.querySelector(`#main [data-r="${ressource}"]`))
    || document.querySelector(`.siege[data-j="${j}"] .en-main`) || document.querySelector(`.siege[data-j="${j}"] .entete`);
  return centre(el);
}
