// Joue des parties à plusieurs avec un réseau détestable : messages perdus, coupures, renvois, serveur redémarré.
import { Salon, nouveauSalon } from '../src/serveur/salon.js';
import { aleaGraine } from '../src/moteur/alea.js';
import { anomalies, vue } from '../src/moteur/moteur.js';
import { joueursAttendus } from '../src/moteur/lecture.js';
import { decider } from '../src/bots/bot.js';
import { actionDeSecours } from '../src/bots/pilote.js';

export async function partieChahutee({ graine, humains = 2, joueurs = 4, marins = false, chaos = 0.04, limite = 60000, temps = { tour: 400, jumele: 200, reponse: 200 }, endormi = 0 }) {
  const al = aleaGraine(graine);
  const chance = (p) => al.reel() < p;
  const bilan = { coupures: 0, redemarrages: 0, renvois: 0, triches: 0, fautes: [] };
  let disque = JSON.stringify(nouveauSalon('TEST'));
  const reglages = { alea: al, rythme: 0, delaiReleve: 15, temps, sauver: (d) => { disque = JSON.stringify(d); } };
  let salon = new Salon(JSON.parse(disque), reglages);

  const clients = Array.from({ length: humains }, (_, i) => ({ jeton: `jeton-secret-numero-${i}`, i, attente: null, journal: [], etat: null, tour: {}, n: 0 }));
  const connecter = (c) => {
    const lien = { ouvert: true };
    c.lien = lien;
    c.envoyer = (m) => {
      if (!lien.ouvert) return;
      const brut = JSON.stringify(m); // ce qui passe vraiment sur le réseau
      if (brut.includes('jeton-secret')) bilan.fautes.push('un jeton a fuité');
      setImmediate(() => { if (lien.ouvert) recevoir(c, JSON.parse(brut)); });
    };
    const erreur = salon.entrer({ jeton: c.jeton, nom: `J${c.i}`, couleur: 'bleu' }, c.envoyer, () => { lien.ouvert = false; });
    if (erreur) bilan.fautes.push(erreur);
    if (c.attente) { bilan.renvois += 1; salon.recevoir(c.jeton, c.attente); }
  };
  const couper = (c, retour) => {
    if (!c.lien.ouvert) return;
    bilan.coupures += 1;
    c.lien.ouvert = false;
    const [s, e] = [salon, c.envoyer];
    s.sortir(c.jeton, e);
    setTimeout(() => { if (!c.lien.ouvert) connecter(c); }, retour);
  };
  const recevoir = (c, m) => {
    if ((m.t === 'recu' || m.t === 'refus') && m.id === c.attente?.id) c.attente = null;
    if (m.t !== 'etat') return;
    const { etat } = m;
    if (etat.pioche !== null || (etat.phase !== 'fin' && etat.joueurs.some((p) => p.id !== c.i && (p.ressources || p.dev)))
      || m.journal.some((ev) => ev.prive && !ev.prive.joueurs.includes(c.i))) bilan.fautes.push('une carte cachée a fuité');
    c.journal = c.journal.slice(0, m.depuis).concat(m.journal);
    if (c.journal.some((ev, k) => ev.n !== k)) bilan.fautes.push('journal troué');
    etat.journal = c.journal;
    c.etat = etat;
    salon.recevoir(c.jeton, { t: 'vu', n: m.n });
    jouer(c);
  };
  const jouer = (c) => {
    if (chance(endormi)) return; // devant son écran, mais il ne fait rien
    if (c.attente || !c.lien.ouvert || !joueursAttendus(c.etat).includes(c.i)) return;
    if (chance(0.03)) { // jouer à la place d'un autre : refusé, ou compté comme ma propre action
      bilan.triches += 1;
      const avant = salon.d.etat;
      salon.recevoir(c.jeton, { t: 'action', id: `triche${bilan.triches}`, action: { type: 'finTour', joueur: (c.i + 1) % joueurs, des: [6, 6] } });
      if (salon.d.etat !== avant && salon.d.etat.journal.slice(avant.journal.length).some((ev) => ev.t === 'des' )) bilan.fautes.push('dés choisis par un joueur');
      if (salon.d.etat !== avant) return;
    }
    const cle = `${c.etat.tour}${c.etat.phase === 'construction'}`;
    if (c.tour.cle !== cle) c.tour = { cle, n: 0 };
    let action;
    try { action = (c.tour.n += 1) < 30 ? decider(c.etat, c.i, 'moyen', al) : null; } catch { action = null; }
    action ??= actionDeSecours(c.etat, c.i);
    c.attente = { t: 'action', id: `${c.i}-${c.n += 1}`, action };
    if (chance(chaos)) { couper(c, al.entier(30)); return; } // partie avant l'envoi
    const { attente } = c;
    if (chance(chaos)) c.lien.ouvert = false; // jouée, mais la confirmation se perd
    salon.recevoir(c.jeton, attente);
    if (!c.lien.ouvert) { c.lien.ouvert = true; couper(c, al.entier(30)); }
    if (chance(chaos)) salon.recevoir(c.jeton, attente); // reçue deux fois
  };
  const vivant = setInterval(() => { if (salon.d.etat?.phase !== 'fin') for (const c of clients) if (c.etat && c.lien.ouvert) jouer(c); }, 20);

  clients.forEach(connecter);
  salon.recevoir(clients[0].jeton, { t: 'options', options: { joueurs, marins } });
  salon.recevoir(clients[0].jeton, { t: 'commencer' });
  const debut = Date.now();
  while (salon.d.etat.phase !== 'fin') {
    await new Promise((r) => { setTimeout(r, 5); });
    if (Date.now() - debut > limite) { bilan.fautes.push(`pas finie : ${salon.d.etat.phase}, tour ${salon.d.etat.tour}`); break; }
    if (chance(chaos / 4)) { // panne de courant : seul le disque survit
      bilan.redemarrages += 1;
      salon.arreter();
      for (const c of clients) c.lien.ouvert = false;
      const avant = salon.d.n;
      salon = new Salon(JSON.parse(disque), reglages);
      if (salon.d.n !== avant) bilan.fautes.push('une action annoncée a été perdue');
      for (const c of clients) setTimeout(() => { if (!c.lien.ouvert) connecter(c); }, al.entier(30));
    }
    if (chance(chaos / 6)) couper(clients[al.entier(humains)], 60 + al.entier(100)); // assez long pour la relève
  }
  clearInterval(vivant);
  await new Promise((r) => { setTimeout(r, 180); });
  salon.arreter();
  bilan.fautes.push(...anomalies(salon.d.etat));
  for (const c of clients) if (JSON.stringify(c.journal) !== JSON.stringify(vue(salon.d.etat, c.i).journal)) bilan.fautes.push(`journal de J${c.i} différent`);
  return { ...bilan, fautes: [...new Set(bilan.fautes)], tour: salon.d.etat.tour, actions: salon.d.n };
}

if (process.argv[1]?.endsWith('banc-multi.mjs')) {
  const [debut, nombre] = process.argv.slice(2).map(Number);
  const total = { parties: 0, finies: 0, coupures: 0, redemarrages: 0, renvois: 0, triches: 0, actions: 0 };
  for (let i = debut; i < debut + nombre; i++) {
    const joueurs = 3 + (i % 4);
    const r = await partieChahutee({ graine: i, joueurs, humains: 1 + (i % joueurs), marins: i % 3 === 0, chaos: 0.02 + (i % 5) * 0.02 });
    total.parties += 1;
    if (r.fautes.length) console.log(`graine ${i} :`, r.fautes); else total.finies += 1;
    for (const k of ['coupures', 'redemarrages', 'renvois', 'triches', 'actions']) total[k] += r[k];
  }
  console.log(JSON.stringify(total));
}
