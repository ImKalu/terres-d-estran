#!/bin/zsh
# Le serveur, les parties en cours, et ce qui n’est pas encore publié.
source "${0:A:h}/.commun.zsh"
titre "Serveur"
serveur_ouvert && bien "Ouvert : $(adresse)" || print "Fermé."
titre "Parties à plusieurs"
node -e '
const fs = require("fs"); const l = fs.existsSync("salons") ? fs.readdirSync("salons").filter((f) => f.endsWith(".json")) : [];
if (!l.length) console.log("Aucune.");
for (const f of l) { const d = JSON.parse(fs.readFileSync(`salons/${f}`)); const e = d.etat;
  const etat = !e ? "au salon" : e.phase === "fin" ? `finie, gagnée par ${e.joueurs[e.gagnant]?.nom ?? "personne"}` : e.tour ? `tour ${e.tour}` : "mise en place";
  console.log(`${d.code}  ${d.options.marins ? "Marins" : "L’île"}, ${etat}  (${d.places.map((p) => p.nom).join(", ") || "vide"})`); }'
titre "Site en ligne"
ici=$(version < docs/sw.js); la=$(curl -s -m 8 "${SITE}sw.js?$RANDOM" | version)
if [[ -z $la ]]; then mal "Impossible de joindre le site."; elif [[ $ici == $la ]]; then bien "À jour."; else print "La version de cet ordinateur est plus récente que celle du site."; fi
git diff --numstat HEAD | awk '{p+=$1; m+=$2} END {if (NR) printf "Modifications depuis le dernier enregistrement : \033[32m+%d\033[0m \033[31m−%d\033[0m, sans compter les nouveaux fichiers\n", p, m}'
