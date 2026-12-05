/* Prueba de ReglasPareja (Vidrio, § 13): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, G = cfg.grupos, fallos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(12345), segunda = 0, reto1 = 0, repetidosAct = 0;
for (var vuelta = 0; vuelta < 1000; vuelta++) {
    var modelosPartida = [], conjuntoAnterior = null;
    cfg.actividades.forEach(function (a) {
        var objsUsados = [], posAnterior = -1, posCuentas = {}, vistosAct = {};
        for (var i = 0; i < 4; i++) {
            var ctx = { objsUsados: objsUsados, modelosPartida: modelosPartida, posAnterior: posAnterior, posCuentas: posCuentas, primeraVez: vuelta === 0, conjuntoAnterior: conjuntoAnterior };
            var r = R.sortearReto(a, i, F, G, rng, ctx);
            var t = a.id + " reto " + (i + 1);
            var esperadas = a.id === "tobogan" ? [4, 3, 4, 4][i] : [3, 3, 4, 4][i];
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === esperadas, t + ": opciones " + r.opciones.length);
            ok(R.validarReto(r, a, i, F, G).length === 0, t + ": " + R.validarReto(r, a, i, F, G).join(","));
            ok(r.opciones.indexOf(r.pareja) !== -1 && r.pareja !== r.modelo, t + ": pareja");
            ok(R.evaluar(r, r.pareja, F).resultado === "acierto", t + ": la pareja no es acierto");
            r.opciones.forEach(function (id) { if (id !== r.pareja) ok(R.evaluar(r, id, F).resultado === "error", t + ": " + id + " debería ser error"); });
            ok(r.opciones.filter(function (id) { return F[id].grupo === "pulido"; }).length === 1, t + ": una sola pulida");
            var gd = r.opciones.filter(function (id) { return id !== r.pareja; }).map(function (id) { return F[id].grupo; });
            ok(F[r.modelo].grupo === "pulido", t + ": modelo pulido");
            if (i === 0) ok(r.modelo === "bloqueVidrio" && r.pareja === "piedraLisa", t + ": el reto 1 es vidrio / piedra lisa");
            else ok(r.modelo !== "bloqueVidrio", t + ": el vidrio solo abre la actividad");
            if (i === 3) ok(!!F[r.modelo].gemelo, t + ": el reto 4 tiene modelo con gemelo");
            if (a.id === "tobogan" && i === 0) {
                reto1++;
                ok(r.opciones.slice().sort().join() === "algodon,lija,peluche,piedraLisa", "tobogán reto 1: vidrio / peluche, piedra lisa, algodón, lija");
                if (r.pos === 1) segunda++;
                if (vuelta === 0) ok(r.pos !== 1, "primera vez: la piedra lisa no va en el segundo lugar");
            } else if (i < 2) ok(gd.sort().join() === "aspero,blando", t + ": distractores blando + áspero: " + gd);
            else {
                ok(gd.indexOf("blando") !== -1 && gd.indexOf("aspero") !== -1, t + ": falta blando o áspero: " + gd);
                ok(gd.filter(function (x) { return x === "blando"; }).length <= 2 && gd.filter(function (x) { return x === "aspero"; }).length <= 2, t + ": más de dos del mismo grupo: " + gd);
            }
            if (i >= 2 && F[r.modelo].gemelo) ok(r.opciones.indexOf(F[r.modelo].gemelo) !== -1, t + ": falta el gemelo");
            if (i > 0) ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            if (conjuntoAnterior) ok(R.conjunto(r) !== conjuntoAnterior, t + ": conjunto repetido");
            r.opciones.concat([r.modelo]).forEach(function (id) { if (vistosAct[id]) repetidosAct++; vistosAct[id] = 1; });
            ok(r.opciones.every(function (id) { return F[id].grupo !== "demo"; }), t + ": objeto de la demo en la partida");
            var e = R.textoError(a, i, r.opciones.filter(function (id) { return id !== r.pareja; })[0], F, G, cfg.frasesError, r.modelo);
            ok(e.texto && e.texto.indexOf("{") === -1, t + ": frase de error sin rellenar: " + e.texto);
            ok(R.textoAcierto(a, F[r.modelo], F[r.pareja], i).indexOf("{") === -1, t + ": frase de acierto sin rellenar");
            ok(R.textoPresentacion(a, i, r.modelo, F).texto.indexOf("{") === -1, t + ": presentación sin rellenar");
            objsUsados = objsUsados.concat(r.opciones, [r.modelo]);
            modelosPartida.push(r.modelo);
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            posAnterior = r.pos;
            conjuntoAnterior = R.conjunto(r);
        }
    });
}
ok(segunda < reto1 * 0.5, "la piedra lisa cae demasiado en el segundo lugar: " + segunda + "/" + reto1);
ok(repetidosAct === 0, "objetos repetidos dentro de una actividad: " + repetidosAct);
// variedad: el reto 2 del tobogán no siempre sale igual
var vistos = {};
for (var k = 0; k < 200; k++) vistos[R.sortearReto(cfg.actividades[0], 1, F, G, rng, {}).firma] = 1;
ok(Object.keys(vistos).length > 50, "poca variedad: " + Object.keys(vistos).length);

// frases del enunciado
var tob = cfg.actividades[0], fr = cfg.frasesError;
function err(a, i, id, m) { return R.textoError(a, i, id, F, G, fr, m).texto; }
function igual(a, b, m) { ok(a === b, m + ": «" + a + "»"); }
igual(err(tob, 0, "peluche", "bloqueVidrio"), "¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!", "error del peluche");
igual(err(tob, 0, "algodon", "bloqueVidrio"), "¡Ese objeto se hunde! El vidrio es duro y súper liso. ¡Inténtalo otra vez!", "error del algodón");
igual(err(tob, 0, "lija", "bloqueVidrio"), "¡La lija es rasposa! Busca algo duro y liso como el vidrio.", "error de la lija");
igual(R.textoAcierto(tob, F.bloqueVidrio, F.piedraLisa, 0), "¡Lo descubriste! ¡La piedra lisa se desliza como el vidrio! ¡Muy bien! Vidrio y piedra lisa tienen texturas semejantes.", "acierto original");
igual(R.textoAcierto(tob, F.canica, F.azulejo, 1), "¡Muy bien! Canica y azulejo se deslizan igual.", "acierto del tobogán");
igual(err(tob, 1, "pompon", "canica"), "¡Ese material se mueve diferente! Busca una superficie lisa y dura. Ese pompón es blandito y se hunde.", "error blando");
igual(err(tob, 2, "gelatina", "cristal"), "¡Ese material se mueve diferente! Busca una superficie lisa y dura. Esa gelatina brilla, pero tiembla y se hunde.", "error gelatina");
igual(err(cfg.actividades[1], 3, "piedra", "piedraPulida"), "¡Mira cómo cambia la luz! Busca algo que sea duro y liso. Esa piedra rugosa es dura, pero tiene granitos.", "error canto");
igual(err(cfg.actividades[2], 1, "lija", "espejo"), "¡Esa superficie es diferente! Busca una que sea lisa y dura. Esa hoja de lija raspa y frena.", "error áspero");
igual(R.textoAcierto(cfg.actividades[1], F.bloqueVidrio, F.piedraLisa, 0), "¡Muy bien! ¡La piedra lisa y el vidrio tienen superficies parecidas!", "acierto del rayo");
igual(R.textoAcierto(cfg.actividades[2], F.bloqueVidrio, F.piedraLisa, 0), "¡Excelente! ¡La piedra lisa tiene una superficie parecida al vidrio!", "acierto del taller");
igual(R.textoAcierto(cfg.actividades[2], F.taza, F.azulejo, 1), "¡Excelente! ¡El azulejo tiene una superficie parecida a la taza!", "acierto del taller, femenino");
igual(R.textoAcierto(cfg.actividades[3], F.bloqueVidrio, F.piedraLisa, 0), "¡Pareja encontrada! ¡El vidrio y la piedra lisa tienen superficies semejantes!", "acierto de la galería");
igual(R.textoPresentacion(tob, 0, "bloqueVidrio", F).texto, "¡Último reto de las parejas! El vidrio es duro, frío y muy liso. Encuentra el objeto que tiene una textura parecida al vidrio.", "presentación original");
igual(R.textoPresentacion(tob, 2, "taza", F).texto, "¡Ahora baja la taza! ¿Cuál se desliza igual?", "presentación corta");
igual(R.textoPresentacion(cfg.actividades[3], 2, "canica", F).texto, "¡Nuevas vitrinas! ¿Cuál es lisa como la canica?", "concordancia");

console.log(fallos ? "FALLARON " + fallos + " comprobaciones" : "OK: config válida y 16 000 retos sorteados sin errores");
process.exit(fallos ? 1 : 0);
