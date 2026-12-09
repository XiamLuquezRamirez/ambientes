/**
 * mundos3d.js — los 4 escenarios de «El Cofre de Cristal»: maquetas de bajo polígono con el kit low-poly de public/assets/modelos
 * (el mismo de las experiencias y del juego del tren), relieve lejano, bosque denso, utilería con volumen, luces de color, niebla,
 * cielo en degradado y una capa viva que se mueve sola y reacciona al niño (guía § 6).
 *   0 La gruta de los cristales · 1 La laguna del faro (noche) · 2 El jardín de las burbujas (día) · 3 La feria de la torre de cristal (atardecer)
 * Cada mundo es una función `(E) => W`. `E.viv` (estado vivo) lo escribe la escena: { exc, fiesta, lamp: {c, t}, dedo, foco }.
 * W: { grupo, cam, fog, fondo, sol, luces, tick(dt, t), on(nombre, dato), mirarA(punto), liberar(), ...ganchos propios (lampara en el faro) }.
 *
 * Rendimiento: lo quieto del kit se «hornea» (se funde en 2-3 mallas con colores de vértice: pocas llamadas de dibujo) y lo que se mueve
 * (flores, aves, mariposas, peces, nubes) va en InstancedMesh por material. Los GLB se cargan una vez (caché por ruta); el mundo monta primero
 * el suelo y el cielo y los modelos aparecen cuando llegan. Los recursos del caché están marcados como compartidos: `liberar` no los destruye.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { TAU, azar, clamp, lerp, fusionar, texBrillo, texDe, lienzo, liberar } from "./modelos3d.js?v=20261207f";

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
        }).catch(function (e) { console.warn("[Cristal] no se pudo cargar el modelo " + ruta, e); return null; }));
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
// 0. LA GRUTA DE LOS CRISTALES
// ======================================================================================================================

function mundoCueva(E) {
    const g = new THREE.Group(), r = azar(11), W = { grupo: g, cam: { pos: [0, 4.6, 12.8], mira: [0, 2.2, 0] } };
    W.fog = new THREE.Fog(0x2a2468, 26, 135); W.fondo = C(0x120a30);
    const luces = [];
    g.add(cielo([[0, "#7a88d0"], [0.1, "#4a5cb0"], [0.28, "#1c2a78"], [1, "#050a2a"]], "#0a0820"));
    // estrellas y luna: se ven por la boca de la gruta
    const est = motas(260, [-70, 6, -88, 70, 50, -70], 0xffffff, 0.5, 0.95); g.add(est.pts);
    const luna = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false, toneMapped: false })); luna.position.set(-13, 14.5, -98); g.add(luna);
    const lunaH = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xcfe0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); lunaH.scale.set(42, 42, 1); lunaH.position.copy(luna.position); g.add(lunaH);

    // suelo de la gruta (roca violeta) que sale al valle por la boca (hierba a la luz de la luna)
    const cRoca0 = C(0x241848), cRoca1 = C(0x4c3c8c), cVal0 = C(0x2c6a48), cVal1 = C(0x6ab07a), cTmp = C(0);
    function hPiso(x, z) {
        const fuera = suave(-15, -20, z), borde = suave(9, 18, Math.hypot(x, (z + 3) * 0.9)), n = ruido(x, z);
        return n * (0.16 + borde * 0.85) * (1 - fuera) + n * (0.5 + Math.min(1, Math.max(0, -z - 20) * 0.02)) * fuera * 1.1;
    }
    const sue = malla(terreno(170, 150, 0, -32, 80, 70, function (x, z, o, rr) {
        o.y = hPiso(x, z);
        const t = clamp(0.5 + ruido(x, z) * 0.3 + (rr() - 0.5) * 0.4, 0, 1), fuera = suave(-15, -20, z);
        cTmp.copy(cRoca0).lerp(cRoca1, t); o.c.copy(cTmp).lerp(cTmp.copy(cVal0).lerp(cVal1, t), fuera);
    }, 21), matV({}), false, true); g.add(sue);

    // cascarón oscuro de la gruta (muros, techo y muro del fondo con la boca en arco): tapa los huecos entre las rocas
    {
        const sh = new THREE.Shape(), hu = new THREE.Path(), pts = [[9.0, -2], [9.0, 3]];
        sh.moveTo(-70, -2); sh.lineTo(70, -2); sh.lineTo(70, 46); sh.lineTo(-70, 46); sh.lineTo(-70, -2);
        for (let i = 1; i <= 20; i++) { const a = i / 20 * Math.PI; pts.push([Math.cos(a) * 9.0, 3 + Math.sin(a) * 6.4]); }
        pts.push([-9.0, -2]);
        hu.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) hu.lineTo(pts[i][0], pts[i][1]);
        sh.holes.push(hu);
        const cas = malla(fusionar([
            { g: new THREE.ShapeGeometry(sh), p: [0, 0, -15.6], c: 0x2a2060 },
            { g: new THREE.PlaneGeometry(40, 30), p: [-19, 13, 4], r: [0, Math.PI / 2, 0], c: 0x251b56 }, { g: new THREE.PlaneGeometry(40, 30), p: [19, 13, 4], r: [0, -Math.PI / 2, 0], c: 0x251b56 },
            { g: new THREE.PlaneGeometry(40, 40), p: [0, 14, 4], r: [Math.PI / 2, 0, 0], c: 0x1e1546 }
        ]), matV({ side: THREE.DoubleSide, roughness: 0.95 }), false, false);
        g.add(cas);
    }
    // pedestal de cristal bajo el cofre, con anillo de runas luminosas
    {
        const ped = malla(fusionar([{ g: new THREE.CylinderGeometry(2.7, 3.2, 1.3, 9), p: [0, 0.65, 0], c: 0x5a4a98 }, { g: new THREE.CylinderGeometry(2.9, 2.9, 0.14, 9), p: [0, 1.32, 0], c: 0x8a7ad0 }, { g: new THREE.CylinderGeometry(3.4, 3.7, 0.3, 9), p: [0, 0.15, 0], c: 0x40306e }]), matV({ roughness: 0.5 }), true, true);
        ped.position.set(0, 0, -0.8); g.add(ped); W.pedestal = ped;
        const aroR = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.07, 6, 40), new THREE.MeshBasicMaterial({ color: 0x45e0ff, toneMapped: false })); aroR.rotation.x = Math.PI / 2; aroR.position.set(0, 1.4, -0.8); g.add(aroR); W.aroRunas = aroR;
        const runas = [];
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; runas.push({ g: new THREE.OctahedronGeometry(0.16, 0), p: [Math.cos(a) * 3.0, 0.75, -0.8 + Math.sin(a) * 3.0], s: [1, 1.8, 1], c: 0xffffff }); }
        g.add(new THREE.Mesh(fusionar(runas), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    }

    // roca de la gruta: boca en arco, muros, techo y bloques sueltos (el kit tiñe a violeta)
    const H = nuevoHorno(W, g), TP = 0x8a78d8, RC = RK + "roca";
    for (let i = 0; i <= 28; i++) {
        const a = i / 28 * Math.PI, al = 2.4 + r() * 1.8;
        H.poner(RC, Math.cos(a) * 9.4, 3 + Math.sin(a) * 6.4 - al * 0.5, -15 + (r() - 0.5) * 1.4, r() * TAU, al, { tinte: TP });
    }
    for (let s = -1; s <= 1; s += 2) {
        for (let yy = 0; yy < 3; yy++) H.poner(RC, s * (9.4 + r() * 0.3), yy * 1.2, -15 + (r() - 0.5), r() * TAU, 2.4 + r() * 1.2, { tinte: TP });
        for (let j = 0; j < 7; j++) H.poner(RC, s * (12 + j * 2.6 + r() * 2), r() * 1.2, -14.5 + r() * 2.5, r() * TAU, 6 + r() * 5, { tinte: TP });
        for (let z = 8; z > -14; z -= 2.8) {
            H.poner(RC, s * (13.8 + r() * 2.2), r() * 0.4 - 0.3, z + r(), r() * TAU, 4.5 + r() * 4.5, { tinte: TP });
            H.poner(RC, s * (14.5 + r() * 2.5), 5 + r() * 3, z + r(), r() * TAU, 4 + r() * 3, { tinte: TP });
        }
    }
    for (let x = -20; x <= 20; x += 3.6) H.poner(RC, x + r(), 9.8 + r() * 2.4, -15 + r() * 1.5, r() * TAU, 6 + r() * 4, { tinte: TP });
    for (let x = -15; x <= 15; x += 4.4) for (let z = -13; z <= 7; z += 4.6) H.poner(RC, x + r() * 2, 10.3 + r() * 1.6, z + r() * 2, r() * TAU, 3.2 + r() * 2.4, { tinte: TP });
    // utilería cercana: sin invadir el aro de objetos ni el cofre
    const libre = function (x, z) { return Math.abs(x) > 7.3 || z < -5.8; };
    esparcir(r, 18, [-16, -13, 16, 6], libre, function (x, z) { H.poner(RC, x, hPiso(x, z) - 0.05, z, r() * TAU, 0.5 + r() * 1.0, { cerca: true, tinte: TP }); });
    esparcir(r, 20, [-16, -13, 16, 6], libre, function (x, z) { H.poner(FL + "hongos", x, hPiso(x, z), z, r() * TAU, 0.5 + r() * 0.7, { cerca: true }); });
    esparcir(r, 5, [-14, -13, 14, 4], libre, function (x, z) { H.poner(FL + "tocon", x, hPiso(x, z), z, r() * TAU, 0.7 + r() * 0.5, { cerca: true }); });
    esparcir(r, 4, [-14, -13, 14, 4], function (x, z) { return libre(x, z) && Math.abs(x + 5) > 4 && z < -3; }, function (x, z) { H.poner(FL + "tronco_caido", x, hPiso(x, z), z, r() * TAU, 0.8 + r() * 0.4, { cerca: true }); });
    [[-11.6, -9.4], [10.8, -10.4], [-7.4, -12.6], [7.6, -12.9]].forEach(function (p) { H.poner(PR + "farola", p[0], 0, p[1], 0, 3.2, { cerca: true }); W.farolas = (W.farolas || []).concat([[p[0], 3.1, p[1]]]); });
    H.poner(PR + "banca", 3.6, 0, -9.8, Math.PI, 1.3, { cerca: true }); H.poner(PR + "banca", -2.6, 0, -9.9, Math.PI, 1.3, { cerca: true });
    // orilla de arena del charco (el agua de espejo la pone el código)
    H.poner(CA + "lago", 8.2, 0.015, -2.3, 0.3, 1, { esc: 0.36, omitir: ["agua"], cerca: true });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; H.poner(RC, 8.2 + Math.cos(a) * 2.7, 0, -2.3 + Math.sin(a) * 2.0, r() * TAU, 0.35 + r() * 0.4, { cerca: true, tinte: TP }); }
    // el valle que se ve por la boca: ceibas, colinas, cerros y cordillera a la luz de la luna
    const LU = 0xa8b8ff;
    esparcir(r, 22, [-60, -92, 60, -21], function (x, z) { return Math.abs(x) > 6 || z < -60; }, function (x, z) { H.poner(VG + "ceiba", x, hPiso(x, z), z, r() * TAU, 5 + r() * 4.5, { tinte: LU }); });
    esparcir(r, 12, [-50, -80, 50, -21], null, function (x, z) { H.poner(VG + "mango", x, hPiso(x, z), z, r() * TAU, 3.5 + r() * 3, { tinte: LU }); });
    esparcir(r, 40, [-45, -70, 45, -20], null, function (x, z) { H.poner(VG + "arbusto", x, hPiso(x, z), z, r() * TAU, 1.5 + r() * 1.2, { tinte: LU }); });
    [[-34, -45, 5], [34, -48, 5.5], [0, -75, 6], [-60, -70, 7], [60, -72, 7], [-15, -100, 8]].forEach(function (p, i) { H.poner(RL + "colinas", p[0], -0.5, p[1], i * 1.3, p[2], { tinte: 0x9ab4e8 }); });
    [[-75, -106, 11], [52, -108, 12], [-20, -112, 13], [95, -100, 11]].forEach(function (p, i) { H.poner(RL + "cerro_serrania", p[0], 0, p[1], i * 1.1, p[2], { tinte: 0x6a80d0 }); });
    [[-10, -132, 16], [90, -134, 18]].forEach(function (p, i) { H.poner(RL + "cordillera", p[0], 0, p[1], i * 0.5, p[2], { tinte: 0x5a70c8 }); });
    H.hornear().catch(function (e) { console.warn("[Cristal] gruta", e); });

    // racimos de cristales gigantes (una malla instanciada por color: late y se enciende en cadena)
    const hex = fusionar([{ g: new THREE.CylinderGeometry(0.5, 0.56, 2, 6), p: [0, 1, 0] }, { g: new THREE.ConeGeometry(0.5, 1.0, 6), p: [0, 2.5, 0] }]);
    const racimos = [
        { c: 0x45e0ff, e: 0x1aa8e8, at: [-10.5, -1, -5], dir: 1 }, { c: 0xff5fd2, e: 0xd02a9c, at: [10.8, -1, -6.5], dir: -1 },
        { c: 0x62f5c2, e: 0x16b88a, at: [-4.8, -1, -13], dir: 1 }, { c: 0x9b7bff, e: 0x5a3ae0, at: [5.4, -1, -14], dir: -1 },
        { c: 0xffd43b, e: 0xd08a10, at: [-14.5, -1, -11.5], dir: 1 }, { c: 0x45e0ff, e: 0x1aa8e8, at: [14.8, -1, -12], dir: -1 }
    ];
    const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), Sc = new THREE.Vector3(), Pp = new THREE.Vector3();
    racimos.forEach(function (k, ci) {
        const mat = new THREE.MeshPhysicalMaterial({ color: k.c, emissive: k.e, emissiveIntensity: 0.7, roughness: 0.08, flatShading: true, transparent: true, opacity: 0.9, clearcoat: 1, iridescence: 0.5, envMapIntensity: 1.5 });
        const im = new THREE.InstancedMesh(hex, mat, 6); im.castShadow = false; im.frustumCulled = false;
        k.inst = [];
        for (let i = 0; i < 6; i++) {
            const alto = 1.8 + r() * 2.6 + (i === 0 ? 1.8 : 0), ancho = 0.8 + r() * 0.7, ang = (i - 2.5) * 0.28 * k.dir;
            k.inst.push({ x: k.at[0] + (i - 2.5) * 0.85 + (r() - 0.5) * 0.5, y: k.at[1], z: k.at[2] + (r() - 0.5) * 1.6, h: alto / 3, w: ancho, rz: ang + (r() - 0.5) * 0.3, rx: (r() - 0.5) * 0.4, f: ci * 0.7 + i * 0.5 });
        }
        k.im = im; k.mat = mat; g.add(im);
    });
    // cristalitos de colores por el suelo y los muros (una sola malla instanciada; se encienden en ola)
    const NCR = 90, cris = [];
    {
        const mat = new THREE.MeshBasicMaterial({ toneMapped: false }), im = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), mat, NCR);
        im.frustumCulled = false;
        const pal = [0x45e0ff, 0xff5fd2, 0x62f5c2, 0x9b7bff, 0xffd43b, 0x9fe8ff];
        for (let i = 0; i < NCR; i++) {
            let x, z, k = 0;
            do { x = (r() - 0.5) * 36; z = -14 + r() * 20; k++; } while (k < 30 && !(Math.abs(x) > 7.5 || z < -5.8));
            cris.push({ x: x, y: hPiso(x, z) + 0.1, z: z, s: 0.14 + r() * 0.3, rz: (r() - 0.5) * 0.6, ry: r() * TAU, f: r() * 6 });
            im.setColorAt(i, C(pal[i % pal.length]));
        }
        g.add(im); W.cristalitos = im;
    }
    // estalactitas colgando del techo
    {
        const cono = new THREE.ConeGeometry(0.7, 3.4, 6), mat = matV({ vertexColors: false, color: 0x3a2a68 }), im = new THREE.InstancedMesh(cono, mat, 26);
        for (let i = 0; i < 26; i++) {
            Pp.set((r() - 0.5) * 38, 10.4 + r() * 1.5, -3 - r() * 12); Eu.set(Math.PI + (r() - 0.5) * 0.2, r() * TAU, 0); Q.setFromEuler(Eu);
            const s = 0.7 + r() * 1.1; Sc.set(s, s * (0.8 + r() * 0.8), s); Mx.compose(Pp, Q, Sc); im.setMatrixAt(i, Mx);
        }
        g.add(im);
    }
    // vagoneta con gemas sobre rieles
    {
        const rieles = [], mad = 0x6b4a2a, met = 0x8a93a8;
        for (let i = 0; i < 14; i++) rieles.push({ g: new THREE.BoxGeometry(0.4, 0.14, 2.0), p: [-13 + i * 1.2, 0.07, 0], c: mad });
        rieles.push({ g: new THREE.BoxGeometry(17, 0.12, 0.14), p: [-5, 0.2, -0.7], c: met }, { g: new THREE.BoxGeometry(17, 0.12, 0.14), p: [-5, 0.2, 0.7], c: met });
        const rl = malla(fusionar(rieles), matV({}), false, true); rl.position.set(0, 0, -9.5); g.add(rl);
        const cuerpo = [{ g: new THREE.BoxGeometry(2.6, 1.0, 1.7), p: [0, 1.0, 0], c: 0x9a4d2a }, { g: new THREE.BoxGeometry(2.8, 0.18, 1.9), p: [0, 1.55, 0], c: 0xb6bfd0 }, { g: new THREE.BoxGeometry(0.2, 0.9, 0.2), p: [1.5, 1.6, 0.8], c: 0x8a93a8 }];
        [[-0.9, -0.85], [0.9, -0.85], [-0.9, 0.85], [0.9, 0.85]].forEach(function (w) { cuerpo.push({ g: new THREE.CylinderGeometry(0.32, 0.32, 0.18, 10), p: [w[0], 0.42, w[1]], r: [Math.PI / 2, 0, 0], c: 0x30343f }); });
        const vg = malla(fusionar(cuerpo), matV({}), true, true); vg.position.set(-5, 0, -9.5); g.add(vg);
        const gemas = [];
        [0x45e0ff, 0xff5fd2, 0xffd43b, 0x62f5c2, 0x9b7bff, 0xff8a5a, 0x45e0ff].forEach(function (c, i) { gemas.push({ g: new THREE.OctahedronGeometry(0.34 + (i % 3) * 0.06, 0), p: [-0.95 + i * 0.32, 1.78 + (i % 2) * 0.16, (i % 3 - 1) * 0.3], r: [i, i * 2, 0], c: c }); });
        const gm = malla(fusionar(gemas), matV({ roughness: 0.15, metalness: 0.5, emissive: 0x332255, emissiveIntensity: 0.6 }), false, false); gm.position.set(-5, 0, -9.5); g.add(gm);
        W.gemasVag = gm;
    }
    // farol de minero colgado de un poste, con su luz parpadeante
    {
        const poste = malla(fusionar([{ g: new THREE.CylinderGeometry(0.12, 0.16, 5, 6), p: [0, 2.5, 0], c: 0x6b4a2a }, { g: new THREE.BoxGeometry(1.4, 0.14, 0.14), p: [0.6, 4.9, 0], c: 0x6b4a2a }, { g: new THREE.CylinderGeometry(0.4, 0.5, 0.2, 6), p: [0, 0.1, 0], c: 0x4a3a2a }]), matV({}), true, true);
        poste.position.set(-9.6, 0, -3.5); g.add(poste);
        const lampa = new THREE.Group(); lampa.position.set(-9.6 + 1.2, 4.55, -3.5); g.add(lampa);
        lampa.add(malla(fusionar([{ g: new THREE.BoxGeometry(0.5, 0.1, 0.5), p: [0, 0.4, 0], c: 0x30343f }, { g: new THREE.BoxGeometry(0.5, 0.1, 0.5), p: [0, -0.4, 0], c: 0x30343f }, { g: new THREE.ConeGeometry(0.34, 0.3, 4), p: [0, 0.6, 0], c: 0x30343f }]), matV({}), false, false));
        const vidrio = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.4), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false })); lampa.add(vidrio);
        W.farol = lampa;
        const pl = new THREE.PointLight(0xffb55a, 55, 14, 2); pl.position.copy(lampa.position); g.add(pl); luces.push(pl); W.luzFarol = pl;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffc070, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(3.2, 3.2, 1); lampa.add(halo); W.haloFarol = halo;
    }
    // pico y casco de minero recostados sobre una roca
    {
        const roca = malla(new THREE.IcosahedronGeometry(1.1, 0), matV({ vertexColors: false, color: 0x4a3f78 }), true, true); roca.position.set(5.2, 0.4, -9.2); roca.scale.set(1.3, 0.8, 1); g.add(roca);
        const pico = malla(fusionar([{ g: new THREE.CylinderGeometry(0.07, 0.07, 2.2, 6), p: [0, 0, 0], c: 0x8a5a2a }, { g: new THREE.BoxGeometry(1.5, 0.16, 0.16), p: [0, 1.15, 0], c: 0x9aa3b8 }, { g: new THREE.ConeGeometry(0.1, 0.5, 5), p: [0.95, 1.15, 0], r: [0, 0, -Math.PI / 2], c: 0x9aa3b8 }, { g: new THREE.ConeGeometry(0.1, 0.5, 5), p: [-0.95, 1.15, 0], r: [0, 0, Math.PI / 2], c: 0x9aa3b8 }]), matV({}), true, true);
        pico.position.set(6.6, 1.0, -8.4); pico.rotation.z = 0.7; g.add(pico);
        const casco = malla(fusionar([{ g: new THREE.SphereGeometry(0.62, 12, 8, 0, TAU, 0, Math.PI / 2), p: [0, 0, 0], c: 0xffd23b }, { g: new THREE.CylinderGeometry(0.7, 0.7, 0.07, 14), p: [0, 0, 0], c: 0xe0a800 }]), matV({}), true, true);
        casco.position.set(4.3, 1.35, -8.4); casco.rotation.x = -0.15; g.add(casco);
        const lam = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c0, toneMapped: false })); lam.position.set(4.3, 1.65, -7.8); g.add(lam); W.lamCasco = lam;
    }
    // charco que refleja y gotas que caen de las estalactitas
    {
        const pm = new THREE.MeshStandardMaterial({ color: 0x0c1a48, metalness: 0.95, roughness: 0.06, envMapIntensity: 2.2 });
        const ch = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), pm); ch.rotation.x = -Math.PI / 2; ch.position.set(8.2, 0.05, -2.3); ch.scale.set(1, 0.7, 1); g.add(ch);
        const og = new THREE.RingGeometry(0.9, 1, 24), om = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
        const io = new THREE.InstancedMesh(og, om, 3); io.frustumCulled = false; g.add(io);
        W.ondas = [{ t: -0.2 }, { t: -1.1 }, { t: -2 }]; W.ondasIm = io;
        const gm = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.9 });
        W.gota = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), gm); W.gota.scale.y = 1.6; W.gota.position.set(8.2, 9, -2.3); g.add(W.gota); W.gotaT = 0;
    }
    // murciélagos que cruzan (cuerpos y alas en tres mallas instanciadas)
    const NB = 5, mur = [];
    {
        const mat = new THREE.MeshStandardMaterial({ color: 0x15102a, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
        const ala = new THREE.BufferGeometry(); ala.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.1, 0, 0.9, 0.35, 0.1, 0.7, -0.2, 0, 0.3, -0.3, 0]), 3)); ala.setIndex([0, 1, 2, 0, 2, 3]); ala.computeVertexNormals();
        W.murCuerpo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.25, 0), mat, NB); W.murAlaD = new THREE.InstancedMesh(ala, mat, NB); W.murAlaI = new THREE.InstancedMesh(ala, mat, NB);
        [W.murCuerpo, W.murAlaD, W.murAlaI].forEach(function (m) { m.frustumCulled = false; g.add(m); });
        for (let i = 0; i < NB; i++) mur.push({ x: -30, d: 1, esp: 1 + i * 2.2, y: 6 + r() * 3, z: -6 - r() * 9, f: r() * 6, v: 5 + r() * 3 });
    }
    // motas brillantes flotando y esporas verdes junto a los hongos
    const mo = motas(90, [-14, 0.5, -14, 14, 8.5, 3], 0x9fe8ff, 0.2); g.add(mo.pts);
    const es = motas(40, [-15, 0.3, -16, 15, 3.5, 4], 0xb8ffd8, 0.14, 0.7); g.add(es.pts);
    if (W.farolas) g.add(brillos(W.farolas, 0xffd27a, 3.4, 0.7));

    // luces
    const hemi = new THREE.HemisphereLight(0x9a8cff, 0x30205a, 0.85); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xdce6ff, 1.35); sol.position.set(-5, 10, 9); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    const pc = new THREE.PointLight(0x45e0ff, 50, 22, 2); pc.position.set(-9, 3, -4); g.add(pc); luces.push(pc);
    const pm2 = new THREE.PointLight(0xff5fd2, 44, 22, 2); pm2.position.set(9.5, 3, -5); g.add(pm2); luces.push(pm2);
    W.luces = luces;

    let cadena = 0, susto = 0, cT = 0;
    W.on = function (n) { if (n === "giro" || n === "acierto") { cadena = n === "acierto" ? 2.8 : 1.5; cT = 0; } if (n === "acierto") susto = 3; };
    const cOs = new THREE.Color();
    W.tick = function (dt, t) {
        const v = E.viv, vel = 1 + v.exc * 1.2 + v.fiesta * 2.2;
        cadena = Math.max(0, cadena - dt); susto = Math.max(0, susto - dt); cT += dt;
        racimos.forEach(function (k, ci) {
            const pulso = 0.6 + 0.35 * Math.sin(t * 1.6 * vel + ci * 1.3), lampa = v.lamp.t > 0 ? Math.min(1, v.lamp.t) : 0;
            k.mat.emissiveIntensity = pulso + (cadena > 0 ? 1.0 * Math.max(0, Math.sin((t * 7) - ci * 1.6)) : 0) + lampa * 0.5 + v.fiesta * 0.6;
            if (lampa > 0) k.mat.emissive.lerp(v.lamp.c, 0.08); else k.mat.emissive.lerp(cOs.set(k.e), 0.04);
            k.inst.forEach(function (q, i) {
                const f = 1 + (cadena > 0 ? 0.24 * Math.max(0, Math.sin(t * 8 - ci * 1.6 - i * 0.7)) : 0) + 0.04 * Math.sin(t * 2 * vel + q.f);
                Pp.set(q.x, q.y, q.z); Eu.set(q.rx, 0, q.rz); Q.setFromEuler(Eu); Sc.set(q.w * f, q.h * f, q.w * f); Mx.compose(Pp, Q, Sc); k.im.setMatrixAt(i, Mx);
            });
            k.im.instanceMatrix.needsUpdate = true;
        });
        // cristalitos: titilan y se encienden en ola de izquierda a derecha
        for (let i = 0; i < NCR; i++) {
            const q = cris[i], ola = cadena > 0 ? Math.max(0, 1 - Math.abs((q.x + 18) / 36 * 2.4 - cT * 2.2) * 1.6) : 0;
            const f = q.s * (1 + 0.25 * Math.sin(t * 2.4 * vel + q.f) + ola * 1.4 + v.fiesta * 0.3);
            Pp.set(q.x, q.y + f * 0.35, q.z); Eu.set(0, q.ry, q.rz); Q.setFromEuler(Eu); Sc.set(f, f * 2.2, f); Mx.compose(Pp, Q, Sc); W.cristalitos.setMatrixAt(i, Mx);
        }
        W.cristalitos.instanceMatrix.needsUpdate = true;
        // farol: parpadeo cálido
        W.luzFarol.intensity = 50 + Math.sin(t * 9) * 5 + Math.sin(t * 23) * 3; W.haloFarol.material.opacity = 0.5 + Math.sin(t * 9) * 0.1;
        W.lamCasco.material.color.setHSL(0.13, 1, 0.8 + 0.1 * Math.sin(t * 5));
        // motas y esporas
        const p = mo.p;
        for (let i = 0; i < mo.n; i++) { p[i * 3 + 1] += (0.12 + (i % 5) * 0.03) * dt * (vel + cadena); p[i * 3] += Math.sin(t * 0.5 + i) * 0.1 * dt; if (p[i * 3 + 1] > 8.8) p[i * 3 + 1] = 0.4; }
        mo.pts.geometry.attributes.position.needsUpdate = true;
        const pe = es.p;
        for (let i = 0; i < es.n; i++) { pe[i * 3 + 1] += (0.05 + (i % 4) * 0.02) * dt; pe[i * 3] += Math.sin(t * 0.4 + i * 1.7) * 0.15 * dt; if (pe[i * 3 + 1] > 3.6) pe[i * 3 + 1] = 0.3; }
        es.pts.geometry.attributes.position.needsUpdate = true;
        est.pts.material.opacity = 0.8 + 0.15 * Math.sin(t * 2.7);
        // gota que cae al charco y ondas
        W.gotaT += dt; const y = 9.2 - Math.pow(Math.max(0, W.gotaT - 0.4), 2) * 9.5;
        W.gota.position.y = y; W.gota.visible = W.gotaT > 0.4 && y > 0.1;
        if (y <= 0.05 && W.gotaT > 0.5) { W.gotaT = -(2 + Math.random() * 2) / vel; W.ondas[(Math.random() * 3) | 0].t = 0; }
        W.ondas.forEach(function (o, i) {
            o.t += dt * vel; const u = o.t / 1.8, s = u >= 0 && u <= 1 ? 2.1 * u : 0.0001;
            Pp.set(8.2, 0.07, -2.3); Eu.set(-Math.PI / 2, 0, 0); Q.setFromEuler(Eu); Sc.set(s, s * 0.7, 1); Mx.compose(Pp, Q, Sc); W.ondasIm.setMatrixAt(i, Mx);
        });
        W.ondasIm.instanceMatrix.needsUpdate = true;
        // murciélagos
        for (let i = 0; i < NB; i++) {
            const mu = mur[i];
            if (mu.esp > 0) { mu.esp -= dt * (1 + v.exc * 2 + (susto > 0 ? 3 : 0)); Sc.set(0, 0, 0); Mx.compose(Pp.set(0, -50, 0), Q.identity(), Sc); W.murCuerpo.setMatrixAt(i, Mx); W.murAlaD.setMatrixAt(i, Mx); W.murAlaI.setMatrixAt(i, Mx); if (mu.esp <= 0) { mu.d = Math.random() < 0.5 ? 1 : -1; mu.x = mu.d > 0 ? -22 : 22; mu.y = 5.4 + Math.random() * 3.4; } continue; }
            mu.x += mu.d * (mu.v + v.fiesta * 8 + (susto > 0 ? 6 : 0)) * dt;
            const by = mu.y + Math.sin(t * 2 + mu.f) * 0.8 + (susto > 0 ? 1.2 : 0), bz = -8 + Math.sin(t + mu.f) * 2 - i * 0.8, a = Math.sin(t * 18 + mu.f) * 0.8;
            Eu.set(0, mu.d > 0 ? 0 : Math.PI, 0); Q.setFromEuler(Eu); Sc.set(1, 1, 1); Mx.compose(Pp.set(mu.x, by, bz), Q, Sc); W.murCuerpo.setMatrixAt(i, Mx);
            Eu.set(0, 0, a); Q.setFromEuler(Eu); Mx.compose(Pp, Q, Sc); W.murAlaD.setMatrixAt(i, Mx);
            Eu.set(0, 0, -a); Q.setFromEuler(Eu); Sc.set(-1, 1, 1); Mx.compose(Pp, Q, Sc); W.murAlaI.setMatrixAt(i, Mx);
            if (Math.abs(mu.x) > 24) mu.esp = 4 + Math.random() * 6;
        }
        W.murCuerpo.instanceMatrix.needsUpdate = true; W.murAlaD.instanceMatrix.needsUpdate = true; W.murAlaI.instanceMatrix.needsUpdate = true;
    };
    W.liberar = function () { W.muerto = true; liberar(g); hex.dispose(); };
    return W;
}

// ======================================================================================================================
// 1. LA LAGUNA DEL FARO (de noche)
// ======================================================================================================================

function mundoCosta(E) {
    const g = new THREE.Group(), r = azar(23), W = { grupo: g, cam: { pos: [0, 4.6, 12.8], mira: [0, 2.2, 0] } };
    W.fog = new THREE.Fog(0x0c2244, 24, 130); W.fondo = C(0x06122e);
    const luces = [];
    g.add(cielo([[0, "#2f78a8"], [0.1, "#1a5088"], [0.28, "#0c2a5a"], [1, "#040a26"]], "#06122e"));
    const est = motas(320, [-80, 6, -92, 80, 55, -40], 0xffffff, 0.5, 0.95); g.add(est.pts);
    const luna = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, toneMapped: false })); luna.position.set(17, 18.5, -100); g.add(luna);
    const lunaH = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xcfe4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); lunaH.scale.set(44, 44, 1); lunaH.position.copy(luna.position); g.add(lunaH);

    // relieve: laguna ovalada con dos penínsulas (faro a la izquierda, casa a la derecha), orilla de arena y colinas al fondo
    const lagoE = function (x, z) { return 1 - Math.pow((x - 2) / 30, 2) - Math.pow((z + 10) / 22, 2); };
    const pen = function (cx, cz, rd, x, z) { return Math.max(0, 1 - ((x - cx) * (x - cx) + (z - cz) * (z - cz)) / (rd * rd)); };
    function hL(x, z) {
        const e = lagoE(x, z);
        let y = e > 0 ? -Math.min(e * 4, 1.8) : Math.min(-e * 2.2, 2.4) + ruido(x, z) * 0.45 * clamp(-e * 3, 0, 1);
        [[-10.5, -7, 6.2], [9.5, -9.5, 5.6]].forEach(function (p) { const k = pen(p[0], p[1], p[2], x, z); if (k > 0) y = Math.max(y, -1.8 + 2.7 * Math.pow(k, 0.55)); });
        return y;
    }
    const cLecho = C(0x0f3446), cArena0 = C(0x6c6a58), cArena1 = C(0x8e876a), cPasto0 = C(0x2c6638), cPasto1 = C(0x4b8c4a), cT = C(0);
    g.add(malla(terreno(230, 190, 0, -38, 92, 76, function (x, z, o, rr) {
        o.y = hL(x, z) + (rr() - 0.5) * 0.12;
        const t = clamp(0.5 + ruido(x, z) * 0.35 + (rr() - 0.5) * 0.4, 0, 1);
        o.c.copy(cLecho).lerp(cT.copy(cArena0).lerp(cArena1, t), suave(-1.2, -0.4, o.y)).lerp(cT.copy(cPasto0).lerp(cPasto1, t), suave(0.25, 0.9, o.y));
    }, 31), matV({}), false, true));
    // agua con olas
    const marG = new THREE.PlaneGeometry(92, 64, 46, 32); marG.rotateX(-Math.PI / 2);
    const mar = malla(marG, new THREE.MeshStandardMaterial({ color: 0x0b3a66, flatShading: true, metalness: 0.4, roughness: 0.3, envMapIntensity: 1.3 }), false, true);
    mar.position.set(2, -0.35, -10); g.add(mar);
    const mp = marG.attributes.position, mx0 = new Float32Array(mp.count), mz0 = new Float32Array(mp.count);
    for (let i = 0; i < mp.count; i++) { mx0[i] = mp.getX(i); mz0[i] = mp.getZ(i); }
    // senda de la luna sobre el agua
    {
        const c = lienzo(64, 256), x = c.getContext("2d"), q = azar(5);
        for (let i = 0; i < 90; i++) { const y = q() * 256, w = 6 + q() * 40, cx = 32 + (q() - 0.5) * 26 * (1 - y / 300); x.fillStyle = "rgba(255,246,220," + (0.25 + q() * 0.5) + ")"; x.fillRect(cx - w / 2, y, w, 2 + q() * 3); }
        const tx = texDe(c, false); tx.wrapT = THREE.RepeatWrapping; W.senda = tx;
        const sd = new THREE.Mesh(new THREE.PlaneGeometry(7, 22), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        sd.rotation.x = -Math.PI / 2; sd.position.set(3.6, -0.2, -11); g.add(sd);
    }
    // islotes (las mismas posiciones de siempre: el cofre, las 4 fichas y el gran botón)
    const islotes = [], espuma = [];
    function islote(x, z, rt, rb, top, pasto) {
        islotes.push({ g: new THREE.CylinderGeometry(rt, rb, 1.9, 9), p: [x, top - 0.95, z], c: 0x56667a });
        islotes.push({ g: new THREE.CylinderGeometry(rt - 0.04, rt - 0.04, 0.08, 9), p: [x, top - 0.04, z], c: pasto });
        espuma.push({ g: new THREE.RingGeometry(rb + 0.05, rb + 0.55, 24), p: [x, -0.3, z], r: [-Math.PI / 2, 0, 0], c: 0xcfe8ff });
    }
    islote(2.0, -2.6, 3.2, 3.9, 0.2, 0x3f8a3c);
    [-1.7, 0.55, 2.8, 5.05].forEach(function (x, i) { islote(x, 3.1 + (i % 2 === 0 ? 0.12 : -0.12), 1.0, 1.3, 0.15, 0x45963f); });
    islote(-3.6, 3.5, 1.5, 1.9, 0.05, 0x4a6a8a);
    g.add(malla(fusionar(islotes), matV({ roughness: 0.8 }), true, true));
    const esp = new THREE.Mesh(fusionar(espuma), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.add(esp); W.espuma = esp;
    // faro a rayas sobre su roca, en la península de la izquierda
    const yF = hL(-9.3, -6.4);
    {
        const partes = [{ g: new THREE.IcosahedronGeometry(2.1, 0), p: [0, 0.2, 0], s: [1.4, 0.7, 1.1], c: 0x5a6a86 }];
        for (let i = 0; i < 5; i++) partes.push({ g: new THREE.CylinderGeometry(0.78 - (i + 1) * 0.07, 0.78 - i * 0.07, 0.9, 10), p: [0, 1.3 + i * 0.9, 0], c: i % 2 ? 0xf5f7fb : 0xd8322e });
        partes.push({ g: new THREE.CylinderGeometry(0.85, 0.85, 0.12, 10), p: [0, 5.85, 0], c: 0x2a3040 }, { g: new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6), p: [0.85, 6.1, 0], c: 0x2a3040 });
        partes.push({ g: new THREE.ConeGeometry(0.7, 0.8, 10), p: [0, 7.05, 0], c: 0xd8322e });
        const fa = malla(fusionar(partes), matV({}), true, true); fa.position.set(-9.3, yF, -6.4); fa.scale.setScalar(0.78); g.add(fa);
        const cuarto = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 10), new THREE.MeshBasicMaterial({ color: 0xfff1a8, toneMapped: false })); cuarto.position.set(-9.3, yF + 6.25 * 0.78, -6.4); cuarto.scale.setScalar(0.78); g.add(cuarto);
        W.lampara = new THREE.Vector3(-9.3, yF + 6.25 * 0.78, -6.4);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff1a8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(4, 4, 1); halo.position.copy(W.lampara); g.add(halo); W.haloFaro = halo;
        const pl = new THREE.PointLight(0xffe0a0, 45, 28, 2); pl.position.copy(W.lampara).add(new THREE.Vector3(0.4, 0.3, 1.2)); g.add(pl); luces.push(pl); W.luzFaro = pl;
        // haz que barre la laguna (cono aditivo que se desvanece con la distancia)
        const cg = new THREE.ConeGeometry(2.6, 70, 20, 1, true); cg.translate(0, -35, 0);
        const cp = cg.attributes.position, ca = new Float32Array(cp.count * 4);
        for (let i = 0; i < cp.count; i++) { const u = clamp(-cp.getY(i) / 70, 0, 1), a = 0.2 * Math.pow(1 - u, 1.2); ca[i * 4] = 1; ca[i * 4 + 1] = 0.95; ca[i * 4 + 2] = 0.7; ca[i * 4 + 3] = a; }
        cg.setAttribute("color", new THREE.BufferAttribute(ca, 4));
        W.haz = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
        W.haz.position.copy(W.lampara); W.haz.frustumCulled = false; W.haz.renderOrder = 4; g.add(W.haz);
    }

    // el kit: palmas, plataneras, rocas, casa con ventanas encendidas, farolas, bancas, vallas y todo el fondo
    const H = nuevoHorno(W, g), RC = RK + "roca", LU = 0xa0b4f0, glows = [];
    const sobreTierra = function (x, z) { return hL(x, z) > 0.12; };
    islotesRocas();
    function islotesRocas() {
        const rim = function (x, z, rad, n, al) { for (let i = 0; i < n; i++) { const a = i / n * TAU + r(); H.poner(RC, x + Math.cos(a) * rad, -0.2, z + Math.sin(a) * rad, r() * TAU, al * (0.7 + r() * 0.6), { cerca: true, tinte: 0xb8c0d8 }); } };
        rim(2.0, -2.6, 3.5, 12, 0.62); [-1.7, 0.55, 2.8, 5.05].forEach(function (x, i) { rim(x, 3.1 + (i % 2 === 0 ? 0.12 : -0.12), 1.32, 6, 0.34); }); rim(-3.6, 3.5, 1.8, 7, 0.4);
    }
    [[4.9, -4.6, 1.7], [-0.6, -4.8, 1.4]].forEach(function (p) { H.poner(VG + "platanera", p[0], 0.2, p[1], r() * TAU, p[2], { cerca: true }); });
    H.poner(VG + "arbusto", -0.7, 0.2, -1.3, 0.4, 0.8, { cerca: true }); H.poner(FL + "hongos", 4.8, 0.2, -1.5, 1, 0.5, { cerca: true }); H.poner(FL + "tocon", -0.9, 0.2, -3.9, 2, 0.7, { cerca: true });
    for (let i = 0; i < 9; i++) { const a = 0.6 + i * 0.5 + r() * 0.3, rr = 2.5 + r() * 0.5, ru = i % 3 === 0 ? FL + "tulipan" : i % 3 === 1 ? FL + "margarita" : FL + "campanula"; H.poner(ru, 2 + Math.cos(a) * rr, 0.2, -2.6 - Math.abs(Math.sin(a)) * rr, r() * TAU, 0.5 + r() * 0.4, { cerca: true }); }
    [[-13.8, -3.0, 6.4], [-6.4, -11.4, 5.8], [13.2, -8.2, 6.2], [6.0, -12.8, 6.6], [12.4, -12.4, 6], [-15.8, -9.0, 5.6]].forEach(function (p) { H.poner(VG + "palma_coco", p[0], hL(p[0], p[1]), p[1], r() * TAU, p[2], { cerca: true }); });
    [[-7.4, -4.4], [-11.4, -3.6], [-14.4, -7.4], [-8.2, -11.6], [7.2, -6.8], [12.4, -5.4], [14.2, -10.6], [8.6, -13]].forEach(function (p) { if (sobreTierra(p[0], p[1])) H.poner(VG + "platanera", p[0], hL(p[0], p[1]), p[1], r() * TAU, 1.8 + r() * 0.7, { cerca: true }); });
    // casa de la península de la derecha, con las ventanas encendidas
    const yC = hL(9.5, -9.5);
    H.poner("10_edificios/casa_refugio", 9.5, yC, -9.5, -0.5, 4.6, { cerca: true, vidrioLuz: 0xffd27a });
    const luzCasa = new THREE.PointLight(0xffc870, 34, 18, 2); luzCasa.position.set(9.2, yC + 2.2, -6.6); g.add(luzCasa); luces.push(luzCasa);
    glows.push([8.7, yC + 1.5, -7.2], [10.6, yC + 1.5, -7.6]);
    [[-8, -4.2], [-13.6, -3.4], [6.4, -6.6], [13.4, -6.4], [-5.6, -9.6], [4.4, -12.2]].forEach(function (p) { if (sobreTierra(p[0], p[1])) { const y = hL(p[0], p[1]); H.poner(PR + "farola", p[0], y, p[1], 0, 2.6, { cerca: true }); glows.push([p[0], y + 2.55, p[1]]); } });
    [[-12.8, -4.4, 0.9], [11.6, -6.6, -0.9], [-8.6, -9, 0.2]].forEach(function (p) { if (sobreTierra(p[0], p[1])) H.poner(PR + "banca", p[0], hL(p[0], p[1]), p[1], p[2], 1.1, { cerca: true }); });
    [[-15.2, -5.5, 1.57], [-15.2, -8.8, 1.57], [-15.2, -12, 1.57], [6.4, -14.2, 0], [9.7, -14.2, 0], [13, -14.2, 0], [14.8, -10.6, 1.57], [14.8, -7.4, 1.57]].forEach(function (p) { if (sobreTierra(p[0], p[1])) H.poner(PR + "valla", p[0], hL(p[0], p[1]), p[1], p[2], 1.05, { cerca: true }); });
    esparcir(r, 18, [-17, -15, 16, -2], sobreTierra, function (x, z) { H.poner(VG + "arbusto", x, hL(x, z), z, r() * TAU, 0.8 + r() * 0.8, { cerca: true }); });
    esparcir(r, 12, [-17, -15, 16, -2], sobreTierra, function (x, z) { H.poner(RC, x, hL(x, z) - 0.05, z, r() * TAU, 0.4 + r() * 0.7, { cerca: true, tinte: 0xb8c0d8 }); });
    esparcir(r, 8, [-16, -14, 16, -2], sobreTierra, function (x, z) { H.poner(FL + "hongos", x, hL(x, z), z, r() * TAU, 0.4 + r() * 0.4, { cerca: true }); });
    // la orilla lejana: palmas, mangos, ceibas y arbustos a la luz de la luna
    esparcir(r, 16, [-60, -52, 60, -30], sobreTierra, function (x, z) { H.poner(VG + "palma_coco", x, hL(x, z), z, r() * TAU, 6 + r() * 3, { tinte: LU }); });
    esparcir(r, 10, [-60, -62, 60, -30], sobreTierra, function (x, z) { H.poner(VG + "mango", x, hL(x, z), z, r() * TAU, 5 + r() * 3.5, { tinte: LU }); });
    esparcir(r, 8, [-60, -62, 60, -30], sobreTierra, function (x, z) { H.poner(VG + "ceiba", x, hL(x, z), z, r() * TAU, 6 + r() * 4, { tinte: LU }); });
    esparcir(r, 30, [-60, -60, 60, -28], sobreTierra, function (x, z) { H.poner(VG + "arbusto", x, hL(x, z), z, r() * TAU, 1.2 + r() * 1.2, { tinte: LU }); });
    esparcir(r, 14, [-45, -55, 45, -2], function (x, z) { return Math.abs(x) > 19 && sobreTierra(x, z); }, function (x, z) { H.poner(VG + (r() < 0.5 ? "palma_coco" : "mango"), x, hL(x, z), z, r() * TAU, 5 + r() * 3, { tinte: LU }); });
    [[-40, -62, 5], [40, -66, 5.5], [0, -88, 7], [-70, -80, 8], [70, -84, 8]].forEach(function (p, i) { H.poner(RL + "colinas", p[0], 0, p[1], i * 1.3, p[2], { tinte: 0x6a84c8 }); });
    [[-72, -104, 11], [58, -106, 12], [-18, -112, 13], [100, -100, 11], [-105, -96, 11]].forEach(function (p, i) { H.poner(RL + "cerro_serrania", p[0], 0, p[1], i * 1.1, p[2], { tinte: 0x4a62a8 }); });
    [[-12, -132, 17], [92, -134, 19], [-100, -130, 17]].forEach(function (p, i) { H.poner(RL + "cordillera", p[0], 0, p[1], i * 0.5, p[2], { tinte: 0x3e56a0 }); });
    H.hornear().catch(function (e) { console.warn("[Cristal] laguna", e); });
    g.add(brillos(glows, 0xffd88a, 3.2, 0.75));

    // seres vivos: garzas en la orilla (miran al objeto iluminado), patos que nadan y peces que saltan
    const yG = function (x, z) { return Math.max(hL(x, z), -0.32); };
    const garzas = [{ x: -6.7, z: -3.9, ry: 1.4 }, { x: -6.8, z: -10.2, ry: 1.2 }, { x: 5.3, z: -10.8, ry: -1.4 }].map(function (q) { q.y = yG(q.x, q.z); q.f = r() * 6; return q; });
    const hG = dinam(W, g, AN + "garza", garzas.length, { sombra: true });
    const patos = [[-14, -16, 4, 2, 0.12], [-6, -21, 5, 2.4, -0.1], [9, -19, 6, 2, 0.1], [18, -13, 3, 2.4, -0.13], [-19, -10, 3, 2, 0.11], [12.5, 2.5, 2.2, 1.4, -0.16], [-11, 1.5, 2.4, 1.2, 0.14]].map(function (q) { return { cx: q[0], cz: q[1], rx: q[2], rz: q[3], v: q[4], f: r() * 6 }; });
    const hP = dinam(W, g, AN + "pato", patos.length, {});
    const peces = [];
    for (let i = 0; i < 6; i++) peces.push({ u: 1.5 + i * 0.8, x: 0, z: 0, dx: 0, dz: 1, L: 3, A: 1.4, m: i % 2 });
    const hPez = [dinam(W, g, AV + "pez_azul", 3, {}), dinam(W, g, AV + "pez_naranja", 3, {})];
    const NS = 6, sm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const salp = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 20), sm, NS); salp.frustumCulled = false; g.add(salp);
    const sal = []; for (let i = 0; i < NS; i++) { sal.push({ t: 9, x: 0, z: 0 }); salp.setColorAt(i, C(0x000000)); }
    // luciérnagas en dos capas que titilan a destiempo, y brillo de estrellas
    const lu1 = motas(40, [-17, 0.3, -14, 17, 3.2, 3], 0xd8ff7a, 0.24, 0.9), lu2 = motas(40, [-17, 0.3, -14, 17, 3.2, 3], 0xfff08a, 0.2, 0.9); g.add(lu1.pts, lu2.pts);
    // luces
    const hemi = new THREE.HemisphereLight(0x7aa8ff, 0x12305a, 1.05); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xbcd6ff, 1.5); sol.position.set(6, 12, 9); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    W.luces = luces;

    let mira = null, brinco = 0, haze = 0;
    /** Las garzas miran hacia un punto del mundo (o al frente si es null). */
    W.mirarA = function (v) { mira = v; };
    W.on = function (n) { if (n === "acierto") { brinco = 3; peces.forEach(function (p, i) { p.u = -0.15 * i; }); } };
    const dir = new THREE.Vector3(), UPV = new THREE.Vector3(0, -1, 0);
    W.tick = function (dt, t) {
        const vv = E.viv, vel = 1 + vv.exc * 1.1 + vv.fiesta * 2;
        brinco = Math.max(0, brinco - dt);
        // olas
        for (let i = 0; i < mp.count; i++) { const x = mx0[i], z = mz0[i]; mp.setY(i, Math.sin(x * 0.35 + t * 0.9 * vel) * 0.16 + Math.sin(z * 0.5 + t * 1.2 * vel) * 0.12); }
        mp.needsUpdate = true;
        W.senda.offset.y = (t * 0.03) % 1; W.senda.offset.x = Math.sin(t * 0.5) * 0.03;
        W.espuma.material.opacity = 0.25 + 0.08 * Math.sin(t * 1.4);
        est.pts.material.opacity = 0.75 + 0.2 * Math.sin(t * 3.1);
        // haz giratorio del faro
        haze += dt * (0.35 + vv.fiesta * 0.6);
        const yaw = -0.65 + Math.sin(haze) * 0.62, dd = 0.14 + 0.03 * Math.sin(t * 0.7);
        dir.set(Math.cos(yaw), -dd, Math.sin(yaw)).normalize();
        W.haz.quaternion.setFromUnitVectors(UPV, dir); W.haz.material.opacity = 0.85 + 0.15 * Math.sin(t * 3);
        W.haloFaro.material.opacity = 0.7 + 0.2 * Math.sin(t * 2); W.luzFaro.intensity = 45 + 8 * Math.sin(t * 2) + brinco * 10;
        // garzas
        garzas.forEach(function (q, i) {
            let ry = q.ry + Math.sin(t * 0.4 + q.f) * 0.15;
            if (mira) ry = Math.atan2(mira.x - q.x, mira.z - q.z);
            q.cur = q.cur == null ? ry : q.cur + Math.atan2(Math.sin(ry - q.cur), Math.cos(ry - q.cur)) * Math.min(1, dt * 3);
            hG.set(i, q.x, q.y + (brinco > 0 ? Math.abs(Math.sin(t * 8 + i)) * 0.25 : 0), q.z, q.cur, 1.5 + (i === 1 ? 0.2 : 0), Math.sin(t * 0.7 + q.f) * 0.03, 0);
        });
        hG.flush();
        // patos
        patos.forEach(function (q, i) {
            const a = t * q.v * vel + q.f, x = q.cx + Math.cos(a) * q.rx, z = q.cz + Math.sin(a) * q.rz, sg = q.v > 0 ? 1 : -1;
            hP.set(i, x, -0.34 + Math.sin(t * 2 + q.f) * 0.03 + (brinco > 0 ? Math.abs(Math.sin(t * 9 + i)) * 0.15 : 0), z, Math.atan2(-Math.sin(a) * q.rx * sg, Math.cos(a) * q.rz * sg), 0.9, 0, Math.sin(t * 1.6 + q.f) * 0.06);
        });
        hP.flush();
        // peces que saltan en arco y salpican
        peces.forEach(function (p, i) {
            const h = hPez[p.m], k = i >> 1;
            if (p.u >= 1.4) { p.u = -(1.5 + Math.random() * 4); const a = Math.random() * TAU, d = 5 + Math.random() * 11; p.x = 2 + Math.cos(a) * d; p.z = -9 + Math.sin(a) * d * 0.55; p.x = clamp(p.x, -16, 18); p.z = clamp(p.z, -22, -4.5); if (Math.abs(p.x - 2) < 4.5 && p.z > -6) p.z = -7; const b = Math.random() * TAU; p.dx = Math.cos(b); p.dz = Math.sin(b); p.L = 2.6 + Math.random() * 1.6; p.A = 1.1 + Math.random() * 0.8; }
            const wasN = p.u < 0; p.u += dt * (0.85 + vv.fiesta * 0.5);
            if (wasN && p.u >= 0) { const s = sal[(i * 2) % NS]; s.t = 0; s.x = p.x; s.z = p.z; }
            if (p.u >= 0 && p.u <= 1) {
                const u = p.u, y = -0.3 + Math.sin(Math.PI * u) * p.A, sl = Math.PI * p.A * Math.cos(Math.PI * u) / p.L;
                h.set(k, p.x + p.dx * p.L * (u - 0.5), y, p.z + p.dz * p.L * (u - 0.5), Math.atan2(p.dx, p.dz), 0.7, -Math.atan(sl), Math.sin(u * 14) * 0.2);
            } else {
                h.ocultar(k);
                if (p.u > 1 && p.u < 1.05) { const s = sal[(i * 2 + 1) % NS]; s.t = 0; s.x = p.x + p.dx * p.L * 0.5; s.z = p.z + p.dz * p.L * 0.5; if (E.fx && E.fx.emitir) E.fx.emitir(new THREE.Vector3(s.x, -0.2, s.z), 6, { vel: 1.4, g: 3, vida: 0.7, s: 0.2, colores: [0xbfe6ff, 0xffffff] }); }
            }
        });
        hPez[0].flush(); hPez[1].flush();
        sal.forEach(function (s, i) {
            s.t += dt; const u = clamp(s.t / 1.2, 0, 1), sc = 0.2 + u * 1.9;
            Va.set(s.x, -0.28, s.z); Ea.set(-Math.PI / 2, 0, 0); Qa.setFromEuler(Ea); Sa.set(sc, sc, 1); M4.compose(Va, Qa, Sa); salp.setMatrixAt(i, M4);
            salp.setColorAt(i, COL_A.setScalar(Math.pow(1 - u, 1.5) * 0.7));
        });
        salp.instanceMatrix.needsUpdate = true; salp.instanceColor.needsUpdate = true;
        // luciérnagas
        [lu1, lu2].forEach(function (lu, k) {
            const p = lu.p;
            for (let i = 0; i < lu.n; i++) { p[i * 3] += Math.sin(t * 0.6 + i * 1.3) * (0.5 + brinco) * dt; p[i * 3 + 1] += Math.cos(t * 0.8 + i * 0.7) * 0.3 * dt; p[i * 3 + 2] += Math.sin(t * 0.5 + i * 2.1) * 0.4 * dt; if (p[i * 3 + 1] < 0.3) p[i * 3 + 1] = 0.3; if (p[i * 3 + 1] > 3.4) p[i * 3 + 1] = 3.4; }
            lu.pts.geometry.attributes.position.needsUpdate = true; lu.pts.material.opacity = 0.35 + 0.6 * Math.abs(Math.sin(t * (1.1 + k * 0.5) + k * 2)) + brinco * 0.1;
        });
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}
// ======================================================================================================================
// 2. EL JARDÍN DE LAS BURBUJAS (de día)
// ======================================================================================================================

function mundoJardin(E) {
    const g = new THREE.Group(), r = azar(37), W = { grupo: g, cam: { pos: [0, 4.8, 10.4], mira: [0, 3.3, 0] } };
    W.fog = new THREE.Fog(0xcdeeff, 30, 125); W.fondo = C(0x9ad8ff);
    const luces = [];
    g.add(cielo([[0, "#fff2d4"], [0.08, "#d4f0ff"], [0.22, "#a4defc"], [0.6, "#5fb8f8"], [1, "#3a8ee0"]], "#fff2d4"));
    const solM = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2a8, fog: false, toneMapped: false })); solM.position.set(17, 13.5, -62); g.add(solM);
    const solH = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffe9a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); solH.scale.set(30, 30, 1); solH.position.copy(solM.position); g.add(solH);

    // pradera con relieve (llana en el centro, colinas al fondo) y senda de tierra que serpentea
    const camJ = function (z) { return 6 * Math.cos(z * 0.09); };
    function hJ(x, z) {
        const k = suave(10, 26, Math.hypot(x * 0.75, z + 3));
        return ruido(x, z) * 1.3 * k + suave(-18, -70, z) * 5 * (0.5 + 0.5 * ruido(x * 0.5, z * 0.5));
    }
    const cPA = C(0x58b83c), cPB = C(0x93de5a), cPC = C(0xb4e064), cTm = C(0);
    g.add(malla(terreno(230, 175, 0, -40, 92, 70, function (x, z, o, rr) {
        o.y = hJ(x, z);
        const t = clamp(0.5 + ruido(x * 1.3, z * 1.3) * 0.4 + (rr() - 0.5) * 0.35, 0, 1);
        o.c.copy(cPA).lerp(cPB, t);
        if (ruido(x * 0.6 + 3, z * 0.6) > 0.7) o.c.lerp(cTm.copy(cPC), 0.55);
    }, 5), matV({}), false, true));
    {
        const N = 70, pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [], ci = C(0xf2dfae), ce = C(0xd0b57a);
        for (let i = 0; i < N; i++) {
            const z = 6 - i * 1.0, w = 1.15 + (i < 6 ? 0.3 : 0) - i * 0.006;
            [-1, 1].forEach(function (s, k) {
                const x = camJ(z) + s * w, j = (i * 2 + k) * 3;
                pos[j] = x; pos[j + 1] = hJ(x, z) + 0.1; pos[j + 2] = z;
                const c = (k === 0 || k === 1) && false ? ce : ci; col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b;
            });
            if (i < N - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); gg.setAttribute("color", new THREE.BufferAttribute(col, 3)); gg.setIndex(idx); gg.computeVertexNormals();
        g.add(malla(gg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), false, true));
    }
    // arcoíris (un solo objeto de seis arcos)
    {
        const arcos = [];
        [0xff5f5f, 0xff9a3c, 0xffe14a, 0x5be37d, 0x4dabf7, 0x9b7bff].forEach(function (c, i) { arcos.push({ g: new THREE.TorusGeometry(10.5 - i * 0.62, 0.34, 6, 44, Math.PI), p: [4, -1.6, -24], c: c }); });
        g.add(new THREE.Mesh(fusionar(arcos), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, fog: false, depthWrite: false })));
    }
    const libreJ = function (x, z) { return !(Math.abs(x) < 3.9 && z > -4.8) && Math.abs(x - camJ(z)) > 1.6 && !(x > -9.6 && x < -6 && z > -5.8 && z < -1.2) && !(x > 6.2 && x < 10.4 && z > -3.4 && z < 0.2); };

    // el kit quieto: colinas, cerros, árboles, arbustos, macizos de flores, vallas, tocones y hongos
    const H = nuevoHorno(W, g);
    [[-30, -38, 7], [30, -42, 8], [0, -60, 10], [-62, -55, 9], [62, -58, 9], [-12, -85, 12], [40, -90, 12]].forEach(function (p, i) { H.poner(RL + "colinas", p[0], -0.4, p[1], i * 1.3, p[2]); });
    [[-72, -104, 13], [60, -106, 13], [-8, -114, 15], [105, -100, 12], [-108, -96, 12]].forEach(function (p, i) { H.poner(RL + "cerro_serrania", p[0], 0, p[1], i * 1.1, p[2]); });
    [[-14, -134, 17], [92, -136, 18], [-100, -132, 17]].forEach(function (p, i) { H.poner(RL + "cordillera", p[0], 0, p[1], i * 0.5, p[2]); });
    [[-12, -5.5, "mango", 5.6], [-15.5, -2, "canaguate", 6], [-10.8, -12.5, "canaguate", 6.4], [-17, -10, "mango", 6.8], [12.8, -6.4, "canaguate", 5.8], [16, -3, "mango", 6.5], [11, -13, "mango", 6.2], [17.5, -11, "canaguate", 6.6]].forEach(function (p) { H.poner(VG + p[2], p[0], hJ(p[0], p[1]), p[1], r() * TAU, p[3], { cerca: true }); });
    esparcir(r, 30, [-42, -48, 42, -15], function (x, z) { return Math.abs(x - camJ(z) * 0.3) > 6; }, function (x, z, i) { H.poner(VG + (i % 3 ? (i % 2 ? "mango" : "canaguate") : "ceiba"), x, hJ(x, z), z, r() * TAU, 5 + r() * 4, {}); });
    esparcir(r, 8, [-60, -62, 60, -36], function (x, z) { return Math.abs(x) > 12; }, function (x, z) { H.poner(VG + "ceiba", x, hJ(x, z), z, r() * TAU, 8 + r() * 3, {}); });
    esparcir(r, 44, [-24, -22, 24, 3], libreJ, function (x, z) { H.poner(VG + "arbusto", x, hJ(x, z), z, r() * TAU, 0.8 + r() * 1.0, { cerca: Math.abs(x) < 15 && z > -14 }); });
    esparcir(r, 8, [-18, -16, 18, 2], libreJ, function (x, z) { H.poner(FL + "macizo_flores", x, hJ(x, z), z, r() * TAU, 0.9 + r() * 0.5, { cerca: true }); });
    esparcir(r, 10, [-18, -16, 18, 2], libreJ, function (x, z) { H.poner(FL + "hongos", x, hJ(x, z), z, r() * TAU, 0.35 + r() * 0.3, { cerca: true }); });
    [[-13.2, -9.5, FL + "tocon", 0.8], [14.6, -8.8, FL + "tocon", 0.7], [-8.6, -13.6, FL + "tronco_caido", 0.8], [8.8, -14.4, FL + "tronco_caido", 0.8]].forEach(function (p) { H.poner(p[2], p[0], hJ(p[0], p[1]), p[1], r() * TAU, p[3], { cerca: true }); });
    for (let i = 0; i < 4; i++) { H.poner(PR + "valla", 10.6, hJ(10.6, -5 - i * 3.3), -5 - i * 3.3, Math.PI / 2, 1.05, { cerca: true }); H.poner(PR + "valla", -10.9, hJ(-10.9, -6.4 - i * 3.3), -6.4 - i * 3.3, Math.PI / 2, 1.05, { cerca: true }); }
    H.hornear().catch(function (e) { console.warn("[Cristal] jardín", e); });

    // flores que se mecen (instancias): se inclinan hacia el dedo y se agitan en ola con cada burbuja reventada
    const flores = [];
    function jardinera(ruta, n, a0, a1, caja, libre) {
        const it = [];
        esparcir(r, n, caja, libre || libreJ, function (x, z) { it.push({ x: x, z: z, y: hJ(x, z), a: a0 + r() * (a1 - a0), f: r() * 6, ry: r() * TAU, lx: 0, lz: 0 }); });
        const h = dinam(W, g, ruta, it.length, {});
        flores.push({ h: h, it: it });
    }
    jardinera(FL + "girasol", 14, 2.4, 3.8, [-17, -17, 17, -5.2], function (x, z) { return libreJ(x, z) && Math.abs(x) > 4.6; });
    jardinera(FL + "tulipan", 46, 0.9, 1.5, [-15, -14, 15, 3]);
    jardinera(FL + "margarita", 70, 0.65, 1.0, [-15, -14, 15, 3]);
    jardinera(FL + "campanula", 46, 0.8, 1.3, [-15, -14, 15, 3]);

    // máquina de burbujas con fuelle
    {
        const mq = malla(fusionar([{ g: new THREE.BoxGeometry(2, 1.2, 1.5), p: [0, 0.6, 0], c: 0x3a6fe0 }, { g: new THREE.BoxGeometry(2.2, 0.15, 1.7), p: [0, 1.25, 0], c: 0xffd43b }, { g: new THREE.CylinderGeometry(0.16, 0.16, 0.6, 8), p: [0.5, 1.6, 0], c: 0xffd43b }, { g: new THREE.TorusGeometry(0.3, 0.07, 6, 14), p: [0.5, 2.0, 0], r: [Math.PI / 2, 0, 0], c: 0xff5f8a }, { g: new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8), p: [-0.6, 1.0, 0.8], r: [Math.PI / 2, 0, 0], c: 0xff5f5f }]), matV({}), true, true);
        mq.position.set(-7.8, 0, -3.4); g.add(mq);
        const fue = new THREE.Group(); fue.position.set(-7.8 - 1.5, 0.5, -3.4); g.add(fue);
        const aco = [];
        for (let i = 0; i < 5; i++) aco.push({ g: new THREE.CylinderGeometry(0.55 - i * 0.02, 0.5, 0.22, 10), p: [-i * 0.2, 0.2, 0], r: [0, 0, Math.PI / 2], c: i % 2 ? 0xff9a3c : 0xffd43b });
        fue.add(malla(fusionar(aco), matV({}), true, true));
        W.fuelle = fue; W.boca = new THREE.Vector3(-7.3, 2.1, -3.4);
    }
    // molinetes
    W.molinetes = [];
    {
        const pos = [[-6.4, -6.5, 2.4], [6.8, -6.2, 2.9], [10.6, -3.2, 2.2], [-11.2, -1.8, 2.1], [3.8, -9.6, 2.6]];
        g.add(malla(fusionar(pos.map(function (p) { return { g: new THREE.CylinderGeometry(0.06, 0.08, p[2], 5), p: [p[0], p[2] / 2, p[1]], c: 0x8a6a3a }; })), matV({}), true, true));
        const aspas = [];
        [0xff5f5f, 0xffe14a, 0x4dabf7, 0x5be37d].forEach(function (c, i) { aspas.push({ g: new THREE.CircleGeometry(0.62, 3, 0, 1.4), p: [0, 0, 0], r: [0, 0, i * Math.PI / 2], c: c }); });
        const ge = fusionar(aspas), ma = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
        pos.forEach(function (p) { const mm = new THREE.Mesh(ge, ma); mm.position.set(p[0], p[2] + 0.1, p[1] + 0.1); g.add(mm); W.molinetes.push({ m: mm, v: 1.2 + r(), w: 0 }); });
    }
    // charco de jabón iridiscente
    {
        const cj = new THREE.Mesh(new THREE.CircleGeometry(2.2, 28), new THREE.MeshPhysicalMaterial({ color: 0xd8f1ff, roughness: 0.04, metalness: 0.3, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 900], transparent: true, opacity: 0.85, envMapIntensity: 2 }));
        cj.rotation.x = -Math.PI / 2; cj.position.set(8.2, 0.05, -1.6); cj.scale.set(1, 0.65, 1); g.add(cj); W.charco = cj;
    }
    // burbujas decorativas que suben
    {
        const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.3, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [250, 800], clearcoat: 1, envMapIntensity: 2.4, depthWrite: false });
        const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mat, 30); im.frustumCulled = false; g.add(im);
        W.burb = { im: im, q: [] };
        for (let i = 0; i < 30; i++) W.burb.q.push({ x: -7 + r() * 0.6, y: 2.2 + r() * 8, z: -3.4 + (r() - 0.5), s: 0.18 + r() * 0.3, v: 0.5 + r() * 0.7, f: r() * 6, ox: 0 });
    }
    // seres vivos: mariposas, aves, conejos y ovejas (instancias que se mueven solas)
    const NM = 12, mari = [];
    for (let i = 0; i < NM; i++) mari.push({ cx: -13 + r() * 26, cy: 1.6 + r() * 3.2, cz: -12 + r() * 14, f: r() * 6, v: 0.25 + r() * 0.2, R: 3 + r() * 3 });
    const hMari = dinam(W, g, AV + "mariposa", NM, { esc: true });
    const aves = [], NA = 6;
    for (let i = 0; i < NA; i++) aves.push({ cx: (r() - 0.5) * 8, cz: -12 - r() * 6, rx: 14 + r() * 10, rz: 5 + r() * 4, y: 6.4 + r() * 3.4, v: (0.07 + r() * 0.06) * (i % 2 ? 1 : -1), f: r() * 6 });
    const hAve = [dinam(W, g, AV + "ave_azul", 3, { esc: true }), dinam(W, g, AV + "ave_amarilla", 3, { esc: true })];
    const conejos = [[-9.2, -1.6], [7.4, -4.6], [-5, -9.4], [5.2, -11.6]].map(function (p) { return { x: p[0], z: p[1], tx: p[0], tz: p[1], t0: 0, dur: 1, esp: 1 + r() * 3, ry: r() * TAU, f: r() * 6 }; });
    const hCon = dinam(W, g, AN + "conejo", conejos.length, {});
    const ovejas = [[-11.5, -7.2], [11.8, -8.4], [3, -16]].map(function (p) { return { x: p[0], z: p[1], cx: p[0], cz: p[1], f: r() * 6 }; });
    const hOve = dinam(W, g, AN + "oveja", ovejas.length, {});
    // nubes del kit que cruzan despacio
    const nubes = [], NN = 10;
    for (let i = 0; i < NN; i++) nubes.push({ x: -80 + r() * 160, y: 10 + r() * 7, z: -42 - r() * 48, k: 2.4 + r() * 2.6, v: 0.25 + r() * 0.45, ry: r() * TAU });
    const hNub = dinam(W, g, RK + "nube", NN, { color: true });
    nubes.forEach(function (n, i) { void i; });
    // luces
    const hemi = new THREE.HemisphereLight(0xcfeaff, 0x6fbf4a, 1.35); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xfff0d0, 2.4); sol.position.set(8, 14, 9); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    W.luces = luces;

    let pop = 0, popP = null, susto = 0, nubesOk = false;
    W.on = function (n, v) {
        if (n === "pop") { pop = 1.4; susto = 2.2; W.molinetes.forEach(function (m) { m.v = 7; }); if (v) { popP = v.clone(); E.fx.emitir(v, 16, { vel: 3.5, g: 4, vida: 1, s: 0.28, colores: [0xff9ad8, 0x9ad8ff, 0xfff09a, 0xa8ffcf], dispersa: 0.2 }); } }
        if (n === "acierto") { pop = 2.2; susto = 3; popP = new THREE.Vector3(0, 1, 0); }
    };
    const M4b = new THREE.Matrix4(), Pp = new THREE.Vector3(), Qq = new THREE.Quaternion(), Ss = new THREE.Vector3();
    W.tick = function (dt, t) {
        const vv = E.viv, vel = 1 + vv.exc * 0.9 + vv.fiesta * 1.8 + pop * 0.5;
        pop = Math.max(0, pop - dt); susto = Math.max(0, susto - dt);
        W.molinetes.forEach(function (m) { m.v = lerp(m.v, 1.2 + vv.exc * 2 + vv.fiesta * 4, Math.min(1, dt * 1.3)); m.w += m.v * dt; m.m.rotation.z = m.w; });
        W.fuelle.scale.x = 1 + Math.max(0, Math.sin(t * 2.2 * vel)) * 0.4;
        W.charco.material.iridescenceIOR = 1.4 + Math.sin(t) * 0.1;
        // flores: vaivén, ola de la burbuja reventada e inclinación hacia el dedo
        const dedo = vv.dedo;
        flores.forEach(function (fl) {
            const h = fl.h; if (!h.listo) return;
            fl.it.forEach(function (q, i) {
                let ang = Math.sin(t * 0.9 * vel + q.f) * 0.07, ax = Math.sin(t * 0.7 + q.f * 1.3) * 0.03, gz = 0, gx = 0;
                if (pop > 0 && popP) { const d = Math.hypot(q.x - popP.x, q.z - popP.z), ond = Math.sin(d * 1.1 - (1.4 - pop) * 9) * Math.max(0, 1 - d * 0.06) * Math.min(1, pop) * 0.4; ang += ond; ax += ond * 0.6; }
                if (dedo) { const dx = dedo.x - q.x, dz = dedo.z - q.z, d = Math.hypot(dx, dz); if (d < 5) { const k = (1 - d / 5) * 0.55; gz = -dx / (d || 1) * k; gx = dz / (d || 1) * k; } }
                q.lz = lerp(q.lz, gz, Math.min(1, dt * 5)); q.lx = lerp(q.lx, gx, Math.min(1, dt * 5));
                h.set(i, q.x, q.y, q.z, q.ry, q.a, ax + q.lx, ang + q.lz);
            });
            h.flush();
        });
        // mariposas
        if (hMari.listo) {
            mari.forEach(function (m, i) {
                const a = t * m.v * vel + m.f, R = m.R * (1 + susto * 0.3), x = m.cx + Math.cos(a) * R, z = m.cz + Math.sin(a * 1.3) * R * 0.5, y = m.cy + Math.sin(t * 1.3 + m.f) * 0.7 + susto * 0.8;
                const hd = Math.atan2(-Math.sin(a) * R, Math.cos(a * 1.3) * 1.3 * R * 0.5);
                hMari.set(i, x, y, z, hd, 2.6, 0, Math.sin(t * 5 + m.f) * 0.25, 0.4 + 0.6 * Math.abs(Math.sin(t * 13 + m.f * 3)), 1);
            });
            hMari.flush();
        }
        // aves
        hAve.forEach(function (h, k) {
            if (!h.listo) return;
            for (let j = 0; j < 3; j++) {
                const q = aves[k * 3 + j], a = t * q.v * (1 + susto * 0.8) + q.f, sg = q.v > 0 ? 1 : -1;
                const x = q.cx + Math.cos(a) * q.rx, z = q.cz + Math.sin(a) * q.rz, y = q.y + Math.sin(t * 1.1 + q.f) * 0.5 + susto * 1.2;
                h.set(j, x, y, z, Math.atan2(-Math.sin(a) * q.rx * sg, Math.cos(a) * q.rz * sg), 1.9, 0, Math.sin(t * 8 + q.f) * 0.3 + 0.25 * sg, 1, 1 + 0.2 * Math.sin(t * 9 + q.f));
            }
            h.flush();
        });
        // conejos: saltitos hacia un punto cercano
        conejos.forEach(function (c, i) {
            c.esp -= dt;
            if (c.esp <= 0 && c.t0 >= c.dur) { c.tx = clamp(c.x + (Math.random() - 0.5) * 4, -12, 12); c.tz = clamp(c.z + (Math.random() - 0.5) * 3, -14, -0.5); if (!libreJ(c.tx, c.tz)) { c.tx = c.x; c.tz = c.z; } c.t0 = 0; c.dur = 0.9; c.sx = c.x; c.sz = c.z; c.esp = 1.5 + Math.random() * 3; c.ry = Math.atan2(c.tx - c.x, c.tz - c.z); }
            let y = 0;
            if (c.t0 < c.dur) { c.t0 += dt * (1 + susto * 0.6); const u = clamp(c.t0 / c.dur, 0, 1); c.x = lerp(c.sx, c.tx, u); c.z = lerp(c.sz, c.tz, u); y = Math.sin(u * Math.PI * 2) > 0 ? Math.sin(u * Math.PI * 2) * 0.35 : 0; } else if (susto > 0 && Math.sin(t * 9 + i) > 0.6) y = 0.12;
            hCon.set(i, c.x, hJ(c.x, c.z) + y, c.z, c.ry, 0.8);
        });
        hCon.flush();
        ovejas.forEach(function (o, i) { o.x = o.cx + Math.sin(t * 0.12 + o.f) * 2.2; o.z = o.cz + Math.cos(t * 0.1 + o.f) * 0.9; hOve.set(i, o.x, hJ(o.x, o.z) + Math.abs(Math.sin(t * 1.5 + o.f)) * 0.03, o.z, Math.atan2(Math.cos(t * 0.12 + o.f) * 0.12 * 2.2, -Math.sin(t * 0.1 + o.f) * 0.1 * 0.9), 1.3); });
        hOve.flush();
        // nubes
        if (hNub.listo) {
            nubes.forEach(function (n, i) { n.x += n.v * dt * vel; if (n.x > 85) n.x = -85; hNub.set(i, n.x, n.y, n.z, n.ry, n.k); if (!nubesOk) hNub.tinte(i, i % 3 === 0 ? 0xfff0ee : 0xffffff); });
            nubesOk = true; hNub.flush();
        }
        // burbujas decorativas
        W.burb.q.forEach(function (b, i) {
            b.y += b.v * dt * vel; b.ox = Math.sin(t * 0.8 + b.f) * 0.5;
            if (b.y > 10) { b.y = 2.2; b.x = i % 2 ? -7 + r() * 0.6 : 8.2 + (r() - 0.5) * 2; b.z = i % 2 ? -3.4 : -1.6 + (r() - 0.5) * 1.2; }
            Pp.set(b.x + b.ox, b.y, b.z); Ss.setScalar(b.s * (1 + 0.05 * Math.sin(t * 3 + b.f))); M4b.compose(Pp, Qq, Ss); W.burb.im.setMatrixAt(i, M4b);
        });
        W.burb.im.instanceMatrix.needsUpdate = true;
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}
// ======================================================================================================================
// 3. LA FERIA DE LA TORRE DE CRISTAL (al atardecer)
// ======================================================================================================================

/** Un puesto de feria: mostrador, postes, toldo de cuñas a rayas, faldón y golosinas (geometría local ya girada y colocada). */
function geoPuesto(x, z, ry, c1, c2) {
    const P = [{ g: new THREE.BoxGeometry(2.2, 1.0, 1.2), p: [0, 0.5, 0], c: 0xb07a4a }, { g: new THREE.BoxGeometry(2.4, 0.12, 1.4), p: [0, 1.06, 0], c: 0xe8c890 }];
    [[-1.05, -0.55], [1.05, -0.55], [-1.05, 0.55], [1.05, 0.55]].forEach(function (q) { P.push({ g: new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), p: [q[0], 1.15, q[1]], c: 0xf4e8d0 }); });
    for (let i = 0; i < 8; i++) {
        const c = i % 2 ? c1 : c2;
        P.push({ g: new THREE.ConeGeometry(2.0, 0.9, 8, 1, false, i * Math.PI / 4, Math.PI / 4), p: [0, 2.75, 0], c: c });
        P.push({ g: new THREE.CylinderGeometry(2.0, 1.9, 0.3, 8, 1, true, i * Math.PI / 4, Math.PI / 4), p: [0, 2.3, 0], c: c });
    }
    P.push({ g: new THREE.SphereGeometry(0.16, 8, 6), p: [0, 3.25, 0], c: 0xffc83d });
    [0xff5f6d, 0xffd43b, 0x45e0ff, 0xb28cff, 0x5be37d, 0xff9a3c].forEach(function (c, i) { P.push({ g: new THREE.SphereGeometry(0.17, 8, 6), p: [-0.85 + i * 0.34, 1.26, 0.1 + (i % 2) * 0.12], c: c }); });
    P.push({ g: new THREE.BoxGeometry(1.5, 0.4, 0.06), p: [0, 1.75, 0.62], c: 0xfff3d0 });
    const geo = fusionar(P); geo.rotateY(ry); geo.translate(x, 0, z);
    return geo;
}

function mundoTorre(E) {
    const g = new THREE.Group(), r = azar(59), W = { grupo: g, cam: { pos: [0, 4.8, 10.4], mira: [0, 3.3, 0] } };
    W.fog = new THREE.Fog(0xeaa0a4, 30, 140); W.fondo = C(0xff9a6a);
    const luces = [];
    g.add(cielo([[0, "#ffd9a0"], [0.06, "#ffb27a"], [0.16, "#ff7a6a"], [0.35, "#9a4a8a"], [1, "#2c2068"]], "#ffb27a"));
    const solM = new THREE.Mesh(new THREE.SphereGeometry(5.5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe6a0, fog: false, toneMapped: false })); solM.position.set(-24, 7.5, -88); g.add(solM);
    const solH = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffa860, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); solH.scale.set(64, 64, 1); solH.position.copy(solM.position); g.add(solH);
    const est = motas(120, [-80, 20, -92, 80, 60, -60], 0xffffff, 0.35, 0.55); g.add(est.pts);

    // suelo de pradera tibia
    function hF(x, z) { return ruido(x, z) * 1.1 * suave(14, 34, Math.hypot(x * 0.8, z + 4)) + suave(-26, -80, z) * 4.5 * (0.5 + 0.5 * ruido(x * 0.5, z * 0.5)); }
    const cG0 = C(0x6a9c3e), cG1 = C(0x9cc45a);
    g.add(malla(terreno(230, 175, 0, -40, 92, 70, function (x, z, o, rr) { o.y = hF(x, z); o.c.copy(cG0).lerp(cG1, clamp(0.5 + ruido(x * 1.2, z * 1.2) * 0.4 + (rr() - 0.5) * 0.35, 0, 1)); }, 7), matV({}), false, true));

    // el kit quieto: plaza, casa temática, zona de juegos, farolas, bancas, vallas, árboles y el paisaje lejano
    const H = nuevoHorno(W, g), glows = [];
    const libreF = function (x, z) { return !(Math.abs(x) < 12.5 && z > -14.5) && !(x > 1 && x < 16 && z < -16 && z > -27) && !(x < -6 && x > -18 && z < -9 && z > -22); };
    H.poner(CA + "plaza_cuadrada", 0, 0.03, -4, 0, 1, { esc: 1.0, cerca: true });
    H.poner("07_casas_tematicas/multisensorial", -12, 0, -17.5, 0.45, 7.4, { cerca: true });
    H.poner("09_zonas_de_juegos/zona_juegos_multisensorial", -14.5, 0, -6.5, 0.55, 5, { cerca: true });
    [[-9.2, -0.5], [9.2, -0.5], [-9.2, -6.5], [9.2, -6.5], [-4.3, -12.3], [3.2, -12.6], [-6.6, 1.0], [6.6, 1.0], [-9.4, -11.2], [9.8, -11.6]].forEach(function (p) { H.poner(PR + "farola", p[0], 0.03, p[1], 0, 3.3, { cerca: true }); glows.push([p[0], 3.3, p[1]]); });
    [[-7.6, -3.6, Math.PI / 2], [7.6, -3.6, -Math.PI / 2], [-7.6, -8.4, Math.PI / 2], [7.6, -8.4, -Math.PI / 2], [-3.4, -11.6, 0], [2.4, -11.8, 0]].forEach(function (p) { H.poner(PR + "banca", p[0], 0.03, p[1], p[2], 1.2, { cerca: true }); });
    for (let i = 0; i < 6; i++) H.poner(PR + "valla", -8.3 + i * 3.3, 0.03, -13.9, 0, 1.05, { cerca: true });
    for (let i = 0; i < 4; i++) { H.poner(PR + "valla", -10.8, 0.03, -2.4 - i * 3.3, Math.PI / 2, 1.05, { cerca: true }); H.poner(PR + "valla", 10.8, 0.03, -2.4 - i * 3.3, Math.PI / 2, 1.05, { cerca: true }); }
    esparcir(r, 22, [-26, -14, 26, 6], function (x, z) { return Math.abs(x) > 11.8 && libreF(x, z); }, function (x, z, i) { H.poner(VG + (i % 3 === 0 ? "palma_coco" : i % 3 === 1 ? "mango" : "canaguate"), x, hF(x, z), z, r() * TAU, 4.6 + r() * 2.4, { cerca: Math.abs(x) < 18 && z > -12 }); });
    esparcir(r, 34, [-55, -60, 55, -17], libreF, function (x, z, i) { H.poner(VG + (i % 4 === 0 ? "ceiba" : i % 4 === 1 ? "palma_coco" : i % 4 === 2 ? "mango" : "canaguate"), x, hF(x, z), z, r() * TAU, 5 + r() * 4, {}); });
    esparcir(r, 40, [-30, -20, 30, 5], function (x, z) { return libreF(x, z) && Math.abs(x) > 11; }, function (x, z) { H.poner(VG + "arbusto", x, hF(x, z), z, r() * TAU, 0.8 + r() * 0.9, { cerca: Math.abs(x) < 18 && z > -12 }); });
    esparcir(r, 16, [-26, -16, 26, 6], function (x, z) { return Math.abs(x) > 11.4 && libreF(x, z); }, function (x, z, i) { H.poner(FL + (i % 3 === 0 ? "macizo_flores" : i % 3 === 1 ? "girasol" : "tulipan"), x, hF(x, z), z, r() * TAU, i % 3 === 1 ? 1.8 : 1.0, { cerca: true }); });
    [[-40, -45, 6], [40, -48, 6.5], [0, -72, 8], [-62, -62, 9], [62, -66, 9]].forEach(function (p, i) { H.poner(RL + "colinas", p[0], -0.4, p[1], i * 1.3, p[2], { tinte: 0xe8c8b0 }); });
    [[-72, -104, 14], [60, -106, 14], [-8, -114, 16], [105, -100, 13], [-108, -96, 13]].forEach(function (p, i) { H.poner(RL + "cerro_serrania", p[0], 0, p[1], i * 1.1, p[2], { tinte: 0xe0a8c0 }); });
    [[-14, -134, 17], [92, -136, 18], [-100, -132, 17]].forEach(function (p, i) { H.poner(RL + "cordillera", p[0], 0, p[1], i * 0.5, p[2], { tinte: 0xd890b8 }); });
    [[-6.4, -9.6], [6.4, -9.6], [-6.7, -3.2], [6.7, -3.2], [-6.5, -6.4], [6.5, -6.4], [-2.8, -10.7], [2.8, -10.7]].forEach(function (p) { H.poner(FL + "macizo_flores", p[0], 0.05, p[1], r() * TAU, 1.0 + r() * 0.3, { cerca: true }); });
    H.hornear().catch(function (e) { console.warn("[Cristal] feria", e); });
    g.add(brillos(glows, 0xffd88a, 3.6, 0.85));
    W.glowsPts = g.children[g.children.length - 1];

    // fuente de la plaza: pila de piedra con agua, columna, copa y chorros de gotas
    {
        const fu = malla(fusionar([{ g: new THREE.CylinderGeometry(2.3, 2.5, 0.6, 14), p: [0, 0.3, 0], c: 0xcdb8b0 }, { g: new THREE.CylinderGeometry(2.45, 2.45, 0.14, 14), p: [0, 0.65, 0], c: 0xe8d8cc }, { g: new THREE.CylinderGeometry(0.28, 0.4, 1.9, 8), p: [0, 1.4, 0], c: 0xe2d2cc }, { g: new THREE.CylinderGeometry(1.0, 0.45, 0.4, 12), p: [0, 2.4, 0], c: 0xe8d8cc }, { g: new THREE.SphereGeometry(0.3, 8, 6), p: [0, 2.8, 0], c: 0xffc83d }]), matV({}), true, true);
        fu.position.set(0, 0.03, -8.4); g.add(fu);
        const ag = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), new THREE.MeshStandardMaterial({ color: 0x4db4ea, metalness: 0.3, roughness: 0.15 })); ag.rotation.x = -Math.PI / 2; ag.position.set(0, 0.6, -8.4); g.add(ag);
        const nF = 70, gg = new THREE.BufferGeometry(); W.fuente = { n: nF, p: new Float32Array(nF * 3) }; gg.setAttribute("position", new THREE.BufferAttribute(W.fuente.p, 3));
        W.fuente.pts = new THREE.Points(gg, new THREE.PointsMaterial({ size: 0.22, map: texBrillo(), color: 0xcfeeff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); W.fuente.pts.frustumCulled = false; g.add(W.fuente.pts);
    }
    // puestos de feria (un solo objeto con tres puestos)
    g.add(malla(mergeGeometries([geoPuesto(-7.6, -10.4, 0.5, 0xff5f6d, 0xfff3e0), geoPuesto(0.4, -13.0, 0, 0x4dabf7, 0xffe14a), geoPuesto(10.6, -9.0, -0.7, 0xff8ac0, 0xffffff)], false), matV({}), true, true));
    // noria de la feria (la rueda gira y las góndolas cuelgan siempre derechas)
    const NOR = { x: 14.2, z: -13.5, R: 3.6, hy: 4.8 }, gon = [];
    {
        const T = new THREE.Group(); T.position.set(NOR.x, 0, NOR.z); T.rotation.y = -0.5; g.add(T);
        const patas = [];
        [-0.75, 0.75].forEach(function (zz) { [-1, 1].forEach(function (s) { const L = Math.hypot(NOR.R * 0.6, NOR.hy); patas.push({ g: new THREE.CylinderGeometry(0.12, 0.14, L, 6), p: [s * NOR.R * 0.3, NOR.hy / 2, zz], r: [0, 0, -s * Math.atan2(NOR.R * 0.6, NOR.hy)], c: 0xf4e8d8 }); }); });
        patas.push({ g: new THREE.BoxGeometry(NOR.R * 1.5, 0.2, 2.0), p: [0, 0.1, 0], c: 0xb07a4a });
        T.add(malla(fusionar(patas), matV({}), true, true));
        const rueda = new THREE.Group(); rueda.position.y = NOR.hy; T.add(rueda);
        const est2 = [{ g: new THREE.CylinderGeometry(0.34, 0.34, 1.4, 10), r: [Math.PI / 2, 0, 0], c: 0xffc83d }];
        [-0.5, 0.5].forEach(function (zz) { est2.push({ g: new THREE.TorusGeometry(NOR.R, 0.07, 6, 36), p: [0, 0, zz], c: 0xff8ac0 }); est2.push({ g: new THREE.TorusGeometry(NOR.R * 0.62, 0.05, 6, 30), p: [0, 0, zz], c: 0xffe14a }); });
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; [-0.5, 0.5].forEach(function (zz) { est2.push({ g: new THREE.BoxGeometry(NOR.R, 0.06, 0.06), p: [Math.cos(a) * NOR.R / 2, Math.sin(a) * NOR.R / 2, zz], r: [0, 0, a], c: 0xf4e8d8 }); }); }
        rueda.add(malla(fusionar(est2), matV({}), true, true)); NOR.rueda = rueda;
        const gm = new THREE.InstancedMesh(fusionar([{ g: new THREE.BoxGeometry(0.8, 0.6, 0.9), p: [0, -0.35, 0], c: 0xffffff }, { g: new THREE.ConeGeometry(0.62, 0.35, 4), p: [0, 0.15, 0], r: [0, Math.PI / 4, 0], c: 0xffffff }, { g: new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), p: [0, 0.4, 0], c: 0x8a7a6a }]), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 8);
        gm.frustumCulled = false; T.add(gm); NOR.gm = gm;
        [0xff5f6d, 0x45e0ff, 0xffd43b, 0xb28cff, 0x5be37d, 0xff9a3c, 0xff8ac0, 0x4dabf7].forEach(function (c, i) { gm.setColorAt(i, C(c)); gon.push(i); });
        NOR.T = T;
    }
    // torre de cristal con vitrales (más alta y detallada: fuste de tres cuerpos, anillos de oro, balcón, cúpula, aguja y gema con satélites)
    const TOR = { x: 8.2, z: -19.5, esc: 0.62 };
    W.vitrales = [];
    {
        const Tg = new THREE.Group(); Tg.position.set(TOR.x, 0, TOR.z); Tg.scale.setScalar(TOR.esc); g.add(Tg);
        const cyl = function (rt, rb, h, y, c, seg) { return { g: new THREE.CylinderGeometry(rt, rb, h, seg || 8), p: [0, y, 0], c: c }; };
        const P = [cyl(4.6, 5.0, 0.7, 0.35, 0xc4aeb0), cyl(4.1, 4.5, 0.5, 0.95, 0xe2d2cc), cyl(2.9, 3.4, 5.0, 3.7, 0xe8d8e4), cyl(3.3, 3.3, 0.35, 6.4, 0xffc83d), cyl(2.5, 2.85, 4.4, 8.8, 0xdccaec), cyl(2.9, 2.9, 0.35, 11.1, 0xffc83d),
            cyl(3.4, 2.7, 0.4, 11.45, 0xe2d2cc), { g: new THREE.TorusGeometry(3.2, 0.09, 5, 24), p: [0, 12.0, 0], r: [Math.PI / 2, 0, 0], c: 0xffc83d }, cyl(1.7, 2.2, 3.0, 13.2, 0xcdb8f0), cyl(2.0, 2.0, 0.3, 14.85, 0xffc83d),
            { g: new THREE.SphereGeometry(1.9, 12, 8, 0, TAU, 0, Math.PI / 2), p: [0, 14.9, 0], c: 0x8a6ad8 }, cyl(0.04, 0.5, 2.6, 17.4, 0xffc83d, 8)];
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8; P.push({ g: new THREE.BoxGeometry(0.4, 5.2, 0.4), p: [Math.sin(a) * 3.25, 3.9, Math.cos(a) * 3.25], r: [0, a, 0], c: 0xd6c2cc }); P.push({ g: new THREE.ConeGeometry(0.3, 0.7, 4), p: [Math.sin(a) * 3.25, 6.85, Math.cos(a) * 3.25], c: 0xffc83d }); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; P.push({ g: new THREE.CylinderGeometry(0.1, 0.1, 0.7, 5), p: [Math.sin(a) * 3.2, 11.85, Math.cos(a) * 3.2], c: 0xffc83d }); }
        Tg.add(malla(fusionar(P), matV({ roughness: 0.55 }), true, true));
        // vitrales: ventanas arqueadas en seis caras de cada cuerpo, un solo objeto con color de vértice animado
        const niveles = [[3.5, 2.93, 1.1, 2.6], [8.8, 2.47, 0.95, 2.2], [13.0, 1.85, 0.8, 1.7]], pos = [], col = [];
        niveles.forEach(function (nv, ni) {
            for (let k = -3; k <= 2; k++) {
                const ph = (k + 0.5) * Math.PI / 4, nx = Math.sin(ph), nz = Math.cos(ph), ux = Math.cos(ph), uz = -Math.sin(ph), ap = nv[1] + 0.04, w = nv[2] / 2, hh = nv[3] / 2, cy = nv[0], v0 = pos.length / 3;
                const Pt = function (a, b) { pos.push(nx * ap + ux * a, cy + b, nz * ap + uz * a); };
                Pt(-w, -hh); Pt(w, -hh); Pt(w, hh); Pt(-w, -hh); Pt(w, hh); Pt(-w, hh);
                for (let s = 0; s < 6; s++) { const a0 = Math.PI - s * Math.PI / 6, a1 = Math.PI - (s + 1) * Math.PI / 6; Pt(0, hh); Pt(Math.cos(a0) * w, hh + Math.sin(a0) * w); Pt(Math.cos(a1) * w, hh + Math.sin(a1) * w); }
                for (let q = 0; q < 24; q++) col.push(1, 1, 1);
                W.vitrales.push({ v0: v0, n: 24, f: ni * 0.8 + (k + 3) * 0.55 });
            }
        });
        const vg = new THREE.BufferGeometry(); vg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); vg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
        const vm = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); vm.frustumCulled = false; Tg.add(vm); W.vitMesh = vm;
        // puerta del pie de la torre
        const puerta = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshBasicMaterial({ color: 0x4a2a6a })); puerta.position.set(0, 2.2, 5.05 * 0.84 + 0.02); Tg.add(puerta);
        // gema de cristal de la cima y satélites que la rodean
        const gema = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), new THREE.MeshPhysicalMaterial({ color: 0xb8a0ff, emissive: 0x7a4ae0, emissiveIntensity: 0.9, roughness: 0.05, transparent: true, opacity: 0.92, flatShading: true, clearcoat: 1 }));
        gema.scale.set(1, 1.9, 1); gema.position.y = 20.4; Tg.add(gema); W.gema = gema;
        const sat = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 6); sat.frustumCulled = false; Tg.add(sat); W.sat = sat;
        [0xff5fa8, 0x45e0ff, 0xffd43b, 0x5be37d, 0xff8a3c, 0xffffff].forEach(function (c, i) { sat.setColorAt(i, C(c)); });
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xc8a8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(9, 9, 1); halo.position.y = 20.4; Tg.add(halo); W.haloGema = halo;
        W.coronaMundo = new THREE.Vector3(TOR.x, 20.4 * TOR.esc, TOR.z);
        const pv = new THREE.PointLight(0xb28cff, 40, 26, 2); pv.position.set(TOR.x, 6, TOR.z + 4); g.add(pv); luces.push(pv); W.luzVitral = pv;
    }
    // guirnaldas de banderines entre postes (todas las banderas en un solo objeto; el viento mueve su punta)
    const bandas = [[[-10.4, 5.6, -0.6], [-5.2, 6.3, -9.4]], [[-5.2, 6.3, -9.4], [2.4, 6.5, -12.6]], [[2.4, 6.5, -12.6], [9.8, 5.8, -8.6]], [[9.8, 5.8, -8.6], [10.4, 5.6, -0.6]]];
    const bn = [], bp = [], bc = [], cuerda = [], postes = [], tonos = [0xff5fa8, 0x45e0ff, 0xffd43b, 0x9b7bff, 0x5be37d, 0xff8a3c];
    bandas.forEach(function (b, bi) {
        postes.push({ g: new THREE.CylinderGeometry(0.07, 0.09, b[0][1], 5), p: [b[0][0], b[0][1] / 2, b[0][2]], c: 0xf4e8d0 });
        const N = 12, pts = [];
        for (let i = 0; i <= N; i++) { const u = i / N; pts.push([lerp(b[0][0], b[1][0], u), lerp(b[0][1], b[1][1], u) - Math.sin(u * Math.PI) * 1.2, lerp(b[0][2], b[1][2], u)]); }
        for (let i = 0; i < N; i++) {
            const a = pts[i], c = pts[i + 1]; cuerda.push(a[0], a[1], a[2], c[0], c[1], c[2]);
            const col = C(tonos[(i + bi * 2) % 6]); bp.push(a[0], a[1], a[2], c[0], c[1], c[2], (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 0.85, (a[2] + c[2]) / 2);
            for (let q = 0; q < 3; q++) bc.push(col.r, col.g, col.b);
            bn.push({ i: (bp.length / 3 - 1), x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2 - 0.85, z: (a[2] + c[2]) / 2, f: i * 0.6 + bi });
        }
    });
    postes.push({ g: new THREE.CylinderGeometry(0.07, 0.09, bandas[3][1][1], 5), p: [bandas[3][1][0], bandas[3][1][1] / 2, bandas[3][1][2]], c: 0xf4e8d0 });
    g.add(malla(fusionar(postes), matV({}), true, true));
    {
        const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
        W.banderas = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); W.banderas.frustumCulled = false; g.add(W.banderas);
        const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(cuerda, 3));
        g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffe0b0 })));
    }
    // globos aerostáticos y cometas
    W.globos = [];
    [[-13, 6.5, -24, 0xff5f6d, 0xffd43b], [13, 9, -30, 0x45e0ff, 0xffffff], [-2, 11.5, -40, 0xb28cff, 0xff8ac0], [24, 7, -36, 0x5be37d, 0xffd43b]].forEach(function (b, i) {
        const partes = [{ g: new THREE.SphereGeometry(1.6, 12, 10), p: [0, 2.2, 0], s: [1, 1.15, 1], c: b[3] }, { g: new THREE.SphereGeometry(1.62, 12, 10, 0, TAU, 0.7, 0.5), p: [0, 2.2, 0], s: [1, 1.15, 1], c: b[4] }, { g: new THREE.BoxGeometry(0.7, 0.5, 0.7), p: [0, -0.1, 0], c: 0x8a5a2a }, { g: new THREE.CylinderGeometry(0.02, 0.02, 1.3, 3), p: [0.3, 0.55, 0.3], c: 0x4a3020 }, { g: new THREE.CylinderGeometry(0.02, 0.02, 1.3, 3), p: [-0.3, 0.55, -0.3], c: 0x4a3020 }];
        const m = malla(fusionar(partes), matV({ roughness: 0.6 }), false, false); m.position.set(b[0], b[1], b[2]); m.scale.setScalar(1.5); g.add(m); W.globos.push({ m: m, y0: b[1], f: i * 2 });
    });
    W.cometas = [];
    [[0xff5fa8, 0xffd43b, -8, 9.6, -30], [0x45e0ff, 0x9b7bff, 11, 10.5, -34], [0xffd43b, 0xff8a3c, 2, 8.4, -26]].forEach(function (c, i) {
        const k = new THREE.Group(), d = new THREE.BufferGeometry();
        d.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 1, 0, -0.6, 0, 0, 0, -1.2, 0, 0.6, 0, 0]), 3)); d.setIndex([0, 1, 3, 1, 2, 3]);
        k.add(new THREE.Mesh(d, new THREE.MeshBasicMaterial({ color: c[0], side: THREE.DoubleSide })));
        const cola = [new THREE.Vector3(0, -1.2, 0)]; for (let j = 1; j <= 6; j++) cola.push(new THREE.Vector3(Math.sin(j) * 0.35, -1.2 - j * 0.55, 0));
        k.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cola), new THREE.LineBasicMaterial({ color: c[1] })));
        k.position.set(c[2], c[3], c[4]); k.scale.setScalar(1.3); g.add(k); W.cometas.push({ g: k, x0: c[2], y0: c[3], f: i * 3 });
    });
    // aves de colores y nubes de atardecer (instancias)
    const NA = 7, aves = [];
    for (let i = 0; i < NA; i++) aves.push({ cx: (r() - 0.5) * 10, cz: -14 - r() * 10, rx: 14 + r() * 12, rz: 5 + r() * 5, y: 6.6 + r() * 3.6, v: (0.07 + r() * 0.06) * (i % 2 ? 1 : -1), f: r() * 6 });
    const hAve = [dinam(W, g, AV + "guacamaya", 4, { esc: true }), dinam(W, g, AV + "ave_azul", 3, { esc: true })];
    const nubes = [], NN = 9;
    for (let i = 0; i < NN; i++) nubes.push({ x: -80 + r() * 160, y: 9 + r() * 8, z: -45 - r() * 45, k: 2.4 + r() * 2.8, v: 0.3 + r() * 0.4, ry: r() * TAU });
    const hNub = dinam(W, g, RK + "nube", NN, { color: true });
    // luces
    const hemi = new THREE.HemisphereLight(0xffc8a8, 0x7a4a90, 1.3); g.add(hemi); luces.push(hemi);
    const sol = new THREE.DirectionalLight(0xffc890, 2.4); sol.position.set(-9, 8, 9); sol.target.position.set(0, 0, 0); g.add(sol, sol.target); W.sol = sol; luces.push(sol);
    W.luces = luces;

    let brisa = 0, nubesOk = false, voz = 0;
    W.on = function (n) {
        if (n === "estela") brisa = Math.min(2.5, brisa + 0.6);
        if (n === "acierto") { brisa = 3; voz = 3; if (E.fx && E.fx.emitir) [0, 1, 2].forEach(function (k) { setTimeout(function () { if (!W.muerto) E.fx.emitir(W.coronaMundo.clone().add(new THREE.Vector3((k - 1) * 1.5, k * 0.4, 1)), 26, { vel: 5.5, g: 2.2, vida: 1.4, s: 0.34, colores: [0xff5fa8, 0x45e0ff, 0xffd43b, 0x9b7bff, 0x5be37d] }); }, k * 260); }); }
    };
    const tmp = new THREE.Color(), Qn = new THREE.Quaternion(), Pn = new THREE.Vector3(), Sn = new THREE.Vector3(1, 1, 1), Mn = new THREE.Matrix4(), En = new THREE.Euler();
    W.tick = function (dt, t) {
        const vv = E.viv; brisa = Math.max(0, brisa - dt * 0.8); voz = Math.max(0, voz - dt);
        const vel = 1 + vv.exc * 1.0 + vv.fiesta * 2 + brisa * 0.4;
        // vitrales: el color recorre la torre
        const vc = W.vitMesh.geometry.attributes.color;
        W.vitrales.forEach(function (v) { tmp.setHSL(((t * 0.06 * vel + v.f * 0.15) % 1), 0.95, 0.6); for (let q = 0; q < v.n; q++) vc.setXYZ(v.v0 + q, tmp.r, tmp.g, tmp.b); });
        vc.needsUpdate = true;
        W.luzVitral.color.setHSL((t * 0.06 * vel) % 1, 0.8, 0.6); W.luzVitral.intensity = 36 + Math.sin(t * 2) * 8 + vv.fiesta * 30 + voz * 10;
        W.gema.rotation.y = t * 0.8 * vel; W.gema.position.y = 20.4 + Math.sin(t * 1.5) * 0.25; W.gema.material.emissiveIntensity = 0.8 + 0.4 * Math.sin(t * 3) + voz * 0.5 + vv.fiesta * 0.5;
        W.haloGema.material.opacity = 0.65 + 0.2 * Math.sin(t * 2.2); W.haloGema.scale.setScalar(9 + voz * 2);
        for (let i = 0; i < 6; i++) { const a = t * 0.9 * vel + i / 6 * TAU; En.set(0, 0, 0); Qn.setFromEuler(En); Pn.set(Math.cos(a) * 2.5, 20.4 + Math.sin(a * 2 + i) * 0.5, Math.sin(a) * 2.5); Sn.setScalar(1 + 0.3 * Math.sin(t * 4 + i)); Mn.compose(Pn, Qn, Sn); W.sat.setMatrixAt(i, Mn); }
        W.sat.instanceMatrix.needsUpdate = true;
        // banderines al viento
        const bpos = W.banderas.geometry.attributes.position, am = 0.3 + brisa * 0.1;
        bn.forEach(function (b) { bpos.setXYZ(b.i, b.x + Math.sin(t * 3.2 * vel + b.f) * am, b.y + Math.abs(Math.sin(t * 2.4 * vel + b.f)) * 0.1, b.z + Math.cos(t * 2.7 * vel + b.f) * am); });
        bpos.needsUpdate = true;
        // fuente
        {
            const fp = W.fuente.p;
            for (let i = 0; i < W.fuente.n; i++) {
                const u = ((t * 0.7 * (1 + vv.fiesta) + i / W.fuente.n * 3) % 1), a = i * 2.4 + Math.floor(t * 0.7 + i / W.fuente.n * 3) * 0.7, rad = (i % 3) * 0.5 + 0.4 + voz * 0.15;
                fp[i * 3] = Math.cos(a) * rad * u * 2; fp[i * 3 + 1] = 2.9 + Math.sin(u * Math.PI) * (1.4 + (i % 3) * 0.3 + voz * 0.5) - u * u * 0.9; fp[i * 3 + 2] = -8.4 + Math.sin(a) * rad * u * 2;
            }
            W.fuente.pts.geometry.attributes.position.needsUpdate = true;
        }
        // noria
        NOR.rueda.rotation.z -= dt * 0.18 * vel;
        const th = NOR.rueda.rotation.z;
        for (let i = 0; i < 8; i++) { const a = th + i / 8 * TAU; Pn.set(Math.cos(a) * NOR.R, NOR.hy + Math.sin(a) * NOR.R - 0.4, 0); En.set(0, 0, Math.sin(t * 1.3 + i) * 0.05); Qn.setFromEuler(En); Sn.set(1, 1, 1); Mn.compose(Pn, Qn, Sn); NOR.gm.setMatrixAt(i, Mn); }
        NOR.gm.instanceMatrix.needsUpdate = true;
        W.glowsPts.material.opacity = 0.75 + 0.12 * Math.sin(t * 2.3) + vv.fiesta * 0.1;
        W.globos.forEach(function (b) { b.m.position.y = b.y0 + Math.sin(t * 0.5 + b.f) * 0.6; b.m.rotation.z = Math.sin(t * 0.6 + b.f) * (0.06 + brisa * 0.05); b.m.position.x += Math.sin(t * 0.2 + b.f) * 0.2 * dt; });
        W.cometas.forEach(function (c) { c.g.position.x = c.x0 + Math.sin(t * 0.4 * vel + c.f) * 3; c.g.position.y = c.y0 + Math.sin(t * 0.7 * vel + c.f) * 0.9; c.g.rotation.z = Math.sin(t * 0.55 + c.f) * 0.3 + brisa * 0.05; });
        // aves de colores
        hAve.forEach(function (h, k) {
            if (!h.listo) return;
            const n = k === 0 ? 4 : 3;
            for (let j = 0; j < n; j++) {
                const q = aves[k === 0 ? j : 4 + j], a = t * q.v * (1 + brisa * 0.15) + q.f, sg = q.v > 0 ? 1 : -1;
                h.set(j, q.cx + Math.cos(a) * q.rx, q.y + Math.sin(t * 1.1 + q.f) * 0.5 + voz * 0.4, q.cz + Math.sin(a) * q.rz, Math.atan2(-Math.sin(a) * q.rx * sg, Math.cos(a) * q.rz * sg), k === 0 ? 2.2 : 2.0, 0, Math.sin(t * 8 + q.f) * 0.3 + 0.25 * sg, 1, 1 + 0.2 * Math.sin(t * 9 + q.f));
            }
            h.flush();
        });
        if (hNub.listo) {
            nubes.forEach(function (n, i) { n.x += n.v * dt * vel; if (n.x > 85) n.x = -85; hNub.set(i, n.x, n.y, n.z, n.ry, n.k); if (!nubesOk) hNub.tinte(i, i % 2 ? 0xffc8b8 : 0xffe0c8); });
            nubesOk = true; hNub.flush();
        }
    };
    W.liberar = function () { W.muerto = true; liberar(g); };
    return W;
}

export const MUNDOS = [mundoCueva, mundoCosta, mundoJardin, mundoTorre];
void lerp; void dinam;
