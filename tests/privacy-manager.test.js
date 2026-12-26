/**
 * Fenêtre de consentement « Vos données, Vos règles (RGPD) » (src/js/privacy-manager.js).
 *
 * Avant le 26/12/2026, « Lire la Politique de Confidentialité » affichait un résumé écrit à la main qui contredisait
 * la vraie page (« Partage tiers : AUCUN », traces SOS gardées « jusqu'à leur suppression »).
 * L'aller-retour complet dans un navigateur est dans e2e/consentement-rgpd.e2e.js.
 */
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "../src");

test("le lien mène à la vraie politique de confidentialité, sans copie du texte ni choix enregistré", () => {
  const code = fs.readFileSync(path.join(SRC, "js/privacy-manager.js"), "utf8").replace(/^import .*$/gm, "");
  // Même méthode que les autres tests du projet pour charger un module ES sans transpilation
  // eslint-disable-next-line no-new-func
  new Function(code)();
  window.PrivacyManager.init();

  const lien = [...document.querySelectorAll("#rgpd-banner a")].find((a) => a.textContent.includes("Politique de Confidentialité"));
  expect(lien.getAttribute("href")).toBe("privacy.html");
  expect(fs.existsSync(path.join(SRC, "privacy.html"))).toBe(true);
  expect(lien.dataset.action).toBeUndefined();
  expect(window.PrivacyManager.showPrivacyPolicy).toBeUndefined();
  expect(localStorage.getItem("rgpd_gps_consent")).toBeNull();
});
