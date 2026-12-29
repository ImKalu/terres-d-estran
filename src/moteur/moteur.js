// Moteur de règles. Aucun affichage, aucune minuterie, aucun hasard caché :
//   creerPartie(options, alea)        -> état initial (objet JSON pur)
//   appliquer(etat, action, alea)     -> { ok, etat, erreur }
// L'état reçu n'est jamais modifié ; une action refusée renvoie l'état d'origine.
import { SCENARIOS, scenarioPour } from '../plateau/base.js';
import { genererPlateau, NON_PRODUCTIFS } from '../plateau/generation.js';
import { RESSOURCES, COUTS, MIN_ARMEE, LIMITE_MAIN, lotVide, taille, contient } from './constantes.js';
import { longueurRoute, attribuerRouteLongue } from './routes.js';
import * as L from './lecture.js';

export const VERSION_ETAT = 1;

// Ce que la variante Marins ajoute à l'état. Une sauvegarde d'avant les Marins reçoit ces valeurs en la relisant.
export const etatMarin = () => ({
  bateaux: {}, // parmi les voies, celles qui sont des bateaux : arête -> tour de construction
  pirate: null,
  primes: {}, // points d'île, sous la colonie qui les a gagnés : sommet -> points
  bateauDeplace: false,
  or: null, // cartes à choisir sur l'or : [{ j, n }], dans l'ordre du tour
});
// Le pirate attend au large, au bout de la rangée du milieu.
const pirateAuDepart = (sc) => sc.cases.findLastIndex((c) => c.r === 0);

class ActionIllegale extends Error {}
const exiger = (condition, message) => { if (!condition) throw new ActionIllegale(message); };

// ---------------------------------------------------------------- création

// Sans précision, le plateau dépend du nombre de joueurs, et de la variante choisie.
export function creerPartie({ joueurs, objectif, marins = false, scenario = scenarioPour(joueurs.length, marins) }, alea) {
  const sc = SCENARIOS[scenario];
  if (!sc) throw new Error(scenario ? 'Scénario inconnu' : 'Il faut de 3 à 6 joueurs');
  if (joueurs.length < sc.joueurs.min || joueurs.length > sc.joueurs.max) {
    throw new Error(`Il faut de ${sc.joueurs.min} à ${sc.joueurs.max} joueurs`);
  }
  const but = objectif ?? sc.objectif.defaut;
  if (!Number.isInteger(but) || but < sc.objectif.min || but > sc.objectif.max) {
    throw new Error(`L'objectif doit être compris entre ${sc.objectif.min} et ${sc.objectif.max} points`);
  }
  const plateau = genererPlateau(sc, alea);
  const deserts = plateau.terrains.flatMap((t, h) => (t === 'desert' || (sc.voleurSur && plateau.jetons[h] === sc.voleurSur) ? [h] : []));
  const premier = alea.entier(joueurs.length);
  const tour = joueurs.map((_, i) => (premier + i) % joueurs.length);
  return {
    version: VERSION_ETAT,
    scenario,
    objectif: but,
    plateau,
    voleur: deserts.length > 1 ? alea.choisir(deserts) : deserts[0],
    joueurs: joueurs.map(({ nom, couleur }, id) => ({
      id, nom, couleur,
      ressources: lotVide(),
      dev: [],
      devJouees: [],
      chevaliers: 0,
      longueur: 0,
      pieces: { ...sc.pieces },
    })),
    batiments: {},
    routes: {}, // toutes les voies, à terre et en mer : arête -> joueur
    ...etatMarin(),
    pirate: sc.marins ? pirateAuDepart(sc) : null,
    banque: Object.fromEntries(RESSOURCES.map((r) => [r, sc.banque])),
    pioche: alea.melanger(Object.entries(sc.developpement).flatMap(([t, n]) => Array(n).fill(t))),
    premier,
    actif: premier,
    tour: 0,
    phase: 'placementColonie',
    placement: { ordre: [...tour, ...[...tour].reverse()], index: 0, dernierSommet: null },
    phaseRetour: null,
    des: null,
    devJoueeCeTour: false,
    defausses: {},
    victimes: [],
    routesGratuites: 0,
    speciale: null, // tour jumelé : { apres: joueur qui vient de finir son tour }
    offre: null,
    offresCeTour: 0,
    routeLongue: null,
    armee: null,
    gagnant: null,
    exAequo: [],
    dernierProgres: 0,
    journal: [{ n: 0, tour: 0, t: 'debut', j: premier }],
  };
}

function cloner(e) {
  const { journal, ...reste } = e;
  const copie = structuredClone(reste);
  copie.journal = journal.slice(); // les entrées du journal ne changent jamais
  return copie;
}

const PROGRES = new Set(['colonie', 'ville', 'route', 'bateau', 'achatDev', 'dev']);
function noter(e, evenement) {
  if (e.phase === 'construction') evenement.special = true;
  e.journal.push({ n: e.journal.length, tour: e.tour, ...evenement });
  if (PROGRES.has(evenement.t)) e.dernierProgres = e.tour;
}

// ---------------------------------------------------------------- outils

const estRessource = (r) => RESSOURCES.includes(r);

function lotValide(lot) {
  return lot !== null && typeof lot === 'object' && !Array.isArray(lot)
    && Object.entries(lot).every(([r, n]) => estRessource(r) && Number.isInteger(n) && n >= 0);
}
const lotPropre = (lot) =>
  Object.fromEntries(RESSOURCES.filter((r) => lot[r] > 0).map((r) => [r, lot[r]]));

function payerBanque(e, j, lot) {
  for (const r of RESSOURCES) {
    const n = lot[r] || 0;
    e.joueurs[j].ressources[r] -= n;
    e.banque[r] += n;
  }
}
function recevoirBanque(e, j, lot) {
  for (const r of RESSOURCES) {
    const n = lot[r] || 0;
    e.joueurs[j].ressources[r] += n;
    e.banque[r] -= n;
  }
}

function majRouteLongue(e) {
  const t = L.topo(e);
  for (const p of e.joueurs) p.longueur = longueurRoute(t, e.routes, e.batiments, p.id, e.bateaux);
  const avant = e.routeLongue;
  e.routeLongue = attribuerRouteLongue(e.joueurs.map((p) => p.longueur), avant);
  if (e.routeLongue !== avant) {
    noter(e, { t: 'routeLongue', j: e.routeLongue, avant, longueur: Math.max(...e.joueurs.map((p) => p.longueur)) });
  }
}

function majArmee(e, j) {
  const n = e.joueurs[j].chevaliers;
  if (n < MIN_ARMEE || e.armee === j) return;
  if (e.armee === null || n > e.joueurs[e.armee].chevaliers) {
    noter(e, { t: 'armee', j, avant: e.armee, chevaliers: n });
    e.armee = j;
  }
}

// On ne gagne que lorsque c'est à soi de jouer : pendant son tour, ou pendant son tour jumelé.
function verifierVictoire(e) {
  if (e.tour === 0 || e.phase === 'fin') return;
  if (L.pointsTotaux(e, e.actif) >= e.objectif) {
    e.phase = 'fin';
    e.gagnant = e.actif;
    e.offre = null;
    noter(e, { t: 'victoire', j: e.actif, points: L.pointsTotaux(e, e.actif) });
  }
}

// Plateau saturé : la pioche est vide et plus personne ne construit ni ne joue de carte.
// Les règles du jeu de base ne prévoient pas ce cas (fréquent en visant 15 points) :
// on arrête la partie et le meilleur total l'emporte, avec égalité possible.
// Tant qu'il reste des cartes à acheter, on patiente beaucoup plus longtemps (simple sécurité).
export const TOURS_DE_TABLE_BLOQUES = 8;
export const TOURS_DE_TABLE_SECURITE = 30;
function verifierSaturation(e) {
  if (e.phase === 'fin') return;
  const patience = e.pioche.length === 0 ? TOURS_DE_TABLE_BLOQUES : TOURS_DE_TABLE_SECURITE;
  if (e.tour - e.dernierProgres <= patience * e.joueurs.length) return;
  const points = e.joueurs.map((p) => L.pointsTotaux(e, p.id));
  const max = Math.max(...points);
  const enTete = points.flatMap((x, j) => (x === max ? [j] : []));
  e.phase = 'fin';
  if (enTete.length === 1) [e.gagnant] = enTete;
  else e.exAequo = enTete;
  noter(e, { t: 'saturation', j: e.gagnant, exAequo: e.exAequo, points: max });
}

function commencerTour(e, j) {
  e.actif = j;
  e.tour += 1;
  e.phase = 'lancer';
  e.des = null;
  ouvrirTour(e);
  noter(e, { t: 'tour', j });
}
function ouvrirTour(e) {
  e.devJoueeCeTour = false;
  e.bateauDeplace = false;
  e.offresCeTour = 0;
}

// Tours jumelés (5 ou 6 joueurs) : quand un joueur a fini, le troisième à sa gauche joue à son tour, sans lancer
// les dés : construire, acheter, jouer une carte, échanger avec la banque, mais pas avec les autres joueurs.
// Il peut gagner à ce moment-là. S'il n'a rien à faire, il est passé d'office.
function ouvrirTourJumele(e, apres, ecart) {
  const j = (apres + ecart) % e.joueurs.length;
  ouvrirTour(e);
  e.speciale = { apres };
  e.actif = j;
  e.phase = 'construction';
  if (L.tourJumeleUtile(e, j) || L.pointsTotaux(e, j) >= e.objectif) noter(e, { t: 'jumele', j });
  else finirTourJumele(e);
}
function finirTourJumele(e) {
  const { apres } = e.speciale;
  e.speciale = null;
  commencerTour(e, (apres + 1) % e.joueurs.length);
}

function produire(e, total) {
  const due = L.productionDue(e, total);
  const gains = {};
  const manque = [];
  for (const r of RESSOURCES) {
    const concernes = Object.keys(due).filter((j) => due[j][r]);
    const demande = concernes.reduce((s, j) => s + due[j][r], 0);
    if (demande === 0) continue;
    if (demande > e.banque[r]) {
      manque.push(r);
      if (concernes.length > 1 || e.banque[r] === 0) continue;
      due[concernes[0]][r] = e.banque[r];
    }
    for (const j of concernes) {
      recevoirBanque(e, Number(j), { [r]: due[j][r] });
      gains[j] ??= {};
      gains[j][r] = due[j][r];
    }
  }
  noter(e, { t: 'production', total, gains, manque, bloque: L.productionBloquee(e, total) });
  // Chaque colonie au bord de l'or donne une carte au choix, chaque ville deux. On choisit chacun son tour.
  const n = e.joueurs.length;
  const file = e.joueurs.map((_, i) => (e.actif + i) % n).filter((j) => due[j]?.or).map((j) => ({ j, n: due[j].or }));
  e.or = file.length && taille(e.banque) > 0 ? file : null;
}

function volerCarte(e, j, cible, alea) {
  const main = e.joueurs[cible].ressources;
  const cartes = RESSOURCES.flatMap((r) => Array(main[r]).fill(r));
  const r = alea.choisir(cartes);
  main[r] -= 1;
  e.joueurs[j].ressources[r] += 1;
  noter(e, { t: 'vol', j, cible, prive: { joueurs: [j, cible], ressource: r } });
}

function volerParmi(e, j, victimes, alea) {
  if (victimes.length > 1) {
    e.victimes = victimes;
    e.phase = 'vol';
    return;
  }
  if (victimes.length === 1) volerCarte(e, j, victimes[0], alea);
  finVoleur(e);
}

function finVoleur(e) {
  e.victimes = [];
  e.phase = e.phaseRetour;
  e.phaseRetour = null;
}

function retirerDev(e, j, type) {
  const refus = L.refusDev(e, j, type);
  exiger(refus === null, refus);
  const dev = e.joueurs[j].dev;
  dev.splice(dev.findIndex((c) => c.type === type && c.tour < e.tour), 1);
  e.joueurs[j].devJouees.push(type);
  e.devJoueeCeTour = true;
}

const exigerPhase = (e, ...phases) =>
  exiger(phases.includes(e.phase), 'Action impossible à ce moment du tour.');

function exigerActif(e, j) {
  exiger(e.actif === j, "Ce n'est pas ton tour.");
}

// Une route ou un bateau : mêmes moments, mêmes règles, seuls changent le prix et les emplacements.
function poserVoie(e, joueur, arete, objet) {
  const bateau = objet === 'bateau';
  const un = bateau ? 'un bateau' : 'une route';
  exigerActif(e, joueur);
  exigerPhase(e, 'placementRoute', 'principal', 'construction', 'routesGratuites');
  exiger(!bateau || L.marins(e), 'Pas de bateau dans cette partie.');
  const p = e.joueurs[joueur];
  exiger(p.pieces[objet] > 0, `Tu n'as plus de ${objet} en réserve.`);
  const payante = e.phase === 'principal' || e.phase === 'construction';
  if (payante) exiger(L.peutPayer(e, joueur, objet), `Ressources insuffisantes pour ${un}.`);
  exiger((bateau ? L.aretesBateau : L.aretesRoute)(e, joueur).includes(arete), `Emplacement interdit pour ${un}.`);
  if (payante) payerBanque(e, joueur, COUTS[objet]);
  p.pieces[objet] -= 1;
  e.routes[arete] = joueur;
  if (bateau) e.bateaux[arete] = e.tour;
  noter(e, { t: objet, j: joueur, arete, gratuit: !payante });
  majRouteLongue(e);
  if (e.phase === 'routesGratuites') {
    e.routesGratuites -= 1;
    if (e.routesGratuites === 0 || !L.voieGratuitePossible(e, joueur)) {
      e.routesGratuites = 0;
      e.phase = e.phaseRetour;
      e.phaseRetour = null;
    }
  } else if (e.phase === 'placementRoute') {
    e.placement.index += 1;
    e.placement.dernierSommet = null;
    if (e.placement.index < e.placement.ordre.length) {
      e.actif = e.placement.ordre[e.placement.index];
      e.phase = 'placementColonie';
    } else {
      e.placement = null;
      commencerTour(e, e.premier);
    }
  }
}

// ---------------------------------------------------------------- actions

const ACTIONS = {
  lancer(e, { joueur }, alea) {
    exigerActif(e, joueur);
    exigerPhase(e, 'lancer');
    const des = [1 + alea.entier(6), 1 + alea.entier(6)];
    const total = des[0] + des[1];
    e.des = des;
    noter(e, { t: 'des', j: joueur, des, total });
    if (total !== 7) {
      produire(e, total);
      e.phase = e.or ? 'or' : 'principal';
      return;
    }
    e.phaseRetour = 'principal';
    e.defausses = {};
    for (const p of e.joueurs) {
      const n = taille(p.ressources);
      if (n > LIMITE_MAIN) e.defausses[p.id] = Math.floor(n / 2);
    }
    e.phase = Object.keys(e.defausses).length ? 'defausse' : 'voleur';
  },

  choisirOr(e, { joueur, ressources }) {
    exigerPhase(e, 'or');
    exiger(e.or[0].j === joueur, "Ce n'est pas à toi de choisir.");
    exiger(Array.isArray(ressources) && ressources.every(estRessource), 'Ressources invalides.');
    const n = Math.min(e.or[0].n, taille(e.banque));
    exiger(ressources.length === n, `Choisis ${n} carte${n > 1 ? 's' : ''}.`);
    const lot = {};
    for (const r of ressources) lot[r] = (lot[r] || 0) + 1;
    exiger(contient(e.banque, lot), "La banque n'a pas ces cartes.");
    recevoirBanque(e, joueur, lot);
    noter(e, { t: 'or', j: joueur, lot });
    e.or.shift();
    if (e.or.length && taille(e.banque) > 0) return;
    e.or = null;
    e.phase = 'principal';
  },

  defausser(e, { joueur, cartes }) {
    exigerPhase(e, 'defausse');
    const n = e.defausses[joueur];
    exiger(n !== undefined, "Tu n'as rien à défausser.");
    exiger(lotValide(cartes), 'Défausse invalide.');
    exiger(taille(cartes) === n, `Il faut défausser exactement ${n} cartes.`);
    exiger(contient(e.joueurs[joueur].ressources, cartes), "Tu n'as pas ces cartes.");
    payerBanque(e, joueur, cartes);
    delete e.defausses[joueur];
    noter(e, { t: 'defausse', j: joueur, cartes: lotPropre(cartes) });
    if (Object.keys(e.defausses).length === 0) e.phase = 'voleur';
  },

  deplacerVoleur(e, { joueur, hex }, alea) {
    exigerActif(e, joueur);
    exigerPhase(e, 'voleur');
    exiger(L.hexesVoleur(e).includes(hex), 'Le voleur doit aller sur une autre tuile.');
    e.voleur = hex;
    noter(e, { t: 'voleur', j: joueur, hex });
    volerParmi(e, joueur, L.victimesPossibles(e, joueur, hex), alea);
  },

  // Marins : sur un 7 ou avec un chevalier, on déplace au choix le voleur ou le pirate.
  deplacerPirate(e, { joueur, hex }, alea) {
    exigerActif(e, joueur);
    exigerPhase(e, 'voleur');
    exiger(L.hexesPirate(e).includes(hex), 'Le pirate doit aller sur une autre case de mer.');
    e.pirate = hex;
    noter(e, { t: 'pirate', j: joueur, hex });
    volerParmi(e, joueur, L.victimesPirate(e, joueur, hex), alea);
  },

  voler(e, { joueur, cible }, alea) {
    exigerActif(e, joueur);
    exigerPhase(e, 'vol');
    exiger(e.victimes.includes(cible), 'Ce joueur ne peut pas être volé.');
    volerCarte(e, joueur, cible, alea);
    finVoleur(e);
  },

  construireColonie(e, { joueur, sommet }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'placementColonie', 'principal', 'construction');
    const p = e.joueurs[joueur];
    exiger(p.pieces.colonie > 0, "Tu n'as plus de colonie en réserve.");
    const enPlacement = e.phase === 'placementColonie';
    if (!enPlacement) exiger(L.peutPayer(e, joueur, 'colonie'), 'Ressources insuffisantes pour une colonie.');
    exiger(L.sommetsColonie(e, joueur).includes(sommet), 'Emplacement interdit pour une colonie.');
    if (!enPlacement) payerBanque(e, joueur, COUTS.colonie);
    p.pieces.colonie -= 1;
    e.batiments[sommet] = { j: joueur, t: 'colonie' };
    noter(e, { t: 'colonie', j: joueur, sommet, gratuit: enPlacement });
    // Première colonie sur une petite île : des points en plus, même si d'autres y sont déjà.
    const { prime } = SCENARIOS[e.scenario];
    const ile = L.ileDe(e, sommet);
    if (prime && ile > 0 && !Object.entries(e.batiments).some(([s, b]) => b.j === joueur && Number(s) !== sommet && L.ileDe(e, s) === ile)) {
      e.primes[sommet] = prime;
      noter(e, { t: 'ile', j: joueur, sommet, ile, points: prime });
    }
    if (enPlacement) {
      e.placement.dernierSommet = sommet;
      e.phase = 'placementRoute';
      if (e.placement.index >= e.joueurs.length) {
        const gains = {};
        for (const h of L.topo(e).sommets[sommet].hexes) {
          const r = e.plateau.terrains[h];
          if (!NON_PRODUCTIFS.includes(r)) gains[r] = (gains[r] || 0) + 1;
        }
        recevoirBanque(e, joueur, gains);
        noter(e, { t: 'depart', j: joueur, gains: { [joueur]: gains } });
      }
    }
    majRouteLongue(e);
  },

  construireRoute: (e, { joueur, arete }) => poserVoie(e, joueur, arete, 'route'),
  construireBateau: (e, { joueur, arete }) => poserVoie(e, joueur, arete, 'bateau'),

  deplacerBateau(e, { joueur, de, vers }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal', 'construction');
    exiger(!e.bateauDeplace, 'Un seul bateau déplacé par tour.');
    exiger(L.bateauxMobiles(e, joueur).includes(de), 'Ce bateau ne peut pas bouger.');
    exiger(L.destinationsBateau(e, joueur, de).includes(vers), 'Le bateau ne peut pas aller là.');
    e.routes[vers] = joueur;
    e.bateaux[vers] = e.bateaux[de];
    delete e.routes[de];
    delete e.bateaux[de];
    e.bateauDeplace = true;
    noter(e, { t: 'deplaceBateau', j: joueur, de, arete: vers });
    majRouteLongue(e);
  },

  construireVille(e, { joueur, sommet }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal', 'construction');
    const p = e.joueurs[joueur];
    exiger(p.pieces.ville > 0, "Tu n'as plus de ville en réserve.");
    exiger(L.peutPayer(e, joueur, 'ville'), 'Ressources insuffisantes pour une ville.');
    exiger(L.sommetsVille(e, joueur).includes(sommet), 'Une ville remplace une de tes colonies.');
    payerBanque(e, joueur, COUTS.ville);
    p.pieces.ville -= 1;
    p.pieces.colonie += 1;
    e.batiments[sommet] = { j: joueur, t: 'ville' };
    noter(e, { t: 'ville', j: joueur, sommet });
  },

  acheterDev(e, { joueur }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal', 'construction');
    exiger(e.pioche.length > 0, 'La pioche est vide.');
    exiger(L.peutPayer(e, joueur, 'developpement'), 'Ressources insuffisantes pour une carte développement.');
    payerBanque(e, joueur, COUTS.developpement);
    const type = e.pioche.pop();
    e.joueurs[joueur].dev.push({ type, tour: e.tour });
    noter(e, { t: 'achatDev', j: joueur, prive: { joueurs: [joueur], type } });
  },

  echangerBanque(e, { joueur, donne, recoit }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal', 'construction');
    exiger(estRessource(donne) && estRessource(recoit), 'Ressource inconnue.');
    exiger(donne !== recoit, 'Impossible de recevoir la ressource donnée.');
    const n = L.tauxBanque(e, joueur)[donne];
    exiger(e.joueurs[joueur].ressources[donne] >= n, `Il te faut ${n} cartes de cette ressource.`);
    exiger(e.banque[recoit] > 0, "La banque n'a plus cette ressource.");
    payerBanque(e, joueur, { [donne]: n });
    recevoirBanque(e, joueur, { [recoit]: 1 });
    noter(e, { t: 'banque', j: joueur, donne, nombre: n, recoit });
  },

  proposerEchange(e, { joueur, donne, recoit, cibles }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal');
    exiger(lotValide(donne) && lotValide(recoit), 'Échange invalide.');
    exiger(taille(donne) > 0 && taille(recoit) > 0, 'Les dons sont interdits : il faut des cartes des deux côtés.');
    exiger(RESSOURCES.every((r) => !(donne[r] > 0 && recoit[r] > 0)), 'La même ressource ne peut pas être des deux côtés.');
    exiger(contient(e.joueurs[joueur].ressources, donne), "Tu n'as pas ces cartes.");
    const autres = e.joueurs.map((p) => p.id).filter((id) => id !== joueur);
    const visees = cibles === undefined ? autres : cibles;
    exiger(Array.isArray(visees) && visees.length > 0 && new Set(visees).size === visees.length
      && visees.every((c) => autres.includes(c)), 'Destinataires invalides.');
    e.offre = { de: joueur, donne: lotPropre(donne), recoit: lotPropre(recoit), cibles: [...visees], reponses: {} };
    e.offresCeTour += 1;
    e.phase = 'echange';
    noter(e, { t: 'offre', j: joueur, donne: e.offre.donne, recoit: e.offre.recoit, cibles: [...visees] });
  },

  repondreEchange(e, { joueur, accepte }) {
    exigerPhase(e, 'echange');
    const o = e.offre;
    exiger(o.cibles.includes(joueur), 'Cette offre ne te concerne pas.');
    exiger(o.reponses[joueur] === undefined, 'Tu as déjà répondu.');
    exiger(typeof accepte === 'boolean', 'Réponse invalide.');
    if (accepte) exiger(contient(e.joueurs[joueur].ressources, o.recoit), "Tu n'as pas les cartes demandées.");
    o.reponses[joueur] = accepte;
    noter(e, { t: 'reponse', j: joueur, accepte });
    if (o.cibles.every((c) => o.reponses[c] === false)) {
      noter(e, { t: 'offreRefusee', j: o.de });
      e.offre = null;
      e.phase = 'principal';
    }
  },

  conclureEchange(e, { joueur, avec }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'echange');
    const o = e.offre;
    exiger(o.cibles.includes(avec) && o.reponses[avec] === true, "Ce joueur n'a pas accepté.");
    const moi = e.joueurs[joueur].ressources;
    const lui = e.joueurs[avec].ressources;
    exiger(contient(moi, o.donne) && contient(lui, o.recoit), 'Cartes insuffisantes.');
    for (const r of RESSOURCES) {
      const net = (o.recoit[r] || 0) - (o.donne[r] || 0);
      moi[r] += net;
      lui[r] -= net;
    }
    noter(e, { t: 'echange', j: joueur, avec, donne: o.donne, recoit: o.recoit });
    e.offre = null;
    e.phase = 'principal';
  },

  annulerEchange(e, { joueur }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'echange');
    noter(e, { t: 'offreAnnulee', j: joueur });
    e.offre = null;
    e.phase = 'principal';
  },

  jouerChevalier(e, { joueur }) {
    const retour = e.phase;
    retirerDev(e, joueur, 'chevalier');
    e.joueurs[joueur].chevaliers += 1;
    noter(e, { t: 'dev', j: joueur, type: 'chevalier' });
    majArmee(e, joueur);
    e.phaseRetour = retour;
    e.phase = 'voleur';
  },

  jouerRoutes(e, { joueur }) {
    const retour = e.phase;
    retirerDev(e, joueur, 'routes');
    noter(e, { t: 'dev', j: joueur, type: 'routes' });
    e.routesGratuites = Math.min(2, e.joueurs[joueur].pieces.route + (e.joueurs[joueur].pieces.bateau || 0));
    e.phaseRetour = retour;
    e.phase = 'routesGratuites';
  },

  jouerInnovation(e, { joueur, ressources }) {
    exiger(Array.isArray(ressources) && ressources.every(estRessource), 'Ressources invalides.');
    const enBanque = taille(e.banque);
    exiger(ressources.length === Math.min(2, enBanque), 'Choisis deux ressources.');
    const lot = {};
    for (const r of ressources) lot[r] = (lot[r] || 0) + 1;
    exiger(contient(e.banque, lot), "La banque n'a pas ces cartes.");
    retirerDev(e, joueur, 'innovation');
    recevoirBanque(e, joueur, lot);
    noter(e, { t: 'dev', j: joueur, type: 'innovation', lot });
  },

  jouerMonopole(e, { joueur, ressource }) {
    exiger(estRessource(ressource), 'Ressource inconnue.');
    retirerDev(e, joueur, 'monopole');
    const pris = {};
    let total = 0;
    for (const p of e.joueurs) {
      if (p.id === joueur) continue;
      const n = p.ressources[ressource];
      if (n > 0) pris[p.id] = n;
      p.ressources[ressource] = 0;
      total += n;
    }
    e.joueurs[joueur].ressources[ressource] += total;
    noter(e, { t: 'dev', j: joueur, type: 'monopole', ressource, pris, total });
  },

  finTour(e, { joueur }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'principal');
    const { jumeau } = SCENARIOS[e.scenario];
    if (jumeau) ouvrirTourJumele(e, joueur, jumeau);
    else commencerTour(e, (joueur + 1) % e.joueurs.length);
  },

  // Fin d'un tour jumelé.
  passer(e, { joueur }) {
    exigerActif(e, joueur);
    exigerPhase(e, 'construction');
    finirTourJumele(e);
  },
};

export function appliquer(etat, action, alea) {
  try {
    exiger(action !== null && typeof action === 'object', 'Action invalide.');
    exiger(Object.hasOwn(ACTIONS, action.type), 'Action inconnue.');
    exiger(etat.phase !== 'fin', 'La partie est terminée.');
    exiger(Number.isInteger(action.joueur) && etat.joueurs[action.joueur] !== undefined, 'Joueur inconnu.');
    const e = cloner(etat);
    ACTIONS[action.type](e, action, alea);
    verifierVictoire(e);
    // Plus rien à faire : le tour jumelé se termine tout seul.
    if (e.phase === 'construction' && etat.phase !== 'principal' && !L.tourJumeleUtile(e, e.actif)) finirTourJumele(e);
    if (etat.tour > 0 && e.tour > etat.tour) verifierSaturation(e);
    return { ok: true, etat: e };
  } catch (err) {
    if (err instanceof ActionIllegale) return { ok: false, etat, erreur: err.message };
    throw err;
  }
}

// ---------------------------------------------------------------- vue filtrée

// Ce qu'un joueur a le droit de savoir. C'est la seule chose que reçoit un bot.
export function vue(e, j) {
  return {
    ...e,
    pioche: null,
    nbPioche: e.pioche.length,
    joueurs: e.joueurs.map((p) => {
      const { ressources, dev, ...ouvert } = p;
      const commun = { ...ouvert, nbCartes: taille(ressources), nbDev: dev.length };
      return p.id === j ? { ...commun, ressources, dev } : commun;
    }),
    journal: e.journal.map((ev) => {
      if (!ev.prive || ev.prive.joueurs.includes(j)) return ev;
      const { prive, ...ouvert } = ev;
      return ouvert;
    }),
  };
}

// ---------------------------------------------------------------- contrôle de cohérence

// Vérifie que rien ne s'est créé ni perdu. Renvoie la liste des anomalies (vide si tout va bien).
export function anomalies(e) {
  const sc = SCENARIOS[e.scenario];
  const pb = [];
  const t = L.topo(e);
  for (const r of RESSOURCES) {
    const total = e.banque[r] + e.joueurs.reduce((s, p) => s + p.ressources[r], 0);
    if (total !== sc.banque) pb.push(`${r} : ${total} cartes au lieu de ${sc.banque}`);
    if (e.banque[r] < 0 || e.joueurs.some((p) => p.ressources[r] < 0)) pb.push(`${r} : quantité négative`);
  }
  for (const [type, n] of Object.entries(sc.developpement)) {
    const vus = e.pioche.filter((c) => c === type).length + e.joueurs.reduce((s, p) =>
      s + p.dev.filter((c) => c.type === type).length + p.devJouees.filter((c) => c === type).length, 0);
    if (vus !== n) pb.push(`cartes ${type} : ${vus} au lieu de ${n}`);
  }
  for (const p of e.joueurs) {
    const bat = Object.values(e.batiments).filter((b) => b.j === p.id);
    const compte = {
      route: Object.entries(e.routes).filter(([a, x]) => x === p.id && e.bateaux[a] === undefined).length,
      bateau: Object.keys(e.bateaux).filter((a) => e.routes[a] === p.id).length,
      colonie: bat.filter((b) => b.t === 'colonie').length,
      ville: bat.filter((b) => b.t === 'ville').length,
    };
    for (const k of Object.keys(sc.pieces)) {
      if (p.pieces[k] < 0 || p.pieces[k] + compte[k] !== sc.pieces[k]) pb.push(`${p.nom} : pièces ${k} incohérentes`);
    }
  }
  for (const s of Object.keys(e.batiments)) {
    if (t.sommets[s].voisins.some((v) => e.batiments[v])) pb.push(`règle de distance violée en ${s}`);
  }
  for (const a of Object.keys(e.routes)) {
    const bon = e.bateaux[a] === undefined ? L.bordDeTerre(e, a) : L.bordDeMer(e, a);
    if (!bon) pb.push(`voie mal placée en ${a}`);
  }
  if (Object.keys(e.bateaux).some((a) => e.routes[a] === undefined)) pb.push('bateau sans joueur');
  if (sc.marins && (e.plateau.terrains[e.pirate] !== 'mer' || e.plateau.terrains[e.voleur] === 'mer')) pb.push('pirate ou voleur mal placé');
  return pb;
}
