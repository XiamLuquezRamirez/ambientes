// node scripts/probar-mago.js — comprueba que las partidas son válidas y distintas entre sí.
const R = require("../reglas.js");
const cfg = JSON.parse(require("fs").readFileSync(__dirname + "/../config.json", "utf8"));
let mal = 0;
for (const nivel of ["5"]) {
    const set = new Set(), cnt = { teatro: {}, truco: {}, salida: {}, entrada: {}, patron: {} }, ob = {}, cands = [];
    for (let s = 1; s <= 300; s++) {
        const p = R.crearPartida(cfg, { semilla: s }, nivel);
        const v = R.validarPartida(cfg, p);
        if (v.length) { mal++; console.log("inválida", nivel, s, v[0]); }
        set.add(JSON.stringify([p.teatro, p.rondas.map(r => [r.truco, r.salida, r.entrada, r.patron, r.obras, r.faltan, r.cands.map(c => c.id), r.colores, r.puestos.map(q => [q.x, q.y])])]));
        p.rondas.forEach(r => { cnt.teatro[r.teatro] = 1; cnt.truco[r.truco] = 1; cnt.salida[r.salida] = 1; cnt.entrada[r.entrada] = 1; cnt.patron[r.patron] = 1; r.obras.forEach(i => ob[i] = (ob[i] || 0) + 1); });
        // la primera ronda no debe ser siempre igual
    }
    // variación entre partidas: ¿cuántas veces se repite la primera ronda con los mismos objetos y el mismo faltante?
    const prim = new Set();
    for (let s = 1; s <= 300; s++) { const r = R.crearPartida(cfg, { semilla: s }, nivel).rondas[0]; prim.add(r.obras.slice().sort().join() + "|" + r.faltan.join()); }
    console.log("nivel", nivel, "→ partidas distintas:", set.size + "/300", "| ronda 1 distintas:", prim.size, "| variantes:", Object.keys(cnt).map(k => k + "=" + Object.keys(cnt[k]).length).join(" "), "| objetos:", Object.keys(ob).length);
    if (set.size < 295) mal++;
}
console.log(mal ? "HAY PROBLEMAS: " + mal : "OK");
process.exit(mal ? 1 : 0);
