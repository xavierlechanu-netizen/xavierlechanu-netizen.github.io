/**
 * Page Radar (src/js/radar-danger.js) : un danger est envoyé à l'endroit de la croix, pas à celui du téléphone.
 */
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "../src");
const TROU = { lat: 45.6075, lng: 4.0653 };
const ARRET = { lat: 45.60885, lng: 4.0653 }; // arrêté 150 m après le trou

function charger({ choisirEndroit, policeInterdite = () => false }) {
  const code = fs.readFileSync(path.join(SRC, "js/radar-danger.js"), "utf8").replace(/^import .*$/gm, "");
  const signalerAuServeur = jest.fn(async () => "id-serveur");
  // eslint-disable-next-line no-new-func
  const R = new Function("db", "registerAction", "signalerAuServeur", "dangersAutour", "pointsSouverains", "policeInterdite", "MESSAGE_POLICE_SUISSE", "choisirEndroit", "ARRET",
    `${code}\ncurrentPosition = ARRET; selectedDangerType = "POTHOLE"; return { signalerDanger, updateUserPosition };`,
  )({}, () => {}, signalerAuServeur, async () => undefined, { possible: () => true }, policeInterdite, "Police non signalée en Suisse", choisirEndroit, { ...ARRET });
  return { ...R, signalerAuServeur };
}

describe("signalerDanger", () => {
  beforeEach(() => {
    localStorage.clear();
    window.alert = jest.fn();
    document.body.innerHTML = '<div id="panel-signal" class="open"></div><button id="btn-confirm-signal"></button><div id="toast"></div>';
  });

  test("le danger part à l'endroit choisi sur la carte", async () => {
    const choisirEndroit = jest.fn(async () => TROU);
    const R = charger({ choisirEndroit });
    await R.signalerDanger();
    expect(choisirEndroit).toHaveBeenCalledWith(ARRET);
    expect(R.signalerAuServeur).toHaveBeenCalledWith({ type: "POTHOLE", ...TROU });
    expect(document.getElementById("toast").textContent).toMatch(/Danger signalé/);
  });

  test("annulé : rien n'est envoyé, le bouton remarche tout de suite", async () => {
    const R = charger({ choisirEndroit: async () => null });
    await R.signalerDanger();
    expect(R.signalerAuServeur).not.toHaveBeenCalled();
    expect(localStorage.getItem("last_signal_ts")).toBeNull();
    expect(document.getElementById("toast").textContent).toBe("");
    expect(document.getElementById("btn-confirm-signal").disabled).toBe(false);
  });

  test("police : la Suisse est vérifiée à l'endroit choisi, pas à celui du téléphone", async () => {
    const policeInterdite = jest.fn(({ lat }) => lat === TROU.lat);
    const R = charger({ choisirEndroit: async () => TROU, policeInterdite });
    await R.signalerDanger();
    expect(R.signalerAuServeur).not.toHaveBeenCalled();
    expect(window.alert).toHaveBeenCalledWith("Police non signalée en Suisse");
  });

  test("moins de 30 s après le dernier : refusé avant de faire placer la croix", async () => {
    localStorage.setItem("last_signal_ts", String(Date.now()));
    const choisirEndroit = jest.fn(async () => TROU);
    await charger({ choisirEndroit }).signalerDanger();
    expect(choisirEndroit).not.toHaveBeenCalled();
  });
});

test("la page Radar sait que le pilote roule : la croix ne s'ouvre pas en route", () => {
  global.google = { maps: { Marker: jest.fn(), SymbolPath: {} } };
  document.body.innerHTML = '<span id="gps-status"></span>';
  const { updateUserPosition } = charger({ choisirEndroit: async () => TROU });
  const releve = (speed) => {
    window.lastMovingFixAt = 0;
    try {
      updateUserPosition({ coords: { latitude: 45.6, longitude: 4, speed } });
    } catch { /* pas de carte dans ce test */ }
    return window.lastMovingFixAt > 0;
  };
  expect([null, 0, 1.4, 8].map(releve)).toEqual([false, false, false, true]); // arrêt, à pied, 29 km/h
  delete global.google;
});
