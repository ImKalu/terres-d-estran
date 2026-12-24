// Hasard. Le jeu utilise le générateur cryptographique du navigateur, sans aucun équilibrage.
// La version à graine ne sert qu'aux tests, pour pouvoir rejouer exactement une partie.

function depuisUint32(tirer) {
  const entier = (n) => {
    // Rejet des valeurs de queue : chaque résultat a exactement la même probabilité.
    const limite = Math.floor(2 ** 32 / n) * n;
    let x;
    do { x = tirer(); } while (x >= limite);
    return x % n;
  };
  return {
    entier,
    reel: () => tirer() / 2 ** 32,
    choisir: (liste) => liste[entier(liste.length)],
    melanger: (liste) => {
      const l = [...liste];
      for (let i = l.length - 1; i > 0; i--) {
        const k = entier(i + 1);
        [l[i], l[k]] = [l[k], l[i]];
      }
      return l;
    },
  };
}

export function aleaCrypto() {
  const tampon = new Uint32Array(1);
  return depuisUint32(() => globalThis.crypto.getRandomValues(tampon)[0]);
}

export function aleaGraine(graine) {
  let a = graine >>> 0;
  return depuisUint32(() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  });
}
