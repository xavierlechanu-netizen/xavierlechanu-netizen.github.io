// Les deux demandes d'accord sur la position, sur un petit téléphone : lire la politique de confidentialité puis
// revenir doit ramener à la demande, sans choix enregistré à la place du pilote (26/12/2026).
import { test, expect } from "@playwright/test";
import { fakeIgnTiles } from "./helpers.js";

test.use({ viewport: { width: 375, height: 812 }, permissions: ["geolocation"], geolocation: { latitude: 50.6292, longitude: 3.0573 } });

// « autre » : l'autre demande, déjà acceptée pour que celle-ci soit seule à l'écran
const DEMANDES = {
  "Vos données, Vos règles": { fenetre: "#rgpd-banner", cle: "rgpd_gps_consent", autre: "location_consent_accepted", refus: "Je refuse" },
  "Utilisation de vos données de localisation": { fenetre: "#location-disclosure-modal", cle: "location_consent_accepted", autre: "rgpd_gps_consent", refus: "Refuser" },
};

const RETOURS = {
  "le bouton « Retour à l'application » de la page": (page) => page.getByRole("link", { name: "Retour à l'application" }).click(),
  "le bouton Retour du téléphone": (page) => page.goBack(),
};

for (const [titre, { fenetre, cle, autre, refus }] of Object.entries(DEMANDES)) {
  for (const [nom, revenir] of Object.entries(RETOURS)) {
    test(`${titre} : politique lue, retour à la demande par ${nom}`, async ({ page, context }) => {
      const dialogs = [];
      page.on("dialog", (d) => {
        dialogs.push(d.message());
        d.dismiss().catch(() => {});
      });
      await fakeIgnTiles(context);
      await page.addInitScript((k) => localStorage.setItem(k, "true"), autre);
      await page.goto("/app.html", { waitUntil: "load" });
      await page.locator("#cookie-consent-banner").getByRole("button", { name: "Tout refuser" }).click();

      const demande = page.locator(fenetre);
      await demande.getByRole("link", { name: "Politique de Confidentialité" }).click();
      await expect(page.getByRole("heading", { name: "4. Destinataires et sous-traitants" })).toBeVisible();

      await revenir(page);
      await expect(demande.getByRole("button", { name: "J'accepte" })).toBeVisible();
      await expect(demande.getByRole("button", { name: refus })).toBeVisible();
      expect(await page.evaluate((k) => localStorage.getItem(k), cle)).toBeNull();
      expect(context.pages()).toHaveLength(1);
      expect(dialogs).toEqual([]);
    });
  }
}
