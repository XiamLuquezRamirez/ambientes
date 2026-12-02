/**
 * ReglasAnalisis — decisiones del «Laboratorio de Análisis y Discriminación Táctil» (window.ReglasAnalisis).
 * Puro: no toca el DOM ni Phaser, se puede probar en Node (module.exports).
 *
 *   Estados del reto: presentacion → instruccion → exploracion → analisis ⇄ seleccion → correcta | incorrecta
 *   → (siguiente muestra) … → finalizacion. Además: inicio, demo.
 *   puede(estado, accion): qué gesto se acepta en cada estado (no se elige antes de explorar, no hay dos selecciones).
 *   Exploración: cada muestra junta «avance» frotando, rodando, prensando o limpiando el vidrio hasta la meta.
 *   validar(objeto, etiqueta): solo es correcta la cualidad principal del objeto (`clase`); el oso solo es SUAVE.
 *   armarRonda / armarPedidos: 4 muestras por nivel, de cualidades distintas, sin repetir objetos entre niveles.
 *   registrar(prog, uid): cada muestra cuenta UNA sola vez.
 */
(function (global) {
    "use strict";

    var CUALIDADES = ["suave", "aspero", "liso", "rugoso", "esponjoso"];

    var ESTADOS = ["inicio", "presentacion", "instruccion", "demo", "exploracion", "analisis", "seleccion", "correcta", "incorrecta", "finalizacion"];

    /** Qué acepta cada estado. «elegir» es tocar/soltar en un módulo; «avisar» es tocar un módulo antes de tiempo. */
    var PERMISOS = {
        demo: { frotar: 1, lupa: 1, rodar: 1, prensar: 1, arrastrar: 1, limpiar: 1 },
        exploracion: { frotar: 1, lupa: 1, rodar: 1, prensar: 1, limpiar: 1, avisar: 1, arrastrar: 1 },
        analisis: { frotar: 1, lupa: 1, rodar: 1, prensar: 1, limpiar: 1, elegir: 1, arrastrar: 1 },
        incorrecta: { frotar: 1, lupa: 1, rodar: 1, prensar: 1, limpiar: 1 }
    };

    function esEstado(e) { return ESTADOS.indexOf(e) >= 0; }
    function puede(estado, accion) { return !!(PERMISOS[estado] && PERMISOS[estado][accion]); }
    function esCualidad(c) { return CUALIDADES.indexOf(c) >= 0; }

    // ------------------------------------------------------------------ exploración

    function nuevaExploracion(meta) { return { hecho: 0, meta: Math.max(1, Number(meta) || 1), completo: false, toques: 0 }; }

    /** Suma `cuanto` a la exploración. Devuelve {primera, completo (recién), avance}. */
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

    // ------------------------------------------------------------------ validación

    /** ¿La etiqueta elegida es la cualidad principal del objeto? (comparación por identificador, no por nombre). */
    function validar(objeto, etiqueta) {
        if (!objeto || !esCualidad(etiqueta)) return false;
        return objeto.clase === etiqueta;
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

    function porClase(objetos, usados, salvo) {
        var m = {};
        Object.keys(objetos).forEach(function (id) {
            var o = objetos[id];
            if (!o || o.soloDemo || o.dibujo === "oso" || id === salvo || (usados && usados[id])) return;
            (m[o.clase] = m[o.clase] || []).push(id);
        });
        return m;
    }

    /**
     * Las muestras de un nivel: `reto.primero` (el oso en el nivel 1) y luego objetos de cualidades distintas.
     * `usados` (id → true) evita repetir objetos entre niveles; si se acaban, se permiten repetidos.
     */
    function armarRonda(reto, objetos, usados, rnd) {
        rnd = rnd || Math.random;
        var total = Math.max(1, Number(reto.cantidad) || 4);
        var ronda = [];
        var clasesUsadas = {};
        if (reto.primero && objetos[reto.primero]) {
            ronda.push(reto.primero);
            clasesUsadas[objetos[reto.primero].clase] = true;
        }
        var libres = porClase(objetos, usados, reto.primero);
        var todos = porClase(objetos, null, reto.primero);
        var clases = barajar(CUALIDADES.filter(function (c) { return !clasesUsadas[c]; }), rnd).concat(barajar(CUALIDADES, rnd));
        for (var i = 0; i < clases.length && ronda.length < total; i++) {
            var c = clases[i];
            var lista = (libres[c] && libres[c].length ? libres[c] : todos[c] || []).filter(function (id) { return ronda.indexOf(id) < 0; });
            if (!lista.length) continue;
            ronda.push(lista[Math.floor(rnd() * lista.length)]);
        }
        return ronda;
    }

    /**
     * Nivel del detective: `n` pedidos; cada uno pide una cualidad distinta y trae 3 cápsulas
     * (la correcta y dos de otras cualidades), en orden al azar.
     */
    function armarPedidos(n, objetos, usados, rnd) {
        rnd = rnd || Math.random;
        var libres = porClase(objetos, usados);
        var todos = porClase(objetos, null);
        var elegir = function (c, salvo) {
            var lista = ((libres[c] && libres[c].length) ? libres[c] : todos[c] || []).filter(function (id) { return salvo.indexOf(id) < 0; });
            if (!lista.length) lista = (todos[c] || []).filter(function (id) { return salvo.indexOf(id) < 0; });
            return lista.length ? lista[Math.floor(rnd() * lista.length)] : null;
        };
        var metas = barajar(CUALIDADES, rnd).slice(0, n);
        var pedidos = [];
        var vistos = [];
        metas.forEach(function (meta) {
            var obj = elegir(meta, vistos);
            if (!obj) return;
            vistos.push(obj);
            var otras = barajar(CUALIDADES.filter(function (c) { return c !== meta; }), rnd).slice(0, 2);
            var capsulas = [obj];
            otras.forEach(function (c) { var d = elegir(c, capsulas); if (d) capsulas.push(d); });
            pedidos.push({ meta: meta, objeto: obj, capsulas: barajar(capsulas, rnd) });
        });
        return pedidos;
    }

    // ------------------------------------------------------------------ progreso

    function nuevoProgreso(total) { return { n: 0, total: Math.max(0, total || 0), hechos: {} }; }
    /** Registra una muestra clasificada; devuelve true solo la primera vez. */
    function registrar(prog, uid) {
        if (!prog || !uid || prog.hechos[uid]) return false;
        prog.hechos[uid] = true;
        prog.n = Math.min(prog.total || Infinity, prog.n + 1);
        return true;
    }
    function completo(prog) { return !!prog && prog.total > 0 && prog.n >= prog.total; }

    /** Revisa los datos de un nivel (avisos para la consola, no detiene el juego). */
    function revisarReto(reto, objetos) {
        var avisos = [];
        if (!reto || !reto.mecanica) avisos.push("sin mecanica");
        if (reto && reto.primero && !objetos[reto.primero]) avisos.push("primero desconocido: " + reto.primero);
        Object.keys(objetos || {}).forEach(function (id) {
            if (!esCualidad(objetos[id].clase)) avisos.push("cualidad desconocida en " + id);
        });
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
        validar: validar,
        barajar: barajar,
        armarRonda: armarRonda,
        armarPedidos: armarPedidos,
        nuevoProgreso: nuevoProgreso,
        registrar: registrar,
        completo: completo,
        revisarReto: revisarReto
    };
    global.ReglasAnalisis = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
