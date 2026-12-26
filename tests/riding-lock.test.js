/**
 * Menus fermés en roulant (src/js/riding-lock.js, 26/12/2026) : le vrai code de la barre (dock.js) est
 * exécuté, puis chaque bouton est touché. Le SOS doit s'ouvrir dans tous les cas.
 */
const fs = require("fs");
const path = require("path");

const read = (file) => fs.readFileSync(path.resolve(__dirname, "../src", file), "utf8");
const strip = (src) => src.replace(/^import .*$/gm, "").replace(/^export /gm, "");
const SOS = ["dock-btn-sos", "sos-hud-btn"];

const speak = jest.fn();
let voiceBusy = false;
const ouverts = []; // boutons dont l'action est vraiment partie
const lock = new Function("speak", "isVoiceBusy", `${strip(read("js/riding-lock.js"))}
return { PHRASE_ARRET, stoppedOnly };`)(speak, () => voiceBusy);

const alerte = () => document.getElementById("riding-lock-alert");
const rouler = (ilYA = 0) => { window.lastMovingFixAt = Date.now() - ilYA; };

beforeAll(() => {
  document.body.innerHTML = `<nav id="apple-smart-dock"></nav>
    <input id="route-search"><input id="route-start"><input id="autre">`;
  // Chaque action de bouton est remplacée par une note de son passage ; le reste de dock.js est intact
  const source = strip(read("js/dock.js")).replace(/const FREE_BUTTONS/, `
    for (const b of [...DOCK_BUTTONS, ...DOCK_FEATURE_BUTTONS]) b.action = () => ouverts.push(b.id);
    const FREE_BUTTONS`);
  new Function("goldOnly", "stoppedOnly", "ouverts", source)((_nom, action) => action, lock.stoppedOnly, ouverts);
  document.dispatchEvent(new Event("DOMContentLoaded"));
});

beforeEach(() => {
  jest.useFakeTimers();
  window.showToast = jest.fn();
  window.lastMovingFixAt = undefined;
  voiceBusy = false;
  ouverts.length = 0;
  speak.mockClear();
});
afterEach(() => {
  jest.runAllTimers();
  jest.useRealTimers();
});

const boutons = () => [...document.querySelectorAll("#apple-smart-dock button")];

test("en roulant, seuls les deux boutons SOS s'ouvrent", () => {
  rouler();
  expect(boutons().length).toBeGreaterThanOrEqual(23);
  for (const b of boutons()) {
    alerte()?.remove();
    b.click();
    expect([b.id, !!alerte()]).toEqual([b.id, !SOS.includes(b.id)]);
  }
  expect(ouverts).toEqual(["sos", "sos-hud-btn"]);
});

test("à l'arrêt, sans GPS ou 5 s après le dernier relevé en mouvement, tout s'ouvre", () => {
  const profil = document.getElementById("dock-btn-profile");
  profil.click();
  rouler(5000);
  profil.click();
  expect(ouverts).toEqual(["profile", "profile"]);
  expect(alerte()).toBeNull();
  rouler(4999);
  profil.click();
  expect(ouverts).toHaveLength(2);
});

test("le message est affiché et dit, une seule fois à l'écran, puis disparaît sans bloquer les appuis", () => {
  rouler();
  const profil = document.getElementById("dock-btn-profile");
  profil.click();
  jest.advanceTimersByTime(4000);
  profil.click();
  expect(document.querySelectorAll("#riding-lock-alert")).toHaveLength(1);
  expect(alerte().textContent).toContain(lock.PHRASE_ARRET);
  expect(alerte().getAttribute("role")).toBe("alert");
  expect(alerte().style.pointerEvents).toBe("none");
  // Dite une fois : répétée à chaque appui, elle ferait expirer une consigne de virage (route-guidance.js, 6 s)
  expect(speak.mock.calls).toEqual([[lock.PHRASE_ARRET]]);
  jest.advanceTimersByTime(4000); // le 2e appui relance les 5 s
  expect(alerte()).not.toBeNull();
  jest.advanceTimersByTime(1000);
  expect(alerte()).toBeNull();
});

test("la voix ne coupe jamais une consigne du GPS en cours", () => {
  rouler();
  voiceBusy = true;
  document.getElementById("dock-btn-profile").click();
  expect(speak).not.toHaveBeenCalled();
  expect(alerte()).not.toBeNull();
});

test("en roulant, les champs d'adresse se referment ; à l'arrêt, on peut écrire", () => {
  for (const id of ["route-search", "route-start"]) {
    const champ = document.getElementById(id);
    champ.focus();
    expect(document.activeElement).toBe(champ);
    champ.blur();
    rouler();
    champ.focus();
    expect(document.activeElement).not.toBe(champ);
    expect(alerte()).not.toBeNull();
    window.lastMovingFixAt = undefined;
    alerte().remove();
  }
  rouler();
  document.getElementById("autre").focus();
  expect(document.activeElement.id).toBe("autre");
});

test("la phrase est traduite et les CGU annoncent ce blocage", () => {
  expect(read("js/voice-phrases.js")).toMatch(new RegExp(`"${lock.PHRASE_ARRET}": \\{ en: "[^"]+", es: "[^"]+" \\}`));
  expect(read("terms.html")).toMatch(/Menus fermés en roulant/);
});
