/**
 * ReglasLaboratorio — decisiones de «El clasificador mágico: ¿suave o áspero?» (laboratorio de la lija).
 * Puro: no toca el DOM ni Phaser; se puede cargar en Node (module.exports) para probarlo.
 *
 *   - Estados de la partida y qué acción permite cada uno.
 *   - Exploración de cada reto (config.retos[].mecanica):
 *       rascar    → trazos sobre la lija (cuenta un trazo cuando el dedo recorre `trazoMin` px seguidos).
 *       presionar → presiones sobre la almohada (una presión cuenta si dura `presionMs`).
 *       lupa      → zonas del tronco descubiertas con la lupa (cada zona una sola vez).
 *       estirar   → estiradas de la bufanda (cuenta si se alarga `estiradaMin` px y se suelta).
 *     Con `meta` gestos el objeto queda «explorado» y se puede clasificar.
 *   - Validación del contenedor (por la clase del objeto, nunca por su nombre).
 *   - Lanzamiento tolerante (reto 4): solo importa hacia qué lado va el gesto.
 *   - Rondas: cada reto trae a su protagonista y luego varios objetos suaves y ásperos mezclados.
 *   - Progreso: cada objeto (y cada reto) cuenta una sola vez; los errores no quitan nada.
 */
(function (global) {
    "use strict";

    var ESTADOS = ["inicio", "presentacion", "demo", "llegando", "exploracion", "clasificacion", "animando", "completado"];

    var PERMISOS = {
        exploracion: { explorar: true },
        clasificacion: { explorar: true, clasificar: true },
        demo: { demo: true }
    };

    var MECANICAS = ["rascar", "presionar", "lupa", "estirar"];
    var GESTO = { rascar: "trazo", presionar: "presion", lupa: "zona", estirar: "estirada" };

    function esEstado(e) { return ESTADOS.indexOf(e) >= 0; }
    function puede(estado, accion) { return !!(PERMISOS[estado] && PERMISOS[estado][accion]); }
    function num(v, def) { v = Number(v); return isFinite(v) && v > 0 ? v : def; }

    /** Estado de la exploración de un objeto. */
    function crearExploracion(mecanica, cfg) {
        cfg = cfg || {};
        if (MECANICAS.indexOf(mecanica) < 0) mecanica = "rascar";
        return {
            mecanica: mecanica,
            meta: Math.round(num(cfg.meta, 3)),
            cuenta: 0,
            zonas: {},
            trazo: 0,
            trazoMin: num(cfg.trazoMin, 90),
            presionMs: num(cfg.presionMs, 220),
            estiradaMin: num(cfg.estiradaMin, 140),
            listo: false
        };
    }

    function sumar(ex) {
        if (ex.listo) return { nuevo: false, listo: true };
        ex.cuenta++;
        var listoAhora = ex.cuenta >= ex.meta;
        if (listoAhora) ex.listo = true;
        return { nuevo: true, listo: listoAhora, cuenta: ex.cuenta };
    }

    /**
     * Rascado: suma la distancia recorrida en el trazo en curso; al pasar `trazoMin` cuenta un trazo y
     * empieza otro. `fin` (dedo arriba) corta el trazo.
     */
    function rascar(ex, distancia, fin) {
        if (fin) { ex.trazo = 0; return { nuevo: false, listo: ex.listo }; }
        ex.trazo += Math.max(0, Number(distancia) || 0);
        if (ex.trazo < ex.trazoMin) return { nuevo: false, listo: ex.listo };
        ex.trazo = 0;
        return sumar(ex);
    }

    /** Presión: cuenta si el dedo se quedó `presionMs` o más sobre la almohada. */
    function presionar(ex, ms) {
        if ((Number(ms) || 0) < ex.presionMs) return { nuevo: false, listo: ex.listo };
        return sumar(ex);
    }

    /** Zona del tronco vista con la lupa: cada id cuenta una sola vez. */
    function zona(ex, id) {
        if (id == null || ex.zonas[id]) return { nuevo: false, listo: ex.listo };
        ex.zonas[id] = true;
        return sumar(ex);
    }

    /** Estirada de la bufanda: cuenta al soltar si se alargó lo suficiente. */
    function estirada(ex, alargue) {
        if ((Number(alargue) || 0) < ex.estiradaMin) return { nuevo: false, listo: ex.listo };
        return sumar(ex);
    }

    function avance(ex) { return ex ? Math.min(1, ex.cuenta / Math.max(1, ex.meta)) : 0; }

    /** ¿El contenedor elegido corresponde a la textura del objeto? */
    function validar(clase, destino) { return (clase === "suave" || clase === "aspero") && clase === destino; }

    /**
     * Lanzamiento del reto 4: hacia qué contenedor va el gesto. dx = desplazamiento desde que se agarró,
     * vx = velocidad horizontal al soltar (px/s). Un gesto flojo no elige nada (vuelve sin error).
     */
    function direccion(dx, vx, minDx, minV) {
        minDx = num(minDx, 90);
        minV = num(minV, 320);
        dx = Number(dx) || 0;
        vx = Number(vx) || 0;
        var lado = 0;
        if (Math.abs(vx) >= minV) lado = vx;
        else if (Math.abs(dx) >= minDx) lado = dx;
        if (!lado) return null;
        return lado < 0 ? "suave" : "aspero";
    }

    /** Progreso de los 4 retos: cada uno cuenta una vez. */
    function crearProgreso(total) { return { total: total || 4, hechos: {}, n: 0 }; }
    function marcar(prog, id) {
        if (id == null || prog.hechos[id]) return false;
        prog.hechos[id] = true;
        prog.n++;
        return true;
    }
    function completo(prog) { return prog.n >= prog.total; }

    function barajar(lista, azar) {
        var a = lista.slice(), r = azar || Math.random;
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }

    /**
     * Ronda de un reto: primero el protagonista (`reto.objeto`) y luego `cantidad - 1` objetos al azar de los
     * pools, sin repetir, con suaves y ásperos lo más parejos posible (contando al protagonista).
     */
    function armarRonda(reto, objetos, azar) {
        var clase = function (id) { return objetos && objetos[id] ? objetos[id].clase : null; };
        var n = Math.max(1, Number(reto.cantidad) || 1);
        var primero = reto.objeto;
        var su = barajar((reto.suaves || []).filter(function (id) { return id !== primero && clase(id) === "suave"; }), azar);
        var as = barajar((reto.asperos || []).filter(function (id) { return id !== primero && clase(id) === "aspero"; }), azar);
        // el sobrante de una ronda impar va a la clase contraria a la del protagonista
        var nS = clase(primero) === "aspero" ? Math.ceil(n / 2) : Math.floor(n / 2), nA = n - nS;
        if (clase(primero) === "suave") nS--; else nA--;
        nS = Math.max(0, nS); nA = Math.max(0, nA);
        var resto = su.slice(0, nS).concat(as.slice(0, nA));
        // si un pool no alcanza, completa con el otro
        var faltan = n - 1 - resto.length;
        var sobra = su.slice(nS).concat(as.slice(nA));
        resto = resto.concat(sobra.slice(0, Math.max(0, faltan)));
        // que no salgan tres de la misma clase seguidos (contando al protagonista): se baraja de nuevo
        var triple = function (lista) {
            for (var k = 2; k < lista.length; k++) if (clase(lista[k - 2]) === clase(lista[k - 1]) && clase(lista[k - 1]) === clase(lista[k])) return true;
            return false;
        };
        var mezcla = barajar(resto, azar);
        for (var intento = 0; intento < 30 && triple([primero].concat(mezcla)); intento++) mezcla = barajar(resto, azar);
        resto = mezcla;
        return [primero].concat(resto);
    }

    /** Avisos de configuración de un reto (no bloquean). */
    function revisarReto(r, objetos) {
        var av = [];
        if (!r) return ["reto vacío"];
        if (MECANICAS.indexOf(r.mecanica) < 0) av.push("mecánica desconocida: " + r.mecanica);
        var o = objetos && objetos[r.objeto];
        if (!o) av.push("objeto sin definir: " + r.objeto);
        else if (o.clase !== "suave" && o.clase !== "aspero") av.push("clase inválida en " + r.objeto);
        (r.suaves || []).concat(r.asperos || []).forEach(function (id) { if (!objetos || !objetos[id]) av.push("objeto sin definir: " + id); });
        return av;
    }

    var api = {
        ESTADOS: ESTADOS,
        MECANICAS: MECANICAS,
        GESTO: GESTO,
        esEstado: esEstado,
        puede: puede,
        crearExploracion: crearExploracion,
        rascar: rascar,
        presionar: presionar,
        zona: zona,
        estirada: estirada,
        avance: avance,
        validar: validar,
        direccion: direccion,
        crearProgreso: crearProgreso,
        marcar: marcar,
        completo: completo,
        revisarReto: revisarReto,
        armarRonda: armarRonda,
        barajar: barajar
    };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    global.ReglasLaboratorio = api;
})(typeof window !== "undefined" ? window : globalThis);
