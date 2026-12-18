// Prueba de node de «La Aparición de la Estrella» (reglas puras + config.json). Uso: node scripts/probar-estrella.js
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "QueCambio", "LaAparicionDeLaEstrella");
const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
const R = require(path.join(dir, "reglas.js"));
let fallos = 0;
const ok = (c, m) => { if (!c) { fallos++; console.log("FALLA:", m); } };

Object.keys(cfg.catalogo).forEach(id => ok(fs.existsSync(path.join(dir, cfg.catalogo[id].img)), "falta la imagen de " + id));
ok(cfg.niveles.every(n => fs.existsSync(path.join(dir, n.insignia.img))), "falta una insignia");
ok(cfg.catalogo.estrella, "la estrella debe estar en el catálogo");
["3"].forEach(nv => {
  const firmas = new Set(), esc = new Set(), vis = new Set(), cam = new Set(), rev = new Set(), estPos = new Set();
  let rondasConEstrellaEnFoto = 0, rondas = 0;
  for (let s = 1; s <= 400; s++) {
    const p = R.crearPartida(cfg, { semilla: s }, nv), pr = R.validarPartida(cfg, p);
    ok(pr.length === 0, "nivel " + nv + " semilla " + s + ": " + pr.join(" | "));
    firmas.add(JSON.stringify(p.rondas.map(r => [r.obras, r.visitante, r.puestoVisitante, r.patron, r.marco, r.revelado])));
    esc.add(p.escenario);
    ok(p.rondas.filter(r => r.visitante === "estrella").length === 1, "la estrella debe ser visitante en una sola ronda");
    estPos.add(p.rondaEstrella);
    p.rondas.forEach(r => {
      vis.add(r.visitante); cam.add(r.camara); rev.add(r.revelado); rondas++;
      if (r.obras.indexOf("estrella") >= 0) rondasConEstrellaEnFoto++;
      ok(R.evaluar(r, r.visitante).ok, "el visitante debe ser correcto");
      ok(r.obras.every(o => !R.evaluar(r, o).ok), "una obra de la foto no puede ser correcta");
      ok(R.vecinos(r).length >= 1, "vecinos");
    });
  }
  ok(firmas.size === 400, "nivel " + nv + ": partidas repetidas (" + firmas.size + "/400)");
  ok(esc.size === 3 && cam.size === 2 && rev.size === 4, "escenarios, cámaras o revelados sin variar");
  ok(estPos.size === cfg.juego.rondas[nv].length, "la ronda de la estrella siempre es la misma");
  console.log("nivel " + nv + ": " + firmas.size + " partidas distintas de 400; " + vis.size + " visitantes distintos; la estrella ya estaba en la foto en " + rondasConEstrellaEnFoto + " de " + rondas + " rondas");
});
const d = R.rondaDemo(cfg);
ok(R.validar(cfg, d, null).length === 0, "demo: " + R.validar(cfg, d, null).join("|"));
ok(R.estrellas(0) === 3 && R.estrellas(3) === 2 && R.estrellas(9) === 1, "estrellas");
console.log(fallos ? fallos + " fallos" : "todo bien");
process.exit(fallos ? 1 : 0);
