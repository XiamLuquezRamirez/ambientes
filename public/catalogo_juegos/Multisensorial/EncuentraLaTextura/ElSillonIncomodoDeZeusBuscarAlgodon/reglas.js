/**
 * ReglasTaller — decisiones del «Taller de restauración y texturas» (puro: no toca el DOM ni Phaser; se puede usar
 * desde Node para probar).
 *
 * Un reto dice qué necesita el objeto (`necesita`: propiedades) y cada material dice qué propiedades tiene. Así el
 * sillón (suave + esponjoso) acepta el algodón sin nombrarlo, y un reto futuro (rugoso, liso, resistente…) solo
 * cambia datos en config.json.
 *
 * Estados de la actividad y qué acción se permite en cada uno (`puede`): evita rellenar antes de descubrir el
 * material, aplicar durante la celebración, avanzar dos veces o terminar antes de tiempo.
 */
(function (global) {
    "use strict";

    var ESTADOS = [
        "presentacion-taller",
        "introduccion-zeus",
        "presentacion-sillon",
        "explicacion",
        "exploracion",
        "seleccionado",
        "prueba",
        "resultado-prueba",
        "arrastre",
        "validacion",
        "aplicacion",
        "rellenando",
        "cojin-completo",
        "cierre-funda",
        "restauracion-terminada",
        "zeus-prueba",
        "celebracion",
        "reto-completado"
    ];

    /** Estados en los que el niño ya puede manipular los materiales (antes y después de descubrir el correcto). */
    var MANOS = ["exploracion", "seleccionado", "prueba", "resultado-prueba", "arrastre", "validacion", "aplicacion", "rellenando"];

    var PERMISOS = {
        explorar: MANOS,
        probar: MANOS,
        arrastrar: MANOS,
        aplicar: MANOS,
        // dar toques sobre la funda solo cuando el material correcto ya entró una vez
        tocarZona: ["rellenando"],
        retirarPrueba: MANOS
    };

    function puede(estado, accion) {
        var lista = PERMISOS[accion];
        return !!lista && lista.indexOf(estado) >= 0;
    }

    function esEstado(nombre) { return ESTADOS.indexOf(nombre) >= 0; }

    /** Etapa que se ve en el estante (0 observa · 1 explora · 2 prueba · 3 rellena · 4 listo). */
    function etapa(estado) {
        var i = ESTADOS.indexOf(estado);
        if (i < 0) return 0;
        if (i <= ESTADOS.indexOf("explicacion")) return 0;
        if (estado === "prueba" || estado === "resultado-prueba") return 2;
        if (i <= ESTADOS.indexOf("validacion")) return 1;
        if (i <= ESTADOS.indexOf("cierre-funda")) return 3;
        return 4;
    }

    function propiedadesDe(materiales, id) {
        var m = (materiales || {})[id];
        return m && Array.isArray(m.propiedades) ? m.propiedades : [];
    }

    /**
     * ¿Sirve el material para el reto? Sirve si tiene TODAS las propiedades que el reto necesita.
     * Devuelve { ok, faltan: [propiedades que no tiene] }.
     */
    function validar(reto, id, materiales) {
        var necesita = (reto && reto.necesita) || [];
        var tiene = propiedadesDe(materiales, id);
        if (!id || !(materiales || {})[id]) return { ok: false, faltan: necesita.slice() };
        var faltan = necesita.filter(function (p) { return tiene.indexOf(p) < 0; });
        return { ok: faltan.length === 0 && necesita.length > 0, faltan: faltan };
    }

    /** El id del material que resuelve el reto (para la demo y la ayuda); el primero que valide. */
    function correcto(reto, materiales) {
        var ids = Object.keys(materiales || {});
        for (var i = 0; i < ids.length; i++) {
            if (validar(reto, ids[i], materiales).ok) return ids[i];
        }
        return null;
    }

    /** Pista para el intento fallido n (0, 1, 2…): la primera es la del enunciado y luego se turnan las demás. */
    function pista(reto, n) {
        var lista = (reto && reto.pistas) || [];
        if (!lista.length) return (reto && reto.rechazo) || "";
        if (n === 0 && reto.rechazo) return reto.rechazo;
        return lista[(Math.max(0, n - (reto.rechazo ? 1 : 0))) % lista.length];
    }

    /** Porciones que hacen falta (configurable, entre 3 y 12 para no exigir demasiado). */
    function porciones(reto) {
        var n = Math.round(Number(reto && reto.porciones));
        if (!isFinite(n) || n <= 0) n = 6;
        return Math.max(3, Math.min(12, n));
    }

    /**
     * Progreso del relleno: cuenta las porciones que llegaron y las que van en camino, para no pasarse.
     *   crearRelleno(total) → { total, hechos, enCamino, lleno }
     *   reservar(r) → true si cabe una porción más (y la cuenta en camino)
     *   llegar(r) → { hechos, total, lleno, recienLleno }
     */
    function crearRelleno(total) {
        return { total: total, hechos: 0, enCamino: 0, lleno: false };
    }

    function reservar(r) {
        if (!r || r.lleno || r.hechos + r.enCamino >= r.total) return false;
        r.enCamino++;
        return true;
    }

    function cancelar(r) {
        if (r && r.enCamino > 0) r.enCamino--;
    }

    function llegar(r) {
        if (!r || r.enCamino <= 0) return { hechos: r ? r.hechos : 0, total: r ? r.total : 0, lleno: !!(r && r.lleno), recienLleno: false };
        r.enCamino--;
        r.hechos = Math.min(r.total, r.hechos + 1);
        var recien = false;
        if (!r.lleno && r.hechos >= r.total) { r.lleno = true; recien = true; }
        return { hechos: r.hechos, total: r.total, lleno: r.lleno, recienLleno: recien };
    }

    /** Baraja una copia (Fisher-Yates) con el generador dado. */
    function barajar(lista, rnd) {
        var a = lista.slice();
        var r = rnd || Math.random;
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(r() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    /** Avisos de un reto mal escrito en config.json (no detienen el juego). */
    function revisarReto(reto, materiales) {
        var avisos = [];
        if (!reto) return ["no hay reto"];
        if (!reto.necesita || !reto.necesita.length) avisos.push("el reto no dice qué propiedades necesita");
        (reto.muestras || []).forEach(function (id) {
            if (!(materiales || {})[id]) avisos.push("la muestra " + id + " no está en materiales");
        });
        var buenos = (reto.muestras || []).filter(function (id) { return validar(reto, id, materiales).ok; });
        if (buenos.length !== 1) avisos.push("debe haber exactamente un material correcto entre las muestras (hay " + buenos.length + ")");
        return avisos;
    }

    var api = {
        ESTADOS: ESTADOS,
        PERMISOS: PERMISOS,
        puede: puede,
        esEstado: esEstado,
        etapa: etapa,
        validar: validar,
        correcto: correcto,
        pista: pista,
        porciones: porciones,
        crearRelleno: crearRelleno,
        reservar: reservar,
        cancelar: cancelar,
        llegar: llegar,
        barajar: barajar,
        revisarReto: revisarReto
    };
    global.ReglasTaller = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
