/**
 * ReglasParque — sorteo y validación de «¿Quién se Escondió? El Parque de los Objetos Mágicos» (puro: sin DOM, se carga en Node).
 *
 * Cuatro actividades de memoria visual, cada una con 4 desafíos (config.retos[i].desafios):
 *   hoja     evocar lo que está tapado   { juguetes: [...], pos, escondido, opciones: [...], hoja: {color, forma} }
 *   arbusto  recordar lo que se fue      { manta: [...], hueco, falta, opciones: [...] }       (opciones = 3 arbustos)
 *   casitas  recordar dónde vivía        { juguetes: [...], casas: [...], plaza: [...] }      juguetes[k] vive en la casita k
 *   danza    recordar en qué orden       { secuencia: [...], flores: [...] }                  secuencia[k] llegó en el turno k
 *
 * La respuesta siempre se decide por ids. Condiciones que comprueba docs/reglas.test.js:
 *   - la respuesta está siempre entre las opciones y hay una sola correcta;
 *   - en pantalla nunca salen juntos dos objetos parecidos (PARECIDOS);
 *   - un desafío no repite el conjunto, la respuesta ni la posición de la respuesta del anterior;
 *   - dentro de una actividad no se repiten objetos mientras queden libres (`usados`);
 *   - la plaza de las casitas y las flores de la danza nunca quedan en el orden correcto;
 *   - ningún desafío es fijo: el respaldo de config.json solo se usa si el sorteo no encuentra solución.
 */
(function (global) {
    "use strict";

    var CATALOGO = ["pato", "dinosaurio", "tambor", "pelota", "carro", "oso", "conejo", "guitarra", "tren", "avion", "tortuga", "muneca", "manzana", "flor"];
    var PRACTICA = ["cometa", "gorra", "cuchara", "zapato"];
    var PARECIDOS = [["pato", "conejo"], ["carro", "tren"]];
    var CASAS = ["roja", "azul", "amarilla", "morada"];
    var HOJAS = ["verde", "lima", "naranja", "roja"];
    var FORMAS_HOJA = ["roble", "arce", "larga"];

    function parecidos(a, b) { return PARECIDOS.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }
    function hayParecidos(lista) {
        for (var i = 0; i < lista.length; i++) for (var j = i + 1; j < lista.length; j++) if (parecidos(lista[i], lista[j])) return true;
        return false;
    }
    function barajar(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function uno(a, rnd) { return a[Math.floor(rnd() * a.length)]; }
    function mismoConjunto(a, b) { if (!a || !b || a.length !== b.length) return false; return a.slice().sort().join() === b.slice().sort().join(); }
    function comunes(a, b) { return (a || []).filter(function (id) { return (b || []).indexOf(id) >= 0; }).length; }
    /** Toma n objetos: primero de los que no se usaron en la actividad; si no alcanzan, de todos. */
    function tomar(n, cat, usados, rnd) {
        var frescos = barajar(cat.filter(function (id) { return usados.indexOf(id) < 0; }), rnd);
        var viejos = barajar(cat.filter(function (id) { return usados.indexOf(id) >= 0; }), rnd);
        return frescos.concat(viejos).slice(0, n);
    }
    /** Permutación de 0..n-1 sin ningún índice en su sitio. */
    function desarreglo(n, rnd) {
        var idx = [], k;
        for (k = 0; k < n; k++) idx.push(k);
        for (var v = 0; v < 60; v++) { var p = barajar(idx, rnd); if (p.every(function (x, i) { return x !== i; })) return p; }
        return idx.map(function (x) { return (x + 1) % n; });
    }
    /** Lo que el niño ve en el desafío (para parecidos y para no repetir). */
    function visibles(act, s) {
        var o = [];
        if (act === "hoja") o = s.juguetes.concat(s.opciones);
        else if (act === "arbusto") o = s.manta.concat(s.opciones);
        else if (act === "casitas") o = s.juguetes.slice();
        else o = s.secuencia.slice();
        return o.filter(function (id, k) { return o.indexOf(id) === k; });
    }
    function principales(act, s) { return act === "hoja" ? s.juguetes : act === "arbusto" ? s.manta : act === "casitas" ? s.juguetes : s.secuencia; }
    function respuesta(act, s) {
        if (act === "hoja") return s.escondido;
        if (act === "arbusto") return s.falta;
        if (act === "casitas") return s.juguetes.map(function (id, k) { return id + "@" + s.casas[k]; }).join("|");
        return s.secuencia.join("|");
    }
    function posRespuesta(act, s) { return act === "hoja" ? s.pos : act === "arbusto" ? s.hueco : -1; }

    // ------------------------------------------------------------------ un intento de sorteo

    function intentar(act, d, i, previo, rnd, cat, usados, flojo) {
        var n = Number(d.n) || 3, s;
        if (act === "hoja") {
            var jug = tomar(n, cat, usados, rnd);
            if (hayParecidos(jug)) return null;
            var pos = Math.floor(rnd() * n), esc = jug[pos];
            var nVis = Number(d.visibles) || 0, nOp = Number(d.opciones) || 3;
            var vis = barajar(jug.filter(function (id) { return id !== esc; }), rnd).slice(0, nVis);
            var aus = barajar(cat.filter(function (id) { return jug.indexOf(id) < 0 && !jug.some(function (j) { return parecidos(id, j); }); }), rnd).slice(0, nOp - 1 - nVis);
            if (aus.length < nOp - 1 - nVis) return null;
            s = { juguetes: jug, pos: pos, escondido: esc, opciones: barajar([esc].concat(vis, aus), rnd),
                hoja: { color: HOJAS[i % HOJAS.length], forma: uno(FORMAS_HOJA, rnd) } };
        } else if (act === "arbusto") {
            var manta = tomar(n, cat, usados, rnd);
            if (hayParecidos(manta)) return null;
            var hueco = Math.floor(rnd() * n), falta = manta[hueco];
            var otros = barajar(cat.filter(function (id) { return manta.indexOf(id) < 0 && !manta.some(function (m) { return parecidos(id, m); }); }), rnd).slice(0, 2);
            if (otros.length < 2) return null;
            s = { manta: manta, hueco: hueco, falta: falta, opciones: barajar([falta].concat(otros), rnd), nubeLarga: !!d.nubeLarga };
        } else if (act === "casitas") {
            var jc = tomar(n, cat, usados, rnd);
            if (hayParecidos(jc)) return null;
            var colores = barajar(CASAS, rnd).slice(0, n);
            // desde el desafío 3, una casita del mismo color no repite su lugar
            if (!flojo && i >= 2 && previo && previo.casas.some(function (c, k) { return colores[k] === c; })) return null;
            s = { juguetes: jc, casas: colores, plaza: desarreglo(n, rnd).map(function (k) { return jc[k]; }) };
        } else {
            var sec = tomar(n, cat, usados, rnd);
            if (hayParecidos(sec)) return null;
            s = { secuencia: sec, flores: desarreglo(n, rnd).map(function (k) { return sec[k]; }), pausaLarga: !!d.pausaLarga };
        }
        if (hayParecidos(visibles(act, s))) return null;
        if (previo && previo.actividad === act) {
            var a = principales(act, s), b = principales(act, previo);
            if (mismoConjunto(a, b)) return null;
            if (respuesta(act, s) === respuesta(act, previo)) return null;
            var pr = posRespuesta(act, s);
            if (pr >= 0 && pr === posRespuesta(act, previo) && !flojo) return null;
            if (!flojo && comunes(a, b) > 0) return null;
        }
        return s;
    }

    /**
     * Sortea el desafío i (0..3) de la actividad `act` con los datos `d` (config.retos[k].desafios[i]).
     * `previo` es el desafío anterior de la misma actividad (o null); `usados`, los objetos ya vistos en la actividad.
     */
    function sortear(act, d, i, previo, rnd, catalogo, usados) {
        rnd = rnd || Math.random;
        d = d || {};
        var cat = (catalogo && catalogo.length ? catalogo : CATALOGO).slice();
        usados = usados || [];
        for (var k = 0; k < 600; k++) {
            // los usados se prefieren evitar solo al principio: si no, un sobrante con dos parecidos bloquea el sorteo
            var s = intentar(act, d, i, previo, rnd, cat, k < 200 ? usados : [], k >= 400);
            if (s) { s.actividad = act; s.indice = i; return s; }
        }
        var r = JSON.parse(JSON.stringify(d.respaldo || null));
        if (r) { r.actividad = act; r.indice = i; r.respaldo = true; r.nubeLarga = !!d.nubeLarga; r.pausaLarga = !!d.pausaLarga; }
        return r;
    }

    /**
     * Valida un gesto del niño:
     *   hoja / arbusto  { id }          → "acierto" | "error"
     *   casitas         { id, casa }    → "acierto" | "error"   (casa = índice de la casita)
     *   danza           { id, paso }    → "acierto" | "error"   (paso = turno en la secuencia)
     */
    function validar(s, g) {
        if (!s || !g) return "error";
        var act = s.actividad;
        if (act === "hoja") return g.id === s.escondido ? "acierto" : "error";
        if (act === "arbusto") return g.id === s.falta ? "acierto" : "error";
        if (act === "casitas") return s.juguetes[g.casa] === g.id ? "acierto" : "error";
        if (act === "danza") return s.secuencia[g.paso] === g.id ? "acierto" : "error";
        return "error";
    }

    /** Revisa un desafío armado (sorteado o respaldo). Devuelve la lista de fallos. */
    function revisar(act, s, i, previo) {
        var f = [], vis;
        try { vis = visibles(act, s); } catch (e) { return ["forma inválida"]; }
        var prin = principales(act, s);
        if (prin.some(function (id, k) { return prin.indexOf(id) !== k; })) f.push("objetos repetidos");
        vis.forEach(function (id) { if (CATALOGO.indexOf(id) < 0) f.push("objeto desconocido: " + id); });
        if (hayParecidos(vis)) f.push("parecidos en pantalla");
        if (act === "hoja") {
            if (s.juguetes[s.pos] !== s.escondido) f.push("la hoja no tapa al escondido");
            if (s.opciones.indexOf(s.escondido) < 0) f.push("la respuesta no está en las opciones");
            if (s.opciones.some(function (id, k) { return s.opciones.indexOf(id) !== k; })) f.push("opciones repetidas");
        } else if (act === "arbusto") {
            if (s.manta[s.hueco] !== s.falta) f.push("el hueco no es el que falta");
            if (s.opciones.indexOf(s.falta) < 0) f.push("la respuesta no está en los arbustos");
            if (s.opciones.filter(function (id) { return s.manta.indexOf(id) >= 0; }).length !== 1) f.push("arbustos con objetos que siguen en la manta");
            if (s.opciones.length !== 3) f.push("no son 3 arbustos");
        } else if (act === "casitas") {
            if (s.casas.length !== s.juguetes.length) f.push("casitas y juguetes no cuadran");
            if (s.casas.some(function (c, k) { return s.casas.indexOf(c) !== k || CASAS.indexOf(c) < 0; })) f.push("casitas repetidas o desconocidas");
            if (s.plaza.length !== s.juguetes.length || s.plaza.some(function (id, k) { return s.juguetes[k] === id; })) f.push("la plaza deja algo en su orden");
            if (!mismoConjunto(s.plaza, s.juguetes)) f.push("la plaza no tiene los mismos juguetes");
        } else if (act === "danza") {
            if (s.secuencia.length > 3) f.push("secuencia demasiado larga");
            if (s.flores.some(function (id, k) { return s.secuencia[k] === id; })) f.push("las flores dejan algo en su orden");
            if (!mismoConjunto(s.flores, s.secuencia)) f.push("las flores no tienen los mismos juguetes");
        }
        if (previo && previo.actividad === act) {
            if (mismoConjunto(prin, principales(act, previo))) f.push("mismo conjunto que el anterior");
            if (respuesta(act, s) === respuesta(act, previo)) f.push("misma respuesta que el anterior");
        }
        return f;
    }

    var API = { CATALOGO: CATALOGO, PRACTICA: PRACTICA, PARECIDOS: PARECIDOS, CASAS: CASAS, parecidos: parecidos, sortear: sortear, validar: validar, revisar: revisar, barajar: barajar, principales: principales };
    if (typeof module !== "undefined" && module.exports) module.exports = API;
    global.ReglasParque = API;
})(typeof window !== "undefined" ? window : globalThis);
