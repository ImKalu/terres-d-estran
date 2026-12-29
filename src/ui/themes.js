// Les familles de pièces : même rôle, même couleur de joueur, dessin différent. Chaque famille existe en deux vues,
// à plat et en relief. Une colonie ou une ville commence toujours par sa silhouette : la réserve s'en sert d'empreinte.
import { pieceColonie, pieceVille, traitRoute } from './icones.js';
import { solide, boite, toit, pointe, sol, nuance, ombre, porte, fenetres, colonie3d, ville3d, route3d, PENTE } from './relief.js';

const NOIR = '#1d1712';
const f1 = (x) => x.toFixed(1);
const milieu = (x1, y1, x2, y2) => [(x1 + x2) / 2, (y1 + y2) / 2];
// Points répartis le long d'une arête, sans toucher les deux sommets.
const jalons = (x1, y1, x2, y2, n, part = 0.64) => Array.from({ length: n }, (_, i) => {
  const k = 0.5 + part * (i / (n - 1) - 0.5);
  return [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k];
});

// ---------------------------------------------------------------- bateaux à plat : une ligne de bouées, et le navire au milieu

const bouees = (x1, y1, x2, y2, c, plat = 1) => jalons(x1, y1, x2, y2, 5, 0.74).filter((_, i) => i !== 2).map(([x, y]) =>
  `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="5.200" ry="${f1(5.2 * plat)}" fill="${c.base}" stroke="${NOIR}" stroke-width="2.600"/>`).join('');
const naviguer = (dessin, plat = 1) => (x1, y1, x2, y2, c) => {
  const [x, y] = milieu(x1, y1, x2, y2);
  return `${bouees(x1, y1, x2, y2, c, plat)}<g transform="translate(${f1(x)} ${f1(y)})">${dessin(c)}</g>`;
};
const sillage = '<ellipse cx="1" cy="14" rx="21" ry="5" fill="#fff" opacity=".4"/>';
const voilier = (c) => `${sillage}<path d="M-20 3H20L13 14H-13Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3" stroke-linejoin="round"/><path d="M-17 4.500H17L15.500 7H-15.500Z" fill="${c.clair}"/>
  <path d="M-1.500 3V-22" stroke="${NOIR}" stroke-width="3"/><path d="M1-22Q17-12 15-1H1Z" fill="${c.clair}" stroke="${NOIR}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-4-17Q-14-9-14-1H-4Z" fill="${c.base}" stroke="${NOIR}" stroke-width="2.600" stroke-linejoin="round"/>`;
const chalutier = (c) => `${sillage}<path d="M-21-1Q-20 13-12 14H12Q20 12 22-6L13-1Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3" stroke-linejoin="round"/><path d="M-18 2.500Q0 5 17-.500L16 4Q0 8-17 6Z" fill="${c.clair}"/>
  <path d="M-13-1V-13H2V-1Z" fill="#fff3dc" stroke="${NOIR}" stroke-width="2.800" stroke-linejoin="round"/><path d="M-15-13H4V-17H-15Z" fill="${c.base}" stroke="${NOIR}" stroke-width="2.400" stroke-linejoin="round"/><path d="M-9.500-10H-1.500V-5.500H-9.500Z" fill="${NOIR}" opacity=".7"/>
  <path d="M9-2V-22M9-20L20-7" stroke="${NOIR}" stroke-width="2.600" fill="none" stroke-linecap="round"/>`;
const papier = (c) => `${sillage}<path d="M-22-3L-12 14H12L22-3L0 4Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3" stroke-linejoin="round"/><path d="M-13.500-.500L0-23L13.500-.500L0 4Z" fill="${c.clair}" stroke="${NOIR}" stroke-width="2.800" stroke-linejoin="round"/>
  <path d="M0-23V4L13.500-.500Z" fill="${c.base}" stroke="${NOIR}" stroke-width="2" stroke-linejoin="round"/><path d="M0 4L12 14H-12Z" fill="${c.fonce}" opacity=".3"/>`;

// ---------------------------------------------------------------- pêcheurs à plat : cabanes sur pilotis, phare, pontons

const rayer = (x0, x1, y0, y1, pas) => { let d = ''; for (let x = x0 + pas; x < x1; x += pas * 2) d += `M${x} ${y0}h${pas}V${y1}h${-pas}Z`; return d; };
const cabane = (c) => `<ellipse cx="2" cy="16" rx="20" ry="5.500" fill="#0004"/>
  <path d="M-15 5V-5L-19-5L0-19L19-5L15-5V5H12V16H8V5H-8V16H-12V5Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3.200" stroke-linejoin="round"/>
  <path d="${rayer(-13.5, 13.5, -4, 4, 4.5)}" fill="${c.clair}" opacity=".75"/><path d="M-18-5L0-18.500L18-5L13.500-5L0-14L-13.500-5Z" fill="${c.clair}"/>
  <path d="M-4 5V-3.500H4V5Z" fill="${NOIR}" opacity=".78"/><path d="M-17 5H17" stroke="${NOIR}" stroke-width="3" stroke-linecap="round"/>`;
const phare = (c) => `<ellipse cx="2" cy="20" rx="27" ry="6.500" fill="#0004"/>
  <path d="M-25 8V-1L-28-1L-14-12L0-2L3-20H1V-25H4V-31L11-36L18-31V-25H21V-20H19L24 19H-1V8H-4V19H-8V8H-19V19H-23V8Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3.400" stroke-linejoin="round"/>
  <path d="M3-19H19L20-11H2ZM1-3H21L22 5H0ZM0 12H23L23.500 18H0Z" fill="#fff3dc"/><path d="M5-25V-30H17V-25Z" fill="#ffd45e"/><path d="M4-30.500L11-35.500L18-30.500Z" fill="${c.clair}"/>
  <path d="M-27-1L-14-11.500L-1-2V0L-14-7.500L-23-1Z" fill="${c.clair}"/><path d="M-17 7V0H-11V7Z" fill="${NOIR}" opacity=".78"/><path d="M7.500 19V12Q11.500 7.500 15.500 12V19Z" fill="${NOIR}" opacity=".78"/><path d="M1-20.500H21M-26 8H-2" stroke="${NOIR}" stroke-width="2.800" stroke-linecap="round"/>`;
// Un ponton : deux longerons et des planches en travers.
const enLong = (x1, y1, x2, y2) => { const [x, y] = milieu(x1, y1, x2, y2); return `translate(${f1(x)} ${f1(y)}) rotate(${f1((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI)})`; };
const ponton = (x1, y1, x2, y2, c) => `<g transform="${enLong(x1, y1, x2, y2)}"><path d="M-33-6H33V6H-33Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-31-5H31V-2.500H-31Z" fill="${c.clair}" opacity=".85"/><path d="${[-22, -11, 0, 11, 22].map((x) => `M${x}-6V6`).join('')}" stroke="${NOIR}" stroke-width="2.200" opacity=".75"/>
  <path d="M-27-8.500V8.500M27-8.500V8.500" stroke="${NOIR}" stroke-width="5.500" stroke-linecap="round"/></g>`;

// ---------------------------------------------------------------- châteaux de sable à plat : tours crénelées, fanions, galets

const creneaux = (x0, x1, y, h) => { // bord supérieur crénelé, de gauche à droite
  const n = 5; const l = (x1 - x0) / n; let d = '';
  for (let i = 0; i < n; i++) d += i % 2 ? `V${y}H${f1(x0 + (i + 1) * l)}` : `V${y - h}H${f1(x0 + (i + 1) * l)}`;
  return d;
};
const fanion = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V-15" stroke="${NOIR}" stroke-width="2.600" stroke-linecap="round"/><path d="M1-15L12-11.500L1-8Z" fill="#fff3dc" stroke="${NOIR}" stroke-width="2" stroke-linejoin="round"/></g>`;
const tour = (c) => `<ellipse cx="2" cy="15" rx="19" ry="6" fill="#0004"/>
  <path d="M-15 14L-12-7${creneaux(-12, 12, -7, 6)}L15 14Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3.200" stroke-linejoin="round"/>
  <path d="M2-7H11.500L14 13H3Z" fill="${c.fonce}" opacity=".34"/><path d="M-12-7H12L12.500-3H-12.500Z" fill="${c.clair}"/>
  <path d="M-4.500 14V7Q0 1 4.500 7V14Z" fill="${NOIR}" opacity=".78"/>${fanion(0, -8, c, 0.95)}`;
const chateau = (c) => `<ellipse cx="0" cy="19" rx="29" ry="7" fill="#0004"/>
  <path d="M-27 18L-25-6${creneaux(-25, -11, -6, 5)}V1H-8L-9-15${creneaux(-9, 9, -15, 6)}L8 1H11V-6${creneaux(11, 25, -6, 5)}L27 18Z" fill="${c.base}" stroke="${NOIR}" stroke-width="3.400" stroke-linejoin="round"/>
  <path d="M1-15H8.500L8 2H11V-6H24.500L26.500 17H1Z" fill="${c.fonce}" opacity=".3"/><path d="M-9-15H9V-11H-9ZM-25-6H-11V-2.500H-25ZM11-6H25V-2.500H11Z" fill="${c.clair}"/>
  <path d="M-6 18V9Q0 1 6 9V18Z" fill="${NOIR}" opacity=".78"/><path d="M-20 3H-16V9H-20ZM16 3H20V9H16ZM-2-8H2V-2H-2Z" fill="${NOIR}" opacity=".7"/>${fanion(0, -18, c, 1.05)}`;
const galets = (x1, y1, x2, y2, c) => `<g transform="${enLong(x1, y1, x2, y2)}">${[[-26, 1, 6.6], [-13, -1.5, 7.4], [0, 1.5, 7], [13, -1, 7.6], [26, 1, 6.6]].map(([x, y, r]) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f1(r * 0.86)}" fill="${c.base}" stroke="${NOIR}" stroke-width="3"/><ellipse cx="${x - 1}" cy="${f1(y - 2)}" rx="${f1(r * 0.55)}" ry="${f1(r * 0.3)}" fill="${c.clair}"/>`).join('')}</g>`;

// ---------------------------------------------------------------- relief

const LACET = -0.5;
const polygone = (pts, couleur, trait = 1.5) => `<polygon points="${pts.map((p) => sol(...p).map(f1).join(',')).join(' ')}" fill="${couleur}" stroke="${NOIR}" stroke-width="${trait}" stroke-linejoin="round"/>`;
const tourner = (a, dx = 0, dy = 0, dz = 0) => ([x, y, z = 0]) => [x * Math.cos(a) - y * Math.sin(a) + dx, x * Math.sin(a) + y * Math.cos(a) + dy, z + dz];
// Prisme à n côtés, évasé ou non : fût du phare, tour de sable, poteau.
function fut(n, bas, haut, h, couleur, z = 0, dessus = couleur) {
  const pt = (r, i, hz) => { const a = (Math.PI * 2 * (i + 0.5)) / n; return [r * Math.cos(a), r * Math.sin(a), hz]; };
  return [...Array.from({ length: n }, (_, i) => ({ couleur, pts: [pt(bas, i, z), pt(bas, i + 1, z), pt(haut, i + 1, z + h), pt(haut, i, z + h)] })),
    { nom: 'dessus', couleur: dessus, pts: Array.from({ length: n }, (_, i) => pt(haut, i, z + h)) }];
}
const cone = (n, r, h, couleur, z) => fut(n, r, 0.4, h, couleur, z);
const drapeau3d = (x, y, z) => { const p = (a, b, c) => sol(a, b, c).map(f1).join(' '); return `<path d="M${p(x, y, z)}L${p(x, y, z + 26)}" stroke="${NOIR}" stroke-width="2.200" stroke-linecap="round"/>${polygone([[x, y, z + 26], [x + 13, y, z + 20], [x, y, z + 14]], '#fff3dc', 1.3)}`; };

const cabane3d = (c) => ombre(25, 13)
  + [[-13, -10], [13, -10], [-13, 10], [13, 10]].map(([x, y]) => { const [a, b] = tourner(LACET)([x, y]); return solide(boite(4.5, 4.5, 20, '#6b4622'), { lacet: LACET, x: a, y: b, trait: 1.1 }); }).join('')
  + solide(boite(35, 29, 4, '#c99a5f', 19), { lacet: LACET, trait: 1.2 }) + solide(boite(26, 20, 16, c.base, 23), { lacet: LACET, detail: porte(4, 36, 23) }) + solide(toit(26, 20, 15, c.clair, 39), { lacet: LACET });
const phare3d = (c) => {
  const [x, y] = [13, -7];
  return ombre(37, 18)
    + solide(fut(8, 13, 11.5, 19, c.base), { x, y, trait: 1.2 }) + solide(fut(8, 11.5, 10, 19, '#fff3dc', 19), { x, y, trait: 1.2 }) + solide(fut(8, 10, 8.8, 19, c.base, 38), { x, y, trait: 1.2 })
    + solide(fut(8, 13, 13, 3, c.fonce, 57), { x, y, trait: 1.2 }) + solide(fut(8, 7.5, 7.5, 12, '#ffd45e', 60), { x, y, trait: 1.2 }) + solide(cone(8, 10, 12, c.clair, 72), { x, y, trait: 1.2 })
    + `<g transform="translate(${f1(sol(-13, 9)[0])} ${f1(sol(-13, 9)[1])}) scale(.82)">${cabane3d(c).slice(ombre(25, 13).length)}</g>`;
};
const ponton3d = (x1, y1, x2, y2, c) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const [x, y] = milieu(x1, y1, x2, y2);
  const ici = tourner(a, x, y);
  const pieu = (u, v) => { const [px, py] = ici([u, v]); return solide(boite(5, 5, 13, '#6b4622'), { lacet: a, x: px, y: py, trait: 1.1 }); };
  const planches = [-20, -10, 0, 10, 20].map((u) => { const [p, q] = [ici([u, -6, 8]), ici([u, 6, 8])].map((k) => sol(...k).map(f1).join(' ')); return `<path d="M${p}L${q}" stroke="${NOIR}" stroke-width="1.500" opacity=".7"/>`; }).join('');
  const [loin, pres] = Math.sin(a + Math.PI / 2) > 0 ? [-6, 6] : [6, -6];
  return pieu(-25, loin) + pieu(25, loin) + solide(boite(62, 13, 4, c.base, 4), { lacet: a, x, y }) + planches + pieu(-25, pres) + pieu(25, pres);
};
const dents = (r, z, couleur, x, y) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI * 2 * i) / 6 + 0.26; return [x + r * Math.cos(a), y + r * Math.sin(a)]; })
  .sort((p, q) => p[1] - q[1]).map(([a, b]) => solide(boite(5.5, 5.5, 6, couleur, z), { x: a, y: b, trait: 1.1 })).join('');
const tourSable = (c, r, h, x, y, drapeau = true) => solide(fut(10, r, r * 0.8, h, c.base), { x, y, trait: 1.1 }) + solide(fut(10, r * 0.95, r * 0.95, 5, c.clair, h), { x, y, trait: 1.1 })
  + dents(r * 0.76, h + 5, c.clair, x, y) + (drapeau ? drapeau3d(x, y, h + 4) : '');
const ouverture3d = (x, y, l, h) => { const [a, b] = sol(x, y); return `<path d="M${f1(a - l)} ${f1(b)}v${f1(-h * 0.6)}q${l} ${f1(-h * 0.6)} ${l * 2} 0v${f1(h * 0.6)}z" fill="${NOIR}" opacity=".78"/>`; };
const tour3d = (c) => ombre(25, 13) + tourSable(c, 17, 27, 0, 0) + ouverture3d(-1, 16, 4.5, 13);
const chateau3d = (c) => ombre(39, 19) + tourSable(c, 14, 48, 3, -13) + tourSable(c, 13, 24, -21, 1, false) + tourSable(c, 13, 24, 22, 3, false)
  + solide(boite(34, 10, 19, c.base), { x: 0, y: 6, trait: 1.2 }) + ouverture3d(0, 11.5, 5.5, 16);
const galets3d = (x1, y1, x2, y2, c) => jalons(x1, y1, x2, y2, 5, 0.54).map(([x, y], i) => [x + [1, -2, 1.5, -1, 1][i], y + [1, -1.5, 1.5, -1, 0][i], [7.5, 8.4, 7.8, 8.6, 7.4][i]]).sort((a, b) => a[1] - b[1]).map(([x, y, r]) => {
  const [a, b] = sol(x, y);
  return `<g transform="translate(${f1(a)} ${f1(b)})"><ellipse cx="1.500" cy="2" rx="${r}" ry="${f1(r * 0.82)}" fill="#000" opacity=".3"/><path d="M${-r} -2a${r} ${f1(r * 0.8)} 0 0 1 ${r * 2} 0v3a${r} ${f1(r * 0.72)} 0 0 1 ${-r * 2} 0z" fill="${nuance(c.base, 0.7)}" stroke="${NOIR}" stroke-width="1.400"/>
    <ellipse cy="-3" rx="${f1(r - 0.6)}" ry="${f1(r * 0.74)}" fill="${c.base}"/><ellipse cx="-1.500" cy="-5" rx="${f1(r * 0.5)}" ry="${f1(r * 0.26)}" fill="${c.clair}"/></g>`;
}).join('');

// Bateaux en relief : la coque suit l'arête, sans jamais se présenter de face, où l'on ne verrait plus sa voile.
const coque = (l, w, h, couleur, pont) => {
  const haut = [[-l, -w], [l * 0.45, -w], [l, 0], [l * 0.45, w], [-l, w]].map(([x, y]) => [x, y, h]);
  const bas = haut.map(([x, y]) => [x * 0.78, y * 0.6, 0]);
  return [{ nom: 'dessus', couleur: pont, pts: haut }, ...haut.map((p, i) => { const k = (i + 1) % 5; return { couleur, pts: [bas[i], bas[k], haut[k], p] }; })];
};
const cap = (x1, y1, x2, y2) => { let a = Math.atan2(y2 - y1, x2 - x1); if (a > Math.PI / 2 + 0.01) a -= Math.PI; if (a <= -Math.PI / 2 + 0.01) a += Math.PI; return Math.abs(a) > 1.3 ? -0.35 : Math.max(-0.5, Math.min(0.5, a)); };
const naviguer3d = (dessin) => (x1, y1, x2, y2, c) => {
  const [p, q] = [sol(x1, y1), sol(x2, y2)];
  const [x, y] = sol(...milieu(x1, y1, x2, y2));
  return `${bouees(...p, ...q, c, PENTE)}<g transform="translate(${f1(x)} ${f1(y)})"><ellipse cx="2" cy="3" rx="25" ry="11" fill="#fff" opacity=".35"/>${dessin(c, cap(x1, y1, x2, y2))}</g>`;
};
const mat = (ici, x, z0, z1) => { const [p, q] = [ici([x, 0, z0]), ici([x, 0, z1])].map((k) => sol(...k).map(f1).join(' ')); return `<path d="M${p}L${q}" stroke="${NOIR}" stroke-width="2.600" stroke-linecap="round"/>`; };
const voilier3d = (c, a) => {
  const ici = tourner(a);
  return solide(coque(23, 10, 12, c.base, c.clair), { lacet: a }) + mat(ici, -2, 11, 60) + polygone([[-4, 0, 54], [-19, 1, 16], [-4, 0, 16]].map(ici), c.base) + polygone([[0, 0, 60], [19, 1, 17], [0, 0, 15]].map(ici), c.clair);
};
const chalutier3d = (c, a) => {
  const ici = tourner(a);
  const [x, y] = ici([-8, 0]);
  return solide(coque(25, 11, 14, c.base, c.clair), { lacet: a }) + solide(boite(17, 13, 17, '#fff3dc', 12), { lacet: a, x, y, trait: 1.3, detail: fenetres([18], 8) }) + solide(boite(20, 16, 4, c.base, 29), { lacet: a, x, y, trait: 1.3 }) + mat(ici, 9, 13, 50);
};
const papier3d = (c, a) => {
  const ici = tourner(a);
  return polygone([[-26, 0, 22], [-13, -8, 0], [13, -8, 0], [26, 0, 22]].map(ici), nuance(c.base, 0.75)) + polygone([[-14, 0, 12], [0, 0, 56], [0, 3, 10]].map(ici), c.clair) + polygone([[14, 0, 12], [0, 0, 56], [0, 3, 10]].map(ici), nuance(c.base, 0.92))
    + polygone([[-26, 0, 22], [0, 9, 15], [26, 0, 22], [14, 8, 0], [-14, 8, 0]].map(ici), c.base);
};

export const THEMES = {
  village: {
    nom: 'Village', plat: { colonie: pieceColonie, ville: pieceVille, route: traitRoute, bateau: naviguer(voilier) },
    relief: { colonie: colonie3d, ville: ville3d, route: route3d, bateau: naviguer3d(voilier3d) },
  },
  pecheurs: {
    nom: 'Pêcheurs', plat: { colonie: cabane, ville: phare, route: ponton, bateau: naviguer(chalutier) },
    relief: { colonie: cabane3d, ville: phare3d, route: ponton3d, bateau: naviguer3d(chalutier3d) },
  },
  chateaux: {
    nom: 'Châteaux', plat: { colonie: tour, ville: chateau, route: galets, bateau: naviguer(papier) },
    relief: { colonie: tour3d, ville: chateau3d, route: galets3d, bateau: naviguer3d(papier3d) },
  },
};
export const theme = (nom) => THEMES[nom] || THEMES.village;
export const choix = { theme: 'village' }; // la famille choisie dans le menu, partagée par tous les dessins

