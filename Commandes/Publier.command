#!/bin/zsh
# Teste, enregistre et met le jeu en ligne. Rien ne part sans ta confirmation.
source "${0:A:h}/.commun.zsh"
titre "Publier sur $SITE"
[[ $(git branch --show-current) == main ]] || { mal "Le projet n'est pas sur la branche main."; exit 1; }
npm run -s assembler && npm test > /dev/null 2>&1 || { mal "Les tests échouent : rien n'est publié."; exit 1; }
bien "Les tests passent."
git status --short
[[ -z $(git status --short) && -z $(git log origin/main..HEAD --oneline) ]] && { bien "Rien de nouveau à publier."; exit 0; }
print "\nCes fichiers seront visibles par tous."
read "ok?Écris « publier » pour confirmer : "
[[ $ok == publier ]] || { print "Annulé, rien n'est parti."; exit 0; }
if [[ -n $(git status --short) ]]; then
  read "note?Une phrase sur ce qui change : "
  git add -A && git commit -qm "${note:-Mise à jour du jeu}" || { mal "L'enregistrement a échoué."; exit 1; }
fi
git push -q origin main || { mal "L'envoi a échoué. Les changements restent enregistrés ici."; exit 1; }
print "Envoyé. Le site se met à jour…"
for i in {1..40}; do [[ $(curl -s "${SITE}sw.js?$RANDOM" | version) == $(version < docs/sw.js) ]] && { bien "En ligne !"; open $SITE; exit 0; }; sleep 4; done
mal "Pas encore visible. Regarde dans quelques minutes."
