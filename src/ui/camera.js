// Zoom, déplacement et visée automatique du plateau, à la souris comme au doigt (pincement).
// Tout passe par une transformation CSS : les clics continuent de tomber juste, quelle que soit la vue.
const MIN = 0.8;
const MAX = 3;
const REPOS = 140; // ms d'immobilité avant de redessiner net
const borner = (x, a, b) => Math.min(b, Math.max(a, x));

// `plan` est l'élément transformé, `vb` le cadre du dessin qu'il contient.
export function creerCamera(boite, plan, vb, inclinaison) {
  const angle = (inclinaison * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // Recul de l'œil, proportionnel à l'écran : la fuite est la même sur téléphone et sur ordinateur.
  let distance = 1500;
  const mesurerRecul = () => { distance = Math.round(1.7 * Math.min(boite.clientWidth, boite.clientHeight * 1.15)) || 1500; };
  mesurerRecul();
  // Perspective : ce qui est plus loin (ry négatif) rapetisse. Sans inclinaison, tout vaut 1.
  const recul = (ry) => (distance - ry * sin) / distance;
  // Point du plan (pixels sans zoom depuis le centre) vers l'écran, et l'inverse.
  const projeter = (rx, ry, n) => [(rx * n.z + n.x) / recul(ry), (ry * cos * n.z + n.y) / recul(ry)];
  const sousEcran = (px, py, n) => {
    const ry = (distance * (py - n.y)) / (distance * n.z * cos + py * sin);
    return [(px * recul(ry) - n.x) / n.z, ry];
  };
  // Réglage qui amène un point du plan à un endroit précis de l'écran.
  const caler = (rx, ry, z, px, py) => ({ z, x: px * recul(ry) - rx * z, y: py * recul(ry) - ry * cos * z });

  let c = { z: 1, x: 0, y: 0 };
  let choisie = c; // position voulue par le joueur, retrouvée après une visée automatique
  let retour = null;

  // Pendant un mouvement, le navigateur étire l'image déjà dessinée : c'est fluide, mais flou une fois zoomé.
  // Au repos, le plan prend donc sa vraie taille (× `net`) et la transformation compense : même vue, traits nets.
  const NET_MAX = window.devicePixelRatio >= 2 ? 2 : MAX;
  let net = 1;
  let repos = null;
  const transformer = () => {
    const k = (c.z / net).toFixed(4);
    plan.style.transform = `${inclinaison ? `perspective(${distance}px) ` : ''}translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) ${inclinaison
      ? `scale3d(${k}, ${k}, ${(1 / net).toFixed(4)}) rotateX(${inclinaison}deg)` : `scale(${k})`}`;
  };
  const affiner = () => {
    if (doigts.size > 0) { repos = setTimeout(affiner, REPOS); return; }
    const voulu = Number(borner(c.z, 1, NET_MAX).toFixed(3));
    if (voulu === net) return;
    net = voulu;
    plan.style.transition = 'none';
    plan.querySelector('.table').style.setProperty('--net', net);
    plan.style.width = plan.style.height = `${net * 100}%`;
    plan.style.left = plan.style.top = `${(1 - net) * 50}%`;
    transformer();
  };
  const appliquer = (ms = 0) => {
    plan.dataset.zoom = c.z.toFixed(3);
    plan.style.transition = ms ? `transform ${ms}ms cubic-bezier(.45, 0, .2, 1)` : 'none';
    transformer();
    clearTimeout(repos);
    repos = setTimeout(affiner, ms + REPOS);
  };
  const cadrer = (n) => {
    const [mx, my] = [(boite.clientWidth / 2) * n.z * 0.9, (boite.clientHeight / 2) * n.z * 0.9];
    return { z: n.z, x: borner(n.x, -mx, mx), y: borner(n.y, -my, my) };
  };
  const parJoueur = (n, ms) => { clearTimeout(retour); c = cadrer(n); choisie = c; appliquer(ms); };
  const echelle = () => Math.min(boite.clientWidth / vb.width, boite.clientHeight / vb.height);
  // Distance au centre du dessin, en pixels d'écran sans zoom.
  const relatif = (x, y) => [(x - vb.x - vb.width / 2) * echelle(), (y - vb.y - vb.height / 2) * echelle()];

  // Zoom autour d'un point donné en pixels depuis le centre de la zone.
  function zoomer(facteur, px = 0, py = 0, ms = 0) {
    const z = borner(c.z * facteur, MIN, MAX);
    if (z <= 1.02 && facteur < 1 && z >= 0.98) { parJoueur({ z: 1, x: 0, y: 0 }, ms); return; }
    parJoueur(caler(...sousEcran(px, py, c), z, px, py), ms);
  }
  const depuisCentre = (x, y) => {
    const r = boite.getBoundingClientRect();
    return [x - r.left - r.width / 2, y - r.top - r.height / 2];
  };
  const surMolette = (ev) => { ev.preventDefault(); zoomer(Math.exp(-borner(ev.deltaY, -120, 120) * 0.0022), ...depuisCentre(ev.clientX, ev.clientY)); };

  // Un doigt (ou la souris) déplace la vue si l'on a zoomé ; deux doigts zooment. Un simple appui reste un clic.
  const doigts = new Map();
  let prise = null;
  let pince = null;
  let aBouge = false;
  const mesurer = () => {
    const [a, b] = [...doigts.values()];
    return { ecart: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const surAppui = (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (doigts.size === 0) aBouge = false;
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (doigts.size === 2) { pince = mesurer(); prise = null; aBouge = true; } else if (doigts.size === 1 && c.z > 1.01) prise = { x: ev.clientX, y: ev.clientY, c };
  };
  const surDeplacement = (ev) => {
    if (!doigts.has(ev.pointerId)) return;
    doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pince && doigts.size >= 2) {
      const n = mesurer();
      zoomer(n.ecart / Math.max(20, pince.ecart), ...depuisCentre(n.x, n.y));
      parJoueur({ z: c.z, x: c.x + n.x - pince.x, y: c.y + n.y - pince.y });
      pince = n;
      return;
    }
    if (!prise) return;
    const [dx, dy] = [ev.clientX - prise.x, ev.clientY - prise.y];
    if (!aBouge && Math.hypot(dx, dy) < 8) return;
    aBouge = true;
    boite.classList.add('glisse');
    parJoueur({ z: prise.c.z, x: prise.c.x + dx, y: prise.c.y + dy });
  };
  const surRelache = (ev) => {
    if (!doigts.delete(ev.pointerId)) return;
    pince = null;
    prise = null;
    if (doigts.size > 0) return;
    boite.classList.remove('glisse');
    if (!aBouge) return;
    const avaler = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', avaler, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', avaler, { capture: true }), 80);
  };
  const refuser = (ev) => ev.preventDefault(); // le zoom de page de Safari ne doit pas s'en mêler
  const ecoutes = [[boite, 'wheel', surMolette], [boite, 'pointerdown', surAppui], [window, 'pointermove', surDeplacement],
    [window, 'pointerup', surRelache], [window, 'pointercancel', surRelache], [boite, 'gesturestart', refuser], [boite, 'gesturechange', refuser]];
  for (const [el, type, f] of ecoutes) el.addEventListener(type, f, { passive: false });
  appliquer();

  return {
    zoomer: (f) => zoomer(f, 0, 0, 220),
    recentrer: (ms = 350) => parJoueur({ z: 1, x: 0, y: 0 }, ms),
    // Amène un point du plateau (coordonnées du dessin) au centre de l'écran.
    viser(x, y, ms) {
      clearTimeout(retour);
      const z = Math.max(1.75, choisie.z);
      const [rx, ry] = relatif(x, y);
      c = cadrer(caler(rx, ry, z, 0, 0));
      appliquer(ms);
    },
    // Rapproche un point sans le déplacer à l'écran : ce qui est sous le curseur y reste.
    // Seule exception : un point trop près du bord est ramené dans la zone visible.
    approcher(x, y, ms, zoom, marge) {
      clearTimeout(retour);
      const z = Math.max(zoom, c.z);
      const [rx, ry] = relatif(x, y);
      const [px, py] = projeter(rx, ry, c);
      const garder = (p, taille) => borner(p, marge - taille / 2, taille / 2 - marge);
      c = caler(rx, ry, z, garder(px, boite.clientWidth), garder(py, boite.clientHeight));
      appliquer(ms);
    },
    revenir(delai, ms) {
      clearTimeout(retour);
      retour = setTimeout(() => { c = choisie; appliquer(ms); }, delai);
    },
    etat: () => ({ ...c }),
    redimensionner() { mesurerRecul(); appliquer(); },
    fermer() {
      clearTimeout(retour);
      clearTimeout(repos);
      for (const [el, type, f] of ecoutes) el.removeEventListener(type, f);
    },
  };
}
