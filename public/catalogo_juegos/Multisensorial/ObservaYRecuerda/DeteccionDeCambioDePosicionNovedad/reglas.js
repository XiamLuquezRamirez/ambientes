/**
 * ReglasCarrusel — reglas puras de «Detección de Cambio de Posición (novedad)» (Carrusel del museo, 5-6 años).
 *
 * No dibuja ni habla. Sortea la partida (obras, puestos del carrusel, qué obras se intercambian, ocultamiento, sentido de giro,
 * sala y lado de entrada de la luz) y decide si lo que toca/arrastra el niño es una obra que cambió de lugar.
 * Todo se decide por identificadores (id del catálogo y número de puesto), nunca por texto ni por nombre de archivo.
 * Los datos salen de config.json; aquí no hay números ni textos del juego.
 *
 *   ReglasCarrusel.crearAzar(semilla)                       → función azar() determinista (0..1)
 *   ReglasCarrusel.leerOpciones("?semilla=3&sala=1")        → objeto `opciones` desde la URL
 *   ReglasCarrusel.crearPartida(cfg, azar, opciones)        → { sala, rondas:[ronda…], inicio, semilla }
 *   ReglasCarrusel.crearRonda(cfg, i, azar, ctx)            → una ronda (ctx = { usados, previa, forzar, usoOculta })
 *   ReglasCarrusel.elegirConjunto(cfg, azar, n, pool, parecidos) → [ids]
 *   ReglasCarrusel.similitud(cfg, a, b)                     → 0..3 etiquetas compartidas (cat, color, forma)
 *   ReglasCarrusel.rondaDemo(cfg)                           → ronda fija del tutorial
 *   ReglasCarrusel.validar(ronda, id, encontradas)          → resultado de TOCAR una obra
 *   ReglasCarrusel.validarColocacion(ronda, id, puesto, encontradas) → resultado de SOLTAR una obra en un puesto
 *   ReglasCarrusel.ayuda(cfg, ronda, fallos, inactivoMs, encontradas) → pista a mostrar
 *   ReglasCarrusel.revisar(cfg, ronda, previa)              → lista de problemas de la ronda (vacía = correcta)
 *   ReglasCarrusel.pareja(ronda, id) / puestoInicial / puestoFinal / frase / nombreConArt
 *
 * Una ronda:
 *   { n (1..), titulo, puestos (N), inicial:[id por puesto 0..N-1], final:[id por puesto tras el apagón],
 *     angulos:[grados del puesto i = i*360/N], cambiadas:[ids cuyo puesto difiere], intercambios:[[puestoA,puestoB]…],
 *     paresObras:[[idA,idB]…] (ids tal como estaban en `inicial`), obras:[ids = inicial], parecidos:bool, parecido:número|null,
 *     oculta ("apagon"|"cortina"|"niebla"), ocultamientoMs, sentido ("horario"|"antihorario"), giroDir (+1|-1),
 *     velocidadGiro (grados/s, siempre positiva), fase (grados de arranque), observacionMs, segundos, lado ("izq"|"der"),
 *     sala (índice en juego.salas) }
 * validar/validarColocacion → { resultado:"acierto"|"ya-estaba-bien"|"error", motivo, id, faltan, completa, penaliza }.
 * Opciones de URL: semilla, sala, oculta (u ocultamiento), sentido (o dir), lado, n (ronda inicial), obras (coma).
 */
(function (global) {
    "use strict";

    var ETIQUETAS = ["cat", "color", "forma"];

    function azarDe(rnd) { return typeof rnd === "function" ? rnd() : Math.random(); }
    function entero(rnd, n) { return Math.min(n - 1, Math.floor(azarDe(rnd) * n)); }
    function barajar(a, rnd) {
        var r = a.slice();
        for (var i = r.length - 1; i > 0; i--) { var j = entero(rnd, i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
        return r;
    }
    function elegir(a, rnd) { return a[entero(rnd, a.length)]; }
    function juego(cfg) { return (cfg && cfg.juego) || {}; }
    function catalogo(cfg) { return (cfg && cfg.catalogo) || {}; }
    function ids(cfg) { return Object.keys(catalogo(cfg)); }
    function unicos(a) { return a.filter(function (x, q) { return a.indexOf(x) === q; }).length === a.length; }

    /** Generador determinista (mulberry32). */
    function crearAzar(semilla) {
        var s = (Number(semilla) || 0) >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            var t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** Cuántas etiquetas (categoría, color, forma) comparten dos objetos. */
    function similitud(cfg, a, b) {
        var ca = catalogo(cfg)[a], cb = catalogo(cfg)[b], n = 0;
        if (!ca || !cb) return 0;
        ETIQUETAS.forEach(function (k) { if (ca[k] && ca[k] === cb[k]) n++; });
        return n;
    }

    function similitudTotal(cfg, lista) {
        var s = 0;
        for (var i = 0; i < lista.length; i++) for (var j = i + 1; j < lista.length; j++) s += similitud(cfg, lista[i], lista[j]);
        return s;
    }

    /** Elige n obras del grupo; con `parecidos` busca las que más se parecen entre sí (misma categoría/color/forma). */
    function elegirConjunto(cfg, rnd, n, pool, parecidos) {
        if (!parecidos) return barajar(pool, rnd).slice(0, n);
        var mejor = null;
        for (var t = 0; t < 200; t++) {
            var c = barajar(pool, rnd).slice(0, n), s = similitudTotal(cfg, c);
            if (!mejor || s > mejor.s) mejor = { c: c, s: s };
        }
        return mejor.c;
    }

    /** Elige `k` pares de puestos sin solaparse. Con `parecidos` prefiere intercambiar obras que se confunden. */
    function elegirIntercambios(cfg, rnd, inicial, k, parecidos) {
        var N = inicial.length, pares = [];
        if (!parecidos) {
            var orden = barajar(inicial.map(function (_, q) { return q; }), rnd);
            for (var i = 0; i < k; i++) pares.push([orden[2 * i], orden[2 * i + 1]].sort(function (a, b) { return a - b; }));
        } else {
            var cand = [];
            for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) cand.push({ p: [a, b], s: similitud(cfg, inicial[a], inicial[b]) + azarDe(rnd) * 0.5 });
            cand.sort(function (x, y) { return y.s - x.s; });
            var usados = [];
            cand.forEach(function (c) {
                if (pares.length >= k || usados.indexOf(c.p[0]) >= 0 || usados.indexOf(c.p[1]) >= 0) return;
                pares.push(c.p); usados.push(c.p[0], c.p[1]);
            });
        }
        return barajar(pares, rnd);
    }

    function aplicar(inicial, intercambios) {
        var f = inicial.slice();
        intercambios.forEach(function (p) { var t = f[p[0]]; f[p[0]] = f[p[1]]; f[p[1]] = t; });
        return f;
    }

    /** Elige el ocultamiento de la ronda: nunca el anterior y, entre los demás, el menos usado hasta ahora. */
    function elegirOculta(J, rnd, ctx) {
        var opts = J.ocultamientos || ["apagon"];
        var uso = ctx.usoOculta = ctx.usoOculta || {};
        var cand = opts.filter(function (o) { return opts.length < 2 || o !== ctx.ultimaOculta; });
        var min = Math.min.apply(null, cand.map(function (o) { return uso[o] || 0; }));
        var menos = cand.filter(function (o) { return (uso[o] || 0) === min; });
        var o = elegir(menos, rnd);
        uso[o] = (uso[o] || 0) + 1;
        ctx.ultimaOculta = o;
        return o;
    }

    /** Crea la ronda i (0..). ctx = { usados:[ids ya salidos], previa, forzar:{…}, usoOculta, ultimaOculta }. */
    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var f = ctx.forzar || {}, J = juego(cfg), rc = (cfg.rondas || [])[i];
        if (!rc) return null;
        var todos = ids(cfg), usados = ctx.usados || [], N = rc.puestos;
        var inicial;
        var fo = (f.obras || []).filter(function (id, q, a) { return todos.indexOf(id) >= 0 && a.indexOf(id) === q; });
        if (fo.length) {
            inicial = fo.slice(0, N);
            var libres = barajar(todos.filter(function (id) { return inicial.indexOf(id) < 0; }), rnd);
            while (inicial.length < N) inicial.push(libres.shift());
            inicial = barajar(inicial, rnd);
        } else {
            var pool = todos.filter(function (id) { return usados.indexOf(id) < 0; });
            if (pool.length < N) {
                var prev = ctx.previa ? ctx.previa.inicial : [];
                pool = todos.filter(function (id) { return prev.indexOf(id) < 0; });
            }
            if (pool.length < N) pool = todos.slice();
            inicial = barajar(elegirConjunto(cfg, rnd, N, pool, !!rc.parecidos), rnd);
        }
        var parecido = rc.parecidos ? similitudTotal(cfg, inicial) : null;
        var intercambios = elegirIntercambios(cfg, rnd, inicial, rc.intercambios, !!rc.parecidos);
        var final = aplicar(inicial, intercambios);
        var cambiadas = inicial.filter(function (id, q) { return final[q] !== id; });
        var oculta = f.oculta || elegirOculta(J, rnd, ctx);
        if (f.oculta) { ctx.ultimaOculta = f.oculta; }
        var sentido = f.sentido || elegir(J.sentidos || ["horario"], rnd);
        var lado = f.lado || elegir(J.lados || ["der"], rnd);
        return {
            n: i + 1, titulo: rc.titulo, puestos: N, inicial: inicial, final: final, obras: inicial.slice(),
            angulos: inicial.map(function (_, q) { return q * 360 / N; }),
            cambiadas: cambiadas, intercambios: intercambios,
            paresObras: intercambios.map(function (p) { return [inicial[p[0]], inicial[p[1]]]; }),
            parecidos: !!rc.parecidos, parecido: parecido,
            oculta: oculta, ocultamientoMs: (J.ocultamientoMs || {})[oculta] || 2000,
            sentido: sentido, giroDir: sentido === "antihorario" ? -1 : 1,
            velocidadGiro: rc.velocidadGiro, fase: azarDe(rnd) * 360,
            observacionMs: rc.observacionMs, segundos: Math.round(rc.observacionMs / 1000), lado: lado, sala: 0
        };
    }

    function crearPartida(cfg, rnd, opciones) {
        opciones = opciones || {};
        var semilla = null;
        if (typeof rnd !== "function") {
            if (opciones.semilla != null && opciones.semilla !== "") { semilla = Number(opciones.semilla) || 0; rnd = crearAzar(semilla); }
            else rnd = Math.random;
        }
        var J = juego(cfg), salas = J.salas || [];
        var sala = opciones.sala != null && opciones.sala !== "" && salas[Number(opciones.sala)] ? Number(opciones.sala) : entero(rnd, Math.max(1, salas.length));
        var ctx = { usados: [], previa: null, forzar: {}, usoOculta: {}, ultimaOculta: null };
        var oc = opciones.oculta || opciones.ocultamiento;
        if (oc && (J.ocultamientos || []).indexOf(oc) >= 0) ctx.forzar.oculta = oc;
        var se = opciones.sentido || opciones.dir;
        if (se && (J.sentidos || []).indexOf(se) >= 0) ctx.forzar.sentido = se;
        if (opciones.lado === "izq" || opciones.lado === "der") ctx.forzar.lado = opciones.lado;
        var ob = typeof opciones.obras === "string" ? opciones.obras.split(",") : opciones.obras;
        var rondas = [];
        (cfg.rondas || []).forEach(function (_, i) {
            ctx.forzar.obras = i === 0 ? ob : null;
            var r = crearRonda(cfg, i, rnd, ctx);
            if (!r) return;
            r.sala = sala;
            rondas.push(r);
            ctx.usados = ctx.usados.concat(r.inicial);
            ctx.previa = r;
        });
        var inicio = Math.max(0, Math.min(rondas.length - 1, (Number(opciones.n) || 1) - 1));
        return { sala: sala, rondas: rondas, inicio: inicio, semilla: semilla };
    }

    /** Convierte «?semilla=7&sala=1&oculta=niebla» en `opciones`. */
    function leerOpciones(texto) {
        var o = {}, t = String(texto || "").replace(/^\?/, "");
        t.split("&").forEach(function (par) {
            if (!par) return;
            var kv = par.split("="), k = decodeURIComponent(kv[0]), v = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
            if (["semilla", "sala", "oculta", "ocultamiento", "sentido", "dir", "lado", "n", "obras"].indexOf(k) >= 0) o[k] = v;
        });
        return o;
    }

    /** Ronda fija del tutorial (config.demo): 3 obras y 1 intercambio. */
    function rondaDemo(cfg) {
        var d = cfg.demo || {}, J = juego(cfg);
        var inicial = (d.obras || []).slice(), N = inicial.length;
        var intercambios = (d.intercambios || []).map(function (p) { return p.slice(); });
        var final = aplicar(inicial, intercambios);
        var sentido = d.sentido || "horario", oculta = d.oculta || "apagon";
        return {
            n: 0, titulo: "DEMO", puestos: N, inicial: inicial, final: final, obras: inicial.slice(),
            angulos: inicial.map(function (_, q) { return q * 360 / N; }),
            cambiadas: inicial.filter(function (id, q) { return final[q] !== id; }), intercambios: intercambios,
            paresObras: intercambios.map(function (p) { return [inicial[p[0]], inicial[p[1]]]; }),
            parecidos: false, parecido: null, oculta: oculta, ocultamientoMs: (J.ocultamientoMs || {})[oculta] || 2000,
            sentido: sentido, giroDir: sentido === "antihorario" ? -1 : 1, velocidadGiro: d.velocidadGiro || 12, fase: d.fase || 0,
            observacionMs: d.observacionMs || 3000, segundos: Math.round((d.observacionMs || 3000) / 1000),
            lado: d.lado || "der", sala: d.sala || 0
        };
    }

    // ------------------------------------------------------------------ validación de lo que hace el niño

    function puestoInicial(ronda, id) { return ronda.inicial.indexOf(id); }
    function puestoFinal(ronda, id) { return ronda.final.indexOf(id); }
    /** La otra obra con la que `id` se intercambió (o null si no cambió). */
    function pareja(ronda, id) {
        for (var i = 0; i < ronda.paresObras.length; i++) {
            var p = ronda.paresObras[i];
            if (p[0] === id) return p[1];
            if (p[1] === id) return p[0];
        }
        return null;
    }

    function resultado(ronda, res, motivo, id, encontradas, penaliza) {
        var hechas = (encontradas || []).filter(function (x) { return ronda.cambiadas.indexOf(x) >= 0; });
        if (res === "acierto" && hechas.indexOf(id) < 0) hechas = hechas.concat(id);
        var faltan = ronda.cambiadas.length - hechas.length;
        return { resultado: res, motivo: motivo, id: id, faltan: faltan, completa: faltan === 0, penaliza: penaliza };
    }

    /** El niño TOCA una obra. `encontradas` = ids ya devueltos a su sitio en esta ronda. */
    function validar(ronda, id, encontradas) {
        if (typeof id === "object" && id) id = id.id;
        encontradas = encontradas || [];
        if (!ronda || ronda.inicial.indexOf(id) < 0) return resultado(ronda || { cambiadas: [] }, "error", "desconocida", id, encontradas, true);
        if (ronda.cambiadas.indexOf(id) < 0) return resultado(ronda, "ya-estaba-bien", "no-cambio", id, encontradas, true);
        if (encontradas.indexOf(id) >= 0) return resultado(ronda, "error", "repetida", id, encontradas, false);
        return resultado(ronda, "acierto", "cambio", id, encontradas, false);
    }

    /** El niño SUELTA la obra `id` en el puesto `puesto`: acierta si es el puesto donde estaba al principio. */
    function validarColocacion(ronda, id, puesto, encontradas) {
        encontradas = encontradas || [];
        if (ronda.inicial.indexOf(id) < 0) return resultado(ronda, "error", "desconocida", id, encontradas, true);
        if (ronda.cambiadas.indexOf(id) < 0) return resultado(ronda, "ya-estaba-bien", "no-cambio", id, encontradas, true);
        if (encontradas.indexOf(id) >= 0) return resultado(ronda, "error", "repetida", id, encontradas, false);
        if (puestoInicial(ronda, id) !== puesto) return resultado(ronda, "error", "puesto-equivocado", id, encontradas, true);
        return resultado(ronda, "acierto", "cambio", id, encontradas, false);
    }

    /**
     * Pista según los fallos y la inactividad (todo sale de config.juego):
     *  nivel 0 nada; 1 frenar el carrusel; 2 además destacar los puestos que cambiaron; 3 además señalar una obra concreta.
     */
    function ayuda(cfg, ronda, fallos, inactivoMs, encontradas) {
        var J = juego(cfg), por = Number(J.erroresParaPista) || 2;
        var nivel = Math.floor((fallos || 0) / por) + ((inactivoMs || 0) >= (Number(J.ayudaMs) || 11000) ? 1 : 0);
        nivel = Math.max(0, Math.min(3, nivel));
        var pend = ronda.cambiadas.filter(function (id) { return (encontradas || []).indexOf(id) < 0; });
        return {
            nivel: nivel,
            factorGiro: nivel >= 1 ? (Number(J.ayudaFactorGiro) || 0.5) : 1,
            destacarPuestos: nivel >= 2 ? pend.map(function (id) { return puestoFinal(ronda, id); }) : [],
            senalar: nivel >= 3 && pend.length ? pend[0] : null
        };
    }

    /** Problemas de una ronda (para pruebas): lista vacía = correcta. */
    function revisar(cfg, ronda, previa) {
        var fallos = [], cat = catalogo(cfg), rc = (cfg.rondas || [])[ronda.n - 1] || {}, J = juego(cfg), N = ronda.puestos;
        if (N !== rc.puestos) fallos.push("puestos " + N + " en vez de " + rc.puestos);
        if (ronda.inicial.length !== N || ronda.final.length !== N) fallos.push("inicial/final no miden " + N);
        ronda.inicial.forEach(function (id) { if (!cat[id]) fallos.push("id fuera del catálogo: " + id); });
        if (!unicos(ronda.inicial)) fallos.push("obras repetidas");
        if (ronda.final.slice().sort().join() !== ronda.inicial.slice().sort().join()) fallos.push("final no es una permutación de inicial");
        if (ronda.final.join() === ronda.inicial.join()) fallos.push("el orden final es igual al inicial");
        if (ronda.intercambios.length !== rc.intercambios) fallos.push("intercambios " + ronda.intercambios.length + " en vez de " + rc.intercambios);
        var tocados = [];
        ronda.intercambios.forEach(function (p) {
            if (p.length !== 2 || p[0] === p[1] || p[0] < 0 || p[1] < 0 || p[0] >= N || p[1] >= N) fallos.push("intercambio inválido " + JSON.stringify(p));
            else if (ronda.inicial[p[0]] === ronda.inicial[p[1]]) fallos.push("intercambio de obras iguales");
            tocados.push(p[0], p[1]);
        });
        if (!unicos(tocados)) fallos.push("intercambios solapados");
        if (aplicar(ronda.inicial, ronda.intercambios).join() !== ronda.final.join()) fallos.push("final no corresponde a los intercambios");
        var dif = ronda.inicial.filter(function (id, q) { return ronda.final[q] !== id; });
        if (!ronda.cambiadas.length) fallos.push("cambiadas vacío");
        if (dif.slice().sort().join() !== ronda.cambiadas.slice().sort().join()) fallos.push("cambiadas no coincide con la diferencia de puestos");
        if (ronda.cambiadas.length !== 2 * ronda.intercambios.length) fallos.push("cambiadas debería tener " + 2 * ronda.intercambios.length);
        if ((J.ocultamientos || []).indexOf(ronda.oculta) < 0) fallos.push("ocultamiento raro " + ronda.oculta);
        if ((J.sentidos || []).indexOf(ronda.sentido) < 0) fallos.push("sentido raro " + ronda.sentido);
        if (ronda.velocidadGiro !== rc.velocidadGiro || !(ronda.velocidadGiro > 0)) fallos.push("velocidad de giro rara");
        if (!(ronda.sala >= 0 && ronda.sala < (J.salas || []).length)) fallos.push("sala fuera de rango");
        if (previa) ronda.inicial.forEach(function (id) { if (previa.inicial.indexOf(id) >= 0) fallos.push("la obra " + id + " se repite de la ronda anterior"); });
        return fallos;
    }

    // ------------------------------------------------------------------ textos con el nombre del objeto

    function nombreConArt(cfg, id) {
        var c = catalogo(cfg)[id] || { nombre: id, art: "el" };
        return c.art + " " + c.nombre;
    }
    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    /** Reemplaza {Obj} («La campana»), {obj}, y cualquier {clave} de `extra` ({s}, {n}, {c}, {o}…). */
    function frase(cfg, texto, id, extra) {
        var t = texto || "";
        if (id) t = t.split("{Obj}").join(mayus(nombreConArt(cfg, id))).split("{obj}").join(nombreConArt(cfg, id));
        Object.keys(extra || {}).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
        return t;
    }

    var API = {
        crearAzar: crearAzar, similitud: similitud, elegirConjunto: elegirConjunto, crearRonda: crearRonda, crearPartida: crearPartida,
        leerOpciones: leerOpciones, rondaDemo: rondaDemo, validar: validar, validarColocacion: validarColocacion, ayuda: ayuda,
        revisar: revisar, pareja: pareja, puestoInicial: puestoInicial, puestoFinal: puestoFinal,
        nombreConArt: nombreConArt, frase: frase, barajar: barajar
    };
    global.ReglasCarrusel = API;
    if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
