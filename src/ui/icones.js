// Dessins vectoriels du jeu : ressources, cartes, pièces. Tout est tracé ici, aucune image externe.

// fond : la face peinte. tranche : le côté de la pièce, dans l'ombre.
export const COULEURS_RESSOURCES = {
  bois: { fond: '#35784f', clair: '#5b9a6b', tranche: '#1e4a30', nom: 'Bois' },
  terre: { fond: '#bd5630', clair: '#d98358', tranche: '#7a3318', nom: 'Terre' },
  betail: { fond: '#6f9c33', clair: '#b5d77f', tranche: '#46661c', nom: 'Bétail' },
  cereales: { fond: '#d99a1f', clair: '#f0c75a', tranche: '#8f620d', nom: 'Céréales' },
  minerais: { fond: '#66778d', clair: '#9aa9bc', tranche: '#414d5e', nom: 'Minerais' },
  // L'or des Marins n'est pas une ressource : une tuile d'or donne la carte de son choix.
  or: { fond: '#5d4a34', clair: '#ffd257', tranche: '#35291a', nom: 'Or', encre: '#ffd257' },
};

// Teintures mates, accordées au bois. Leurs clartés sont étagées pour que deux joueurs d'une même table
// ne se confondent jamais, y compris pour un œil daltonien. Les clés ne changent pas : les sauvegardes s'en servent.
export const COULEURS_JOUEURS = {
  carmin: { nom: 'Garance', base: '#a52f40', clair: '#cf6a72', fonce: '#5c1420', tranche: '#641826', texte: '#ffffff' },
  bleu: { nom: 'Indigo', base: '#2b5687', clair: '#6f97bf', fonce: '#142c4a', tranche: '#16314f', texte: '#ffffff' },
  blanc: { nom: 'Lin', base: '#f6ecd8', clair: '#fffaf0', fonce: '#6b5a3c', tranche: '#b9a47c', texte: '#3b200c' },
  violet: { nom: 'Bruyère', base: '#b47e9f', clair: '#dbb3c9', fonce: '#633d53', tranche: '#72495f', texte: '#3b200c' },
  noir: { nom: 'Charbon', base: '#352f2c', clair: '#7d736c', fonce: '#120f0d', tranche: '#15110f', texte: '#ffffff' },
  orange: { nom: 'Cuivre', base: '#d17a30', clair: '#eeae74', fonce: '#74400f', tranche: '#83490f', texte: '#3b200c' },
  rose: { nom: 'Églantine', base: '#dc9a9b', clair: '#f5c9c8', fonce: '#7d484b', tranche: '#94595b', texte: '#3b200c' },
  turquoise: { nom: 'Vert-de-gris', base: '#4c9f97', clair: '#93cfc8', fonce: '#215650', tranche: '#28615b', texte: '#3b200c' },
  citron: { nom: 'Genêt', base: '#e3ca58', clair: '#f7e9a4', fonce: '#7f6c1a', tranche: '#97801f', texte: '#3b200c' },
};
// Couleurs trop voisines pour se côtoyer sur le même plateau.
const VOISINES = { carmin: ['rose', 'orange'], rose: ['carmin', 'violet'], violet: ['rose'], bleu: ['turquoise'], turquoise: ['bleu', 'violet'], orange: ['carmin'], blanc: ['citron'], citron: ['blanc'], noir: [] };
// Couleurs des bots : les plus distinctes possible de celle choisie par le joueur. À 5 ou 6 joueurs, les deux
// mauves ne passent plus : on prend les teintes dont les écarts, mesurés, restent les plus grands entre elles toutes.
export function couleursBots(choisie, n = 3) {
  if (n <= 3) return ['bleu', 'blanc', 'violet', 'carmin', 'noir'].filter((c) => c !== choisie && !VOISINES[choisie].includes(c)).slice(0, n);
  const mauve = choisie === 'violet' || choisie === 'rose';
  const liste = mauve ? ['bleu', 'blanc', 'carmin', 'noir', 'citron'] : ['bleu', 'blanc', 'carmin', 'turquoise', 'orange', 'noir'];
  return liste.filter((c) => c !== choisie && !(choisie === 'citron' && c === 'blanc')).slice(0, n);
}

const grain = (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="4.3" ry="7.6" transform="rotate(${a} ${x} ${y})"/>`;

// Tracés dans un carré de 48 × 48, remplis avec la couleur courante.
const TRACES = {
  bois: '<path d="M24 3 34.5 17.5H29.8L38.5 29.5H32.4L42 42H27.2V46.5H20.8V42H6L15.6 29.5H9.5L18.2 17.5H13.5Z"/>',
  cereales: `<path d="M22.6 18h2.8v29h-2.8z"/>${grain(24, 8.5, 0)}${[15, 23.5, 32].map((y) => grain(15.6, y, -34) + grain(32.4, y, 34)).join('')}`,
  betail: '<path d="M14 33h4.6v11H14zM30 33h4.6v11H30z"/><circle cx="17" cy="20" r="8"/><circle cx="26" cy="16.5" r="8.6"/><circle cx="35" cy="20.5" r="8"/><circle cx="37" cy="28" r="6.6"/><circle cx="20" cy="28.5" r="8.4"/><circle cx="30" cy="29" r="8.4"/><path d="M9.5 15.5c4 0 6.6 2.8 6.6 7.2S13 32 9 32s-6.500-3.800-6.500-8.500 3-8 7-8z" stroke="var(--trait,#0000)" stroke-width="2"/>',
  terre: '<rect x="13" y="8" width="22" height="13" rx="2.2"/><rect x="2" y="24" width="21" height="14" rx="2.200"/><rect x="25.500" y="24" width="20.500" height="14" rx="2.200"/>',
  minerais: '<path d="M18 5 30 12 27.500 26 13 28 6 16Z"/><path d="M33 17.500 44 25 42.500 39 30 44 24 31 30.500 28Z"/><path d="M8 31.500 20.500 31 26 42.500 13 45 4 39Z"/>',
  or: '<path d="M16 6h16l4 13H12zM5 24h16l4 13H1zM27 24h16l4 13H23z" transform="translate(0 2)"/>',
  bateau: '<path d="M4 31h40l-7 12H11zM22 4h3.500v25H22zM27.500 6Q43 14 41 28H27.500zM20 10Q8 18 8 28H20z"/>',
  pirate: '<path fill-rule="evenodd" d="M24 4c10 0 17 6.500 17 15.500 0 5.500-2.500 9-6 11.500v6H13v-6c-3.500-2.500-6-6-6-11.500C7 10.500 14 4 24 4Zm-7.500 11.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9Zm15 0a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM24 25l-3 5h6z"/><path d="M14 39h5v6h-5zM21.500 39h5v6h-5zM29 39h5v6h-5z"/>',
  ile: '<path d="M3 38q5-6 10.500 0t10.500 0 10.500 0T45 38v6q-5 5-10.500 0t-10.500 0-10.500 0T3 44z"/><path d="M9 33q3-9 15-9t15 9q-5-1-7.500 1-4-3-7.500 0-4-3-7.500 0-3-2-7.500-1z"/><path d="M22.500 24V9h3v15z"/><path d="M24 11Q15 3 8 11q8-1 12 3Zm0 0q9-8 16 0-8-1-12 3Z"/>',
  chevalier: '<path fill-rule="evenodd" d="M24 3c6 4 12 5.500 18 5.500C42 26 36 39 24 46 12 39 6 26 6 8.500 12 8.500 18 7 24 3Zm-2.500 10v9H14v5h7.500v12h5V27H34v-5h-7.500v-9z"/>',
  point: '<path d="M19 18h10l3.500 26h-17z"/><path d="M17 11h14v5H17z"/><path d="M24 2l7 7H17z"/><path d="M3 8l11 4v2L3 13zM45 8l-11 4v2l11-1z"/><path d="M11 45h26v2.500H11z"/>',
  routes: '<path d="M8 46 18 4h4l-3 42zM40 46 30 4h-4l3 42z"/><path d="M23 6h2v7h-2zM22.700 18h2.600v8h-2.600zM22.400 31h3.200v10h-3.200z"/>',
  innovation: '<path fill-rule="evenodd" d="M24 3c8.500 0 15 6.300 15 14.600 0 5.600-3 9-5.500 12.200-1.300 1.700-2 3.200-2 5.200h-15c0-2-.7-3.500-2-5.200C12 26.600 9 23.200 9 17.600 9 9.300 15.500 3 24 3Zm-1.500 9L17 21h5l-1.500 9L28 20h-5l1.500-8z"/><path d="M17 37h14v3.500H17zM19 42.500h10V46H19z"/>',
  monopole: '<path d="M5 12l10 9 9-15 9 15 10-9-4 24H9z"/><path d="M9 39h30v5H9z"/>',
  carte: '<path fill-rule="evenodd" d="M12 4h24a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm3 6v28h18V10zm9 5 6 9-6 9-6-9z"/>',
  main: '<path d="M8 13 24 8l8 27-16 5zM27 8.500l13 3-6 26-1-.3z"/>',
  route: '<path d="M6 34 36 6l7 7.500L13 42z"/>',
  colonie: '<path d="M24 5 43 22v21H5V22z"/>',
  ville: '<path d="M4 44V24l9-9 9 9V13l11-10 11 10v31z"/>',
  menu: '<path d="M6 10h36v5.500H6zM6 21.500h36V27H6zM6 33h36v5.500H6z"/>',
  cube: '<path fill-rule="evenodd" d="M24 3 43 13v22L24 45 5 35V13Zm0 5.500L12.500 14.500 24 20.500l11.500-6ZM9.500 18.500v14l12 6.300v-14Zm29 0-12 6.300v14l12-6.300z"/>',
  plus: '<path d="M20 7h8v13h13v8H28v13h-8V28H7v-8h13z"/>',
  moins: '<path d="M7 20h34v8H7z"/>',
  viseur: '<path fill-rule="evenodd" d="M21 2h6v6.300A16 16 0 0 1 39.700 21H46v6h-6.300A16 16 0 0 1 27 39.700V46h-6v-6.300A16 16 0 0 1 8.300 27H2v-6h6.300A16 16 0 0 1 21 8.300Zm3 12a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 5.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z"/>',
  note: '<path d="M17 8 42 3v30.500a7.500 6.500 0 1 1-5-6.100V14l-15 3v22.500a7.500 6.500 0 1 1-5-6.100z"/>',
  son: '<path d="M4 17h9L25 6v36L13 31H4zM30 15q6 9 0 18l3.500 2.500q8.500-11.500 0-23zM36 9q10 15 0 30l3.500 2.500q12.500-17.500 0-35z"/>',
  haut: '<path d="M24 4 43 24H32v20H16V24H5Z"/>',
  bas: '<path d="M24 44 43 24H32V4H16v20H5Z"/>',
  des: '<path fill-rule="evenodd" d="M6 19h15a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V23a4 4 0 0 1 4-4Zm2 3.500a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200Zm5.500 5.400a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200Zm5.500 5.400a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200ZM31 6h11a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H31a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Zm1.500 3.300a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Zm8 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Zm-8 7.800a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Zm8 0a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Z"/>',
  fin: '<path d="M4 26 11 18.500 19.500 27 37 8l7.500 7L20 41.500Z"/>',
  passer: '<path d="M6 8 22 24 6 40ZM24 8 40 24 24 40Z"/>',
  croix: '<path d="M11 4 24 17 37 4l7 7-13 13 13 13-7 7-13-13-13 13-7-7 13-13L4 11Z"/>',
  retour: '<path d="M25 9V1L11 13l14 12v-8a10.500 10.500 0 1 1-10.500 11H6.500A18.500 18.500 0 1 0 25 9Z"/>',
  banque: '<path d="M24 3 45 14v5H3v-5ZM8 22h6v14H8zM21 22h6v14h-6zM34 22h6v14h-6zM4 39h40v6H4z"/>',
  bot: '<path fill-rule="evenodd" d="M21.500 9.500V6a4 4 0 1 1 5 0v3.500H37a6 6 0 0 1 6 6V36a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6V15.500a6 6 0 0 1 6-6ZM16.500 18a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm15 0a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM16 32.500V36h16v-3.500ZM0 21h3v10H0ZM45 21h3v10h-3z"/>',
  profil: '<circle cx="24" cy="14.500" r="10.500"/><path d="M4 45c0-13 8-17.500 20-17.500S44 32 44 45Z"/>',
  engrenage: '<path fill-rule="evenodd" d="M20 2h8l1.300 6.200 4.300 1.800 5.300-3.500 5.600 5.600-3.500 5.300 1.800 4.300L46 23v0l0 5-6.200 1.300-1.800 4.300 3.500 5.300-5.600 5.600-5.300-3.500-4.300 1.800L28 46h-8l-1.300-6.200-4.300-1.800-5.300 3.500-5.600-5.600 3.500-5.300-1.800-4.300L2 28v-8l6.200-1.300 1.800-4.300-3.500-5.300 5.600-5.600 5.300 3.500 4.300-1.800Zm4 13.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z"/>',
  lecture: '<path d="M13 5.500Q13 2.500 16 4L41 21.500Q44 24 41 26.500L16 44Q13 45.500 13 42.500Z"/>',
  joueurs: '<circle cx="17" cy="15" r="8.500"/><path d="M2 43c0-12 6-16.500 15-16.500S32 31 32 43Z"/><circle cx="35" cy="17.500" r="6.500"/><path d="M35.500 43H46.500c0-10-4-15-11-15-1.500 0-3 .3-4 1 3 3.500 4 8 4 14Z"/>',
  echange: '<path d="M4 17h27V9l13 11.500L31 32v-8H4zM44 40H20v5L9 37l11-8v5h24z" transform="translate(0 -3)"/>',
};

// Les points d'un dé, sur une grille de 3 × 3.
export const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

export const icone = (nom, classe = '') =>
  `<svg class="ico ${classe}" viewBox="0 0 48 48" aria-hidden="true">${TRACES[nom]}</svg>`;
export const traceIcone = (nom) => TRACES[nom];

// Pastille ressource : symbole crème sur la couleur du terrain.
export const jetonRessource = (r, n = null, classe = '') =>
  `<span class="puce ${classe}" style="--f:${COULEURS_RESSOURCES[r].fond};--ft:${COULEURS_RESSOURCES[r].tranche}${COULEURS_RESSOURCES[r].encre ? `;color:${COULEURS_RESSOURCES[r].encre}` : ''}" title="${COULEURS_RESSOURCES[r].nom}">${icone(r)}${n === null ? '' : `<b>${n}</b>`}<span class="sr">${COULEURS_RESSOURCES[r].nom}</span></span>`;

// ---------------------------------------------------------------- pièces (centrées en 0,0)

export function pieceColonie(c) {
  return `<ellipse cx="2" cy="15" rx="19" ry="6" fill="#0004"/>
    <path d="M-15 14V-3L0-17 15-3V14Z" fill="${c.base}" stroke="#1d1712" stroke-width="3.200" stroke-linejoin="round"/>
    <path d="M0-17 15-3V14H0Z" fill="${c.fonce}" opacity=".38"/>
    <path d="M-15-3 0-17 15-3 11 .5 0-10-11 .5Z" fill="${c.clair}"/>
    <path d="M-4 14V5H4V14Z" fill="#1d1712" opacity=".75"/>`;
}
export function pieceVille(c) {
  return `<ellipse cx="2" cy="19" rx="27" ry="7" fill="#0004"/>
    <path d="M-24 18V-3l11-10L-2-3V-17L10-29 22-17V18Z" fill="${c.base}" stroke="#1d1712" stroke-width="3.400" stroke-linejoin="round"/>
    <path d="M10-29 22-17V18H10Z" fill="${c.fonce}" opacity=".38"/>
    <path d="M-24-3-13-13-2-3-5 .5-13-7-21 .5ZM-2-17 10-29 22-17 18.500-13.500 10-22 1.500-13.500Z" fill="${c.clair}"/>
    <path d="M6-9h8v8H6zM6 5h8v13H6zM-17 5h8v7h-8z" fill="#1d1712" opacity=".72"/>`;
}
// Rôdeur encapuchonné, avec sa lanterne.
export const pieceVoleur = `<ellipse cx="1" cy="27" rx="21" ry="6.500" fill="#0006"/>
  <path d="M0-30C10-30 13-20 11-12 19-5 21 12 21 26H-21C-21 12-19-5-11-12-13-20-10-30 0-30Z" fill="#2c2733" stroke="#f3e7cb" stroke-width="2.600" stroke-linejoin="round"/>
  <path d="M0-24C6-24 8-18 7-12 5-8-5-8-7-12-8-18-6-24 0-24Z" fill="#0e0b12"/>
  <circle cx="-2.900" cy="-15.500" r="1.700" fill="#ffd45e"/><circle cx="2.900" cy="-15.500" r="1.700" fill="#ffd45e"/>
  <path d="M-4-6C-8 4-9 16-8 26M5-6C8 4 9 16 8 26" stroke="#4d4559" stroke-width="2.200" fill="none"/>
  <path d="M12 6v5" stroke="#f3e7cb" stroke-width="2"/><rect x="7.500" y="11" width="9" height="11" rx="2" fill="#ffc83d" stroke="#5b3b00" stroke-width="1.600"/>`;

// Navire noir : même contour clair que le voleur, pour se lire sur l'eau.
export const piecePirate = `<ellipse cx="1" cy="26" rx="28" ry="6.500" fill="#fff" opacity=".4"/>
  <path d="M-27 7Q-23 25-14 26H15Q25 23 29 2L19 8Z" fill="#2c2733" stroke="#f3e7cb" stroke-width="2.600" stroke-linejoin="round"/><path d="M-22 13Q0 17 24 10" stroke="#5c5369" stroke-width="2.400" fill="none"/>
  <path d="M-1 8V-31" stroke="#f3e7cb" stroke-width="5.500" stroke-linecap="round"/><path d="M-1 8V-31" stroke="#2c2733" stroke-width="3"/>
  <path d="M-19-25Q0-19 17-25Q23-9 17 4Q0-2-19 4Q-13-10-19-25Z" fill="#2c2733" stroke="#f3e7cb" stroke-width="2.600" stroke-linejoin="round"/>
  <path d="M-1-20a8 7.500 0 0 1 5 13.200v3H-7v-3A8 7.500 0 0 1-1-20Z" fill="#f3e7cb"/><circle cx="-4.300" cy="-12.500" r="2.100" fill="#2c2733"/><circle cx="2.300" cy="-12.500" r="2.100" fill="#2c2733"/>
  <path d="M0-31L13-35.500L0-39Z" fill="#a8262c" stroke="#f3e7cb" stroke-width="1.500" stroke-linejoin="round"/>`;

export function traitRoute(x1, y1, x2, y2, c, demi = 31) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy);
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const [ux, uy] = [(dx / l) * demi, (dy / l) * demi];
  const seg = `x1="${(mx - ux).toFixed(1)}" y1="${(my - uy).toFixed(1)}" x2="${(mx + ux).toFixed(1)}" y2="${(my + uy).toFixed(1)}"`;
  return `<line ${seg} stroke="#1d1712" stroke-width="15" stroke-linecap="round"/>
    <line ${seg} stroke="${c.base}" stroke-width="10" stroke-linecap="round"/>
    <line ${seg} stroke="${c.clair}" stroke-width="2.600" stroke-linecap="round" transform="translate(-1.500 -2)" opacity=".9"/>`;
}
