// node scripts/probar-escena.js  — comprueba que las partidas son válidas y distintas entre sí.
const R = require("../reglas.js");
const cfg = JSON.parse(require("fs").readFileSync(__dirname + "/../config.json", "utf8"));
let mal = 0, firmas = {};
for (const nivel of ["5"]) {
    const set = new Set(), tipos = {}, esc = {}, oc = {};
    for (let s = 1; s <= 300; s++) {
        const p = R.crearPartida(cfg, { semilla: s }, nivel);
        const v = R.validarPartida ? R.validarPartida(cfg, p, nivel) : [];
        if (v && v.length) { mal++; console.log("inválida", nivel, s, v[0]); }
        const rs = p.rondas || p;
        set.add(JSON.stringify(rs.map(r => [r.escenario, r.oculta, r.patron, r.obras, r.cambios.map(c => [c.tipo, c.id])])));
        rs.forEach(r => { esc[r.escenario] = 1; oc[r.oculta] = 1; r.cambios.forEach(c => tipos[c.tipo] = (tipos[c.tipo] || 0) + 1); });
    }
    console.log("nivel", nivel, "→ partidas distintas:", set.size + "/300", "tipos:", JSON.stringify(tipos), "escenarios:", Object.keys(esc).length, "ocultamientos:", Object.keys(oc).length);
    if (set.size < 295) mal++;
}
console.log(mal ? "HAY PROBLEMAS: " + mal : "OK");
process.exit(mal ? 1 : 0);
