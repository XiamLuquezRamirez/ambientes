/**
 * Prueba del sorteo y de las decisiones de ReglasRugoso (sin navegador):
 *   node public/catalogo_juegos/Multisensorial/ClasificaPorTextura/PruebaDeBachesEnElModuloRugoso/docs/reglas.test.js
 * Arma las fichas igual que la escena (inventario común + config.json) y sortea 1000 veces cada actividad.
 */
"use strict";
var path = require("path");
var assert = require("assert");
global.window = global;
require(path.join(__dirname, "../../../SuaveOAspero/comun/inventario-texturas.js"));
var R = require(path.join(__dirname, "../reglas.js"));
var cfg = require(path.join(__dirname, "../config.json"));

var fichas = window.InventarioTexturas.combinar(cfg, {});
Object.keys(cfg.superficies).forEach(function (id) { fichas[id] = cfg.superficies[id]; });
Object.keys(cfg.piezas).forEach(function (id) { fichas[id] = cfg.piezas[id]; });
var todas = Object.keys(fichas);
cfg.retos.forEach(function (r) { r.banco.forEach(function (id) { assert.ok(fichas[id] && R.claseDe(fichas, id), r.id + ": «" + id + "» sin ficha"); }); });

var fallos = 0;
cfg.retos.forEach(function (reto) {
    var firmas = {}, previos = [], anterior = null, iguales = 0;
    assert.deepStrictEqual(R.validarSorteo(reto.respaldo, reto, fichas).filter(function (a) { return a.indexOf("mezcla") < 0; }), [], reto.id + ": respaldo inválido");
    for (var i = 0; i < 1000; i++) {
        var s = R.sortear(reto, fichas, Math.random, { previos: previos, firmaAnterior: anterior });
        var av = R.validarSorteo(s.ids, reto, fichas);
        if (s.respaldo || av.length) { fallos++; console.error(reto.id, s, av); }
        if (s.firma === anterior) iguales++;
        firmas[s.firma] = true;
        anterior = s.firma;
        // una partida completa: todo lo correcto se acepta y lo incorrecto se rechaza sin borrar progreso
        var e = R.nuevoEstado(reto, s.ids, fichas), mod = reto.mecanica === "modulo";
        var n = { liso: 0, rugoso: 0 };
        s.ids.forEach(function (id) { n[R.claseDe(fichas, id)]++; });
        assert.ok(n.liso >= 1 && n.rugoso >= 1, reto.id + ": falta una clase");
        if (reto.mecanica === "taller") assert.ok(n.liso === 2 && n.rugoso === 2, "taller: no es 2+2");
        if (reto.mecanica === "montana" && s.ids.length > 1) assert.strictEqual(R.evaluar(e, s.ids[1], R.claseDe(fichas, s.ids[1])).tipo, "fuera");
        s.ids.forEach(function (id) {
            var c = R.claseDe(fichas, id), otra = c === "liso" ? "rugoso" : "liso";
            if (!mod || c === "liso") { if (!reto.maxSeguidos || id === R.pendientes(e)[0]) assert.strictEqual(R.evaluar(e, id, mod ? "rugoso" : otra).tipo, "rechazo"); }
            if (!mod || c === "rugoso") assert.strictEqual(R.evaluar(e, id, c).tipo, "acierto");
        });
        assert.ok(R.completo(e), reto.id + ": no se puede completar " + s.ids);
    }
    console.log(reto.id + ": 1000 sorteos válidos, " + Object.keys(firmas).length + " combinaciones distintas, " + iguales + " repeticiones seguidas");
});
if (fallos) { console.error(fallos + " sorteos fallidos"); process.exit(1); }
console.log("ok");
