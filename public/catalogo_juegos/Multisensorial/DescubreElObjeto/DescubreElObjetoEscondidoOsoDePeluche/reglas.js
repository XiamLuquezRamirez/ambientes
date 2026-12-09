/**
 * ReglasCaja — decisión de «¡Descubre el Objeto Escondido! (oso de peluche)», La Caja Misteriosa de Texturas
 * (Multisensorial, 3-4 años, § 19 de docs/juegos/polimotor/estructura.md). Puro: no toca el DOM y se prueba en Node
 * (docs/reglas.test.js).
 *
 * Cada objeto tiene `etiquetas` (config.objetos) y cada caja del catálogo (config.catalogo) tiene un objeto escondido y 3
 * pistas (etiquetas; la primera es de textura). Cada reto trae 4 opciones:
 *   correcta  el objeto escondido: cumple las 3 pistas
 *   casi      cumple exactamente 2 (se toma de la lista `casi` del catálogo y se verifica por etiquetas)
 *   lejanas   2 que no tienen la etiqueta de textura de la pista 1 y cumplen como mucho 1 pista
 * El ítem 1 del nivel 1 es fijo (`fijo`): solo se barajan las posiciones. Los demás se sortean sin repetir objeto escondido
 * en toda la partida, sin repetir objetos dentro del nivel mientras haya libres, sin repetir el conjunto de opciones ni la
 * posición de la correcta del ítem anterior. Cada ítem tiene un `respaldo` fijo.
 *
 *   sortearReto(act, i, cfg, rng, ctx) → { escondido, objeto, pistas, opciones, correcta, casi, lejanas, pos, firma, fija, respaldo, avisos }
 *   validarReto(r, act, i, cfg) → avisos[]
 *   evaluar(r, id, cfg) → { resultado: "acierto" | "casi" | "lejano" | "ajeno", cumple: [bool x3], falla, n }
 *   textoPistas / textoPresentacion / textoAcierto / textoError → frases con la concordancia de cada objeto
 *   validarConfig(cfg) → avisos[]
 */
(function (global) {
    "use strict";

    var N_OPCIONES = 4;

    // ------------------------------------------------------------------ etiquetas

    function ficha(cfg, id) { return (cfg.objetos || {})[id] || null; }
    function etiquetasDe(cfg, id) { var f = ficha(cfg, id); return (f && f.etiquetas) || []; }
    function tiene(cfg, id, e) { return etiquetasDe(cfg, id).indexOf(e) !== -1; }
    function esDemo(cfg, id) { var f = ficha(cfg, id); return !!(f && f.demo); }
    function cuantas(cfg, id, pistas) { return pistas.filter(function (e) { return tiene(cfg, id, e); }).length; }
    function cumple(cfg, id, pistas) { return pistas.map(function (e) { return tiene(cfg, id, e); }); }
    function jugables(cfg) { return Object.keys(cfg.objetos || {}).filter(function (id) { return !esDemo(cfg, id); }); }
    function entradaDe(cfg, id) { return (cfg.catalogo || []).filter(function (e) { return e.id === id; })[0] || null; }
    function texturaDe(cfg, id) {
        var l = etiquetasDe(cfg, id).filter(function (e) { return ((cfg.etiquetas || {})[e] || {}).tipo === "textura"; });
        return l[0] || "";
    }
    /** Objetos que cumplen exactamente 2 de las 3 pistas y están en la lista «casi» del catálogo. */
    function casiValidos(cfg, e) {
        return (e.casi || []).filter(function (id) { return ficha(cfg, id) && !esDemo(cfg, id) && id !== e.objeto && cuantas(cfg, id, e.pistas) === 2; });
    }
    /** Objetos sin la textura de la pista 1 que cumplen como mucho 1 pista. */
    function lejanosValidos(cfg, e, excluir) {
        return jugables(cfg).filter(function (id) {
            return (excluir || []).indexOf(id) === -1 && !tiene(cfg, id, e.pistas[0]) && cuantas(cfg, id, e.pistas) <= 1;
        });
    }

    // ------------------------------------------------------------------ azar

    function elegir(l, rng) { return l && l.length ? l[Math.floor(rng() * l.length) % l.length] : null; }
    function barajar(l, rng) {
        var a = l.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    function preferir(lista, evitar, rng) {
        var libres = lista.filter(function (id) { return evitar.indexOf(id) === -1; });
        return elegir(libres.length ? libres : lista, rng);
    }
    function rcDe(act, i) { return ((act && act.retos) || [])[i] || {}; }
    function conjunto(r) { return r.opciones.slice().sort().join(","); }
    function firmaDe(r) { return r.escondido + ">" + conjunto(r); }
    function nOpciones() { return N_OPCIONES; }

    // ------------------------------------------------------------------ sorteo

    /** Arma un reto con las opciones ya elegidas: deduce casi y lejanas por etiquetas. */
    function desdeOpciones(cfg, e, opciones, rng, fija) {
        var casi = null, lejanas = [];
        opciones.forEach(function (id) {
            if (id === e.objeto) return;
            if (cuantas(cfg, id, e.pistas) === 2 && !casi) casi = id; else lejanas.push(id);
        });
        var ops = barajar(opciones, rng);
        return { escondido: e.id, objeto: e.objeto, pistas: e.pistas.slice(), opciones: ops, correcta: e.objeto, casi: casi, lejanas: lejanas, pos: ops.indexOf(e.objeto), fija: !!fija };
    }

    function posicionar(r, ctx, rng) {
        var base = r.opciones.slice(), mejor = null;
        for (var k = 0; k < 30; k++) {
            var b = barajar(base, rng), pos = b.indexOf(r.correcta), veces = (ctx.posCuentas || {})[pos] || 0;
            mejor = b;
            if (pos !== ctx.posAnterior && veces < 2) break;
        }
        r.opciones = mejor;
        r.pos = mejor.indexOf(r.correcta);
        return r;
    }

    function armar(act, i, cfg, rng, ctx) {
        var rc = rcDe(act, i), usados = ctx.objsUsados || [], esc = ctx.escondidos || [];
        if (rc.fijo) {
            var ef = entradaDe(cfg, rc.fijo.escondido);
            if (!ef) return null;
            return desdeOpciones(cfg, ef, rc.fijo.opciones, rng, true);
        }
        var cands = (cfg.catalogo || []).filter(function (e) {
            return !e.soloFijo && esc.indexOf(e.id) === -1 && casiValidos(cfg, e).length > 0 && lejanosValidos(cfg, e, [e.objeto]).length >= 2;
        });
        var libres = cands.filter(function (e) { return usados.indexOf(e.objeto) === -1; });
        var e = elegir(libres.length ? libres : cands, rng);
        if (!e) return null;
        var casi = preferir(casiValidos(cfg, e), usados, rng);
        var lv = lejanosValidos(cfg, e, [e.objeto, casi]);
        var l1 = preferir(lv, usados, rng);
        var resto = lv.filter(function (id) { return id !== l1; });
        var fam = texturaDe(cfg, l1);
        var sinUsar = resto.filter(function (id) { return usados.indexOf(id) === -1; });
        var pool = sinUsar.length ? sinUsar : resto;
        var otra = pool.filter(function (id) { return texturaDe(cfg, id) !== fam; });
        var l2 = elegir(otra.length ? otra : pool, rng);
        if (!casi || !l1 || !l2) return null;
        return posicionar(desdeOpciones(cfg, e, [e.objeto, casi, l1, l2], rng, false), ctx, rng);
    }

    function respaldoDe(act, i, cfg, rng, avisos) {
        var rs = rcDe(act, i).respaldo || {}, e = entradaDe(cfg, rs.escondido);
        if (!e) return { escondido: rs.escondido, opciones: [], respaldo: true, avisos: avisos.concat(["respaldo sin entrada de catálogo"]), pistas: [], pos: -1, firma: "" };
        var r = desdeOpciones(cfg, e, rs.opciones || [], rng, !!rcDe(act, i).fijo);
        r.respaldo = true;
        r.avisos = avisos;
        r.firma = firmaDe(r);
        return r;
    }

    function sortearReto(act, i, cfg, rng, ctx) {
        rng = rng || Math.random;
        ctx = ctx || {};
        var avisos = [];
        for (var k = 0; k < 40; k++) {
            var r = armar(act, i, cfg, rng, ctx);
            if (!r) { avisos = ["sin candidatos"]; continue; }
            avisos = validarReto(r, act, i, cfg);
            if (avisos.length) continue;
            if (!r.fija && ctx.conjuntoAnterior && conjunto(r) === ctx.conjuntoAnterior && k < 35) continue;
            r.firma = firmaDe(r);
            r.respaldo = false;
            r.avisos = [];
            return r;
        }
        return respaldoDe(act, i, cfg, rng, avisos);
    }

    function validarReto(r, act, i, cfg) {
        var av = [], rc = rcDe(act, i);
        var e = r && entradaDe(cfg, r.escondido);
        if (!e) { av.push("sin entrada de catálogo " + (r && r.escondido)); return av; }
        if (rc.fijo && r.escondido !== rc.fijo.escondido) av.push("el objeto escondido debe ser " + rc.fijo.escondido);
        if (!rc.fijo && e.soloFijo) av.push(e.id + " solo sale como ítem fijo");
        var ops = r.opciones || [];
        if (ops.length !== N_OPCIONES) av.push("número de opciones " + ops.length + " ≠ " + N_OPCIONES);
        ops.forEach(function (id, k, l) {
            if (!ficha(cfg, id)) av.push("sin ficha: " + id);
            else if (esDemo(cfg, id)) av.push("objeto de la demo: " + id);
            if (l.indexOf(id) !== k) av.push("repetido: " + id);
        });
        if (ops.indexOf(e.objeto) === -1) av.push("falta el objeto escondido " + e.objeto);
        if (r.correcta !== e.objeto) av.push("la correcta debe ser " + e.objeto);
        if (cuantas(cfg, e.objeto, e.pistas) !== 3) av.push(e.objeto + " no cumple las 3 pistas");
        var tres = ops.filter(function (id) { return cuantas(cfg, id, e.pistas) === 3; });
        if (tres.length !== 1) av.push("debe haber una sola opción con las 3 pistas (hay " + tres.length + ")");
        var dos = ops.filter(function (id) { return id !== e.objeto && cuantas(cfg, id, e.pistas) === 2; });
        if (dos.length !== 1) av.push("debe haber exactamente un «casi» (hay " + dos.length + ")");
        else {
            if (r.casi !== dos[0]) av.push("el casi declarado no coincide");
            if ((e.casi || []).indexOf(dos[0]) === -1) av.push(dos[0] + " no está en la lista de casi de " + e.id);
        }
        var lej = ops.filter(function (id) { return id !== e.objeto && id !== dos[0]; });
        if (lej.length !== 2) av.push("debe haber 2 lejanas (hay " + lej.length + ")");
        lej.forEach(function (id) {
            if (tiene(cfg, id, e.pistas[0])) av.push(id + " tiene la textura de la pista 1");
            if (cuantas(cfg, id, e.pistas) > 1) av.push(id + " cumple más de 1 pista");
        });
        if (rc.fijo && rc.fijo.opciones.slice().sort().join(",") !== ops.slice().sort().join(",")) av.push("las opciones fijas son " + rc.fijo.opciones.join(","));
        return av;
    }

    /** Clasifica la opción elegida. */
    function evaluar(r, id, cfg) {
        if (!r || !r.opciones || r.opciones.indexOf(id) === -1) return { resultado: "ajeno" };
        var cum = cumple(cfg, id, r.pistas), n = cum.filter(Boolean).length;
        var falla = r.pistas.filter(function (e, k) { return !cum[k]; });
        var res = id === r.correcta ? "acierto" : n === 2 ? "casi" : "lejano";
        return { resultado: res, cumple: cum, falla: falla, n: n, pistas: r.pistas.slice() };
    }

    // ------------------------------------------------------------------ frases

    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    /** {singular|plural} según el número del objeto y [femenino|masculino] según su género. */
    function concordar(t, f) {
        var pl = !!(f && f.numero === "p"), fem = !!(f && f.genero === "f");
        return String(t || "")
            .replace(/\{([^{}|]*)\|([^{}]*)\}/g, function (_, s, p) { return pl ? p : s; })
            .replace(/\[([^\[\]|]*)\|([^\[\]]*)\]/g, function (_, a, o) { return fem ? a : o; });
    }
    function articulo(f) { var fem = f && f.genero === "f"; return f && f.numero === "p" ? (fem ? "las" : "los") : (fem ? "la" : "el"); }
    function conArticulo(f) { return articulo(f) + " " + ((f && (f.corto || f.nombre)) || "").toLowerCase(); }
    function afirma(cfg, e, f) { return concordar(((cfg.etiquetas || {})[e] || {}).afirma, f); }
    function niega(cfg, e, f) { return "no " + afirma(cfg, e, f); }
    var NEUTRO = { genero: "m", numero: "s" };

    /** «¡Escucha con atención! Es suave, tiene pelusitas y es un juguete. ¿Qué objeto es?» */
    function textoPistas(cfg, pistas, idObjeto) {
        var f = ficha(cfg, idObjeto), p = pistas.map(function (e) { return afirma(cfg, e, f); });
        return "¡Escucha con atención! " + mayus(p[0]) + ", " + p[1] + " y " + p[2] + ". ¿Qué objeto es?";
    }
    function textoPresentacion(act, i, r, cfg) {
        var rc = rcDe(act, i);
        if (rc.presentacion) return { voz: rc.presentacion.voz || "zoe", texto: rc.presentacion.texto };
        return { voz: "zoe", texto: textoPistas(cfg, r.pistas, r.objeto) };
    }
    function textoAcierto(act, i, r, cfg) {
        var rc = rcDe(act, i);
        if (rc.acierto && rc.acierto.texto) return rc.acierto.texto;
        return "¡Excelente! Descubriste " + conArticulo(ficha(cfg, r.objeto)) + ".";
    }
    function vozAcierto(act, i) { var rc = rcDe(act, i); return (rc.acierto && rc.acierto.voz) || (act.acierto || {}).voz || "zoe"; }

    /** «{El objeto} {cumple a} y {cumple b}, ¡pero {no cumple c}! Escucha u observa nuevamente. ¡Inténtalo otra vez!» */
    function textoCasi(cfg, r, id) {
        var f = ficha(cfg, id), ev = evaluar(r, id, cfg);
        var si = r.pistas.filter(function (e, k) { return ev.cumple[k]; }).map(function (e) { return afirma(cfg, e, f); });
        var no = niega(cfg, ev.falla[0], f);
        return mayus(conArticulo(f)) + " " + si[0] + " y " + si[1] + ", ¡pero " + no + "! Escucha u observa nuevamente. ¡Inténtalo otra vez!";
    }
    /** «Ese objeto {no es textura}... Observa nuevamente. ¡Inténtalo otra vez!» */
    function textoLejano(cfg, r) {
        return "Ese objeto " + niega(cfg, r.pistas[0], NEUTRO) + "... Observa nuevamente. ¡Inténtalo otra vez!";
    }
    /** Frase de error de la opción `id` → { voz, texto, tipo }. Las fijas del ítem (`errores`) mandan. */
    function textoError(act, i, id, cfg, r) {
        var rc = rcDe(act, i), ev = evaluar(r, id, cfg), voz = (act.error || {}).voz || "zeus";
        if (rc.errores && rc.errores[id]) return { voz: rc.errores[id].voz || voz, texto: rc.errores[id].texto, tipo: ev.resultado };
        if (ev.resultado === "casi") return { voz: voz, texto: textoCasi(cfg, r, id), tipo: "casi" };
        return { voz: voz, texto: textoLejano(cfg, r), tipo: "lejano" };
    }

    // ------------------------------------------------------------------ configuración

    function validarConfig(cfg) {
        var av = [], et = cfg.etiquetas || {}, obj = cfg.objetos || {};
        Object.keys(et).forEach(function (k) { if (!et[k].afirma || !et[k].tipo) av.push("etiqueta " + k + ": falta afirma o tipo"); });
        Object.keys(obj).forEach(function (id) {
            var f = obj[id];
            if (!f.corto || !f.genero || !f.numero) av.push(id + ": falta corto, genero o numero");
            (f.etiquetas || []).forEach(function (e) { if (!et[e]) av.push(id + ": etiqueta desconocida " + e); });
        });
        (cfg.catalogo || []).forEach(function (e) {
            if (!ficha(cfg, e.objeto)) { av.push(e.id + ": objeto sin ficha"); return; }
            if (esDemo(cfg, e.objeto)) av.push(e.id + ": el objeto es de la demo");
            if (!e.pistas || e.pistas.length !== 3) { av.push(e.id + ": deben ser 3 pistas"); return; }
            e.pistas.forEach(function (p) { if (!et[p]) av.push(e.id + ": pista desconocida " + p); });
            if (et[e.pistas[0]] && et[e.pistas[0]].tipo !== "textura") av.push(e.id + ": la pista 1 debe ser de textura");
            if (cuantas(cfg, e.objeto, e.pistas) !== 3) av.push(e.id + ": el objeto no cumple sus 3 pistas");
            (e.casi || []).forEach(function (id) {
                if (!ficha(cfg, id)) av.push(e.id + ": casi sin ficha " + id);
                else if (esDemo(cfg, id)) av.push(e.id + ": casi de la demo " + id);
                else if (cuantas(cfg, id, e.pistas) !== 2) av.push(e.id + ": " + id + " no cumple exactamente 2 pistas");
            });
            if (!e.soloFijo && lejanosValidos(cfg, e, [e.objeto]).length < 4) av.push(e.id + ": pocas lejanas");
        });
        var d = cfg.demo || {};
        [d.escondido].concat(d.opciones || []).forEach(function (id) {
            if (!ficha(cfg, id)) av.push("demo: sin ficha " + id); else if (!esDemo(cfg, id)) av.push("demo: " + id + " sale en la partida");
        });
        var acts = cfg.actividades || [];
        if (acts.length !== 4) av.push("hay " + acts.length + " niveles (deben ser 4)");
        var vistos = {};
        acts.forEach(function (a) {
            if ((a.retos || []).length !== 4) av.push(a.id + ": debe tener 4 retos");
            (a.retos || []).forEach(function (rc, i) {
                var rs = rc.respaldo, t = a.id + " reto " + (i + 1);
                if (!rs) { av.push(t + ": sin respaldo"); return; }
                if (vistos[rs.escondido]) av.push(t + ": el respaldo repite el objeto escondido " + rs.escondido);
                vistos[rs.escondido] = true;
                var e = entradaDe(cfg, rs.escondido);
                if (!e) { av.push(t + " (respaldo): sin entrada " + rs.escondido); return; }
                var r = desdeOpciones(cfg, e, rs.opciones || [], Math.random, !!rc.fijo);
                validarReto(r, a, i, cfg).forEach(function (m) { av.push(t + " (respaldo): " + m); });
            });
        });
        return av;
    }

    var api = {
        sortearReto: sortearReto, validarReto: validarReto, evaluar: evaluar, validarConfig: validarConfig,
        textoPistas: textoPistas, textoPresentacion: textoPresentacion, textoAcierto: textoAcierto, vozAcierto: vozAcierto,
        textoError: textoError, textoCasi: textoCasi, textoLejano: textoLejano, concordar: concordar, conArticulo: conArticulo,
        etiquetasDe: etiquetasDe, cuantas: cuantas, casiValidos: casiValidos, lejanosValidos: lejanosValidos, jugables: jugables,
        entradaDe: entradaDe, texturaDe: texturaDe, conjunto: conjunto, barajar: barajar, nOpciones: nOpciones, esDemo: esDemo
    };
    global.ReglasCaja = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
