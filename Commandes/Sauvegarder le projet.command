#!/bin/zsh
# Range une copie du projet, datée, dans le dossier Sauvegardes.
source "${0:A:h}/.commun.zsh"
titre "Sauvegarde"
mkdir -p Sauvegardes
f="Sauvegardes/Terres d'Estran $(date '+%Y-%m-%d %Hh%M').zip"
zip -qr "$f" . -x 'Sauvegardes/*' '.git/*' 'sons/originaux/*' "Terres d'Estran.html" '*.DS_Store' && bien "$f ($(du -h "$f" | cut -f1 | tr -d ' '))" || mal "La sauvegarde a échoué."
