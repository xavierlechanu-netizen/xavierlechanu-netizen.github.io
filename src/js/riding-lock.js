/**
 * riding-lock.js — Menus fermés en roulant (26/12/2026) : au-dessus de 10 km/h, toucher un bouton de
 * la barre du bas ou un champ d'adresse demande de s'arrêter au lieu d'ouvrir. Le SOS reste libre
 * (dock.js) ; la carte, le guidage et les signalements de danger ne passent pas par ici.
 * « Dans un endroit sûr », pas « sur le bas-côté » : en ville, l'accotement n'est pas toujours permis (R417-1).
 */
import { speak, isVoiceBusy } from "./voice-engine.js";

export const PHRASE_ARRET = "Mouvement détecté. Pour votre sécurité, arrêtez-vous dans un endroit sûr.";
// Âge maximal du dernier relevé GPS à plus de 10 km/h : après l'arrêt ou sans GPS, tout se rouvre
const ROULE_MS = 5000;
const AFFICHAGE_MS = 5000;

let hideTimer = 0;

const isRolling = () => Date.now() - (window.lastMovingFixAt || 0) < ROULE_MS;

function showAlert() {
  const shown = document.getElementById("riding-lock-alert");
  shown?.remove();
  const box = document.createElement("div");
  box.id = "riding-lock-alert";
  box.setAttribute("role", "alert");
  // pointer-events:none : le message ne doit jamais gêner un appui sur le SOS ou sur « Arrêter »
  box.style.cssText = "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:min(90vw,420px);box-sizing:border-box;background:#111;border:3px solid #ffb703;color:#fff;padding:18px;border-radius:14px;z-index:20001;text-align:center;font-size:1.35rem;font-weight:bold;line-height:1.35;pointer-events:none;";
  box.textContent = `⚠️ ${PHRASE_ARRET}`;
  document.body.appendChild(box);
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => box.remove(), AFFICHAGE_MS);
  // Ne coupe pas une consigne du GPS, et une seule fois : redite à chaque appui, elle ferait expirer un virage
  if (!shown && !isVoiceBusy()) speak(PHRASE_ARRET);
}

/** Enveloppe une action : en roulant, demande de s'arrêter au lieu de l'exécuter (vérifié à l'appui). */
export function stoppedOnly(action) {
  return (...args) => (isRolling() ? showAlert() : action(...args));
}

document.addEventListener("focusin", (e) => {
  if (!e.target.matches("#route-search, #route-start") || !isRolling()) return;
  e.target.blur(); // referme le clavier
  showAlert();
});
