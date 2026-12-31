#!/bin/zsh
# Ouvre le serveur de parties à plusieurs, puis le jeu. Il tourne sans fenêtre et se relance s'il s'arrête.
source "${0:A:h}/.commun.zsh"
titre "Jouer à plusieurs"
if serveur_ouvert; then bien "Le serveur tournait déjà."; else
  mkdir -p salons
  perl -e 'use POSIX; exit 0 if fork; POSIX::setsid(); exec @ARGV' /bin/zsh -c 'while true; do node outils/lancer.cjs serveur; sleep 2; done' >> salons/serveur.log 2>&1 < /dev/null
  for i in {1..20}; do serveur_ouvert && break; sleep .5; done
  serveur_ouvert && bien "Serveur ouvert." || { mal "Il ne démarre pas. Dernières lignes :"; tail -5 salons/serveur.log; exit 1; }
fi
print "\nSur cet ordinateur et sur le même wifi : $(adresse)"
print "Touche « Entre amis », crée une partie, puis scanne le QR code avec les autres téléphones."
open "$(adresse)"
