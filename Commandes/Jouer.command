#!/bin/zsh
# Ouvre le jeu en solo.
source "${0:A:h}/.commun.zsh"
[[ -f "Terres d'Estran.html" ]] || npm run -s assembler
open "Terres d'Estran.html" && bien "Bonne partie !"
