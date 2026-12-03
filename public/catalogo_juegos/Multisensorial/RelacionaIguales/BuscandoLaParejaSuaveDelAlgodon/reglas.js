/**
 * ReglasPareja — decisión de «¡Buscando la Pareja Suave del Algodón!» (Relaciona iguales). Puro: no toca el DOM, se
 * prueba en Node (docs/reglas.test.js).
 *
 * Dos cosas son pareja si y solo si sus fichas tienen el mismo `grupo` de textura (mullido, esponjoso, sedoso, liso,
 * rugoso, áspero). Cada reto se sortea al comenzar: un modelo, su pareja y 2 o 3 distractores de grupos distintos entre
 * sí y del modelo (retos 1 y 2: grupos lejanos; retos 3 y 4: un vecino y el resto lejanos). Las posiciones se barajan y
 * la correcta no repite la posición del reto anterior. Si algo no valida, el reto usa su `respaldo` fijo.
 *
 *   sortearReto(act, i, fichas, grupos, rng, ctx) → { modelo, pareja, opciones, grupo, pos, firma, respaldo, avisos }
 *   validarReto(reto, act, i, fichas, grupos) → avisos[]
 *   evaluar(reto, id, fichas) → { resultado: "acierto" | "error" | "ajeno", grupoModelo, grupoOpcion }
 *   textoAcierto / textoError / textoPresentacion → frases con la concordancia de cada ficha
 *   validarConfig(cfg) → avisos[]
 */
(function (global) {
    "use strict";

    function grupoDe(fichas, id) { var f = fichas && fichas[id]; return f ? f.grupo : null; }
    function elegir(l, rng) { return l && l.length ? l[Math.floor(rng() * l.length) % l.length] : null; }
    function barajar(l, rng) {
        var a = l.slice();
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }
    function jugables(fichas) { return Object.keys(fichas).filter(function (id) { return fichas[id] && fichas[id].grupo && fichas[id].grupo !== "demo"; }); }
    function delGrupo(fichas, g) { return jugables(fichas).filter(function (id) { return fichas[id].grupo === g; }); }
    /** Prefiere los que no están en `evitar`; si no queda ninguno, cualquiera de la lista. */
    function preferir(lista, evitar, rng) {
        var libres = lista.filter(function (id) { return evitar.indexOf(id) === -1; });
        return elegir(libres.length ? libres : lista, rng);
    }
    function nOpciones(act, i) { var r = (act.retos || [])[i] || {}; return Number(r.opciones) || (i < 2 ? 3 : 4); }
    function conVecino(act, i) { var r = (act.retos || [])[i] || {}; return r.distractores ? r.distractores.indexOf("vecino") !== -1 : i >= 2; }
    function firmaDe(r) { return r.modelo + ">" + r.opciones.slice().sort().join(","); }

    // ------------------------------------------------------------------ sorteo

    function armar(act, i, fichas, grupos, rng, ctx) {
        var rc = (act.retos || [])[i] || {}, n = nOpciones(act, i);
        var usados = ctx.objsUsados || [];
        // modelo: fijo en el reto, o de un grupo no usado en la actividad (los preferidos primero)
        var modelo = rc.modelo, g;
        if (modelo) g = grupoDe(fichas, modelo);
        else {
            var modelos = (act.modelos && act.modelos.length ? act.modelos : jugables(fichas)).filter(function (id) { return fichas[id] && fichas[id].grupo !== "demo"; });
            var libres = Object.keys(grupos).filter(function (k) {
                return (ctx.gruposUsados || []).indexOf(k) === -1 && modelos.some(function (id) { return fichas[id].grupo === k; });
            });
            if (!libres.length) libres = Object.keys(grupos).filter(function (k) { return modelos.some(function (id) { return fichas[id].grupo === k; }); });
            var pref = (act.gruposPreferidos || []).filter(function (k) { return libres.indexOf(k) !== -1; });
            g = elegir(pref.length ? pref : libres, rng);
            modelo = preferir(modelos.filter(function (id) { return fichas[id].grupo === g; }), usados.concat(ctx.modelosPartida || []), rng);
        }
        // pareja: el propio modelo (huellas), la fija del reto, la preferida de la ficha o otra del grupo
        var pareja;
        if (act.parejaEsModelo) pareja = modelo;
        else {
            var fija = rc.pareja || (fichas[modelo] || {}).pareja;
            if (fija && fija !== modelo && grupoDe(fichas, fija) === g) pareja = fija;
            else pareja = preferir(delGrupo(fichas, g).filter(function (id) { return id !== modelo; }), usados, rng);
        }
        // distractores
        var dis = [];
        if (rc.distractoresFijos) {
            var df = rc.distractoresFijos;
            if (ctx.primeraVez && rc.primeraVez && rc.primeraVez.length) dis = rc.primeraVez.slice();
            else dis = Object.keys(df).map(function (k) { return elegir(df[k], rng); });
        } else {
            var gi = grupos[g] || {}, gs = [];
            if (conVecino(act, i)) gs.push(elegir(gi.vecinos || [], rng));
            gs = gs.concat(barajar(gi.lejanos || [], rng)).filter(function (x, k, l) { return x && l.indexOf(x) === k; }).slice(0, n - 1);
            var tomados = [modelo, pareja];
            dis = gs.map(function (gg) {
                var id = preferir(delGrupo(fichas, gg).filter(function (x) { return tomados.indexOf(x) === -1; }), usados, rng);
                tomados.push(id);
                return id;
            });
        }
        // posiciones: la correcta no repite la del reto anterior ni cae tres veces en el mismo lugar
        var ops = [pareja].concat(dis), mejor = null;
        for (var k = 0; k < 12; k++) {
            var b = barajar(ops, rng), pos = b.indexOf(pareja);
            var veces = (ctx.posCuentas || {})[pos] || 0;
            mejor = b;
            if (pos !== ctx.posAnterior && veces < 2) break;
        }
        return { modelo: modelo, pareja: pareja, opciones: mejor, grupo: g, pos: mejor.indexOf(pareja) };
    }

    function sortearReto(act, i, fichas, grupos, rng, ctx) {
        rng = rng || Math.random;
        ctx = ctx || {};
        var r = null, avisos = [];
        for (var k = 0; k < 20; k++) {
            r = armar(act, i, fichas, grupos, rng, ctx);
            avisos = validarReto(r, act, i, fichas, grupos);
            if (avisos.length) continue;
            r.firma = firmaDe(r);
            // la misma combinación que la vez anterior: se vuelve a sortear (el reto fijo del algodón puede repetirse)
            if (ctx.firmaAnterior && r.firma === ctx.firmaAnterior && k < 5 && !((act.retos || [])[i] || {}).modelo) continue;
            r.respaldo = false;
            r.avisos = [];
            return r;
        }
        var rs = ((act.retos || [])[i] || {}).respaldo || {};
        var res = { modelo: rs.modelo, opciones: (rs.opciones || []).slice(), grupo: grupoDe(fichas, rs.modelo), respaldo: true, avisos: avisos };
        res.pareja = act.parejaEsModelo ? rs.modelo : res.opciones.filter(function (id) { return id !== rs.modelo && grupoDe(fichas, id) === res.grupo; })[0];
        res.pos = res.opciones.indexOf(res.pareja);
        res.firma = res.modelo ? firmaDe(res) : "";
        return res;
    }

    function validarReto(r, act, i, fichas, grupos) {
        var av = [];
        if (!r || !r.modelo || !fichas[r.modelo]) { av.push("sin modelo"); return av; }
        var n = nOpciones(act, i), g = grupoDe(fichas, r.modelo);
        if (!r.opciones || r.opciones.length !== n) av.push("número de opciones " + (r.opciones || []).length + " ≠ " + n);
        (r.opciones || []).forEach(function (id, k, l) {
            if (!fichas[id]) av.push("sin ficha: " + id);
            if (l.indexOf(id) !== k) av.push("repetido: " + id);
        });
        var iguales = (r.opciones || []).filter(function (id) { return grupoDe(fichas, id) === g; });
        if (iguales.length !== 1) av.push("debe haber una sola opción del grupo " + g + " (hay " + iguales.length + ")");
        if (!act.parejaEsModelo && (r.opciones || []).indexOf(r.modelo) !== -1) av.push("el modelo está entre las opciones");
        if (act.parejaEsModelo && (r.opciones || []).indexOf(r.modelo) === -1) av.push("falta la huella del modelo");
        var gd = (r.opciones || []).filter(function (id) { return grupoDe(fichas, id) !== g; }).map(function (id) { return grupoDe(fichas, id); });
        gd.forEach(function (x, k) { if (gd.indexOf(x) !== k) av.push("dos distractores del grupo " + x); });
        var gi = grupos[g] || {}, lej = gi.lejanos || [], vec = gi.vecinos || [];
        var nVec = gd.filter(function (x) { return vec.indexOf(x) !== -1; }).length;
        gd.forEach(function (x) { if (x === "demo" || (lej.indexOf(x) === -1 && vec.indexOf(x) === -1)) av.push("grupo no permitido: " + x); });
        var rc = (act.retos || [])[i] || {};
        if (!rc.distractoresFijos) {
            if (conVecino(act, i) && nVec !== 1) av.push("debe haber un distractor vecino");
            if (!conVecino(act, i) && nVec !== 0) av.push("en este reto los distractores son lejanos");
        }
        return av;
    }

    function evaluar(r, id, fichas) {
        if (!r || !r.opciones || r.opciones.indexOf(id) === -1) return { resultado: "ajeno" };
        var gm = grupoDe(fichas, r.modelo), go = grupoDe(fichas, id);
        return { resultado: id === r.pareja ? "acierto" : "error", grupoModelo: gm, grupoOpcion: go };
    }

    // ------------------------------------------------------------------ frases

    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    function minus(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
    function concordar(t, f) { var fem = f && f.genero === "f"; return String(t || "").replace(/\{(\w*)\|(\w*)\}/g, function (_, a, o) { return fem ? a : o; }); }
    function articulo(f) { return f && f.genero === "f" ? "la" : "el"; }
    function demostrativo(f) { return f && f.genero === "f" ? "esa" : "ese"; }
    function rellenar(t, f, extra) {
        var c = minus((f && (f.corto || f.nombre)) || "");
        var el = articulo(f) + " " + c;
        var s = concordar(t, f)
            .replace(/\{el modelo\}/g, el).replace(/\{El modelo\}/g, mayus(el))
            .replace(/\{demostrativo\}/g, demostrativo(f)).replace(/\{Demostrativo\}/g, mayus(demostrativo(f)))
            .replace(/\{corto\}/g, c).replace(/\{nombre\}/g, minus((f && f.nombre) || ""));
        Object.keys(extra || {}).forEach(function (k) { s = s.split("{" + k + "}").join(extra[k]); });
        return s;
    }

    function textoAcierto(act, fm, fp) {
        var t = (act.acierto || {}).texto || "";
        return rellenar(t, fm, { Modelo: (fm && fm.corto) || "", Pareja: (fp && fp.corto) || "" });
    }
    /** Frase de error que nombra lo que el niño eligió. En el Espejo se arma entera; en las demás se añade al final. */
    function textoError(act, i, id, fichas, grupos) {
        var rc = (act.retos || [])[i] || {}, f = fichas[id] || {};
        if (rc.errores && rc.errores[id]) return rc.errores[id];
        var rasgo = concordar(((grupos || {})[f.grupo] || {}).rasgoError || "es diferente", f);
        var base = (act.error || {}).texto || "";
        if (act.mecanica === "portal") return rellenar(base, f, { rasgo: rasgo });
        return base + " " + rellenar("{Demostrativo} {corto} " + rasgo + ".", f);
    }
    function textoPresentacion(act, i, modelo, fichas) {
        var f = fichas[modelo] || {}, rc = (act.retos || [])[i] || {};
        if (rc.presentacion) return { voz: rc.presentacion.voz, texto: rellenar(rc.presentacion.texto, f) };
        if (act.presentacionGrupo && act.presentacionGrupo[f.grupo]) { var p = act.presentacionGrupo[f.grupo]; return { voz: p.voz, texto: rellenar(p.texto, f) }; }
        if (i === 0 && act.presentacion) return { voz: act.presentacion.voz, texto: rellenar(act.presentacion.texto, f) };
        var c = act.presentacionCorta || act.presentacion || {};
        return { voz: c.voz, texto: rellenar(c.texto || "", f) };
    }

    // ------------------------------------------------------------------ configuración

    function validarConfig(cfg) {
        var av = [], fichas = cfg.objetos || {}, grupos = cfg.grupos || {};
        Object.keys(grupos).forEach(function (g) {
            var n = delGrupo(fichas, g).length;
            if (n < 4) av.push("el grupo " + g + " tiene " + n + " objetos (mínimo 4)");
            (grupos[g].vecinos || []).concat(grupos[g].lejanos || []).forEach(function (x) { if (!grupos[x]) av.push(g + ": grupo inexistente " + x); });
            (grupos[g].vecinos || []).forEach(function (x) { if (grupos[x] && (grupos[x].vecinos || []).indexOf(g) === -1) av.push("vecindad no simétrica " + g + "–" + x); });
            if ((grupos[g].vecinos || []).length + (grupos[g].lejanos || []).length !== Object.keys(grupos).length - 1) av.push(g + ": vecinos + lejanos no cubren los demás grupos");
        });
        Object.keys(fichas).forEach(function (id) {
            var f = fichas[id];
            if (!f.grupo || (f.grupo !== "demo" && !grupos[f.grupo])) av.push(id + ": grupo desconocido");
            if (f.pareja && grupoDe(fichas, f.pareja) !== f.grupo) av.push(id + ": su pareja no es del mismo grupo");
            if (!f.corto || !f.genero) av.push(id + ": falta corto o genero");
        });
        var acts = cfg.actividades || [];
        if (acts.length !== 4) av.push("hay " + acts.length + " actividades (deben ser 4)");
        acts.forEach(function (a) {
            if ((a.retos || []).length !== 4) av.push(a.id + ": debe tener 4 retos");
            (a.retos || []).forEach(function (rc, i) {
                var n = nOpciones(a, i);
                if (n !== (i < 2 ? 3 : 4)) av.push(a.id + " reto " + (i + 1) + ": " + n + " opciones");
                var rs = rc.respaldo;
                if (!rs) { av.push(a.id + " reto " + (i + 1) + ": sin respaldo"); return; }
                var r = { modelo: rs.modelo, opciones: rs.opciones || [] };
                r.pareja = a.parejaEsModelo ? rs.modelo : r.opciones.filter(function (id) { return grupoDe(fichas, id) === grupoDe(fichas, rs.modelo); })[0];
                validarReto(r, a, i, fichas, grupos).forEach(function (m) { av.push(a.id + " reto " + (i + 1) + " (respaldo): " + m); });
            });
        });
        return av;
    }

    var api = {
        grupoDe: grupoDe, barajar: barajar, sortearReto: sortearReto, validarReto: validarReto, evaluar: evaluar,
        textoAcierto: textoAcierto, textoError: textoError, textoPresentacion: textoPresentacion, rellenar: rellenar,
        validarConfig: validarConfig, nOpciones: nOpciones
    };
    global.ReglasPareja = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
