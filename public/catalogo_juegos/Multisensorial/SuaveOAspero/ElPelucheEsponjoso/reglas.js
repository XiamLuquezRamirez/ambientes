/**
 * ReglasClasificador — decisiones de «El clasificador mágico: ¿suave o áspero?» (window.ReglasClasificador).
 * Puro: no toca el DOM ni Phaser (se puede cargar en Node). La escena pregunta y dibuja; aquí solo se decide.
 *
 *   estados y permisos:  ESTADOS, esEstado, puede(estado, accion)
 *   exploración:         crearExploracion(meta), acariciar(ex, px), cepillar(ex, s), frotarBolsa(ex, px), avance(ex)
 *   clasificación:       clasificar(objeto, destino, objetos) → { correcto, clase }
 *   rondas:              armarRonda(reto, objetos, azar) → lista de ids (al menos uno de cada clase si se pide)
 *   progreso:            crearProgreso(total), registrar(pr, uid, correcto) → true solo la primera vez que un objeto entra bien
 */
(function (global) {
    "use strict";

    var ESTADOS = ["inicio", "presentacion", "demo", "exploracion", "clasificacion", "feedback_correcto", "feedback_incorrecto", "completado"];

    /** Qué acción admite cada estado (todo lo demás se ignora: evita gestos fuera de turno y dobles clasificaciones). */
    var PERMISOS = {
        inicio: {},
        presentacion: {},
        demo: {},
        exploracion: { acariciar: 1, cepillar: 1, arrastrarRiel: 1 },
        clasificacion: { acariciar: 1, cepillar: 1, arrastrar: 1, seleccionar: 1, soltar: 1 },
        feedback_correcto: {},
        feedback_incorrecto: {},
        completado: {}
    };

    function esEstado(e) { return ESTADOS.indexOf(e) >= 0; }
    function puede(estado, accion) { return !!(PERMISOS[estado] && PERMISOS[estado][accion]); }

    // ------------------------------------------------------------------ exploración

    /**
     * Exploración táctil de un objeto: lo acariciado (distancia real del dedo sobre el objeto) y lo cepillado
     * (tiempo de contacto con los cepillos). Cada vía puede llenar la barra sola; juntas la llenan antes.
     */
    function crearExploracion(meta) {
        meta = meta || {};
        return {
            caricia: 0,
            cepillo: 0,
            metaCaricia: Number(meta.caricia) > 0 ? Number(meta.caricia) : 1500,
            metaCepillo: Number(meta.cepillo) > 0 ? Number(meta.cepillo) : 2.2,
            descubierto: false
        };
    }

    function avance(ex) {
        if (!ex) return 0;
        return Math.min(1, ex.caricia / ex.metaCaricia + ex.cepillo / ex.metaCepillo);
    }

    /** Suma distancia acariciada (en px del mundo). Devuelve true la única vez que la exploración se completa. */
    function acariciar(ex, px) {
        if (!ex || ex.descubierto || !(px > 0)) return false;
        ex.caricia += Math.min(px, 90);
        return cerrar(ex);
    }

    /** Suma segundos de contacto con los cepillos. */
    function cepillar(ex, s) {
        if (!ex || ex.descubierto || !(s > 0)) return false;
        ex.cepillo += Math.min(s, 0.1);
        return cerrar(ex);
    }

    function cerrar(ex) {
        if (avance(ex) >= 1 && !ex.descubierto) { ex.descubierto = true; return true; }
        return false;
    }

    // ------------------------------------------------------------------ clasificación

    function claseDe(id, objetos) {
        var o = (objetos || {})[id];
        return o ? o.clase : null;
    }

    /** La respuesta vive en los datos (objetos[id].clase), no en el dibujo ni en el nombre. */
    function clasificar(id, destino, objetos) {
        var clase = claseDe(id, objetos);
        return { correcto: !!clase && clase === destino, clase: clase };
    }

    // ------------------------------------------------------------------ rondas

    function barajar(lista, azar) {
        var a = lista.slice();
        var r = azar || Math.random;
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(r() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    /**
     * Ronda de un nivel: `reto.objetos` fijo, o `reto.cantidad` sacados de `reto.suaves` y `reto.asperos`
     * (mitad y mitad, el sobrante al azar). Nunca repite un objeto dentro de la ronda.
     */
    function armarRonda(reto, objetos, azar) {
        if (Array.isArray(reto.objetos) && reto.objetos.length) return reto.objetos.slice();
        if (reto.primero) {
            // `primero` (el peluche) siempre entra; el resto sale de los pools, sin repetirlo
            var resto = armarRonda({
                cantidad: Math.max(1, (Number(reto.cantidad) || 2) - 1),
                suaves: (reto.suaves || []).filter(function (id) { return id !== reto.primero; }),
                asperos: (reto.asperos || []).filter(function (id) { return id !== reto.primero; })
            }, objetos, azar);
            // el peluche siempre está, pero en un lugar al azar de la ronda
            var pos = Math.floor((azar || Math.random)() * (resto.length + 1));
            resto.splice(pos, 0, reto.primero);
            return resto;
        }
        var n = Math.max(1, Number(reto.cantidad) || 2);
        var su = barajar((reto.suaves || []).filter(function (id) { return claseDe(id, objetos) === "suave"; }), azar);
        var as = barajar((reto.asperos || []).filter(function (id) { return claseDe(id, objetos) === "aspero"; }), azar);
        var r = azar || Math.random;
        var nSu = Math.floor(n / 2), nAs = Math.floor(n / 2);
        if (n % 2) { if (r() < 0.5) nSu++; else nAs++; }
        nSu = Math.min(nSu, su.length);
        nAs = Math.min(nAs, as.length);
        var lista = su.slice(0, nSu).concat(as.slice(0, nAs));
        // que no empiecen dos iguales seguidos de la misma clase si se puede
        lista = barajar(lista, azar);
        for (var i = 2; i < lista.length; i++) {
            var c0 = claseDe(lista[i - 2], objetos), c1 = claseDe(lista[i - 1], objetos), c2 = claseDe(lista[i], objetos);
            if (c0 === c1 && c1 === c2) {
                for (var k = i + 1; k < lista.length; k++) {
                    if (claseDe(lista[k], objetos) !== c2) { var t = lista[i]; lista[i] = lista[k]; lista[k] = t; break; }
                }
            }
        }
        return lista;
    }

    // ------------------------------------------------------------------ progreso

    function crearProgreso(total) { return { total: Math.max(1, total || 1), hechos: {}, n: 0 }; }

    /** Cuenta un acierto una sola vez por objeto (uid). Los errores no restan. */
    function registrar(pr, uid, correcto) {
        if (!pr || !correcto || pr.hechos[uid]) return false;
        pr.hechos[uid] = true;
        pr.n++;
        return true;
    }

    function completo(pr) { return !!pr && pr.n >= pr.total; }

    /** Avisos de datos (objeto sin clase, pools vacíos). */
    function revisarReto(reto, objetos) {
        var avisos = [];
        var ids = (reto.objetos || []).concat(reto.primero ? [reto.primero] : [], reto.suaves || [], reto.asperos || []);
        ids.forEach(function (id) { if (!claseDe(id, objetos)) avisos.push("objeto sin clase: " + id); });
        if (!reto.objetos && !(reto.suaves || []).length) avisos.push("sin objetos suaves");
        if (!reto.objetos && !(reto.asperos || []).length) avisos.push("sin objetos ásperos");
        return avisos;
    }

    var api = {
        ESTADOS: ESTADOS,
        esEstado: esEstado,
        puede: puede,
        crearExploracion: crearExploracion,
        acariciar: acariciar,
        cepillar: cepillar,
        avance: avance,
        clasificar: clasificar,
        claseDe: claseDe,
        armarRonda: armarRonda,
        barajar: barajar,
        crearProgreso: crearProgreso,
        registrar: registrar,
        completo: completo,
        revisarReto: revisarReto
    };
    global.ReglasClasificador = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
