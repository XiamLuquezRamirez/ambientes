/**
 * Prueba de «La Desaparición de la Campana» (El fotógrafo mágico):  node scripts/probar-fotografo.js
 *
 * Revisa reglas.js (invariantes de 200 partidas, variabilidad, semillas, validarDisparo/ayuda, demo, opciones de URL)
 * y config.json (catálogo con imagen, rondas crecientes, textos, voces, niveles, insignia).
 */
"use strict";
var fs = require("fs");
var path = require("path");
var vm = require("vm");

var DIR = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "QueCambio", "LaDesaparicionDeLaCampana");
var R = require(path.join(DIR, "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(DIR, "config.json"), "utf8"));

var fallos = [];
function falla(m) { if (fallos.length < 40) fallos.push(m); else if (fallos.length === 40) fallos.push("… (más fallos)"); }
function ok(c, m) { if (!c) falla(m); }

// ---- config
ok(cfg.nombre === "La Desaparición de la Campana", "nombre del juego");
ok(cfg.niveles && cfg.niveles.length === 1 && cfg.niveles[0].id === "3" && cfg.niveles[0].edad === "3-4 años" && cfg.niveles[0].titulo === "El fotógrafo mágico", "nivel 3-4 años");
ok(cfg.insignia && cfg.insignia.nombre === "Fotógrafo Detective" && fs.existsSync(path.join(DIR, cfg.insignia.img)), "insignia e imagen");
ok(cfg.audios && cfg.audios.fondo && cfg.audios.cierre, "audios");
["altoContraste", "mostrarIntro", "ayudaAutomatica", "mostrarProgreso", "letterSpacing", "volumenFondo", "rate"].forEach(function (k) { ok(cfg.accesibilidad[k] !== undefined, "accesibilidad." + k); });
ok(!cfg.demo.mecanica && !cfg.demo.intruso && !cfg.demo.faltante && !cfg.elementos, "sin datos heredados del juego antiguo");
var J = cfg.juego;
["escena", "area", "tamano", "jitter", "vaiven", "destellos", "desaparecidoMs", "lados", "probCampana", "casiFactor", "fotoAutoMs", "ayudaMs", "ayudaRepetirMs", "erroresParaPista", "ayudaFactorRadio", "voces", "estudios"]
    .forEach(function (k) { ok(J[k] != null, "juego." + k); });
ok(J.destellos.map(function (d) { return d.id; }).join() === "flash,estrellas,humo", "3 destellos");
J.destellos.forEach(function (d) { ok(d.ms > 0, "ms del destello " + d.id); });
ok(J.estudios.length === 3, "3 estudios");
J.estudios.forEach(function (s) { ok(s.id && s.nombre && s.pared && s.piso && s.acento && s.luz && s.sombra, "estudio incompleto " + s.id); });
ok(J.vaiven.patrones.length >= 2 && J.vaiven.amp > 0, "patrones de vaivén");
ok(cfg.rondas.length >= 4, "mínimo 4 rondas");
[[3, 1], [3, 1], [4, 1], [5, 2]].forEach(function (e, i) { var r = cfg.rondas[i]; ok(r && r.objetos === e[0] && r.desaparecen === e[1], "ronda " + (i + 1) + " = " + e[0] + " objetos, " + e[1] + " desaparecen"); });
ok(cfg.rondas[0].observacionMs === 7000 && cfg.rondas[3].observacionMs === 5000, "observación 7000 → 5000");
ok(!cfg.rondas[0].vaiven && !cfg.rondas[1].vaiven && cfg.rondas[2].vaiven && cfg.rondas[3].vaiven, "vaivén desde la ronda 3");
ok(cfg.rondas[3].parecidos === true && cfg.rondas[0].fotoAuto === true && !cfg.rondas[1].fotoAuto, "parecidos en ronda 4 y foto automática solo en la 1");
for (var q = 1; q < cfg.rondas.length; q++) {
    ok(cfg.rondas[q].observacionMs <= cfg.rondas[q - 1].observacionMs, "la observación no puede crecer en la ronda " + (q + 1));
    ok(cfg.rondas[q].radioHueco <= cfg.rondas[q - 1].radioHueco, "el hueco no puede crecer en la ronda " + (q + 1));
}
cfg.rondas.forEach(function (r, i) { ok(r.cuadricula[0] * r.cuadricula[1] >= r.objetos, "cuadrícula pequeña en ronda " + (i + 1)); });
var cat = cfg.catalogo, idsCat = Object.keys(cat);
ok(idsCat.length >= 24, "catálogo ≥ 24 (" + idsCat.length + ")");
ok(idsCat.length >= cfg.rondas.reduce(function (s, r) { return s + r.objetos; }, 0), "el catálogo alcanza para no repetir objetos entre rondas");
idsCat.forEach(function (id) {
    var c = cat[id];
    ok(c.img && fs.existsSync(path.join(DIR, c.img)), "falta la imagen de " + id);
    ok(c.nombre && c.art && c.cat && c.color && c.forma, "datos incompletos de " + id);
});
["campana", "carro", "sol", "manzana", "pelota", "flor", "oso", "helado", "estrella", "tambor"].forEach(function (id) { ok(cat[id], "falta en el catálogo " + id); });
var T = cfg.textos;
["memoriza", "memorizaGuiada", "memorizaCorto", "preguntaUno", "preguntaVarias", "acierto", "aciertoCompleto", "errorBorrosa", "finalZoe", "finalZeus", "botonComenzar", "demoDesaparece", "ayudaBrillo", "errorEscena", "progreso", "rondaSub", "faltaUna", "faltanVarias", "foto1", "foto2", "conversacion"]
    .forEach(function (k) { ok(T[k], "textos." + k); });
ok(T.finalZoe === "¡Excelente! Observaste y descubriste todos los cambios.", "mensaje final del requerimiento");
ok(["presentacion", "pregunta", "acierto", "error", "cierre", "insignia"].every(function (k) { return cfg.voces[k] === "zoe" || cfg.voces[k] === "zeus"; }), "voces zoe/zeus");
ok(cfg.voces.presentacion === "zeus" && cfg.voces.pregunta === "zoe" && cfg.voces.acierto === "zoe" && cfg.voces.error === "zeus", "quién habla según el requerimiento");
ok(R.frase(cfg, T.acierto, "campana") === "¡Muy bien! Faltaba la campana.", "frase con {obj}");
ok(R.frase(cfg, T.preguntaVarias, null, { c: 2 }).indexOf("2 objetos") > 0, "plantilla de pregunta");
ok(R.frase(cfg, T.memoriza, null, { s: 7, n: 3 }).indexOf("7 segundos") > 0, "plantilla memoriza");

// ---- index.html: rutas, versiones, jQuery y sonidos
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
ok(!fs.existsSync(path.join(DIR, "logica.js")) && !fs.existsSync(path.join(DIR, "sfx.js")), "logica.js y sfx.js viejos deben estar borrados");
var ctxSon = {}; vm.createContext(ctxSon);
vm.runInContext(fs.readFileSync(path.join(DIR, "sonidos.js"), "utf8"), ctxSon);
var SON = ctxSon.QueCambioFotoSonidos || {};
["escena.js", "script.js", "demo.js"].forEach(function (f) {
    var src = fs.readFileSync(path.join(DIR, f), "utf8"), re1 = /\bsonar\("(\w+)"/g, re2 = /\bsnd\(\)\.(\w+)\(/g, m1;
    try { new vm.Script(src, { filename: f }); } catch (e) { falla("sintaxis de " + f + ": " + e.message); }
    while ((m1 = re1.exec(src))) ok(typeof SON[m1[1]] === "function", f + ': sonar("' + m1[1] + '") no existe en sonidos.js');
    while ((m1 = re2.exec(src))) ok(typeof SON[m1[1]] === "function", f + ": snd()." + m1[1] + "() no existe en sonidos.js");
});

// ---- reglas: 200 partidas
var PARTIDAS = 200, conj1 = {}, desap1 = {}, pos1 = {}, destellos = {}, lados = {}, estudios = {}, campanaDesap = 0, campanaVista = 0, rondasTot = 0, esc = {};
for (var p = 0; p < PARTIDAS; p++) {
    var partida = R.crearPartida(cfg, R.crearAzar(1000 + p), {});
    ok(partida.rondas.length === cfg.rondas.length, "rondas de la partida");
    var vistos = [], desapVistos = [];
    partida.rondas.forEach(function (r, i) {
        R.revisar(cfg, r, partida.rondas[i - 1] || null).forEach(function (f) { falla("partida " + p + " ronda " + (i + 1) + ": " + f); });
        r.ids.forEach(function (id) { if (vistos.indexOf(id) >= 0) falla("partida " + p + ": " + id + " se repite entre rondas"); vistos.push(id); });
        r.desaparecidos.forEach(function (id) { if (desapVistos.indexOf(id) >= 0) falla("partida " + p + ": " + id + " desaparece dos veces"); desapVistos.push(id); if (id === "campana") campanaDesap++; });
        if (r.ids.indexOf("campana") >= 0) campanaVista++;
        rondasTot++;
        destellos[r.destello] = (destellos[r.destello] || 0) + 1;
        lados[r.lado] = (lados[r.lado] || 0) + 1;
    });
    var r1 = partida.rondas[0];
    conj1[r1.ids.slice().sort().join("|")] = 1;
    desap1[r1.desaparecidos[0]] = (desap1[r1.desaparecidos[0]] || 0) + 1;
    pos1[r1.objetos.map(function (o) { return o.id + "@" + o.x + "," + o.y; }).join(";")] = 1;
    esc[JSON.stringify(partida.rondas.map(function (r) { return r.objetos; }))] = 1;
    estudios[partida.estudio] = (estudios[partida.estudio] || 0) + 1;
}
ok(Object.keys(conj1).length >= 40, "conjuntos distintos en la ronda 1: " + Object.keys(conj1).length + " (≥ 40)");
ok(Object.keys(desap1).length >= 8, "objetos distintos desaparecidos en la ronda 1: " + Object.keys(desap1).length + " (≥ 8)");
ok(Object.keys(pos1).length >= 190, "disposiciones distintas en la ronda 1: " + Object.keys(pos1).length + " (≥ 190)");
ok(Object.keys(esc).length === PARTIDAS, "escenas completas distintas entre semillas: " + Object.keys(esc).length);
ok(campanaDesap < rondasTot * 0.1 && campanaDesap > 0, "la campana desaparece " + campanaDesap + " de " + rondasTot + " rondas (debe ser a veces, no siempre)");
ok(campanaVista < rondasTot * 0.5, "la campana sale en " + campanaVista + " de " + rondasTot + " rondas");
ok(Object.keys(destellos).length === 3 && Object.keys(lados).length === 2 && Object.keys(estudios).length === 3, "salen todos los destellos, lados y estudios");

// ronda 4 con parecidos más parecida que al azar
var a1 = 0, a2 = 0, K = 100;
for (var u = 0; u < K; u++) {
    var cpar = R.crearPartida(cfg, R.crearAzar(5000 + u), {}).rondas[3];
    var cfgAzar = JSON.parse(JSON.stringify(cfg)); cfgAzar.rondas[3].parecidos = false;
    var calea = R.crearPartida(cfgAzar, R.crearAzar(5000 + u), {}).rondas[3];
    var simTot = function (cfg2, l) { var s = 0; for (var x = 0; x < l.length; x++) for (var y = x + 1; y < l.length; y++) s += R.similitud(cfg2, l[x], l[y]); return s; };
    a1 += simTot(cfg, cpar.ids); a2 += simTot(cfg, calea.ids);
}
ok(a1 > a2, "la ronda 4 con parecidos no es más parecida que al azar (" + a1 + " vs " + a2 + ")");

// semillas
var s1 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 7 })), s2 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 7 })), s3 = JSON.stringify(R.crearPartida(cfg, null, { semilla: 8 }));
ok(s1 === s2, "la misma semilla debe dar la misma partida");
ok(s1 !== s3, "semillas distintas deben dar partidas distintas");

// opciones de URL
var o = R.leerOpciones("?semilla=3&sala=2&flash=humo&lado=izq&n=3&objetos=manzana,campana,flor");
var f = R.crearPartida(cfg, null, o);
ok(f.rondas.every(function (r) { return r.destello === "humo" && r.lado === "izq" && r.estudio === 2; }), "opciones forzadas (destello humo repetido a propósito)");
ok(f.inicio === 2, "nivel inicial n=3");
ok(f.rondas[0].ids.slice().sort().join() === "campana,flor,manzana", "objetos forzados de la ronda 1");
f.rondas.forEach(function (r, i) { R.revisar(cfg, r, null).forEach(function (m) { if (m.indexOf("destello repetido") < 0) falla("forzada: " + m); }); });

// validarDisparo / validarFotoEscena / ayuda
var ro = R.crearPartida(cfg, R.crearAzar(42), {}).rondas[3], h0 = ro.huecos[0], h1 = ro.huecos[1];
var v = R.validarDisparo(ro, { x: h0.x, y: h0.y }, null, []);
ok(v.resultado === "acierto" && v.faltan === 1 && !v.completa && v.id === h0.id && v.distancia === 0, "acierto en el centro del hueco");
ok(R.validarDisparo(ro, { x: h0.x + ro.radioHueco - 1, y: h0.y }, null, []).resultado === "acierto", "acierto en el borde del radio");
ok(R.validarDisparo(ro, { x: h0.x + ro.radioHueco * 1.4, y: h0.y }, null, []).resultado === "casi", "casi cerca del hueco");
ok(R.validarDisparo(ro, { x: h0.x + ro.radioHueco * 1.4, y: h0.y }, null, []).penaliza === false, "casi no penaliza");
ok(R.validarDisparo(ro, { x: h0.x + 4000, y: h0.y }, null, []).resultado === "fallo" && R.validarDisparo(ro, { x: h0.x + 4000, y: h0.y }, null, []).penaliza === true, "fallo lejos penaliza");
ok(R.validarDisparo(ro, { x: h0.x + ro.radioHueco * 1.4, y: h0.y }, ro.radioHueco * 1.5, []).resultado === "acierto", "radio ampliado por la ayuda");
var v2 = R.validarDisparo(ro, { x: h1.x, y: h1.y }, null, [h0.id]);
ok(v2.resultado === "acierto" && v2.completa && v2.faltan === 0, "completa al revelar todos");
ok(R.validarDisparo(ro, { x: h0.x, y: h0.y }, null, [h0.id]).motivo === "ya-encontrado" && R.validarDisparo(ro, { x: h0.x, y: h0.y }, null, [h0.id]).penaliza === false, "hueco ya revelado no penaliza");
ok(R.validarFotoEscena(ro, { x: 800, y: 460 }).resultado === "acierto" && R.validarFotoEscena(ro, { x: 20, y: 20 }).resultado === "fallo", "foto 1 apunta a la escena");
ok(R.ayuda(cfg, ro, 0, 0, []).nivel === 0 && R.ayuda(cfg, ro, 2, 0, []).brillar.length === 2 && R.ayuda(cfg, ro, 4, 0, []).factorRadio > 1 && R.ayuda(cfg, ro, 6, 0, []).imantar && R.ayuda(cfg, ro, 6, 0, []).senalar, "ayuda por fallos 0..3");
ok(R.ayuda(cfg, ro, 0, cfg.juego.ayudaMs, []).nivel === 1, "ayuda por inactividad");
ok(R.ayuda(cfg, ro, 6, 0, [h0.id]).brillar.length === 1 && R.ayuda(cfg, ro, 6, 0, [h0.id]).senalar === h1.id, "la ayuda solo señala lo pendiente");

// demo
var d = R.rondaDemo(cfg);
ok(d.objetos.length === 3 && d.huecos.length === 1 && d.desaparecidos[0] === "campana" && d.fotoAuto, "ronda de la demo");
ok(R.validarDisparo(d, { x: d.huecos[0].x, y: d.huecos[0].y }, null, []).completa, "la demo se resuelve con un disparo");

// sintaxis
try { new vm.Script(fs.readFileSync(path.join(DIR, "reglas.js"), "utf8"), { filename: "reglas.js" }); } catch (e) { falla("sintaxis de reglas.js: " + e.message); }

console.log("Partidas: " + PARTIDAS + " · conjuntos ronda 1: " + Object.keys(conj1).length + " · desaparecidos distintos ronda 1: " + Object.keys(desap1).length + " · disposiciones ronda 1: " + Object.keys(pos1).length);
console.log("Campana desaparece " + campanaDesap + "/" + rondasTot + " rondas (sale en " + campanaVista + ") · destellos " + JSON.stringify(destellos) + " · lados " + JSON.stringify(lados) + " · estudios " + JSON.stringify(estudios));
console.log("Parecido medio ronda 4: con parecidos " + (a1 / K).toFixed(2) + " vs azar " + (a2 / K).toFixed(2));
if (fallos.length) { console.log("\nFALLOS (" + fallos.length + "):"); fallos.forEach(function (x) { console.log(" - " + x); }); process.exit(1); }
console.log("TODO BIEN");
