/**
 * Prueba del sorteo de «El Picnic de los Recuerdos»:  node docs/reglas.test.js
 * Sortea muchas partidas completas (4 actividades × 4 desafíos) y revisa cada desafío con ReglasPicnic.revisar,
 * además de los respaldos de config.json y algunas reglas de progresión.
 */
"use strict";
var path = require("path");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = require(path.join(__dirname, "..", "config.json"));

var PARTIDAS = 10000, fallos = 0, ejemplos = [];
function falla(msg) { fallos++; if (ejemplos.length < 15) ejemplos.push(msg); }
var catalogo = Object.keys(cfg.juego.catalogo).filter(function (id) { return !cfg.juego.catalogo[id].practica; });

// el catálogo del config y el de las reglas coinciden
if (catalogo.slice().sort().join() !== R.CATALOGO.slice().sort().join()) falla("catálogo de config.json distinto al de reglas.js");

var respaldos = 0;
for (var p = 0; p < PARTIDAS; p++) {
    cfg.retos.forEach(function (r) {
        var previo = null;
        r.desafios.forEach(function (d, i) {
            var s = R.sortear(r.id, d, i, previo, Math.random, catalogo);
            if (!s) { falla(r.id + " d" + (i + 1) + ": sin desafío"); return; }
            if (s.respaldo) respaldos++;
            R.revisar(r.id, s, i, previo).forEach(function (f) { falla(r.id + " d" + (i + 1) + ": " + f + " " + JSON.stringify(s)); });
            // cantidades de la progresión
            var n = r.id === "intruso" ? s.guardados.length : r.id === "escondido" ? s.mesa.length : r.id === "lugares" ? s.objetos.length : s.secuencia.length;
            if (n !== d.n) falla(r.id + " d" + (i + 1) + ": cantidad " + n + " en vez de " + d.n);
            // la respuesta se valida como acierto y algo distinto como error
            if (r.id === "intruso") {
                if (R.validar(s, { id: s.intruso }) !== "acierto") falla("intruso no valida el acierto");
                if (R.validar(s, { id: s.guardados[0] }) !== "error") falla("intruso no valida el error");
            } else if (r.id === "escondido") {
                if (R.validar(s, { id: s.falta }) !== "acierto") falla("escondido no valida el acierto");
                if (R.validar(s, { id: s.opciones.filter(function (o) { return o !== s.falta; })[0] }) !== "error") falla("escondido no valida el error");
            } else if (r.id === "lugares") {
                s.objetos.forEach(function (id, k) { if (R.validar(s, { id: id, lugar: k }) !== "acierto") falla("lugares no valida el acierto"); });
                if (R.validar(s, { id: s.objetos[0], lugar: 1 }) !== "error") falla("lugares no valida el error");
            } else {
                s.secuencia.forEach(function (id, k) { if (R.validar(s, { id: id, ranura: k }) !== "acierto") falla("orden no valida el acierto"); });
                if (R.validar(s, { id: s.secuencia[0], ranura: 1 }) !== "error") falla("orden no valida el error");
            }
            previo = s;
        });
    });
}

// ningún desafío es fijo: en 200 sorteos, cada desafío de cada actividad sale con muchos conjuntos distintos
cfg.retos.forEach(function (r) {
    r.desafios.forEach(function (d, i) {
        var vistos = {};
        for (var k = 0; k < 200; k++) vistos[JSON.stringify(R.sortear(r.id, d, i, null))] = 1;
        if (Object.keys(vistos).length < 50) falla(r.id + " d" + (i + 1) + " casi no varía (" + Object.keys(vistos).length + " de 200)");
    });
});
// la disposición de «lugares» varía en los desafíos 2 y 3
var fs = {};
for (var k2 = 0; k2 < 200; k2++) fs[R.sortear("lugares", cfg.retos[2].desafios[1], 1, null).forma] = 1;
if (Object.keys(fs).length < 2) falla("lugares d2 siempre con la misma disposición");

// respaldos de config.json: válidos por sí solos
cfg.retos.forEach(function (r) {
    r.desafios.forEach(function (d, i) {
        if (!d.respaldo) return;
        var s = JSON.parse(JSON.stringify(d.respaldo)); s.actividad = r.id;
        R.revisar(r.id, s, 2, null).forEach(function (f) { falla("respaldo " + r.id + " d" + (i + 1) + ": " + f); });
    });
});

console.log("Partidas: " + PARTIDAS + " (" + PARTIDAS * 16 + " desafíos), respaldos usados: " + respaldos + ", fallos: " + fallos);
ejemplos.forEach(function (e) { console.log("  - " + e); });
process.exit(fallos ? 1 : 0);
