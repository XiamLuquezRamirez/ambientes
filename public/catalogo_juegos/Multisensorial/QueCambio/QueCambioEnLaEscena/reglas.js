/**
 * ReglasEscena — reglas puras de «¿Qué Cambió en la Escena?» (Multisensorial, ¿Qué cambió?: «La casita del duende travieso»).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos y sus puestos, cómo se oculta la escena, QUÉ TIPO de cambio hace el duende en cada
 * ronda) y decide si lo que hizo el niño deshace el cambio. Todo por identificadores; ningún texto del juego vive aquí (salen de config.json).
 *
 * Seis tipos de cambio (cada uno se deshace con un gesto distinto, ver escena.js):
 *   color   un objeto cambió de color            → tocarlo hasta que recupere su color y esperar
 *   tamano  un objeto se agrandó o se encogió    → estirarlo/encogerlo con el dedo y soltar
 *   giro    un objeto quedó torcido o boca abajo → girarlo con el dedo y soltar
 *   lugar   dos objetos cambiaron de sitio       → arrastrar uno sobre el otro
 *   nuevo   llegó un objeto que no estaba        → sacarlo de la escena arrastrándolo
 *   falta   se llevó un objeto (queda un «?»)    → arrastrar del baúl el objeto que faltaba
 *
 * Coordenadas normalizadas 0..1 del mundo de diseño (x ancho, y alto).
 *
 *   ReglasEscena.crearAzar(semilla) · leerOpciones("?semilla=7&n=2") · parametrosNivel(cfg, nivel)
 *   ReglasEscena.crearPartida(cfg, opciones, nivel) → { nivel, escenario, rondas, inicio, semilla, params, final, sindemo }
 *   ReglasEscena.rondaDemo(cfg) · validar(cfg, ronda, previa) · validarPartida(cfg, partida)
 *   ReglasEscena.evaluar{Color,Tamano,Giro,Nuevo,Falta,Lugar}(…)   → { ok, motivo }
 *   ReglasEscena.estrellas(errores) · crearEstadoAyuda · registrarIntento · registrarActividad · ayuda · ayudaDada
 *
 * Una ronda:
 *   { n, titulo, escenario, oculta ("apagon"|"cortina"|"humo"), patron, obras:[ids], antes:{id:color},
 *     huecos:[{id,x,y,esc,fase}], libre:{x,y,esc}|null, cambios:[cambio…], bandeja:[ids]|null, observacionMs }
 *   cambio = { tipo, id, … }  color: {de,a,ciclo}  tamano: {factor}  giro: {grados}  lugar: {con}  nuevo: {color}  falta: {}
 *
 * Opciones de URL: semilla=7  n=1..4 (ronda inicial)  escenario=0|1|2|id  oculta=apagon|cortina|humo  patron=libre|dos|arco|escalera
 *   tipos=color,giro (tipos de la ronda inicial)  obras=a,b,c  final=1  sindemo=1  edad=3|5
 */
(function (global) {
    "use strict";

    var TIPOS = ["color", "tamano", "giro", "lugar", "nuevo", "falta"];

    function azarDe(rnd) { return typeof rnd === "function" ? rnd() : Math.random(); }
    function entero(rnd, n) { return Math.min(n - 1, Math.floor(azarDe(rnd) * n)); }
    function barajar(a, rnd) {
        var r = a.slice();
        for (var i = r.length - 1; i > 0; i--) { var j = entero(rnd, i + 1), t = r[i]; r[i] = r[j]; r[j] = t; }
        return r;
    }
    function elegir(a, rnd) { return a[entero(rnd, a.length)]; }
    function juego(cfg) { return (cfg && cfg.juego) || {}; }
    function objetos(cfg) { return (cfg && cfg.objetos) || {}; }
    function colores(cfg) { return (cfg && cfg.colores) || {}; }
    function idsObj(cfg) { return Object.keys(objetos(cfg)); }
    function idsCol(cfg) { return Object.keys(colores(cfg)); }
    function unicos(a) { return a.filter(function (x, q) { return a.indexOf(x) === q; }).length === a.length; }
    function parecidosDe(cfg, c) { return ((colores(cfg)[c] || {}).parecidos || []).filter(function (p) { return !!colores(cfg)[p]; }); }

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
        var obras = lista(p.get("obras")), tipos = lista(p.get("tipos"));
        if (obras.length) o.obras = obras;
        if (tipos.length) o.tipos = tipos.filter(function (t) { return TIPOS.indexOf(t) >= 0; });
        var esc = p.get("escenario");
        if (esc !== null && esc !== "") o.escenario = /^\d+$/.test(esc) ? Number(esc) : esc;
        var oc = p.get("oculta") || p.get("ocultamiento");
        if (oc) o.oculta = oc;
        var pa = p.get("patron");
        if (pa) o.patron = pa;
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
        function v(k, def) { return pn[k] !== undefined ? pn[k] : (j[k] !== undefined ? j[k] : def); }
        return {
            nivel: id,
            aspecto: j.aspecto || 16 / 9,
            ayudaMs: v("ayudaMs", 14000),
            ayudaRepetirMs: v("ayudaRepetirMs", 12000),
            erroresParaPista: v("erroresParaPista", 3),
            radioObjeto: v("radioObjeto", 96),
            factoresTamano: v("factoresTamano", [1.65, 0.58]),
            gradosGiro: v("gradosGiro", [180]),
            ventanaTamano: v("ventanaTamano", [0.86, 1.16]),
            ventanaGiro: v("ventanaGiro", 30),
            esperaColorMs: v("esperaColorMs", 1300),
            sobreColores: v("coloresCiclo", 4),
            distanciaSalida: v("distanciaSalida", 260),
            bandeja: v("bandeja", 3),
            parecidos: !!v("parecidos", false)
        };
    }

    // ---------------------------------------------------------------- puestos de los objetos

    /** Escala por profundidad: lo que está más arriba (lejos) se ve algo más pequeño. */
    function escalaEn(y) { return 0.88 + Math.max(0, Math.min(1, (y - 0.3) / 0.4)) * 0.26; }

    var X0 = 0.14, X1 = 0.86, Y0 = 0.31, Y1 = 0.68;

    function puestosBase(n, patron, rnd) {
        var pts = [], i, col, fil;
        if (patron === "dos") {
            var arriba = Math.ceil(n / 2), cuantos = [arriba, n - arriba];
            for (fil = 0; fil < 2; fil++) {
                var m2 = cuantos[fil], paso = (X1 - X0) / Math.max(1, m2);
                for (col = 0; col < m2; col++) pts.push({ x: X0 + paso * (col + 0.5) + (fil && m2 > 1 ? paso * 0.12 : 0), y: (fil ? 0.63 : 0.39) + (azarDe(rnd) - 0.5) * 0.045 });
            }
        } else if (patron === "arco") {
            for (i = 0; i < n; i++) {
                var t = n === 1 ? 0.5 : i / (n - 1), x = X0 + (X1 - X0) * t, y = 0.63 - Math.sin(t * Math.PI) * 0.27;
                pts.push({ x: x, y: y + (azarDe(rnd) - 0.5) * 0.03 });
            }
        } else if (patron === "escalera") {
            for (i = 0; i < n; i++) {
                var u = n === 1 ? 0.5 : i / (n - 1);
                pts.push({ x: X0 + (X1 - X0) * u, y: Y0 + 0.05 + (Y1 - Y0 - 0.1) * (i % 2 ? 0.88 - u * 0.16 : 0.12 + u * 0.16) });
            }
        } else {
            // libre: puntos al azar con separación mínima (rejilla de respaldo si no cabe)
            var sepX = 0.118, sepY = 0.16;
            for (var intento = 0; intento < 400 && pts.length < n; intento++) {
                var c = { x: X0 + azarDe(rnd) * (X1 - X0), y: Y0 + azarDe(rnd) * (Y1 - Y0) };
                var ok = pts.every(function (p) { var dx = (p.x - c.x) / sepX, dy = (p.y - c.y) / sepY; return dx * dx + dy * dy >= 1 && Math.hypot((p.x - c.x) * 1600, (p.y - c.y) * 900) >= 185; });
                if (ok) pts.push(c);
            }
            if (pts.length < n) return puestosBase(n, "dos", rnd);
        }
        return pts.map(function (p) { return { x: Math.max(X0, Math.min(X1, p.x)), y: Math.max(Y0, Math.min(Y1, p.y)) }; });
    }

    function minDist(pts) { var m = 1e9; for (var a = 0; a < pts.length; a++) for (var b = a + 1; b < pts.length; b++) m = Math.min(m, Math.hypot((pts[a].x - pts[b].x) * 1600, (pts[a].y - pts[b].y) * 900)); return m; }
    /** Puestos del patrón; si quedan demasiado juntos, se reparte en dos filas. */
    function puestosPatron(n, patron, rnd) {
        var p = puestosBase(n, patron, rnd);
        return minDist(p) >= 170 ? p : puestosBase(n, "dos", rnd);
    }

    // ---------------------------------------------------------------- elección de objetos y colores

    function forzadosObj(cfg, v) { var c = objetos(cfg); return (v || []).filter(function (id, i, a) { return c[id] && a.indexOf(id) === i; }); }

    function elegirObras(cfg, rnd, n, previa, usados) {
        var todos = idsObj(cfg), prev = previa ? previa.obras.concat(previa.nuevoId ? [previa.nuevoId] : []) : [];
        var estricto = todos.filter(function (id) { return prev.indexOf(id) < 0 && (!usados || usados.indexOf(id) < 0); });
        var pool = estricto.length >= n ? estricto : todos.filter(function (id) { return prev.indexOf(id) < 0; });
        if (pool.length < n) pool = todos.slice();
        return barajar(pool, rnd).slice(0, n);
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

    // ---------------------------------------------------------------- tipos de cambio de la ronda

    /**
     * Elige `k` tipos distintos del conjunto permitido. Prefiere tipos que NO han salido en la partida (para que el niño vea los seis) y que no
     * repitan los de la ronda anterior; si no alcanza, relaja primero lo de la partida y luego lo de la ronda anterior.
     */
    function elegirTipos(permitidos, k, rnd, vistos, previos) {
        var res = [], pool = permitidos.slice();
        while (res.length < k && pool.length) {
            var fase1 = pool.filter(function (t) { return vistos.indexOf(t) < 0 && previos.indexOf(t) < 0; });
            var fase2 = pool.filter(function (t) { return previos.indexOf(t) < 0; });
            var cand = fase1.length ? fase1 : (fase2.length ? fase2 : pool);
            var t = elegir(cand, rnd);
            res.push(t);
            pool = pool.filter(function (x) { return x !== t; });
        }
        return res;
    }

    /** Colores de antes de todos los objetos (distintos entre sí) y de un posible objeto nuevo. */
    function sortearColores(cfg, rnd, ids) {
        var C = idsCol(cfg);
        if (C.length < ids.length) return null;
        var orden = barajar(C, rnd), antes = {};
        ids.forEach(function (id, q) { antes[id] = orden[q]; });
        return antes;
    }

    function cicloColor(cfg, rnd, de, a, total, parecidos, ocupados) {
        var C = idsCol(cfg), ciclo = [a, de];
        var par = parecidos ? barajar(parecidosDe(cfg, de), rnd).concat(parecidosDe(cfg, a)) : [];
        par.forEach(function (c) { if (ciclo.length < total && ciclo.indexOf(c) < 0) ciclo.push(c); });
        barajar(C.filter(function (c) { return ciclo.indexOf(c) < 0 && ocupados.indexOf(c) < 0; }), rnd).forEach(function (c) { if (ciclo.length < total) ciclo.push(c); });
        barajar(C.filter(function (c) { return ciclo.indexOf(c) < 0; }), rnd).forEach(function (c) { if (ciclo.length < total) ciclo.push(c); });
        // el color actual (a) va primero; el resto en orden barajado (el original no queda siempre al lado)
        var resto = barajar(ciclo.slice(1), rnd);
        return [a].concat(resto);
    }

    /**
     * Cambios de la ronda. `idx` son los índices (en obras) libres para cambiar. Devuelve { cambios, libreUsado, nuevoId, bandeja } o null.
     */
    function crearCambios(cfg, rnd, ronda, tipos, params, antes) {
        var j = juego(cfg), n = ronda.obras.length, libres = barajar(ronda.obras.map(function (_, q) { return q; }), rnd), cambios = [], nuevoId = null, bandeja = null, usaLibre = false;
        var colUsados = ronda.obras.map(function (id) { return antes[id]; });
        for (var t = 0; t < tipos.length; t++) {
            var tipo = tipos[t], q, id, c;
            if (tipo === "lugar") {
                if (libres.length < 2) return null;
                var q1 = libres.shift(), q2 = libres.shift();
                cambios.push({ tipo: "lugar", id: ronda.obras[q1], con: ronda.obras[q2], hueco: q1, hueco2: q2 });
                continue;
            }
            if (tipo === "nuevo") {
                var fuera = idsObj(cfg).filter(function (o) { return ronda.obras.indexOf(o) < 0; });
                if (!fuera.length) return null;
                nuevoId = elegir(barajar(fuera, rnd), rnd);
                var libreCol = idsCol(cfg).filter(function (cc) { return colUsados.indexOf(cc) < 0; });
                var colNuevo = libreCol.length ? elegir(libreCol, rnd) : elegir(idsCol(cfg), rnd);
                cambios.push({ tipo: "nuevo", id: nuevoId, color: colNuevo, hueco: n });
                usaLibre = true;
                continue;
            }
            if (!libres.length) return null;
            q = libres.shift(); id = ronda.obras[q];
            if (tipo === "color") {
                var cand = idsCol(cfg).filter(function (cc) { return cc !== antes[id]; });
                var par = params.parecidos ? cand.filter(function (cc) { return parecidosDe(cfg, antes[id]).indexOf(cc) >= 0; }) : [];
                var a = par.length ? elegir(par, rnd) : elegir(cand, rnd);
                cambios.push({ tipo: "color", id: id, hueco: q, de: antes[id], a: a, ciclo: cicloColor(cfg, rnd, antes[id], a, params.sobreColores, params.parecidos, colUsados) });
            } else if (tipo === "tamano") {
                cambios.push({ tipo: "tamano", id: id, hueco: q, factor: elegir(params.factoresTamano, rnd) });
            } else if (tipo === "giro") {
                cambios.push({ tipo: "giro", id: id, hueco: q, grados: elegir(params.gradosGiro, rnd) });
            } else if (tipo === "falta") {
                cambios.push({ tipo: "falta", id: id, hueco: q });
                var otros = idsObj(cfg).filter(function (o) { return ronda.obras.indexOf(o) < 0 && o !== nuevoId; });
                var extra = barajar(otros, rnd).slice(0, Math.max(2, params.bandeja) - 1);
                bandeja = barajar([id].concat(extra), rnd);
            } else return null;
            void c;
        }
        // que no se cambie casi todo: debe quedar al menos un objeto igual
        var tocados = {};
        cambios.forEach(function (cc) { if (cc.tipo !== "nuevo") { tocados[cc.id] = 1; if (cc.con) tocados[cc.con] = 1; } });
        if (Object.keys(tocados).length >= n) return null;
        if (bandeja) {
            // los objetos de la bandeja que no son el que falta no pueden ser el nuevo
            bandeja = bandeja.filter(function (b) { return b !== nuevoId; });
            var f = cambios.filter(function (cc) { return cc.tipo === "falta"; })[0];
            if (f && bandeja.indexOf(f.id) < 0) bandeja.push(f.id);
            bandeja = barajar(bandeja, rnd);
        }
        void j; void usaLibre;
        return { cambios: cambios, nuevoId: nuevoId, bandeja: bandeja };
    }

    // ---------------------------------------------------------------- rondas

    function crearRonda(cfg, i, rnd, ctx) {
        ctx = ctx || {};
        var j = juego(cfg), params = ctx.params || parametrosNivel(cfg, ctx.nivel);
        var def = ((j.rondas || {})[params.nivel] || [])[i] || {};
        var previa = ctx.previa || null, op = ctx.forzar || {};
        var n = def.obras || 4, k = Math.max(1, def.cambian || 1);
        var permitidos = (def.tipos && def.tipos.length ? def.tipos : TIPOS).filter(function (t) { return TIPOS.indexOf(t) >= 0; });
        var vistos = ctx.vistos || [], previos = previa ? previa.cambios.map(function (c) { return c.tipo; }) : [];
        var fo = forzadosObj(cfg, op.obras);
        var obras = fo.length ? fo.slice() : elegirObras(cfg, rnd, n, previa, ctx.usados);
        n = obras.length;
        var oculta = op.oculta || elegirDistinto(j.ocultamientos || ["apagon"], previa && previa.oculta, rnd);
        var patron = op.patron || elegirDistinto(j.patrones || ["libre"], previa && previa.patron, rnd);
        var res = null, ronda = null, antes = null, intento;
        for (intento = 0; intento < 60 && !res; intento++) {
            var tipos = op.tipos && op.tipos.length && intento < 30 ? op.tipos.slice(0, k) : elegirTipos(permitidos, k, rnd, vistos, previos);
            tipos = tipos.filter(function (t) { return t === "nuevo"; }).concat(tipos.filter(function (t) { return t !== "nuevo"; }));
            // «lugar» necesita dos objetos y sin ese par no hay cambio claro; «nuevo» necesita un puesto libre extra
            var con = tipos.indexOf("nuevo") >= 0;
            var puestos = puestosPatron(n + (con ? 1 : 0), patron, rnd);
            var orden = barajar(puestos.map(function (_, q) { return q; }), rnd);
            var asignados = obras.map(function (_, q) { return puestos[orden[q]]; });
            var libre = con ? puestos[orden[n]] : null;
            antes = sortearColores(cfg, rnd, obras.concat(con ? ["__nuevo"] : []));
            if (!antes) continue;
            ronda = {
                n: i + 1, titulo: def.titulo || ("RONDA " + (i + 1)), escenario: ctx.escenario || 0, oculta: oculta, patron: patron,
                obras: obras, antes: antes,
                huecos: obras.map(function (id, q) { return { id: id, x: asignados[q].x, y: asignados[q].y, esc: escalaEn(asignados[q].y), fase: azarDe(rnd) * Math.PI * 2 }; }),
                libre: libre ? { x: libre.x, y: libre.y, esc: escalaEn(libre.y) } : null,
                cambios: [], bandeja: null, nuevoId: null, observacionMs: def.observacionMs || 6000
            };
            res = crearCambios(cfg, rnd, ronda, tipos, params, antes);
        }
        if (!res) throw new Error("no se pudo sortear la ronda " + (i + 1));
        ronda.cambios = res.cambios; ronda.bandeja = res.bandeja; ronda.nuevoId = res.nuevoId;
        if (res.nuevoId) { ronda.antes[res.nuevoId] = ronda.antes.__nuevo; }
        delete ronda.antes.__nuevo;
        res.cambios.forEach(function (c) { if (c.tipo === "nuevo") ronda.antes[c.id] = c.color; });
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
        var rondas = [], previa = null, usados = [], vistos = [];
        for (var i = 0; i < defs.length; i++) {
            var forzar = { oculta: op.oculta, patron: op.patron };
            if (i === inicio) { forzar.obras = op.obras; forzar.tipos = op.tipos; }
            var r = crearRonda(cfg, i, rnd, { params: params, escenario: escenario, previa: previa, forzar: forzar, usados: usados, vistos: vistos });
            rondas.push(r);
            previa = r;
            usados = usados.concat(r.obras);
            r.cambios.forEach(function (c) { if (vistos.indexOf(c.tipo) < 0) vistos.push(c.tipo); });
        }
        return { nivel: params.nivel, escenario: escenario, rondas: rondas, inicio: inicio, semilla: semilla, params: params, final: !!op.final, sindemo: !!op.sindemo };
    }

    /** Ronda fija del tutorial: cuatro objetos y UN cambio de tamaño (el gesto más claro para ver en la mano). */
    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {}, params = parametrosNivel(cfg, d.nivel);
        var obras = forzadosObj(cfg, d.obras);
        if (obras.length < 3) obras = idsObj(cfg).slice(0, 4);
        var cols = idsCol(cfg), antes = {};
        obras.forEach(function (id, q) { antes[id] = (d.antes || {})[id] || cols[q % cols.length]; });
        var cid = d.cambia && obras.indexOf(d.cambia) >= 0 ? d.cambia : obras[0];
        var tipo = TIPOS.indexOf(d.tipo) >= 0 ? d.tipo : "tamano";
        var pts = (d.puestos && d.puestos.length >= obras.length ? d.puestos : [[0.3, 0.4], [0.5, 0.58], [0.7, 0.4], [0.86, 0.6]]).map(function (p) { return { x: p[0], y: p[1] }; });
        var q0 = obras.indexOf(cid), cambio = { tipo: tipo, id: cid, hueco: q0 };
        if (tipo === "tamano") cambio.factor = d.factor || 1.7;
        else if (tipo === "giro") cambio.grados = d.grados || 180;
        else if (tipo === "color") { cambio.de = antes[cid]; cambio.a = cols.filter(function (c) { return c !== antes[cid]; })[0]; cambio.ciclo = [cambio.a, cols[(cols.indexOf(cambio.a) + 1) % cols.length] === antes[cid] ? cols[(cols.indexOf(cambio.a) + 2) % cols.length] : cols[(cols.indexOf(cambio.a) + 1) % cols.length], antes[cid]]; }
        return {
            n: 0, titulo: "DEMO", escenario: indiceEscenario(cfg, d.escenario === undefined ? 0 : d.escenario, null), oculta: d.oculta || "apagon", patron: "libre",
            obras: obras, antes: antes,
            huecos: obras.map(function (id, q) { return { id: id, x: pts[q].x, y: pts[q].y, esc: escalaEn(pts[q].y), fase: q * 2.1 }; }),
            libre: null, cambios: [cambio], bandeja: null, nuevoId: null, observacionMs: d.observacionMs || 3200, params: params
        };
    }

    // ---------------------------------------------------------------- validación

    function validar(cfg, ronda, previa) {
        var p = [], O = objetos(cfg), C = colores(cfg);
        if (!ronda) return ["sin ronda"];
        var n = ronda.n;
        if (ronda.obras.length < 3) p.push("ronda " + n + ": muy pocos objetos");
        if (!ronda.cambios.length) p.push("ronda " + n + ": sin cambios");
        if (!unicos(ronda.obras)) p.push("ronda " + n + ": objetos repetidos");
        ronda.obras.forEach(function (id) {
            if (!O[id]) p.push("ronda " + n + ": id fuera del catálogo " + id);
            if (!C[ronda.antes[id]]) p.push("ronda " + n + ": color inválido en " + id);
        });
        if (!unicos(ronda.obras.map(function (id) { return ronda.antes[id]; }))) p.push("ronda " + n + ": colores repetidos");
        if (!unicos(ronda.cambios.map(function (c) { return c.tipo; }))) p.push("ronda " + n + ": dos cambios del mismo tipo");
        var tocados = [];
        ronda.cambios.forEach(function (c) {
            if (TIPOS.indexOf(c.tipo) < 0) p.push("ronda " + n + ": tipo desconocido " + c.tipo);
            if (c.tipo === "nuevo") {
                if (ronda.obras.indexOf(c.id) >= 0) p.push("ronda " + n + ": el objeto nuevo ya estaba");
                if (!ronda.libre) p.push("ronda " + n + ": objeto nuevo sin puesto libre");
                if (ronda.obras.some(function (id) { return ronda.antes[id] === c.color; })) p.push("ronda " + n + ": el nuevo repite un color");
                return;
            }
            if (ronda.obras.indexOf(c.id) < 0) { p.push("ronda " + n + ": cambio sobre un objeto que no está: " + c.id); return; }
            if (tocados.indexOf(c.id) >= 0) p.push("ronda " + n + ": objeto con dos cambios " + c.id);
            tocados.push(c.id);
            if (ronda.obras.indexOf(c.id) !== c.hueco) p.push("ronda " + n + ": hueco de " + c.id + " incorrecto");
            if (c.tipo === "color") {
                if (c.de !== ronda.antes[c.id]) p.push("ronda " + n + ": color original de " + c.id + " no coincide");
                if (c.a === c.de) p.push("ronda " + n + ": " + c.id + " «cambió» al mismo color");
                if (c.ciclo.indexOf(c.de) < 0 || c.ciclo[0] !== c.a) p.push("ronda " + n + ": ciclo de color mal armado en " + c.id);
                if (!unicos(c.ciclo)) p.push("ronda " + n + ": ciclo de color con repetidos");
            }
            if (c.tipo === "tamano" && !(Math.abs(c.factor - 1) > 0.25)) p.push("ronda " + n + ": cambio de tamaño casi invisible");
            if (c.tipo === "giro" && !c.grados) p.push("ronda " + n + ": giro de 0 grados");
            if (c.tipo === "lugar") {
                if (ronda.obras.indexOf(c.con) < 0 || c.con === c.id) p.push("ronda " + n + ": pareja de lugar inválida");
                else tocados.push(c.con);
            }
        });
        if (tocados.length >= ronda.obras.length) p.push("ronda " + n + ": no queda ningún objeto sin cambiar");
        var f = ronda.cambios.filter(function (c) { return c.tipo === "falta"; })[0];
        if (f) {
            if (!ronda.bandeja || ronda.bandeja.indexOf(f.id) < 0) p.push("ronda " + n + ": la bandeja no tiene el objeto que falta");
            else {
                if (!unicos(ronda.bandeja)) p.push("ronda " + n + ": bandeja con repetidos");
                if (ronda.bandeja.length < 3) p.push("ronda " + n + ": bandeja muy corta");
                ronda.bandeja.forEach(function (b) { if (b !== f.id && ronda.obras.indexOf(b) >= 0) p.push("ronda " + n + ": la bandeja trae un objeto que ya está en la escena (" + b + ")"); });
            }
        } else if (ronda.bandeja) p.push("ronda " + n + ": bandeja sin objeto que falte");
        if (ronda.huecos.length !== ronda.obras.length) p.push("ronda " + n + ": huecos incompletos");
        // los puestos no se pisan
        var todos = ronda.huecos.concat(ronda.libre ? [ronda.libre] : []);
        for (var a = 0; a < todos.length; a++) for (var b = a + 1; b < todos.length; b++) {
            var dx = (todos[a].x - todos[b].x) * 1600, dy = (todos[a].y - todos[b].y) * 900;
            if (Math.hypot(dx, dy) < 150) p.push("ronda " + n + ": dos puestos muy juntos");
        }
        if (previa) {
            var mismas = ronda.obras.length === previa.obras.length && ronda.obras.every(function (id) { return previa.obras.indexOf(id) >= 0; });
            if (mismas) p.push("ronda " + n + ": mismos objetos que la ronda anterior");
            var tp = previa.cambios.map(function (c) { return c.tipo; }).sort().join(), tr = ronda.cambios.map(function (c) { return c.tipo; }).sort().join();
            if (tp === tr) p.push("ronda " + n + ": mismos tipos de cambio que la ronda anterior (" + tr + ")");
        }
        return p;
    }

    function validarPartida(cfg, partida) {
        var p = [];
        partida.rondas.forEach(function (r, i) {
            validar(cfg, r, i > 0 ? partida.rondas[i - 1] : null).forEach(function (m) { p.push(m); });
        });
        return p;
    }

    // ---------------------------------------------------------------- juego: ¿deshace el cambio?

    function normGrados(g) { var x = ((g + 180) % 360 + 360) % 360 - 180; return x; }

    /** El niño dejó el objeto con este color tras dejar de tocar. ok si es el original. */
    function evaluarColor(cambio, color) {
        if (!cambio || cambio.tipo !== "color") return { ok: false, motivo: "sin_cambio" };
        if (color === cambio.de) return { ok: true, motivo: "ok" };
        return { ok: false, motivo: color === cambio.a ? "igual_que_antes" : "otro_color" };
    }
    /** Tamaño actual (escala respecto del tamaño original). */
    function evaluarTamano(cambio, escala, params) {
        var v = (params && params.ventanaTamano) || [0.86, 1.16];
        if (!cambio || cambio.tipo !== "tamano") return { ok: false, motivo: "sin_cambio" };
        if (escala >= v[0] && escala <= v[1]) return { ok: true, motivo: "ok" };
        var casi = escala >= v[0] * 0.85 && escala <= v[1] * 1.15;
        return { ok: false, motivo: casi ? "casi" : (escala > v[1] ? "grande" : "chico") };
    }
    /** Ángulo actual en grados (0 = derecho). */
    function evaluarGiro(cambio, grados, params) {
        var v = (params && params.ventanaGiro) || 30;
        if (!cambio || cambio.tipo !== "giro") return { ok: false, motivo: "sin_cambio" };
        if (Math.abs(normGrados(grados)) <= v) return { ok: true, motivo: "ok" };
        return { ok: false, motivo: Math.abs(normGrados(grados)) <= v * 2 ? "casi" : "torcido" };
    }
    /** Distancia (px del mundo) a la que quedó el objeto nuevo respecto de su puesto. */
    function evaluarNuevo(cambio, distancia, params) {
        var d = (params && params.distanciaSalida) || 260;
        if (!cambio || cambio.tipo !== "nuevo") return { ok: false, motivo: "sin_cambio" };
        return distancia >= d ? { ok: true, motivo: "ok" } : { ok: false, motivo: "cerca" };
    }
    /** Objeto de la bandeja soltado sobre el hueco. */
    function evaluarFalta(cambio, id) {
        if (!cambio || cambio.tipo !== "falta") return { ok: false, motivo: "sin_cambio" };
        return id === cambio.id ? { ok: true, motivo: "ok" } : { ok: false, motivo: "otro_objeto" };
    }
    /** El niño soltó el objeto `id` sobre el objeto `sobre`. */
    function evaluarLugar(cambio, id, sobre) {
        if (!cambio || cambio.tipo !== "lugar") return { ok: false, motivo: "sin_cambio" };
        var par = [cambio.id, cambio.con];
        if (id !== sobre && par.indexOf(id) >= 0 && par.indexOf(sobre) >= 0) return { ok: true, motivo: "ok" };
        return { ok: false, motivo: par.indexOf(id) >= 0 ? "otro_objeto" : "sin_cambio" };
    }
    /** El cambio de la ronda que toca a este objeto (también a la pareja de un cambio de lugar). */
    function cambioDe(ronda, id) {
        if (!ronda) return null;
        return ronda.cambios.filter(function (c) { return c.id === id || (c.tipo === "lugar" && c.con === id); })[0] || null;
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
     * Llamar en cada cuadro con el dt. `pendientes` = índices (hueco) de los cambios sin deshacer.
     * Nivel 1: el objeto se agita; nivel 2 (segunda ayuda seguida): además aparece el ícono del gesto que hace falta.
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

    global.ReglasEscena = {
        TIPOS: TIPOS, crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel, escalaEn: escalaEn,
        crearPartida: crearPartida, crearRonda: crearRonda, rondaDemo: rondaDemo,
        validar: validar, validarPartida: validarPartida,
        evaluarColor: evaluarColor, evaluarTamano: evaluarTamano, evaluarGiro: evaluarGiro, evaluarNuevo: evaluarNuevo, evaluarFalta: evaluarFalta, evaluarLugar: evaluarLugar, cambioDe: cambioDe,
        estrellas: estrellas,
        crearEstadoAyuda: crearEstadoAyuda, registrarIntento: registrarIntento, registrarActividad: registrarActividad, ayuda: ayuda, ayudaDada: ayudaDada
    };
    if (typeof module !== "undefined" && module.exports) module.exports = global.ReglasEscena;
})(typeof window !== "undefined" ? window : globalThis);
