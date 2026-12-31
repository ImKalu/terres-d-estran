// Un salon : une partie à plusieurs, du rassemblement des joueurs jusqu'à la revanche. Lui seul connaît l'état complet,
// tire les dés et valide les actions. Rien ici ne dépend de la machine : l'hôte fournit l'heure, le hasard et la sauvegarde.
//
// Une partie commencée doit toujours pouvoir se finir :
// - l'état est enregistré avant d'être annoncé, donc un redémarrage du serveur ne perd rien ;
// - une action porte un numéro : renvoyée après une coupure, elle n'est jamais jouée deux fois ;
// - un joueur absent garde sa place ; passé un délai, un bot joue pour lui jusqu'à son retour ;
// - quand plus personne n'est là, la partie attend.
import { creerPartie, appliquer, vue } from '../moteur/moteur.js';
import { SCENARIOS, scenarioPour } from '../plateau/base.js';
import * as L from '../moteur/lecture.js';
import { jouerBot } from '../bots/pilote.js';
import { REFLEXION } from '../ui/temps.js';
import { COULEURS_JOUEURS } from '../ui/icones.js';

const NOMS_BOTS = ['Maëlle', 'Gaspard', 'Oriane', 'Yann', 'Lise'];
const NIVEAUX = ['debutant', 'moyen', 'fort'];
const TEINTES = ['bleu', 'blanc', 'carmin', 'noir', 'orange', 'turquoise', 'violet', 'citron', 'rose'];
const MAX_NUMEROS = 40; // dernières actions retenues par joueur, pour reconnaître un renvoi
// Temps de jeu, en millisecondes : un tour, un tour sans dés, et ce qu'on demande aux autres (offre, défausse, or).
const TEMPS = { tour: 60000, jumele: 15000, reponse: 20000 };
const ANIMATIONS = 9000; // un bot attend que les écrans aient fini, mais jamais plus longtemps que cela

const OPTIONS = { marins: false, joueurs: 4, objectif: 10, objectifMarins: 14, niveau: 'moyen' };
export const nouveauSalon = (code) => ({ code, options: { ...OPTIONS }, places: [], etat: null, niveaux: [], n: 0 });

const propre = (nom) => String(nom ?? '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Joueur';

export class Salon {
  constructor(donnees, { alea, sauver, rythme = 1, delaiReleve = 60000, maintenant = Date.now, temps = TEMPS }) {
    Object.assign(this, { d: donnees, alea, sauver, rythme, delaiReleve, maintenant, temps });
    this.chronos = new Map(); // joueur et genre -> { cle, total, reste, depuis } ; ne court que quand c'est à lui
    this.vuChronos = '';
    this.liens = new Map(); // jeton -> { envoyer, fermer, journal, vu }
    this.compteur = {};
    this.minuterie = null;
    this.change = maintenant();
    // Au redémarrage, tout le monde est à reconnecter : le délai repart de zéro.
    for (const p of donnees.places) p.absentDepuis = this.change;
  }

  // ---------------------------------------------------------------- présence

  // envoyer(message) et fermer(motif) viennent du transport. Renvoie une erreur lisible, ou null.
  entrer({ jeton, nom, couleur }, envoyer, fermer) {
    if (typeof jeton !== 'string' || jeton.length < 16 || jeton.length > 80) return 'Appareil non reconnu.';
    let place = this.d.places.find((p) => p.jeton === jeton);
    if (!place) {
      if (this.d.etat) return 'Cette partie a déjà commencé.';
      if (this.d.places.length >= 6) return 'Ce salon est complet.';
      place = { jeton, nom: '', couleur: '', numeros: [] };
      this.d.places.push(place);
      this.d.options.joueurs = Math.max(this.d.options.joueurs, this.d.places.length);
    }
    if (!this.d.etat) {
      place.nom = propre(nom);
      place.couleur = this.couleurLibre(couleur, place);
    }
    this.liens.get(jeton)?.fermer('ailleurs'); // le même appareil ouvert deux fois : le dernier l'emporte
    place.absentDepuis = null;
    this.liens.set(jeton, { envoyer, fermer, journal: 0, vu: -1 });
    this.enregistrer();
    this.annoncer();
    if (this.d.etat) this.envoyerEtat(place);
    this.vuChronos = '';
    this.avancer();
    return null;
  }

  sortir(jeton, envoyer) {
    if (this.liens.get(jeton)?.envoyer !== envoyer) return; // déjà remplacé par une nouvelle connexion
    this.liens.delete(jeton);
    const place = this.d.places.find((p) => p.jeton === jeton);
    if (place) place.absentDepuis = this.maintenant();
    this.annoncer();
    this.avancer();
  }

  couleurLibre(voulue, place) {
    const prises = this.d.places.filter((p) => p !== place).map((p) => p.couleur);
    return [voulue, ...TEINTES].find((c) => Object.hasOwn(COULEURS_JOUEURS, c) && !prises.includes(c));
  }

  // L'hôte est le premier arrivé encore présent.
  hote() { return this.d.places.find((p) => this.liens.has(p.jeton)) ?? this.d.places[0]; }

  // ---------------------------------------------------------------- messages d'un joueur

  recevoir(jeton, m) {
    const place = this.d.places.find((p) => p.jeton === jeton);
    const lien = this.liens.get(jeton);
    if (!place || !lien) return;
    if (m.t === 'vu') { if (Number.isInteger(m.n)) lien.vu = m.n; this.avancer(); } else if (m.t === 'action') this.agir(place, lien, m);
    else if (m.t === 'options' && !this.d.etat && place === this.hote()) this.regler(m.options ?? {});
    else if (m.t === 'commencer' && !this.d.etat && place === this.hote()) this.commencer();
    else if ((m.t === 'rejouer' && this.d.etat?.phase === 'fin') || (m.t === 'arreter' && this.d.etat && place === this.hote())) {
      this.d.etat = null; // tout le monde revient au salon
      this.enregistrer();
      this.annoncer();
      this.avancer();
    } else if (m.t === 'quitter' && !this.d.etat) {
      this.d.places = this.d.places.filter((p) => p !== place);
      this.liens.delete(jeton);
      lien.fermer('quitte');
      this.enregistrer();
      this.annoncer();
    }
  }

  regler(o) {
    const { options } = this.d;
    if (typeof o.marins === 'boolean') options.marins = o.marins;
    if ([3, 4, 5, 6].includes(o.joueurs)) options.joueurs = Math.max(o.joueurs, this.d.places.length);
    if (NIVEAUX.includes(o.niveau)) options.niveau = o.niveau;
    const cle = options.marins ? 'objectifMarins' : 'objectif';
    const { min, max } = SCENARIOS[scenarioPour(options.joueurs, options.marins)].objectif;
    if (Number.isInteger(o.objectif)) options[cle] = Math.min(max, Math.max(min, o.objectif));
    this.enregistrer();
    this.annoncer();
  }

  commencer() {
    const { options, places } = this.d;
    const bots = NOMS_BOTS.filter((nom) => !places.some((p) => p.nom === nom)).slice(0, options.joueurs - places.length);
    const libres = TEINTES.filter((c) => !places.some((p) => p.couleur === c));
    this.d.niveaux = [...places.map(() => null), ...bots.map(() => options.niveau)];
    this.d.etat = creerPartie({
      joueurs: [...places.map(({ nom, couleur }) => ({ nom, couleur })), ...bots.map((nom, i) => ({ nom, couleur: libres[i] }))],
      objectif: options.marins ? options.objectifMarins : options.objectif, marins: options.marins,
    }, this.alea);
    for (const p of places) p.numeros = [];
    for (const lien of this.liens.values()) lien.journal = 0;
    this.compteur = {};
    this.chronos.clear();
    this.publier();
  }

  agir(place, lien, { id, action }) {
    if (typeof id !== 'string' || id.length > 60) return;
    if (!this.d.etat) { lien.envoyer({ t: 'refus', id, erreur: 'La partie n’a pas commencé.' }); return; }
    if (place.numeros.includes(id)) { lien.envoyer({ t: 'recu', id }); this.envoyerEtat(place); return; }
    // Le joueur ne choisit pas au nom de qui il agit : c'est toujours sa propre place.
    let r;
    try { r = appliquer(this.d.etat, { ...action, joueur: this.d.places.indexOf(place) }, this.alea); } catch { r = { ok: false, erreur: 'Action impossible.' }; }
    if (!r.ok) { lien.envoyer({ t: 'refus', id, erreur: r.erreur }); return; }
    place.numeros = [...place.numeros, id].slice(-MAX_NUMEROS);
    this.d.etat = r.etat;
    this.publier(() => lien.envoyer({ t: 'recu', id }));
  }

  // ---------------------------------------------------------------- annonces

  enregistrer() { this.sauver(this.d); }

  // Enregistrer d'abord : ce qui a été confirmé ou montré ne peut plus se perdre.
  publier(confirmer) {
    this.d.n += 1;
    this.change = this.maintenant();
    this.enregistrer();
    confirmer?.();
    this.annoncer();
    for (const place of this.d.places) this.envoyerEtat(place);
    this.avancer();
  }

  // Ce que tout le monde sait du salon. Les jetons, qui prouvent l'identité, n'en sortent jamais.
  annoncer() {
    const { code, options, places, etat } = this.d;
    const hote = this.hote();
    places.forEach((p, i) => this.liens.get(p.jeton)?.envoyer({
      t: 'salon', code, options, enJeu: Boolean(etat), delai: this.delaiReleve, moi: i, hote: p === hote,
      places: places.map((x) => ({ nom: x.nom, couleur: x.couleur, present: this.liens.has(x.jeton), hote: x === hote,
        releve: this.liens.has(x.jeton) ? null : Math.max(0, this.delaiReleve - (this.maintenant() - x.absentDepuis)) })),
    }));
  }

  // Chacun reçoit sa vue filtrée, et seulement les lignes du journal qu'il n'a pas encore.
  envoyerEtat(place) {
    const lien = this.liens.get(place.jeton);
    if (!lien || !this.d.etat) return;
    const { journal, ...etat } = vue(this.d.etat, this.d.places.indexOf(place));
    if (etat.phase === 'fin') etat.joueurs = etat.joueurs.map((p, i) => ({ ...p, dev: this.d.etat.joueurs[i].dev })); // on abat ses cartes
    lien.envoyer({ t: 'etat', n: this.d.n, etat, depuis: lien.journal, journal: journal.slice(lien.journal), niveaux: this.d.niveaux });
    lien.journal = journal.length;
  }

  // ---------------------------------------------------------------- bots et relève

  // Le temps de chacun. Il s'arrête pendant les animations, quand on attend la réponse d'un autre, ou si tout le monde est parti.
  compter() {
    const { etat: e, places } = this.d;
    const t = this.maintenant();
    const courent = new Map();
    const montre = [];
    let bientot = Infinity;
    if (e && e.phase !== 'fin' && this.liens.size) {
      const animation = this.change + ANIMATIONS * this.rythme;
      for (const j of L.joueursAttendus(e)) {
        if (!places[j]) continue;
        const sien = j === e.actif;
        const genre = sien ? (e.speciale ? 'jumele' : 'tour') : 'reponse';
        const nom = `${j}${sien}`;
        const cle = sien ? `${e.tour}${genre}${e.placement?.index ?? ''}` : `${e.tour}${e.phase}${e.offresCeTour}${e.journal.findLast((x) => x.t === 'des')?.n}`;
        if (this.chronos.get(nom)?.cle !== cle) this.chronos.set(nom, { cle, total: this.temps[genre], reste: this.temps[genre], depuis: null });
        const lien = this.liens.get(places[j].jeton);
        const pret = !lien || lien.vu >= this.d.n || t >= animation;
        if (pret) { courent.set(nom, j); montre.push(nom); } else bientot = Math.min(bientot, animation);
      }
    }
    for (const [nom, c] of this.chronos) {
      if (c.depuis !== null) c.reste -= t - c.depuis;
      c.depuis = courent.has(nom) ? t : null;
    }
    const signature = montre.map((nom) => nom + this.chronos.get(nom).cle).join();
    if (signature !== this.vuChronos) {
      this.vuChronos = signature;
      const liste = montre.map((nom) => ({ j: courent.get(nom), reste: Math.max(0, this.chronos.get(nom).reste), total: this.chronos.get(nom).total }));
      for (const lien of this.liens.values()) lien.envoyer({ t: 'chrono', liste });
    }
    const echeances = [...courent].map(([nom, j]) => ({ j, quand: t + this.chronos.get(nom).reste }));
    return { echeances, bientot };
  }

  // Temps écoulé : on finit le tour sans rien dépenser à la place du joueur. Un choix obligatoire (placer une colonie,
  // défausser, déplacer le voleur…) est fait par un bot ; une offre sans réponse est refusée.
  ecourter(j) {
    const { etat: e } = this.d;
    const simple = { principal: 'finTour', construction: 'passer' }[e.phase] ?? (e.phase === 'echange' && (e.offre.de === j ? 'annulerEchange' : 'repondreEchange'));
    this.liens.get(this.d.places[j].jeton)?.envoyer({ t: 'temps' });
    if (!simple) return jouerBot(e, j, 'moyen', this.alea, this.compteur).etat;
    return appliquer(e, { type: simple, joueur: j, accepte: false }, this.alea).etat;
  }

  avancer() {
    clearTimeout(this.minuterie);
    const { echeances, bientot } = this.compter();
    const { etat, places, niveaux } = this.d;
    if (!etat || etat.phase === 'fin' || this.liens.size === 0) return;
    const maintenant = this.maintenant();
    let quand = Infinity;
    let joueur = null;
    for (const j of L.joueursAttendus(etat)) {
      const place = places[j];
      if (place && this.liens.has(place.jeton)) continue;
      const pret = place ? place.absentDepuis + this.delaiReleve : 0;
      if (pret < quand) { quand = pret; joueur = j; }
    }
    const fin = echeances.reduce((a, b) => (b.quand < (a?.quand ?? Infinity) ? b : a), null);
    const relever = () => jouerBot(this.d.etat, joueur, niveaux[joueur] ?? 'moyen', this.alea, this.compteur);
    const ecransPrets = [...this.liens.values()].every((l) => l.vu >= this.d.n);
    const calme = ecransPrets ? this.change : this.change + ANIMATIONS * this.rythme;
    if (joueur !== null) quand = Math.max(quand, calme + REFLEXION[etat.phase] * this.rythme, maintenant + (ecransPrets ? 250 * this.rythme : 0));
    const prochain = Math.min(quand, fin?.quand ?? Infinity, bientot);
    if (prochain === Infinity) return;
    this.minuterie = setTimeout(() => {
      if (prochain === quand) {
        const r = relever();
        if (r.incident) console.warn('Bot rattrapé :', r.incident);
        this.d.etat = r.etat;
      } else if (prochain === fin?.quand) this.d.etat = this.ecourter(fin.j);
      else { this.avancer(); return; } // les animations ont assez duré : le temps se met à courir
      this.publier();
    }, Math.max(0, prochain - maintenant));
  }

  arreter() { clearTimeout(this.minuterie); }
}
