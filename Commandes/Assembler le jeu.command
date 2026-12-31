#!/bin/zsh
# Recrée le jeu après une modification des fichiers de src.
source "${0:A:h}/.commun.zsh"
titre "Assemblage"
npm run -s assembler && bien "Le jeu est à jour. Recharge la page pour le voir." || mal "L'assemblage a échoué."
