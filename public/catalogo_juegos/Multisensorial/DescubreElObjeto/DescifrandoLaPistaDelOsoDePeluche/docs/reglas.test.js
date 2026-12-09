/* Prueba de ReglasRadar (El Radar del Detective Sensorial, § 22): node docs/reglas.test.js (desde la carpeta del paquete o con la ruta completa). */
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
ok(cfg.catalogo.length >= 16, "el catálogo debe tener al menos 16 escondidos (hay " + cfg.catalogo.length + ")");
ok(cfg.nombre === "Descifrando La Pista Del Oso De Peluche", "nombre del juego");
ok(cfg.niveles.length === 1 && cfg.niveles[0].id === "5" && cfg.niveles[0].edad === "5-6 años" && cfg.niveles[0].titulo === "El Radar del Detective Sensorial", "niveles[] debe ser solo el contrato de edad");
ok(cfg.niveles[0].cierre.texto === "¡Excelente, Detective! Usaste las tres pistas para descubrir todos los objetos." && cfg.niveles[0].cierre.voz === "zoe", "cierre de Zoe");
ok(cfg.actividades.map(function (a) { return a.mecanica; }).join() === "lanzar,perilla,garra,huellas", "mecánicas de los 4 niveles");
ok(cfg.actividades.map(function (a) { return a.nombre; }).join("|") === "La Central del Detective|La Azotea de la Antena|La Sala de Pruebas|El Parque de las Huellas", "títulos de los niveles");
ok(cfg.actividades.every(function (a, k) { return a.etiqueta === "NIVEL " + (k + 1) && a.sub && a.color && a.ayuda && a.completo && a.completo.texto && a.demo && a.demo.escondido === "cojin"; }), "cada actividad lleva etiqueta, sub, color, ayuda, completo y demo");
ok(cfg.juego.lanzarMinPx === 50 && cfg.juego.perillaPasoGrados === 90 && cfg.juego.garraPasoMs === 300 && cfg.juego.huellasCobertura === 0.75 && cfg.juego.huellasDesvioPx === 70, "parámetros de los gestos");
ok(cfg.textos.victoria === "¡GRAN DETECTIVE\nSENSORIAL!", "texto de victoria");
Object.keys(cfg.etiquetas).forEach(function (k) { ok(cfg.etiquetas[k].corto && cfg.etiquetas[k].inf && cfg.etiquetas[k].tipo, "etiqueta " + k + ": falta corto, inf o tipo"); });

var juga = R.jugables(cfg);
cfg.catalogo.forEach(function (e) {
    // la respuesta debe ser única entre todos los objetos de la partida
    var tres = juga.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; });
    ok(tres.length === 1 && tres[0] === e.objeto, e.id + ": otras respuestas con las 3 pistas " + tres);
    ok(!R.esDemo(cfg, e.objeto), e.id + ": objeto de la demo");
    ok(R.casiValidos(cfg, e).length === e.casi.length, e.id + ": hay casi que no cumplen exactamente 2 pistas");
    ok(e.pistas.length === 3, e.id + ": deben ser 3 pistas");
    ok(e.casi.length > 0, e.id + ": sin casi");
    ok(R.lejanosValidos(cfg, e, [e.objeto]).length >= 6, e.id + ": pocas lejanas");
});
// el original y los de la tabla del § 22.5
["oso", "oveja", "gorro", "pantuflas", "pluma", "pollito", "almohada", "esponja", "lija", "ladrillo", "pina", "tortuga", "sapo", "brocoli", "vidrio", "taza", "manzana", "patito", "canica", "globo", "huevo"].forEach(function (id) { ok(!!R.entradaDe(cfg, id), "falta en el catálogo (§ 22.5): " + id); });
ok(R.entradaDe(cfg, "oso").soloFijo === true && R.entradaDe(cfg, "oso").objeto === "peluche", "el oso es el ítem fijo");
// cinco texturas en el catálogo
["suave", "rugoso", "blandito", "aspero", "liso"].forEach(function (t) { ok(cfg.catalogo.some(function (e) { return e.pistas[0] === t; }), "sin escondidos de la textura " + t); });
// objetos de práctica: solo la demo
["cojin", "cuchara", "cepillo", "nuez"].forEach(function (id) {
    ok(R.esDemo(cfg, id) && juga.indexOf(id) === -1, id + ": debe ser solo de la demo");
    cfg.catalogo.forEach(function (e) { ok(e.objeto !== id && e.casi.indexOf(id) === -1, id + " en el catálogo " + e.id); });
    cfg.actividades.forEach(function (a) { a.retos.forEach(function (rc) { ok(rc.respaldo.opciones.indexOf(id) === -1, id + " en un respaldo"); }); });
});
// la demo: el cojín cumple sus 3 pistas y las otras no cumplen ninguna ni son blanditas
var d = cfg.demo;
ok(R.cuantas(cfg, d.correcta, d.pistas) === 3 && d.correcta === "cojin", "demo: la correcta no cumple las 3");
d.opciones.filter(function (id) { return id !== d.correcta; }).forEach(function (id) { ok(R.cuantas(cfg, id, d.pistas) === 0 && R.familia(R.texturaDe(cfg, id)) !== "blando", "demo: " + id + " cumple una pista o es blando"); });
ok(d.opciones.indexOf(d.primera) !== -1 && d.primera !== d.correcta, "demo: la primera opción debe ser incorrecta");
ok(d.opciones.length === 4 && ["cuchara", "cepillo", "nuez", "cojin"].every(function (id) { return d.opciones.indexOf(id) !== -1; }), "demo: opciones cuchara, cepillo y nuez más el cojín");

// cada objeto tiene su modelo 3D: objetos3d.js declara «id: function» por objeto en MODELOS
(function () {
    var ruta = path.join(__dirname, "..", "objetos3d.js");
    if (!fs.existsSync(ruta)) { ok(false, "falta objetos3d.js"); return; }
    var src = fs.readFileSync(ruta, "utf8");
    Object.keys(cfg.objetos).forEach(function (id) { ok(new RegExp("^\\s*" + id + "\\s*:\\s*function", "m").test(src), id + ": sin modelo 3D en objetos3d.js"); });
})();

// los 16 respaldos son retos válidos (todos con un «casi» y 2 lejanas)
cfg.actividades.forEach(function (a) {
    a.retos.forEach(function (rc, i) {
        var e = R.entradaDe(cfg, rc.respaldo.escondido), obj = e.objeto;
        var r = { escondido: e.id, objeto: obj, pistas: e.pistas, correcta: obj, opciones: rc.respaldo.opciones, casi: rc.respaldo.opciones.filter(function (id) { return id !== obj && R.cuantas(cfg, id, e.pistas) === 2; })[0] || null };
        ok(R.validarReto(r, a, i, cfg).length === 0, a.id + " respaldo " + (i + 1) + ": " + R.validarReto(r, a, i, cfg).join(","));
        ok(R.llevaCasi(a, i) === true, a.id + " " + (i + 1) + ": todos los ítems llevan casi");
    });
});

// ------------------------------------------------------------------ frases de las plantillas del § 22
(function () {
    var T = function (esc, i) { return R.textoPistas(cfg, R.entradaDe(cfg, esc).pistas, R.entradaDe(cfg, esc).objeto, i || 0); };
    var o = T("oso");
    ok(o.trozos.join("|") === "¡Atención, Detective! Primera pista: Es suave,|esponjoso|y sirve para abrazar." && o.pregunta === "¿Qué objeto es?" && o.ordinal === "Primera", "trozos del oso: " + o.trozos.join("|"));
    ok(o.texto === "¡Atención, Detective! Primera pista: Es suave, esponjoso y sirve para abrazar. ¿Qué objeto es?", "pista del oso: " + o.texto);
    ok(T("pantuflas", 1).texto === "¡Atención, Detective! Segunda pista: Son suaves, peludas y se ponen en los pies. ¿Qué objeto es?", "pistas de las pantuflas: " + T("pantuflas", 1).texto);
    ok(T("ladrillo", 2).texto === "¡Atención, Detective! Tercera pista: Es áspero, duro y sirve para construir casas. ¿Qué objeto es?", "pistas del ladrillo: " + T("ladrillo", 2).texto);
    ok(T("oveja", 3).texto === "¡Atención, Detective! Cuarta pista: Es suave, da lana y es un animal de la granja. ¿Qué objeto es?", "pistas de la oveja: " + T("oveja", 3).texto);
    ok(T("taza").texto === "¡Atención, Detective! Primera pista: Es lisa, está en la cocina y sirve para beber. ¿Qué objeto es?", "pistas de la taza: " + T("taza").texto);
    ok(T("huevo").texto === "¡Atención, Detective! Primera pista: Es liso, lo pone la gallina y se come. ¿Qué objeto es?", "pistas del huevo: " + T("huevo").texto);
    ok(T("canica").texto === "¡Atención, Detective! Primera pista: Es lisa, redonda y pequeñita y es un juguete. ¿Qué objeto es?", "pistas de la canica: " + T("canica").texto);
    ok(T("gorro").texto === "¡Atención, Detective! Primera pista: Es suave, está hecho de lana y abriga la cabeza. ¿Qué objeto es?", "pistas del gorro: " + T("gorro").texto);
    // errores de las plantillas
    var rg = { escondido: "gorro", objeto: "gorro", pistas: R.entradaDe(cfg, "gorro").pistas, opciones: ["gorro", "lana", "sapo", "plato"], correcta: "gorro", casi: "lana" };
    ok(R.textoCasi(cfg, rg, "lana") === "¡Cerca! Es suave y está hecho de lana, pero recuerda la última pista: ¡abriga la cabeza! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi lana: " + R.textoCasi(cfg, rg, "lana"));
    var rp = { escondido: "pantuflas", objeto: "pantuflas", pistas: R.entradaDe(cfg, "pantuflas").pistas, opciones: ["pantuflas", "conejo", "lija", "taza"], correcta: "pantuflas", casi: "conejo" };
    ok(R.textoCasi(cfg, rp, "conejo") === "¡Cerca! Es suave y peludo, pero recuerda la última pista: ¡se ponen en los pies! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi conejo: " + R.textoCasi(cfg, rp, "conejo"));
    var ro = { escondido: "oveja", objeto: "oveja", pistas: R.entradaDe(cfg, "oveja").pistas, opciones: ["oveja", "conejo", "ladrillo", "vidrio"], correcta: "oveja", casi: "conejo" };
    ok(R.textoCasi(cfg, ro, "conejo") === "¡Cerca! Es suave y es un animal de la granja, pero recuerda la segunda pista: ¡da lana! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi conejo/oveja: " + R.textoCasi(cfg, ro, "conejo"));
    var rn = { escondido: "ladrillo", objeto: "ladrillo", pistas: R.entradaDe(cfg, "ladrillo").pistas, opciones: ["ladrillo", "piedra", "canica", "huevo"], correcta: "ladrillo", casi: "piedra" };
    ok(R.textoCasi(cfg, rn, "piedra") === "¡Cerca! Es áspera y dura, pero recuerda la última pista: ¡sirve para construir casas! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "casi piedra: " + R.textoCasi(cfg, rn, "piedra"));
    ok(R.textoOtro(cfg, rn, "canica") === "Esta no parece ser áspera y dura, sigue buscando.", "otro canica: " + R.textoOtro(cfg, rn, "canica"));
    ok(R.textoOtro(cfg, rn, "huevo") === "Este no parece ser áspero y duro, sigue buscando.", "otro huevo: " + R.textoOtro(cfg, rn, "huevo"));
    var rq = { escondido: "pantuflas", objeto: "pantuflas", pistas: R.entradaDe(cfg, "pantuflas").pistas, opciones: ["pantuflas", "conejo", "lija", "taza"], correcta: "pantuflas", casi: "conejo" };
    ok(R.textoOtro(cfg, rq, "pantuflas") === "Estas no parecen ser suaves y peludas, sigue buscando.", "otro plural: " + R.textoOtro(cfg, rq, "pantuflas"));
    var rl = { escondido: "oveja", objeto: "oveja", pistas: R.entradaDe(cfg, "oveja").pistas, opciones: ["oveja", "conejo", "lija", "taza"], correcta: "oveja", casi: "conejo" };
    ok(R.textoOtro(cfg, rl, "taza") === "Esta no parece ser suave, ni da lana, sigue buscando.", "otro con verbo: " + R.textoOtro(cfg, rl, "taza"));
    var rr = function (esc, ops) { var e = R.entradaDe(cfg, esc); return { escondido: esc, objeto: e.objeto, pistas: e.pistas, opciones: ops, correcta: e.objeto }; };
    ok(R.textoOtro(cfg, rr("pina", ["pina", "manzana", "taza", "lija"]), "lija") === "Esta no parece ser áspera, ni es una fruta, sigue buscando.", "otro fruta: " + R.textoOtro(cfg, rr("pina", []), "lija"));
    ok(R.textoOtro(cfg, rr("globo", []), "pina") === "Esta no parece ser lisa, ni flota en el aire, sigue buscando.", "otro flota");
    ok(R.textoOtro(cfg, rr("huevo", []), "pina") === "Esta no parece ser lisa, ni la pone la gallina, sigue buscando.", "otro gallina");
    ok(R.textoOtro(cfg, rr("sapo", []), "taza") === "Esta no parece ser rugosa, ni es un animal, sigue buscando.", "otro animal");
    // el ítem fijo (§ 22.3), con las voces y los textos exactos
    var a = cfg.actividades[0], oso = R.entradaDe(cfg, "oso");
    var rf = { escondido: "oso", objeto: "peluche", pistas: oso.pistas, opciones: ["peluche", "algodon", "piedra", "lija"], correcta: "peluche", casi: "algodon" };
    var tp = R.textoPresentacion(a, 0, rf, cfg);
    ok(tp.voz === "zoe" && tp.texto === "¡Atención, Detective! Primera pista: Es suave, esponjoso y sirve para abrazar. ¿Qué objeto es?" && tp.trozos.length === 3, "presentación fija");
    ok(R.textoAcierto(a, 0, rf, cfg) === "¡Excelente! Descubriste el oso de peluche." && R.vozAcierto(a, 0) === "zoe", "acierto fijo");
    var ea = R.textoError(a, 0, "algodon", cfg, rf), ep = R.textoError(a, 0, "piedra", cfg, rf), el = R.textoError(a, 0, "lija", cfg, rf);
    ok(ea.voz === "zeus" && ea.tipo === "casi" && ea.texto === "¡Cerca! Es suave y esponjoso, pero recuerda la última pista: ¡sirve para abrazar como un juguete! Escucha u observa nuevamente. ¡Inténtalo otra vez!", "error del algodón: " + ea.texto);
    ok(ep.voz === "zeus" && ep.tipo === "otro" && ep.texto === "Este no parece ser suave y esponjoso, sigue buscando." && el.texto === ep.texto && el.tipo === "otro", "error de piedra/lija: " + ep.texto);
    ok(R.evaluar(rf, "peluche", cfg).resultado === "acierto" && R.evaluar(rf, "algodon", cfg).resultado === "casi" && R.evaluar(rf, "piedra", cfg).resultado === "otro" && R.evaluar(rf, "lija", cfg).resultado === "otro", "clasificación del ítem fijo");
    ok(R.evaluar(rf, "algodon", cfg).cumple.join() === "true,true,false" && R.evaluar(rf, "algodon", cfg).falla === 2 && R.evaluar(rf, "peluche", cfg).cumple.join() === "true,true,true" && R.evaluar(rf, "lija", cfg).cumple.join() === "false,false,false", "luces del ítem fijo");
    ok(R.evaluar(rf, "cuchara", cfg).resultado === "ajeno", "un objeto ajeno no se evalúa");
})();

// ------------------------------------------------------------------ sorteo

var rng = semilla(20261207), posOriginal = {}, ejemplos = {}, repetidosNivel = 0, usos = {}, tipos = { acierto: 0, casi: 0, otro: 0 };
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
            var e = R.entradaDe(cfg, r.escondido), conCasi = true;
            ok(r.pistas.length === 3 && r.pistas.join() === e.pistas.join(), t + ": 3 pistas del catálogo");
            var ev = {};
            r.opciones.forEach(function (id) { ev[id] = R.evaluar(r, id, cfg); tipos[ev[id].resultado] = (tipos[ev[id].resultado] || 0) + 1; });
            // reparto en todos los ítems: 1 correcta, 1 casi y 2 lejanas
            var cuenta = { acierto: 0, casi: 0, otro: 0 };
            r.opciones.forEach(function (id) { cuenta[ev[id].resultado]++; });
            ok(cuenta.acierto === 1 && cuenta.casi === 1 && cuenta.otro === 2, t + ": reparto " + JSON.stringify(cuenta));
            ok(r.lejanas.length === 2 && r.lejanas.every(function (id) { return ev[id].resultado === "otro"; }), t + ": lejanas " + r.lejanas);
            ok(ev[r.correcta].resultado === "acierto" && ev[r.correcta].n === 3 && ev[r.correcta].cumple.join() === "true,true,true", t + ": la correcta no cumple 3");
            ok(ev[r.casi].resultado === "casi" && ev[r.casi].n === 2 && e.casi.indexOf(r.casi) !== -1 && ev[r.casi].cumple.filter(Boolean).length === 2 && ev[r.casi].falla >= 0, t + ": el casi no es válido " + r.casi);
            // la correcta es la única con las 3 pistas; las lejanas no tienen la textura y cumplen como mucho 1
            ok(r.opciones.filter(function (id) { return R.cuantas(cfg, id, e.pistas) === 3; }).length === 1, t + ": otra opción cumple las 3");
            r.opciones.filter(function (id) { return id !== r.correcta && id !== r.casi; }).forEach(function (id) {
                ok(R.etiquetasDe(cfg, id).indexOf(e.pistas[0]) === -1, t + ": " + id + " tiene la textura de la pista 1");
                ok(R.cuantas(cfg, id, e.pistas) <= 1, t + ": " + id + " cumple más de 1 pista");
                ok(ev[id].resultado === "otro", t + ": " + id + " se clasificó " + ev[id].resultado + " y debía ser otro");
                ok(!(R.familia(e.pistas[0]) === "blando" && R.familia(R.texturaDe(cfg, id)) === "blando"), t + ": objeto blando entre las opciones de una pista suave/blandita " + id);
            });
            ok(R.evaluar(r, "cojin", cfg).resultado === "ajeno", t + ": un objeto ajeno no se evalúa");
            r.opciones.forEach(function (id) { ok(!R.esDemo(cfg, id), t + ": objeto de la demo " + id); });
            // objeto escondido sin repetir en toda la partida
            var todosEsc = usarPartida ? partida.escondidos() : escondidos;
            ok(todosEsc.slice(0, usarPartida ? todosEsc.length - 1 : todosEsc.length).indexOf(r.escondido) === -1, t + ": objeto escondido repetido " + r.escondido);
            ok(r.escondido !== "oso" || (na === 0 && i === 0), t + ": el oso solo es el ítem fijo");
            // ítem fijo
            var tp = R.textoPresentacion(a, i, r, cfg);
            ok(tp.voz === "zoe" && R.vozAcierto(a, i) === "zoe", t + ": presenta y acierta Zoe");
            if (na === 0 && i === 0) {
                ok(r.fija && r.escondido === "oso" && r.opciones.slice().sort().join() === ["peluche", "algodon", "piedra", "lija"].sort().join() && r.casi === "algodon", t + ": no es el original");
                posOriginal[r.pos] = true;
                ok(tp.texto === "¡Atención, Detective! Primera pista: Es suave, esponjoso y sirve para abrazar. ¿Qué objeto es?", t + ": pista del original");
                ok(R.textoAcierto(a, i, r, cfg) === "¡Excelente! Descubriste el oso de peluche.", t + ": acierto del original");
            } else ok(!r.fija, t + ": no debería ser fijo");
            // posición y conjunto del ítem anterior (la partida las lleva sola)
            if (!usarPartida) {
                ok(i === 0 && na === 0 || r.pos !== posAnterior || r.fija, t + ": la correcta repite posición");
                ok(R.conjunto(r) !== conjuntoAnterior, t + ": mismo conjunto que el reto anterior");
            }
            // frases sin plantillas sin resolver
            var tpx = R.textoPresentacion(a, i, r, cfg).texto, tac = R.textoAcierto(a, i, r, cfg);
            ok(sinPlantilla(tpx) && sinPlantilla(tac), t + ": frases sin resolver: " + tpx + " / " + tac);
            var ord = ["Primera", "Segunda", "Tercera", "Cuarta"][i];
            ok(new RegExp("^¡Atención, Detective! " + ord + " pista: .+, .+ y .+\\. ¿Qué objeto es\\?$").test(tpx), t + ": forma de la pista " + tpx);
            ok(tp.trozos.length === 3 && tp.trozos[0].indexOf("¡Atención, Detective! " + ord + " pista: ") === 0 && /,$/.test(tp.trozos[0]) && /^y .+\.$/.test(tp.trozos[2]) && tp.pregunta === "¿Qué objeto es?" && tp.trozos.every(sinPlantilla), t + ": trozos " + tp.trozos);
            r.opciones.filter(function (id) { return id !== r.correcta; }).forEach(function (id) {
                var er = R.textoError(a, i, id, cfg, r);
                ok(er.voz === "zeus" && sinPlantilla(er.texto) && er.tipo === ev[id].resultado, t + ": error " + id + ": " + er.texto);
                if (er.tipo === "casi") {
                    ok(/^¡Cerca! .+, pero recuerda la (primera|segunda|última) pista: ¡.+! Escucha u observa nuevamente\. ¡Inténtalo otra vez!$/.test(er.texto), t + ": forma del casi " + er.texto);
                    var orden = er.texto.match(/la (primera|segunda|última) pista/)[1];
                    ok(orden === ["primera", "segunda", "última"][ev[id].falla], t + ": ordinal del casi " + er.texto);
                    ejemplos["casi:" + r.escondido + ":" + id] = er.texto;
                } else {
                    ok(!/ser [^,]* y (una?|unos|unas|flotar|dar|venir|estar|ser|llevar|saltar|servir)/.test(er.texto), t + ": forma gramatical mala " + er.texto);
                    ok(/^(Este|Esta|Estos|Estas) no (parece|parecen) ser [^,]+( y [^,]+|, ni [^,]+), sigue buscando\.$/.test(er.texto) || (na === 0 && i === 0), t + ": forma de otro " + er.texto);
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
// las tres clasificaciones se dan
ok(tipos.acierto > 0 && tipos.casi > 0 && tipos.otro > 0, "clasificaciones: " + JSON.stringify(tipos));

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

["pista:oso", "pista:pantuflas", "pista:oveja", "pista:ladrillo", "casi:taza:plato", "casi:pantuflas:conejo", "casi:oveja:conejo", "otro:", "acierto:globo"].forEach(function (k) {
    var hallado = Object.keys(ejemplos).filter(function (x) { return x.indexOf(k) === 0; })[0];
    if (hallado) console.log("  " + hallado + " → " + ejemplos[hallado]);
});
console.log("  clasificaciones sorteadas:", JSON.stringify(tipos));
console.log(fallos ? "FALLOS: " + fallos : "OK", "— " + PARTIDAS + " partidas, " + total + " retos sorteados; repeticiones dentro del nivel (sin alternativa libre): " + repetidosNivel);
process.exit(fallos ? 1 : 0);
