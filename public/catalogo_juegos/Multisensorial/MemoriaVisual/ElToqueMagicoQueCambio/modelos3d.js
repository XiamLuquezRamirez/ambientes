/**
 * Modelos 3D por código de «El Toque Mágico 3D — ¿Qué Cambió?»: globos, flores, animalitos (con sus accesorios),
 * formas geométricas, la máquina de las formas, la regadera de Zoe, la varita de Zeus y la utilería de los mundos.
 *
 * Todo con geometrías y materiales compartidos (caché por clave): un globo rojo y otro azul usan la misma geometría;
 * los materiales que la partida cambia de color (cuerpo del globo, pétalos, collar, forma) son propios de cada objeto
 * para poder teñirlos sin tocar a los demás. Low-poly moderado (esferas de 20×14 como mucho) para tabletas.
 *
 * Cada constructor devuelve un THREE.Group con userData:
 *   alto      altura del objeto (para la sombra, el anclaje y el encuadre)
 *   centro    punto (local) que se proyecta a la pantalla para tocarlo
 *   teñir(hex)        cambia el color principal (globos, flores, formas)
 *   accesorios        { sombrero, corona, bufanda, gafas, collar, manchas, gorro } (animales, ocultos al empezar)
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
/** Material propio (se puede teñir sin afectar a otros objetos). */
export function matPropio(hex, op) {
    const o = op || {};
    return new THREE.MeshPhongMaterial({ color: hex, shininess: o.brillo || 40, specular: o.brillo > 60 ? 0x777777 : 0x2a2a2a, emissive: 0x000000, flatShading: !!o.plano });
}

export function esfera(r, a, b) { return geo("esf" + r + ":" + (a || 18) + ":" + (b || 12), function () { return new THREE.SphereGeometry(r, a || 18, b || 12); }); }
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

function malla(g, m, x, y, z, padre) {
    const o = new THREE.Mesh(g, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (padre) padre.add(o);
    return o;
}

// ------------------------------------------------------------------ globo

const PERFIL_GLOBO = (function () {
    const p = [];
    for (let i = 0; i <= 16; i++) {
        const t = i / 16;                         // 0 = nudo (abajo), 1 = arriba
        const a = t * Math.PI;
        const r = Math.sin(a) * (0.5 + 0.12 * t) * (t < 0.15 ? 0.55 + t * 3 : 1);
        p.push(new THREE.Vector2(Math.max(0.001, r), -0.62 + t * 1.32 + (1 - Math.cos(a)) * 0.02));
    }
    return p;
})();

/** Globo brillante de 1,3 de alto; el nudo queda en el origen y el cuerpo hacia arriba. */
export function crearGlobo(hex) {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(geo("globo", function () { return new THREE.LatheGeometry(PERFIL_GLOBO, 22); }), matPropio(hex, { brillo: 90 }));
    cuerpo.position.y = 0.66;
    g.add(cuerpo);
    const nudo = malla(cono(0.075, 0.12, 10), cuerpo.material, 0, 0.02, 0, g);
    nudo.rotation.x = Math.PI;
    // reflejo: una manchita blanca brillante
    const brillo = malla(esfera(0.09, 10, 8), mat(0xffffff, { emisivo: 0.9 }), -0.17, 0.98, 0.36, g);
    brillo.scale.set(0.8, 1.4, 0.4);
    brillo.rotation.z = 0.5;
    g.userData = {
        tipo: "globo", alto: 1.4, centro: new THREE.Vector3(0, 0.75, 0), radio: 0.62,
        cuerpo: cuerpo, nudo: nudo,
        teñir: function (h) { cuerpo.material.color.set(h); }
    };
    return g;
}

/** Pedestal mágico del parque (base de los globos). */
export function crearPedestal(color) {
    const g = new THREE.Group();
    malla(cilindro(0.42, 0.5, 0.22, 20), mat(0xfff4e6, { brillo: 20 }), 0, 0.11, 0, g);
    malla(cilindro(0.3, 0.38, 0.32, 20), mat(color || 0xffb3c6, { brillo: 40 }), 0, 0.38, 0, g);
    malla(toro(0.33, 0.035, 8, 24), mat(0xffd43b, { brillo: 60 }), 0, 0.55, 0, g).rotation.x = Math.PI / 2;
    malla(esfera(0.1, 12, 8), mat(0xffe066, { emisivo: 0.6 }), 0, 0.6, 0, g);
    return g;
}

// ------------------------------------------------------------------ flores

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

/**
 * Flor 3D de ~1,5 de alto: tallo, hojas, corola de pétalos con volumen y centro. especie: margarita (12 pétalos finos),
 * tulipan (6 pétalos en copa) o campanita (5 pétalos anchos abiertos). userData.abrir(u): 0 cerrada, 1 abierta.
 */
export function crearFlor(especie, hex, altoTallo) {
    const g = new THREE.Group();
    const h = altoTallo || 1.1;
    const verde = mat(0x3fa34d, { brillo: 20 });
    const tallo = malla(cilindro(0.045, 0.06, h, 8), verde, 0, h / 2, 0, g);
    [[-1, 0.35], [1, 0.58]].forEach(function (p) {
        const hoja = malla(geoPetalo(0.42, 0.16), mat(0x51cf66, { brillo: 20, doble: true }), 0, h * p[1], 0, g);
        hoja.rotation.z = -p[0] * 1.05;
        hoja.rotation.y = p[0] * 0.5;
    });
    const cabeza = new THREE.Group();
    cabeza.position.y = h;
    g.add(cabeza);
    const mPet = matPropio(hex, { brillo: 35 });
    mPet.side = THREE.DoubleSide;
    const petalos = [];
    let n, largo, ancho, copa;
    if (especie === "tulipan") { n = 6; largo = 0.46; ancho = 0.22; copa = 0.25; }
    else if (especie === "campanita") { n = 5; largo = 0.42; ancho = 0.3; copa = 1.05; }
    else { n = 12; largo = 0.44; ancho = 0.11; copa = 1.25; }
    for (let i = 0; i < n; i++) {
        const piv = new THREE.Group();
        piv.rotation.y = i / n * Math.PI * 2;
        cabeza.add(piv);
        const p = malla(geoPetalo(largo, ancho), mPet, 0, 0, 0.04, piv);
        p.userData.abierto = copa;
        p.userData.cerrado = 0.15;
        p.rotation.x = copa;
        petalos.push(p);
    }
    const centro = malla(esfera(especie === "tulipan" ? 0.1 : 0.15, 14, 10), mat(especie === "tulipan" ? 0xffe066 : 0xffc21a, { brillo: 20 }), 0, 0.04, 0, cabeza);
    centro.scale.y = 0.6;
    g.userData = {
        tipo: "flor", alto: h + 0.45, centro: new THREE.Vector3(0, h + 0.05, 0), radio: 0.55,
        cabeza: cabeza, petalos: petalos, tallo: tallo,
        teñir: function (c) { mPet.color.set(c); },
        abrir: function (u) {
            petalos.forEach(function (p) { p.rotation.x = p.userData.cerrado + (p.userData.abierto - p.userData.cerrado) * u; });
        }
    };
    return g;
}

/** Montículo de tierra con borde de piedritas (macizo de cada flor). */
export function crearMacizo() {
    const g = new THREE.Group();
    const t = malla(esfera(0.55, 16, 8), mat(0x8b5a3c, { brillo: 5 }), 0, 0, 0, g);
    t.scale.set(1, 0.22, 0.8);
    for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        malla(esfera(0.08, 6, 5), mat(0xced4da, { plano: true }), Math.cos(a) * 0.56, 0.03, Math.sin(a) * 0.45, g);
    }
    return g;
}

// ------------------------------------------------------------------ animalitos

const ESPECIES = {
    conejo: { cuerpo: 0xf8f9fa, cabeza: 0xf8f9fa, panza: 0xffe3ec, nariz: 0xff8fab },
    oso: { cuerpo: 0xa86b3c, cabeza: 0xa86b3c, panza: 0xe8c39e, nariz: 0x3b2a20 },
    zorro: { cuerpo: 0xff8a2b, cabeza: 0xff8a2b, panza: 0xfff4e6, nariz: 0x2b2b2b },
    pato: { cuerpo: 0xffe14d, cabeza: 0xffe14d, panza: 0xfff3bf, nariz: 0xff922b },
    tortuga: { cuerpo: 0x8ce99a, cabeza: 0x8ce99a, panza: 0xd8f5a2, nariz: 0x2b8a3e },
    rana: { cuerpo: 0x5ccf5c, cabeza: 0x5ccf5c, panza: 0xd3f9d8, nariz: 0x2b8a3e },
    gato: { cuerpo: 0x9aa5b1, cabeza: 0x9aa5b1, panza: 0xf1f3f5, nariz: 0xff8fab },
    perro: { cuerpo: 0xe9c48f, cabeza: 0xe9c48f, panza: 0xfff4e0, nariz: 0x3b2a20 },
    ardilla: { cuerpo: 0xc8743a, cabeza: 0xc8743a, panza: 0xffe8cc, nariz: 0x3b2a20 },
    pollito: { cuerpo: 0xffe066, cabeza: 0xffe066, panza: 0xfff3bf, nariz: 0xff922b },
    cerdito: { cuerpo: 0xffb3c6, cabeza: 0xffb3c6, panza: 0xffdeeb, nariz: 0xff8fab },
    oveja: { cuerpo: 0xfdfdfd, cabeza: 0x5c4b44, panza: 0xffffff, nariz: 0x2b2b2b }
};

/**
 * Animalito chibi (~1,5 de alto) que mira a +Z. Cuerpo, cabeza grande, ojos brillantes, cachetes y los rasgos de cada
 * especie. Los accesorios se crean ocultos y en su lugar; userData.ponerAccesorio(tipo, hex, visible).
 */
export function crearAnimal(id) {
    const e = ESPECIES[id] || ESPECIES.oso;
    const g = new THREE.Group();
    const raiz = new THREE.Group();          // lo que rebota y se balancea
    g.add(raiz);
    const mC = mat(e.cuerpo, { brillo: 25 }), mH = mat(e.cabeza, { brillo: 25 }), mP = mat(e.panza, { brillo: 20 }), mN = mat(e.nariz, { brillo: 50 });
    const negro = mat(0x1d1d24, { brillo: 90 }), blanco = mat(0xffffff, { emisivo: 0.5 });
    // proporciones por especie
    let cuerpoY = 0.45, cuerpoR = 0.42, cabezaY = 1.02, cabezaR = 0.37;
    if (id === "tortuga") { cuerpoY = 0.38; cabezaY = 0.82; cabezaR = 0.32; }
    if (id === "rana") { cuerpoY = 0.38; cabezaY = 0.78; cabezaR = 0.4; }
    if (id === "pollito") { cuerpoR = 0.36; cuerpoY = 0.4; cabezaY = 0.88; cabezaR = 0.32; }
    const cuerpo = malla(esfera(cuerpoR, 20, 14), mC, 0, cuerpoY, 0, raiz);
    cuerpo.scale.set(1, 0.95, 0.88);
    const panza = malla(esfera(cuerpoR * 0.72, 16, 10), mP, 0, cuerpoY - 0.03, cuerpoR * 0.38, raiz);
    panza.scale.set(1, 1.05, 0.55);
    const cabeza = new THREE.Group();
    cabeza.position.set(0, cabezaY, 0.04);
    raiz.add(cabeza);
    const craneo = malla(esfera(cabezaR, 20, 14), mH, 0, 0, 0, cabeza);
    if (id === "rana") craneo.scale.set(1.18, 0.82, 0.95);
    // patitas
    [-1, 1].forEach(function (s) {
        malla(esfera(0.13, 10, 8), mC, s * 0.2, 0.08, 0.12, raiz).scale.set(1, 0.7, 1.3);
        malla(esfera(0.1, 10, 8), mC, s * (cuerpoR * 0.92), cuerpoY + 0.05, 0.12, raiz).scale.set(0.8, 1.3, 0.8);
    });
    // ojos
    const ojoY = id === "rana" ? cabezaR * 0.75 : 0.05, ojoX = id === "rana" ? 0.2 : 0.14;
    const ojos = [];
    [-1, 1].forEach(function (s) {
        if (id === "rana") malla(esfera(0.13, 12, 10), mat(0x5ccf5c, { brillo: 25 }), s * ojoX, ojoY - 0.04, 0.12, cabeza);
        const blancoOjo = id === "rana" ? malla(esfera(0.1, 12, 10), mat(0xffffff, { brillo: 40 }), s * ojoX, ojoY, 0.18, cabeza) : null;
        const ojo = malla(esfera(0.062, 12, 10), negro, s * ojoX, ojoY, cabezaR * 0.9 + (id === "rana" ? -0.04 : 0), cabeza);
        if (blancoOjo) ojo.position.z = 0.26;
        ojo.scale.set(1, 1.2, 0.7);
        malla(esfera(0.02, 6, 5), blanco, s * ojoX + 0.02, ojoY + 0.03, ojo.position.z + 0.04, cabeza);
        ojos.push(ojo);
        // cachetes
        const ch = malla(esfera(0.06, 8, 6), mat(0xff9fb8, { brillo: 10 }), s * (ojoX + 0.09), ojoY - 0.12, cabezaR * 0.82, cabeza);
        ch.scale.set(1, 0.6, 0.4);
    });
    // boca / hocico por especie
    function hocico(color, r) {
        const h = malla(esfera(r || 0.13, 14, 10), mat(color, { brillo: 20 }), 0, -0.1, cabezaR * 0.85, cabeza);
        h.scale.set(1.15, 0.8, 0.8);
        malla(esfera(0.045, 10, 8), mN, 0, -0.05, cabezaR * 0.85 + (r || 0.13) * 0.75, cabeza).scale.set(1.3, 0.9, 0.9);
        return h;
    }
    const pico = function (largo) {
        const p = malla(esfera(0.12, 12, 8), mN, 0, -0.08, cabezaR * 0.92, cabeza);
        p.scale.set(1.25, 0.45, largo || 1.1);
    };
    const orejas = [];
    if (id === "conejo") {
        [-1, 1].forEach(function (s) {
            const o = new THREE.Group();
            o.position.set(s * 0.13, cabezaR * 0.75, -0.02);
            o.rotation.z = -s * 0.18;
            cabeza.add(o);
            malla(esfera(0.09, 12, 8), mH, 0, 0.32, 0, o).scale.set(1, 3.8, 0.7);
            malla(esfera(0.05, 10, 6), mat(0xffb3c6, { brillo: 10 }), 0, 0.32, 0.04, o).scale.set(1, 4.6, 0.4);
            orejas.push(o);
        });
        malla(esfera(0.04, 8, 6), mN, 0, -0.05, cabezaR * 0.97, cabeza);
        malla(esfera(0.12, 10, 8), mat(0xffffff, { brillo: 10 }), 0, cuerpoY - 0.05, -cuerpoR * 0.9, raiz);
    } else if (id === "oso") {
        [-1, 1].forEach(function (s) { orejas.push(malla(esfera(0.12, 12, 8), mH, s * 0.26, cabezaR * 0.72, -0.04, cabeza)); });
        hocico(e.panza, 0.14);
    } else if (id === "zorro") {
        [-1, 1].forEach(function (s) {
            const o = malla(cono(0.13, 0.3, 4), mH, s * 0.2, cabezaR * 0.85, -0.02, cabeza);
            o.rotation.z = -s * 0.25;
            orejas.push(o);
            malla(cono(0.07, 0.16, 4), mat(0x3b2a20), s * 0.2, cabezaR * 0.82, 0.03, cabeza).rotation.z = -s * 0.25;
        });
        const h = malla(cono(0.15, 0.3, 12), mat(e.panza, { brillo: 20 }), 0, -0.1, cabezaR * 0.95, cabeza);
        h.rotation.x = Math.PI / 2;
        malla(esfera(0.045, 8, 6), mN, 0, -0.1, cabezaR * 0.95 + 0.16, cabeza);
        const cola = malla(esfera(0.22, 14, 10), mC, 0.25, cuerpoY + 0.05, -cuerpoR * 0.95, raiz);
        cola.scale.set(0.9, 0.9, 1.8);
        cola.rotation.y = 0.6;
        malla(esfera(0.12, 10, 8), mat(0xffffff), 0.48, cuerpoY + 0.08, -cuerpoR * 1.55, raiz);
    } else if (id === "pato" || id === "pollito") {
        pico(id === "pollito" ? 0.8 : 1.3);
        [-1, 1].forEach(function (s) { const a = malla(esfera(0.17, 12, 8), mC, s * cuerpoR * 0.95, cuerpoY + 0.02, -0.02, raiz); a.scale.set(0.45, 0.9, 1.2); a.rotation.z = s * 0.4; });
        malla(esfera(0.06, 8, 6), mH, 0.02, cabezaR * 0.98, 0, cabeza).scale.set(0.7, 1.6, 0.7);
    } else if (id === "tortuga") {
        const capa = malla(esfera(0.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2f9e44, { brillo: 30 }), 0, cuerpoY - 0.1, -0.08, raiz);
        capa.geometry = geo("domo", function () { return new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); });
        capa.scale.set(1.05, 0.85, 1.05);
        for (let i = 0; i < 6; i++) {
            const a = i / 6 * Math.PI * 2;
            const pl = malla(esfera(0.11, 6, 4), mat(0x8bd450, { plano: true }), Math.cos(a) * 0.3, cuerpoY + 0.16, -0.08 + Math.sin(a) * 0.3, raiz);
            pl.scale.set(1, 0.4, 1);
        }
        malla(esfera(0.13, 6, 4), mat(0x8bd450, { plano: true }), 0, cuerpoY + 0.32, -0.08, raiz).scale.set(1, 0.4, 1);
        cuerpo.visible = false;
        panza.visible = false;
        malla(toro(0.08, 0.012, 6, 12, Math.PI), mat(0x1d1d24), 0, -0.13, cabezaR * 0.9, cabeza).rotation.z = Math.PI;
    } else if (id === "rana") {
        malla(toro(0.16, 0.018, 6, 16, Math.PI), mat(0x1d1d24), 0, -0.08, cabezaR * 0.88, cabeza).rotation.z = Math.PI;
    } else if (id === "gato") {
        [-1, 1].forEach(function (s) {
            const o = malla(cono(0.12, 0.24, 4), mH, s * 0.21, cabezaR * 0.82, -0.02, cabeza);
            o.rotation.z = -s * 0.28;
            orejas.push(o);
            [-0.04, 0.04].forEach(function (dy) {
                const b = malla(cilindro(0.006, 0.006, 0.3, 4), mat(0x495057), s * 0.2, -0.08 + dy, cabezaR * 0.85, cabeza);
                b.rotation.z = Math.PI / 2 + s * dy * 3;
            });
        });
        malla(esfera(0.04, 8, 6), mN, 0, -0.06, cabezaR * 0.98, cabeza);
        const cola = malla(toro(0.3, 0.06, 8, 16, Math.PI * 1.1), mC, 0.2, cuerpoY + 0.15, -cuerpoR * 0.8, raiz);
        cola.rotation.y = Math.PI / 2;
    } else if (id === "perro") {
        [-1, 1].forEach(function (s) {
            const o = malla(esfera(0.13, 12, 8), mat(0x9c6b3c, { brillo: 20 }), s * 0.33, 0.02, -0.02, cabeza);
            o.scale.set(0.55, 1.5, 0.8);
            o.rotation.z = s * 0.35;
            orejas.push(o);
        });
        hocico(e.panza, 0.14);
        const cola = malla(cilindro(0.04, 0.06, 0.32, 8), mC, 0, cuerpoY + 0.15, -cuerpoR * 0.95, raiz);
        cola.rotation.x = -0.8;
    } else if (id === "ardilla") {
        [-1, 1].forEach(function (s) { const o = malla(cono(0.08, 0.18, 8), mH, s * 0.2, cabezaR * 0.85, -0.02, cabeza); orejas.push(o); });
        hocico(e.panza, 0.11);
        const c1 = malla(esfera(0.28, 14, 10), mC, 0, cuerpoY + 0.15, -cuerpoR * 1.1, raiz);
        c1.scale.set(0.9, 1.4, 0.75);
        const c2 = malla(esfera(0.22, 14, 10), mat(0xe0904f, { brillo: 20 }), 0, cuerpoY + 0.72, -cuerpoR * 1.05, raiz);
        c2.scale.set(0.9, 1, 0.8);
    } else if (id === "cerdito") {
        const h = malla(cilindro(0.11, 0.12, 0.08, 16), mat(0xff8fab, { brillo: 20 }), 0, -0.07, cabezaR * 0.98, cabeza);
        h.rotation.x = Math.PI / 2;
        [-1, 1].forEach(function (s) {
            malla(esfera(0.022, 6, 5), mat(0xc2255c), s * 0.04, -0.07, cabezaR * 0.98 + 0.045, cabeza);
            const o = malla(cono(0.11, 0.2, 4), mH, s * 0.2, cabezaR * 0.8, 0, cabeza);
            o.rotation.z = -s * 0.5; orejas.push(o);
        });
    } else if (id === "oveja") {
        cuerpo.visible = false;
        for (let i = 0; i < 12; i++) {
            const a = i / 12 * Math.PI * 2;
            malla(esfera(0.2, 10, 8), mat(0xfdfdfd, { brillo: 10 }), Math.cos(a) * 0.3, cuerpoY + Math.sin(a * 2) * 0.12, Math.sin(a) * 0.25, raiz);
        }
        malla(esfera(0.27, 12, 10), mat(0xfdfdfd, { brillo: 10 }), 0, cabezaR * 0.75, -0.05, cabeza);
        [-1, 1].forEach(function (s) { const o = malla(esfera(0.09, 10, 8), mH, s * 0.36, 0.05, 0, cabeza); o.scale.set(1.6, 0.6, 0.8); orejas.push(o); });
    }
    if (id !== "rana" && id !== "tortuga" && id !== "pato" && id !== "pollito" && id !== "cerdito" && id !== "oso" && id !== "zorro" && id !== "perro" && id !== "ardilla") {
        // sonrisa pequeña
        malla(toro(0.05, 0.01, 6, 12, Math.PI), mat(0x1d1d24), 0, -0.13, cabezaR * 0.93, cabeza).rotation.z = Math.PI;
    }

    // ---------- accesorios (ocultos)
    const topeCabeza = cabezaR * (id === "rana" ? 0.8 : 0.95);
    const acc = {};
    const mAcc = {};
    function matAcc(tipo, hex) {
        if (!mAcc[tipo]) mAcc[tipo] = matPropio(hex, { brillo: 50 });
        mAcc[tipo].color.set(hex);
        return mAcc[tipo];
    }
    function nuevo(tipo, padre) { const a = new THREE.Group(); a.visible = false; padre.add(a); acc[tipo] = a; return a; }
    // sombrero de copa redondo
    (function () {
        const a = nuevo("sombrero", cabeza);
        a.position.set(0, topeCabeza - 0.02, -0.02);
        a.rotation.z = 0.12;
        const m = matAcc("sombrero", 0x2f8cff);
        malla(cilindro(0.36, 0.36, 0.05, 24), m, 0, 0.02, 0, a);
        malla(cilindro(0.21, 0.24, 0.34, 20), m, 0, 0.2, 0, a);
        malla(cilindro(0.245, 0.245, 0.07, 20), mat(0xfff4e6, { brillo: 30 }), 0, 0.09, 0, a);
        malla(esfera(0.06, 8, 6), mat(0xffd43b, { emisivo: 0.3 }), 0.17, 0.12, 0.17, a);
        a.userData.mat = m;
    })();
    // corona dorada con gemas del color
    (function () {
        const a = nuevo("corona", cabeza);
        a.position.set(0, topeCabeza - 0.03, 0);
        const oro = mat(0xffc21a, { brillo: 90 });
        malla(cilindro(0.25, 0.25, 0.14, 20, 1, true), oro, 0, 0.07, 0, a).material = oro;
        const m = matAcc("corona", 0xff3b3b);
        for (let i = 0; i < 6; i++) {
            const an = i / 6 * Math.PI * 2;
            malla(cono(0.07, 0.17, 6), oro, Math.sin(an) * 0.23, 0.22, Math.cos(an) * 0.23, a);
            malla(esfera(0.04, 8, 6), m, Math.sin(an) * 0.255, 0.07, Math.cos(an) * 0.255, a);
        }
        a.userData.mat = m;
    })();
    // gorro de lana con pompón (demo)
    (function () {
        const a = nuevo("gorro", cabeza);
        a.position.set(0, topeCabeza - 0.1, 0);
        const m = matAcc("gorro", 0x2f8cff);
        const d = malla(esfera(0.3, 16, 10), m, 0, 0.06, 0, a);
        d.scale.set(1.05, 0.8, 1.05);
        malla(toro(0.29, 0.05, 8, 24), mat(0xffffff, { brillo: 10 }), 0, -0.02, 0, a).rotation.x = Math.PI / 2;
        malla(esfera(0.1, 10, 8), mat(0xffffff, { brillo: 10 }), 0, 0.34, 0, a);
        a.userData.mat = m;
    })();
    // cuello: entre la cabeza y el cuerpo
    const cuelloY = cabezaY - cabezaR * 0.78;
    (function () {
        const a = nuevo("bufanda", raiz);
        a.position.set(0, cuelloY, 0.02);
        const m = matAcc("bufanda", 0xff3b3b);
        const t = malla(toro(0.28, 0.085, 10, 24), m, 0, 0, 0, a);
        t.rotation.x = Math.PI / 2 - 0.12;
        const c = malla(cajaRedonda(0.16, 0.42, 0.07, 0.03), m, 0.15, -0.2, 0.26, a);
        c.rotation.z = 0.25;
        for (let i = 0; i < 3; i++) malla(caja(0.15, 0.04, 0.075), mat(0xffffff, { brillo: 10 }), 0.15 + (0.2 - i * 0.14) * 0.25, -0.2 + 0.2 - i * 0.14, 0.27, a).rotation.z = 0.25;
        a.userData.mat = m;
    })();
    (function () {
        const a = nuevo("collar", raiz);
        a.position.set(0, cuelloY + 0.02, 0.02);
        const m = matAcc("collar", 0x2f8cff);
        const t = malla(toro(0.25, 0.045, 8, 24), m, 0, 0, 0, a);
        t.rotation.x = Math.PI / 2 - 0.12;
        const chapa = malla(cilindro(0.07, 0.07, 0.025, 16), mat(0xffd43b, { brillo: 90 }), 0, -0.08, 0.26, a);
        chapa.rotation.x = Math.PI / 2;
        a.userData.mat = m;
    })();
    // gafas redondas sobre los ojos
    (function () {
        const a = nuevo("gafas", cabeza);
        a.position.set(0, ojoY, (id === "rana" ? 0.27 : cabezaR * 0.93) + 0.03);
        const m = matAcc("gafas", 0x9b4dff);
        [-1, 1].forEach(function (s) { malla(toro(0.095, 0.022, 8, 20), m, s * ojoX, 0, 0, a); });
        malla(cilindro(0.016, 0.016, ojoX * 2 - 0.19, 6), m, 0, 0.02, 0, a).rotation.z = Math.PI / 2;
        a.userData.mat = m;
    })();
    // manchas grandes en el cuerpo y la cabeza
    (function () {
        const a = nuevo("manchas", raiz);
        const m = matAcc("manchas", 0xffffff);
        const puntos = [
            [0.22, cuerpoY + 0.12, cuerpoR * 0.72, 0.12], [-0.26, cuerpoY - 0.02, cuerpoR * 0.68, 0.1], [0.05, cuerpoY + 0.27, cuerpoR * 0.62, 0.08],
            [-cuerpoR * 0.92, cuerpoY + 0.08, 0.05, 0.11], [cuerpoR * 0.92, cuerpoY - 0.05, -0.05, 0.12], [0, cuerpoY + 0.1, -cuerpoR * 0.85, 0.13],
            [-0.17, cabezaY + 0.2, cabezaR * 0.62, 0.08], [0.24, cabezaY + 0.12, cabezaR * 0.58, 0.07]
        ];
        puntos.forEach(function (p) {
            const s = malla(esfera(p[3], 10, 8), m, p[0], p[1], p[2], a);
            s.scale.set(1, 1, 0.45);
            s.lookAt(new THREE.Vector3(p[0] * 3, p[1] < cuerpoY + 0.4 ? cuerpoY + (p[1] - cuerpoY) * 3 : cabezaY + (p[1] - cabezaY) * 3, p[2] * 3));
        });
        a.userData.mat = m;
    })();

    g.userData = {
        tipo: "animal", id: id, alto: cabezaY + cabezaR + 0.1, centro: new THREE.Vector3(0, (cuerpoY + cabezaY) / 2 + 0.1, 0), radio: 0.7,
        raiz: raiz, cabeza: cabeza, orejas: orejas, ojos: ojos, accesorios: acc,
        ponerAccesorio: function (tipo, hex, visible) {
            const a = acc[tipo];
            if (!a) return null;
            if (hex != null && a.userData.mat) a.userData.mat.color.set(hex);
            a.visible = visible !== false;
            a.scale.setScalar(1);
            return a;
        }
    };
    return g;
}

/** Tocón de árbol donde se para cada animalito. */
export function crearTocon(alto) {
    const g = new THREE.Group();
    const h = alto || 0.35;
    malla(cilindro(0.5, 0.58, h, 16), mat(0x8b5a3c, { brillo: 10 }), 0, h / 2, 0, g);
    malla(cilindro(0.48, 0.48, 0.02, 16), mat(0xe8c39e, { brillo: 10 }), 0, h + 0.005, 0, g);
    malla(toro(0.28, 0.012, 4, 20), mat(0xb5835a), 0, h + 0.02, 0, g).rotation.x = Math.PI / 2;
    malla(toro(0.14, 0.012, 4, 16), mat(0xb5835a), 0, h + 0.02, 0, g).rotation.x = Math.PI / 2;
    [0.5, 2.6, 4.4].forEach(function (a) {
        const r = malla(cilindro(0.06, 0.14, 0.4, 6), mat(0x7a4e33, { plano: true }), Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55, g);
        r.rotation.z = Math.cos(a) * 0.9; r.rotation.x = -Math.sin(a) * 0.9;
    });
    g.userData.alto = h;
    return g;
}

// ------------------------------------------------------------------ formas geométricas

function geoForma(id) {
    return geo("forma:" + id, function () {
        let g;
        if (id === "cubo") g = cajaRedonda(0.9, 0.9, 0.9, 0.1).clone();
        else if (id === "esfera") g = new THREE.SphereGeometry(0.52, 28, 20);
        else if (id === "cilindro") g = new THREE.CylinderGeometry(0.45, 0.45, 0.95, 28);
        else if (id === "cono") g = new THREE.ConeGeometry(0.52, 1.05, 28);
        else if (id === "piramide") { g = new THREE.ConeGeometry(0.62, 1.0, 4); g.rotateY(Math.PI / 4); g = g.toNonIndexed(); g.computeVertexNormals(); }
        else if (id === "anillo") g = new THREE.TorusGeometry(0.38, 0.15, 14, 30);
        else if (id === "gema") { g = new THREE.OctahedronGeometry(0.55, 0); g.scale(0.9, 1.15, 0.9); }
        else {
            const s = new THREE.Shape();
            for (let i = 0; i < 10; i++) {
                const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.24 : 0.55;
                if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
            g.translate(0, 0, -0.11);
        }
        g.computeBoundingBox();
        g.translate(0, -g.boundingBox.min.y, 0);     // la base queda en y = 0: crece desde el pedestal
        return g;
    });
}

/** Forma geométrica sobre su base (origen = base); userData.escalaBase y teñir. */
export function crearForma(id, hex) {
    const g = new THREE.Group();
    const m = matPropio(hex, { brillo: 70, plano: id === "piramide" || id === "gema" });
    const cuerpo = malla(geoForma(id), m, 0, 0, 0, g);
    const alto = id === "cono" ? 1.05 : id === "piramide" ? 1.0 : id === "gema" ? 1.27 : id === "anillo" ? 1.06 : 1.0;
    g.userData = {
        tipo: "forma", id: id, alto: alto, centro: new THREE.Vector3(0, alto / 2, 0), radio: 0.62,
        cuerpo: cuerpo,
        teñir: function (c) { m.color.set(c); }
    };
    return g;
}

/** Pedestal del taller (cilindro metálico con anillo luminoso). */
export function crearBaseTaller(alto, color) {
    const g = new THREE.Group();
    const h = alto || 0.35;
    malla(cilindro(0.55, 0.62, h, 24), mat(0x5f6b8c, { brillo: 70 }), 0, h / 2, 0, g);
    const anillo = malla(toro(0.56, 0.035, 6, 32), mat(color || 0x66d9ff, { emisivo: 0.9 }), 0, h - 0.02, 0, g);
    anillo.rotation.x = Math.PI / 2;
    g.userData = { alto: h, anillo: anillo };
    return g;
}

// ------------------------------------------------------------------ máquina de las formas

function geoEngranaje(r, dientes, grosor) {
    return geo("eng" + r + ":" + dientes + ":" + grosor, function () {
        const s = new THREE.Shape();
        const n = dientes * 2;
        for (let i = 0; i <= n * 2; i++) {
            const a = i / (n * 2) * Math.PI * 2;
            const fase = Math.floor(i / 2) % 2;
            const rr = fase ? r : r * 0.8;
            if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        const hueco = new THREE.Path();
        hueco.absarc(0, 0, r * 0.25, 0, Math.PI * 2, true);
        s.holes.push(hueco);
        const g = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
        g.translate(0, 0, -grosor / 2);
        return g;
    });
}

/**
 * La máquina mágica (~4 de ancho y ~3,6 de alto, centrada en el origen, el frente hacia +Z): cuerpo redondeado,
 * embudo arriba (destino del deslizar), engranajes a los lados, tubos con cristales, panel de luces, ruedas y
 * una antena. userData: engranajes[], luces[], embudo, boca (punto local), cristales[], tapa.
 */
export function crearMaquina() {
    const g = new THREE.Group();
    const violeta = mat(0x7048e8, { brillo: 60 }), lila = mat(0xb197fc, { brillo: 60 }), metal = mat(0xc9d1e3, { brillo: 90 }), oscuro = mat(0x3b2f7a, { brillo: 40 });
    malla(cajaRedonda(3.2, 2.3, 1.6, 0.3), violeta, 0, 1.45, 0, g);
    malla(cajaRedonda(3.4, 0.35, 1.8, 0.12), oscuro, 0, 0.2, 0, g);
    // panel frontal con pantalla y luces
    const pantalla = malla(cajaRedonda(1.5, 0.8, 0.1, 0.08), mat(0x1b1446, { brillo: 90 }), 0, 1.55, 0.82, g);
    const ondas = [];
    for (let i = 0; i < 5; i++) ondas.push(malla(caja(0.12, 0.3, 0.04), mat(0x63e6be, { emisivo: 1 }), -0.5 + i * 0.25, 1.55, 0.89, g));
    const luces = [];
    const COLS = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xf783ac];
    for (let i = 0; i < 5; i++) {
        const l = malla(esfera(0.09, 12, 8), new THREE.MeshPhongMaterial({ color: COLS[i], emissive: COLS[i], emissiveIntensity: 0.4, shininess: 80 }), -0.8 + i * 0.4, 0.92, 0.83, g);
        luces.push(l);
    }
    // embudo arriba (la boca de la máquina)
    const embudo = new THREE.Group();
    embudo.position.set(0, 2.6, 0.15);
    g.add(embudo);
    const perfil = [new THREE.Vector2(0.28, 0), new THREE.Vector2(0.3, 0.25), new THREE.Vector2(0.75, 0.75), new THREE.Vector2(0.82, 0.85)];
    malla(geo("embudo", function () { return new THREE.LatheGeometry(perfil, 28); }), new THREE.MeshPhongMaterial({ color: 0xffd43b, shininess: 90, side: THREE.DoubleSide }), 0, 0, 0, embudo);
    const bocaLuz = malla(cilindro(0.72, 0.72, 0.02, 28), mat(0x9ef0ff, { emisivo: 0.9 }), 0, 0.7, 0, embudo);
    const tapa = malla(cilindro(0.8, 0.8, 0.06, 28), new THREE.MeshPhongMaterial({ color: 0xffe066, emissive: 0xffd43b, emissiveIntensity: 0, shininess: 80, transparent: true, opacity: 0 }), 0, 0.86, 0, embudo);
    // engranajes a los lados (giran)
    const engranajes = [];
    [[-1.85, 1.9, 0.62, 0xffd43b, 10], [-1.75, 0.95, 0.42, 0xff922b, 8], [1.85, 1.75, 0.55, 0x69db7c, 9], [1.9, 0.85, 0.36, 0x4dabf7, 7]].forEach(function (e, i) {
        const r = malla(geoEngranaje(e[2], e[4], 0.16), mat(e[3], { brillo: 70 }), e[0], e[1], 0.35, g);
        r.userData.vel = (i % 2 ? -1 : 1) * (1.2 / e[2]);
        engranajes.push(r);
        malla(cilindro(0.08, 0.08, 0.3, 10), metal, e[0], e[1], 0.35, g).rotation.x = Math.PI / 2;
    });
    // tubos curvos con cristales
    const cristales = [];
    [-1, 1].forEach(function (s) {
        const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 1.3, 2.4, 0), new THREE.Vector3(s * 1.9, 2.9, -0.2), new THREE.Vector3(s * 2.5, 2.4, -0.4), new THREE.Vector3(s * 2.6, 1.2, -0.4)]);
        malla(geo("tubo" + s, function () { return new THREE.TubeGeometry(curva, 24, 0.1, 8, false); }), metal, 0, 0, 0, g);
        const tanque = malla(cilindro(0.32, 0.32, 0.9, 16), new THREE.MeshPhongMaterial({ color: 0x9ef0ff, transparent: true, opacity: 0.55, shininess: 100 }), s * 2.6, 0.75, -0.4, g);
        tanque.renderOrder = 2;
        const cr = malla(geo("cristal", function () { return new THREE.OctahedronGeometry(0.2, 0); }), new THREE.MeshPhongMaterial({ color: s < 0 ? 0xf783ac : 0x66d9ff, emissive: s < 0 ? 0xf783ac : 0x66d9ff, emissiveIntensity: 0.6, flatShading: true }), s * 2.6, 0.8, -0.4, g);
        cr.scale.y = 1.5;
        cristales.push(cr);
        malla(cilindro(0.36, 0.36, 0.1, 16), metal, s * 2.6, 0.27, -0.4, g);
        malla(cilindro(0.36, 0.36, 0.1, 16), metal, s * 2.6, 1.23, -0.4, g);
    });
    // ruedas y antena
    const ruedas = [];
    [-1.2, 1.2].forEach(function (x) {
        const r = malla(cilindro(0.3, 0.3, 0.16, 18), oscuro, x, 0.3, 0.92, g);
        r.rotation.x = Math.PI / 2;
        malla(cilindro(0.12, 0.12, 0.18, 10), metal, x, 0.3, 0.93, g).rotation.x = Math.PI / 2;
        ruedas.push(r);
    });
    malla(cilindro(0.03, 0.03, 0.7, 6), metal, 1.1, 2.95, 0, g);
    const antena = malla(esfera(0.12, 12, 8), new THREE.MeshPhongMaterial({ color: 0xff6b6b, emissive: 0xff6b6b, emissiveIntensity: 0.6 }), 1.1, 3.32, 0, g);
    malla(cajaRedonda(0.5, 0.35, 0.2, 0.06), lila, -1.0, 2.75, 0.2, g);
    g.userData = { engranajes: engranajes, luces: luces, ondas: ondas, embudo: embudo, bocaLuz: bocaLuz, tapa: tapa, cristales: cristales, antena: antena, ruedas: ruedas, pantalla: pantalla, boca: new THREE.Vector3(0, 3.35, 0.15) };
    return g;
}

// ------------------------------------------------------------------ utilería

/** Regadera de juguete de Zoe (~0,7). La boca queda en userData.boca. */
export function crearRegadera() {
    const g = new THREE.Group();
    const m = mat(0x22b8cf, { brillo: 70 });
    malla(cilindro(0.22, 0.25, 0.36, 18), m, 0, 0, 0, g);
    malla(cilindro(0.23, 0.23, 0.04, 18), mat(0xffd43b, { brillo: 60 }), 0, 0.17, 0, g);
    const asa = malla(toro(0.17, 0.035, 8, 18, Math.PI), m, -0.12, 0.17, 0, g);
    asa.rotation.z = Math.PI / 2 + 0.3;
    const pico = malla(cilindro(0.035, 0.05, 0.5, 8), m, 0.3, 0.08, 0, g);
    pico.rotation.z = -1.0;
    malla(cilindro(0.09, 0.05, 0.06, 12), mat(0xffd43b, { brillo: 60 }), 0.51, 0.23, 0, g).rotation.z = -1.0;
    g.userData.boca = new THREE.Vector3(0.53, 0.25, 0);
    return g;
}

/** Varita mágica de Zeus (~1): palo y estrella brillante. */
export function crearVarita() {
    const g = new THREE.Group();
    malla(cilindro(0.035, 0.035, 0.9, 8), mat(0x5f3dc4, { brillo: 60 }), 0, 0.45, 0, g);
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.09 : 0.22;
        if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const est = malla(geo("estrellaVarita", function () { const x = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }); x.translate(0, 0, -0.03); return x; }), new THREE.MeshPhongMaterial({ color: 0xffd43b, emissive: 0xffc21a, emissiveIntensity: 0.6, shininess: 90 }), 0, 1.0, 0, g);
    g.userData.estrella = est;
    return g;
}

/** Fuente mágica del jardín (piedra clara con agua). */
export function crearFuente() {
    const g = new THREE.Group();
    const piedra = mat(0xe9ecef, { brillo: 30 });
    malla(cilindro(0.95, 1.05, 0.35, 24), piedra, 0, 0.17, 0, g);
    malla(cilindro(0.85, 0.85, 0.05, 24), new THREE.MeshPhongMaterial({ color: 0x74c0fc, shininess: 100, emissive: 0x1c7ed6, emissiveIntensity: 0.15 }), 0, 0.33, 0, g);
    malla(cilindro(0.13, 0.18, 0.9, 12), piedra, 0, 0.75, 0, g);
    malla(cilindro(0.45, 0.2, 0.18, 20), piedra, 0, 1.2, 0, g);
    const agua = malla(esfera(0.2, 12, 8), new THREE.MeshPhongMaterial({ color: 0xa5d8ff, transparent: true, opacity: 0.75, shininess: 100 }), 0, 1.38, 0, g);
    g.userData.agua = agua;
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
    const m = new THREE.MeshPhongMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.25, side: THREE.DoubleSide, shininess: 30 });
    const izq = new THREE.Group(), der = new THREE.Group();
    malla(ga, m, 0, 0, 0, der).rotation.x = -Math.PI / 2;
    const ai = malla(ga, m, 0, 0, 0, izq);
    ai.rotation.x = -Math.PI / 2;
    ai.scale.x = -1;
    g.add(izq, der);
    const cuerpo = malla(esfera(0.04, 8, 6), mat(0x343a40), 0, 0, 0, g);
    cuerpo.scale.set(1, 1, 4);
    g.userData = { izq: izq, der: der, fase: Math.random() * 6 };
    return g;
}
