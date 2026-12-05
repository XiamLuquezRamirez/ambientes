/**
 * ReglasPareja — decisión de «Identificación de la Textura Porosa y Flexible (esponja)» (Relaciona iguales, 5-6 años, § 18 de
 * docs/juegos/polimotor/estructura.md). Puro: no toca el DOM, se prueba en Node (docs/reglas.test.js).
 *
 * Dos cosas son pareja si y solo si sus fichas tienen el mismo `grupo`. Los modelos son siempre `poroso`. Cada reto se
 * sortea al comenzar según `reto.modelo`:
 *   "esponja"        modelo fijo (reto 1 de cada nivel); con `pareja` y `fijas`, el reto original completo
 *   "grupo:poroso"   modelo de ese grupo (retos 2 a 4), nunca la protagonista ni las fichas `noModelo`
 * Siempre 5 opciones: la pareja (otra `poroso`, de otro tipo si se puede) y 4 distractores de 4 grupos distintos.
 * Entran primero hasta dos `gemelos` visuales del modelo; luego se completa con grupos que no estén. Las posiciones se
 * barajan y la correcta no repite la del reto anterior.
 *
 *   sortearReto(act, i, fichas, grupos, rng, ctx) → { modelo, pareja, opciones, grupo, pos, firma, respaldo, avisos }
 *   validarReto(reto, act, i, fichas, grupos) → avisos[]
 *   evaluar(reto, id, fichas) → { resultado: "acierto" | "error" | "ajeno", gemelo, grupoOpcion }
 *   textoAcierto / textoError / textoPresentacion → frases con la concordancia de cada ficha
 *   validarConfig(cfg) → avisos[]
 */
(function (global) {
    "use strict";

    var N_OPCIONES = 5;

    function grupoDe(fichas, id) { var f = fichas && fichas[id]; return f ? f.grupo : null; }
    function elegir(l, rng) { return l && l.length ? l[Math.floor(rng() * l.length) % l.length] : null; }
    function barajar(l, rng) {
        var a = l.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    function jugables(fichas) { return Object.keys(fichas).filter(function (id) { return fichas[id] && fichas[id].grupo && fichas[id].grupo !== "demo"; }); }
    function delGrupo(fichas, g) { return jugables(fichas).filter(function (id) { return fichas[id].grupo === g; }); }
    function preferir(lista, evitar, rng) {
        var libres = lista.filter(function (id) { return evitar.indexOf(id) === -1; });
        return elegir(libres.length ? libres : lista, rng);
    }
    function rcDe(act, i) { return (act.retos || [])[i] || {}; }
    function nOpciones() { return N_OPCIONES; }
    function firmaDe(r) { return r.modelo + ">" + r.opciones.slice().sort().join(","); }
    function conjunto(r) { return r.opciones.slice().sort().join(","); }
    function gemelosDe(fichas, modelo) { return ((fichas[modelo] || {}).gemelos || []).filter(function (id) { return fichas[id] && fichas[id].grupo !== "demo"; }); }
    function esGemelo(fichas, modelo, id) { return gemelosDe(fichas, modelo).indexOf(id) !== -1; }
    function grupoModelo(rc, fichas) {
        var m = String(rc.modelo || "grupo:poroso");
        return m.indexOf("grupo:") === 0 ? m.slice(6) : grupoDe(fichas, m);
    }

    // ------------------------------------------------------------------ sorteo

    function armar(act, i, fichas, grupos, rng, ctx) {
        var rc = rcDe(act, i), usados = ctx.objsUsados || [];
        var g = grupoModelo(rc, fichas), m = String(rc.modelo || ""), modelo;
        if (m && m.indexOf("grupo:") !== 0) modelo = m;
        else {
            var cand = delGrupo(fichas, g).filter(function (id) { return !fichas[id].protagonista && !fichas[id].noModelo; });
            var sinUsar = cand.filter(function (id) { return usados.indexOf(id) === -1; });
            modelo = preferir(sinUsar.length ? sinUsar : cand, usados.concat(ctx.modelosPartida || []), rng);
        }
        var fm = fichas[modelo] || {};
        var pareja;
        if (rc.pareja) pareja = rc.pareja;
        else {
            var pc = delGrupo(fichas, g).filter(function (id) { return id !== modelo && usados.indexOf(id) === -1; });
            if (!pc.length) pc = delGrupo(fichas, g).filter(function (id) { return id !== modelo; });
            var otroTipo = pc.filter(function (id) { return fichas[id].tipo !== fm.tipo; });
            pareja = elegir(otroTipo.length ? otroTipo : pc, rng);
        }
        var dis;
        if (rc.fijas && rc.fijas.length) dis = rc.fijas.slice();
        else {
            dis = [];
            var gruposUsados = {}, tomados = [modelo, pareja];
            // hasta dos gemelos visuales (de grupos distintos), los no usados en el nivel primero
            var gems = barajar(gemelosDe(fichas, modelo), rng).sort(function (a, b) { return (usados.indexOf(a) !== -1) - (usados.indexOf(b) !== -1); });
            gems.forEach(function (id) {
                var gg = grupoDe(fichas, id);
                if (dis.length >= 2 || gruposUsados[gg] || gg === g) return;
                dis.push(id); gruposUsados[gg] = true; tomados.push(id);
            });
            var resto = barajar(Object.keys(grupos).filter(function (k) { return k !== g && !gruposUsados[k]; }), rng);
            resto.forEach(function (gg) {
                if (dis.length >= N_OPCIONES - 1) return;
                var pool = delGrupo(fichas, gg).filter(function (x) { return tomados.indexOf(x) === -1; });
                var id = preferir(pool, usados, rng);
                if (!id) return;
                dis.push(id); tomados.push(id); gruposUsados[gg] = true;
            });
        }
        var ops = [pareja].concat(dis), mejor = null;
        for (var k = 0; k < 24; k++) {
            var b = barajar(ops, rng), pos = b.indexOf(pareja), veces = (ctx.posCuentas || {})[pos] || 0;
            mejor = b;
            if (pos !== ctx.posAnterior && veces < 2) break;
        }
        return { modelo: modelo, pareja: pareja, opciones: mejor, grupo: g, pos: mejor.indexOf(pareja) };
    }

    function sortearReto(act, i, fichas, grupos, rng, ctx) {
        rng = rng || Math.random;
        ctx = ctx || {};
        var r = null, avisos = [], fijo = !!rcDe(act, i).fijas;
        for (var k = 0; k < 30; k++) {
            r = armar(act, i, fichas, grupos, rng, ctx);
            avisos = validarReto(r, act, i, fichas, grupos);
            if (avisos.length) continue;
            r.firma = firmaDe(r);
            if (!fijo && ctx.conjuntoAnterior && conjunto(r) === ctx.conjuntoAnterior && k < 25) continue;
            if (!fijo && ctx.firmaAnterior && r.firma === ctx.firmaAnterior && k < 5) continue;
            r.respaldo = false;
            r.avisos = [];
            return r;
        }
        var rs = rcDe(act, i).respaldo || {};
        var res = { modelo: rs.modelo, opciones: barajar(rs.opciones || [], rng), grupo: grupoDe(fichas, rs.modelo), respaldo: true, avisos: avisos };
        res.pareja = res.opciones.filter(function (id) { return grupoDe(fichas, id) === res.grupo; })[0];
        res.pos = res.opciones.indexOf(res.pareja);
        res.firma = res.modelo ? firmaDe(res) : "";
        return res;
    }

    function validarReto(r, act, i, fichas, grupos) {
        var av = [];
        if (!r || !r.modelo || !fichas[r.modelo]) { av.push("sin modelo"); return av; }
        var rc = rcDe(act, i), g = grupoDe(fichas, r.modelo), fm = fichas[r.modelo], m = String(rc.modelo || "grupo:poroso");
        if (m.indexOf("grupo:") === 0) {
            if (g !== m.slice(6)) av.push("el modelo debe ser del grupo " + m.slice(6));
            if (fm.protagonista) av.push("la protagonista solo es modelo fijo");
            if (fm.noModelo) av.push(r.modelo + " no puede ser modelo");
        } else if (r.modelo !== m) av.push("el modelo debe ser " + m);
        if (!r.opciones || r.opciones.length !== N_OPCIONES) av.push("número de opciones " + (r.opciones || []).length + " ≠ " + N_OPCIONES);
        (r.opciones || []).forEach(function (id, k, l) {
            if (!fichas[id]) av.push("sin ficha: " + id);
            else if (fichas[id].grupo === "demo") av.push("objeto de la demo: " + id);
            if (l.indexOf(id) !== k) av.push("repetido: " + id);
        });
        if ((r.opciones || []).indexOf(r.modelo) !== -1) av.push("el modelo está entre las opciones");
        var iguales = (r.opciones || []).filter(function (id) { return grupoDe(fichas, id) === g; });
        if (iguales.length !== 1) av.push("debe haber una sola opción del grupo " + g + " (hay " + iguales.length + ")");
        if (r.pareja && iguales[0] !== r.pareja) av.push("la pareja no es la opción del grupo");
        if (rc.pareja && r.pareja !== rc.pareja) av.push("la pareja debe ser " + rc.pareja);
        var dd = (r.opciones || []).filter(function (id) { return id !== r.pareja; });
        if (rc.fijas) {
            if (rc.fijas.slice().sort().join(",") !== dd.slice().sort().join(",")) av.push("los distractores fijos son " + rc.fijas.join(","));
            return av;
        }
        var gd = dd.map(function (id) { return grupoDe(fichas, id); });
        gd.forEach(function (x, k) { if (gd.indexOf(x) !== k) av.push("dos distractores del grupo " + x); });
        if (gemelosDe(fichas, r.modelo).length && !dd.some(function (id) { return esGemelo(fichas, r.modelo, id); })) av.push("falta un gemelo visual de " + r.modelo);
        return av;
    }

    function evaluar(r, id, fichas) {
        if (!r || !r.opciones || r.opciones.indexOf(id) === -1) return { resultado: "ajeno" };
        return { resultado: id === r.pareja ? "acierto" : "error", gemelo: esGemelo(fichas, r.modelo, id), grupoOpcion: grupoDe(fichas, id) };
    }

    // ------------------------------------------------------------------ frases

    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    function minus(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
    function concordar(t, f, fm) {
        return String(t || "")
            .replace(/\{m:(\w*)\|(\w*)\}/g, function (_, a, o) { return fm && fm.genero === "f" ? a : o; })
            .replace(/\{(\w*)\|(\w*)\}/g, function (_, a, o) { return f && f.genero === "f" ? a : o; });
    }
    function articulo(f) { return f && f.genero === "f" ? "la" : "el"; }
    function demostrativo(f) { return f && f.genero === "f" ? "esa" : "ese"; }
    function rellenar(t, f, extra, fm) {
        fm = fm || f;
        var c = minus((f && (f.corto || f.nombre)) || "");
        var el = articulo(fm) + " " + minus((fm && (fm.corto || fm.nombre)) || "");
        var s = concordar(t, f, fm)
            .replace(/\{el modelo\}/g, el).replace(/\{El modelo\}/g, mayus(el))
            .replace(/\{al modelo\}/g, el.replace(/^el /, "al ").replace(/^la /, "a la "))
            .replace(/\{del modelo\}/g, el.replace(/^el /, "del ").replace(/^la /, "de la "))
            .replace(/\{demostrativo\}/g, demostrativo(f)).replace(/\{Demostrativo\}/g, mayus(demostrativo(f)))
            .replace(/\{corto\}/g, c).replace(/\{nombre\}/g, minus((f && f.nombre) || ""));
        Object.keys(extra || {}).forEach(function (k) { s = s.split("{" + k + "}").join(extra[k]); });
        return s;
    }

    function textoAcierto(act, fm, fp, i) {
        var rc = rcDe(act, i || 0), t = (rc.acierto && rc.acierto.texto) || (act.acierto || {}).texto || "";
        var la = articulo(fp) + " " + minus((fp && fp.corto) || "");
        return rellenar(t, fm, { Modelo: (fm && fm.corto) || "", pareja: minus((fp && fp.corto) || ""), Pareja: (fp && fp.corto) || "", "la pareja": la, "La pareja": mayus(la) });
    }
    function vozAcierto(act, i) { var rc = rcDe(act, i); return (rc.acierto && rc.acierto.voz) || (act.acierto || {}).voz || "zoe"; }

    /**
     * Frase de error → { voz, texto, gemelo }. El reto original (`errorFijo`) dice siempre su frase («¡Inténtalo otra
     * vez!» de Zoe). Si no, la pista del grupo del objeto elegido (o la del gemelo visual) y luego la frase del nivel.
     */
    function textoError(act, i, id, fichas, grupos, frases, modelo) {
        var rc = rcDe(act, i), f = fichas[id] || {}, fm = fichas[modelo] || {};
        var base = act.error || {}, quien = base.voz || "zeus", gem = esGemelo(fichas, modelo, id);
        if (rc.errorFijo) return { voz: rc.errorFijo.voz || quien, texto: rc.errorFijo.texto, gemelo: gem };
        if (rc.errores && rc.errores[id]) { var e = rc.errores[id]; return typeof e === "string" ? { voz: quien, texto: e } : { voz: e.voz || quien, texto: e.texto }; }
        var cola = rellenar(base.texto || "", fm, null, fm);
        if (gem && frases && frases.gemelo) return { voz: quien, texto: rellenar(frases.gemelo, f, null, fm) + " " + cola, gemelo: true };
        var fr = (frases || {})[f.grupo] || {};
        return { voz: quien, texto: (fr.extra ? rellenar(fr.extra, f, null, fm) + " " : "") + cola };
    }
    function textoPresentacion(act, i, modelo, fichas) {
        var f = fichas[modelo] || {}, rc = rcDe(act, i);
        if (rc.presentacion) return { voz: rc.presentacion.voz, texto: rellenar(rc.presentacion.texto, f) };
        if (i === 0 && act.presentacion) return { voz: act.presentacion.voz, texto: rellenar(act.presentacion.texto, f) };
        var c = act.presentacionCorta || act.presentacion || {};
        return { voz: c.voz, texto: rellenar(c.texto || "", f) };
    }

    // ------------------------------------------------------------------ configuración

    function validarConfig(cfg) {
        var av = [], fichas = cfg.objetos || {}, grupos = cfg.grupos || {};
        Object.keys(grupos).forEach(function (g) {
            var n = delGrupo(fichas, g).length;
            if (n < 3) av.push("el grupo " + g + " tiene " + n + " objetos (mínimo 3)");
        });
        if (Object.keys(grupos).length < N_OPCIONES) av.push("hacen falta al menos " + N_OPCIONES + " grupos");
        Object.keys(fichas).forEach(function (id) {
            var f = fichas[id];
            if (!f.grupo || (f.grupo !== "demo" && !grupos[f.grupo])) av.push(id + ": grupo desconocido");
            if (f.grupo === "demo" && f.grupoVis && !grupos[f.grupoVis]) av.push(id + ": grupoVis desconocido");
            (f.gemelos || []).forEach(function (x) { if (!fichas[x] || grupoDe(fichas, x) === f.grupo || grupoDe(fichas, x) === "demo") av.push(id + ": gemelo no válido " + x); });
            if (!f.corto || !f.genero) av.push(id + ": falta corto o genero");
        });
        var d = cfg.demo || {};
        [d.modelo].concat(d.opciones || []).forEach(function (id) { if (!fichas[id]) av.push("demo: sin ficha " + id); else if (grupoDe(fichas, id) !== "demo") av.push("demo: " + id + " sale en la partida"); });
        var acts = cfg.actividades || [];
        if (acts.length !== 4) av.push("hay " + acts.length + " niveles (deben ser 4)");
        acts.forEach(function (a) {
            if ((a.retos || []).length !== 4) av.push(a.id + ": debe tener 4 retos");
            (a.retos || []).forEach(function (rc, i) {
                var rs = rc.respaldo;
                if (!rs) { av.push(a.id + " reto " + (i + 1) + ": sin respaldo"); return; }
                var r = { modelo: rs.modelo, opciones: rs.opciones || [] };
                r.pareja = r.opciones.filter(function (id) { return grupoDe(fichas, id) === grupoDe(fichas, rs.modelo); })[0];
                validarReto(r, a, i, fichas, grupos).forEach(function (m) { av.push(a.id + " reto " + (i + 1) + " (respaldo): " + m); });
            });
        });
        return av;
    }

    var api = {
        grupoDe: grupoDe, barajar: barajar, sortearReto: sortearReto, validarReto: validarReto, evaluar: evaluar, esGemelo: esGemelo,
        textoAcierto: textoAcierto, vozAcierto: vozAcierto, textoError: textoError,
        textoPresentacion: textoPresentacion, rellenar: rellenar, validarConfig: validarConfig, nOpciones: nOpciones, conjunto: conjunto
    };
    global.ReglasPareja = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
