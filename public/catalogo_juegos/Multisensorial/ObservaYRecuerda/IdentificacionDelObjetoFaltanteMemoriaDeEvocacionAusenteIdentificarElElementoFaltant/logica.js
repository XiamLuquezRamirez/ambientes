/**
 * ObservaRecuerdaLogica — reglas puras de «¿Qué objeto falta?» (sin DOM ni Phaser).
 *
 * Aquí vive todo lo que el juego DECIDE: el azar con semilla (sorteo sin repetición), la generación de las
 * rondas de cada partida y la validación de cada intento del niño. La escena (museo.js) solo dibuja.
 *
 * Una partida = escenario + 4 niveles x N rondas. Cada ronda trae: los objetos y sus posiciones, cuáles
 * faltan, si algo cambia de lugar o de color, el montón de piezas entre las que se busca, quién es el
 * travieso y cómo se observa. Todo sale de una semilla, así que ?semilla= repite exactamente una partida.
 */
(function (global) {
    "use strict";

    var ESCENARIOS = ["museo", "tienda", "cocina", "jardin"];
    var TRAVIESOS = ["fantasma", "raton", "cuervo", "viento"];
    var OBSERVACIONES = ["foco", "reloj", "estrellas"];
    var LAYOUTS = ["fila", "escalera", "arco", "dosFilas"];

    /**
     * Pool de objetos. `tags` sirve para elegir «parecidos» (comparten forma, color o uso).
     * `soloPila`: se reconocen peor, así que solo salen como piezas de relleno en el montón.
     */
    var POOL = [
        { id: "manzana", nombre: "Manzana", tags: ["fruta", "rojo", "redondo", "comida"] },
        { id: "banano", nombre: "Banano", tags: ["fruta", "amarillo", "comida"] },
        { id: "helado", nombre: "Helado", tags: ["comida", "dulce", "frio"] },
        { id: "taza", nombre: "Taza", tags: ["comida", "azul", "cocina"] },
        { id: "pelota", nombre: "Pelota", tags: ["redondo", "juguete", "colores"] },
        { id: "sol", nombre: "Sol", tags: ["redondo", "amarillo", "cielo"] },
        { id: "campana", nombre: "Campana", tags: ["sonido", "amarillo", "metal"] },
        { id: "tambor", nombre: "Tambor", tags: ["sonido", "naranja", "redondo"] },
        { id: "flor", nombre: "Flor", tags: ["planta", "rojo"] },
        { id: "baul", nombre: "Baúl", tags: ["madera", "caja"] },
        { id: "llave", nombre: "Llave", tags: ["metal", "amarillo"] },
        { id: "libro", nombre: "Libro", tags: ["rojo", "lectura"] },
        { id: "estrella", nombre: "Estrella", tags: ["amarillo", "cielo"] },
        { id: "reloj", nombre: "Reloj", tags: ["redondo", "rojo", "hora"] },
        { id: "sombrero", nombre: "Sombrero", tags: ["ropa", "negro"] },
        { id: "zapato", nombre: "Zapato", tags: ["ropa", "azul"] },
        { id: "lupa", nombre: "Lupa", tags: ["redondo", "amarillo", "vista"] },
        { id: "paraguas", nombre: "Paraguas", tags: ["rojo", "ropa", "lluvia"] },
        { id: "vela", nombre: "Vela", tags: ["amarillo", "luz"] },
        { id: "corona", nombre: "Corona", tags: ["amarillo", "metal", "realeza"] },
        { id: "regalo", nombre: "Regalo", tags: ["caja", "morado"] },
        { id: "pez", nombre: "Pez", tags: ["animal", "naranja"] },
        { id: "lija", nombre: "Lija", tags: ["textura", "cuadrado"], soloPila: true },
        { id: "vidrio", nombre: "Vaso de vidrio", tags: ["azul", "cocina"], soloPila: true }
    ];

    var ETAPAS_DEFECTO = [
        { n: 3, faltan: 1, pila: 8, parecidos: 0, cambio: null, rondas: 2 },
        { n: 5, faltan: 1, pila: 10, parecidos: 3, cambio: null, rondas: 2 },
        { n: 5, faltan: 2, pila: 10, parecidos: 3, cambio: null, rondas: 2 },
        { n: 6, faltan: 2, pila: 12, parecidos: 4, cambio: "azar", rondas: 2 }
    ];

    /* ── Azar con semilla ────────────────────────────────────── */

    /** Texto o número → entero de 32 bits (hash simple). */
    function normalizarSemilla(valor) {
        if (valor == null || valor === "") return null;
        var s = String(valor);
        if (/^-?\d+$/.test(s)) return (parseInt(s, 10) >>> 0) || 1;
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0) || 1;
    }

    /** Generador mulberry32: mismo número de semilla → misma secuencia. */
    function crearRng(semilla) {
        var a = (normalizarSemilla(semilla) || 1) >>> 0;
        function next() {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }
        return {
            next: next,
            int: function (min, max) { return min + Math.floor(next() * (max - min + 1)); },
            pick: function (lista) { return lista[Math.floor(next() * lista.length)]; },
            shuffle: function (lista) {
                var out = lista.slice();
                for (var i = out.length - 1; i > 0; i--) {
                    var j = Math.floor(next() * (i + 1));
                    var t = out[i]; out[i] = out[j]; out[j] = t;
                }
                return out;
            }
        };
    }

    /** Elige de `lista` evitando `evitar` (todos o, si no se puede, solo lo imprescindible). */
    function elegirSin(rng, lista, evitar) {
        var ev = evitar || [];
        var libres = lista.filter(function (x) { return ev.indexOf(x) < 0; });
        return rng.pick(libres.length ? libres : lista);
    }

    function porId(id) {
        for (var i = 0; i < POOL.length; i++) if (POOL[i].id === id) return POOL[i];
        return null;
    }

    function parecido(a, b) {
        var oa = porId(a), ob = porId(b);
        if (!oa || !ob) return 0;
        return oa.tags.filter(function (t) { return ob.tags.indexOf(t) >= 0; }).length;
    }

    /* ── Posiciones de los puestos (peanas) en la zona del estante, normalizadas 0..1 ── */

    function posicionesSlots(n, layout, rng) {
        var out = [], i;
        if (layout === "dosFilas" && n >= 4) {
            var arriba = Math.ceil(n / 2), abajo = n - arriba;
            for (i = 0; i < arriba; i++) out.push({ u: (i + 0.5) / arriba, v: 0.2 });
            for (i = 0; i < abajo; i++) out.push({ u: (i + 0.5 + (arriba > abajo ? 0.5 : 0)) / (abajo + (arriba > abajo ? 1 : 0)), v: 0.8 });
            return out;
        }
        if (layout === "escalera" && n >= 3) {
            var sube = rng ? rng.next() < 0.5 : true;
            for (i = 0; i < n; i++) {
                var t = i / (n - 1);
                out.push({ u: (i + 0.5) / n, v: sube ? 0.82 - 0.64 * t : 0.18 + 0.64 * t });
            }
            return out;
        }
        if (layout === "arco" && n >= 3) {
            for (i = 0; i < n; i++) {
                out.push({ u: (i + 0.5) / n, v: 0.82 - 0.56 * Math.sin(Math.PI * (i + 0.5) / n) });
            }
            return out;
        }
        for (i = 0; i < n; i++) out.push({ u: (i + 0.5) / n, v: 0.5 });
        return out;
    }

    /* ── Generación de una ronda ─────────────────────────────── */

    function usables(soloVisibles) {
        return POOL.filter(function (o) { return !soloVisibles || !o.soloPila; });
    }

    function ids(lista) { return lista.map(function (o) { return o.id; }); }

    /**
     * @param rng  generador
     * @param etapa {n, faltan, pila, parecidos, cambio}
     * @param ctx  {prevFaltantes[], evitar[], usados[], prevMostrados[], prevTraviesos, ...} (se actualiza)
     */
    function generarRonda(rng, etapa, ctx) {
        var n = etapa.n, k = etapa.faltan;
        var visibles = ids(usables(true));
        var prev = ctx.prevFaltantes || [];

        // 1) Faltantes: ni los de la ronda anterior, ni los ya usados en la partida, ni los de la partida anterior.
        var cand = visibles.filter(function (id) {
            return prev.indexOf(id) < 0 && ctx.usados.indexOf(id) < 0 && ctx.evitar.indexOf(id) < 0;
        });
        if (cand.length < k) cand = visibles.filter(function (id) { return prev.indexOf(id) < 0 && ctx.usados.indexOf(id) < 0; });
        if (cand.length < k) cand = visibles.filter(function (id) { return prev.indexOf(id) < 0; });
        var faltantes = [];
        cand = rng.shuffle(cand);
        while (faltantes.length < k && cand.length) {
            // Dos faltantes en la misma ronda: mejor que no se parezcan entre sí.
            var elegido = cand[0];
            if (faltantes.length) {
                for (var q = 0; q < cand.length; q++) {
                    if (faltantes.every(function (f) { return parecido(f, cand[q]) === 0; })) { elegido = cand[q]; break; }
                }
            }
            faltantes.push(elegido);
            cand.splice(cand.indexOf(elegido), 1);
        }

        // 2) El resto de lo que se muestra: se prefiere lo que no estaba en la ronda anterior.
        var resto = rng.shuffle(visibles.filter(function (id) { return faltantes.indexOf(id) < 0; }));
        var pm = ctx.prevMostrados || [];
        resto.sort(function (a, b) { return (pm.indexOf(a) >= 0 ? 1 : 0) - (pm.indexOf(b) >= 0 ? 1 : 0); });
        var mostrados = rng.shuffle(faltantes.concat(resto.slice(0, n - k)));

        // 3) Posiciones.
        var layoutsOk = LAYOUTS.filter(function (l) { return (l !== "dosFilas" || n >= 4) && (l === "fila" || n >= 3); });
        var layout = elegirSin(rng, layoutsOk, [ctx.prevLayout]);
        var pos = posicionesSlots(n, layout, rng);
        var slots = mostrados.map(function (id, i) { return { id: id, u: pos[i].u, v: pos[i].v }; });
        var slotsFalta = [];
        slots.forEach(function (s, i) { if (faltantes.indexOf(s.id) >= 0) slotsFalta.push(i); });

        // 4) Cambio (nivel 4): dos objetos intercambian lugar, o uno cambia de color.
        var cambio = null;
        if (etapa.cambio) {
            var tipo = etapa.cambio;
            if (tipo === "azar") tipo = ctx.alternaCambio ? ctx.alternaCambio : (rng.next() < 0.5 ? "lugar" : "color");
            ctx.alternaCambio = tipo === "lugar" ? "color" : "lugar";
            var presentes = [];
            slots.forEach(function (s, i) { if (slotsFalta.indexOf(i) < 0) presentes.push(i); });
            if (tipo === "lugar" && presentes.length >= 2) {
                var a0 = rng.pick(presentes);
                var cercanos = presentes.filter(function (i) { return Math.abs(i - a0) === 1; });
                var b0 = cercanos.length ? rng.pick(cercanos) : rng.pick(presentes.filter(function (i) { return i !== a0; }));
                cambio = { tipo: "lugar", a: Math.min(a0, b0), b: Math.max(a0, b0) };
            } else if (presentes.length) {
                cambio = { tipo: "color", slot: rng.pick(presentes), tono: rng.pick([90, 150, 200, 280]) };
            }
        }

        // 5) Montón de piezas: lo que falta + (copia original si cambió el color) + parecidos + relleno.
        var pila = faltantes.slice();
        if (cambio && cambio.tipo === "color") pila.push(slots[cambio.slot].id);
        var ajenos = ids(POOL).filter(function (id) { return mostrados.indexOf(id) < 0; });
        var parecidos = [];
        if (etapa.parecidos) {
            var ranking = rng.shuffle(ajenos).map(function (id) {
                var s = 0;
                faltantes.forEach(function (f) { s = Math.max(s, parecido(f, id)); });
                return { id: id, s: s };
            }).sort(function (x, y) { return y.s - x.s; });
            ranking.slice(0, etapa.parecidos).forEach(function (r) { if (r.s > 0) parecidos.push(r.id); });
        }
        pila = pila.concat(parecidos);
        var relleno = rng.shuffle(ajenos.filter(function (id) { return pila.indexOf(id) < 0; }));
        while (pila.length < etapa.pila && relleno.length) pila.push(relleno.shift());
        pila = rng.shuffle(pila);

        // 6) Travieso, observación: distintos a los de la ronda anterior.
        var travieso = elegirSin(rng, TRAVIESOS, [ctx.prevTravieso]);
        var estilo = elegirSin(rng, OBSERVACIONES, [ctx.prevObs]);
        var observacionMs = 3400 + 750 * n + rng.int(0, 1200);

        ctx.prevFaltantes = faltantes.slice();
        ctx.prevMostrados = mostrados.slice();
        ctx.prevLayout = layout;
        ctx.prevTravieso = travieso;
        ctx.prevObs = estilo;
        faltantes.forEach(function (f) { ctx.usados.push(f); });

        return {
            n: n,
            layout: layout,
            slots: slots,
            faltan: slotsFalta,
            cambio: cambio,
            pila: pila,
            travieso: travieso,
            observacion: { estilo: estilo, ms: observacionMs }
        };
    }

    /**
     * Partida completa.
     * @param o {semilla, escenario, nivelInicial (1-4), etapas, evitarFaltantes[], evitarEscenario}
     */
    function generarPartida(o) {
        o = o || {};
        var semilla = normalizarSemilla(o.semilla);
        if (semilla == null) semilla = (Math.floor(Math.random() * 4294967295) >>> 0) || 1;
        var rng = crearRng(semilla);
        var etapas = (o.etapas && o.etapas.length) ? o.etapas : ETAPAS_DEFECTO;
        var escenario = (o.escenario && ESCENARIOS.indexOf(o.escenario) >= 0)
            ? o.escenario
            : elegirSin(rng, ESCENARIOS, [o.evitarEscenario]);
        var desde = Math.max(1, Math.min(etapas.length, Number(o.nivelInicial) || 1));
        var ctx = { usados: [], evitar: o.evitarFaltantes || [], prevFaltantes: [] };
        var rondas = [];
        for (var e = desde - 1; e < etapas.length; e++) {
            var et = etapas[e];
            ctx.alternaCambio = null;
            for (var r = 0; r < (et.rondas || 2); r++) {
                var ronda = generarRonda(rng, et, ctx);
                ronda.nivel = e + 1;
                ronda.numero = rondas.length + 1;
                ronda.rondaDelNivel = r + 1;
                rondas.push(ronda);
            }
        }
        return {
            semilla: semilla,
            escenario: escenario,
            nivelInicial: desde,
            niveles: etapas.length,
            rondas: rondas,
            faltantes: [].concat.apply([], rondas.map(function (rd) { return rd.faltan.map(function (i) { return rd.slots[i].id; }); }))
        };
    }

    /* ── Validación de intentos (estado de una ronda) ─────────── */

    /** Estado al terminar la fase del travieso: lo que realmente hay en cada puesto. */
    function estadoInicial(ronda) {
        var slots = ronda.slots.map(function (s) { return { actual: s.id, variante: false }; });
        ronda.faltan.forEach(function (i) { slots[i].actual = null; });
        if (ronda.cambio) {
            if (ronda.cambio.tipo === "lugar") {
                var t = slots[ronda.cambio.a].actual;
                slots[ronda.cambio.a].actual = slots[ronda.cambio.b].actual;
                slots[ronda.cambio.b].actual = t;
            } else if (ronda.cambio.tipo === "color") {
                slots[ronda.cambio.slot].variante = true;
            }
        }
        return { slots: slots, pila: ronda.pila.slice() };
    }

    function pendientes(ronda, estado) {
        var p = 0;
        ronda.slots.forEach(function (s, i) {
            var a = estado.slots[i];
            if (a.actual !== s.id || a.variante) p++;
        });
        return p;
    }

    function completo(ronda, estado) { return pendientes(ronda, estado) === 0; }

    /**
     * Intento del niño. `a`: {de:'pila'|'slot', id, desde (puesto de origen), hacia (puesto destino)}.
     * Devuelve {tipo:'encaja'|'restaura'|'intercambia'|'no', razon?, completo}. Muta `estado` solo si acierta.
     * Un error nunca cambia nada: la pieza vuelve y se puede intentar de nuevo.
     */
    function intentar(ronda, estado, a) {
        var dest = estado.slots[a.hacia];
        if (!dest) return { tipo: "no", razon: "fuera" };
        var casa = ronda.slots[a.hacia].id;
        if (a.id !== casa) {
            var perteneceAOtro = estado.slots.some(function (s, i) { return ronda.slots[i].id === a.id && (s.actual !== a.id || s.variante); });
            return { tipo: "no", razon: perteneceAOtro ? "otroHueco" : "ajeno" };
        }
        if (a.de === "pila") {
            var ix = estado.pila.indexOf(a.id);
            if (ix < 0) return { tipo: "no", razon: "nopila" };
            if (dest.actual === null) {
                dest.actual = a.id;
                estado.pila.splice(ix, 1);
                return { tipo: "encaja", completo: completo(ronda, estado) };
            }
            if (dest.variante && dest.actual === a.id) {
                dest.variante = false;
                estado.pila.splice(ix, 1);
                return { tipo: "restaura", completo: completo(ronda, estado) };
            }
            return { tipo: "no", razon: "ocupado" };
        }
        if (a.desde == null || a.desde === a.hacia || !estado.slots[a.desde]) return { tipo: "no", razon: "mismo" };
        var origen = estado.slots[a.desde];
        if (origen.actual !== a.id || dest.actual === null) return { tipo: "no", razon: "ocupado" };
        origen.actual = dest.actual;
        dest.actual = a.id;
        return { tipo: "intercambia", completo: completo(ronda, estado) };
    }

    /* ── Validaciones ────────────────────────────────────────── */

    /** Devuelve la lista de problemas de una ronda (vacía si es válida). */
    function validarRonda(r, etapa) {
        var err = [];
        var idsMostrados = r.slots.map(function (s) { return s.id; });
        var faltantes = r.faltan.map(function (i) { return r.slots[i] && r.slots[i].id; });
        if (etapa) {
            if (r.slots.length !== etapa.n) err.push("cantidad de objetos");
            if (r.faltan.length !== etapa.faltan) err.push("cantidad de faltantes");
            if (r.pila.length < Math.min(8, etapa.pila)) err.push("montón demasiado chico");
        }
        if (r.pila.length < 8) err.push("montón menor que 8");
        if (new Set(idsMostrados).size !== idsMostrados.length) err.push("objetos repetidos en el estante");
        if (new Set(r.pila).size !== r.pila.length) err.push("piezas repetidas en el montón");
        faltantes.forEach(function (f) { if (r.pila.indexOf(f) < 0) err.push("el faltante " + f + " no está en el montón"); });
        r.pila.forEach(function (id) {
            var enEstante = idsMostrados.indexOf(id) >= 0;
            var esCambioColor = r.cambio && r.cambio.tipo === "color" && r.slots[r.cambio.slot].id === id;
            if (enEstante && faltantes.indexOf(id) < 0 && !esCambioColor) err.push("distractor que sigue en el estante: " + id);
            if (!porId(id)) err.push("objeto fuera del pool: " + id);
        });
        if (r.cambio && r.cambio.tipo === "lugar" && (r.faltan.indexOf(r.cambio.a) >= 0 || r.faltan.indexOf(r.cambio.b) >= 0)) {
            err.push("el cambio de lugar toca un puesto vacío");
        }
        if (TRAVIESOS.indexOf(r.travieso) < 0) err.push("travieso");
        if (OBSERVACIONES.indexOf(r.observacion.estilo) < 0) err.push("estilo de observación");
        var st = estadoInicial(r);
        if (pendientes(r, st) < r.faltan.length) err.push("la ronda ya empieza resuelta");
        return err;
    }

    function validarConfig(cfg) {
        var err = [];
        if (!cfg || typeof cfg !== "object") return ["config vacía"];
        if (!cfg.nombre) err.push("falta nombre");
        var el = cfg.elementos || {};
        POOL.forEach(function (o) {
            if (!el[o.id] || !el[o.id].img) err.push("elemento sin imagen en config: " + o.id);
        });
        if (!Array.isArray(cfg.niveles) || !cfg.niveles.length) err.push("faltan niveles");
        (cfg.niveles || []).forEach(function (nv) {
            if (!nv.id || !nv.edad) err.push("nivel sin id/edad");
            var et = nv.etapas || [];
            if (et.length < 4) err.push("el nivel " + nv.id + " necesita al menos 4 etapas");
            et.forEach(function (e, i) {
                if (!(e.n >= 3 && e.n <= 6)) err.push("etapa " + (i + 1) + ": n fuera de 3..6");
                if (!(e.faltan >= 1 && e.faltan < e.n)) err.push("etapa " + (i + 1) + ": faltan inválido");
                if (!(e.pila >= 8)) err.push("etapa " + (i + 1) + ": el montón debe ser de 8 o más");
                if (!(e.rondas >= 1)) err.push("etapa " + (i + 1) + ": rondas");
            });
        });
        var esc = cfg.escenarios || {};
        ESCENARIOS.forEach(function (e) { if (!esc[e]) err.push("falta el escenario " + e); });
        var tr = cfg.traviesos || {};
        TRAVIESOS.forEach(function (t) { if (!tr[t]) err.push("falta el travieso " + t); });
        return err;
    }

    var API = {
        ESCENARIOS: ESCENARIOS, TRAVIESOS: TRAVIESOS, OBSERVACIONES: OBSERVACIONES, LAYOUTS: LAYOUTS,
        POOL: POOL, ETAPAS_DEFECTO: ETAPAS_DEFECTO,
        normalizarSemilla: normalizarSemilla, crearRng: crearRng, porId: porId, parecido: parecido,
        posicionesSlots: posicionesSlots, generarRonda: generarRonda, generarPartida: generarPartida,
        estadoInicial: estadoInicial, intentar: intentar, pendientes: pendientes, completo: completo,
        validarRonda: validarRonda, validarConfig: validarConfig
    };
    global.ObservaRecuerdaLogica = API;
    if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
