#!/usr/bin/env node
// Liste des garages deux-roues pour l'appli, à partir des garages extraits d'OpenStreetMap par osmium
// (deploy/garages-osm.sh) : remplace le serveur public Overpass, réservé à la communauté OSM.
//   node garages-osm.js entree.geojsonseq sortie.json
// Entrée : une entité GeoJSON par ligne (osmium export -f geojsonseq -u type_id). Sortie : un seul fichier
// lu par le téléphone, qui choisit lui-même les garages proches (le serveur ne voit pas où il est).
"use strict";
const fs = require("fs");

const r5 = (x) => Math.round(x * 1e5) / 1e5;

/** Point d'un garage : le point lui-même, ou la moyenne du contour extérieur d'un bâtiment. */
function centre(geom) {
  if (!geom) return null;
  if (geom.type === "Point") return geom.coordinates;
  const anneau = geom.type === "Polygon" ? geom.coordinates[0] : geom.type === "MultiPolygon" ? geom.coordinates[0][0] : null;
  if (!anneau || !anneau.length) return null;
  const pts = anneau.length > 1 ? anneau.slice(0, -1) : anneau; // le dernier point répète le premier
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
}

/** Lignes GeoJSON → garages au même format que l'ancienne recherche Overpass (nom obligatoire). */
function versGarages(lignes) {
  const vus = new Set();
  const garages = [];
  for (const ligne of lignes) {
    const texte = ligne.replace(/^\x1e/, "").trim();
    if (!texte) continue;
    const f = JSON.parse(texte);
    const t = f.properties || {};
    const c = centre(f.geometry);
    if (!t.name || !c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    const placeId = `osm-${f.id}`;
    if (vus.has(placeId)) continue;
    vus.add(placeId);
    const rue = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
    garages.push({
      placeId,
      name: t.name,
      vicinity: [rue, t["addr:city"]].filter(Boolean).join(", "),
      phone: t.phone || t["contact:phone"] || "",
      website: t.website || t["contact:website"] || "",
      openingHours: t.opening_hours || "",
      lat: r5(c[1]),
      lng: r5(c[0]),
    });
  }
  return garages;
}

function main() {
  const [entree, sortie] = process.argv.slice(2);
  if (!entree || !sortie) {
    console.error("usage : node garages-osm.js entree.geojsonseq sortie.json");
    process.exit(1);
  }
  const garages = versGarages(fs.readFileSync(entree, "utf8").split("\n"));
  if (!garages.length) {
    console.error("aucun garage trouvé : la liste en ligne n'est pas remplacée");
    process.exit(1);
  }
  const doc = { source: "© les contributeurs d'OpenStreetMap (ODbL)", date: new Date().toISOString(), garages };
  fs.writeFileSync(sortie, JSON.stringify(doc));
  console.log(`${garages.length} garages`);
}

if (require.main === module) main();
module.exports = { versGarages, centre };
