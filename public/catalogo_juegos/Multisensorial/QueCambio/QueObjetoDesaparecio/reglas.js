/**
 * ReglasMago — reglas puras de «¿Qué Objeto Desapareció?» (Multisensorial, ¿Qué cambió?: «El gran truco del mago»).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos y puestos, cómo se tapa la escena, de qué manera sale lo que el mago trae de
 * vuelta) y decide si lo que tocó el niño es lo que desapareció. Todo por identificadores; los textos viven en config.json.
 *
 * Cada ronda: los objetos salen de la chistera y se posan en sus pedestales (observar) → una capa, humo o un apagón lo tapan todo y el
 * mago hace desaparecer 1-2 objetos (queda un «?») → de la chistera, de globos o de paracaídas llegan objetos en movimiento: unos son los
 * que desaparecieron, otros sobran (siguen en el escenario «presente» o nunca estuvieron «ajeno»). El niño toca los que faltaban.
 *
 *   ReglasMago.crearAzar(semilla) · leerOpciones("?semilla=7&n=2") · parametrosNivel(cfg, nivel)
 *   ReglasMago.crearPartida(cfg, opciones, nivel) → { nivel, teatro, rondas, inicio, semilla, params, final, sindemo }
 *   ReglasMago.rondaDemo(cfg) · validarPartida(cfg, partida) → [problemas]
 *   ReglasMago.evaluarElegido(ronda, id, hechos) → { ok, motivo: "falta"|"presente"|"ajeno"|"ya" }
 *   ReglasMago.estrellas(errores) · crearEstadoAyuda · registrarActividad · registrarError · ayuda · ayudaDada
 *
 * Una ronda:
 *   { n, titulo, teatro, truco ("capa"|"humo"|"luces"), salida ("chistera"|"globos"|"lluvia"), entrada ("chistera"|"trampilla"), patron,
 *     sombrero ("izq"|"der"), obras:[ids], colores:{id:"#hex"}, puestos:[{id,x,y,esc,fase}], faltan:[ids],
 *     cands:[{id,tipo:"falta"|"presente"|"ajeno",carril,fase,v}], observacionMs, ocultaMs }
 *
 * Opciones de URL: semilla=7  n=1..4 (ronda inicial)  teatro=0|1|2|id  truco=capa|humo|luces  salida=chistera|globos|lluvia
 *   entrada=chistera|trampilla  patron=fila|arco|valle|zigzag|escalera  obras=a,b,c  faltan=a  final=1  sindemo=1  edad=3|5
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
    function idsObj(cfg) { return Object.keys(objetos(cfg)); }
    function lista(v) { return String(v || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); }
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

    /** Lee las opciones de prueba desde una URL ("?a=1&b=2", "a=1" o un URLSearchParams). */
    function leerOpciones(query) {
        var p;
        if (query && typeof query === "object" && typeof query.get === "function") p = { get: function (k) { return query.get(k); } };
        else {
            var mapa = {};
            String(query || "").replace(/^\?/, "").split("&").forEach(function (par) {
                if (!par) return;
                var i = par.indexOf("="), k = decodeURIComponent(i < 0 ? par : par.slice(0, i)), v = i < 0 ? "" : decodeURIComponent(par.slice(i + 1).replace(/\+/g, " "));
                mapa[k] = v;
            });
            p = { get: function (k) { return Object.prototype.hasOwnProperty.call(mapa, k) ? mapa[k] : null; } };
        }
        var o = {}, obras = lista(p.get("obras")), faltan = lista(p.get("faltan"));
        var sem = p.get("semilla"), n = Number(p.get("n")), t = p.get("teatro");
        if (sem !== null && sem !== "" && isFinite(Number(sem))) o.semilla = Number(sem);
        if (isFinite(n) && n >= 1 && n <= 12 && p.get("n")) o.inicio = Math.floor(n) - 1;
        if (t !== null && t !== "") o.teatro = isFinite(Number(t)) ? Number(t) : t;
        ["truco", "salida", "entrada", "patron"].forEach(function (k) { if (p.get(k)) o[k] = p.get(k); });
        if (obras.length) o.obras = obras;
        if (faltan.length) o.faltan = faltan;
        if (p.get("final")) o.final = true;
        if (p.get("sindemo")) o.sindemo = true;
        if (p.get("edad")) o.edad = p.get("edad");
        return o;
    }

    function parametrosNivel(cfg, nivel) {
        var j = juego(cfg), base = {
            ayudaMs: j.ayudaMs || 14000, ayudaRepetirMs: j.ayudaRepetirMs || 12000, erroresParaPista: j.erroresParaPista || 3,
            radio: j.radio || 100, velocidad: 1, saltoCands: 1
        }, pn = (j.porNivel || {})[String(nivel || "5")] || {};
        Object.keys(pn).forEach(function (k) { base[k] = pn[k]; });
        return base;
    }

    // ------------------------------------------------------------------ puestos de los objetos (coordenadas 0..1 del mundo de 1600 × 900)

    var YB = 0.64, YA = 0.47;
    /** Posiciones de n objetos según el patrón; siempre sobre el suelo del escenario y separadas al menos 190 px. */
    function puestosDe(n, patron, rnd) {
        var pts = [], i, t, x0 = n <= 3 ? 0.24 : 0.17, x1 = 1 - x0, paso = n > 1 ? (x1 - x0) / (n - 1) : 0;
        for (i = 0; i < n; i++) {
            t = n > 1 ? i / (n - 1) : 0.5;
            var x = n > 1 ? x0 + paso * i : 0.5, y;
            if (patron === "arco") y = 0.62 - 0.13 * Math.sin(Math.PI * t);
            else if (patron === "valle") y = 0.50 + 0.12 * Math.sin(Math.PI * t);
            else if (patron === "zigzag") y = i % 2 ? YB : YA + 0.02;
            else if (patron === "escalera") y = YB - (YB - YA) * t;
            else y = 0.56;
            pts.push({ x: x, y: y });
        }
        if (azarDe(rnd) < 0.5) pts = pts.map(function (p) { return { x: 1 - p.x, y: p.y }; });
        if (patron === "escalera" && azarDe(rnd) < 0.5) pts = pts.map(function (p) { return { x: p.x, y: YB + YA - p.y }; });
        return pts.map(function (p) { return { x: +(p.x + (azarDe(rnd) - 0.5) * 0.012).toFixed(4), y: +(p.y + (azarDe(rnd) - 0.5) * 0.012).toFixed(4) }; });
    }

    /** Secuencia de n valores sacados de `lista` en la que ninguno se repite seguido y salen todos antes de repetir alguno. */
    function secuencia(lista_, n, rnd, fijo) {
        if (fijo && lista_.indexOf(fijo) >= 0) { var f = []; for (var q = 0; q < n; q++) f.push(fijo); return f; }
        var r = barajar(lista_, rnd).slice(0, n);
        while (r.length < n) {
            var ult = r[r.length - 1], c = lista_.filter(function (v) { return v !== ult; });
            r.push(elegir(c.length ? c : lista_, rnd));
        }
        return r;
    }

    function colorDe(cfg, rnd) { return barajar(Object.keys(cfg.colores || {}), rnd); }

    /** Sortea una partida completa. `opc`: semilla, inicio, teatro, truco, salida, entrada, patron, obras, faltan, final, sindemo. */
    function crearPartida(cfg, opc, nivel) {
        opc = opc || {};
        var j = juego(cfg), nv = String(nivel || opc.edad || "5");
        var semilla = opc.semilla !== undefined ? Number(opc.semilla) : Math.floor(Math.random() * 4294967296);
        var rnd = crearAzar(semilla);
        var teatros = j.teatros || [{ id: "teatro" }], teatro = 0;
        if (typeof opc.teatro === "number") teatro = Math.max(0, Math.min(teatros.length - 1, opc.teatro));
        else if (typeof opc.teatro === "string") { var ti = teatros.map(function (t) { return t.id; }).indexOf(opc.teatro); teatro = ti >= 0 ? ti : entero(rnd, teatros.length); }
        else teatro = entero(rnd, teatros.length);
        var rondasCfg = (j.rondas || {})[nv] || (j.rondas || {})["5"] || [];
        var N = rondasCfg.length, params = parametrosNivel(cfg, nv);
        var trucos = secuencia(j.trucos || ["luces"], N, rnd, opc.truco), salidas = secuencia(j.salidas || ["chistera"], N, rnd, opc.salida);
        var entradas = secuencia(j.entradas || ["chistera"], N, rnd, opc.entrada);
        var rondas = [], faltaron = {}, patronAnt = null, i;
        for (i = 0; i < N; i++) {
            var rc = rondasCfg[i], ids = idsObj(cfg);
            var obras = opc.obras && i === (opc.inicio || 0) ? opc.obras.filter(function (id) { return ids.indexOf(id) >= 0; }) : [];
            if (obras.length < 2) obras = barajar(ids, rnd).slice(0, rc.obras);
            var faltan;
            if (opc.faltan && i === (opc.inicio || 0)) faltan = opc.faltan.filter(function (id) { return obras.indexOf(id) >= 0; }).slice(0, rc.faltan);
            else faltan = [];
            if (!faltan.length) {
                var frescos = obras.filter(function (id) { return !faltaron[id]; }), pool = frescos.length >= rc.faltan ? frescos : obras;
                faltan = barajar(pool, rnd).slice(0, rc.faltan);
            }
            faltan.forEach(function (id) { faltaron[id] = 1; });
            var resto = obras.filter(function (id) { return faltan.indexOf(id) < 0; });
            var presentes = barajar(resto, rnd).slice(0, Math.min(rc.presentes || 0, resto.length));
            var fuera = ids.filter(function (id) { return obras.indexOf(id) < 0; });
            var ajenos = barajar(fuera, rnd).slice(0, Math.min(rc.ajenos || 0, fuera.length));
            var tipos = {};
            faltan.forEach(function (id) { tipos[id] = "falta"; }); presentes.forEach(function (id) { tipos[id] = "presente"; }); ajenos.forEach(function (id) { tipos[id] = "ajeno"; });
            var orden = barajar(Object.keys(tipos), rnd), carriles = barajar(orden.map(function (_, q) { return q; }), rnd);
            var cands = orden.map(function (id, q) { return { id: id, tipo: tipos[id], carril: carriles[q], fase: +azarDe(rnd).toFixed(3), v: +(0.9 + azarDe(rnd) * 0.2).toFixed(3) }; });
            var cols = colorDe(cfg, rnd), colores = {};
            obras.concat(ajenos).forEach(function (id, q) { colores[id] = (cfg.colores[cols[q % cols.length]] || {}).hex || "#e5303b"; });
            var pats = (j.patrones || ["fila"]).filter(function (p) { return p !== patronAnt; }), patron = opc.patron || elegir(pats.length ? pats : j.patrones, rnd);
            patronAnt = patron;
            var pts = puestosDe(obras.length, patron, rnd), ord = barajar(obras, rnd);
            var puestos = ord.map(function (id, q) { return { id: id, x: pts[q].x, y: pts[q].y, esc: 1, fase: +(azarDe(rnd) * 6).toFixed(2) }; });
            rondas.push({
                n: i + 1, titulo: "RONDA " + (i + 1), teatro: teatro, truco: trucos[i], salida: salidas[i], entrada: entradas[i], patron: patron,
                sombrero: azarDe(rnd) < 0.5 ? "izq" : "der", obras: ord, colores: colores, puestos: puestos, faltan: faltan, cands: cands,
                observacionMs: rc.observacionMs || 6000, ocultaMs: rc.ocultaMs || 2600
            });
        }
        var inicio = Math.max(0, Math.min(N - 1, opc.inicio || 0));
        return { nivel: nv, teatro: teatro, rondas: rondas, inicio: inicio, semilla: semilla, params: params, final: !!opc.final, sindemo: !!opc.sindemo, salidaFija: !!opc.salida, trucoFijo: !!opc.truco };
    }

    /** La ronda de la demostración, armada con los datos de config.demo (no se sortea). */
    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {};
        var obras = (d.obras || []).slice(), faltan = (d.faltan || []).slice(), ajenos = (d.ajenos || []).slice();
        var cands = faltan.map(function (id, q) { return { id: id, tipo: "falta", carril: q, fase: 0.1, v: 1 }; }).concat(ajenos.map(function (id, q) { return { id: id, tipo: "ajeno", carril: faltan.length + q, fase: 0.5, v: 1 }; }));
        var puestos = obras.map(function (id, q) { var p = (d.puestos || [])[q] || [0.3 + q * 0.2, 0.56]; return { id: id, x: p[0], y: p[1], esc: 1, fase: q * 1.3 }; });
        return {
            n: 0, titulo: "DEMO", teatro: d.teatro || 0, truco: d.truco || "luces", salida: d.salida || "chistera", entrada: d.entrada || "chistera", patron: "fila",
            sombrero: d.sombrero || "izq", obras: obras, colores: d.colores || {}, puestos: puestos, faltan: faltan, cands: cands,
            observacionMs: d.observacionMs || 3200, ocultaMs: d.ocultaMs || 2200
        };
    }

    /** Comprueba una partida; devuelve la lista de problemas (vacía si está bien). */
    function validarPartida(cfg, p) {
        var mal = [], ids = idsObj(cfg), j = juego(cfg);
        if (!p || !p.rondas || !p.rondas.length) return ["sin rondas"];
        p.rondas.forEach(function (r, i) {
            var t = "ronda " + (i + 1) + ": ";
            if (!unicos(r.obras)) mal.push(t + "obras repetidas");
            if (r.obras.some(function (id) { return ids.indexOf(id) < 0; })) mal.push(t + "objeto desconocido");
            if (!r.faltan.length || r.faltan.some(function (id) { return r.obras.indexOf(id) < 0; })) mal.push(t + "faltan fuera del escenario");
            var cid = r.cands.map(function (c) { return c.id; });
            if (!unicos(cid)) mal.push(t + "candidatos repetidos");
            if (r.faltan.some(function (id) { return cid.indexOf(id) < 0; })) mal.push(t + "falta un candidato correcto");
            r.cands.forEach(function (c) {
                if (c.tipo === "falta" && r.faltan.indexOf(c.id) < 0) mal.push(t + "falta mal marcado");
                if (c.tipo === "presente" && (r.obras.indexOf(c.id) < 0 || r.faltan.indexOf(c.id) >= 0)) mal.push(t + "presente mal marcado");
                if (c.tipo === "ajeno" && r.obras.indexOf(c.id) >= 0) mal.push(t + "ajeno estaba en escena");
            });
            var cars = r.cands.map(function (c) { return c.carril; }).sort();
            if (cars.some(function (c, q) { return c !== q; })) mal.push(t + "carriles mal");
            r.obras.concat(r.cands.map(function (c) { return c.id; })).forEach(function (id) { if (!r.colores[id]) mal.push(t + "sin color " + id); });
            for (var a = 0; a < r.puestos.length; a++) {
                var pa = r.puestos[a];
                if (pa.x < 0.1 || pa.x > 0.9 || pa.y < 0.4 || pa.y > 0.7) mal.push(t + "puesto fuera del escenario");
                for (var b = a + 1; b < r.puestos.length; b++) { var pb = r.puestos[b]; if (Math.hypot((pa.x - pb.x) * 1600, (pa.y - pb.y) * 900) < 185) mal.push(t + "puestos muy juntos"); }
            }
            if ((j.trucos || []).indexOf(r.truco) < 0 || (j.salidas || []).indexOf(r.salida) < 0) mal.push(t + "truco o salida inválidos");
            if (i && p.rondas[i - 1].salida === r.salida && (j.salidas || []).length > 1 && !p.salidaFija) mal.push(t + "salida repetida seguido");
            if (i && p.rondas[i - 1].truco === r.truco && (j.trucos || []).length > 1 && !p.trucoFijo) mal.push(t + "truco repetido seguido");
        });
        return mal;
    }

    function evaluarElegido(ronda, id, hechos) {
        if (!ronda) return { ok: false, motivo: "ajeno" };
        if ((hechos || []).indexOf(id) >= 0) return { ok: false, motivo: "ya" };
        if (ronda.faltan.indexOf(id) >= 0) return { ok: true, motivo: "falta" };
        var c = ronda.cands.filter(function (q) { return q.id === id; })[0];
        return { ok: false, motivo: c && c.tipo === "presente" ? "presente" : "ajeno" };
    }

    function estrellas(errores) { return errores <= 1 ? 3 : errores <= 4 ? 2 : 1; }

    // ------------------------------------------------------------------ ayudas escalonadas
    function crearEstadoAyuda(p) { return { ms: 0, errores: 0, dadas: 0, p: p || {} }; }
    function registrarActividad(e) { if (e) e.ms = 0; }
    function registrarError(e) { if (e) { e.ms = 0; e.errores++; } }
    function ayuda(e, dtMs, pend) {
        if (!e || !pend || !pend.length) return { dar: false };
        e.ms += dtMs;
        var nivel = Math.min(3, e.dadas + 1);
        if (e.errores >= (e.p.erroresParaPista || 3)) return { dar: true, motivo: "errores", objetivo: pend[0], nivel: nivel };
        if (e.ms >= (e.dadas ? (e.p.ayudaRepetirMs || 12000) : (e.p.ayudaMs || 14000))) return { dar: true, motivo: "inactividad", objetivo: pend[0], nivel: nivel };
        return { dar: false };
    }
    function ayudaDada(e) { if (e) { e.dadas++; e.ms = 0; e.errores = 0; } }

    var API = {
        crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel, crearPartida: crearPartida, rondaDemo: rondaDemo,
        validarPartida: validarPartida, evaluarElegido: evaluarElegido, estrellas: estrellas, puestosDe: puestosDe,
        crearEstadoAyuda: crearEstadoAyuda, registrarActividad: registrarActividad, registrarError: registrarError, ayuda: ayuda, ayudaDada: ayudaDada
    };
    if (typeof module !== "undefined" && module.exports) module.exports = API;
    global.ReglasMago = API;
})(typeof window !== "undefined" ? window : globalThis);
