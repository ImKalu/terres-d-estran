# Partagé par toutes les commandes : se placer dans le dossier du jeu, trouver Node, écrire en couleur.
cd "${0:A:h}/.." || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
clear
titre() { print -P "\n%B%F{yellow}$1%f%b\n"; }
bien() { print -P "%F{green}✔%f $1"; }
mal() { print -P "%F{red}✘%f $1"; }
SITE=https://imkalu.github.io/terres-d-estran/
serveur_ouvert() { curl -s -m 2 -o /dev/null http://localhost:8787/; }
adresse() { print "http://$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || print localhost):8787/"; }
version() { grep -o "VERSION = '[a-f0-9]*'" | cut -d"'" -f2; }
command -v node > /dev/null || { mal "Node n'est pas installé : https://nodejs.org"; exit 1; }
