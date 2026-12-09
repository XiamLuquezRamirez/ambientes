/**
 * Prueba del sorteo de «¿Quién se Escondió? El Parque de los Objetos Mágicos»:  node docs/reglas.test.js
 * Sortea muchas partidas completas (4 actividades × 4 desafíos), revisa cada desafío con ReglasParque.revisar,
 * la progresión de cada actividad, la variación de cada desafío y los respaldos de config.json.
 */
"use strict";
var path = require("path");
var R = require(path.join(__dirname, "..", "reglas.js"));
var cfg = require(path.join(__dirname, "..", "config.json"));

var PARTIDAS = 10000, fallos = 0, ejemplos = [];
function falla(msg) { fallos++; if (ejemplos.length < 15) ejemplos.push(msg); }
var catalogo = Object.keys(cfg.juego.catalogo).filter(function (id) { return !cfg.juego.catalogo[id].practica; });
if (catalogo.slice().sort().join() !== R.CATALOGO.slice().sort().join()) falla("catálogo de config.json distinto al de reglas.js");
if (cfg.retos.map(function (r) { return r.id; }).join() !== "hoja,arbusto,casitas,danza") falla("actividades fuera de orden");

var respaldos = 0, repetidosEnActividad = 0;
for (var p = 0; p < PARTIDAS; p++) {
    cfg.retos.forEach(function (r) {
        var previo = null, usados = [];
        r.desafios.forEach(function (d, i) {
            var s = R.sortear(r.id, d, i, previo, Math.random, catalogo, usados);
            if (!s) { falla(r.id + " d" + (i + 1) + ": sin desafío"); return; }
            if (s.respaldo) respaldos++;
            R.revisar(r.id, s, i, previo).forEach(function (f) { falla(r.id + " d" + (i + 1) + ": " + f + " " + JSON.stringify(s)); });
            var prin = R.principales(r.id, s);
            if (prin.length !== d.n) falla(r.id + " d" + (i + 1) + ": cantidad " + prin.length + " en vez de " + d.n);
            prin.forEach(function (id) { if (usados.indexOf(id) >= 0) repetidosEnActividad++; });
            if (r.id === "hoja") {
                if (s.opciones.length !== d.opciones) falla("hoja d" + (i + 1) + ": " + s.opciones.length + " tarjetas");
                var vis = s.opciones.filter(function (id) { return id !== s.escondido && s.juguetes.indexOf(id) >= 0; }).length;
                if (vis !== d.visibles) falla("hoja d" + (i + 1) + ": " + vis + " opciones visibles en vez de " + d.visibles);
                if (R.validar(s, { id: s.escondido }) !== "acierto") falla("hoja no valida el acierto");
                if (R.validar(s, { id: s.opciones.filter(function (o) { return o !== s.escondido; })[0] }) !== "error") falla("hoja no valida el error");
                if (previo && previo.pos === s.pos && !s.respaldo) falla("hoja d" + (i + 1) + ": el escondido no cambió de lugar");
            } else if (r.id === "arbusto") {
                if (R.validar(s, { id: s.falta }) !== "acierto") falla("arbusto no valida el acierto");
                if (R.validar(s, { id: s.opciones.filter(function (o) { return o !== s.falta; })[0] }) !== "error") falla("arbusto no valida el error");
                if (!!d.nubeLarga !== !!s.nubeLarga) falla("arbusto d" + (i + 1) + ": nube larga equivocada");
            } else if (r.id === "casitas") {
                s.juguetes.forEach(function (id, k) { if (R.validar(s, { id: id, casa: k }) !== "acierto") falla("casitas no valida el acierto"); });
                if (R.validar(s, { id: s.juguetes[0], casa: 1 }) !== "error") falla("casitas no valida el error");
            } else {
                s.secuencia.forEach(function (id, k) { if (R.validar(s, { id: id, paso: k }) !== "acierto") falla("danza no valida el acierto"); });
                if (R.validar(s, { id: s.secuencia[1], paso: 0 }) !== "error") falla("danza no valida el error");
                if (!!d.pausaLarga !== !!s.pausaLarga) falla("danza d" + (i + 1) + ": pausa equivocada");
            }
            usados = usados.concat(prin);
            previo = s;
        });
    });
}

// ningún desafío es fijo: en 200 sorteos cada desafío sale con muchos conjuntos distintos
cfg.retos.forEach(function (r) {
    r.desafios.forEach(function (d, i) {
        var vistos = {};
        for (var k = 0; k < 200; k++) vistos[JSON.stringify(R.sortear(r.id, d, i, null))] = 1;
        if (Object.keys(vistos).length < 50) falla(r.id + " d" + (i + 1) + " casi no varía (" + Object.keys(vistos).length + " de 200)");
    });
});

// respaldos válidos por sí solos
cfg.retos.forEach(function (r) {
    r.desafios.forEach(function (d, i) {
        if (!d.respaldo) { falla("falta respaldo en " + r.id + " d" + (i + 1)); return; }
        var s = JSON.parse(JSON.stringify(d.respaldo)); s.actividad = r.id;
        R.revisar(r.id, s, i, null).forEach(function (f) { falla("respaldo " + r.id + " d" + (i + 1) + ": " + f); });
        if (R.principales(r.id, s).length !== d.n) falla("respaldo " + r.id + " d" + (i + 1) + ": cantidad");
    });
});

console.log("Partidas: " + PARTIDAS + " (" + PARTIDAS * 16 + " desafíos), respaldos usados: " + respaldos +
    ", objetos repetidos dentro de una actividad: " + repetidosEnActividad + ", fallos: " + fallos);
ejemplos.forEach(function (e) { console.log("  - " + e); });
process.exit(fallos ? 1 : 0);
