/**
 * ReglasPintor — reglas puras de «El Cambio de Color de la Pelota» (Multisensorial, ¿Qué cambió?: «El pintor travieso»).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos, colores de antes, cuáles cambian y a qué color, qué botes de pintura hay,
 * cómo se oculta el cambio, cómo se coloca el estante) y decide si el niño devolvió el color original a un objeto que sí cambió.
 * Todo por identificadores (objeto y color); ningún texto ni número del juego vive aquí (salen de config.json → juego / objetos / colores).
 *
 * Coordenadas normalizadas 0..1 del mundo de diseño (x ancho, y alto).
 *
 *   ReglasPintor.crearAzar(semilla)                  → azar() determinista 0..1 (mulberry32)
 *   ReglasPintor.leerOpciones("?semilla=7&n=2")      → opciones desde la URL (ver abajo)
 *   ReglasPintor.parametrosNivel(cfg, nivel)         → { nivel, aspecto, ayudaMs, ayudaRepetirMs, erroresParaPista, radioObjeto }
 *   ReglasPintor.crearPartida(cfg, opciones, nivel)  → { nivel, escenario, rondas:[ronda…], inicio, semilla, params }
 *   ReglasPintor.rondaDemo(cfg)                      → ronda fija del tutorial
 *   ReglasPintor.validar(cfg, ronda, previa)         → [problemas] de una ronda (vacío = correcta)
 *   ReglasPintor.validarPartida(cfg, partida)        → [problemas] de toda la partida
 *   ReglasPintor.evaluar(ronda, id, color, hechos)   → { ok, motivo, cambio }   motivo: "ok" | "sin_cambio" | "ya_tiene" | "otro_color"
 *   ReglasPintor.estrellas(errores)                  → 1..3 estrellas de una ronda (sin castigo: solo ánimo)
 *   ReglasPintor.crearEstadoAyuda(params) · registrarIntento · registrarActividad · ayuda · ayudaDada
 *
 * Una ronda:
 *   { n, titulo, escenario, oculta ("flash"|"apagon"|"pintura"), disp ("fila"|"arco"|"zigzag"), trueque:bool,
 *     obras:[ids en orden de hueco], huecos:[{id,x,y,fase}], antes:{id:color}, despues:{id:color},
 *     cambios:[{id,hueco,de,a}], potes:[colores], observacionMs, parecidos:bool }
 *
 * Opciones de URL: obras=a,b,c  cambian=x,y  escenario=0|1|2 (o id)  oculta=flash|apagon|pintura  disp=fila|arco|zigzag  trueque=1
 *   semilla=7  n=1..4 (ronda inicial)  final=1  sindemo=1  edad=3|5.   obras/cambian/trueque se aplican SOLO a la ronda inicial.
 */
(function (global) {
    "use strict";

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
        var obras = lista(p.get("obras")), camb = lista(p.get("cambian"));
        if (obras.length) o.obras = obras;
        if (camb.length) o.cambian = camb;
        var esc = p.get("escenario");
        if (esc !== null && esc !== "") o.escenario = /^\d+$/.test(esc) ? Number(esc) : esc;
        var oc = p.get("oculta") || p.get("ocultamiento");
        if (oc) o.oculta = oc;
        var dp = p.get("disp");
        if (dp) o.disp = dp;
        var tr = p.get("trueque");
        if (tr === "1" || tr === "true") o.trueque = true;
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
        return {
            nivel: id,
            aspecto: j.aspecto || 16 / 9,
            ayudaMs: pn.ayudaMs || j.ayudaMs || 14000,
            ayudaRepetirMs: pn.ayudaRepetirMs || j.ayudaRepetirMs || 12000,
            erroresParaPista: pn.erroresParaPista || j.erroresParaPista || 3,
            radioObjeto: pn.radioObjeto || j.radioObjeto || 96
        };
    }

    // ---------------------------------------------------------------- estante

    /** Posiciones de los huecos del estante según la disposición. n de 2 a 6. */
    function posicionesHuecos(n, disp, rnd) {
        var sep = n <= 3 ? 0.17 : n === 4 ? 0.155 : n === 5 ? 0.14 : 0.125, x0 = 0.5 - sep * (n - 1) / 2, y = 0.33, r = [];
        for (var i = 0; i < n; i++) {
            var dy = 0;
            if (disp === "arco") dy = -0.05 * Math.cos((i - (n - 1) / 2) / Math.max(1, (n - 1) / 2) * Math.PI / 2) + 0.02;
            else if (disp === "zigzag") dy = (i % 2 ? 0.025 : -0.025);
            r.push({ x: x0 + sep * i, y: y + dy, fase: azarDe(rnd) * Math.PI * 2 });
        }
        return r;
    }

    // ---------------------------------------------------------------- elección de objetos y colores

    function forzadosObj(cfg, v) { var c = objetos(cfg); return (v || []).filter(function (id, i, a) { return c[id] && a.indexOf(id) === i; }); }

    function elegirObras(cfg, rnd, n, previa, usados) {
        var todos = idsObj(cfg), prev = previa ? previa.obras : [];
        var estricto = todos.filter(function (id) { return prev.indexOf(id) < 0 && (!usados || usados.indexOf(id) < 0); });
        var pool = estricto.length >= n ? estricto : todos.filter(function (id) { return prev.indexOf(id) < 0; });
        if (pool.length < n) pool = todos.slice();
        return barajar(pool, rnd).slice(0, n);
    }

    /**
     * Colores de antes (todos distintos) y de después. Solo cambian `idx` (posiciones en obras). Con `trueque` (2 cambios) intercambian
     * sus colores entre sí; si no, cada uno toma un color nuevo que no tiene ningún objeto que NO cambió ni otro cambio, y, con `parecidos`,
     * un color PARECIDO al original (celeste ↔ azul…) siempre que se pueda. Devuelve null si no encuentra una combinación válida.
     */
    function sortearColores(cfg, rnd, obras, idx, trueque, parecidos, forzarAntes) {
        var C = idsCol(cfg), n = obras.length, k = idx.length;
        if (C.length < n) return null;
        for (var intento = 0; intento < 200; intento++) {
            var orden = barajar(C, rnd), antes = {}, despues = {};
            obras.forEach(function (id, q) { antes[id] = (forzarAntes && forzarAntes[id]) || orden[q]; });
            if (!unicos(obras.map(function (id) { return antes[id]; }))) continue;
            obras.forEach(function (id) { despues[id] = antes[id]; });
            var usados = obras.filter(function (id, q) { return idx.indexOf(q) < 0; }).map(function (id) { return antes[id]; }), cambios = [], falla = false;
            if (trueque && k === 2) {
                var a = obras[idx[0]], b = obras[idx[1]];
                despues[a] = antes[b]; despues[b] = antes[a];
                cambios.push({ id: a, hueco: idx[0], de: antes[a], a: despues[a] }, { id: b, hueco: idx[1], de: antes[b], a: despues[b] });
            } else {
                idx.forEach(function (q) {
                    if (falla) return;
                    var id = obras[q], libres = C.filter(function (c) { return usados.indexOf(c) < 0 && c !== antes[id]; });
                    var par = libres.filter(function (c) { return parecidosDe(cfg, antes[id]).indexOf(c) >= 0; });
                    if (parecidos && !par.length && intento < 120) { falla = true; return; }
                    var nuevo = (parecidos && par.length) ? elegir(par, rnd) : (libres.length ? elegir(libres, rnd) : null);
                    if (!nuevo) { falla = true; return; }
                    usados.push(nuevo); despues[id] = nuevo;
                    cambios.push({ id: id, hueco: q, de: antes[id], a: nuevo });
                });
            }
            if (!falla) return { antes: antes, despues: despues, cambios: cambios };
        }
        return null;
    }

    /** Botes de pintura: los colores originales de lo que cambió + señuelos (con `parecidos`, primero los colores parecidos a los originales). */
    function elegirPotes(cfg, rnd, cambios, total, parecidos) {
        var C = idsCol(cfg), potes = cambios.map(function (c) { return c.de; }), extra = [];
        if (parecidos) cambios.forEach(function (c) { parecidosDe(cfg, c.de).forEach(function (p) { if (potes.indexOf(p) < 0 && extra.indexOf(p) < 0) extra.push(p); }); });
        extra = barajar(extra, rnd);
        var resto = barajar(C.filter(function (c) { return potes.indexOf(c) < 0 && extra.indexOf(c) < 0; }), rnd);
        var cola = extra.concat(resto);
        while (potes.length < total && cola.length) potes.push(cola.shift());
        return barajar(potes, rnd);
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
        var n = def.obras || 3, k = Math.min(def.cambian || 1, n - 1), parecidos = !!def.parecidos;
        var potesN = Math.max(k + 1, def.potes || (k + 2));
        var fo = forzadosObj(cfg, op.obras);
        var obras = fo.length ? fo.slice() : elegirObras(cfg, rnd, n, previa, ctx.usados);
        var fc = forzadosObj(cfg, op.cambian).filter(function (id) { return obras.indexOf(id) >= 0; });
        var idx = fc.length ? fc.map(function (id) { return obras.indexOf(id); }) : barajar(obras.map(function (_, q) { return q; }), rnd).slice(0, k).sort(function (a, b) { return a - b; });
        k = idx.length;
        var trueque = k === 2 && (op.trueque === true || (op.trueque === undefined && !!def.trueque && azarDe(rnd) < (def.pTrueque === undefined ? 0.5 : def.pTrueque)));
        var col = sortearColores(cfg, rnd, obras, idx, trueque, parecidos) || sortearColores(cfg, rnd, obras, idx, trueque, false) || sortearColores(cfg, rnd, obras, idx, false, false);
        if (!col) throw new Error("no se pudo sortear los colores");
        var oculta = op.oculta || elegirDistinto(j.ocultamientos || ["flash"], previa && previa.oculta, rnd);
        var disp = op.disp || elegirDistinto(j.disposiciones || ["fila"], previa && previa.disp, rnd);
        var pos = posicionesHuecos(obras.length, disp, rnd);
        return {
            n: i + 1,
            titulo: def.titulo || ("RONDA " + (i + 1)),
            escenario: ctx.escenario || 0,
            oculta: oculta, disp: disp, trueque: col.cambios.length === 2 && col.cambios[0].a === col.cambios[1].de && col.cambios[1].a === col.cambios[0].de,
            obras: obras,
            huecos: obras.map(function (id, q) { return { id: id, x: pos[q].x, y: pos[q].y, fase: pos[q].fase }; }),
            antes: col.antes, despues: col.despues, cambios: col.cambios,
            potes: elegirPotes(cfg, rnd, col.cambios, potesN, parecidos),
            observacionMs: def.observacionMs || 6000,
            parecidos: parecidos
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
            var forzar = { oculta: op.oculta, disp: op.disp };
            if (i === inicio) { forzar.obras = op.obras; forzar.cambian = op.cambian; forzar.trueque = op.trueque; }
            var r = crearRonda(cfg, i, rnd, { params: params, escenario: escenario, previa: previa, forzar: forzar, usados: usados });
            rondas.push(r);
            previa = r;
            usados = usados.concat(r.obras);
        }
        return { nivel: params.nivel, escenario: escenario, rondas: rondas, inicio: inicio, semilla: semilla, params: params, final: !!op.final, sindemo: !!op.sindemo };
    }

    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {}, params = parametrosNivel(cfg, d.nivel);
        var rnd = crearAzar(d.semilla === undefined ? 7 : d.semilla);
        var obras = forzadosObj(cfg, d.obras);
        if (obras.length < 3) obras = idsObj(cfg).slice(0, 3);
        var antes = {}, despues = {};
        obras.forEach(function (id, q) { antes[id] = (d.antes || {})[id] || idsCol(cfg)[q]; despues[id] = antes[id]; });
        var cid = d.cambia && obras.indexOf(d.cambia) >= 0 ? d.cambia : obras[0];
        var nuevo = d.a && colores(cfg)[d.a] ? d.a : idsCol(cfg).filter(function (c) { return !obras.some(function (id) { return antes[id] === c; }); })[0];
        despues[cid] = nuevo;
        var pos = posicionesHuecos(obras.length, "fila", rnd);
        var cambios = [{ id: cid, hueco: obras.indexOf(cid), de: antes[cid], a: nuevo }];
        var potes = (d.potes && d.potes.length ? d.potes.filter(function (c) { return colores(cfg)[c]; }) : []);
        if (potes.indexOf(antes[cid]) < 0) potes.push(antes[cid]);
        return {
            n: 0, titulo: "DEMO", escenario: indiceEscenario(cfg, d.escenario === undefined ? 0 : d.escenario, rnd), oculta: d.oculta || "flash", disp: "fila", trueque: false,
            obras: obras, huecos: obras.map(function (id, q) { return { id: id, x: pos[q].x, y: pos[q].y, fase: q * 2.1 }; }),
            antes: antes, despues: despues, cambios: cambios, potes: potes,
            observacionMs: d.observacionMs || 3200, parecidos: false, params: params
        };
    }

    // ---------------------------------------------------------------- validación

    function validar(cfg, ronda, previa) {
        var p = [], O = objetos(cfg), C = colores(cfg);
        if (!ronda) return ["sin ronda"];
        var n = ronda.n;
        if (ronda.obras.length < 2) p.push("ronda " + n + ": muy pocas obras");
        if (!ronda.cambios.length) p.push("ronda " + n + ": sin cambios");
        if (!unicos(ronda.obras)) p.push("ronda " + n + ": obras repetidas");
        ronda.obras.forEach(function (id) {
            if (!O[id]) p.push("ronda " + n + ": id fuera del catálogo " + id);
            if (!C[ronda.antes[id]]) p.push("ronda " + n + ": color de antes inválido en " + id);
            if (!C[ronda.despues[id]]) p.push("ronda " + n + ": color de después inválido en " + id);
        });
        if (!unicos(ronda.obras.map(function (id) { return ronda.antes[id]; }))) p.push("ronda " + n + ": colores de antes repetidos");
        if (!unicos(ronda.obras.map(function (id) { return ronda.despues[id]; }))) p.push("ronda " + n + ": colores de después repetidos");
        var idsC = ronda.cambios.map(function (c) { return c.id; });
        if (!unicos(idsC)) p.push("ronda " + n + ": objeto con dos cambios");
        if (ronda.cambios.length >= ronda.obras.length) p.push("ronda " + n + ": no queda ningún objeto sin cambiar");
        ronda.obras.forEach(function (id) {
            var c = ronda.cambios.filter(function (x) { return x.id === id; })[0];
            if (c) {
                if (ronda.antes[id] === ronda.despues[id]) p.push("ronda " + n + ": " + id + " marcado como cambiado pero igual");
                if (c.de !== ronda.antes[id] || c.a !== ronda.despues[id]) p.push("ronda " + n + ": cambio de " + id + " no coincide con antes/después");
                if (ronda.obras.indexOf(id) !== c.hueco) p.push("ronda " + n + ": hueco de " + id + " incorrecto");
                if (ronda.potes.indexOf(c.de) < 0) p.push("ronda " + n + ": falta el bote del color original de " + id);
            } else if (ronda.antes[id] !== ronda.despues[id]) p.push("ronda " + n + ": " + id + " cambió sin estar en cambios");
        });
        if (!unicos(ronda.potes)) p.push("ronda " + n + ": botes repetidos");
        ronda.potes.forEach(function (c) { if (!C[c]) p.push("ronda " + n + ": bote con color inválido " + c); });
        if (ronda.potes.length < ronda.cambios.length + 1) p.push("ronda " + n + ": muy pocos botes");
        if (ronda.huecos.length !== ronda.obras.length) p.push("ronda " + n + ": huecos incompletos");
        if (ronda.parecidos) ronda.cambios.forEach(function (c) { if (!ronda.trueque && parecidosDe(cfg, c.de).indexOf(c.a) < 0) p.push("ronda " + n + ": cambio de " + c.id + " no es a un color parecido (puede ser normal si no había libres)"); });
        if (previa) {
            var mismas = ronda.obras.length === previa.obras.length && ronda.obras.every(function (id) { return previa.obras.indexOf(id) >= 0; });
            if (mismas) p.push("ronda " + n + ": mismas obras que la ronda anterior");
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

    // ---------------------------------------------------------------- juego: ¿es este el color que tenía?

    /**
     * El niño pinta el objeto `id` con el bote `color`. Sin castigo: solo dice qué pasó.
     *   ok         → era un objeto que cambió y ese era su color original (se restaura).
     *   sin_cambio → el objeto no cambió (o ya se arregló): sigue igual.
     *   ya_tiene   → el objeto tiene ya ese color (lo que se vea ahora): no pasa nada.
     *   otro_color → el objeto sí cambió, pero ese no era su color: la pintura resbala.
     * `hechos` = ids ya restaurados en esta ronda.
     */
    function evaluar(ronda, id, color, hechos) {
        var ya = (hechos || []).indexOf(id) >= 0;
        var cambio = ronda ? ronda.cambios.filter(function (c) { return c.id === id; })[0] : null;
        if (!cambio || ya) return { ok: false, motivo: ya ? "sin_cambio" : (ronda && ronda.despues[id] === color ? "ya_tiene" : "sin_cambio"), cambio: null };
        if (color === cambio.de) return { ok: true, motivo: "ok", cambio: cambio };
        if (color === cambio.a) return { ok: false, motivo: "ya_tiene", cambio: cambio };
        return { ok: false, motivo: "otro_color", cambio: cambio };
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
     * Llamar en cada cuadro con el dt. `pendientes` = índices (hueco) de los objetos que cambiaron y aún no se restauraron.
     * Nivel 1: el objeto se agita; nivel 2 (segunda ayuda seguida): además late el bote del color original.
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

    global.ReglasPintor = {
        crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel,
        crearPartida: crearPartida, crearRonda: crearRonda, rondaDemo: rondaDemo,
        validar: validar, validarPartida: validarPartida, evaluar: evaluar, estrellas: estrellas,
        crearEstadoAyuda: crearEstadoAyuda, registrarIntento: registrarIntento, registrarActividad: registrarActividad, ayuda: ayuda, ayudaDada: ayudaDada
    };
    if (typeof module !== "undefined" && module.exports) module.exports = global.ReglasPintor;
})(typeof window !== "undefined" ? window : globalThis);
