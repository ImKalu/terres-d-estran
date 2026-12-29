export const RESSOURCES = ['bois', 'terre', 'betail', 'cereales', 'minerais'];

export const COUTS = {
  route: { bois: 1, terre: 1 },
  bateau: { bois: 1, betail: 1 },
  colonie: { bois: 1, terre: 1, betail: 1, cereales: 1 },
  ville: { minerais: 3, cereales: 2 },
  developpement: { betail: 1, cereales: 1, minerais: 1 },
};

export const MIN_ROUTE_LONGUE = 5;
export const MIN_ARMEE = 3;
export const LIMITE_MAIN = 7;

// Nombre de combinaisons de deux dés, sur 36, pour chaque total.
export const CHANCES = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };

export const lotVide = () => ({ bois: 0, terre: 0, betail: 0, cereales: 0, minerais: 0 });
export const taille = (lot) => RESSOURCES.reduce((s, r) => s + (lot[r] || 0), 0);
export const contient = (main, lot) => RESSOURCES.every((r) => main[r] >= (lot[r] || 0));
