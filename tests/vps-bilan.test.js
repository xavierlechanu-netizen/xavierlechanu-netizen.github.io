/**
 * @jest-environment node
 *
 * check.sh lancé en entier avec de faux docker, curl et id : les 11 services sont regardés (une vraie demande,
 * pas « conteneur en marche »), et les réglages sont comparés par leur contenu, pas par leur date.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const CHECK = path.join(__dirname, "../sovereign-core/deploy/check.sh").replace(/\\/g, "/");
const SERVICES = ["brouter", "valhalla-be", "valhalla-lu", "valhalla-ch", "photon-be", "photon-lu", "photon-ch"];
const marche = (c, code) => spawnSync(c, ["-c", code]).status === 0;
const python3 = marche("python3", "print(1)");
const possible = marche("bash", "true") && (python3 || marche("python", "print(1)"));

const FAUX = {
  id: "echo 0",
  date: 'if [ "$1" = "+%H" ]; then echo "$HEURE"; else exec /usr/bin/date "$@"; fi',
  curl: `url="\${!#}"
case "$url" in *"$PANNE"*) echo "curl: (22) 502" >&2; exit 22 ;; esac
case "$url" in */valhalla/*) echo '{"trip":{}}' ;; */brouter*|*/photon/*) echo '{"features":[{"geometry":{"coordinates":[4,45]}}]}' ;; */health) echo '{"status":"OK"}' ;; esac`,
  docker: `case "$*" in
*"config --hash"*) printf 'caddy h1\\nbrouter h2\\n' ;;
*"ps -aq "*) echo "\${!#}" ;;
*config-hash*caddy) echo h1 ;;
*config-hash*brouter) echo "$HASH_BROUTER" ;;
*"ps --format"*) echo "running " ;;
*2019*) echo '{"b":1,"hide":["/tmp/Caddyfile"],"a":"micro interdit"}' ;;
*adapt*) cat > /dev/null; echo "{\\"a\\":\\"$CADDY_VOULU\\",\\"hide\\":[\\"/dev/stdin\\"],\\"b\\":1}" ;;
*"ollama list"*) [ "$PANNE" = nexus-ia ] || printf 'NAME\\nmistral:7b  x\\n' ;;
esac`,
  ...(python3 ? {} : { python3: 'exec python "$@"' }), // Windows
};

(possible ? describe : describe.skip)("bilan de santé du VPS", () => {
  let dossier;
  beforeAll(() => {
    dossier = fs.mkdtempSync(path.join(os.tmpdir(), "bilan-"));
    for (const [nom, corps] of Object.entries(FAUX)) fs.writeFileSync(path.join(dossier, nom), `#!/usr/bin/env bash\n${corps}\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(dossier, "env"), "API_DOMAIN=api.test\nBACKUP_PING_URL=\n");
  });
  afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

  const bilan = (env = {}) => spawnSync("bash", ["-c", 'cd "$1" && PATH="$PWD:$PATH" ENV_FILE="$PWD/env" bash "$2"', "_", dossier.replace(/\\/g, "/"), CHECK], {
    encoding: "utf8",
    env: { ...process.env, PANNE: "aucune", HEURE: "14", HASH_BROUTER: "h2", CADDY_VOULU: "micro interdit", ...env },
  }).stdout;

  test("tout répond : une ligne ✅ par service, réglages en marche, alerte des sauvegardes à brancher", () => {
    const b = bilan();
    for (const s of [...SERVICES, "nexus-ia"]) expect(b).toMatch(new RegExp(`✅ ${s} `));
    expect(b).toMatch(/✅ Caddy et Docker/);
    expect(b).toMatch(/⚠️ .*BACKUP_PING_URL/);
  });

  test.each(SERVICES)("%s ne répond pas : ❌, même si son conteneur est en marche", (s) => {
    const b = bilan({ PANNE: s === "brouter" ? "/brouter" : `/${s.replace("-", "/")}/` });
    expect(b).toMatch(new RegExp(`❌ ${s} `));
    expect(b.match(/❌ (brouter|valhalla|photon)/g)).toHaveLength(1);
  });

  test("IA de Nexus : ❌ le jour, normal la nuit (coupée de 1 h à 5 h)", () => {
    expect(bilan({ PANNE: "nexus-ia" })).toMatch(/❌ nexus-ia /);
    expect(bilan({ PANNE: "nexus-ia", HEURE: "03" })).toMatch(/✅ nexus-ia /);
  });

  test("réglage du dépôt pas encore en marche : signalé, avec le nom du service", () => {
    // rechargé sans arrêt : recréer le conteneur couperait le SOS
    expect(bilan({ CADDY_VOULU: "autre" })).toMatch(/⚠️ .*Caddy pas à jour.*caddy reload --config \/dev\/stdin --adapter caddyfile < deploy\/Caddyfile/);
    expect(bilan({ HASH_BROUTER: "vieux" })).toMatch(/⚠️ .*Docker pas à jour : brouter/);
  });
});
