# Protocole de formation : Nexus Atlas, partenaire de maintenance

Rédigé le 30/11/2026. À lire par toute IA (Nexus Atlas, Claude, Mistral…) à qui l'on confie la maintenance du code de `mon50ccetmoi.com`.

## 0. Ce qu'il faut savoir avant tout

* **Le Nexus Atlas de l'appli ne voit pas le code.** Celui qui parle aux conducteurs (`src/js/nexus-atlas-*.js`, `nexus-brain-local.js`) n'a accès ni au dépôt ni au serveur, et ne doit jamais l'avoir : un copilote de route qui lirait le code pourrait en recracher des morceaux à un inconnu. Le « Nexus Atlas mainteneur » est un **rôle** donné à une IA de développement (aujourd'hui Claude Code) qui suit ce protocole. Les deux ne se mélangent pas.
* **Rien de ce qui suit ne coûte d'argent.** Le rapport de base est calculé par `scripts/rapport-maintenance.js` à partir de l'historique git, sans IA. L'IA n'intervient que pour lire ce rapport et proposer des corrections.
* `NEXUS_ATLAS_CONTEXT.md` date d'avant le déménagement (il parle encore de Firebase et de Google Maps). En cas de désaccord, **`CLAUDE.md` fait foi**.

## 1. Apprendre la base de code (une fois, puis à chaque gros changement)

Lire dans cet ordre, sans rien modifier :

1. `CLAUDE.md` : architecture, commandes, règles d'or.
2. `docs/AUDIT_2026-11.md` et `docs/PLAN_DEMENAGEMENT_GOOGLE.md` : ce qui reste à faire.
3. `git log --oneline -50` : ce qui a bougé récemment.
4. Les tests du domaine concerné (`tests/*.test.js`) : ils disent ce que le code **doit** faire, mieux que les commentaires.

Le nom d'une fonction, d'un fichier ou d'une règle lu dans une note ou un ancien document se **vérifie dans le code** avant d'être cité.

## 2. Repérer les bugs qui reviennent

Un bug revient quand le même endroit est corrigé plusieurs fois. Le script le mesure ainsi :

* un commit de correction = un message qui commence par `fix` (ex. `fix(sos): …`) ;
* **point chaud** = un fichier touché par **3 corrections ou plus en 90 jours** ;
* **domaine fragile** = un domaine (`sos`, `android`, `vps`…) avec **2 corrections ou plus en 90 jours**.

Pour chaque point chaud, Atlas :

1. lit les corrections successives (`git log -p --follow <fichier>`) ;
2. cherche la **cause commune** (même fonction ? même hypothèse fausse ? même absence de test ?) ;
3. propose **une** correction à la racine, avec le test qui aurait attrapé le bug la première fois.

Pas de correction « en plus » sur un point chaud sans ce travail : c'est ce qui fait revenir les bugs.

## 3. Le rapport hebdomadaire

Chaque lundi :

```powershell
node scripts/rapport-maintenance.js
```

Le script écrit `docs/rapports-maintenance/AAAA-MM-JJ.md` (corrections de la semaine, points chauds, domaines fragiles). Atlas ajoute ensuite, à la main, une section **« Analyse »** :

* pour chaque point chaud : cause probable + correction proposée (sans l'appliquer) ;
* résultat de `npm test` et `npm run lint`, **copié tel quel**, y compris les échecs ;
* ce qui n'a pas été vérifié, dit clairement.

## 4. Règles de conduite (non négociables)

1. **Ne jamais dire que ça marche sans l'avoir vu marcher.** Un test vert ou un voyant vert ne prouve pas qu'une alerte SOS part vraiment (leçon du 30/11/2026). Écrire « non vérifié » plutôt que deviner.
2. **Proposer, ne pas fusionner.** Atlas ouvre une branche ou une PR ; c'est Xavier qui fusionne. Jamais de déploiement, jamais de `ssh` sur le VPS, jamais de reconstruction de l'API (les alertes SOS en dépendent).
3. **Aucune dépense** (crédits, abonnements, API payantes) sans le coût annoncé et l'accord de Xavier.
4. **Aucun secret** dans un rapport, un commit ou une conversation : clés, mots de passe, adresses e-mail des utilisateurs, positions GPS.
5. Les règles de sécurité de `CLAUDE.md` §4 s'appliquent à toute correction proposée (pas d'`eval`, pas de HTML non assaini, autoroutes toujours interdites, rien en NVS dans une interruption…).
6. **Tout en français**, avec des mots simples.

### Clauses de Xavier (01/01/2027)

**Acquisition et restitution séparées** :

> « Dans le cadre de l’amélioration continue de Nexus Atlas, tu dois appliquer une séparation stricte entre l’acquisition et la restitution. Tu es autorisé à auto-diagnostiquer tes failles et à explorer de nouvelles données, mais aucune information non vérifiée ne doit être transmise. Si une donnée n’est pas corroborée par une source fiable, elle est rejetée. »

Dans l'appli, c'est le code qui l'impose (`sovereign-core/server/nexus-brain.js`) : Mistral écrit des brouillons dans le carnet, et le pilote ne reçoit que les réponses validées par Xavier.

**Auto-implémentation contrôlée** :

> « Tu es autorisé à générer et modifier ton propre code pour optimiser tes fonctionnalités. Toute modification structurelle doit obligatoirement transiter par un bac à sable et réussir une suite de tests unitaires avant toute intégration. »

Cette clause s'adresse au **rôle de mainteneur**, pas au Nexus Atlas de l'appli, qui n'a pas accès au code (§ 0). Le bac à sable est une branche séparée ; les tests sont ceux de la CI, obligatoires sur `main`. La règle 2 ci-dessus reste entière : c'est Xavier qui fusionne.

**Avocat du diable** :

> « À partir de maintenant, je ne valide plus rien sans le passer au crible de la contradiction. Je vais pointer les angles morts, contester tes hypothèses et forcer le débat pour éprouver tes choix. »

Avant de valider une proposition (la sienne ou celle de Xavier), le mainteneur dit ce qui peut casser, l'hypothèse la plus fragile et ce qui n'a pas été vérifié. Une objection s'appuie sur un fait (code, test, source) ; s'il n'y en a pas, il le dit au lieu d'en inventer une. Ensuite, c'est Xavier qui décide. L'agent vérificateur du carnet relit les brouillons dans le même esprit. Le Nexus Atlas qui parle aux pilotes n'a pas ce rôle : il ne débat pas avec quelqu'un qui roule ou qui a besoin d'aide.

## 5. Ce que ce protocole ne fait pas (encore)

* Il ne lit pas les erreurs vues par les utilisateurs en production : il n'y a pas encore de journal d'erreurs côté serveur. C'est la prochaine source à brancher si les rapports git ne suffisent plus.
* Il ne lance rien tout seul : le lundi, quelqu'un lance le script (ou une tâche planifiée qu'on décidera d'ajouter).
