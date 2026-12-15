/**
 * Prueba del sorteo y la decisión de «El Caminito de las Estrellas 3D».
 *   node docs/reglas.test.js
 * Sortea miles de partidas y comprueba las reglas de la ficha 26 (§ 6) y de estructura.md § 8.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const R = require("../reglas.js");

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "config.json"), "utf8"));
let fallos = 0, pruebas = 0;
function ok(c, msg) { pruebas++; if (!c) { fallos++; if (fallos < 40) console.log("FALLO:", msg); } }

const PARTIDAS = 5000;
const variedad = {};      // nivel:item -> Set de pares ordenados (en los primeros 500 sorteos)
const conjuntos = {};     // nivel:item -> Set de (opciones + lugares)
const respaldos = {};
let relajados = 0;

// respaldos válidos
cfg.retos.forEach(function (reto) {
    ok(reto.desafios.length === 4, reto.id + " tiene 4 desafíos");
    ok(reto.lugares.length >= reto.cantidad, reto.id + " lugares suficientes");
    reto.desafios.forEach(function (d, i) {
        const r = d.respaldo, k = reto.id + ":" + i + " respaldo";
        ok(r && r.secuencia.length === 2, k + " dos pasos");
        ok(r.opciones.length === reto.cantidad, k + " cantidad");
        ok(r.lugares.length === r.opciones.length && new Set(r.lugares).size === r.lugares.length, k + " lugares");
        r.secuencia.forEach(function (x) { ok(r.opciones.indexOf(x) >= 0, k + " paso fuera de opciones " + x); });
        r.opciones.forEach(function (x) { ok(reto.pool.indexOf(x) >= 0, k + " fuera del catálogo " + x); ok(!!cfg.juego.catalogo[x], k + " sin nombre " + x); });
    });
    reto.practica.forEach(function (x) { ok(reto.pool.indexOf(x) < 0, reto.id + " práctica en el catálogo " + x); ok(!!cfg.juego.catalogo[x], reto.id + " práctica sin nombre " + x); });
    const dm = R.itemDemo(cfg, reto);
    ok(dm.secuencia.length === 2 && dm.secuencia[0] !== dm.secuencia[1], reto.id + " demo dos pasos");
});

for (let p = 0; p < PARTIDAS; p++) {
    cfg.retos.forEach(function (reto) {
        const mem = R.nuevaMemoria();
        let prev = null, lecturas = 0;
        const pares = {}, usados = {};
        reto.desafios.forEach(function (d, i) {
            const it = R.sortearItem(cfg, reto, i, mem);
            const k = reto.id + ":" + i;
            const s = it.secuencia;
            if (it.respaldo) respaldos[k] = (respaldos[k] || 0) + 1;
            if (p < 500) {
                (variedad[k] = variedad[k] || new Set()).add(s.join(">"));
                (conjuntos[k] = conjuntos[k] || new Set()).add(it.opciones.join(",") + "#" + it.lugares.join(","));
            }
            // forma del ítem
            ok(s.length === 2, k + " secuencia de " + s.length + " pasos");
            ok(s[0] !== s[1], k + " pasos iguales");
            ok(it.opciones.length === reto.cantidad, k + " cantidad " + it.opciones.length);
            ok(new Set(it.opciones).size === it.opciones.length, k + " opciones repetidas");
            ok(new Set(it.lugares).size === it.lugares.length, k + " lugares repetidos");
            it.lugares.forEach(function (l) { ok(l >= 0 && l < reto.lugares.length, k + " lugar fuera de rango"); });
            s.forEach(function (x) { ok(it.opciones.indexOf(x) >= 0, k + " paso no está entre las opciones"); });
            it.opciones.forEach(function (x) { ok(reto.practica.indexOf(x) < 0, k + " objeto de práctica en la partida"); ok(reto.pool.indexOf(x) >= 0, k + " fuera del catálogo"); });
            // validación
            ok(R.validar(it, 0, s[0]) === "acierto", k + " validar paso 1");
            ok(R.validar(it, 1, s[1]) === "completo", k + " validar paso 2");
            ok(R.validar(it, 0, s[1]) === "error", k + " validar orden invertido");
            it.opciones.forEach(function (x) { if (x !== s[0]) ok(R.validar(it, 0, x) === "error", k + " validar error"); });
            // sin repeticiones dentro del nivel
            ok(!pares[s.join(">")], k + " par repetido " + s.join(">"));
            pares[s.join(">")] = true;
            if (prev) {
                ok(prev.secuencia[0] !== s[0], k + " mismo primer objeto que el anterior");
                ok(R.lugarDe(prev, prev.secuencia[0]) !== R.lugarDe(it, s[0]), k + " mismo lugar del paso 1");
            }
            const libres = reto.pool.filter(function (x) { return !usados[x]; }).length;
            const rep = s.filter(function (x) { return usados[x]; }).length;
            if (i < 3) ok(rep <= Math.max(0, 2 - libres), k + " repite objetos con " + libres + " libres");
            else if (rep > Math.max(0, 2 - libres)) relajados++;
            s.forEach(function (x) { usados[x] = true; });
            // orden de lectura
            if (R._xDe(reto, R.lugarDe(it, s[0])) < R._xDe(reto, R.lugarDe(it, s[1]))) lecturas++;
            // dificultad
            ok(it.nombrar === (i < (reto.nombrarHasta || 0)), k + " nombrar");
            if (i === 3) {
                const par = R.parecidosDe(reto, s[0]);
                ok(it.opciones.some(function (x) { return x !== s[1] && par.indexOf(x) >= 0; }), k + " sin distractor parecido");
            }
            // voces sin plantillas sueltas
            ["muestraNombrada", "paso1", "acierto", "error"].forEach(function (v) {
                const f = R.frase(cfg, reto, v, it);
                ok(f.texto && f.texto.indexOf("{") < 0, k + " voz " + v + " con plantilla: " + f.texto);
            });
            prev = it;
        });
        ok(lecturas <= 2, reto.id + " más de 2 ítems en orden de lectura");
        ok(lecturas >= 1, reto.id + " ningún ítem en orden de lectura");
    });
}

Object.keys(variedad).forEach(function (k) {
    ok(variedad[k].size >= 8, k + " poca variedad de pares: " + variedad[k].size);
    ok(conjuntos[k].size >= 40, k + " poca variedad de conjuntos: " + conjuntos[k].size);
});
const totalResp = Object.keys(respaldos).reduce(function (a, k) { return a + respaldos[k]; }, 0);
ok(totalResp < PARTIDAS * 16 * 0.001, "demasiados respaldos: " + totalResp);

console.log("Muestra:", JSON.stringify(R.sortearItem(cfg, cfg.retos[0], 0, R.nuevaMemoria())));
console.log("Voz:", R.frase(cfg, cfg.retos[0], "muestraNombrada", R.sortearItem(cfg, cfg.retos[0], 0, R.nuevaMemoria())).texto);
console.log("Variedad de pares por ítem:", Object.keys(variedad).map(function (k) { return k + "=" + variedad[k].size; }).join(" "));
console.log("Respaldos usados:", totalResp, "· ítems 4 que repiten por el parecido:", relajados);
console.log(pruebas + " comprobaciones en " + PARTIDAS + " partidas, " + fallos + " fallos");
process.exitCode = fallos ? 1 : 0;
