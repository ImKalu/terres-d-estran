// Le menu et son lever de rideau : un seul décor. L'estran, c'est la terre que la mer découvre en se retirant :
// l'eau recule par vagues, l'île apparaît tuile par tuile, on s'y installe, un bateau passe, puis le menu se pose autour.
import { dessinTuile, SABLE, pointsHex } from './tuiles.js';
import { theme as familleDe } from './themes.js';
import { coinsCadre } from './relief.js';
import { jouer, varier } from './sons.js';

const R = 100;
const L = Math.sqrt(3) * R;
// Du centre vers le tour de l'île : l'ordre dans lequel la mer les découvre.
const TUILES = [[0, 0, 'betail'], [L / 2, -150, 'minerais'], [L, 0, 'bois'], [L / 2, 150, 'cereales'], [-L / 2, 150, 'terre'], [-L, 0, 'or'], [-L / 2, -150, 'bois']];
const NOM = 'Terres d’Estran';

export const titre = `<span class="sr">${NOM}</span>${NOM.split(' ').map((mot) =>
  `<span class="mot" aria-hidden="true">${[...mot].map((l) => `<span class="lettre">${l}</span>`).join('')}</span>`).join(' ')}`;

const sable = (couleur, epais) => TUILES.map(([x, y]) => `<g transform="translate(${x.toFixed(1)} ${y})"><polygon points="${pointsHex(R)}" fill="${couleur}" stroke="${couleur}" stroke-width="${epais}" stroke-linejoin="round"/></g>`).join('');
const cadre = (r) => coinsCadre(r).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const houle = (y, n, attr) => `<path class="houle" d="M-760 ${y}${'q28-15 56 0t56 0'.repeat(n)}" fill="none" stroke="#d5f0ef" stroke-width="5" stroke-linecap="round" ${attr}/>`;
const mouette = '<path d="M-22 2Q-12-12 0 0Q12-12 22 2Q11-5 0 6Q-11-5-22 2Z" fill="#fff9ea" stroke="#4a2a12" stroke-width="2.200" stroke-linejoin="round"/>';
const sansRemous = (bateau) => bateau.replace(/<ellipse[^>]*rx="5.200"[^>]*>/g, ''); // les écumes des bouts d'arête

// Le plateau du menu, avec ma couleur et ma famille de pièces.
export function dessinScene({ theme, couleur, autre }) {
  const f = familleDe(theme).plat;
  const pose = (x, y, contenu, k = 1) => `<g transform="translate(${x.toFixed(1)} ${y}) scale(${k})"><g class="surgit">${contenu}</g></g>`;
  // Une route relie deux sommets : on la dessine autour de son milieu, comme sur le vrai plateau.
  const route = ([x1, y1], [x2, y2], c) => {
    const [x, y] = [(x1 + x2) / 2, (y1 + y2) / 2];
    return pose(x, y, f.route(x1 - x, y1 - y, x2 - x, y2 - y, c));
  };
  const h = L / 2;
  const [haut, droite, bas, gauche, creux] = [[0, -100], [h, -50], [h, 50], [-h, 50], [-h, -50]]; // sommets de la tuile centrale
  return `<svg viewBox="-600 -500 1200 1010" aria-hidden="true"><defs>
      <radialGradient id="mer-intro" r=".62"><stop offset=".4" stop-color="#4c9fa9"/><stop offset="1" stop-color="#2f7c8d"/></radialGradient>
      <clipPath id="bassin"><polygon points="${cadre(554)}"/></clipPath></defs>
    <polygon points="${cadre(588)}" fill="#1a0a03" opacity=".45" transform="translate(6 24)"/><polygon points="${cadre(584)}" fill="#a97a45" stroke="#6d4622" stroke-width="4" stroke-linejoin="round" transform="translate(0 9)"/>
    <polygon points="${cadre(578)}" fill="#e2cc9c" stroke="#7b5a2e" stroke-width="5" stroke-linejoin="round"/><polygon points="${cadre(554)}" fill="url(#mer-intro)"/>
    <g clip-path="url(#bassin)">${[-390, -290, 300, 400].map((y, i) => houle(y, 14, `opacity="${i % 2 ? 0.3 : 0.2}"`)).join('')}
      <g transform="scale(1.32)"><g class="maree" opacity=".45">${sable('#8fd0cb', 92)}</g><g class="maree" opacity=".85">${sable('#eaf7f2', 50)}</g><g class="maree">${sable('#cfb27c', 40)}</g><g class="maree">${sable(SABLE.clair, 24)}</g>
      ${TUILES.map(([x, y, t], i) => `<g transform="translate(${x.toFixed(1)} ${y})"><g class="terre">${dessinTuile(t, 60 + i, true)}</g></g>`).join('')}
      ${route(haut, droite, couleur)}${route(droite, bas, couleur)}${route(gauche, creux, autre)}
      ${pose(...haut, f.colonie(couleur), 1.35)}${pose(...gauche, f.colonie(autre), 1.35)}${pose(...bas, f.ville(couleur), 1.45)}</g>
      <g class="navire"><g class="tangue"><g transform="scale(2.300)">${sansRemous(f.bateau(0, 0, 0, 0, couleur))}</g></g></g></g>
    <g class="mouette">${mouette}</g><g class="mouette"><g transform="scale(.7)">${mouette}</g></g></svg>`;
}

// Fait jouer la scène dans l'écran de départ. `fini` se résout à la fin ; `sauter` y va tout de suite.
export function animerScene(ecran) {
  const tous = (s) => [...ecran.querySelectorAll(s)];
  const anims = [];
  const bruits = [];
  const animer = (cible, images, options) => { anims.push(cible.animate(images, { fill: 'backwards', ...options })); };
  const bruit = (nom, options) => bruits.push(jouer(nom, options));

  const ambiance = jouer('estran'); // la mer, le vent et les mouettes ; les vagues tombent en même temps qu'à l'écran
  // Trois vagues : l'eau découvre un peu, revient, découvre davantage.
  tous('.maree').forEach((v, i) => animer(v, [
    { transform: 'scale(0)', easing: 'ease-out' }, { transform: `scale(${0.42 - i * 0.05})`, offset: 0.2, easing: 'ease-in-out' }, { transform: `scale(${0.3 - i * 0.03})`, offset: 0.32, easing: 'ease-out' },
    { transform: `scale(${0.8 - i * 0.05})`, offset: 0.56, easing: 'ease-in-out' }, { transform: `scale(${0.66 - i * 0.02})`, offset: 0.68, easing: 'ease-out' }, { transform: 'scale(1)' },
  ], { duration: 2500, delay: 350 + i * 90 }));
  tous('.terre').forEach((t, i) => {
    const delay = 1850 + i * 165;
    animer(t, [{ transform: 'translateY(26px) scale(.35)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'translateY(-7px) scale(1.06)', offset: 0.7 }, { transform: 'none' }], { duration: 520, delay, easing: 'ease-out' });
    bruit('piece', { delai: delay + 260, vitesse: 0.8 + i * 0.05, volume: 0.45 });
  });
  tous('.surgit').forEach((p, i) => {
    const delay = 3150 + i * 150;
    animer(p, [{ transform: 'translateY(-90px) scale(1.5)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'translateY(4px) scale(.94)', offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: 430, delay, easing: 'ease-in' });
    bruit('piece', { delai: delay + 300, vitesse: varier(0.12), volume: 0.75 });
  });
  // Le bateau longe la côte, de gauche à droite, puis reste à l'ancre (à l'endroit donné par la feuille de style).
  const cap = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.02 - (i / 12) * 0.88); return { transform: `translate(${((486 - i * 7.5) * Math.cos(a)).toFixed(0)}px, ${(402 * Math.sin(a) + 14).toFixed(0)}px)` }; });
  animer(ecran.querySelector('.navire'), cap, { duration: 4300, delay: 900, easing: 'cubic-bezier(.35, 0, .3, 1)' });
  tous('.mouette').forEach((m, i) => animer(m, [{ transform: `translate(-900px, ${-330 + i * 70}px) scale(1.4)` }, { transform: `translate(-120px, ${-420 + i * 40}px) scale(1.4)`, offset: 0.5 }, { transform: `translate(1000px, ${-300 + i * 30}px) scale(1.4)` }], { duration: 6200, delay: 500 + i * 260 }));
  tous('.lettre').forEach((l, i) => animer(l, [{ transform: `translateY(-1.3em) rotate(${i % 2 ? 14 : -14}deg)`, opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'translateY(.07em) rotate(0deg)', offset: 0.78 }, { transform: 'none' }], { duration: 560, delay: 2300 + i * 62, easing: 'ease-in' }));

  let finir;
  const fini = new Promise((resoudre) => { finir = resoudre; });
  const minuterie = setTimeout(finir, 4700); // les mouettes finissent leur vol au-dessus du menu
  return {
    fini,
    sauter() {
      clearTimeout(minuterie);
      anims.forEach((a) => a.cancel());
      bruits.forEach((couper) => couper?.());
      ambiance?.(1400);
      finir();
    },
    taire: () => ambiance?.(700),
  };
}
