#!/bin/zsh
# Des milliers de parties entre bots, avec les résultats par niveau.
source "${0:A:h}/.commun.zsh"
titre "Parties entre bots"
read "n?Combien de parties par format ? (Entrée pour 50, environ 2000 parties en tout) "
[[ $n == <1-1000> ]] || n=50
node outils/lancer.cjs simuler $n
