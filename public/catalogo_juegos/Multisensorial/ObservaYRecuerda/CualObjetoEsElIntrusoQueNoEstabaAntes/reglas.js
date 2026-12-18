/**
 * ReglasCazador — reglas puras de «¿Cuál Objeto Es el Intruso Que No Estaba Antes?» (Cazador de intrusos con linterna).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos, intrusos, posiciones, ocultamiento, movimiento) y decide
 * si la linterna ilumina un objeto, cuánto se carga la captura y cuándo dar una pista. Todo por identificadores del
 * catálogo; ningún número ni texto del juego vive aquí (salen de config.json → juego / catalogo).
 *
 * Coordenadas normalizadas 0..1 del escenario (x ancho, y alto). Las distancias se miden en «unidades de alto»:
 * dx se multiplica por `juego.aspecto` (16/9) para que un círculo sea círculo.
 *
 *   ReglasCazador.crearAzar(semilla)                   → azar() determinista 0..1 (mulberry32)
 *   ReglasCazador.leerOpciones("?semilla=7&n=2")       → opciones desde la URL (ver abajo)
 *   ReglasCazador.parametrosNivel(cfg, nivel)          → { haz:{radio,suavidad}, cargaMs, ayudaMs, repeticionesParaPista, pistaMs, descargaFactor, radioObjeto, aspecto }
 *   ReglasCazador.crearPartida(cfg, opciones, nivel)   → { nivel, escenario, rondas:[ronda…], inicio, semilla, params }
 *   ReglasCazador.rondaDemo(cfg)                       → ronda fija del tutorial
 *   ReglasCazador.validar(cfg, ronda, previa)          → [problemas] de una ronda (vacío = correcta)
 *   ReglasCazador.validarPartida(cfg, partida)         → [problemas] de toda la partida
 *   ReglasCazador.esIntruso(ronda, id)                 → bool
 *   ReglasCazador.iluminado(punto, objeto, haz)        → bool (el centro del objeto cae dentro del haz)
 *   ReglasCazador.distancia(a, b, aspecto)             → distancia en unidades de alto
 *   ReglasCazador.crearEstadoCarga(cargaMs, descargaFactor) → estado de captura de UN intruso
 *   ReglasCazador.avanzarCarga(estado, dtMs, iluminando)    → NUEVO estado { carga 0..1, atrapado, … } (puro)
 *   ReglasCazador.crearEstadoAyuda(params)             → estado de ayuda de la ronda
 *   ReglasCazador.registrarViejo(estado, id)           → anota «el niño iluminó un objeto que ya estaba» (entrada del haz)
 *   ReglasCazador.registrarActividad(estado)           → reinicia el reloj de inactividad (el haz entró en algo / se atrapó algo)
 *   ReglasCazador.ayuda(estado, dtMs, pendientes)      → { dar, motivo:"repeticion"|"inactividad"|null, objetivo:id|null, duracionMs }
 *   ReglasCazador.ayudaDada(estado)                    → reinicia contadores tras dar la pista
 *   ReglasCazador.similitud(cfg, a, b)                 → 0..3 etiquetas compartidas (cat, color, forma)
 *
 * Una ronda:
 *   { n, titulo, escenario (índice en juego.escenarios), oculta ("apagon"|"baul"|"telarana"), mov ("orbita"|"deriva"),
 *     sentido (+1|-1), lado ("izq"|"der": lado de la repisa de capturados; el área de objetos deja libre esa franja),
 *     obras:[ids], intrusos:[ids], posicionesObservacion:[{id,x,y,fase}], posicionesOscuridad:[{id,x,y,fase,intruso}],
 *     observacionMs, parecidos:bool, parecido:número|null (suma de etiquetas compartidas intruso↔obra), movAmp, movVel }
 *
 * Opciones de URL: obras=a,b,c  intrusos=x,y  escenario=0|1|2 (o id)  oculta=apagon|baul|telarana  mov=orbita|deriva
 *   semilla=7  n=1..4 (ronda inicial)  final=1  sindemo=1.   obras/intrusos se aplican SOLO a la ronda inicial.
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
    function copia(o) { return JSON.parse(JSON.stringify(o)); }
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
        var obras = lista(p.get("obras")), intrusos = lista(p.get("intrusos"));
        if (obras.length) o.obras = obras;
        if (intrusos.length) o.intrusos = intrusos;
        var esc = p.get("escenario");
        if (esc !== null && esc !== "") o.escenario = /^\d+$/.test(esc) ? Number(esc) : esc;
        var oc = p.get("oculta") || p.get("ocultamiento");
        if (oc) o.oculta = oc;
        var mv = p.get("mov");
        if (mv) o.mov = mv;
        var se = p.get("semilla");
        if (se !== null && se !== "" && !isNaN(Number(se))) o.semilla = Number(se);
        var n = p.get("n");
        if (n !== null && /^\d+$/.test(n)) o.n = Number(n);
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
    function maxSim(cfg, id, obras) { var s = 0; obras.forEach(function (o) { s = Math.max(s, similitud(cfg, id, o)); }); return s; }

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
        var haz = mezclar(j.haz || { radio: 0.17, suavidad: 0.35 }, pn.haz);
        return {
            nivel: id,
            aspecto: j.aspecto || 16 / 9,
            radioObjeto: j.radioObjeto || 0.062,
            haz: haz,
            cargaMs: pn.cargaMs || j.cargaMs || 1200,
            descargaFactor: pn.descargaFactor || j.descargaFactor || 1.6,
            ayudaMs: pn.ayudaMs || j.ayudaMs || 12000,
            ayudaRepetirMs: pn.ayudaRepetirMs || j.ayudaRepetirMs || 14000,
            repeticionesParaPista: pn.repeticionesParaPista || j.repeticionesParaPista || 3,
            pistaMs: pn.pistaMs || j.pistaMs || 1000
        };
    }

    // ---------------------------------------------------------------- posiciones

    function distancia(a, b, aspecto) {
        var dx = (a.x - b.x) * (aspecto || 16 / 9), dy = a.y - b.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    /** Región de centros permitida; la franja del lado de la repisa se deja libre. */
    function region(cfg, lado) {
        var a = juego(cfg).area || { x0: 0.1, x1: 0.9, y0: 0.24, y1: 0.8, reservaLado: 0.14 }, r = a.reservaLado || 0;
        return { x0: a.x0 + (lado === "izq" ? r : 0), x1: a.x1 - (lado === "der" ? r : 0), y0: a.y0, y1: a.y1 };
    }

    /** Coloca n puntos sin solaparse; `lejosDe[i]` (opcional) es el punto previo del que el nuevo debe alejarse. */
    function colocar(rnd, n, reg, minD, aspecto, lejosDe, minDesp) {
        for (var intento = 0; intento < 60; intento++) {
            var pts = [], ok = true;
            for (var i = 0; i < n && ok; i++) {
                var puesto = false;
                for (var t = 0; t < 120 && !puesto; t++) {
                    var p = { x: reg.x0 + azarDe(rnd) * (reg.x1 - reg.x0), y: reg.y0 + azarDe(rnd) * (reg.y1 - reg.y0) };
                    var bien = pts.every(function (q) { return distancia(p, q, aspecto) >= minD; });
                    if (bien && lejosDe && lejosDe[i] && intento < 40) bien = distancia(p, lejosDe[i], aspecto) >= minDesp;
                    if (bien) { pts.push(p); puesto = true; }
                }
                if (!puesto) ok = false;
            }
            if (ok) return pts;
        }
        // Respaldo garantizado: rejilla barajada.
        var w = (reg.x1 - reg.x0) * aspecto, h = reg.y1 - reg.y0, cols = Math.max(1, Math.round(Math.sqrt(n * w / h)));
        var filas = Math.ceil(n / cols), celdas = [];
        for (var f = 0; f < filas; f++) for (var c = 0; c < cols; c++) {
            celdas.push({ x: reg.x0 + (cols === 1 ? 0.5 : c / (cols - 1)) * (reg.x1 - reg.x0), y: reg.y0 + (filas === 1 ? 0.5 : f / (filas - 1)) * (reg.y1 - reg.y0) });
        }
        return barajar(celdas, rnd).slice(0, n);
    }

    function minDistancia(cfg, params) {
        var j = juego(cfg);
        return 2 * params.radioObjeto + (j.separacion === undefined ? 0.04 : j.separacion);
    }

    // ---------------------------------------------------------------- elección de objetos

    /** Elige obras e intrusos. `evitar` = ids que no deben salir (ronda anterior); `evitarIntrusos` = intrusos previos. */
    function elegirConjunto(cfg, rnd, n, k, parecidos, previa) {
        var todos = ids(cfg), prevObras = (previa && previa.obras) || [], prevIntr = (previa && previa.intrusos) || [];
        var mejor = null;
        for (var t = 0; t < 80; t++) {
            // Intenta no reutilizar ni los objetos ni el intruso de la ronda anterior; si no alcanza, solo prohíbe el intruso.
            var estricto = t < 60;
            var pool = todos.filter(function (id) { return prevIntr.indexOf(id) < 0 && (!estricto || prevObras.indexOf(id) < 0); });
            if (pool.length < n + k) pool = todos.filter(function (id) { return prevIntr.indexOf(id) < 0; });
            var m = barajar(pool, rnd), obras = m.slice(0, n), resto = m.slice(n);
            var buenos;
            if (parecidos) {
                buenos = barajar(resto.filter(function (id) { return maxSim(cfg, id, obras) >= 1; }), rnd);
            } else {
                buenos = barajar(resto.filter(function (id) { return maxSim(cfg, id, obras) <= 1; }), rnd);
            }
            if (buenos.length >= k) {
                var intr = buenos.slice(0, k);
                return { obras: obras, intrusos: intr, parecido: sumaSim(cfg, intr, obras) };
            }
            if (!mejor) mejor = { obras: obras, intrusos: resto.slice(0, k) };
        }
        mejor.parecido = sumaSim(cfg, mejor.intrusos, mejor.obras);
        return mejor;
    }
    function sumaSim(cfg, intr, obras) { return intr.reduce(function (s, id) { return s + maxSim(cfg, id, obras); }, 0); }

    /** Aplica ids forzados por URL (solo los que existen en el catálogo). */
    function forzados(cfg, v) { var c = catalogo(cfg); return (v || []).filter(function (id, i, a) { return c[id] && a.indexOf(id) === i; }); }

    function indiceEscenario(cfg, v, rnd) {
        var esc = juego(cfg).escenarios || [];
        if (!esc.length) return 0;
        if (typeof v === "number") return Math.max(0, Math.min(esc.length - 1, v));
        if (typeof v === "string") { for (var i = 0; i < esc.length; i++) if (esc[i].id === v) return i; }
        return entero(rnd, esc.length);
    }

    function elegirDistinto(opc, previo, rnd) {
        if (opc.length < 2 || previo === undefined) return elegir(opc, rnd);
        var otros = opc.filter(function (x) { return x !== previo; });
        return elegir(otros, rnd);
    }

    // ---------------------------------------------------------------- rondas

    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var j = juego(cfg), params = ctx.params || parametrosNivel(cfg, ctx.nivel);
        var def = ((j.rondas || {})[params.nivel] || [])[i] || {};
        var previa = ctx.previa || null, op = ctx.forzar || {};
        var n = def.obras || 3, k = def.intrusos || 1, parecidos = !!def.parecidos;

        var obras, intrusos, parecido = null;
        var fo = forzados(cfg, op.obras), fi = forzados(cfg, op.intrusos);
        if (fo.length || fi.length) {
            var otros = elegirConjunto(cfg, rnd, Math.max(n, fo.length), Math.max(k, fi.length), parecidos, previa);
            obras = fo.length ? fo.slice() : otros.obras.filter(function (id) { return fi.indexOf(id) < 0; }).slice(0, n);
            intrusos = fi.length ? fi.filter(function (id) { return obras.indexOf(id) < 0; }) : otros.intrusos.filter(function (id) { return obras.indexOf(id) < 0; });
            if (!intrusos.length) intrusos = ids(cfg).filter(function (id) { return obras.indexOf(id) < 0; }).slice(0, k);
            parecido = sumaSim(cfg, intrusos, obras);
        } else {
            var c = elegirConjunto(cfg, rnd, n, k, parecidos, previa);
            obras = c.obras; intrusos = c.intrusos; parecido = c.parecido;
        }

        var lado = elegir(j.lados || ["izq", "der"], rnd);
        var oculta = op.oculta || elegirDistinto(j.ocultamientos || ["apagon"], previa && previa.oculta, rnd);
        var mov = op.mov || elegir(j.movimientos || ["orbita"], rnd);
        var mv = j.movimiento || {};
        var reg = region(cfg, lado), minD = minDistancia(cfg, params), asp = params.aspecto;

        var obs = colocar(rnd, obras.length, reg, minD, asp);
        var todos = obras.concat(intrusos);
        // En la oscuridad todo cambia de sitio: los originales se alejan de donde estaban.
        var lejos = obs.concat([]);
        var osc = colocar(rnd, todos.length, reg, minD, asp, lejos, j.desplazamientoMin === undefined ? 0.2 : j.desplazamientoMin);

        var ronda = {
            n: i + 1,
            titulo: def.titulo || ("RONDA " + (i + 1)),
            escenario: ctx.escenario || 0,
            oculta: oculta,
            mov: mov,
            sentido: azarDe(rnd) < 0.5 ? 1 : -1,
            lado: lado,
            obras: obras,
            intrusos: intrusos,
            posicionesObservacion: obras.map(function (id, q) { return { id: id, x: obs[q].x, y: obs[q].y, fase: azarDe(rnd) * Math.PI * 2 }; }),
            posicionesOscuridad: todos.map(function (id, q) { return { id: id, x: osc[q].x, y: osc[q].y, fase: azarDe(rnd) * Math.PI * 2, intruso: q >= obras.length }; }),
            observacionMs: def.observacionMs || 5000,
            parecidos: parecidos,
            parecido: parecido,
            movAmp: mv.amplitud === undefined ? 0.02 : mv.amplitud,
            movVel: mv.velocidad === undefined ? 0.35 : mv.velocidad
        };
        return ronda;
    }

    function crearPartida(cfg, opciones, nivel) {
        var op = typeof opciones === "string" ? leerOpciones(opciones) : (opciones || {});
        var semilla = op.semilla !== undefined && op.semilla !== null ? Number(op.semilla) : null;
        var rnd = semilla !== null ? crearAzar(semilla) : Math.random;
        var params = parametrosNivel(cfg, nivel);
        var defs = (juego(cfg).rondas || {})[params.nivel] || [];
        var inicio = Math.max(0, Math.min(Math.max(0, defs.length - 1), (Number(op.n) || 1) - 1));
        var escenario = indiceEscenario(cfg, op.escenario, rnd);

        var rondas = [], previa = null;
        for (var i = 0; i < defs.length; i++) {
            var forzar = i === inicio ? { obras: op.obras, intrusos: op.intrusos, oculta: op.oculta, mov: op.mov } : { oculta: op.oculta, mov: op.mov };
            var r = crearRonda(cfg, i, rnd, { params: params, escenario: escenario, previa: previa, forzar: forzar });
            rondas.push(r);
            previa = r;
        }
        return { nivel: params.nivel, escenario: escenario, rondas: rondas, inicio: inicio, semilla: semilla, params: params, final: !!op.final, sindemo: !!op.sindemo };
    }

    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {}, j = juego(cfg), params = parametrosNivel(cfg, d.nivel);
        var rnd = crearAzar(d.semilla === undefined ? 7 : d.semilla);
        var obras = forzados(cfg, d.obras), intrusos = forzados(cfg, d.intrusos);
        if (obras.length < 2) obras = ids(cfg).slice(0, 2);
        if (!intrusos.length) intrusos = ids(cfg).filter(function (id) { return obras.indexOf(id) < 0; }).slice(0, 1);
        var lado = d.lado || "der", reg = region(cfg, lado), minD = minDistancia(cfg, params), asp = params.aspecto, mv = j.movimiento || {};
        var obs = colocar(rnd, obras.length, reg, minD, asp);
        var todos = obras.concat(intrusos);
        var osc = colocar(rnd, todos.length, reg, minD, asp, obs, j.desplazamientoMin === undefined ? 0.2 : j.desplazamientoMin);
        return {
            n: 0, titulo: "DEMO", escenario: indiceEscenario(cfg, d.escenario === undefined ? 0 : d.escenario, rnd),
            oculta: d.oculta || "apagon", mov: d.mov || "orbita", sentido: 1, lado: lado,
            obras: obras, intrusos: intrusos,
            posicionesObservacion: obras.map(function (id, q) { return { id: id, x: obs[q].x, y: obs[q].y, fase: q * 2.1 }; }),
            posicionesOscuridad: todos.map(function (id, q) { return { id: id, x: osc[q].x, y: osc[q].y, fase: q * 1.7, intruso: q >= obras.length }; }),
            observacionMs: d.observacionMs || 3200, parecidos: false, parecido: null,
            movAmp: mv.amplitud === undefined ? 0.02 : mv.amplitud, movVel: mv.velocidad === undefined ? 0.35 : mv.velocidad
        };
    }

    // ---------------------------------------------------------------- validación

    function validar(cfg, ronda, previa) {
        var p = [], c = catalogo(cfg), params = parametrosNivel(cfg, (ronda && ronda.nivel) || undefined), minD = minDistancia(cfg, params), asp = params.aspecto;
        if (!ronda) return ["sin ronda"];
        var n = ronda.n;
        if (!ronda.obras.length) p.push("ronda " + n + ": sin obras");
        if (!ronda.intrusos.length) p.push("ronda " + n + ": sin intrusos");
        if (!unicos(ronda.obras)) p.push("ronda " + n + ": obras repetidas");
        if (!unicos(ronda.intrusos)) p.push("ronda " + n + ": intrusos repetidos");
        ronda.obras.concat(ronda.intrusos).forEach(function (id) { if (!c[id]) p.push("ronda " + n + ": id fuera del catálogo " + id); });
        ronda.intrusos.forEach(function (id) { if (ronda.obras.indexOf(id) >= 0) p.push("ronda " + n + ": intruso " + id + " está entre las obras"); });
        if (ronda.posicionesObservacion.length !== ronda.obras.length) p.push("ronda " + n + ": posiciones de observación incompletas");
        if (ronda.posicionesOscuridad.length !== ronda.obras.length + ronda.intrusos.length) p.push("ronda " + n + ": posiciones de oscuridad incompletas");
        [["observación", ronda.posicionesObservacion], ["oscuridad", ronda.posicionesOscuridad]].forEach(function (par) {
            var ps = par[1];
            ps.forEach(function (a, x) {
                if (a.x < 0 || a.x > 1 || a.y < 0 || a.y > 1) p.push("ronda " + n + ": fuera de 0..1 (" + par[0] + ")");
                for (var y = x + 1; y < ps.length; y++) if (distancia(a, ps[y], asp) < minD - 1e-9) p.push("ronda " + n + ": solape en " + par[0] + " " + a.id + "/" + ps[y].id);
            });
        });
        ronda.posicionesOscuridad.forEach(function (o) {
            if (!!o.intruso !== (ronda.intrusos.indexOf(o.id) >= 0)) p.push("ronda " + n + ": marca de intruso incorrecta en " + o.id);
        });
        if (previa) {
            ronda.intrusos.forEach(function (id) { if (previa.intrusos.indexOf(id) >= 0) p.push("ronda " + n + ": intruso " + id + " igual al de la ronda anterior"); });
            var mismas = ronda.obras.length === previa.obras.length && ronda.obras.every(function (id) { return previa.obras.indexOf(id) >= 0; });
            if (mismas) p.push("ronda " + n + ": mismas obras que la ronda anterior");
        }
        if (ronda.parecidos && ronda.parecido !== null && ronda.parecido < ronda.intrusos.length && !ronda.forzada) {
            // Cada intruso debería parecerse a alguna obra (≥1 etiqueta); se reporta, el catálogo lo permite.
            ronda.intrusos.forEach(function (id) { if (maxSim(cfg, id, ronda.obras) < 1) p.push("ronda " + n + ": intruso " + id + " no se parece a ninguna obra"); });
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

    function esIntruso(ronda, id) { return !!ronda && ronda.intrusos.indexOf(id) >= 0; }

    // ---------------------------------------------------------------- juego: linterna, captura y ayuda

    /** ¿El centro del objeto cae dentro del haz? punto/objeto {x,y} normalizados; haz {radio, aspecto?}. */
    function iluminado(punto, objeto, haz) {
        if (!punto || !objeto || !haz) return false;
        return distancia(punto, objeto, haz.aspecto || 16 / 9) <= (haz.radio || 0);
    }

    function crearEstadoCarga(cargaMs, descargaFactor) {
        return { carga: 0, cargaMs: cargaMs || 1200, descargaFactor: descargaFactor || 1.6, atrapado: false };
    }

    /** Puro: devuelve un estado nuevo. Con la luz encima sube; sin ella baja (más rápido que lo que sube). Sin castigo. */
    function avanzarCarga(estado, dtMs, iluminando) {
        var e = { carga: estado.carga, cargaMs: estado.cargaMs, descargaFactor: estado.descargaFactor, atrapado: !!estado.atrapado };
        if (e.atrapado) { e.carga = 1; return e; }
        var dt = Math.max(0, Number(dtMs) || 0);
        if (iluminando) e.carga = Math.min(1, e.carga + dt / e.cargaMs);
        else e.carga = Math.max(0, e.carga - dt * e.descargaFactor / e.cargaMs);
        if (e.carga >= 1) { e.carga = 1; e.atrapado = true; }
        return e;
    }

    function crearEstadoAyuda(params) {
        params = params || {};
        return { ultimoId: null, seguidos: 0, inactivoMs: 0, ayudaMs: params.ayudaMs || 12000, repetirMs: params.ayudaRepetirMs || 14000,
            repeticiones: params.repeticionesParaPista || 3, pistaMs: params.pistaMs || 1000, dadas: 0 };
    }
    /** El haz acaba de entrar en un objeto que ya estaba. Tres veces seguidas el mismo → pista. */
    function registrarViejo(estado, id) {
        if (estado.ultimoId === id) estado.seguidos++; else { estado.ultimoId = id; estado.seguidos = 1; }
        estado.inactivoMs = 0;
        return estado;
    }
    function registrarActividad(estado) { estado.ultimoId = null; estado.seguidos = 0; estado.inactivoMs = 0; return estado; }
    function ayudaDada(estado) { estado.seguidos = 0; estado.ultimoId = null; estado.inactivoMs = 0; estado.dadas++; return estado; }

    /** Llamar en cada cuadro con el dt. `pendientes` = ids de intrusos sin atrapar. No muta salvo el reloj de inactividad. */
    function ayuda(estado, dtMs, pendientes) {
        estado.inactivoMs += Math.max(0, Number(dtMs) || 0);
        var sin = { dar: false, motivo: null, objetivo: null, duracionMs: estado.pistaMs };
        if (!pendientes || !pendientes.length) return sin;
        var objetivo = pendientes[0];
        if (estado.seguidos >= estado.repeticiones) return { dar: true, motivo: "repeticion", objetivo: objetivo, duracionMs: estado.pistaMs };
        var espera = estado.dadas > 0 ? estado.repetirMs : estado.ayudaMs;
        if (estado.inactivoMs >= espera) return { dar: true, motivo: "inactividad", objetivo: objetivo, duracionMs: estado.pistaMs };
        return sin;
    }

    global.ReglasCazador = {
        crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel,
        crearPartida: crearPartida, crearRonda: crearRonda, rondaDemo: rondaDemo,
        validar: validar, validarPartida: validarPartida, esIntruso: esIntruso,
        iluminado: iluminado, distancia: distancia, similitud: similitud,
        crearEstadoCarga: crearEstadoCarga, avanzarCarga: avanzarCarga,
        crearEstadoAyuda: crearEstadoAyuda, registrarViejo: registrarViejo, registrarActividad: registrarActividad, ayuda: ayuda, ayudaDada: ayudaDada
    };
})(typeof window !== "undefined" ? window : globalThis);
