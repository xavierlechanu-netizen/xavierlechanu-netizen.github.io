/**
 * ecrire-en-roulant.js — En roulant, toucher un champ de texte n'ouvre pas le clavier : l'appli
 * demande de s'arrêter dans un endroit sûr. Les boutons (SOS, dangers, arrêt du guidage) restent libres.
 */
import { speak, isVoiceBusy } from "./voice-engine.js";

const MESSAGE = "Vous roulez. Pour votre sécurité, arrêtez-vous dans un endroit sûr avant d'écrire.";
// lastMovingFixAt = dernier relevé GPS à plus de 10 km/h (app-core.js, radar-danger.js). Pas isRiding : vrai dès
// 2 km/h, donc à pied, et il reste vrai si le GPS se tait.
const RIDING_MS = 5000;
const REPEAT_MS = 4300; // durée du message à l'écran (showToast)
const NO_KEYBOARD = ["checkbox", "radio", "range", "color", "file"];
let shownAt = 0;

/** Vrai si le pilote roule : aussi utilisé pour fermer les menus (riding-lock.js). */
export const isRolling = () => Date.now() - (window.lastMovingFixAt || 0) <= RIDING_MS;

export function refuseWritingWhileRiding() {
  const now = Date.now();
  if (!isRolling()) return false;
  if (now - shownAt > REPEAT_MS) {
    shownAt = now;
    window.showToast(MESSAGE, "error");
    if (!isVoiceBusy()) speak(MESSAGE); // speak() couperait une consigne de virage en cours
  }
  return true;
}

// « input » : le pilote avait commencé à écrire à l'arrêt, puis il redémarre
for (const type of ["focusin", "input"]) {
  document.addEventListener(type, ({ target }) => {
    if (!target.matches("input, textarea") || NO_KEYBOARD.includes(target.type)) return;
    if (refuseWritingWhileRiding()) target.blur();
  });
}
