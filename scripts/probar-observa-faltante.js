/* Prueba de node de «¿Qué objeto falta?» (Observa y recuerda 5-6): node scripts/probar-observa-faltante.js */
const path = require("path");
const fs = require("fs");
const dir = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "ObservaYRecuerda",
    "IdentificacionDelObjetoFaltanteMemoriaDeEvocacionAusenteIdentificarElElementoFaltant");
const L = require(path.join(dir, "logica.js"));
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
let fallos = 0;
function ok(c, m) { if (!c) { fallos++; console.error("FALLO:", m); } }

// Config
const errCfg = L.validarConfig(cfg);
ok(errCfg.length === 0, "config válida: " + errCfg.join("; "));
ok(L.POOL.length >= 20, "pool de 20 objetos o más");
L.POOL.forEach(o => ok(fs.existsSync(path.join(dir, cfg.elementos[o.id].img)), "existe " + o.id));
ok(L.ESCENARIOS.length >= 3 && L.TRAVIESOS.length >= 4, "escenarios >= 3 y traviesos >= 4");
const etapas = cfg.niveles[0].etapas;

// Partidas: invariantes
let prev = null;
const escenarios = new Set(), traviesos = new Set(), cambios = new Set(), primeros = [];
for (let s = 1; s <= 600; s++) {
    const p = L.generarPartida({ semilla: s, etapas, evitarFaltantes: prev ? prev.faltantes : [], evitarEscenario: prev && prev.escenario });
    escenarios.add(p.escenario);
    ok(p.rondas.length === etapas.reduce((a, e) => a + e.rondas, 0), "número de rondas");
    p.rondas.forEach((r, i) => {
        const e = etapas[r.nivel - 1];
        const err = L.validarRonda(r, e);
        ok(err.length === 0, "semilla " + s + " ronda " + (i + 1) + ": " + err.join("; "));
        traviesos.add(r.travieso);
        if (r.cambio) cambios.add(r.cambio.tipo);
        if (i > 0) {
            const a = p.rondas[i - 1];
            const fa = a.faltan.map(x => a.slots[x].id), fb = r.faltan.map(x => r.slots[x].id);
            ok(!fa.some(f => fb.indexOf(f) >= 0), "semilla " + s + ": faltante repetido en rondas seguidas");
            ok(a.travieso !== r.travieso, "travieso repetido seguido");
        }
        // Resolver la ronda solo con intentar(): siempre se puede ganar, el error no cambia nada.
        const st = L.estadoInicial(r);
        const copia = JSON.stringify(st);
        const malo = r.pila.find(id => r.slots.every(sl => sl.id !== id));
        if (malo) {
            const res = L.intentar(r, st, { de: "pila", id: malo, hacia: 0 });
            ok(res.tipo === "no" && JSON.stringify(st) === copia, "un error no altera el estado");
        }
        let guardia = 0;
        while (!L.completo(r, st) && guardia++ < 20) {
            let hecho = false;
            for (let i2 = 0; i2 < r.slots.length && !hecho; i2++) {
                const sl = st.slots[i2], casa = r.slots[i2].id;
                if (sl.actual === null || sl.variante) {
                    hecho = L.intentar(r, st, { de: "pila", id: casa, hacia: i2 }).tipo !== "no";
                } else if (sl.actual !== casa) {
                    const desde = st.slots.findIndex(x => x.actual === casa);
                    hecho = L.intentar(r, st, { de: "slot", id: casa, desde, hacia: i2 }).tipo !== "no";
                }
            }
            ok(hecho, "ronda sin salida");
            if (!hecho) break;
        }
        ok(L.completo(r, st), "ronda resoluble");
    });
    // El primer faltante nunca coincide con ninguno de la partida anterior.
    if (prev) {
        const primero = p.rondas[0].faltan.map(x => p.rondas[0].slots[x].id);
        ok(!primero.some(f => prev.faltantes.indexOf(f) >= 0), "semilla " + s + ": faltante igual al de la partida anterior");
        ok(p.escenario !== prev.escenario, "escenario repetido en partidas seguidas");
    }
    primeros.push(p.rondas[0].faltan.map(x => p.rondas[0].slots[x].id)[0]);
    prev = p;
}
ok(escenarios.size === L.ESCENARIOS.length, "salen todos los escenarios");
ok(traviesos.size === L.TRAVIESOS.length, "salen todos los traviesos");
ok(cambios.has("lugar") && cambios.has("color"), "salen los dos tipos de cambio");
ok(new Set(primeros).size >= 15, "el primer faltante varía");
// Misma semilla = misma partida
ok(JSON.stringify(L.generarPartida({ semilla: 7, etapas })) === JSON.stringify(L.generarPartida({ semilla: 7, etapas })), "semilla reproducible");
console.log(fallos ? ("FALLÓ (" + fallos + ")") : "OK: 600 partidas válidas, " + escenarios.size + " escenarios, " + traviesos.size + " traviesos");
process.exit(fallos ? 1 : 0);
