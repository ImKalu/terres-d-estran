# Terres d'Estran

Jeu de plateau pour 1 joueur contre 2 à 5 bots, hors connexion. Une île, ou un archipel à découvrir en bateau.

**Jouer en ligne : https://imkalu.github.io/terres-d-estran/**

![Icône du jeu](src/web/icone-192.png)

## Jouer
### Sur téléphone
Ouvre l'adresse ci-dessus, puis installe le jeu : sur iPhone, dans Safari, **Partager** puis **Sur l'écran
d'accueil** (selon la version, Partager est dans le menu à gauche de l'adresse, et la suite sous **En voir plus**) ;
sur Android, **Installer le jeu**. Il s'ouvre ensuite en plein écran et marche hors connexion une
fois chargé. La musique (11,5 Mo) est téléchargée au premier lancement, sauf si elle est coupée.
Le jeu se joue téléphone couché. Debout, la partie se met en pause et un écran invite à le tourner.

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
- **À 5 ou 6 joueurs :** après chaque tour, un seul joueur, le troisième à gauche, joue à son tour sans lancer les dés :
  il construit, achète ou joue une carte et change à la banque, mais n'échange pas avec les autres. Une petite maison
  sur sa plaque l'annonce. S'il n'a rien à faire, il est passé d'office.
- **Marins :** les bateaux se posent et se déplacent comme le reste, directement sur le plateau. Le long d'une côte, une
  pastille à côté de la pièce permet de passer de la route au bateau. Touche un de tes bateaux cerclés pour le déplacer.
- **Ports :** le symbole indique la ressource échangée à 2 contre 1 ; un bateau, toutes à 3 contre 1. Les taux qui
  s'appliquent à toi sont rappelés dans la fenêtre d'échange.
- **Voleur et pirate :** quand tu dois en déplacer un, il flotte et suit la souris : le voleur à terre, le pirate en mer.
- **Sur téléphone :** pince pour zoomer, glisse pour te déplacer, touche les plaques des joueurs pour voir leurs compteurs, puis les compteurs d'un joueur pour ses pièces ; vitesse, son,
  journal et statistiques sont dans le menu ☰. Appuyer juste à côté d'un emplacement choisit le plus proche.
- **Vue :** à plat ou 3D légère (cube en haut à droite, ou touche 3). Molette pour zoomer, glisser pour se déplacer
  une fois zoomé, touche 0 pour recentrer. Le viseur (touche F) rapproche la vue de chaque pose, la tienne comme celles des autres.
- **Son :** musique et effets se coupent séparément, dans les réglages du menu ou pendant la partie (touche M : tout).
- **Raccourcis :** Espace lance les dés, T termine le tour, R B C V D construisent, E ouvre les échanges, O / N
  répondent à une offre, Entrée valide, Échap annule. La liste complète est dans l'aide (touche H).
- **Menu ☰ :** vitesse (Lente, Normale, Rapide, Instantanée), zoom, aide, statistiques, et **Accueil** pour revenir à
  l'écran de départ ; la partie en cours reste disponible.
- **Réserves :** sur ordinateur, clique sur la plaque d'un joueur pour voir les pièces qui lui restent.
- **Écran de départ :** une intro à chaque lancement (une touche la passe, toucher le titre la rejoue), puis le plateau et,
  dessous, les deux modes, *L'île* et *Marins* : nombre de joueurs, niveau de chaque bot, objectif. Entre les deux, *Reprendre*
  ramène à la partie en cours. En haut à gauche, le profil : nom et couleur. En haut à droite, les réglages : famille de pièces
  (Village, Pêcheurs, Châteaux), vue, son, vitesse. Sur iPhone, le son n'est permis qu'après une touche : l'intro attend donc un appui.

### À plusieurs, chez soi (prototype)
`npm run serveur` lance un serveur de parties sur cet ordinateur et affiche son adresse. Les appareils du même wifi l'ouvrent,
touchent **Entre amis**, puis créent un salon ou en rejoignent un par lien, code ou QR code. Des bots complètent la table.
Chaque action est enregistrée (`salons/`) avant d'être montrée : on peut fermer le jeu ou relancer le serveur sans rien perdre.
Un joueur déconnecté garde sa place ; au bout d'une minute, un bot joue pour lui jusqu'à son retour.
Un tour dure 60 secondes, un tour sans dés 15, une réponse demandée par un autre 20 ; le temps s'arrête pendant les animations.
Il tourne autour de la plaque du joueur. (ou de ton gros bouton) : vert, orange à 20 secondes, rouge et tic-tac à 10. À zéro, le tour se termine sans rien dépenser. `Commandes/Lancer le serveur.command` fait la même
chose que la commande, d'un double-clic, et relance le serveur s'il s'arrête (son journal est dans `salons/serveur.log`) ;
`Commandes/Arrêter le serveur.command` le ferme. Quand tous les joueurs sont partis, la partie attend. L'hôte peut l'arrêter depuis le menu ☰.

## Dossiers
- `src/plateau/` : description des cinq plateaux en données (cases, îles, terrains, jetons, ports) et tirage au sort
- `src/moteur/` : règles, sans affichage ; valide chaque action, humaine ou bot
- `src/bots/` : décisions, trois niveaux réglables dans `niveaux.js`, pilote qui empêche tout blocage
- `src/serveur/` : salon à plusieurs (`salon.js`, indépendant de la machine) et liaison WebSocket pour Node (`prises.js`)
- `src/ui/` : dessins, familles de pièces (`themes.js`), panneaux, intro (`intro.js`), animations (`scenes.js`), durées (`temps.js`), sauvegarde
- `src/ui/police/` : Fredoka, sous licence libre OFL (`OFL.txt`), intégrée au jeu à l'assemblage
- `src/web/` : icônes, manifeste et fonctionnement hors connexion de la version en ligne
- `docs/` : version en ligne, produite par l'assemblage et servie par GitHub Pages
- `sons/jeu/` : sons coupés et harmonisés, `sons/PROVENANCE.md` : leur origine
- `Commandes/` : raccourcis à double-cliquer sur Mac (jouer, serveur, tests, sauvegarde, publication…)
- `tests/` : tests des règles et simulations de parties
- `outils/` : assemblage du fichier unique et lanceur

## Modifier le jeu (Node 22 ou plus récent, aucune dépendance)
- `npm test` : tests des règles et des bots
- `npm run simuler` : 7 800 parties entre bots, de 3 à 6 joueurs, sur l'île et en mer, environ une minute
- `npm run assembler` : recrée `Terres d'Estran.html` et `docs/` à partir de `src/` et `sons/jeu/`, sans les commentaires ni la mise en forme
- `python3 outils/preparer-sons.py [nom]` : refait `sons/jeu/`, ou un seul son (fichiers d'origine, numpy, scipy et ffmpeg requis)

## Les dés
Deux tirages indépendants et uniformes, fournis par le générateur cryptographique du navigateur. Rien n'est corrigé,
équilibré ni mémorisé d'un lancer à l'autre. Un test vérifie que les écarts d'une partie à l'autre sont bien ceux du
hasard, ni plus grands ni plus petits. Le repère « moyenne théorique » des statistiques n'a aucun effet sur les dés.

## À 5 ou 6 joueurs
- 30 tuiles en rangées de 3, 4, 5, 6, 5, 4 et 3 : 6 bois, 6 céréales, 6 bétail, 5 terre, 5 minerais et 2 déserts.
- 28 jetons : deux 2, deux 12, et trois de chaque autre numéro. 11 ports : 5 génériques, 2 de bétail, 1 de chaque autre.
- 24 cartes par ressource et 34 cartes développement : 20 chevaliers, 5 points, 3 de chaque carte progrès.
- Tours jumelés : quand un joueur a fini, le troisième à sa gauche joue sans lancer les dés. Tout est permis sauf échanger
  avec les autres joueurs. Il peut gagner à ce moment-là ; le joueur du tour passe avant lui.

## Marins
Les règles et les plateaux suivent le premier scénario de l'extension de référence, dans son édition actuelle.
- **Trois archipels**, dont la forme ne change jamais ; terrains et numéros sont tirés au sort, grande île et petites îles à part.
  3 joueurs : une île de 19 tuiles et 3 petites (2, 4 et 2), la grande étant élargie par rapport à l'édition de référence. 4 joueurs : 19 tuiles et 3 petites (2, 5 et 2).
  5 ou 6 joueurs : 30 tuiles et 6 petites (3, 3, 1, 1, 1 et 1). Deux tuiles d'or, trois à 5 ou 6 joueurs, jamais sur un 6 ou un 8.
- **But :** 14 points, réglable de 10 à 16. On commence sur la grande île, avec une route ou un bateau.
- **Bateau :** 1 bois et 1 bétail, 15 par joueur, en mer ou le long d'une côte. Une arête porte une route ou un bateau, pas les deux.
  Route et bateau ne se rejoignent qu'à travers une colonie ou une ville, y compris pour la route la plus longue.
- **Déplacement :** un bateau par tour, jamais celui du tour, à condition qu'un de ses bouts ne touche aucune autre de tes pièces.
- **Petites îles :** 2 points pour la première colonie de chaque joueur sur chacune.
- **Or :** une carte au choix par colonie, deux par ville, après les autres productions et dans l'ordre du tour.
- **Pirate :** sur un 7 ou avec un chevalier, on déplace au choix le voleur ou le pirate. Il prend une carte à un joueur qui a un
  bateau au bord de sa case. À son contact, aucun bateau ne se pose ni ne bouge.
- Construction de routes : deux routes, deux bateaux, ou un de chaque.
- 19 cartes par ressource à 3 ou 4 joueurs, 24 à 5 ou 6, comme sur l'île.

## Règles ajoutées ou précisées
- Ports : positions et types au hasard, jamais deux sur un même sommet, jamais trois serrés de suite.
- Un port sert dès le tour où l'on construit dessus.
- Le voleur peut revenir sur le désert.
- Objectif atteint pendant le tour d'un autre : victoire au début de son prochain tour, jumelé ou non, si les points sont toujours là.
- Pénurie : si la banque ne peut pas servir tout le monde, personne ne reçoit cette ressource, sauf si un seul joueur est concerné.
  Pour que cela reste rare, les bots ne gardent pas plus de 7 cartes : ils achètent, ou changent leur surplus à la banque.
- Route coupée : le détenteur garde la carte s'il reste à égalité en tête avec au moins 5 routes.
- Construction de routes : une seule route si une seule est possible. Innovation : selon la banque.
- Les cartes jouées ne sont pas remélangées.
- **Île saturée** (règle maison) : pioche vide et 8 tours de table sans construction ni carte jouée,
  la partie s'arrête et le meilleur total gagne. Si la pioche n'est pas vide, l'attente est de 30 tours de table.
