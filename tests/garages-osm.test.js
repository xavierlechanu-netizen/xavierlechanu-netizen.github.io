/**
 * @jest-environment node
 *
 * Liste des garages faite sur le VPS (sovereign-core/deploy/garages-osm.js), à partir de l'export osmium.
 */
const { versGarages, centre } = require("../sovereign-core/deploy/garages-osm.js");

const ligne = (o) => JSON.stringify(o);

describe("garages-osm.js", () => {
  test("point et bâtiment gardés avec leur adresse ; sans nom, ignoré ; doublon, ignoré", () => {
    const lignes = [
      ligne({ type: "Feature", id: "n1", geometry: { type: "Point", coordinates: [2.35, 48.85] },
        properties: { name: "Scoot Service", shop: "motorcycle", "addr:housenumber": "12", "addr:street": "Rue X", "addr:city": "Paris", phone: "01 02" } }),
      ligne({ type: "Feature", id: "a4", geometry: { type: "Polygon", coordinates: [[[2, 48], [2.002, 48], [2.002, 48.002], [2, 48.002], [2, 48]]] },
        properties: { name: "Moto Atelier", craft: "motorcycle_repair", opening_hours: "Mo-Fr 09:00-18:00" } }),
      ligne({ type: "Feature", id: "n3", geometry: { type: "Point", coordinates: [2.37, 48.87] }, properties: { shop: "motorcycle" } }),
      "\x1e" + ligne({ type: "Feature", id: "n1", geometry: { type: "Point", coordinates: [2.35, 48.85] }, properties: { name: "Scoot Service" } }),
      "",
    ];
    const g = versGarages(lignes);
    expect(g.map((x) => x.name)).toEqual(["Scoot Service", "Moto Atelier"]);
    expect(g[0]).toEqual({ placeId: "osm-n1", name: "Scoot Service", vicinity: "12 Rue X, Paris", phone: "01 02",
      website: "", openingHours: "", lat: 48.85, lng: 2.35 });
    expect(g[1]).toMatchObject({ placeId: "osm-a4", lat: 48.001, lng: 2.001, openingHours: "Mo-Fr 09:00-18:00" });
  });

  test("centre : multipolygone = premier contour extérieur ; géométrie inconnue = rien", () => {
    expect(centre({ type: "MultiPolygon", coordinates: [[[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]]] })).toEqual([1, 1]);
    expect(centre({ type: "LineString", coordinates: [[0, 0], [1, 1]] })).toBeNull();
    expect(centre(null)).toBeNull();
  });
});
