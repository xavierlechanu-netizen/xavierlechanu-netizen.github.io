#!/usr/bin/env bash
# Garages deux-roues de l'appli (« Trouver un garage »), faits chez nous chaque semaine à partir des cartes
# OpenStreetMap (© contributeurs OSM, ODbL, extraits Geofabrik). Remplace le serveur public Overpass, que sa
# politique réserve à la communauté OSM (usage commercial contraire « dans presque tous les cas »).
#   1. télécharge la carte de la France (4,8 Go en décembre 2026) si elle a changé ;
#   2. osmium garde les magasins et ateliers moto (shop=motorcycle, shop=motorcycle_repair,
#      craft=motorcycle_repair), plus ceux de Belgique, Luxembourg et Suisse si valhalla-tuiles.sh a leurs cartes ;
#   3. garages-osm.js en fait /srv/mon50cc/tuiles/garages.json, servi par Caddy (/tuiles/garages.json).
# Prérequis (une fois) : sudo apt-get install -y osmium-tool
# Chaque semaine par cron (voir install.sh) : 30 2 * * 1 root .../garages-osm.sh
set -euo pipefail

command -v osmium >/dev/null || { echo "osmium absent : sudo apt-get install -y osmium-tool"; exit 1; }
DIR="${GARAGES_DIR:-/srv/mon50cc/garages}"
VAL="${VALHALLA_DIR:-/srv/mon50cc/valhalla}"
OUT="${TUILES_DIR:-/srv/mon50cc/tuiles}"
mkdir -p "$DIR" "$OUT"

f="$DIR/france.osm.pbf"
code=$(curl -fsSL -z "$f" -o "$f.part" -w '%{http_code}' "https://download.geofabrik.de/europe/france-latest.osm.pbf" || echo erreur)
if [ "$code" = "200" ] && [ -s "$f.part" ]; then
  mv "$f.part" "$f"   # remplacement d'un seul coup : jamais de carte à moitié écrite
  echo "$(date -Is) France mise à jour"
else
  rm -f "$f.part"
  [ "$code" = "304" ] || echo "$(date -Is) France : pas de mise à jour ($code)"
fi

cartes=()
[ -s "$f" ] && cartes+=("$f")
for p in be/belgium lu/luxembourg ch/switzerland; do   # cartes déjà téléchargées par valhalla-tuiles.sh
  c="$VAL/${p%%/*}/${p##*/}.osm.pbf"
  [ -s "$c" ] && cartes+=("$c")
done
[ "${#cartes[@]}" -gt 0 ] || { echo "$(date -Is) aucune carte : rien à faire"; exit 1; }

rm -f "$DIR"/*.garages.osm.pbf "$DIR"/tous.geojsonseq
for c in "${cartes[@]}"; do
  n=$(basename "$c" .osm.pbf)
  osmium tags-filter -O -o "$DIR/$n.garages.osm.pbf" "$c" nwr/shop=motorcycle,motorcycle_repair nwr/craft=motorcycle_repair
  # Points (nœuds) et bâtiments (contours fermés) ; un nœud sans étiquette n'est pas exporté.
  osmium export -O -u type_id --geometry-types=point,polygon -f geojsonseq -x print_record_separator=false \
    -o "$DIR/$n.garages.geojsonseq" "$DIR/$n.garages.osm.pbf"
  cat "$DIR/$n.garages.geojsonseq" >> "$DIR/tous.geojsonseq"
done

docker run --rm --memory 512m -v "$DIR:/garages" -v "$OUT:/sortie" -v "$(cd "$(dirname "$0")" && pwd)/garages-osm.js:/garages-osm.js:ro" \
  node:22-alpine node /garages-osm.js /garages/tous.geojsonseq /sortie/garages.json.part
mv "$OUT/garages.json.part" "$OUT/garages.json"   # l'appli ne lit jamais une liste à moitié écrite
echo "$(date -Is) garages.json refait ($(stat -c %s "$OUT/garages.json") octets)"
