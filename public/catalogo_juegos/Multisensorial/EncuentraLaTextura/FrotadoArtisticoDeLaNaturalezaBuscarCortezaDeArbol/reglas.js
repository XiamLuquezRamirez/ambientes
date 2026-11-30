/**
 * ReglasTaller — decisiones de «¡Frotado artístico de la naturaleza!» (reto 3 del Taller de restauración y texturas).
 * Puro: no toca el DOM ni Phaser; se puede usar desde Node para probar.
 *
 * Igual que en los retos 1 y 2, cada nivel dice qué necesita (`necesita`: propiedades) y cada material dice qué
 * propiedades tiene: la hoja acepta la corteza (agrietada, leñosa y con vetas) sin nombrarla; la madera lisa es
 * leñosa pero no agrietada.
 *
 * Mecánicas de los 4 niveles:
 *  - frotar (corteza) y portada (zonas): la hoja es una cuadrícula de celdas «sin revelar» (1) que el crayón va
 *    descubriendo (0). Cada recorrido revela un poco, con tope por pasada, así un solo toque nunca completa la hoja.
 *    En la portada cada celda pertenece a una zona; una zona sin su material debajo está bloqueada (el crayón
 *    pasa y no aparece nada, como sobre algo liso).
 *  - estampar (hoja): cada huella del papel se llena con lo que dura el apretón y la pintura que lleva la hoja.
 *  - emparejar (huellas): cada impresión del libro acepta solo el material cuya `huella` coincide.
 */
(function (global) {
    "use strict";

    var ESTADOS = [
        "presentacion-taller",
        "entrada-zeus",
        "presentacion-libro",
        "explicacion",
        "exploracion",
        "seleccion-muestra",
        "validacion",
        "preparacion-estacion",
        "colocacion-material",
        "colocacion-papel",
        "seleccion-crayon",
        "inicio-frotado",
        "revelado-progresivo",
        "textura-parcial",
        "textura-completa",
        "enmarcado",
        "colocacion-pared",
        "celebracion",
        "reto-completado"
    ];

    var ANTES = ["exploracion", "seleccion-muestra"];
    var TRABAJO = ["seleccion-crayon", "inicio-frotado", "revelado-progresivo", "textura-parcial"];

    var PERMISOS = {
        // tocar las muestras: con las manos libres, antes y durante el trabajo
        explorar: ANTES.concat(TRABAJO),
        // llevar una muestra a la hoja: antes de descubrir la correcta y, en la portada y las huellas, durante el trabajo
        arrastrar: ANTES.concat(TRABAJO),
        aplicar: ANTES.concat(TRABAJO),
        // frotar con el crayón o estampar con la hoja: solo con la herramienta lista y hasta completar
        trabajar: TRABAJO
    };

    function puede(estado, accion) {
        var lista = PERMISOS[accion];
        return !!lista && lista.indexOf(estado) >= 0;
    }

    function esEstado(nombre) { return ESTADOS.indexOf(nombre) >= 0; }

    /** Etapa que se ve en el estante (0 observa · 1 explora · 2 herramienta lista · 3 descubre · 4 enmarcado). */
    function etapa(estado) {
        var i = ESTADOS.indexOf(estado);
        if (i < 0 || i <= ESTADOS.indexOf("explicacion")) return 0;
        if (i <= ESTADOS.indexOf("validacion")) return 1;
        if (i <= ESTADOS.indexOf("seleccion-crayon")) return 2;
        if (i <= ESTADOS.indexOf("textura-parcial")) return 3;
        return 4;
    }

    /** Estado del trabajo según el progreso (0..1) y el umbral para terminar. */
    function estadoTrabajo(p, umbral) {
        var u = umbral || 0.8;
        if (p >= u) return "textura-completa";
        if (p >= 0.45) return "textura-parcial";
        if (p >= 0.03) return "revelado-progresivo";
        return "inicio-frotado";
    }

    function propiedadesDe(materiales, id) {
        var m = (materiales || {})[id];
        return m && Array.isArray(m.propiedades) ? m.propiedades : [];
    }

    /** ¿Sirve el material? Sirve si tiene TODAS las propiedades que el nivel necesita. */
    function validar(reto, id, materiales) {
        var necesita = (reto && reto.necesita) || [];
        var tiene = propiedadesDe(materiales, id);
        if (!id || !(materiales || {})[id]) return { ok: false, faltan: necesita.slice() };
        var faltan = necesita.filter(function (p) { return tiene.indexOf(p) < 0; });
        return { ok: faltan.length === 0 && necesita.length > 0, faltan: faltan };
    }

    /** El id del material que resuelve el nivel (para la ayuda). */
    function correcto(reto, materiales) {
        var ids = (reto && reto.muestras) || Object.keys(materiales || {});
        for (var i = 0; i < ids.length; i++) {
            if (validar(reto, ids[i], materiales).ok) return ids[i];
        }
        return null;
    }

    /**
     * Pista al rechazar el material id. Mientras no se haya dicho la frase general del nivel, se dice esa; luego la
     * propia del material. Un material con `pistaSiempre` (la madera lisa) dice siempre la suya.
     */
    function pista(reto, generalDicha, id, materiales) {
        var m = (materiales || {})[id] || {};
        var propia = reto && reto.pistas && reto.pistas[id];
        if (propia) return { texto: propia, general: false };
        if (m.pista && m.pistaSiempre) return { texto: m.pista, general: false };
        if (!generalDicha && reto && reto.rechazo) return { texto: reto.rechazo, general: true };
        return { texto: m.pista || (reto && reto.rechazo) || "", general: !m.pista };
    }

    // ------------------------------------------------------------------ emparejar (nivel de las huellas)

    /** ¿El material id hizo la huella h? Devuelve { ok, liso } (liso: el material no deja huella). */
    function emparejar(h, id, materiales) {
        var m = (materiales || {})[id] || {};
        if (!m.huella) return { ok: false, liso: true };
        return { ok: m.huella === h, liso: false };
    }

    /** ¿El material id va en la zona z de la portada? */
    function zonaAcepta(zona, id) { return !!zona && zona.material === id; }

    // ------------------------------------------------------------------ frotado (cuadrícula de celdas sin revelar)

    /** Celdas cols × filas: 1 = sin revelar. opciones.zonaDe: zona de cada celda (-1 = fuera del dibujo). */
    function crearFrotado(cols, filas, opciones) {
        var o = opciones || {};
        var n = cols * filas;
        var resto = [], pasada = [], gastado = [], activa = [], zona = [], bloqueo = [];
        for (var i = 0; i < n; i++) {
            var z = o.zonaDe ? o.zonaDe[i] : 0;
            var on = z >= 0;
            resto.push(on ? 1 : 0); pasada.push(-1); gastado.push(0); activa.push(on); zona.push(z);
            bloqueo.push(!!(o.bloqueadas && on && o.bloqueadas[z]));
        }
        return {
            cols: cols, filas: filas, pintura: resto, pasada: pasada, gastado: gastado, activa: activa,
            zona: zona, bloqueo: bloqueo,
            fuerza: o.fuerza || 0.09,
            topePasada: o.topePasada || 0.34,
            vecinas: o.vecinas == null ? 0.25 : o.vecinas,
            limpia: o.limpia || 0.12,
            pasadaActual: 0, recorrido: 0, frotes: 0
        };
    }

    function quitar(l, i, cant) {
        if (cant <= 0 || l.pintura[i] <= 0 || (l.bloqueo && l.bloqueo[i])) return 0;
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
     * Un movimiento del crayón (en celdas): centro (cx, cy), radios (rx, ry) y desplazamiento (dx, dy). Vale
     * cualquier dirección (de lado, de arriba abajo, en diagonal o en circulitos): cuenta el recorrido, y cada
     * ~2,2 celdas recorridas es otra pasada. Devuelve { quitado, nuevaPasada, bloqueado }.
     */
    function frotar(l, cx, cy, rx, ry, dx, dy) {
        var efectivo = Math.sqrt(dx * dx + dy * dy);
        if (efectivo <= 0) return { quitado: 0, nuevaPasada: false, bloqueado: false };
        var nueva = false;
        l.recorrido += efectivo;
        if (l.recorrido > 2.2) { l.pasadaActual++; l.frotes++; l.recorrido = 0; nueva = true; }
        var total = 0, bloqueado = false;
        var c0 = Math.max(0, Math.floor(cx - rx - 1)), c1 = Math.min(l.cols - 1, Math.ceil(cx + rx + 1));
        var f0 = Math.max(0, Math.floor(cy - ry - 1)), f1 = Math.min(l.filas - 1, Math.ceil(cy + ry + 1));
        for (var f = f0; f <= f1; f++) {
            for (var c = c0; c <= c1; c++) {
                var ux = (c + 0.5 - cx) / rx, uy = (f + 0.5 - cy) / ry;
                var d = ux * ux + uy * uy;
                if (d > 1.6) continue;
                var i = f * l.cols + c;
                if (d <= 1 && l.bloqueo[i] && l.pintura[i] > 0) bloqueado = true;
                var k = d <= 1 ? 1 - 0.5 * d : 0.5 * (1.6 - d) / 0.6;
                var q = quitar(l, i, efectivo * l.fuerza * k);
                total += q;
                if (q > 0 && l.vecinas > 0) {
                    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) {
                        var cc = c + v[0], ff = f + v[1];
                        if (cc < 0 || ff < 0 || cc >= l.cols || ff >= l.filas) return;
                        var j = ff * l.cols + cc;
                        if (l.zona[j] !== l.zona[i]) return;
                        total += quitar(l, j, q * l.vecinas);
                    });
                }
            }
        }
        return { quitado: total, nuevaPasada: nueva, bloqueado: bloqueado && total <= 0 };
    }

    /** Progreso 0..1 de las celdas activas (de una zona si se da `z`). */
    function progreso(l, z) {
        var suma = 0, n = 0;
        for (var i = 0; i < l.pintura.length; i++) {
            if (!l.activa[i]) continue;
            if (z != null && l.zona[i] !== z) continue;
            var p = l.pintura[i];
            suma += p <= l.limpia ? 1 : 1 - p;
            n++;
        }
        return n ? suma / n : 0;
    }

    /** Progreso medio de varias zonas (cada una pesa lo mismo, sea grande o pequeña). */
    function progresoZonas(l, nZonas) {
        if (!nZonas) return progreso(l);
        var s = 0;
        for (var z = 0; z < nZonas; z++) s += progreso(l, z);
        return s / nZonas;
    }

    function desbloquear(l, z) {
        for (var i = 0; i < l.bloqueo.length; i++) if (l.zona[i] === z) l.bloqueo[i] = false;
    }

    /** Revela todo (la última pasada automática del final). */
    function revelarTodo(l, z) {
        for (var i = 0; i < l.pintura.length; i++) if (z == null || l.zona[i] === z) l.pintura[i] = 0;
    }

    function copiar(l) { return l.pintura.slice(); }
    function restaurar(l, arr) {
        for (var i = 0; i < l.pintura.length; i++) { l.pintura[i] = arr[i]; l.pasada[i] = -1; l.gastado[i] = 0; }
        l.recorrido = 0;
        l.frotes = 0;
    }

    // ------------------------------------------------------------------ estampar (nivel de la hoja)

    /** Huellas por estampar: cada una con su intensidad 0..1. */
    function crearSellos(n, listo) {
        var s = [];
        for (var i = 0; i < n; i++) s.push(0);
        return { intensidad: s, listo: listo || 0.85, tinta: 0 };
    }

    /** Mojar la hoja en la almohadilla: suma tinta (tope 1). */
    function entintar(st, cuanto) {
        st.tinta = Math.min(1, st.tinta + (cuanto || 0.34));
        return st.tinta;
    }

    /**
     * Apretar la hoja sobre la huella i durante una fracción `lleno` (0..1) del tiempo completo. La huella recibe
     * lleno × tinta (sin pasar de 1) y la hoja gasta tinta. Devuelve { antes, ahora, lista, sinTinta }.
     */
    function sellar(st, i, lleno) {
        var antes = st.intensidad[i];
        if (st.tinta <= 0.02) return { antes: antes, ahora: antes, lista: antes >= st.listo, sinTinta: true };
        var k = Math.max(0, Math.min(1, lleno));
        var suma = k * Math.max(0.3, Math.min(1, st.tinta * 1.6 + 0.2));
        st.intensidad[i] = Math.min(1, antes + suma);
        st.tinta = Math.max(0, st.tinta - 0.55 * k);
        return { antes: antes, ahora: st.intensidad[i], lista: st.intensidad[i] >= st.listo, sinTinta: false };
    }

    function progresoSellos(st) {
        var s = 0;
        for (var i = 0; i < st.intensidad.length; i++) s += Math.min(1, st.intensidad[i] / st.listo);
        return st.intensidad.length ? s / st.intensidad.length : 0;
    }

    /** La huella libre más cercana a (u, v), si está a menos de `radio` (en unidades de u). */
    function selloCerca(sellos, st, u, v, radio, aspecto) {
        var mejor = -1, md = radio || 0.16;
        for (var i = 0; i < sellos.length; i++) {
            if (st && st.intensidad[i] >= st.listo) continue;
            var du = u - sellos[i].u, dv = (v - sellos[i].v) * (aspecto || 0.5);
            var d = Math.sqrt(du * du + dv * dv);
            if (d < md) { md = d; mejor = i; }
        }
        return mejor;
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

    /** Avisos de un nivel mal escrito en config.json (no detienen el juego). */
    function revisarReto(reto, materiales) {
        var avisos = [];
        if (!reto) return ["no hay reto"];
        (reto.muestras || []).forEach(function (id) {
            if (!(materiales || {})[id]) avisos.push("la muestra " + id + " no está en materiales");
        });
        var mec = reto.mecanica || "frotar";
        if (mec === "frotar" || mec === "estampar") {
            var buenos = (reto.muestras || []).filter(function (id) { return validar(reto, id, materiales).ok; });
            if (buenos.length !== 1) avisos.push((reto.id || "reto") + ": debe haber exactamente un material correcto (hay " + buenos.length + ")");
        }
        if (mec === "emparejar") {
            (reto.huellas || []).forEach(function (h) {
                var n = (reto.muestras || []).filter(function (id) { return emparejar(h, id, materiales).ok; }).length;
                if (n !== 1) avisos.push("la huella " + h + " tiene " + n + " materiales");
            });
        }
        if (mec === "portada") {
            (reto.zonas || []).forEach(function (z) {
                if ((reto.muestras || []).indexOf(z.material) < 0) avisos.push("la zona " + z.id + " pide un material que no está en las muestras");
            });
        }
        return avisos;
    }

    var api = {
        ESTADOS: ESTADOS,
        PERMISOS: PERMISOS,
        puede: puede,
        esEstado: esEstado,
        etapa: etapa,
        estadoTrabajo: estadoTrabajo,
        validar: validar,
        correcto: correcto,
        pista: pista,
        emparejar: emparejar,
        zonaAcepta: zonaAcepta,
        crearFrotado: crearFrotado,
        frotar: frotar,
        progreso: progreso,
        progresoZonas: progresoZonas,
        desbloquear: desbloquear,
        revelarTodo: revelarTodo,
        copiar: copiar,
        restaurar: restaurar,
        crearSellos: crearSellos,
        entintar: entintar,
        sellar: sellar,
        progresoSellos: progresoSellos,
        selloCerca: selloCerca,
        barajar: barajar,
        revisarReto: revisarReto
    };
    global.ReglasTaller = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
