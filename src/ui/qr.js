// QR code d'un lien, dessiné sans dépendance. Une seule taille : version 5, correction L, jusqu'à 106 caractères.
const N = 37;
const DONNEES = 108;
const SECOURS = 26;

const [EXP, LOG] = (() => {
  const [e, l] = [[], []];
  for (let i = 0, x = 1; i < 255; i++) { e[i] = x; l[x] = i; x <<= 1; if (x & 256) x ^= 285; }
  return [e, l];
})();
const fois = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function secours(donnees) { // Reed-Solomon
  let g = [1];
  for (let i = 0; i < SECOURS; i++) g = [...g, 0].map((x, k) => x ^ (k ? fois(g[k - 1], EXP[i]) : 0));
  const reste = [...donnees, ...Array(SECOURS).fill(0)];
  for (let i = 0; i < donnees.length; i++) { const f = reste[i]; for (let k = 0; k < g.length; k++) reste[i + k] ^= fois(g[k], f); }
  return reste.slice(donnees.length);
}

export function dessinQR(texte) {
  const octets = [...new TextEncoder().encode(texte)];
  if (octets.length > DONNEES - 2) return '';
  let bits = `0100${octets.length.toString(2).padStart(8, '0')}${octets.map((o) => o.toString(2).padStart(8, '0')).join('')}0000`;
  const mots = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; mots.length < DONNEES; i++) mots.push(i % 2 ? 17 : 236);
  bits = [...mots, ...secours(mots)].map((m) => m.toString(2).padStart(8, '0')).join('');

  const g = Array.from({ length: N }, () => Array(N).fill(null));
  const poser = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = v; };
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); poser(cx + dx, cy + dy, d !== 2 && d !== 4); }
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) g[30 + dy][30 + dx] = Math.max(Math.abs(dx), Math.abs(dy)) !== 1;
  for (let i = 8; i < N - 8; i++) { g[6][i] = i % 2 === 0; g[i][6] = i % 2 === 0; }
  // Format : correction L, masque 0 (une case sur deux inversée)
  const format = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const v = Boolean((format >> i) & 1);
    poser(8, i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, v);
    poser(i < 8 ? N - 1 - i : i === 8 ? 7 : 14 - i, 8, v);
  }
  g[N - 8][8] = true;
  let k = 0;
  let monte = true;
  for (let x = N - 1; x > 0; x -= 2) {
    if (x === 6) x -= 1;
    for (let i = 0; i < N; i++) {
      const y = monte ? N - 1 - i : i;
      for (const c of [x, x - 1]) if (g[y][c] === null) g[y][c] = (bits[k++] === '1') !== ((y + c) % 2 === 0);
    }
    monte = !monte;
  }
  const d = g.map((l, y) => l.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return `<svg class="qr" viewBox="-3 -3 ${N + 6} ${N + 6}" role="img" aria-label="QR code du lien"><rect x="-3" y="-3" width="${N + 6}" height="${N + 6}" rx="2" fill="#fffaf0"/><path d="${d}" fill="#2c1509" shape-rendering="crispEdges"/></svg>`;
}
