/**
 * ReglasPareja — decisión de «¡Buscando la Pareja Pulida del Vidrio!» (Relaciona iguales, § 13 de
 * docs/juegos/polimotor/estructura.md). Puro: no toca el DOM, se prueba en Node (docs/reglas.test.js).
 *
 * Dos cosas son pareja si y solo si sus fichas tienen el mismo `grupo` (pulido, blando, aspero). Los 16 modelos son
 * pulidos (no hay reto de contraste). Cada reto se sortea al comenzar según `reto.modelo`:
 *   "bloqueVidrio"         modelo fijo (reto 1 de cada actividad, con su pareja fija: la piedra lisa)
 *   "grupo:pulido"         modelo de ese grupo (retos 2 y 3), nunca la protagonista
 *   "grupo:pulido+gemelo"  modelo de ese grupo que tenga gemelo visual (reto 4)
 * Distractores: con 3 opciones, uno de cada grupo «lejano» (blando y áspero); con 4 opciones, uno de cada grupo distinto
 * del modelo más un tercero: el `gemelo` visual del modelo cuando existe, o uno del grupo menos visto en la actividad.
 * Nunca más de dos del mismo grupo. Con `fijas` el reto trae sus distractores (el original: peluche, algodón y lija).
 * Nunca dos correctas. Las posiciones se barajan; la correcta no repite la del reto anterior ni cae en
 * `evitarPosicion` la primera vez.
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
    function rcDe(act, i) { return (act.retos || [])[i] || {}; }
    function nOpciones(act, i) { return Number(rcDe(act, i).opciones) || (i < 2 ? 3 : 4); }
    function firmaDe(r) { return r.modelo + ">" + r.opciones.slice().sort().join(","); }
    function conjunto(r) { return r.opciones.slice().sort().join(","); }
    function conGemelo(m) { return /\+gemelo$/.test(m); }
    function esGemelo(fichas, id) { return Object.keys(fichas).some(function (k) { return fichas[k].gemelo === id; }); }

    /** Grupo que el reto pide para el modelo. */
    function grupoPedido(act, i, fichas) {
        var m = String(rcDe(act, i).modelo || "grupo:pulido");
        if (m.indexOf("grupo:") === 0) return m.slice(6).replace(/\+gemelo$/, "");
        return grupoDe(fichas, m);
    }

    // ------------------------------------------------------------------ sorteo

    function armar(act, i, fichas, grupos, rng, ctx) {
        var rc = rcDe(act, i), n = nOpciones(act, i);
        var usados = ctx.objsUsados || [];
        var g = grupoPedido(act, i, fichas), modelo;
        var m = String(rc.modelo || "");
        if (m && m.indexOf("grupo:") !== 0) modelo = m;
        else {
            var cand = delGrupo(fichas, g).filter(function (id) { return !fichas[id].protagonista && (!conGemelo(m) || fichas[id].gemelo); });
            // con 4 opciones el gemelo entra seguro: se prefiere un modelo cuyo gemelo no haya salido en la actividad
            var gemLibre = n > 3 ? cand.filter(function (id) { var gm = fichas[id].gemelo; return usados.indexOf(id) === -1 && (!gm || usados.indexOf(gm) === -1); }) : [];
            // primero lo que no salió ni en la actividad ni como modelo en la partida; si no queda, lo que no salió en la actividad
            var base = gemLibre.length ? gemLibre : cand, sinUsar = base.filter(function (id) { return usados.indexOf(id) === -1; });
            modelo = preferir(sinUsar.length ? sinUsar : base, usados.concat(ctx.modelosPartida || []), rng);
        }
        var fm = fichas[modelo] || {};
        // pareja: la fija del reto o otra del grupo, de preferencia de otro tipo (algodón → pluma mejor que algodón → oveja)
        var pareja;
        if (rc.pareja && rc.pareja !== modelo && grupoDe(fichas, rc.pareja) === g) pareja = rc.pareja;
        else {
            var pc = delGrupo(fichas, g).filter(function (id) { return id !== modelo && usados.indexOf(id) === -1; });
            var otroTipo = pc.filter(function (id) { return fichas[id].tipo !== fm.tipo; });
            pareja = elegir(otroTipo.length ? otroTipo : pc, rng) || preferir(delGrupo(fichas, g).filter(function (id) { return id !== modelo; }), usados, rng);
        }
        // distractores
        var dis = [];
        if (rc.fijas && rc.fijas.length) dis = rc.fijas.slice();
        else {
            var gs = n <= 3 ? ((grupos[g] || {}).lejanos || []).slice(0, n - 1) : Object.keys(grupos).filter(function (k) { return k !== g; });
            var gem = fm.gemelo;
            var tomados = [modelo, pareja];
            // con 4 opciones y solo dos grupos distintos del modelo, el tercer distractor es el gemelo (va primero) o uno
            // del grupo que menos ha salido en la actividad
            if (n > 3 && gs.length < n - 1) {
                if (gem && fichas[gem]) { dis.push(gem); tomados.push(gem); }
                else {
                    var cuenta = function (gg) { return usados.filter(function (x) { return grupoDe(fichas, x) === gg; }).length; };
                    var menos = gs.slice().sort(function (a, b) { return cuenta(a) - cuenta(b) || rng() - 0.5; })[0];
                    gs = gs.concat([menos]);
                }
            }
            dis = dis.concat(gs.map(function (gg) {
                if (n > 3 && gem && grupoDe(fichas, gem) === gg && tomados.indexOf(gem) === -1) { tomados.push(gem); return gem; }
                // los gemelos se reservan para los modelos que los necesitan (los retos de 4 opciones)
                var pool = delGrupo(fichas, gg).filter(function (x) { return tomados.indexOf(x) === -1; });
                var sinGem = pool.filter(function (x) { return !esGemelo(fichas, x) && usados.indexOf(x) === -1; });
                var id = sinGem.length ? elegir(sinGem, rng) : preferir(pool, usados, rng);
                tomados.push(id);
                return id;
            }));
        }
        // posiciones: la correcta no repite la del reto anterior ni cae tres veces en el mismo lugar
        var ops = [pareja].concat(dis), mejor = null;
        for (var k = 0; k < 24; k++) {
            var b = barajar(ops, rng), pos = b.indexOf(pareja);
            var veces = (ctx.posCuentas || {})[pos] || 0;
            mejor = b;
            var vetada = ctx.primeraVez && rc.evitarPosicion != null && pos === Number(rc.evitarPosicion);
            if (pos !== ctx.posAnterior && veces < 2 && !vetada) break;
        }
        return { modelo: modelo, pareja: pareja, opciones: mejor, grupo: g, pos: mejor.indexOf(pareja) };
    }

    function sortearReto(act, i, fichas, grupos, rng, ctx) {
        rng = rng || Math.random;
        ctx = ctx || {};
        var r = null, avisos = [], fijo = !!(rcDe(act, i).fijas);
        for (var k = 0; k < 30; k++) {
            r = armar(act, i, fichas, grupos, rng, ctx);
            avisos = validarReto(r, act, i, fichas, grupos, ctx);
            if (avisos.length) continue;
            r.firma = firmaDe(r);
            // el mismo conjunto que el reto anterior, o la misma combinación que la última partida: se vuelve a sortear
            if (!fijo && ctx.conjuntoAnterior && conjunto(r) === ctx.conjuntoAnterior && k < 25) continue;
            if (!fijo && ctx.firmaAnterior && r.firma === ctx.firmaAnterior && k < 5) continue;
            r.respaldo = false;
            r.avisos = [];
            return r;
        }
        var rs = rcDe(act, i).respaldo || {};
        var res = { modelo: rs.modelo, opciones: (rs.opciones || []).slice(), grupo: grupoDe(fichas, rs.modelo), respaldo: true, avisos: avisos };
        res.pareja = res.opciones.filter(function (id) { return id !== rs.modelo && grupoDe(fichas, id) === res.grupo; })[0];
        res.pos = res.opciones.indexOf(res.pareja);
        res.firma = res.modelo ? firmaDe(res) : "";
        return res;
    }

    function validarReto(r, act, i, fichas, grupos) {
        var av = [];
        if (!r || !r.modelo || !fichas[r.modelo]) { av.push("sin modelo"); return av; }
        var n = nOpciones(act, i), g = grupoDe(fichas, r.modelo), rc = rcDe(act, i), fm = fichas[r.modelo];
        if (g === "demo") av.push("modelo de la demo");
        var m = String(rc.modelo || "");
        if (m.indexOf("grupo:") === 0) {
            var gp = m.slice(6).replace(/\+gemelo$/, "");
            if (g !== gp) av.push("el modelo debe ser del grupo " + gp);
            if (fm.protagonista) av.push("la protagonista solo es modelo fijo");
            if (conGemelo(m) && !fm.gemelo) av.push("el modelo del reto " + (i + 1) + " debe tener gemelo");
        } else if (m && r.modelo !== m) av.push("el modelo debe ser " + m);
        if (!r.opciones || r.opciones.length !== n) av.push("número de opciones " + (r.opciones || []).length + " ≠ " + n);
        (r.opciones || []).forEach(function (id, k, l) {
            if (!fichas[id]) av.push("sin ficha: " + id);
            else if (fichas[id].grupo === "demo") av.push("objeto de la demo: " + id);
            if (l.indexOf(id) !== k) av.push("repetido: " + id);
        });
        if ((r.opciones || []).indexOf(r.modelo) !== -1) av.push("el modelo está entre las opciones");
        var iguales = (r.opciones || []).filter(function (id) { return grupoDe(fichas, id) === g; });
        if (iguales.length !== 1) av.push("debe haber una sola opción del grupo " + g + " (hay " + iguales.length + ")");
        if (r.pareja && iguales[0] !== r.pareja) av.push("la pareja no es la opción del grupo");
        if (rc.fijas) {
            var fj = rc.fijas.slice().sort().join(","), dd = (r.opciones || []).filter(function (id) { return id !== r.pareja; }).sort().join(",");
            if (fj !== dd) av.push("los distractores fijos son " + fj);
            return av;
        }
        var gd = (r.opciones || []).filter(function (id) { return grupoDe(fichas, id) !== g; }).map(function (id) { return grupoDe(fichas, id); });
        if (n <= 3) {
            gd.forEach(function (x, k) { if (gd.indexOf(x) !== k) av.push("dos distractores del grupo " + x); });
            var lej = (grupos[g] || {}).lejanos || [];
            gd.forEach(function (x) { if (lej.indexOf(x) === -1) av.push("en este reto los distractores son lejanos (" + x + ")"); });
        }
        if (n > 3) {
            var gem = fm.gemelo;
            if (gem && fichas[gem] && (r.opciones || []).indexOf(gem) === -1) av.push("falta el gemelo " + gem);
            // a lo sumo dos del mismo grupo, y al menos uno de cada grupo distinto del modelo
            gd.forEach(function (x, k) { if (gd.indexOf(x) === k && gd.filter(function (y) { return y === x; }).length > 2) av.push("más de dos distractores del grupo " + x); });
            Object.keys(grupos).forEach(function (x) { if (x !== g && gd.indexOf(x) === -1) av.push("falta un distractor del grupo " + x); });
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
    /** {a|o} concuerda con `f` (lo que se nombra); {m:a|o} con el modelo. */
    function concordar(t, f, fm) {
        return String(t || "")
            .replace(/\{m:(\w*)\|(\w*)\}/g, function (_, a, o) { return fm && fm.genero === "f" ? a : o; })
            .replace(/\{(\w*)\|(\w*)\}/g, function (_, a, o) { return f && f.genero === "f" ? a : o; });
    }
    function articulo(f) { return f && f.genero === "f" ? "la" : "el"; }
    function demostrativo(f) { return f && f.genero === "f" ? "esa" : "ese"; }
    /** `f` es la ficha que concuerda ({demostrativo}, {corto}, {a|o}); `fm` la del modelo ({el modelo}, {m:a|o}). */
    function rellenar(t, f, extra, fm) {
        fm = fm || f;
        var c = minus((f && (f.corto || f.nombre)) || "");
        var el = articulo(fm) + " " + minus((fm && (fm.corto || fm.nombre)) || "");
        var s = concordar(t, f, fm)
            .replace(/\{el modelo\}/g, el).replace(/\{El modelo\}/g, mayus(el))
            .replace(/\{al modelo\}/g, el.replace(/^el /, "al ").replace(/^la /, "a la "))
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

    /** Frases del grupo del objeto elegido; los parecidos tienen la suya (`ficha.matiz`): la gelatina transparente
     *  («brilla, pero tiembla y se hunde») y las piedras de canto («es dura, pero tiene granitos»). */
    function frasesDe(frases, f) {
        var fr = (frases || {})[f.grupo] || {};
        if (f.matiz && fr[f.matiz]) return { extra: fr[f.matiz], completa: fr[f.matiz] };
        return fr;
    }

    /**
     * Frase de error que nombra lo que el niño eligió → { voz, texto }. En el Espejo se arma entera con la plantilla
     * del grupo elegido; en las demás actividades se añade una frase corta a la del pedido.
     */
    function textoError(act, i, id, fichas, grupos, frases, modelo) {
        var rc = rcDe(act, i), f = fichas[id] || {}, fm = fichas[modelo] || {};
        var base = act.error || {}, quien = base.voz || "zoe";
        if (rc.errores && rc.errores[id]) { var e = rc.errores[id]; return typeof e === "string" ? { voz: quien, texto: e } : { voz: e.voz || quien, texto: e.texto }; }
        var fr = frasesDe(frases, f);
        if (base.plantilla) return { voz: quien, texto: rellenar(fr[base.plantilla] || fr.completa || "¡Inténtalo otra vez!", f, null, fm) };
        var t = base.texto || "";
        return { voz: quien, texto: rellenar(t, fm, null, fm) + (fr.extra ? " " + rellenar(fr.extra, f, null, fm) : "") };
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
            if (n < 6) av.push("el grupo " + g + " tiene " + n + " objetos (mínimo 6)");
            (grupos[g].vecinos || []).concat(grupos[g].lejanos || []).forEach(function (x) { if (!grupos[x]) av.push(g + ": grupo inexistente " + x); });
        });
        Object.keys(fichas).forEach(function (id) {
            var f = fichas[id];
            if (!f.grupo || (f.grupo !== "demo" && !grupos[f.grupo])) av.push(id + ": grupo desconocido");
            if (f.grupo === "demo" && f.grupoVis && !grupos[f.grupoVis]) av.push(id + ": grupoVis desconocido");
            if (f.pareja && grupoDe(fichas, f.pareja) !== f.grupo) av.push(id + ": su pareja no es del mismo grupo");
            if (f.gemelo && (!fichas[f.gemelo] || grupoDe(fichas, f.gemelo) === f.grupo || grupoDe(fichas, f.gemelo) === "demo")) av.push(id + ": gemelo no válido");
            if (!f.corto || !f.genero) av.push(id + ": falta corto o genero");
        });
        var d = cfg.demo || {};
        [d.modelo].concat(d.opciones || []).forEach(function (id) { if (!fichas[id]) av.push("demo: sin ficha " + id); });
        (d.opciones || []).forEach(function (id) { if (grupoDe(fichas, id) !== "demo") av.push("demo: " + id + " sale en la partida"); });
        var acts = cfg.actividades || [];
        if (acts.length !== 4) av.push("hay " + acts.length + " actividades (deben ser 4)");
        acts.forEach(function (a) {
            if ((a.retos || []).length !== 4) av.push(a.id + ": debe tener 4 retos");
            (a.retos || []).forEach(function (rc, i) {
                var n = nOpciones(a, i), espera = i === 0 && rc.fijas ? rc.fijas.length + 1 : (i < 2 ? 3 : 4);
                if (n !== espera) av.push(a.id + " reto " + (i + 1) + ": " + n + " opciones");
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
        grupoDe: grupoDe, barajar: barajar, sortearReto: sortearReto, validarReto: validarReto, evaluar: evaluar,
        textoAcierto: textoAcierto, vozAcierto: vozAcierto, textoError: textoError,
        textoPresentacion: textoPresentacion, rellenar: rellenar, validarConfig: validarConfig, nOpciones: nOpciones, conjunto: conjunto
    };
    global.ReglasPareja = api;
    if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
