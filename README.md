# Terres d'Estran

Jeu de plateau pour 1 joueur contre 2 à 5 bots, hors connexion. À 5 ou 6 joueurs, l'île s'agrandit.

**Jouer en ligne : https://imkalu.github.io/terres-d-estran/**

![Icône du jeu](src/web/icone-192.png)

## Jouer
### Sur téléphone
Ouvre l'adresse ci-dessus, puis installe le jeu : sur iPhone, dans Safari, **Partager** puis **Sur l'écran
d'accueil** (selon la version, Partager est dans le menu à gauche de l'adresse, et la suite sous **En voir plus**) ;
sur Android, **Installer le jeu**. Il s'ouvre ensuite en plein écran et marche hors connexion une
fois chargé. La musique (11,5 Mo) est téléchargée au premier lancement, sauf si elle est coupée.

### Sur ordinateur
La même adresse, ou le fichier `Terres d'Estran.html` créé par `npm run assembler` : un double-clic suffit, tout est
dedans. La partie se sauvegarde après chaque action et reprend à la réouverture, dans le même navigateur. La
sauvegarde ne passe pas d'un appareil à l'autre. Évite d'ouvrir le jeu dans deux onglets à la fois.

### En jeu
- **Construire :** pendant ton tour, les emplacements que tu peux payer s'affichent sur le plateau. Un premier
  clic fait flotter la pièce, un second au même endroit la pose. Cliquer ailleurs, ou Échap, annule. Même principe
  pour le voleur. La carte posée près du plateau rappelle tous les coûts : clique dessus pour l'agrandir.
- **Commandes :** le gros bouton vert, au centre, lance les dés puis finit le tour. Autour de lui, l'échange et les
  constructions gardent leur place ; une commande éteinte dit pourquoi quand on la touche.
- **Échanger :** une ligne par ressource. Flèche rouge vers le haut : tu la donnes ; flèche verte vers le bas : tu la
  reçois. Les offres des autres se lisent pareil. Celui qui propose choisit ensuite avec qui conclure. Si tout le monde refuse la tienne, **Réinitialiser** permet d'en composer une autre.
- **À 5 ou 6 joueurs :** après chaque tour, les autres joueurs peuvent construire hors tour ou acheter une carte
  développement, avec ce qu'ils ont en main, sans échanger ni jouer de carte. Le jeu ne te le propose que si tu as de
  quoi construire et que ta main a changé depuis ton dernier refus. Un anneau se vide autour du bouton : sans geste de
  ta part, tu passes ; le moindre geste l'arrête.
- **Ports :** le symbole indique la ressource échangée à 2 contre 1 ; un bateau, toutes à 3 contre 1. Les taux qui
  s'appliquent à toi sont rappelés dans la fenêtre d'échange.
- **Voleur :** quand tu dois le déplacer, il flotte et suit la souris de tuile en tuile.
- **Sur téléphone :** pince pour zoomer, glisse pour te déplacer, touche les plaques des joueurs pour voir leurs compteurs, puis les compteurs d'un joueur pour ses pièces ; vitesse, son,
  journal et statistiques sont dans le menu ☰. Appuyer juste à côté d'un emplacement choisit le plus proche.
- **Vue :** à plat ou 3D légère (cube en haut à droite, ou touche 3). Molette pour zoomer, glisser pour se déplacer
  une fois zoomé, touche 0 pour recentrer. Le viseur (touche F) rapproche la vue de chaque pose, la tienne comme celles des autres.
- **Son :** musique et effets se coupent séparément, sur l'écran de départ ou pendant la partie (touche M : tout).
- **Raccourcis :** Espace lance les dés, T termine le tour, R C V D construisent, E ouvre les échanges, O / N
  répondent à une offre, Entrée valide, Échap annule. La liste complète est dans l'aide (touche H).
- **Menu ☰ :** vitesse (Lente, Normale, Rapide, Instantanée), zoom, aide, statistiques, et **Accueil** pour revenir à
  l'écran de départ ; la partie en cours reste disponible.
- **Réserves :** sur ordinateur, clique sur la plaque d'un joueur pour voir les pièces qui lui restent.
- **Nombre de joueurs :** sur l'écran de départ, touche un bot pour changer son niveau ou le laisser à l'écart.

## Dossiers
- `src/plateau/` : description des deux plateaux en données (cases, terrains, jetons, ports) et tirage au sort
- `src/moteur/` : règles, sans affichage ; valide chaque action, humaine ou bot
- `src/bots/` : décisions, trois niveaux réglables dans `niveaux.js`, pilote qui empêche tout blocage
- `src/ui/` : dessins, panneaux, animations (`scenes.js`), durées (`temps.js`), sauvegarde
- `src/ui/police/` : Fredoka, sous licence libre OFL (`OFL.txt`), intégrée au jeu à l'assemblage
- `src/web/` : icônes, manifeste et fonctionnement hors connexion de la version en ligne
- `docs/` : version en ligne, produite par l'assemblage et servie par GitHub Pages
- `sons/jeu/` : sons coupés et harmonisés, `sons/PROVENANCE.md` : leur origine
- `tests/` : tests des règles et simulations de parties
- `outils/` : assemblage du fichier unique et lanceur

## Modifier le jeu (Node 22 ou plus récent, aucune dépendance)
- `npm test` : tests des règles et des bots
- `npm run simuler` : 6 600 parties entre bots, de 3 à 6 joueurs, environ une minute
- `npm run assembler` : recrée `Terres d'Estran.html` et `docs/` à partir de `src/` et `sons/jeu/`
- `python3 outils/preparer-sons.py` : refait `sons/jeu/` si tu changes un son (fichiers d'origine, numpy, scipy et ffmpeg requis)

## Les dés
Deux tirages indépendants et uniformes, fournis par le générateur cryptographique du navigateur. Rien n'est corrigé,
équilibré ni mémorisé d'un lancer à l'autre. Un test vérifie que les écarts d'une partie à l'autre sont bien ceux du
hasard, ni plus grands ni plus petits. Le repère « moyenne théorique » des statistiques n'a aucun effet sur les dés.

## À 5 ou 6 joueurs
- 30 tuiles en rangées de 3, 4, 5, 6, 5, 4 et 3 : 6 bois, 6 céréales, 6 bétail, 5 terre, 5 minerais et 2 déserts.
- 28 jetons : deux 2, deux 12, et trois de chaque autre numéro. 11 ports : 5 génériques, 2 de bétail, 1 de chaque autre.
- 24 cartes par ressource et 34 cartes développement : 20 chevaliers, 5 points, 3 de chaque carte progrès.
- Construction hors tour : dans l'ordre de jeu, après chaque tour, pour tous sauf celui qui vient de jouer. Une carte
  achetée juste avant son propre tour se joue dès ce tour. On ne gagne toujours qu'à son propre tour.

## Règles ajoutées ou précisées
- Ports : positions et types au hasard, jamais deux sur un même sommet, jamais trois serrés de suite.
- Un port sert dès le tour où l'on construit dessus.
- Le voleur peut revenir sur le désert.
- Objectif atteint hors de son tour : victoire au début de son prochain tour, si les points sont toujours là.
- Route coupée : le détenteur garde la carte s'il reste à égalité en tête avec au moins 5 routes.
- Construction de routes : une seule route si une seule est possible. Innovation : selon la banque.
- Les cartes jouées ne sont pas remélangées.
- **Île saturée** (règle maison) : pioche vide et 8 tours de table sans construction ni carte jouée,
  la partie s'arrête et le meilleur total gagne. Si la pioche n'est pas vide, l'attente est de 30 tours de table.
