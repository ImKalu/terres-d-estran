// Textes de l'interface et phrases du journal.
import { RESSOURCES } from '../moteur/constantes.js';
import { jetonRessource, COULEURS_JOUEURS, COULEURS_RESSOURCES, icone } from './icones.js';

export const echapper = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const CARTES = {
  chevalier: { nom: 'Chevalier', texte: 'Déplace le voleur, puis vole 1 carte à un joueur voisin de la tuile. Personne ne défausse.', marins: 'Déplace le voleur ou le pirate, puis vole 1 carte à un voisin : une colonie pour l’un, un bateau pour l’autre.' },
  routes: { nom: 'Construction de routes', court: 'Routes', texte: 'Pose 2 routes gratuitement.', marins: 'Pose gratuitement 2 routes, 2 bateaux, ou un de chaque.' },
  innovation: { nom: 'Innovation', texte: 'Prends 2 ressources de ton choix dans la banque.' },
  monopole: { nom: 'Monopole', texte: 'Nomme une ressource : tous tes adversaires te donnent toutes les leurs.' },
  point: { nom: 'Point de victoire', court: 'Point', texte: 'Compte tout de suite pour 1 point et reste secrète. Rien à jouer.' },
};
export const OBJETS = {
  route: { nom: 'Route', type: 'construireRoute' },
  bateau: { nom: 'Bateau', type: 'construireBateau' },
  colonie: { nom: 'Colonie', type: 'construireColonie' },
  ville: { nom: 'Ville', type: 'construireVille' },
  developpement: { nom: 'Carte dév.', type: 'acheterDev' },
};

// L'or n'apparaît que dans ce que le voleur bloque : on ne sait pas quelle carte aurait été choisie.
export const lot = (l) => [...RESSOURCES, 'or'].filter((r) => l?.[r] > 0).map((r) => jetonRessource(r, l[r])).join('');
export const nomRessource = (r) => COULEURS_RESSOURCES[r].nom;

export function nomJoueur(e, j, moi, toi = 'Toi') {
  const c = COULEURS_JOUEURS[e.joueurs[j].couleur];
  return `<b class="qui"><i style="--c:${c.base}"></i>${j === moi ? toi : echapper(e.joueurs[j].nom)}</b>`;
}

// Une phrase par événement. null = événement non affiché.
export function phrase(e, ev, moi) {
  const q = (j, toi) => nomJoueur(e, j, moi, toi);
  // Sujet et verbe accordés : « Maëlle fonde », « Tu fondes ».
  const s = (il, tu = `${il}s`) => `${q(ev.j, 'Tu')} ${ev.j === moi ? tu : il}`;
  switch (ev.t) {
    case 'debut': return `${s('commence')} (tirage au sort).`;
    case 'des': return `${q(ev.j)} <span class="de-mini">${ev.des[0]}</span><span class="de-mini">${ev.des[1]}</span> = <b>${ev.total}</b>`;
    case 'depart': return `${s('reçoit', 'reçois')} ${lot(ev.gains[ev.j]) || 'aucune ressource'}`;
    case 'production': {
      const l = Object.entries(ev.gains).map(([j, g]) => `<span class="gain">${q(Number(j))} ${lot(g)}</span>`);
      const m = ev.manque.length ? `<span class="note">Banque insuffisante : ${ev.manque.map((r) => jetonRessource(r)).join('')}</span>` : '';
      const perdu = Object.entries(ev.bloque || {}).map(([j, g]) => `<span class="gain">${q(Number(j))} ${lot(g)}</span>`).join('');
      const b = perdu ? `<span class="bloques">Bloqué par le voleur : ${perdu}</span>` : '';
      return (l.join('') || '<span class="note">Aucune production.</span>') + b + m;
    }
    case 'defausse': return `${s('défausse')} ${lot(ev.cartes)}`;
    case 'voleur': return `${s('déplace')} le voleur.`;
    case 'pirate': return `${s('déplace')} le pirate.`;
    case 'vol': return `${s('vole')} ${ev.prive ? jetonRessource(ev.prive.ressource) : '1 carte'} à ${q(ev.cible, 'toi')}.`;
    case 'route': return `${s('pose')} une route${ev.gratuit && ev.tour > 0 ? ' gratuite' : ''}.`;
    case 'bateau': return `${s('lance')} un bateau${ev.gratuit && ev.tour > 0 ? ' gratuit' : ''}.`;
    case 'deplaceBateau': return `${s('déplace')} un bateau.`;
    case 'ile': return `${icone('ile')} ${s('découvre')} une île : <b>+${ev.points} points</b> !`;
    case 'or': return `${s('choisit', 'choisis')} ${lot(ev.lot)} avec l’or`;
    case 'jumele': return `<span class="note">${s('joue')} à son tour, sans lancer les dés.</span>`.replace('Tu</b> joues à son', 'Tu</b> joues à ton');
    case 'colonie': return `${s('fonde')} une colonie.`;
    case 'ville': return `${s('bâtit', 'bâtis')} une ville.`;
    case 'achatDev': return `${s('achète')} une carte développement${ev.prive ? ` : <b>${CARTES[ev.prive.type].nom}</b>` : ''}.`;
    case 'banque': return `${s('change')} ${jetonRessource(ev.donne, ev.nombre)} contre ${jetonRessource(ev.recoit, 1)} à la banque.`;
    case 'offre': return `${s('propose')} ${lot(ev.donne)} contre ${lot(ev.recoit)}`;
    case 'offreRefusee': return '<span class="note">Personne n’accepte.</span>';
    case 'offreAnnulee': return '<span class="note">Offre retirée.</span>';
    case 'echange': return `${s('donne')} ${lot(ev.donne)} à ${q(ev.avec, 'toi')} contre ${lot(ev.recoit)}`;
    case 'dev': {
      const debut = `${s('joue')} <b>${CARTES[ev.type].nom}</b>`;
      if (ev.type === 'innovation') return `${debut} : ${lot(ev.lot)}`;
      if (ev.type === 'monopole') return `${debut} : ${jetonRessource(ev.ressource, ev.total)}`;
      return `${debut}.`;
    }
    case 'routeLongue': return ev.j === null
      ? '<b>Route la plus longue</b> : plus personne ne la détient.'
      : `${s('prend')} la <b>Route la plus longue</b> (${ev.longueur}).`;
    case 'armee': return `${s('prend')} l’<b>Armée la plus puissante</b> (${ev.chevaliers}).`;
    case 'saturation': return `<b>Île saturée</b> : plus personne ne peut progresser, le meilleur total l’emporte.`;
    case 'victoire': return `${s('gagne')} avec <b>${ev.points} points</b> !`;
    default: return null;
  }
}
