/**
 * ReglasEstrella — reglas puras de «La Aparición de la Estrella» (Multisensorial, ¿Qué cambió?: «El estudio de fotos mágico»).
 *
 * No dibuja ni habla. Sortea la partida (escenario, objetos, quién es el visitante sorpresa, en qué hueco de la foto aparece, marco, tipo de
 * niebla del revelado, flash o apagón, lado del sello…) y decide si el objeto que el niño sella es el que no estaba. Todo por identificadores del
 * catálogo; ningún texto ni número del juego vive aquí (salen de config.json → juego / catalogo).
 *
 * Coordenadas de los puestos: 0..1 dentro de la ventana de la foto (x ancho, y alto). La escena las lleva al mundo de 1600 × 900.
 *
 *   ReglasEstrella.crearAzar(semilla)                  → azar() determinista 0..1 (mulberry32)
 *   ReglasEstrella.leerOpciones("?semilla=7&n=2")      → opciones desde la URL (ver abajo)
 *   ReglasEstrella.parametrosNivel(cfg, nivel)         → { nivel, ayudaMs, ayudaRepetirMs, erroresParaPista, radioSello, umbral, miniatura, camara }
 *   ReglasEstrella.crearPartida(cfg, opciones, nivel)  → { nivel, escenario, rondas:[ronda…], inicio, semilla, params, rondaEstrella }
 *   ReglasEstrella.rondaDemo(cfg)                      → ronda fija del tutorial
 *   ReglasEstrella.validar(cfg, ronda, previa)         → [problemas] de una ronda (vacío = correcta)
 *   ReglasEstrella.validarPartida(cfg, partida)        → [problemas] de toda la partida
 *   ReglasEstrella.evaluar(ronda, id)                  → { ok, motivo:"nuevo"|"ya_estaba" }
 *   ReglasEstrella.vecinos(ronda)                      → ids de los (hasta 2) objetos de la foto más cercanos al visitante
 *   ReglasEstrella.estrellas(errores)                  → 1..3 estrellas de una ronda (sin castigo: solo ánimo)
 *   ReglasEstrella.crearEstadoAyuda(params) · registrarIntento · registrarActividad · ayuda · ayudaDada
 *
 * Una ronda:
 *   { n, titulo, tema, marco, revelado, camara ("flash"|"apagon"), lado ("izq"|"der"), sello (color), patron,
 *     puestos:[{x,y}], D (tamaño de cada objeto en el mundo), obras:[ids], puestoObra:[puesto de cada obra], vacios:[puestos libres],
 *     visitante:id, puestoVisitante, observacionMs, miniatura:bool, parecido:bool, estrella:bool (el visitante es la estrella) }
 *
 * Opciones de URL: obras=a,b,c  visitante=x  escenario=0|1|2  camara=flash|apagon  revelado=vapor|escarcha|papel|purpurina
 *   marco=polaroid|dorado|madera|pelicula  patron=fila|zigzag|arco|dos  lado=izq|der  semilla=7  n=1..4  final=1  sindemo=1.
 *   obras/visitante/camara/… se aplican SOLO a la ronda inicial.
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
        var o = {}, obras = lista(p.get("obras"));
        if (obras.length) o.obras = obras;
        if (p.get("visitante")) o.visitante = p.get("visitante");
        var esc = p.get("escenario");
        if (esc !== null && esc !== "") o.escenario = /^\d+$/.test(esc) ? Number(esc) : esc;
        ["camara", "revelado", "marco", "patron", "lado", "edad"].forEach(function (k) { if (p.get(k)) o[k] = p.get(k); });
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
    function maxSim(cfg, id, otros) { var s = 0; otros.forEach(function (o) { s = Math.max(s, similitud(cfg, id, o)); }); return s; }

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
            ayudaMs: pn.ayudaMs || j.ayudaMs || 14000,
            ayudaRepetirMs: pn.ayudaRepetirMs || j.ayudaRepetirMs || 12000,
            erroresParaPista: pn.erroresParaPista || j.erroresParaPista || 3,
            radioSello: pn.radioSello || 200,
            umbral: pn.umbral || 0.55,
            miniatura: pn.miniatura !== false,
            camara: pn.camara || "flash",
            camaraOtra: pn.camaraOtra === undefined ? 0.25 : pn.camaraOtra
        };
    }

    // ---------------------------------------------------------------- puestos de la foto

    /** Puestos (0..1 dentro de la ventana) según el patrón; devuelve también el tamaño de objeto recomendado. */
    function puestos(patron, S) {
        var pts = [], i;
        if (patron === "dos") {
            var n1 = Math.ceil(S / 2), n2 = S - n1;
            for (i = 0; i < n1; i++) pts.push({ x: (i + 0.5) / n1, y: 0.28 });
            for (i = 0; i < n2; i++) pts.push({ x: (i + 0.5) / n2, y: 0.74 });
        } else if (patron === "zigzag") {
            for (i = 0; i < S; i++) pts.push({ x: (i + 0.5) / S, y: i % 2 ? 0.7 : 0.32 });
        } else if (patron === "arco") {
            for (i = 0; i < S; i++) pts.push({ x: (i + 0.5) / S, y: 0.72 - 0.4 * Math.sin(Math.PI * (i + 0.5) / S) });
        } else {
            for (i = 0; i < S; i++) pts.push({ x: (i + 0.5) / S, y: 0.52 });
        }
        return pts;
    }
    function tamanoObjeto(S) { return S <= 5 ? 168 : S === 6 ? 150 : S === 7 ? 142 : 128; }
    function patronesPara(S) { return S <= 5 ? ["fila", "zigzag", "arco"] : S === 6 ? ["fila", "zigzag", "arco", "dos"] : ["dos", "zigzag"]; }

    // ---------------------------------------------------------------- una ronda

    function crearRonda(cfg, rnd, idx, nivel, previa, forzar) {
        var j = juego(cfg), P = parametrosNivel(cfg, nivel), pl = ((j.rondas || {})[P.nivel] || [])[idx] || { obras: 3, vacios: 2 };
        var f = forzar || {}, todos = ids(cfg), estrellaId = j.estrellaId || "estrella", i;
        var esEstrella = !!f.esEstrella;
        var S = pl.obras + pl.vacios, nObras = f.obras ? Math.min(f.obras.length, pl.obras + 1) : pl.obras, nVac = S - nObras;
        var prevObras = previa ? previa.obras : [], prevVis = previa ? previa.visitante : null;

        // objetos de la foto: nada de la ronda anterior (salvo que falten objetos), y la estrella solo a veces como señuelo
        var base = todos.filter(function (id) { return id !== estrellaId; });
        var pool = barajar(base.filter(function (id) { return prevObras.indexOf(id) < 0 && id !== prevVis; }), rnd);
        if (pool.length < nObras + 2) pool = barajar(base, rnd);
        var obras = f.obras ? f.obras.slice(0, nObras) : pool.slice(0, nObras);
        if (!esEstrella && !f.obras && pl.estrellaSenuelo && azarDe(rnd) < pl.estrellaSenuelo) obras[entero(rnd, obras.length)] = estrellaId;

        // visitante sorpresa
        var visitante = f.visitante || null;
        if (!visitante) {
            if (esEstrella) visitante = estrellaId;
            else {
                var cand = barajar(base.filter(function (id) { return obras.indexOf(id) < 0 && id !== prevVis; }), rnd), mejor = null, mejorN = 99;
                cand.slice(0, 14).forEach(function (id) {
                    var s = maxSim(cfg, id, obras), costo = pl.parecido ? (s >= 1 ? 0 : 5) + (s >= 3 ? 3 : 0) : s;
                    if (costo < mejorN) { mejorN = costo; mejor = id; }
                });
                visitante = mejor || cand[0];
            }
        }
        if (obras.indexOf(visitante) >= 0) obras = obras.filter(function (id) { return id !== visitante; }).concat(pool.filter(function (id) { return id !== visitante && obras.indexOf(id) < 0; })).slice(0, nObras);

        // disposición
        var patrones = patronesPara(S), patron = f.patron && patrones.concat(["fila", "zigzag", "arco", "dos"]).indexOf(f.patron) >= 0 ? f.patron : elegir(patrones, rnd);
        var pts = puestos(patron, S), orden = barajar(pts.map(function (_, q) { return q; }), rnd);
        var puestoObra = orden.slice(0, nObras).sort(function (a, b) { return a - b; });
        var vacios = orden.slice(nObras).sort(function (a, b) { return a - b; });
        var obrasEnPuesto = barajar(obras, rnd);
        var puestoVisitante = vacios[entero(rnd, vacios.length)];
        var fases = obras.map(function () { return azarDe(rnd) * 6; });

        // lo que cambia de una ronda a otra
        var marcos = j.marcos || ["polaroid"], revelados = j.revelados || ["vapor"], lados = ["izq", "der"], sellos = j.sellos || ["rojo"];
        var marco = f.marco || elegir(marcos.filter(function (m) { return !previa || m !== previa.marco; }), rnd);
        var revelado = f.revelado || elegir(revelados.filter(function (m) { return !previa || m !== previa.revelado; }), rnd);
        var lado = f.lado || elegir(lados, rnd);
        var camara = f.camara || (azarDe(rnd) < P.camaraOtra ? (P.camara === "flash" ? "apagon" : "flash") : P.camara);
        var obsMs = ((j.porNivel || {})[P.nivel] || {}).observacionMs;
        var observacionMs = Array.isArray(obsMs) ? (obsMs[idx] || obsMs[obsMs.length - 1]) : (obsMs || 6000);

        return {
            n: idx + 1, titulo: "RONDA " + (idx + 1), nivel: P.nivel,
            marco: marco, revelado: revelado, camara: camara, lado: lado, sello: elegir(sellos, rnd), patron: patron,
            puestos: pts, D: tamanoObjeto(S), S: S,
            obras: obrasEnPuesto.map(function (id) { return id; }), puestoObra: puestoObra,
            vacios: vacios, visitante: visitante, puestoVisitante: puestoVisitante,
            fases: fases, observacionMs: observacionMs, miniatura: P.miniatura,
            parecido: !!pl.parecido, estrella: visitante === estrellaId
        };
    }

    function crearPartida(cfg, opciones, nivel) {
        var o = opciones || {}, j = juego(cfg), P = parametrosNivel(cfg, nivel);
        var semilla = o.semilla !== undefined ? o.semilla : Math.floor(Math.random() * 4294967295);
        var rnd = crearAzar(semilla), plan = (j.rondas || {})[P.nivel] || [];
        var esc = (j.escenarios || []).length || 1, escenario;
        if (typeof o.escenario === "number") escenario = o.escenario % esc;
        else if (typeof o.escenario === "string") { var q = (j.escenarios || []).map(function (e) { return e.id; }).indexOf(o.escenario); escenario = q >= 0 ? q : entero(rnd, esc); }
        else escenario = entero(rnd, esc);
        var rondaEstrella = entero(rnd, plan.length || 1);
        var rondas = [], previa = null;
        for (var i = 0; i < plan.length; i++) {
            var forzar = {};
            if (i === (o.n ? o.n - 1 : 0)) forzar = { obras: o.obras, visitante: o.visitante, camara: o.camara, revelado: o.revelado, marco: o.marco, patron: o.patron, lado: o.lado };
            forzar.esEstrella = i === rondaEstrella;
            var r = crearRonda(cfg, rnd, i, P.nivel, previa, forzar);
            r.tema = escenario;
            rondas.push(r); previa = r;
        }
        return { nivel: P.nivel, escenario: escenario, rondas: rondas, inicio: o.n ? Math.max(0, Math.min(rondas.length - 1, o.n - 1)) : 0, semilla: semilla, params: P, rondaEstrella: rondaEstrella };
    }

    /** Ronda fija del tutorial: tres objetos, dos puestos libres, la estrella llega de visita. */
    function rondaDemo(cfg) {
        var d = (cfg && cfg.demo) || {}, pts = puestos("fila", 5);
        var libres = d.vacios || [1, 3];
        var puestoObra = [0, 1, 2, 3, 4].filter(function (q) { return libres.indexOf(q) < 0; });
        return {
            n: 0, titulo: "DEMO", nivel: "3", marco: d.marco || "polaroid", revelado: d.revelado || "vapor", camara: d.camara || "flash", lado: d.lado || "der", sello: d.sello || "rojo", patron: "fila",
            puestos: pts, D: tamanoObjeto(5), S: 5, obras: (d.obras || ["manzana", "flor", "pelota"]).slice(), puestoObra: puestoObra,
            vacios: libres.slice(), visitante: d.visitante || "estrella", puestoVisitante: d.puestoVisitante === undefined ? libres[0] : d.puestoVisitante,
            fases: [0.4, 2.1, 4.2], observacionMs: d.observacionMs || 3000, miniatura: true, parecido: false, estrella: (d.visitante || "estrella") === "estrella", demo: true
        };
    }

    // ---------------------------------------------------------------- validación

    function validar(cfg, ronda, previa) {
        var p = [], n = ronda.n, c = catalogo(cfg), j = juego(cfg);
        if (!unicos(ronda.obras)) p.push("ronda " + n + ": obras repetidas");
        ronda.obras.forEach(function (id) { if (!c[id]) p.push("ronda " + n + ": id fuera del catálogo " + id); });
        if (!c[ronda.visitante]) p.push("ronda " + n + ": visitante fuera del catálogo");
        if (ronda.obras.indexOf(ronda.visitante) >= 0) p.push("ronda " + n + ": el visitante ya estaba en la foto");
        if (ronda.puestoObra.length !== ronda.obras.length) p.push("ronda " + n + ": puestos de obras incompletos");
        if (ronda.puestoObra.length + ronda.vacios.length !== ronda.puestos.length) p.push("ronda " + n + ": puestos mal repartidos");
        if (ronda.vacios.indexOf(ronda.puestoVisitante) < 0) p.push("ronda " + n + ": el visitante no cae en un puesto libre");
        if (ronda.vacios.length < 2) p.push("ronda " + n + ": menos de dos puestos libres (se adivinaría el hueco)");
        if (ronda.puestoObra.some(function (q) { return ronda.vacios.indexOf(q) >= 0; })) p.push("ronda " + n + ": un puesto ocupado figura libre");
        if (["flash", "apagon"].indexOf(ronda.camara) < 0) p.push("ronda " + n + ": cámara desconocida");
        if ((j.revelados || []).indexOf(ronda.revelado) < 0) p.push("ronda " + n + ": revelado desconocido " + ronda.revelado);
        if ((j.marcos || []).indexOf(ronda.marco) < 0) p.push("ronda " + n + ": marco desconocido " + ronda.marco);
        // los puestos no se solapan (el tamaño del objeto manda sobre la distancia entre puestos de una ventana de 1000 × 520)
        var W = j.ventana ? j.ventana.w : 1000, H = j.ventana ? j.ventana.h : 520;
        ronda.puestos.forEach(function (a, x) {
            for (var y = x + 1; y < ronda.puestos.length; y++) {
                var b = ronda.puestos[y], dx = (a.x - b.x) * W, dy = (a.y - b.y) * H;
                if (Math.sqrt(dx * dx + dy * dy) < ronda.D * 0.95) p.push("ronda " + n + ": puestos " + x + "/" + y + " muy juntos");
            }
        });
        if (previa) {
            var mismas = ronda.obras.length === previa.obras.length && ronda.obras.every(function (id) { return previa.obras.indexOf(id) >= 0; });
            if (mismas) p.push("ronda " + n + ": mismas obras que la ronda anterior");
            if (ronda.visitante === previa.visitante) p.push("ronda " + n + ": mismo visitante que la ronda anterior");
        }
        return p;
    }

    function validarPartida(cfg, partida) {
        var p = [], estrellaId = juego(cfg).estrellaId || "estrella", ve = 0;
        partida.rondas.forEach(function (r, i) {
            r.nivel = partida.nivel;
            if (r.visitante === estrellaId) ve++;
            validar(cfg, r, i > 0 ? partida.rondas[i - 1] : null).forEach(function (m) { p.push(m); });
        });
        if (!(partida.rondas[0] && partida.rondas[0].demo) && ve > 1) p.push("la estrella es visitante en más de una ronda");
        return p;
    }

    // ---------------------------------------------------------------- juego: ¿es este el que no estaba?

    /** El niño sella el objeto `id`. Sin castigo: solo dice si era el nuevo. */
    function evaluar(ronda, id) {
        return ronda && ronda.visitante === id ? { ok: true, motivo: "nuevo" } : { ok: false, motivo: "ya_estaba" };
    }

    /** Los (hasta 2) objetos de la foto más cercanos al visitante (para «mira junto a…»). */
    function vecinos(ronda) {
        var W = 1000, H = 520, v = ronda.puestos[ronda.puestoVisitante];
        return ronda.obras.map(function (id, q) {
            var p = ronda.puestos[ronda.puestoObra[q]], dx = (p.x - v.x) * W, dy = (p.y - v.y) * H;
            return { id: id, d: Math.sqrt(dx * dx + dy * dy) };
        }).sort(function (a, b) { return a.d - b.d; }).slice(0, 2).map(function (o) { return o.id; });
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
     * Llamar en cada cuadro con el dt. `pendiente` = true mientras falte sellar el visitante.
     * Nivel 1: se pide comparar con la foto (miniatura que brilla o voz); nivel 2 (segunda ayuda seguida): el visitante se agita.
     */
    function ayuda(estado, dtMs, pendiente) {
        estado.inactivoMs += Math.max(0, Number(dtMs) || 0);
        var sin = { dar: false, motivo: null, nivel: 0 };
        if (!pendiente) return sin;
        var nivel = estado.dadas >= 1 ? 2 : 1;
        if (estado.errores >= estado.erroresParaPista) return { dar: true, motivo: "errores", nivel: nivel };
        var espera = estado.dadas > 0 ? estado.repetirMs : estado.ayudaMs;
        if (estado.inactivoMs >= espera) return { dar: true, motivo: "inactividad", nivel: nivel };
        return sin;
    }

    global.ReglasEstrella = {
        crearAzar: crearAzar, leerOpciones: leerOpciones, parametrosNivel: parametrosNivel,
        crearPartida: crearPartida, crearRonda: crearRonda, rondaDemo: rondaDemo, puestos: puestos,
        validar: validar, validarPartida: validarPartida, evaluar: evaluar, vecinos: vecinos, estrellas: estrellas, similitud: similitud,
        crearEstadoAyuda: crearEstadoAyuda, registrarIntento: registrarIntento, registrarActividad: registrarActividad, ayuda: ayuda, ayudaDada: ayudaDada
    };
    if (typeof module !== "undefined" && module.exports) module.exports = global.ReglasEstrella;
})(typeof window !== "undefined" ? window : globalThis);
