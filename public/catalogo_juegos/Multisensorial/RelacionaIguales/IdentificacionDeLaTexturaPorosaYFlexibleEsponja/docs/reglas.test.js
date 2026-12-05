/* Prueba de ReglasPareja (Textura Porosa y Flexible, § 18): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var F = cfg.objetos, G = cfg.grupos, fallos = 0, total = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var rng = semilla(12345), posOriginal = {}, conGemelo = 0;
for (var vuelta = 0; vuelta < 1000; vuelta++) {
    var modelosPartida = [], conjuntoAnterior = null;
    cfg.actividades.forEach(function (a, na) {
        var objsUsados = [], posAnterior = -1, posCuentas = {};
        for (var i = 0; i < 4; i++) {
            var ctx = { objsUsados: objsUsados, modelosPartida: modelosPartida, posAnterior: posAnterior, posCuentas: posCuentas, conjuntoAnterior: conjuntoAnterior };
            var r = R.sortearReto(a, i, F, G, rng, ctx), t = a.id + " reto " + (i + 1);
            total++;
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === 5, t + ": opciones " + r.opciones.length);
            ok(R.validarReto(r, a, i, F, G).length === 0, t + ": " + R.validarReto(r, a, i, F, G).join(","));
            ok(r.opciones.filter(function (id) { return F[id].grupo === "poroso"; }).length === 1, t + ": una sola porosa");
            ok(F[r.modelo].grupo === "poroso", t + ": modelo no poroso");
            ok(R.evaluar(r, r.pareja, F).resultado === "acierto", t + ": la pareja no es acierto");
            r.opciones.forEach(function (id) { if (id !== r.pareja) ok(R.evaluar(r, id, F).resultado === "error", t + ": " + id + " debería ser error"); });
            ok(R.evaluar(r, "cuchara", F).resultado === "ajeno", t + ": un objeto ajeno no se evalúa");
            if (i === 0) ok(r.modelo === "esponja", t + ": el reto 1 abre con la esponja");
            else ok(r.modelo !== "esponja" && !F[r.modelo].noModelo, t + ": modelo " + r.modelo);
            if (na === 0 && i === 0) {
                ok(r.pareja === "espuma" && r.opciones.slice().sort().join() === ["espuma", "bloqueMadera", "piedraPomez", "panelVidrio", "pluma"].sort().join(), t + ": no es el original");
                posOriginal[r.pos] = true;
                ok(R.evaluar(r, "bloqueMadera", F).gemelo && R.evaluar(r, "piedraPomez", F).gemelo && !R.evaluar(r, "pluma", F).gemelo, t + ": gemelos del original");
                ["bloqueMadera", "piedraPomez", "panelVidrio", "pluma"].forEach(function (id) { var e = R.textoError(a, i, id, F, G, cfg.frasesError, r.modelo); ok(e.voz === "zeus" && e.texto === "La esponja se puede apretar y es blanda. Observa nuevamente. ¡Inténtalo otra vez!", t + ": error del original " + e.texto); });
                ok(R.vozAcierto(a, i) === "zoe" && R.textoAcierto(a, F[r.modelo], F[r.pareja], i) === "¡Muy bien! Esponja y Espuma tienen texturas semejantes.", t + ": acierto del original");
            } else {
                var gd = r.opciones.filter(function (id) { return id !== r.pareja; }).map(function (id) { return F[id].grupo; });
                ok(gd.every(function (g, k) { return gd.indexOf(g) === k; }), t + ": grupos repetidos " + gd);
                if (r.opciones.some(function (id) { return R.evaluar(r, id, F).gemelo; })) conGemelo++;
                // sin repetir objetos en el nivel (la esponja solo es modelo)
                r.opciones.forEach(function (id) { if (objsUsados.indexOf(id) !== -1 && !R.evaluar(r, id, F).gemelo) { var libres = Object.keys(F).filter(function (x) { return F[x].grupo === F[id].grupo && objsUsados.indexOf(x) === -1 && r.opciones.indexOf(x) === -1 && x !== r.modelo; }); ok(!libres.length, t + ": " + id + " repetido en el nivel habiendo libres " + libres); } });
            }
            ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            ok(R.conjunto(r) !== conjuntoAnterior, t + ": mismo conjunto que el reto anterior");
            var ea = R.textoError(a, i, r.opciones.filter(function (id) { return id !== r.pareja; })[0], F, G, cfg.frasesError, r.modelo);
            ok(ea && ea.texto && ea.texto.indexOf("{") === -1, t + ": frase de error " + (ea && ea.texto));
            var tp = R.textoPresentacion(a, i, r.modelo, F).texto, tac = R.textoAcierto(a, F[r.modelo], F[r.pareja], i);
            ok(tp.indexOf("{") === -1 && tac.indexOf("{") === -1, t + ": frases sin rellenar: " + tp + " / " + tac);
            objsUsados = objsUsados.concat(r.opciones, [r.modelo]);
            posAnterior = r.pos;
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            modelosPartida.push(r.modelo);
            conjuntoAnterior = R.conjunto(r);
        }
    });
}
ok(Object.keys(posOriginal).length === 5, "la correcta del original no recorre las 5 posiciones: " + Object.keys(posOriginal));
var muestra = R.textoError(cfg.actividades[1], 1, "pluma", F, G, cfg.frasesError, "colchon"), gm = R.textoError(cfg.actividades[1], 1, "bloqueMadera", F, G, cfg.frasesError, "colchon");
console.log("ejemplos:", muestra.voz + ": " + muestra.texto, "|", gm.voz + ": " + gm.texto, gm.gemelo);
console.log(fallos ? "FALLOS: " + fallos : "OK", "— " + total + " retos sorteados; con gemelo visual: " + conGemelo);
process.exit(fallos ? 1 : 0);
