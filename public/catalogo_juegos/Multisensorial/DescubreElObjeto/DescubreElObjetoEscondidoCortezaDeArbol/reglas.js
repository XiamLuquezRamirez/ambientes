/**
 * ReglasBosque — decisión de «¡Descubre el Objeto Escondido! (corteza de Árbol)», El Cofre del Bosque (Multisensorial,
 * 3-4 años, § 20 de docs/juegos/polimotor/estructura.md). Puro: no toca el DOM y se prueba en Node (docs/reglas.test.js).
 *
 * Cada objeto tiene `etiquetas` (config.objetos) y cada cofre del catálogo (config.catalogo) tiene un objeto escondido y 2
 * pistas (etiquetas; la primera es de textura y la segunda dice de dónde viene o para qué sirve). Cada reto trae 4 opciones:
 *   correcta  el objeto escondido: cumple las 2 pistas (es la única)
 *   casi      (solo ítems 3 y 4) misma textura, falla la pista 2; sale de la lista `casi` del catálogo
 *   otras     las demás: de otra textura (en los ítems 1 y 2 son tres; en los ítems 3 y 4, dos) y ninguna pista
 * El ítem 1 del nivel 1 es fijo (`fijo`): solo se barajan las posiciones. Los demás se sortean sin repetir objeto escondido
 * en toda la partida, sin repetir objetos dentro del nivel mientras haya libres, sin repetir el conjunto de opciones ni la
 * posición de la correcta del ítem anterior. Cada ítem tiene un `respaldo` fijo.
 *
 *   sortearReto(act, i, cfg, rng, ctx) → { escondido, objeto, pistas, opciones, correcta, casi, lejanas, pos, firma, fija, respaldo, avisos }
 *   validarReto(r, act, i, cfg) → avisos[]
 *   evaluar(r, id, cfg) → { resultado: "acierto" | "casi" | "suave" | "otra" | "ajeno", cumple: [bool x2], falla, n }
 *   textoPistas / textoPresentacion / textoAcierto / textoError → frases con la concordancia de cada objeto
 *   validarConfig(cfg) → avisos[]
 */
(function (global) {
    "use strict";

    var N_OPCIONES = 4;
    var N_PISTAS = 2;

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
    /** Lo suave y lo blandito se parecen: una pista «suave» no se mezcla con objetos blanditos ni al revés. */
    function familia(t) { return t === "suave" || t === "blandito" ? "blando" : t; }
    function esBlando(cfg, id) { return familia(texturaDe(cfg, id)) === "blando"; }

    /** Objetos con la textura de la pista 1 que fallan la pista 2 y están en la lista «casi» del catálogo. */
    function casiValidos(cfg, e) {
        return (e.casi || []).filter(function (id) {
            return ficha(cfg, id) && !esDemo(cfg, id) && id !== e.objeto && tiene(cfg, id, e.pistas[0]) && cuantas(cfg, id, e.pistas) === 1;
        });
    }
    /** Objetos de otra textura (de otra familia) que no cumplen ninguna pista. */
    function lejanosValidos(cfg, e, excluir) {
        var fam = familia(e.pistas[0]);
        return jugables(cfg).filter(function (id) {
            return (excluir || []).indexOf(id) === -1 && texturaDe(cfg, id) && familia(texturaDe(cfg, id)) !== fam && cuantas(cfg, id, e.pistas) === 0;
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
    /** Los ítems 3 y 4 de cada nivel llevan un «casi»; el ítem fijo y los ítems 1 y 2, no. */
    function llevaCasi(act, i) { return !rcDe(act, i).fijo && i >= 2; }

    // ------------------------------------------------------------------ sorteo

    /** Arma un reto con las opciones ya elegidas: deduce casi y lejanas por etiquetas. */
    function desdeOpciones(cfg, e, opciones, rng, fija) {
        var casi = null, lejanas = [];
        opciones.forEach(function (id) {
            if (id === e.objeto) return;
            if (!casi && tiene(cfg, id, e.pistas[0])) casi = id; else lejanas.push(id);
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

    /** `n` objetos de otra textura, sin usar si se puede y de texturas distintas entre sí si se puede. */
    function elegirLejanas(cfg, e, excluir, n, usados, rng) {
        var lv = lejanosValidos(cfg, e, excluir), res = [], texturas = [];
        for (var k = 0; k < n; k++) {
            var resto = lv.filter(function (id) { return res.indexOf(id) === -1; });
            var sinUsar = resto.filter(function (id) { return usados.indexOf(id) === -1; });
            var pool = sinUsar.length ? sinUsar : resto;
            var otra = pool.filter(function (id) { return texturas.indexOf(texturaDe(cfg, id)) === -1; });
            var id = elegir(otra.length ? otra : pool, rng);
            if (!id) return null;
            res.push(id); texturas.push(texturaDe(cfg, id));
        }
        return res;
    }

    function armar(act, i, cfg, rng, ctx) {
        var rc = rcDe(act, i), usados = ctx.objsUsados || [], esc = ctx.escondidos || [];
        if (rc.fijo) {
            var ef = entradaDe(cfg, rc.fijo.escondido);
            if (!ef) return null;
            return desdeOpciones(cfg, ef, rc.fijo.opciones, rng, true);
        }
        var conCasi = llevaCasi(act, i), nLej = conCasi ? 2 : 3;
        var cands = (cfg.catalogo || []).filter(function (e) {
            return !e.soloFijo && esc.indexOf(e.id) === -1 && (!conCasi || casiValidos(cfg, e).length > 0) && lejanosValidos(cfg, e, [e.objeto]).length >= nLej;
        });
        var libres = cands.filter(function (e) { return usados.indexOf(e.objeto) === -1; });
        var e = elegir(libres.length ? libres : cands, rng);
        if (!e) return null;
        var casi = conCasi ? preferir(casiValidos(cfg, e), usados, rng) : null;
        var lej = elegirLejanas(cfg, e, [e.objeto, casi], nLej, usados, rng);
        if (!lej || (conCasi && !casi)) return null;
        var ops = [e.objeto].concat(casi ? [casi] : [], lej);
        return posicionar(desdeOpciones(cfg, e, ops, rng, false), ctx, rng);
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
        if (cuantas(cfg, e.objeto, e.pistas) !== N_PISTAS) av.push(e.objeto + " no cumple las 2 pistas");
        var todas = ops.filter(function (id) { return cuantas(cfg, id, e.pistas) === N_PISTAS; });
        if (todas.length !== 1) av.push("debe haber una sola opción con las 2 pistas (hay " + todas.length + ")");
        // misma textura que la pista 1 (sin ser la correcta): solo el «casi» de los ítems 3 y 4
        var casis = ops.filter(function (id) { return id !== e.objeto && tiene(cfg, id, e.pistas[0]); });
        if (llevaCasi(act, i)) {
            if (casis.length !== 1) av.push("debe haber exactamente un «casi» (hay " + casis.length + ")");
            else {
                if (r.casi !== casis[0]) av.push("el casi declarado no coincide");
                if ((e.casi || []).indexOf(casis[0]) === -1) av.push(casis[0] + " no está en la lista de casi de " + e.id);
                if (cuantas(cfg, casis[0], e.pistas) !== 1) av.push(casis[0] + " debe cumplir solo la pista 1");
            }
        } else if (casis.length) av.push("este ítem no lleva «casi» (hay " + casis.join(",") + ")");
        var lej = ops.filter(function (id) { return id !== e.objeto && casis.indexOf(id) === -1; });
        if (lej.length !== N_OPCIONES - 1 - (llevaCasi(act, i) ? 1 : 0)) av.push("número de otras texturas " + lej.length);
        lej.forEach(function (id) {
            if (familia(texturaDe(cfg, id)) === familia(e.pistas[0])) av.push(id + " tiene una textura parecida a la de la pista 1");
            if (cuantas(cfg, id, e.pistas) > 0) av.push(id + " cumple una pista");
        });
        if (rc.fijo && rc.fijo.opciones.slice().sort().join(",") !== ops.slice().sort().join(",")) av.push("las opciones fijas son " + rc.fijo.opciones.join(","));
        return av;
    }

    /** Clasifica la opción elegida: acierto, casi (textura sí, pista 2 no), suave (blandita y la pista pide otra textura), otra. */
    function evaluar(r, id, cfg) {
        if (!r || !r.opciones || r.opciones.indexOf(id) === -1) return { resultado: "ajeno" };
        var cum = cumple(cfg, id, r.pistas), n = cum.filter(Boolean).length;
        var falla = r.pistas.filter(function (e, k) { return !cum[k]; });
        var res;
        if (id === r.correcta) res = "acierto";
        else if (cum[0]) res = "casi";
        else if (esBlando(cfg, id) && familia(r.pistas[0]) !== "blando") res = "suave";
        else res = "otra";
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
    function niega(cfg, e, f) { var et = (cfg.etiquetas || {})[e] || {}; return et.niega ? concordar(et.niega, f) : "no " + afirma(cfg, e, f); }
    /** Solo el adjetivo de una textura («áspera», «lisa»…), concordado con el objeto. */
    function adjetivo(cfg, e, f) { return concordar(((cfg.etiquetas || {})[e] || {}).adj, f); }

    /** «¡Abre bien las orejitas! Es áspera y proviene del tronco de un árbol. ¿Qué objeto es?» */
    function textoPistas(cfg, pistas, idObjeto) {
        var f = ficha(cfg, idObjeto), p = pistas.map(function (e) { return afirma(cfg, e, f); });
        return "¡Abre bien las orejitas! " + mayus(p[0]) + " y " + p[1] + ". ¿Qué objeto es?";
    }
    function textoPresentacion(act, i, r, cfg) {
        var rc = rcDe(act, i);
        if (rc.presentacion) return { voz: rc.presentacion.voz || "zeus", texto: rc.presentacion.texto };
        return { voz: "zeus", texto: textoPistas(cfg, r.pistas, r.objeto) };
    }
    function textoAcierto(act, i, r, cfg) {
        var rc = rcDe(act, i);
        if (rc.acierto && rc.acierto.texto) return rc.acierto.texto;
        return "¡Excelente! Descubriste " + conArticulo(ficha(cfg, r.objeto)) + ".";
    }
    function vozAcierto(act, i) { var rc = rcDe(act, i); return (rc.acierto && rc.acierto.voz) || (act.acierto || {}).voz || "zeus"; }

    /** «{La lija} es {áspera}, ¡pero {no viene del tronco de un árbol}! Escucha u observa nuevamente. ¡Inténtalo otra vez!» */
    function textoCasi(cfg, r, id) {
        var f = ficha(cfg, id);
        return mayus(conArticulo(f)) + " " + afirma(cfg, r.pistas[0], f) + ", ¡pero " + niega(cfg, r.pistas[1], f) + "! Escucha u observa nuevamente. ¡Inténtalo otra vez!";
    }
    /** «¡Eso es muy suavecito! La pista dice que es {áspera}. ¡Inténtalo otra vez!» */
    function textoSuave(cfg, r) {
        return "¡Eso es muy suavecito! La pista dice que es " + adjetivo(cfg, r.pistas[0], ficha(cfg, r.objeto)) + ". ¡Inténtalo otra vez!";
    }
    /** «{El vidrio} es {liso}, no {áspero}. Escucha u observa nuevamente. ¡Inténtalo otra vez!» */
    function textoOtra(cfg, r, id) {
        var f = ficha(cfg, id);
        return mayus(conArticulo(f)) + " " + concordar("{es|son}", f) + " " + adjetivo(cfg, texturaDe(cfg, id), f) + ", no " + adjetivo(cfg, r.pistas[0], f) + ". Escucha u observa nuevamente. ¡Inténtalo otra vez!";
    }
    /** Frase de error de la opción `id` → { voz, texto, tipo }. Las fijas del ítem (`errores`) mandan. */
    function textoError(act, i, id, cfg, r) {
        var rc = rcDe(act, i), ev = evaluar(r, id, cfg), voz = (act.error || {}).voz || "zoe";
        if (rc.errores && rc.errores[id]) return { voz: rc.errores[id].voz || voz, texto: rc.errores[id].texto, tipo: ev.resultado };
        if (ev.resultado === "casi") return { voz: voz, texto: textoCasi(cfg, r, id), tipo: "casi" };
        if (ev.resultado === "suave") return { voz: voz, texto: textoSuave(cfg, r), tipo: "suave" };
        return { voz: voz, texto: textoOtra(cfg, r, id), tipo: "otra" };
    }

    // ------------------------------------------------------------------ configuración

    function validarConfig(cfg) {
        var av = [], et = cfg.etiquetas || {}, obj = cfg.objetos || {};
        Object.keys(et).forEach(function (k) {
            if (!et[k].afirma || !et[k].tipo) av.push("etiqueta " + k + ": falta afirma o tipo");
            if (et[k].tipo === "textura" && !et[k].adj) av.push("etiqueta " + k + ": falta adj");
        });
        Object.keys(obj).forEach(function (id) {
            var f = obj[id];
            if (!f.corto || !f.genero || !f.numero) av.push(id + ": falta corto, genero o numero");
            (f.etiquetas || []).forEach(function (e) { if (!et[e]) av.push(id + ": etiqueta desconocida " + e); });
            if (!texturaDe(cfg, id)) av.push(id + ": sin etiqueta de textura");
        });
        (cfg.catalogo || []).forEach(function (e) {
            if (!ficha(cfg, e.objeto)) { av.push(e.id + ": objeto sin ficha"); return; }
            if (esDemo(cfg, e.objeto)) av.push(e.id + ": el objeto es de la demo");
            if (!e.pistas || e.pistas.length !== N_PISTAS) { av.push(e.id + ": deben ser 2 pistas"); return; }
            e.pistas.forEach(function (p) { if (!et[p]) av.push(e.id + ": pista desconocida " + p); });
            if (et[e.pistas[0]] && et[e.pistas[0]].tipo !== "textura") av.push(e.id + ": la pista 1 debe ser de textura");
            if (cuantas(cfg, e.objeto, e.pistas) !== N_PISTAS) av.push(e.id + ": el objeto no cumple sus 2 pistas");
            (e.casi || []).forEach(function (id) {
                if (!ficha(cfg, id)) av.push(e.id + ": casi sin ficha " + id);
                else if (esDemo(cfg, id)) av.push(e.id + ": casi de la demo " + id);
                else if (!tiene(cfg, id, e.pistas[0]) || cuantas(cfg, id, e.pistas) !== 1) av.push(e.id + ": " + id + " no cumple solo la pista 1");
            });
            if (!e.soloFijo && !(e.casi || []).length) av.push(e.id + ": sin «casi»");
            if (!e.soloFijo && lejanosValidos(cfg, e, [e.objeto]).length < 6) av.push(e.id + ": pocas de otra textura");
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
        textoError: textoError, textoCasi: textoCasi, textoSuave: textoSuave, textoOtra: textoOtra, concordar: concordar, conArticulo: conArticulo,
        etiquetasDe: etiquetasDe, cuantas: cuantas, casiValidos: casiValidos, lejanosValidos: lejanosValidos, jugables: jugables,
        entradaDe: entradaDe, texturaDe: texturaDe, familia: familia, conjunto: conjunto, barajar: barajar, nOpciones: nOpciones, esDemo: esDemo, llevaCasi: llevaCasi
    };
    global.ReglasBosque = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
