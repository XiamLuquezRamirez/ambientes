/**
 * ReglasCorteza — decisiones de «¡La Corteza de Árbol!» (Suave o áspero, 5-6 años) (window.ReglasCorteza).
 * Puro: no toca el DOM ni Phaser, se puede probar en Node (module.exports).
 *
 *   Estados: presentacion → instruccion → exploracion → analisis ⇄ (correcta | incorrecta) → completado
 *   → finalizacion. Además: inicio y demo. puede(estado, accion): qué gesto se acepta en cada estado.
 *   En «analisis» se puede elegir SUAVE o ÁSPERO y también seguir explorando (tras un error no se pierde nada).
 *   Trazo de relieve: cada grieta es una lista de puntos; el dedo enciende los puntos que pasa cerca (con
 *   tolerancia), nunca exige una línea perfecta. avanceTrazo() dice cuánto se recorrió.
 *   validar(objeto, opcion): solo vale la cualidad del objeto (`clase`): la corteza es ÁSPERA.
 *   armarRonda(reto, objetos, usados, rnd): `cantidad` muestras del `banco` sin repetir, con al menos una de cada
 *   cualidad cuando hay más de una; `reto.primero` (la corteza en el reto 1) va siempre de primero.
 */
(function (global) {
    "use strict";

    var CUALIDADES = ["suave", "aspero"];
    var ESTADOS = ["inicio", "presentacion", "instruccion", "demo", "exploracion", "analisis", "correcta", "incorrecta", "completado", "finalizacion"];

    var GESTOS = { trazar: 1, calcar: 1, guiar: 1, estampar: 1 };
    function con(extra) { var o = {}; Object.keys(GESTOS).forEach(function (k) { o[k] = 1; }); Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; }); return o; }

    /** «elegir» = tocar SUAVE o ÁSPERO cuando ya se exploró; «avisar» = tocar un módulo antes de explorar. */
    var PERMISOS = {
        demo: con({ elegir: 1 }),
        exploracion: con({ avisar: 1 }),
        analisis: con({ elegir: 1 })
    };

    function esEstado(e) { return ESTADOS.indexOf(e) >= 0; }
    function puede(estado, accion) { return !!(PERMISOS[estado] && PERMISOS[estado][accion]); }
    function esCualidad(c) { return CUALIDADES.indexOf(c) >= 0; }

    // ------------------------------------------------------------------ exploración genérica

    function nuevaExploracion(meta) { return { hecho: 0, meta: Math.max(0.0001, Number(meta) || 1), completo: false, toques: 0 }; }

    /** Suma `cuanto`. Devuelve {primera, completo (recién), avance}. */
    function explorar(ex, cuanto) {
        if (!ex) return { primera: false, completo: false, avance: 1 };
        var primera = ex.toques === 0;
        ex.toques++;
        var antes = ex.completo;
        ex.hecho = Math.min(ex.meta, ex.hecho + Math.max(0, Number(cuanto) || 0));
        if (ex.hecho >= ex.meta - 1e-9) ex.completo = true;
        return { primera: primera, completo: ex.completo && !antes, avance: avance(ex) };
    }
    /** Fija el avance absoluto (trazo, hormiga): nunca retrocede. */
    function fijar(ex, valor) {
        if (!ex) return { primera: false, completo: false, avance: 1 };
        var d = Math.max(0, (Number(valor) || 0) - ex.hecho);
        return explorar(ex, d);
    }
    function avance(ex) { return ex ? Math.min(1, ex.hecho / ex.meta) : 1; }

    // ------------------------------------------------------------------ trazo de relieve (grietas y canales)

    /**
     * Re-muestrea cada grieta (lista de {x, y}) cada `paso` píxeles: así todas valen lo mismo por largo.
     * Devuelve [{pts: [{x, y, on}], hechos, total, completa}].
     */
    function prepararGrietas(lineas, paso) {
        paso = paso || 12;
        return (lineas || []).map(function (l) {
            var pts = [];
            for (var i = 0; i < l.length - 1; i++) {
                var a = l[i], b = l[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.round(d / paso));
                for (var k = 0; k < n; k++) pts.push({ x: a.x + dx * k / n, y: a.y + dy * k / n, on: false });
            }
            if (l.length) pts.push({ x: l[l.length - 1].x, y: l[l.length - 1].y, on: false });
            return { pts: pts, hechos: 0, total: pts.length, completa: false };
        });
    }

    /**
     * El dedo pasa de (x0, y0) a (x1, y1): se encienden los puntos de grieta a menos de `tol`.
     * Devuelve {nuevos, cerca (distancia mínima a una grieta), completadas: [índices]}.
     */
    function trazar(grietas, x0, y0, x1, y1, tol, umbralGrieta) {
        tol = tol || 34;
        umbralGrieta = umbralGrieta || 0.85;
        var res = { nuevos: 0, cerca: Infinity, completadas: [] };
        var dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
        (grietas || []).forEach(function (g, gi) {
            g.pts.forEach(function (p) {
                var t = L2 > 0 ? Math.max(0, Math.min(1, ((p.x - x0) * dx + (p.y - y0) * dy) / L2)) : 0;
                var qx = x0 + dx * t - p.x, qy = y0 + dy * t - p.y, d = Math.sqrt(qx * qx + qy * qy);
                if (d < res.cerca) res.cerca = d;
                if (!p.on && d <= tol) { p.on = true; g.hechos++; res.nuevos++; }
            });
            // si casi toda la grieta está encendida, se completa sola (los huequitos no frustran)
            if (!g.completa && g.total && g.hechos / g.total >= umbralGrieta) {
                g.completa = true;
                g.pts.forEach(function (p) { if (!p.on) { p.on = true; g.hechos++; } });
                res.completadas.push(gi);
            }
        });
        return res;
    }

    function avanceTrazo(grietas) {
        var h = 0, t = 0;
        (grietas || []).forEach(function (g) { h += g.hechos; t += g.total; });
        return t ? h / t : 0;
    }
    function grietasCompletas(grietas) { return (grietas || []).filter(function (g) { return g.completa; }).length; }

    // ------------------------------------------------------------------ cómo responde cada cualidad (lo que ve el niño)

    /**
     * calco: qué tan marcado sale el relieve al frotar el crayón (0 = mancha lisa); hormiga: velocidad máxima de la
     * hormiga (px/s), tropiezos por segundo y hundimiento; huella: qué tan hondo y con cuántos granitos queda la huella.
     */
    var FISICA = {
        suave: { relieve: 0.15, velHormiga: 330, tropiezos: 0, hunde: 0.12, granos: 0, sonido: "fluff" },
        aspero: { relieve: 1.0, velHormiga: 150, tropiezos: 5, hunde: 0, granos: 1, sonido: "crocRasch" }
    };
    function fisica(clase) { return FISICA[clase] || FISICA.suave; }

    // ------------------------------------------------------------------ validación

    function validar(objeto, opcion) {
        if (!objeto || !esCualidad(opcion)) return false;
        return objeto.clase === opcion;
    }

    // ------------------------------------------------------------------ rondas

    function barajar(lista, rnd) {
        var a = lista.slice();
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(rnd() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    /**
     * Exactamente `reto.cantidad` muestras al azar del banco del reto, sin duplicados, con una de cada cualidad
     * primero; se prefieren objetos que no salieron en retos anteriores (`usados`).
     */
    function armarRonda(reto, objetos, usados, rnd) {
        rnd = rnd || Math.random;
        var total = Math.max(1, Number(reto.cantidad) || 3);
        var banco = (reto.banco || []).filter(function (id) {
            var o = objetos[id];
            return o && !o.soloDemo && esCualidad(o.clase) && id !== reto.primero;
        });
        var ronda = [], clases = {};
        if (reto.primero && objetos[reto.primero]) { ronda.push(reto.primero); clases[objetos[reto.primero].clase] = 1; }
        var nuevos = barajar(banco.filter(function (id) { return !(usados && usados[id]); }), rnd);
        var viejos = barajar(banco.filter(function (id) { return usados && usados[id]; }), rnd);
        var orden = nuevos.concat(viejos);
        orden.forEach(function (id) {
            if (ronda.length >= total || ronda.indexOf(id) >= 0) return;
            var c = objetos[id].clase;
            if (!clases[c]) { clases[c] = 1; ronda.push(id); }
        });
        orden.forEach(function (id) { if (ronda.length < total && ronda.indexOf(id) < 0) ronda.push(id); });
        var cabeza = reto.primero && ronda[0] === reto.primero ? [ronda.shift()] : [];
        return cabeza.concat(barajar(ronda, rnd));
    }

    function sinDuplicados(lista) { return lista.every(function (id, i) { return lista.indexOf(id) === i; }); }

    // ------------------------------------------------------------------ progreso

    function nuevoProgreso(total) { return { n: 0, total: Math.max(0, total || 0), hechos: {} }; }
    function registrar(prog, uid) {
        if (!prog || !uid || prog.hechos[uid]) return false;
        prog.hechos[uid] = true;
        prog.n = Math.min(prog.total || Infinity, prog.n + 1);
        return true;
    }
    function completo(prog) { return !!prog && prog.total > 0 && prog.n >= prog.total; }

    function revisarReto(reto, objetos) {
        var avisos = [];
        if (!reto || !reto.mecanica) avisos.push("sin mecanica");
        if (reto && reto.primero && !objetos[reto.primero]) avisos.push("primero desconocido: " + reto.primero);
        ((reto && reto.banco) || []).forEach(function (id) { if (!objetos[id]) avisos.push("objeto desconocido en el banco: " + id); });
        var n = ((reto && reto.banco) || []).length + (reto && reto.primero ? 1 : 0);
        if (reto && n < (Number(reto.cantidad) || 3)) avisos.push("el banco no alcanza para " + reto.cantidad + " muestras");
        return avisos;
    }

    var api = {
        CUALIDADES: CUALIDADES,
        ESTADOS: ESTADOS,
        esEstado: esEstado,
        puede: puede,
        esCualidad: esCualidad,
        nuevaExploracion: nuevaExploracion,
        explorar: explorar,
        fijar: fijar,
        avance: avance,
        prepararGrietas: prepararGrietas,
        trazar: trazar,
        avanceTrazo: avanceTrazo,
        grietasCompletas: grietasCompletas,
        fisica: fisica,
        validar: validar,
        barajar: barajar,
        armarRonda: armarRonda,
        sinDuplicados: sinDuplicados,
        nuevoProgreso: nuevoProgreso,
        registrar: registrar,
        completo: completo,
        revisarReto: revisarReto
    };
    global.ReglasCorteza = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
