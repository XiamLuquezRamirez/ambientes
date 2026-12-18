/**
 * Prueba de «Detección del Objeto Intruso» (museo sensorial, 5-6 años):  node scripts/probar-deteccion-intruso.js
 *
 * Revisa: reglas.js (intrusos fuera de las obras, cantidades, nada repetido entre rondas, variación entre partidas),
 * config.json (catálogo, rondas, textos pedidos por el requerimiento), que cada imagen del catálogo exista en img/ y que
 * index.html no tenga referencias muertas.
 */
"use strict";
var fs = require("fs");
var path = require("path");

var DIR = path.join(__dirname, "..", "public", "catalogo_juegos", "Multisensorial", "ObservaYRecuerda", "DeteccionDelObjetoIntruso");
var R = require(path.join(DIR, "reglas.js"));
var cfg = JSON.parse(fs.readFileSync(path.join(DIR, "config.json"), "utf8"));

var fallos = [];
function falla(m) { if (fallos.length < 40) fallos.push(m); else if (fallos.length === 40) fallos.push("… (más fallos)"); }
function ok(c, m) { if (!c) falla(m); }

// ---- config
ok(cfg.nombre === "Detección del Objeto Intruso", "nombre del juego");
ok(Array.isArray(cfg.niveles) && cfg.niveles[0] && cfg.niveles[0].id === "5" && cfg.niveles[0].edad === "5-6 años" && cfg.niveles[0].titulo === "El museo sensorial de recuerdos", "nivel 5-6 años");
ok(cfg.textos.conversacion.length >= 2, "conversación de la intro");
ok(cfg.audios && cfg.audios.fondo && cfg.audios.cierre, "audios fondo y cierre");
ok(cfg.insignia && cfg.insignia.nombre === "Conservador Máster del Museo", "insignia");
ok(fs.existsSync(path.join(DIR, cfg.insignia.img)), "imagen de la insignia");
ok((cfg.rondas || []).length >= 4, "mínimo 4 rondas");
var esperadas = [[3, 1], [4, 1], [5, 2], [5, 3]];
esperadas.forEach(function (e, i) { var r = cfg.rondas[i]; ok(r && r.obras === e[0] && r.intrusos === e[1], "ronda " + (i + 1) + " debe tener " + e[0] + " obras y " + e[1] + " intruso(s)"); });
ok(cfg.rondas[3] && cfg.rondas[3].parecidos === true, "la ronda 4 usa intrusos parecidos");
for (var q = 1; q < cfg.rondas.length; q++) ok(cfg.rondas[q].velocidad > cfg.rondas[q - 1].velocidad, "la cinta debe acelerar en la ronda " + (q + 1));
ok((cfg.juego.salas || []).length >= 3, "al menos 3 salas");
ok((cfg.juego.ocultamientos || []).length === 3, "3 ocultamientos");

// ---- catálogo e imágenes
var cat = cfg.catalogo, idsCat = Object.keys(cat);
ok(idsCat.length >= 20, "catálogo con al menos 20 objetos (" + idsCat.length + ")");
idsCat.forEach(function (id) {
    var c = cat[id];
    ok(c.img && fs.existsSync(path.join(DIR, c.img)), "falta la imagen de " + id);
    ok(c.nombre && c.art && c.cat && c.color && c.forma, "datos incompletos de " + id);
});
var enDisco = fs.readdirSync(path.join(DIR, "img")).filter(function (f) { return /\.svg$/.test(f) && !/^insignia_/.test(f); }).map(function (f) { return f.replace(".svg", ""); });
enDisco.forEach(function (id) { ok(cat[id], "el SVG img/" + id + ".svg no está en el catálogo"); });
["manzana", "campana", "flor", "pelota", "helado", "sol", "lija", "tambor", "vidrio", "baul", "banano", "corona", "estrella", "libro", "llave", "lupa", "paraguas", "pez", "regalo", "reloj", "sombrero", "taza", "vela", "zapato"]
    .forEach(function (id) { ok(cat[id], "falta en el catálogo " + id); });

// ---- textos pedidos por el requerimiento
var T = cfg.textos;
ok(R.frase(cfg, T.memoriza, null, { s: 4, n: 5 }) === "¡Memoriza con atención, Guardián! Tienes 4 segundos para observar las 5 obras de arte del museo.", "texto de memorización");
ok(T.pregunta === "¡Alguien agregó una escultura sin permiso! ¿Cuál objeto NO estaba antes?", "pregunta de Zeus");
ok(R.frase(cfg, T.acierto, "tambor") === "¡Muy bien! Recordaste lo que observaste. El tambor no estaba antes.", "acierto de Zoe: " + R.frase(cfg, T.acierto, "tambor"));
ok(T.errorZeus[0] === "¡Esa escultura ya pertenecía a la exposición! Mira bien cuál de todas es la recién llegada. ¡Inténtalo otra vez!", "error de Zeus");
ok(T.finalZoe === "¡Excelente! Observaste y recordaste con mucha atención.", "mensaje final");
ok(T.botonComenzar === "¡Comenzar a jugar!", "botón comenzar");
ok(T.rondaListaTitulo.indexOf("{n}") > 0 && T.rondaTitulo.indexOf("{n}") > 0, "carteles de ronda");

// ---- reglas: muchas partidas
var PARTIDAS = 3000, conjuntos = {}, primeros30 = {}, ocultas = {}, dirs = {}, salas = {}, lados = {}, parecidoSi = 0, parecidoTot = 0, pedestalesDist = {};
for (var p = 0; p < PARTIDAS; p++) {
    var partida = R.crearPartida(cfg, Math.random, {});
    ok(partida.rondas.length === cfg.rondas.length, "rondas de la partida");
    var vistos = [];
    partida.rondas.forEach(function (r, i) {
        R.revisar(cfg, r, partida.rondas[i - 1] || null).forEach(function (f) { falla("partida " + p + " ronda " + (i + 1) + ": " + f); });
        r.obras.concat(r.intrusos).forEach(function (id) { if (vistos.indexOf(id) >= 0) falla("partida " + p + ": " + id + " se repite entre rondas"); vistos.push(id); });
        ocultas[r.oculta] = (ocultas[r.oculta] || 0) + 1;
        dirs[r.dir] = (dirs[r.dir] || 0) + 1;
        lados[r.lado] = (lados[r.lado] || 0) + 1;
        pedestalesDist[r.pedestales.join(",")] = 1;
        if (i === 3) r.intrusos.forEach(function (id) { parecidoTot++; if (r.obras.some(function (o) { return R.similitud(cfg, id, o) > 0; })) parecidoSi++; });
    });
    salas[partida.sala] = (salas[partida.sala] || 0) + 1;
    var clave = partida.rondas[0].obras.slice().sort().join("|") + "/" + partida.rondas[0].intrusos.join(",");
    conjuntos[clave] = 1;
    if (p < 30) primeros30[partida.rondas[0].obras.slice().sort().join("|")] = 1;
}
ok(Object.keys(primeros30).length >= 20, "en 30 partidas simuladas hay " + Object.keys(primeros30).length + " conjuntos de obras distintos (se piden ≥ 20)");
ok(Object.keys(ocultas).length === 3, "salen los 3 ocultamientos");
ok(Object.keys(dirs).length === 2 && Object.keys(lados).length === 2, "salen ambos sentidos de cinta y ambos lados del dron");
ok(Object.keys(salas).length >= 3, "salen las 3 salas");
ok(parecidoTot > 0 && parecidoSi / parecidoTot > 0.97, "los intrusos de la ronda 4 se parecen a alguna obra: " + parecidoSi + "/" + parecidoTot);

// ---- parámetros forzados por URL
var f = R.crearPartida(cfg, Math.random, { obras: ["manzana", "campana", "flor"], intrusos: ["tambor"], oculta: "niebla", dir: "izq", lado: "izq", sala: "2", n: "3" });
ok(f.rondas[0].obras.slice().sort().join() === "campana,flor,manzana" && f.rondas[0].intrusos[0] === "tambor", "obras e intrusos forzados");
ok(f.rondas.every(function (r) { return r.oculta === "niebla" && r.dir === "izq" && r.lado === "izq" && r.sala === 2; }), "ocultamiento, sentido, lado y sala forzados");
ok(f.inicio === 2, "nivel inicial n=3");
R.revisar(cfg, f.rondas[0], null).forEach(function (m) { falla("forzada: " + m); });
ok(R.validar(f.rondas[0], "tambor") === "intruso" && R.validar(f.rondas[0], "flor") === "obra", "validar por identificador");

// ---- demo
var d = R.rondaDemo(cfg);
ok(d.obras.length === 2 && d.intrusos.length === 1 && d.piezas.filter(function (x) { return x.intruso; }).length === 1, "ronda de la demo");
ok(d.obras.indexOf(d.intrusos[0]) < 0, "el intruso de la demo no está entre sus obras");

// ---- index.html sin referencias muertas
var html = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
var refs = []; var re = /(?:src|href)="([^"]+)"/g, m;
while ((m = re.exec(html))) refs.push(m[1].split("?")[0]);
refs.forEach(function (r) {
    if (/^(https?:|data:|#|javascript:)/.test(r) || r === "") return;
    ok(fs.existsSync(path.join(DIR, r)), "index.html referencia un archivo que no existe: " + r);
});
["logica.js", "sfx.js"].forEach(function (v) { ok(html.indexOf(v) < 0 && !fs.existsSync(path.join(DIR, v)), "quedó el archivo viejo " + v); });
["reglas.js", "graficos.js", "escena.js", "sonidos.js", "demo.js", "script.js", "personajes-3d.js"].forEach(function (s) {
    ok(html.indexOf(s + "?v=20261216") > 0, "index.html debe cargar " + s + " con versión");
    ok(fs.existsSync(path.join(DIR, s)), "falta " + s);
});
ok(html.indexOf("style.css?v=20261216") > 0, "style.css con versión");
ok(html.indexOf("omitir-demo.js") > 0 && html.indexOf("volumen.js") > 0, "volumen.js y omitir-demo.js");

// ---- sintaxis de los scripts
var vm = require("vm");
["reglas.js", "graficos.js", "escena.js", "sonidos.js", "demo.js", "script.js"].forEach(function (s) {
    try { new vm.Script(fs.readFileSync(path.join(DIR, s), "utf8"), { filename: s }); } catch (e) { falla("sintaxis de " + s + ": " + e.message); }
});

console.log("Partidas simuladas: " + PARTIDAS + " · conjuntos distintos de la ronda 1: " + Object.keys(conjuntos).length + " · pedestales distintos: " + Object.keys(pedestalesDist).length);
console.log("Ocultamientos " + JSON.stringify(ocultas) + " · sentidos " + JSON.stringify(dirs) + " · lados " + JSON.stringify(lados) + " · salas " + JSON.stringify(salas));
if (fallos.length) { console.log("\nFALLOS (" + fallos.length + "):"); fallos.forEach(function (x) { console.log(" - " + x); }); process.exit(1); }
console.log("TODO BIEN");
