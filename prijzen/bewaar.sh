#!/bin/sh
# Zet één prijslijst op de tak "prijzen". Gebruik: sh prijzen/bewaar.sh <winkel> <nieuwe lijst>
# De twee winkels bewaren los van elkaar, soms tegelijk. Was de ander net eerder, dan beginnen we opnieuw vanaf zijn versie.
set -eu
[ -s "$2" ] || { echo 'Er zijn geen nieuwe prijzen.'; exit 0; }
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
for keer in 1 2 3 4 5; do
  if git ls-remote --exit-code --heads origin prijzen > /dev/null; then
    git fetch -q --depth 1 origin prijzen
    git checkout -q -f -B prijzen FETCH_HEAD
  else
    git checkout -q -f --orphan prijzen
    git rm -rfq .
  fi
  cp "$2" "$1.json"
  git add -- "$1.json"
  if git diff --cached --quiet; then echo 'Er is niets veranderd.'; exit 0; fi
  git commit -qm "Prijzen van $1, $(TZ=Europe/Amsterdam date '+%F %H:%M')"
  if git push -q origin prijzen; then echo "De prijzen van $1 staan klaar."; exit 0; fi
  echo "Bewaren lukte niet, poging $keer."
  sleep "${PAUZE:-5}"
done
exit 1
