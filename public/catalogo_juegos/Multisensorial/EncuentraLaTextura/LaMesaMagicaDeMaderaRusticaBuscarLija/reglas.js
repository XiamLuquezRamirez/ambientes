/**
 * ReglasTaller — decisiones de «¡La mesa mágica de madera rústica!» (reto 2 del Taller de restauración y texturas).
 * Puro: no toca el DOM ni Phaser; se puede usar desde Node para probar.
 *
 * Igual que en el reto 1, el reto dice qué necesita (`necesita`: propiedades) y cada material dice qué propiedades
 * tiene: la mesa acepta la lija (áspera, rugosa y abrasiva) sin nombrarla; la madera rugosa es rugosa pero no abrasiva.
 *
 * El lijado: la superficie de la mesa es una cuadrícula de celdas con pintura (1 = cubierta, 0 = madera limpia).
 * Cada frote horizontal desgasta las celdas que pisa la lija, con un tope por pasada (una pasada termina cuando el
 * movimiento cambia de sentido), así una sola pasada nunca limpia la mesa y hay que ir y venir. Las vecinas reciben
 * un poquito (tolerancia para manos de 5-6 años). Nada se pierde al detenerse.
 */
(function (global) {
    "use strict";

    var ESTADOS = [
        "presentacion-taller",
        "entrada-zoe",
        "presentacion-mesa",
        "explicacion",
        "exploracion",
        "seleccion-muestra",
        "validacion",
        "herramienta-preparada",
        "inicio-lijado",
        "lijado-progresivo",
        "revelado-parcial",
        "restauracion-avanzada",
        "lijado-completo",
        "revelado-final",
        "celebracion",
        "reto-completado"
    ];

    var ANTES = ["exploracion", "seleccion-muestra"];
    var LIJANDO = ["herramienta-preparada", "inicio-lijado", "lijado-progresivo", "revelado-parcial", "restauracion-avanzada"];

    var PERMISOS = {
        // tocar las muestras: siempre que el niño tiene las manos libres (antes y durante el lijado)
        explorar: ANTES.concat(LIJANDO),
        // llevar una muestra a la mesa: antes de descubrir la lija y, con las incorrectas, también después
        arrastrar: ANTES.concat(LIJANDO),
        aplicar: ANTES.concat(LIJANDO),
        // frotar la mesa con la lija: solo con la herramienta preparada y hasta que se completa
        lijar: LIJANDO
    };

    function puede(estado, accion) {
        var lista = PERMISOS[accion];
        return !!lista && lista.indexOf(estado) >= 0;
    }

    function esEstado(nombre) { return ESTADOS.indexOf(nombre) >= 0; }

    /** Etapa que se ve en el estante (0 observa · 1 explora · 2 herramienta · 3 lija · 4 listo). */
    function etapa(estado) {
        var i = ESTADOS.indexOf(estado);
        if (i < 0 || i <= ESTADOS.indexOf("explicacion")) return 0;
        if (i <= ESTADOS.indexOf("validacion")) return 1;
        if (estado === "herramienta-preparada") return 2;
        if (i <= ESTADOS.indexOf("restauracion-avanzada")) return 3;
        return 4;
    }

    /** Estado del lijado según el progreso (0..1) y el umbral para terminar. */
    function estadoLijado(p, umbral) {
        var u = umbral || 0.9;
        if (p >= u) return "lijado-completo";
        if (p >= 0.6) return "restauracion-avanzada";
        if (p >= 0.3) return "revelado-parcial";
        if (p >= 0.04) return "lijado-progresivo";
        return "inicio-lijado";
    }

    function propiedadesDe(materiales, id) {
        var m = (materiales || {})[id];
        return m && Array.isArray(m.propiedades) ? m.propiedades : [];
    }

    /** ¿Sirve el material? Sirve si tiene TODAS las propiedades que el reto necesita. */
    function validar(reto, id, materiales) {
        var necesita = (reto && reto.necesita) || [];
        var tiene = propiedadesDe(materiales, id);
        if (!id || !(materiales || {})[id]) return { ok: false, faltan: necesita.slice() };
        var faltan = necesita.filter(function (p) { return tiene.indexOf(p) < 0; });
        return { ok: faltan.length === 0 && necesita.length > 0, faltan: faltan };
    }

    /** El id del material que resuelve el reto (para la demo y la ayuda). */
    function correcto(reto, materiales) {
        var ids = (reto && reto.muestras) || Object.keys(materiales || {});
        for (var i = 0; i < ids.length; i++) {
            if (validar(reto, ids[i], materiales).ok) return ids[i];
        }
        return null;
    }

    /**
     * Pista al rechazar el material id. Mientras no se haya dicho la frase general del reto (`generalDicha`), se
     * dice esa; luego la propia del material. Un material con `pistaSiempre` (la madera rugosa, el distractor) dice
     * siempre la suya, que ya explica la diferencia. Devuelve { texto, general }.
     */
    function pista(reto, generalDicha, id, materiales) {
        var m = (materiales || {})[id] || {};
        // el nivel o la fase pueden traer su propia pista para un material (siempre se dice)
        var propia = reto && reto.pistas && reto.pistas[id];
        if (propia) return { texto: propia, general: false };
        if (m.pista && m.pistaSiempre) return { texto: m.pista, general: false };
        if (!generalDicha && reto && reto.rechazo) return { texto: reto.rechazo, general: true };
        return { texto: m.pista || (reto && reto.rechazo) || "", general: !m.pista };
    }

    /**
     * Lo que pide el nivel en su fase f: un nivel puede tener `fases` (la puerta: primero la lija gruesa, luego la
     * fina); cada fase pisa necesita, rechazo, pistas, direccion, capa… del nivel. Sin fases, el nivel es su fase.
     */
    function requisito(reto, f) {
        var r = reto || {};
        var fases = Array.isArray(r.fases) && r.fases.length ? r.fases : [{}];
        var i = Math.max(0, Math.min(fases.length - 1, f || 0));
        var fase = fases[i] || {};
        var req = {};
        Object.keys(r).forEach(function (k) { if (k !== "fases") req[k] = r[k]; });
        Object.keys(fase).forEach(function (k) { req[k] = fase[k]; });
        req.fase = i;
        req.totalFases = fases.length;
        return req;
    }

    /** Celdas con pintura cuando el nivel solo tiene manchas sueltas: zonas [{u, v, r}] (r en ancho, elipse). */
    function mascaraZonas(cols, filas, zonas, aspecto) {
        var asp = aspecto || 1;
        var m = [];
        for (var f = 0; f < filas; f++) for (var c = 0; c < cols; c++) {
            var u = (c + 0.5) / cols, v = (f + 0.5) / filas;
            var dentro = (zonas || []).some(function (z) {
                var du = (u - z.u) / z.r, dv = (v - z.v) * asp / z.r;
                return du * du + dv * dv <= 1;
            });
            m.push(dentro);
        }
        return m;
    }

    // ------------------------------------------------------------------ lijado

    /** Cuadrícula de pintura: cols × filas celdas, todas cubiertas. */
    function crearLijado(cols, filas, opciones) {
        var o = opciones || {};
        var n = cols * filas;
        var pintura = [], pasada = [], gastado = [], activa = [];
        for (var i = 0; i < n; i++) {
            var on = !o.mascara || !!o.mascara[i];
            pintura.push(on ? 1 : 0); pasada.push(-1); gastado.push(0); activa.push(on);
        }
        return {
            cols: cols, filas: filas, pintura: pintura, pasada: pasada, gastado: gastado, activa: activa,
            // h: de lado a lado · v: de arriba abajo · libre: en cualquier sentido (también en círculos)
            direccion: o.direccion || "h",
            // cuánto quita una celda de recorrido horizontal en el centro de la lija
            fuerza: o.fuerza || 0.08,
            // tope por celda en una misma pasada (ida o vuelta)
            topePasada: o.topePasada || 0.36,
            // lo que reciben las vecinas de una celda que se desgasta
            vecinas: o.vecinas == null ? 0.22 : o.vecinas,
            // una celda por debajo de esto cuenta como limpia
            limpia: o.limpia || 0.12,
            pasadaActual: 0, sentido: 0, recorrido: 0, frotes: 0
        };
    }

    function quitar(l, i, cant) {
        if (cant <= 0 || l.pintura[i] <= 0) return 0;
        if (l.pasada[i] !== l.pasadaActual) { l.pasada[i] = l.pasadaActual; l.gastado[i] = 0; }
        var libre = l.topePasada - l.gastado[i];
        var q = Math.min(cant, libre, l.pintura[i]);
        if (q <= 0) return 0;
        l.pintura[i] -= q;
        l.gastado[i] += q;
        if (l.pintura[i] < 0.02) l.pintura[i] = 0;
        return q;
    }

    /**
     * Un movimiento de la lija sobre la mesa. Coordenadas en celdas (0..cols, 0..filas): centro (cx, cy), radios
     * de la huella (rx, ry) y desplazamiento (dx, dy) desde el cuadro anterior. Cuenta sobre todo el gesto de la
     * dirección del nivel (h: de lado a lado, v: de arriba abajo); el otro eje cuenta poco. En «libre» cuenta todo
     * el recorrido y cada ~2,5 celdas de recorrido es otra pasada. Devuelve { quitado, nuevaPasada }.
     */
    function frotar(l, cx, cy, rx, ry, dx, dy) {
        var dir = l.direccion || "h";
        var principal = dir === "v" ? dy : dx, otro = dir === "v" ? dx : dy;
        var ap = Math.abs(principal), ao = Math.abs(otro);
        var efectivo = dir === "libre" ? Math.sqrt(dx * dx + dy * dy) : ap + ao * 0.15;
        if (efectivo <= 0) return { quitado: 0, nuevaPasada: false };
        var nueva = false;
        if (dir === "libre") {
            l.recorrido += efectivo;
            if (l.recorrido > 2.5) { l.pasadaActual++; l.frotes++; l.recorrido = 0; nueva = true; }
        } else {
            // cambio de sentido = otra pasada (con un poco de recorrido para no contar temblores)
            var s = ap > 0.02 ? (principal > 0 ? 1 : -1) : l.sentido;
            if (s !== l.sentido && l.recorrido > 0.25) {
                l.pasadaActual++;
                l.frotes++;
                l.recorrido = 0;
                nueva = true;
            }
            if (s !== 0) l.sentido = s;
            l.recorrido += ap;
        }
        var total = 0;
        var c0 = Math.max(0, Math.floor(cx - rx - 1)), c1 = Math.min(l.cols - 1, Math.ceil(cx + rx + 1));
        var f0 = Math.max(0, Math.floor(cy - ry - 1)), f1 = Math.min(l.filas - 1, Math.ceil(cy + ry + 1));
        for (var f = f0; f <= f1; f++) {
            for (var c = c0; c <= c1; c++) {
                var ux = (c + 0.5 - cx) / rx, uy = (f + 0.5 - cy) / ry;
                var d = ux * ux + uy * uy;
                if (d > 1.6) continue;
                // centro de la huella: fuerza completa; bordes: la mitad
                var k = d <= 1 ? 1 - 0.5 * d : 0.5 * (1.6 - d) / 0.6;
                var q = quitar(l, f * l.cols + c, efectivo * l.fuerza * k);
                if (q > 0 && l.vecinas > 0) {
                    total += q;
                    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) {
                        var cc = c + v[0], ff = f + v[1];
                        if (cc < 0 || ff < 0 || cc >= l.cols || ff >= l.filas) return;
                        total += quitar(l, ff * l.cols + cc, q * l.vecinas);
                    });
                } else total += q;
            }
        }
        return { quitado: total, nuevaPasada: nueva };
    }

    /** Progreso 0..1: lo que se quitó, contando como limpias las celdas casi sin pintura. */
    function progreso(l) {
        var suma = 0, n = 0;
        for (var i = 0; i < l.pintura.length; i++) {
            if (l.activa && !l.activa[i]) continue;
            var p = l.pintura[i];
            suma += p <= l.limpia ? 1 : 1 - p;
            n++;
        }
        return n ? suma / n : 0;
    }

    /** Deja toda la superficie limpia (la última pasada del final). */
    function limpiarTodo(l) {
        for (var i = 0; i < l.pintura.length; i++) l.pintura[i] = 0;
    }

    function copiarPintura(l) { return l.pintura.slice(); }
    function ponerPintura(l, arr) {
        for (var i = 0; i < l.pintura.length; i++) { l.pintura[i] = arr[i]; l.pasada[i] = -1; l.gastado[i] = 0; }
        l.sentido = 0; l.recorrido = 0;
    }

    /**
     * Cuánto se ve cada parte del mapa grabado según el progreso: cada parte aparece desde `desde` y se completa en
     * `hasta`; antes de terminar ninguna supera `tope` (el mapa entero solo se ve al final).
     */
    function visibilidad(p, desde, hasta, tope) {
        var t = (p - desde) / Math.max(0.01, hasta - desde);
        t = Math.max(0, Math.min(1, t));
        t = t * t * (3 - 2 * t);
        return p >= 1 ? 1 : t * (tope == null ? 0.9 : tope);
    }

    function barajar(lista, rnd) {
        var a = lista.slice();
        var r = rnd || Math.random;
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(r() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    /** Avisos de un reto mal escrito en config.json (no detienen el juego). */
    function revisarReto(reto, materiales) {
        var avisos = [];
        if (!reto) return ["no hay reto"];
        (reto.muestras || []).forEach(function (id) {
            if (!(materiales || {})[id]) avisos.push("la muestra " + id + " no está en materiales");
        });
        var n = Array.isArray(reto.fases) && reto.fases.length ? reto.fases.length : 1;
        for (var f = 0; f < n; f++) {
            var req = requisito(reto, f);
            if (!req.necesita || !req.necesita.length) avisos.push((reto.id || "reto") + " fase " + f + ": no dice qué propiedades necesita");
            var buenos = (req.muestras || []).filter(function (id) { return validar(req, id, materiales).ok; });
            if (buenos.length !== 1) avisos.push((reto.id || "reto") + " fase " + f + ": debe haber exactamente un material correcto (hay " + buenos.length + ")");
        }
        return avisos;
    }

    var api = {
        ESTADOS: ESTADOS,
        PERMISOS: PERMISOS,
        puede: puede,
        esEstado: esEstado,
        etapa: etapa,
        estadoLijado: estadoLijado,
        validar: validar,
        correcto: correcto,
        pista: pista,
        requisito: requisito,
        mascaraZonas: mascaraZonas,
        crearLijado: crearLijado,
        frotar: frotar,
        progreso: progreso,
        limpiarTodo: limpiarTodo,
        copiarPintura: copiarPintura,
        ponerPintura: ponerPintura,
        visibilidad: visibilidad,
        barajar: barajar,
        revisarReto: revisarReto
    };
    global.ReglasTaller = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
