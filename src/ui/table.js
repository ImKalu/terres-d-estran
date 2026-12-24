// Table en bois : planches dessinées une fois au démarrage, puis utilisées comme fond.
import { aleaGraine } from '../moteur/alea.js';

export function peindreTable() {
  const L = 1800;
  const H = 1200;
  const toile = document.createElement('canvas');
  toile.width = L;
  toile.height = H;
  const c = toile.getContext('2d');
  const al = aleaGraine(20);
  const entre = (a, b) => a + al.reel() * (b - a);
  const planche = H / 8;
  for (let i = 0; i < 8; i++) {
    const y0 = i * planche;
    const joints = [0, entre(500, 1300), L];
    for (let k = 0; k < 2; k++) {
      const [x0, x1] = [joints[k], joints[k + 1]];
      const clarte = entre(27, 34);
      c.save();
      c.beginPath();
      c.rect(x0, y0, x1 - x0, planche);
      c.clip();
      c.fillStyle = `hsl(${entre(23, 28)} ${entre(42, 50)}% ${clarte}%)`;
      c.fillRect(x0, y0, x1 - x0, planche);
      const phase = entre(0, 10);
      const noeud = al.entier(3) === 0 ? { x: entre(x0 + 150, x1 - 150), y: y0 + planche * entre(0.3, 0.7) } : null;
      for (let v = 0; v < 46; v++) {
        const yv = y0 + (v / 46) * planche + entre(-2, 2);
        c.beginPath();
        for (let x = x0; x <= x1; x += 18) {
          let y = yv + Math.sin(x / 210 + phase + v * 0.05) * 4 + Math.sin(x / 67 + v) * 0.9;
          if (noeud) {
            const d = Math.hypot((x - noeud.x) / 3.2, yv - noeud.y);
            y += Math.sign(yv - noeud.y || 1) * 17 * Math.exp(-(d * d) / 900);
          }
          if (x === x0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.strokeStyle = al.entier(3) ? `rgba(40,18,6,${entre(0.06, 0.24)})` : `rgba(255,205,150,${entre(0.04, 0.12)})`;
        c.lineWidth = entre(0.7, 2.6);
        c.stroke();
      }
      if (noeud) {
        for (const [r, a] of [[15, 0.28], [10, 0.35], [5, 0.5]]) {
          c.beginPath();
          c.ellipse(noeud.x, noeud.y, r * 1.6, r, 0, 0, 7);
          c.fillStyle = `rgba(38,16,5,${a})`;
          c.fill();
        }
      }
      c.fillStyle = 'rgba(255,220,170,.10)';
      c.fillRect(x0, y0 + 1, x1 - x0, 2);
      c.fillStyle = 'rgba(15,6,1,.62)';
      c.fillRect(x0, y0 + planche - 3, x1 - x0, 3);
      c.fillRect(x1 - 3, y0, 3, planche);
      c.restore();
    }
  }
  document.documentElement.style.setProperty('--bois', `url(${toile.toDataURL('image/jpeg', 0.85)})`);
}
