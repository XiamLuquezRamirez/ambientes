/**
 * ReglasCestas — decisiones de «Las Cestas Sensoriales: Clasifica por Textura» (window.ReglasCestas).
 *
 * Puro: no toca el DOM ni Phaser (se prueba con Node). La respuesta vive en los datos de cada reto
 * (config.retos[].correctos), nunca en el nombre del dibujo.
 *
 *   nuevoReto(reto)            → estado del reto: qué objetos hay, cuáles van en la cesta y cuáles ya entraron.
 *   evaluar(estado, id)        → { tipo: "acierto" | "rechazo" | "repetido" | "ajeno", n, total, completo }
 *                                 acierto: entra y cuenta UNA sola vez; rechazo: no cuenta y no borra lo logrado.
 *   progreso(estado)           → { n, total, faltan }
 *   pendientes(estado)         → ids correctos que aún no entraron.
 *   revisarReto(reto, objetos, cestas) → lista de avisos (datos incoherentes) para la consola.
 */
(function (global) {
    "use strict";

    function lista(v) { return Array.isArray(v) ? v.slice() : []; }

    function nuevoReto(reto) {
        reto = reto || {};
        var objetos = lista(reto.objetos);
        var correctos = lista(reto.correctos).filter(function (id) { return objetos.indexOf(id) >= 0; });
        return { cesta: reto.cesta || "nube", objetos: objetos, correctos: correctos, dentro: [], rechazos: 0, rechazosPor: {} };
    }

    function progreso(e) {
        var total = e.correctos.length;
        return { n: e.dentro.length, total: total, faltan: Math.max(0, total - e.dentro.length) };
    }

    function evaluar(e, id) {
        var p;
        if (e.objetos.indexOf(id) < 0) { p = progreso(e); return { tipo: "ajeno", n: p.n, total: p.total, completo: p.faltan === 0 }; }
        if (e.dentro.indexOf(id) >= 0) { p = progreso(e); return { tipo: "repetido", n: p.n, total: p.total, completo: p.faltan === 0 }; }
        if (e.correctos.indexOf(id) >= 0) {
            e.dentro.push(id);
            p = progreso(e);
            return { tipo: "acierto", n: p.n, total: p.total, completo: p.faltan === 0 };
        }
        e.rechazos++;
        e.rechazosPor[id] = (e.rechazosPor[id] || 0) + 1;
        p = progreso(e);
        return { tipo: "rechazo", n: p.n, total: p.total, completo: false, veces: e.rechazosPor[id], rechazos: e.rechazos };
    }

    function pendientes(e) { return e.correctos.filter(function (id) { return e.dentro.indexOf(id) < 0; }); }
    function completo(e) { return progreso(e).faltan === 0; }

    /** Avisos si los datos no cuadran: un objeto sin ficha, un correcto que no es de la textura de la cesta… */
    function revisarReto(reto, objetos, cestas) {
        var av = [];
        objetos = objetos || {};
        cestas = cestas || {};
        var cesta = cestas[reto.cesta];
        if (!cesta) av.push("la cesta «" + reto.cesta + "» no existe");
        lista(reto.objetos).forEach(function (id) { if (!objetos[id]) av.push("«" + id + "» no está en el inventario"); });
        lista(reto.correctos).forEach(function (id) {
            if (lista(reto.objetos).indexOf(id) < 0) av.push("«" + id + "» es correcto pero no está en la mesa");
            else if (cesta && objetos[id] && objetos[id].clase !== cesta.textura) av.push("«" + id + "» es " + objetos[id].clase + " y va a una cesta " + cesta.textura);
        });
        lista(reto.objetos).forEach(function (id) {
            if (lista(reto.correctos).indexOf(id) < 0 && cesta && objetos[id] && objetos[id].clase === cesta.textura) av.push("«" + id + "» es " + cesta.textura + " pero la cesta lo rechaza");
        });
        if (lista(reto.objetos).length > 4) av.push("la mesa tiene 4 puestos");
        return av;
    }

    var api = { nuevoReto: nuevoReto, evaluar: evaluar, progreso: progreso, pendientes: pendientes, completo: completo, revisarReto: revisarReto };
    global.ReglasCestas = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
