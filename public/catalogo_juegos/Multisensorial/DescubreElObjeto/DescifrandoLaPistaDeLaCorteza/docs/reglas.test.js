/* Prueba de ReglasCorteza (El Radar del Bosque): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, fallos = 0, avisos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function aviso(m) { avisos++; if (avisos < 40) console.warn("AVISO:", m); }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(2468);
for (var vuelta = 0; vuelta < 500; vuelta++) {
    var usados = [];
    cfg.actividades.forEach(function (a, n) {
        var retos = R.sortear(cfg, n, rng, usados), t = "vuelta " + vuelta + " nivel " + (n + 1);
        ok(retos.length === 4, t + ": " + retos.length + " retos");
        var esc = retos.map(function (r) { return r.escondido; });
        ok(esc.every(function (x, i) { return esc.indexOf(x) === i; }), t + ": escondido repetido " + esc);
        if (n === 0) ok(retos[0].id === "corteza", t + ": el primero debe ser la corteza");
        retos.forEach(function (r) {
            ok(r.opciones.length === 5 && r.opciones.every(function (x, i) { return r.opciones.indexOf(x) === i; }), t + ": opciones " + r.opciones);
            ok(r.opciones.indexOf(r.correcta) !== -1 && r.correcta === r.escondido, t + ": falta la correcta");
            ok(r.casi.length === 2 && r.otros.length === 2, t + ": casi/otros");
            r.opciones.forEach(function (id) {
                var e = R.evaluar(r, id);
                if (id === r.correcta) ok(e === "acierto", t + ": " + id + " debería acertar");
                else if (r.casi.indexOf(id) !== -1) ok(e === "casi", t + ": " + id + " debería ser casi");
                else ok(e === "otro", t + ": " + id + " debería ser otro");
            });
            ok(R.evaluar(r, "cuchara") === "otro", t + ": un objeto ajeno es «otro»");
            // las opciones del reto no incluyen la respuesta de otra cosa que se confunda: el escondido nunca es «casi»
            ok(r.casi.indexOf(r.escondido) === -1 && r.otros.indexOf(r.escondido) === -1, t + ": escondido en casi/otros");
        });
        // en la segunda ronda de niveles se prefieren los retos que no salieron
        if (n === 1) ok(esc.every(function (x) { return usados.indexOf(x) === -1; }), t + ": debería preferir retos nuevos " + esc);
        esc.forEach(function (x) { if (usados.indexOf(x) === -1) usados.push(x); });
    });
}

// textos
var corteza = R.sortear(cfg, 0, semilla(1), [])[0];
ok(R.textoPista(cfg, corteza, 0) === "Primera pista del radar: es áspera.", "pista 0: " + R.textoPista(cfg, corteza, 0));
ok(R.textoPista(cfg, corteza, 1) === "Segunda pista: es natural.", "pista 1: " + R.textoPista(cfg, corteza, 1));
ok(R.textoPista(cfg, corteza, 2) === "Y la última: cubre el tronco del árbol. ¿Qué objeto es?", "pista 2: " + R.textoPista(cfg, corteza, 2));
ok(R.textoAcierto(cfg, corteza) === "¡Excelente! Descubriste la corteza.", "acierto: " + R.textoAcierto(cfg, corteza));
ok(R.textoError(cfg, corteza, "casi") === cfg.retos[0].frasesCasi, "frase casi");
ok(R.textoError(cfg, corteza, "otro") === cfg.textos.otro, "frase otro");
ok(/^¡Casi!/.test(R.textoError(cfg, { frasesCasi: "" }, "casi")), "casi general");

// el demo no usa respuestas de los retos, y la mano de la demo nunca debería tocar la correcta
cfg.demo.opciones.forEach(function (id) { ok(cfg.retos.every(function (r) { return r.escondido !== id; }) || id === cfg.demo.escondido && false, "demo: " + id + " es respuesta"); });
ok(cfg.demo.primera !== cfg.demo.escondido && cfg.demo.segunda !== cfg.demo.escondido, "demo: la mano toca la correcta");

// niveles
ok(cfg.niveles[0].edad === "5-6 años", "edad del nivel");
cfg.actividades.forEach(function (a) { ok(a.presenta && a.demo && a.nombre && a.etiqueta && a.sub, "actividad " + a.id + ": faltan textos"); });

// imágenes: solo avisa (las dibuja la escena)
var img = path.join(__dirname, "..");
Object.keys(F).forEach(function (id) { if (!fs.existsSync(path.join(img, F[id].img))) aviso("falta " + F[id].img); });
["sonidos.js", "personajes-3d.js", "graficos.js", "escena.js", "radar-bosque.svg"].forEach(function (f) { if (!fs.existsSync(path.join(img, f))) aviso("falta " + f); });

if (avisos) console.warn(avisos + " aviso(s) (no fallan la prueba).");
if (fallos) { console.error(fallos + " fallo(s)."); process.exit(1); }
console.log("reglas.test.js: todo bien.");
