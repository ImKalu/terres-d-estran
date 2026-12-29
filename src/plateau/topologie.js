// Géométrie du plateau : à partir d'une simple liste de cases hexagonales,
// on déduit tous les sommets, toutes les arêtes et leurs voisinages.
// Hexagones « pointe en haut », rayon 1, coordonnées axiales (q, r).

const RACINE3 = Math.sqrt(3);
const cle = (x, y) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

export function creerTopologie(cases) {
  const hexes = [];
  const sommets = [];
  const aretes = [];
  const sommetParCle = new Map();
  const areteParCle = new Map();

  // ile : 0 pour l'île principale, 1, 2… pour les petites îles, -1 pour la mer.
  cases.forEach(({ q, r, ile = 0 }, id) => {
    const x = RACINE3 * (q + r / 2);
    const y = 1.5 * r;
    const hex = { id, q, r, ile, x, y, sommets: [], aretes: [], voisins: [] };
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 90);
      const sx = x + Math.cos(angle);
      const sy = y + Math.sin(angle);
      const k = cle(sx, sy);
      if (!sommetParCle.has(k)) {
        sommetParCle.set(k, sommets.length);
        sommets.push({ id: sommets.length, x: sx, y: sy, hexes: [], aretes: [], voisins: [] });
      }
      const s = sommetParCle.get(k);
      hex.sommets.push(s);
      sommets[s].hexes.push(id);
    }
    for (let i = 0; i < 6; i++) {
      const a = hex.sommets[i];
      const b = hex.sommets[(i + 1) % 6];
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!areteParCle.has(k)) {
        const id2 = aretes.length;
        areteParCle.set(k, id2);
        aretes.push({
          id: id2, a, b, hexes: [],
          x: (sommets[a].x + sommets[b].x) / 2,
          y: (sommets[a].y + sommets[b].y) / 2,
        });
        sommets[a].aretes.push(id2);
        sommets[b].aretes.push(id2);
        sommets[a].voisins.push(b);
        sommets[b].voisins.push(a);
      }
      const ar = areteParCle.get(k);
      hex.aretes.push(ar);
      aretes[ar].hexes.push(id);
    }
    hexes.push(hex);
  });

  // Le centre de l'île devient l'origine, quelles que soient les rangées.
  const milieu = (axe) => (Math.min(...sommets.map((s) => s[axe])) + Math.max(...sommets.map((s) => s[axe]))) / 2;
  const [mx, my] = [milieu('x'), milieu('y')];
  if (Math.hypot(mx, my) > 1e-9) for (const p of [...hexes, ...sommets, ...aretes]) { p.x -= mx; p.y -= my; }

  for (const ar of aretes) {
    if (ar.hexes.length === 2) {
      const [h1, h2] = ar.hexes;
      hexes[h1].voisins.push(h2);
      hexes[h2].voisins.push(h1);
    }
  }
  return { hexes, sommets, aretes };
}

export const autreBout = (arete, sommet) => (arete.a === sommet ? arete.b : arete.a);

// Côte : arêtes qui touchent exactement une case de terre, rangées en boucles
// (une boucle par île), dans l'ordre où on les rencontre en longeant le rivage.
export function boucleCotes(topo, estTerre) {
  const cotieres = new Set(
    topo.aretes.filter((a) => a.hexes.filter(estTerre).length === 1).map((a) => a.id),
  );
  const boucles = [];
  const vues = new Set();
  for (const depart of cotieres) {
    if (vues.has(depart)) continue;
    const boucle = [];
    let arete = depart;
    let sommet = topo.aretes[depart].b;
    while (arete !== undefined && !vues.has(arete)) {
      vues.add(arete);
      boucle.push(arete);
      const suivante = topo.sommets[sommet].aretes.find((x) => cotieres.has(x) && !vues.has(x));
      if (suivante !== undefined) sommet = autreBout(topo.aretes[suivante], sommet);
      arete = suivante;
    }
    boucles.push(boucle);
  }
  return boucles;
}
