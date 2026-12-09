/* Prueba de ReglasCristal (El Cofre de Cristal, § 21): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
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
ok(cfg.catalogo.length >= 18, "el catálogo debe tener al menos 18 escondidos (hay " + cfg.catalogo.length + ")");
ok(cfg.niveles.length === 1 && cfg.niveles[0].id === "3" && cfg.niveles[0].edad === "3-4 años" && cfg.niveles[0].titulo === "El Cofre de Cristal", "niveles[] debe ser solo el contrato de edad");
ok(cfg.actividades.map(function (a) { return a.mecanica; }).join() === "carrusel,faro,burbujas,cuerda", "mecánicas de los 4 niveles");
ok(cfg.actividades.map(function (a) { return a.nombre; }).join("|") === "¡El Cofre de Cristal!|¡El Faro de la Laguna!|¡Las Burbujas Viajeras!|¡Los Globos de la Torre!", "títulos de los niveles");
ok(cfg.juego.faroPausaMs === 1800 && cfg.juego.cuerdaCortePx === 60, "parámetros de los gestos (faroPausaMs 1800, cuerdaCortePx 60)");

var juga = R.jugables(cfg);
cfg.catalogo.forEach(function (e) {
    // la respuesta debe ser única entre todos los objetos de la partida
    var tres = juga.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; });
    ok(tres.length === 1 && tres[0] === e.objeto, e.id + ": otras respuestas con las 3 pistas " + tres);
    ok(!R.esDemo(cfg, e.objeto), e.id + ": objeto de la demo");
    ok(R.casiValidos(cfg, e).length === e.casi.length, e.id + ": hay casi que no cumplen exactamente 2 pistas");
    ok(e.pistas.length === 3, e.id + ": deben ser 3 pistas");
    ok(e.soloFijo || e.casi.length > 0, e.id + ": sin casi");
});
// el catálogo incluye los del § 21.5
["vidrio", "canica", "espejo", "hielo", "taza", "huevo", "manzana", "patito", "globo"].forEach(function (id) { ok(!!R.entradaDe(cfg, id), "falta en el catálogo (§ 21.5): " + id); });
// los objetos propios ya no llevan SVG: son modelos 3D hechos por código (objetos3d.js)
["vidrio", "hielo"].forEach(function (id) {
    var f = cfg.objetos[id];
    ok(f && !f.svg, id + ": debe existir y no llevar SVG (es un modelo 3D)");
    ok(!f.demo, id + ": no debe ser de la demo");
});
ok(Object.keys(cfg.objetos).length >= 30 && Object.keys(cfg.objetos).length <= 34, "el catálogo de objetos debe tener entre 30 y 34 modelos (hay " + Object.keys(cfg.objetos).length + ")");
// cuatro texturas distintas en el catálogo
["suave", "rugoso", "blandito", "aspero", "liso"].forEach(function (t) { ok(cfg.catalogo.some(function (e) { return e.pistas[0] === t; }), "sin escondidos de la textura " + t); });
// objetos de práctica: solo la demo
["cuchara", "cojin", "cepillo", "nuez"].forEach(function (id) {
    ok(R.esDemo(cfg, id) && juga.indexOf(id) === -1, id + ": debe ser solo de la demo");
    cfg.catalogo.forEach(function (e) { ok(e.objeto !== id && e.casi.indexOf(id) === -1, id + " en el catálogo " + e.id); });
    cfg.actividades.forEach(function (a) { a.retos.forEach(function (rc) { ok(rc.respaldo.opciones.indexOf(id) === -1, id + " en un respaldo"); }); });
});
// la demo: la cuchara cumple sus 3 pistas y las otras no cumplen ninguna
var d = cfg.demo;
ok(R.cuantas(cfg, d.correcta, d.pistas) === 3 && d.correcta === "cuchara", "demo: la correcta no cumple las 3");
d.opciones.filter(function (id) { return id !== d.correcta; }).forEach(function (id) { ok(R.cuantas(cfg, id, d.pistas) === 0 && R.etiquetasDe(cfg, id).indexOf("liso") === -1, "demo: " + id + " no es de otra textura"); });
ok(d.opciones.indexOf(d.primera) !== -1 && d.primera !== d.correcta, "demo: la primera opción debe ser incorrecta");
ok(d.opciones.length === 4 && ["cojin", "cepillo", "nuez"].every(function (id) { return d.opciones.indexOf(id) !== -1; }), "demo: opciones cojín, cepillo y nuez");

// cada objeto tiene su modelo 3D: objetos3d.js declara «id: function» por objeto en MODELOS
(function () {
    var ruta = path.join(__dirname, "..", "objetos3d.js");
    if (!fs.existsSync(ruta)) { ok(false, "falta objetos3d.js"); return; }
    var src = fs.readFileSync(ruta, "utf8");
    Object.keys(cfg.objetos).forEach(function (id) { ok(new RegExp("^\\s*" + id + "\\s*:\\s*function", "m").test(src), id + ": sin modelo 3D en objetos3d.js"); });
})();

// los 16 respaldos son retos válidos (ítems 1 y 2 sin «casi»; 3 y 4 con «casi»)
cfg.actividades.forEach(function (a) {
    a.retos.forEach(function (rc, i) {
        var e = R.entradaDe(cfg, rc.respaldo.escondido), obj = e.objeto;
        var r = { escondido: e.id, objeto: obj, pistas: e.pistas, correcta: obj, opciones: rc.respaldo.opciones, casi: rc.respaldo.opciones.filter(function (id) { return id !== obj && R.cuantas(cfg, id, e.pistas) === 2; })[0] || null };
        ok(R.validarReto(r, a, i, cfg).length === 0, a.id + " respaldo " + (i + 1) + ": " + R.validarReto(r, a, i, cfg).join(","));
        ok(R.llevaCasi(a, i) === (i >= 2 && !rc.fijo), a.id + " " + (i + 1) + ": regla de casi");
    });
});

// ------------------------------------------------------------------ frases de las plantillas del § 21
(function () {
    var T = function (esc, obj) { return R.textoPistas(cfg, R.entradaDe(cfg, esc).pistas, obj || esc); };
    ok(T("vidrio") === "¡Escucha con atención! Es liso, transparente y duro. ¿Qué objeto es?", "pistas del vidrio: " + T("vidrio"));
    ok(T("hielo") === "¡Escucha con atención! Es liso, transparente y está muy frío. ¿Qué objeto es?", "pistas del hielo: " + T("hielo"));
    ok(T("canica") === "¡Escucha con atención! Es lisa, es redonda y pequeñita y es un juguete. ¿Qué objeto es?", "pistas de la canica: " + T("canica"));
    ok(T("espejo") === "¡Escucha con atención! Es liso, te puedes ver en él y es duro. ¿Qué objeto es?", "pistas del espejo: " + T("espejo"));
    ok(T("taza") === "¡Escucha con atención! Es lisa, está en la cocina y sirve para beber. ¿Qué objeto es?", "pistas de la taza: " + T("taza"));
    ok(T("huevo") === "¡Escucha con atención! Es liso, lo pone la gallina y es una comida. ¿Qué objeto es?", "pistas del huevo: " + T("huevo"));
    ok(T("manzana") === "¡Escucha con atención! Es lisa, es roja y es una comida. ¿Qué objeto es?", "pistas de la manzana: " + T("manzana"));
    ok(T("globo") === "¡Escucha con atención! Es liso, flota en el aire y es un juguete. ¿Qué objeto es?", "pistas del globo: " + T("globo"));
    ok(T("pantuflas") === "¡Escucha con atención! Son suaves, se ponen en los pies y son ropa. ¿Qué objeto es?", "pistas de las pantuflas: " + T("pantuflas"));
    // errores de las plantillas
    var rv = { escondido: "vidrio", objeto: "vidrio", pistas: R.entradaDe(cfg, "vidrio").pistas, opciones: ["vidrio", "lija", "peluche", "esponja"], correcta: "vidrio" };
    var rt = { escondido: "taza", objeto: "taza", pistas: R.entradaDe(cfg, "taza").pistas, opciones: ["taza", "plato", "lija", "esponja"], correcta: "taza", casi: "plato" };
    ok(R.textoCasi(cfg, rt, "plato") === "El plato es liso y está en la cocina, ¡pero no sirve para beber! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi plato: " + R.textoCasi(cfg, rt, "plato"));
    var re = { escondido: "espejo", objeto: "espejo", pistas: R.entradaDe(cfg, "espejo").pistas, opciones: ["espejo", "taza", "lija", "esponja"], correcta: "espejo", casi: "taza" };
    ok(R.textoCasi(cfg, re, "taza") === "La taza es lisa y dura, ¡pero no te puedes ver en ella! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi taza: " + R.textoCasi(cfg, re, "taza"));
    var rh = { escondido: "hielo", objeto: "hielo", pistas: R.entradaDe(cfg, "hielo").pistas, opciones: ["hielo", "vidrio", "lija", "esponja"], correcta: "hielo", casi: "vidrio" };
    ok(R.textoCasi(cfg, rh, "vidrio") === "El vidrio es liso y transparente, ¡pero no está muy frío! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi vidrio: " + R.textoCasi(cfg, rh, "vidrio"));
    ok(R.textoAspero(cfg, rv, "lija") === "La lija es áspera y raspa. La pista dice que es liso. ¡Inténtalo otra vez!", "aspero lija: " + R.textoAspero(cfg, rv, "lija"));
    ok(R.textoAspero(cfg, rt, "lija") === "La lija es áspera y raspa. La pista dice que es lisa. ¡Inténtalo otra vez!", "aspero lija/taza: " + R.textoAspero(cfg, rt, "lija"));
    ok(R.textoBlando(cfg, rv) === "Buscamos algo liso. Escucha u observa nuevamente. ¡Inténtalo otra vez!", "blando: " + R.textoBlando(cfg, rv));
    var rl = { escondido: "ladrillo", objeto: "ladrillo", pistas: R.entradaDe(cfg, "ladrillo").pistas, opciones: ["ladrillo", "manzana", "lija", "esponja"], correcta: "ladrillo" };
    ok(R.textoOtro(cfg, rl, "manzana") === "La manzana es lisa, no áspera. Escucha u observa nuevamente. ¡Inténtalo otra vez!", "otro manzana: " + R.textoOtro(cfg, rl, "manzana"));
    ok(R.evaluar(rl, "manzana", cfg).resultado === "otro" && R.evaluar(rl, "esponja", cfg).resultado === "blando", "ladrillo: manzana otro, esponja blando");
    // el ítem fijo (§ 21.3), con las voces y los textos exactos
    var a = cfg.actividades[0], tp = R.textoPresentacion(a, 0, rv, cfg);
    ok(tp.voz === "zoe" && tp.texto === "¡Última pista del cofre! Es liso, transparente y duro. ¿Qué objeto es?", "presentación fija");
    ok(R.textoAcierto(a, 0, rv, cfg) === "¡Excelente! Descubriste el vidrio." && R.vozAcierto(a, 0) === "zoe", "acierto fijo");
    var el = R.textoError(a, 0, "lija", cfg, rv), ep = R.textoError(a, 0, "peluche", cfg, rv), ee = R.textoError(a, 0, "esponja", cfg, rv);
    ok(el.voz === "zeus" && el.texto === "La lija es áspera y no se puede ver a través de ella. ¡Inténtalo otra vez!" && el.tipo === "aspero", "error de la lija: " + el.texto);
    ok(ep.voz === "zeus" && ep.texto === "Buscamos algo duro y liso como el cristal. Escucha u observa nuevamente. ¡Inténtalo otra vez!" && ep.tipo === "blando" && ee.texto === ep.texto && ee.tipo === "blando", "error de peluche/esponja: " + ep.texto);
    ok(R.evaluar(rv, "lija", cfg).resultado === "aspero" && R.evaluar(rv, "peluche", cfg).resultado === "blando" && R.evaluar(rv, "esponja", cfg).resultado === "blando" && R.evaluar(rv, "vidrio", cfg).resultado === "acierto", "clasificación del ítem fijo");
    ok(R.evaluar(rv, "vidrio", cfg).cumple.join() === "true,true,true" && R.evaluar(rv, "lija", cfg).cumple.join() === "false,false,false", "gemas del ítem fijo");
})();

// ------------------------------------------------------------------ sorteo

var rng = semilla(20261207), posOriginal = {}, ejemplos = {}, repetidosNivel = 0, usos = {}, tipos = { acierto: 0, casi: 0, aspero: 0, blando: 0, otro: 0 };
var PARTIDAS = 3000;
for (var vuelta = 0; vuelta < PARTIDAS; vuelta++) {
    var escondidos = [], conjuntoAnterior = null;
    var usarPartida = vuelta % 3 === 0, partida = usarPartida ? R.nuevaPartida(cfg, rng) : null;
    cfg.actividades.forEach(function (a, na) {
        var objsUsados = [], posAnterior = -1, posCuentas = {};
        for (var i = 0; i < 4; i++) {
            var r, t = a.id + " reto " + (i + 1);
            if (usarPartida) r = partida.sortear(na, i);
            else {
                var ctx = { objsUsados: objsUsados, escondidos: escondidos, posAnterior: posAnterior, posCuentas: posCuentas, conjuntoAnterior: conjuntoAnterior };
                r = R.sortearReto(a, i, cfg, rng, ctx);
            }
            total++;
            ok(!r.respaldo, t + ": usó respaldo " + r.avisos.join(","));
            ok(r.opciones.length === 4 && new Set(r.opciones).size === 4, t + ": opciones " + r.opciones);
            ok(R.validarReto(r, a, i, cfg).length === 0, t + ": " + R.validarReto(r, a, i, cfg).join(","));
            var e = R.entradaDe(cfg, r.escondido), conCasi = i >= 2;
            ok(r.pistas.length === 3 && r.pistas.join() === e.pistas.join(), t + ": 3 pistas del catálogo");
            var ev = {};
            r.opciones.forEach(function (id) { ev[id] = R.evaluar(r, id, cfg); tipos[ev[id].resultado] = (tipos[ev[id].resultado] || 0) + 1; });
            // reparto: 1 correcta; ítems 3 y 4: 1 casi; el resto lejanas (aspero, blando u otro)
            var cuenta = { acierto: 0, casi: 0, aspero: 0, blando: 0, otro: 0 };
            r.opciones.forEach(function (id) { cuenta[ev[id].resultado]++; });
            ok(cuenta.acierto === 1, t + ": reparto " + JSON.stringify(cuenta));
            ok(cuenta.casi === (conCasi ? 1 : 0), t + ": casis " + cuenta.casi + " en el ítem " + (i + 1));
            ok(cuenta.aspero + cuenta.blando + cuenta.otro === 3 - (conCasi ? 1 : 0), t + ": lejanas " + JSON.stringify(cuenta));
            ok(ev[r.correcta].resultado === "acierto" && ev[r.correcta].n === 3 && ev[r.correcta].cumple.join() === "true,true,true", t + ": la correcta no cumple 3");
            if (conCasi) ok(ev[r.casi].resultado === "casi" && ev[r.casi].n === 2 && e.casi.indexOf(r.casi) !== -1, t + ": el casi no es válido " + r.casi);
            else ok(!r.casi, t + ": el ítem no debería tener casi");
            // la correcta es la única con las 3 pistas; las lejanas no tienen la textura y cumplen como mucho 1
            ok(r.opciones.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; }).length === 1, t + ": otra opción cumple las 3");
            r.opciones.filter(function (id) { return id !== r.correcta && id !== r.casi; }).forEach(function (id) {
                ok(R.etiquetasDe(cfg, id).indexOf(e.pistas[0]) === -1, t + ": " + id + " tiene la textura de la pista 1");
                ok(R.cuantas(cfg, id, e.pistas) <= 1, t + ": " + id + " cumple más de 1 pista");
                var tx = R.texturaDe(cfg, id), blando = R.familia(tx) === "blando", asp = tx === "aspero" || tx === "rugoso";
                var pideBlando = R.familia(e.pistas[0]) === "blando", pideAsp = e.pistas[0] === "aspero" || e.pistas[0] === "rugoso";
                var esperado = asp && !pideAsp ? "aspero" : blando && !pideBlando ? "blando" : "otro";
                ok(ev[id].resultado === esperado, t + ": " + id + " se clasificó " + ev[id].resultado + " y debía ser " + esperado);
                ok(!(pideBlando && blando), t + ": objeto blando entre las opciones de una pista suave/blandita " + id);
            });
            ok(R.evaluar(r, "cuchara", cfg).resultado === "ajeno", t + ": un objeto ajeno no se evalúa");
            r.opciones.forEach(function (id) { ok(!R.esDemo(cfg, id), t + ": objeto de la demo " + id); });
            // objeto escondido sin repetir en toda la partida
            var todosEsc = usarPartida ? partida.escondidos() : escondidos;
            ok(todosEsc.slice(0, usarPartida ? todosEsc.length - 1 : todosEsc.length).indexOf(r.escondido) === -1, t + ": objeto escondido repetido " + r.escondido);
            ok(r.escondido !== "vidrio" || (na === 0 && i === 0), t + ": el vidrio solo es el ítem fijo");
            // ítem fijo
            if (na === 0 && i === 0) {
                ok(r.fija && r.escondido === "vidrio" && r.opciones.slice().sort().join() === ["vidrio", "lija", "peluche", "esponja"].sort().join(), t + ": no es el original");
                posOriginal[r.pos] = true;
                var tp0 = R.textoPresentacion(a, i, r, cfg);
                ok(tp0.voz === "zoe" && tp0.texto === "¡Última pista del cofre! Es liso, transparente y duro. ¿Qué objeto es?", t + ": pista del original");
                ok(R.textoAcierto(a, i, r, cfg) === "¡Excelente! Descubriste el vidrio." && R.vozAcierto(a, i) === "zoe", t + ": acierto del original");
                ["lija", "peluche", "esponja"].forEach(function (id) { var er = R.textoError(a, i, id, cfg, r); ok(er.voz === "zeus" && sinPlantilla(er.texto), t + ": error fijo " + id); });
            } else {
                ok(!r.fija, t + ": no debería ser fijo");
                var tp = R.textoPresentacion(a, i, r, cfg);
                ok(tp.voz === "zoe", t + ": presenta Zoe");
                ok(R.vozAcierto(a, i) === "zoe", t + ": acierta Zoe");
            }
            // posición y conjunto del ítem anterior (la partida las lleva sola)
            if (!usarPartida) {
                ok(i === 0 && na === 0 || r.pos !== posAnterior || r.fija, t + ": la correcta repite posición");
                ok(R.conjunto(r) !== conjuntoAnterior, t + ": mismo conjunto que el reto anterior");
            }
            // frases sin plantillas sin resolver
            var tpx = R.textoPresentacion(a, i, r, cfg).texto, tac = R.textoAcierto(a, i, r, cfg);
            ok(sinPlantilla(tpx) && sinPlantilla(tac), t + ": frases sin resolver: " + tpx + " / " + tac);
            ok(/^¡(Escucha con atención|Última pista del cofre)! .+, .+ y .+\. ¿Qué objeto es\?$/.test(tpx), t + ": forma de la pista " + tpx);
            r.opciones.filter(function (id) { return id !== r.correcta; }).forEach(function (id) {
                var er = R.textoError(a, i, id, cfg, r);
                ok(er.voz === "zeus" && sinPlantilla(er.texto) && er.tipo === ev[id].resultado, t + ": error " + id + ": " + er.texto);
                if (er.tipo === "casi") {
                    ok(/^(El|La|Los|Las) .+ ¡pero no .+! Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del casi " + er.texto);
                    ejemplos["casi:" + r.escondido + ":" + id] = er.texto;
                }
                if (er.tipo === "aspero" && !(na === 0 && i === 0)) {
                    ok(/^(El|La|Los|Las) .+ (es|son) .+ y (raspa|raspan)\. La pista dice que es .+\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del áspero " + er.texto);
                    ejemplos["aspero:" + r.escondido + ":" + id] = er.texto;
                }
                if (er.tipo === "blando" && !(na === 0 && i === 0)) {
                    ok(/^Buscamos algo .+\. Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del blando " + er.texto);
                    ejemplos["blando:" + r.escondido] = er.texto;
                }
                if (er.tipo === "otro") {
                    ok(/^(El|La|Los|Las) .+ (es|son) .+, no .+\. Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma de otro " + er.texto);
                    ejemplos["otro:" + r.escondido + ":" + id] = er.texto;
                }
            });
            ejemplos["pista:" + r.escondido] = tpx;
            ejemplos["acierto:" + r.escondido] = tac;
            // sin repetir objetos dentro del nivel mientras haya libres
            var objsNivel = usarPartida ? null : objsUsados;
            if (objsNivel) r.opciones.forEach(function (id) {
                if (objsNivel.indexOf(id) === -1) return;
                repetidosNivel++;
                var libres;
                if (id === r.correcta) libres = cfg.catalogo.filter(function (x) { return !x.soloFijo && escondidos.indexOf(x.id) === -1 && x.id !== r.escondido && objsNivel.indexOf(x.objeto) === -1 && (!conCasi || R.casiValidos(cfg, x).length > 0); }).length;
                else if (id === r.casi) libres = R.casiValidos(cfg, e).filter(function (x) { return objsNivel.indexOf(x) === -1; }).length;
                else libres = R.lejanosValidos(cfg, e, [e.objeto, r.casi]).filter(function (x) { return objsNivel.indexOf(x) === -1 && r.opciones.indexOf(x) === -1; }).length;
                ok(libres === 0 || r.fija, t + ": " + id + " repetido en el nivel habiendo " + libres + " libres");
            });
            r.opciones.forEach(function (id) { usos[id] = (usos[id] || 0) + 1; });
            objsUsados = objsUsados.concat(r.opciones);
            posAnterior = r.pos;
            posCuentas[r.pos] = (posCuentas[r.pos] || 0) + 1;
            if (!usarPartida) escondidos.push(r.escondido);
            conjuntoAnterior = R.conjunto(r);
        }
    });
    var finales = usarPartida ? partida.escondidos() : escondidos;
    ok(finales.length === 16 && new Set(finales).size === 16, "partida " + vuelta + ": 16 objetos escondidos distintos (" + new Set(finales).size + ")");
}
ok(Object.keys(posOriginal).length === 4, "la correcta del original no recorre las 4 posiciones: " + Object.keys(posOriginal));
// todos los objetos jugables salen alguna vez
var nunca = juga.filter(function (id) { return !usos[id]; });
ok(nunca.length === 0, "objetos que nunca salen: " + nunca);
// las cinco clasificaciones se dan
ok(tipos.acierto > 0 && tipos.casi > 0 && tipos.aspero > 0 && tipos.blando > 0 && tipos.otro > 0, "clasificaciones: " + JSON.stringify(tipos));

// ------------------------------------------------------------------ la partida no repite posición ni conjunto con el ítem anterior
(function () {
    var r2 = semilla(77);
    for (var v = 0; v < 500; v++) {
        var p = R.nuevaPartida(cfg, r2), ant = null, posAnt = -1;
        cfg.actividades.forEach(function (a, na) {
            posAnt = -1; ant = ant;
            for (var i = 0; i < 4; i++) {
                var r = p.sortear(na, i);
                if (!(na === 0 && i === 0)) ok(r.pos !== posAnt || i === 0, "nuevaPartida: la correcta repite posición en " + a.id + " " + (i + 1));
                ok(ant === null || R.conjunto(r) !== ant, "nuevaPartida: mismo conjunto que el anterior en " + a.id + " " + (i + 1));
                ant = R.conjunto(r); posAnt = r.pos;
            }
        });
    }
})();

// ------------------------------------------------------------------ respaldos: la función los usa si el sorteo falla
(function () {
    var a = { id: "x", retos: [{ respaldo: cfg.actividades[0].retos[2].respaldo }, { respaldo: cfg.actividades[0].retos[2].respaldo }, { respaldo: cfg.actividades[0].retos[2].respaldo }], error: { voz: "zeus" } };
    var cfgRoto = JSON.parse(JSON.stringify(cfg));
    cfgRoto.catalogo.forEach(function (e) { e.casi = []; });
    var r = R.sortearReto(a, 2, cfgRoto, semilla(5), {});
    // con los casi vacíos no hay candidato en un ítem 3: usa el respaldo (que sigue siendo válido con el catálogo original)
    ok(r.respaldo === true && r.escondido === cfg.actividades[0].retos[2].respaldo.escondido, "el respaldo no se usó cuando el sorteo falla");
    ok(R.validarReto(r, a, 2, cfg).length === 0, "el respaldo usado no es válido");
})();

["pista:vidrio", "pista:hielo", "pista:canica", "pista:espejo", "pista:taza", "pista:pantuflas", "casi:taza:plato", "casi:hielo:vidrio", "casi:espejo:plato", "aspero:", "blando:", "otro:", "acierto:globo"].forEach(function (k) {
    var hallado = Object.keys(ejemplos).filter(function (x) { return x.indexOf(k) === 0; })[0];
    if (hallado) console.log("  " + hallado + " → " + ejemplos[hallado]);
});
console.log("  clasificaciones sorteadas:", JSON.stringify(tipos));
console.log(fallos ? "FALLOS: " + fallos : "OK", "— " + PARTIDAS + " partidas, " + total + " retos sorteados; repeticiones dentro del nivel (sin alternativa libre): " + repetidosNivel);
process.exit(fallos ? 1 : 0);
