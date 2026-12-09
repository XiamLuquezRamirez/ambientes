/**
 * mundos3d.js — los 4 escenarios de «El Radar del Detective Sensorial» (Multisensorial, 5-6 años, § 22 de docs/juegos/polimotor/estructura.md):
 * maquetas de bajo polígono con el kit low-poly de public/assets/modelos (el mismo de las experiencias), piezas hechas por código,
 * luces de color, niebla, cielo en degradado y una capa viva que se mueve sola y reacciona al niño y al resultado (guía § 6).
 *   0 La Central del Detective (noche, lluvia) · 1 La Azotea de la Antena · 2 La Sala de Pruebas · 3 El Parque de las Huellas (atardecer)
 * Cada mundo es una función `(E) => W`. `E.viv` (estado vivo) lo escribe la escena: { exc, fiesta, lamp: {c, t}, dedo, foco, garra }.
 * W: { grupo, cam, fog, fondo, sol, luces, tick(dt, t), on(nombre, dato), mirarA(punto), liberar(), ...ganchos propios }.
 * DISP: disposición de cada nivel (cámara, radar, Rastro, ranuras de los objetos), compartida con escena3d.js.
 *
 * Rendimiento: lo quieto del kit se «hornea» (se funde en 2-3 mallas con colores de vértice) y lo que se mueve va en InstancedMesh.
 * Los GLB se cargan una vez (caché por ruta); el mundo monta primero el suelo y el cielo y los modelos aparecen cuando llegan.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { TAU, azar, clamp, lerp, fusionar, texBrillo, texDe, lienzo, liberar, geoCaja } from "./modelos3d.js?v=20261209f";

const C = function (h) { return new THREE.Color(h); };
function matV(extra) { return new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0.02 }, extra || {})); }
function malla(g, m, cast, recibe) { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = recibe !== false; return o; }
function ruido(x, z) { return Math.sin(x * 0.21 + 1.7) * Math.cos(z * 0.19 - 0.4) * 0.5 + Math.sin(x * 0.07 - z * 0.11 + 2) * 0.8 + Math.sin(x * 0.47 + z * 0.39) * 0.25; }
function suave(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/** Cielo en degradado: paradas [[elevación 0 (horizonte) a 1 (cénit), color]]; la cámara mira cerca del horizonte, así que el degradado se concentra ahí. */
function cielo(paradas, abajo, radio) {
    const c = lienzo(4, 512), x = c.getContext("2d"), gr = x.createLinearGradient(0, 0, 0, 512);
    paradas.map(function (p) { return [0.5 - p[0] * 0.5, p[1]]; }).reverse().forEach(function (p) { gr.addColorStop(clamp(p[0], 0, 1), p[1]); });
    gr.addColorStop(1, abajo || paradas[0][1]);
    x.fillStyle = gr; x.fillRect(0, 0, 4, 512);
    const m = new THREE.Mesh(new THREE.SphereGeometry(radio || 95, 24, 16), new THREE.MeshBasicMaterial({ map: texDe(c, true), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    m.renderOrder = -10;
    return m;
}
/** Terreno con relieve de bajo polígono: f(x, z, salida, azar) rellena salida.y y salida.c (color). */
function terreno(ancho, fondo, cx, cz, nx, nz, f, seed) {
    const g = new THREE.PlaneGeometry(ancho, fondo, nx, nz); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), o = { y: 0, c: new THREE.Color() }, r = azar(seed || 5);
    for (let i = 0; i < p.count; i++) {
        f(p.getX(i) + cx, p.getZ(i) + cz, o, r);
        p.setY(i, o.y); col[i * 3] = o.c.r; col[i * 3 + 1] = o.c.g; col[i * 3 + 2] = o.c.b;
    }
    g.translate(cx, 0, cz);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
}
function motas(n, caja, color, tam, op) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), r = azar(n + 3);
    for (let i = 0; i < n; i++) { p[i * 3] = caja[0] + r() * (caja[3] - caja[0]); p[i * 3 + 1] = caja[1] + r() * (caja[4] - caja[1]); p[i * 3 + 2] = caja[2] + r() * (caja[5] - caja[2]); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ size: tam, map: texBrillo(), color: color, transparent: true, opacity: op == null ? 0.85 : op, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false;
    return { pts: pts, p: p, n: n, caja: caja };
}
/** Brillos fijos (halos de las farolas, soles, ventanas): puntos aditivos en las posiciones dadas. */
function brillos(lista, color, tam, op) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(lista.length * 3);
    lista.forEach(function (q, i) { p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; });
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: tam, map: texBrillo(), color: color, transparent: true, opacity: op == null ? 0.8 : op, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    pts.frustumCulled = false;
    return pts;
}
/** Reparte hasta n puntos al azar dentro de la caja [x0, z0, x1, z1] que cumplan libre(x, z) y llama a fn(x, z, i). */
function esparcir(r, n, caja, libre, fn) {
    let k = 0, intentos = 0;
    while (k < n && intentos < n * 40) {
        intentos++;
        const x = caja[0] + r() * (caja[2] - caja[0]), z = caja[1] + r() * (caja[3] - caja[1]);
        if (libre && !libre(x, z)) continue;
        fn(x, z, k); k++;
    }
}

// ======================================================================================================================
// KIT LOW-POLY (public/assets/modelos): carga con caché, horneado de lo quieto e instancias de lo que se mueve
// ======================================================================================================================

const URL_KIT = new URL("../../../../assets/modelos/", import.meta.url);
const KIT = new Map();
const MAT_KIT = new Map();
const M4 = new THREE.Matrix4(), Qa = new THREE.Quaternion(), Va = new THREE.Vector3(), Sa = new THREE.Vector3(), Ea = new THREE.Euler();
const COL_A = new THREE.Color(), COL_B = new THREE.Color();

function componer(arr, i, x, y, z, rx, ry, rz, sx, sy, sz) {
    Ea.set(rx, ry, rz, "YXZ"); Qa.setFromEuler(Ea); M4.compose(Va.set(x, y, z), Qa, Sa.set(sx, sy, sz)); M4.toArray(arr, i * 16);
}
/** Material Lambert facetado con el color del GLB (el acabado de las experiencias, más liviano en tabletas). Compartido: no se libera. */
function matKit(m) {
    if (MAT_KIT.has(m)) return MAT_KIT.get(m);
    const l = new THREE.MeshLambertMaterial({ name: m.name, color: m.color ? m.color.clone() : C(0xffffff), flatShading: true });
    l.userData.compartido = true;
    MAT_KIT.set(m, l);
    return l;
}
/** Carga un GLB una sola vez: devuelve sus piezas (geometría ya en coordenadas del modelo, color del material) y su caja. null si falla. */
function cargarKit(ruta) {
    if (!KIT.has(ruta)) {
        KIT.set(ruta, crearCargadorGltf().loadAsync(new URL(ruta + ".glb", URL_KIT).href).then(function (gltf) {
            const raiz = gltf.scene, partes = [];
            raiz.updateMatrixWorld(true);
            raiz.traverse(function (o) {
                if (!o.isMesh || !o.geometry) return;
                const mat = o.material, mapa = !!(mat && mat.map);
                const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
                Object.keys(g.attributes).forEach(function (n) { if (n !== "position" && n !== "normal" && !(mapa && n === "uv")) g.deleteAttribute(n); });
                if (!g.attributes.normal) g.computeVertexNormals();
                g.morphAttributes = {};
                g.applyMatrix4(o.matrixWorld);
                if (mapa) mat.map.userData.compartido = true;
                const em = mat.emissive ? mat.emissive.r + mat.emissive.g + mat.emissive.b : 0;
                partes.push({ geo: g, mat: mat, c: mat.color ? mat.color.clone() : C(0xffffff), nombre: mat.name, mapa: mapa, transp: !!mat.transparent, emi: em > 0.3 && (mat.emissiveIntensity || 0) > 0.2 });
            });
            const caja = new THREE.Box3().setFromObject(raiz);
            return { partes: partes, alto: Math.max(0.01, caja.max.y - caja.min.y), piso: caja.min.y, caja: caja };
        }).catch(function (e) { console.warn("[Radar] no se pudo cargar el modelo " + ruta, e); return null; }));
    }
    return KIT.get(ruta);
}
/** Piezas de un modelo fundidas por material (para instanciarlo): una llamada de dibujo por material. */
function partesDin(m) {
    if (m.din) return m.din;
    const por = new Map();
    m.partes.forEach(function (p) { if (p.mapa) return; const l = por.get(p.mat) || []; l.push(p.geo); por.set(p.mat, l); });
    m.din = [];
    por.forEach(function (geos, mat) {
        const u = mergeGeometries(geos, false);
        if (!u) return;
        u.userData.compartido = true;
        m.din.push({ geo: u, mat: matKit(mat) });
    });
    return m.din;
}

/**
 * Horno de lo quieto: se anotan las piezas con poner(ruta, x, y, z, giro, alto, opciones) y hornear() las funde en pocas mallas con
 * colores de vértice (cerca: proyecta y recibe sombras; lejos: sin sombras; luz: sin iluminar; vidrio: translúcido; más una por textura).
 * Opciones: cerca, esc (escala directa en vez de alto), tinte (color que multiplica), omitir (nombres de material), vidrioLuz (color: los
 * vidrios se encienden), variar (variación de brillo por pieza), rx, rz.
 */
function nuevoHorno(W, padre) {
    const it = [], r = azar(97);
    return {
        poner: function (ruta, x, y, z, ry, alto, o) { it.push({ ruta: ruta, x: x, y: y, z: z, ry: ry || 0, alto: alto, o: o || {} }); },
        hornear: function () {
            const rutas = [];
            it.forEach(function (q) { if (rutas.indexOf(q.ruta) < 0) rutas.push(q.ruta); });
            return Promise.all(rutas.map(cargarKit)).then(function (ms) {
                if (W.muerto) return [];
                const mm = {}, cub = {};
                rutas.forEach(function (k, i) { mm[k] = ms[i]; });
                it.forEach(function (q) {
                    const m = mm[q.ruta];
                    if (!m) return;
                    const o = q.o, k = o.esc || q.alto / m.alto, v = 1 + (r() - 0.5) * (o.variar == null ? 0.2 : o.variar);
                    Ea.set(o.rx || 0, q.ry, o.rz || 0, "YXZ"); Qa.setFromEuler(Ea);
                    M4.compose(Va.set(q.x, q.y - m.piso * k, q.z), Qa, Sa.set(k, k, k));
                    m.partes.forEach(function (p) {
                        if (o.omitir && o.omitir.indexOf(p.nombre) >= 0) return;
                        let clave = "m" + p.mat.uuid, col = p.c;
                        if (!p.mapa) {
                            if (p.nombre === "vidrio" && o.vidrioLuz != null) { clave = "luz"; col = C(o.vidrioLuz); }
                            else if (p.emi) clave = "luz";
                            else if (p.transp) clave = "vidrio";
                            else clave = o.cerca ? "cerca" : "lejos";
                        }
                        const g = p.geo.clone(); g.applyMatrix4(M4);
                        if (!p.mapa) {
                            const n = g.attributes.position.count, a = new Float32Array(n * 3);
                            COL_A.copy(col);
                            if (o.tinte != null) COL_A.multiply(COL_B.set(o.tinte));
                            if (clave !== "luz") COL_A.multiplyScalar(v);
                            for (let i = 0; i < n; i++) { a[i * 3] = COL_A.r; a[i * 3 + 1] = COL_A.g; a[i * 3 + 2] = COL_A.b; }
                            g.setAttribute("color", new THREE.BufferAttribute(a, 3));
                        }
                        (cub[clave] = cub[clave] || { mat: p.mat, geos: [] }).geos.push(g);
                    });
                });
                const mats = {}, fuera = [];
                Object.keys(cub).forEach(function (k) {
                    const b = cub[k], geo = mergeGeometries(b.geos, false);
                    b.geos.forEach(function (g) { g.dispose(); });
                    if (!geo) return;
                    let mt = mats[k];
                    if (!mt) {
                        if (k === "luz") mt = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
                        else if (k === "vidrio") mt = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.55, depthWrite: false });
                        else if (k === "cerca" || k === "lejos") mt = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
                        else mt = new THREE.MeshLambertMaterial({ map: b.mat.map, color: b.mat.color.clone(), flatShading: true });
                        mats[k] = mt;
                    }
                    const me = new THREE.Mesh(geo, mt);
                    me.castShadow = k === "cerca"; me.receiveShadow = k === "cerca" || k[0] === "m";
                    padre.add(me); fuera.push(me);
                });
                return fuera;
            });
        }
    };
}

/**
 * Copias de un modelo que se mueven: un InstancedMesh por material. h.set(i, x, y, z, giro, alto, rx, rz, ex, ey) coloca la copia i
 * (con o.esc el 5.º argumento es una escala directa); no hace nada hasta que el modelo llegue (h.listo). h.flush() sube las matrices.
 * h.tinte(i, color) pinta cada copia (con o.color).
 */
function dinam(W, padre, ruta, n, o) {
    o = o || {};
    const h = { n: n, arr: new Float32Array(n * 16), listo: false, m: null, attr: null, carr: null, cattr: null, ims: [] };
    for (let i = 0; i < n; i++) h.arr[i * 16 + 15] = 1;
    h.set = function (i, x, y, z, ry, alto, rx, rz, ex, ey) {
        if (!h.listo) return;
        const k = o.esc ? alto : alto / h.m.alto, sx = k * (ex == null ? 1 : ex), sy = k * (ey == null ? 1 : ey);
        componer(h.arr, i, x, y - h.m.piso * sy, z, rx || 0, ry || 0, rz || 0, sx, sy, sx);
    };
    h.ocultar = function (i) { h.arr.fill(0, i * 16, i * 16 + 15); };
    h.flush = function () { if (h.attr) h.attr.needsUpdate = true; };
    h.tinte = function (i, c) { if (!h.carr) return; COL_A.set(c); h.carr[i * 3] = COL_A.r; h.carr[i * 3 + 1] = COL_A.g; h.carr[i * 3 + 2] = COL_A.b; h.cattr.needsUpdate = true; };
    cargarKit(ruta).then(function (m) {
        if (!m || W.muerto) return;
        h.m = m;
        h.attr = new THREE.InstancedBufferAttribute(h.arr, 16); h.attr.setUsage(THREE.DynamicDrawUsage);
        if (o.color) { h.carr = new Float32Array(n * 3).fill(1); h.cattr = new THREE.InstancedBufferAttribute(h.carr, 3); }
        partesDin(m).forEach(function (d) {
            const im = new THREE.InstancedMesh(d.geo, d.mat, n);
            im.instanceMatrix = h.attr; if (h.cattr) im.instanceColor = h.cattr;
            im.frustumCulled = false; im.castShadow = !!o.sombra; im.receiveShadow = false;
            padre.add(im); h.ims.push(im);
        });
        h.listo = true;
        if (o.alListo) o.alListo(h);
    });
    return h;
}

const RK = "06_rocas_y_cielo/", VG = "02_vegetacion/", FL = "03_flores_y_suelo/", AN = "04_animales/", AV = "05_aves_insectos_peces/", RL = "01_relieve/", CA = "11_camino_y_agua/", PR = "12_props/";

// ======================================================================================================================
// DISPOSICIÓN DE CADA NIVEL (la usa escena3d.js; los mundos construyen su utilería alrededor de estos puntos)
// ======================================================================================================================

export const DISP = [
    {   // 0 · lanzar — La Central del Detective: el radar elevado sobre el escritorio y la bandeja de tarjetas al frente
        cam: { pos: [0, 5.7, 14.6], mira: [0, 2.9, -0.9] }, radar: { pos: [0, 3.5, -3.4], esc: 0.95, piso: 1.5 }, rastro: { pos: [4.5, 1.5, 6.1], esc: 0.95, ry: -0.5 },
        tam: 100, globo: { x: 8, base: 300 }, bandeja: { y: 1.72, z: 4.6, xs: [-5.6, -2.6, 0.4, 3.4] }
    },
    {   // 1 · perilla — La Azotea de la Antena: objetos en fila al fondo, pupitre con perilla y ESCANEAR delante, antena gigante a la derecha
        cam: { pos: [0, 5.4, 14.6], mira: [0, 2.5, -1.2] }, radar: { pos: [0, 2.7, -4.2], esc: 0.95, piso: 0.6 }, rastro: { pos: [-8.0, 0.0, -0.6], esc: 0.9, ry: 0.5 },
        tam: 120, globo: { x: 8, base: 300 }, slots: [[-5.9, 0.5, -1.5], [-2.0, 0.5, -1.5], [2.0, 0.5, -1.5], [5.9, 0.5, -1.5]],
        mando: { z: 4.2, y: 0.62, perilla: [-2.2, 4.1], boton: [2.7, 4.1] }, antena: { pos: [9.2, 0, -6.4], alto: 6.4 }
    },
    {   // 2 · garra — La Sala de Pruebas: vitrina con la garra, tubo neumático hacia el radar
        cam: { pos: [0, 6.2, 14.8], mira: [0, 2.7, -0.8] }, radar: { pos: [0, 4.2, -4.4], esc: 0.85, piso: 1.9 }, rastro: { pos: [-8.0, 0.0, -1.6], esc: 0.9, ry: 0.5 },
        tam: 124, etqK: 0.8, globo: { x: 8, base: 300 }, vitrina: { x0: -7.2, x1: 7.2, z0: -1.4, z1: 2.6, piso: 0.55, riel: 3.5, cols: [-6.0, -3.8, -1.6, 0.6, 2.8, 5.0], chute: [6.65, 2.1, 0.6] },
        mando: { y: 0.55, z: 4.9, izq: [-3.3, 4.9], baja: [0, 5.0], der: [3.3, 4.9] }
    },
    {   // 3 · huellas — El Parque de las Huellas: Rastro abajo, 4 objetos lejos unos de otros sobre peñas, radar portátil al fondo
        cam: { pos: [0, 12.2, 10.8], mira: [0, 4.0, 0.6] }, radar: { pos: [0, 1.05, -5.8], esc: 0.85, piso: 1.05 }, rastro: { pos: [0, 0, 2.9], esc: 0.55, ry: 0.0 },
        tam: 120, globo: { x: 8, base: 300 }, slots: [[-7.4, 0.38, 0.8], [-4.0, 0.38, -0.3], [4.0, 0.38, 0.1], [7.4, 0.38, 1.0]], inicio: [0, 0, 2.6]
    }
];

/** Texturas de canvas comunes a varios mundos. */
function texTablones(c1, c2, linea, n) {
    const c = lienzo(512, 512), x = c.getContext("2d"), r = azar(9);
    for (let i = 0; i < n; i++) {
        const h = 512 / n; x.fillStyle = i % 2 ? c1 : c2; x.fillRect(0, i * h, 512, h);
        x.fillStyle = "rgba(0,0,0,0.12)"; for (let k = 0; k < 6; k++) x.fillRect(r() * 512, i * h + r() * h, 30 + r() * 90, 2);
        x.fillStyle = linea; x.fillRect(0, i * h, 512, 3);
        const cortes = 2 + Math.floor(r() * 2); for (let k = 0; k < cortes; k++) x.fillRect(r() * 512, i * h, 3, h);
    }
    const t = texDe(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texLinea(paradas, w, h, vertical) {
    const c = lienzo(w, h), x = c.getContext("2d"), g = vertical ? x.createLinearGradient(0, 0, 0, h) : x.createLinearGradient(0, 0, w, 0);
    paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); x.fillStyle = g; x.fillRect(0, 0, w, h); return texDe(c, true);
}
/** Caja con colores de vértice a partir de [{w,h,d,x,y,z,c,ry?}] (una sola llamada de dibujo). */
function cajasV(lista, extra) {
    return malla(fusionar(lista.map(function (b) { return { g: new THREE.BoxGeometry(b.w, b.h, b.d), p: [b.x, b.y, b.z], r: [0, b.ry || 0, 0], c: b.c }; })), matV(extra), true, true);
}
function sprite(color, tam, op, pos) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(tam, tam, 1); if (pos) s.position.set(pos[0], pos[1], pos[2]); return s;
}
function luzCono(color, r0, r1, largo, op) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, largo, 18, 1, true), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.renderOrder = 5; return m;
}

// ======================================================================================================================
// 0. LA CENTRAL DEL DETECTIVE (de noche, con lluvia)
// ======================================================================================================================

function mundoCentral(E) {
    const D = DISP[0], g = new THREE.Group(), r = azar(31), W = { grupo: g, cam: D.cam };
    W.fog = new THREE.Fog(0x141a3a, 36, 120); W.fondo = C(0x0b0f2a);
    const luces = [];
    // cascarón de la oficina: piso de tablones, pared empapelada con zócalo, techo
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(70, 44), new THREE.MeshStandardMaterial({ map: texTablones("#5b3b23", "#4e331d", "#26160a", 8), roughness: 0.62, metalness: 0.05 })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, -2); piso.material.map.repeat.set(6, 4); piso.receiveShadow = true; g.add(piso);
    {
        const c = lienzo(512, 256), x = c.getContext("2d");
        for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#232f6a" : "#1e2960"; x.fillRect(i * 32, 0, 32, 190); x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(i * 32 + 14, 0, 4, 190); }
        x.fillStyle = "#4a3320"; x.fillRect(0, 190, 512, 66); x.fillStyle = "#2a1a0e"; x.fillRect(0, 186, 512, 8);
        for (let i = 0; i < 8; i++) { x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 3; x.strokeRect(i * 64 + 8, 204, 48, 42); }
        const t = texDe(c, true); t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1);
        const pared = new THREE.Mesh(new THREE.PlaneGeometry(76, 19), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); pared.position.set(0, 9.5, -9.6); pared.receiveShadow = true; g.add(pared);
        const techo = new THREE.Mesh(new THREE.PlaneGeometry(76, 40), new THREE.MeshStandardMaterial({ color: 0x1a1f45, roughness: 1 })); techo.rotation.x = Math.PI / 2; techo.position.set(0, 14.5, -2); g.add(techo);
        [-26, 26].forEach(function (x0) { const p = new THREE.Mesh(new THREE.PlaneGeometry(44, 19), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); p.position.set(x0, 9.5, -2); p.rotation.y = x0 < 0 ? Math.PI / 2 : -Math.PI / 2; g.add(p); });
    }
    // ventana con la ciudad de noche, lluvia y relámpagos
    const WX = 8.9, WY = 6.7, WZ = -9.5, WA = 6.8, WH = 5.4;
    const cc = lienzo(512, 416), cx = cc.getContext("2d");
    {
        const gr = cx.createLinearGradient(0, 0, 0, 416); gr.addColorStop(0, "#0d1240"); gr.addColorStop(0.6, "#262a68"); gr.addColorStop(1, "#4a3a78"); cx.fillStyle = gr; cx.fillRect(0, 0, 512, 416);
        cx.fillStyle = "#fff4d0"; cx.beginPath(); cx.arc(400, 70, 24, 0, TAU); cx.fill(); cx.fillStyle = "rgba(255,244,208,0.16)"; cx.beginPath(); cx.arc(400, 70, 56, 0, TAU); cx.fill();
        for (let capa = 0; capa < 3; capa++) {
            let X = -10;
            while (X < 520) { const w = 36 + r() * 56, h = 90 + capa * -14 + r() * 150, y = 416 - h; cx.fillStyle = capa === 0 ? "#12163c" : capa === 1 ? "#0d1130" : "#080b24"; cx.fillRect(X, y, w, h + 4);
                for (let wy = y + 10; wy < 410; wy += 15) for (let wx = X + 6; wx < X + w - 8; wx += 12) if (r() < 0.38) { cx.fillStyle = r() < 0.7 ? "#ffd27a" : "#9fe8ff"; cx.fillRect(wx, wy, 6, 8); }
                X += w + 4 + r() * 8; }
        }
        cx.fillStyle = "#ff4d4d"; cx.fillRect(130, 120, 5, 5); cx.fillRect(300, 80, 5, 5);
    }
    const texCiudad = texDe(cc, true), ciudad = new THREE.Mesh(new THREE.PlaneGeometry(WA, WH), new THREE.MeshBasicMaterial({ map: texCiudad, toneMapped: false })); ciudad.position.set(WX, WY, WZ + 0.05); g.add(ciudad); W.ciudad = ciudad;
    const vid = new THREE.Mesh(new THREE.PlaneGeometry(WA, WH), new THREE.MeshPhysicalMaterial({ color: 0xaecbff, transparent: true, opacity: 0.07, roughness: 0.05, clearcoat: 1, depthWrite: false })); vid.position.set(WX, WY, WZ + 0.22); g.add(vid);
    g.add(cajasV([{ w: WA + 0.7, h: 0.35, d: 0.45, x: WX, y: WY + WH / 2 + 0.17, z: WZ + 0.2, c: 0x6b4426 }, { w: WA + 0.7, h: 0.35, d: 0.45, x: WX, y: WY - WH / 2 - 0.17, z: WZ + 0.2, c: 0x6b4426 }, { w: 0.35, h: WH + 0.7, d: 0.45, x: WX - WA / 2 - 0.17, y: WY, z: WZ + 0.2, c: 0x6b4426 }, { w: 0.35, h: WH + 0.7, d: 0.45, x: WX + WA / 2 + 0.17, y: WY, z: WZ + 0.2, c: 0x6b4426 }, { w: 0.18, h: WH, d: 0.3, x: WX, y: WY, z: WZ + 0.22, c: 0x6b4426 }, { w: WA, h: 0.18, d: 0.3, x: WX, y: WY + 0.4, z: WZ + 0.22, c: 0x6b4426 }, { w: WA + 1.3, h: 0.22, d: 0.9, x: WX, y: WY - WH / 2 - 0.45, z: WZ + 0.45, c: 0x7a5030 }]));
    const NL = 120, lp = new Float32Array(NL * 6), lluvia = [];
    for (let i = 0; i < NL; i++) lluvia.push({ x: WX - WA / 2 + r() * WA, y: WY - WH / 2 + r() * WH, v: 7 + r() * 4 });
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
    const lineas = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xbcd4ff, transparent: true, opacity: 0.6 })); lineas.frustumCulled = false; g.add(lineas);
    const gotas = []; for (let i = 0; i < 6; i++) { const s = sprite(0xcfe2ff, 0.25, 0.7, [0, 0, WZ + 0.26]); g.add(s); gotas.push({ s: s, x: WX - WA / 2 + 0.5 + i * 1.1, y: WY + r() * 3, v: 0.3 + r() * 0.5 }); }
    // tablero de corcho con fotos, alfileres e hilo rojo
    {
        const CX = -7.9, CY = 6.5, CZ = -9.45;
        const cor = lienzo(256, 192), ct = cor.getContext("2d"); ct.fillStyle = "#b07d4a"; ct.fillRect(0, 0, 256, 192);
        for (let i = 0; i < 700; i++) { ct.fillStyle = "rgba(" + (80 + r() * 60 | 0) + "," + (50 + r() * 40 | 0) + ",20," + (0.15 + r() * 0.3) + ")"; ct.fillRect(r() * 256, r() * 192, 2 + r() * 3, 2 + r() * 3); }
        const tabla = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), new THREE.MeshStandardMaterial({ map: texDe(cor, true), roughness: 1 })); tabla.position.set(CX, CY, CZ + 0.05); g.add(tabla);
        g.add(cajasV([{ w: 5.9, h: 0.2, d: 0.25, x: CX, y: CY + 2.2, z: CZ + 0.1, c: 0x6b4426 }, { w: 5.9, h: 0.2, d: 0.25, x: CX, y: CY - 2.2, z: CZ + 0.1, c: 0x6b4426 }, { w: 0.2, h: 4.4, d: 0.25, x: CX - 2.9, y: CY, z: CZ + 0.1, c: 0x6b4426 }, { w: 0.2, h: 4.4, d: 0.25, x: CX + 2.9, y: CY, z: CZ + 0.1, c: 0x6b4426 }]));
        const pines = [[-2.0, 1.2], [-0.6, 1.4], [1.1, 1.0], [2.0, 0.2], [1.3, -1.2], [-0.2, -1.0], [-1.7, -0.6]], cols = [0xfff1c9, 0xd7f0ff, 0xffe0e0, 0xe6ffd9];
        pines.forEach(function (p, i) {
            const f = malla(new THREE.PlaneGeometry(0.95, 0.78), new THREE.MeshStandardMaterial({ color: cols[i % 4], roughness: 0.9 }), false, true); f.position.set(CX + p[0], CY + p[1] - 0.15, CZ + 0.09); f.rotation.z = (r() - 0.5) * 0.25; g.add(f);
            const im = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), new THREE.MeshBasicMaterial({ color: [0x4c6ef5, 0xf06595, 0x22b8cf, 0x845ef7][i % 4] })); im.position.set(CX + p[0], CY + p[1] - 0.12, CZ + 0.095); g.add(im);
            const pin = malla(geoEsf(), new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.3 }), false, false); pin.scale.setScalar(0.07); pin.position.set(CX + p[0], CY + p[1] + 0.3, CZ + 0.14); g.add(pin);
        });
        const pts = pines.map(function (p) { return new THREE.Vector3(CX + p[0], CY + p[1] + 0.3, CZ + 0.16); });
        W.hilo = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.concat([pts[0]])), new THREE.LineBasicMaterial({ color: 0xff3b3b })); g.add(W.hilo);
        const nota = malla(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0xfff176 }), false, false); nota.position.set(CX - 0.1, CY - 0.1, CZ + 0.1); nota.rotation.z = 0.12; g.add(nota); W.nota = nota;
    }
    // archivadores, perchero con gabardina y planta
    g.add(cajasV([{ w: 1.9, h: 4.3, d: 1.5, x: -13.7, y: 2.15, z: -8.6, c: 0x3c5a49 }, { w: 1.9, h: 4.3, d: 1.5, x: -11.7, y: 2.15, z: -8.6, c: 0x35523f },
        { w: 1.7, h: 0.9, d: 0.1, x: -13.7, y: 0.8, z: -7.8, c: 0x4f7761 }, { w: 1.7, h: 0.9, d: 0.1, x: -13.7, y: 2.0, z: -7.8, c: 0x4f7761 }, { w: 1.7, h: 0.9, d: 0.1, x: -13.7, y: 3.2, z: -7.8, c: 0x4f7761 },
        { w: 1.7, h: 0.9, d: 0.1, x: -11.7, y: 0.8, z: -7.8, c: 0x4a6f58 }, { w: 1.7, h: 0.9, d: 0.1, x: -11.7, y: 2.0, z: -7.8, c: 0x4a6f58 }, { w: 1.7, h: 0.9, d: 0.1, x: -11.7, y: 3.2, z: -7.8, c: 0x4a6f58 },
        { w: 0.5, h: 0.1, d: 0.12, x: -13.7, y: 0.8, z: -7.72, c: 0xe3cb7e }, { w: 0.5, h: 0.1, d: 0.12, x: -13.7, y: 2.0, z: -7.72, c: 0xe3cb7e }, { w: 0.5, h: 0.1, d: 0.12, x: -13.7, y: 3.2, z: -7.72, c: 0xe3cb7e },
        { w: 0.5, h: 0.1, d: 0.12, x: -11.7, y: 0.8, z: -7.72, c: 0xe3cb7e }, { w: 0.5, h: 0.1, d: 0.12, x: -11.7, y: 2.0, z: -7.72, c: 0xe3cb7e }, { w: 0.5, h: 0.1, d: 0.12, x: -11.7, y: 3.2, z: -7.72, c: 0xe3cb7e }]));
    {
        const RX = 13.6, RZ = -8.3, pal = malla(fusionar([{ g: new THREE.CylinderGeometry(0.08, 0.1, 5.6, 8), p: [RX, 2.8, RZ], c: 0x6b4426 }, { g: new THREE.CylinderGeometry(0.55, 0.6, 0.16, 12), p: [RX, 0.08, RZ], c: 0x4a2f1c },
            { g: new THREE.BoxGeometry(1.5, 0.08, 0.08), p: [RX, 5.5, RZ], c: 0x6b4426 }, { g: new THREE.BoxGeometry(0.08, 0.08, 1.5), p: [RX, 5.4, RZ], c: 0x6b4426 },
            { g: new THREE.ConeGeometry(0.9, 3.3, 7), p: [RX - 0.1, 3.7, RZ + 0.35], c: 0xb89a6a }, { g: new THREE.CylinderGeometry(0.7, 0.7, 0.05, 12), p: [RX + 0.1, 5.72, RZ], c: 0x6d4520 }, { g: new THREE.CylinderGeometry(0.32, 0.38, 0.32, 10), p: [RX + 0.1, 5.9, RZ], c: 0x6d4520 }]), matV(), true, true); g.add(pal);
    }
    // el kit low-poly: plantas en macetas y utilería de la oficina
    const H = nuevoHorno(W, g);
    [[13.2, 2.6], [-14.2, 1.4], [-3.5, -8.7]].forEach(function (p, i) { g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.62, 0.45, 0.8, 8), p: [p[0], 0.4, p[1]], c: 0x9a4d2a }]), matV(), true, true)); H.poner(VG + (i === 1 ? "arbusto" : "platanera"), p[0], 0.75, p[1], r() * TAU, 2.5 + r() * 0.8, { cerca: true, tinte: 0x9fc8a0 }); });
    H.hornear().catch(function (e) { console.warn("[Radar] central", e); });
    // el escritorio: tablero, frente con cajones, tapete verde, bandeja de pistas
    {
        const Y = 1.5;
        g.add(cajasV([{ w: 19.6, h: 0.32, d: 11.6, x: 0, y: Y - 0.16, z: -0.4, c: 0x4a2f1c }, { w: 19.0, h: 1.3, d: 0.3, x: 0, y: 0.65, z: 5.2, c: 0x3b2514 }, { w: 0.4, h: 1.3, d: 11.2, x: -9.4, y: 0.65, z: -0.4, c: 0x3b2514 }, { w: 0.4, h: 1.3, d: 11.2, x: 9.4, y: 0.65, z: -0.4, c: 0x3b2514 },
            { w: 5.4, h: 0.9, d: 0.12, x: -6.4, y: 0.75, z: 5.4, c: 0x5a3a22 }, { w: 5.4, h: 0.9, d: 0.12, x: 0, y: 0.75, z: 5.4, c: 0x5a3a22 }, { w: 5.4, h: 0.9, d: 0.12, x: 6.4, y: 0.75, z: 5.4, c: 0x5a3a22 },
            { w: 0.7, h: 0.12, d: 0.14, x: -6.4, y: 0.95, z: 5.5, c: 0xe3cb7e }, { w: 0.7, h: 0.12, d: 0.14, x: 0, y: 0.95, z: 5.5, c: 0xe3cb7e }, { w: 0.7, h: 0.12, d: 0.14, x: 6.4, y: 0.95, z: 5.5, c: 0xe3cb7e },
            { w: 19.9, h: 0.06, d: 0.1, x: 0, y: Y + 0.01, z: 5.35, c: 0xe3cb7e }, { w: 15.4, h: 0.04, d: 7.6, x: 0, y: Y + 0.02, z: 0.6, c: 0x1f5a3a }]));
        // bandeja de pistas (madera con fieltro rojo y filete dorado)
        const B = D.bandeja;
        g.add(cajasV([{ w: 15.8, h: 0.2, d: 4.4, x: 0, y: B.y - 0.12, z: B.z, c: 0x5a3a22 }, { w: 15.8, h: 0.34, d: 0.2, x: 0, y: B.y - 0.04, z: B.z + 2.2, c: 0x6b4426 }, { w: 15.8, h: 0.3, d: 0.2, x: 0, y: B.y - 0.06, z: B.z - 2.2, c: 0x6b4426 }, { w: 0.2, h: 0.3, d: 4.4, x: -7.9, y: B.y - 0.06, z: B.z, c: 0x6b4426 }, { w: 0.2, h: 0.3, d: 4.4, x: 7.9, y: B.y - 0.06, z: B.z, c: 0x6b4426 },
            { w: 15.0, h: 0.06, d: 3.8, x: 0, y: B.y - 0.02, z: B.z, c: 0x8a2433 }, { w: 15.0, h: 0.02, d: 0.06, x: 0, y: B.y + 0.02, z: B.z + 1.9, c: 0xe3cb7e }, { w: 15.0, h: 0.02, d: 0.06, x: 0, y: B.y + 0.02, z: B.z - 1.9, c: 0xe3cb7e }].concat(B.xs.slice(0, 3).map(function (x, i) { return { w: 0.07, h: 0.06, d: 3.4, x: (x + B.xs[i + 1]) / 2, y: B.y + 0.02, z: B.z, c: 0xe3cb7e }; }))));
        // lámpara de escritorio verde, taza humeante, teléfono, papeles y lupa
        g.add(cajasV([{ w: 0.9, h: 0.14, d: 0.9, x: 7.9, y: Y + 0.07, z: -3.6, c: 0xe3cb7e }, { w: 0.14, h: 1.5, d: 0.14, x: 7.9, y: Y + 0.82, z: -3.6, c: 0xe3cb7e }, { w: 1.3, h: 0.5, d: 0.8, x: 7.6, y: Y + 1.65, z: -3.4, c: 0x1f7a4a },
            { w: 0.9, h: 0.3, d: 0.9, x: -8.4, y: Y + 0.15, z: -4.0, c: 0x222733 }, { w: 1.2, h: 0.12, d: 0.34, x: -8.4, y: Y + 0.4, z: -4.0, c: 0x15171f },
            { w: 0.9, h: 0.1, d: 1.2, x: 8.4, y: Y + 0.06, z: 0.6, c: 0xf4efe0 }, { w: 0.9, h: 0.06, d: 1.2, x: 8.5, y: Y + 0.14, z: 0.7, c: 0xe9e2cf }]));
        g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.36, 0.3, 0.6, 12), p: [8.6, Y + 0.3, 2.2], c: 0xf2f2f2 }]), matV(), true, true));
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.66), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })); lamp.position.set(7.6, Y + 1.5, -3.4); g.add(lamp);
        const pl = new THREE.PointLight(0xffc873, 34, 11, 2); pl.position.set(7.4, Y + 1.5, -3.2); g.add(pl); luces.push(pl); W.luzEscritorio = pl;
        g.add(sprite(0xffc873, 3.4, 0.5, [7.6, Y + 1.5, -3.4]));
        W.vapor = motas(14, [8.4, Y + 0.7, 2.0, 8.8, Y + 2.2, 2.4], 0xe8f0ff, 0.28, 0.5); g.add(W.vapor.pts);
        W.rincon = Y;
    }
    // lámpara colgante (cuyo foco sigue a la tarjeta que toca el niño)
    const pend = new THREE.Group(); pend.position.set(-8.6, 14.4, 0.4); g.add(pend);
    pend.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.04, 0.04, 5.6, 6), p: [0, -2.8, 0], c: 0x222733 }]), matV(), false, false));
    const pantalla = new THREE.Group(); pantalla.position.y = -5.6; pend.add(pantalla);
    pantalla.add(malla(new THREE.ConeGeometry(1.2, 0.95, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f9e6a, roughness: 0.4, side: THREE.DoubleSide, metalness: 0.2 }), true, false));
    const bulbo = new THREE.Mesh(geoEsf(), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false })); bulbo.scale.setScalar(0.3); bulbo.position.y = -0.18; pantalla.add(bulbo);
    pantalla.add(sprite(0xffe9a8, 4.4, 0.6, [0, -0.3, 0]));
    pantalla.children[0].position.y = 0.2;
    const foco = new THREE.SpotLight(0xfff0c8, 120, 24, 0.5, 0.6, 1.3); foco.position.set(-8.6, 9, 0.4); foco.target.position.set(0, D.bandeja.y, D.bandeja.z); g.add(foco, foco.target); luces.push(foco); W.foco = foco;
    W.focoCentro = V(0, D.bandeja.y, D.bandeja.z); W.focoT = W.focoCentro.clone(); W.focoActual = W.focoCentro.clone();
    // ventilador de techo
    const vent = new THREE.Group(); vent.position.set(6.4, 11.2, -4.2); g.add(vent);
    vent.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.06, 0.06, 3.3, 6), p: [0, 1.65, 0], c: 0x3b2514 }, { g: new THREE.CylinderGeometry(0.55, 0.45, 0.4, 12), p: [0, 0, 0], c: 0xb8860b }]), matV(), true, false));
    const aspas = new THREE.Group(); aspas.position.y = -0.1; vent.add(aspas);
    for (let i = 0; i < 4; i++) { const a = malla(fusionar([{ g: new THREE.BoxGeometry(2.4, 0.07, 0.7), p: [1.6, 0, 0], c: i % 2 ? 0x6b4426 : 0x7a5030 }]), matV(), true, false); a.rotation.y = i * Math.PI / 2; a.rotation.z = 0.08; aspas.add(a); }
    // luces
    const hemi = new THREE.HemisphereLight(0x6f80d8, 0x2a1a10, 1.05); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xffe2b0, 1.4); sol.position.set(5, 12, 9); sol.target.position.set(0, 1, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    const rel = new THREE.PointLight(0x9fb4ff, 0, 40, 1.6); rel.position.set(WX, WY, WZ + 2); g.add(rel); luces.push(rel);
    W.luces = luces;

    let vFan = 1, lluviaK = 1, relam = 6, relT = 0, relN = 0, sway = 0, nube = 0;
    W.mirarA = function (p) { if (p) { W.focoT.copy(p); nube = 2.4; } else W.focoT.copy(W.focoCentro); };
    W.on = function (n) {
        if (n === "acierto") { vFan = 4.5; sway = 1; }
        else if (n === "casi" || n === "otro") { lluviaK = 2.6; relam = 0.15; sway = 0.6; }
    };
    const col = new THREE.Color();
    W.tick = function (dt, t) {
        const v = E.viv; vFan = Math.max(1 + v.fiesta * 2.5 + v.exc, vFan - dt * 0.7); lluviaK = Math.max(1, lluviaK - dt * 0.6); sway = Math.max(0, sway - dt * 0.5); nube = Math.max(0, nube - dt);
        aspas.rotation.y += dt * 2.6 * vFan;
        pend.rotation.z = Math.sin(t * 0.8) * (0.025 + sway * 0.05); pend.rotation.x = Math.cos(t * 0.6) * 0.012;
        W.focoActual.lerp(W.focoT, Math.min(1, dt * 4)); foco.target.position.copy(W.focoActual); if (nube <= 0) W.focoT.copy(W.focoCentro);
        foco.intensity = 110 + Math.sin(t * 13) * 3 + v.fiesta * 40; bulbo.material.color.setHSL(0.12, 0.9, 0.82 + 0.05 * Math.sin(t * 13));
        // lluvia: rayas que caen por la ventana
        for (let i = 0; i < NL; i++) {
            const q = lluvia[i]; q.y -= q.v * dt * lluviaK; q.x -= q.v * 0.12 * dt * lluviaK;
            if (q.y < WY - WH / 2 || q.x < WX - WA / 2) { q.y = WY + WH / 2 - r() * 0.5; q.x = WX - WA / 2 + r() * WA; }
            lp[i * 6] = q.x; lp[i * 6 + 1] = q.y; lp[i * 6 + 2] = WZ + 0.18; lp[i * 6 + 3] = q.x + 0.05; lp[i * 6 + 4] = q.y + 0.42; lp[i * 6 + 5] = WZ + 0.18;
        }
        lg.attributes.position.needsUpdate = true;
        gotas.forEach(function (q) { q.y -= q.v * dt; if (q.y < WY - WH / 2) q.y = WY + WH / 2; q.s.position.set(q.x, q.y, WZ + 0.26); });
        // relámpagos de vez en cuando
        relam -= dt; if (relam < 0) { relam = 7 + Math.random() * 7; relT = 0.5; relN = 2; }
        let fl = 0; if (relT > 0) { relT -= dt; fl = relT > 0.3 ? 1 : relT > 0.22 ? 0 : relT > 0.1 ? 0.8 : 0; }
        ciudad.material.color.setScalar(1 + fl * 2.2); rel.intensity = fl * 120;
        // el hilo rojo vibra apenas; la nota se mueve con el aire del ventilador
        W.nota.rotation.z = 0.12 + Math.sin(t * 2.2 * vFan) * 0.04;
        W.hilo.material.color.setHSL(0.0, 0.9, 0.5 + 0.05 * Math.sin(t * 3));
        // vapor de la taza
        const p = W.vapor.p; for (let i = 0; i < W.vapor.n; i++) { p[i * 3 + 1] += (0.45 + (i % 4) * 0.12) * dt; p[i * 3] += Math.sin(t * 1.5 + i) * 0.12 * dt; if (p[i * 3 + 1] > W.rincon + 2.2) p[i * 3 + 1] = W.rincon + 0.7; }
        W.vapor.pts.geometry.attributes.position.needsUpdate = true;
        W.luzEscritorio.intensity = 34 + Math.sin(t * 17) * 1.2 - v.fiesta * 0;
        col.copy(v.lamp.c); void col;
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}
function V(x, y, z) { return new THREE.Vector3(x, y, z); }
function geoEsf() { return unicoG("esf", function () { return new THREE.SphereGeometry(1, 12, 8); }); }
const _G = new Map();
function unicoG(k, f) { if (!_G.has(k)) { const o = f(); o.userData = { compartido: true }; _G.set(k, o); } return _G.get(k); }

// ======================================================================================================================
// 1. LA AZOTEA DE LA ANTENA (de noche, con la ciudad y la antena parabólica gigante)
// ======================================================================================================================

function mundoAzotea(E) {
    const D = DISP[1], g = new THREE.Group(), r = azar(47), W = { grupo: g, cam: D.cam };
    W.fog = new THREE.Fog(0x1a1a4a, 40, 150); W.fondo = C(0x0a0c2c);
    const luces = [];
    g.add(cielo([[0, "#6a58b0"], [0.12, "#3a3690"], [0.35, "#171a58"], [1, "#070a2a"]], "#0a0820"));
    const est = motas(300, [-80, 8, -100, 80, 60, -60], 0xffffff, 0.5, 0.95); g.add(est.pts);
    const luna = new THREE.Mesh(new THREE.SphereGeometry(4.4, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, toneMapped: false })); luna.position.set(-24, 24, -96); g.add(luna);
    const lunaH = sprite(0xcfe0ff, 46, 0.5, [-24, 24, -96]); lunaH.material.fog = false; g.add(lunaH);
    // la azotea: suelo de membrana con juntas, parapeto alrededor y tarima del radar
    {
        const c = lienzo(512, 512), x = c.getContext("2d"); x.fillStyle = "#4a4f66"; x.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 900; i++) { x.fillStyle = "rgba(" + (r() < 0.5 ? "255,255,255" : "0,0,0") + "," + (0.04 + r() * 0.06) + ")"; x.fillRect(r() * 512, r() * 512, 2 + r() * 4, 2 + r() * 4); }
        x.strokeStyle = "rgba(20,24,50,0.7)"; x.lineWidth = 5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke(); }
        const t = texDe(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 4);
        const suelo = new THREE.Mesh(new THREE.BoxGeometry(46, 0.6, 34), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); suelo.position.set(0, -0.3, -4); suelo.receiveShadow = true; g.add(suelo);
    }
    g.add(cajasV([{ w: 46, h: 1.3, d: 0.8, x: 0, y: 0.65, z: -20.8, c: 0x5a5f7a }, { w: 0.8, h: 1.3, d: 34, x: -23, y: 0.65, z: -4, c: 0x5a5f7a }, { w: 0.8, h: 1.3, d: 34, x: 23, y: 0.65, z: -4, c: 0x5a5f7a },
        { w: 46.4, h: 0.2, d: 1.1, x: 0, y: 1.35, z: -20.8, c: 0x8a90ac }, { w: 1.1, h: 0.2, d: 34.4, x: -23, y: 1.35, z: -4, c: 0x8a90ac }, { w: 1.1, h: 0.2, d: 34.4, x: 23, y: 1.35, z: -4, c: 0x8a90ac },
        { w: 11.2, h: 0.6, d: 4.4, x: 0, y: 0.3, z: -4.2, c: 0x3a4478 }, { w: 11.4, h: 0.1, d: 0.5, x: 0, y: 0.62, z: -2.2, c: 0xffd43b },
        { w: 9.4, h: 0.6, d: 2.6, x: 0, y: 0.3, z: D.mando.z, c: 0x2a3263 }, { w: 9.6, h: 0.1, d: 0.4, x: 0, y: 0.62, z: D.mando.z + 1.2, c: 0xffd43b }], { roughness: 0.8 }));
    // pedestales de los objetos con anillo de luz
    W.anillos = [];
    D.slots.forEach(function (s, k) {
        g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(1.2, 1.35, 0.45, 14), p: [s[0], 0.22, s[2]], c: 0x59608a }, { g: new THREE.CylinderGeometry(1.05, 1.05, 0.08, 14), p: [s[0], 0.48, s[2]], c: 0x8a92c0 }]), matV(), true, true));
        const an = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0x45e0ff, transparent: true, opacity: 0.35, toneMapped: false })); an.rotation.x = Math.PI / 2; an.position.set(s[0], 0.52, s[2]); g.add(an);
        const gl = sprite(0x45e0ff, 4, 0.12, [s[0], 0.6, s[2]]); g.add(gl); W.anillos.push({ m: an, glow: gl, v: 0 });
    });
    // utilería de la azotea: tanques de agua, chimeneas, aire acondicionado, mástiles con luces rojas y tendedero
    {
        const piezas = [];
        [[-13.5, -11.2], [-17.2, -9.2]].forEach(function (p) { piezas.push({ g: new THREE.CylinderGeometry(1.7, 1.7, 2.4, 14), p: [p[0], 3.2, p[1]], c: 0x8a6a4a }, { g: new THREE.ConeGeometry(1.9, 0.9, 14), p: [p[0], 4.85, p[1]], c: 0x6b4a30 }, { g: new THREE.BoxGeometry(0.2, 2.1, 0.2), p: [p[0] - 1.2, 1.05, p[1] - 1.2], c: 0x4a4f66 }, { g: new THREE.BoxGeometry(0.2, 2.1, 0.2), p: [p[0] + 1.2, 1.05, p[1] - 1.2], c: 0x4a4f66 }, { g: new THREE.BoxGeometry(0.2, 2.1, 0.2), p: [p[0] - 1.2, 1.05, p[1] + 1.2], c: 0x4a4f66 }, { g: new THREE.BoxGeometry(0.2, 2.1, 0.2), p: [p[0] + 1.2, 1.05, p[1] + 1.2], c: 0x4a4f66 }); });
        [[-6.2, -14.5], [3.2, -15.5]].forEach(function (p) { piezas.push({ g: new THREE.BoxGeometry(1.5, 3.8, 1.5), p: [p[0], 1.9, p[1]], c: 0x9a5a3a }, { g: new THREE.BoxGeometry(1.9, 0.3, 1.9), p: [p[0], 3.95, p[1]], c: 0x6a6f8a }); });
        [[-14.5, -3.6], [15.8, -12.6]].forEach(function (p) { piezas.push({ g: new THREE.BoxGeometry(2.6, 1.5, 1.8), p: [p[0], 0.75, p[1]], c: 0xc9cfe0 }); });
        [[-17, -15.5, 9], [18.5, -13.5, 8]].forEach(function (p) { piezas.push({ g: new THREE.CylinderGeometry(0.1, 0.16, p[2], 6), p: [p[0], p[2] / 2, p[1]], c: 0x8a90ac }, { g: new THREE.BoxGeometry(2.2, 0.09, 0.09), p: [p[0], p[2] - 1.2, p[1]], c: 0x8a90ac }, { g: new THREE.BoxGeometry(1.4, 0.09, 0.09), p: [p[0], p[2] - 2.4, p[1]], c: 0x8a90ac }); });
        g.add(malla(fusionar(piezas), matV(), true, true));
        W.ventis = [[-14.5, 1.52, -2.7], [15.8, 1.52, -11.7]].map(function (p) { const v = malla(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x6a708a, roughness: 0.5 }), false, false); v.position.set(p[0], p[1], p[2]); g.add(v); const asp = malla(geoCaja(1.1, 0.05, 0.16), new THREE.MeshStandardMaterial({ color: 0x20243a }), false, false); asp.position.set(p[0], p[1] + 0.07, p[2]); g.add(asp); return asp; });
        W.rojas = [[-17, 9.2, -15.5], [18.5, 8.2, -13.5]].map(function (p) { const l = new THREE.Mesh(geoEsf(), new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false })); l.scale.setScalar(0.22); l.position.set(p[0], p[1], p[2]); g.add(l); const s = sprite(0xff3b3b, 2.4, 0.6, p); g.add(s); return { l: l, s: s }; });
        W.humo = motas(40, [-6.9, 4.2, -15.2, -5.5, 8, -13.8], 0x9aa0c0, 0.9, 0.35); g.add(W.humo.pts);
    }
    // ciudad a lo lejos: edificios con ventanas que se encienden y apagan, faros que cruzan el cielo
    const edif = [], NV = 420; let nW = 0; const vent = [];
    for (let i = 0; i < 52; i++) {
        const x = -62 + i * 2.4 + (r() - 0.5) * 2, z = -26 - r() * 24, w = 3.2 + r() * 4.2, h = 6 + r() * 20 * (0.6 + 0.4 * Math.abs(Math.sin(i * 0.7))), d = 3 + r() * 3, cc = [0x1b2050, 0x232a62, 0x161a44][i % 3];
        edif.push({ g: new THREE.BoxGeometry(w, h, d), p: [x, h / 2 - 1, z], c: cc });
        for (let wy = 1.2; wy < h - 1; wy += 1.5) for (let wx = -w / 2 + 0.6; wx < w / 2 - 0.4; wx += 1.1) if (nW < NV && r() < 0.5) { vent.push({ x: x + wx, y: wy - 1, z: z + d / 2 + 0.03, on: r() < 0.55, t: r() * 8 }); nW++; }
    }
    g.add(new THREE.Mesh(fusionar(edif), matV({ roughness: 1, emissive: 0x0a0c26, emissiveIntensity: 0.5 })));
    const imV = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.75), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), nW); imV.frustumCulled = false;
    const Mv = new THREE.Matrix4(), cV = new THREE.Color();
    vent.forEach(function (q, i) { Mv.makeTranslation(q.x, q.y, q.z); imV.setMatrixAt(i, Mv); imV.setColorAt(i, cV.setHex(q.on ? (r() < 0.8 ? 0xffd27a : 0x9fe8ff) : 0x10132e)); });
    g.add(imV);
    W.faros = [[-28, 2, -34, 0.6], [30, 4, -40, -0.5]].map(function (p, i) { const gr = new THREE.Group(); gr.position.set(p[0], p[1], p[2]); const cono = luzCono(0xcfe6ff, 0.2, 3.6, 70, 0.1); cono.position.y = 35; gr.add(cono); gr.add(sprite(0xcfe6ff, 5, 0.7)); gr.rotation.z = p[3]; g.add(gr); return { g: gr, f: i * 2, base: p[3] }; });
    const H = nuevoHorno(W, g);
    H.hornear().catch(function (e) { console.warn("[Radar] azotea", e); });
    // la antena parabólica gigante (a la derecha): torre, plato que gira y haz de luz
    {
        const A = D.antena.pos, torre = [];
        torre.push({ g: new THREE.CylinderGeometry(1.2, 1.5, 0.8, 8), p: [A[0], 0.4, A[2]], c: 0x6a708a });
        [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(function (o) { torre.push({ g: new THREE.CylinderGeometry(0.07, 0.12, D.antena.alto, 6), p: [A[0] + o[0], D.antena.alto / 2 + 0.4, A[2] + o[1]], c: 0x9aa3c0 }); });
        for (let y = 1.2; y < D.antena.alto; y += 1.3) { torre.push({ g: new THREE.BoxGeometry(1.7, 0.07, 0.07), p: [A[0], y + 0.4, A[2] - 0.8], c: 0x9aa3c0 }, { g: new THREE.BoxGeometry(1.7, 0.07, 0.07), p: [A[0], y + 0.4, A[2] + 0.8], c: 0x9aa3c0 }, { g: new THREE.BoxGeometry(0.07, 0.07, 1.7), p: [A[0] - 0.8, y + 0.4, A[2]], c: 0x9aa3c0 }, { g: new THREE.BoxGeometry(0.07, 0.07, 1.7), p: [A[0] + 0.8, y + 0.4, A[2]], c: 0x9aa3c0 }); }
        g.add(malla(fusionar(torre), matV({ metalness: 0.4, roughness: 0.5 }), true, true));
        const piv = new THREE.Group(); piv.position.set(A[0], D.antena.alto + 0.9, A[2]); g.add(piv); W.pivote = piv;
        const cuello = malla(new THREE.CylinderGeometry(0.5, 0.7, 0.8, 12), matMetal(0x8a92b0), true, false); cuello.position.y = -0.4; piv.add(cuello);
        const inner = new THREE.Group(); piv.add(inner); W.inner = inner;
        const plato = malla(new THREE.SphereGeometry(3.1, 28, 10, 0, TAU, 0, 0.95), new THREE.MeshStandardMaterial({ color: 0xeef1fb, roughness: 0.28, metalness: 0.55, side: THREE.DoubleSide, envMapIntensity: 1.3 }), true, false); plato.rotation.x = -Math.PI / 2; plato.position.z = -0.6; inner.add(plato);
        const aroP = malla(new THREE.TorusGeometry(1.92, 0.1, 6, 36), matMetal(0xc9d3ea), false, false); aroP.position.z = 0.95; inner.add(aroP);
        const brazo = malla(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), matMetal(0xc9d3ea), false, false); brazo.rotation.x = Math.PI / 2; brazo.position.z = 0.7; inner.add(brazo);
        const feed = malla(new THREE.SphereGeometry(0.26, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff5a5a, toneMapped: false }), false, false); feed.position.z = 2.0; inner.add(feed); W.feed = feed;
        inner.add(sprite(0x7de8ff, 3.2, 0.35, [0, 0, 1.6]));
        const haz = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.14, 1, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x7de8ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); haz.rotation.x = Math.PI / 2; haz.renderOrder = 5; inner.add(haz); W.haz = haz;
        W.punta = function () { return feed.getWorldPosition(new THREE.Vector3()); };
        W.apuntar = function (p) {
            const o = piv.position, dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, h = Math.hypot(dx, dz);
            piv.rotation.y = Math.atan2(dx, dz); inner.rotation.x = Math.atan2(-dy, h);
            const L = Math.max(1, Math.hypot(dx, dy, dz) - 2.1); haz.scale.set(1, L, 1); haz.position.z = 2.0 + L / 2;
            W.luzHaz.position.copy(p);
        };
    }
    function matMetal(c) { return matCache("met" + c, function () { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.75, envMapIntensity: 1.2 }); }); }
    W.luzHaz = new THREE.PointLight(0x7de8ff, 26, 10, 2); g.add(W.luzHaz); luces.push(W.luzHaz);
    // nubes y palomas del kit
    const NN = 8, nubes = [];
    for (let i = 0; i < NN; i++) nubes.push({ x: -80 + r() * 160, y: 12 + r() * 14, z: -45 - r() * 40, k: 2.6 + r() * 3, v: 0.25 + r() * 0.35, ry: r() * TAU });
    const hNub = dinam(W, g, RK + "nube", NN, { color: true });
    const NP = 5, pal = [];
    for (let i = 0; i < NP; i++) pal.push({ x: -9 + i * 4.4 + (r() - 0.5), y: 1.5, z: -20.5, f: r() * 6, vuelo: 0, esp: 4 + r() * 10, a: 0 });
    const hPal = dinam(W, g, AV + "ave_azul", NP, { esc: true, color: true, alListo: function (h) { for (let i = 0; i < NP; i++) h.tinte(i, 0xbfc5d6); } });
    const hemi = new THREE.HemisphereLight(0x8fa0f0, 0x2a2a52, 1.0); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xbfd0ff, 1.5); sol.position.set(-8, 14, 10); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    W.luces = luces;

    let giro = 0, voz = 0, sacudida = 0, nubesOk = false, palOk = false;
    W.on = function (n, dato) {
        if (n === "perilla") { giro = 1.4; sacudida = 1; for (let i = 0; i < 18; i++) { const q = vent[(Math.random() * vent.length) | 0]; if (q) { q.on = true; q.t = 2 + Math.random() * 4; } } }
        if (n === "acierto") { voz = 3; giro = 2; }
        if (n === "casi" || n === "otro") { voz = 1.5; }
        void dato;
    };
    W.tick = function (dt, t) {
        const v = E.viv, vel = 1 + v.exc + v.fiesta * 2 + giro * 0.5;
        giro = Math.max(0, giro - dt); voz = Math.max(0, voz - dt); sacudida = Math.max(0, sacudida - dt * 2);
        // ventanas
        let cambio = false;
        for (let i = 0; i < nW; i++) { const q = vent[i]; q.t -= dt * vel; if (q.t < 0) { q.on = !q.on; q.t = 2 + Math.random() * 9; imV.setColorAt(i, cV.setHex(q.on ? (Math.random() < 0.8 ? 0xffd27a : 0x9fe8ff) : 0x10132e)); cambio = true; } }
        if (cambio && imV.instanceColor) imV.instanceColor.needsUpdate = true;
        W.faros.forEach(function (f, i) { f.g.rotation.z = f.base + Math.sin(t * 0.35 * vel + f.f) * 0.55; f.g.rotation.x = Math.sin(t * 0.21 + f.f * 2) * 0.2 + (i ? 0.1 : -0.1); });
        W.rojas.forEach(function (q, i) { const on = Math.sin(t * 2.4 + i * 2) > 0; q.l.material.color.setHex(on ? 0xff3b3b : 0x3a0a0a); q.s.material.opacity = on ? 0.6 : 0.05; });
        W.ventis.forEach(function (a, i) { a.rotation.y += dt * (i ? 6 : -7) * vel; });
        // la antena: parpadeo del alimentador y haz que respira
        W.feed.material.color.setHex(Math.sin(t * 7) > 0 ? 0xff5a5a : 0x5a1010);
        W.haz.material.opacity = 0.16 + 0.07 * Math.sin(t * 5) + voz * 0.05 + giro * 0.04;
        W.luzHaz.intensity = 24 + 6 * Math.sin(t * 9) + voz * 10;
        W.anillos.forEach(function (a, i) { a.v = lerp(a.v, a.objetivo || 0, Math.min(1, dt * 8)); a.m.material.opacity = 0.3 + 0.1 * Math.sin(t * 2 + i) + a.v * 0.65; a.glow.material.opacity = 0.1 + a.v * 0.5; a.m.scale.setScalar(1 + a.v * 0.12 + Math.sin(t * 3 + i) * 0.015); });
        est.pts.material.opacity = 0.8 + 0.15 * Math.sin(t * 2.7);
        const pH = W.humo.p; for (let i = 0; i < W.humo.n; i++) { pH[i * 3 + 1] += (0.5 + (i % 5) * 0.1) * dt; pH[i * 3] += (0.35 + Math.sin(t * 0.7 + i) * 0.2) * dt; if (pH[i * 3 + 1] > 9) { pH[i * 3 + 1] = 4.2; pH[i * 3] = -6.9 + Math.random() * 1.4; } }
        W.humo.pts.geometry.attributes.position.needsUpdate = true;
        if (hNub.listo) { nubes.forEach(function (n, i) { n.x += n.v * dt * vel; if (n.x > 90) n.x = -90; hNub.set(i, n.x, n.y, n.z, n.ry, n.k); if (!nubesOk) hNub.tinte(i, i % 2 ? 0x8a86c8 : 0xa8a4de); }); nubesOk = true; hNub.flush(); }
        if (hPal.listo) {
            pal.forEach(function (p, i) {
                p.esp -= dt; if (p.vuelo <= 0 && (p.esp < 0 || sacudida > 0.5 && Math.random() < dt * 2)) { p.vuelo = 4 + Math.random() * 2; p.esp = 8 + Math.random() * 10; }
                let x = p.x, y = p.y + Math.abs(Math.sin(t * 3 + p.f)) * 0.04, z = p.z, ry = Math.PI, rz = 0, ey = 1;
                if (p.vuelo > 0) { p.vuelo -= dt; const u = 1 - p.vuelo / 5, a = u * TAU; x = p.x + Math.sin(a) * 6; z = p.z + 4 - Math.cos(a) * 5; y = p.y + 1 + Math.sin(u * Math.PI) * 5; ry = Math.atan2(Math.cos(a) * 6, Math.sin(a) * 5); rz = Math.sin(t * 14) * 0.5; ey = 1 + 0.2 * Math.sin(t * 15); if (p.vuelo <= 0) p.vuelo = 0; }
                hPal.set(i, x, y, z, ry, 1.1, 0, rz, 1, ey);
            });
            if (!palOk) palOk = true; hPal.flush();
        }
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}
const _MC = new Map();
function matCache(k, f) { if (!_MC.has(k)) { const m = f(); m.userData = { compartido: true }; _MC.set(k, m); } return _MC.get(k); }

// ======================================================================================================================
// 2. LA SALA DE PRUEBAS (la vitrina de la garra, bombillos de feria y el tubo neumático)
// ======================================================================================================================

function mundoSala(E) {
    const D = DISP[2], V2 = D.vitrina, g = new THREE.Group(), r = azar(59), W = { grupo: g, cam: D.cam };
    W.fog = new THREE.Fog(0x16304a, 34, 120); W.fondo = C(0x0e2236);
    const luces = [];
    g.add(cielo([[0, "#ffb98a"], [0.14, "#8a78c8"], [0.4, "#3a4a98"], [1, "#101a50"]], "#0c1030", 110));
    // piso de baldosas, paredes con ventanales al bosque, techo con riel
    {
        const c = lienzo(256, 256), x = c.getContext("2d"); x.fillStyle = "#2c4a66"; x.fillRect(0, 0, 256, 256); x.fillStyle = "#3a6082"; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
        x.strokeStyle = "rgba(0,0,0,0.35)"; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256); x.beginPath(); x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke();
        const t = texDe(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 9);
        const piso = new THREE.Mesh(new THREE.PlaneGeometry(56, 36), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.15, envMapIntensity: 1.1 })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, -2); piso.receiveShadow = true; g.add(piso);
        const pared = [];
        pared.push({ g: new THREE.BoxGeometry(76, 3.2, 0.6), p: [0, 1.6, -9.6], c: 0x1f4f6b }, { g: new THREE.BoxGeometry(76, 5.5, 0.6), p: [0, 16.2, -9.6], c: 0x1b4560 }, { g: new THREE.BoxGeometry(12, 11, 0.6), p: [0, 8.5, -9.6], c: 0x24607e },
            { g: new THREE.BoxGeometry(7, 11, 0.6), p: [-16.5, 8.5, -9.6], c: 0x24607e }, { g: new THREE.BoxGeometry(7, 11, 0.6), p: [16.5, 8.5, -9.6], c: 0x24607e }, { g: new THREE.BoxGeometry(14, 11, 0.6), p: [-29.5, 8.5, -9.6], c: 0x24607e }, { g: new THREE.BoxGeometry(14, 11, 0.6), p: [29.5, 8.5, -9.6], c: 0x24607e },
            { g: new THREE.BoxGeometry(76, 0.5, 0.9), p: [0, 3.3, -9.4], c: 0xe9c46a });
        g.add(malla(fusionar(pared), matV({ roughness: 0.8 }), false, true));
        g.add(cajasV([{ w: 56, h: 0.5, d: 40, x: 0, y: 14.3, z: -2, c: 0x142e46 }, { w: 0.6, h: 14, d: 40, x: -27, y: 7, z: -2, c: 0x1f4f6b }, { w: 0.6, h: 14, d: 40, x: 27, y: 7, z: -2, c: 0x1f4f6b }]));
        // ventanales: los marcos y el bosque de afuera (kit)
        [[-8.2, 0], [8.2, 0]].forEach(function (p) { g.add(cajasV([{ w: 4.6, h: 0.25, d: 0.5, x: p[0] * 1.0 + (p[0] < 0 ? -4.4 : 4.4), y: 4.2, z: -9.4, c: 0xe9c46a }, { w: 4.6, h: 0.25, d: 0.5, x: p[0] + (p[0] < 0 ? -4.4 : 4.4), y: 13.2, z: -9.4, c: 0xe9c46a }])); });
        const fuera = new THREE.Mesh(new THREE.PlaneGeometry(90, 12), new THREE.MeshBasicMaterial({ color: 0x35604a, fog: false })); fuera.rotation.x = -Math.PI / 2; fuera.position.set(0, 0.02, -45); fuera.scale.set(1, 4, 1); g.add(fuera);
    }
    const H = nuevoHorno(W, g);
    for (let i = 0; i < 16; i++) { const x = -26 + i * 3.4 + r() * 2; if (Math.abs(x) < 11) continue; H.poner(VG + (i % 3 ? "ceiba" : "mango"), x, 0, -16 - r() * 14, r() * TAU, 5 + r() * 4, { tinte: 0xc9a8d8 }); }
    for (let i = 0; i < 14; i++) { const x = -30 + i * 4.4 + r() * 2; if (Math.abs(x) < 11) continue; H.poner(VG + "arbusto", x, 0, -12 - r() * 6, r() * TAU, 1.6 + r() * 1, { tinte: 0xc0d8b0 }); }
    H.poner(RL + "colinas", -20, -0.5, -40, 0.4, 7, { tinte: 0xa88ac8 }); H.poner(RL + "colinas", 24, -0.5, -44, 1.2, 8, { tinte: 0xa88ac8 });
    H.hornear().catch(function (e) { console.warn("[Radar] sala", e); });
    // estanterías con cajas de evidencia (instancias de colores) y lupas gigantes
    {
        const tabl = [], cajas = [];
        [[-14, -9.0], [14, -9.0], [-21, -9.0], [21, -9.0]].forEach(function (p) {
            for (let fila = 0; fila < 3; fila++) {
                const y = 1.2 + fila * 1.9; tabl.push({ g: new THREE.BoxGeometry(5.6, 0.14, 1.1), p: [p[0], y, p[1] + 0.4], c: 0x8a6a4a });
                for (let k = 0; k < 6; k++) { const w = 0.55 + r() * 0.35, h = 0.5 + r() * 0.6; cajas.push({ g: new THREE.BoxGeometry(w, h, 0.8), p: [p[0] - 2.5 + k * 0.95 + (r() - 0.5) * 0.2, y + 0.07 + h / 2, p[1] + 0.4], c: [0xf2c94c, 0x56ccf2, 0xf2994a, 0xbb6bd9, 0x6fcf97, 0xeb5757][(k + fila) % 6] }); }
            }
            tabl.push({ g: new THREE.BoxGeometry(0.14, 6.2, 1.1), p: [p[0] - 2.8, 3.1, p[1] + 0.4], c: 0x6b4a30 }, { g: new THREE.BoxGeometry(0.14, 6.2, 1.1), p: [p[0] + 2.8, 3.1, p[1] + 0.4], c: 0x6b4a30 });
        });
        g.add(malla(fusionar(tabl.concat(cajas)), matV(), true, true));
        W.lupas = [[-10.6, 9.6], [10.6, 9.6]].map(function (p, i) {
            const gr = new THREE.Group(); gr.position.set(p[0], p[1], -9.0); g.add(gr);
            gr.add(malla(new THREE.TorusGeometry(2.0, 0.22, 10, 36), matCache("oroS", function () { return new THREE.MeshStandardMaterial({ color: 0xffc83d, metalness: 0.85, roughness: 0.28 }); }), true, false));
            const cr = new THREE.Mesh(new THREE.CircleGeometry(1.95, 32), new THREE.MeshPhysicalMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.22, roughness: 0.03, clearcoat: 1, depthWrite: false })); gr.add(cr);
            const mg = malla(new THREE.CylinderGeometry(0.2, 0.26, 3.2, 8), matCache("mango", function () { return new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.6 }); }), true, false); mg.position.set(i ? 1.9 : -1.9, -3.0, 0); mg.rotation.z = i ? 0.6 : -0.6; gr.add(mg);
            const gl = sprite(0xffffff, 3.2, 0.35, [-0.5, 0.6, 0.1]); gr.add(gl); return { g: gr, gl: gl, f: i * 2 };
        });
    }
    // el riel del techo con focos que giran
    g.add(cajasV([{ w: 26, h: 0.2, d: 0.3, x: 0, y: 13.4, z: -1.0, c: 0x1c2a3a }]));
    W.focos = [];
    [-10, -5, 0, 5, 10].forEach(function (x, i) {
        const gr = new THREE.Group(); gr.position.set(x, 13.2, -1.0); g.add(gr);
        gr.add(malla(new THREE.CylinderGeometry(0.28, 0.42, 0.7, 10), matCache("foco", function () { return new THREE.MeshStandardMaterial({ color: 0x2a3a52, metalness: 0.6, roughness: 0.4 }); }), false, false));
        const cono = luzCono(0xfff3c8, 0.3, 2.8, 13, 0.07); cono.position.y = -6.8; gr.add(cono); gr.add(sprite(0xfff3c8, 2.2, 0.8, [0, -0.45, 0]));
        W.focos.push({ g: gr, f: i * 1.3, cono: cono });
    });
    // cinta amarilla de precaución en los costados
    {
        const c = lienzo(128, 32), x = c.getContext("2d"); x.fillStyle = "#ffd43b"; x.fillRect(0, 0, 128, 32); x.fillStyle = "#1c1c24"; for (let i = -1; i < 6; i++) { x.beginPath(); x.moveTo(i * 28, 32); x.lineTo(i * 28 + 14, 32); x.lineTo(i * 28 + 30, 0); x.lineTo(i * 28 + 16, 0); x.closePath(); x.fill(); }
        const t = texDe(c, true); t.wrapS = THREE.RepeatWrapping; t.repeat.set(10, 1);
        [-1, 1].forEach(function (s) { const cinta = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 0.5), new THREE.MeshStandardMaterial({ map: t.clone(), side: THREE.DoubleSide, roughness: 0.7 })); cinta.material.map.needsUpdate = true; cinta.position.set(s * 11.6, 1.5, -1.0); cinta.rotation.y = s * 1.1; g.add(cinta);
            g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.1, 0.14, 1.9, 8), p: [s * 8.6, 0.95, 3.2], c: 0xffd43b }, { g: new THREE.CylinderGeometry(0.1, 0.14, 1.9, 8), p: [s * 14.6, 0.95, -5.2], c: 0xffd43b }]), matV(), true, false)); });
    }
    // la tarima del radar y su placa
    g.add(cajasV([{ w: 11.6, h: 1.9, d: 4.8, x: 0, y: 0.95, z: -4.4, c: 0x20435e }, { w: 11.8, h: 0.12, d: 5.0, x: 0, y: 1.9, z: -4.4, c: 0xe9c46a }, { w: 11.4, h: 0.12, d: 0.12, x: 0, y: 1.3, z: -1.95, c: 0x45e0ff }, { w: 11.4, h: 0.08, d: 0.12, x: 0, y: 0.5, z: -1.95, c: 0xffd43b }], { roughness: 0.5 }));
    // LA VITRINA: base, columnas, vidrios, fondo y riel
    const cx = (V2.x0 + V2.x1) / 2, ancho = V2.x1 - V2.x0, prof = V2.z1 - V2.z0, zc = (V2.z0 + V2.z1) / 2;
    g.add(cajasV([{ w: ancho + 0.8, h: V2.piso, d: prof + 0.8, x: cx, y: V2.piso / 2, z: zc, c: 0x1c2f4a }, { w: ancho + 1.0, h: 0.08, d: 0.12, x: cx, y: V2.piso - 0.06, z: V2.z1 + 0.42, c: 0xe9c46a }, { w: ancho + 0.8, h: 0.5, d: 0.5, x: cx, y: V2.riel + 0.7, z: V2.z0 - 0.1, c: 0xe03131 }, { w: ancho + 0.8, h: 0.5, d: 0.5, x: cx, y: V2.riel + 0.7, z: V2.z1 + 0.1, c: 0xe03131 },
        { w: 0.5, h: V2.riel + 0.95 - V2.piso, d: 0.5, x: V2.x0 - 0.2, y: (V2.riel + 0.95 + V2.piso) / 2, z: V2.z0, c: 0xe03131 }, { w: 0.5, h: V2.riel + 0.95 - V2.piso, d: 0.5, x: V2.x1 + 0.2, y: (V2.riel + 0.95 + V2.piso) / 2, z: V2.z0, c: 0xe03131 },
        { w: 0.5, h: V2.riel + 0.95 - V2.piso, d: 0.5, x: V2.x0 - 0.2, y: (V2.riel + 0.95 + V2.piso) / 2, z: V2.z1, c: 0xe03131 }, { w: 0.5, h: V2.riel + 0.95 - V2.piso, d: 0.5, x: V2.x1 + 0.2, y: (V2.riel + 0.95 + V2.piso) / 2, z: V2.z1, c: 0xe03131 },
        { w: ancho, h: 0.14, d: 0.14, x: cx, y: V2.riel + 0.4, z: zc, c: 0xc9d3ea }, { w: ancho - 0.4, h: 0.1, d: 0.1, x: cx, y: V2.riel + 0.2, z: zc - 0.35, c: 0x8a92b0 }], { roughness: 0.45, metalness: 0.2 }));
    {
        const fondo = lienzo(512, 256), x = fondo.getContext("2d"), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#27508a"); gr.addColorStop(1, "#142a52"); x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
        x.strokeStyle = "rgba(160,210,255,0.18)"; x.lineWidth = 2; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 256); x.stroke(); } for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(512, i * 32); x.stroke(); }
        const t = texDe(fondo, true), pan = new THREE.Mesh(new THREE.PlaneGeometry(ancho, V2.riel + 0.4 - V2.piso), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); pan.position.set(cx, (V2.riel + 0.4 + V2.piso) / 2, V2.z0 - 0.05); g.add(pan);
        const suelo = new THREE.Mesh(new THREE.PlaneGeometry(ancho, prof), new THREE.MeshStandardMaterial({ color: 0x3a5a8a, roughness: 0.3, metalness: 0.3 })); suelo.rotation.x = -Math.PI / 2; suelo.position.set(cx, V2.piso + 0.01, zc); suelo.receiveShadow = true; g.add(suelo);
        const mv = new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.09, roughness: 0.02, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
        [[ancho, V2.riel - V2.piso + 0.4, cx, V2.z1 + 0.05, 0], [prof, V2.riel - V2.piso + 0.4, V2.x0 - 0.05, zc, Math.PI / 2], [prof, V2.riel - V2.piso + 0.4, V2.x1 + 0.05, zc, Math.PI / 2]].forEach(function (q) { const v = new THREE.Mesh(new THREE.PlaneGeometry(q[0], q[1]), mv); v.position.set(q[2], (V2.riel + 0.4 + V2.piso) / 2, q[3]); v.rotation.y = q[4]; v.renderOrder = 4; g.add(v); });
        W.marca = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 28), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); W.marca.rotation.x = -Math.PI / 2; W.marca.position.set(V2.cols[0], V2.piso + 0.04, zc); g.add(W.marca);
        W.cols = V2.cols.map(function (cx2) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: 0x45e0ff, transparent: true, opacity: 0.28, toneMapped: false })); d.rotation.x = -Math.PI / 2; d.position.set(cx2, V2.piso + 0.03, zc); g.add(d); return d; });
        // bombillos de feria alrededor de la vitrina (instancias con color que corre)
        const pts = [];
        for (let i = 0; i <= 16; i++) pts.push([V2.x0 - 0.2 + i * (ancho + 0.4) / 16, V2.riel + 1.1]);
        for (let i = 1; i < 9; i++) { const y = V2.riel + 1.1 - i * (V2.riel + 1.1 - V2.piso) / 9; pts.push([V2.x1 + 0.3, y]); }
        for (let i = 16; i >= 0; i--) pts.push([V2.x0 - 0.2 + i * (ancho + 0.4) / 16, V2.piso + 0.1]);
        for (let i = 8; i > 0; i--) { const y = V2.riel + 1.1 - i * (V2.riel + 1.1 - V2.piso) / 9; pts.push([V2.x0 - 0.3, y]); }
        const imB = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), pts.length), Mb = new THREE.Matrix4(), cb = new THREE.Color();
        pts.forEach(function (p, i) { Mb.makeTranslation(p[0], p[1], V2.z1 + 0.5); imB.setMatrixAt(i, Mb); imB.setColorAt(i, cb.setHex(0xffd43b)); });
        imB.frustumCulled = false; g.add(imB); W.bombillos = { im: imB, n: pts.length, fase: 0 };
        W.brillosB = brillos(pts.filter(function (_, i) { return i % 3 === 0; }).map(function (p) { return [p[0], p[1], V2.z1 + 0.6]; }), 0xffd27a, 1.3, 0.7); g.add(W.brillosB);
    }
    // embudo y tubo neumático transparente hasta el radar
    {
        const ch = V2.chute;
        g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(0.62, 0.28, 0.55, 18, 1, true), p: [ch[0], ch[1] - 0.1, ch[2]], c: 0xc9d3ea }, { g: new THREE.CylinderGeometry(0.3, 0.3, 0.4, 14, 1, true), p: [ch[0], ch[1] - 0.5, ch[2]], c: 0xc9d3ea }, { g: new THREE.TorusGeometry(0.62, 0.06, 6, 20), p: [ch[0], ch[1] + 0.2, ch[2]], r: [Math.PI / 2, 0, 0], c: 0xe03131 }]), matV({ side: THREE.DoubleSide, metalness: 0.5 }), true, false));
        const p0 = V(ch[0], ch[1] - 0.7, ch[2]), curva = new THREE.CatmullRomCurve3([p0, V(ch[0], ch[1] - 1.0, ch[2] - 0.6), V(ch[0] + 0.1, 1.5, -1.8), V(ch[0], 3.0, -3.0), V(5.6, 4.6, -3.9), V(4.2, 5.4, -4.2)]);
        W.curvaTubo = curva;
        const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 60, 0.3, 14, false), new THREE.MeshPhysicalMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.2, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); tubo.renderOrder = 4; g.add(tubo);
        for (let i = 1; i < 9; i++) { const q = curva.getPoint(i / 9), tg = curva.getTangent(i / 9), a = malla(new THREE.TorusGeometry(0.34, 0.05, 6, 14), matCache("anillo", function () { return new THREE.MeshStandardMaterial({ color: 0xe9c46a, metalness: 0.8, roughness: 0.3 }); }), false, false); a.position.copy(q); a.quaternion.setFromUnitVectors(V(0, 0, 1), tg); g.add(a); }
        W.burb = motas(24, [0, 0, 0, 1, 1, 1], 0xdff6ff, 0.22, 0.5); g.add(W.burb.pts); W.burbT = [];
        for (let i = 0; i < 24; i++) W.burbT.push(r());
    }
    // el pupitre del mando (◀ BAJAR ▶)
    g.add(cajasV([{ w: 9.4, h: 0.5, d: 2.6, x: 0, y: 0.25, z: D.mando.z + 0.05, c: 0x2a3263 }, { w: 9.6, h: 0.1, d: 0.4, x: 0, y: 0.52, z: D.mando.z + 1.25, c: 0xffd43b }], { roughness: 0.8 }));
    // luces
    const hemi = new THREE.HemisphereLight(0xa8c8ff, 0x20406a, 1.2); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xfff0d8, 1.6); sol.position.set(-6, 13, 9); sol.target.position.set(0, 1, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    const sp = new THREE.SpotLight(0xfff0c8, 90, 22, 0.55, 0.6, 1.3); sp.position.set(0, 12.8, 6); sp.target.position.set(0, V2.piso, zc); g.add(sp, sp.target); luces.push(sp);
    W.luces = luces;

    let chispa = 0, voz = 0;
    W.on = function (n) { if (n === "garra") chispa = 1.2; if (n === "acierto") voz = 3; if (n === "casi" || n === "otro") voz = 1.2; };
    const tmp = new THREE.Color();
    W.tick = function (dt, t) {
        const v = E.viv, rapido = 1 + (v.garra || 0) * 3 + v.fiesta * 2 + voz * 0.5 + chispa;
        chispa = Math.max(0, chispa - dt); voz = Math.max(0, voz - dt);
        W.bombillos.fase += dt * 7 * rapido;
        for (let i = 0; i < W.bombillos.n; i++) { const u = (i - W.bombillos.fase) % 6, on = ((u + 6) % 6) < 2.2; W.bombillos.im.setColorAt(i, tmp.setHex(on ? (i % 2 ? 0xffe066 : 0xff8a5a) : 0x4a3a20)); }
        W.bombillos.im.instanceColor.needsUpdate = true; W.brillosB.material.opacity = 0.55 + 0.2 * Math.sin(t * 8 * rapido);
        W.focos.forEach(function (f) { f.g.rotation.z = Math.sin(t * 0.7 * rapido + f.f) * 0.5; f.g.rotation.x = Math.cos(t * 0.5 * rapido + f.f) * 0.3; f.cono.material.opacity = 0.06 + 0.03 * Math.sin(t * 2 + f.f); });
        W.lupas.forEach(function (l) { l.g.rotation.z = Math.sin(t * 0.8 + l.f) * 0.04; l.gl.material.opacity = 0.25 + 0.2 * Math.sin(t * 2 + l.f) + chispa * 0.3; l.gl.position.x = -0.5 + Math.sin(t * 0.7 + l.f) * 0.9; });
        W.marca.material.opacity = 0.6 + 0.25 * Math.sin(t * 6); W.marca.rotation.z += dt * 1.5;
        W.cols.forEach(function (d, i) { d.material.opacity = 0.22 + 0.08 * Math.sin(t * 2 + i); });
        const bp = W.burb.p; for (let i = 0; i < 24; i++) { W.burbT[i] = (W.burbT[i] + dt * 0.3 * (1 + v.fiesta)) % 1; const q = W.curvaTubo.getPoint(W.burbT[i]); bp[i * 3] = q.x + Math.sin(t * 3 + i) * 0.28; bp[i * 3 + 1] = q.y + Math.cos(t * 2.4 + i) * 0.28; bp[i * 3 + 2] = q.z; }
        W.burb.pts.geometry.attributes.position.needsUpdate = true;
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}

// ======================================================================================================================
// 3. EL PARQUE DE LAS HUELLAS (al atardecer, con luciérnagas, farolas y fuente)
// ======================================================================================================================

function mundoParque(E) {
    const D = DISP[3], g = new THREE.Group(), r = azar(71), W = { grupo: g, cam: D.cam };
    W.fog = new THREE.Fog(0xe6a98a, 30, 140); W.fondo = C(0xe6a98a);
    const luces = [];
    g.add(cielo([[0, "#ffc27a"], [0.1, "#ff9a7a"], [0.28, "#b0648e"], [0.6, "#4a3a8a"], [1, "#1c1f5c"]], "#3a2a5a"));
    const solD = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false, toneMapped: false })); solD.position.set(-34, 8, -96); g.add(solD);
    const solH = sprite(0xffb070, 70, 0.7, [-34, 8, -96]); solH.material.fog = false; g.add(solH);
    // terreno de hierba: plano en la zona de juego, lomas suaves hacia los bordes
    const cA = C(0x4f9a4a), cB = C(0x8bc66a), cT = C(0);
    function hP(x, z) { return ruido(x, z) * 0.7 * suave(11, 30, Math.hypot(x * 0.75, z + 1)) + suave(-14, -60, z) * 3.5 * (0.5 + 0.5 * ruido(x * 0.4, z * 0.4)); }
    g.add(malla(terreno(190, 150, 0, -25, 80, 62, function (x, z, o, rr) { o.y = hP(x, z); const t = clamp(0.5 + ruido(x * 1.3, z * 1.3) * 0.35 + (rr() - 0.5) * 0.3, 0, 1); cT.copy(cA).lerp(cB, t); o.c.copy(cT); }, 13), matV({}), false, true));
    // camino de tierra que rodea la zona de juego y marca de inicio de Rastro
    {
        const sh = new THREE.Mesh(new THREE.RingGeometry(10.5, 12.3, 40, 1, Math.PI * 0.05, Math.PI * 0.9), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 1 })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.03, 2.5); sh.scale.set(1.3, 1, 0.95); g.add(sh);
        const mat = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false })); mat.rotation.x = -Math.PI / 2; mat.position.set(D.inicio[0], 0.24, D.inicio[2]); mat.renderOrder = 3; g.add(mat); W.inicioMarca = mat;
    }
    // el carrito de madera con el radar portátil
    g.add(cajasV([{ w: 11.4, h: 0.5, d: 4.4, x: 0, y: 0.7, z: -5.8, c: 0x8a5a2a }, { w: 11.8, h: 0.12, d: 4.8, x: 0, y: 0.97, z: -5.8, c: 0xb27a3a }, { w: 11.0, h: 0.14, d: 0.14, x: 0, y: 0.5, z: -3.5, c: 0xffd43b }, { w: 0.4, h: 0.4, d: 0.4, x: -5.2, y: 0.2, z: -3.7, c: 0x5a3a1a }, { w: 0.4, h: 0.4, d: 0.4, x: 5.2, y: 0.2, z: -3.7, c: 0x5a3a1a }, { w: 0.4, h: 0.4, d: 0.4, x: -5.2, y: 0.2, z: -7.9, c: 0x5a3a1a }, { w: 0.4, h: 0.4, d: 0.4, x: 5.2, y: 0.2, z: -7.9, c: 0x5a3a1a }], { roughness: 0.85 }));
    [[-5.9, -3.7], [5.9, -3.7]].forEach(function (p) { const rueda = malla(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 16), matV({ vertexColors: false, color: 0x4a2f1a }), true, false); rueda.rotation.z = Math.PI / 2; rueda.position.set(p[0], 0.95, p[1] - 2.1); g.add(rueda); const eje = malla(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 10), matV({ vertexColors: false, color: 0xe3cb7e }), false, false); eje.position.set(p[0], 0.95, p[1] - 2.1); g.add(eje); });
    // el kit: árboles, arbustos que esconden los objetos, vallas, farolas, bancas, estanque con patos
    const H = nuevoHorno(W, g), F = [[-13.5, 3.5], [13.5, 3.5], [-16, -4], [16, -4], [-9.5, -11], [9.5, -11], [-18, 8], [18, 8], [-3.5, -13], [3.5, -13], [-23, -10], [23, -10], [0, -17]];
    F.forEach(function (p, i) { H.poner(VG + ["ceiba", "mango", "canaguate", "palma_coco"][i % 4], p[0], hP(p[0], p[1]), p[1], r() * TAU, 6 + r() * 4, { cerca: true, tinte: 0xffe0c8 }); });
    esparcir(r, 30, [-26, -16, 26, 12], function (x, z) { return Math.abs(x) > 9.2 || z < -9; }, function (x, z) { H.poner(VG + "arbusto", x, hP(x, z), z, r() * TAU, 1.3 + r() * 1.0, { cerca: true, tinte: 0xffe0c8 }); });
    esparcir(r, 22, [-24, -12, 24, 10], function (x, z) { return Math.abs(x) > 9.4 || z < -9.5; }, function (x, z) { H.poner(FL + ["margarita", "tulipan", "girasol", "campanula"][(r() * 4) | 0], x, hP(x, z), z, r() * TAU, 0.8 + r() * 0.5, { cerca: true }); });
    // peñas redondas (pedestales) donde descansa cada objeto, con aro de luz
    D.slots.forEach(function (s) {
        const pe = malla(new THREE.CylinderGeometry(1.45, 1.75, 0.46, 16), new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 0.9, flatShading: true }), true, true); pe.position.set(s[0], 0.2, s[2]); g.add(pe);
        const an = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false })); an.rotation.x = Math.PI / 2; an.position.set(s[0], 0.44, s[2]); g.add(an);
    });
    D.slots.forEach(function (s) { [[-1.5, -1.6], [-0.5, -2.1], [0.5, -2.1], [1.5, -1.6]].forEach(function (o, i) { H.poner(VG + "arbusto", s[0] + o[0], 0, s[2] + o[1], r() * TAU, 1.0 + r() * 0.3, { cerca: true, tinte: i % 2 ? 0xd8ffd0 : 0xffffff }); }); });
    for (let x = -22; x <= 22; x += 2.6) H.poner(PR + "valla", x, 0, -13.2, 0, 1.2, { cerca: true });
    W.farolas = [[-9.4, 0, -2.4], [9.4, 0, -2.4], [-10.4, 0, 5.4], [10.4, 0, 5.4], [-3.0, 0, -9.6], [3.0, 0, -9.6]];
    W.farolas.forEach(function (p) { H.poner(PR + "farola", p[0], 0, p[2], 0, 3.4, { cerca: true }); });
    H.poner(PR + "banca", -12.4, 0, -6.4, 0.7, 1.4, { cerca: true }); H.poner(PR + "banca", 12.4, 0, -6.2, -0.7, 1.4, { cerca: true }); H.poner(PR + "banca", -12.8, 0, 1.0, 1.5, 1.4, { cerca: true });
    H.poner(CA + "lago", 12.0, 0.02, -8.8, 0.2, 1, { esc: 0.5, cerca: true });
    H.hornear().catch(function (e) { console.warn("[Radar] parque", e); });
    // la fuente (código): pila octagonal, columna, tazones y chorros de agua
    {
        const F0 = [-11.6, -9.4];
        g.add(malla(fusionar([{ g: new THREE.CylinderGeometry(2.6, 2.8, 0.7, 8), p: [F0[0], 0.35, F0[1]], c: 0xb8b4aa }, { g: new THREE.CylinderGeometry(2.3, 2.3, 0.1, 8), p: [F0[0], 0.62, F0[1]], c: 0x4aa3d8 }, { g: new THREE.CylinderGeometry(0.35, 0.5, 2.2, 8), p: [F0[0], 1.5, F0[1]], c: 0xc8c4ba }, { g: new THREE.CylinderGeometry(1.2, 0.5, 0.35, 10), p: [F0[0], 2.5, F0[1]], c: 0xb8b4aa }]), matV(), true, true));
        W.fuente = motas(70, [F0[0] - 0.2, 2.5, F0[1] - 0.2, F0[0] + 0.2, 4.2, F0[1] + 0.2], 0xcfeeff, 0.26, 0.8); g.add(W.fuente.pts); W.fuenteC = F0;
    }
    // luciérnagas, hojas que caen, brillo de las farolas, patos del estanque
    W.luc = motas(70, [-16, 0.4, -12, 16, 3.6, 9], 0xeaff8a, 0.34, 0.95); g.add(W.luc.pts);
    W.lucF = []; for (let i = 0; i < 70; i++) W.lucF.push({ a: r() * TAU, v: 0.2 + r() * 0.5, rx: 0.6 + r() * 1.6, f: r() * 6 });
    const NH = 26, hojas = [], imH = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32, 0.22), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: true }), NH), Mh = new THREE.Matrix4(), Qh = new THREE.Quaternion(), Eh = new THREE.Euler(), Sh = new THREE.Vector3(1, 1, 1), Ph = new THREE.Vector3(), cH = new THREE.Color();
    for (let i = 0; i < NH; i++) { hojas.push({ x: -16 + r() * 32, y: 1 + r() * 9, z: -10 + r() * 20, vy: 0.5 + r() * 0.6, f: r() * 6, w: 1 + r() * 3 }); imH.setColorAt(i, cH.setHex([0xffa94d, 0xffd43b, 0xe8590c, 0xf59f00][i % 4])); }
    imH.frustumCulled = false; g.add(imH);
    W.glowsF = W.farolas.map(function (p) { const s = sprite(0xffd27a, 4.2, 0.2, [p[0], 3.25, p[2]]); g.add(s); const b = new THREE.Mesh(geoEsf(), new THREE.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false })); b.scale.setScalar(0.22); b.position.set(p[0], 3.2, p[2]); g.add(b); return { s: s, b: b, v: 0.25 }; });
    const NPT = 3, hPato = dinam(W, g, AN + "pato", NPT, { esc: true });
    const hemi = new THREE.HemisphereLight(0xffc8a8, 0x6a4a90, 1.25); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xffb070, 2.3); sol.position.set(-14, 8, 9); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    W.luces = luces;

    let brisa = 0, voz = 0;
    W.on = function (n) { if (n === "estela") brisa = Math.min(2.5, brisa + 0.5); if (n === "acierto") { brisa = 3; voz = 3; } if (n === "casi" || n === "otro") voz = 1.2; };
    W.tick = function (dt, t) {
        const v = E.viv, vel = 1 + v.exc + v.fiesta * 2 + brisa * 0.3;
        brisa = Math.max(0, brisa - dt * 0.8); voz = Math.max(0, voz - dt);
        // luciérnagas: vuelan en círculos pequeños y huyen un poco del dedo
        const lp = W.luc.p;
        for (let i = 0; i < W.luc.n; i++) { const q = W.lucF[i]; q.a += q.v * dt * vel; lp[i * 3] += Math.cos(q.a) * q.rx * dt * 0.6; lp[i * 3 + 1] += Math.sin(q.a * 1.3 + q.f) * dt * 0.5; lp[i * 3 + 2] += Math.sin(q.a) * q.rx * dt * 0.6; if (lp[i * 3] > 16) lp[i * 3] = -16; if (lp[i * 3] < -16) lp[i * 3] = 16; lp[i * 3 + 1] = clamp(lp[i * 3 + 1], 0.4, 3.8); if (lp[i * 3 + 2] > 9) lp[i * 3 + 2] = -12; if (lp[i * 3 + 2] < -12) lp[i * 3 + 2] = 9; }
        W.luc.pts.geometry.attributes.position.needsUpdate = true; W.luc.pts.material.opacity = 0.7 + 0.25 * Math.sin(t * 3.1) + voz * 0.05;
        // hojas
        for (let i = 0; i < NH; i++) { const h = hojas[i]; h.y -= h.vy * dt * (1 + brisa * 0.3); h.x += Math.sin(t * 0.8 + h.f) * 0.5 * dt + brisa * 0.6 * dt; if (h.y < 0.1) { h.y = 9 + r() * 2; h.x = -16 + r() * 32; } Eh.set(t * h.w + h.f, t * 0.7 + h.f, 0); Qh.setFromEuler(Eh); Mh.compose(Ph.set(h.x, h.y, h.z), Qh, Sh); imH.setMatrixAt(i, Mh); }
        imH.instanceMatrix.needsUpdate = true;
        // farolas: se encienden al paso del dedo y vuelven a su brillo de atardecer
        const d = v.dedo;
        W.glowsF.forEach(function (q, i) {
            const p = W.farolas[i]; let cerca = 0;
            if (d) { const dd = Math.hypot(d.x - p[0], d.z - p[2]); cerca = clamp(1 - dd / 6, 0, 1); }
            q.v = lerp(q.v, Math.max(0.3 + 0.08 * Math.sin(t * 2 + i), cerca, v.lamp.t > 0 ? 0.8 : 0), Math.min(1, dt * (cerca > 0 ? 8 : 1.4)));
            q.s.material.opacity = q.v * 0.8; q.s.scale.setScalar(3.4 + q.v * 3); q.b.material.color.setHSL(0.11, 0.9, 0.5 + q.v * 0.35);
        });
        // fuente
        const fp = W.fuente.p, F0 = W.fuenteC;
        for (let i = 0; i < W.fuente.n; i++) { const u = ((t * 0.8 * (1 + v.fiesta) + i / W.fuente.n * 3) % 1), a = i * 2.4 + Math.floor(t * 0.8 + i / W.fuente.n * 3) * 0.7, rad = (i % 3) * 0.45 + 0.35 + voz * 0.1; fp[i * 3] = F0[0] + Math.cos(a) * rad * u * 2; fp[i * 3 + 1] = 2.6 + Math.sin(u * Math.PI) * (1.5 + (i % 3) * 0.3 + voz * 0.5) - u * u * 0.9; fp[i * 3 + 2] = F0[1] + Math.sin(a) * rad * u * 2; }
        W.fuente.pts.geometry.attributes.position.needsUpdate = true;
        W.inicioMarca.material.opacity = 0.28 + 0.1 * Math.sin(t * 3);
        if (hPato.listo) { for (let i = 0; i < NPT; i++) { const a = t * 0.2 + i * 2.1; hPato.set(i, 12.0 + Math.cos(a) * 1.8, 0.08 + Math.sin(t * 2 + i) * 0.02, -8.8 + Math.sin(a) * 1.2, -a + Math.PI / 2, 0.8); } hPato.flush(); }
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}

export const MUNDOS = [mundoCentral, mundoAzotea, mundoSala, mundoParque];
void lerp; void dinam;
