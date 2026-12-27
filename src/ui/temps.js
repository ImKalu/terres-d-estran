// Rythme du jeu. Toutes les durées sont écrites pour la vitesse normale, puis multipliées.
export const VITESSES = {
  lente: { nom: 'Lente', facteur: 1.6 },
  normale: { nom: 'Normale', facteur: 1 },
  rapide: { nom: 'Rapide', facteur: 0.45 },
  instantanee: { nom: 'Instantanée', facteur: 0 },
};

// Attente avant qu'un bot n'agisse, selon ce qu'il s'apprête à faire (en millisecondes).
export const REFLEXION = {
  placementColonie: 900, placementRoute: 700, lancer: 800, principal: 1250, routesGratuites: 900,
  voleur: 1100, vol: 800, defausse: 700, echange: 950, construction: 600,
};
export const LECTURE_OFFRE = 4000; // temps laissé pour lire une offre qu'on ne peut pas accepter
export const LECTURE_RESULTAT = 2000; // résultat d'un échange affiché avant de continuer

// Construction hors tour : sans un geste de ma part au bout de ce délai, je passe.
export const DELAI_CONSTRUCTION = 9000;

export const APPEL = 1900; // message « C'est à votre tour » au milieu de l'écran

export const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
export const mouvementReduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
