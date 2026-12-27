// Fige un dessin SVG en image. Un téléphone redessine un SVG à chaque cran de zoom ; une image, elle,
// est agrandie par la puce graphique. Le décor, de loin le plus lourd, n'est donc dessiné qu'une fois.
// Il finit dans une balise img et non dans un canvas : iOS vide les canvas d'une page mise en arrière-plan,
// alors qu'il sait toujours réafficher une image.
const PIXELS_MAX = 15e6; // au-delà, Safari refuse la toile
const COTE_MAX = 4096;

const charger = async (fichier) => {
  const image = new Image();
  image.src = URL.createObjectURL(fichier);
  try { await image.decode(); return image; } catch (e) { URL.revokeObjectURL(image.src); throw e; }
};

// bords : zone du dessin à capturer [x, y, largeur, hauteur]. echelle : pixels d'écran par unité, sans zoom.
// Renvoie l'image, prête à afficher, ou null si le navigateur n'y arrive pas : le dessin d'origine reste alors affiché.
export async function photographier(svg, bords, echelle) {
  const finesse = Math.min(window.devicePixelRatio || 1, 3);
  const k = Math.min(echelle * finesse * 2, COTE_MAX / Math.max(bords[2], bords[3]), Math.sqrt(PIXELS_MAX / (bords[2] * bords[3])));
  const [l, h] = [Math.round(bords[2] * k), Math.round(bords[3] * k)];
  svg.setAttribute('viewBox', bords.join(' '));
  svg.setAttribute('width', l);
  svg.setAttribute('height', h);
  svg.removeAttribute('class');
  // Une image ne voit pas la feuille de style de la page : on y recopie la police des numéros.
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `.numero{font-family:${getComputedStyle(document.documentElement).getPropertyValue('--chiffres')};font-weight:800;stroke-width:.9;letter-spacing:-.5px}`;
  svg.prepend(style);
  try {
    const dessin = await charger(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    const toile = document.createElement('canvas');
    toile.width = l;
    toile.height = h;
    toile.getContext('2d').drawImage(dessin, 0, 0, l, h);
    URL.revokeObjectURL(dessin.src);
    const fichier = await new Promise((r) => { toile.toBlob(r); });
    toile.width = 0; // rend la mémoire tout de suite
    return fichier && await charger(fichier);
  } catch {
    return null;
  }
}
