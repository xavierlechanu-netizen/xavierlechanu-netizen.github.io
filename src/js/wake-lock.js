/**
 * wake-lock.js — Garde l'écran allumé pendant la conduite : écran éteint, le téléphone ne donne plus
 * la position au site, donc plus de guidage. Branché par app-core.js (configureGps).
 */
let lock = null;

export async function requestWakeLock() {
  if (!("wakeLock" in navigator) || lock) return;
  // Safari refuse tant que le pilote n'a pas touché l'écran (WebKit, WakeLock.cpp), donc à l'ouverture :
  // on redemande à chaque appui tant que l'écran n'est pas tenu (même écouteur : ajouté une seule fois)
  document.addEventListener("click", requestWakeLock, true);
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => { lock = null; });
  } catch (err) {
    console.warn("mon50cc GPS : écran allumé refusé :", err.message);
  }
}
