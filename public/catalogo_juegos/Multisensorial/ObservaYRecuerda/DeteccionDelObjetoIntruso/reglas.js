/**
 * ReglasMuseo — reglas puras de «Detección del Objeto Intruso» (El Museo Sensorial de Recuerdos).
 *
 * No dibuja ni habla: sortea la partida (obras, intrusos, pedestales, ocultamiento, sentido de la cinta, sala y el orden de las
 * piezas de la cinta) y decide si una pieza agarrada es intrusa. Todo se decide por identificadores, nunca por el nombre del
 * archivo ni por el texto visible. Los datos salen de config.json (catálogo con categoría/color/forma y parámetros de rondas).
 *
 *   ReglasMuseo.crearPartida(cfg, rnd, params)   → { sala, rondas: [ronda…], inicio }
 *   ReglasMuseo.crearRonda(cfg, i, rnd, ctx)      → una ronda (ver campos abajo)
 *   ReglasMuseo.rondaDemo(cfg)                    → ronda fija para la demostración
 *   ReglasMuseo.validar(ronda, id)                → "intruso" | "obra"
 *   ReglasMuseo.revisar(cfg, ronda, previa)       → lista de problemas (vacía si todo está bien)
 *
 * Una ronda: { n, titulo, obras:[ids], pedestales:[índice de pedestal], xs:[x], intrusos:[ids], piezas:[{uid,id,intruso}],
 *              oculta, dir ("izq"|"der": hacia dónde se mueve la cinta), lado (de dónde entra el dron), fase, bucle, espacio,
 *              velocidad, observacionMs }.
 * Pruebas por URL (quien llama las pasa en `params`): obras, intrusos, oculta, dir, lado, sala, n.
 */
(function (global) {
    "use strict";

    var ETIQUETAS = ["cat", "color", "forma"];

    function azar(rnd) { return (typeof rnd === "function" ? rnd : Math.random)(); }
    function entero(rnd, n) { return Math.min(n - 1, Math.floor(azar(rnd) * n)); }
    function barajar(a, rnd) {
        var r = a.slice();
        for (var i = r.length - 1; i > 0; i--) { var j = entero(rnd, i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
        return r;
    }
    function elegir(a, rnd) { return a[entero(rnd, a.length)]; }
    function juego(cfg) { return (cfg && cfg.juego) || {}; }
    function catalogo(cfg) { return (cfg && cfg.catalogo) || {}; }
    function ids(cfg) { return Object.keys(catalogo(cfg)); }

    /** Cuántas etiquetas (categoría, color, forma) comparten dos objetos. */
    function similitud(cfg, a, b) {
        var ca = catalogo(cfg)[a], cb = catalogo(cfg)[b], n = 0;
        if (!ca || !cb) return 0;
        ETIQUETAS.forEach(function (k) { if (ca[k] && ca[k] === cb[k]) n++; });
        return n;
    }

    /** Elige n obras y k intrusos del grupo; con `parecidos` los intrusos se parecen (por datos) a las obras memorizadas. */
    function elegirConjunto(cfg, rnd, n, k, pool, parecidos) {
        if (!parecidos) { var m = barajar(pool, rnd); return { obras: m.slice(0, n), intrusos: m.slice(n, n + k) }; }
        var mejor = null;
        for (var t = 0; t < 120; t++) {
            var m2 = barajar(pool, rnd), obras = m2.slice(0, n), resto = m2.slice(n);
            var punt = resto.map(function (id) {
                var s = 0;
                obras.forEach(function (o) { s = Math.max(s, similitud(cfg, id, o)); });
                return { id: id, s: s };
            });
            punt.sort(function (a, b) { return b.s - a.s; });
            var elegidos = punt.slice(0, k), total = elegidos.reduce(function (s, p) { return s + p.s; }, 0);
            if (!mejor || total > mejor.total) mejor = { obras: obras, intrusos: elegidos.map(function (p) { return p.id; }), total: total };
        }
        return { obras: mejor.obras, intrusos: mejor.intrusos, parecido: mejor.total };
    }

    /** Orden de las piezas de la cinta: los intrusos nunca juntos y sin dos piezas iguales seguidas. */
    function armarPiezas(cfg, rnd, P, obras, intrusos) {
        var k = intrusos.length, n = obras.length;
        var relleno = barajar(obras, rnd);
        while (relleno.length < P - k) relleno.push(obras[entero(rnd, n)]);
        relleno = relleno.slice(0, P - k);
        var mejor = null;
        for (var t = 0; t < 120; t++) {
            var pos = [];
            var intentos = 0;
            while (pos.length < k && intentos++ < 200) {
                var c = entero(rnd, P);
                var ok = pos.every(function (q) { var d = Math.abs(q - c); return Math.min(d, P - d) >= 2; });
                if (ok) pos.push(c);
            }
            if (pos.length < k) continue;
            var rel = barajar(relleno, rnd), lista = [], r = 0, ni = 0, orden = barajar(intrusos, rnd);
            for (var i = 0; i < P; i++) {
                if (pos.indexOf(i) >= 0) lista.push({ id: orden[ni++], intruso: true });
                else lista.push({ id: rel[r++], intruso: false });
            }
            var repetidas = 0;
            for (var j = 0; j < P; j++) if (lista[j].id === lista[(j + 1) % P].id) repetidas++;
            if (!mejor || repetidas < mejor.rep) mejor = { lista: lista, rep: repetidas };
            if (repetidas === 0) break;
        }
        return mejor.lista.map(function (p, i) { return { uid: i, id: p.id, intruso: p.intruso }; });
    }

    function usadosEn(ctx) { return ctx && ctx.usados ? ctx.usados : []; }

    /** Crea la ronda i (0..). ctx = { usados:[ids ya salidos], previa:ronda anterior, forzar:{…}, bolsa:[ocultamientos] }. */
    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var f = ctx.forzar || {}, J = juego(cfg), rc = (cfg.rondas || [])[i];
        if (!rc) return null;
        var todos = ids(cfg), usados = usadosEn(ctx);
        var n = rc.obras, k = rc.intrusos;
        var obras, intrusos, parecido = null;
        var fo = (f.obras || []).filter(function (id) { return todos.indexOf(id) >= 0; });
        var fi = (f.intrusos || []).filter(function (id) { return todos.indexOf(id) >= 0 && fo.indexOf(id) < 0; });
        if (fo.length || fi.length) {
            obras = fo.slice(0, n);
            intrusos = fi.slice(0, k);
            var libres = barajar(todos.filter(function (id) { return obras.indexOf(id) < 0 && intrusos.indexOf(id) < 0; }), rnd);
            while (obras.length < n) obras.push(libres.shift());
            while (intrusos.length < k) intrusos.push(libres.shift());
        } else {
            var pool = todos.filter(function (id) { return usados.indexOf(id) < 0; });
            if (pool.length < n + k) {
                var prev = ctx.previa ? ctx.previa.obras.concat(ctx.previa.intrusos) : [];
                pool = todos.filter(function (id) { return prev.indexOf(id) < 0; });
            }
            if (pool.length < n + k) pool = todos.slice();
            var c = elegirConjunto(cfg, rnd, n, k, pool, !!rc.parecidos);
            obras = c.obras; intrusos = c.intrusos; parecido = c.parecido == null ? null : c.parecido;
        }
        var slots = (J.pedestales || []).length;
        var elegidosSlots = barajar(Array.apply(null, { length: slots }).map(function (_, q) { return q; }), rnd).slice(0, n).sort(function (a, b) { return a - b; });
        var orden = barajar(obras.map(function (_, q) { return q; }), rnd);
        var ordenObras = orden.map(function (q) { return obras[q]; });
        var oculta = f.oculta;
        if (!oculta) {
            var bolsa = ctx.bolsa && ctx.bolsa.length ? ctx.bolsa : barajar(J.ocultamientos || ["apagon"], rnd);
            oculta = bolsa.shift();
            if (ctx.bolsa && !ctx.bolsa.length) {
                // la bolsa se rellena sin empezar por el ocultamiento que acaba de salir
                var otra = barajar(J.ocultamientos || ["apagon"], rnd);
                if (otra.length > 1 && otra[0] === oculta) otra.push(otra.shift());
                ctx.bolsa.push.apply(ctx.bolsa, otra);
            }
        }
        var dir = f.dir || elegir(J.direcciones || ["der"], rnd);
        var lado = f.lado || elegir(J.lados || ["der"], rnd);
        var P = rc.piezas, esp = rc.espacio;
        var bucle = Math.max(P * esp, Number(J.bucleMinimo) || 0);
        var piezas = armarPiezas(cfg, rnd, P, obras, intrusos);
        return {
            n: i + 1, titulo: rc.titulo, obras: ordenObras, pedestales: elegidosSlots.slice(), xs: elegidosSlots.map(function (q) { return J.pedestales[q]; }),
            intrusos: intrusos, piezas: piezas, oculta: oculta, dir: dir, lado: lado,
            fase: azar(rnd) * bucle, bucle: bucle, espacio: bucle / P, velocidad: rc.velocidad, observacionMs: rc.observacionMs,
            parecidos: !!rc.parecidos, parecido: parecido, segundos: Math.round(rc.observacionMs / 1000)
        };
    }

    function crearPartida(cfg, rnd, params) {
        params = params || {};
        var J = juego(cfg), salas = J.salas || [];
        var sala = params.sala != null && params.sala !== "" && salas[Number(params.sala)] ? Number(params.sala) : entero(rnd, Math.max(1, salas.length));
        var ctx = { usados: [], previa: null, bolsa: barajar(J.ocultamientos || ["apagon"], rnd), forzar: {} };
        if (params.oculta && (J.ocultamientos || []).indexOf(params.oculta) >= 0) ctx.forzar.oculta = params.oculta;
        if (params.dir === "izq" || params.dir === "der") ctx.forzar.dir = params.dir;
        if (params.lado === "izq" || params.lado === "der") ctx.forzar.lado = params.lado;
        var rondas = [];
        (cfg.rondas || []).forEach(function (_, i) {
            ctx.forzar.obras = i === 0 ? params.obras : null;
            ctx.forzar.intrusos = i === 0 ? params.intrusos : null;
            var r = crearRonda(cfg, i, rnd, ctx);
            if (!r) return;
            r.sala = sala;
            rondas.push(r);
            ctx.usados = ctx.usados.concat(r.obras, r.intrusos);
            ctx.previa = r;
        });
        var inicio = Math.max(0, Math.min(rondas.length - 1, (Number(params.n) || 1) - 1));
        return { sala: sala, rondas: rondas, inicio: inicio };
    }

    /** Ronda fija de la demostración (config.demo): pocas obras, una pieza intrusa y una cinta corta. */
    function rondaDemo(cfg) {
        var d = cfg.demo || {}, J = juego(cfg);
        var relleno = d.relleno || [], intr = d.intrusos || [];
        var lista = relleno.slice(), pos = Math.min(2, lista.length);
        lista.splice(pos, 0, intr[0]);
        var P = lista.length, bucle = Math.max(P * (d.espacio || 300), Number(J.bucleMinimo) || 0);
        var peds = [2, 4].slice(0, (d.obras || []).length);
        var xs = peds.map(function (q) { return (J.pedestales || [])[q]; });
        return {
            n: 0, titulo: "DEMO", obras: (d.obras || []).slice(), pedestales: peds, xs: xs,
            intrusos: intr.slice(0, 1), oculta: d.oculta || "apagon", dir: d.dir || "der", lado: d.lado || "der", sala: d.sala || 0,
            piezas: lista.map(function (id, i) { return { uid: i, id: id, intruso: id === intr[0] }; }),
            fase: 0, bucle: bucle, espacio: bucle / P, velocidad: d.velocidad || 120, observacionMs: d.observacionMs || 3000,
            segundos: Math.round((d.observacionMs || 3000) / 1000)
        };
    }

    function validar(ronda, id) {
        return ronda && ronda.intrusos && ronda.intrusos.indexOf(id) >= 0 ? "intruso" : "obra";
    }

    /** Problemas de una ronda (para pruebas): lista vacía = correcta. */
    function revisar(cfg, ronda, previa) {
        var fallos = [], cat = catalogo(cfg), rc = (cfg.rondas || [])[ronda.n - 1] || {}, J = juego(cfg);
        var unicos = function (a) { return a.filter(function (x, q) { return a.indexOf(x) === q; }).length === a.length; };
        ronda.obras.concat(ronda.intrusos).forEach(function (id) { if (!cat[id]) fallos.push("id fuera del catálogo: " + id); });
        if (ronda.obras.length !== rc.obras) fallos.push("obras " + ronda.obras.length + " en vez de " + rc.obras);
        if (ronda.intrusos.length !== rc.intrusos) fallos.push("intrusos " + ronda.intrusos.length + " en vez de " + rc.intrusos);
        if (!unicos(ronda.obras)) fallos.push("obras repetidas");
        if (!unicos(ronda.intrusos)) fallos.push("intrusos repetidos");
        ronda.intrusos.forEach(function (id) { if (ronda.obras.indexOf(id) >= 0) fallos.push("el intruso " + id + " está entre las obras memorizadas"); });
        if (!unicos(ronda.pedestales)) fallos.push("pedestales repetidos");
        ronda.pedestales.forEach(function (q) { if (q < 0 || q >= (J.pedestales || []).length) fallos.push("pedestal fuera de rango " + q); });
        if (ronda.piezas.length !== rc.piezas) fallos.push("piezas " + ronda.piezas.length + " en vez de " + rc.piezas);
        var marcadas = ronda.piezas.filter(function (p) { return p.intruso; });
        if (marcadas.length !== ronda.intrusos.length) fallos.push("piezas intrusas " + marcadas.length);
        marcadas.forEach(function (p) { if (ronda.intrusos.indexOf(p.id) < 0) fallos.push("pieza intrusa no declarada " + p.id); });
        ronda.intrusos.forEach(function (id) { if (ronda.piezas.filter(function (p) { return p.id === id; }).length !== 1) fallos.push("el intruso " + id + " debe salir una vez en la cinta"); });
        ronda.piezas.forEach(function (p) {
            if (!p.intruso && ronda.obras.indexOf(p.id) < 0) fallos.push("pieza " + p.id + " no es obra memorizada ni intrusa");
        });
        ronda.obras.forEach(function (id) { if (!ronda.piezas.some(function (p) { return p.id === id; })) fallos.push("la obra " + id + " no sale en la cinta"); });
        ["apagon", "cortina", "niebla"].indexOf(ronda.oculta) < 0 && fallos.push("ocultamiento raro " + ronda.oculta);
        if (ronda.dir !== "izq" && ronda.dir !== "der") fallos.push("sentido raro " + ronda.dir);
        if (previa) ronda.obras.forEach(function (id) { if (previa.obras.indexOf(id) >= 0) fallos.push("la obra " + id + " se repite de la ronda anterior"); });
        for (var i = 0; i < ronda.piezas.length; i++) {
            if (ronda.piezas[i].intruso && ronda.piezas[(i + 1) % ronda.piezas.length].intruso) fallos.push("dos intrusos seguidos");
        }
        return fallos;
    }

    // ------------------------------------------------------------------ textos con el nombre del objeto

    function nombreConArt(cfg, id) {
        var c = catalogo(cfg)[id] || { nombre: id, art: "el" };
        return c.art + " " + c.nombre;
    }
    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    /** Reemplaza {Obj} («El tambor»), {obj}, {s}, {n}, {i}, {o}… */
    function frase(cfg, texto, id, extra) {
        var t = texto || "";
        if (id) t = t.split("{Obj}").join(mayus(nombreConArt(cfg, id))).split("{obj}").join(nombreConArt(cfg, id));
        Object.keys(extra || {}).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
        return t;
    }

    var API = {
        similitud: similitud, elegirConjunto: elegirConjunto, armarPiezas: armarPiezas, crearRonda: crearRonda, crearPartida: crearPartida,
        rondaDemo: rondaDemo, validar: validar, revisar: revisar, nombreConArt: nombreConArt, frase: frase, barajar: barajar
    };
    global.ReglasMuseo = API;
    if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
