/**
 * @jest-environment node
 *
 * Capteurs du boîtier : gyroscope décodé par le serveur, commande du GPS LC76G,
 * conversion des registres du LSM6DSOX (compilée avec gcc ; passée si gcc manque).
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { decodeRawFrame } = require("../functions/api/blackbox-core");

const FW = path.join(__dirname, "..", "hardware", "firmware");

test("le serveur décode le gyroscope aux octets 53 à 58 de la trame", () => {
    const b = Buffer.alloc(64);
    b.writeInt16LE(20000, 53);
    b.writeInt16LE(-155, 55);
    b.writeInt16LE(1, 57);
    expect(decodeRawFrame(b.toString("hex")).gyroDps).toEqual({ x: 2000, y: -15.5, z: 0.1 });
});

test("la commande 10 Hz envoyée au GPS a une somme de contrôle juste", () => {
    const src = fs.readFileSync(path.join(FW, "main", "main.c"), "utf8");
    const [, body, sum] = src.match(/"\$(PAIR050,100)\*([0-9A-F]{2})\\r\\n"/);
    const xor = [...body].reduce((x, c) => x ^ c.charCodeAt(0), 0);
    expect(parseInt(sum, 16)).toBe(xor);
});

const C = `
#include <stdio.h>
#include "imu_convert.h"
int main(void) {
    /* gyro X = +1000, Y = -1000, Z = 0 ; accel X = 0, Y = 0, Z = 2049 (1 g) */
    const uint8_t raw[12] = {0xE8,0x03, 0x18,0xFC, 0,0, 0,0, 0,0, 0x01,0x08};
    imu_data_t d;
    lsm6dsox_convert(raw, &d);
    printf("%d %d %d %d %d %d %.2f %.1f", d.gyro_x_dps10, d.gyro_y_dps10, d.gyro_z_dps10,
           d.accel_x_mg, d.accel_y_mg, d.accel_z_mg, d.accel_g, d.lean_angle);
    return 0;
}`;

let sortie = null;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "imu-"));
try {
    fs.writeFileSync(path.join(dir, "t.c"), C);
    execFileSync("gcc", ["-std=c11", "-Wall", "-Werror", "-I", path.join(FW, "components", "imu"),
        path.join(dir, "t.c"), "-lm", "-o", path.join(dir, "t")], { stdio: "pipe" });
    sortie = execFileSync(path.join(dir, "t")).toString();
} catch (e) {
    if (e.code !== "ENOENT") throw e;
}

(sortie === null ? test.skip : test)("registres LSM6DSOX → forces G et degrés par seconde", () => {
    expect(sortie).toBe("700 -700 0 0 0 999 1.00 0.0");
});

/* Broche non configurée en entrée = toujours lue 0 ; seules GPIO0 à GPIO5 réveillent l'ESP32-C3
 * de la veille profonde (doc ESP-IDF v5.3, pages « GPIO » et « Sleep Modes »). */
test("contact mis : le boîtier endormi se réveille et sait que le contact est mis", () => {
    const src = fs.readFileSync(path.join(FW, "main", "main.c"), "utf8");
    expect(src).toMatch(/gpio_set_direction\(PIN_VEXT_SENSE, GPIO_MODE_INPUT\)/);
    const veille = src.match(/static void enter_deep_sleep\(void\)\s*\{[\s\S]*?\n\}/)[0];
    expect(veille).toMatch(/1ULL << PIN_VEXT_SENSE/);
    expect(veille).toMatch(/1ULL << PIN_TAMPER_LIGHT/);

    const kconfig = fs.readFileSync(path.join(FW, "main", "Kconfig.projbuild"), "utf8");
    for (const broche of ["VEXT_SENSE", "TAMPER_LIGHT"]) {
        expect(kconfig).toMatch(new RegExp(`config BB_PIN_${broche}\\r?\\n.*\\r?\\n\\s+range -1 5\\r?\\n`));
    }
});

test("réveil de la minuterie contact coupé : le boîtier se rendort sans attendre 5 minutes", () => {
    const src = fs.readFileSync(path.join(FW, "main", "main.c"), "utf8");
    expect(src).toMatch(/esp_sleep_get_wakeup_cause\(\) == ESP_SLEEP_WAKEUP_TIMER\)\s*\{?\s*last_ext_power_time -= \(int64_t\)DEEP_SLEEP_TIMEOUT;/);
});
