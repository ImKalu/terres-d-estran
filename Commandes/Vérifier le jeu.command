#!/bin/zsh
# Lance tous les tests des règles, des bots et du multijoueur.
source "${0:A:h}/.commun.zsh"
titre "Tests"
npm test 2>&1 | grep -E "^(✔|✖|ℹ (pass|fail))"
[[ $pipestatus[1] == 0 ]] && bien "Tout est bon." || mal "Un test échoue."
