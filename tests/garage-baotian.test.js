/**
 * @jest-environment jsdom
 *
 * Garage Baotian France : livré éteint (pas d'accord écrit pour la mise en avant), texte seul dans la fenêtre.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.resolve(__dirname, "../src/js/garage-baotian.js"), "utf8").replace(/export\s+/g, "")
  + "\n;({ GARAGE_BAOTIAN, buildGarageBaotianPopup, initGarageBaotian })";
const M = vm.runInNewContext(code, { document, Object, console });

function fakeLeaflet() {
  const markers = [];
  const L = {
    divIcon: (o) => o,
    marker: (latlng, opts) => {
      const m = { latlng, opts, addTo: () => m, bindPopup: (node) => { m.popup = node; return m; } };
      markers.push(m);
      return m;
    },
  };
  return { L, markers };
}

test("livré éteint : aucun marqueur", () => {
  expect(M.GARAGE_BAOTIAN.ENABLED).toBe(false);
  const { L, markers } = fakeLeaflet();
  expect(M.initGarageBaotian({ map: {}, L })).toBe(false);
  expect(markers).toHaveLength(0);
});

test("allumé : un marqueur à Anglet, fenêtre en texte seul avec le téléphone", () => {
  const { L, markers } = fakeLeaflet();
  const g = { ...M.GARAGE_BAOTIAN, ENABLED: true, NAME: "<img src=x onerror=alert(1)>" };
  expect(M.initGarageBaotian({ map: {}, L, g })).toBe(true);
  expect(markers[0].latlng).toEqual([43.523736, -1.503147]);
  const popup = markers[0].popup;
  expect(popup.querySelector("img")).toBeNull();
  expect(popup.textContent).toContain("3 allée Louis de Foix, 64600 Anglet");
  expect(popup.querySelector('a[href="tel:0559150704"]')).not.toBeNull();
});
