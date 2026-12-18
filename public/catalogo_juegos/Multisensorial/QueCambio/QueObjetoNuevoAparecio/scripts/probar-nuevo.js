/* Prueba de node: node scripts/probar-nuevo.js — 400 partidas por semilla: válidas, distintas, y el lazo se evalúa bien. */
const fs = require("fs"), path = require("path");
const R = require("../reglas.js");
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../config.json"), "utf8"));
let malas = 0, vistas = new Set(), N = 400, estr = 0, parec = 0, rea = 0, pas = 0, dos = 0, ocu = {}, pat = {}, esc = {};
for (let s = 1; s <= N; s++) {
  const p = R.crearPartida(cfg, { semilla: s }, "5"), err = R.validarPartida(cfg, p);
  if (err.length) { malas++; if (malas < 6) console.log("semilla", s, err); }
  vistas.add(R.huella(p)); esc[p.tema] = (esc[p.tema] || 0) + 1;
  p.rondas.forEach(r => { if (r.estrella) estr++; if (r.parecido) parec++; if (r.reordena) rea++; if (r.movimiento === "pasea") pas++; if (r.nuevos.length === 2) dos++; ocu[r.oculta] = (ocu[r.oculta] || 0) + 1; pat[r.patron] = (pat[r.patron] || 0) + 1; });
}
console.log("partidas", N, "distintas", vistas.size, "inválidas", malas);
console.log("rondas con estrella", estr, "parecido", parec, "reordena", rea, "pasea", pas, "dos visitantes", dos);
console.log("escenarios", esc, "ocultas", ocu, "patrones", pat);
// lazo
const circ = (cx, cy, r, n = 40, ini = 0) => Array.from({ length: n + 1 }, (_, i) => ({ x: cx + r * Math.cos(ini + i / n * 6.283), y: cy + r * Math.sin(ini + i / n * 6.283) }));
const obj = [{ uid: "a", x: 300, y: 600, r: 75, nuevo: false }, { uid: "b", x: 500, y: 600, r: 75, nuevo: true }, { uid: "c", x: 700, y: 600, r: 75, nuevo: false }];
const t = (nom, v, esp) => { const ok = v === esp; if (!ok) malas++; console.log(ok ? "ok " : "MAL", nom, v); };
t("círculo sobre el nuevo", R.evaluarLazo(circ(500, 600, 95), obj).juicio, "nuevo");
t("círculo sobre uno viejo", R.evaluarLazo(circ(300, 600, 95), obj).juicio, "igual");
t("círculo grande con varios", R.evaluarLazo(circ(500, 600, 260), obj).juicio, "varios");
t("círculo en el vacío", R.evaluarLazo(circ(900, 300, 95), obj).juicio, "ninguno");
t("trazo abierto", R.evaluarLazo(circ(500, 600, 95, 40).slice(0, 22), obj).estado, "abierto");
t("línea recta", R.evaluarLazo(Array.from({ length: 30 }, (_, i) => ({ x: 400 + i * 8, y: 600 })), obj).estado, "abierto");
t("garabato diminuto", R.evaluarLazo(circ(500, 600, 12), obj).estado, "corto");
t("círculo apenas abierto", R.evaluarLazo(circ(500, 600, 95, 40).slice(0, 38), obj).juicio, "nuevo");
t("círculo muy pegado (más chico que el objeto)", R.evaluarLazo(circ(500, 600, 38), obj).juicio, "ninguno");
process.exit(malas ? 1 : 0);
