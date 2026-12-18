/**
 * Prueba de «El Cambio de Color de la Pelota» (reglas puras, sin navegador):  node scripts/probar-pintor.js
 * Comprueba: config.json válido, miles de partidas sorteadas sin problemas, que el juego varía (no se repite) y las reglas de evaluar().
 */
"use strict";
var fs = require("fs"), path = require("path");
var dir = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "QueCambio", "ElCambioDeColorDeLaPelota");
var cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
var R = require(path.join(dir, "reglas.js"));

var fallos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 40) console.log("  ✗ " + m); } }

// 1. config
["colores", "objetos", "juego", "demo", "textos", "niveles"].forEach(function (k) { ok(cfg[k], "config sin " + k); });
Object.keys(cfg.colores).forEach(function (c) { (cfg.colores[c].parecidos || []).forEach(function (p) { ok(cfg.colores[p], "color parecido inexistente " + c + "→" + p); }); ok(/^#[0-9a-f]{6}$/i.test(cfg.colores[c].hex), "hex inválido " + c); });
Object.keys(cfg.juego.rondas).forEach(function (n) { ok(cfg.juego.rondas[n].length >= 4, "nivel " + n + " con menos de 4 rondas"); });

// 2. miles de partidas
var N = 3000;
["3", "5"].forEach(function (nivel) {
    var firmas = {}, porRonda = [{}, {}, {}, {}], falt = {}, pelotaCambia = 0, trueques = 0, ocult = {}, escen = {};
    for (var s = 1; s <= N; s++) {
        var p = R.crearPartida(cfg, { semilla: s }, nivel);
        R.validarPartida(cfg, p).forEach(function (m) { ok(false, "nivel " + nivel + " semilla " + s + ": " + m); });
        firmas[JSON.stringify(p.rondas.map(function (r) { return [r.obras, r.antes, r.cambios, r.potes, r.oculta, r.disp]; }))] = 1;
        escen[p.escenario] = (escen[p.escenario] || 0) + 1;
        p.rondas.forEach(function (r, i) {
            porRonda[i][JSON.stringify([r.obras, r.cambios.map(function (c) { return [c.id, c.de, c.a]; })])] = 1;
            r.cambios.forEach(function (c) { falt[c.id] = (falt[c.id] || 0) + 1; });
            ocult[r.oculta] = (ocult[r.oculta] || 0) + 1;
            if (r.trueque) trueques++;
            // evaluar
            r.cambios.forEach(function (c) {
                ok(R.evaluar(r, c.id, c.de, []).ok, "no acepta el color original");
                ok(!R.evaluar(r, c.id, c.a, []).ok && R.evaluar(r, c.id, c.a, []).motivo === "ya_tiene", "color actual no es 'ya_tiene'");
                r.potes.filter(function (q) { return q !== c.de && q !== c.a; }).forEach(function (q) { ok(R.evaluar(r, c.id, q, []).motivo === "otro_color", "otro color mal evaluado"); });
                ok(R.evaluar(r, c.id, c.de, [c.id]).motivo === "sin_cambio", "restaurado debe quedar sin_cambio");
            });
            r.obras.filter(function (id) { return !r.cambios.some(function (c) { return c.id === id; }); }).forEach(function (id) {
                r.potes.forEach(function (q) { var e = R.evaluar(r, id, q, []); ok(!e.ok && (e.motivo === "sin_cambio" || e.motivo === "ya_tiene"), "objeto sin cambio aceptó pintura"); });
            });
        });
    }
    console.log("nivel " + nivel + ": " + Object.keys(firmas).length + "/" + N + " partidas distintas; combinaciones por ronda: " + porRonda.map(function (o) { return Object.keys(o).length; }).join(", "));
    console.log("   objetos que cambian: " + Object.keys(falt).length + "/" + Object.keys(cfg.objetos).length + " · ocultamientos " + JSON.stringify(ocult) + " · trueques " + trueques + " · escenarios " + JSON.stringify(escen));
    ok(Object.keys(firmas).length > N * 0.99, "poca variación de partidas en nivel " + nivel);
    ok(Object.keys(falt).length === Object.keys(cfg.objetos).length, "no todos los objetos llegan a cambiar");
    if (nivel === "5") ok(trueques > 0, "nunca hay trueque en 5-6");
});

// 3. demo
var d = R.rondaDemo(cfg);
R.validar(cfg, d, null).forEach(function (m) { ok(false, "demo: " + m); });
ok(d.cambios.length === 1 && d.cambios[0].id === "pelota", "la demo debe cambiar la pelota");

// 4. opciones por URL
var o = R.leerOpciones("?semilla=5&escenario=2&oculta=pintura&obras=pelota,flor,carro&cambian=flor&n=3&trueque=1");
var p2 = R.crearPartida(cfg, o, "3");
ok(p2.escenario === 2 && p2.inicio === 2, "opciones de URL");
ok(p2.rondas[2].obras.join() === "pelota,flor,carro" || p2.rondas[2].obras.length === 3, "obras forzadas");
ok(p2.rondas.every(function (r) { return r.oculta === "pintura"; }), "oculta forzada");

console.log(fallos ? "\n" + fallos + " FALLOS" : "\nTodo bien: 0 fallos");
process.exit(fallos ? 1 : 0);
