/**
 * Prueba de «Detección de Cambio de Posición (novedad)» (Carrusel del museo):  node scripts/probar-cambio-posicion.js
 *
 * Revisa reglas.js (invariantes de 200 partidas, variabilidad entre partidas, semillas, validar/validarColocacion/ayuda, demo,
 * opciones de URL) y config.json (catálogo con imagen, rondas crecientes, textos, niveles, insignia).
 */
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var DIR = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "ObservaYRecuerda", "DeteccionDeCambioDePosicionNovedad");
var R = require(path.join(DIR, "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(DIR, "config.json"), "utf8"));

var fallos = [];
function falla(m) { if (fallos.length < 40) fallos.push(m); else if (fallos.length === 40) fallos.push("… (más fallos)"); }
function ok(c, m) { if (!c) falla(m); }

// ---- config
ok(cfg.nombre === "Detección de Cambio de Posición (novedad)", "nombre del juego");
ok(cfg.niveles && cfg.niveles[0] && cfg.niveles[0].id === "5" && cfg.niveles[0].edad === "5-6 años", "nivel 5-6 años");
ok(cfg.insignia && cfg.insignia.nombre && fs.existsSync(path.join(DIR, cfg.insignia.img)), "insignia e imagen");
ok(cfg.audios && cfg.audios.fondo && cfg.audios.cierre, "audios");
ok(!cfg.demo.mecanica && !cfg.demo.intruso, "la demo no arrastra datos de otro juego");
var J = cfg.juego;
["ayudaMs", "erroresParaPista", "ayudaFactorGiro", "ocultamientos", "ocultamientoMs", "sentidos", "lados", "salas", "voces"].forEach(function (k) { ok(J[k] != null, "juego." + k); });
ok(J.velocidades === undefined && J.pausaCorreccionMs === undefined, "sin claves muertas en juego (velocidades, pausaCorreccionMs)");
ok(cfg.mostrarFeedBack === undefined && cfg.accesibilidad.barraTiempo === undefined, "sin claves muertas de accesibilidad");
ok(J.ocultamientos.join() === "apagon,cortina,niebla", "3 ocultamientos");
ok(J.sentidos.length === 2 && J.salas.length === 3, "2 sentidos y 3 salas");
J.salas.forEach(function (s) { ok(s.id && s.nombre && s.tema && s.pared && s.piso && s.acento, "sala incompleta " + s.id); });
J.ocultamientos.forEach(function (o) { ok(J.ocultamientoMs[o] > 0, "ocultamientoMs de " + o); });
ok(cfg.rondas.length >= 4, "mínimo 4 rondas");
var esperadas = [[4, 1], [5, 1], [6, 2], [7, 3]];
esperadas.forEach(function (e, i) { var r = cfg.rondas[i]; ok(r && r.puestos === e[0] && r.intercambios === e[1], "ronda " + (i + 1) + " = " + e[0] + " puestos, " + e[1] + " intercambios"); });
ok(cfg.rondas[3].parecidos === true, "ronda 4 con parecidos");
for (var q = 1; q < cfg.rondas.length; q++) {
    ok(cfg.rondas[q].velocidadGiro > cfg.rondas[q - 1].velocidadGiro, "el giro debe acelerar en la ronda " + (q + 1));
    ok(cfg.rondas[q].observacionMs <= cfg.rondas[q - 1].observacionMs, "la observación no puede crecer en la ronda " + (q + 1));
}
var cat = cfg.catalogo, idsCat = Object.keys(cat);
ok(idsCat.length >= 24, "catálogo ≥ 24 (" + idsCat.length + ")");
var totalPuestos = cfg.rondas.reduce(function (s, r) { return s + r.puestos; }, 0);
ok(idsCat.length >= totalPuestos, "el catálogo alcanza para no repetir obras entre rondas");
idsCat.forEach(function (id) {
    var c = cat[id];
    ok(c.img && fs.existsSync(path.join(DIR, c.img)), "falta la imagen de " + id);
    ok(c.nombre && c.art && c.cat && c.color && c.forma, "datos incompletos de " + id);
});
["manzana", "campana", "flor", "sol", "pelota", "helado", "lija", "tambor", "vidrio", "baul", "banano", "corona", "estrella", "libro", "llave", "lupa", "paraguas", "pez", "regalo", "reloj", "sombrero", "taza", "vela", "zapato"]
    .forEach(function (id) { ok(cat[id], "falta en el catálogo " + id); });
var T = cfg.textos;
["memoriza", "preguntaUno", "preguntaVarias", "acierto", "aciertoCompleto", "errorYaEstabaBien", "finalZoe", "botonComenzar", "demoCambio", "ayudaCarrusel"].forEach(function (k) { ok(T[k], "textos." + k); });
ok(T.finalZoe === "¡Excelente! Observaste y recordaste con mucha atención.", "mensaje final");
ok(T.errorYaEstabaBien[0].indexOf("Ese objeto sigue en su lugar correcto desde el principio") === 0, "texto de «ya estaba bien» del requerimiento");
ok(R.frase(cfg, T.preguntaVarias, null, { c: 2 }).indexOf("2 obras cambiaron") > 0, "plantilla de pregunta");
ok(R.frase(cfg, T.acierto, "campana") === "¡Muy bien! La campana había cambiado de lugar.", "frase con {Obj}");

// ---- index.html: rutas, versiones y sonidos
var html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
var scriptJs = fs.readFileSync(path.join(DIR, "script.js"), "utf8");
var refs = [], rx = /\b(?:src|href)="([^"]+)"/g, mm;
while ((mm = rx.exec(html))) refs.push(mm[1]);
refs.forEach(function (r) {
    if (/^(https?:|data:|javascript:|#|mailto:)/.test(r)) return;
    ok(fs.existsSync(path.join(DIR, r.split("?")[0].split("#")[0])), "index.html: no existe " + r);
});
var versProp = {}, rxp = /(?:src|href)="((?:sonidos|reglas|graficos|escena|demo|script|personajes-3d)\.js|style\.css)\?v=([^"]+)"/g;
while ((mm = rxp.exec(html))) versProp[mm[1]] = mm[2];
var versUnicas = Object.keys(versProp).map(function (k) { return versProp[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
ok(Object.keys(versProp).length === 8, "index.html debe versionar los 7 scripts propios y style.css (" + Object.keys(versProp).length + ")");
ok(versUnicas.length === 1, "el ?v= de los archivos propios debe ser el mismo en index.html: " + versUnicas.join(", "));
var vCfg = /config\.json\?v=([^"]+)"/.exec(scriptJs);
ok(vCfg && versUnicas.length === 1 && vCfg[1] === versUnicas[0], "el ?v= de config.json en script.js (" + (vCfg && vCfg[1]) + ") no coincide con index.html (" + versUnicas[0] + ")");
ok(!/jquery/i.test(html), "index.html no debe cargar jQuery (ningún script lo usa)");
ok(/shared\/menu-accesibilidad\.js/.test(html) && /shared\/menu-accesibilidad\.css/.test(html), "menú de accesibilidad compartido");
var ctxSon = { }; vm.createContext(ctxSon);
vm.runInContext(fs.readFileSync(path.join(DIR, "sonidos.js"), "utf8"), ctxSon);
var SON = ctxSon.ObservaCarruselSonidos || {};
["escena.js", "script.js", "demo.js"].forEach(function (f) {
    var src = fs.readFileSync(path.join(DIR, f), "utf8"), re1 = /\bsonar\("(\w+)"/g, re2 = /\bsnd\(\)\.(\w+)\(/g, m1;
    while ((m1 = re1.exec(src))) ok(typeof SON[m1[1]] === "function", f + ': sonar("' + m1[1] + '") no existe en sonidos.js');
    while ((m1 = re2.exec(src))) ok(typeof SON[m1[1]] === "function", f + ": snd()." + m1[1] + "() no existe en sonidos.js");
});

// ---- reglas: 200 partidas
var PARTIDAS = 200, par1 = {}, conj1 = {}, ocultas = {}, sentidos = {}, salas = {}, lados = {}, finales1 = {}, campanaPelota = 0;
for (var p = 0; p < PARTIDAS; p++) {
    var partida = R.crearPartida(cfg, R.crearAzar(1000 + p), {});
    ok(partida.rondas.length === cfg.rondas.length, "rondas de la partida");
    var vistos = [];
    partida.rondas.forEach(function (r, i) {
        R.revisar(cfg, r, partida.rondas[i - 1] || null).forEach(function (f) { falla("partida " + p + " ronda " + (i + 1) + ": " + f); });
        if (i > 0) ok(partida.rondas[i - 1].oculta !== r.oculta, "partida " + p + ": ocultamiento repetido seguido en la ronda " + (i + 1));
        r.inicial.forEach(function (id) { if (vistos.indexOf(id) >= 0) falla("partida " + p + ": " + id + " se repite entre rondas"); vistos.push(id); });
        ocultas[r.oculta] = (ocultas[r.oculta] || 0) + 1;
        sentidos[r.sentido] = (sentidos[r.sentido] || 0) + 1;
        lados[r.lado] = (lados[r.lado] || 0) + 1;
    });
    var r1 = partida.rondas[0];
    par1[r1.paresObras[0].slice().sort().join("↔")] = 1;
    conj1[r1.inicial.slice().sort().join("|")] = 1;
    finales1[r1.inicial.join(",") + ">" + r1.final.join(",")] = 1;
    if (r1.paresObras[0].indexOf("campana") >= 0 && r1.paresObras[0].indexOf("pelota") >= 0) campanaPelota++;
    salas[partida.sala] = (salas[partida.sala] || 0) + 1;
}
ok(Object.keys(par1).length >= 20, "pares intercambiados distintos en la ronda 1: " + Object.keys(par1).length + " (≥ 20)");
ok(Object.keys(conj1).length >= 40, "conjuntos de obras distintos en la ronda 1: " + Object.keys(conj1).length + " (≥ 40)");
ok(campanaPelota <= PARTIDAS * 0.05, "campana↔pelota en la ronda 1 salió " + campanaPelota + " de " + PARTIDAS + " veces");
ok(Object.keys(ocultas).length === 3 && Object.keys(sentidos).length === 2 && Object.keys(lados).length === 2 && Object.keys(salas).length === 3, "salen todos los ocultamientos, sentidos, lados y salas");

// ronda 4 con parecidos más parecida que al azar
var a1 = 0, a2 = 0, K = 100;
for (var u = 0; u < K; u++) {
    var cpar = R.crearPartida(cfg, R.crearAzar(5000 + u), {}).rondas[3];
    var cfgAzar = JSON.parse(JSON.stringify(cfg)); cfgAzar.rondas[3].parecidos = false;
    var calea = R.crearPartida(cfgAzar, R.crearAzar(5000 + u), {}).rondas[3];
    var simTot = function (cfg2, l) { var s = 0; for (var x = 0; x < l.length; x++) for (var y = x + 1; y < l.length; y++) s += R.similitud(cfg2, l[x], l[y]); return s; };
    a1 += simTot(cfg, cpar.inicial); a2 += simTot(cfg, calea.inicial);
}
ok(a1 > a2, "la ronda 4 con parecidos no es más parecida que al azar (" + a1 + " vs " + a2 + ")");

// semillas
var s1 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 7 })), s2 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 7 })), s3 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 8 }));
ok(s1 === s2, "la misma semilla debe dar la misma partida");
ok(s1 !== s3, "semillas distintas deben dar partidas distintas");
var distintas = 0;
for (var w = 0; w < 50; w++) if (JSON.stringify(R.crearPartida(cfg, R.crearAzar(w), {}).rondas[0]) !== JSON.stringify(R.crearPartida(cfg, R.crearAzar(w + 1), {}).rondas[0])) distintas++;
ok(distintas === 50, "50 pares de partidas consecutivas deben diferir (" + distintas + ")");

// opciones de URL
var f = R.crearPartida(cfg, null, R.leerOpciones("?semilla=3&sala=2&oculta=niebla&sentido=antihorario&lado=izq&n=3&obras=manzana,campana,flor,pelota"));
ok(f.rondas.every(function (r) { return r.oculta === "niebla" && r.sentido === "antihorario" && r.giroDir === -1 && r.lado === "izq" && r.sala === 2; }), "opciones forzadas");
ok(f.inicio === 2, "nivel inicial n=3");
ok(f.rondas[0].inicial.slice().sort().join() === "campana,flor,manzana,pelota", "obras forzadas de la ronda 1");
f.rondas.forEach(function (r, i) { R.revisar(cfg, r, f.rondas[i - 1] || null).forEach(function (m) { falla("forzada: " + m); }); });

// validar / validarColocacion / ayuda
var ro = R.crearPartida(cfg, R.crearAzar(42), {}).rondas[2];
var cam = ro.cambiadas, quieta = ro.inicial.filter(function (id) { return cam.indexOf(id) < 0; })[0];
var v = R.validar(ro, cam[0], []);
ok(v.resultado === "acierto" && v.faltan === cam.length - 1 && !v.completa, "validar acierto");
ok(R.validar(ro, quieta, []).resultado === "ya-estaba-bien" && R.validar(ro, quieta, []).faltan === cam.length, "validar ya-estaba-bien");
ok(R.validar(ro, "zzz", []).resultado === "error", "validar id desconocido");
ok(R.validar(ro, cam[0], [cam[0]]).resultado === "error" && R.validar(ro, cam[0], [cam[0]]).penaliza === false, "obra ya encontrada no penaliza");
var hechas = [];
cam.forEach(function (id) { var x = R.validar(ro, id, hechas); hechas.push(id); if (id === cam[cam.length - 1]) ok(x.completa && x.faltan === 0, "completa al encontrar todas"); });
ok(R.validarColocacion(ro, cam[0], R.puestoInicial(ro, cam[0]), []).resultado === "acierto", "soltar en su puesto original acierta");
ok(R.validarColocacion(ro, cam[0], R.puestoFinal(ro, cam[0]), []).resultado === "error", "soltar donde está ahora no acierta");
ok(R.validarColocacion(ro, quieta, 0, []).resultado === "ya-estaba-bien", "soltar una obra que no cambió");
ok(R.pareja(ro, ro.paresObras[0][0]) === ro.paresObras[0][1] && R.pareja(ro, quieta) === null, "pareja");
ok(R.ayuda(cfg, ro, 0, 0, []).nivel === 0 && R.ayuda(cfg, ro, 2, 0, []).factorGiro < 1 && R.ayuda(cfg, ro, 4, 0, []).destacarPuestos.length === cam.length && R.ayuda(cfg, ro, 6, 0, []).senalar, "ayuda por fallos");
ok(R.ayuda(cfg, ro, 0, cfg.juego.ayudaMs, []).nivel === 1, "ayuda por inactividad");

// demo
var d = R.rondaDemo(cfg);
ok(d.puestos === 3 && d.intercambios.length === 1 && d.cambiadas.length === 2 && d.final.join() !== d.inicial.join(), "ronda de la demo");

// sintaxis
try { new vm.Script(fs.readFileSync(path.join(DIR, "reglas.js"), "utf8"), { filename: "reglas.js" }); } catch (e) { falla("sintaxis de reglas.js: " + e.message); }

console.log("Partidas: " + PARTIDAS + " · pares distintos ronda 1: " + Object.keys(par1).length + " · conjuntos ronda 1: " + Object.keys(conj1).length + " · campana↔pelota: " + campanaPelota);
console.log("Ocultamientos " + JSON.stringify(ocultas) + " · sentidos " + JSON.stringify(sentidos) + " · lados " + JSON.stringify(lados) + " · salas " + JSON.stringify(salas));
console.log("Parecido medio ronda 4: con parecidos " + (a1 / K).toFixed(2) + " vs azar " + (a2 / K).toFixed(2));
if (fallos.length) { console.log("\nFALLOS (" + fallos.length + "):"); fallos.forEach(function (x) { console.log(" - " + x); }); process.exit(1); }
console.log("TODO BIEN");
