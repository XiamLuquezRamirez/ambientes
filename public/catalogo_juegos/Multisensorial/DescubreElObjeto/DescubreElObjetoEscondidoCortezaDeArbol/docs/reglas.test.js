/* Prueba de ReglasBosque (El Cofre del Bosque, § 20): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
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
ok(cfg.catalogo.length === 19, "el catálogo debe tener 19 escondidos (hay " + cfg.catalogo.length + ")");

var juga = R.jugables(cfg);
cfg.catalogo.forEach(function (e) {
    // la respuesta debe ser única entre todos los objetos de la partida
    var dos = juga.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 2; });
    ok(dos.length === 1 && dos[0] === e.objeto, e.id + ": otras respuestas con las 2 pistas " + dos);
    ok(!R.esDemo(cfg, e.objeto), e.id + ": objeto de la demo");
    ok(R.casiValidos(cfg, e).length === e.casi.length, e.id + ": hay casi que no cumplen solo la pista 1");
    ok(e.pistas.length === 2, e.id + ": deben ser 2 pistas");
});
["cepillo", "boton", "cojin", "globo"].forEach(function (id) {
    ok(R.esDemo(cfg, id) && juga.indexOf(id) === -1, id + ": debe ser solo de la demo");
    cfg.catalogo.forEach(function (e) { ok(e.objeto !== id && e.casi.indexOf(id) === -1, id + " en el catálogo " + e.id); });
    cfg.actividades.forEach(function (a) { a.retos.forEach(function (rc) { ok(rc.respaldo.opciones.indexOf(id) === -1, id + " en un respaldo"); }); });
});
// la demo: el cepillo cumple sus 2 pistas y los otros no cumplen ninguna
var d = cfg.demo;
ok(R.cuantas(cfg, d.correcta, d.pistas) === 2, "demo: la correcta no cumple las 2");
d.opciones.filter(function (id) { return id !== d.correcta; }).forEach(function (id) { ok(R.cuantas(cfg, id, d.pistas) === 0 && R.etiquetasDe(cfg, id).indexOf("aspero") === -1, "demo: " + id + " no es de otra textura"); });
ok(d.opciones.indexOf(d.primera) !== -1 && d.primera !== d.correcta, "demo: la primera opción debe ser incorrecta");

// los 16 respaldos son retos válidos (ítems 1 y 2 sin «casi»; 3 y 4 con «casi»)
cfg.actividades.forEach(function (a) {
    a.retos.forEach(function (rc, i) {
        var e = R.entradaDe(cfg, rc.respaldo.escondido), obj = e.objeto;
        var r = { escondido: e.id, objeto: obj, pistas: e.pistas, correcta: obj, opciones: rc.respaldo.opciones, casi: rc.respaldo.opciones.filter(function (id) { return id !== obj && R.etiquetasDe(cfg, id).indexOf(e.pistas[0]) !== -1; })[0] || null };
        ok(R.validarReto(r, a, i, cfg).length === 0, a.id + " respaldo " + (i + 1) + ": " + R.validarReto(r, a, i, cfg).join(","));
        ok(R.llevaCasi(a, i) === (i >= 2 && !rc.fijo), a.id + " " + (i + 1) + ": regla de casi");
    });
});

// ------------------------------------------------------------------ frases de las plantillas del § 20
(function () {
    var a = cfg.actividades[0], rc = a.retos[0];
    var r = { escondido: "corteza", objeto: "corteza", pistas: ["aspero", "tronco"], opciones: rc.fijo.opciones, correcta: "corteza" };
    ok(R.textoPistas(cfg, r.pistas, "corteza") === "¡Abre bien las orejitas! Es áspera y proviene del tronco de un árbol. ¿Qué objeto es?", "textoPistas: " + R.textoPistas(cfg, r.pistas, "corteza"));
    ok(R.textoSuave(cfg, r) === "¡Eso es muy suavecito! La pista dice que es áspera. ¡Inténtalo otra vez!", "textoSuave: " + R.textoSuave(cfg, r));
    ok(R.textoOtra(cfg, r, "vidrio") === "El vidrio es liso, no áspero. Escucha u observa nuevamente. ¡Inténtalo otra vez!", "textoOtra vidrio: " + R.textoOtra(cfg, r, "vidrio"));
    ok(R.textoOtra(cfg, r, "manzana") === "La manzana es lisa, no áspera. Escucha u observa nuevamente. ¡Inténtalo otra vez!", "textoOtra manzana: " + R.textoOtra(cfg, r, "manzana"));
    ok(R.textoOtra(cfg, r, "coco") === "El coco es rugoso, no áspero. Escucha u observa nuevamente. ¡Inténtalo otra vez!", "textoOtra coco: " + R.textoOtra(cfg, r, "coco"));
    ok(R.textoCasi(cfg, r, "lija") === "La lija es áspera, ¡pero no viene del tronco de un árbol! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "textoCasi lija: " + R.textoCasi(cfg, r, "lija"));
})();

// ------------------------------------------------------------------ sorteo

var rng = semilla(20261207), posOriginal = {}, ejemplos = {}, repetidosNivel = 0, usos = {}, tipos = { acierto: 0, casi: 0, suave: 0, otra: 0 };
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
            var e = R.entradaDe(cfg, r.escondido), conCasi = i >= 2;
            var ev = {};
            r.opciones.forEach(function (id) { ev[id] = R.evaluar(r, id, cfg); tipos[ev[id].resultado] = (tipos[ev[id].resultado] || 0) + 1; });
            // reparto: 1 correcta; ítems 3 y 4: 1 casi; el resto de otra textura (suave u otra)
            var cuenta = { acierto: 0, casi: 0, suave: 0, otra: 0 };
            r.opciones.forEach(function (id) { cuenta[ev[id].resultado]++; });
            ok(cuenta.acierto === 1, t + ": reparto " + JSON.stringify(cuenta));
            ok(cuenta.casi === (conCasi ? 1 : 0), t + ": casis " + cuenta.casi + " en el ítem " + (i + 1));
            ok(cuenta.suave + cuenta.otra === 3 - (conCasi ? 1 : 0), t + ": otras texturas " + JSON.stringify(cuenta));
            ok(ev[r.correcta].resultado === "acierto" && ev[r.correcta].n === 2, t + ": la correcta no cumple 2");
            if (conCasi) ok(ev[r.casi].resultado === "casi" && ev[r.casi].n === 1 && e.casi.indexOf(r.casi) !== -1, t + ": el casi no es válido " + r.casi);
            else ok(!r.casi, t + ": el ítem no debería tener casi");
            // la correcta es la única que cumple las 2 pistas; las demás fallan la pista 2
            ok(r.opciones.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 2; }).length === 1, t + ": otra opción cumple las 2");
            r.opciones.filter(function (id) { return id !== r.correcta; }).forEach(function (id) {
                ok(ev[id].cumple[1] === false, t + ": " + id + " cumple la pista 2");
                var mismaTextura = R.etiquetasDe(cfg, id).indexOf(e.pistas[0]) !== -1;
                ok(mismaTextura === (id === r.casi), t + ": " + id + " textura igual a la pista 1 pero no es el casi");
                // clasificación: suave = suave/blandito cuando la pista pide otra textura
                var blando = R.familia(R.texturaDe(cfg, id)) === "blando";
                var pideBlando = R.familia(e.pistas[0]) === "blando";
                if (id !== r.casi) ok(ev[id].resultado === (blando && !pideBlando ? "suave" : "otra"), t + ": " + id + " se clasificó " + ev[id].resultado);
                if (pideBlando && id !== r.casi) ok(!blando, t + ": objeto blando entre las opciones de una pista suave/blandita " + id);
            });
            ok(R.evaluar(r, "cepillo", cfg).resultado === "ajeno", t + ": un objeto ajeno no se evalúa");
            r.opciones.forEach(function (id) { ok(!R.esDemo(cfg, id), t + ": objeto de la demo " + id); });
            // objeto escondido sin repetir en toda la partida
            ok(escondidos.indexOf(r.escondido) === -1, t + ": objeto escondido repetido " + r.escondido);
            ok(r.escondido !== "corteza" || (na === 0 && i === 0), t + ": la corteza solo es el ítem fijo");
            // ítem fijo
            if (na === 0 && i === 0) {
                ok(r.fija && r.escondido === "corteza" && r.opciones.slice().sort().join() === ["corteza", "seda", "vidrio", "algodon"].sort().join(), t + ": no es el original");
                posOriginal[r.pos] = true;
                var tp0 = R.textoPresentacion(a, i, r, cfg);
                ok(tp0.voz === "zeus" && tp0.texto === "¡Abre bien las orejitas! Es áspera y proviene del tronco de un árbol. ¿Qué objeto es?", t + ": pista del original");
                ok(R.textoAcierto(a, i, r, cfg) === "¡Excelente! Descubriste la corteza." && R.vozAcierto(a, i) === "zeus", t + ": acierto del original");
                var es = R.textoError(a, i, "seda", cfg, r), ea = R.textoError(a, i, "algodon", cfg, r), ev2 = R.textoError(a, i, "vidrio", cfg, r);
                ok(es.voz === "zoe" && es.texto === "¡Eso es muy suavecito! La pista dice que es áspera. ¡Inténtalo otra vez!" && ea.texto === es.texto, t + ": error de seda/algodón " + es.texto);
                ok(es.tipo === "suave" && ea.tipo === "suave" && ev2.tipo === "otra", t + ": tipos del original");
                ok(ev2.voz === "zoe" && ev2.texto === "El vidrio es liso, no áspero. Escucha u observa nuevamente. ¡Inténtalo otra vez!", t + ": error del vidrio " + ev2.texto);
                // el texto generado coincide con el fijo
                ok(R.textoSuave(cfg, r) === es.texto && R.textoOtra(cfg, r, "vidrio") === ev2.texto, t + ": el generado difiere del fijo");
            } else {
                ok(!r.fija, t + ": no debería ser fijo");
                var tp = R.textoPresentacion(a, i, r, cfg);
                ok(tp.voz === "zeus", t + ": presenta Zeus");
                ok(R.vozAcierto(a, i) === "zeus", t + ": acierta Zeus");
            }
            // posición y conjunto del ítem anterior
            ok(r.pos !== posAnterior, t + ": la correcta repite posición");
            ok(R.conjunto(r) !== conjuntoAnterior, t + ": mismo conjunto que el reto anterior");
            // frases sin plantillas sin resolver
            var tpx = R.textoPresentacion(a, i, r, cfg).texto, tac = R.textoAcierto(a, i, r, cfg);
            ok(sinPlantilla(tpx) && sinPlantilla(tac), t + ": frases sin resolver: " + tpx + " / " + tac);
            ok(/^¡Abre bien las orejitas! .+ y .+\. ¿Qué objeto es\?$/.test(tpx), t + ": forma de la pista " + tpx);
            r.opciones.filter(function (id) { return id !== r.correcta; }).forEach(function (id) {
                var er = R.textoError(a, i, id, cfg, r);
                ok(er.voz === "zoe" && sinPlantilla(er.texto) && er.tipo === ev[id].resultado, t + ": error " + id + ": " + er.texto);
                if (er.tipo === "casi" && !(na === 0 && i === 0)) {
                    ok(/^(El|La|Los|Las) .+ ¡pero no .+! Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del casi " + er.texto);
                    ejemplos["casi:" + r.escondido + ":" + id] = er.texto;
                }
                if (er.tipo === "suave") ok(/^¡Eso es muy suavecito! La pista dice que es .+\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del suave " + er.texto);
                if (er.tipo === "otra") {
                    ok(/^(El|La) .+ es .+, no .+\. Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma de otra " + er.texto);
                    ejemplos["otra:" + r.escondido + ":" + id] = er.texto;
                }
                if (er.tipo === "suave") ejemplos["suave:" + r.escondido] = er.texto;
            });
            ejemplos["pista:" + r.escondido] = tpx;
            ejemplos["acierto:" + r.escondido] = tac;
            // sin repetir objetos dentro del nivel mientras haya libres
            r.opciones.forEach(function (id) {
                if (objsUsados.indexOf(id) === -1) return;
                repetidosNivel++;
                var libres;
                if (id === r.correcta) libres = cfg.catalogo.filter(function (x) { return !x.soloFijo && escondidos.indexOf(x.id) === -1 && x.id !== r.escondido && objsUsados.indexOf(x.objeto) === -1 && (!conCasi || R.casiValidos(cfg, x).length > 0); }).length;
                else if (id === r.casi) libres = R.casiValidos(cfg, e).filter(function (x) { return objsUsados.indexOf(x) === -1; }).length;
                else libres = R.lejanosValidos(cfg, e, [e.objeto, r.casi]).filter(function (x) { return objsUsados.indexOf(x) === -1 && r.opciones.indexOf(x) === -1; }).length;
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
// las cuatro clasificaciones se dan
ok(tipos.acierto > 0 && tipos.casi > 0 && tipos.suave > 0 && tipos.otra > 0, "clasificaciones: " + JSON.stringify(tipos));

// ------------------------------------------------------------------ respaldos: la función los usa si el sorteo falla
(function () {
    var a = { id: "x", retos: [{ respaldo: cfg.actividades[0].retos[2].respaldo }, { respaldo: cfg.actividades[0].retos[2].respaldo }, { respaldo: cfg.actividades[0].retos[2].respaldo }], error: { voz: "zoe" } };
    var cfgRoto = JSON.parse(JSON.stringify(cfg));
    cfgRoto.catalogo.forEach(function (e) { e.casi = []; });
    var r = R.sortearReto(a, 2, cfgRoto, semilla(5), {});
    // con los casi vacíos no hay candidato en un ítem 3: usa el respaldo (que sigue siendo válido con el catálogo original)
    ok(r.respaldo === true && r.escondido === "ladrillo", "el respaldo no se usó cuando el sorteo falla");
})();

["casi:ladrillo:piedra", "casi:pina:nuez", "suave:ramita", "suave:huevo", "otra:ramita", "otra:pina", "pista:ramita", "pista:musgo", "pista:huevo", "pista:esponja", "acierto:pluma"].forEach(function (k) {
    var hallado = Object.keys(ejemplos).filter(function (x) { return x.indexOf(k) === 0; })[0];
    if (hallado) console.log("  " + hallado + " → " + ejemplos[hallado]);
});
console.log("  clasificaciones sorteadas:", JSON.stringify(tipos));
console.log(fallos ? "FALLOS: " + fallos : "OK", "— " + PARTIDAS + " partidas, " + total + " retos sorteados; repeticiones dentro del nivel (sin alternativa libre): " + repetidosNivel);
process.exit(fallos ? 1 : 0);
