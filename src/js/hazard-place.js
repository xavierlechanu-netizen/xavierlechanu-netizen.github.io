import { readLatLng } from "./map-engine.js";

// Relevé GPS à plus de 10 km/h depuis moins de 5 s : un pilote à pied ou une vieille vitesse ne comptent pas
const enRoulant = () => Date.now() - (window.lastMovingFixAt || 0) < 5000;

/**
 * Où est le danger ? On signale à l'arrêt, souvent plus loin que le trou : le pilote fait glisser la carte pour mettre
 * la croix dessus (avant le 26/12/2026, la position du téléphone était enregistrée et le GPS contournait le mauvais endroit).
 * En roulant, rien à toucher : la position du téléphone est gardée. Carte à part : le suivi et le guidage ne bougent pas.
 * Renvoie { lat, lng }, ou null si le pilote annule ou repart.
 */
export function choisirEndroit(depart) {
  if (enRoulant() || !window.google?.maps) return Promise.resolve(depart);
  return new Promise((resolve) => {
    const ecran = document.createElement("div");
    ecran.id = "choix-endroit";
    ecran.setAttribute("role", "dialog");
    ecran.setAttribute("aria-modal", "true");
    ecran.setAttribute("aria-labelledby", "choix-endroit-consigne");
    // Au-dessus de l'appli, mais sous l'alerte SOS (z-index maximal, app-ui.js)
    ecran.style.cssText = "position:fixed; inset:0; z-index:200000; display:flex; flex-direction:column; background:#111; color:#fff; font-family:Inter,sans-serif;";

    const consigne = document.createElement("p");
    consigne.id = "choix-endroit-consigne";
    consigne.style.cssText = "margin:0; padding:calc(14px + env(safe-area-inset-top)) 16px 14px; text-align:center; font-weight:600;";
    consigne.textContent = "Faites glisser la carte pour mettre la croix sur le danger.";

    const cadre = document.createElement("div");
    cadre.style.cssText = "position:relative; flex:1;";
    const fond = document.createElement("div");
    fond.style.cssText = "position:absolute; inset:0;";
    const croix = document.createElement("div");
    croix.style.cssText = "position:absolute; left:50%; top:50%; width:44px; height:44px; transform:translate(-50%,-50%); z-index:1000; pointer-events:none; filter:drop-shadow(0 0 2px #fff) drop-shadow(0 0 2px #fff); background:linear-gradient(#d00,#d00) center/4px 100% no-repeat, linear-gradient(#d00,#d00) center/100% 4px no-repeat;";
    cadre.append(fond, croix);

    const boutons = document.createElement("div");
    boutons.style.cssText = "display:flex; gap:12px; padding:14px 16px calc(14px + env(safe-area-inset-bottom));";
    const bouton = (texte, style, action) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texte;
      b.style.cssText = `flex:1; min-height:52px; border:none; border-radius:12px; font-size:1.05rem; font-weight:700; cursor:pointer; ${style}`;
      b.addEventListener("click", action);
      boutons.append(b);
    };

    const fermer = (endroit) => {
      clearInterval(veille);
      carte.remove();
      ecran.remove();
      resolve(endroit);
    };
    const veille = setInterval(() => { if (enRoulant()) fermer(null); }, 1000); // reparti : le GPS doit redevenir visible
    bouton("Annuler", "background:#444; color:#fff;", () => fermer(null));
    bouton("Confirmer", "background:#5ce6ff; color:#000;", () => fermer(readLatLng(carte.getCenter())));

    // La carte en dernier : posée avant les boutons, ils la rétrécissaient et la croix s'ouvrait à 21 m du pilote
    ecran.append(consigne, cadre, boutons);
    document.body.append(ecran);
    // Zoom 17 : environ 300 m de large sur un téléphone, et 30 m (la zone que le GPS contourne) se voient encore
    const carte = new google.maps.Map(fond, { center: depart, zoom: 17, zoomControl: true });
    new google.maps.Marker({
      map: carte, position: depart, title: "Vous êtes ici",
      icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: "#1a73e8", strokeColor: "#fff", strokeWeight: 3 },
    });

    ecran.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(null); });
    fond.focus(); // les flèches du clavier déplacent la carte
  });
}
