/**
 * ReglasNuevo — reglas puras (sin DOM ni Phaser) de «¿Qué Objeto Nuevo Apareció?» (La repisa del detective).
 *
 * Cada partida sortea (semilla por URL o al azar): el escenario (despacho · juguetería · casa del árbol), 4 rondas con sus objetos, colores
 * (todos distintos), patrón de puestos en la repisa (abajo · arriba · dos · zigzag), cómo se oculta (apagón · telón · humo), si los objetos
 * se REACOMODAN en la oscuridad, si PASEAN, cuántos visitantes llegan (1 o 2), si el visitante es PARECIDO a uno de los que ya estaban (mismo
 * objeto, otro color) y en qué ronda llega la ESTRELLA dorada. El niño debe rodear con un lazo al visitante: tocar «el de la derecha» o «el
 * último» no sirve porque cambia todo cada vez.
 *
 *   crearPartida(cfg, opciones, nivel) → { nivel, escenario, tema, rondas[], inicio, estrellaRonda }
 *   rondaDemo(cfg)                     → ronda fija del tutorial
 *   validar(cfg, ronda) / validarPartida(cfg, partida) → lista de problemas (vacía si todo bien)
 *   evaluarLazo(puntos, objetivos)     → { estado, dentro[], juicio, uid }  (juicio: nuevo | igual | varios | ninguno)
 *   estrellas(fallos) · crearEstadoAyuda · registrarIntento · registrarActividad · ayudaDada · ayuda
 */
(function (global) {
    "use strict";

    var TEMAS = ["despacho", "jugueteria", "arbol"];
    var CY_ARRIBA = 468 - 66, CY_ABAJO = 748 - 66;

    function azarDe(rnd) { return typeof rnd === "function" ? rnd() : Math.random(); }
    function entero(rnd, n) { return Math.min(n - 1, Math.floor(azarDe(rnd) * n)); }
    function barajar(a, rnd) {
        var b = a.slice(), i, j, t;
        for (i = b.length - 1; i > 0; i--) { j = entero(rnd, i + 1); t = b[i]; b[i] = b[j]; b[j] = t; }
        return b;
    }
    function elegir(a, rnd) { return a[entero(rnd, a.length)]; }
    function juego(cfg) { return (cfg && cfg.juego) || {}; }
    function objetos(cfg) { return (cfg && cfg.objetos) || {}; }
    function colores(cfg) { return (cfg && cfg.colores) || {}; }
    function idsComunes(cfg) { return Object.keys(objetos(cfg)).filter(function (id) { return !objetos(cfg)[id].especial; }); }
    function idsColor(cfg) { return Object.keys(colores(cfg)).filter(function (c) { return !colores(cfg)[c].reservado; }); }

    function crearAzar(semilla) {
        if (semilla == null || semilla === "" || !isFinite(Number(semilla))) return Math.random;
        var s = ((Math.abs(Math.floor(Number(semilla))) * 48271 + 12345) % 2147483646) + 1, calentar = 6;
        var f = function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
        while (calentar--) f();   // las semillas pequeñas dan primeras salidas casi iguales: se descartan
        return f;
    }
    function lista(v) { return String(v || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }

    /** ?semilla=7&n=1..4&escenario=0|1|2&oculta=apagon|cortina|humo&patron=abajo|arriba|dos|zigzag&obras=a,b,c&nuevos=1|2&mov=quieto|pasea&reordena=0|1&parecido=0|1&estrella=1..4&sindemo=1&final=1 */
    function leerOpciones(query) {
        var q = String(query || "").replace(/^\?/, ""), o = {};
        q.split("&").forEach(function (par) {
            if (!par) return;
            var kv = par.split("="), k = decodeURIComponent(kv[0]), v = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
            if (k === "semilla") o.semilla = v;
            else if (k === "n") o.n = Math.max(1, Math.min(4, Number(v) || 1));
            else if (k === "escenario") o.escenario = Number(v);
            else if (k === "oculta") o.oculta = v;
            else if (k === "patron") o.patron = v;
            else if (k === "obras") o.obras = lista(v);
            else if (k === "nuevos") o.nuevos = Math.max(1, Math.min(2, Number(v) || 1));
            else if (k === "mov") o.mov = v;
            else if (k === "reordena") o.reordena = v === "1" || v === "true";
            else if (k === "parecido") o.parecido = v === "1" || v === "true";
            else if (k === "estrella") o.estrella = Number(v);
            else if (k === "sindemo") o.sindemo = v === "1" || v === "true" || v === "";
            else if (k === "final") o.final = v === "1" || v === "true" || v === "";
        });
        return o;
    }

    function parametrosNivel(cfg, nivel) {
        var j = juego(cfg), base = {}, por = (j.porNivel || {})[String(nivel || "5")] || {}, k;
        ["ayudaMs", "ayudaRepetirMs", "erroresParaPista", "radioObjeto", "cierreLazo", "pasoMin"].forEach(function (c) { if (j[c] != null) base[c] = j[c]; });
        for (k in por) base[k] = por[k];
        return base;
    }
    function rondasDe(cfg, nivel) { return (juego(cfg).rondas || {})[String(nivel || "5")] || (juego(cfg).rondas || {})["5"] || []; }

    // ------------------------------------------------------------------ repisa: puestos
    function fila(y, xs, esc) { return xs.map(function (x) { return { x: x, y: y, esc: esc || 1 }; }); }
    function espaciar(a, b, n) { var r = [], i; for (i = 0; i < n; i++) r.push(Math.round(a + (b - a) * i / (n - 1))); return r; }
    /** Todos los puestos posibles de un patrón (ordenados de izquierda a derecha). */
    function puestosPatron(patron) {
        var p;
        if (patron === "arriba") p = fila(CY_ARRIBA, espaciar(255, 1345, 7));
        else if (patron === "dos") p = fila(CY_ARRIBA, [360, 660, 960, 1260]).concat(fila(CY_ABAJO, [260, 560, 860, 1160]));
        else if (patron === "zigzag") p = espaciar(250, 1350, 8).map(function (x, i) { return { x: x, y: i % 2 ? CY_ABAJO : CY_ARRIBA, esc: 1 }; });
        else p = fila(CY_ABAJO, espaciar(255, 1345, 7));
        return p.sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    }
    function minDist(pts) { var m = 1e9, a, b; for (a = 0; a < pts.length; a++) for (b = a + 1; b < pts.length; b++) m = Math.min(m, Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y)); return m; }
    function elegirPuestos(patron, n, rnd) {
        var todos = puestosPatron(patron), mejor = null, k, sel;
        for (k = 0; k < 12; k++) {
            sel = barajar(todos.map(function (_, i) { return i; }), rnd).slice(0, n).sort(function (a, b) { return a - b; }).map(function (i) { return todos[i]; });
            if (!mejor || minDist(sel) > minDist(mejor)) mejor = sel;
            if (minDist(sel) >= 175) { mejor = sel; break; }
        }
        return mejor;
    }

    // ------------------------------------------------------------------ elecciones por ronda
    function elegirDistinto(opc, previo, rnd) { var c = opc.filter(function (x) { return x !== previo; }); return c.length ? elegir(c, rnd) : elegir(opc, rnd); }
    function elegirObras(cfg, rnd, n, forzados, previa) {
        var todos = idsComunes(cfg), f = (forzados || []).filter(function (id, i, a) { return todos.indexOf(id) >= 0 && a.indexOf(id) === i; });
        if (f.length >= n) return f.slice(0, n);
        var libres = barajar(todos.filter(function (id) { return f.indexOf(id) < 0; }), rnd);
        var nuevosIds = libres.filter(function (id) { return !previa || previa.indexOf(id) < 0; }), viejos = libres.filter(function (id) { return previa && previa.indexOf(id) >= 0; });
        return f.concat(nuevosIds.concat(viejos).slice(0, n - f.length));
    }

    function crearRonda(cfg, i, rnd, ctx) {
        var P = ctx.params, R = ctx.base[i] || ctx.base[ctx.base.length - 1] || {}, op = ctx.op, n = i + 1;
        var nObras = R.obras || 4;
        var nNuevos = op.nuevos || R.nuevos || 1;
        var oculta = op.oculta || elegirDistinto(juego(cfg).ocultamientos || ["apagon", "cortina", "humo"], ctx.prev && ctx.prev.oculta, rnd);
        var patron = op.patron || elegirDistinto(juego(cfg).patrones || ["abajo", "arriba", "dos", "zigzag"], ctx.prev && ctx.prev.patron, rnd);
        var obras = elegirObras(cfg, rnd, nObras, i === ctx.primera ? op.obras : null, ctx.prev && ctx.prev.obras);
        var paleta = barajar(idsColor(cfg), rnd), antes = {}, usados = [], k;
        obras.forEach(function (id, q) { antes[id] = paleta[q % paleta.length]; usados.push(antes[id]); });

        // visitantes: la estrella en la ronda sorteada; un «parecido» (mismo objeto, otro color) si toca; el resto, objetos que no estaban
        var conEstrella = ctx.estrellaRonda === i, parecido = op.parecido != null ? !!op.parecido : azarDe(rnd) < (R.parecido || 0), nuevos = [], ajenos = barajar(idsComunes(cfg).filter(function (id) { return obras.indexOf(id) < 0; }), rnd);
        var libresCol = paleta.filter(function (c) { return usados.indexOf(c) < 0; });
        if (!libresCol.length) libresCol = paleta.slice();
        for (k = 0; k < nNuevos; k++) {
            var vis;
            if (conEstrella && k === 0) vis = { id: "estrella", color: "dorado", parecido: false, especial: true };
            else if (parecido && k === nNuevos - 1) {
                var base = elegir(obras, rnd);
                vis = { id: base, color: libresCol[k % libresCol.length], parecido: true, de: base };
                if (vis.color === antes[base]) vis.color = libresCol[(k + 1) % libresCol.length];
            } else vis = { id: ajenos.shift() || elegir(idsComunes(cfg), rnd), color: libresCol[k % libresCol.length], parecido: false };
            nuevos.push(vis);
        }
        // puestos: n de la repisa; los de los visitantes quedan vacíos mientras se observa
        var total = obras.length + nuevos.length, slots = elegirPuestos(patron, total, rnd);
        var idxLibres = barajar(slots.map(function (_, q) { return q; }), rnd), idxNuevos = idxLibres.slice(0, nuevos.length).sort(function (a, b) { return a - b; });
        var idxViejos = slots.map(function (_, q) { return q; }).filter(function (q) { return idxNuevos.indexOf(q) < 0; });
        var orden = barajar(idxViejos, rnd), huecos = obras.map(function (id, q) { return { uid: "o" + q, id: id, color: antes[id], slot: orden[q], fase: azarDe(rnd) * 6 }; });
        var reordena = op.reordena != null ? !!op.reordena : (R.reordena === true || azarDe(rnd) < (R.reordena || 0));
        var despues = huecos.map(function (h) { return { uid: h.uid, slot: h.slot }; });
        if (reordena && huecos.length > 1) {
            var tries = 0, nuevoOrden;
            do { nuevoOrden = barajar(idxViejos, rnd); tries++; } while (tries < 14 && nuevoOrden.filter(function (s, q) { return s !== huecos[q].slot; }).length < Math.ceil(huecos.length / 2));
            despues = huecos.map(function (h, q) { return { uid: h.uid, slot: nuevoOrden[q] }; });
        }
        nuevos.forEach(function (v, q) { v.uid = "n" + q; v.slot = idxNuevos[q]; v.fase = azarDe(rnd) * 6; });
        var movimiento = op.mov || (azarDe(rnd) < (R.pasea || 0) ? "pasea" : "quieto");
        return {
            n: n, obras: obras, antes: antes, patron: patron, oculta: oculta, slots: slots, huecos: huecos, despues: despues, nuevos: nuevos,
            reordena: reordena && huecos.length > 1, movimiento: movimiento, parecido: nuevos.some(function (v) { return v.parecido; }), estrella: nuevos.some(function (v) { return v.especial; }),
            observacionMs: R.observacionMs || 7000, lazo: elegir(juego(cfg).lazos || [{ id: "tiza", color: 16777215 }], rnd).id, respuesta: nuevos.map(function (v) { return v.uid; })
        };
    }

    function crearPartida(cfg, opciones, nivel) {
        var op = opciones || {}, rnd = crearAzar(op.semilla), P = parametrosNivel(cfg, nivel), base = rondasDe(cfg, nivel);
        var esc = op.escenario != null && isFinite(op.escenario) ? Math.max(0, Math.min(TEMAS.length - 1, Math.floor(op.escenario))) : entero(rnd, TEMAS.length);
        var total = base.length || 4, rondas = [], prev = null, i;
        var estrellaRonda = op.estrella ? Math.max(0, Math.min(total - 1, op.estrella - 1)) : entero(rnd, total);
        var ctx = { params: P, base: base, op: op, prev: null, estrellaRonda: estrellaRonda, primera: (op.n || 1) - 1 };
        for (i = 0; i < total; i++) { ctx.prev = prev; prev = crearRonda(cfg, i, rnd, ctx); rondas.push(prev); }
        return { nivel: String(nivel || "5"), escenario: esc, tema: TEMAS[esc], rondas: rondas, inicio: op.n ? op.n - 1 : 0, estrellaRonda: estrellaRonda, params: P };
    }

    /** Ronda fija del tutorial (no cuenta): cuatro objetos y la estrella que llega. */
    function rondaDemo(cfg) {
        var d = cfg.demo || {}, obras = d.obras || ["pelota", "flor", "carro", "taza"], antes = d.antes || {}, n = obras.length;
        var slots = puestosPatron(d.patron || "abajo"), idx = d.puestos || [0, 2, 4, 6], visitante = d.visitante || { id: "estrella", color: "dorado", especial: true };
        var huecos = obras.map(function (id, q) { return { uid: "o" + q, id: id, color: antes[id] || idsColor(cfg)[q], slot: idx[q], fase: q * 1.3 }; });
        return {
            n: 0, demo: true, obras: obras, antes: antes, patron: d.patron || "abajo", oculta: d.oculta || "apagon", slots: slots, huecos: huecos,
            despues: huecos.map(function (h) { return { uid: h.uid, slot: h.slot }; }),
            nuevos: [{ uid: "n0", id: visitante.id, color: visitante.color, slot: d.slotNuevo != null ? d.slotNuevo : 3, fase: 0.5, parecido: false, especial: !!visitante.especial }],
            reordena: false, movimiento: "quieto", parecido: false, estrella: !!visitante.especial, observacionMs: d.observacionMs || 3200, lazo: "tiza", respuesta: ["n0"]
        };
    }

    // ------------------------------------------------------------------ validación (la usan las pruebas de node)
    function unicos(a) { return a.filter(function (x, q) { return a.indexOf(x) === q; }).length === a.length; }
    function validar(cfg, r) {
        var p = [], todos = r.huecos.map(function (h) { return h.slot; }).concat(r.nuevos.map(function (v) { return v.slot; }));
        if (!r.huecos.length || !r.nuevos.length) p.push("sin objetos o sin visitantes");
        if (!unicos(r.obras)) p.push("objetos repetidos entre los que estaban");
        if (!unicos(todos)) p.push("dos objetos en el mismo puesto");
        if (todos.some(function (s) { return s == null || s < 0 || s >= r.slots.length; })) p.push("puesto fuera de la repisa");
        if (!unicos(r.despues.map(function (d) { return d.slot; }).concat(r.nuevos.map(function (v) { return v.slot; })))) p.push("puestos repetidos tras el cambio");
        r.nuevos.forEach(function (v) {
            if (r.huecos.some(function (h) { return h.slot === v.slot; })) p.push("el visitante cae sobre un objeto");
            if (!v.parecido && !v.especial && r.obras.indexOf(v.id) >= 0) p.push("el visitante ya estaba");
            if (v.parecido && r.huecos.some(function (h) { return h.id === v.id && h.color === v.color; })) p.push("el parecido tiene el mismo color");
            if (!v.especial && !objetos(cfg)[v.id]) p.push("objeto desconocido " + v.id);
        });
        if (r.huecos.some(function (h) { return r.nuevos.some(function (v) { return v.uid === h.uid; }); })) p.push("uid repetido");
        if (r.reordena) { var mov = r.despues.filter(function (d, q) { return d.slot !== r.huecos[q].slot; }).length; if (mov < Math.ceil(r.huecos.length / 2)) p.push("reordena pero casi nadie se mueve"); }
        if (r.slots.length && minDist(r.slots.filter(function (_, q) { return todos.indexOf(q) >= 0; })) < 150) p.push("objetos demasiado juntos");
        return p;
    }
    function validarPartida(cfg, partida) {
        var p = [];
        partida.rondas.forEach(function (r) { validar(cfg, r).forEach(function (m) { p.push("ronda " + r.n + ": " + m); }); });
        if (partida.rondas.filter(function (r) { return r.estrella; }).length !== 1) p.push("la estrella no llega exactamente una vez");
        return p;
    }
    /** Huella para contar partidas distintas. */
    function huella(partida) {
        return partida.tema + "|" + partida.rondas.map(function (r) {
            return [r.oculta, r.patron, r.movimiento, r.reordena ? "R" : "r", r.huecos.map(function (h) { return h.id + h.color + h.slot; }).join(","), r.nuevos.map(function (v) { return v.id + v.color + v.slot; }).join(","), r.despues.map(function (d) { return d.slot; }).join("")].join(":");
        }).join("/");
    }

    // ------------------------------------------------------------------ el lazo
    function enPoligono(x, y, pts) {
        var dentro = false, i, j;
        for (i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            var xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) dentro = !dentro;
        }
        return dentro;
    }
    /**
     * Evalúa el trazo del dedo. `objetivos`: [{ uid, x, y, r, nuevo, hecho }] (en px del mundo; r = radio del dibujo).
     * estado: corto | abierto | cerrado. Si cerrado y deja ADENTRO exactamente un objeto sin resolver → juicio nuevo|igual.
     */
    function evaluarLazo(puntos, objetivos, params) {
        var P = params || {}, n = (puntos || []).length;
        if (n < 8) return { estado: "corto", dentro: [], juicio: "ninguno" };
        var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, largo = 0, i;
        for (i = 0; i < n; i++) {
            var p = puntos[i];
            x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
            if (i) largo += Math.hypot(p.x - puntos[i - 1].x, p.y - puntos[i - 1].y);
        }
        var w = x1 - x0, h = y1 - y0, mx = Math.max(w, h), mn = Math.min(w, h);
        if (mx < 60 || largo < 140) return { estado: "corto", dentro: [], juicio: "ninguno" };
        var hueco = Math.hypot(puntos[0].x - puntos[n - 1].x, puntos[0].y - puntos[n - 1].y);
        var cierre = P.cierreLazo != null ? P.cierreLazo : 0.5;
        if (hueco > Math.max(80, cierre * mx) || mn < mx * 0.3 || largo < 1.15 * (w + h)) return { estado: "abierto", dentro: [], juicio: "ninguno" };
        var dentro = (objetivos || []).filter(function (o) { return !o.hecho && enPoligono(o.x, o.y, puntos) && w >= o.r * 1.1 && h >= o.r * 1.1; });
        if (!dentro.length) return { estado: "cerrado", dentro: [], juicio: "ninguno" };
        if (dentro.length > 1) return { estado: "cerrado", dentro: dentro.map(function (o) { return o.uid; }), juicio: "varios" };
        return { estado: "cerrado", dentro: [dentro[0].uid], juicio: dentro[0].nuevo ? "nuevo" : "igual", uid: dentro[0].uid };
    }

    function estrellas(fallos) { return fallos <= 1 ? 3 : fallos <= 3 ? 2 : 1; }

    // ------------------------------------------------------------------ ayuda: el visitante late si el niño se detiene o falla varias veces
    function crearEstadoAyuda(params) { return { inactivoMs: 0, errores: 0, dadas: 0, p: params || {} }; }
    function registrarIntento(e, ok) { if (ok) e.errores = 0; else e.errores++; e.inactivoMs = 0; return e; }
    function registrarActividad(e) { e.inactivoMs = 0; return e; }
    function ayudaDada(e) { e.errores = 0; e.inactivoMs = 0; e.dadas++; return e; }
    function ayuda(e, dtMs, hayPendientes) {
        if (!hayPendientes) { e.inactivoMs = 0; return { dar: false }; }
        e.inactivoMs += dtMs;
        var P = e.p || {}, umbral = e.dadas ? (P.ayudaRepetirMs || 12000) : (P.ayudaMs || 14000), errs = P.erroresParaPista || 3;
        if (e.errores >= errs) return { dar: true, motivo: "errores", nivel: Math.min(3, e.dadas + 1) };
        if (e.inactivoMs >= umbral) return { dar: true, motivo: "inactividad", nivel: Math.min(3, e.dadas + 1) };
        return { dar: false };
    }

    var API = {
        TEMAS: TEMAS, crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel, puestosPatron: puestosPatron,
        crearPartida: crearPartida, rondaDemo: rondaDemo, validar: validar, validarPartida: validarPartida, huella: huella,
        evaluarLazo: evaluarLazo, enPoligono: enPoligono, estrellas: estrellas,
        crearEstadoAyuda: crearEstadoAyuda, registrarIntento: registrarIntento, registrarActividad: registrarActividad, ayudaDada: ayudaDada, ayuda: ayuda
    };
    global.ReglasNuevo = API;
    if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : this);
