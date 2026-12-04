/**
 * ReglasRugoso — decisiones de «¡Prueba de Baches en el Módulo Rugoso!» (window.ReglasRugoso).
 * Copia de ReglasLiso (Módulo Liso) con la meta al revés: en el módulo cuentan los rugosos.
 *
 * Puro: no toca el DOM ni Phaser (se prueba con Node: docs/reglas.test.js). La respuesta vive en la `clase` de cada
 * ficha (liso | rugoso), nunca en el nombre del dibujo.
 *
 *   sortear(reto, fichas, rng, op)  → { ids: [4 ids], mezcla: [lisos, rugosos], firma, respaldo }
 *        op.previos: ids que salieron en la actividad anterior (se evitan si el banco alcanza).
 *        op.firmaAnterior: firma de la última partida de esta actividad (si sale igual, se vuelve a sortear).
 *   validarSorteo(ids, reto, fichas) → lista de avisos (vacía = válido).
 *   nuevoEstado(reto, ids, fichas)   → estado de la actividad.
 *   evaluar(estado, id, destino)     → { tipo: "acierto" | "rechazo" | "repetido" | "ajeno", n, total, completo }
 *        destino = la clase que el niño le asigna ("rugoso" en el módulo; "liso"/"rugoso" en insignia, señal o palanca).
 *        En la montaña los tramos van en orden: tocar uno que no es el siguiente devuelve "fuera" (no cuenta como error).
 *   progreso(estado) → { n, total, faltan }     pendientes(estado) → ids que faltan.
 */
(function (global) {
    "use strict";

    var CLASES = ["liso", "rugoso"];

    function lista(v) { return Array.isArray(v) ? v.slice() : []; }
    function claseDe(fichas, id) {
        var f = fichas && fichas[id];
        if (!f) return null;
        var c = f.clase || f.cualidad;
        if (c === "aspero") c = "rugoso";
        return CLASES.indexOf(c) >= 0 ? c : null;
    }
    function barajar(a, rng) {
        a = a.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    function firma(ids) { return ids.slice().sort().join("|"); }
    function seguidosMax(ids, fichas) {
        var max = 0, n = 0, prev = null;
        ids.forEach(function (id) { var c = claseDe(fichas, id); n = c === prev ? n + 1 : 1; prev = c; if (n > max) max = n; });
        return max;
    }

    /** Todas comparan las dos clases: al menos un rugoso (lo que el módulo recibe) y al menos un liso. */
    function validarSorteo(ids, reto, fichas) {
        var av = [], vistos = {}, n = { liso: 0, rugoso: 0 };
        reto = reto || {};
        if (!Array.isArray(ids) || ids.length !== 4) av.push("no hay exactamente 4 elementos");
        lista(ids).forEach(function (id) {
            if (vistos[id]) av.push("«" + id + "» repetido");
            vistos[id] = true;
            var c = claseDe(fichas, id);
            if (!c) av.push("«" + id + "» sin ficha o sin clase liso/rugoso"); else n[c]++;
        });
        if (n.liso < 1) av.push("no hay ningún liso");
        if (n.rugoso < 1) av.push("no hay ningún rugoso");
        var mezclas = lista(reto.mezclas);
        if (mezclas.length && !mezclas.some(function (m) { return m[0] === n.liso && m[1] === n.rugoso; })) av.push("la mezcla " + n.liso + "+" + n.rugoso + " no está permitida");
        if (reto.maxSeguidos && seguidosMax(lista(ids), fichas) > reto.maxSeguidos) av.push("más de " + reto.maxSeguidos + " seguidos de la misma clase");
        return av;
    }

    function intentar(reto, fichas, rng, evitar) {
        var banco = lista(reto.banco).filter(function (id, i, a) { return a.indexOf(id) === i && claseDe(fichas, id); });
        var mezclas = lista(reto.mezclas).length ? reto.mezclas : [[2, 2]];
        var m = mezclas[Math.floor(rng() * mezclas.length)];
        var porClase = function (c) {
            var todos = banco.filter(function (id) { return claseDe(fichas, id) === c; });
            var nuevos = todos.filter(function (id) { return !evitar[id]; });
            // primero los que no salieron en la actividad anterior; si no alcanzan, se completa con los demás
            return barajar(nuevos, rng).concat(barajar(todos.filter(function (id) { return evitar[id]; }), rng));
        };
        var lisos = porClase("liso"), rugosos = porClase("rugoso");
        if (lisos.length < m[0] || rugosos.length < m[1]) return null;
        var ids = barajar(lisos.slice(0, m[0]).concat(rugosos.slice(0, m[1])), rng);
        // el viaje no pone más de `maxSeguidos` tramos iguales seguidos: se rebaraja (pocas veces hace falta)
        for (var k = 0; reto.maxSeguidos && k < 30 && seguidosMax(ids, fichas) > reto.maxSeguidos; k++) ids = barajar(ids, rng);
        return { ids: ids, mezcla: m };
    }

    function sortear(reto, fichas, rng, op) {
        reto = reto || {};
        op = op || {};
        rng = rng || Math.random;
        var evitar = {};
        lista(op.previos).forEach(function (id) { evitar[id] = true; });
        var mejor = null;
        for (var i = 0; i < 6; i++) {
            var s = intentar(reto, fichas, rng, evitar);
            if (!s || validarSorteo(s.ids, reto, fichas).length) continue;
            mejor = s;
            if (!op.firmaAnterior || firma(s.ids) !== op.firmaAnterior) break;
        }
        if (!mejor) {
            var r = lista(reto.respaldo);
            return { ids: r, mezcla: null, firma: firma(r), respaldo: true, avisos: validarSorteo(r, reto, fichas) };
        }
        return { ids: mejor.ids, mezcla: mejor.mezcla, firma: firma(mejor.ids), respaldo: false, avisos: [] };
    }

    function nuevoEstado(reto, ids, fichas) {
        reto = reto || {};
        ids = lista(ids);
        var clases = {};
        ids.forEach(function (id) { clases[id] = claseDe(fichas, id); });
        // en el módulo solo cuentan los rugosos; en las demás, los 4 (en la montaña, en el orden del sendero)
        var meta = reto.mecanica === "modulo" ? ids.filter(function (id) { return clases[id] === "rugoso"; }) : ids.slice();
        return { mecanica: reto.mecanica, ids: ids, clases: clases, meta: meta, hechos: [], rechazos: 0, rechazosPor: {}, enOrden: reto.mecanica === "montana" };
    }

    function progreso(e) { var t = e.meta.length; return { n: e.hechos.length, total: t, faltan: Math.max(0, t - e.hechos.length) }; }
    function pendientes(e) { return e.meta.filter(function (id) { return e.hechos.indexOf(id) < 0; }); }
    function completo(e) { return progreso(e).faltan === 0; }

    function evaluar(e, id, destino) {
        var p;
        if (e.ids.indexOf(id) < 0) { p = progreso(e); return { tipo: "ajeno", n: p.n, total: p.total, completo: p.faltan === 0 }; }
        if (e.hechos.indexOf(id) >= 0) { p = progreso(e); return { tipo: "repetido", n: p.n, total: p.total, completo: p.faltan === 0 }; }
        if (e.enOrden && pendientes(e)[0] !== id) { p = progreso(e); return { tipo: "fuera", n: p.n, total: p.total, completo: false }; }
        if (e.clases[id] === destino && e.meta.indexOf(id) >= 0) {
            e.hechos.push(id);
            p = progreso(e);
            return { tipo: "acierto", clase: e.clases[id], n: p.n, total: p.total, completo: p.faltan === 0 };
        }
        e.rechazos++;
        e.rechazosPor[id] = (e.rechazosPor[id] || 0) + 1;
        p = progreso(e);
        return { tipo: "rechazo", clase: e.clases[id], n: p.n, total: p.total, completo: false, veces: e.rechazosPor[id], rechazos: e.rechazos };
    }

    var api = {
        sortear: sortear, validarSorteo: validarSorteo, nuevoEstado: nuevoEstado, evaluar: evaluar,
        progreso: progreso, pendientes: pendientes, completo: completo, claseDe: claseDe, firma: firma
    };
    global.ReglasRugoso = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
