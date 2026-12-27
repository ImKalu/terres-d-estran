// Décision d'un bot : reçoit la vue filtrée de son joueur, renvoie une action.
// Le moteur vérifie ensuite cette action comme n'importe quelle autre.
import { RESSOURCES, COUTS, MIN_ARMEE, MIN_ROUTE_LONGUE, taille, contient } from '../moteur/constantes.js';
import { SCENARIOS } from '../plateau/base.js';
import * as L from '../moteur/lecture.js';
import { autreBout } from '../plateau/topologie.js';
import { longueurRoute } from '../moteur/routes.js';
import { NIVEAUX } from './niveaux.js';
import { estimerMains } from './suivi.js';
import {
  chances, production, poidsRessources, valeurSommet, attente, additionner, soustraire, multiplier,
  accessibles, menace, lassitude, prolongement,
} from './evaluation.js';

const meilleur = (liste, note) => {
  let choix = null;
  let max = -Infinity;
  for (const x of liste) {
    const n = note(x);
    if (n > max) { max = n; choix = x; }
  }
  return choix;
};

function contexte(vue, j, nomNiveau, alea) {
  const niveau = NIVEAUX[nomNiveau] || NIVEAUX.moyen;
  const ctx = {
    vue, j, alea, niveau,
    moi: vue.joueurs[j],
    main: vue.joueurs[j].ressources,
    prod: production(vue, j),
    taux: L.tauxBanque(vue, j),
    poids: poidsRessources(vue),
    adversaires: vue.joueurs.map((p) => p.id).filter((id) => id !== j),
  };
  ctx.prodTotale = Math.max(0.2, taille(ctx.prod));
  return ctx;
}

// Imprécision stable pendant tout un tour : le bot se trompe, mais ne change pas d'avis sans arrêt.
function flou(ctx, cle) {
  if (ctx.niveau.bruit === 0) return 1;
  let h = 2166136261;
  for (const c of `${ctx.vue.tour}|${ctx.j}|${cle}|${ctx.vue.plateau.terrains[0]}${ctx.vue.plateau.jetons.join('')}`) {
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  }
  h ^= h >>> 15;
  return Math.max(0.05, 1 + ctx.niveau.bruit * (((h >>> 0) % 2001) / 1000 - 1));
}
const hasardDuTour = (ctx, cle) => (flou({ ...ctx, niveau: { bruit: 0.9 } }, cle) - 0.1) / 1.8;

const enDanger = (ctx, k) =>
  L.pointsPublics(ctx.vue, k) >= ctx.vue.objectif - ctx.niveau.prudence;

// ---------------------------------------------------------------- objectifs

function objectifs(ctx) {
  const { vue, j, moi, niveau } = ctx;
  const t = L.topo(vue);
  const liste = [];
  const mesPoints = L.pointsTotaux(vue, j);
  const meneur = Math.max(...vue.joueurs.map((p) => L.pointsPublics(vue, p.id)), mesPoints);
  const horizon = Math.min(60, Math.max(6, (vue.objectif - meneur) * 6));
  const parChance = horizon / 36 / 6; // valeur en points d'une chance sur 36 de production
  const pv = 1 + 0.8 * (mesPoints / vue.objectif);
  const gratuites = L.refusDev(vue, j, 'routes') === null ? 2 : 0;
  const ajouter = (o, points) => {
    o.valeur *= flou(ctx, `${o.type}${o.lieu}`);
    if (mesPoints + points >= vue.objectif) o.valeur += 20;
    liste.push(o);
  };

  if (moi.pieces.ville > 0) {
    for (const s of L.sommetsVille(vue, j)) {
      let v = 0;
      for (const h of t.sommets[s].hexes) v += chances(vue, h) * (ctx.poids[vue.plateau.terrains[h]] || 0);
      ajouter({ type: 'ville', lieu: s, cout: COUTS.ville, valeur: pv + v * parChance, routes: [] }, 1);
    }
  }

  if (moi.pieces.colonie > 0) {
    const rivaux = niveau.anticipation > 0
      ? ctx.adversaires.map((k) => [k, accessibles(vue, k, 1)]) : [];
    for (const [s, routes] of accessibles(vue, j, 3)) {
      if (!L.distanceRespectee(vue, s) || routes.length > moi.pieces.route) continue;
      let v = pv + valeurSommet(ctx, s) * parChance;
      const concurrents = rivaux.filter(([, acces]) => acces.has(s)).length;
      if (concurrents) v *= 1 + niveau.anticipation * (routes.length <= 1 ? 0.2 : -0.3);
      v *= 0.9 ** routes.length;
      // Couper la route d'un adversaire qui tient (ou vise) la route la plus longue.
      if (niveau.anticipation > 0) {
        for (const k of ctx.adversaires) {
          if (vue.joueurs[k].longueur < MIN_ROUTE_LONGUE) continue;
          if (t.sommets[s].aretes.filter((a) => vue.routes[a] === k).length < 2) continue;
          const l = longueurRoute(t, vue.routes, { ...vue.batiments, [s]: { j, t: 'colonie' } }, k);
          if (l < vue.joueurs[k].longueur) {
            v += niveau.anticipation * (vue.routeLongue === k ? 1.2 : 0.4) * Math.min(2, menace(vue, k));
          }
        }
      }
      const aPayer = Math.max(0, routes.length - gratuites);
      ajouter({
        type: 'colonie', lieu: s, routes, valeur: v,
        cout: additionner(COUTS.colonie, multiplier(COUTS.route, aPayer)),
      }, 1);
    }
  }

  if (moi.pieces.route > 0) {
    const tenant = vue.routeLongue;
    const rival = Math.max(0, ...ctx.adversaires.map((k) => vue.joueurs[k].longueur));
    if (tenant !== j) {
      const cible = Math.max(MIN_ROUTE_LONGUE, rival + 1);
      const n = cible - moi.longueur;
      if (n >= 1 && n <= 3 && n <= moi.pieces.route) {
        const p = prolongement(vue, j, n);
        if (p.longueur >= cible) {
          const vol = tenant !== null ? 0.5 * Math.min(2, menace(vue, tenant)) : 0;
          ajouter({
            type: 'longue', lieu: '', routes: p.suite, valeur: 1.6 * pv + vol,
            cout: multiplier(COUTS.route, Math.max(0, p.suite.length - gratuites)),
          }, 2);
        }
      }
    } else if (niveau.anticipation === 1 && rival >= moi.longueur) {
      const p = prolongement(vue, j, 1);
      if (p.longueur > moi.longueur) {
        ajouter({ type: 'longue', lieu: 'defense', routes: p.suite, valeur: 0.6, cout: COUTS.route }, 0);
      }
    }
  }

  if (vue.nbPioche > 0) {
    ajouter({ type: 'dev', lieu: '', cout: COUTS.developpement, routes: [], valeur: valeurDev(ctx, pv) }, 0);
  }
  return liste;
}

// Valeur moyenne d'une carte de la pioche, d'après les cartes déjà vues.
function valeurDev(ctx, pv) {
  const { vue, j, moi } = ctx;
  const composition = SCENARIOS[vue.scenario].developpement;
  const reste = {};
  let total = 0;
  for (const [type, n] of Object.entries(composition)) {
    const vues = vue.joueurs.reduce((s, p) => s + p.devJouees.filter((c) => c === type).length, 0)
      + moi.dev.filter((c) => c.type === type).length;
    reste[type] = n - vues;
    total += reste[type];
  }
  if (total === 0) return 0;
  const enMain = moi.dev.filter((c) => c.type === 'chevalier').length;
  const rival = Math.max(0, ...ctx.adversaires.map((k) => vue.joueurs[k].chevaliers));
  const besoin = Math.max(MIN_ARMEE, rival + 1) - moi.chevaliers - enMain;
  let armee = 0.1;
  if (vue.armee !== j && besoin > 0) armee = (0.75 * pv) / besoin;
  const v = { point: pv, chevalier: 0.35 + armee, innovation: 0.55, monopole: 0.6, routes: 0.5 };
  return Object.entries(v).reduce((s, [type, x]) => s + (reste[type] / total) * x, 0);
}

const nbCout = (o) => taille(o.cout);
function noter(ctx, o, main) {
  const T = attente(main, o.cout, ctx.prod, ctx.taux);
  const effort = nbCout(o) / ctx.prodTotale;
  return { ...o, T, score: o.valeur / (2 + ctx.niveau.poidsAttente * T + 0.4 * effort) };
}
const classer = (ctx, objs, main) =>
  objs.map((o) => noter(ctx, o, main)).sort((a, b) => b.score - a.score);

// Ce que vaut une main, pour comparer avant et après un échange.
function utilite(ctx, objs, main) {
  const c = classer(ctx, objs, main);
  return (c[0]?.score || 0) + 0.35 * (c[1]?.score || 0) + 0.004 * taille(main);
}

// ---------------------------------------------------------------- agir

// Prochaine action vers un objectif payable, au besoin en passant par la banque.
function agir(ctx, o) {
  const { vue, j, main } = ctx;
  if (o.routes.length && L.refusDev(vue, j, 'routes') === null) return { type: 'jouerRoutes', joueur: j };
  if (!contient(main, o.cout)) return echangeBanqueUtile(ctx, o);
  if (o.routes.length) return { type: 'construireRoute', joueur: j, arete: o.routes[0] };
  if (o.type === 'colonie') return { type: 'construireColonie', joueur: j, sommet: o.lieu };
  if (o.type === 'ville') return { type: 'construireVille', joueur: j, sommet: o.lieu };
  if (o.type === 'dev') return { type: 'acheterDev', joueur: j };
  return null;
}

function echangeBanqueUtile(ctx, o) {
  const { vue, j, main, taux } = ctx;
  const manques = RESSOURCES.filter((r) => main[r] < (o.cout[r] || 0) && vue.banque[r] > 0);
  const recoit = meilleur(manques, (r) => (o.cout[r] || 0) - main[r]);
  const donne = meilleur(
    RESSOURCES.filter((r) => main[r] - (o.cout[r] || 0) >= taux[r]),
    (r) => (main[r] - (o.cout[r] || 0)) / taux[r],
  );
  return recoit && donne ? { type: 'echangerBanque', joueur: j, donne, recoit } : null;
}

// Petites occasions : payables tout de suite et sans trop retarder le but principal.
function occasion(ctx, but, autres) {
  const { main, niveau } = ctx;
  for (const o of autres) {
    if (o.T !== 0 || !contient(main, o.cout)) continue;
    const retard = attente(soustraire(main, o.cout), but.cout, ctx.prod, ctx.taux) - but.T;
    const risque = taille(main) > 7 ? 0.35 : 0;
    if (o.valeur + risque > but.score * retard * niveau.patience + 0.1) {
      const a = agir(ctx, o);
      if (a) return a;
    }
  }
  return null;
}
// Première route d'un projet de colonie : la poser tôt réserve l'emplacement.
const routeEnAvance = ({ main, niveau, j }, but) => (but.type === 'colonie' && but.routes.length && but.T <= niveau.avance && contient(main, COUTS.route)
  ? { type: 'construireRoute', joueur: j, arete: but.routes[0] } : null);
const distraitPour = (ctx, but) => ctx.niveau.distraction > 0 && but.valeur < 20
  && hasardDuTour(ctx, 'distraction') < ctx.niveau.distraction;

// Construction spéciale, entre deux tours : seulement ce que la main permet, sans échange ni carte jouée.
function jouerConstruction(ctx) {
  const { main, j } = ctx;
  const passer = { type: 'passer', joueur: j };
  const classes = classer(ctx, objectifs(ctx), main);
  const but = classes[0];
  if (!but || distraitPour(ctx, but)) return passer;
  if (contient(main, but.cout)) return agir(ctx, but) || passer;
  return routeEnAvance(ctx, but) || occasion(ctx, but, classes.slice(1)) || passer;
}

function jouerPrincipal(ctx) {
  const { vue, j, main, niveau } = ctx;
  const fin = { type: 'finTour', joueur: j };
  const objs = objectifs(ctx);
  const classes = classer(ctx, objs, main);
  const but = classes[0];

  const carte = jouerCarte(ctx, but, objs);
  if (carte) return carte;
  if (!but) return fin;
  if (distraitPour(ctx, but)) return fin;

  if (but.T === 0) {
    const a = agir(ctx, but);
    if (a) return a;
  }
  const petite = routeEnAvance(ctx, but) || occasion(ctx, but, classes.slice(1));
  if (petite) return petite;
  const offre = proposer(ctx, but);
  if (offre) return offre;
  // Trop de cartes : autant convertir un surplus avant qu'un 7 ne tombe.
  if (taille(main) > 7 && niveau.bruit < 0.5) {
    const a = echangeBanqueUtile(ctx, but);
    if (a) return a;
  }
  return fin;
}

// ---------------------------------------------------------------- cartes développement

function volParVoleur(ctx) {
  const { vue, j } = ctx;
  let perte = 0;
  for (const s of L.topo(vue).hexes[vue.voleur].sommets) {
    const b = vue.batiments[s];
    if (b?.j === j) perte += chances(vue, vue.voleur) * (b.t === 'ville' ? 2 : 1);
  }
  return perte;
}

function chevalierUtile(ctx, avantLancer) {
  const { vue, j, moi } = ctx;
  if (L.refusDev(vue, j, 'chevalier') !== null) return false;
  const rival = Math.max(MIN_ARMEE - 1, ...ctx.adversaires.map((k) => vue.joueurs[k].chevaliers));
  const prendArmee = vue.armee !== j && moi.chevaliers + 1 > rival;
  if (prendArmee && L.pointsTotaux(vue, j) + 2 >= vue.objectif) return true;
  if (volParVoleur(ctx) >= 3) return true;
  if (avantLancer) return false;
  return prendArmee || ctx.adversaires.some((k) => vue.joueurs[k].nbCartes > 0);
}

function jouerCarte(ctx, but, objs) {
  const { vue, j, main, moi, niveau } = ctx;
  if (vue.devJoueeCeTour || !moi.dev.some((c) => c.type !== 'point' && c.tour < vue.tour)) return null;
  if (niveau.distraction > 0 && hasardDuTour(ctx, 'carte') < niveau.distraction) return null;

  if (L.refusDev(vue, j, 'monopole') === null) {
    const mains = niveau.suivi ? estimerMains(vue) : null;
    const attendu = (r) => ctx.adversaires.reduce((s, k) => {
      if (mains) return s + mains[k][r];
      const p = production(vue, k, { sansVoleur: true });
      return s + vue.joueurs[k].nbCartes * (p[r] / Math.max(0.01, taille(p)));
    }, 0);
    const r = meilleur(RESSOURCES, (x) => attendu(x) * ctx.poids[x]);
    const n = Math.floor(attendu(r));
    const apres = { ...main, [r]: main[r] + n };
    const debloque = but && but.T > 0 && n >= 2 && attente(apres, but.cout, ctx.prod, ctx.taux) === 0;
    if (n >= 4 || (debloque && (n >= 3 || but.valeur > 20))) return { type: 'jouerMonopole', joueur: j, ressource: r };
  }

  if (but && but.T > 0 && L.refusDev(vue, j, 'innovation') === null) {
    const choix = [];
    let m = { ...main };
    for (let i = 0; i < Math.min(2, taille(vue.banque)); i++) {
      const possibles = RESSOURCES.filter((r) => vue.banque[r] - choix.filter((x) => x === r).length > 0);
      const r = meilleur(possibles, (x) => utilite(ctx, objs, { ...m, [x]: m[x] + 1 }));
      choix.push(r);
      m = { ...m, [r]: m[r] + 1 };
    }
    if (classer(ctx, objs, m)[0].T === 0) return { type: 'jouerInnovation', joueur: j, ressources: choix };
  }

  if (chevalierUtile(ctx, false)) return { type: 'jouerChevalier', joueur: j };

  if (L.refusDev(vue, j, 'routes') === null && objs.some((o) => o.routes.length > 0 && o.valeur > 0.8)) {
    return { type: 'jouerRoutes', joueur: j };
  }
  return null;
}

function poserRouteGratuite(ctx) {
  const { vue, j } = ctx;
  const projets = classer(ctx, objectifs(ctx).filter((o) => o.routes.length), ctx.main);
  const legales = L.aretesRoute(vue, j);
  const arete = projets.map((o) => o.routes[0]).find((a) => legales.includes(a))
    ?? prolongement(vue, j, 1).suite[0] ?? legales[0];
  return { type: 'construireRoute', joueur: j, arete };
}

// ---------------------------------------------------------------- échanges

const signature = (donne, recoit) => {
  const mettre = (lot) => RESSOURCES.map((r) => lot[r] || 0).join('');
  return `${mettre(donne)}>${mettre(recoit)}`;
};

function proposer(ctx, but) {
  const { vue, j, main, taux, niveau } = ctx;
  if (vue.offresCeTour > 0 || but.T === 0) return null;
  if (hasardDuTour(ctx, 'proposer') > niveau.propose) return null;
  // Jamais une offre déjà faite récemment.
  const recentes = new Set(vue.journal.filter((ev) => ev.t === 'offre' && ev.j === j).slice(-5)
    .map((ev) => signature(ev.donne, ev.recoit)));
  const mains = niveau.suivi ? estimerMains(vue) : null;
  const candidats = [];
  for (const recoit of RESSOURCES) {
    if (main[recoit] >= (but.cout[recoit] || 0)) continue;
    // Inutile de demander une ressource que personne d'intéressant ne semble avoir.
    const partenaire = ctx.adversaires.some((k) => vue.joueurs[k].nbCartes > 0 && !enDanger(ctx, k)
      && (!mains || mains[k][recoit] >= 0.6));
    if (!partenaire) continue;
    for (const donne of RESSOURCES) {
      const surplus = main[donne] - (but.cout[donne] || 0);
      if (donne === recoit) continue;
      for (const n of [1, 2]) {
        if (surplus < n || n >= taux[donne]) continue;
        const lotD = { [donne]: n };
        const lotR = { [recoit]: 1 };
        if (recentes.has(signature(lotD, lotR))) continue;
        const apres = attente(additionner(soustraire(main, lotD), lotR), but.cout, ctx.prod, taux);
        const gain = but.T - apres - (n - 1) * 1.5 + surplus * 0.1;
        if (but.T - apres >= 1) candidats.push({ donne: lotD, recoit: lotR, gain });
      }
    }
  }
  const c = meilleur(candidats, (x) => x.gain);
  // L'offre s'adresse toujours à toute la table ; le bot choisira ensuite avec qui conclure.
  return c && { type: 'proposerEchange', joueur: j, donne: c.donne, recoit: c.recoit };
}

function repondre(ctx) {
  const { vue, j, main, niveau } = ctx;
  const o = vue.offre;
  const reponse = (accepte) => ({ type: 'repondreEchange', joueur: j, accepte });
  if (!contient(main, o.recoit) || enDanger(ctx, o.de)) return reponse(false);
  const objs = objectifs(ctx);
  const apres = additionner(soustraire(main, o.recoit), o.donne);
  const gain = utilite(ctx, objs, apres) - utilite(ctx, objs, main);
  if (niveau.distraction > 0 && hasardDuTour(ctx, `rep${signature(o.donne, o.recoit)}`) < niveau.distraction) {
    return reponse(taille(o.donne) >= taille(o.recoit));
  }
  // Plus celui qui propose est menaçant, plus l'échange doit être intéressant.
  const seuil = 0.004 + 0.012 * niveau.anticipation * Math.max(0, menace(vue, o.de) - 1);
  return reponse(gain > seuil);
}

function conclure(ctx) {
  const { vue, j } = ctx;
  const partants = vue.offre.cibles.filter((k) => vue.offre.reponses[k] === true && !enDanger(ctx, k));
  if (partants.length === 0) return { type: 'annulerEchange', joueur: j };
  return { type: 'conclureEchange', joueur: j, avec: meilleur(partants, (k) => -menace(vue, k)) };
}

// ---------------------------------------------------------------- voleur et défausse

function defausser(ctx) {
  const { vue, j, niveau } = ctx;
  const cartes = Object.fromEntries(RESSOURCES.map((r) => [r, 0]));
  let main = { ...ctx.main };
  const objs = niveau.bruit < 0.5 ? objectifs(ctx) : null;
  for (let i = 0; i < vue.defausses[j]; i++) {
    const dispo = RESSOURCES.filter((r) => main[r] > 0);
    const r = objs
      ? meilleur(dispo, (x) => utilite(ctx, objs, { ...main, [x]: main[x] - 1 }) + main[x] * 0.002)
      : meilleur(dispo, (x) => main[x] + ctx.alea.reel() * 2);
    cartes[r] += 1;
    main = { ...main, [r]: main[r] - 1 };
  }
  return { type: 'defausser', joueur: j, cartes };
}

function deplacerVoleur(ctx) {
  const { vue, j, niveau, alea } = ctx;
  const t = L.topo(vue);
  const fatigue = lassitude(vue, j);
  const note = (h) => {
    let v = 0;
    const victimes = new Set();
    for (const s of t.hexes[h].sommets) {
      const b = vue.batiments[s];
      if (!b) continue;
      const poids = chances(vue, h) * (b.t === 'ville' ? 2 : 1);
      if (b.j === j) v -= poids * 1.6;
      else {
        v += poids * menace(vue, b.j) * fatigue[b.j];
        if (vue.joueurs[b.j].nbCartes > 0) victimes.add(b.j);
      }
    }
    for (const k of victimes) v += 1.5 * menace(vue, k) * fatigue[k];
    return v * (1 + niveau.bruit * (alea.reel() - 0.5) * 2) + alea.reel() * 0.01;
  };
  return { type: 'deplacerVoleur', joueur: j, hex: meilleur(L.hexesVoleur(vue), note) };
}

function voler(ctx) {
  const { vue, j, niveau, alea } = ctx;
  const fatigue = lassitude(vue, j);
  const but = niveau.suivi ? classer(ctx, objectifs(ctx), ctx.main)[0] : null;
  const mains = but ? estimerMains(vue) : null;
  const note = (k) => {
    let v = menace(vue, k) * fatigue[k] * Math.sqrt(Math.min(6, vue.joueurs[k].nbCartes));
    if (but) {
      const utiles = RESSOURCES.filter((r) => ctx.main[r] < (but.cout[r] || 0));
      const part = utiles.reduce((s, r) => s + mains[k][r], 0) / Math.max(1, vue.joueurs[k].nbCartes);
      v *= 1 + part * 0.5;
    }
    return v * (1 + niveau.bruit * (alea.reel() - 0.5)) + alea.reel() * 0.01;
  };
  return { type: 'voler', joueur: j, cible: meilleur(vue.victimes, note) };
}

// ---------------------------------------------------------------- mise en place

function placerColonie(ctx) {
  const { vue, j, niveau, alea } = ctx;
  const t = L.topo(vue);
  const libres = L.sommetsColonie(vue, j);
  const base = new Map(libres.map((s) => [s, valeurSommet(ctx, s)]));
  const mesNumeros = new Set(Object.entries(vue.batiments).filter(([, b]) => b.j === j)
    .flatMap(([s]) => t.sommets[s].hexes.map((h) => vue.plateau.jetons[h])));
  const s = meilleur(libres, (x) => {
    let v = base.get(x);
    v += 0.25 * new Set(t.sommets[x].hexes.map((h) => vue.plateau.jetons[h])
      .filter((n) => n !== null && !mesNumeros.has(n))).size;
    if (niveau.anticipation > 0) {
      // Possibilités d'extension à deux routes de là.
      const suites = t.sommets[x].voisins.flatMap((n) => t.sommets[n].voisins)
        .filter((y) => y !== x && base.has(y)).map((y) => base.get(y)).sort((a, b) => b - a);
      v += niveau.anticipation * 0.08 * ((suites[0] || 0) + (suites[1] || 0));
    }
    return v * (1 + niveau.bruit * 0.6 * (alea.reel() - 0.5)) + alea.reel() * 0.01;
  });
  return { type: 'construireColonie', joueur: j, sommet: s };
}

function placerRoute(ctx) {
  const { vue, j, niveau, alea } = ctx;
  const t = L.topo(vue);
  const depart = vue.placement.dernierSommet;
  const arete = meilleur(L.aretesRoute(vue, j), (a) => {
    const v = autreBout(t.aretes[a], depart);
    const suites = t.sommets[v].voisins.filter((s) => s !== depart && L.distanceRespectee(vue, s));
    const note = Math.max(0, ...suites.map((s) => valeurSommet(ctx, s))) + 0.1 * suites.length;
    return note * (1 + niveau.bruit * (alea.reel() - 0.5)) + alea.reel() * 0.01;
  });
  return { type: 'construireRoute', joueur: j, arete };
}

// ---------------------------------------------------------------- entrée principale

export function decider(vue, j, nomNiveau, alea) {
  const ctx = contexte(vue, j, nomNiveau, alea);
  switch (vue.phase) {
    case 'placementColonie': return placerColonie(ctx);
    case 'placementRoute': return placerRoute(ctx);
    case 'lancer':
      return chevalierUtile(ctx, true) && ctx.niveau.distraction < 0.2
        ? { type: 'jouerChevalier', joueur: j } : { type: 'lancer', joueur: j };
    case 'defausse': return defausser(ctx);
    case 'voleur': return deplacerVoleur(ctx);
    case 'vol': return voler(ctx);
    case 'routesGratuites': return poserRouteGratuite(ctx);
    case 'echange': return vue.offre.de === j ? conclure(ctx) : repondre(ctx);
    case 'principal': return jouerPrincipal(ctx);
    case 'construction': return jouerConstruction(ctx);
    default: throw new Error(`Phase inattendue : ${vue.phase}`);
  }
}
