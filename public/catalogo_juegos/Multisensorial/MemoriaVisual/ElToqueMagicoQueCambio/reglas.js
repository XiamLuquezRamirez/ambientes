/**
 * ReglasToque — sorteo y decisión de «El Toque Mágico 3D — ¿Qué Cambió?» (Multisensorial, Memoria visual, 3-4 años).
 *
 * Pura: no toca el DOM ni three.js; se carga igual en el navegador (window.ReglasToque) y en Node (module.exports),
 * donde la prueba docs/reglas.test.js sortea miles de partidas.
 *
 * Cada ítem es { nivel, indice, cantidad, disposicion, objetos: [...], cambia, cambio }:
 *   objetos   en el orden de los puestos, de izquierda a derecha (puesto = índice en el arreglo)
 *   cambia    puesto del objeto que cambia tras el efecto mágico (la respuesta: vive en los datos, no en el dibujo)
 *   cambio    { tipo, antes, despues, ... } — color (globos, flores, formas), accesorio (animales), forma o tamaño
 * Reglas del sorteo (estructura.md § 8): todo varía en cada partida; dentro de un nivel no se repiten animales ni formas
 * mientras queden libres y se prefieren los colores menos usados; un ítem no repite el conjunto ni el puesto de la
 * respuesta del anterior; el color nuevo nunca está en escena y no es «cercano» al de antes. Si el sorteo no encuentra
 * solución, se usa el respaldo del config.json.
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
    /** Elige k elementos distintos prefiriendo los menos usados (cuenta[id]); desempata al azar. */
    function elegirMenosUsados(lista, k, cuenta, rnd, excluir) {
        const ex = excluir || [];
        const libres = barajar(lista.filter(function (x) { return ex.indexOf(x) < 0; }), rnd);
        libres.sort(function (a, b) { return (cuenta[a] || 0) - (cuenta[b] || 0); });
        return libres.slice(0, k);
    }
    function clave(objs) {
        return objs.map(function (o) { return o.id + ":" + (o.color || "") + ":" + (o.especie || ""); }).sort().join("|");
    }

    function cercanos(cfg, a, b) {
        const lista = (cfg.juego && cfg.juego.cercanos) || [];
        return lista.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); });
    }

    /** Memoria de un nivel: lo usado en sus ítems (para no repetir) y el ítem anterior. */
    function nuevaMemoria() {
        return { usados: {}, colores: {}, prevClave: null, prevCambia: -1, prevCambio: null };
    }

    // ------------------------------------------------------------------ sorteo por nivel

    function sortearColores(cfg, reto, d, mem, rnd) {
        const n = d.cantidad || 3;
        const colores = elegirMenosUsados(reto.paleta, n, mem.colores, rnd);
        if (colores.length < n) return null;
        const cambia = entero(rnd, n);
        const antes = colores[cambia];
        const posibles = reto.paleta.filter(function (c) { return colores.indexOf(c) < 0 && !cercanos(cfg, c, antes); });
        if (!posibles.length) return null;
        const nuevo = elegirMenosUsados(posibles, 1, mem.colores, rnd)[0];
        const especies = reto.especies || null;
        const objetos = colores.map(function (c) {
            const o = { id: reto.objeto.singular, color: c };
            if (especies) o.especie = especies[entero(rnd, especies.length)];
            return o;
        });
        return { objetos: objetos, cambia: cambia, cambio: { tipo: "color", antes: antes, despues: nuevo } };
    }

    function sortearAnimales(cfg, reto, d, mem, rnd) {
        const n = d.cantidad || 3;
        const animales = elegirMenosUsados(reto.pool, n, mem.usados, rnd);
        if (animales.length < n) return null;
        const tipos = d.cambios || ["sombrero"];
        const tipo = tipos[entero(rnd, tipos.length)];
        let cambia = entero(rnd, n);
        // las manchas no se ven sobre el caparazón de la tortuga: se elige otro animal
        if (tipo === "manchas") {
            const aptos = [];
            animales.forEach(function (a, i) { if (a !== "tortuga") aptos.push(i); });
            if (!aptos.length) return null;
            cambia = aptos[entero(rnd, aptos.length)];
        }
        const objetos = animales.map(function (a) { return { id: a }; });
        const cambio = { tipo: tipo };
        if (tipo === "collar") {
            // todos llevan collar de colores distintos; el del que cambia toma un color que no está en escena
            const cols = elegirMenosUsados(reto.paleta, n, mem.colores, rnd);
            if (cols.length < n) return null;
            objetos.forEach(function (o, i) { o.collar = cols[i]; });
            const antes = cols[cambia];
            const posibles = reto.paleta.filter(function (c) { return cols.indexOf(c) < 0 && !cercanos(cfg, c, antes); });
            if (!posibles.length) return null;
            cambio.antes = antes;
            cambio.despues = posibles[entero(rnd, posibles.length)];
            cambio.color = cambio.despues;
        } else if (tipo === "manchas") {
            cambio.color = "blanco";
            if (animales[cambia] === "conejo" || animales[cambia] === "oveja") cambio.color = "cafe";
        } else {
            cambio.color = reto.paleta[entero(rnd, reto.paleta.length)];
        }
        return { objetos: objetos, cambia: cambia, cambio: cambio };
    }

    function sortearFormas(cfg, reto, d, mem, rnd) {
        const n = d.cantidad || 3;
        const formas = elegirMenosUsados(reto.pool, n, mem.usados, rnd);
        if (formas.length < n) return null;
        const colores = elegirMenosUsados(reto.paleta, n, mem.colores, rnd);
        if (colores.length < n) return null;
        const objetos = formas.map(function (f, i) { return { id: f, color: colores[i] }; });
        const cambia = entero(rnd, n);
        const tipo = d.cambio || "forma";
        const cambio = { tipo: tipo };
        if (tipo === "forma") {
            cambio.valor = formas[cambia];
        } else if (tipo === "tamano") {
            cambio.valor = rnd() < 0.6 ? "grande" : "pequeno";
        } else {
            const antes = colores[cambia];
            const posibles = reto.paleta.filter(function (c) { return colores.indexOf(c) < 0 && !cercanos(cfg, c, antes); });
            if (!posibles.length) return null;
            cambio.antes = antes;
            cambio.despues = posibles[entero(rnd, posibles.length)];
            cambio.valor = cambio.despues;
        }
        return { objetos: objetos, cambia: cambia, cambio: cambio };
    }

    const SORTEOS = { globos: sortearColores, flores: sortearColores, animales: sortearAnimales, formas: sortearFormas };

    function desdeRespaldo(reto, d) {
        const r = d.respaldo || {};
        const n = d.cantidad || 3;
        let objetos, cambio;
        if (reto.id === "globos" || reto.id === "flores") {
            objetos = (r.colores || []).slice(0, n).map(function (c, i) {
                const o = { id: reto.objeto.singular, color: c };
                if (reto.especies) o.especie = reto.especies[i % reto.especies.length];
                return o;
            });
            cambio = { tipo: "color", antes: r.colores[r.cambia], despues: r.nuevo };
        } else if (reto.id === "animales") {
            objetos = (r.animales || []).slice(0, n).map(function (a) { return { id: a }; });
            if (r.collares) objetos.forEach(function (o, i) { o.collar = r.collares[i]; });
            cambio = { tipo: r.cambio, color: r.color };
            if (r.cambio === "collar") { cambio.antes = r.collares[r.cambia]; cambio.despues = r.color; }
        } else {
            objetos = (r.formas || []).slice(0, n).map(function (f, i) { return { id: f, color: (r.colores || [])[i] }; });
            cambio = { tipo: d.cambio, valor: r.valor };
            if (d.cambio === "color") { cambio.antes = objetos[r.cambia].color; cambio.despues = r.valor; }
        }
        return { objetos: objetos, cambia: r.cambia || 0, cambio: cambio, respaldo: true };
    }

    /**
     * Sortea el ítem i del nivel `reto` (objeto de cfg.retos). mem = nuevaMemoria() del nivel; se actualiza.
     * Devuelve el ítem listo para la escena.
     */
    function sortearItem(cfg, reto, i, mem, rnd) {
        rnd = azarDe(rnd);
        mem = mem || nuevaMemoria();
        const d = (reto.desafios || [])[i] || {};
        const fn = SORTEOS[reto.id];
        let r = null;
        for (let intento = 0; intento < 60 && fn; intento++) {
            const c = fn(cfg, reto, d, mem, rnd);
            if (!c) continue;
            const k = clave(c.objetos);
            if (k === mem.prevClave) continue;
            if (c.cambia === mem.prevCambia && c.objetos.length === (mem.prevN || 0)) continue;
            r = c;
            break;
        }
        if (!r) r = desdeRespaldo(reto, d);
        const disp = reto.disposiciones || ["recta"];
        let disposicion = disp[entero(rnd, disp.length)];
        if (disp.length > 1 && disposicion === mem.prevDisp) disposicion = disp[(disp.indexOf(disposicion) + 1) % disp.length];
        const item = {
            nivel: reto.id,
            indice: i,
            cantidad: r.objetos.length,
            disposicion: disposicion,
            objetos: r.objetos,
            cambia: r.cambia,
            cambio: r.cambio,
            observarMs: Number(d.observarMs) || 7000,
            respaldo: !!r.respaldo
        };
        // memoria del nivel
        r.objetos.forEach(function (o) {
            if (reto.id === "animales" || reto.id === "formas") mem.usados[o.id] = (mem.usados[o.id] || 0) + 1;
            if (o.color) mem.colores[o.color] = (mem.colores[o.color] || 0) + 1;
            if (o.collar) mem.colores[o.collar] = (mem.colores[o.collar] || 0) + 1;
        });
        if (r.cambio.despues) mem.colores[r.cambio.despues] = (mem.colores[r.cambio.despues] || 0) + 1;
        mem.prevClave = clave(r.objetos);
        mem.prevCambia = r.cambia;
        mem.prevN = r.objetos.length;
        mem.prevDisp = disposicion;
        return item;
    }

    /** Ítem de la demo del nivel (objetos de práctica que no salen en la partida; fijo a propósito). */
    function itemDemo(cfg, reto) {
        const dm = reto.demo || {};
        let objetos, cambio;
        if (reto.id === "globos" || reto.id === "flores") {
            objetos = dm.colores.map(function (c, i) {
                const o = { id: reto.objeto.singular, color: c };
                if (reto.especies) o.especie = reto.especies[i % reto.especies.length];
                return o;
            });
            cambio = { tipo: "color", antes: dm.colores[dm.cambia], despues: dm.nuevo };
        } else if (reto.id === "animales") {
            objetos = dm.animales.map(function (a) { return { id: a }; });
            cambio = { tipo: dm.cambio, color: dm.color };
        } else {
            objetos = dm.formas.map(function (f, i) { return { id: f, color: dm.colores[i] }; });
            cambio = { tipo: dm.cambio, valor: dm.valor };
        }
        return { nivel: reto.id, indice: -1, demo: true, cantidad: objetos.length, disposicion: "recta", objetos: objetos, cambia: dm.cambia, cambio: cambio, observarMs: 2600 };
    }

    // ------------------------------------------------------------------ decisión

    /** ¿El puesto elegido es el que cambió? */
    function evaluar(item, puesto) {
        return item && puesto === item.cambia ? "acierto" : "error";
    }

    // ------------------------------------------------------------------ textos

    function color(cfg, id, genero) {
        const c = (cfg.juego && cfg.juego.colores && cfg.juego.colores[id]) || null;
        if (!c) return id || "";
        return genero === "f" ? c.f : c.m;
    }
    function ficha(cfg, id) { return (cfg.juego && cfg.juego.catalogo && cfg.juego.catalogo[id]) || { nombre: id, art: "el" }; }
    function conArt(cfg, id) { const f = ficha(cfg, id); return f.art + " " + f.nombre; }
    function mayus(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }
    function unir(lista) {
        if (lista.length <= 1) return lista.join("");
        return lista.slice(0, -1).join(", ") + " y " + lista[lista.length - 1];
    }

    function generoDe(reto) { return (reto.objeto && reto.objeto.genero) || "m"; }

    /** Lista hablada de lo que hay en escena: «Rojo, amarillo y azul» o «El conejo, el oso y el zorro». */
    function lista(cfg, reto, item) {
        const g = generoDe(reto);
        let partes;
        if (reto.id === "globos" || reto.id === "flores") partes = item.objetos.map(function (o) { return color(cfg, o.color, g); });
        else partes = item.objetos.map(function (o) { return conArt(cfg, o.id); });
        return mayus(unir(partes));
    }

    function rellenar(t, datos) {
        return String(t || "").replace(/\{(\w+)\}/g, function (m, k) { return datos[k] != null ? datos[k] : m; });
    }

    /** Descripción del cambio para el acierto del nivel 3 y 4. */
    function textoCambio(cfg, reto, item) {
        const c = item.cambio, obj = item.objetos[item.cambia];
        if (reto.id === "animales") {
            if (c.tipo === "collar") return "el collar " + color(cfg, c.antes, "m") + " y ahora es " + color(cfg, c.despues, "m");
            return (cfg.juego.cambios && cfg.juego.cambios[c.tipo]) || "algo nuevo";
        }
        if (reto.id === "formas") {
            const g = ficha(cfg, obj.id).art === "la" ? "f" : "m";
            if (c.tipo === "forma") return ((cfg.juego.formas || {})[obj.id] || {}).texto || "cambió de forma";
            if (c.tipo === "tamano") { const t = (cfg.juego.tamanos || {})[c.valor] || {}; return t[g] || "cambió de tamaño"; }
            return "era " + color(cfg, c.antes, g) + " y ahora es " + color(cfg, c.despues, g);
        }
        return "";
    }

    function datosItem(cfg, reto, item, puesto) {
        const g = generoDe(reto);
        const elegido = item.objetos[puesto == null ? item.cambia : puesto] || item.objetos[0];
        return {
            lista: lista(cfg, reto, item),
            antes: color(cfg, item.cambio.antes, g),
            ahora: color(cfg, item.cambio.despues, g),
            color: color(cfg, elegido.color, g),
            obj: conArt(cfg, elegido.id),
            Obj: mayus(conArt(cfg, elegido.id)),
            cambio: textoCambio(cfg, reto, item)
        };
    }

    function voz(reto, k) { return (reto.voces && reto.voces[k]) || {}; }
    function frase(cfg, reto, k, item, puesto) {
        const v = voz(reto, k);
        return { voz: v.voz === "zeus" ? "zeus" : "zoe", texto: rellenar(v.texto, item ? datosItem(cfg, reto, item, puesto) : {}) };
    }

    const api = {
        nuevaMemoria: nuevaMemoria,
        sortearItem: sortearItem,
        itemDemo: itemDemo,
        evaluar: evaluar,
        frase: frase,
        lista: lista,
        textoCambio: textoCambio,
        colorTexto: color,
        cercanos: cercanos,
        _clave: clave
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    else raiz.ReglasToque = api;
})(typeof window !== "undefined" ? window : this);
