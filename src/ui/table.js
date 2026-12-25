// Table en bois : une texture calme, sans raccord visible, dessinée une fois au démarrage.
// Pendant la partie, elle fait partie du plateau : elle glisse, zoome et s'incline avec lui.
import { aleaGraine } from '../moteur/alea.js';

const COTE = 1200;
const PLANCHES = 5;

export function peindreTable() {
  const toile = document.createElement('canvas');
  toile.width = COTE;
  toile.height = COTE;
  const c = toile.getContext('2d');
  const al = aleaGraine(20);
  const entre = (a, b) => a + al.reel() * (b - a);
  const large = COTE / PLANCHES;
  for (let i = 0; i < PLANCHES; i++) {
    const x0 = i * large;
    c.save();
    c.beginPath();
    c.rect(x0, 0, large, COTE);
    c.clip();
    c.fillStyle = `hsl(${entre(23, 26)} ${entre(44, 48)}% ${entre(29, 32)}%)`;
    c.fillRect(x0, 0, large, COTE);
    const phase = entre(0, 6);
    for (let v = 0; v < 26; v++) { // veines : leur ondulation se referme sur la hauteur de la texture
      const xv = x0 + (v / 26) * large + entre(-3, 3);
      c.beginPath();
      for (let y = 0; y <= COTE; y += 20) {
        const t = (y / COTE) * Math.PI * 2;
        const x = xv + Math.sin(t + phase + v * 0.08) * 7 + Math.sin(t * 3 + v) * 1.6;
        if (y === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.strokeStyle = al.entier(3) ? `rgba(45,20,6,${entre(0.05, 0.15)})` : `rgba(255,205,150,${entre(0.03, 0.08)})`;
      c.lineWidth = entre(1, 3);
      c.stroke();
    }
    c.fillStyle = 'rgba(20,8,2,.4)';
    c.fillRect(x0 + large - 2.5, 0, 2.5, COTE);
    c.restore();
  }
  document.documentElement.style.setProperty('--bois', `url(${toile.toDataURL('image/jpeg', 0.86)})`);
}

// Assez grande pour déborder de l'écran, même dézoomée et déplacée au maximum. Sur un écran très fin,
// elle est dessinée deux fois plus petite puis agrandie : le bois n'a pas besoin de plus de détails.
export function dimensionTable() {
  const k = window.devicePixelRatio >= 2 ? 2 : 1;
  const cote = Math.round((Math.max(window.innerWidth, window.innerHeight) * 2.8) / k);
  return `--cote:${cote}px;--k:${k};--veine:${(window.innerWidth < 1000 ? 800 : COTE) / k}px`;
}
