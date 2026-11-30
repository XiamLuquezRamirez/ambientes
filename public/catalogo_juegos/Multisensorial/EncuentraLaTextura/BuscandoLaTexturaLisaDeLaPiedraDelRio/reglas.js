/**
 * ReglasTextura — decisión de "Encuentra la textura" (window.ReglasTextura; también module.exports para Node).
 *
 * No toca el DOM ni dibuja. Recibe datos del config y gestos ya medidos por la escena:
 *   - prepararReto(reto, materiales, juego, rnd) → las 3 muestras en su lugar de la mesa (orden al azar).
 *   - clasificarGesto(g, juego)                → "toque" (elegir), "frote" (explorar) o "nada".
 *   - elegir(reto, id)                          → acierto / error, por id de material (nunca por el dibujo).
 *   - validarReto(reto, materiales)             → lista de avisos (vacía = el reto se puede jugar).
 */
(function (global) {
    "use strict";

    var LUGARES_X = [520, 800, 1080];

    function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }

    function barajar(lista, rnd) {
        var l = lista.slice();
        var r = typeof rnd === "function" ? rnd : Math.random;
        for (var i = l.length - 1; i > 0; i--) {
            var j = Math.floor(r() * (i + 1));
            var t = l[i]; l[i] = l[j]; l[j] = t;
        }
        return l;
    }

    /** Las muestras del reto, cada una con su lugar en la mesa. La correcta no queda dos veces en el mismo sitio. */
    function prepararReto(reto, materiales, juego, rnd, lugarAnterior) {
        var ids = (reto && reto.muestras) || [];
        var xs = (juego && Array.isArray(juego.lugaresX) && juego.lugaresX.length >= ids.length) ? juego.lugaresX : LUGARES_X;
        var orden = barajar(ids, rnd);
        for (var intento = 0; intento < 6 && lugarAnterior != null && orden.indexOf(reto.correcta) === lugarAnterior; intento++) {
            orden = barajar(ids, rnd);
        }
        return {
            id: reto.id,
            correcta: reto.correcta,
            muestras: orden.map(function (id, i) {
                var m = (materiales && materiales[id]) || {};
                return {
                    id: id,
                    lugar: i,
                    x: xs[i],
                    sensacion: m.sensacion || "",
                    tacto: m.tacto || "",
                    gesto: m.gesto || "",
                    correcta: id === reto.correcta
                };
            })
        };
    }

    /**
     * g: { durMs, distPx (del inicio al final), recorridoPx (todo lo que viajó el dedo) }.
     * Un toque corto y casi quieto elige; si el dedo viajó, es frotar (explorar) y no elige nunca.
     */
    function clasificarGesto(g, juego) {
        var j = juego || {};
        var maxMs = num(j.toqueMaxMs, 450);
        var maxPx = num(j.toqueMaxPx, 26);
        var minFrote = num(j.froteMinPx, 34);
        var dur = num(g && g.durMs, 0);
        var dist = num(g && g.distPx, 0);
        var rec = Math.max(dist, num(g && g.recorridoPx, dist));
        if (rec >= minFrote) return "frote";
        if (dur <= maxMs && dist <= maxPx && rec <= maxPx * 1.6) return "toque";
        return "nada";
    }

    /** Resultado de elegir la muestra `id`. */
    function elegir(reto, id) {
        if (!reto || !id) return { resultado: "nada", id: id };
        var esta = (reto.muestras || []).some(function (m) { return (m.id || m) === id; });
        if (!esta) return { resultado: "nada", id: id };
        return { resultado: id === reto.correcta ? "acierto" : "error", id: id };
    }

    function validarReto(reto, materiales) {
        var avisos = [];
        if (!reto) return ["sin reto"];
        var ids = reto.muestras || [];
        if (ids.length !== 3) avisos.push("el reto debe tener 3 muestras");
        var vistos = {};
        ids.forEach(function (id) {
            if (vistos[id]) avisos.push("muestra repetida: " + id);
            vistos[id] = true;
            if (!materiales || !materiales[id]) avisos.push("material sin definir: " + id);
        });
        if (ids.indexOf(reto.correcta) < 0) avisos.push("la correcta no está entre las muestras");
        ids.forEach(function (id) {
            if (id !== reto.correcta && !(reto.errores && reto.errores[id])) avisos.push("falta el texto de error de " + id);
        });
        return avisos;
    }

    // ------------------------------------------------------------------ niveles de 4 tipos

    var CLASIFICAR_X = [470, 635, 800, 965, 1130];
    var CLASIFICAR_Y = [600, 575, 600, 575, 600];

    /** ¿El material tiene la textura del grupo? (los grupos viven en config.materiales[id].grupos). */
    function esDelGrupo(materiales, id, grupo) {
        var m = materiales && materiales[id];
        return !!(m && Array.isArray(m.grupos) && m.grupos.indexOf(grupo) >= 0);
    }

    /**
     * Cada nivel puede traer varias versiones (ronda.variantes, mínimo 3): se elige una al azar, distinta de la
     * anterior si se puede. Devuelve la ronda con los datos de esa variante encima (los de la ronda son la base).
     */
    function elegirVariante(ronda, rnd, anterior) {
        var vs = (ronda && ronda.variantes) || [];
        if (!vs.length) return Object.assign({}, ronda, { varianteIdx: -1 });
        var r = typeof rnd === "function" ? rnd : Math.random;
        var idx = Math.floor(r() * vs.length);
        if (vs.length > 1 && idx === anterior) idx = (idx + 1 + Math.floor(r() * (vs.length - 1))) % vs.length;
        var out = Object.assign({}, ronda, vs[idx], { varianteIdx: idx });
        delete out.variantes;
        return out;
    }

    /** Toma n distintos al azar de una lista. */
    function tomar(lista, n, rnd) { return barajar(lista || [], rnd).slice(0, Math.max(0, n)); }

    /** Clasificar: los objetos de la mesa (con uid propio, aunque el material se repita) y cuáles van al contenedor. */
    function prepararClasificar(ronda, materiales, juego, rnd) {
        var base = ronda.items || [];
        if (ronda.pool) base = tomar(ronda.pool.si, ronda.pool.nSi || 3, rnd).concat(tomar(ronda.pool.no, ronda.pool.nNo || 2, rnd));
        var ids = barajar(base, rnd);
        var xs = (juego && juego.clasificarX) || CLASIFICAR_X;
        var items = ids.map(function (id, i) {
            return { uid: id + "-" + i, id: id, x: xs[i % xs.length], y: CLASIFICAR_Y[i % CLASIFICAR_Y.length], objetivo: esDelGrupo(materiales, id, ronda.objetivo) };
        });
        return {
            id: ronda.id,
            tipo: "clasificar",
            objetivo: ronda.objetivo,
            items: items,
            total: items.filter(function (it) { return it.objetivo; }).length,
            dentro: {}
        };
    }

    /** Soltar un objeto dentro del contenedor: ok si es del grupo (y no estaba ya). */
    function dejar(nivel, uid) {
        var it = null;
        (nivel.items || []).forEach(function (x) { if (x.uid === uid) it = x; });
        if (!it) return { resultado: "nada" };
        if (!it.objetivo) return { resultado: "no", id: it.id };
        nivel.dentro[uid] = true;
        var hechos = Object.keys(nivel.dentro).length;
        return { resultado: "ok", id: it.id, hechos: hechos, total: nivel.total, completo: hechos >= nivel.total };
    }

    var COL_X = [560, 800, 1040];

    /** Parejas: cada material dos veces, en una cuadrícula de 3 × 2. */
    function prepararParejas(ronda, rnd) {
        var ids = barajar([].concat(ronda.parejas || [], ronda.parejas || []), rnd);
        return {
            id: ronda.id, tipo: "parejas", total: (ronda.parejas || []).length, hechas: 0,
            cartas: ids.map(function (id, i) { return { uid: id + "-" + i, id: id, x: COL_X[i % 3], y: i < 3 ? 470 : 615 }; })
        };
    }
    function compararPareja(nivel, ua, ub) {
        var a = null, b = null;
        (nivel.cartas || []).forEach(function (c) { if (c.uid === ua) a = c; if (c.uid === ub) b = c; });
        if (!a || !b || ua === ub) return { resultado: "nada" };
        if (a.id !== b.id) return { resultado: "no" };
        nivel.hechas = (nivel.hechas || 0) + 1;
        return { resultado: "ok", hechos: nivel.hechas, total: nivel.total, completo: nivel.hechas >= nivel.total };
    }

    /** Ordenar: los objetos arriba (al azar) y los cojines abajo, siempre de lo más suave a lo más duro. */
    var RANURAS = [
        { cat: "muySuave", texto: "muy suave", icono: "algodon", color: 0xffc9de },
        { cat: "blandito", texto: "blandito", icono: "esponja", color: 0xffe066 },
        { cat: "duro", texto: "duro", icono: "piedra", color: 0xadb5bd }
    ];
    function prepararOrdenar(ronda, materiales, rnd) {
        var ids = barajar(ronda.items || [], rnd);
        return {
            id: ronda.id, tipo: "ordenar", total: ids.length, puestos: {}, ranuras: RANURAS.slice(),
            items: ids.map(function (id, i) { return { uid: id + "-" + i, id: id, x: COL_X[i % 3], y: 448, cat: (materiales[id] || {}).suavidad }; })
        };
    }
    function colocar(nivel, uid, idx) {
        var it = null;
        (nivel.items || []).forEach(function (x) { if (x.uid === uid) it = x; });
        var ran = (nivel.ranuras || [])[idx];
        if (!it || !ran) return { resultado: "nada" };
        if (it.cat !== ran.cat) return { resultado: "no" };
        nivel.puestos[uid] = idx;
        var hechos = Object.keys(nivel.puestos).length;
        return { resultado: "ok", hechos: hechos, total: nivel.total, completo: hechos >= nivel.total };
    }

    /** Cruzar el río: filas de 3 piedras con una sola del grupo pedido (la que aguanta a la rana). */
    function prepararCruzar(ronda, materiales, rnd) {
        var filas = [];
        var n = ronda.filas || 3;
        var si = barajar((ronda.pool && ronda.pool.si) || [], rnd), no = barajar((ronda.pool && ronda.pool.no) || [], rnd);
        for (var f = 0; f < n; f++) {
            var ids = barajar([si[f % si.length], no[(f * 2) % no.length], no[(f * 2 + 1) % no.length]], rnd);
            filas.push(ids.map(function (id, i) { return { uid: id + "-" + f + i, id: id, x: COL_X[i], fila: f, objetivo: esDelGrupo(materiales, id, ronda.objetivo) }; }));
        }
        return { id: ronda.id, tipo: "cruzar", objetivo: ronda.objetivo, filas: filas, total: n, actual: 0 };
    }
    function pisar(nivel, uid) {
        var p = null;
        (nivel.filas || []).forEach(function (fila) { fila.forEach(function (x) { if (x.uid === uid) p = x; }); });
        if (!p) return { resultado: "nada" };
        if (p.fila !== nivel.actual) return { resultado: "otraFila" };
        if (!p.objetivo) return { resultado: "no", id: p.id };
        nivel.actual++;
        return { resultado: "ok", hechos: nivel.actual, total: nivel.total, completo: nivel.actual >= nivel.total };
    }

    /** Cualquier tipo de nivel, listo para la escena. */
    function prepararNivel(ronda, materiales, juego, rnd) {
        var tipo = ronda.tipo || "elegir";
        if (tipo === "elegir" || tipo === "misterio") {
            var n = prepararReto(ronda, materiales, juego, rnd);
            n.tipo = tipo;
            return n;
        }
        if (tipo === "clasificar") return prepararClasificar(ronda, materiales, juego, rnd);
        if (tipo === "parejas") return prepararParejas(ronda, rnd);
        if (tipo === "ordenar") return prepararOrdenar(ronda, materiales, rnd);
        if (tipo === "cruzar") return prepararCruzar(ronda, materiales, rnd);
        if (tipo === "pescar") {
            return { id: ronda.id, tipo: tipo, flota: true, receptor: ronda.receptor || "cubetaRio", total: num(ronda.total, 5), objetivo: ronda.objetivo, distractores: ronda.distractores || [], probObjetivo: num(ronda.probObjetivo, 0.55) };
        }
        if (tipo === "almohada") {
            return { id: ronda.id, tipo: tipo, receptor: ronda.receptor || "almohada", total: num(ronda.total, 6), objetivo: ronda.objetivo || "algodon", distractores: ronda.distractores || ["piedra"], probObjetivo: num(ronda.probObjetivo, 0.65) };
        }
        if (tipo === "pulir") return { id: ronda.id, tipo: tipo, juguete: ronda.juguete || "madera", manchas: (ronda.manchas || []).slice(), total: (ronda.manchas || []).length };
        if (tipo === "tobogan") return { id: ronda.id, tipo: tipo, piedra: ronda.piedra || "piedraLisa" };
        return { id: ronda.id, tipo: tipo };
    }

    /** Avisos de una ronda según su tipo (vacío = se puede jugar). */
    function validarRonda(ronda, materiales) {
        var tipo = (ronda && ronda.tipo) || "elegir";
        var avisos = [];
        if (!(ronda && ronda.variantes) && (tipo === "elegir" || tipo === "misterio")) return validarReto(ronda, materiales);
        if (ronda && ronda.variantes) {
            if (ronda.variantes.length < 3) avisos.push("el nivel debe tener al menos 3 variantes");
            ronda.variantes.forEach(function (v, i) {
                var junta = Object.assign({}, ronda, v);
                delete junta.variantes;
                validarRonda(junta, materiales).forEach(function (a) { avisos.push("variante " + (i + 1) + ": " + a); });
            });
            return avisos;
        }
        if (tipo === "clasificar") {
            var items = ronda.pool ? [].concat(ronda.pool.si || [], ronda.pool.no || []) : (ronda.items || []);
            var enMesa = ronda.pool ? (ronda.pool.nSi || 3) + (ronda.pool.nNo || 2) : items.length;
            if (enMesa < 3 || enMesa > 5) avisos.push("clasificar necesita de 3 a 5 objetos");
            items.forEach(function (id) { if (!materiales[id]) avisos.push("material sin definir: " + id); });
            var si = items.filter(function (id) { return esDelGrupo(materiales, id, ronda.objetivo); }).length;
            if (!si) avisos.push("ningún objeto es del grupo " + ronda.objetivo);
            if (ronda.pool && ((ronda.pool.si || []).length < (ronda.pool.nSi || 3) || (ronda.pool.no || []).length < (ronda.pool.nNo || 2))) avisos.push("la bolsa de objetos es muy pequeña");
            if (si === items.length) avisos.push("todos los objetos son del grupo: no hay nada que dejar en la mesa");
        } else if (tipo === "parejas") {
            if ((ronda.parejas || []).length !== 3) avisos.push("parejas necesita 3 materiales");
            (ronda.parejas || []).forEach(function (id) { if (!materiales[id]) avisos.push("material sin definir: " + id); });
        } else if (tipo === "ordenar") {
            var cats = {};
            (ronda.items || []).forEach(function (id) {
                var m = materiales[id];
                if (!m) avisos.push("material sin definir: " + id);
                else if (!m.suavidad) avisos.push("sin suavidad: " + id);
                else cats[m.suavidad] = (cats[m.suavidad] || 0) + 1;
            });
            if (cats.muySuave !== 1 || cats.blandito !== 1 || cats.duro !== 1) avisos.push("ordenar necesita uno muy suave, uno blandito y uno duro");
        } else if (tipo === "cruzar") {
            var p = ronda.pool || {};
            (p.si || []).concat(p.no || []).forEach(function (id) { if (!materiales[id]) avisos.push("material sin definir: " + id); });
            (p.si || []).forEach(function (id) { if (!esDelGrupo(materiales, id, ronda.objetivo)) avisos.push(id + " no es del grupo " + ronda.objetivo); });
            (p.no || []).forEach(function (id) { if (esDelGrupo(materiales, id, ronda.objetivo)) avisos.push(id + " no debería ser del grupo " + ronda.objetivo); });
            if ((p.no || []).length < 2) avisos.push("cruzar necesita al menos 2 piedras que no aguanten");
        } else if (tipo === "pescar") {
            [].concat(ronda.objetivo || []).concat(ronda.distractores || []).forEach(function (id) { if (!materiales[id]) avisos.push("material sin definir: " + id); });
        } else if (tipo === "almohada") {
            if (!materiales[ronda.objetivo]) avisos.push("objetivo sin definir");
            (ronda.distractores || []).forEach(function (id) { if (!materiales[id]) avisos.push("distractor sin definir: " + id); });
            if (!(num(ronda.total, 0) > 0)) avisos.push("total debe ser mayor que 0");
        } else if (tipo === "pulir") {
            if (!(ronda.manchas || []).length) avisos.push("pulir necesita manchas");
        } else if (tipo === "tobogan") {
            if (!materiales[ronda.piedra || "piedraLisa"]) avisos.push("piedra sin definir");
        } else {
            avisos.push("tipo desconocido: " + tipo);
        }
        return avisos;
    }

    var api = {
        LUGARES_X: LUGARES_X,
        barajar: barajar,
        prepararReto: prepararReto,
        prepararNivel: prepararNivel,
        elegirVariante: elegirVariante,
        clasificarGesto: clasificarGesto,
        elegir: elegir,
        dejar: dejar,
        compararPareja: compararPareja,
        colocar: colocar,
        pisar: pisar,
        esDelGrupo: esDelGrupo,
        validarReto: validarReto,
        validarRonda: validarRonda
    };

    global.ReglasTextura = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : global);
