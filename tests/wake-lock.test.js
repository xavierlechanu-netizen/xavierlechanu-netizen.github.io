/**
 * Écran maintenu allumé : src/js/wake-lock.js. Retour terrain du 24/12/2026 (iPhone, 100 km) :
 * l'écran s'éteignait tout seul, donc plus de GPS. L'iPhone est simulé d'après le code de WebKit
 * (WakeLock.cpp) : demande refusée sans appui du doigt, puis acceptée jusqu'au rechargement.
 */
const fs = require("fs");
const path = require("path");

const read = (file) => fs.readFileSync(path.resolve(__dirname, "../src/js", file), "utf8");
const loadModule = () => new Function(`${read("wake-lock.js").replace(/^export /gm, "")}\nreturn requestWakeLock;`)();
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("wake-lock", () => {
  let requestWakeLock;
  let request;
  let locks;
  let tapping;
  let allowed;

  const tap = async (el = document.body) => {
    tapping = true;
    el.click();
    tapping = false;
    await settle();
  };
  const releaseAll = () => locks.splice(0).forEach((l) => l.dispatchEvent(new Event("release")));

  beforeEach(() => {
    document.body.innerHTML = "";
    locks = [];
    tapping = false;
    allowed = false;
    request = jest.fn(async () => {
      if (!tapping && !allowed) throw new Error("Permission was denied");
      allowed = true;
      locks.push(new EventTarget());
      return locks[locks.length - 1];
    });
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    jest.spyOn(console, "warn").mockImplementation(() => {});
    requestWakeLock = loadModule();
  });

  afterEach(() => {
    delete navigator.wakeLock;
    jest.restoreAllMocks();
  });

  test("iPhone : refusé à l'ouverture, l'écran reste allumé dès le premier appui", async () => {
    await requestWakeLock();
    expect(locks).toHaveLength(0);
    await tap();
    expect(locks).toHaveLength(1);
  });

  test("un bouton qui garde l'appui pour lui (stopPropagation) compte aussi", async () => {
    await requestWakeLock();
    const btn = document.body.appendChild(document.createElement("button"));
    btn.addEventListener("click", (e) => e.stopPropagation());
    await tap(btn);
    expect(locks).toHaveLength(1);
  });

  test("écran déjà maintenu allumé : les appuis suivants ne redemandent rien", async () => {
    await requestWakeLock();
    await tap();
    await tap();
    expect(request).toHaveBeenCalledTimes(2); // le refus de l'ouverture, puis le premier appui
  });

  test("perdu en route (appel, écran éteint) : repris au retour, ou au prochain appui", async () => {
    await requestWakeLock();
    await tap();
    releaseAll();
    await requestWakeLock(); // retour dans l'appli : retryGps() relance startGeolocation()
    expect(locks).toHaveLength(1);
    releaseAll();
    await tap();
    expect(locks).toHaveLength(1);
  });

  test("tant que le GPS n'a pas démarré, un appui ne garde pas l'écran allumé", async () => {
    await tap();
    expect(request).not.toHaveBeenCalled();
  });

  test("téléphone sans cette fonction : aucune erreur", async () => {
    delete navigator.wakeLock;
    await expect(requestWakeLock()).resolves.toBeUndefined();
  });

  test("app-core.js : démarrage du GPS et retour dans l'appli passent par ce module", () => {
    const core = read("app-core.js");
    const has = (re) => re.test(core);
    expect(has(/import \{ requestWakeLock \} from '\.\/wake-lock\.js'/)).toBe(true);
    expect(has(/configureGps\(\{ onPosition: updatePosition, onWakeLock: requestWakeLock \}\)/)).toBe(true);
    expect(has(/visibilitychange[\s\S]{0,300}window\.retryGps\(\)/)).toBe(true);
  });
});
