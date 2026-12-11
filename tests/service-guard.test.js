/**
 * @jest-environment node
 *
 * Interrupteur des services serveur (src/js/service-guard.js) : tant que les Cloud Functions
 * sont à l'arrêt, chaque appel échoue tout de suite avec un message clair.
 */
const fs = require("fs");
const path = require("path");

const code = fs.readFileSync(path.join(__dirname, "../src/js/service-guard.js"), "utf8").replace(/^export /gm, "");
// Même méthode que les autres tests du projet pour charger un module ES sans transpilation
// eslint-disable-next-line no-new-func
const M = new Function(`${code}; return { installServiceGuard, createFirebaseArret, ServiceIndisponibleError, MESSAGE_SERVICE_INDISPONIBLE, MESSAGE_BIENTOT_DISPONIBLE };`)();

function fausseFenetre() {
  const appels = [];
  return { appels, fetch: async (input) => { appels.push(String(input)); return { ok: true }; } };
}

describe("Interrupteur des services serveur", () => {
  test("éteint : appels Firebase refusés tout de suite, avec le message clair", async () => {
    const win = fausseFenetre();
    const firebaseNs = { functions: () => ({ httpsCallable: () => async () => "réponse" }) };
    expect(M.installServiceGuard({ win, firebaseNs, actif: false })).toBe(true);

    const appel = firebaseNs.functions("europe-west1").httpsCallable("transactPoints");
    await expect(appel({})).rejects.toThrow(M.MESSAGE_SERVICE_INDISPONIBLE);
    await expect(appel({})).rejects.toMatchObject({ name: "ServiceIndisponibleError", indisponible: true });

    await expect(win.fetch("https://europe-west1-mon50ccetmoi.cloudfunctions.net/getVigilanceMeteo")).rejects.toThrow(/pas disponible pour le moment|nos serveurs en France/);
    await expect(win.fetch("https://sendemergencysos-rwdjqtbv2q-ew.a.run.app")).rejects.toThrow(M.ServiceIndisponibleError);
    expect(win.appels).toEqual([]);
  });

  test("éteint : les autres adresses passent normalement (cartes IGN, Firestore…)", async () => {
    const win = fausseFenetre();
    M.installServiceGuard({ win, firebaseNs: {}, actif: false });
    await expect(win.fetch("https://data.geopf.fr/navigation/itineraire")).resolves.toEqual({ ok: true });
    await win.fetch({ url: "https://firestore.googleapis.com/v1/x" });
    expect(win.appels).toHaveLength(2);
  });

  test("allumé : rien n'est modifié", async () => {
    const win = fausseFenetre();
    const fetchAvant = win.fetch;
    const functionsAvant = () => ({});
    const firebaseNs = { functions: functionsAvant };
    expect(M.installServiceGuard({ win, firebaseNs, actif: true })).toBe(false);
    expect(win.fetch).toBe(fetchAvant);
    expect(firebaseNs.functions).toBe(functionsAvant);
  });

  test("config.js installe l'interrupteur, éteint pour l'instant", () => {
    const config = fs.readFileSync(path.join(__dirname, "../src/js/config.js"), "utf8");
    expect(config).toMatch(/SERVICES_SERVEUR_ACTIFS: false/);
    expect(config).toMatch(/installServiceGuard\(/);
  });
});

describe("Firebase plus chargé : remplaçant qui ne contacte personne", () => {
  test("Firestore : lectures vides, écritures refusées avec « Bientôt disponible »", async () => {
    const db = M.createFirebaseArret().firestore();
    const snap = await db.collection("crews").where("a", "==", 1).orderBy("b").limit(3).get();
    expect(snap).toMatchObject({ empty: true, size: 0, docs: [] });
    const doc = await db.collection("users").doc("u").collection("trips").doc("t").get();
    expect(doc.exists).toBe(false);
    expect(doc.data()).toBeUndefined();
    const recu = await new Promise((resolve) => {
      const stop = db.collection("hazards").onSnapshot((x) => resolve(x));
      expect(typeof stop).toBe("function");
    });
    expect(recu.docChanges()).toEqual([]);
    await expect(db.collection("users").doc("u").set({})).rejects.toThrow(M.MESSAGE_BIENTOT_DISPONIBLE);
    await expect(db.collection("crews").add({})).rejects.toMatchObject({ indisponible: true });
    await expect(db.batch().commit()).rejects.toThrow(/Bientôt disponible/);
    await expect(db.runTransaction(async () => {})).rejects.toThrow(/Bientôt disponible/);
  });

  test("connexion Firebase impossible ; currentUser modifiable (comptes.js y met le pilote du serveur)", async () => {
    const fb = M.createFirebaseArret();
    const auth = fb.auth();
    expect(auth.currentUser).toBeNull();
    expect(await new Promise((resolve) => auth.onAuthStateChanged(resolve))).toBeNull();
    await expect(auth.signInWithEmailAndPassword("a@b.fr", "x")).rejects.toThrow(M.MESSAGE_SERVICE_INDISPONIBLE);
    await expect(auth.signOut()).resolves.toBeUndefined();
    Object.defineProperty(auth, "currentUser", { configurable: true, get: () => ({ uid: "pilote" }) });
    expect(fb.auth().currentUser).toEqual({ uid: "pilote" });
    await expect(fb.app().functions("europe-west1").httpsCallable("x")({})).rejects.toThrow(M.ServiceIndisponibleError);
    expect(fb.firestore.FieldValue.serverTimestamp()).toBeInstanceOf(Date);
  });

  test("config.js ne charge plus Firebase et prend le remplaçant", () => {
    const config = fs.readFileSync(path.join(__dirname, "../src/js/config.js"), "utf8");
    expect(config).not.toMatch(/from 'firebase|import 'firebase/);
    expect(config).toMatch(/const firebase = createFirebaseArret\(\);/);
  });
});
