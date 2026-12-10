import { db, auth, CONFIG, secureGetItem, secureSetItem } from './config.js';
import { registerAction } from './actionRegistry.js';

﻿/**
 * ⚖️ BASE JURIDIQUE — POCKET LAWYER : droit français seulement (Légifrance).
 * Les fiches des autres pays ont été retirées le 10/12/2026 : personne ne les avait vérifiées.
 * Dernière mise à jour : 14 juillet 2026
 *
 * Structure : window.LegalDatabase[pays][thème]
 * Chaque entrée contient : title, content, source, url
 *
 * Avertissement (AI Act UE 2024/1689) : Ces informations sont fournies
 * à titre indicatif et sont soumises à contrôle humain.
 */

window.LegalDatabase = {
  // ═══════════════════════════════════════════════════════════════
  // 🇫🇷 FRANCE — Source : Légifrance (legifrance.gouv.fr)
  // ═══════════════════════════════════════════════════════════════
  france: {
    _flag: "🇫🇷",
    _name: "France",
    _source: "Légifrance — legifrance.gouv.fr",
    _keywords: ["france", "français", "francais", "légifrance", "legifrance"],

    plaque: {
      keywords: ["plaque"],
      title: "🇫🇷 Plaque d'immatriculation — Art. R317-8 Code de la Route",
      content:
        "Un cyclomoteur peut ne porter qu'une plaque, <strong>fixée en évidence et de manière inamovible à l'arrière</strong>. Elle doit rester dans un état d'entretien permettant sa lecture.<br><strong>Sanction :</strong> ne pas respecter les règles d'entretien, de caractéristiques ou de pose est puni de l'amende prévue pour les contraventions de la <strong>quatrième classe</strong>, même si la plaque tient encore. L'immobilisation du véhicule peut être prescrite.<br>Refixez-la solidement avant de reprendre la route.",
      source: "Légifrance — Art. R317-8, version en vigueur depuis le 16/06/2025",
      url: "legifrance.gouv.fr/codes/article_lc/LEGIARTI000042266062",
    },

    casque: {
      keywords: ["casque", "helmet"],
      title: "🇫🇷 Port du Casque — Art. R431-1 Code de la Route",
      content:
        "Le port du casque homologué <strong>ECE 22.06</strong> est obligatoire pour tout conducteur et passager de 2-roues motorisé.<br><strong>Sanction :</strong> 135€ d'amende (contravention 4ème classe) + retrait de 3 points.",
      source: "Légifrance — Art. R431-1 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    debridage: {
      keywords: ["débrid", "debride", "kité", "kit"],
      title: "🇫🇷 Débridage — Art. L317-5 Code de la Route",
      content:
        "Le débridage d'un cyclomoteur est un <strong>délit</strong>. Vous risquez <strong>135€ d'amende</strong> pour le propriétaire, mais surtout, <strong>votre assurance s'annule</strong> en cas d'accident corporel. Les assureurs se retournent contre vous pour payer les dommages aux victimes.",
      source: "Légifrance — Art. L317-5 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    stupefiants: {
      keywords: ["stup", "drogue", "fumé", "positif", "cannabis", "thc"],
      title: "🇫🇷 Conduite sous Stupéfiants (Délit)",
      content:
        "Même avec un BSR, vous risquez jusqu'à <strong>4500€ d'amende</strong>, 2 ans de prison, et l'immobilisation du scooter. Il n'y a pas de perte de points sur un BSR. S'il s'agit d'une première infraction, le juge peut faire preuve de clémence si vous montrez des preuves médicales.",
      source: "Légifrance — Art. L235-1 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    alcool: {
      keywords: ["alcool", "boire", "ivre", "alcoolémie"],
      title: "🇫🇷 Alcoolémie — Art. L234-1",
      content:
        "Pour un permis probatoire ou BSR, la limite légale est de <strong>0,2 g/L</strong>. Vous risquez l'immobilisation immédiate du cyclomoteur et de fortes amendes. Au-delà de 0,8 g/L : délit pénal (2 ans de prison, 4500€).",
      source: "Légifrance — Art. L234-1 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    assurance: {
      keywords: ["assurance", "assuré"],
      title: "🇫🇷 Défaut d'Assurance (Délit) — Art. L324-2",
      content:
        "Conduire sans assurance coûte jusqu'à <strong>3750€ d'amende</strong>. En cas d'accident, le Fonds de Garantie indemnise la victime mais <strong>vous réclamera le remboursement</strong>, potentiellement toute votre vie.",
      source: "Légifrance — Art. L324-2 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    fuite: {
      keywords: ["fuite", "obtempérer", "obtemperer"],
      title: "🇫🇷 Refus d'Obtempérer / Délit de Fuite",
      content:
        "Cumuler ces délits entraîne des peines de <strong>prison fermes</strong>, des amendes colossales et une interdiction de passer le permis. Ne fuyez jamais un contrôle de police.",
      source: "Légifrance — Art. L233-1 & L231-1 du Code de la Route",
      url: "legifrance.gouv.fr",
    },
    stationnement: {
      keywords: ["stationn", "garé", "parking", "trottoir", "fourrière"],
      title: "🇫🇷 Stationnement 2-Roues — Art. R417-10/11",
      content:
        "Sur un <strong>trottoir</strong> : toléré si le passage piéton (>1,50m) n'est pas entravé. Sur <strong>passage piéton/piste cyclable</strong> : 135€ + fourrière immédiate. Sur <strong>place auto</strong> : toléré si vous payez le stationnement.",
      source: "Légifrance — Art. R417-10 et R417-11",
      url: "legifrance.gouv.fr",
    },
    rgpd: {
      keywords: [
        "rgpd",
        "gdpr",
        "données personnelles",
        "cnil",
        "vie privée",
      ],
      title: "🇫🇷 RGPD — Règlement (UE) 2016/679",
      content:
        "La protection des données personnelles est régie par le <strong>RGPD</strong> (entré en vigueur le 25 mai 2018) et la <strong>Loi Informatique et Libertés</strong> (Loi n°78-17 du 6 janvier 1978). La CNIL est l'autorité de contrôle française.<br>Droits : Accès (Art.15), Rectification (Art.16), Effacement (Art.17), Portabilité (Art.20), Opposition (Art.21).",
      source: "Légifrance & EUR-Lex — Règlement (UE) 2016/679",
      url: "legifrance.gouv.fr | eur-lex.europa.eu",
    },
    retractation: {
      keywords: [
        "remboursement",
        "rétractation",
        "retractation",
        "cgv",
        "numérique",
        "digital",
      ],
      title:
        "🇫🇷 Droit de Rétractation (Contenu Numérique) — Art. L221-28",
      content:
        "Selon l'<strong>Article L221-28 (13°) du Code de la consommation</strong>, le droit de rétractation ne peut pas être exercé pour la fourniture d'un <strong>contenu numérique non fourni sur un support matériel</strong> dont l'exécution a commencé après accord préalable exprès du consommateur et renoncement exprès à son droit de rétractation. Les rapports d'expertise générés ne sont donc <strong>pas remboursables</strong>.",
      source: "Légifrance — Art. L221-28 du Code de la Consommation",
      url: "legifrance.gouv.fr",
    },
    vice_cache: {
      keywords: ["vice", "caché", "cache", "panne", "arnaque", "occasion"],
      title: "🇫🇷 Garantie des Vices Cachés — Art. 1641 Code Civil",
      content:
        "L'<strong>Article 1641 du Code civil</strong> précise que le vendeur est tenu de la garantie à raison des défauts cachés de la chose vendue qui la rendent impropre à l'usage auquel on la destine. L'acheteur a <strong>2 ans à compter de la découverte du vice</strong> pour agir.",
      source: "Légifrance — Art. 1641 du Code Civil",
      url: "legifrance.gouv.fr",
    },
    accident_assurance: {
      keywords: [
        "accident",
        "constat",
        "sinistre",
        "indemnisation",
        "badinter",
      ],
      title: "🇫🇷 Indemnisation des Victimes (Loi Badinter)",
      content:
        "La <strong>Loi n° 85-677 du 5 juillet 1985 (Loi Badinter)</strong> vise à améliorer la situation des victimes d'accidents de la circulation et à accélérer les procédures d'indemnisation. Si vous n'êtes pas responsable, votre assureur doit vous indemniser intégralement de vos préjudices corporels et matériels.",
      source: "Légifrance — Loi Badinter",
      url: "legifrance.gouv.fr",
    },
  },
};

/**
 * 🔍 Moteur de recherche dans la base juridique
 * Utilisé par PocketLawyer.processChatQuery()
 */
window.LegalDatabase.search = function (query) {
  const t = query.toLowerCase();
  const results = [];
  // Début de mot obligatoire : « ue » ne doit pas matcher « quelle », ni « route » une loi étrangère
  const hasTerm = (term) => new RegExp(
    "(^|[^\\p{L}\\p{N}])" + String(term).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "u").test(t);
  const hasWord = (term) => new RegExp(
    "(^|[^\\p{L}\\p{N}])" + String(term).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}\\p{N}])", "u").test(t);

  // 1. Pays nommés dans la question ; sinon le droit français
  let targetCountries = [];
  for (const [countryKey, country] of Object.entries(this)) {
    if (typeof country !== "object" || countryKey === "search") continue;
    if (country._keywords && country._keywords.some(hasWord)) targetCountries.push(countryKey);
  }
  if (targetCountries.length === 0) {
    targetCountries = ["france"];
  }

  // 2. Chercher par mots-clés dans les pays ciblés
  for (const countryKey of targetCountries) {
    const country = this[countryKey];
    if (!country || typeof country !== "object") continue;

    for (const [topicKey, topic] of Object.entries(country)) {
      if (
        topicKey.startsWith("_") ||
        typeof topic !== "object" ||
        !topic.keywords
      )
        continue;
      if (topic.keywords.some(hasTerm)) {
        results.push({
          country: country._name,
          flag: country._flag,
          ...topic,
        });
      }
    }
  }

  return results;
};
