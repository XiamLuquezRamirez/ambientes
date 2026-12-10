/**
 * ReglasCaminito — sorteo y decisión de «El Caminito de las Estrellas 3D» (Multisensorial, Memoria visual, 3-4 años).
 * Ficha: docs/juegos/multisensorial/fichas/26-el-caminito-de-las-estrellas-3d.md (§ 6).
 *
 * Pura: no toca el DOM ni three.js. Se carga en el navegador (window.ReglasCaminito) y en Node (module.exports), donde
 * docs/reglas.test.js sortea miles de partidas.
 *
 * Cada ítem es { nivel, indice, cantidad, opciones: [ids], lugares: [lugar de cada opción], secuencia: [paso1, paso2],
 * nombrar, parecido }. La secuencia tiene SIEMPRE dos pasos distintos y los dos están entre las opciones. Los lugares
 * son índices de reto.lugares (x, z, alto) y los elige el sorteo, igual que los objetos.
 *
 * Reglas del sorteo (estructura.md § 8):
 *   - dentro de un nivel no se repite el par ordenado, ni el primer objeto ni el lugar del paso 1 en ítems seguidos;
 *   - los objetos de la secuencia no se repiten mientras queden libres en el catálogo del nivel (en el ítem 4 manda
 *     el distractor parecido: si los libres no lo permiten, se repite uno);
 *   - como mucho 2 de los 4 ítems dejan los dos pasos en orden de lectura (izquierda → derecha);
 *   - ítems 1 y 2 de los niveles 1 y 2: la voz nombra los pasos; ítem 4: un distractor parecido al paso 1;
 *   - los objetos de práctica de la demo no salen nunca en la partida.
 * Si el sorteo no encuentra solución, se usa el respaldo del config.json.
 */
(function (raiz) {
    "use strict";

    function azarDe(rnd) { return typeof rnd === "function" ? rnd : Math.random; }
    function entero(rnd, n) { return Math.floor(rnd() * n) % n; }
    function barajar(lista, rnd) {
        const a = lista.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = entero(rnd, i + 1);
            const t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }
    function parecidosDe(reto, id) {
        const out = [];
        (reto.parecidos || []).forEach(function (p) {
            if (p[0] === id && out.indexOf(p[1]) < 0) out.push(p[1]);
            if (p[1] === id && out.indexOf(p[0]) < 0) out.push(p[0]);
        });
        return out.filter(function (x) { return (reto.pool || []).indexOf(x) >= 0; });
    }
    function xDe(reto, lugar) { const l = (reto.lugares || [])[lugar]; return l ? l[0] : 0; }

    /** Memoria de un nivel: lo usado (para no repetir) y el ítem anterior. */
    function nuevaMemoria() {
        return { pares: {}, usados: {}, prevPrimero: null, prevLugar1: -1, lectura: 0, n: 0 };
    }

    function nombrarEn(reto, i) { return i < (Number(reto.nombrarHasta) || 0); }

    /** Un intento de sorteo; null si rompe alguna regla. */
    function intento(reto, i, mem, rnd, flojo) {
        const pool = reto.pool || [];
        const n = Math.max(2, Number(reto.cantidad) || 3);
        const parecido = i === 3;
        // objetos de la secuencia: no se repiten mientras queden libres en el nivel
        const p1 = pool[entero(rnd, pool.length)];
        const p2 = pool[entero(rnd, pool.length)];
        if (!p1 || !p2 || p1 === p2) return null;
        if (p1 === mem.prevPrimero || mem.pares[p1 + ">" + p2]) return null;
        if (parecido && !parecidosDe(reto, p1).filter(function (x) { return x !== p2; }).length) return null;
        const libres = pool.filter(function (x) { return !mem.usados[x]; }).length;
        const repetidos = (mem.usados[p1] ? 1 : 0) + (mem.usados[p2] ? 1 : 0);
        if (!flojo && repetidos > Math.max(0, 2 - libres)) return null;
        // distractores
        let distractores = [];
        if (parecido) {
            const par = parecidosDe(reto, p1).filter(function (x) { return x !== p2; });
            if (!par.length) return null;
            distractores.push(par[entero(rnd, par.length)]);
        }
        const otros = barajar(pool.filter(function (x) { return x !== p1 && x !== p2 && distractores.indexOf(x) < 0; }), rnd);
        while (distractores.length < n - 2 && otros.length) distractores.push(otros.shift());
        if (distractores.length < n - 2) return null;
        const opciones = barajar([p1, p2].concat(distractores), rnd);
        // lugares: un subconjunto al azar de los del nivel
        const lugaresNivel = (reto.lugares || []).map(function (_, k) { return k; });
        if (lugaresNivel.length < n) return null;
        const elegidos = barajar(lugaresNivel, rnd).slice(0, n);
        const lugares = opciones.map(function (_, k) { return elegidos[k]; });
        const l1 = lugares[opciones.indexOf(p1)], l2 = lugares[opciones.indexOf(p2)];
        if (l1 === mem.prevLugar1) return null;
        const lectura = xDe(reto, l1) < xDe(reto, l2);
        if (lectura && mem.lectura >= 2) return null;
        // y tampoco todos al revés: al menos uno en orden de lectura antes del último ítem
        if (!lectura && i === 3 && mem.lectura === 0) return null;
        return {
            nivel: reto.id, indice: i, cantidad: n, opciones: opciones, lugares: lugares, secuencia: [p1, p2],
            nombrar: nombrarEn(reto, i), parecido: parecido, lectura: lectura
        };
    }

    function desdeRespaldo(reto, i) {
        const d = (reto.desafios || [])[i] || (reto.desafios || [])[0] || {};
        const r = d.respaldo || {};
        return {
            nivel: reto.id, indice: i, cantidad: (r.opciones || []).length, opciones: (r.opciones || []).slice(),
            lugares: (r.lugares || []).slice(), secuencia: (r.secuencia || []).slice(), nombrar: nombrarEn(reto, i),
            parecido: i === 3, respaldo: true
        };
    }

    function anotar(mem, reto, it) {
        mem.pares[it.secuencia[0] + ">" + it.secuencia[1]] = true;
        it.secuencia.forEach(function (x) { mem.usados[x] = (mem.usados[x] || 0) + 1; });
        mem.prevPrimero = it.secuencia[0];
        mem.prevLugar1 = lugarDe(it, it.secuencia[0]);
        if (xDe(reto, mem.prevLugar1) < xDe(reto, lugarDe(it, it.secuencia[1]))) mem.lectura++;
        mem.n++;
    }

    /** Sortea el ítem i del reto; anota en mem lo usado. */
    function sortearItem(cfg, reto, i, mem, rnd) {
        rnd = azarDe(rnd);
        mem = mem || nuevaMemoria();
        let it = null;
        for (let k = 0; k < 2000 && !it; k++) it = intento(reto, i, mem, rnd, false);
        // en el ítem 4 manda el distractor parecido: si los objetos libres no lo permiten, se repite uno
        for (let k = 0; k < 600 && !it && i === 3; k++) it = intento(reto, i, mem, rnd, true);
        if (!it) it = desdeRespaldo(reto, i);
        anotar(mem, reto, it);
        return it;
    }

    /** Ítem de práctica de la demo: objetos que no salen en la partida, en los tres primeros lugares. */
    function itemDemo(cfg, reto) {
        const pr = (reto.practica || []).slice(0, 3);
        const n = Math.max(3, Math.min(Number(reto.cantidad) || 3, pr.length));
        const lugares = reto.id === "luces" ? [0, 2, 4] : reto.id === "picnic" ? [0, 2, 4] : [0, 1, 2];
        return {
            nivel: reto.id, indice: -1, cantidad: n, opciones: pr, lugares: lugares.slice(0, pr.length),
            secuencia: [pr[0], pr[1]], nombrar: false, parecido: false, demo: true
        };
    }

    function lugarDe(item, id) { const k = item.opciones.indexOf(id); return k < 0 ? -1 : item.lugares[k]; }

    /** ¿El objeto tocado es el paso esperado? paso = 0 o 1. Devuelve "acierto", "completo" o "error". */
    function validar(item, paso, id) {
        if (!item || paso < 0 || paso > 1) return "error";
        if (item.secuencia[paso] !== id) return "error";
        return paso === 1 ? "completo" : "acierto";
    }

    // ------------------------------------------------------------------ voces con plantillas

    function nombreDe(cfg, id) {
        const c = (cfg.juego && cfg.juego.catalogo && cfg.juego.catalogo[id]) || { nombre: id, art: "el" };
        return c;
    }
    function mayus(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
    function rellenar(cfg, texto, item) {
        if (!texto || !item) return texto;
        let t = texto;
        ["paso1", "paso2"].forEach(function (k, i) {
            const c = nombreDe(cfg, item.secuencia[i]);
            t = t.split("{el " + k + "}").join(c.art + " " + c.nombre)
                .split("{El " + k + "}").join(mayus(c.art) + " " + c.nombre)
                .split("{Paso" + (i + 1) + "}").join(mayus(c.nombre))
                .split("{" + k + "}").join(c.nombre);
        });
        return t;
    }
    /** Voz k del reto (o de textos generales), con plantillas resueltas. */
    function frase(cfg, reto, k, item) {
        const v = (reto && reto.voces && reto.voces[k]) || null;
        if (v) return { voz: v.voz || "zoe", texto: rellenar(cfg, v.texto, item) };
        const t = cfg.textos && cfg.textos[k];
        return t ? { voz: "zoe", texto: rellenar(cfg, t, item) } : { voz: "zoe", texto: "" };
    }

    const API = {
        nuevaMemoria: nuevaMemoria, sortearItem: sortearItem, itemDemo: itemDemo, validar: validar,
        lugarDe: lugarDe, frase: frase, nombreDe: nombreDe, parecidosDe: parecidosDe, _xDe: xDe
    };
    if (typeof module !== "undefined" && module.exports) module.exports = API;
    raiz.ReglasCaminito = API;
})(typeof window !== "undefined" ? window : globalThis);
