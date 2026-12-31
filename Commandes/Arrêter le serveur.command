#!/bin/zsh
# Ferme le serveur de parties à plusieurs. Les parties en cours restent enregistrées.
source "${0:A:h}/.commun.zsh"
pkill -f 'while true; do node outils/lancer.cjs serveu[r]'
pkill -f 'outils/serveur.mj[s]'
sleep 1
serveur_ouvert && mal "Le serveur tourne encore." || bien "Serveur fermé. Les parties sont gardées."
