/* Prueba de ReglasCaja (La Caja Misteriosa de Texturas, § 19): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
"use strict";
var path = require("path"), fs = require("fs");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
var fallos = 0, total = 0;
function ok(c, m) { if (!c) { fallos++; if (fallos < 30) console.error("FALLA:", m); } }
function semilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function sinPlantilla(t) { return typeof t === "string" && t.length > 0 && !/[{}\[\]]/.test(t); }

// ------------------------------------------------------------------ configuración y catálogo

var av = R.validarConfig(cfg);
ok(av.length === 0, "config: " + av.join(" | "));

var juga = R.jugables(cfg);
cfg.catalogo.forEach(function (e) {
    // la respuesta debe ser única entre todos los objetos de la partida (el osito fijo comparte etiquetas con otros peluches)
    var tres = juga.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; });
    if (!e.soloFijo) ok(tres.length === 1 && tres[0] === e.objeto, e.id + ": otras respuestas con las 3 pistas " + tres);
    ok(!R.esDemo(cfg, e.objeto), e.id + ": objeto de la demo");
    ok(R.casiValidos(cfg, e).length === e.casi.length, e.id + ": hay casi que no cumplen exactamente 2");
});
["muneca", "rallador", "boton", "cemento"].forEach(function (id) {
    ok(R.esDemo(cfg, id) && juga.indexOf(id) === -1, id + ": debe ser solo de la demo");
    cfg.catalogo.forEach(function (e) { ok(e.objeto !== id && e.casi.indexOf(id) === -1, id + " en el catálogo " + e.id); });
    cfg.actividades.forEach(function (a) { a.retos.forEach(function (rc) { ok(rc.respaldo.opciones.indexOf(id) === -1, id + " en un respaldo"); }); });
});
// la demo: la muñeca cumple sus 3 pistas y las otras tres no
var d = cfg.demo;
ok(R.cuantas(cfg, d.correcta, d.pistas) === 3, "demo: la correcta no cumple las 3");
d.opciones.filter(function (id) { return id !== d.correcta; }).forEach(function (id) { ok(R.cuantas(cfg, id, d.pistas) <= 1 && R.etiquetasDe(cfg, id).indexOf("suave") === -1, "demo: " + id + " no es lejana"); });

// los 16 respaldos son retos válidos
cfg.actividades.forEach(function (a) {
    a.retos.forEach(function (rc, i) {
        var e = R.entradaDe(cfg, rc.respaldo.escondido), obj = e.objeto;
        var r = { escondido: e.id, objeto: obj, pistas: e.pistas, correcta: obj, opciones: rc.respaldo.opciones, casi: null };
        r.casi = r.opciones.filter(function (id) { return id !== obj && R.cuantas(cfg, id, e.pistas) === 2; })[0];
        ok(R.validarReto(r, a, i, cfg).length === 0, a.id + " respaldo " + (i + 1) + ": " + R.validarReto(r, a, i, cfg).join(","));
    });
});

// ------------------------------------------------------------------ sorteo

var rng = semilla(20261207), posOriginal = {}, ejemplos = {}, repetidosNivel = 0, usos = {};
var PARTIDAS = 3000;
for (var vuelta = 0; vuelta < PARTIDAS; vuelta++) {
    var escondidos = [], conjuntoAnterior = null;
    cfg.actividades.forEach(function (a, na) {
        var objsUsados = [], posAnterior = -1, posCuentas = {};
        for (var i = 0; i < 4; i++) {
            var ctx = { objsUsados: objsUsados, escondidos: escondidos, posAnterior: posAnterior, posCuentas: posCuentas, conjuntoAnterior: conjuntoAnterior };
            var r = R.sortearReto(a, i, cfg, rng, ctx), t = a.id + " reto " + (i + 1);
            total++;
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === 4 && new Set(r.opciones).size === 4, t + ": opciones " + r.opciones);
            ok(R.validarReto(r, a, i, cfg).length === 0, t + ": " + R.validarReto(r, a, i, cfg).join(","));
            var e = R.entradaDe(cfg, r.escondido);
            var ev = {};
            r.opciones.forEach(function (id) { ev[id] = R.evaluar(r, id, cfg); });
            // 1 correcta, 1 casi, 2 lejanas
            var cuenta = { acierto: 0, casi: 0, lejano: 0 };
            r.opciones.forEach(function (id) { cuenta[ev[id].resultado]++; });
            ok(cuenta.acierto === 1 && cuenta.casi === 1 && cuenta.lejano === 2, t + ": reparto " + JSON.stringify(cuenta));
            ok(ev[r.correcta].resultado === "acierto" && ev[r.correcta].n === 3, t + ": la correcta no cumple 3");
            ok(ev[r.casi].resultado === "casi" && ev[r.casi].n === 2 && e.casi.indexOf(r.casi) !== -1, t + ": el casi no es válido " + r.casi);
            r.lejanas.forEach(function (id) {
                ok(ev[id].resultado === "lejano" && ev[id].n <= 1, t + ": lejana " + id + " cumple " + ev[id].n);
                ok(R.etiquetasDe(cfg, id).indexOf(e.pistas[0]) === -1, t + ": lejana " + id + " tiene la textura");
            });
            ok(r.opciones.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; }).length === 1, t + ": otra opción cumple las 3");
            ok(R.evaluar(r, "muneca", cfg).resultado === "ajeno", t + ": un objeto ajeno no se evalúa");
            r.opciones.forEach(function (id) { ok(!R.esDemo(cfg, id), t + ": objeto de la demo " + id); });
            // objeto escondido sin repetir en toda la partida
            ok(escondidos.indexOf(r.escondido) === -1, t + ": objeto escondido repetido " + r.escondido);
            ok(r.escondido !== "osito" || (na === 0 && i === 0), t + ": el osito solo es el ítem fijo");
            // ítem fijo
            if (na === 0 && i === 0) {
                ok(r.fija && r.escondido === "osito" && r.opciones.slice().sort().join() === ["peluche", "gato", "piedra", "lija"].sort().join(), t + ": no es el original");
                posOriginal[r.pos] = true;
                ok(R.textoPresentacion(a, i, r, cfg).texto === "¡Escucha con atención! Es suave, tiene pelusitas y es un juguete. ¿Qué objeto es?", t + ": pista del original");
                ok(R.textoAcierto(a, i, r, cfg) === "¡Excelente! Descubriste el oso de peluche." && R.vozAcierto(a, i) === "zoe", t + ": acierto del original");
                var eg = R.textoError(a, i, "gato", cfg, r), ep = R.textoError(a, i, "piedra", cfg, r), el = R.textoError(a, i, "lija", cfg, r);
                ok(eg.voz === "zeus" && eg.texto === "El gatito tiene pelo y es suave, ¡pero es un animalito vivo, no un juguete! Escucha u observa nuevamente. ¡Inténtalo otra vez!", t + ": error del gato " + eg.texto);
                ok(ep.voz === "zeus" && ep.texto === "Ese objeto no es suave... Observa nuevamente. ¡Inténtalo otra vez!" && el.texto === ep.texto, t + ": error de piedra/lija " + ep.texto);
                // el texto generado coincide con el fijo para piedra y lija
                ok(R.textoLejano(cfg, r) === ep.texto, t + ": el lejano generado difiere del fijo");
            } else {
                ok(!r.fija, t + ": no debería ser fijo");
                ok(R.textoPresentacion(a, i, r, cfg).voz === "zoe", t + ": presenta Zoe");
            }
            // posición y conjunto del ítem anterior
            ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            ok(R.conjunto(r) !== conjuntoAnterior, t + ": mismo conjunto que el reto anterior");
            // frases sin plantillas sin resolver
            var tp = R.textoPresentacion(a, i, r, cfg).texto, tac = R.textoAcierto(a, i, r, cfg);
            ok(sinPlantilla(tp) && sinPlantilla(tac), t + ": frases sin resolver: " + tp + " / " + tac);
            r.opciones.filter(function (id) { return id !== r.correcta; }).forEach(function (id) {
                var er = R.textoError(a, i, id, cfg, r);
                ok(er.voz === "zeus" && sinPlantilla(er.texto) && er.tipo === ev[id].resultado, t + ": error " + id + ": " + er.texto);
                if (er.tipo === "casi" && !(na === 0 && i === 0)) {
                    ok(/^(El|La|Los|Las) .+ ¡pero no .+! Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del casi " + er.texto);
                    ejemplos["casi:" + r.escondido + ":" + id] = er.texto;
                }
                if (er.tipo === "lejano") ejemplos["lejano:" + r.escondido] = er.texto;
            });
            ejemplos["pista:" + r.escondido] = R.textoPresentacion(a, i, r, cfg).texto;
            ejemplos["acierto:" + r.escondido] = tac;
            // sin repetir objetos dentro del nivel mientras haya libres
            r.opciones.forEach(function (id) {
                if (objsUsados.indexOf(id) === -1) return;
                repetidosNivel++;
                var libres;
                if (id === r.correcta) libres = cfg.catalogo.filter(function (x) { return !x.soloFijo && escondidos.indexOf(x.id) === -1 && x.id !== r.escondido && objsUsados.indexOf(x.objeto) === -1 && R.casiValidos(cfg, x).length > 0; }).length;
                else if (id === r.casi) libres = R.casiValidos(cfg, e).filter(function (x) { return objsUsados.indexOf(x) === -1; }).length;
                else libres = R.lejanosValidos(cfg, e, [e.objeto, r.casi]).filter(function (x) { return objsUsados.indexOf(x) === -1 && r.opciones.indexOf(x) === -1; }).length;
                // la correcta y el casi pueden repetirse solo si no queda ninguna alternativa libre; las lejanas casi nunca
                ok(libres === 0 || r.fija, t + ": " + id + " repetido en el nivel habiendo " + libres + " libres");
            });
            r.opciones.forEach(function (id) { usos[id] = (usos[id] || 0) + 1; });
            objsUsados = objsUsados.concat(r.opciones);
            posAnterior = r.pos;
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            escondidos.push(r.escondido);
            conjuntoAnterior = R.conjunto(r);
        }
    });
    ok(escondidos.length === 16 && new Set(escondidos).size === 16, "partida " + vuelta + ": 16 objetos escondidos distintos (" + new Set(escondidos).size + ")");
}
ok(Object.keys(posOriginal).length === 4, "la correcta del original no recorre las 4 posiciones: " + Object.keys(posOriginal));
// todos los objetos jugables salen alguna vez
var nunca = juga.filter(function (id) { return !usos[id]; });
ok(nunca.length === 0, "objetos que nunca salen: " + nunca);

// ------------------------------------------------------------------ respaldos: la función los usa si el sorteo falla
(function () {
    var a = { id: "x", retos: [{ respaldo: cfg.actividades[0].retos[1].respaldo }], error: { voz: "zeus" } };
    var cfgRoto = JSON.parse(JSON.stringify(cfg));
    cfgRoto.catalogo.forEach(function (e) { e.casi = []; });
    var r = R.sortearReto(a, 0, cfgRoto, semilla(5), {});
    // con los casi vacíos no hay candidato: usa el respaldo (que sigue siendo válido con el catálogo original)
    ok(r.respaldo === true && r.escondido === "conejo", "el respaldo no se usó cuando el sorteo falla");
})();

var m = ["casi:conejo:pollito", "casi:pantuflas:gorro", "lejano:cobija", "pista:cobija", "pista:pantuflas", "pista:almohada", "pista:ladrillo", "acierto:pantuflas"];
m.forEach(function (k) { if (ejemplos[k]) console.log("  " + k + " → " + ejemplos[k]); });
var raros = Object.keys(ejemplos).filter(function (k) { return k.indexOf("casi:pantuflas") === 0 || k.indexOf("casi:banano") === 0; }).slice(0, 2);
raros.forEach(function (k) { console.log("  " + k + " → " + ejemplos[k]); });
console.log(fallos ? "FALLOS: " + fallos : "OK", "— " + PARTIDAS + " partidas, " + total + " retos sorteados; repeticiones dentro del nivel (sin alternativa libre): " + repetidosNivel);
process.exit(fallos ? 1 : 0);
