/**
 * Fenêtres de confidentialité de l'appli (src/js/privacy-manager.js) : elles renvoient à la vraie politique
 * (privacy.html) et ne la contredisent pas.
 *
 * Avant le 26/12/2026, « Lire la Politique de Confidentialité » affichait un résumé écrit à la main (« Partage
 * tiers : AUCUN », traces SOS gardées « jusqu'à leur suppression »), et « Supprimer mon compte » promettait une
 * suppression « immédiate et définitive » de toutes les données au nom de lois citées sans source.
 * L'aller-retour complet dans un navigateur est dans e2e/consentement-rgpd.e2e.js.
 */
const fs = require("fs");
const path = require("path");

const SRC = path.resolve(__dirname, "../src");
const read = (f) => fs.readFileSync(path.join(SRC, f), "utf8");

beforeAll(() => {
  const code = read("js/privacy-manager.js").replace(/^import .*$/gm, "");
  // Même méthode que les autres tests du projet pour charger un module ES sans transpilation
  // eslint-disable-next-line no-new-func
  new Function(code)();
});

const lienPolitique = (id) =>
  [...document.querySelectorAll(`#${id} a`)].find((a) => a.textContent.includes("Politique de Confidentialité"));

test("demande de consentement : le lien mène à la vraie politique, sans copie du texte ni choix enregistré", () => {
  window.PrivacyManager.init();
  const lien = lienPolitique("rgpd-banner");
  expect(lien.getAttribute("href")).toBe("privacy.html");
  expect(lien.dataset.action).toBeUndefined();
  expect(window.PrivacyManager.showPrivacyPolicy).toBeUndefined();
  expect(localStorage.getItem("rgpd_gps_consent")).toBeNull();
});

test("« Supprimer mon compte » : même délai que la politique, rien d'immédiat ni de loi sans source", () => {
  window.PrivacyManager.showSettingsModal();
  const texte = document.getElementById("privacy-modal").textContent;
  expect(texte).not.toMatch(/immédiate|définitive|toutes les données|CCPA|APPI|PDPA|POPIA|Malabo/);
  expect(texte).toContain("30 jours au plus");
  expect(read("privacy.html")).toContain("au plus tard 30 jours après votre demande");
  expect(lienPolitique("privacy-modal").getAttribute("href")).toBe("privacy.html");
});
