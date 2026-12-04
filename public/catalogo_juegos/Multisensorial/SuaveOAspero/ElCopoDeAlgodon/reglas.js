/**
 * ReglasCopo — decisiones de «¡El Copo de Algodón!» (Laboratorio de Análisis y Discriminación Táctil, 5-6 años)
 * (window.ReglasCopo). Puro: no toca el DOM ni Phaser, se puede probar en Node (module.exports).
 *
 *   Estados: presentacion → instruccion → exploracion → analisis ⇄ (correcta | incorrecta) → completado
 *   → finalizacion. Además: inicio y demo. puede(estado, accion): qué gesto se acepta en cada estado.
 *   Exploración: cada muestra junta «avance» comprimiendo, mojando y exprimiendo, frotando/deslizando o alumbrando.
 *   validar(objeto, modulo): solo vale la cualidad principal del objeto (`clase`); el copo de algodón es SUAVE
 *   (ESPONJOSO es incorrecta aunque se hunda al apretarlo).
 *   armarRonda(reto, objetos, usados, rnd): exactamente `cantidad` (4) muestras al azar del `banco` del reto, sin
 *   repetir dentro del reto; `reto.primero` (el copo en el reto 1) va siempre de primero.
 */
(function (global) {
    "use strict";

    var CUALIDADES = ["suave", "aspero", "liso", "rugoso", "esponjoso"];
    var ESTADOS = ["inicio", "presentacion", "instruccion", "demo", "exploracion", "analisis", "correcta", "incorrecta", "completado", "finalizacion"];

    var GESTOS = { comprimir: 1, sumergir: 1, exprimir: 1, frotar: 1, deslizar: 1, alumbrar: 1 };
    function con(extra) { var o = {}; Object.keys(GESTOS).forEach(function (k) { o[k] = 1; }); Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; }); return o; }

    /** «elegir» = tocar un módulo con la muestra analizada; «avisar» = tocar un módulo antes de explorar. */
    var PERMISOS = {
        demo: con(),
        exploracion: con({ avisar: 1 }),
        analisis: con({ elegir: 1 })
    };

    function esEstado(e) { return ESTADOS.indexOf(e) >= 0; }
    function puede(estado, accion) { return !!(PERMISOS[estado] && PERMISOS[estado][accion]); }
    function esCualidad(c) { return CUALIDADES.indexOf(c) >= 0; }

    // ------------------------------------------------------------------ exploración

    function nuevaExploracion(meta) { return { hecho: 0, meta: Math.max(1, Number(meta) || 1), completo: false, toques: 0 }; }

    /** Suma `cuanto`. Devuelve {primera, completo (recién), avance}. */
    function explorar(ex, cuanto) {
        if (!ex) return { primera: false, completo: false, avance: 1 };
        var primera = ex.toques === 0;
        ex.toques++;
        var antes = ex.completo;
        ex.hecho = Math.min(ex.meta, ex.hecho + Math.max(0, Number(cuanto) || 0));
        if (ex.hecho >= ex.meta) ex.completo = true;
        return { primera: primera, completo: ex.completo && !antes, avance: avance(ex) };
    }
    function avance(ex) { return ex ? Math.min(1, ex.hecho / ex.meta) : 1; }

    // ------------------------------------------------------------------ física de cada cualidad (lo que ve el niño)

    /**
     * hundir: cuánto se aplasta al apretar (0..1); rebote: qué tan rápido vuelve; absorbe: agua que guarda (0..1);
     * suelta: parte del agua que devuelve al exprimir; mu: freno (sonido); desliza: hasta qué parte de la pista llega el disco (más de 1 = choca con el tope);
     * relieve: qué tanto relieve revela la linterna (0 = espejo, 1 = muy marcado).
     */
    var FISICA = {
        suave:     { hundir: 0.42, rebote: 3.2, absorbe: 0.55, suelta: 0.45, mu: 2.6, desliza: 0.55, relieve: 0.25 },
        esponjoso: { hundir: 0.62, rebote: 1.6, absorbe: 1.0, suelta: 0.9, mu: 2.2, desliza: 0.42, relieve: 0.45 },
        liso:      { hundir: 0.04, rebote: 14, absorbe: 0.0, suelta: 0.0, mu: 0.45, desliza: 1.15, relieve: 0.0 },
        rugoso:    { hundir: 0.06, rebote: 12, absorbe: 0.12, suelta: 0.05, mu: 4.2, desliza: 0.28, relieve: 1.0 },
        aspero:    { hundir: 0.05, rebote: 12, absorbe: 0.08, suelta: 0.04, mu: 7.5, desliza: 0.14, relieve: 0.8 }
    };
    function fisica(clase) { return FISICA[clase] || FISICA.liso; }

    // ------------------------------------------------------------------ validación

    function validar(objeto, modulo) {
        if (!objeto || !esCualidad(modulo)) return false;
        return objeto.clase === modulo;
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
     * Exactamente `reto.cantidad` (4) muestras al azar del banco del reto, sin duplicados.
     * Se prefieren cualidades distintas y objetos que no salieron en retos anteriores (`usados`); si el banco no
     * alcanza, se permiten objetos ya usados (pero nunca repetidos dentro del mismo reto).
     */
    function armarRonda(reto, objetos, usados, rnd) {
        rnd = rnd || Math.random;
        var total = Math.max(1, Number(reto.cantidad) || 4);
        var banco = (reto.banco && reto.banco.length ? reto.banco : Object.keys(objetos)).filter(function (id) {
            var o = objetos[id];
            return o && !o.soloDemo && esCualidad(o.clase) && id !== reto.primero;
        });
        var ronda = [], clases = {};
        if (reto.primero && objetos[reto.primero]) { ronda.push(reto.primero); clases[objetos[reto.primero].clase] = 1; }
        var nuevos = barajar(banco.filter(function (id) { return !(usados && usados[id]); }), rnd);
        var viejos = barajar(banco.filter(function (id) { return usados && usados[id]; }), rnd);
        var orden = nuevos.concat(viejos);
        // 1.ª pasada: una muestra por cualidad todavía no presente
        orden.forEach(function (id) {
            if (ronda.length >= total || ronda.indexOf(id) >= 0) return;
            var c = objetos[id].clase;
            if (!clases[c]) { clases[c] = 1; ronda.push(id); }
        });
        // 2.ª pasada: completar hasta `total` sin repetir objetos
        orden.forEach(function (id) { if (ronda.length < total && ronda.indexOf(id) < 0) ronda.push(id); });
        // el primero queda fijo; las demás se barajan para que el orden de cualidades no sea predecible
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
        if (reto && n < (Number(reto.cantidad) || 4)) avisos.push("el banco no alcanza para " + reto.cantidad + " muestras");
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
        avance: avance,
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
    global.ReglasCopo = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
