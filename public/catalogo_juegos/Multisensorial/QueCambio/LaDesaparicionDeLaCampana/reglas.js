/**
 * ReglasFotografo — reglas puras de «La Desaparición de la Campana» (El fotógrafo mágico, 3-4 años).
 *
 * No dibuja ni habla. Sortea la partida (objetos, sitio de cada uno en el estudio, cuál desaparece, estudio, tipo de destello,
 * lado de la luz, patrón de vaivén) y decide si la foto que dispara el niño apunta al lugar vacío.
 * Todo se decide por identificadores (id del catálogo) y coordenadas lógicas de 1600×900, nunca por texto.
 * Los datos salen de config.json; aquí no hay números ni textos del juego.
 *
 *   ReglasFotografo.crearAzar(semilla)                          → función azar() determinista (0..1)
 *   ReglasFotografo.leerOpciones("?semilla=3&sala=1&flash=humo") → objeto `opciones` desde la URL
 *   ReglasFotografo.crearPartida(cfg, azar, opciones)           → { estudio, rondas:[ronda…], inicio, semilla }
 *   ReglasFotografo.crearRonda(cfg, i, azar, ctx)               → una ronda (ctx = { usados, desaparecidos, previa, forzar, usoDestello, ultimoDestello })
 *   ReglasFotografo.elegirConjunto(cfg, azar, n, pool, parecidos) → [ids]
 *   ReglasFotografo.similitud(cfg, a, b)                        → 0..3 etiquetas compartidas (cat, color, forma)
 *   ReglasFotografo.rondaDemo(cfg)                              → ronda fija del tutorial
 *   ReglasFotografo.validarFotoEscena(ronda, punto)             → ¿el visor apunta a la escena? (foto 1)
 *   ReglasFotografo.validarDisparo(ronda, punto, radio, encontrados) → resultado de la foto 2
 *   ReglasFotografo.ayuda(cfg, ronda, fallos, inactivoMs, encontrados) → pista a mostrar
 *   ReglasFotografo.revisar(cfg, ronda, previa)                 → lista de problemas de la ronda (vacía = correcta)
 *   ReglasFotografo.nombreConArt / frase / barajar
 *
 * Una ronda:
 *   { n (1..), titulo, ids:[ids = orden de objetos], objetos:[{ id, x, y, r, vaiven }], desaparecidos:[ids],
 *     huecos:[{ id, x, y, r }] (r = radio de acierto), observacionMs, segundos, parecidos:bool, parecido:número|null,
 *     fotoAuto:bool (foto 1 automática), radioHueco, casiFactor, vaivenPatron ("flota"|"mece"|"orbita"|null),
 *     destello ("flash"|"estrellas"|"humo"), destelloMs, desaparecidoMs, lado ("izq"|"der"), estudio (índice en juego.estudios),
 *     area:{x,y,w,h}, areaFoto:{x,y,w,h}, tamano (diámetro de objeto) }
 *   vaiven = null | { patron, amp, periodoMs, fase (0..2π) }
 * validarDisparo → { resultado:"acierto"|"casi"|"fallo", motivo, id, distancia, faltan, completa, penaliza }.
 * Opciones de URL: semilla, sala (estudio), flash (o destello), lado, n (ronda inicial), objetos (coma).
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
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function entre(rnd, a, b) { return a + azarDe(rnd) * (b - a); }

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

    /** Elige n objetos del grupo; con `parecidos` busca los que más se parecen entre sí (misma categoría/color/forma). */
    function elegirConjunto(cfg, rnd, n, pool, parecidos) {
        if (!parecidos) return barajar(pool, rnd).slice(0, n);
        var mejor = null;
        for (var t = 0; t < 200; t++) {
            var c = barajar(pool, rnd).slice(0, n), s = similitudTotal(cfg, c);
            if (!mejor || s > mejor.s) mejor = { c: c, s: s };
        }
        return mejor.c;
    }

    /** Sitios de la escena: n celdas distintas de una cuadrícula [cols, filas] con jitter controlado. Devuelve [{x,y}]. */
    function sortearSitios(cfg, rnd, n, cuadricula) {
        var J = juego(cfg), A = J.area, cols = cuadricula[0], filas = cuadricula[1];
        var cw = A.w / cols, ch = A.h / filas, jit = J.jitter || 0, celdas = [];
        for (var f = 0; f < filas; f++) for (var c = 0; c < cols; c++) celdas.push([c, f]);
        return barajar(celdas, rnd).slice(0, n).map(function (q) {
            return { x: Math.round(A.x + (q[0] + 0.5) * cw + entre(rnd, -jit, jit)), y: Math.round(A.y + (q[1] + 0.5) * ch + entre(rnd, -jit, jit)) };
        });
    }

    /** Vaivén suave de un objeto (o null). */
    function sortearVaiven(cfg, rnd, patron) {
        var V = juego(cfg).vaiven || {}, per = V.periodoMs || [3000, 4000];
        return { patron: patron, amp: V.amp || 12, periodoMs: Math.round(entre(rnd, per[0], per[1])), fase: azarDe(rnd) * Math.PI * 2 };
    }

    /** Elige el menos usado de `opts` que no sea el anterior (rota sin repetir seguido). */
    function rotar(opts, rnd, uso, ultimo) {
        var cand = opts.filter(function (o) { return opts.length < 2 || o !== ultimo; });
        var min = Math.min.apply(null, cand.map(function (o) { return uso[o] || 0; }));
        var menos = cand.filter(function (o) { return (uso[o] || 0) === min; });
        return elegir(menos, rnd);
    }

    /** Qué objetos desaparecen: nunca uno que ya desapareció antes; con `parecidos` prefiere los que más se confunden. */
    function elegirDesaparecidos(cfg, rnd, lista, k, previos, parecidos) {
        var cand = lista.filter(function (id) { return previos.indexOf(id) < 0; });
        if (cand.length < k) cand = lista.slice();
        var punt = cand.map(function (id) {
            var s = 0;
            if (parecidos) lista.forEach(function (o) { if (o !== id) s += similitud(cfg, id, o); });
            return { id: id, s: s + azarDe(rnd) * 0.8 };
        });
        punt.sort(function (a, b) { return b.s - a.s; });
        return (parecidos ? punt : barajar(punt, rnd)).slice(0, k).map(function (p) { return p.id; });
    }

    function ladoDe(f, J, rnd) { return f.lado || elegir(J.lados || ["der"], rnd); }

    /** Crea la ronda i (0..). ctx = { usados:[ids ya salidos], desaparecidos:[ids ya desaparecidos], previa, forzar:{…}, usoDestello, ultimoDestello }. */
    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var f = ctx.forzar || {}, J = juego(cfg), rc = (cfg.rondas || [])[i];
        if (!rc) return null;
        var todos = ids(cfg), usados = ctx.usados || [], N = rc.objetos;
        var lista;
        var fo = (f.objetos || []).filter(function (id, q, a) { return todos.indexOf(id) >= 0 && a.indexOf(id) === q; });
        if (fo.length) {
            lista = fo.slice(0, N);
            var libres = barajar(todos.filter(function (id) { return lista.indexOf(id) < 0; }), rnd);
            while (lista.length < N) lista.push(libres.shift());
        } else {
            var pool = todos.filter(function (id) { return usados.indexOf(id) < 0; });
            if (pool.length < N) {
                var prev = ctx.previa ? ctx.previa.ids : [];
                pool = todos.filter(function (id) { return prev.indexOf(id) < 0; });
            }
            if (pool.length < N) pool = todos.slice();
            // La campana (la estrella del título) solo sale a veces
            if (pool.indexOf("campana") >= 0 && pool.length > N && azarDe(rnd) >= (J.probCampana == null ? 0.3 : J.probCampana)) {
                pool = pool.filter(function (id) { return id !== "campana"; });
            }
            lista = elegirConjunto(cfg, rnd, N, pool, !!rc.parecidos);
        }
        lista = barajar(lista, rnd);
        var parecido = rc.parecidos ? similitudTotal(cfg, lista) : null;
        var sitios = sortearSitios(cfg, rnd, N, rc.cuadricula);
        var patron = rc.vaiven ? elegir((J.vaiven && J.vaiven.patrones) || ["flota"], rnd) : null;
        var r = Math.round((J.tamano || 140) / 2);
        var objetos = lista.map(function (id, q) {
            return { id: id, x: sitios[q].x, y: sitios[q].y, r: r, vaiven: patron ? sortearVaiven(cfg, rnd, patron) : null };
        });
        var desap = elegirDesaparecidos(cfg, rnd, lista, rc.desaparecen, ctx.desaparecidos || [], !!rc.parecidos);
        var huecos = objetos.filter(function (o) { return desap.indexOf(o.id) >= 0; })
            .map(function (o) { return { id: o.id, x: o.x, y: o.y, r: rc.radioHueco }; });
        var dd = (J.destellos || [{ id: "flash", ms: 900 }]), uso = ctx.usoDestello = ctx.usoDestello || {};
        var idDest = f.destello && dd.some(function (d) { return d.id === f.destello; })
            ? f.destello : rotar(dd.map(function (d) { return d.id; }), rnd, uso, ctx.ultimoDestello);
        uso[idDest] = (uso[idDest] || 0) + 1;
        ctx.ultimoDestello = idDest;
        var A = J.area || { x: 0, y: 0, w: 1600, h: 900 }, mg = Math.round((J.tamano || 140) * 0.6);
        return {
            n: i + 1, titulo: rc.titulo || "", ids: lista.slice(), objetos: objetos, desaparecidos: desap, huecos: huecos,
            observacionMs: rc.observacionMs, segundos: Math.round(rc.observacionMs / 1000),
            parecidos: !!rc.parecidos, parecido: parecido, fotoAuto: !!rc.fotoAuto,
            radioHueco: rc.radioHueco, casiFactor: J.casiFactor || 1.8, vaivenPatron: patron,
            destello: idDest, destelloMs: dd.filter(function (d) { return d.id === idDest; })[0].ms, desaparecidoMs: J.desaparecidoMs || 1200,
            lado: ladoDe(f, J, rnd), estudio: 0,
            area: { x: A.x, y: A.y, w: A.w, h: A.h },
            areaFoto: { x: A.x - mg, y: A.y - mg, w: A.w + 2 * mg, h: A.h + 2 * mg },
            tamano: J.tamano || 140
        };
    }

    function crearPartida(cfg, rnd, opciones) {
        opciones = opciones || {};
        var semilla = null;
        if (typeof rnd !== "function") {
            if (opciones.semilla != null && opciones.semilla !== "") { semilla = Number(opciones.semilla) || 0; rnd = crearAzar(semilla); }
            else rnd = Math.random;
        }
        var J = juego(cfg), estudios = J.estudios || [];
        var estudio = opciones.sala != null && opciones.sala !== "" && estudios[Number(opciones.sala)] ? Number(opciones.sala) : entero(rnd, Math.max(1, estudios.length));
        var ctx = { usados: [], desaparecidos: [], previa: null, forzar: {}, usoDestello: {}, ultimoDestello: null };
        var fl = opciones.flash || opciones.destello;
        if (fl && (J.destellos || []).some(function (d) { return d.id === fl; })) ctx.forzar.destello = fl;
        if (opciones.lado === "izq" || opciones.lado === "der") ctx.forzar.lado = opciones.lado;
        var ob = typeof opciones.objetos === "string" ? opciones.objetos.split(",") : opciones.objetos;
        var rondas = [];
        (cfg.rondas || []).forEach(function (_, i) {
            ctx.forzar.objetos = i === 0 ? ob : null;
            var r = crearRonda(cfg, i, rnd, ctx);
            if (!r) return;
            r.estudio = estudio;
            rondas.push(r);
            ctx.usados = ctx.usados.concat(r.ids);
            ctx.desaparecidos = ctx.desaparecidos.concat(r.desaparecidos);
            ctx.previa = r;
        });
        var inicio = Math.max(0, Math.min(rondas.length - 1, (Number(opciones.n) || 1) - 1));
        return { estudio: estudio, rondas: rondas, inicio: inicio, semilla: semilla };
    }

    /** Convierte «?semilla=7&sala=1&flash=humo» en `opciones`. */
    function leerOpciones(texto) {
        var o = {}, t = String(texto || "").replace(/^\?/, "");
        t.split("&").forEach(function (par) {
            if (!par) return;
            var kv = par.split("="), k = decodeURIComponent(kv[0]), v = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
            if (["semilla", "sala", "flash", "destello", "lado", "n", "objetos"].indexOf(k) >= 0) o[k] = v;
        });
        return o;
    }

    /** Ronda fija del tutorial (config.demo): 3 objetos y 1 desaparece. */
    function rondaDemo(cfg) {
        var d = cfg.demo || {}, J = juego(cfg), rc0 = (cfg.rondas || [])[0] || {};
        var lista = (d.objetos || []).slice(), pos = d.posiciones || [], r = Math.round((J.tamano || 140) / 2);
        var objetos = lista.map(function (id, q) { return { id: id, x: pos[q][0], y: pos[q][1], r: r, vaiven: null }; });
        var desap = (d.desaparecen || []).slice(), rad = d.radioHueco || rc0.radioHueco || 130;
        var A = J.area || { x: 0, y: 0, w: 1600, h: 900 }, mg = Math.round((J.tamano || 140) * 0.6);
        var dd = (J.destellos || []).filter(function (x) { return x.id === (d.destello || "flash"); })[0] || { id: "flash", ms: 900 };
        return {
            n: 0, titulo: "DEMO", ids: lista.slice(), objetos: objetos, desaparecidos: desap,
            huecos: objetos.filter(function (o) { return desap.indexOf(o.id) >= 0; }).map(function (o) { return { id: o.id, x: o.x, y: o.y, r: rad }; }),
            observacionMs: d.observacionMs || 3000, segundos: Math.round((d.observacionMs || 3000) / 1000),
            parecidos: false, parecido: null, fotoAuto: true, radioHueco: rad, casiFactor: J.casiFactor || 1.8, vaivenPatron: null,
            destello: dd.id, destelloMs: dd.ms, desaparecidoMs: J.desaparecidoMs || 1200, lado: d.lado || "der", estudio: d.estudio || 0,
            area: { x: A.x, y: A.y, w: A.w, h: A.h }, areaFoto: { x: A.x - mg, y: A.y - mg, w: A.w + 2 * mg, h: A.h + 2 * mg },
            tamano: J.tamano || 140
        };
    }

    // ------------------------------------------------------------------ validación de lo que hace el niño

    /** Foto 1: el visor apunta a la escena (dentro de areaFoto). */
    function validarFotoEscena(ronda, punto) {
        var a = ronda.areaFoto, p = punto || {};
        var dentro = p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h;
        return { resultado: dentro ? "acierto" : "fallo", motivo: dentro ? "escena" : "fuera-de-escena" };
    }

    /**
     * Foto 2: el niño dispara con el visor en `punto`. `radio` (opcional) reemplaza al radio de la ronda (ayuda imán);
     * `encontrados` = ids de huecos ya revelados. acierto = visor dentro del radio de un hueco pendiente;
     * casi = a menos de radio*casiFactor (no penaliza); fallo = foto borrosa (penaliza, se reintenta).
     */
    function validarDisparo(ronda, punto, radio, encontrados) {
        encontrados = encontrados || [];
        var rad = radio > 0 ? radio : ronda.radioHueco, p = punto || {};
        var pend = ronda.huecos.filter(function (h) { return encontrados.indexOf(h.id) < 0; });
        var fin = function (res, motivo, id, d, pen, extra) {
            var hechos = encontrados.filter(function (x) { return ronda.desaparecidos.indexOf(x) >= 0; });
            if (res === "acierto" && hechos.indexOf(id) < 0) hechos = hechos.concat(id);
            var faltan = ronda.desaparecidos.length - hechos.length;
            return { resultado: res, motivo: motivo, id: id, distancia: d, faltan: faltan, completa: faltan === 0, penaliza: pen };
        };
        var mejor = null;
        pend.forEach(function (h) {
            var d = dist(p.x, p.y, h.x, h.y);
            if (!mejor || d < mejor.d) mejor = { h: h, d: d };
        });
        if (!mejor) return fin("fallo", "sin-huecos", null, Infinity, false);
        if (mejor.d <= rad) return fin("acierto", "hueco", mejor.h.id, mejor.d, false);
        var ya = ronda.huecos.filter(function (h) { return encontrados.indexOf(h.id) >= 0 && dist(p.x, p.y, h.x, h.y) <= rad; })[0];
        if (ya) return fin("fallo", "ya-encontrado", ya.id, dist(p.x, p.y, ya.x, ya.y), false);
        if (mejor.d <= rad * (ronda.casiFactor || 1.8)) return fin("casi", "cerca", mejor.h.id, mejor.d, false);
        return fin("fallo", "borrosa", mejor.h.id, mejor.d, true);
    }

    /**
     * Pista según los fallos y la inactividad (todo sale de config.juego):
     *  nivel 0 nada; 1 brillo en los huecos pendientes; 2 además el radio de acierto crece (factorRadio);
     *  3 además el visor se imanta al hueco y se señala uno concreto.
     */
    function ayuda(cfg, ronda, fallos, inactivoMs, encontrados) {
        var J = juego(cfg), por = Number(J.erroresParaPista) || 2;
        var nivel = Math.floor((fallos || 0) / por) + ((inactivoMs || 0) >= (Number(J.ayudaMs) || 11000) ? 1 : 0);
        nivel = Math.max(0, Math.min(3, nivel));
        var pend = ronda.desaparecidos.filter(function (id) { return (encontrados || []).indexOf(id) < 0; });
        return {
            nivel: nivel,
            brillar: nivel >= 1 ? pend.slice() : [],
            factorRadio: nivel >= 2 ? (Number(J.ayudaFactorRadio) || 1.5) : 1,
            imantar: nivel >= 3,
            senalar: nivel >= 3 && pend.length ? pend[0] : null
        };
    }

    /** Problemas de una ronda (para pruebas): lista vacía = correcta. */
    function revisar(cfg, ronda, previa) {
        var fallos = [], cat = catalogo(cfg), rc = (cfg.rondas || [])[ronda.n - 1] || {}, J = juego(cfg), N = ronda.objetos.length;
        var W = (J.escena || {}).ancho || 1600, H = (J.escena || {}).alto || 900, A = J.area;
        if (N !== rc.objetos) fallos.push("objetos " + N + " en vez de " + rc.objetos);
        if (ronda.ids.length !== N) fallos.push("ids no mide " + N);
        ronda.objetos.forEach(function (o, q) {
            if (!cat[o.id]) fallos.push("id fuera del catálogo: " + o.id);
            if (ronda.ids[q] !== o.id) fallos.push("ids no coincide con objetos");
            var m = o.r + (o.vaiven ? o.vaiven.amp : 0);
            if (!(o.x - m >= 0 && o.x + m <= W && o.y - m >= 0 && o.y + m <= H)) fallos.push("objeto fuera de pantalla " + o.id);
            if (A && !(o.x >= A.x - 30 && o.x <= A.x + A.w + 30 && o.y >= A.y - 30 && o.y <= A.y + A.h + 30)) fallos.push("objeto fuera del área " + o.id);
            if (!!o.vaiven !== !!rc.vaiven) fallos.push("vaivén no corresponde a la ronda");
            if (o.vaiven && o.vaiven.patron !== ronda.vaivenPatron) fallos.push("patrón de vaivén mezclado");
        });
        if (!unicos(ronda.ids)) fallos.push("objetos repetidos");
        for (var a = 0; a < N; a++) for (var b = a + 1; b < N; b++) {
            var oa = ronda.objetos[a], ob = ronda.objetos[b];
            var min = oa.r + ob.r + (oa.vaiven ? oa.vaiven.amp : 0) + (ob.vaiven ? ob.vaiven.amp : 0);
            if (dist(oa.x, oa.y, ob.x, ob.y) < min) fallos.push("objetos solapados " + oa.id + "/" + ob.id);
        }
        if (ronda.desaparecidos.length !== rc.desaparecen) fallos.push("desaparecen " + ronda.desaparecidos.length + " en vez de " + rc.desaparecen);
        if (!unicos(ronda.desaparecidos)) fallos.push("desaparecidos repetidos");
        ronda.desaparecidos.forEach(function (id) { if (ronda.ids.indexOf(id) < 0) fallos.push("desaparecido fuera de los objetos: " + id); });
        if (ronda.huecos.length !== ronda.desaparecidos.length) fallos.push("huecos no coincide con desaparecidos");
        ronda.huecos.forEach(function (h) {
            var o = ronda.objetos.filter(function (x) { return x.id === h.id; })[0];
            if (!o || o.x !== h.x || o.y !== h.y) fallos.push("hueco no está donde estaba el objeto " + h.id);
            if (!(h.x >= 0 && h.x <= W && h.y >= 0 && h.y <= H)) fallos.push("hueco fuera de pantalla " + h.id);
            if (h.r !== rc.radioHueco || !(h.r > 0)) fallos.push("radio de hueco raro");
        });
        if (ronda.desaparecidos.length > 1) ronda.huecos.forEach(function (h, q) {
            ronda.huecos.slice(q + 1).forEach(function (g) { if (dist(h.x, h.y, g.x, g.y) < h.r) fallos.push("huecos demasiado juntos"); });
        });
        if (!(J.destellos || []).some(function (d) { return d.id === ronda.destello; })) fallos.push("destello raro " + ronda.destello);
        if ((J.lados || []).indexOf(ronda.lado) < 0) fallos.push("lado raro " + ronda.lado);
        if (!(ronda.estudio >= 0 && ronda.estudio < (J.estudios || []).length)) fallos.push("estudio fuera de rango");
        if (ronda.observacionMs !== rc.observacionMs) fallos.push("observacionMs raro");
        if (previa) {
            ronda.ids.forEach(function (id) { if (previa.ids.indexOf(id) >= 0) fallos.push("el objeto " + id + " se repite de la ronda anterior"); });
            ronda.desaparecidos.forEach(function (id) { if (previa.desaparecidos.indexOf(id) >= 0) fallos.push("desaparecido repetido " + id); });
            if (previa.destello === ronda.destello && (J.destellos || []).length > 1) fallos.push("destello repetido seguido");
        }
        return fallos;
    }

    // ------------------------------------------------------------------ textos con el nombre del objeto

    function nombreConArt(cfg, id) {
        var c = catalogo(cfg)[id] || { nombre: id, art: "el" };
        return c.art + " " + c.nombre;
    }
    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    /** Reemplaza {Obj} («La campana»), {obj}, y cualquier {clave} de `extra` ({s}, {n}, {c}, {o}, {i}, {f}, {t}…). */
    function frase(cfg, texto, id, extra) {
        var t = texto || "";
        if (id) t = t.split("{Obj}").join(mayus(nombreConArt(cfg, id))).split("{obj}").join(nombreConArt(cfg, id));
        Object.keys(extra || {}).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
        return t;
    }

    var API = {
        crearAzar: crearAzar, similitud: similitud, elegirConjunto: elegirConjunto, crearRonda: crearRonda, crearPartida: crearPartida,
        leerOpciones: leerOpciones, rondaDemo: rondaDemo, validarFotoEscena: validarFotoEscena, validarDisparo: validarDisparo,
        ayuda: ayuda, revisar: revisar, nombreConArt: nombreConArt, frase: frase, barajar: barajar
    };
    global.ReglasFotografo = API;
    if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
