/**
 * Interrupteur des services serveur (15/11/2026).
 *
 * La facturation Google du projet Firebase est coupée : toutes les Cloud Functions répondent
 * « 500 » (paiements, météo, copilote, points, notes des garages…), en attendant le serveur
 * souverain OVHcloud. Plutôt que d'attendre une erreur technique (« internal », délai dépassé),
 * chaque appel échoue tout de suite avec un message clair, que les écrans affichent déjà
 * (ils montrent err.message).
 *
 * Remettre CONFIG.SERVICES_SERVEUR_ACTIFS à true (config.js) quand les services répondent à nouveau.
 */

export const MESSAGE_SERVICE_INDISPONIBLE =
  "Ce service n'est pas disponible pour le moment. Il reviendra quand il sera installé sur nos serveurs en France.";

export class ServiceIndisponibleError extends Error {
  constructor(message = MESSAGE_SERVICE_INDISPONIBLE) {
    super(message);
    this.name = "ServiceIndisponibleError";
    this.indisponible = true;
  }
}

/** Adresses des Cloud Functions (appel direct ou via Cloud Run). */
export const SERVEUR_FIREBASE = /\.cloudfunctions\.net\/|\.a\.run\.app/;

/**
 * Installe l'interrupteur. Sans effet si `actif` est vrai.
 * @param {{ win: Window, firebaseNs: object, actif: boolean }} cible
 */
export function installServiceGuard({ win, firebaseNs, actif }) {
  if (actif) return false;
  const refus = () => Promise.reject(new ServiceIndisponibleError());
  // firebase.functions("europe-west1").httpsCallable("…")(données)
  if (firebaseNs) {
    firebaseNs.functions = () => ({ httpsCallable: () => refus, useEmulator() {} });
  }
  // fetch direct vers les Cloud Functions (api-client.js, météo, copilote, Légifrance…)
  if (win && typeof win.fetch === "function") {
    const fetchOrigine = win.fetch.bind(win);
    win.fetch = (input, init) => {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      return SERVEUR_FIREBASE.test(url) ? refus() : fetchOrigine(input, init);
    };
  }
  return true;
}

/**
 * Firebase n'est plus chargé par le site (11/12/2026) : Firestore est fermé (règles « tout refusé »
 * depuis le 24/11/2026) et les comptes, points et paiements sont sur le serveur souverain.
 * À sa place, un objet de même forme qui ne contacte personne, pour le vieux code encore présent :
 * lectures Firestore vides, écritures refusées avec ce message, aucune connexion Firebase.
 */
export const MESSAGE_BIENTOT_DISPONIBLE =
  "Bientôt disponible : cette fonction revient dès qu'elle sera installée sur nos serveurs en France.";

function resultatVide() {
  // Sert à la fois de document absent et de liste vide
  return { empty: true, size: 0, docs: [], exists: false, id: "", data: () => undefined, forEach() {}, docChanges: () => [] };
}

function referenceEnPause() {
  const refus = () => Promise.reject(new ServiceIndisponibleError(MESSAGE_BIENTOT_DISPONIBLE));
  const ref = {
    id: "",
    path: "",
    get: () => Promise.resolve(resultatVide()),
    onSnapshot(...args) {
      const suite = args.find((a) => typeof a === "function") || args.map((a) => a && a.next).find(Boolean);
      if (suite) Promise.resolve().then(() => suite(resultatVide()));
      return () => {};
    },
    add: refus,
    set: refus,
    update: refus,
    delete: refus,
  };
  for (const m of ["doc", "collection", "where", "orderBy", "limit", "limitToLast", "startAt", "startAfter", "endAt", "endBefore", "withConverter"]) {
    ref[m] = () => ref;
  }
  return ref;
}

/** Remplaçant de firebase (compat) : firebase.firestore(), firebase.auth(), firebase.functions(). */
export function createFirebaseArret() {
  const refus = (message) => () => Promise.reject(new ServiceIndisponibleError(message));
  const db = {
    collection: referenceEnPause,
    collectionGroup: referenceEnPause,
    doc: referenceEnPause,
    batch: () => ({ set() {}, update() {}, delete() {}, commit: refus(MESSAGE_BIENTOT_DISPONIBLE) }),
    runTransaction: refus(MESSAGE_BIENTOT_DISPONIBLE),
    useEmulator() {},
  };
  // currentUser est redirigé vers le pilote du serveur souverain par comptes.js
  const auth = {
    currentUser: null,
    onAuthStateChanged(suite) {
      if (typeof suite === "function") Promise.resolve().then(() => suite(null));
      return () => {};
    },
    signOut: () => Promise.resolve(),
    signInWithEmailAndPassword: refus(),
    createUserWithEmailAndPassword: refus(),
    signInWithCustomToken: refus(),
    useEmulator() {},
  };
  const functions = () => ({ httpsCallable: () => refus(), useEmulator() {} });
  // Valeurs spéciales des écritures : jamais envoyées, toute écriture est refusée
  const firestore = Object.assign(() => db, {
    FieldValue: { serverTimestamp: () => new Date(), increment: (n) => n, delete: () => null },
    Timestamp: { fromMillis: (ms) => new Date(ms), now: () => new Date() },
  });
  return { apps: [], initializeApp() {}, app: () => ({ functions }), functions, firestore, auth: () => auth };
}
