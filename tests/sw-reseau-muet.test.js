/** Service worker : le réseau capte mais ne répond pas (24/12/2026). L'appli s'ouvre avec la page gardée dans le téléphone. */
const fs = require("fs");
const path = require("path");

const code = fs.readFileSync(path.join(__dirname, "../src/public/sw.js"), "utf8");

function charger({ fetch, caches }) {
  const ecouteurs = {};
  const self = { addEventListener: (nom, f) => { ecouteurs[nom] = f; }, location: { origin: "https://site.test" }, skipWaiting: () => {} };
  // eslint-disable-next-line no-new-func
  new Function("self", "caches", "fetch", code)(self, caches, fetch);
  return ecouteurs;
}

function ouvrir({ fetch, gardee }) {
  const ecouteurs = charger({ fetch, caches: {
    match: async (req) => (req === "/offline.html" ? "hors ligne" : gardee),
    open: async () => ({ put: () => {} }),
  } });
  let page = "rien";
  ecouteurs.fetch({
    request: { method: "GET", mode: "navigate", url: "https://site.test/app.html?action=sos" },
    respondWith: (reponse) => { reponse.then((p) => { page = p; }); },
  });
  return () => page;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const muet = () => new Promise(() => {});

test("réseau muet : la page gardée s'ouvre au bout de 4 secondes", async () => {
  const page = ouvrir({ fetch: muet, gardee: "page gardée" });
  await jest.advanceTimersByTimeAsync(3900);
  expect(page()).toBe("rien");
  await jest.advanceTimersByTimeAsync(200);
  expect(page()).toBe("page gardée");
});

test("réseau muet, page jamais gardée : on attend encore le réseau", async () => {
  const page = ouvrir({ fetch: muet, gardee: undefined });
  await jest.advanceTimersByTimeAsync(10000);
  expect(page()).toBe("rien");
});

test("réseau normal : la page du site ; aucun réseau : la page gardée, sinon la page hors ligne", async () => {
  const reponse = { ok: false };
  const enLigne = ouvrir({ fetch: async () => reponse, gardee: "page gardée" });
  const coupe = async () => { throw new TypeError("Failed to fetch"); };
  const gardee = ouvrir({ fetch: coupe, gardee: "page gardée" });
  const jamais = ouvrir({ fetch: coupe, gardee: undefined });
  await jest.advanceTimersByTimeAsync(0);
  expect([enLigne(), gardee(), jamais()]).toEqual([reponse, "page gardée", "hors ligne"]);
});

test("installation : l'appli et la page hors ligne sont gardées avec leurs scripts et leurs styles", async () => {
  const site = {
    "/app.html": '<script src="/assets/app-1.js"></script>',
    "/offline.html": '<script src="/assets/offline-1.js"></script><link href="/css/calme.css" />',
  };
  const gardes = new Set();
  const cache = {
    add: async (u) => gardes.add(u),
    addAll: async (urls) => { for (const u of urls) gardes.add(u); },
    put: async (u) => gardes.add(u),
  };
  const fetch = async (u) => ({ ok: true, clone: () => ({ text: async () => site[u] }) });
  let fini;
  charger({ fetch, caches: { open: async () => cache } }).install({ waitUntil: (p) => { fini = p; } });
  await fini;
  expect([...gardes]).toEqual(expect.arrayContaining(["/app.html", "/assets/app-1.js", "/offline.html", "/assets/offline-1.js", "/css/calme.css"]));
});

test("page hors ligne : chaque bouton a sa fonction (« Réessayer » ne faisait rien)", () => {
  const lire = (f) => fs.readFileSync(path.join(__dirname, "../src", f), "utf8");
  const actions = [...lire("offline.html").matchAll(/data-action="(\w+)/g)].map((m) => m[1]);
  expect(actions).toEqual(["manualRetry"]);
  for (const nom of actions) expect(lire("js/inline-offline-1.js")).toContain(`registerAction("${nom}", ${nom})`);
});
