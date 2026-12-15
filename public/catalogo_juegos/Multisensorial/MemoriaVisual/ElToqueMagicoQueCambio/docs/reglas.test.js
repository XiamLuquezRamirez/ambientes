/**
 * Prueba del sorteo y la decisión de «El Toque Mágico 3D — ¿Qué Cambió?».
 *   node docs/reglas.test.js
 * Sortea miles de partidas y comprueba las reglas de estructura.md § 8.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const R = require("../reglas.js");

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
let fallos = 0, pruebas = 0;
function ok(c, msg) { pruebas++; if (!c) { fallos++; if (fallos < 40) console.log("FALLO:", msg); } }

const PARTIDAS = 4000;
const variedad = {};   // nivel:item -> Set de claves
const respaldos = {};

for (let p = 0; p < PARTIDAS; p++) {
    cfg.retos.forEach(function (reto) {
        const mem = R.nuevaMemoria();
        let prev = null;
        const vistos = {};
        reto.desafios.forEach(function (d, i) {
            const it = R.sortearItem(cfg, reto, i, mem);
            const k = reto.id + ":" + i;
            (variedad[k] = variedad[k] || new Set()).add(R._clave(it.objetos) + "#" + it.cambia + "#" + JSON.stringify(it.cambio));
            if (it.respaldo) respaldos[k] = (respaldos[k] || 0) + 1;
            ok(it.objetos.length === d.cantidad, k + " cantidad " + it.objetos.length);
            ok(it.cambia >= 0 && it.cambia < it.objetos.length, k + " cambia fuera de rango");
            ok(R.evaluar(it, it.cambia) === "acierto", k + " evaluar acierto");
            for (let j = 0; j < it.objetos.length; j++) if (j !== it.cambia) ok(R.evaluar(it, j) === "error", k + " evaluar error");
            // objetos distintos dentro del ítem
            if (reto.id === "animales" || reto.id === "formas") {
                const ids = it.objetos.map(function (o) { return o.id; });
                ok(new Set(ids).size === ids.length, k + " objetos repetidos " + ids);
            }
            if (reto.id !== "animales") {
                const cols = it.objetos.map(function (o) { return o.color; });
                ok(new Set(cols).size === cols.length, k + " colores repetidos " + cols);
            }
            // el color nuevo no está en escena y no es cercano al de antes
            if (it.cambio.despues) {
                const enEscena = it.objetos.map(function (o) { return it.cambio.tipo === "collar" ? o.collar : o.color; });
                ok(enEscena.indexOf(it.cambio.despues) < 0, k + " color nuevo ya en escena");
                ok(!R.cercanos(cfg, it.cambio.antes, it.cambio.despues), k + " colores cercanos");
                ok(it.cambio.antes !== it.cambio.despues, k + " cambio nulo");
                ok(enEscena[it.cambia] === it.cambio.antes, k + " antes no coincide");
            }
            if (reto.id === "animales") {
                ok(d.cambios.indexOf(it.cambio.tipo) >= 0, k + " tipo de cambio no permitido");
                if (it.cambio.tipo === "manchas") ok(it.objetos[it.cambia].id !== "tortuga", k + " manchas en tortuga");
            }
            if (reto.id === "formas") ok(it.cambio.tipo === d.cambio, k + " tipo de cambio de forma");
            // no repetir objetos del nivel mientras queden libres (animales y formas)
            if (reto.id === "animales" || reto.id === "formas") {
                const libres = reto.pool.filter(function (x) { return !vistos[x]; }).length;
                const repetidos = it.objetos.filter(function (o) { return vistos[o.id]; }).length;
                ok(repetidos <= Math.max(0, it.objetos.length - libres), k + " repite con libres " + libres);
                it.objetos.forEach(function (o) { vistos[o.id] = true; });
            }
            // no repite conjunto ni puesto de la respuesta del anterior
            if (prev && !it.respaldo) {
                ok(R._clave(prev.objetos) !== R._clave(it.objetos), k + " repite conjunto");
                if (prev.objetos.length === it.objetos.length) ok(prev.cambia !== it.cambia, k + " repite puesto de la respuesta");
                ok(prev.disposicion !== it.disposicion, k + " repite disposición");
            }
            // textos sin plantillas sin rellenar
            ["presenta", "pregunta", "acierto"].forEach(function (v) { ok(!/\{\w+\}/.test(R.frase(cfg, reto, v, it).texto), k + " plantilla " + v); });
            for (let j = 0; j < it.objetos.length; j++) ok(!/\{\w+\}/.test(R.frase(cfg, reto, "error", it, j).texto), k + " plantilla error");
            prev = it;
        });
    });
}

// cada ítem varía mucho entre partidas
Object.keys(variedad).forEach(function (k) {
    ok(variedad[k].size >= 30, k + " poca variedad: " + variedad[k].size);
});
Object.keys(respaldos).forEach(function (k) { ok(respaldos[k] < PARTIDAS * 0.01, k + " usa mucho el respaldo: " + respaldos[k]); });

// demos con objetos de práctica que no salen en la partida
cfg.retos.forEach(function (reto) {
    const d = R.itemDemo(cfg, reto);
    ok(d.cambia >= 0 && d.cambia < d.objetos.length, reto.id + " demo cambia");
    if (reto.paleta && reto.id !== "animales" && reto.id !== "formas") d.objetos.forEach(function (o) { ok(reto.paleta.indexOf(o.color) < 0, reto.id + " demo usa color de la partida " + o.color); });
    if (reto.pool) d.objetos.forEach(function (o) { ok(reto.pool.indexOf(o.id) < 0, reto.id + " demo usa objeto de la partida " + o.id); });
});

// ejemplos de textos
const g = cfg.retos[0];
const ej = R.sortearItem(cfg, g, 0, R.nuevaMemoria(), function () { return 0.3; });
console.log(R.frase(cfg, g, "presenta", ej).texto, "|", R.frase(cfg, g, "acierto", ej).texto, "|", R.frase(cfg, g, "error", ej, (ej.cambia + 1) % 3).texto);
const a = cfg.retos[2];
[0, 1, 2, 3].forEach(function (i) { const it = R.sortearItem(cfg, a, i, R.nuevaMemoria()); console.log(R.frase(cfg, a, "acierto", it).texto); });
const f = cfg.retos[3];
[0, 1, 2, 3].forEach(function (i) { const it = R.sortearItem(cfg, f, i, R.nuevaMemoria()); console.log(R.frase(cfg, f, "acierto", it).texto); });

console.log("Variedad por ítem:", Object.keys(variedad).map(function (k) { return k + "=" + variedad[k].size; }).join(" "));
console.log(pruebas + " comprobaciones, " + fallos + " fallos");
process.exit(fallos ? 1 : 0);
