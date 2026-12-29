// Réglages des trois niveaux. Un seul programme de décision, plus ou moins lucide.
export const NIVEAUX = {
  debutant: {
    nom: 'Débutant',
    bruit: 0.9,          // imprécision des estimations (0 = parfait)
    distraction: 0.3,    // probabilité de laisser passer une bonne occasion
    ports: 0,            // attention portée aux ports
    anticipation: 0,     // regarde les emplacements suivants, la concurrence
    suivi: false,        // retient les cartes gagnées par chacun
    propose: 0.25,       // probabilité de proposer un échange quand il en a l'usage
    prudence: 1,         // refuse d'aider un joueur à N points ou moins de l'objectif
    poidsAttente: 0.6,   // préférence pour ce qui est bientôt payable
    avance: 10,          // pose la première route d'un projet jusqu'à N lancers à l'avance
    patience: 1.1,       // réticence à dépenser pour autre chose que le but principal
    pleine: 7,           // au-delà de N cartes en main, dépense ou change à la banque
    large: 0.1,          // Marins : envie de s'installer face aux petites îles
    pirate: 1,           // Marins : envie de gêner les bateaux des autres
  },
  moyen: {
    nom: 'Moyen',
    bruit: 0.3, distraction: 0.06, ports: 0.6, anticipation: 0.4, suivi: false, propose: 0.5, prudence: 2,
    poidsAttente: 0.7, avance: 10, patience: 0.8, pleine: 7, large: 0.25, pirate: 2,
  },
  fort: {
    nom: 'Fort',
    bruit: 0, distraction: 0, ports: 1, anticipation: 1, suivi: true, propose: 0.9, prudence: 3,
    poidsAttente: 1.4, avance: 10, patience: 0.15, pleine: 7, large: 0.25, pirate: 2,
  },
};
