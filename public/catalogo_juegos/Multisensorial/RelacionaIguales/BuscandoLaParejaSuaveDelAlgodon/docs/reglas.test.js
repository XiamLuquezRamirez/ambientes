/* Prueba de ReglasPareja: node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, G = cfg.grupos, fallos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(12345);
for (var vuelta = 0; vuelta < 1000; vuelta++) {
    var modelosPartida = [];
    cfg.actividades.forEach(function (a) {
        var gruposUsados = [], objsUsados = [], posAnterior = -1, posCuentas = {};
        for (var i = 0; i < 4; i++) {
            var r = R.sortearReto(a, i, F, G, rng, { gruposUsados: gruposUsados, objsUsados: objsUsados, modelosPartida: modelosPartida, posAnterior: posAnterior, posCuentas: posCuentas, primeraVez: vuelta === 0 });
            var t = a.id + " reto " + (i + 1);
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === (i < 2 ? 3 : 4), t + ": opciones " + r.opciones.length);
            ok(R.validarReto(r, a, i, F, G).length === 0, t + ": " + R.validarReto(r, a, i, F, G).join(","));
            ok(r.opciones.indexOf(r.pareja) !== -1, t + ": falta la pareja");
            ok(R.evaluar(r, r.pareja, F).resultado === "acierto", t + ": la pareja no es acierto");
            r.opciones.forEach(function (id) { if (id !== r.pareja) ok(R.evaluar(r, id, F).resultado === "error", t + ": " + id + " debería ser error"); });
            ok(a.parejaEsModelo ? r.pareja === r.modelo : r.pareja !== r.modelo, t + ": pareja/modelo");
            ok(gruposUsados.indexOf(r.grupo) === -1, t + ": grupo de modelo repetido " + r.grupo);
            if (i > 0) ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            if (a.id === "espejo" && i === 0) {
                ok(r.modelo === "algodon" && r.pareja === "peluche", "espejo reto 1: algodón + peluche");
                if (vuelta === 0) ok(r.opciones.indexOf("piedra") !== -1 && r.opciones.indexOf("lija") !== -1, "primera vez: piedra y lija");
            }
            ok(R.textoError(a, i, r.opciones.filter(function (id) { return id !== r.pareja; })[0], F, G).indexOf("{") === -1, t + ": frase de error sin rellenar");
            ok(R.textoAcierto(a, F[r.modelo], F[r.pareja]).indexOf("{") === -1, t + ": frase de acierto sin rellenar");
            ok(R.textoPresentacion(a, i, r.modelo, F).texto.indexOf("{") === -1, t + ": presentación sin rellenar");
            gruposUsados.push(r.grupo);
            objsUsados = objsUsados.concat(r.opciones, [r.modelo]);
            modelosPartida.push(r.modelo);
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            posAnterior = r.pos;
        }
    });
}
// variedad: en 200 partidas el reto 2 del espejo no siempre sale igual
var vistos = {};
for (var k = 0; k < 200; k++) vistos[R.sortearReto(cfg.actividades[0], 1, F, G, rng, {}).firma] = 1;
ok(Object.keys(vistos).length > 50, "poca variedad: " + Object.keys(vistos).length);
// frases del enunciado
var esp = cfg.actividades[0];
ok(R.textoError(esp, 0, "piedra", F, G) === "¡Uy, esa piedra es muy dura! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "error original de la piedra");
ok(R.textoError(esp, 0, "lija", F, G) === "¡Uy, esa lija raspa mucho! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "error de la lija: " + R.textoError(esp, 0, "lija", F, G));
ok(R.textoAcierto(esp, F.algodon, F.peluche) === "¡Muy bien! Algodón y Peluche tienen texturas semejantes.", "acierto original");
ok(R.textoError(cfg.actividades[1], 1, "canica", F, G) === "¡Observa su textura! ¿Se parece al objeto mágico? Esa canica es dura y lisita.", "error del baúl: " + R.textoError(cfg.actividades[1], 1, "canica", F, G));

// concordancia de género en las presentaciones por grupo
ok(R.textoPresentacion(esp, 1, "cuchara", F).texto === "¡La cuchara es dura y muy lisita! ¿Cuál se siente parecido?", "concordancia: " + R.textoPresentacion(esp, 1, "cuchara", F).texto);
ok(R.textoPresentacion(esp, 1, "seda", F).texto.indexOf("resbalosa") !== -1, "concordancia sedoso");
ok(R.textoPresentacion(esp, 1, "canica", F).texto.indexOf("dura y muy lisita") !== -1, "concordancia canica");

console.log(fallos ? "FALLARON " + fallos + " comprobaciones" : "OK: config válida y 16 000 retos sorteados sin errores");
process.exit(fallos ? 1 : 0);
