/**
 * ReglasEscondite — reglas puras de «¿Cuál Objeto se Escondió y Falta?» (Multisensorial, Observa y recuerda: «El gran escondite»).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos, cuáles se esconden, dónde se esconde cada uno, escondites y su orden,
 * ocultamiento, disposición del estante) y decide si un objeto que el niño lleva al hueco es el que faltaba. Todo por identificadores
 * del catálogo; ningún número ni texto del juego vive aquí (salen de config.json → juego / catalogo).
 *
 * Coordenadas normalizadas 0..1 del mundo de diseño (x ancho, y alto). dx se multiplica por `juego.aspecto` (16/9) al medir distancias.
 *
 *   ReglasEscondite.crearAzar(semilla)                  → azar() determinista 0..1 (mulberry32)
 *   ReglasEscondite.leerOpciones("?semilla=7&n=2")      → opciones desde la URL (ver abajo)
 *   ReglasEscondite.parametrosNivel(cfg, nivel)         → { nivel, aspecto, ayudaMs, ayudaRepetirMs, erroresParaPista, radioHueco }
 *   ReglasEscondite.crearPartida(cfg, opciones, nivel)  → { nivel, escenario, rondas:[ronda…], inicio, semilla, params }
 *   ReglasEscondite.rondaDemo(cfg)                      → ronda fija del tutorial
 *   ReglasEscondite.validar(cfg, ronda, previa)         → [problemas] de una ronda (vacío = correcta)
 *   ReglasEscondite.validarPartida(cfg, partida)        → [problemas] de toda la partida
 *   ReglasEscondite.evaluar(ronda, id)                  → { ok, hueco:índice del estante|-1, motivo:"falta"|"no_estaba" }
 *   ReglasEscondite.estrellas(errores)                  → 1..3 estrellas de una ronda (sin castigo: solo ánimo)
 *   ReglasEscondite.crearEstadoAyuda(params) · registrarIntento · registrarActividad · ayuda · ayudaDada
 *
 * Una ronda:
 *   { n, titulo, escenario, oculta ("cortina"|"humo"|"niebla"), entrada ("lados"|"arriba"), disp ("fila"|"arco"|"zigzag"),
 *     obras:[ids en orden de hueco], huecos:[{id,x,y,fase}], faltantes:[ids], faltHueco:[índices en huecos],
 *     escondites:[{i,tipo,x,y,flip,contenido:id|null,rol:"faltante"|"senuelo"|"vacio"}],
 *     observacionMs, parecidos:bool, parecido:número|null (suma de etiquetas compartidas señuelo↔faltante) }
 *
 * Opciones de URL: obras=a,b,c  faltantes=x,y  escenario=0|1|2 (o id)  oculta=cortina|humo|niebla  disp=fila|arco|zigzag
 *   semilla=7  n=1..4 (ronda inicial)  final=1  sindemo=1.   obras/faltantes se aplican SOLO a la ronda inicial.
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
    function mezclar(base, extra) { var r = {}, k; for (k in base) r[k] = base[k]; for (k in (extra || {})) r[k] = extra[k]; return r; }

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

    function lista(v) { return String(v || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }

    /** Lee las opciones de prueba desde una URL ("?a=1&b=2", "a=1" o un URLSearchParams). */
    function leerOpciones(query) {
        var p = {};
        if (query && typeof query === "object" && typeof query.get === "function") p = { get: function (k) { return query.get(k); } };
        else {
            var q = String(query || "").replace(/^\?/, ""), mapa = {};
            q.split("&").forEach(function (par) {
                if (!par) return;
                var i = par.indexOf("="), k = decodeURIComponent(i < 0 ? par : par.slice(0, i)), v = i < 0 ? "" : decodeURIComponent(par.slice(i + 1).replace(/\+/g, " "));
                mapa[k] = v;
            });
            p = { get: function (k) { return Object.prototype.hasOwnProperty.call(mapa, k) ? mapa[k] : null; } };
        }
        var o = {};
        var obras = lista(p.get("obras")), falt = lista(p.get("faltantes"));
        if (obras.length) o.obras = obras;
        if (falt.length) o.faltantes = falt;
        var esc = p.get("escenario");
        if (esc !== null && esc !== "") o.escenario = /^\d+$/.test(esc) ? Number(esc) : esc;
        var oc = p.get("oculta") || p.get("ocultamiento");
        if (oc) o.oculta = oc;
        var dp = p.get("disp");
        if (dp) o.disp = dp;
        var se = p.get("semilla");
        if (se !== null && se !== "" && !isNaN(Number(se))) o.semilla = Number(se);
        var n = p.get("n");
        if (n !== null && /^\d+$/.test(n)) o.n = Number(n);
        var ed = p.get("edad");
        if (ed) o.edad = ed;
        o.final = p.get("final") === "1" || p.get("final") === "true";
        o.sindemo = p.get("sindemo") === "1" || p.get("sindemo") === "true";
        return o;
    }

    /** Cuántas etiquetas (categoría, color, forma) comparten dos objetos. */
    function similitud(cfg, a, b) {
        var ca = catalogo(cfg)[a], cb = catalogo(cfg)[b], n = 0;
        if (!ca || !cb) return 0;
        ETIQUETAS.forEach(function (k) { if (ca[k] && ca[k] === cb[k]) n++; });
        return n;
    }
    function maxSim(cfg, id, otros) { var s = 0; otros.forEach(function (o) { s = Math.max(s, similitud(cfg, id, o)); }); return s; }
    function sumaSim(cfg, a, b) { return a.reduce(function (s, id) { return s + maxSim(cfg, id, b); }, 0); }

    // ---------------------------------------------------------------- parámetros por edad

    function nivelId(cfg, nivel) {
        var n = String(nivel === undefined || nivel === null ? "" : nivel);
        var rs = juego(cfg).rondas || {};
        if (rs[n]) return n;
        var niv = (cfg && cfg.niveles) || [];
        return niv.length ? String(niv[niv.length - 1].id) : Object.keys(rs).pop();
    }

    function parametrosNivel(cfg, nivel) {
        var j = juego(cfg), id = nivelId(cfg, nivel), pn = (j.porNivel || {})[id] || {};
        return {
            nivel: id,
            aspecto: j.aspecto || 16 / 9,
            ayudaMs: pn.ayudaMs || j.ayudaMs || 14000,
            ayudaRepetirMs: pn.ayudaRepetirMs || j.ayudaRepetirMs || 12000,
            erroresParaPista: pn.erroresParaPista || j.erroresParaPista || 3,
            radioHueco: pn.radioHueco || j.radioHueco || 190
        };
    }

    // ---------------------------------------------------------------- estante y escondites

    /** Posiciones de los huecos del estante según la disposición. n de 2 a 6. */
    function posicionesHuecos(n, disp, rnd) {
        var sep = n <= 3 ? 0.17 : n === 4 ? 0.155 : n === 5 ? 0.14 : 0.125, x0 = 0.5 - sep * (n - 1) / 2, y = 0.33, r = [];
        for (var i = 0; i < n; i++) {
            var dy = 0;
            if (disp === "arco") dy = -0.05 * Math.cos((i - (n - 1) / 2) / Math.max(1, (n - 1) / 2) * Math.PI / 2) * 1 + 0.02;
            else if (disp === "zigzag") dy = (i % 2 ? 0.025 : -0.025);
            r.push({ x: x0 + sep * i, y: y + dy, fase: azarDe(rnd) * Math.PI * 2 });
        }
        return r;
    }

    /** Escondites repartidos en la franja baja; tipos del escenario sin repetir el vecino si se puede. */
    function colocarEscondites(cfg, rnd, n, tipos, escIdx) {
        var j = juego(cfg), esc = (j.escenarios || [])[escIdx] || {}, kinds = (tipos && tipos.length ? tipos : esc.escondites) || ["a"];
        var x0 = n <= 4 ? 0.16 : 0.12, x1 = n <= 4 ? 0.84 : 0.86, res = [], prev = null;
        for (var i = 0; i < n; i++) {
            var base = n === 1 ? 0.5 : x0 + (x1 - x0) * i / (n - 1);
            var x = base + (azarDe(rnd) - 0.5) * 0.03;
            var y = 0.74 + (i % 2 ? 0.07 : 0) + (azarDe(rnd) - 0.5) * 0.03;
            var opc = kinds.filter(function (k) { return k !== prev; });
            var tipo = elegir(opc.length ? opc : kinds, rnd);
            prev = tipo;
            res.push({ i: i, tipo: tipo, x: x, y: y, flip: azarDe(rnd) < 0.5 });
        }
        return res;
    }

    // ---------------------------------------------------------------- elección de objetos

    function forzados(cfg, v) { var c = catalogo(cfg); return (v || []).filter(function (id, i, a) { return c[id] && a.indexOf(id) === i; }); }

    /**
     * Elige obras (las que se ven en el estante), faltantes (subconjunto de las obras) y señuelos (no estaban).
     * `previa` evita repetir las obras de la ronda anterior; `usados` empuja a no repetir objetos ya vistos en la partida.
     */
    function elegirConjunto(cfg, rnd, n, k, senuelos, parecidos, previa, usados) {
        var todos = ids(cfg), prev = previa ? previa.obras.concat(previa.faltantes, previa.escondites.map(function (e) { return e.contenido; })).filter(Boolean) : [];
        var mejor = null;
        for (var t = 0; t < 120; t++) {
            var estricto = t < 70, nuevos = t < 40;
            var pool = todos.filter(function (id) { return (!estricto || prev.indexOf(id) < 0) && (!nuevos || !usados || usados.indexOf(id) < 0); });
            if (pool.length < n + senuelos) pool = todos.filter(function (id) { return !estricto || prev.indexOf(id) < 0; });
            if (pool.length < n + senuelos) pool = todos.slice();
            var m = barajar(pool, rnd), obras = m.slice(0, n), falt = obras.slice(0, k), resto = m.slice(n);
            var buenos = resto.filter(function (id) {
                var s = maxSim(cfg, id, falt), sObras = maxSim(cfg, id, obras);
                return parecidos ? s >= 1 : sObras <= 1;
            });
            if (buenos.length >= senuelos) {
                var sen = barajar(buenos, rnd).slice(0, senuelos);
                // al barajar, los faltantes quedan repartidos entre los huecos del estante (no siempre al principio)
                return { obras: barajar(obras, rnd), faltantes: falt, senuelos: sen, parecido: sumaSim(cfg, sen, falt) };
            }
            if (!mejor) mejor = { obras: barajar(obras, rnd), faltantes: falt, senuelos: resto.slice(0, senuelos), parecido: sumaSim(cfg, resto.slice(0, senuelos), falt) };
        }
        return mejor;
    }

    function indiceEscenario(cfg, v, rnd) {
        var esc = juego(cfg).escenarios || [];
        if (!esc.length) return 0;
        if (typeof v === "number") return Math.max(0, Math.min(esc.length - 1, v));
        if (typeof v === "string") { for (var i = 0; i < esc.length; i++) if (esc[i].id === v) return i; }
        return entero(rnd, esc.length);
    }

    function elegirDistinto(opc, previo, rnd) {
        if (opc.length < 2 || previo === undefined || previo === null) return elegir(opc, rnd);
        return elegir(opc.filter(function (x) { return x !== previo; }), rnd);
    }

    // ---------------------------------------------------------------- rondas

    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var j = juego(cfg), params = ctx.params || parametrosNivel(cfg, ctx.nivel);
        var def = ((j.rondas || {})[params.nivel] || [])[i] || {};
        var previa = ctx.previa || null, op = ctx.forzar || {};
        var n = def.obras || 3, k = Math.min(def.faltantes || 1, n - 1), nEsc = def.escondites || (k + 2), vacios = def.vacios || 0, parecidos = !!def.parecidos;
        var sen = Math.max(0, nEsc - k - vacios);

        var obras, faltantes, senuelos, parecido = null;
        var fo = forzados(cfg, op.obras), ff = forzados(cfg, op.faltantes);
        var c = elegirConjunto(cfg, rnd, Math.max(n, fo.length), k, sen, parecidos, previa, ctx.usados);
        if (fo.length || ff.length) {
            obras = fo.length ? fo.slice() : c.obras.slice();
            ff.forEach(function (id) { if (obras.indexOf(id) < 0) obras.push(id); });
            faltantes = ff.length ? ff.slice() : obras.slice(0, k);
            senuelos = c.senuelos.filter(function (id) { return obras.indexOf(id) < 0; });
            if (senuelos.length < sen) senuelos = senuelos.concat(ids(cfg).filter(function (id) { return obras.indexOf(id) < 0 && senuelos.indexOf(id) < 0; })).slice(0, sen);
            else senuelos = senuelos.slice(0, sen);
            parecido = sumaSim(cfg, senuelos, faltantes);
        } else { obras = c.obras; faltantes = c.faltantes; senuelos = c.senuelos; parecido = c.parecido; }

        var oculta = op.oculta || elegirDistinto(j.ocultamientos || ["cortina"], previa && previa.oculta, rnd);
        var disp = op.disp || elegirDistinto(j.disposiciones || ["fila"], previa && previa.disp, rnd);
        var entrada = elegir(j.entradas || ["lados", "arriba"], rnd);
        var pos = posicionesHuecos(obras.length, disp, rnd);
        var huecos = obras.map(function (id, q) { return { id: id, x: pos[q].x, y: pos[q].y, fase: pos[q].fase }; });
        var faltHueco = faltantes.map(function (id) { return obras.indexOf(id); });

        var esc = colocarEscondites(cfg, rnd, nEsc, null, ctx.escenario || 0);
        var contenidos = barajar(faltantes.map(function (id) { return { id: id, rol: "faltante" }; })
            .concat(senuelos.map(function (id) { return { id: id, rol: "senuelo" }; }))
            .concat(Array.apply(null, Array(vacios)).map(function () { return { id: null, rol: "vacio" }; })), rnd);
        esc.forEach(function (e, q) { e.contenido = contenidos[q] ? contenidos[q].id : null; e.rol = contenidos[q] ? contenidos[q].rol : "vacio"; });

        return {
            n: i + 1,
            titulo: def.titulo || ("RONDA " + (i + 1)),
            escenario: ctx.escenario || 0,
            oculta: oculta, entrada: entrada, disp: disp,
            obras: obras, huecos: huecos, faltantes: faltantes, faltHueco: faltHueco,
            escondites: esc,
            observacionMs: def.observacionMs || 6000,
            parecidos: parecidos, parecido: parecido
        };
    }

    function crearPartida(cfg, opciones, nivel) {
        var op = typeof opciones === "string" ? leerOpciones(opciones) : (opciones || {});
        var semilla = op.semilla !== undefined && op.semilla !== null ? Number(op.semilla) : null;
        var rnd = semilla !== null ? crearAzar(semilla) : Math.random;
        var params = parametrosNivel(cfg, nivel);
        var defs = (juego(cfg).rondas || {})[params.nivel] || [];
        var inicio = Math.max(0, Math.min(Math.max(0, defs.length - 1), (Number(op.n) || 1) - 1));
        var escenario = indiceEscenario(cfg, op.escenario, rnd);

        var rondas = [], previa = null, usados = [];
        for (var i = 0; i < defs.length; i++) {
            var forzar = i === inicio ? { obras: op.obras, faltantes: op.faltantes, oculta: op.oculta, disp: op.disp } : { oculta: op.oculta, disp: op.disp };
            var r = crearRonda(cfg, i, rnd, { params: params, escenario: escenario, previa: previa, forzar: forzar, usados: usados });
            rondas.push(r);
            previa = r;
            usados = usados.concat(r.obras, r.faltantes, r.escondites.map(function (e) { return e.contenido; }).filter(Boolean));
        }
        return { nivel: params.nivel, escenario: escenario, rondas: rondas, inicio: inicio, semilla: semilla, params: params, final: !!op.final, sindemo: !!op.sindemo };
    }

    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {}, j = juego(cfg), params = parametrosNivel(cfg, d.nivel);
        var rnd = crearAzar(d.semilla === undefined ? 7 : d.semilla);
        var obras = forzados(cfg, d.obras), falt = forzados(cfg, d.faltantes), sen = forzados(cfg, d.senuelos);
        if (obras.length < 3) obras = ids(cfg).slice(0, 3);
        if (!falt.length) falt = [obras[1]];
        if (!sen.length) sen = ids(cfg).filter(function (id) { return obras.indexOf(id) < 0; }).slice(0, 2);
        var esc = indiceEscenario(cfg, d.escenario === undefined ? 0 : d.escenario, rnd);
        var pos = posicionesHuecos(obras.length, "fila", rnd);
        var escondites = colocarEscondites(cfg, rnd, 3, (d.tipos && d.tipos.length) ? d.tipos : null, esc);
        var cont = [{ id: sen[0], rol: "senuelo" }, { id: falt[0], rol: "faltante" }, { id: sen[1] || sen[0], rol: "senuelo" }];
        escondites.forEach(function (e, q) { e.contenido = cont[q].id; e.rol = cont[q].rol; e.flip = false; e.x = [0.33, 0.5, 0.67][q]; e.y = 0.76; });
        return {
            n: 0, titulo: "DEMO", escenario: esc, oculta: d.oculta || "cortina", entrada: "lados", disp: "fila",
            obras: obras,
            huecos: obras.map(function (id, q) { return { id: id, x: pos[q].x, y: pos[q].y, fase: q * 2.1 }; }),
            faltantes: falt, faltHueco: falt.map(function (id) { return obras.indexOf(id); }),
            escondites: escondites, observacionMs: d.observacionMs || 3200, parecidos: false, parecido: null, params: params
        };
    }

    // ---------------------------------------------------------------- validación

    function validar(cfg, ronda, previa) {
        var p = [], c = catalogo(cfg);
        if (!ronda) return ["sin ronda"];
        var n = ronda.n;
        if (ronda.obras.length < 2) p.push("ronda " + n + ": muy pocas obras");
        if (!ronda.faltantes.length) p.push("ronda " + n + ": sin faltantes");
        if (!unicos(ronda.obras)) p.push("ronda " + n + ": obras repetidas");
        if (!unicos(ronda.faltantes)) p.push("ronda " + n + ": faltantes repetidos");
        ronda.obras.forEach(function (id) { if (!c[id]) p.push("ronda " + n + ": id fuera del catálogo " + id); });
        ronda.faltantes.forEach(function (id, q) {
            if (ronda.obras.indexOf(id) < 0) p.push("ronda " + n + ": faltante " + id + " no está entre las obras");
            if (ronda.faltHueco[q] !== ronda.obras.indexOf(id)) p.push("ronda " + n + ": hueco del faltante " + id + " incorrecto");
        });
        if (ronda.faltantes.length >= ronda.obras.length) p.push("ronda " + n + ": no queda ninguna obra en el estante");
        if (ronda.huecos.length !== ronda.obras.length) p.push("ronda " + n + ": huecos incompletos");
        var conts = ronda.escondites.map(function (e) { return e.contenido; }).filter(Boolean);
        if (!unicos(conts)) p.push("ronda " + n + ": contenido repetido en los escondites");
        ronda.faltantes.forEach(function (id) { if (conts.indexOf(id) < 0) p.push("ronda " + n + ": el faltante " + id + " no está en ningún escondite"); });
        ronda.escondites.forEach(function (e) {
            if (e.rol === "senuelo" && (!e.contenido || ronda.obras.indexOf(e.contenido) >= 0)) p.push("ronda " + n + ": señuelo " + e.contenido + " estaba en el estante");
            if (e.rol === "faltante" && ronda.faltantes.indexOf(e.contenido) < 0) p.push("ronda " + n + ": escondite " + e.i + " marcado faltante sin serlo");
            if (e.rol === "vacio" && e.contenido) p.push("ronda " + n + ": escondite vacío con contenido");
            if (e.x < 0.04 || e.x > 0.96 || e.y < 0.5 || e.y > 0.96) p.push("ronda " + n + ": escondite " + e.i + " fuera de zona");
            if (c && e.contenido && !c[e.contenido]) p.push("ronda " + n + ": contenido fuera del catálogo " + e.contenido);
        });
        // los escondites no se solapan (en unidades de alto)
        var asp = parametrosNivel(cfg, ronda.nivel).aspecto, sepMin = 0.2;
        ronda.escondites.forEach(function (a, x) {
            for (var y = x + 1; y < ronda.escondites.length; y++) {
                var b = ronda.escondites[y], dx = (a.x - b.x) * asp, dy = a.y - b.y;
                if (Math.sqrt(dx * dx + dy * dy) < sepMin) p.push("ronda " + n + ": escondites " + a.i + "/" + b.i + " muy juntos");
            }
        });
        if (previa) {
            var mismas = ronda.obras.length === previa.obras.length && ronda.obras.every(function (id) { return previa.obras.indexOf(id) >= 0; });
            if (mismas) p.push("ronda " + n + ": mismas obras que la ronda anterior");
            ronda.faltantes.forEach(function (id) { if (previa.faltantes.indexOf(id) >= 0) p.push("ronda " + n + ": faltante " + id + " igual al de la ronda anterior"); });
        }
        return p;
    }

    function validarPartida(cfg, partida) {
        var p = [];
        partida.rondas.forEach(function (r, i) {
            r.nivel = partida.nivel;
            validar(cfg, r, i > 0 ? partida.rondas[i - 1] : null).forEach(function (m) { p.push(m); });
        });
        return p;
    }

    // ---------------------------------------------------------------- juego: ¿es este el que faltaba?

    /** El niño lleva el objeto `id` al estante. Sin castigo: solo dice si faltaba y a qué hueco vuelve. */
    function evaluar(ronda, id) {
        var q = ronda ? ronda.faltantes.indexOf(id) : -1;
        if (q < 0) return { ok: false, hueco: -1, motivo: "no_estaba" };
        return { ok: true, hueco: ronda.faltHueco[q], motivo: "falta" };
    }

    function estrellas(errores) {
        var e = Math.max(0, Number(errores) || 0);
        return e <= 1 ? 3 : e <= 3 ? 2 : 1;
    }

    // ---------------------------------------------------------------- ayuda (nunca resuelve: solo orienta)

    function crearEstadoAyuda(params) {
        params = params || {};
        return { inactivoMs: 0, errores: 0, ayudaMs: params.ayudaMs || 14000, repetirMs: params.ayudaRepetirMs || 12000, erroresParaPista: params.erroresParaPista || 3, dadas: 0 };
    }
    function registrarIntento(estado, ok) { if (ok) { estado.errores = 0; } else estado.errores++; estado.inactivoMs = 0; return estado; }
    function registrarActividad(estado) { estado.inactivoMs = 0; return estado; }
    function ayudaDada(estado) { estado.errores = 0; estado.inactivoMs = 0; estado.dadas++; return estado; }
    /**
     * Llamar en cada cuadro con el dt. `pendientes` = índices de escondites que aún guardan un faltante sin devolver.
     * Nivel 1: el escondite tiembla; nivel 2 (segunda ayuda seguida): además brilla lo que hay dentro.
     */
    function ayuda(estado, dtMs, pendientes) {
        estado.inactivoMs += Math.max(0, Number(dtMs) || 0);
        var sin = { dar: false, motivo: null, objetivo: -1, nivel: 0 };
        if (!pendientes || !pendientes.length) return sin;
        var nivel = estado.dadas >= 1 ? 2 : 1;
        if (estado.errores >= estado.erroresParaPista) return { dar: true, motivo: "errores", objetivo: pendientes[0], nivel: nivel };
        var espera = estado.dadas > 0 ? estado.repetirMs : estado.ayudaMs;
        if (estado.inactivoMs >= espera) return { dar: true, motivo: "inactividad", objetivo: pendientes[0], nivel: nivel };
        return sin;
    }

    global.ReglasEscondite = {
        crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel,
        crearPartida: crearPartida, crearRonda: crearRonda, rondaDemo: rondaDemo,
        validar: validar, validarPartida: validarPartida, evaluar: evaluar, estrellas: estrellas, similitud: similitud,
        crearEstadoAyuda: crearEstadoAyuda, registrarIntento: registrarIntento, registrarActividad: registrarActividad, ayuda: ayuda, ayudaDada: ayudaDada
    };
    if (typeof module !== "undefined" && module.exports) module.exports = global.ReglasEscondite;
})(typeof window !== "undefined" ? window : globalThis);
