/**
 * Carte des dangers : chaque signalement garde son vrai nom (12/12/2026). Avant, « Police », « animal »,
 * « Route Dégradée » et « danger immédiat » s'affichaient tous « Nid-de-poule ».
 */
const fs = require("fs");
const path = require("path");

const read = (f) => fs.readFileSync(path.join(__dirname, "../src/js", f), "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");

/** Bulle de la carte pour ce danger. */
function bulleDe(hazard) {
  // Même méthode que les autres tests du projet pour charger un module ES sans transpilation
  // eslint-disable-next-line no-new-func
  new Function(`${read("points-core.js")}\n${read("html-escape.js")}\n${read("danger-zones.js")}`)();
  let bulle = "";
  const marker = { addTo: () => marker, bindPopup: (html) => { bulle = html; } };
  window.L = { divIcon: () => ({}), marker: () => marker };
  window.map = {};
  window.DangerZones.renderHazardOnMap({ lat: 45, lng: 4, ...hazard });
  return bulle;
}

test.each([
  ["Police", "🚨 Zone de danger"],
  ["ACCIDENT", '🚗💥<span style="display:inline-block;transform:rotate(75deg)">🛵</span> Accident'],
  ["Route Dégradée", "⚠️ Route dégradée"],
  ["animal", "🐾 Animal sur la route"],
  ["danger_immediat", "⚠️ Danger immédiat"],
  ["police", "🚨 Zone de danger"],
  ["POTHOLE", "🕳️ Nid-de-poule"],
])("%s s'affiche « %s »", (type, attendu) => {
  expect(bulleDe({ id: "1", type }).replace(/\s+/g, " ")).toContain(`> ${attendu} </h4>`);
});

test("un nom de danger ou un identifiant piégé ne crée pas de faux bouton", () => {
  const div = document.createElement("div");
  div.innerHTML = bulleDe({ id: "1'); logout('", type: '<button data-action="logout()">x</button>' }); // eslint-disable-line no-restricted-syntax
  const actions = [...div.querySelectorAll("[data-action]")].map((b) => b.dataset.action);
  expect(actions).toEqual(["DangerZones.voteHazard('', 'confirm')", "DangerZones.voteHazard('', 'resolve')"]);
});
