/**
 * ReglasCorteza — decisión de «Descifrando la Pista de la Corteza: El Radar del Bosque» (Multisensorial, Descubre el
 * objeto, 5-6 años). Puro: no toca el DOM, se prueba en Node (docs/reglas.test.js).
 *
 * Cada reto es un objeto escondido con tres pistas (textura, origen y uso, claves de `cfg.etiquetas`) y 5 opciones:
 * 1 correcta, 2 «casi» (relacionadas, fallan en alguna pista) y 2 «otro» (lejanas). No hay vidas ni castigo.
 *
 *   sortear(cfg, nivelIdx, rng, usados) → 4 retos { id, escondido, pistas, opciones, correcta, casi, otros, frasesCasi }
 *       Nivel 0: el primero es SIEMPRE `corteza`. Sin repetir escondido dentro del nivel. `usados` (opcional) son los
 *       escondidos de niveles anteriores: se prefieren los que aún no salieron.
 *   evaluar(reto, idElegido) → "acierto" | "casi" | "otro"
 *   textoPista(cfg, reto, k) → trozo k de las pistas ("Primera pista del radar: es áspera."); k = 2 añade la pregunta
 *   textoAcierto(cfg, reto), textoError(cfg, reto, tipo), validarConfig(cfg) → avisos[]
 */
(function (global) {
    "use strict";

    var N_RETOS = 4;
    var N_OPCIONES = 5;
    var PROYECCIONES = ["rugosa", "lisa", "suave", "crujiente", "dura", "natural", "fabricado", "tronco", "semilla", "piedra_musgo", "otono", "pajaro", "rio", "caracol", "oveja"];
    var TIPOS = ["textura", "origen", "uso"];

    function barajar(l, rng) {
        var a = l.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    function retosDe(cfg) { return (cfg && cfg.retos) || []; }
    function porId(cfg, id) { return retosDe(cfg).filter(function (r) { return r.id === id; })[0] || null; }

    function armar(r, rng) {
        var ops = barajar([r.escondido].concat(r.casi || [], r.otros || []), rng);
        return {
            id: r.id,
            escondido: r.escondido,
            pistas: (r.pistas || []).slice(),
            opciones: ops,
            correcta: r.escondido,
            casi: (r.casi || []).slice(),
            otros: (r.otros || []).slice(),
            frasesCasi: r.frasesCasi || ""
        };
    }

    // ------------------------------------------------------------------ sorteo

    function sortear(cfg, nivelIdx, rng, usados) {
        rng = rng || Math.random;
        usados = usados || [];
        var pool = retosDe(cfg), elegidos = [];
        if (Number(nivelIdx) === 0) {
            var primero = porId(cfg, "corteza") || pool[0];
            if (primero) elegidos.push(primero);
        }
        var resto = barajar(pool.filter(function (r) { return elegidos.indexOf(r) === -1; }), rng);
        var nuevos = resto.filter(function (r) { return usados.indexOf(r.escondido) === -1; });
        var viejos = resto.filter(function (r) { return usados.indexOf(r.escondido) !== -1; });
        nuevos.concat(viejos).forEach(function (r) { if (elegidos.length < N_RETOS) elegidos.push(r); });
        return elegidos.map(function (r) { return armar(r, rng); });
    }

    // ------------------------------------------------------------------ decisión

    function evaluar(reto, id) {
        if (!reto) return "otro";
        if (id === reto.correcta) return "acierto";
        if ((reto.casi || []).indexOf(id) !== -1) return "casi";
        return "otro";
    }

    // ------------------------------------------------------------------ textos

    function rellenar(t, datos) {
        return String(t || "").replace(/\{(\w+)\}/g, function (m, k) { return datos[k] != null ? datos[k] : m; });
    }
    function mayuscula(t) { t = String(t || ""); return t.charAt(0).toUpperCase() + t.slice(1); }
    function ficha(cfg, id) { return (cfg.objetos || {})[id] || {}; }
    function nombreDe(cfg, id) { var f = ficha(cfg, id); return f.articulo || String(f.nombre || id).toLowerCase(); }

    /** Trozo k (0, 1, 2) de las tres pistas: ordinal + afirmación; el último añade la pregunta. */
    function textoPista(cfg, reto, k) {
        var ord = ((cfg.textos || {}).pistaOrdinal || [])[k] || "";
        var et = ((cfg.etiquetas || {})[(reto.pistas || [])[k]]) || {};
        var t = (ord + " " + (et.afirma || "")).trim();
        if (t && !/[.!?]$/.test(t)) t += ".";
        if (k === 2 && (cfg.textos || {}).pregunta) t += " " + cfg.textos.pregunta;
        return t;
    }

    function textoAcierto(cfg, reto) {
        var t = (cfg.textos || {}).acierto || "¡Excelente! Descubriste {nombre}.";
        var n = nombreDe(cfg, reto.escondido);
        return rellenar(t, { nombre: n, Nombre: mayuscula(n) });
    }

    /** Frase de Zoe para un error: «casi» usa la del reto (o la general); «otro» la de siempre. */
    function textoError(cfg, reto, tipo) {
        var tx = cfg.textos || {};
        if (tipo === "casi") return (reto && reto.frasesCasi) || tx.casiGeneral || "";
        return tx.otro || "";
    }

    // ------------------------------------------------------------------ validación de la configuración

    function validarConfig(cfg) {
        var av = [];
        var F = cfg.objetos || {}, E = cfg.etiquetas || {}, retos = retosDe(cfg), ids = {};
        if (retos.length < 8) av.push("hay menos de 8 retos");
        Object.keys(E).forEach(function (k) {
            var e = E[k];
            if (TIPOS.indexOf(e.tipo) === -1) av.push("etiqueta " + k + ": tipo inválido");
            if (!e.afirma || !e.corto) av.push("etiqueta " + k + ": falta afirma o corto");
            if (PROYECCIONES.indexOf(e.proyeccion) === -1) av.push("etiqueta " + k + ": proyección desconocida " + e.proyeccion);
        });
        Object.keys(F).forEach(function (k) {
            var o = F[k];
            if (!o.nombre || !o.articulo || !o.img || !o.sonido) av.push("objeto " + k + ": faltan campos");
        });
        retos.forEach(function (r) {
            if (ids[r.id]) av.push("reto repetido " + r.id);
            ids[r.id] = 1;
            if (!F[r.escondido]) av.push(r.id + ": objeto escondido sin ficha " + r.escondido);
            if ((r.pistas || []).length !== 3) av.push(r.id + ": debe tener 3 pistas");
            (r.pistas || []).forEach(function (p, k) {
                if (!E[p]) av.push(r.id + ": pista sin etiqueta " + p);
                else if (E[p].tipo !== TIPOS[k]) av.push(r.id + ": la pista " + (k + 1) + " debería ser de tipo " + TIPOS[k]);
            });
            if ((r.casi || []).length !== 2) av.push(r.id + ": necesita 2 «casi»");
            if ((r.otros || []).length !== 2) av.push(r.id + ": necesita 2 «otros»");
            var todos = [r.escondido].concat(r.casi || [], r.otros || []);
            if (todos.length !== N_OPCIONES) av.push(r.id + ": no suma " + N_OPCIONES + " opciones");
            if (todos.some(function (x, i) { return todos.indexOf(x) !== i; })) av.push(r.id + ": opciones repetidas");
            todos.forEach(function (x) { if (!F[x]) av.push(r.id + ": opción sin ficha " + x); });
            if (!r.frasesCasi) av.push(r.id + ": falta frasesCasi");
        });
        var d = cfg.demo || {};
        (d.opciones || []).forEach(function (x) {
            if (!F[x]) av.push("demo: opción sin ficha " + x);
            if (retos.some(function (r) { return r.escondido === x; })) av.push("demo: " + x + " es respuesta de un reto");
        });
        if (!F[d.escondido]) av.push("demo: escondido sin ficha");
        (d.pistas || []).forEach(function (p) { if (!E[p]) av.push("demo: pista sin etiqueta " + p); });
        if ((cfg.actividades || []).length !== 4) av.push("deben ser 4 actividades");
        return av;
    }

    var api = {
        sortear: sortear, evaluar: evaluar, textoPista: textoPista, textoAcierto: textoAcierto, textoError: textoError,
        validarConfig: validarConfig, nOpciones: function () { return N_OPCIONES; }, PROYECCIONES: PROYECCIONES
    };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    global.ReglasCorteza = api;
})(typeof window !== "undefined" ? window : globalThis);
