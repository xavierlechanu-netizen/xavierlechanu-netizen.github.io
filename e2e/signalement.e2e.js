// Signaler un danger à l'arrêt : le pilote fait glisser la carte sous la croix, et c'est cet endroit qui part au serveur.
// Écran de téléphone (375 px), serveur simulé : aucun danger n'est vraiment signalé.
import { test, expect } from "@playwright/test";
import { fakeIgnTiles } from "./helpers.js";

const ARRET = { latitude: 45.6075, longitude: 4.0653 };
const GLISSE_PX = 180; // la carte descend : le trou est plus au nord que le pilote
const METRES_PAR_PX = (156543.03 * Math.cos((ARRET.latitude * Math.PI) / 180)) / 2 ** 17;

test.use({ viewport: { width: 375, height: 667 }, geolocation: ARRET, permissions: ["geolocation"], serviceWorkers: "block", actionTimeout: 5000 });

async function ouvrir(page, url) {
  const envois = [];
  await fakeIgnTiles(page.context());
  await page.route("https://api.mon50ccetmoi.com/**", (route) => {
    const req = route.request();
    const entetes = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
    if (req.method() === "POST" && req.url().endsWith("/hazards")) {
      envois.push(req.postDataJSON());
      return route.fulfill({ status: 201, headers: entetes, json: { hazardId: "11111111-1111-4111-8111-111111111111" } });
    }
    return route.fulfill({ status: 200, headers: entetes, json: { hazards: [] } });
  });
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await page.addInitScript(() => {
    localStorage.setItem("location_consent_accepted", "true");
    localStorage.setItem("rgpd_gps_consent", "false"); // bandeau de la première ouverture déjà répondu
    const partie = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "");
    const jeton = `${partie({ alg: "ES256" })}.${partie({ iat: Date.now() / 1000, exp: Date.now() / 1000 + 3600 })}.x`;
    localStorage.setItem("sovereign_session", JSON.stringify({ token: jeton, refreshToken: jeton, user: { uid: "u1", email: "essai@mon50cc.internal" } }));
  });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => window.currentPosition || document.getElementById("gps-status")?.textContent.includes("actif"));
  const refuse = page.locator("#cookie-consent-banner").getByRole("button", { name: "Tout refuser" });
  if (await refuse.isVisible().catch(() => false)) await refuse.click();
  return envois;
}

async function placerLaCroix(page, capture) {
  const ecran = page.locator("#choix-endroit");
  await expect(ecran).toBeVisible();
  await page.waitForTimeout(500);
  await page.mouse.move(187, 250);
  await page.mouse.down();
  await page.mouse.move(187, 250 + GLISSE_PX, { steps: 12 });
  await page.waitForTimeout(300); // sans élan : la carte s'arrête sous le doigt
  await page.mouse.up();
  await page.waitForTimeout(300);
  if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${capture}.png` });
  await ecran.getByRole("button", { name: "Confirmer" }).click();
  await expect(ecran).toHaveCount(0);
}

function auBonEndroit(envoi) {
  const versLeNord = (envoi.lat - ARRET.latitude) * 111195;
  expect(Math.abs(versLeNord - GLISSE_PX * METRES_PAR_PX)).toBeLessThan(5);
  expect(Math.abs(envoi.lng - ARRET.longitude)).toBeLessThan(0.00005);
}

test("application : menu, croix, puis envoi de l'endroit choisi", async ({ page }) => {
  const envois = await ouvrir(page, "/app.html");
  await page.evaluate(() => window.toggleHazardMenu());
  await page.evaluate(() => document.querySelector("#hazard-options [data-action*='Route Dégradée']").click());
  await placerLaCroix(page, "appli");
  await expect.poll(() => envois.length).toBe(1);
  expect(envois[0].type).toBe("pothole");
  auBonEndroit(envois[0]);
});

test("page Radar : type, croix, puis envoi de l'endroit choisi", async ({ page }) => {
  const envois = await ouvrir(page, "/radar-danger.html");
  await page.locator(".btn-signal-header").click();
  await page.locator('.type-btn[data-id="POTHOLE"]').click();
  await page.locator("#btn-confirm-signal").click();
  await placerLaCroix(page, "radar");
  await expect.poll(() => envois.length).toBe(1);
  expect(envois[0].type).toBe("pothole");
  auBonEndroit(envois[0]);
});
