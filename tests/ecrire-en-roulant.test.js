/**
 * Écrire en roulant : src/js/ecrire-en-roulant.js. Avant le 26/12/2026, on pouvait taper une
 * destination au guidon sans aucun avertissement.
 */
const fs = require("fs");
const path = require("path");

const read = (file) => fs.readFileSync(path.resolve(__dirname, "../src/js", file), "utf8");
const MESSAGE = "Vous roulez. Pour votre sécurité, arrêtez-vous dans un endroit sûr avant d'écrire.";

describe("écrire en roulant", () => {
  let speak;
  let voiceBusy;
  let refuse;
  let field;
  const listeners = [];

  beforeEach(() => {
    jest.useFakeTimers({ now: 1_000_000 });
    document.body.innerHTML = '<input type="text" id="route-search"><input type="color" id="couleur"><textarea id="note"></textarea>';
    field = document.getElementById("route-search");
    speak = jest.fn();
    voiceBusy = false;
    window.showToast = jest.fn();
    delete window.lastMovingFixAt;
    const add = jest.spyOn(document, "addEventListener");
    const code = read("ecrire-en-roulant.js").replace(/^import .*$/gm, "").replace(/^export /gm, "");
    refuse = new Function("speak", "isVoiceBusy", `${code}\nreturn refuseWritingWhileRiding;`)(speak, () => voiceBusy);
    listeners.push(...add.mock.calls);
    add.mockRestore();
  });

  afterEach(() => {
    listeners.splice(0).forEach(([type, fn]) => document.removeEventListener(type, fn));
    delete window.showToast;
    delete window.lastMovingFixAt;
    jest.useRealTimers();
  });

  test("en roulant : le champ se referme, le message est affiché et dit", () => {
    window.lastMovingFixAt = Date.now();
    field.focus();
    expect(document.activeElement).not.toBe(field);
    expect(window.showToast).toHaveBeenCalledWith(MESSAGE, "error");
    expect(speak).toHaveBeenCalledWith(MESSAGE);
  });

  test("pendant une consigne de virage : le message est affiché, sans couper la voix", () => {
    voiceBusy = true;
    window.lastMovingFixAt = Date.now();
    field.focus();
    expect(window.showToast).toHaveBeenCalledWith(MESSAGE, "error");
    expect(speak).not.toHaveBeenCalled();
  });

  test("à l'arrêt, à pied ou GPS muet : on écrit normalement", () => {
    field.focus(); // aucun relevé GPS
    expect(document.activeElement).toBe(field);
    field.blur();
    window.lastMovingFixAt = Date.now() - 6000; // arrêté depuis 6 s
    field.focus();
    expect(document.activeElement).toBe(field);
    expect(window.showToast).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  });

  test("plusieurs appuis de suite : un seul message, mais le champ reste fermé", () => {
    window.lastMovingFixAt = Date.now();
    for (let i = 0; i < 5; i++) field.focus();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(field);
    jest.advanceTimersByTime(5000);
    window.lastMovingFixAt = Date.now();
    field.focus();
    expect(speak).toHaveBeenCalledTimes(2);
  });

  test("on redémarre au milieu d'une phrase : le clavier se ferme, le texte reste", () => {
    const note = document.getElementById("note");
    note.focus();
    note.value = "Station fermée";
    window.lastMovingFixAt = Date.now();
    note.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.activeElement).not.toBe(note);
    expect(note.value).toBe("Station fermée");
  });

  test("un réglage sans clavier (couleur) n'est pas concerné", () => {
    window.lastMovingFixAt = Date.now();
    document.getElementById("couleur").focus();
    expect(window.showToast).not.toHaveBeenCalled();
    expect(refuse()).toBe(true);
  });

  test("branchée dans l'appli et la page Radar, et le code du cortège n'est pas demandé en roulant", () => {
    expect(read("app-ui.js")).toMatch(/import ['"]\.\/ecrire-en-roulant\.js['"]/);
    expect(read("radar-danger.js")).toMatch(/import ['"]\.\/ecrire-en-roulant\.js['"]/);
    expect(read("cortege-mode.js")).toMatch(/if \(refuseWritingWhileRiding\(\)\) return;\s*const code = prompt\(/);
  });
});
