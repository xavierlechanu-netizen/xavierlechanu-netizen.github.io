// Fenêtre « Vos données, Vos règles (RGPD) » sur un petit téléphone : lire la politique de confidentialité puis
// revenir doit ramener à la demande, sans choix enregistré à la place du pilote (26/12/2026).
import { test, expect } from "@playwright/test";
import { fakeIgnTiles } from "./helpers.js";

test.use({ viewport: { width: 375, height: 812 }, permissions: ["geolocation"], geolocation: { latitude: 50.6292, longitude: 3.0573 } });

const RETOURS = {
  "le bouton « Retour à l'application » de la page": (page) => page.getByRole("link", { name: "Retour à l'application" }).click(),
  "le bouton Retour du téléphone": (page) => page.goBack(),
};

for (const [nom, revenir] of Object.entries(RETOURS)) {
  test(`politique lue, retour à la demande par ${nom}`, async ({ page, context }) => {
    const dialogs = [];
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      d.dismiss().catch(() => {});
    });
    await fakeIgnTiles(context);
    await page.addInitScript(() => localStorage.setItem("location_consent_accepted", "true"));
    await page.goto("/app.html", { waitUntil: "load" });
    await page.locator("#cookie-consent-banner").getByRole("button", { name: "Tout refuser" }).click();

    const banner = page.locator("#rgpd-banner");
    await banner.getByRole("link", { name: "Lire la Politique de Confidentialité" }).click();
    await expect(page.getByRole("heading", { name: "4. Destinataires et sous-traitants" })).toBeVisible();

    await revenir(page);
    await expect(banner.getByRole("button", { name: "J'accepte" })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Je refuse" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("rgpd_gps_consent"))).toBeNull();
    expect(context.pages()).toHaveLength(1);
    expect(dialogs).toEqual([]);
  });
}
