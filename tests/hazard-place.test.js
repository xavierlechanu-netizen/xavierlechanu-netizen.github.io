/**
 * @jest-environment jsdom
 *
 * La croix sur la carte (src/js/hazard-place.js) : le danger est enregistré à l'endroit du trou, pas à celui du téléphone.
 */
const fs = require("fs");
const path = require("path");

const lire = (f) => fs.readFileSync(path.resolve(__dirname, "../src/js", f), "utf8")
  .replace(/^import[\s\S]*?from\s+["'][^"']+["'];\s*$/gm, "")
  .replace(/^export (const|function|async function|class) /gm, "$1 ");

const TROU = { lat: 45.6075, lng: 4.0653 };
const ARRET = { lat: TROU.lat + 150 / 111195, lng: TROU.lng }; // arrêté 150 m après le trou

describe("choisirEndroit", () => {
  let M;
  let carte;
  let observateur;
  const ecran = () => document.getElementById("choix-endroit");
  const bouton = (texte) => [...ecran().querySelectorAll("button")].find((b) => b.textContent === texte);

  beforeAll(() => {
    window.L = require("leaflet");
    window.ResizeObserver = class { constructor(fn) { observateur = fn; } observe() {} };
    // eslint-disable-next-line no-new-func
    M = new Function(`${lire("map-engine.js")}\n${lire("gmaps-compat.js")}\n${lire("hazard-place.js")}
      return { installSovereignMaps, choisirEndroit, distanceMeters };`)();
    M.installSovereignMaps();
    const VraieCarte = window.google.maps.Map;
    window.google.maps.Map = function (el, opts) { carte = new VraieCarte(el, opts); return carte; };
  });

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = "";
    window.lastMovingFixAt = 0;
    carte = null;
  });
  afterEach(() => jest.useRealTimers());

  test("à l'arrêt : le point rendu est celui de la croix, pas celui du téléphone", async () => {
    const choix = M.choisirEndroit(ARRET);
    expect(M.distanceMeters(carte.getCenter(), ARRET)).toBeLessThan(1); // la carte s'ouvre sur le pilote
    carte.setCenter(TROU); // le pilote fait glisser la carte
    bouton("Confirmer").click();
    expect(M.distanceMeters(await choix, TROU)).toBeLessThan(1);
    expect(ecran()).toBeNull();
  });

  test("annulé ou touche Échap : aucun endroit, l'écran se ferme", async () => {
    let choix = M.choisirEndroit(ARRET);
    bouton("Annuler").click();
    expect(await choix).toBeNull();
    choix = M.choisirEndroit(ARRET);
    ecran().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(await choix).toBeNull();
    expect(ecran()).toBeNull();
  });

  test("en roulant : aucun écran à toucher, la position du téléphone comme avant", async () => {
    window.lastMovingFixAt = Date.now();
    expect(await M.choisirEndroit(ARRET)).toEqual(ARRET);
    expect(ecran()).toBeNull();
  });

  test("arrêté depuis plus de 5 s : la croix s'ouvre, même si le GPS n'a rien redonné depuis", async () => {
    window.lastMovingFixAt = Date.now() - 6000;
    const choix = M.choisirEndroit(ARRET);
    expect(ecran()).not.toBeNull();
    bouton("Annuler").click();
    await choix;
  });

  test("le pilote repart sans confirmer : l'écran libère le GPS et rien n'est choisi", async () => {
    const choix = M.choisirEndroit(ARRET);
    jest.advanceTimersByTime(5000);
    expect(ecran()).not.toBeNull();
    window.lastMovingFixAt = Date.now();
    jest.advanceTimersByTime(1000);
    expect(await choix).toBeNull();
    expect(ecran()).toBeNull();
  });

  test("carte fermée : le recalcul de taille qui arrive après ne plante pas", async () => {
    window.CONFIG = { SOVEREIGN: { TUILES_URL: "https://api.test/tuiles" } }; // comme en ligne : la carte réagit à chaque mouvement
    const choix = M.choisirEndroit(ARRET);
    Object.defineProperty(carte.getContainer(), "clientWidth", { value: 300 });
    bouton("Annuler").click();
    await choix;
    expect(() => { observateur(); jest.advanceTimersByTime(1000); }).not.toThrow();
  });
});
