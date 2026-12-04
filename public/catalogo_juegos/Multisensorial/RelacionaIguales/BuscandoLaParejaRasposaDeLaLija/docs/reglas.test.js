/* Prueba de ReglasPareja (Lija): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, G = cfg.grupos, fallos = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(12345), centro = 0, reto1 = 0;
for (var vuelta = 0; vuelta < 1000; vuelta++) {
    var modelosPartida = [], contraste = R.repartirContraste(cfg, rng), conjuntoAnterior = null;
    ["suave", "poroso", "liso"].forEach(function (g) { ok(contraste.indexOf(g) !== -1, "contraste sin " + g + ": " + contraste); });
    cfg.actividades.forEach(function (a, n) {
        var objsUsados = [], posAnterior = -1, posCuentas = {};
        for (var i = 0; i < 4; i++) {
            var ctx = { objsUsados: objsUsados, modelosPartida: modelosPartida, posAnterior: posAnterior, posCuentas: posCuentas, primeraVez: vuelta === 0, contraste: contraste[n], conjuntoAnterior: conjuntoAnterior };
            var r = R.sortearReto(a, i, F, G, rng, ctx);
            var t = a.id + " reto " + (i + 1);
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === (i < 2 ? 3 : 4), t + ": opciones " + r.opciones.length);
            ok(R.validarReto(r, a, i, F, G, ctx).length === 0, t + ": " + R.validarReto(r, a, i, F, G, ctx).join(","));
            ok(r.opciones.indexOf(r.pareja) !== -1 && r.pareja !== r.modelo, t + ": pareja");
            ok(R.evaluar(r, r.pareja, F).resultado === "acierto", t + ": la pareja no es acierto");
            r.opciones.forEach(function (id) { if (id !== r.pareja) ok(R.evaluar(r, id, F).resultado === "error", t + ": " + id + " debería ser error"); });
            var gm = F[r.modelo].grupo, gd = r.opciones.filter(function (id) { return id !== r.pareja; }).map(function (id) { return F[id].grupo; });
            if (gm === "suave") ok(r.opciones.indexOf("almohada") === -1, t + ": almohada frente a un modelo suave");
            if (i === 0) ok(r.modelo === "lija", t + ": el reto 1 es la lija");
            if (i === 1 || i === 2) ok(gm === "rasposo", t + ": modelo rasposo");
            if (i === 3) ok(gm === contraste[n], t + ": modelo de contraste " + gm);
            if (i < 2) ok(gd.sort().join() === "poroso,suave", t + ": distractores suave + poroso: " + gd);
            else ok(gd.length === 3 && gd.indexOf(gm) === -1, t + ": un distractor por grupo");
            if (i >= 2 && F[r.modelo].gemelo) ok(r.opciones.indexOf(F[r.modelo].gemelo) !== -1, t + ": falta el gemelo");
            if (i > 0) ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            if (conjuntoAnterior) ok(R.conjunto(r) !== conjuntoAnterior, t + ": conjunto repetido");
            if (a.id === "espejo" && i === 0) {
                reto1++;
                ok(r.pareja === "corteza" && r.opciones.slice().sort().join() === "corteza,esponja,pluma", "espejo reto 1: lija / pluma, corteza, esponja");
                if (r.pos === 1) centro++;
                if (vuelta === 0) ok(r.pos !== 1, "primera vez: la corteza no va en el centro");
            }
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
ok(centro < reto1 * 0.6, "la corteza cae demasiado en el centro: " + centro + "/" + reto1);
// variedad: el reto 2 del espejo no siempre sale igual
var vistos = {};
for (var k = 0; k < 200; k++) vistos[R.sortearReto(cfg.actividades[0], 1, F, G, rng, {}).firma] = 1;
ok(Object.keys(vistos).length > 50, "poca variedad: " + Object.keys(vistos).length);

// frases del enunciado
var esp = cfg.actividades[0], fr = cfg.frasesError;
ok(R.textoError(esp, 0, "pluma", F, G, fr, "lija").texto === "¡Esa pluma es suavecita! La lija necesita algo que raspe. ¡Inténtalo otra vez!", "error de la pluma");
ok(R.textoError(esp, 0, "esponja", F, G, fr, "lija").texto === "¡La esponja es blandita y tiene muchos poros! Busca algo que sea más rasposo, como la lija.", "error de la esponja");
ok(R.textoAcierto(esp, F.lija, F.corteza, 0) === "¡Muy bien! Lija y corteza tienen texturas semejantes.", "acierto original: " + R.textoAcierto(esp, F.lija, F.corteza, 0));
ok(R.textoAcierto(esp, F.piedra, F.ladrillo, 1) === "¡Muy bien! Piedra rugosa y ladrillo tienen texturas semejantes.", "acierto plantilla: " + R.textoAcierto(esp, F.piedra, F.ladrillo, 1));
ok(R.textoError(esp, 2, "canica", F, G, fr, "piedra").texto === "¡Esa canica es lisita y resbalosa! Busca algo que raspe, como la piedra rugosa.", "error liso: " + R.textoError(esp, 2, "canica", F, G, fr, "piedra").texto);
ok(R.textoError(esp, 3, "corteza", F, G, fr, "algodon").texto === "¡Esa corteza raspa! El algodón se siente distinto. ¡Inténtalo otra vez!", "error contraste: " + R.textoError(esp, 3, "corteza", F, G, fr, "algodon").texto);
ok(R.textoError(cfg.actividades[1], 1, "pan", F, G, fr, "corteza").texto === "¡Ese material es diferente! Busca otro que tenga una textura parecida. Ese pan es blandito y tiene huequitos.", "error del baúl: " + R.textoError(cfg.actividades[1], 1, "pan", F, G, fr, "corteza").texto);
ok(R.textoPresentacion(esp, 0, "lija", F).texto === "¡Ojo con este material rasposo! Encuentra el objeto que tiene una textura parecida a la lija.", "presentación original");
ok(R.textoPresentacion(esp, 3, "taza", F).texto === "¡La taza es lisita y brilla! ¿Cuál se siente parecido?", "concordancia: " + R.textoPresentacion(esp, 3, "taza", F).texto);

console.log(fallos ? "FALLARON " + fallos + " comprobaciones" : "OK: config válida y 16 000 retos sorteados sin errores");
process.exit(fallos ? 1 : 0);
