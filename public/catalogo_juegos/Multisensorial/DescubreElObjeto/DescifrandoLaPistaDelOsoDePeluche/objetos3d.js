/**
 * objetos3d.js — los objetos de las pistas del Radar como MODELOS 3D low-poly hechos por código (three.js r180): nada de pegatinas.
 * crearObjeto3D(id) devuelve un THREE.Group normalizado (máx. ~1 de ancho/alto, centrado, base en y = 0, de frente a +z) o null si no conoce el id.
 * crearFichaObjeto(id, alto) envuelve el modelo con la misma interfaz que la ficha troquelada de modelos3d.js (raiz, cuerpo, hit, brillo, blob…).
 * Geometrías y materiales son compartidos (userData.compartido), así que `liberar` no los destruye; modelos ≤ ~1 500 triángulos, canvas ≤ 256.
 */
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU, azar, clamp, lienzo, texDe, texBrillo, unico, compartido, fusionar } from "./modelos3d.js?v=20261209f";

// ------------------------------------------------------------------ materiales
/** Material estándar compartido (clave por color + opciones simples). */
function M(color, o, clave) {
    o = o || {};
    return unico("om" + color + (clave || JSON.stringify(o)), function () { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.6, metalness: 0 }, o)); });
}
/** Cristal/plástico transparente compartido. */
function Cr(color, op, o) {
    return unico("oc" + color + op + JSON.stringify(o || {}), function () {
        return new THREE.MeshPhysicalMaterial(Object.assign({
            color: color, transparent: true, opacity: op, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.5, envMapIntensity: 2.4,
            side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1, emissive: color, emissiveIntensity: 0.06
        }, o || {}));
    });
}
function Em(color, k) { return unico("oe" + color + k, function () { return new THREE.MeshBasicMaterial({ color: color, toneMapped: false }); }); }

// ------------------------------------------------------------------ texturas pequeñas (canvas ≤ 256)
function texRuido(clave, tam, base, motas, semilla) {
    return unico("rt" + clave, function () {
        const c = lienzo(tam, tam), x = c.getContext("2d"), r = azar(semilla || 3);
        x.fillStyle = base; x.fillRect(0, 0, tam, tam);
        motas.forEach(function (m) { for (let i = 0; i < m.n; i++) { x.fillStyle = m.c; const s = m.s * (0.5 + r()); x.fillRect(r() * tam, r() * tam, s, s); } });
        const t = texDe(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    });
}
function texGris(clave, tam, n, semilla) {   // relieve (bump) de granos
    return unico("rg" + clave, function () {
        const c = lienzo(tam, tam), x = c.getContext("2d"), r = azar(semilla || 9);
        x.fillStyle = "#808080"; x.fillRect(0, 0, tam, tam);
        for (let i = 0; i < n; i++) { const v = Math.floor(r() * 255); x.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; const s = 1 + r() * 2.2; x.fillRect(r() * tam, r() * tam, s, s); }
        const t = texDe(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    });
}
function texPintada(clave, tam, fn) {
    return unico("rp" + clave, function () { const c = lienzo(tam, tam), x = c.getContext("2d"); fn(x, tam); const t = texDe(c, true); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
}
const FELPA = function () { return texGris("felpa", 128, 2600, 21); };

// ------------------------------------------------------------------ geometrías
function esf(seg) { seg = seg || 16; return unico("oes" + seg, function () { return new THREE.SphereGeometry(1, seg, Math.max(6, Math.round(seg * 0.7))); }); }
function cil(seg, rt, rb) { rt = rt == null ? 1 : rt; rb = rb == null ? 1 : rb; seg = seg || 16; return unico("oci" + seg + "," + rt + "," + rb, function () { return new THREE.CylinderGeometry(rt, rb, 1, seg); }); }
function con(seg) { seg = seg || 12; return unico("oco" + seg, function () { return new THREE.ConeGeometry(1, 1, seg); }); }
function tor(R, r, seg, tub, arco) { return unico("oto" + [R, r, seg, tub, arco].join(), function () { return new THREE.TorusGeometry(R, r, tub || 8, seg || 20, arco || TAU); }); }
function lat(clave, pts, seg) { return unico("ola" + clave, function () { return new THREE.LatheGeometry(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg || 28); }); }
/** Perfil suavizado (Catmull-Rom 2D) para tornear huevo, manzana, copa… */
function perfil(pts, n) { const c = new THREE.SplineCurve(pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); })); return c.getPoints(n || 24).map(function (v) { return [Math.max(0.0001, v.x), v.y]; }); }
function hash3(x, y, z, s) { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 4.1) * 43758.5453; return v - Math.floor(v); }
/** Icosaedro deformado por ruido (rocas, coco, nuez, brócoli). */
function rocosa(clave, detalle, amp, semilla, sx, sy, sz, plano) {
    return unico("oro" + clave, function () {
        const g = new THREE.IcosahedronGeometry(1, detalle), p = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            const k = 1 + (hash3(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50), semilla) - 0.5) * amp;
            v.multiplyScalar(k); v.x *= sx || 1; v.y *= sy || 1; v.z *= sz || 1;
            if (plano != null && v.y < -plano) v.y = -plano;
            p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals(); return g;
    });
}
/** Caja con esquinas redondeadas (suaves). */
function cajaR(w, h, d, r, seg) {
    seg = seg || 5;
    return unico("ocr" + [w, h, d, r, seg].join(), function () {
        let g = new THREE.BoxGeometry(w, h, d, seg, seg, seg); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g = mergeVertices(g);
        const p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i); c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
            v.sub(c); if (v.lengthSq() > 1e-9) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
        }
        g.computeVertexNormals(); return g;
    });
}
/** Superelipsoide «mullido» (almohadas, cojines, colchones, panzas): exponente e < 1 → más cuadrado. UV planas (x, y). */
function mullido(w, h, d, e, seg) {
    return unico("omu" + [w, h, d, e, seg].join(), function () {
        const g = new THREE.SphereGeometry(1, seg || 28, Math.round((seg || 28) * 0.7)), p = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            const f = function (a) { return Math.sign(a) * Math.pow(Math.abs(a), e); };
            const x = f(v.x) * w / 2, y = f(v.y) * h / 2, z = f(v.z) * d / 2 * (1 - 0.5 * Math.pow(Math.abs(v.x), 2) * 0) ;
            p.setXYZ(i, x, y, z); uv.setXY(i, x / w + 0.5, y / h + 0.5);
        }
        g.computeVertexNormals(); return g;
    });
}
function curvaTubo(clave, pts, radio, seg, rad) { return unico("otu" + clave, function () { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(function (q) { return new THREE.Vector3(q[0], q[1], q[2]); })), seg || 20, radio, rad || 6, false); }); }
function hoja(clave, ancho, alto, prof, seg) {   // forma de hoja/pluma/pétalo extruida
    return unico("oho" + clave, function () {
        const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(ancho, alto * 0.25, ancho * 0.9, alto * 0.8, 0, alto); s.bezierCurveTo(-ancho * 0.9, alto * 0.8, -ancho, alto * 0.25, 0, 0);
        const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelThickness: prof * 0.4, bevelSize: prof * 0.4, bevelSegments: 1, curveSegments: seg || 10 });
        g.translate(0, 0, -prof / 2); return g;
    });
}

/** Añade una malla al grupo: ad(g, geo, mat, [x,y,z], [sx,sy,sz], [rx,ry,rz]). */
function ad(g, geo, mat, pos, esc, rot, sombra) {
    const m = new THREE.Mesh(geo, mat); pos = pos || [0, 0, 0]; esc = esc || [1, 1, 1]; rot = rot || [0, 0, 0];
    m.position.set(pos[0], pos[1], pos[2]); m.scale.set(esc[0], esc[1] == null ? esc[0] : esc[1], esc[2] == null ? esc[0] : esc[2]); m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = sombra !== false; m.receiveShadow = true; g.add(m); return m;
}
function sub(g, x, y, z) { const s = new THREE.Group(); s.position.set(x || 0, y || 0, z || 0); g.add(s); return s; }
function ojos(g, y, x, z, r, sep) { [-1, 1].forEach(function (s) { ad(g, esf(10), Em(0x151525), [s * x, y, z], [r, r, r * 0.6]); ad(g, esf(8), Em(0xffffff), [s * x + r * 0.3, y + r * 0.35, z + r * 0.35], [r * 0.32, r * 0.32, r * 0.2], null, false); }); void sep; }

// ------------------------------------------------------------------ los modelos
const MODELOS = {
    vidrio: function () {   // vaso de vidrio: pared gruesa, base gruesa y borde brillante
        const g = new THREE.Group();
        const ext = lat("vasoE", [[0.001, 0], [0.34, 0], [0.4, 0.06], [0.46, 0.95], [0.5, 1.1]], 32);
        const int = lat("vasoI", [[0.0, 0.22], [0.31, 0.24], [0.4, 1.05], [0.43, 1.1]], 32);
        ad(g, ext, Cr(0xb4e0ff, 0.42), null, null, null, false).renderOrder = 3;
        ad(g, int, Cr(0xe8f8ff, 0.22, { side: THREE.BackSide }), null, null, null, false).renderOrder = 2;
        ad(g, tor(0.465, 0.035, 32, 8), Cr(0xffffff, 0.8), [0, 1.1, 0], null, [Math.PI / 2, 0, 0], false).renderOrder = 4;
        ad(g, cil(28, 0.36, 0.36), Cr(0xbfe6ff, 0.55), [0, 0.13, 0], [1, 0.22, 1], null, false).renderOrder = 3;    // base gruesa
        ad(g, cil(10, 0.025, 0.04), Em(0xffffff), [-0.33, 0.62, 0.3], [1, 0.8, 1], [0, 0, -0.08], false);               // reflejo vertical
        ad(g, cil(10, 0.015, 0.025), Em(0xdff6ff), [0.35, 0.55, 0.28], [1, 0.5, 1], [0, 0, 0.09], false);
        ad(g, esf(8), Em(0xffffff), [-0.2, 0.2, 0.22], [0.05, 0.02, 0.02], null, false);
        return g;
    },
    canica: function () {   // canica de vidrio con espiral de color dentro
        const g = new THREE.Group();
        ad(g, esf(24), Cr(0xcfefff, 0.3), [0, 0, 0], [0.5, 0.5, 0.5], null, false).renderOrder = 4;
        const tx = texPintada("canicaTx", 128, function (x, t) {
            x.fillStyle = "#ffffff"; x.fillRect(0, 0, t, t);
            [["#ff3d81", 0.0], ["#2fa8ff", 0.33], ["#ffd23f", 0.66]].forEach(function (c) { x.fillStyle = c[0]; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(0, (c[1] + i) * t * 0.6); for (let k = 0; k <= 16; k++) x.lineTo(k * 8, (c[1] + i) * t * 0.6 + k * 4 + Math.sin(k * 0.8 + c[1] * 9) * 9); x.lineTo(t, (c[1] + i) * t * 0.6 + 60 + 22); for (let k = 16; k >= 0; k--) x.lineTo(k * 8, (c[1] + i) * t * 0.6 + k * 4 + 22 + Math.sin(k * 0.8 + c[1] * 9) * 9); x.fill(); } });
        });
        ad(g, esf(24), M(0xffffff, { map: tx, roughness: 0.2, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.35 }, "canicaN"), [0, 0, 0], [0.43, 0.43, 0.43]);
        ad(g, esf(10), Em(0xffffff), [-0.2, 0.22, 0.34], [0.09, 0.05, 0.03], [0, 0, 0.5], false);
        ad(g, esf(8), Em(0xdff4ff), [0.22, -0.2, 0.34], [0.04, 0.03, 0.02], null, false);
        return g;
    },
    espejo: function () {   // espejo de mano: marco rosado, luna con reflejo y mango
        const g = new THREE.Group();
        const luna = texPintada("espejoLuna", 128, function (x, t) {
            const gr = x.createLinearGradient(0, 0, t, t); gr.addColorStop(0, "#e9f8ff"); gr.addColorStop(0.5, "#8fd0ff"); gr.addColorStop(1, "#cdeaff"); x.fillStyle = gr; x.fillRect(0, 0, t, t);
            x.fillStyle = "rgba(255,255,255,0.75)"; x.beginPath(); x.moveTo(10, 90); x.lineTo(50, 10); x.lineTo(68, 10); x.lineTo(28, 100); x.fill();
            x.fillStyle = "rgba(255,255,255,0.45)"; x.beginPath(); x.moveTo(60, 120); x.lineTo(96, 30); x.lineTo(106, 30); x.lineTo(70, 124); x.fill();
        });
        const cara = new THREE.CircleGeometry(0.5, 32);
        ad(g, cara, M(0xffffff, { map: luna, metalness: 0.5, roughness: 0.08, envMapIntensity: 1.6, emissiveMap: luna, emissive: 0xffffff, emissiveIntensity: 0.25 }, "espejoM"), [0, 0.9, 0.06], [1, 1, 1], null, false);
        ad(g, tor(0.52, 0.07, 36, 10), M(0xff7ab8, { roughness: 0.25, metalness: 0.15 }), [0, 0.9, 0], [1, 1, 1.4]);
        ad(g, cil(24, 0.55, 0.55), M(0xff7ab8, { roughness: 0.35 }), [0, 0.9, -0.03], [1, 0.07, 1], [Math.PI / 2, 0, 0]);
        ad(g, cil(14, 0.07, 0.09), M(0xffd23f, { roughness: 0.3, metalness: 0.5 }), [0, 0.3, 0], [1, 0.45, 1]);
        ad(g, esf(14), M(0xff7ab8, { roughness: 0.3 }), [0, 0.02, 0], [0.12, 0.16, 0.12]);
        [-1, 1].forEach(function (s) { ad(g, esf(10), M(0xffe27a, { metalness: 0.6, roughness: 0.25 }), [s * 0.35, 1.37, 0.05], [0.05, 0.05, 0.05]); });
        return g;
    },
    hielo: function () {   // cubo de hielo translúcido con burbujitas y brillo en las aristas
        const g = new THREE.Group();
        const cubo = ad(g, cajaR(1, 1, 1, 0.14, 6), Cr(0xb9e6ff, 0.5, { roughness: 0.12, clearcoat: 0.6 }), [0, 0.5, 0], null, [0, 0.35, 0], false); cubo.renderOrder = 3;
        ad(g, cajaR(0.7, 0.7, 0.7, 0.1, 4), Cr(0xe6f7ff, 0.3), [0.02, 0.5, 0], null, [0.2, 0.35, 0.1], false).renderOrder = 2;
        const r = azar(8); for (let i = 0; i < 6; i++) ad(g, esf(8), Cr(0xffffff, 0.8), [(r() - 0.5) * 0.5, 0.25 + r() * 0.5, (r() - 0.5) * 0.4], [0.035, 0.035, 0.035].map(function (v) { return v * (0.6 + r()); }), null, false);
        ad(g, new THREE.TetrahedronGeometry(0.17, 0), Cr(0xffffff, 0.6), [0.1, 0.55, 0.05], null, [0.4, 0.6, 0.2], false);
        const e = new THREE.LineSegments(unico("hieloAristas", function () { return new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)); }), unico("hieloLinea", function () { return new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }); }));
        e.position.set(0, 0.5, 0); e.rotation.y = 0.35; e.scale.setScalar(0.99); g.add(e);
        ad(g, esf(8), Em(0xffffff), [-0.28, 0.82, 0.34], [0.12, 0.04, 0.03], [0, 0, 0.5], false);
        ad(g, esf(10), Cr(0x9fdcff, 0.7), [0.6, 0.04, 0.2], [0.14, 0.04, 0.12], null, false);   // charquito derritiéndose
        return g;
    },
    taza: function () {   // taza amarilla brillante con asa y café
        const g = new THREE.Group();
        ad(g, lat("tazaE", [[0.001, 0], [0.38, 0], [0.48, 0.1], [0.5, 0.85], [0.52, 0.9]], 28), M(0xffd028, { roughness: 0.18, metalness: 0.05 }, "tazaM"));
        ad(g, lat("tazaI", [[0.0, 0.1], [0.44, 0.14], [0.47, 0.88]], 28), M(0xffe27a, { roughness: 0.2, side: THREE.BackSide }, "tazaI"));
        ad(g, cil(28, 0.45, 0.45), M(0x5a3318, { roughness: 0.3 }), [0, 0.76, 0], [1, 0.02, 1]);
        ad(g, tor(0.51, 0.04, 28, 8), M(0xfff0a0, { roughness: 0.2 }), [0, 0.9, 0], null, [Math.PI / 2, 0, 0]);
        ad(g, tor(0.24, 0.07, 18, 8, Math.PI * 1.3), M(0xffd028, { roughness: 0.18 }), [0.56, 0.48, 0], [1, 1.15, 1], [0, 0, -Math.PI * 0.65]);
        ad(g, esf(10), Em(0xffffff), [-0.36, 0.45, 0.33], [0.03, 0.18, 0.03], [0, 0, 0.08], false);
        return g;
    },
    huevo: function () {   // huevo crema sobre un huevero rojo
        const g = new THREE.Group();
        const egg = perfil([[0.001, 0], [0.22, 0.04], [0.38, 0.22], [0.44, 0.5], [0.38, 0.8], [0.22, 1.02], [0.001, 1.1]], 20);
        ad(g, lat("huevo", egg, 28), M(0xffe9c4, { roughness: 0.3, emissive: 0xffd8a0, emissiveIntensity: 0.18 }), [0, 0.34, 0]);
        ad(g, lat("huevero", [[0.001, 0], [0.3, 0], [0.34, 0.04], [0.24, 0.22], [0.3, 0.34], [0.34, 0.38]], 20), M(0xe63946, { roughness: 0.35 }));
        ad(g, esf(8), Em(0xffffff), [-0.17, 0.95, 0.27], [0.06, 0.12, 0.03], [0, 0, 0.3], false);
        ad(g, esf(6), M(0xe2c8a0, {}, "mota"), [0.14, 0.7, 0.34], [0.03, 0.025, 0.02]);
        ad(g, esf(6), M(0xe2c8a0, {}, "mota"), [-0.05, 0.55, 0.42], [0.025, 0.02, 0.02]);
        return g;
    },
    manzana: function () {   // manzana roja brillante con tallo y hoja
        const g = new THREE.Group();
        const pf = perfil([[0.001, 0.08], [0.2, 0.0], [0.42, 0.12], [0.55, 0.45], [0.52, 0.78], [0.34, 0.97], [0.12, 0.93], [0.001, 0.86]], 22);
        ad(g, lat("manzana", pf, 30), M(0xe3202c, { roughness: 0.22 }), [0, 0, 0]);
        ad(g, curvaTubo("tallo", [[0, 0.86, 0], [0.02, 1.04, 0], [0.09, 1.18, 0]], 0.03, 6, 5), M(0x6b4423, { roughness: 0.8 }));
        const hj = ad(g, hoja("hojaM", 0.17, 0.42, 0.03, 8), M(0x3fbf3f, { roughness: 0.4 }), [0.1, 1.06, 0], null, [0.3, 0.2, -1.2]); void hj;
        ad(g, esf(8), Em(0xffb0b0), [-0.26, 0.6, 0.42], [0.07, 0.16, 0.04], [0, 0, 0.3], false);
        return g;
    },
    patito: function () {   // patito de hule amarillo
        const g = new THREE.Group(), am = M(0xffd21f, { roughness: 0.25 }, "patoM");
        ad(g, esf(20), am, [0, 0.4, 0], [0.62, 0.45, 0.5]);
        ad(g, esf(14), am, [-0.62, 0.78, 0], [0.18, 0.16, 0.14], [0, 0, 0.7]);                       // cola
        ad(g, esf(20), am, [0.3, 0.95, 0], [0.34, 0.34, 0.32]);                                       // cabeza
        ad(g, esf(12), M(0xff8a1f, { roughness: 0.3 }, "pico"), [0.66, 0.9, 0], [0.22, 0.07, 0.17]);  // pico
        [-1, 1].forEach(function (s) { ad(g, esf(10), Em(0x151525), [0.5, 1.02, s * 0.2], [0.06, 0.07, 0.04]); ad(g, esf(6), Em(0xffffff), [0.53, 1.05, s * 0.22], [0.02, 0.02, 0.015], null, false); });
        ad(g, esf(14), M(0xffbf0f, { roughness: 0.3 }, "ala"), [-0.12, 0.5, 0.36], [0.3, 0.2, 0.08], [0.2, 0, 0.3]);
        ad(g, esf(14), M(0xffbf0f, { roughness: 0.3 }, "ala"), [-0.12, 0.5, -0.36], [0.3, 0.2, 0.08], [-0.2, 0, 0.3]);
        ad(g, esf(8), Em(0xffffff), [0.05, 0.6, 0.45], [0.18, 0.04, 0.03], [0, 0, 0.2], false);
        return g;
    },
    globo: function () {   // globo rojo con nudo y cuerda
        const g = new THREE.Group();
        const pf = perfil([[0.001, 0.0], [0.08, 0.1], [0.3, 0.3], [0.5, 0.65], [0.5, 0.95], [0.34, 1.28], [0.12, 1.42], [0.001, 1.43]], 24);
        ad(g, lat("globo", pf, 28), M(0xff2d55, { roughness: 0.12, emissive: 0xff2d55, emissiveIntensity: 0.1 }), [0, 0.2, 0]);
        ad(g, con(10), M(0xff2d55, { roughness: 0.2 }), [0, 0.17, 0], [0.1, 0.12, 0.1], [Math.PI, 0, 0]);
        ad(g, curvaTubo("cuerdaGlobo", [[0, 0.12, 0], [0.08, -0.15, 0.02], [-0.06, -0.4, 0], [0.04, -0.7, 0.03]], 0.014, 16, 4), M(0xfff6e0, { roughness: 0.7 }), null, null, null, false);
        ad(g, esf(8), Em(0xffffff), [-0.27, 1.0, 0.38], [0.07, 0.22, 0.04], [0, 0, 0.3], false);
        ad(g, esf(8), Em(0xffc0cc), [0.3, 0.55, 0.36], [0.04, 0.06, 0.03], null, false);
        return g;
    },
    plato: function () {   // plato blanco con aro azul, apoyado para verse
        const g = new THREE.Group(), p = sub(g, 0, 0.55, 0); p.rotation.x = 1.0;
        ad(p, lat("plato", [[0.001, 0], [0.34, 0.01], [0.5, 0.06], [0.62, 0.15], [0.68, 0.2], [0.66, 0.22], [0.58, 0.17], [0.46, 0.1], [0.001, 0.07]], 36), M(0xfdfdfd, { roughness: 0.18, metalness: 0.02 }, "plato"));
        ad(p, tor(0.55, 0.018, 36, 6), M(0x2f7de1, { roughness: 0.3 }), [0, 0.14, 0], null, [Math.PI / 2, 0, 0]);
        ad(p, tor(0.41, 0.012, 36, 6), M(0x2f7de1, { roughness: 0.3 }), [0, 0.095, 0], null, [Math.PI / 2, 0, 0]);
        ad(p, tor(0.18, 0.012, 24, 6), M(0xff9a3c, { roughness: 0.3 }), [0, 0.08, 0], null, [Math.PI / 2, 0, 0]);
        ad(g, cil(10, 0.04, 0.05), M(0xc9a26b, { roughness: 0.6 }, "tope"), [0, 0.05, -0.1], [1, 0.1, 1], [0, 0, 0]);
        return g;
    },
    cuchara: function () {   // cuchara de metal brillante
        const g = new THREE.Group(), p = sub(g, 0, 0, 0), mt = M(0xf4f6fa, { metalness: 0.9, roughness: 0.14, envMapIntensity: 1.1 }, "metal");
        p.rotation.z = -0.45; p.rotation.x = 0.6;
        ad(p, esf(20), mt, [0, 1.05, 0], [0.32, 0.46, 0.1]);
        ad(p, esf(14), M(0xaab4c8, { metalness: 0.95, roughness: 0.3, side: THREE.BackSide }, "metalI"), [0, 1.07, 0.04], [0.26, 0.4, 0.07]);
        ad(p, cil(12, 0.06, 0.1), mt, [0, 0.35, 0], [1, 0.9, 0.6]);
        ad(p, cil(12, 0.1, 0.07), mt, [0, -0.2, 0], [1, 0.45, 0.6]);
        ad(p, esf(10), Em(0xffffff), [-0.14, 1.12, 0.1], [0.04, 0.2, 0.02], [0, 0, 0.1], false);
        return g;
    },

    // ---------------- suaves
    peluche: function () {   // oso de peluche de esferas, con barriga y orejas
        const g = new THREE.Group(), mp = M(0xb9763c, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.6 }, "osoP"), cl = M(0xf1cf9e, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.4 }, "osoC");
        ad(g, esf(20), mp, [0, 0.62, 0], [0.5, 0.56, 0.42]);                      // cuerpo
        ad(g, esf(16), cl, [0, 0.58, 0.28], [0.32, 0.38, 0.2]);                   // barriga
        ad(g, esf(20), mp, [0, 1.28, 0.02], [0.44, 0.4, 0.4]);                    // cabeza
        [-1, 1].forEach(function (s) {
            ad(g, esf(14), mp, [s * 0.36, 1.6, 0], [0.17, 0.17, 0.12]); ad(g, esf(10), cl, [s * 0.36, 1.6, 0.07], [0.09, 0.09, 0.06]);   // orejas
            ad(g, esf(14), mp, [s * 0.58, 0.75, 0.08], [0.17, 0.3, 0.17], [0, 0, s * -0.5]);                                              // brazos
            ad(g, esf(14), mp, [s * 0.26, 0.14, 0.14], [0.2, 0.17, 0.26]); ad(g, esf(8), cl, [s * 0.26, 0.12, 0.34], [0.1, 0.08, 0.04]);  // patas
            ad(g, esf(10), Em(0x1b1220), [s * 0.17, 1.35, 0.37], [0.045, 0.055, 0.03]); ad(g, esf(6), Em(0xffffff), [s * 0.18, 1.37, 0.39], [0.014, 0.014, 0.01], null, false);
        });
        ad(g, esf(14), cl, [0, 1.2, 0.36], [0.17, 0.13, 0.12]);
        ad(g, esf(10), M(0x2a1a14, { roughness: 0.35 }, "nariz"), [0, 1.26, 0.46], [0.07, 0.05, 0.04]);
        ad(g, esf(8), M(0xe63946, { roughness: 0.6 }, "lazo"), [-0.1, 0.98, 0.32], [0.08, 0.05, 0.03], [0, 0, 0.5]);
        ad(g, esf(8), M(0xe63946, { roughness: 0.6 }, "lazo"), [0.1, 0.98, 0.32], [0.08, 0.05, 0.03], [0, 0, -0.5]);
        ad(g, esf(8), M(0xe63946, { roughness: 0.6 }, "lazo"), [0, 0.98, 0.34], [0.035, 0.035, 0.03]);
        return g;
    },
    conejo: function () {   // conejito de peluche blanco con orejas largas
        const g = new THREE.Group(), bl = M(0xfff4f4, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.6 }, "conB"), rs = M(0xffa9c2, { roughness: 1 }, "conR");
        ad(g, esf(20), bl, [0, 0.55, 0], [0.46, 0.52, 0.4]);
        ad(g, esf(16), bl, [0, 0.52, 0.26], [0.3, 0.34, 0.18]);
        ad(g, esf(20), bl, [0, 1.15, 0.02], [0.4, 0.36, 0.36]);
        [-1, 1].forEach(function (s) {
            ad(g, esf(14), bl, [s * 0.2, 1.7, -0.02], [0.13, 0.4, 0.1], [0, 0, s * -0.12]); ad(g, esf(12), rs, [s * 0.2, 1.68, 0.04], [0.075, 0.32, 0.04], [0, 0, s * -0.12]);
            ad(g, esf(12), bl, [s * 0.53, 0.68, 0.06], [0.14, 0.27, 0.14], [0, 0, s * -0.5]);
            ad(g, esf(12), bl, [s * 0.25, 0.1, 0.12], [0.18, 0.14, 0.26]);
            ad(g, esf(10), Em(0x1b1220), [s * 0.15, 1.2, 0.34], [0.04, 0.05, 0.03]); ad(g, esf(6), Em(0xffffff), [s * 0.16, 1.22, 0.36], [0.013, 0.013, 0.01], null, false);
            ad(g, esf(8), rs, [s * 0.25, 1.08, 0.3], [0.07, 0.05, 0.03]);
        });
        ad(g, esf(8), M(0xff7ea1, { roughness: 0.5 }, "narizC"), [0, 1.12, 0.38], [0.05, 0.035, 0.03]);
        ad(g, esf(12), bl, [0, 0.4, -0.4], [0.17, 0.17, 0.17]);
        return g;
    },
    pollito: function () {   // pollito de peluche amarillo redondito
        const g = new THREE.Group(), am = M(0xffdb3a, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.6 }, "polA"), nj = M(0xff8a1f, { roughness: 0.5 }, "polN");
        ad(g, esf(22), am, [0, 0.62, 0], [0.62, 0.6, 0.55]);
        ad(g, esf(14), am, [0, 1.2, 0.02], [0.14, 0.17, 0.1], [0.2, 0, 0]);      // mechón
        ad(g, esf(14), am, [0.08, 1.16, 0.02], [0.1, 0.13, 0.08], [0.1, 0, -0.5]);
        ad(g, con(10), nj, [0, 0.62, 0.55], [0.13, 0.2, 0.1], [Math.PI / 2, 0, 0]);
        [-1, 1].forEach(function (s) {
            ad(g, esf(10), Em(0x1b1220), [s * 0.25, 0.76, 0.48], [0.06, 0.075, 0.04]); ad(g, esf(6), Em(0xffffff), [s * 0.265, 0.79, 0.5], [0.02, 0.02, 0.014], null, false);
            ad(g, esf(12), am, [s * 0.58, 0.55, 0.0], [0.17, 0.3, 0.2], [0, 0, s * -0.45]);
            ad(g, esf(8), M(0xff9ab0, { roughness: 1 }, "mejilla"), [s * 0.36, 0.52, 0.44], [0.09, 0.06, 0.03]);
            ad(g, cil(8, 0.025, 0.025), nj, [s * 0.18, 0.02, 0.08], [1, 0.14, 1]); ad(g, esf(8), nj, [s * 0.18, 0.0, 0.16], [0.14, 0.04, 0.12]);
        });
        return g;
    },
    gorro: function () {   // gorro de lana con puño y pompón
        const g = new THREE.Group();
        const punto = texPintada("punto", 128, function (x, t) { x.fillStyle = "#d83a4a"; x.fillRect(0, 0, t, t); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#ee5a68" : "#b92a3a"; x.fillRect(i * 8, 0, 4, t); } x.fillStyle = "rgba(0,0,0,0.12)"; for (let j = 0; j < 16; j++) x.fillRect(0, j * 8, t, 2); });
        const punto2 = texPintada("punto2", 128, function (x, t) { x.fillStyle = "#fff4e0"; x.fillRect(0, 0, t, t); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#fffaf0" : "#e8d8bc"; x.fillRect(i * 8, 0, 4, t); } });
        ad(g, esf(24), M(0xffffff, { map: punto, roughness: 1, bumpMap: FELPA(), bumpScale: 0.8 }, "gorroM"), [0, 0.5, 0], [0.62, 0.62, 0.62]);
        ad(g, cil(28, 0.66, 0.66), M(0xffffff, { map: punto2, roughness: 1 }, "gorroC"), [0, 0.2, 0], [1, 0.34, 1]);
        ad(g, tor(0.66, 0.06, 28, 8), M(0xfff4e0, { roughness: 1 }, "gorroCT"), [0, 0.37, 0], null, [Math.PI / 2, 0, 0]);
        ad(g, tor(0.66, 0.06, 28, 8), M(0xfff4e0, { roughness: 1 }, "gorroCT"), [0, 0.03, 0], null, [Math.PI / 2, 0, 0]);
        ad(g, esf(14), M(0xfff8ee, { roughness: 1, bumpMap: FELPA(), bumpScale: 2.4 }, "pompon"), [0, 1.14, 0], [0.24, 0.24, 0.24]);
        [[0.14, 1.2, 0.1], [-0.14, 1.2, -0.04], [0.02, 1.3, 0.04], [-0.08, 1.12, 0.17], [0.1, 1.08, -0.15]].forEach(function (p) { ad(g, esf(8), M(0xfff8ee, { roughness: 1 }, "pomponB"), p, [0.1, 0.1, 0.1]); });
        return g;
    },
    pantuflas: function () {   // par de pantuflas peludas rosadas
        const g = new THREE.Group(), fr = M(0xff8fc0, { roughness: 1, bumpMap: FELPA(), bumpScale: 2 }, "pantF"), sl = M(0xfff1f7, { roughness: 1 }, "pantS");
        [-1, 1].forEach(function (s) {
            const p = sub(g, s * 0.6, 0, 0); p.rotation.y = s * -0.18;
            ad(p, esf(18), sl, [0, 0.06, 0.1], [0.42, 0.09, 0.82]);
            ad(p, esf(20), fr, [0, 0.27, 0.34], [0.4, 0.3, 0.46]);                      // empeine
            ad(p, esf(18), fr, [0, 0.3, -0.12], [0.36, 0.28, 0.34]);                     // talón
            ad(p, tor(0.3, 0.1, 18, 8), fr, [0, 0.44, -0.12], [1, 1, 0.8], [Math.PI / 2, 0, 0]);   // borde del tobillo
            ad(p, esf(12), M(0xffd1e4, { roughness: 1 }, "pantP"), [0, 0.5, 0.52], [0.1, 0.07, 0.07]);
            [-1, 1].forEach(function (q) { ad(p, esf(8), M(0xffd1e4, { roughness: 1 }, "pantP"), [q * 0.09, 0.54, 0.55], [0.05, 0.05, 0.05]); });
        });
        return g;
    },
    pluma: function () {   // pluma azul turquesa con raquis
        const g = new THREE.Group(), p = sub(g, 0, 0, 0); p.rotation.z = -0.35;
        const tx = texPintada("pluma", 128, function (x, t) { const gr = x.createLinearGradient(0, t, 0, 0); gr.addColorStop(0, "#1b9aaa"); gr.addColorStop(0.6, "#4cc9f0"); gr.addColorStop(1, "#b5f0ff"); x.fillStyle = gr; x.fillRect(0, 0, t, t); x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 1; for (let i = 0; i < 40; i++) { x.beginPath(); x.moveTo(t / 2, i * 3.2); x.lineTo(i % 2 ? 4 : t - 4, i * 3.2 - 24); x.stroke(); } });
        ad(p, hoja("pluma", 0.3, 1.5, 0.03, 12), M(0xffffff, { map: tx, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x4cc9f0, emissiveIntensity: 0.1 }, "plumaM"), [0, 0.28, 0], [1, 1, 1], null, false);
        ad(p, curvaTubo("raquis", [[0, -0.1, 0], [0.01, 0.5, 0.01], [0, 1.1, 0], [-0.02, 1.7, 0]], 0.02, 14, 5), M(0xfff6e0, { roughness: 0.5 }, "raquis"));
        ad(p, cil(6, 0.014, 0.025), M(0xfff6e0, { roughness: 0.5 }, "raquis"), [0, -0.2, 0], [1, 0.3, 1]);
        return g;
    },
    oveja: function () {   // ovejita: nube de lana y cara oscura
        const g = new THREE.Group(), lan = M(0xfff6e6, { roughness: 1, bumpMap: FELPA(), bumpScale: 2 }, "ovL"), cr = M(0x3d3347, { roughness: 0.8 }, "ovC");
        [[0, 0.7, 0, 0.46], [0.36, 0.62, 0.1, 0.34], [-0.36, 0.62, 0.1, 0.34], [0.2, 0.95, -0.05, 0.3], [-0.2, 0.95, -0.05, 0.3], [0, 0.55, -0.3, 0.34], [0.3, 0.5, -0.25, 0.28], [-0.3, 0.5, -0.25, 0.28], [0, 0.95, 0.2, 0.28]].forEach(function (p) { ad(g, esf(14), lan, [p[0], p[1], p[2]], [p[3], p[3], p[3]]); });
        ad(g, esf(16), cr, [0, 0.78, 0.5], [0.24, 0.28, 0.24]);
        [-1, 1].forEach(function (s) {
            ad(g, esf(10), cr, [s * 0.32, 0.9, 0.5], [0.14, 0.07, 0.07], [0, 0, s * -0.3]);
            ad(g, esf(8), Em(0xffffff), [s * 0.1, 0.86, 0.7], [0.05, 0.06, 0.03]); ad(g, esf(6), Em(0x151525), [s * 0.1, 0.86, 0.73], [0.025, 0.03, 0.02]);
            ad(g, cil(8, 0.05, 0.05), cr, [s * 0.22, 0.17, 0.24], [1, 0.4, 1]); ad(g, cil(8, 0.05, 0.05), cr, [s * 0.22, 0.17, -0.24], [1, 0.4, 1]);
        });
        ad(g, esf(10), M(0xff9ab0, { roughness: 0.6 }, "ovN"), [0, 0.7, 0.72], [0.06, 0.04, 0.03]);
        ad(g, esf(14), lan, [0, 1.05, 0.38], [0.2, 0.14, 0.18]);   // flequillo
        return g;
    },
    lana: function () {   // ovillo de lana naranja con hebra suelta
        const g = new THREE.Group(), n = M(0xff8a2b, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.5 }, "lanaN"), n2 = M(0xffb15a, { roughness: 1 }, "lanaN2");
        ad(g, esf(22), n, [0, 0.55, 0], [0.55, 0.55, 0.55]);
        const r = azar(14);
        for (let i = 0; i < 11; i++) ad(g, tor(0.55, 0.045, 24, 6), i % 2 ? n2 : n, [0, 0.55, 0], [1.02, 1.02, 1.02], [r() * 3.14, r() * 3.14, r() * 3.14]);
        ad(g, curvaTubo("lanaHebra", [[0.35, 0.2, 0.4], [0.55, 0.08, 0.6], [0.8, 0.02, 0.5], [0.95, 0.04, 0.8], [1.15, 0.02, 0.7]], 0.04, 20, 5), n2);
        [[-0.2, 0.75, 0.55], [0.15, 0.4, 0.55]].forEach(function (p) { ad(g, esf(8), Em(0xffffff), p, [0.07, 0.03, 0.02], null, false); });
        return g;
    },
    algodon: function () {   // copo de algodón: nube de esferas blandas
        const g = new THREE.Group(), w = M(0xffffff, { roughness: 1, bumpMap: FELPA(), bumpScale: 2.2, emissive: 0xdfeeff, emissiveIntensity: 0.18 }, "algW");
        [[0, 0.5, 0, 0.42], [0.42, 0.42, 0.08, 0.34], [-0.42, 0.42, 0.04, 0.34], [0.22, 0.8, 0, 0.32], [-0.2, 0.82, 0.02, 0.32], [0, 0.45, 0.32, 0.34], [0.55, 0.28, -0.1, 0.22], [-0.56, 0.26, -0.1, 0.22], [0, 0.4, -0.3, 0.3], [0.05, 1.05, 0.0, 0.2]].forEach(function (p) { ad(g, esf(14), w, [p[0], p[1], p[2]], [p[3], p[3], p[3]]); });
        [[0.5, 0.9, 0.2], [-0.45, 1.0, 0.1], [0.3, 1.2, -0.1]].forEach(function (p) { ad(g, esf(8), M(0xffffff, { roughness: 1 }, "algW2"), p, [0.08, 0.08, 0.08]); });
        return g;
    },
    cojin: function () {   // cojín (demo): cuadrado mullido morado con botón y borlas
        const g = new THREE.Group();
        const dib = texPintada("cojin", 128, function (x, t) { x.fillStyle = "#7c4dff"; x.fillRect(0, 0, t, t); x.fillStyle = "#9d7bff"; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 16, j * 16, 16, 16); x.strokeStyle = "#ffd23f"; x.lineWidth = 6; x.strokeRect(10, 10, t - 20, t - 20); });
        ad(g, mullido(1, 1, 0.42, 0.5, 28), M(0xffffff, { map: dib, roughness: 0.95 }, "cojinM"), [0, 0.5, 0]);
        ad(g, esf(10), M(0xffd23f, { roughness: 0.4, metalness: 0.3 }, "cojinB"), [0, 0.5, 0.22], [0.07, 0.07, 0.04]);
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) { ad(g, esf(8), M(0xffd23f, { roughness: 0.8 }, "borla"), [q[0] * 0.5, 0.5 + q[1] * 0.5, 0], [0.07, 0.09, 0.07]); });
        return g;
    },

    // ---------------- blanditos
    almohada: function () {   // almohada blanca con ribete azul
        const g = new THREE.Group();
        const dib = texPintada("almohada", 128, function (x, t) { x.fillStyle = "#fffdfa"; x.fillRect(0, 0, t, t); x.strokeStyle = "#6aa8ff"; x.lineWidth = 5; x.strokeRect(12, 12, t - 24, t - 24); x.fillStyle = "#cfe3ff"; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { x.beginPath(); x.arc(24 + i * 16, 24 + j * 16, 2, 0, TAU); x.fill(); } });
        ad(g, mullido(1.3, 0.85, 0.42, 0.55, 30), M(0xffffff, { map: dib, roughness: 0.9 }, "almoM"), [0, 0.45, 0], null, [0.18, 0, 0]);
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (q) { ad(g, esf(8), M(0xf3f6ff, { roughness: 1 }, "almoP"), [q[0] * 0.6, 0.45 + q[1] * 0.37, 0.0], [0.1, 0.1, 0.1]); });
        return g;
    },
    colchon: function () {   // colchón acolchado con botones y base de madera
        const g = new THREE.Group();
        const dib = texPintada("colchon", 128, function (x, t) { x.fillStyle = "#bfe3ff"; x.fillRect(0, 0, t, t); x.strokeStyle = "#7fb8ee"; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, t); x.moveTo(0, i * 32); x.lineTo(t, i * 32); x.stroke(); } });
        const m = ad(g, mullido(1.6, 0.4, 0.9, 0.42, 30), M(0xffffff, { map: dib, roughness: 0.9 }, "colM"), [0, 0.5, 0]);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ad(g, esf(8), M(0xffffff, { roughness: 0.6 }, "colB"), [-0.4 + i * 0.4, 0.69, -0.2 + j * 0.4], [0.045, 0.025, 0.045]);
        ad(g, cajaR(1.7, 0.16, 0.98, 0.05, 3), M(0xc98a4b, { roughness: 0.7 }, "colBase"), [0, 0.2, 0]);
        [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]].forEach(function (p) { ad(g, cil(8, 0.07, 0.07), M(0xa66b33, { roughness: 0.7 }, "colPata"), [p[0], 0.06, p[1]], [1, 0.14, 1]); });
        ad(g, mullido(0.5, 0.2, 0.3, 0.5, 20), M(0xffffff, { roughness: 0.9 }, "colAlm"), [-0.55, 0.78, 0.1], null, [0, 0.2, 0]);
        void m; return g;
    },
    esponja: function () {   // esponja amarilla con poros hundidos y cara verde
        const g = new THREE.Group(), am = M(0xffd93b, { roughness: 1, bumpMap: FELPA(), bumpScale: 1.8 }, "espA"), poro = M(0xc98a00, { roughness: 1 }, "poro");
        ad(g, cajaR(1.3, 0.52, 0.86, 0.14, 5), am, [0, 0.4, 0]);
        ad(g, cajaR(1.3, 0.14, 0.86, 0.07, 4), M(0x39b34a, { roughness: 1, bumpMap: texGris("estrofa", 128, 3500, 4), bumpScale: 2.4 }, "espV"), [0, 0.08, 0]);
        const r = azar(31);
        for (let i = 0; i < 13; i++) { const x = (r() - 0.5) * 1.05, z = (r() - 0.5) * 0.6, s = 0.04 + r() * 0.06; ad(g, esf(8), poro, [x, 0.655, z], [s * 1.2, s * 0.5, s], null, false); ad(g, tor(s * 1.1, s * 0.22, 10, 4), M(0xffe98a, { roughness: 1 }, "poroB"), [x, 0.665, z], [1.1, 1, 0.9], [Math.PI / 2, 0, 0], false); }
        for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.1, y = 0.28 + r() * 0.3, s = 0.04 + r() * 0.05; ad(g, esf(8), poro, [x, y, 0.43], [s * 1.2, s, s * 0.45], null, false); }
        return g;
    },

    // ---------------- rugosos
    pina: function () {   // piña: cuerpo con rombos y corona de hojas
        const g = new THREE.Group();
        const dib = texPintada("pina", 128, function (x, t) { x.fillStyle = "#f2b21c"; x.fillRect(0, 0, t, t); x.strokeStyle = "#a8670d"; x.lineWidth = 5; for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + t, t); x.moveTo(i * 16 + t, 0); x.lineTo(i * 16, t); x.stroke(); } x.fillStyle = "#7a4a0a"; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.beginPath(); x.arc(i * 16 + 8, j * 16 + 8, 2.5, 0, TAU); x.fill(); } });
        const bm = texGris("pinaB", 128, 1500, 17); bm.repeat.set(2, 2);
        const cu = ad(g, esf(24), M(0xffffff, { map: dib, bumpMap: texPintada("pinaBump", 128, function (x, t) { x.fillStyle = "#777"; x.fillRect(0, 0, t, t); x.strokeStyle = "#111"; x.lineWidth = 6; for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + t, t); x.moveTo(i * 16 + t, 0); x.lineTo(i * 16, t); x.stroke(); } }), bumpScale: 4, roughness: 0.7 }, "pinaM"), [0, 0.6, 0], [0.5, 0.64, 0.5]);
        void cu;
        const hv = [0x2e9e3a, 0x48bf4f, 0x1f8a31];
        for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, rr = 0.14; ad(g, con(5), M(hv[i % 3], { roughness: 0.6 }, "pinaH" + (i % 3)), [Math.cos(a) * rr, 1.38, Math.sin(a) * rr], [0.1, 0.6, 0.05], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45]); }
        ad(g, con(5), M(0x2e9e3a, { roughness: 0.6 }, "pinaH0"), [0, 1.5, 0], [0.1, 0.65, 0.05]);
        return g;
    },
    sapo: function () {   // sapito verde con ojos saltones y verrugas
        const g = new THREE.Group(), v = M(0x49b84b, { roughness: 0.55, bumpMap: texGris("sapoB", 128, 900, 6), bumpScale: 2 }, "sapV"), cl = M(0xd7f19a, { roughness: 0.6 }, "sapC"), vo = M(0x2f8a36, { roughness: 0.6 }, "sapO");
        ad(g, esf(22), v, [0, 0.42, 0], [0.62, 0.42, 0.55]);
        ad(g, esf(16), cl, [0, 0.36, 0.3], [0.4, 0.3, 0.3]);
        ad(g, esf(20), v, [0, 0.72, 0.28], [0.5, 0.3, 0.38]);
        [-1, 1].forEach(function (s) {
            ad(g, esf(14), v, [s * 0.26, 1.02, 0.28], [0.17, 0.17, 0.17]); ad(g, esf(12), Em(0xfff27a), [s * 0.27, 1.04, 0.38], [0.11, 0.11, 0.08]);
            ad(g, esf(8), Em(0x151525), [s * 0.28, 1.04, 0.46], [0.05, 0.08, 0.04]);
            ad(g, esf(14), v, [s * 0.5, 0.2, 0.1], [0.16, 0.2, 0.42], [0, s * 0.3, 0]);                         // patas traseras
            ad(g, esf(12), v, [s * 0.34, 0.07, 0.62], [0.2, 0.06, 0.18]); ad(g, esf(10), v, [s * 0.52, 0.06, 0.55], [0.1, 0.05, 0.14]);
            ad(g, esf(10), vo, [s * 0.5, 0.65, 0.05], [0.07, 0.07, 0.07]); ad(g, esf(8), vo, [s * 0.2, 0.7, -0.15], [0.06, 0.06, 0.06]);
        });
        ad(g, tor(0.24, 0.018, 16, 5, Math.PI), M(0x1f5f27, { roughness: 0.8 }, "sapBoca"), [0, 0.7, 0.62], [1, 0.5, 1], [0, 0, Math.PI]);
        [[0, 0.88, 0.1], [0.18, 0.84, -0.05], [-0.18, 0.84, -0.05], [0.0, 0.7, -0.2]].forEach(function (p) { ad(g, esf(8), vo, p, [0.06, 0.05, 0.06]); });
        return g;
    },
    tortuga: function () {   // tortuga con caparazón de placas hexagonales
        const g = new THREE.Group(), v = M(0x6dc74f, { roughness: 0.7 }, "torV"), caps = M(0x8a5a2b, { roughness: 0.65, flatShading: true }, "torC"), pl = M(0xc98a3d, { roughness: 0.55, flatShading: true }, "torP");
        ad(g, esf(20), caps, [0, 0.52, -0.05], [0.72, 0.46, 0.62]);
        ad(g, cil(6, 0.17, 0.2), pl, [0, 0.97, -0.05], [1, 0.1, 1]);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ad(g, cil(6, 0.15, 0.18), pl, [Math.cos(a) * 0.38, 0.83 - 0.05 * 0, Math.sin(a) * 0.32 - 0.05], [1, 0.1, 1], [Math.sin(a) * 0.5 * 0.9, 0, -Math.cos(a) * 0.5 * 0.9]); }
        ad(g, cil(20, 0.74, 0.7), M(0xe8d9a0, { roughness: 0.8 }, "torB"), [0, 0.2, -0.05], [1, 0.2, 0.86]);
        ad(g, esf(16), v, [0, 0.55, 0.66], [0.2, 0.18, 0.28]);
        ad(g, esf(14), v, [0, 0.58, 0.9], [0.2, 0.18, 0.2]);
        [-1, 1].forEach(function (s) {
            ad(g, esf(10), Em(0x151525), [s * 0.09, 0.66, 1.06], [0.045, 0.055, 0.03]);
            ad(g, esf(12), v, [s * 0.6, 0.2, 0.4], [0.2, 0.14, 0.26]); ad(g, esf(12), v, [s * 0.6, 0.2, -0.5], [0.2, 0.14, 0.26]);
        });
        ad(g, con(8), v, [0, 0.28, -0.78], [0.1, 0.26, 0.1], [-Math.PI / 2 - 0.2, 0, 0]);
        return g;
    },
    brocoli: function () {   // brócoli: tallo y copas de bolitas verdes
        const g = new THREE.Group(), tallo = M(0x8ed15a, { roughness: 0.7 }, "broT"), cop = M(0x2d9a3a, { roughness: 0.85, flatShading: true }, "broC"), cop2 = M(0x3fb34a, { roughness: 0.85, flatShading: true }, "broC2");
        ad(g, cil(10, 0.16, 0.26), tallo, [0, 0.3, 0], [1, 0.6, 1]);
        [[-0.27, 0.62, 0.05], [0.27, 0.6, 0.0], [0, 0.6, 0.28]].forEach(function (p, i) { ad(g, cil(8, 0.07, 0.11), tallo, [p[0] * 0.55, 0.5, p[2] * 0.55], [1, 0.55, 1], [p[2] * 0.9, 0, -p[0] * 0.9]); void i; });
        [[0, 1.05, 0, 0.42], [-0.45, 0.85, 0.1, 0.34], [0.45, 0.83, 0.05, 0.34], [0, 0.88, 0.42, 0.34], [-0.2, 0.9, -0.3, 0.32], [0.24, 0.9, -0.3, 0.3]].forEach(function (p, i) {
            ad(g, rocosa("bro" + i, 1, 0.34, i + 2, 1, 0.86, 1), i % 2 ? cop2 : cop, [p[0], p[1], p[2]], [p[3], p[3], p[3]]);
            ad(g, esf(8), cop2, [p[0] + 0.12, p[1] + p[3] * 0.8, p[2] + 0.05], [0.12, 0.1, 0.12]);
        });
        return g;
    },
    coco: function () {   // coco partido: cáscara peluda por fuera y pulpa blanca por dentro
        const g = new THREE.Group(), p = sub(g, 0, 0.55, 0); p.rotation.x = 0.95;
        const cas = M(0x6b3f1e, { roughness: 1, bumpMap: texGris("cocoB", 128, 2400, 12), bumpScale: 3 }, "cocoC");
        ad(p, lat("cocoE", perfil([[0.001, -0.55], [0.3, -0.5], [0.5, -0.28], [0.55, 0.0]], 12).concat([[0.55, 0.0]]), 24), cas, [0, 0, 0]);
        ad(p, lat("cocoI", [[0.001, -0.42], [0.3, -0.38], [0.46, -0.2], [0.5, 0.0]], 24), M(0xfdfbf2, { roughness: 0.5, side: THREE.BackSide }, "cocoP"), [0, 0, 0]);
        ad(p, cil(24, 0.5, 0.5), M(0xfdfbf2, { roughness: 0.5 }, "cocoP2"), [0, 0.0, 0], [1, 0.01, 1]);
        ad(p, cil(24, 0.27, 0.27), M(0xf0e8d2, { roughness: 0.6 }, "cocoH"), [0, 0.008, 0], [1, 0.01, 1]);
        ad(p, tor(0.53, 0.05, 24, 6), M(0x6b3f1e, { roughness: 1 }, "cocoR"), [0, 0, 0], null, [Math.PI / 2, 0, 0]);
        ad(g, rocosa("cocoE", 1, 0.12, 9, 1, 1, 1), cas, [0.78, 0.3, -0.1], [0.3, 0.3, 0.3]);
        [[0.7, 0.4], [0.84, 0.36], [0.76, 0.22]].forEach(function (q) { ad(g, esf(8), Em(0x24140a), [q[0], q[1], 0.18], [0.05, 0.05, 0.03]); });
        return g;
    },
    nuez: function () {   // nuez: cáscara redonda arrugada con costura central y lóbulos
        const g = new THREE.Group(), n = M(0xbb8449, { roughness: 0.95, flatShading: true }, "nuez"), nd = M(0x7a4d24, { roughness: 1, flatShading: true }, "nuezD");
        ad(g, rocosa("nuezA", 2, 0.16, 5, 0.46, 0.6, 0.42), n, [-0.27, 0.6, 0]);
        ad(g, rocosa("nuezB", 2, 0.16, 7, 0.46, 0.6, 0.42), n, [0.27, 0.6, 0]);
        ad(g, tor(0.6, 0.05, 28, 6), nd, [0, 0.6, 0], [0.3, 1.0, 0.72], [0, 0, 0]);
        for (let i = 0; i < 5; i++) { const y = 0.3 + i * 0.12; [-1, 1].forEach(function (s2) { ad(g, tor(0.3, 0.018, 16, 4, Math.PI * 0.8), nd, [s2 * 0.26, y, 0.2], [1, 0.5, 1], [0, 0, Math.PI * 0.1 + s2 * 0.2]); }); }
        ad(g, esf(8), nd, [0, 0.0, 0.0], [0.07, 0.04, 0.07]); ad(g, esf(8), nd, [0, 1.2, 0.0], [0.05, 0.05, 0.05]);
        return g;
    },

    // ---------------- ásperos
    lija: function () {   // hoja de lija algo enrollada: cara granulada y dorso de papel
        const g = new THREE.Group();
        const graMap = texRuido("lijaG", 256, "#d99a52", [{ n: 3200, c: "#8a5a22", s: 2 }, { n: 2600, c: "#f0c27d", s: 2 }, { n: 1200, c: "#5a3a14", s: 1.6 }], 5);
        const graBump = texGris("lijaB", 256, 5200, 8);
        const papel = texPintada("lijaP", 128, function (x, t) { x.fillStyle = "#f3ead8"; x.fillRect(0, 0, t, t); x.fillStyle = "#6b5a3e"; x.font = "bold 22px sans-serif"; x.fillText("P120", 14, 40); x.fillRect(14, 54, 90, 4); x.fillRect(14, 66, 70, 3); x.fillRect(14, 76, 80, 3); x.strokeStyle = "#d86a1a"; x.lineWidth = 4; x.strokeRect(6, 6, 116, 116); });
        const geo = unico("lijaGeo", function () {
            const gg = new THREE.PlaneGeometry(1.5, 1.1, 30, 18), p = gg.attributes.position, v = new THREE.Vector3();
            for (let i = 0; i < p.count; i++) {
                v.fromBufferAttribute(p, i);
                const x = v.x, y = v.y;
                // curvatura general suave y rollo a la derecha
                let z = -0.1 * y * y + 0.05 * Math.sin(x * 3.4) * 0.5;
                if (x > 0.2) { const u = (x - 0.2) / 0.55, a = u * 4.4, R = 0.22 - u * 0.05; v.x = 0.2 + Math.sin(a) * R; z = (1 - Math.cos(a)) * R * 1.0 - 0.1 * y * y; }
                v.z = z; p.setXYZ(i, v.x, y, z);
            }
            gg.computeVertexNormals(); return gg;
        });
        const f = ad(g, geo, M(0xffffff, { map: graMap, bumpMap: graBump, bumpScale: 2.6, roughness: 1, side: THREE.FrontSide }, "lijaF"), [0, 0.6, 0], [1, 1, 1], [-0.12, 0, 0]);
        f.material.map.repeat.set(2, 2); graBump.repeat.set(2, 2);
        ad(g, geo, M(0xffffff, { map: papel, roughness: 0.9, side: THREE.BackSide }, "lijaD"), [0, 0.6, -0.004], [1, 1, 1], [-0.12, 0, 0]);
        return g;
    },
    ladrillo: function () {   // ladrillo rojo con granos, y medio ladrillo atrás
        const g = new THREE.Group();
        const rojo = texRuido("ladrilloG", 128, "#c4552b", [{ n: 900, c: "#a63f1d", s: 3 }, { n: 700, c: "#d9703f", s: 2.5 }, { n: 300, c: "#7a2a12", s: 2 }], 2);
        const m = M(0xffffff, { map: rojo, bumpMap: texGris("ladB", 128, 2600, 24), bumpScale: 3.4, roughness: 1 }, "ladM");
        ad(g, cajaR(1.4, 0.58, 0.68, 0.05, 5), m, [0, 0.29, 0.05]);
        ad(g, cajaR(0.6, 0.55, 0.62, 0.05, 4), m, [0.55, 0.28, -0.52], null, [0, 0.12, 0]);
        [-0.35, 0.35].forEach(function (x) { ad(g, cajaR(0.5, 0.02, 0.28, 0.01, 2), M(0x8a3115, { roughness: 1 }, "ladH"), [x, 0.585, 0.05], null, null, false); });
        [[-0.5, 0.58, 0.28], [0.3, 0.58, -0.12], [0.62, 0.6, -0.5]].forEach(function (p) { ad(g, esf(6), M(0x8a3115, { roughness: 1 }, "ladH"), p, [0.05, 0.015, 0.04], null, false); });
        return g;
    },
    piedra: function () {   // piedra gris facetada con otra más chica
        const g = new THREE.Group();
        ad(g, rocosa("piedra1", 1, 0.5, 3, 1, 0.8, 0.9, 0.5), M(0x8e929e, { roughness: 1, flatShading: true }, "pieG"), [0, 0.5, 0], [0.72, 0.72, 0.72]);
        ad(g, rocosa("piedra2", 1, 0.45, 8, 1, 0.75, 0.9, 0.5), M(0x767a86, { roughness: 1, flatShading: true }, "pieG2"), [0.8, 0.25, 0.25], [0.32, 0.32, 0.32]);
        ad(g, rocosa("piedra3", 0, 0.3, 4, 1, 0.7, 1, 0.5), M(0xa6aab6, { roughness: 1, flatShading: true }, "pieG3"), [-0.7, 0.14, 0.4], [0.22, 0.22, 0.22]);
        return g;
    },
    cepillo: function () {   // cepillo de fregar: cuerpo de madera y cerdas
        const g = new THREE.Group();
        ad(g, cajaR(1.3, 0.3, 0.6, 0.12, 5), M(0xcb8b4d, { roughness: 0.7 }, "cepW"), [0, 0.62, 0]);
        ad(g, cajaR(0.6, 0.12, 0.24, 0.05, 3), M(0xb4763a, { roughness: 0.7 }, "cepW2"), [0, 0.8, 0]);
        const partes = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) partes.push({ g: new THREE.CylinderGeometry(0.035, 0.03, 0.42, 5), p: [-0.54 + i * 0.135, 0.28, -0.22 + j * 0.15 + (i % 2) * 0.03], r: [(j - 1.5) * 0.04, 0, (i - 4) * 0.02], c: (i + j) % 3 ? 0xf7e7b4 : 0xe9cf84 });
        const geo = unico("cepCerdas", function () { return fusionar(partes); });
        const m = new THREE.Mesh(geo, unico("cepCerdasM", function () { return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }); })); m.castShadow = true; g.add(m);
        return g;
    }
};

export const IDS_OBJETOS3D = Object.keys(MODELOS);
/** Nombres alternativos que puede traer el config (el oso es el «peluche», el ovillo es la «lana»…). */
const ALIAS = { oso: "peluche", oso_peluche: "peluche", osoPeluche: "peluche", ovillo: "lana", ovillo_lana: "lana", copo: "algodon", copo_algodon: "algodon", vaso: "vidrio", vaso_vidrio: "vidrio", pantufla: "pantuflas", gorro_lana: "gorro", patito_hule: "patito", huevo_gallina: "huevo" };
function resolver(id) { return MODELOS[id] ? id : (ALIAS[id] && MODELOS[ALIAS[id]] ? ALIAS[id] : id); }
const _vistos = {};

/** Modelo 3D de un objeto, normalizado (máx. 1 de ancho/alto, centrado, base en y = 0, de frente a +z). Devuelve null si no lo conoce. */
export function crearObjeto3D(id) {
    const fn = MODELOS[resolver(id)];
    if (!fn) { if (!_vistos[id]) { _vistos[id] = 1; console.warn("[Radar] objetos3d: no hay modelo 3D para «" + id + "»"); } return null; }
    const g = fn(), caja = new THREE.Box3().setFromObject(g), tam = caja.getSize(new THREE.Vector3()), c = caja.getCenter(new THREE.Vector3());
    g.updateMatrixWorld(true);
    let r2 = 0; const vv = new THREE.Vector3();
    g.traverse(function (o) { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) { vv.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const dx = vv.x - c.x, dz = vv.z - c.z; r2 = Math.max(r2, dx * dx + dz * dz); } });
    const k = 1 / Math.max(Math.max(tam.x, Math.sqrt(r2) * 1.6), tam.y * 0.98, 0.001), env = new THREE.Group();
    g.scale.setScalar(k); g.position.set(-c.x * k, -caja.min.y * k, -c.z * k);
    env.add(g); env.userData.alto = tam.y * k; env.userData.ancho = tam.x * k; env.userData.id = id;
    env.traverse(function (o) { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
    return env;
}
export function tieneModelo3D(id) { return !!MODELOS[resolver(id)]; }

// ------------------------------------------------------------------ ficha 3D (misma interfaz que crearFicha)
const SOMBRA = function () {
    return unico("sombraBlob", function () {
        const c = lienzo(128, 128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(10,6,30,0.55)"); g.addColorStop(0.6, "rgba(10,6,30,0.25)"); g.addColorStop(1, "rgba(10,6,30,0)");
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return texDe(c, false);
    });
};
const GLINT = function () { return unico("glintObj", function () { const c = lienzo(64, 64), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return texDe(c, false); }); };

/** Ficha con el modelo 3D dentro: `cuerpo` (centro a alto/2) contiene el modelo; `cara` apunta al modelo (para medir en pantalla). */
export function crearFichaObjeto(id, alto, sombra) {
    const modelo = crearObjeto3D(id);
    if (!modelo) return null;
    const raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
    const K = alto * 1.12;
    modelo.scale.setScalar(K); modelo.position.y = -alto / 2; cuerpo.add(modelo);   // la base del modelo apoya en el suelo de la ficha
    cuerpo.position.y = alto / 2;
    const blob = new THREE.Mesh(unico("planoObj", function () { return new THREE.PlaneGeometry(1, 1); }), new THREE.MeshBasicMaterial({ map: SOMBRA(), transparent: true, depthWrite: false, toneMapped: false }));
    blob.rotation.x = -Math.PI / 2; blob.scale.set(alto * 1.15, alto * 0.75, 1); blob.position.y = 0.02; blob.visible = sombra !== false; raiz.add(blob);
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    brillo.scale.set(alto * 1.8, alto * 1.8, 1); brillo.position.set(0, alto / 2, -0.1); raiz.add(brillo);
    // destello que recorre la superficie (objetos lisos)
    const glint = new THREE.Mesh(unico("planoObj", function () { return new THREE.PlaneGeometry(1, 1); }), new THREE.MeshBasicMaterial({ map: GLINT(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    glint.renderOrder = 9; glint.scale.set(alto * 0.22, alto * 1.3, 1); glint.rotation.z = 0.5; glint.position.set(0, 0, alto * 0.45); cuerpo.add(glint);
    const hit = new THREE.Mesh(unico("esfObj", function () { return new THREE.SphereGeometry(1, 12, 8); }), new THREE.MeshBasicMaterial({ visible: false }));
    hit.scale.setScalar(alto * 0.78); hit.position.y = alto / 2; raiz.add(hit);
    return {
        id: id, raiz: raiz, cuerpo: cuerpo, cara: modelo, hObj: modelo.userData.alto * K, modelo: modelo, blob: blob, hit: hit, brillo: brillo, glint: glint, alto: alto, es3d: true,
        liberar: function () { blob.material.dispose(); brillo.material.dispose(); glint.material.dispose(); hit.material.dispose(); }
    };
}
void compartido;
