/**
 * ReglasPicnic — sorteo y validación de «El Picnic de los Recuerdos» (puro: sin DOM, exportable a Node).
 *
 * Cuatro actividades de memoria visual, cada una con 4 desafíos (config.retos[i].desafios):
 *   intruso    reconocer lo nuevo      { guardados: [...], intruso, fila: [...] }
 *   escondido  evocar lo ausente       { mesa: [...], falta, hueco, opciones: [...] }
 *   lugares    memoria espacial        { objetos: [...], forma, espera: [...] }      objetos[i] vive en el círculo i
 *   orden      memoria secuencial      { secuencia: [...], bandeja: [...] }         secuencia[i] va en la ranura i
 *
 * La respuesta siempre se decide por ids (nunca por el nombre visible). Condiciones que comprueba docs/reglas.test.js:
 *   - la respuesta pertenece a lo mostrado (o es el único objeto nuevo en el intruso);
 *   - no se repite el conjunto ni la respuesta del desafío anterior;
 *   - todos los desafíos se sortean (ninguno es fijo: el niño no puede aprenderse la partida);
 *   - en los desafíos 1-2 no hay pares parecidos en pantalla;
 *   - la respuesta nunca es parecida a lo que se confunde con ella;
 *   - la fila de espera y la bandeja nunca quedan en el orden correcto.
 */
(function (global) {
    "use strict";

    var CATALOGO = ["manzana", "pelota", "carro", "oso", "platano", "muneca", "pato", "galleta", "flor", "taza", "bloque", "cometa", "tambor"];
    var PRACTICA = ["gorra", "cuchara", "zapato"];
    var PARECIDOS = [["manzana", "pelota"], ["pato", "platano"], ["galleta", "pelota"], ["taza", "tambor"], ["muneca", "oso"]];
    var FORMAS = { 2: "linea2", 3: "linea3", 4: "cuadro" };

    function parecidos(a, b) { return PARECIDOS.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }
    function hayParecidos(lista) {
        for (var i = 0; i < lista.length; i++) for (var j = i + 1; j < lista.length; j++) if (parecidos(lista[i], lista[j])) return true;
        return false;
    }
    function barajar(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function tomar(n, de, rnd) { return barajar(de, rnd).slice(0, n); }
    function mismoConjunto(a, b) { if (!a || !b || a.length !== b.length) return false; var x = a.slice().sort().join(), y = b.slice().sort().join(); return x === y; }
    function comunes(a, b) { return (a || []).filter(function (id) { return (b || []).indexOf(id) >= 0; }).length; }
    /** Permutación de los índices 0..n-1 sin ningún índice en su sitio. */
    function desarreglo(n, rnd) {
        var idx = [], k;
        for (k = 0; k < n; k++) idx.push(k);
        for (var vuelta = 0; vuelta < 60; vuelta++) {
            var p = barajar(idx, rnd);
            if (p.every(function (v, i) { return v !== i; })) return p;
        }
        return idx.map(function (v) { return (v + 1) % n; });
    }
    /** Lo que el niño ve en pantalla en un desafío (para la regla de parecidos y la de no repetir). */
    function visibles(act, s) {
        if (act === "intruso") return s.guardados.concat([s.intruso]);
        if (act === "escondido") return s.mesa.concat(s.opciones.filter(function (id) { return s.mesa.indexOf(id) < 0; }));
        if (act === "lugares") return s.objetos.slice();
        return s.secuencia.slice();
    }
    function respuesta(act, s) {
        if (act === "intruso") return s.intruso;
        if (act === "escondido") return s.falta;
        if (act === "lugares") return s.objetos.join("|");
        return s.secuencia.join("|");
    }

    // ------------------------------------------------------------------ sorteo de una actividad

    function intentar(act, d, i, previo, rnd, cat, flojo) {
        var n = Number(d.n) || 3, s;
        if (act === "intruso") {
            var g = tomar(n, cat, rnd), resto = cat.filter(function (id) { return g.indexOf(id) < 0; });
            var libres = resto.filter(function (id) { return !g.some(function (x) { return parecidos(id, x); }); });
            if (!libres.length) return null;
            s = { guardados: g, intruso: libres[Math.floor(rnd() * libres.length)] };
            s.fila = barajar(s.guardados.concat([s.intruso]), rnd);
        } else if (act === "escondido") {
            var mesa = tomar(n, cat, rnd), hueco = Math.floor(rnd() * n), falta = mesa[hueco];
            var otros = cat.filter(function (id) { return mesa.indexOf(id) < 0 && !parecidos(id, falta); });
            if (otros.length < 2) return null;
            s = { mesa: mesa, falta: falta, hueco: hueco, opciones: barajar([falta].concat(tomar(2, otros, rnd)), rnd) };
            if (previo && previo.hueco === hueco) return null;
        } else if (act === "lugares") {
            var objs = tomar(n, cat, rnd);
            // la disposición también se sortea (lista en config) y no repite la del desafío anterior
            var formas = Array.isArray(d.forma) ? d.forma : [d.forma || FORMAS[n] || "linea3"];
            var forma = formas[Math.floor(rnd() * formas.length)];
            if (!flojo && formas.length > 1 && previo && previo.forma === forma) return null;
            s = { objetos: objs, forma: forma, espera: desarreglo(n, rnd).map(function (k) { return objs[k]; }) };
        } else {
            var sec = tomar(n, cat, rnd);
            s = { secuencia: sec, bandeja: desarreglo(n, rnd).map(function (k) { return sec[k]; }), rapido: !!d.rapido };
        }
        var vis = visibles(act, s);
        if (i < 2 && hayParecidos(vis)) return null;
        if (previo) {
            var pv = visibles(act, previo);
            if (mismoConjunto(vis, pv)) return null;
            if (respuesta(act, s) === respuesta(act, previo)) return null;
            // primeros desafíos: nada del anterior; después, a lo sumo uno (y nunca la respuesta anterior)
            if (!flojo && comunes(vis, pv) > (i < 2 ? 0 : 1)) return null;
            if (act === "intruso" && pv.indexOf(s.intruso) >= 0) return null;
        }
        return s;
    }

    /**
     * Sortea el desafío i (0..3) de la actividad `act` con los datos `d` (config.retos[k].desafios[i]).
     * `previo` es el desafío anterior de la misma actividad (o null). `rnd` es opcional (Math.random).
     */
    function sortear(act, d, i, previo, rnd, catalogo) {
        rnd = rnd || Math.random;
        d = d || {};
        var cat = (catalogo && catalogo.length ? catalogo : CATALOGO).slice();
        // primero con todas las reglas; si no sale, sin la de no repetir objetos del anterior; si tampoco, el respaldo
        for (var k = 0; k < 600; k++) {
            var s = intentar(act, d, i, previo, rnd, cat, k >= 400);
            if (s) { s.actividad = act; s.indice = i; return s; }
        }
        var r = JSON.parse(JSON.stringify(d.respaldo || null));
        if (r) { r.actividad = act; r.indice = i; r.respaldo = true; }
        return r;
    }

    /**
     * Valida un gesto del niño:
     *   intruso / escondido  { id }              → "acierto" | "error"
     *   lugares              { id, lugar }       → "acierto" | "error"
     *   orden                { id, ranura }      → "acierto" | "error"
     */
    function validar(s, g) {
        if (!s || !g) return "error";
        var act = s.actividad;
        if (act === "intruso") return g.id === s.intruso ? "acierto" : "error";
        if (act === "escondido") return g.id === s.falta ? "acierto" : "error";
        if (act === "lugares") return s.objetos[g.lugar] === g.id ? "acierto" : "error";
        if (act === "orden") return s.secuencia[g.ranura] === g.id ? "acierto" : "error";
        return "error";
    }

    /** Comprueba que un desafío ya armado (sorteado o de respaldo) tiene una sola solución válida. Devuelve la lista de fallos. */
    function revisar(act, s, i, previo) {
        var f = [], vis;
        try { vis = visibles(act, s); } catch (e) { return ["forma inválida"]; }
        var dup = vis.filter(function (id, k) { return vis.indexOf(id) !== k; });
        if (dup.length) f.push("objetos repetidos: " + dup.join(","));
        vis.forEach(function (id) { if (CATALOGO.indexOf(id) < 0 && PRACTICA.indexOf(id) < 0) f.push("objeto desconocido: " + id); });
        if (act === "intruso") {
            if (s.guardados.indexOf(s.intruso) >= 0) f.push("el intruso estaba guardado");
            if (s.fila.length !== s.guardados.length + 1) f.push("fila incompleta");
            if (s.guardados.some(function (x) { return parecidos(x, s.intruso); }) && !(i === 0)) f.push("intruso parecido a un guardado");
        } else if (act === "escondido") {
            if (s.mesa[s.hueco] !== s.falta) f.push("el hueco no es el que falta");
            if (s.opciones.indexOf(s.falta) < 0) f.push("la respuesta no está en las opciones");
            if (s.opciones.filter(function (id) { return s.mesa.indexOf(id) >= 0; }).length !== 1) f.push("opciones que estaban en la mesa");
            if (previo && previo.hueco === s.hueco) f.push("el hueco no cambió");
        } else if (act === "lugares") {
            if (s.espera.length !== s.objetos.length || s.espera.some(function (id, k) { return s.objetos[k] === id; })) f.push("la fila de espera deja algo en su sitio");
        } else if (act === "orden") {
            if (s.secuencia.length > 3) f.push("secuencia demasiado larga");
            if (s.bandeja.some(function (id, k) { return s.secuencia[k] === id; })) f.push("la bandeja deja algo en su sitio");
        }
        if (i < 2 && !(act === "intruso" && i === 0) && hayParecidos(vis)) f.push("parecidos en los primeros desafíos");
        if (previo) {
            var pv = visibles(act, previo);
            if (mismoConjunto(vis, pv)) f.push("mismo conjunto que el anterior");
            if (respuesta(act, s) === respuesta(act, previo)) f.push("misma respuesta que el anterior");
        }
        return f;
    }

    var API = { CATALOGO: CATALOGO, PRACTICA: PRACTICA, PARECIDOS: PARECIDOS, parecidos: parecidos, sortear: sortear, validar: validar, revisar: revisar, barajar: barajar };
    if (typeof module !== "undefined" && module.exports) module.exports = API;
    global.ReglasPicnic = API;
})(typeof window !== "undefined" ? window : globalThis);
