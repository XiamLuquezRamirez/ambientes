// Prueba de node de «¿Cuál Objeto se Escondió y Falta?» (reglas puras + config.json). Uso: node scripts/probar-escondite.js
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "ObservaYRecuerda", "CualObjetoSeEscondioYFalta");
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
const R = require(path.join(dir, "reglas.js"));
let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log("FALLA:", m); } };

Object.keys(cfg.catalogo).forEach(id => ok(fs.existsSync(path.join(dir, cfg.catalogo[id].img)), "falta la imagen de " + id));
ok(cfg.niveles.every(n => fs.existsSync(path.join(dir, n.insignia.img))), "falta una insignia");
["3", "5"].forEach(nv => {
  const firmas = new Set(), esc = new Set(), ocu = new Set(), faltantes = new Set();
  for (let s = 1; s <= 400; s++) {
    const p = R.crearPartida(cfg, { semilla: s }, nv), pr = R.validarPartida(cfg, p);
    ok(pr.length === 0, "nivel " + nv + " semilla " + s + ": " + pr.join(" | "));
    firmas.add(JSON.stringify(p.rondas.map(r => [r.obras, r.faltantes, r.escondites.map(e => [e.tipo, e.contenido])])));
    esc.add(p.escenario); p.rondas.forEach(r => { ocu.add(r.oculta); r.faltantes.forEach(f => faltantes.add(f)); });
    const r0 = p.rondas[0], f0 = r0.faltantes[0];
    ok(R.evaluar(r0, f0).ok && R.evaluar(r0, f0).hueco === r0.obras.indexOf(f0), "evaluar el faltante");
    const sen = r0.escondites.find(e => e.rol === "senuelo");
    ok(!sen || !R.evaluar(r0, sen.contenido).ok, "un señuelo no debe ser correcto");
  }
  ok(firmas.size === 400, "nivel " + nv + ": partidas repetidas (" + firmas.size + "/400)");
  ok(esc.size === 3 && ocu.size === 3, "escenarios u ocultamientos sin variar");
  console.log("nivel " + nv + ": " + firmas.size + " partidas distintas de 400; " + faltantes.size + " objetos distintos como faltante");
});
ok(R.estrellas(0) === 3 && R.estrellas(3) === 2 && R.estrellas(9) === 1, "estrellas");
console.log(fallos ? fallos + " fallos" : "todo bien");
process.exit(fallos ? 1 : 0);
