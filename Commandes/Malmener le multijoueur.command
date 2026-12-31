#!/bin/zsh
# Des parties à plusieurs avec coupures, pannes et tricheurs, pour vérifier qu’elles se finissent toutes.
source "${0:A:h}/.commun.zsh"
titre "Parties à plusieurs, réseau détestable"
print "20 parties, une minute au plus…"
node outils/lancer.cjs malmener $((RANDOM)) 20
