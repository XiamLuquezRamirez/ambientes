/**
 * Modelos 3D por código de «El Caminito de las Estrellas 3D»: piedras del camino, dibujos en relieve (flor, estrella,
 * manzana, luna, corazón, sol…), huellas de animales con su carita, objetos que guardan luz en el bosque, objetos del
 * picnic, mantel, cesta, plato, puente, árbol mágico, guirnaldas y la medalla final.
 *
 * Geometrías y materiales compartidos (caché por clave). Lo que se enciende (la «luz» de cada objeto) usa un material
 * propio para poder subirle el brillo sin tocar a los demás; quien crea la pieza lo libera (userData.propias).
 * Low-poly moderado para tabletas: cada objeto queda por debajo de ~1500 triángulos.
 *
 * Cada constructor devuelve un THREE.Group con userData:
 *   alto      altura del objeto
 *   centro    punto (local) que se proyecta a la pantalla para tocarlo y para la mano de la demo
 *   radio     radio aproximado (para el toque generoso y el halo)
 *   luz       material propio que se ilumina al encenderse (puede faltar)
 *   propias   materiales y texturas propias a liberar
 *   abrir(u)  animación propia de «se abre» (flor, estrella, manzana…), u de 0 a 1
 */
import * as THREE from "three";

const GEO = new Map();
const MAT = new Map();

export function geo(clave, crear) {
    if (!GEO.has(clave)) GEO.set(clave, crear());
    return GEO.get(clave);
}
/** Material Phong compartido (brillo suave de juguete). */
export function mat(hex, op) {
    const o = op || {};
    const k = "p" + hex + ":" + (o.brillo || 30) + ":" + (o.emisivo || 0) + ":" + (o.plano ? 1 : 0) + ":" + (o.doble ? 1 : 0);
    if (!MAT.has(k)) {
        MAT.set(k, new THREE.MeshPhongMaterial({
            color: hex,
            shininess: o.brillo || 30,
            specular: o.brillo > 60 ? 0x666666 : 0x222222,
            emissive: o.emisivo ? hex : 0x000000,
            emissiveIntensity: o.emisivo || 0,
            flatShading: !!o.plano,
            side: o.doble ? THREE.DoubleSide : THREE.FrontSide
        }));
    }
    return MAT.get(k);
}
/** Material propio con brillo regulable (la «luz» del objeto). */
export function matLuz(hex, base, op) {
    const o = op || {};
    const m = new THREE.MeshPhongMaterial({ color: hex, emissive: hex, emissiveIntensity: base == null ? 0.15 : base, shininess: o.brillo || 50, flatShading: !!o.plano, side: o.doble ? THREE.DoubleSide : THREE.FrontSide });
    m.userData.base = base == null ? 0.15 : base;
    return m;
}

export function esfera(r, a, b) { return geo("esf" + r + ":" + (a || 18) + ":" + (b || 12), function () { return new THREE.SphereGeometry(r, a || 18, b || 12); }); }
export function cupula(r, a, b) { return geo("cup" + r + ":" + (a || 18) + ":" + (b || 8), function () { return new THREE.SphereGeometry(r, a || 18, b || 8, 0, Math.PI * 2, 0, Math.PI / 2); }); }
export function cilindro(rt, rb, h, s) { return geo("cil" + rt + ":" + rb + ":" + h + ":" + (s || 16), function () { return new THREE.CylinderGeometry(rt, rb, h, s || 16); }); }
export function cono(r, h, s) { return geo("con" + r + ":" + h + ":" + (s || 16), function () { return new THREE.ConeGeometry(r, h, s || 16); }); }
export function toro(r, t, a, b, arco) { return geo("tor" + r + ":" + t + ":" + (a || 10) + ":" + (b || 24) + ":" + (arco || 0), function () { return new THREE.TorusGeometry(r, t, a || 10, b || 24, arco || Math.PI * 2); }); }
export function caja(w, h, d) { return geo("caj" + w + ":" + h + ":" + d, function () { return new THREE.BoxGeometry(w, h, d); }); }

/** Caja con bordes redondeados (extrusión con bisel), centrada. */
export function cajaRedonda(w, h, d, r) {
    return geo("cr" + w + ":" + h + ":" + d + ":" + r, function () {
        const s = new THREE.Shape();
        const x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
        s.moveTo(x, y - r);
        s.lineTo(x + ww, y - r);
        s.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y);
        s.lineTo(x + ww + r, y + hh);
        s.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r);
        s.lineTo(x, y + hh + r);
        s.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh);
        s.lineTo(x - r, y);
        s.quadraticCurveTo(x - r, y - r, x, y - r);
        const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.9, bevelSegments: 3, curveSegments: 5 });
        g.translate(0, 0, -(d - 2 * r) / 2);
        g.computeVertexNormals();
        return g;
    });
}
/** Extrusión con bisel de una figura plana (dibujo en relieve), centrada en z. */
function extruir(clave, crearForma, prof, bisel) {
    return geo("ext:" + clave, function () {
        const b = bisel == null ? 0.04 : bisel;
        const g = new THREE.ExtrudeGeometry(crearForma(), { depth: prof, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 10 });
        g.translate(0, 0, -prof / 2);
        g.computeVertexNormals();
        return g;
    });
}
function malla(g, m, x, y, z, padre) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (padre) padre.add(o);
    return o;
}
function nuevo(alto, centroY, radio) {
    const g = new THREE.Group();
    g.userData = { alto: alto, centro: new THREE.Vector3(0, centroY, 0), radio: radio, propias: [], luz: null, abrir: function () { } };
    return g;
}

// ------------------------------------------------------------------ formas planas

function formaEstrella(r1, r2, puntas) {
    const s = new THREE.Shape(), n = (puntas || 5) * 2;
    for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + Math.PI / 2, r = i % 2 ? r2 : r1;
        if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
    return s;
}
function formaCorazon(k) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5 * k);
    s.bezierCurveTo(-0.15 * k, -0.33 * k, -0.55 * k, -0.08 * k, -0.52 * k, 0.18 * k);
    s.bezierCurveTo(-0.5 * k, 0.45 * k, -0.15 * k, 0.55 * k, 0, 0.3 * k);
    s.bezierCurveTo(0.15 * k, 0.55 * k, 0.5 * k, 0.45 * k, 0.52 * k, 0.18 * k);
    s.bezierCurveTo(0.55 * k, -0.08 * k, 0.15 * k, -0.33 * k, 0, -0.5 * k);
    return s;
}
function formaLuna(r) {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, Math.PI * 0.32, Math.PI * 1.68, false);
    s.absarc(r * 0.42, 0, r * 0.78, Math.PI * 1.5, Math.PI * 0.5, true);
    return s;
}
function formaHoja(l, a) {
    const s = new THREE.Shape();
    s.moveTo(0, -l / 2);
    s.bezierCurveTo(a, -l / 4, a * 0.9, l / 4, 0, l / 2);
    s.bezierCurveTo(-a * 0.9, l / 4, -a, -l / 4, 0, -l / 2);
    return s;
}
function formaOvalo(rx, ry) {
    const s = new THREE.Shape();
    s.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false, 0);
    return s;
}
function geoPetalo(largo, ancho) {
    return geo("pet" + largo + ":" + ancho, function () {
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.bezierCurveTo(ancho, largo * 0.25, ancho * 0.9, largo * 0.85, 0, largo);
        s.bezierCurveTo(-ancho * 0.9, largo * 0.85, -ancho, largo * 0.25, 0, 0);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 8 });
        g.translate(0, 0, -0.015);
        return g;
    });
}
/** Ojitos y sonrisa para que los dibujos tengan carita (sol, luna, nube, seta…). */
function carita(padre, x, y, z, k) {
    const negro = mat(0x2b2140, { brillo: 60 });
    malla(esfera(0.045 * k, 10, 8), negro, x - 0.11 * k, y + 0.03 * k, z, padre).scale.set(0.8, 1.15, 0.5);
    malla(esfera(0.045 * k, 10, 8), negro, x + 0.11 * k, y + 0.03 * k, z, padre).scale.set(0.8, 1.15, 0.5);
    const boca = malla(toro(0.07 * k, 0.014 * k, 6, 12, Math.PI), negro, x, y - 0.06 * k, z, padre);
    boca.rotation.z = Math.PI;
    malla(esfera(0.04 * k, 8, 6), mat(0xff8fab), x - 0.2 * k, y - 0.04 * k, z - 0.005, padre).scale.set(1, 0.6, 0.3);
    malla(esfera(0.04 * k, 8, 6), mat(0xff8fab), x + 0.2 * k, y - 0.04 * k, z - 0.005, padre).scale.set(1, 0.6, 0.3);
}

// ------------------------------------------------------------------ piedras del camino

/** Baldosa de piedra grande (radio ~0,95). inclinada: la cara de arriba mira un poco a la cámara (huellas). */
export function crearPiedra(color, inclinada) {
    const g = new THREE.Group();
    const cuerpo = malla(geo("piedraCuerpo", function () {
        const c = new THREE.CylinderGeometry(0.95, 1.02, 0.3, 14, 1);
        const p = c.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = 1 + Math.sin(a * 3) * 0.04 + Math.cos(a * 5) * 0.03; p.setX(i, x * k); p.setZ(i, z * k * 0.9); }
        c.computeVertexNormals();
        return c;
    }), mat(color || 0xc9c0b1, { plano: true, brillo: 10 }), 0, 0.15, 0, g);
    const cara = malla(geo("piedraCara", function () { return new THREE.CircleGeometry(0.86, 18).rotateX(-Math.PI / 2); }), mat(0xe9e1d3, { brillo: 8 }), 0, 0.305, 0, g);
    cara.scale.z = 0.9;
    // musgo y piedritas en el borde
    for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 + 0.4;
        malla(esfera(0.09, 6, 4), mat(0x69b84c, { plano: true }), Math.cos(a) * 0.93, 0.22, Math.sin(a) * 0.82, g).scale.y = 0.5;
    }
    if (inclinada) { cuerpo.rotation.x = 0.0; }
    g.userData = { alto: 0.3, cara: cara, cuerpo: cuerpo };
    return g;
}

// ------------------------------------------------------------------ dibujos y objetos

const COLORES = {
    flor: 0xf06595, estrella: 0xffc21a, manzana: 0xe03131, luna: 0xffe066, corazon: 0xff4d79, sol: 0xff922b,
    hoja: 0x40c057, nube: 0xffffff, caracol: 0xd9822b
};

/** Flor plana de dibujo (6 pétalos redondos, centro y tallo) — la de las piedras y del picnic. */
function dibFlor(g, k) {
    const mPet = matLuz(COLORES.flor, 0.12, { brillo: 40 });
    const cab = new THREE.Group(); cab.position.y = 0.72 * k; g.add(cab);
    const pets = [];
    for (let i = 0; i < 6; i++) {
        const piv = new THREE.Group(); piv.rotation.z = i / 6 * Math.PI * 2; cab.add(piv);
        const p = malla(extruir("petFlor", function () { return formaOvalo(0.15, 0.22); }, 0.08, 0.03), mPet, 0, 0.22 * k, 0, piv);
        p.scale.setScalar(k);
        pets.push(piv);
    }
    malla(esfera(0.15, 14, 10), mat(0xffd43b, { brillo: 30 }), 0, 0, 0.05 * k, cab).scale.set(k, k, 0.6 * k);
    malla(cilindro(0.04, 0.05, 0.6, 8), mat(0x37b24d), 0, 0.3 * k, -0.02, g).scale.setScalar(k);
    const h = malla(extruir("hojaFlor", function () { return formaHoja(0.32, 0.12); }, 0.04, 0.02), mat(0x51cf66), 0.12 * k, 0.28 * k, 0, g);
    h.rotation.z = -0.9; h.scale.setScalar(k);
    g.userData.luz = mPet; g.userData.propias.push(mPet);
    g.userData.abrir = function (u) { pets.forEach(function (p, i) { p.scale.setScalar(1 + Math.sin(u * Math.PI) * 0.25); }); cab.rotation.z = u * Math.PI * 0.35; };
}
function dibEstrella(g, k) {
    const m = matLuz(COLORES.estrella, 0.25, { brillo: 80 });
    const e = malla(extruir("estrella", function () { return formaEstrella(0.42, 0.19, 5); }, 0.14, 0.06), m, 0, 0.52 * k, 0, g);
    e.scale.setScalar(k);
    carita(g, 0, 0.5 * k, 0.14 * k, 0.75 * k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { e.rotation.y = u * Math.PI * 2; };
}
function dibManzana(g, k) {
    const m = matLuz(COLORES.manzana, 0.08, { brillo: 70 });
    const c = malla(esfera(0.34, 20, 14), m, 0, 0.42 * k, 0, g);
    c.scale.set(k * 1.05, k * 0.92, k * 0.95);
    malla(cilindro(0.025, 0.03, 0.16, 6), mat(0x7a4a24), 0, 0.78 * k, 0, g).scale.setScalar(k);
    const h = malla(extruir("hojaManzana", function () { return formaHoja(0.22, 0.09); }, 0.03, 0.015), mat(0x40c057), 0.08 * k, 0.8 * k, 0, g);
    h.rotation.z = -1.1; h.scale.setScalar(k);
    malla(esfera(0.06, 8, 6), mat(0xffffff, { emisivo: 0.8 }), -0.13 * k, 0.55 * k, 0.26 * k, g).scale.set(k * 0.8, k * 1.3, k * 0.4);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { c.rotation.y = u * Math.PI * 2; h.rotation.z = -1.1 + Math.sin(u * Math.PI) * 0.6; };
}
function dibLuna(g, k) {
    const m = matLuz(COLORES.luna, 0.3, { brillo: 50 });
    const l = malla(extruir("luna", function () { return formaLuna(0.4); }, 0.14, 0.05), m, 0.05 * k, 0.5 * k, 0, g);
    l.scale.setScalar(k);
    const ojo = malla(esfera(0.04, 8, 6), mat(0x2b2140), -0.16 * k, 0.58 * k, 0.12 * k, g); ojo.scale.set(k * 0.8, k * 1.2, k * 0.5);
    malla(esfera(0.04, 8, 6), mat(0xff8fab), -0.2 * k, 0.45 * k, 0.11 * k, g).scale.set(k, k * 0.6, k * 0.3);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { l.rotation.z = Math.sin(u * Math.PI * 2) * 0.35; };
}
function dibCorazon(g, k) {
    const m = matLuz(COLORES.corazon, 0.12, { brillo: 70 });
    const c = malla(extruir("corazon", function () { return formaCorazon(0.85); }, 0.16, 0.06), m, 0, 0.5 * k, 0, g);
    c.scale.setScalar(k);
    malla(esfera(0.05, 8, 6), mat(0xffffff, { emisivo: 0.8 }), -0.2 * k, 0.62 * k, 0.12 * k, g).scale.set(k, k * 1.4, k * 0.4);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { const s = 1 + Math.sin(u * Math.PI * 3) * 0.15 * (1 - u); c.scale.setScalar(k * s); };
}
function dibSol(g, k) {
    const m = matLuz(COLORES.sol, 0.3, { brillo: 40 });
    const cab = new THREE.Group(); cab.position.y = 0.52 * k; g.add(cab);
    malla(cilindro(0.26, 0.26, 0.12, 22), m, 0, 0, 0, cab).rotation.x = Math.PI / 2;
    const rayos = new THREE.Group(); cab.add(rayos);
    const mr = mat(0xffc21a, { brillo: 30, emisivo: 0.25 });
    for (let i = 0; i < 9; i++) {
        const r = malla(cono(0.07, 0.17, 4), mr, 0, 0, 0, rayos);
        const a = i / 9 * Math.PI * 2;
        r.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0); r.rotation.z = a - Math.PI / 2;
    }
    cab.scale.setScalar(k);
    carita(cab, 0, 0, 0.07, 0.95);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { rayos.rotation.z = u * Math.PI; };
}
function dibHoja(g, k) {
    const m = matLuz(COLORES.hoja, 0.1);
    const h = malla(extruir("hojaGrande", function () { return formaHoja(0.8, 0.32); }, 0.08, 0.03), m, 0, 0.5 * k, 0, g);
    h.rotation.z = -0.5; h.scale.setScalar(k);
    malla(cilindro(0.012, 0.012, 0.7, 4), mat(0x2b8a3e), 0, 0.5 * k, 0.07 * k, g).rotation.z = -0.5;
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibNube(g, k) {
    const m = matLuz(0xffffff, 0.2, { brillo: 10 });
    [[-0.22, 0.42, 0.2], [0.02, 0.52, 0.26], [0.25, 0.43, 0.19], [0, 0.38, 0.22]].forEach(function (b) { malla(esfera(b[2], 14, 10), m, b[0] * k, b[1] * k, 0, g).scale.setScalar(k); });
    carita(g, 0.02 * k, 0.45 * k, 0.24 * k, 0.75 * k);
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibCaracol(g, k) {
    const m = matLuz(COLORES.caracol, 0.1, { brillo: 40 });
    const cu = malla(esfera(0.13, 12, 8), mat(0xffe8a3), 0.05 * k, 0.12 * k, 0, g); cu.scale.set(k * 2.6, k * 0.8, k);
    const con = malla(esfera(0.26, 16, 12), m, -0.05 * k, 0.4 * k, 0, g); con.scale.set(k, k, k * 0.6);
    malla(toro(0.15, 0.03, 6, 18), mat(0xa65a1f), -0.05 * k, 0.4 * k, 0.15 * k, g).scale.setScalar(k);
    malla(toro(0.07, 0.025, 6, 14), mat(0xa65a1f), -0.05 * k, 0.4 * k, 0.17 * k, g).scale.setScalar(k);
    [0.04, -0.04].forEach(function (dz) {
        malla(cilindro(0.012, 0.012, 0.18, 4), mat(0x8a6d3b), 0.38 * k, 0.24 * k, dz * k, g).rotation.z = -0.4;
        malla(esfera(0.03, 6, 4), mat(0x2b2140), 0.42 * k, 0.33 * k, dz * k, g);
    });
    g.userData.luz = m; g.userData.propias.push(m);
}

// --- bosque (objetos que guardan luz) ---

function dibSeta(g, k) {
    const m = matLuz(0xff6b9a, 0.2, { brillo: 50 });
    malla(cilindro(0.11, 0.15, 0.42, 12), mat(0xfff4e6), 0, 0.21 * k, 0, g).scale.setScalar(k);
    const s = malla(cupula(0.36, 18, 10), m, 0, 0.4 * k, 0, g);
    s.scale.set(k, k * 0.75, k);
    [[0.15, 0.62, 0.2], [-0.17, 0.58, 0.18], [0.02, 0.7, -0.05], [-0.05, 0.6, 0.3], [0.25, 0.52, -0.1]].forEach(function (p) { malla(esfera(0.05, 8, 6), mat(0xffffff, { emisivo: 0.5 }), p[0] * k, p[1] * k, p[2] * k, g).scale.setScalar(k); });
    carita(g, 0, 0.27 * k, 0.12 * k, 0.6 * k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { s.scale.set(k * (1 + Math.sin(u * Math.PI) * 0.18), k * 0.75 * (1 - Math.sin(u * Math.PI) * 0.1), k * (1 + Math.sin(u * Math.PI) * 0.18)); };
}
function dibFlorAzul(g, k) {
    const m = matLuz(0x4dabf7, 0.3, { brillo: 50, doble: true });
    malla(cilindro(0.035, 0.05, 0.62, 8), mat(0x2f9e44), 0, 0.31 * k, 0, g).scale.setScalar(k);
    const cab = new THREE.Group(); cab.position.y = 0.66 * k; g.add(cab);
    const pets = [];
    for (let i = 0; i < 6; i++) {
        const piv = new THREE.Group(); piv.rotation.y = i / 6 * Math.PI * 2; cab.add(piv);
        const p = malla(geoPetalo(0.34, 0.15), m, 0, 0, 0.03, piv); p.rotation.x = 1.0; pets.push(p);
    }
    malla(esfera(0.1, 12, 8), mat(0xfff3bf, { emisivo: 0.6 }), 0, 0.03, 0, cab);
    cab.scale.setScalar(k);
    const ho = malla(geoPetalo(0.3, 0.12), mat(0x51cf66, { doble: true }), 0, 0.25 * k, 0, g); ho.rotation.z = -1; ho.scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { pets.forEach(function (p) { p.rotation.x = 1.0 + Math.sin(u * Math.PI) * 0.45; }); cab.rotation.y = u * Math.PI; };
}
function dibFarol(g, k) {
    const m = matLuz(0xfff3a0, 0.25, { brillo: 20 });
    const marco = mat(0x5c3d99, { brillo: 50 });
    malla(cajaRedonda(0.42, 0.06, 0.42, 0.02), marco, 0, 0.05 * k, 0, g).scale.setScalar(k);
    malla(cajaRedonda(0.46, 0.08, 0.46, 0.03), marco, 0, 0.62 * k, 0, g).scale.setScalar(k);
    malla(cono(0.3, 0.2, 4), marco, 0, 0.75 * k, 0, g).scale.setScalar(k);
    malla(toro(0.08, 0.02, 6, 12), marco, 0, 0.9 * k, 0, g).scale.setScalar(k);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { malla(cilindro(0.025, 0.025, 0.56, 6), marco, p[0] * 0.18 * k, 0.33 * k, p[1] * 0.18 * k, g).scale.setScalar(k); });
    const vidrio = malla(caja(0.34, 0.5, 0.34), new THREE.MeshPhongMaterial({ color: 0xfff9db, transparent: true, opacity: 0.35, shininess: 90 }), 0, 0.33 * k, 0, g);
    vidrio.scale.setScalar(k);
    g.userData.propias.push(vidrio.material);
    const bicho = new THREE.Group(); bicho.position.y = 0.33 * k; g.add(bicho);
    malla(esfera(0.08, 10, 8), m, 0, 0, 0, bicho).scale.setScalar(k);
    malla(esfera(0.05, 8, 6), mat(0x343a40), 0.07 * k, 0.03 * k, 0, bicho).scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.bicho = bicho;
    g.userData.abrir = function (u) { bicho.position.x = Math.sin(u * Math.PI * 4) * 0.08 * k; bicho.position.y = (0.33 + Math.sin(u * Math.PI * 6) * 0.08) * k; };
}
function dibPiedraMagica(g, k) {
    const m = matLuz(0xb197fc, 0.3, { brillo: 90, plano: true });
    malla(esfera(0.3, 8, 6), mat(0x868e96, { plano: true }), 0, 0.12 * k, 0, g).scale.set(k * 1.2, k * 0.5, k);
    const c = malla(new THREE.OctahedronGeometry(0.28, 0), m, 0, 0.5 * k, 0, g);
    c.scale.set(k * 0.9, k * 1.3, k * 0.9);
    g.userData.propias.push(c.geometry);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.cristal = c;
    g.userData.abrir = function (u) { c.position.y = (0.5 + Math.sin(u * Math.PI) * 0.25) * k; c.rotation.y = u * Math.PI * 2; };
}
function dibCampanita(g, k) {
    const m = matLuz(0x99e9f2, 0.25, { brillo: 90, doble: true });
    const perfil = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; perfil.push(new THREE.Vector2(0.06 + Math.pow(t, 1.8) * 0.28 + (t > 0.9 ? (t - 0.9) * 0.6 : 0), 0.62 - t * 0.5)); }
    const cuerpo = malla(geo("campana", function () { return new THREE.LatheGeometry(perfil, 18); }), m, 0, 0.1 * k, 0, g);
    cuerpo.scale.setScalar(k);
    malla(esfera(0.07, 10, 8), mat(0xffd43b, { emisivo: 0.4 }), 0, 0.17 * k, 0, g).scale.setScalar(k);
    malla(toro(0.06, 0.018, 6, 12), mat(0xffd43b), 0, 0.76 * k, 0, g).scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { cuerpo.rotation.z = Math.sin(u * Math.PI * 4) * 0.3 * (1 - u); };
}
function dibCaracola(g, k) {
    const m = matLuz(0xffc9c9, 0.2, { brillo: 70 });
    const espiral = new THREE.Group(); espiral.position.y = 0.32 * k; g.add(espiral);
    for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const s = malla(esfera(0.24 - t * 0.15, 14, 10), m, (t - 0.5) * 0.3, t * 0.28, 0, espiral);
        s.scale.set(1, 0.8, 0.9);
    }
    malla(cono(0.07, 0.18, 10), m, 0.16, 0.42, 0, espiral).rotation.z = -0.6;
    espiral.scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { espiral.rotation.y = u * Math.PI * 2; };
}
function dibLunaPapel(g, k) { dibLuna(g, k); g.userData.luz.color.set(0xfff4e6); g.userData.luz.emissive.set(0xfff4e6); }
function dibCristal(g, k) {
    const m = matLuz(0xf783ac, 0.3, { brillo: 90, plano: true });
    const c = malla(new THREE.OctahedronGeometry(0.26, 0), m, 0, 0.42 * k, 0, g); c.scale.set(k * 0.8, k * 1.5, k * 0.8);
    g.userData.propias.push(c.geometry);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { c.rotation.y = u * Math.PI * 2; };
}
function dibSemilla(g, k) {
    const m = matLuz(0xd8f5a2, 0.4, { brillo: 40 });
    const s = malla(esfera(0.2, 14, 10), m, 0, 0.35 * k, 0, g); s.scale.set(k * 0.8, k * 1.2, k * 0.8);
    const br = malla(geoPetalo(0.22, 0.09), mat(0x51cf66, { doble: true }), 0, 0.55 * k, 0, g); br.scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
}

// --- picnic ---

function dibPera(g, k) {
    const m = matLuz(0xa9e34b, 0.08, { brillo: 60 });
    const perfil = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, a = t * Math.PI; perfil.push(new THREE.Vector2(Math.max(0.01, Math.sin(a) * (0.3 - t * 0.14) + (t > 0.6 ? 0 : 0.02)), t * 0.7)); }
    const c = malla(geo("pera", function () { return new THREE.LatheGeometry(perfil, 18); }), m, 0, 0.05 * k, 0, g);
    c.scale.setScalar(k);
    malla(cilindro(0.022, 0.028, 0.14, 6), mat(0x7a4a24), 0, 0.8 * k, 0, g).scale.setScalar(k);
    const h = malla(extruir("hojaManzana", function () { return formaHoja(0.22, 0.09); }, 0.03, 0.015), mat(0x40c057), 0.07 * k, 0.82 * k, 0, g); h.rotation.z = -1.1; h.scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { c.rotation.y = u * Math.PI * 2; };
}
function dibTaza(g, k) {
    const m = matLuz(0x74c0fc, 0.08, { brillo: 80 });
    const perfil = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0.2, 0.05), new THREE.Vector2(0.25, 0.4), new THREE.Vector2(0.22, 0.4), new THREE.Vector2(0.18, 0.08), new THREE.Vector2(0.01, 0.08)];
    malla(geo("taza", function () { return new THREE.LatheGeometry(perfil, 20); }), m, 0, 0.06 * k, 0, g).scale.setScalar(k);
    const asa = malla(toro(0.1, 0.03, 8, 14, Math.PI * 1.3), m, 0.25 * k, 0.28 * k, 0, g); asa.rotation.z = -Math.PI * 0.65; asa.scale.setScalar(k);
    malla(cilindro(0.3, 0.32, 0.05, 20), mat(0xffffff, { brillo: 60 }), 0, 0.03 * k, 0, g).scale.setScalar(k);
    malla(cilindro(0.21, 0.21, 0.02, 16), mat(0x8b5a2b), 0, 0.42 * k, 0, g).scale.setScalar(k);
    [0, 2, 4].forEach(function (i) { const p = malla(esfera(0.04, 8, 6), mat(0xffffff), Math.cos(i) * 0.23 * k, 0.27 * k, Math.sin(i) * 0.23 * k, g); p.scale.setScalar(k); });
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibBanano(g, k) {
    const m = matLuz(0xffd43b, 0.08, { brillo: 50 });
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.38, 0.45, 0), new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0.38, 0.45, 0));
    const tubo = malla(geo("banano", function () {
        return new THREE.TubeGeometry(curva, 16, 0.11, 8, false);
    }), m, 0, 0.08 * k, 0, g);
    tubo.scale.setScalar(k);
    malla(esfera(0.11, 8, 6), m, -0.38 * k, 0.53 * k, 0, g).scale.setScalar(k * 0.9);
    malla(cilindro(0.04, 0.05, 0.12, 6), mat(0x5c3d1e), 0.42 * k, 0.6 * k, 0, g).rotation.z = -0.5;
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibGalleta(g, k) {
    const m = matLuz(0xd9a05b, 0.05, { brillo: 20 });
    const c = malla(cilindro(0.34, 0.34, 0.1, 22), m, 0, 0.36 * k, 0, g); c.rotation.x = Math.PI / 2; c.scale.setScalar(k);
    [[-0.12, 0.45], [0.13, 0.42], [0.02, 0.28], [-0.15, 0.25], [0.17, 0.25]].forEach(function (p) { malla(esfera(0.045, 8, 6), mat(0x5c3317), p[0] * k, p[1] * k, 0.06 * k, g).scale.setScalar(k); });
    g.userData.luz = m; g.userData.propias.push(m);
    g.userData.abrir = function (u) { c.rotation.y = u * Math.PI * 2; };
}
function dibJarra(g, k) {
    const m = matLuz(0xff8787, 0.08, { brillo: 70 });
    const perfil = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.2, 0), new THREE.Vector2(0.25, 0.2), new THREE.Vector2(0.22, 0.45), new THREE.Vector2(0.15, 0.62), new THREE.Vector2(0.17, 0.7), new THREE.Vector2(0.14, 0.7), new THREE.Vector2(0.01, 0.6)];
    malla(geo("jarra", function () { return new THREE.LatheGeometry(perfil, 20); }), m, 0, 0.02 * k, 0, g).scale.setScalar(k);
    const asa = malla(toro(0.14, 0.03, 8, 14, Math.PI * 1.2), m, 0.24 * k, 0.38 * k, 0, g); asa.rotation.z = -Math.PI * 0.6; asa.scale.setScalar(k);
    malla(cono(0.05, 0.12, 8), m, -0.18 * k, 0.68 * k, 0, g).rotation.z = 1.2;
    [0.18, 0.38].forEach(function (y) { malla(toro(0.235, 0.014, 6, 20), mat(0xffffff), 0, y * k, 0, g).rotation.x = Math.PI / 2; });
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibCuchara(g, k) {
    const m = matLuz(0xced4da, 0.1, { brillo: 100 });
    const c = malla(esfera(0.14, 14, 10), m, 0, 0.62 * k, 0, g); c.scale.set(k, k * 1.3, k * 0.4);
    malla(cilindro(0.03, 0.04, 0.5, 8), m, 0, 0.28 * k, 0, g).scale.setScalar(k);
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibServilleta(g, k) {
    const m = matLuz(0xffd8a8, 0.05, { brillo: 10, doble: true });
    const s = malla(cajaRedonda(0.5, 0.5, 0.06, 0.03), m, 0, 0.36 * k, 0, g); s.rotation.z = Math.PI / 4; s.scale.setScalar(k);
    malla(caja(0.5, 0.04, 0.07), mat(0xff6b6b), 0, 0.36 * k, 0, g).rotation.z = Math.PI / 4;
    g.userData.luz = m; g.userData.propias.push(m);
}
function dibUvas(g, k) {
    const m = matLuz(0x9c36b5, 0.08, { brillo: 70 });
    [[0, 0.62], [-0.1, 0.52], [0.1, 0.52], [-0.15, 0.4], [0, 0.42], [0.15, 0.4], [-0.07, 0.29], [0.07, 0.29], [0, 0.17]].forEach(function (p) { malla(esfera(0.085, 10, 8), m, p[0] * k, p[1] * k, 0, g).scale.setScalar(k); });
    malla(cilindro(0.02, 0.02, 0.14, 4), mat(0x5c3d1e), 0, 0.74 * k, 0, g);
    g.userData.luz = m; g.userData.propias.push(m);
}

const DIBUJOS = {
    flor: dibFlor, estrella: dibEstrella, manzana: dibManzana, luna: dibLuna, corazon: dibCorazon, sol: dibSol,
    hoja: dibHoja, nube: dibNube, caracol: dibCaracol,
    seta: dibSeta, flor_azul: dibFlorAzul, farol: dibFarol, piedra: dibPiedraMagica, campanita: dibCampanita, caracola: dibCaracola,
    luna_papel: dibLunaPapel, cristal: dibCristal, semilla: dibSemilla,
    pera: dibPera, taza: dibTaza, banano: dibBanano, galleta: dibGalleta, jarra: dibJarra, cuchara: dibCuchara, servilleta: dibServilleta, uvas: dibUvas
};

/** Objeto o dibujo por id, de ~0,85 × k de alto, apoyado en y = 0 y de frente (+Z). */
export function crearObjeto(id, k) {
    const s = k || 1;
    const g = nuevo(0.85 * s, 0.48 * s, 0.48 * s);
    (DIBUJOS[id] || dibEstrella)(g, s);
    g.userData.id = id;
    return g;
}

// ------------------------------------------------------------------ huellas

/** Dibuja la huella de cada animal en un lienzo 2D (y = hacia adelante). */
const HUELLAS = {
    conejo: [["o", -0.16, 0.2, 0.11, 0.22], ["o", 0.16, 0.24, 0.11, 0.22], ["o", -0.08, -0.22, 0.08, 0.1], ["o", 0.1, -0.3, 0.08, 0.1]],
    pato: [["pato"]],
    oso: [["o", 0, -0.12, 0.3, 0.22], ["o", -0.28, 0.17, 0.07, 0.09], ["o", -0.14, 0.27, 0.07, 0.09], ["o", 0.02, 0.31, 0.07, 0.09], ["o", 0.17, 0.27, 0.07, 0.09], ["o", 0.3, 0.16, 0.07, 0.09]],
    gato: [["o", 0, -0.1, 0.2, 0.16], ["o", -0.2, 0.13, 0.07, 0.08], ["o", -0.07, 0.24, 0.07, 0.08], ["o", 0.08, 0.24, 0.07, 0.08], ["o", 0.21, 0.13, 0.07, 0.08]],
    gallina: [["linea", 0, -0.32, 0, 0.3], ["linea", 0, -0.06, -0.26, 0.24], ["linea", 0, -0.06, 0.26, 0.24], ["linea", 0, -0.12, 0, -0.38]],
    perro: [["o", 0, -0.12, 0.2, 0.17], ["o", -0.19, 0.12, 0.07, 0.1], ["o", -0.07, 0.25, 0.07, 0.1], ["o", 0.07, 0.25, 0.07, 0.1], ["o", 0.19, 0.12, 0.07, 0.1], ["o", -0.08, 0.38, 0.025, 0.035], ["o", 0.08, 0.38, 0.025, 0.035]],
    raton: [["o", 0, 0, 0.06, 0.06], ["linea", 0, 0, -0.12, 0.14], ["linea", 0, 0, 0, 0.18], ["linea", 0, 0, 0.12, 0.14], ["linea", 0, 0, 0.14, -0.06]],
    rana: [["linea", 0, -0.2, -0.22, 0.22], ["linea", 0, -0.2, -0.07, 0.3], ["linea", 0, -0.2, 0.08, 0.3], ["linea", 0, -0.2, 0.22, 0.22], ["o", -0.22, 0.22, 0.05, 0.05], ["o", -0.07, 0.3, 0.05, 0.05], ["o", 0.08, 0.3, 0.05, 0.05], ["o", 0.22, 0.22, 0.05, 0.05]],
    pollito: [["linea", 0, -0.18, 0, 0.16], ["linea", 0, -0.04, -0.14, 0.12], ["linea", 0, -0.04, 0.14, 0.12]]
};
export const COLOR_ANIMAL = { conejo: "#f8f9fa", pato: "#ffd43b", oso: "#a86b3c", gato: "#adb5bd", gallina: "#ffffff", perro: "#e9b872", raton: "#ced4da", rana: "#69db7c", pollito: "#ffe066" };

function texHuella(id) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d");
    g.translate(128, 128); g.scale(256, -256);
    g.fillStyle = "#4a2e1a"; g.strokeStyle = "#4a2e1a"; g.lineCap = "round";
    (HUELLAS[id] || HUELLAS.gato).forEach(function (p) {
        if (p[0] === "o") { g.beginPath(); g.ellipse(p[1], p[2], p[3], p[4], 0, 0, Math.PI * 2); g.fill(); }
        else if (p[0] === "linea") { g.lineWidth = 0.075; g.beginPath(); g.moveTo(p[1], p[2]); g.lineTo(p[3], p[4]); g.stroke(); }
        else if (p[0] === "pato") {
            g.beginPath(); g.moveTo(0, -0.3); g.lineTo(-0.32, 0.22); g.quadraticCurveTo(-0.16, 0.12, -0.1, 0.32); g.quadraticCurveTo(0, 0.18, 0.1, 0.32); g.quadraticCurveTo(0.16, 0.12, 0.32, 0.22); g.closePath(); g.fill();
        }
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
/** Carita del animal (para nombrarlo y para el animalito de luz de la muestra). */
export function texCara(id) {
    const c = document.createElement("canvas"); c.width = c.height = 192;
    const g = c.getContext("2d");
    const col = COLOR_ANIMAL[id] || "#ffd8a8";
    g.translate(96, 104);
    const borde = function () { g.lineWidth = 6; g.strokeStyle = "#5c3d2e"; g.stroke(); };
    g.fillStyle = col;
    // orejas o rasgos detrás de la cabeza
    if (id === "conejo") { [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(s * 26, -70, 17, 44, s * 0.15, 0, Math.PI * 2); g.fill(); borde(); g.fillStyle = "#ffc9de"; g.beginPath(); g.ellipse(s * 26, -66, 8, 30, s * 0.15, 0, Math.PI * 2); g.fill(); g.fillStyle = col; }); }
    if (id === "oso" || id === "raton") { [-1, 1].forEach(function (s) { g.beginPath(); g.arc(s * 50, -50, id === "raton" ? 30 : 22, 0, Math.PI * 2); g.fill(); borde(); }); }
    if (id === "gato") { [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(s * 58, -20); g.lineTo(s * 50, -84); g.lineTo(s * 12, -52); g.closePath(); g.fill(); borde(); }); }
    if (id === "perro") { [-1, 1].forEach(function (s) { g.fillStyle = "#a0703c"; g.beginPath(); g.ellipse(s * 62, -6, 20, 42, s * -0.3, 0, Math.PI * 2); g.fill(); borde(); }); g.fillStyle = col; }
    if (id === "gallina") { g.fillStyle = "#fa5252"; [-14, 0, 14].forEach(function (x) { g.beginPath(); g.arc(x, -70, 13, 0, Math.PI * 2); g.fill(); }); g.fillStyle = col; }
    if (id === "pollito") { g.fillStyle = "#fab005"; g.beginPath(); g.ellipse(0, -66, 6, 16, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = col; }
    if (id === "rana") { [-1, 1].forEach(function (s) { g.beginPath(); g.arc(s * 34, -48, 26, 0, Math.PI * 2); g.fill(); borde(); }); }
    g.beginPath(); g.ellipse(0, 0, 62, 56, 0, 0, Math.PI * 2); g.fill(); borde();
    // ojos
    const oy = id === "rana" ? -48 : -10;
    [-1, 1].forEach(function (s) {
        g.fillStyle = "#2b2140"; g.beginPath(); g.ellipse(s * (id === "rana" ? 34 : 22), oy, 9, 12, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(s * (id === "rana" ? 34 : 22) + 3, oy - 4, 4, 0, Math.PI * 2); g.fill();
    });
    // pico, hocico o nariz
    if (id === "pato" || id === "gallina" || id === "pollito") { g.fillStyle = "#ff922b"; g.beginPath(); g.ellipse(0, 18, id === "pato" ? 30 : 15, id === "pato" ? 14 : 12, 0, 0, Math.PI * 2); g.fill(); }
    else if (id === "oso" || id === "perro") { g.fillStyle = "#f3d9b1"; g.beginPath(); g.ellipse(0, 22, 26, 20, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#3b2a20"; g.beginPath(); g.ellipse(0, 14, 10, 7, 0, 0, Math.PI * 2); g.fill(); }
    else if (id === "rana") { g.strokeStyle = "#2b8a3e"; g.lineWidth = 5; g.beginPath(); g.arc(0, 4, 30, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
    else { g.fillStyle = "#ff8fab"; g.beginPath(); g.moveTo(-9, 12); g.lineTo(9, 12); g.lineTo(0, 22); g.closePath(); g.fill(); if (id === "gato" || id === "raton" || id === "conejo") { g.strokeStyle = "#5c3d2e"; g.lineWidth = 3; [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(s * 18, 22); g.lineTo(s * 52, 14); g.moveTo(s * 18, 28); g.lineTo(s * 52, 32); g.stroke(); }); } }
    // cachetes
    g.fillStyle = "rgba(255,120,150,0.45)"; [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(s * 38, 20, 11, 7, 0, 0, Math.PI * 2); g.fill(); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/** Huella grabada en una lajita inclinada hacia la cámara, con la carita del animal al lado. */
export function crearHuella(id) {
    const g = nuevo(0.9, 0.5, 0.55);
    const th = texHuella(id), tc = texCara(id);
    const mh = new THREE.MeshPhongMaterial({ map: th, transparent: true, emissive: 0xffd43b, emissiveIntensity: 0, emissiveMap: th, depthWrite: false, shininess: 5 });
    const laja = malla(cajaRedonda(1.05, 1.05, 0.12, 0.05), mat(0xe9e1d3, { brillo: 8 }), 0, 0.42, 0, g);
    laja.rotation.x = -0.95;
    const huella = malla(geo("planoHuella", function () { return new THREE.PlaneGeometry(0.9, 0.9); }), mh, 0, 0.42, 0, g);
    huella.rotation.x = -0.95;
    huella.translateZ(0.07);
    const mc = new THREE.SpriteMaterial({ map: tc, transparent: true, depthWrite: false });
    const cara = new THREE.Sprite(mc);
    cara.scale.set(0.5, 0.5, 1);
    cara.position.set(0.55, 1.0, 0.15);
    g.add(cara);
    g.userData.luz = mh;
    mh.userData.base = 0;
    g.userData.cara = cara;
    g.userData.huella = huella;
    g.userData.propias.push(th, tc, mh, mc);
    g.userData.centro.set(0, 0.5, 0.2);
    g.userData.abrir = function (u) { cara.scale.setScalar(0.5 * (1 + Math.sin(u * Math.PI) * 0.4)); };
    return g;
}

/** Animalito de luz de la muestra del nivel 2: una bolita brillante con la carita del animal. */
export function crearAnimalitoLuz() {
    const g = new THREE.Group();
    const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
    const cara = new THREE.Sprite(m);
    cara.scale.set(0.75, 0.75, 1);
    cara.position.y = 0.45;
    g.add(cara);
    g.userData = { cara: cara, mat: m, texturas: {} };
    g.userData.poner = function (id) {
        if (!g.userData.texturas[id]) g.userData.texturas[id] = texCara(id);
        m.map = g.userData.texturas[id];
        m.needsUpdate = true;
    };
    g.visible = false;
    return g;
}

// ------------------------------------------------------------------ utilería de los mundos

/** Mantel de cuadros (plano) que se puede doblar o desplegar con userData.desplegar(u). */
export function crearMantel(ancho, fondo, c1, c2) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d");
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? (c1 || "#ff6b6b") : "#ffffff"; g.fillRect(x * 32, y * 32, 32, 32); }
    g.fillStyle = c2 || "rgba(255,107,107,0.35)"; for (let i = 0; i < 8; i++) { g.fillRect(i * 32 + 14, 0, 4, 256); g.fillRect(0, i * 32 + 14, 256, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ancho / 1.6, fondo / 1.6);
    const m = new THREE.MeshLambertMaterial({ map: t, emissive: 0xffd43b, emissiveIntensity: 0 });
    const gr = new THREE.Group();
    const pl = malla(new THREE.PlaneGeometry(ancho, fondo).rotateX(-Math.PI / 2), m, 0, 0.02, 0, gr);
    // borde con flecos
    const fl = mat(0xffffff);
    gr.userData = {
        plano: pl, mat: m, propias: [t, m, pl.geometry],
        desplegar: function (u) { pl.scale.set(Math.max(0.12, u), 1, Math.max(0.3, Math.min(1, 0.3 + u))); pl.position.x = -ancho / 2 * (1 - Math.max(0.12, u)); }
    };
    void fl;
    return gr;
}

/** Cesta de picnic con tapa de dos hojas (userData.abrir(u)) y asa. */
export function crearCesta() {
    const g = new THREE.Group();
    const c = document.createElement("canvas"); c.width = 128; c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#c98b4a"; x.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? "#a86b32" : "#deaa6c"; x.fillRect(i * 16 + 2, j * 16 + 2, 12, 12); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
    const mw = new THREE.MeshLambertMaterial({ map: t });
    malla(cilindro(0.62, 0.52, 0.62, 18, 1), mw, 0, 0.31, 0, g).scale.z = 0.75;
    malla(toro(0.62, 0.05, 6, 22), mat(0x8b5a2b), 0, 0.62, 0, g).rotation.x = Math.PI / 2;
    const asa = malla(toro(0.5, 0.05, 6, 20, Math.PI), mat(0x8b5a2b), 0, 0.62, 0, g);
    const tapas = [];
    [-1, 1].forEach(function (s) {
        const piv = new THREE.Group(); piv.position.set(0, 0.64, s * 0.45); g.add(piv);
        const tp = malla(cajaRedonda(1.2, 0.06, 0.45, 0.02), mw, 0, 0, -s * 0.225, piv);
        tapas.push({ piv: piv, s: s });
        void tp;
    });
    // fruta asomada
    const frutas = new THREE.Group(); frutas.position.y = 0.5; g.add(frutas);
    [[-0.2, 0xe03131], [0.18, 0xa9e34b], [0, 0xffd43b]].forEach(function (f) { malla(esfera(0.17, 12, 8), mat(f[1], { brillo: 60 }), f[0], 0.08, 0, frutas); });
    const brillo = matLuz(0xffe066, 0, { brillo: 10 });
    const halo = malla(toro(0.66, 0.04, 6, 24), brillo, 0, 0.64, 0, g); halo.rotation.x = Math.PI / 2;
    g.userData = {
        asa: asa, frutas: frutas, brillo: brillo, propias: [t, mw, brillo],
        boca: new THREE.Vector3(0, 0.9, 0),
        abrir: function (u) { tapas.forEach(function (tp) { tp.piv.rotation.x = tp.s * u * 1.9; }); asa.rotation.x = -u * 1.2; }
    };
    return g;
}

/** Plato de Zeus en el mantel. */
export function crearPlato() {
    const g = new THREE.Group();
    malla(cilindro(0.5, 0.42, 0.06, 24), mat(0xffffff, { brillo: 80 }), 0, 0.03, 0, g);
    malla(toro(0.46, 0.025, 6, 28), mat(0x74c0fc), 0, 0.065, 0, g).rotation.x = Math.PI / 2;
    return g;
}

/** Puentecito de madera en arco. */
export function crearPuente() {
    const g = new THREE.Group();
    const madera = mat(0xc98b55, { brillo: 10, plano: true });
    for (let i = 0; i < 9; i++) {
        const t = i / 8, a = (t - 0.5) * Math.PI * 0.7;
        const tabla = malla(caja(0.32, 0.08, 1.3), madera, (t - 0.5) * 2.8, Math.cos(a) * 0.7 - 0.1, 0, g);
        tabla.rotation.z = -a * 0.75;
    }
    [-0.65, 0.65].forEach(function (z) {
        const baranda = malla(toro(1.55, 0.05, 6, 20, Math.PI * 0.62), madera, 0, -0.45, z, g);
        baranda.rotation.z = Math.PI * 0.19;
        for (let i = 0; i < 5; i++) { const x = -1.2 + i * 0.6; malla(cilindro(0.04, 0.04, 0.6, 6), madera, x, 0.55 + Math.cos(x / 1.4) * 0.2 - 0.2, z, g); }
    });
    return g;
}

/** Guirnalda de lucecitas entre dos puntos (las enciende el bosque). */
export function crearGuirnalda(a, b, n, colores) {
    const g = new THREE.Group();
    const cable = new THREE.QuadraticBezierCurve3(a.clone(), a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -0.6, 0.2)), b.clone());
    const tubo = malla(new THREE.TubeGeometry(cable, 16, 0.012, 4, false), mat(0x2b2140), 0, 0, 0, g);
    const focos = [];
    for (let i = 1; i < n; i++) {
        const p = cable.getPoint(i / n);
        const m = new THREE.MeshBasicMaterial({ color: 0x333344 });
        const f = malla(esfera(0.07, 8, 6), m, p.x, p.y - 0.06, p.z, g);
        f.userData.on = new THREE.Color(colores[i % colores.length]);
        focos.push(f);
    }
    g.userData = { focos: focos, propias: [tubo.geometry].concat(focos.map(function (f) { return f.material; })) };
    return g;
}

/** Medalla grande y dorada con el texto «SUPERDETECTIVE DE LA MEMORIA» en la cara de frente. */
export function crearMedalla() {
    const g = new THREE.Group();
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(200, 180, 30, 256, 256, 256);
    gr.addColorStop(0, "#fff3bf"); gr.addColorStop(0.55, "#ffd43b"); gr.addColorStop(1, "#e67700");
    x.fillStyle = gr; x.beginPath(); x.arc(256, 256, 250, 0, Math.PI * 2); x.fill();
    x.strokeStyle = "#fff9db"; x.lineWidth = 12; x.beginPath(); x.arc(256, 256, 222, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#ffffff"; x.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 34 : 78; x.lineTo(256 + Math.cos(a) * r, 150 + Math.sin(a) * r); }
    x.closePath(); x.fill();
    x.fillStyle = "#7a3e00"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "bold 44px Fredoka, Arial Rounded MT Bold, Arial";
    x.fillText("SUPERDETECTIVE", 256, 282);
    x.font = "bold 40px Fredoka, Arial Rounded MT Bold, Arial";
    x.fillText("DE LA", 256, 334);
    x.font = "bold 56px Fredoka, Arial Rounded MT Bold, Arial";
    x.fillText("MEMORIA", 256, 390);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const oro = new THREE.MeshPhongMaterial({ color: 0xffc21a, emissive: 0xffa94d, emissiveIntensity: 0.25, shininess: 100, specular: 0xffffff });
    const cara = new THREE.MeshPhongMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, shininess: 80 });
    // el canto es un cilindro de oro; la cara es un círculo aparte (sus UV dejan el texto derecho, mirando a +Z)
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 40), oro);
    disco.rotation.x = Math.PI / 2;
    g.add(disco);
    const frente = new THREE.Mesh(new THREE.CircleGeometry(0.98, 40), cara);
    frente.position.z = 0.072;
    g.add(frente);
    const bisel = malla(new THREE.TorusGeometry(1.0, 0.07, 8, 40), oro, 0, 0, 0, g);
    // cinta
    const cinta = new THREE.MeshPhongMaterial({ color: 0x7048e8, shininess: 30, side: THREE.DoubleSide });
    [-1, 1].forEach(function (s) { const r = malla(new THREE.PlaneGeometry(0.5, 1.5), cinta, s * 0.34, 1.55, -0.1, g); r.rotation.z = s * 0.35; });
    g.userData = { propias: [t, oro, cara, cinta, disco.geometry, frente.geometry, bisel.geometry] };
    return g;
}

/** Flor 3D del jardín (como las del Toque Mágico): se abre con userData.abrir(u). */
export function crearFlor(hex, altoTallo) {
    const g = new THREE.Group();
    const h = altoTallo || 0.7;
    const verde = mat(0x3fa34d, { brillo: 20 });
    malla(cilindro(0.035, 0.05, h, 6), verde, 0, h / 2, 0, g);
    const cabeza = new THREE.Group(); cabeza.position.y = h; g.add(cabeza);
    const petalos = [];
    for (let i = 0; i < 8; i++) {
        const piv = new THREE.Group(); piv.rotation.y = i / 8 * Math.PI * 2; cabeza.add(piv);
        const p = malla(geoPetalo(0.3, 0.12), mat(hex, { brillo: 35, doble: true }), 0, 0, 0.03, piv);
        p.rotation.x = 0.2; petalos.push(p);
    }
    malla(esfera(0.09, 10, 8), mat(0xffc21a), 0, 0.03, 0, cabeza).scale.y = 0.6;
    g.userData = { cabeza: cabeza, abrir: function (u) { petalos.forEach(function (p) { p.rotation.x = 0.2 + u * 1.1; }); } };
    return g;
}

/** Mariposa de alas planas (dos alas que aletean). */
export function crearMariposa(hex) {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.25, 0.35, 0.5, 0.25, 0.42, 0.02);
    s.bezierCurveTo(0.45, -0.2, 0.2, -0.3, 0, -0.05);
    const ga = geo("ala", function () { return new THREE.ShapeGeometry(s, 8); });
    const m = mat(hex, { emisivo: 0.25, doble: true });
    const izq = new THREE.Group(), der = new THREE.Group();
    malla(ga, m, 0, 0, 0, der).rotation.x = -Math.PI / 2;
    const ai = malla(ga, m, 0, 0, 0, izq);
    ai.rotation.x = -Math.PI / 2;
    ai.scale.x = -1;
    g.add(izq, der);
    malla(esfera(0.04, 8, 6), mat(0x343a40), 0, 0, 0, g).scale.set(1, 1, 4);
    g.userData = { izq: izq, der: der, fase: Math.random() * 6 };
    return g;
}

/** Hongo de fantasía pequeño (utilería). */
export function crearHongo(hex) {
    const g = new THREE.Group();
    malla(cilindro(0.06, 0.08, 0.22, 8), mat(0xfff4e6), 0, 0.11, 0, g);
    const s = malla(cupula(0.18, 12, 6), mat(hex, { brillo: 40 }), 0, 0.2, 0, g);
    s.scale.y = 0.7;
    malla(esfera(0.03, 6, 4), mat(0xffffff), 0.07, 0.3, 0.08, g);
    malla(esfera(0.03, 6, 4), mat(0xffffff), -0.08, 0.28, 0.05, g);
    return g;
}
