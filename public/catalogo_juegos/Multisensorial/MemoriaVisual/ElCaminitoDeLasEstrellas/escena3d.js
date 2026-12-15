/**
 * EscenaCaminito — escena three.js de «El Caminito de las Estrellas 3D» (window.EscenaCaminito).
 * Ficha: docs/juegos/multisensorial/fichas/26-el-caminito-de-las-estrellas-3d.md.
 *
 * Motor tomado de «El Toque Mágico 3D» (Multisensorial/MemoriaVisual/ElToqueMagicoQueCambio/escena3d.js), que a su vez
 * sigue al Tren de Colores de Polimotor: UN solo WebGLRenderer y un solo ciclo (setAnimationLoop + respaldo por
 * setInterval), pixel ratio ≤ 1,5 en PC y ≤ 1,25 en tableta (sin antialias en tableta) que baja solo si faltan cuadros,
 * kit low-poly de public/assets/modelos con InstancedMesh, reservas fijas de partículas y confeti, sombras simuladas,
 * y Zoe y Zeus (nina.glb y nino.glb) dentro de la misma escena. Los brillos son sprites aditivos, no luces reales.
 *
 * Cuatro mundos (uno por nivel) y el final; cada uno se arma al entrar y se libera al salir. Son paisajes propios
 * (no los del Toque Mágico): el valle al atardecer, la orilla del río, el cerro de noche y el lago.
 *   camino   valle al atardecer: sol bajo, cordillera, palmas, cañaguates y cardones; mantel y cesta en la meta
 *   huellas  orilla del río: arena con conchitas, río con peces que saltan, garza, puentecito y cañaguate mágico
 *   luces    noche en el cerro: constelación que se une con cada acierto, estrellas fugaces, guirnaldas en farolas
 *   picnic   junto al lago: mantel, cesta, plato de Zeus, cometa, patos y peces
 *   final    el lago al anochecer: mantel que se despliega, cesta que se abre, farolitos y la medalla 3D
 * En todos, los farolitos de estrella del caminito se encienden de dos en dos con cada acierto.
 *
 * Muestra (el estímulo de cada ítem): el paso 1 y el paso 2 se iluminan uno tras otro; luego todo se apaga. Turno: el
 * niño toca (o pisa dos veces, en el nivel 2) en el mismo orden; ReglasCaminito.validar decide; Zeus salta. Eventos
 * para script.js: paso1, correcto, incorrecto, unToque, ayuda, demoPaso, demoAcierto, demoError.
 */
import * as THREE from "three";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as M from "./modelos3d.js?v=20261210b";

const R = function () { return window.ReglasCaminito; };
const S = function () { return window.SonidosCaminito || {}; };
function son(nombre, a) { const s = S(); if (typeof s[nombre] === "function") s[nombre](a); }
const reducido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

const FOV = 34;
const ANCHO_VISTA = 6.5;            // mitad del ancho que siempre se ve
const SUELO_VISTA = -0.7;
const ALTO_PJ = 1.75;
const ORO = 0xffd43b;

/** Lugares fijos de cada mundo: inicio de Zeus, sitio de Zoe, meta y encuadre. */
const MUNDOS = {
    camino: { tope: 4.6, eleva: 0.3, zeus: [-4.5, 0.1], zoe: [4.7, 2.1], meta: [5.9, -0.6], mira: 1.05 },
    huellas: { tope: 4.0, eleva: 0.45, zeus: [-4.5, 0.1], zoe: [4.7, 2.1], meta: [6.0, -0.9], mira: 1.05 },
    luces: { tope: 5.4, eleva: 0.2, zeus: [-4.7, 0.3], zoe: [4.7, 2.2], meta: [6.1, -0.5], mira: 1.0 },
    picnic: { tope: 3.9, eleva: 0.52, zeus: [-4.6, 1.2], zoe: [5.0, 1.9], meta: null, mira: 0.9, plato: [-3.55, 1.75], cesta: [5.5, -0.6] },
    final: { tope: 3.8, eleva: 0.45, zeus: [1.2, 1.8], zoe: [-1.2, 1.8], meta: null, mira: 0 }
};
const FUERA_X = -15;

const E = {
    host: null, cfg: null, renderer: null, scene: null, camera: null, listo: false, oyentes: {},
    reloj: 0, ultimo: 0, pausado: false, nivelCal: 0, menosEfectos: false,
    mundo: null, mundoId: null, item: null, piezas: [], entradaOn: false, ayudaAuto: true, idle: 0,
    paso: 0, ocupado: false, demoActivo: false, demoCancelado: false, enMuestra: false, gesto: "tocar",
    pend: null, unToque: null, tinte: null, fiesta: 0, camIntro: 0, camDx: 0, camDxObj: 0,
    encuadre: { mira: new THREE.Vector3(), pos: new THREE.Vector3() }, luces: null, raiz: null, onda: null, plato: []
};

// ------------------------------------------------------------------ utilidades

function emitir(n, d) { (E.oyentes[n] || []).forEach(function (fn) { try { fn(d || {}); } catch (e) { console.error(e); } }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function lerp(a, b, u) { return a + (b - a) * u; }
function clamp01(u) { return Math.max(0, Math.min(1, u)); }
function suave(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
function elastico(u) { u = clamp01(u); return u === 0 || u === 1 ? u : Math.pow(2, -9 * u) * Math.sin((u * 10 - 0.75) * (2 * Math.PI / 3)) + 1; }
function rebote(a) { if (a <= 0) return 0; if (a >= 1) return 1; const c1 = 1.70158, x = a - 1; return 1 + (c1 + 1) * x * x * x + c1 * x * x; }
function azar(a, b) { return a + Math.random() * (b - a); }
function tiempos() { return (E.cfg.juego && E.cfg.juego.tiempos) || {}; }
function reto(id) { return (E.cfg.retos || []).find(function (r) { return r.id === id; }) || {}; }

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(), EU = new THREE.Euler();
const COL = new THREE.Color();

/** Tweens propios: avanzan en el ciclo de render y tienen respaldo por tiempo (pestaña oculta). */
const TW = [];
function animar(seg, fn) {
    return new Promise(function (resolve) {
        const tw = { t: 0, dur: Math.max(0.001, reducido ? Math.min(seg, 0.35) : seg), fn: fn, resolve: resolve, hecho: false };
        TW.push(tw);
        setTimeout(function () { terminarTw(tw); }, tw.dur * 1000 + 500);
    });
}
function terminarTw(tw) {
    if (tw.hecho) return;
    tw.hecho = true;
    try { tw.fn(1); } catch (e) { console.error(e); }
    const i = TW.indexOf(tw);
    if (i >= 0) TW.splice(i, 1);
    tw.resolve();
}
function actualizarTweens(dt) {
    TW.slice().forEach(function (tw) {
        if (tw.hecho) return;
        tw.t += dt;
        if (tw.t >= tw.dur) { terminarTw(tw); return; }
        try { tw.fn(tw.t / tw.dur); } catch (e) { console.error(e); terminarTw(tw); }
    });
}

// ------------------------------------------------------------------ texturas de lienzo

function lienzo(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function texDe(c, rep) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
    return t;
}
const TX = {};
function crearTexturas() {
    let c = lienzo(128, 128), g = c.getContext("2d");
    let gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(0.55, "rgba(0,0,0,0.25)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    TX.sombra = new THREE.CanvasTexture(c);
    c = lienzo(64, 64); g = c.getContext("2d");
    gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    TX.brillo = new THREE.CanvasTexture(c);
    c = lienzo(64, 64); g = c.getContext("2d");
    g.translate(32, 32); g.fillStyle = "#fff"; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 11 : 29; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.shadowColor = "#fff"; g.shadowBlur = 6; g.fill();
    TX.estrella = new THREE.CanvasTexture(c);
    // aro dorado (halo de la piedra encendida)
    c = lienzo(128, 128); g = c.getContext("2d");
    gr = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,240,170,0)"); gr.addColorStop(0.55, "rgba(255,220,90,0.9)"); gr.addColorStop(0.75, "rgba(255,200,60,0.45)"); gr.addColorStop(1, "rgba(255,200,60,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    TX.aro = new THREE.CanvasTexture(c);
}
function texCielo(arriba, medio, abajo) {
    const c = lienzo(8, 256), g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, arriba); gr.addColorStop(0.55, medio); gr.addColorStop(1, abajo);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    return texDe(c);
}
function texPasto(base, claro, oscuro, flores) {
    const c = lienzo(256, 256), g = c.getContext("2d");
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
        g.strokeStyle = Math.random() < 0.5 ? claro : oscuro;
        g.globalAlpha = azar(0.25, 0.6);
        g.lineWidth = azar(1, 2.2);
        const x = Math.random() * 256, y = Math.random() * 256;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + azar(-3, 3), y - azar(4, 9)); g.stroke();
    }
    if (flores) for (let i = 0; i < 40; i++) {
        g.globalAlpha = 0.85; g.fillStyle = flores[i % flores.length];
        g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, azar(1.5, 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    return texDe(c, 14);
}
function texTierra(base, borde) {
    const c = lienzo(256, 64), g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.2, borde); gr.addColorStop(0.5, base); gr.addColorStop(0.8, borde); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 90; i++) { g.fillStyle = "rgba(255,255,255," + azar(0.1, 0.3) + ")"; g.beginPath(); g.arc(Math.random() * 256, azar(16, 48), azar(1, 2.5), 0, Math.PI * 2); g.fill(); }
    const t = texDe(c);
    t.wrapS = THREE.RepeatWrapping;
    return t;
}
function texLunaCielo() {
    const c = lienzo(128, 128), g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,249,219,1)"); gr.addColorStop(0.75, "rgba(255,243,191,0.9)"); gr.addColorStop(1, "rgba(255,243,191,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#c9a227"; g.beginPath(); g.arc(50, 56, 5, 0, Math.PI * 2); g.arc(78, 56, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#c9a227"; g.lineWidth = 4; g.beginPath(); g.arc(64, 70, 14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    return texDe(c);
}

// ------------------------------------------------------------------ reservas de partículas (fijas)

class Reserva {
    constructor(n, tex, tam) {
        this.n = n; this.libre = 0;
        this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
        this.p = []; this.v = []; this.vida = new Float32Array(n); this.edad = new Float32Array(n);
        this.base = []; this.grav = new Float32Array(n); this.freno = new Float32Array(n);
        for (let i = 0; i < n; i++) { this.p.push(new THREE.Vector3(0, -99, 0)); this.v.push(new THREE.Vector3()); this.base.push(new THREE.Color()); this.pos[i * 3 + 1] = -99; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
        geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
        this.puntos = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
        this.puntos.frustumCulled = false;
        this.puntos.renderOrder = 30;
        this.activos = 0;
    }
    emitir(o) {
        const i = this.libre;
        this.libre = (this.libre + 1) % this.n;
        this.p[i].copy(o.p);
        if (o.v) this.v[i].set(o.v[0], o.v[1], o.v[2]); else this.v[i].set(0, 0, 0);
        this.base[i].set(o.color == null ? 0xffffff : o.color);
        this.vida[i] = o.vida || 1; this.edad[i] = 0;
        this.grav[i] = o.grav || 0; this.freno[i] = o.freno || 0;
    }
    actualizar(dt) {
        let vivos = 0;
        for (let i = 0; i < this.n; i++) {
            if (this.vida[i] <= 0) continue;
            this.edad[i] += dt;
            const u = this.edad[i] / this.vida[i];
            if (u >= 1) { this.vida[i] = 0; this.pos[i * 3 + 1] = -99; this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
            vivos++;
            const v = this.v[i];
            v.y -= this.grav[i] * dt;
            v.multiplyScalar(Math.max(0, 1 - this.freno[i] * dt));
            this.p[i].addScaledVector(v, dt);
            this.pos[i * 3] = this.p[i].x; this.pos[i * 3 + 1] = this.p[i].y; this.pos[i * 3 + 2] = this.p[i].z;
            const k = (u < 0.15 ? u / 0.15 : 1) * (1 - u * u);
            this.col[i * 3] = this.base[i].r * k; this.col[i * 3 + 1] = this.base[i].g * k; this.col[i * 3 + 2] = this.base[i].b * k;
        }
        if (vivos || this.activos) { this.puntos.geometry.attributes.position.needsUpdate = true; this.puntos.geometry.attributes.color.needsUpdate = true; }
        this.activos = vivos;
    }
}
let CH = null, ES = null;
const CONF = { n: 240, libre: 0, malla: null, p: [], v: [], rot: [], vr: [], vida: [], edad: [], activos: 0 };
const FIESTA = [0xff5c7a, 0xffd43b, 0x4dabf7, 0x51cf66, 0xb197fc, 0xff922b, 0xffffff];

function crearReservas(scene) {
    CH = new Reserva(160, TX.brillo, 0.3);
    ES = new Reserva(200, TX.estrella, 0.46);
    scene.add(CH.puntos, ES.puntos);
    CONF.malla = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONF.n);
    CONF.malla.frustumCulled = false;
    for (let i = 0; i < CONF.n; i++) {
        CONF.p.push(new THREE.Vector3()); CONF.v.push(new THREE.Vector3()); CONF.rot.push(new THREE.Vector3()); CONF.vr.push(new THREE.Vector3());
        CONF.vida.push(0); CONF.edad.push(0);
        M4.makeScale(0, 0, 0); CONF.malla.setMatrixAt(i, M4);
        CONF.malla.setColorAt(i, COL.set(FIESTA[i % FIESTA.length]));
    }
    scene.add(CONF.malla);
}
function confeti(centro, n, radio, fuerza) {
    const cant = Math.round(n * (E.menosEfectos ? 0.45 : 1));
    for (let j = 0; j < cant; j++) {
        const i = CONF.libre; CONF.libre = (CONF.libre + 1) % CONF.n;
        const a = Math.random() * Math.PI * 2;
        CONF.p[i].set(centro.x + Math.cos(a) * radio * Math.random(), centro.y, centro.z + Math.sin(a) * radio * Math.random());
        const f = fuerza || 1;
        CONF.v[i].set(Math.cos(a) * azar(0.6, 2.4) * f, azar(2.5, 5.5) * f, Math.sin(a) * azar(0.6, 2) * f);
        CONF.rot[i].set(azar(0, 6), azar(0, 6), azar(0, 6)); CONF.vr[i].set(azar(-9, 9), azar(-9, 9), azar(-9, 9));
        CONF.vida[i] = azar(2.2, 3.2); CONF.edad[i] = 0;
    }
}
function lluviaConfeti(cx, y, ancho, n) {
    const cant = Math.round(n * (E.menosEfectos ? 0.45 : 1));
    for (let j = 0; j < cant; j++) {
        const i = CONF.libre; CONF.libre = (CONF.libre + 1) % CONF.n;
        CONF.p[i].set(cx + azar(-ancho, ancho), y + azar(0, 1.5), azar(-2, 2.5));
        CONF.v[i].set(azar(-0.5, 0.5), azar(-1, 0), azar(-0.4, 0.4));
        CONF.rot[i].set(azar(0, 6), azar(0, 6), azar(0, 6)); CONF.vr[i].set(azar(-7, 7), azar(-7, 7), azar(-7, 7));
        CONF.vida[i] = azar(3, 4.2); CONF.edad[i] = 0;
    }
}
function actualizarConfeti(dt) {
    let vivos = 0;
    for (let i = 0; i < CONF.n; i++) {
        if (CONF.vida[i] <= 0) continue;
        CONF.edad[i] += dt;
        const u = CONF.edad[i] / CONF.vida[i];
        if (u >= 1) { CONF.vida[i] = 0; M4.makeScale(0, 0, 0); CONF.malla.setMatrixAt(i, M4); continue; }
        vivos++;
        const v = CONF.v[i];
        v.x *= 1 - 1.4 * dt; v.z *= 1 - 1.4 * dt; v.y = Math.max(-1.4, v.y - 7 * dt);
        CONF.p[i].addScaledVector(v, dt);
        CONF.rot[i].addScaledVector(CONF.vr[i], dt);
        Q.setFromEuler(EU.set(CONF.rot[i].x, CONF.rot[i].y, CONF.rot[i].z));
        const t = u > 0.85 ? (1 - u) / 0.15 : 1;
        M4.compose(CONF.p[i], Q, S1.set(t, t, t));
        CONF.malla.setMatrixAt(i, M4);
    }
    if (vivos || CONF.activos) CONF.malla.instanceMatrix.needsUpdate = true;
    CONF.activos = vivos;
}
function destellos(p, color, n, vel, estrellas) {
    const cant = Math.round((n || 14) * (E.menosEfectos ? 0.5 : 1));
    for (let i = 0; i < cant; i++) {
        const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI, v = (vel || 2.2) * azar(0.5, 1);
        (estrellas && i % 2 ? ES : CH).emitir({ p: p, v: [Math.cos(a) * Math.sin(b) * v, Math.abs(Math.cos(b)) * v + 0.6, Math.sin(a) * Math.sin(b) * v], color: color == null ? FIESTA[i % FIESTA.length] : color, vida: azar(0.6, 1.1), grav: 2.2, freno: 1.2 });
    }
}
/** Polvo mágico al caer un salto: anillo de chispas doradas a ras del suelo. */
function polvo(x, y, z) {
    const n = E.menosEfectos ? 6 : 12;
    for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        CH.emitir({ p: V1.set(x, y + 0.05, z), v: [Math.cos(a) * 1.4, azar(0.3, 0.9), Math.sin(a) * 1.0], color: i % 2 ? 0xfff3bf : 0xffd43b, vida: azar(0.5, 0.8), grav: 1.5, freno: 2.5 });
    }
    E.onda = { x: x, z: z, t: 0 };
}

// ------------------------------------------------------------------ kit low-poly (mismo sistema que el Tren de Colores)

const URL_KIT = new URL("../../../../assets/modelos/", import.meta.url);
const KIT = new Map(), MAT_KIT = new Map();
const EJE_Y = new THREE.Vector3(0, 1, 0);

function materialKit(m) {
    if (MAT_KIT.has(m)) return MAT_KIT.get(m);
    const l = new THREE.MeshLambertMaterial({ name: m.name, color: m.color ? m.color.clone() : new THREE.Color(0xffffff), map: m.map || null, vertexColors: !!m.vertexColors, transparent: !!m.transparent, opacity: m.opacity == null ? 1 : m.opacity, side: m.side, flatShading: true });
    MAT_KIT.set(m, l);
    return l;
}
function cargarKit(ruta) {
    if (!KIT.has(ruta)) {
        KIT.set(ruta, crearCargadorGltf().loadAsync(new URL(ruta + ".glb", URL_KIT).href).then(function (gltf) {
            const root = gltf.scene;
            root.updateMatrixWorld(true);
            const porMat = new Map();
            root.traverse(function (o) {
                if (!o.isMesh || !o.geometry) return;
                o.material = materialKit(o.material);
                const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
                const conColor = !!o.material.vertexColors && !!g.attributes.color;
                Object.keys(g.attributes).forEach(function (n) { if (n !== "position" && n !== "normal" && !(conColor && n === "color")) g.deleteAttribute(n); });
                if (!g.attributes.normal) g.computeVertexNormals();
                g.morphAttributes = {};
                g.applyMatrix4(o.matrixWorld);
                const l = porMat.get(o.material) || []; l.push(g); porMat.set(o.material, l);
            });
            const partes = [];
            porMat.forEach(function (geos, m) { const u = mergeGeometries(geos, false); geos.forEach(function (x) { x.dispose(); }); if (u) partes.push({ geo: u, mat: m }); });
            const caja = new THREE.Box3().setFromObject(root);
            return { partes: partes, alto: Math.max(0.01, caja.max.y - caja.min.y), piso: caja.min.y };
        }).catch(function (e) { console.warn("[EscenaCaminito] no se pudo cargar " + ruta, e); return null; }));
    }
    return KIT.get(ruta);
}
/** Copias quietas de un modelo del kit con instancias. lista: [[x, z, alto, giro, y], …]. */
function instanciarKit(padre, ruta, lista, alMover) {
    return cargarKit(ruta).then(function (m) {
        if (!m || !lista.length || !padre.parent) return [];
        return m.partes.map(function (p) {
            const im = new THREE.InstancedMesh(p.geo, p.mat, lista.length);
            lista.forEach(function (it, i) {
                const k = it[2] / m.alto;
                M4.compose(V1.set(it[0], (it[4] || 0) - m.piso * k, it[1]), Q.setFromAxisAngle(EJE_Y, it[3] || 0), S1.set(k, k, k));
                im.setMatrixAt(i, M4);
            });
            im.userData.compartido = true;
            if (alMover) { im.frustumCulled = false; im.userData.kit = { m: m, lista: lista }; }
            padre.add(im);
            return im;
        });
    });
}

// ------------------------------------------------------------------ sombras simuladas

const GEO_SOMBRA = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
let MAT_SOMBRA = null;
function sombra(padre, r, x, z, y) {
    if (!MAT_SOMBRA) MAT_SOMBRA = new THREE.MeshBasicMaterial({ map: TX.sombra, transparent: true, depthWrite: false, opacity: 0.8 });
    const s = new THREE.Mesh(GEO_SOMBRA, MAT_SOMBRA);
    s.scale.set(r * 2, 1, r * 1.6);
    s.position.set(x || 0, (y || 0) + 0.015, z || 0);
    s.renderOrder = 1;
    padre.add(s);
    return s;
}

// ------------------------------------------------------------------ Zoe y Zeus dentro de la escena

const GESTOS = { saluda: ["Saludar"], senala: ["Senalar"], celebra: ["Celebrar", "Aplaudir", "Saltar"], piensa: ["Pensar"], final: ["Bailar", "Celebrar"], si: ["Decir_si"] };
const PJ = {};
function crearPj(id, archivo) {
    const p = { id: id, grupo: new THREE.Group(), cuerpo: null, mixer: null, acc: {}, actual: null, listo: false, caminando: false, hablando: false, enGesto: false, turnos: {}, yaw: 0, yawObj: 0, salto: 0 };
    p.grupo.position.set(FUERA_X, 0, 0);
    p.grupo.visible = false;
    p.sombra = sombra(p.grupo, 0.5, 0, 0, 0);
    p.cargar = function () {
        return crearCargadorGltf().loadAsync(new URL("../../../../assets/modelos/" + archivo, import.meta.url).href).then(function (gltf) {
            const m = gltf.scene;
            const caja = new THREE.Box3().setFromObject(m);
            const k = ALTO_PJ / Math.max(0.01, caja.max.y - caja.min.y);
            m.scale.setScalar(k);
            m.position.y = -caja.min.y * k;
            m.traverse(function (o) { if (o.isMesh) o.frustumCulled = false; });
            p.cuerpo = new THREE.Group();
            p.cuerpo.add(m);
            p.grupo.add(p.cuerpo);
            p.mixer = new THREE.AnimationMixer(m);
            (gltf.animations || []).forEach(function (c) { p.acc[c.name] = p.mixer.clipAction(c); });
            ["Quieto", "Hablar", "Caminar"].forEach(function (n) { if (p.acc[n]) p.acc[n].setLoop(THREE.LoopRepeat, Infinity); });
            p.mixer.addEventListener("finished", function (ev) { if (ev.action !== p.actual) return; p.enGesto = false; cruzarPj(p, basePj(p), 0.35); });
            p.listo = true;
            cruzarPj(p, basePj(p), 0);
        }).catch(function (e) { console.warn("[EscenaCaminito] no se pudo cargar " + archivo, e); });
    };
    PJ[id] = p;
    return p;
}
function basePj(p) {
    if (p.caminando) return p.acc.Caminar || p.acc.Quieto;
    if (p.hablando) return p.acc.Hablar || p.acc.Quieto;
    return p.acc.Quieto;
}
/** Cambia de clip apagando TODOS los demás (si «Quieto» queda sumado a «Caminar», las piernas no se mueven). */
function cruzarPj(p, a, d) {
    if (!a || !p.mixer) return;
    const dur = d == null ? 0.25 : d;
    Object.keys(p.acc).forEach(function (k) { const b = p.acc[k]; if (b !== a && (b.isRunning() || b.getEffectiveWeight() > 0)) b.fadeOut(dur); });
    if (a === p.actual && a.isRunning()) return;
    a.enabled = true; a.reset(); a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.fadeIn(dur).play();
    p.actual = a;
}
function mirarA(id, x, z) {
    const p = PJ[id];
    if (!p) return;
    p.yawObj = Math.atan2(x - p.grupo.position.x, z - p.grupo.position.z);
}
function mirarFrente(id) { const p = PJ[id]; if (p) p.yawObj = (MUNDOS[E.mundoId] || {}).mira || 0; }
/** Camina de verdad hasta (x, z): clip Caminar con el ritmo ajustado a la velocidad. */
function caminarPj(id, x, z, seg) {
    const p = PJ[id];
    if (!p) return Promise.resolve();
    const x0 = p.grupo.position.x, z0 = p.grupo.position.z, y0 = p.grupo.position.y;
    const dist = Math.hypot(x - x0, z - z0);
    if (dist < 0.05) { p.grupo.position.set(x, 0, z); return Promise.resolve(); }
    const dur = seg || Math.max(0.8, dist / 2.4);
    p.grupo.visible = true;
    p.caminando = true; p.enGesto = false;
    p.yawObj = Math.atan2(x - x0, z - z0);
    if (p.listo) {
        cruzarPj(p, basePj(p), 0.2);
        if (p.acc.Caminar) p.acc.Caminar.setEffectiveTimeScale(Math.max(0.8, Math.min(2.2, (dist / dur) / 1.8)));
    }
    let pasos = 0;
    return animar(dur, function (u) {
        p.grupo.position.set(lerp(x0, x, u), y0 * (1 - u), lerp(z0, z, u));
        const n = Math.floor(u * dur * 3);
        if (n > pasos) { pasos = n; if (Math.abs(p.grupo.position.x) < 9) son("paso"); }
    }).then(function () {
        p.caminando = false;
        if (Math.abs(x) > 12) p.grupo.visible = false; else mirarFrente(id);
        if (p.listo) cruzarPj(p, basePj(p), 0.3);
    });
}
/** Salto en arco hasta (x, y, z): se agacha, vuela y cae con rebote; al caer, polvo mágico y el pasto se mece. */
function saltarPj(id, x, y, z, dur, alto) {
    const p = PJ[id];
    if (!p) return Promise.resolve();
    const g = p.grupo, x0 = g.position.x, y0 = g.position.y, z0 = g.position.z;
    const d = dur || 0.6, h = alto || 0.75;
    g.visible = true;
    p.yawObj = Math.atan2(x - x0, z - z0);
    son("salto");
    return animar(0.14, function (u) { if (p.cuerpo) p.cuerpo.scale.set(1 + u * 0.12, 1 - u * 0.18, 1 + u * 0.12); }).then(function () {
        return animar(d, function (u) {
            g.position.set(lerp(x0, x, u), lerp(y0, y, u) + Math.sin(u * Math.PI) * h, lerp(z0, z, u));
            if (p.cuerpo) { const e = Math.sin(u * Math.PI); p.cuerpo.scale.set(1 - e * 0.06, 1 + e * 0.12, 1 - e * 0.06); p.cuerpo.rotation.x = (u - 0.5) * 0.25; }
        });
    }).then(function () {
        polvo(x, y, z);
        son("cae");
        return animar(0.25, function (u) { if (p.cuerpo) { const e = Math.sin(u * Math.PI) * (1 - u); p.cuerpo.scale.set(1 + e * 0.15, 1 - e * 0.2, 1 + e * 0.15); p.cuerpo.rotation.x = 0; } });
    });
}
function gestoPj(id, nombre) {
    const p = PJ[id];
    if (!p || !p.listo || p.caminando) return;
    const lista = GESTOS[nombre];
    if (!lista) return;
    p.turnos[nombre] = (p.turnos[nombre] || 0) + 1;
    let a = null;
    for (let i = 0; i < lista.length && !a; i++) a = p.acc[lista[(p.turnos[nombre] - 1 + i) % lista.length]];
    if (!a) return;
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    p.enGesto = true;
    p.actual = null;
    cruzarPj(p, a, 0.25);
}
function hablarPj(id, on) {
    const p = PJ[id];
    if (!p) return;
    p.hablando = !!on;
    if (p.listo && !p.enGesto && !p.caminando) cruzarPj(p, basePj(p), 0.25);
}
function actualizarPjs(dt) {
    Object.keys(PJ).forEach(function (k) {
        const p = PJ[k];
        // el mezclador se actualiza aunque esté fuera de pantalla (si no, vuelve a entrar con dos clips mezclados)
        if (p.mixer) p.mixer.update(reducido ? dt * 0.6 : dt);
        let d = p.yawObj - p.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        p.yaw += d * Math.min(1, dt * 7);
        if (p.cuerpo) p.cuerpo.rotation.y = p.yaw;
    });
}
function ponerPj(id, dentro) {
    const p = PJ[id], w = MUNDOS[E.mundoId] || MUNDOS.camino;
    if (!p) return;
    const l = id === "zeus" ? w.zeus : w.zoe;
    if (dentro) p.grupo.position.set(l[0], 0, l[1]); else p.grupo.position.set(l[0] > 0 ? -FUERA_X : FUERA_X, 0, l[1]);
    p.grupo.visible = !!dentro;
    p.yawObj = p.yaw = w.mira || 0;
}
function entrarPj(id, seg) {
    const p = PJ[id], w = MUNDOS[E.mundoId] || MUNDOS.camino;
    if (!p) return Promise.resolve();
    const l = id === "zeus" ? w.zeus : w.zoe;
    if (!p.grupo.visible) { p.grupo.position.set(l[0] > 0 ? -FUERA_X : FUERA_X, 0, l[1]); p.grupo.visible = true; }
    return caminarPj(id, l[0], l[1], seg || 2.6);
}
function salirPj(id, seg) {
    const p = PJ[id];
    if (!p) return Promise.resolve();
    return caminarPj(id, p.grupo.position.x > 0 ? 1 - FUERA_X : FUERA_X - 1, p.grupo.position.z, seg || 2.6);
}
function dentroPj(id) { const p = PJ[id]; return !!p && p.grupo.visible && Math.abs(p.grupo.position.x) < 9; }

// ------------------------------------------------------------------ mundos: piezas comunes

function nuevoMundo(id) {
    const g = new THREE.Group();
    g.name = "mundo-" + id;
    E.raiz.add(g);
    return { id: id, grupo: g, vivos: [], propias: [], mariposas: [] };
}
function cielo(arriba, medio, abajo) {
    const t = texCielo(arriba, medio, abajo);
    E.scene.background = t;
    E.mundo.propias.push(t);
}
function suelo(m, tex, color, radio) {
    const piso = new THREE.Mesh(new THREE.CircleGeometry(radio || 60, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, color: color || 0xffffff }));
    m.grupo.add(piso);
    m.propias.push(tex, piso.geometry, piso.material);
    return piso;
}
function luces(cielo1, suelo1, intensidad, sol, solI) {
    E.luces.hemi.color.set(cielo1); E.luces.hemi.groundColor.set(suelo1); E.luces.hemi.intensity = intensidad;
    E.luces.base = { cielo: new THREE.Color(cielo1), suelo: new THREE.Color(suelo1), i: intensidad };
    E.luces.sol.color.set(sol || 0xfff1d6);
    E.luces.sol.intensity = solI == null ? 1.7 : solI;
}
/** Franja de tierra que une el inicio con la meta (por debajo de las piedras). */
function sendero(m, puntos, ancho, base, borde) {
    const curva = new THREE.CatmullRomCurve3(puntos.map(function (p) { return new THREE.Vector3(p[0], 0.012, p[1]); }));
    const pts = curva.getPoints(60), pos = [], uv = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
        const t = curva.getTangent(i / (pts.length - 1));
        const nx = -t.z, nz = t.x;
        pos.push(pts[i].x + nx * ancho / 2, 0.012, pts[i].z + nz * ancho / 2, pts[i].x - nx * ancho / 2, 0.012, pts[i].z - nz * ancho / 2);
        uv.push(i / 6, 0, i / 6, 1);
        if (i < pts.length - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const tex = texTierra(base || "#f1d9a8", borde || "#e3c38a");
    const malla = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false }));
    malla.renderOrder = 1;
    m.grupo.add(malla);
    m.propias.push(geo, tex, malla.material);
    return malla;
}
function motas(m, n, color, zona, tam) {
    const pos = new Float32Array(n * 3), dat = [];
    for (let i = 0; i < n; i++) {
        const d = { x: azar(zona[0], zona[1]), y: azar(zona[2], zona[3]), z: azar(zona[4], zona[5]), f: Math.random() * 6, v: azar(0.2, 0.5) };
        dat.push(d); pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: tam || 0.16, map: TX.brillo, color: color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    m.grupo.add(pts);
    m.propias.push(geo, pts.material);
    m.vivos.push(function (dt, r, rapido) {
        if (E.entradaOn && !rapido && (Math.floor(r * 30) % 2)) return;     // durante el turno, a medio ritmo
        for (let i = 0; i < n; i++) {
            const d = dat[i];
            pos[i * 3] = d.x + Math.sin(r * d.v * (rapido ? 3 : 1) + d.f) * 0.4;
            pos[i * 3 + 1] = d.y + Math.sin(r * d.v * 1.3 * (rapido ? 3 : 1) + d.f * 2) * 0.3;
        }
        geo.attributes.position.needsUpdate = true;
    });
    return pts;
}
/** Mariposas que revolotean; con un acierto se desvían un momento hacia Zeus. */
function mariposas(m, n, zona) {
    const cols = [0xf783ac, 0xffd43b, 0x74c0fc, 0xb197fc, 0xff922b];
    for (let i = 0; i < n; i++) {
        const b = M.crearMariposa(cols[i % cols.length]);
        b.scale.setScalar(0.85);
        b.userData.vuelo = { cx: azar(zona[0], zona[1]), cy: azar(zona[2], zona[3]), cz: azar(zona[4], zona[5]), rx: azar(1, 2.2), f: Math.random() * 6, v: azar(0.35, 0.6) };
        m.grupo.add(b);
        m.mariposas.push(b);
    }
    m.vivos.push(function (dt, r, rapido) {
        const zeus = PJ.zeus && PJ.zeus.grupo.position;
        m.mariposas.forEach(function (b, i) {
            const d = b.userData.vuelo, ud = b.userData;
            const k = rapido ? 2.5 : 1, t = r * d.v * k + d.f;
            let x = d.cx + Math.cos(t) * d.rx, z = d.cz + Math.sin(t * 1.3) * 0.8, y = d.cy + Math.sin(t * 2.1) * 0.35;
            const atr = m.atraer > 0 && zeus ? Math.min(1, m.atraer) * 0.7 : 0;
            if (atr > 0) { x = lerp(x, zeus.x + Math.cos(t * 2 + i) * 0.8, atr); y = lerp(y, 2.1 + Math.sin(t * 3) * 0.3, atr); z = lerp(z, zeus.z + Math.sin(t * 2 + i) * 0.6, atr); }
            b.lookAt(V1.set(x + (x - b.position.x) * 5, y, z + (z - b.position.z) * 5));
            b.position.set(x, y, z);
            const ala = Math.sin(r * 16 * k + ud.fase) * 0.9;
            ud.der.rotation.z = ala; ud.izq.rotation.z = -ala;
        });
        if (m.atraer > 0) m.atraer -= dt * 0.45;
    });
}
/** Reparte puntos al azar en una franja sin que se toquen. Deja libre la franja del juego. */
function sembrar(n, zona, alto, sep, libres) {
    const out = [];
    for (let k = 0; k < n * 30 && out.length < n; k++) {
        const x = azar(zona[0], zona[1]), z = azar(zona[2], zona[3]);
        if (libres && libres.some(function (l) { return Math.abs(x - l[0]) < l[2] && Math.abs(z - l[1]) < l[3]; })) continue;
        if (out.some(function (o) { return Math.hypot(o[0] - x, o[1] - z) < sep; })) continue;
        out.push([x, z, alto * azar(0.8, 1.2), azar(0, Math.PI * 2)]);
    }
    return out;
}
/** Matas de pasto instanciadas; las cercanas al camino se mecen cuando Zeus cae de un salto. */
let GEO_MATA = null;
function matas(m, n, zona, color, libres, vivas) {
    if (!GEO_MATA) {
        const hojas = [];
        for (let i = 0; i < 4; i++) {
            const h = new THREE.ConeGeometry(0.05, azar(0.3, 0.45), 4);
            h.translate(0, 0.18, 0);
            h.rotateZ((i - 1.5) * 0.28); h.rotateY(i * 1.7);
            h.translate((i - 1.5) * 0.05, 0, 0);
            hojas.push(h);
        }
        GEO_MATA = mergeGeometries(hojas);
        hojas.forEach(function (h) { h.dispose(); });
    }
    const lista = sembrar(n, zona, 1, 0.42, libres);
    const im = new THREE.InstancedMesh(GEO_MATA, M.mat(color || 0x5aa944, { plano: true }), lista.length);
    const k0 = lista.map(function () { return azar(0.55, 0.9); });
    function poner(i, inclina) {
        const it = lista[i], k = k0[i];
        Q.setFromEuler(EU.set(inclina * 0.6, it[3], inclina));
        M4.compose(V1.set(it[0], 0, it[1]), Q, S1.set(k * 1.2, k * 0.8, k * 1.2));
        im.setMatrixAt(i, M4);
    }
    lista.forEach(function (_, i) { poner(i, 0); });
    m.grupo.add(im);
    if (vivas) m.vivos.push(function (dt) {
        const o = E.onda;
        if (!o) return;
        lista.forEach(function (it, i) {
            const dist = Math.hypot(it[0] - o.x, it[1] - o.z);
            const fr = o.t * 4 - dist;
            const inc = fr > 0 && fr < 2.5 ? Math.sin(fr * 2.5) * 0.35 * (1 - fr / 2.5) / (1 + dist * 0.4) : 0;
            poner(i, inc);
        });
        im.instanceMatrix.needsUpdate = true;
    });
    return im;
}
function pajaros(m, t, rutas, zona) {
    const vuelan = [];
    rutas.forEach(function (ruta, i) {
        const it = [azar(-12, 12), zona[2], 0.45, 0, azar(zona[0], zona[1])];
        t.push(instanciarKit(m.grupo, ruta, [it], true).then(function (ms) { vuelan.push({ ms: ms, it: it, f: Math.random() * 6, v: azar(0.9, 1.5) * (i % 2 ? -1 : 1) }); }));
    });
    m.vivos.push(function (dt, r, rapido) {
        vuelan.forEach(function (a) {
            if (!a.ms.length) return;
            const kit = a.ms[0].userData.kit, k = a.it[2] / kit.m.alto;
            a.it[0] += a.v * dt * (rapido ? 2.5 : 1);
            if (a.it[0] > 16) a.v = -Math.abs(a.v); else if (a.it[0] < -16) a.v = Math.abs(a.v);
            const y = a.it[4] + Math.sin(r * 1.6 + a.f) * 0.35;
            M4.compose(V1.set(a.it[0], y, a.it[1]), Q.setFromEuler(EU.set(Math.sin(r * 9 + a.f) * 0.12, a.v > 0 ? Math.PI / 2 : -Math.PI / 2, 0)), S1.set(k, k, k));
            a.ms.forEach(function (im) { im.setMatrixAt(0, M4); im.instanceMatrix.needsUpdate = true; });
        });
    });
}
function animalitos(m, t, lista) {
    const fondo = [];
    lista.forEach(function (a) {
        t.push(instanciarKit(m.grupo, a[0], [[a[1], a[2], a[3], a[4]]], true).then(function (ms) { fondo.push({ ms: ms, it: [a[1], a[2], a[3], a[4]], f: Math.random() * 6 }); }));
    });
    m.vivos.push(function (dt, r, rapido) {
        fondo.forEach(function (a) {
            if (!a.ms.length) return;
            const kit = a.ms[0].userData.kit, k = a.it[2] / kit.m.alto;
            const salto = Math.max(0, Math.sin(r * (rapido ? 6 : 1.4) + a.f)) * (rapido ? 0.4 : 0.06);
            M4.compose(V1.set(a.it[0], salto - kit.m.piso * k, a.it[1]), Q.setFromAxisAngle(EJE_Y, a.it[3] + Math.sin(r * 0.5 + a.f) * 0.3), S1.set(k, k, k));
            a.ms.forEach(function (im) { im.setMatrixAt(0, M4); im.instanceMatrix.needsUpdate = true; });
        });
    });
}
function nubes(m, t, lista) {
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/nube", lista, true).then(function (mallas) { m.nubesKit = { mallas: mallas, lista: lista }; }));
    m.vivos.push(function (dt, r, rapido) {
        if (!m.nubesKit || !m.nubesKit.mallas.length) return;
        const kit = m.nubesKit.mallas[0].userData.kit;
        m.nubesKit.lista.forEach(function (it, i) {
            const x = ((it[0] + r * (rapido ? 1.6 : 0.3) * (1 + i * 0.2) + 30) % 60) - 30;
            const k = it[2] / kit.m.alto;
            M4.compose(V1.set(x, it[4] - kit.m.piso * k, it[1]), Q.identity(), S1.set(k, k, k));
            m.nubesKit.mallas.forEach(function (im) { im.setMatrixAt(i, M4); });
        });
        m.nubesKit.mallas.forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
    });
}
function hongos(m, lista) {
    lista.forEach(function (h) { const o = M.crearHongo(h[2]); o.position.set(h[0], 0, h[1]); o.scale.setScalar(h[3] || 1); m.grupo.add(o); });
}
function piedritas(m, n, zona, libres, color) {
    const lista = sembrar(n, zona, 1, 0.5, libres);
    const im = new THREE.InstancedMesh(M.esfera(0.12, 6, 4), M.mat(color || 0xcfc6b5, { plano: true }), lista.length);
    lista.forEach(function (it, i) { const k = azar(0.6, 1.4); M4.compose(V1.set(it[0], 0.03, it[1]), Q.setFromAxisAngle(EJE_Y, it[3]), S1.set(k * 1.3, k * 0.5, k)); im.setMatrixAt(i, M4); });
    m.grupo.add(im);
}
/** Estrellitas decorativas del jardín (parpadean en los cierres y en el final). */
function estrellitas(m, n, zona) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = azar(zona[0], zona[1]); pos[i * 3 + 1] = azar(zona[2], zona[3]); pos[i * 3 + 2] = azar(zona[4], zona[5]); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mt = new THREE.PointsMaterial({ size: 0.32, map: TX.estrella, color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.25 });
    const pts = new THREE.Points(geo, mt);
    pts.frustumCulled = false;
    m.grupo.add(pts);
    m.propias.push(geo, mt);
    m.vivos.push(function (dt, r, rapido) { mt.opacity = rapido ? 0.55 + Math.sin(r * 9) * 0.4 : 0.22 + Math.sin(r * 1.5) * 0.08; mt.size = rapido ? 0.42 : 0.3; });
}

// ------------------------------------------------------------------ piezas propias del Caminito (no salen en el Toque Mágico)

function texArena(base, claro, oscuro) {
    const c = lienzo(256, 256), g = c.getContext("2d");
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? claro : oscuro; g.globalAlpha = azar(0.2, 0.55); g.fillRect(Math.random() * 256, Math.random() * 256, azar(1, 2.2), azar(1, 2.2)); }
    // ondas que deja el agua y conchitas
    g.globalAlpha = 0.25; g.strokeStyle = oscuro; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { const y = i * 30 + azar(0, 10); g.beginPath(); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y + Math.sin(x / 20 + i) * 4); g.stroke(); }
    g.globalAlpha = 0.9;
    for (let i = 0; i < 14; i++) { g.fillStyle = ["#ffe3ec", "#fff4e6", "#ffd8a8"][i % 3]; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 3, 2.2, azar(0, 3), 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    return texDe(c, 12);
}
function texSol(c1, c2) {
    const c = lienzo(128, 128), g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
    gr.addColorStop(0, c1); gr.addColorStop(0.35, c1); gr.addColorStop(0.5, c2); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return texDe(c);
}
/** Sol o luna grande en el horizonte (sprite que no toma niebla). */
function astro(m, tex, x, y, z, tam) {
    const mt = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const s = new THREE.Sprite(mt);
    s.position.set(x, y, z); s.scale.setScalar(tam);
    m.grupo.add(s);
    m.propias.push(tex, mt);
    return s;
}
/** Agua: un plano que brilla y ondula un poco. */
function agua(m, x, z, ancho, fondo, color, brillo) {
    const malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho, fondo, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: color, emissive: brillo, emissiveIntensity: 0.2, shininess: 120, specular: 0xffffff }));
    malla.position.set(x, 0.025, z);
    m.grupo.add(malla);
    m.propias.push(malla.geometry, malla.material);
    m.vivos.push(function (dt, r) { malla.material.emissiveIntensity = 0.16 + Math.sin(r * 1.8) * 0.06; });
    return malla;
}
/**
 * Farolitos de estrella a los lados del caminito: empiezan apagados y cada acierto enciende dos (m.prender).
 * Al ganar el nivel se encienden todos. Es la marca del juego: el caminito se va llenando de estrellas.
 */
function farolitos(m, lista, alto) {
    const forma = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.11 : 0.26; if (i) forma.lineTo(Math.cos(a) * r, Math.sin(a) * r); else forma.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const geoE = new THREE.ExtrudeGeometry(forma, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    geoE.center();
    const h = alto || 0.7;
    const geoP = new THREE.CylinderGeometry(0.022, 0.03, h, 6).translate(0, h / 2, 0);
    const matP = new THREE.MeshLambertMaterial({ color: 0x8b5a2b });
    m.propias.push(geoE, geoP, matP);
    m.faroles = [];
    lista.forEach(function (p, i) {
        const g = new THREE.Group();
        g.position.set(p[0], 0, p[1]);
        g.add(new THREE.Mesh(geoP, matP));
        const mt = new THREE.MeshPhongMaterial({ color: 0xffe9a8, emissive: 0xffc61a, emissiveIntensity: 0.04, shininess: 60 });
        const e = new THREE.Mesh(geoE, mt);
        e.position.y = h + 0.12;
        g.add(e);
        const gm = new THREE.SpriteMaterial({ map: TX.brillo, color: 0xffd43b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
        const gl = new THREE.Sprite(gm);
        gl.position.y = h + 0.12; gl.scale.setScalar(1.1);
        g.add(gl);
        m.grupo.add(g);
        m.propias.push(mt, gm);
        m.faroles.push({ e: e, mt: mt, gm: gm, on: 0, f: i * 0.7 });
    });
    m.farolesOn = 0;
    m.prender = function (n) {
        const antes = m.farolesOn;
        m.farolesOn = Math.min(m.faroles.length, m.farolesOn + n);
        for (let i = antes; i < m.farolesOn; i++) { const f = m.faroles[i]; setTimeout(function () { son("aparece", i % 4); destellos(V2.copy(f.e.getWorldPosition(V2)), ORO, 10, 1.6, true); }, (i - antes) * 260); }
    };
    m.vivos.push(function (dt, r, rapido) {
        m.faroles.forEach(function (f, i) {
            const obj = i < m.farolesOn ? 1 : 0;
            f.on += (obj - f.on) * Math.min(1, dt * 2.5);
            const lat = 1 + Math.sin(r * 3 + f.f) * 0.12 * f.on;
            f.mt.emissiveIntensity = 0.04 + f.on * 1.1 * lat;
            f.gm.opacity = f.on * 0.75 * lat;
            f.e.rotation.y = rapido ? r * 4 + f.f : Math.sin(r * 0.9 + f.f) * 0.5;
        });
    });
}
/** Peces que saltan del agua en arco (el río y el lago se ven vivos). */
function pecesSaltando(m, t, rutas, z, ancho) {
    const lista = [];
    rutas.forEach(function (ruta, i) {
        const it = [azar(-ancho, ancho), z, 0.42, 0, -1];
        t.push(instanciarKit(m.grupo, ruta, [it], true).then(function (ms) { lista.push({ ms: ms, it: it, t: -azar(0, 3) - i * 1.5, x0: 0, dir: 1 }); }));
    });
    m.vivos.push(function (dt, r, rapido) {
        lista.forEach(function (p) {
            if (!p.ms.length) return;
            p.t += dt * (rapido ? 2 : 1);
            const kit = p.ms[0].userData.kit, k = p.it[2] / kit.m.alto;
            let u = p.t / 1.1;
            if (u > 1) { p.t = -azar(1.5, 4); p.x0 = azar(-ancho, ancho); p.dir = Math.random() < 0.5 ? 1 : -1; u = -1; }
            const vis = u >= 0;
            const x = p.x0 + p.dir * u * 1.4, y = vis ? Math.sin(u * Math.PI) * 0.9 - 0.25 : -3;
            M4.compose(V1.set(x, y, p.it[1]), Q.setFromEuler(EU.set(0, p.dir > 0 ? Math.PI / 2 : -Math.PI / 2, (0.5 - u) * 1.6 * p.dir)), S1.set(k, k, k));
            p.ms.forEach(function (im) { im.setMatrixAt(0, M4); im.instanceMatrix.needsUpdate = true; });
            if (vis && Math.abs(u - 0.97) < dt) polvoAgua(x + p.dir * 1.3, p.it[1]);
        });
    });
}
function polvoAgua(x, z) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; CH.emitir({ p: V1.set(x, 0.1, z), v: [Math.cos(a) * 0.8, azar(0.8, 1.6), Math.sin(a) * 0.5], color: 0xd0ebff, vida: 0.6, grav: 4, freno: 1 }); }
}
/** Constelación del cielo nocturno: cada acierto une otro tramo con una línea dorada; al final dibuja el caminito. */
function constelacion(m, pts) {
    const geoP = new THREE.BufferGeometry(); geoP.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
    const mp = new THREE.PointsMaterial({ size: 1.1, map: TX.estrella, color: 0xfff3bf, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const puntos = new THREE.Points(geoP, mp); puntos.frustumCulled = false;
    const seg = [];
    for (let i = 0; i < pts.length - 1; i++) seg.push.apply(seg, pts[i].concat(pts[i + 1]));
    const geoL = new THREE.BufferGeometry(); geoL.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    const ml = new THREE.LineBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.9, fog: false });
    const lineas = new THREE.LineSegments(geoL, ml); lineas.frustumCulled = false;
    geoL.setDrawRange(0, 0);
    m.grupo.add(puntos, lineas);
    m.propias.push(geoP, mp, geoL, ml);
    m.vivos.push(function (dt, r, rapido) {
        const n = Math.round((m.farolesOn || 0) / Math.max(1, (m.faroles || []).length) * (pts.length - 1));
        geoL.setDrawRange(0, n * 2);
        mp.size = 1.0 + Math.sin(r * (rapido ? 9 : 2)) * 0.2;
        ml.opacity = 0.7 + Math.sin(r * 3) * 0.2;
    });
}
/** Estrellas fugaces de vez en cuando. */
function fugaces(m) {
    let prox = 2;
    m.vivos.push(function (dt) {
        prox -= dt;
        if (prox > 0) return;
        prox = azar(3, 6);
        const x = azar(-14, 8), y = azar(3.5, 6), z = azar(-38, -34);
        for (let i = 0; i < 14; i++) ES.emitir({ p: V1.set(x - i * 0.25, y + i * 0.1, z), v: [5, -1.8, 0], color: i ? 0xfff3bf : 0xffffff, vida: 0.5 + i * 0.03, grav: 0 });
    });
}
/** Cometa de papel que vuela y se mece sobre el lago. */
function cometa(m, x, y, z) {
    const g = new THREE.Group();
    const f = new THREE.Shape(); f.moveTo(0, 0.7); f.lineTo(0.45, 0); f.lineTo(0, -0.8); f.lineTo(-0.45, 0); f.lineTo(0, 0.7);
    const geo = new THREE.ShapeGeometry(f);
    const cols = [0xff6b6b, 0xffd43b, 0x4dabf7, 0x51cf66];
    const mats = cols.map(function (c) { return new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }); });
    const cuerpo = new THREE.Mesh(geo, mats[0]);
    g.add(cuerpo);
    const cruz = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.5), mats[1]); cruz.position.z = 0.01; g.add(cruz);
    const lazos = [];
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), mats[(i % 3) + 1]); l.position.set(0, -0.95 - i * 0.28, 0); g.add(l); lazos.push(l); }
    g.position.set(x, y, z);
    m.grupo.add(g);
    m.propias.push(geo, cruz.geometry, lazos[0].geometry);
    mats.forEach(function (mt) { m.propias.push(mt); });
    m.vivos.push(function (dt, r, rapido) {
        const k = rapido ? 2.5 : 1;
        g.position.set(x + Math.sin(r * 0.5 * k) * 1.2, y + Math.sin(r * 0.8 * k) * 0.5, z);
        g.rotation.z = Math.sin(r * 0.9 * k) * 0.3;
        lazos.forEach(function (l, i) { l.position.x = Math.sin(r * 3 * k - i * 0.7) * 0.18 * (i + 1) * 0.4; });
    });
}

// zonas que la utilería deja libres: la franja del juego y el lugar de Zoe
const LIBRE_JUEGO = [[0.6, -0.2, 6.6, 1.9], [4.8, 2.1, 1.2, 1.1]];
const FAROLES_CAMINO = [[-3.2, 1.25], [-0.6, 1.1], [2.1, 1.15], [4.6, 0.95], [-3.2, -1.15], [-0.6, -1.55], [2.1, -1.5], [4.6, -1.7]];

// ------------------------------------------------------------------ mundo 1: atardecer en el valle (camino)

function construirCamino(m) {
    cielo("#5b3fa8", "#ff9e7a", "#ffe3a3");
    E.scene.fog = new THREE.Fog(0xffc79a, 30, 90);
    luces(0xffd8b0, 0x8a7a3a, 1.35, 0xffb070, 1.6);
    suelo(m, texPasto("#a3b84c", "#cfdc78", "#7c9536", ["#ff922b", "#ffd43b", "#ffffff"]));
    astro(m, texSol("#fff3bf", "rgba(255,146,43,0.55)"), 8, 6.5, -34, 12);
    const w = MUNDOS.camino;
    sendero(m, [[w.zeus[0] - 1, w.zeus[1]], [-1.9, 0.15], [0.75, -0.35], [3.4, 0.15], [w.meta[0], w.meta[1]]], 1.5, "#f6d7a7", "#e4b97c");
    // el mantel doblado y la cesta al otro extremo del camino
    const mantel = M.crearMantel(2.6, 1.8);
    mantel.position.set(w.meta[0] + 0.3, 0, w.meta[1] - 0.5);
    mantel.userData.desplegar(0.45);
    m.grupo.add(mantel);
    m.propias.push.apply(m.propias, mantel.userData.propias);
    m.mantel = mantel;
    const cesta = M.crearCesta();
    cesta.position.set(w.meta[0] + 0.8, 0, w.meta[1] - 1.3);
    cesta.scale.setScalar(0.85);
    m.grupo.add(cesta);
    sombra(m.grupo, 0.6, cesta.position.x, cesta.position.z);
    m.propias.push.apply(m.propias, cesta.userData.propias);
    m.cesta = cesta;
    const t = [];
    t.push(instanciarKit(m.grupo, "01_relieve/cordillera", [[-20, -42, 6, 0.2], [18, -46, 7, 2.2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/palma_coco", [[-10.4, -4.2, 4.6, 0.4], [-14, -9, 5.2, 2], [11.2, -5.2, 5, 1.2], [15, -10, 4.6, 0.3]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/canaguate", [[-6.4, -15, 3.4, 1], [3.6, -17, 3.6, 0.3], [11, -20, 3.8, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/cardon_cactus", [[-8.6, -2.4, 1.7, 0.3], [9.4, -2.8, 1.9, 1.4], [-11, 1.2, 1.5, 2], [-2.6, -8.6, 2.2, 1], [6.6, -9.4, 2.4, 2.4], [-7.4, -11, 2.0, 0.6]]));
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/roca", [[-7.4, 0.8, 0.6, 0.5], [8.6, 1.6, 0.7, 1.6], [-2.6, -3.6, 0.5, 2.2], [1.6, -6.4, 0.8, 1], [-5, -5.6, 0.7, 2.6]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/arbusto", [[0.4, -9.4, 1.2, 0.3], [-4.4, -10, 1.0, 1.2], [8.6, -7.0, 1.1, 2]]));
    animalitos(m, t, [["04_animales/vaca_cebu", -7.6, -3.6, 1.1, 0.6], ["04_animales/burro", 8.2, -4.2, 1.0, -0.8], ["04_animales/conejo", -7.0, 2.4, 0.45, 0.5]]);
    pajaros(m, t, ["05_aves_insectos_peces/guacamaya", "05_aves_insectos_peces/ave_roja"], [5.2, 7.4, -8]);
    nubes(m, t, [[-14, -26, 2.4, 0, 11], [-2, -30, 2.8, 1, 13], [12, -28, 2.2, 2, 12]]);
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/silvestre", sembrar(12, [-8, 8, 2.4, 4.8], 0.45, 0.7, LIBRE_JUEGO)));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/margarita", sembrar(6, [-8, 8, -3.4, -1.9], 0.42, 0.8, LIBRE_JUEGO)));
    matas(m, 44, [-7.5, 8.5, -2.6, 2.6], 0xb8a64a, [[0.6, -0.1, 6.2, 1.25], [4.8, 2.1, 0.9, 0.8]], true);
    matas(m, 26, [-8, 8, 2.6, 5], 0xa89a3e);
    farolitos(m, FAROLES_CAMINO);
    piedritas(m, 16, [-7, 8, -2.8, 2.6], [[0.6, -0.1, 6.4, 1.3]], 0xe8c9a0);
    motas(m, 26, 0xffd8a8, [-8, 8, 0.5, 5, -4, 2]);
    estrellitas(m, 30, [-10, 10, 4.5, 7, -14, -6]);
    return Promise.all(t);
}

// ------------------------------------------------------------------ mundo 2: la orilla del río (huellas en la arena)

function construirHuellas(m) {
    cielo("#8fa8ff", "#ffc9d6", "#fff1d6");
    E.scene.fog = new THREE.Fog(0xffe8e0, 28, 75);
    luces(0xfff0f0, 0xd9c08a, 1.45, 0xffe2c4, 1.6);
    suelo(m, texArena("#f0dcae", "#fff1cf", "#d6b98a"));
    astro(m, texSol("#fff9db", "rgba(255,200,170,0.5)"), -10, 3.6, -34, 8);
    const w = MUNDOS.huellas;
    // el río ancho al fondo, con el puentecito por donde se va el animalito
    agua(m, 0, -4.6, 60, 2.8, 0x5cc8e8, 0x1c9bd6);
    // franja de pasto del otro lado del río
    const otra = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x7cc864 }));
    otra.position.set(0, 0.01, -21);
    m.grupo.add(otra); m.propias.push(otra.geometry, otra.material);
    const puente = M.crearPuente();
    puente.position.set(5.2, 0, -4.6);
    puente.rotation.y = Math.PI / 2;
    puente.scale.setScalar(1.25);
    m.grupo.add(puente);
    // el árbol mágico (un cañaguate florecido) brilla cuando Zeus avanza
    const t = [];
    t.push(instanciarKit(m.grupo, "02_vegetacion/canaguate", [[-1.0, -8.2, 4.2, 0.6]]));
    const orbes = [], mOrbe = new THREE.SpriteMaterial({ map: TX.brillo, color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 });
    m.propias.push(mOrbe);
    for (let i = 0; i < 14; i++) {
        const s = new THREE.Sprite(mOrbe);
        s.position.set(-1.0 + azar(-2, 2), azar(2.4, 4.2), -8.2 + azar(-0.6, 1.4));
        s.scale.setScalar(azar(0.35, 0.6));
        m.grupo.add(s); orbes.push(s);
    }
    m.arbol = { brillo: 0 };
    m.vivos.push(function (dt, r, rapido) {
        const b = m.arbol.brillo;
        mOrbe.opacity = 0.35 + b * 0.6 + (rapido ? Math.sin(r * 8) * 0.2 : Math.sin(r * 1.4) * 0.08);
        orbes.forEach(function (o, i) { o.position.y += Math.sin(r * 1.2 + i) * 0.002; o.scale.setScalar((0.4 + (i % 3) * 0.08) * (1 + b * 0.6)); });
        if (m.arbol.brillo > 0) m.arbol.brillo = Math.max(0, b - dt * 0.4);
    });
    t.push(instanciarKit(m.grupo, "02_vegetacion/palma_coco", [[-8.6, -2.8, 4.6, 0.4], [-11.6, 0.8, 5, 1.8], [9.4, -3.2, 4.8, 2.4], [12.4, 0.6, 5.2, 0.9], [-6, -10, 4.4, 1], [7, -11, 4.6, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/platanera", [[-13, -12, 3, 0.4], [14, -12.5, 3.2, 1.6]]));
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/roca", [[-6.6, -3.3, 0.8, 0.5], [7.8, -3.4, 0.9, 1.6], [-8.6, 2.6, 0.6, 2.2], [2.6, -3.4, 0.55, 1]]));
    animalitos(m, t, [["04_animales/garza", -3.4, -4.4, 1.0, 0.6], ["04_animales/pato", 1.6, -4.8, 0.45, 0.4], ["04_animales/iguana", -7.4, -2.9, 0.16, 0.9]]);
    pecesSaltando(m, t, ["05_aves_insectos_peces/pez_naranja", "05_aves_insectos_peces/pez_azul", "05_aves_insectos_peces/pez_rosado"], -4.6, 9);
    pajaros(m, t, ["05_aves_insectos_peces/ave_amarilla", "05_aves_insectos_peces/ave_azul"], [5, 7, -9]);
    nubes(m, t, [[-12, -26, 2.6, 0, 10], [0, -30, 3, 1, 12.5], [12, -28, 2.8, 2, 11]]);
    farolitos(m, FAROLES_CAMINO);
    piedritas(m, 22, [-7, 8, -3, 2.8], [[0.6, -0.1, 6.4, 1.3]], 0xd9c2a0);
    motas(m, 20, 0xffffff, [-8, 8, 0.5, 4, -5, 2]);
    estrellitas(m, 20, [-8, 8, 2.5, 5, -5, -1]);
    // el animalito de luz de la muestra
    const al = M.crearAnimalitoLuz();
    m.grupo.add(al);
    m.animalito = al;
    m.propias.push(al.userData.mat);
    m.liberar = function () { Object.keys(al.userData.texturas).forEach(function (k) { al.userData.texturas[k].dispose(); }); };
    return Promise.all(t);
}

// ------------------------------------------------------------------ mundo 3: noche estrellada en el cerro

function construirLuces(m) {
    cielo("#0d1240", "#2a2f7a", "#5a4f9e");
    E.scene.fog = new THREE.Fog(0x3a3586, 22, 58);
    luces(0xb4c2ff, 0x3a4f7a, 1.55, 0xd0d8ff, 1.25);
    suelo(m, texPasto("#2d4f6b", "#3e6a88", "#1f3a52", ["#a5d8ff", "#ffe066", "#e5dbff"]), null, 32);
    // cielo con muchas estrellas, luna sonriente, estrellas fugaces y la constelación del caminito
    const nE = 140, pos = new Float32Array(nE * 3);
    for (let i = 0; i < nE; i++) { pos[i * 3] = azar(-34, 34); pos[i * 3 + 1] = azar(1.2, 9); pos[i * 3 + 2] = azar(-40, -34); }
    const gE = new THREE.BufferGeometry(); gE.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mE = new THREE.PointsMaterial({ size: 0.5, map: TX.estrella, color: 0xfff9db, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const cielitos = new THREE.Points(gE, mE); cielitos.frustumCulled = false; m.grupo.add(cielitos);
    m.propias.push(gE, mE);
    astro(m, texLunaCielo(), -11, 4.2, -38, 4.2);
    m.vivos.push(function (dt, r, rapido) { mE.opacity = 0.75 + Math.sin(r * (rapido ? 8 : 1.3)) * 0.2; });
    fugaces(m);
    constelacion(m, [[-6, 2.2, -36], [-3.6, 3.4, -36], [-1.2, 2.8, -36], [1.2, 4.0, -36], [3.6, 3.2, -36], [6, 4.4, -36], [8.4, 3.6, -36], [10.8, 4.8, -36], [13.2, 4.0, -36]]);
    const t = [];
    t.push(instanciarKit(m.grupo, "01_relieve/cordillera", [[-20, -42, 5, 0.2], [20, -44, 6, 2.2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/canaguate", [[-9.6, -5.4, 4.2, 0.4], [10, -6, 4.4, 1.2], [-13, -2, 4.6, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/cardon_cactus", [[-8.0, -1.6, 1.8, 0.3], [8.8, -1.8, 2.0, 1.4], [12.6, 2.6, 1.8, 2], [-4.6, -6.6, 2.2, 1]]));
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/roca", [[-6.8, 0.8, 0.7, 0.5], [7.4, 1.2, 0.8, 1.6], [3.6, -4.4, 1.0, 2.2], [-2.6, -4.8, 0.9, 1]]));
    // farolas del cerro que sostienen las guirnaldas
    const postes = [[-7.6, -3.8], [-2.6, -5.0], [2.8, -5.0], [7.8, -4.0]];
    t.push(instanciarKit(m.grupo, "12_props/farola", postes.map(function (p) { return [p[0], p[1], 3.0, 0]; })));
    animalitos(m, t, [["04_animales/conejo", -7.2, 2.2, 0.5, 0.7], ["04_animales/zorro", 9.4, -0.6, 0.75, -0.9]]);
    matas(m, 40, [-7.5, 8.5, -2.6, 2.8], 0x35597a, [[0.8, -0.2, 6.0, 2.2], [4.8, 2.1, 0.9, 0.8]], true);
    matas(m, 22, [-8, 8, 2.8, 5], 0x35597a);
    hongos(m, [[-4.6, 2.6, 0x74c0fc], [6.4, 2.8, 0xf783ac, 0.9], [-3.2, -2.8, 0xb197fc], [6.4, -2.4, 0x74c0fc, 0.8]]);
    // luciérnagas
    motas(m, 46, 0xfff3a3, [-8, 8, 0.4, 4, -6, 2.5], 0.2);
    const cols = [0xffd43b, 0xff8787, 0x74c0fc, 0x8ce99a, 0xf783ac];
    m.guirnaldas = [];
    for (let i = 0; i < postes.length - 1; i++) {
        const gu = M.crearGuirnalda(new THREE.Vector3(postes[i][0], 2.85, postes[i][1]), new THREE.Vector3(postes[i + 1][0], 2.85, postes[i + 1][1]), 9, cols);
        m.grupo.add(gu);
        m.propias.push.apply(m.propias, gu.userData.propias);
        m.guirnaldas.push(gu);
    }
    m.encendidas = 0;
    m.vivos.push(function (dt, r, rapido) {
        let k = 0;
        m.guirnaldas.forEach(function (gu) {
            gu.userData.focos.forEach(function (f, i) {
                const on = k < m.encendidas;
                k++;
                f.material.color.copy(on ? f.userData.on : COL.set(0x3a3f5c));
                if (on && (rapido || Math.sin(r * 3 + i) > 0.9)) f.material.color.multiplyScalar(1.3);
            });
        });
    });
    // sin farolitos en el suelo: aquí lo que se enciende es la constelación (usa la misma cuenta)
    m.faroles = new Array(8);
    m.farolesOn = 0;
    m.prender = function (n) { m.farolesOn = Math.min(8, m.farolesOn + n); son("campanitas"); };
    return Promise.all(t);
}

// ------------------------------------------------------------------ mundo 4: el picnic junto al lago

function construirPicnic(m, final) {
    if (final) {
        cielo("#3b2f86", "#c86fb0", "#ffcf99");
        E.scene.fog = new THREE.Fog(0xf2a7a0, 28, 75);
        luces(0xffe0d0, 0x6f9a52, 1.5, 0xffb98a, 1.5);
    } else {
        cielo("#29b6d8", "#9fe3f0", "#fff7d6");
        E.scene.fog = new THREE.Fog(0xd8f3f5, 30, 80);
        luces(0xfff7e0, 0x84c46a, 1.4, 0xfff1d6);
    }
    suelo(m, texPasto("#9ad86e", "#c3ef93", "#6fb04c", ["#ffffff", "#ffd8e8", "#fff3bf"]));
    const w = MUNDOS.picnic;
    // el lago detrás del mantel, con su orilla de arena
    const orilla = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf1dcae }));
    orilla.scale.set(11, 1, 3.4); orilla.position.set(0, 0.015, -6.6);
    m.grupo.add(orilla); m.propias.push(orilla.geometry, orilla.material);
    const lago = agua(m, 0, -6.9, 1, 1, final ? 0x7a8fe0 : 0x4fc3e8, final ? 0x5c3fa8 : 0x1c9bd6);
    lago.geometry.dispose(); lago.geometry = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); m.propias.push(lago.geometry);
    lago.scale.set(10, 1, 2.8); lago.position.y = 0.03;
    if (final) { astro(m, texSol("#fff3bf", "rgba(255,170,120,0.5)"), 10, 3, -34, 9); estrellitas(m, 30, [-12, 12, 6, 9, -20, -12]); fugaces(m); }
    const mantel = M.crearMantel(final ? 5.2 : 7.6, final ? 3.2 : 3.4, "#4dabf7");
    mantel.position.set(final ? 0 : 0.8, 0, final ? 0.6 : 0.2);
    if (final) mantel.userData.desplegar(0.12);
    m.grupo.add(mantel);
    m.propias.push.apply(m.propias, mantel.userData.propias);
    m.mantel = mantel;
    const cesta = M.crearCesta();
    if (final) cesta.position.set(2.8, 0, -0.5); else cesta.position.set(w.cesta[0], 0, w.cesta[1]);
    m.grupo.add(cesta);
    sombra(m.grupo, 0.75, cesta.position.x, cesta.position.z);
    m.propias.push.apply(m.propias, cesta.userData.propias);
    m.cesta = cesta;
    if (!final) {
        const plato = M.crearPlato();
        plato.position.set(w.plato[0], 0.02, w.plato[1]);
        m.grupo.add(plato);
        m.plato = plato;
    }
    const t = [];
    t.push(instanciarKit(m.grupo, "01_relieve/cerro_serrania", [[-22, -40, 7, 0.3], [20, -44, 8, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/palma_coco", [[-10.6, -6.8, 5, 0.4], [-8.2, -9.6, 4.6, 2], [10.4, -7.2, 5.2, 1.2], [12.6, -4.4, 4.6, 0.3]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/platanera", [[-8.6, -2.6, 2.6, 0.2], [9.6, -2.4, 2.8, 1.4]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/canaguate", [[-3.8, -11.4, 3.8, 1], [4.6, -12, 4, 0.3]]));
    t.push(instanciarKit(m.grupo, "12_props/banca", [[-7.0, -3.9, 0.85, 0.2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/campanula", sembrar(8, [-8, 8, 2.6, 4.8], 0.5, 0.7, LIBRE_JUEGO)));
    animalitos(m, t, [["04_animales/pato", -2.6, -6.6, 0.5, 0.6], ["04_animales/pato", 3.4, -7.2, 0.45, -0.8], ["04_animales/oveja", -8.4, 0.2, 0.8, 0.9], ["04_animales/garza", 7.4, -6.4, 1.0, -0.5]]);
    pecesSaltando(m, t, ["05_aves_insectos_peces/pez_amarillo", "05_aves_insectos_peces/pez_naranja"], -7.2, 6);
    pajaros(m, t, ["05_aves_insectos_peces/guacamaya", "05_aves_insectos_peces/ave_amarilla"], [5.6, 7.6, -9]);
    nubes(m, t, [[-12, -26, 2.6, 0, 10], [2, -30, 3, 1, 12.5], [14, -28, 2.8, 2, 11]]);
    cometa(m, final ? -5.2 : -2.2, final ? 4.4 : 3.3, final ? -4 : -3.6);
    matas(m, 30, [-8, 8.5, -3, 3], 0x6fb04c, [[0.8, 0.2, 4.4, 2.1], [-4.2, 1.4, 1.0, 1.0], [4.8, 2.1, 0.9, 0.8]], true);
    matas(m, 20, [-8, 8, 3, 5], 0x6fb04c);
    farolitos(m, final ? [[-3.4, 2.6], [-2.2, 2.9], [2.2, 2.9], [3.4, 2.6], [-3.4, -1.4], [3.8, -1.6]] : [[-6.6, 1.0], [-6.2, -1.2], [-1.6, -1.9], [1.4, -2.0], [4.6, -1.9], [6.6, 0.6], [6.9, 2.9], [-1.0, 2.2]]);
    if (final) m.farolesOn = 0;
    motas(m, 22, 0xfff3bf, [-8, 8, 0.5, 4.5, -4, 2]);
    mariposas(m, 3, [-6, 7, 1.8, 3.0, -2.5, 1]);
    m.vivos.push(function (dt, r) {
        const mt = mantel.userData.mat;
        mt.emissiveIntensity = Math.max(0, (m.brilloMantel || 0)) * 0.35;
        if (m.brilloMantel > 0) m.brilloMantel -= dt * 0.6;
        cesta.userData.brillo.emissiveIntensity = (m.brilloCesta || 0) * (0.6 + Math.sin(r * 6) * 0.3);
    });
    return Promise.all(t);
}

function construirFinal(m) {
    return construirPicnic(m, true);
}

const CONSTRUIR = { camino: construirCamino, huellas: construirHuellas, luces: construirLuces, picnic: construirPicnic, final: construirFinal };

function liberarMundo(m) {
    if (!m) return;
    E.raiz.remove(m.grupo);
    m.grupo.traverse(function (o) { if (o.isInstancedMesh && o.userData.compartido) o.dispose(); });
    m.propias.forEach(function (x) { if (x && x.dispose) x.dispose(); });
    if (m.liberar) m.liberar();
}

// ------------------------------------------------------------------ piezas del ítem (lo que el niño mira y toca)

let MAT_HALO = null;
function crearPieza(item, id, lugar, i) {
    const rt = reto(item.nivel);
    const l = (rt.lugares || [])[lugar] || [0, 0, 0];
    const g = new THREE.Group();
    g.position.set(l[0], 0, l[1]);
    E.mundo.grupo.add(g);
    const pz = { id: id, lugar: lugar, orden: i, grupo: g, obj: null, ud: null, piedra: null, base: new THREE.Vector3(l[0], 0, l[1]), alto: 0, b: 0, bObj: 0, media: 0, salto: 0, wob: 0, abrirU: -1, fase: Math.random() * 6, propias: [], fijo: false };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.aro, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    halo.renderOrder = 20;
    pz.halo = halo;
    pz.propias.push(halo.material);
    if (item.nivel === "camino") {
        pz.piedra = M.crearPiedra(0xc9c0b1);
        g.add(pz.piedra);
        sombra(g, 1.05, 0, 0.05);
        const f = M.crearObjeto(id, 1.15);
        f.position.y = 0.3;
        f.rotation.x = -0.12;
        g.add(f);
        pz.obj = f; pz.alto = 0.3;
        halo.position.set(0, 0.85, 0.2); halo.scale.setScalar(2.2);
    } else if (item.nivel === "huellas") {
        pz.piedra = M.crearPiedra(0xbfb3a0);
        g.add(pz.piedra);
        sombra(g, 1.05, 0, 0.05);
        const f = M.crearHuella(id);
        f.position.y = 0.2;
        g.add(f);
        pz.obj = f; pz.alto = 0.3;
        halo.position.set(0, 0.7, 0.3); halo.scale.setScalar(2.3);
    } else if (item.nivel === "luces") {
        // montículo de musgo con flores diminutas (la base de cada objeto que guarda luz)
        const h = l[2] || 0;
        const mont = new THREE.Mesh(M.esfera(0.62, 14, 8), M.mat(0x4a6fa5, { plano: true }));
        mont.scale.set(1, (0.25 + h) / 0.62, 0.85);
        g.add(mont);
        sombra(g, 0.75, 0, 0);
        const f = M.crearObjeto(id, 1.6);
        f.position.y = 0.2 + h * 0.95;
        g.add(f);
        pz.obj = f; pz.alto = 0.2 + h * 0.95;
        halo.position.set(0, f.position.y + 0.55, 0.15); halo.scale.setScalar(2.4);
    } else {
        const f = M.crearObjeto(id, 1.05);
        f.position.y = 0.03;
        g.add(f);
        sombra(g, 0.5, 0, 0);
        pz.obj = f; pz.alto = 0.03;
        halo.position.set(0, 0.5, 0.15); halo.scale.setScalar(1.9);
    }
    g.add(halo);
    pz.ud = pz.obj.userData;
    pz.propias.push.apply(pz.propias, pz.ud.propias || []);
    g.scale.setScalar(0.001);
    void MAT_HALO;
    return pz;
}
/** Centro de la pieza en el mundo (para tocarla y para la mano de la demo). */
function centroPieza(pz, v) {
    pz.obj.updateWorldMatrix(true, false);
    return (v || new THREE.Vector3()).copy(pz.ud.centro).applyMatrix4(pz.obj.matrixWorld);
}
const TOPE_PIEDRA = 0.305 + 0.75 * 0.08;
/** Donde se para Zeus para «pisar» la pieza. */
function pisadaDe(pz) {
    // sobre la cara de la piedra ya encendida (sube hasta 0,06 al quedar fija) y delante del dibujo, no dentro
    if (E.mundoId === "camino" || E.mundoId === "huellas") return { x: pz.base.x, y: TOPE_PIEDRA, z: pz.base.z + 0.48 };
    if (E.mundoId === "luces") return { x: pz.base.x - 0.75, y: 0, z: pz.base.z + 0.7 };
    return { x: pz.base.x, y: 0, z: pz.base.z + 0.75 };
}
function pieza(id) { return E.piezas.find(function (p) { return p.id === id; }) || null; }

function actualizarPiezas(dt) {
    const r = E.reloj;
    E.piezas.forEach(function (pz) {
        const obj = pz.bObj + (pz.fijo ? 0.75 : 0) + pz.media * 0.5;
        pz.b += (Math.min(1.4, obj) - pz.b) * Math.min(1, dt * 8);
        pz.wob = Math.max(0, pz.wob - dt * 1.4);
        pz.salto = Math.max(0, pz.salto - dt * 1.8);
        const brinco = Math.abs(Math.sin(pz.salto * Math.PI * 2)) * pz.salto * 0.4;
        const elas = Math.sin(r * 24) * pz.wob * 0.25;
        const b = pz.b;
        pz.halo.material.opacity = Math.min(1, b * 0.9 + (E.mundoId === "luces" ? 0.22 : 0));
        const hs = (E.mundoId === "picnic" ? 1.9 : 2.3) * (1 + Math.sin(r * 5 + pz.fase) * 0.06 * b);
        pz.halo.scale.setScalar(hs * (0.85 + b * 0.2));
        if (pz.ud.luz) pz.ud.luz.emissiveIntensity = (pz.ud.luz.userData.base || 0) + b * (E.mundoId === "luces" ? 1.3 : 0.7);
        const k = 1 + b * 0.13;
        pz.obj.scale.set(k * (1 + elas), k * (1 - elas * 0.6), k);
        pz.obj.position.y = pz.alto + brinco + (E.mundoId === "luces" ? Math.sin(r * 1.3 + pz.fase) * 0.04 : 0);
        if (pz.piedra) pz.piedra.position.y = Math.min(b, 0.75) * 0.08;
        if (E.mundoId === "luces" && pz.ud.bicho) pz.ud.bicho.position.x = Math.sin(r * 2 + pz.fase) * 0.06;
        if (pz.abrirU >= 0) { pz.abrirU += dt / 1.1; pz.ud.abrir(Math.min(1, pz.abrirU)); if (pz.abrirU >= 1) pz.abrirU = -1; }
        if (E.mundoId === "picnic" && !pz.llevado) pz.obj.rotation.y = Math.sin(r * 0.8 + pz.fase) * 0.25;
    });
}
function encender(pz, on) { if (pz) pz.bObj = on ? 1 : 0; }
function abrirPieza(pz) { if (pz) pz.abrirU = 0; }

// ------------------------------------------------------------------ cámara y encuadre

const CAL = [
    { pr: function () { return Math.min(window.devicePixelRatio || 1, 1.5); } },
    { pr: function () { return Math.min(window.devicePixelRatio || 1, 1.25); } },
    { pr: function () { return Math.min(window.devicePixelRatio || 1, 1); } }
];
function esTableta() {
    const tactil = (navigator.maxTouchPoints || 0) > 0 || ("ontouchstart" in window);
    const grueso = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return grueso || (tactil && Math.min(screen.width, screen.height) <= 1100);
}
const REND = { t: 0, n: 0, fps: 60, calentar: 4, bajos: 0 };
function medirRendimiento(dt) {
    if (document.hidden || dt <= 0) return;
    if (REND.calentar > 0) { REND.calentar -= dt; return; }
    REND.t += dt; REND.n++;
    if (REND.t < 2) return;
    REND.fps = REND.n / REND.t; REND.t = 0; REND.n = 0;
    REND.bajos = REND.fps < 40 ? REND.bajos + 1 : 0;
    if (REND.bajos >= 2 && E.nivelCal < CAL.length - 1) { REND.bajos = 0; E.nivelCal++; E.menosEfectos = E.nivelCal >= 2; reacomodar(); }
}
function encuadrar() {
    const w = E.host.clientWidth || 1280, h = E.host.clientHeight || 720, asp = w / h;
    const mw = MUNDOS[E.mundoId] || MUNDOS.camino;
    const tope = mw.tope, eleva = mw.eleva;
    const alto = tope - SUELO_VISTA;
    const tv = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dw = ANCHO_VISTA / (tv * asp), dh = (alto / 2) / tv;
    const d = Math.max(dw, dh) * 1.02;
    const cy = (tope + SUELO_VISTA) / 2 * (1 - eleva * 0.6);
    E.encuadre.mira.set(0.2, cy, 0.2);
    E.encuadre.pos.set(0.2, cy + Math.sin(eleva) * d, 0.2 + Math.cos(eleva) * d);
}
function reacomodar() {
    if (!E.renderer) return;
    const w = Math.max(64, E.host.clientWidth), h = Math.max(64, E.host.clientHeight);
    E.renderer.setPixelRatio(CAL[E.nivelCal].pr());
    E.renderer.setSize(w, h, false);
    E.camera.aspect = w / h;
    E.camera.updateProjectionMatrix();
    encuadrar();
}
function actualizarCamara(dt) {
    E.camIntro = Math.max(0, E.camIntro - dt / 1.8);
    E.camDx += (E.camDxObj - E.camDx) * Math.min(1, dt * 1.5);
    const u = suave(E.camIntro);
    E.camera.position.copy(E.encuadre.pos);
    E.camera.position.y += u * 3;
    E.camera.position.z += u * 5;
    E.camera.position.x += u * -2 + E.camDx;
    if (!reducido) { E.camera.position.x += Math.sin(E.reloj * 0.21) * 0.05; E.camera.position.y += Math.sin(E.reloj * 0.29) * 0.03; }
    V3.copy(E.encuadre.mira); V3.x += E.camDx;
    E.camera.lookAt(V3);
}
/** Punto del mundo → píxeles de la ventana (clientX/clientY). */
function aPantalla(v) {
    const r = E.renderer.domElement.getBoundingClientRect();
    V3.copy(v).project(E.camera);
    return { x: r.left + (V3.x + 1) / 2 * r.width, y: r.top + (1 - V3.y) / 2 * r.height, frente: V3.z < 1 };
}
const VP = new THREE.Vector3();
function pxPorUnidad(v) {
    const a = aPantalla(v), b = aPantalla(VP.copy(v).setX(v.x + 1));
    return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
}

// ------------------------------------------------------------------ toques (Pointer Events + demo con punteros simulados)

/** Pieza bajo el dedo: la más cercana a su centro en pantalla, con un radio generoso (niños de 3-4 años). */
function elegirPieza(x, y) {
    let mejor = null, md = Infinity;
    E.piezas.forEach(function (pz) {
        if (pz.grupo.scale.x < 0.5 || pz.llevado) return;
        const c = centroPieza(pz, V1);
        const p = aPantalla(c);
        const rad = Math.max(80, (pz.ud.radio || 0.5) * pxPorUnidad(c) * (E.mundoId === "picnic" ? 1.5 : 1.9));
        const d = Math.hypot(p.x - x, p.y - y) / rad;
        if (d < 1 && d < md) { md = d; mejor = pz; }
    });
    return mejor;
}
function puedeTocar(demo) { return demo ? E.demoActivo : (E.entradaOn && !E.ocupado && !E.demoActivo && !E.enMuestra); }
const RAYO = new THREE.Raycaster(), PLANO_SUELO = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function chispaToque(x, y) {
    const r = E.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    RAYO.setFromCamera(ndc, E.camera);
    const p = RAYO.ray.intersectPlane(PLANO_SUELO, V2);
    if (p) destellos(p.setY(0.3), 0xffffff, 6, 1.4);
}
function abajo(x, y, demo) {
    if (!puedeTocar(demo) || E.ocupado) return;
    E.idle = 0;
    const pz = elegirPieza(x, y);
    if (!pz) { if (!demo) chispaToque(x, y); return; }
    if (E.gesto === "doble") {
        const t = performance.now(), lim = Number(E.cfg.juego && E.cfg.juego.dobleToqueMs) || 700;
        if (E.pend && E.pend.pz === pz && t - E.pend.t < lim) {
            E.pend = null; E.unToque = null; pz.media = 0;
            son("pum", 1);
            tocarPieza(pz, demo);
        } else {
            if (E.pend && E.pend.pz !== pz) E.pend.pz.media = 0;
            E.pend = { pz: pz, t: t, demo: demo };
            if (!demo && !E.unToque) E.unToque = { t: t };
            pz.media = 1; pz.salto = 0.25;
            son("pum", 0);
            destellos(centroPieza(pz, V1), ORO, 5, 1);
        }
        return;
    }
    son("toque");
    tocarPieza(pz, demo);
}
function enlazarEntrada(c) {
    c.style.touchAction = "none";
    c.addEventListener("pointerdown", function (ev) {
        if (ev.isPrimary === false || (ev.button != null && ev.button > 0)) return;
        ev.preventDefault();
        abajo(ev.clientX, ev.clientY, false);
    }, { passive: false });
}

// ---------- decisión

function tocarPieza(pz, demo) {
    const res = R().validar(E.item, E.paso, pz.id);
    if (res === "error") {
        errorPieza(pz);
        emitir(demo ? "demoError" : "incorrecto", { paso: E.paso, id: pz.id });
        return;
    }
    E.ocupado = true;
    const k = E.paso;
    if (res === "acierto") {
        pasoBien(pz, 0).then(function () { E.paso = 1; E.ocupado = false; });
        emitir(demo ? "demoPaso" : "paso1", { id: pz.id });
    } else {
        const anim = pasoBien(pz, k).then(function () { return llegarMeta(pz); });
        E.animAcierto = anim;
        emitir(demo ? "demoAcierto" : "correcto", { id: pz.id, anim: anim });
    }
}
function errorPieza(pz) {
    pz.wob = 1;
    son("bup");
    tinte(0xffc078);
    const z = PJ.zeus;
    if (z && z.listo) gestoPj("zeus", "piensa");
}
/** Paso acertado: la pieza se enciende y queda encendida, se abre, chispas y Zeus salta (o la lleva, en el picnic). */
async function pasoBien(pz, k) {
    pz.fijo = true;
    abrirPieza(pz);
    son("confirma", k);
    destellos(centroPieza(pz, V1), ORO, 14, 2.2, true);
    const p = pisadaDe(pz);
    if (E.mundoId === "picnic") {
        const w = MUNDOS.picnic;
        await saltarPj("zeus", p.x, 0, p.z, 0.6, 0.7);
        // Zeus levanta el objeto y lo lleva a su plato
        pz.llevado = true;
        pz.halo.visible = false;
        const zg = PJ.zeus.grupo;
        const desde = centroPieza(pz, new THREE.Vector3());
        E.mundo.grupo.attach(pz.grupo);
        const o0 = pz.grupo.position.clone();
        await animar(0.35, function (u) { pz.grupo.position.set(lerp(o0.x, zg.position.x, u), lerp(o0.y, ALTO_PJ + 0.15, suave(u)), lerp(o0.z, zg.position.z, u)); });
        pz.siguiendo = true;
        const plato = E.mundo.plato.position;
        await saltarPj("zeus", w.zeus[0], 0, w.zeus[1], 0.7, 0.6);
        pz.siguiendo = false;
        const dx = (E.plato.length % 3 - 1) * 0.28, o1 = pz.grupo.position.clone();
        await animar(0.4, function (u) { pz.grupo.position.set(lerp(o1.x, plato.x + dx, u), lerp(o1.y, 0.08, u) + Math.sin(u * Math.PI) * 0.4, lerp(o1.z, plato.z, u)); pz.grupo.scale.setScalar(lerp(1, 0.7, u)); });
        E.plato.push(pz);
        E.mundo.brilloMantel = 2;
        polvo(plato.x, 0.1, plato.z);
        confeti(V1.set(plato.x, 0.6, plato.z), 24, 0.6, 0.6);
        void desde;
        mirarFrente("zeus");
        return;
    }
    mirarA("zeus", p.x, p.z);
    await saltarPj("zeus", p.x, p.y, p.z, E.mundoId === "luces" ? 0.7 : 0.6, 0.75);
    if (E.mundoId === "huellas" && E.mundo.arbol) E.mundo.arbol.brillo = Math.min(1.5, E.mundo.arbol.brillo + 0.6);
}
/** Tras el paso 2: Zeus llega a la meta del ítem y el mundo celebra. */
async function llegarMeta(pz) {
    const m = E.mundo, w = MUNDOS[E.mundoId];
    tinte(0x8ce99a);
    m.atraer = 1.6;
    if (m.prender) m.prender(2);
    son("acierto");
    if (E.mundoId === "luces") {
        // sendero de partículas doradas entre las dos luces
        const a = centroPieza(pieza(E.item.secuencia[0]), new THREE.Vector3()), b = centroPieza(pz, new THREE.Vector3());
        for (let i = 0; i < 26; i++) { const u = i / 25; ES.emitir({ p: V1.copy(a).lerp(b, u).setY(lerp(a.y, b.y, u) + Math.sin(u * Math.PI) * 0.6), v: [0, 0.2, 0], color: ORO, vida: 1.6, grav: 0 }); }
        m.encendidas = Math.min(27, (m.encendidas || 0) + 7);
    }
    if (E.mundoId === "picnic") {
        gestoPj("zeus", "celebra");
        m.brilloCesta = 1;
        await sleep(900);
        m.brilloCesta = 0;
        return;
    }
    if (w.meta) {
        if (E.mundoId === "huellas") { E.camDxObj = 0.8; if (m.arbol) m.arbol.brillo = 1.5; }
        await saltarPj("zeus", lerp(PJ.zeus.grupo.position.x, w.meta[0], 0.55), 0, lerp(PJ.zeus.grupo.position.z, w.meta[1], 0.55), 0.55, 0.6);
        await saltarPj("zeus", w.meta[0], 0, w.meta[1], 0.55, 0.6);
        mirarFrente("zeus");
        gestoPj("zeus", "celebra");
        destellos(V1.set(w.meta[0], 1.4, w.meta[1]), null, 16, 2.4, true);
        if (m.cesta) m.cesta.userData.brillo.emissiveIntensity = 0.8;
        await sleep(1100);
    }
}
function tinte(hex) { E.tinte = { color: new THREE.Color(hex), t: 2.4 }; }
function actualizarLuz(dt) {
    const L = E.luces;
    if (!L.base) return;
    let k = 0;
    if (E.tinte) { E.tinte.t -= dt; k = Math.min(1, E.tinte.t / 0.6) * 0.45; if (E.tinte.t <= 0) E.tinte = null; }
    L.hemi.color.copy(L.base.cielo);
    if (k > 0) L.hemi.color.lerp(E.tinte.color, k);
    L.hemi.intensity = L.base.i + (E.fiesta > 0 ? Math.sin(E.reloj * 10) * 0.15 : 0);
}

// ------------------------------------------------------------------ fases del ítem

function limpiarPiezas() {
    E.piezas.forEach(function (pz) {
        if (pz.grupo.parent) pz.grupo.parent.remove(pz.grupo);
        pz.propias.forEach(function (m) { if (m && m.dispose) m.dispose(); });
    });
    E.piezas = [];
    E.plato = [];
    E.pend = null; E.unToque = null;
}

/** Coloca las piezas del ítem. En el picnic quedan escondidas hasta que termina la muestra. */
async function presentar(item) {
    limpiarPiezas();
    E.item = item;
    E.ocupado = false;
    E.paso = 0;
    E.gesto = (reto(item.nivel).gesto) || "tocar";
    E.piezas = item.opciones.map(function (id, i) { return crearPieza(item, id, item.lugares[i], i); });
    if (item.nivel === "picnic") return;
    await mostrarPiezas();
}
async function mostrarPiezas() {
    const lista = E.piezas.slice().sort(function (a, b) { return a.base.x - b.base.x; });
    for (let i = 0; i < lista.length; i++) {
        const pz = lista[i];
        son("aparece", i);
        destellos(V1.copy(pz.base).setY(0.8), null, 8, 1.8, true);
        if (E.mundoId === "camino" || E.mundoId === "huellas") animar(0.7, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, elastico(u))); pz.obj.rotation.y = (1 - u) * Math.PI * 2; });
        else animar(0.7, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, elastico(u))); });
        await sleep(220);
    }
    await sleep(500);
}

/** La muestra: paso 1 y paso 2 se iluminan uno tras otro (Zeus mira cada uno); luego todo se apaga. */
async function muestra(item) {
    E.enMuestra = true;
    E.pend = null; E.unToque = null;
    const ti = tiempos(), brillo = Number(ti.brilloMs) || 1300, entre = Number(ti.entreMs) || 600, observar = Number(ti.observarMs) || 900;
    const vivo = function () { return !E.demoCancelado || !E.demoActivo; };
    try {
        if (item.nivel === "huellas") await muestraHuellas(item, brillo, entre, vivo);
        else if (item.nivel === "picnic") await muestraPicnic(item, brillo, entre, vivo);
        else {
            for (let k = 0; k < 2 && vivo(); k++) {
                const pz = pieza(item.secuencia[k]);
                if (!pz) continue;
                mirarA("zeus", pz.base.x, pz.base.z);
                encender(pz, true);
                abrirPieza(pz);
                son("ding", k);
                destellos(centroPieza(pz, V1), ORO, item.nivel === "luces" ? 18 : 12, 2, true);
                await sleep(brillo);
                encender(pz, false);
                await sleep(k === 0 ? entre : 0);
            }
        }
        mirarFrente("zeus");
        await sleep(observar);
    } finally {
        E.enMuestra = false;
    }
}
/** Nivel 2: un animalito de luz salta a las dos lajas y deja su huella brillando. */
async function muestraHuellas(item, brillo, entre, vivo) {
    const al = E.mundo.animalito;
    if (!al) return;
    let x0 = -7.5, z0 = 1.2;
    al.position.set(x0, 0, z0);
    al.visible = true;
    for (let k = 0; k < 2 && vivo(); k++) {
        const id = item.secuencia[k], pz = pieza(id);
        if (!pz) continue;
        al.userData.poner(id);
        mirarA("zeus", pz.base.x, pz.base.z);
        const x1 = pz.base.x, z1 = pz.base.z + 0.2;
        son("saltito");
        await animar(0.6, function (u) { al.position.set(lerp(x0, x1, u), 0.4 + Math.sin(u * Math.PI) * 1.1, lerp(z0, z1, u)); al.userData.cara.material.rotation = Math.sin(u * Math.PI) * 0.3; });
        encender(pz, true);
        abrirPieza(pz);
        son("ding", k);
        son("pum", k);
        polvo(x1, 0.35, z1);
        destellos(centroPieza(pz, V1), ORO, 12, 2, true);
        await sleep(Math.max(300, brillo - 600));
        encender(pz, false);
        x0 = x1; z0 = z1;
        if (k === 0) await sleep(entre);
    }
    // el animalito se va por el puente
    await animar(0.9, function (u) { al.position.set(lerp(x0, 7.5, u), 0.4 + Math.sin(u * Math.PI) * 1.4, lerp(z0, -3.6, u)); al.scale.setScalar(1 - u * 0.5); });
    al.visible = false;
    al.scale.setScalar(1);
}
/** Nivel 4: dos objetos salen de la cesta uno tras otro; después todo aparece mezclado en el mantel. */
async function muestraPicnic(item, brillo, entre, vivo) {
    const m = E.mundo, cesta = m.cesta;
    const boca = V2.copy(cesta.userData.boca).applyMatrix4(cesta.matrixWorld).clone();
    await animar(0.4, function (u) { cesta.userData.abrir(u); });
    for (let k = 0; k < 2 && vivo(); k++) {
        const id = item.secuencia[k];
        const o = M.crearObjeto(id, 1.7);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.aro, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
        halo.position.y = 0.6; halo.scale.setScalar(2.8);
        o.add(halo);
        o.position.copy(boca);
        o.scale.setScalar(0.2);
        m.grupo.add(o);
        mirarA("zeus", boca.x, boca.z);
        if (dentroPj("zoe")) gestoPj("zoe", "senala");
        son("whoosh");
        await animar(0.6, function (u) { o.position.y = boca.y + suave(u) * 1.2; o.position.x = boca.x - suave(u) * 1.8; o.position.z = boca.z + suave(u) * 1.6; o.scale.setScalar(0.2 + suave(u) * 0.8); });
        halo.material.opacity = 0.95;
        if (o.userData.luz) o.userData.luz.emissiveIntensity = 0.7;
        if (o.userData.abrir) animar(1.0, o.userData.abrir);
        son("ding", k);
        destellos(V1.copy(o.position).setY(o.position.y + 0.5), ORO, 14, 2, true);
        await sleep(brillo);
        halo.material.opacity = 0;
        const p0 = o.position.clone();
        await animar(0.5, function (u) { o.position.lerpVectors(p0, boca, suave(u)); o.scale.setScalar(1 - suave(u) * 0.85); });
        m.grupo.remove(o);
        (o.userData.propias || []).forEach(function (x) { if (x.dispose) x.dispose(); });
        halo.material.dispose();
        if (k === 0) await sleep(entre);
    }
    await animar(0.4, function (u) { cesta.userData.abrir(1 - u); });
    // todo sale mezclado al mantel
    son("sacude");
    await animar(0.5, function (u) { cesta.rotation.z = Math.sin(u * Math.PI * 6) * 0.12 * (1 - u); });
    const lista = E.piezas.slice();
    for (let i = 0; i < lista.length; i++) {
        const pz = lista[i], b0 = boca.clone(), b1 = pz.base.clone();
        son("aparece", i);
        animar(0.55, function (u) {
            pz.grupo.position.set(lerp(b0.x, b1.x, u), lerp(b0.y, 0, u) + Math.sin(u * Math.PI) * 1.2, lerp(b0.z, b1.z, u));
            pz.grupo.scale.setScalar(Math.max(0.001, 0.3 + u * 0.7));
        });
        await sleep(180);
    }
    await sleep(500);
}

/** Los objetos se van y Zeus vuelve al inicio (al pasar al ítem siguiente). */
async function retirar() {
    const lista = E.piezas.slice();
    lista.forEach(function (pz, i) { setTimeout(function () { animar(0.35, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, (pz.llevado ? 0.7 : 1) * (1 - suave(u)))); }); }, i * 70); });
    E.camDxObj = 0;
    const w = MUNDOS[E.mundoId];
    const vuelve = PJ.zeus && w && w.zeus ? caminarPj("zeus", w.zeus[0], w.zeus[1]) : Promise.resolve();
    await Promise.all([sleep(480 + lista.length * 70), vuelve]);
    limpiarPiezas();
    E.item = null;
    E.paso = 0;
}
/** Después de dos errores (o del botón «ver otra vez»): todo se apaga y Zeus vuelve saltando al inicio. */
async function volverInicio() {
    E.paso = 0;
    E.pend = null; E.unToque = null;
    E.piezas.forEach(function (pz) { pz.fijo = false; pz.bObj = 0; pz.media = 0; });
    if (E.mundoId === "picnic") {
        // lo que Zeus ya llevó al plato vuelve a la cesta: la muestra saca otra vez todo al mantel
        E.plato = [];
        E.piezas.forEach(function (pz) {
            pz.llevado = false; pz.siguiendo = false; pz.halo.visible = true;
            const s0 = pz.grupo.scale.x;
            animar(0.3, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, s0 * (1 - u))); });
        });
    }
    const w = MUNDOS[E.mundoId], z = PJ.zeus;
    if (!z || !w || !w.zeus) return;
    const g = z.grupo.position;
    if (Math.hypot(g.x - w.zeus[0], g.z - w.zeus[1]) > 0.3) await saltarPj("zeus", w.zeus[0], 0, w.zeus[1], 0.8, 0.9);
    mirarFrente("zeus");
}
/** Ayuda por inactividad: todas las piezas laten a la vez (no señala ninguna). */
function ayuda() {
    E.piezas.forEach(function (pz) { if (pz.llevado) return; pz.salto = 0.45; destellos(centroPieza(pz, V1), 0xfff3bf, 6, 1.2, true); });
    son("nombra");
}
function celebrarNivel() {
    E.fiesta = 3;
    son("insignia");
    confeti(V1.set(0, 3.2, 0), 110, 3, 1.1);
    E.mundo.atraer = 2;
    if (E.mundoId === "luces") E.mundo.encendidas = 27;
    if (E.mundo.prender) E.mundo.prender(99);
    E.piezas.forEach(function (pz, i) { setTimeout(function () { pz.salto = 1; destellos(centroPieza(pz, V2), null, 12, 2.4, true); }, i * 150); });
    gestoPj("zeus", "celebra");
    return sleep(2600);
}

// ------------------------------------------------------------------ demo (punteros simulados + mano del tutorial)

async function demo(item, mano) {
    E.demoActivo = true;
    E.demoCancelado = false;
    E.animAcierto = null;
    ultimaMano = null;
    const vivo = function () { return !E.demoCancelado; };
    try {
        await presentar(item);
        if (!vivo()) return;
        await muestra(item);
        if (!vivo()) return;
        await sleep(500);
        // primero se equivoca una vez (toca la que no se encendió)
        const malo = item.opciones.find(function (x) { return item.secuencia.indexOf(x) < 0; });
        await gestoDemo(malo, mano, vivo);
        if (!vivo()) return;
        await sleep(1500);
        // después hace los dos pasos en orden
        await gestoDemo(item.secuencia[0], mano, vivo);
        while ((E.ocupado || E.paso === 0) && vivo()) await sleep(100);
        if (!vivo()) return;
        await sleep(500);
        await gestoDemo(item.secuencia[1], mano, vivo);
        if (!vivo()) return;
        await sleep(300);
        await Promise.race([E.animAcierto || Promise.resolve(), sleep(6000)]);
        await sleep(500);
    } finally {
        mano(null);
        E.pend = null;
        await retirar();
        E.ocupado = false;
        E.demoActivo = false;
    }
}
function cancelarDemo() { E.demoCancelado = true; }
async function viajarMano(mano, desde, hasta, seg, fase) {
    const pasos = Math.max(4, Math.round(seg * 30));
    for (let i = 1; i <= pasos; i++) {
        if (E.demoCancelado) return;
        const u = suave(i / pasos);
        mano(lerp(desde.x, hasta.x, u), lerp(desde.y, hasta.y, u), fase || "viaja");
        await sleep(seg * 1000 / pasos);
    }
}
let ultimaMano = null;
async function gestoDemo(id, mano, vivo) {
    const pz = pieza(id);
    if (!pz) return;
    const p = aPantalla(centroPieza(pz, V1));
    const desde = ultimaMano || { x: p.x - 160, y: p.y + 200 };
    if (!ultimaMano) mano(desde.x, desde.y, "aparece");
    await viajarMano(mano, desde, p, 0.8);
    ultimaMano = p;
    if (!vivo()) return;
    mano(p.x, p.y, "presiona");
    abajo(p.x, p.y, true);
    if (E.gesto === "doble") {
        await sleep(160);
        mano(p.x, p.y, "viaja");
        await sleep(140);
        mano(p.x, p.y, "presiona");
        abajo(p.x, p.y, true);
    }
    await sleep(250);
    mano(p.x, p.y, "viaja");
}

// ------------------------------------------------------------------ mundos: entrada y final

async function irAMundo(id) {
    const host = E.host;
    host.classList.add("fundido");
    await sleep(reducido ? 50 : 420);
    limpiarPiezas();
    E.item = null;
    if (E.mundo) liberarMundo(E.mundo);
    E.mundo = nuevoMundo(id);
    E.mundoId = id;
    E.camDx = E.camDxObj = 0;
    E.onda = null;
    ponerPj("zeus", false); ponerPj("zoe", false);
    const carga = (CONSTRUIR[id] || construirCamino)(E.mundo);
    encuadrar();
    E.camIntro = 1;
    await Promise.race([carga, sleep(6000)]);
    try { E.renderer.compile(E.scene, E.camera); } catch (e) { /* nada */ }
    host.classList.remove("fundido");
    await sleep(reducido ? 50 : 900);
}

/** Celebración final: mantel que se despliega, cesta que se abre, frutas, confeti y la medalla 3D. */
async function final() {
    await irAMundo("final");
    const m = E.mundo;
    E.fiesta = 999;
    m.atraer = 999;
    const pz = [entrarPj("zoe", 2.6), entrarPj("zeus", 2.6)];
    await Promise.all(pz);
    mirarA("zoe", 0, 0.6); mirarA("zeus", 0, 0.6);
    gestoPj("zoe", "senala"); gestoPj("zeus", "senala");
    son("despliega");
    await animar(1.4, function (u) { m.mantel.userData.desplegar(0.12 + suave(u) * 0.88); });
    son("whoosh");
    await animar(0.6, function (u) { m.cesta.userData.abrir(u); });
    m.brilloCesta = 1;
    // frutas que saltan de la cesta al mantel
    const frutas = ["manzana", "pera", "banano", "galleta", "uvas", "taza"];
    const boca = V2.copy(m.cesta.userData.boca).applyMatrix4(m.cesta.matrixWorld).clone();
    frutas.forEach(function (id, i) {
        const o = M.crearObjeto(id, 0.8);
        o.position.copy(boca);
        m.grupo.add(o);
        m.propias.push.apply(m.propias, o.userData.propias || []);
        const x1 = -1.8 + i * 0.75, z1 = 0.4 + (i % 2) * 0.7;
        setTimeout(function () { son("aparece", i); animar(0.7, function (u) { o.position.set(lerp(boca.x, x1, u), lerp(boca.y, 0.03, u) + Math.sin(u * Math.PI) * 1.4, lerp(boca.z, z1, u)); }); }, 250 + i * 180);
    });
    await sleep(1400);
    son("fiesta");
    if (m.prender) m.prender(99);
    gestoPj("zoe", "celebra"); gestoPj("zeus", "celebra");
    for (let i = 0; i < 3; i++) {
        lluviaConfeti(0, 6, 6, 40);
        for (let k = 0; k < 10; k++) ES.emitir({ p: V1.set(azar(-6, 6), 6.5, azar(-2, 2)), v: [0, -azar(1.5, 3), 0], color: ORO, vida: 2.5, grav: 0.3 });
        await sleep(500);
    }
    await mostrarMedalla();
    for (let i = 0; i < 4; i++) {
        lluviaConfeti(0, 6, 6, 30);
        await sleep(650);
    }
}
async function mostrarMedalla() {
    const md = M.crearMedalla();
    E.mundo.propias.push.apply(E.mundo.propias, md.userData.propias);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.brillo, color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    halo.scale.setScalar(5);
    halo.renderOrder = 5;
    E.mundo.propias.push(halo.material);
    E.scene.add(md, halo);
    E.mundo.grupo.attach(md); E.mundo.grupo.attach(halo);
    E.medalla = md;
    const pos = function () {
        // al centro de la pantalla, entre la cámara y la escena
        V1.copy(E.encuadre.mira).sub(E.camera.position).normalize();
        return V2.copy(E.camera.position).addScaledVector(V1, 6.2).setY(V2.y + 0.25);
    };
    son("medalla");
    await animar(2.2, function (u) {
        const p = pos();
        md.position.copy(p); halo.position.copy(p).addScaledVector(V1, 0.3);
        md.lookAt(E.camera.position);
        md.rotateY((1 - suave(u)) * Math.PI * 3);
        md.scale.setScalar(Math.max(0.001, rebote(Math.min(1, u * 1.6))) * 0.72);
        halo.material.opacity = Math.min(0.9, u * 1.4);
    });
    E.medallaFija = true;
}

// ------------------------------------------------------------------ ciclo de render (uno solo)

function tick() {
    const ahora = performance.now();
    let dt = (ahora - (E.ultimo || ahora)) / 1000;
    E.ultimo = ahora;
    dt = Math.max(0, Math.min(0.1, dt));
    if (E.pausado) return;
    E.reloj += dt;
    medirRendimiento(dt);
    actualizarTweens(dt);
    const rapido = E.fiesta > 0;
    if (E.fiesta > 0) E.fiesta -= dt;
    if (E.onda) { E.onda.t += dt; if (E.onda.t > 1.6) E.onda = null; }
    if (E.mundo) E.mundo.vivos.forEach(function (fn) { fn(dt, E.reloj, rapido); });
    actualizarPiezas(dt);
    actualizarPjs(dt);
    actualizarLuz(dt);
    // la pieza que Zeus lleva sobre la cabeza lo sigue
    E.piezas.forEach(function (pz) { if (pz.siguiendo && PJ.zeus) { const g = PJ.zeus.grupo.position; pz.grupo.position.set(g.x, g.y + ALTO_PJ + 0.15, g.z); } });
    CH.actualizar(dt); ES.actualizar(dt); actualizarConfeti(dt);
    // doble toque: la media huella se apaga si no llega el segundo toque; el aviso «pisa dos veces» a los 2 s
    if (E.pend && performance.now() - E.pend.t > (Number(E.cfg.juego && E.cfg.juego.dobleToqueMs) || 700)) { E.pend.pz.media = 0; E.pend = null; }
    if (E.unToque && performance.now() - E.unToque.t > (Number(E.cfg.juego && E.cfg.juego.avisoUnToqueMs) || 2000)) { E.unToque = null; if (E.entradaOn && !E.ocupado) emitir("unToque", {}); }
    if (E.entradaOn && !E.ocupado && E.ayudaAuto && !E.enMuestra) {
        E.idle += dt;
        const lim = (Number(E.cfg.juego && E.cfg.juego.ayudaMs) || 12000) / 1000;
        if (E.idle > lim) { E.idle = 0; ayuda(); emitir("ayuda", {}); }
    }
    actualizarCamara(dt);
    if (E.medallaFija && E.medalla) {
        V1.copy(E.encuadre.mira).sub(E.camera.position).normalize();
        E.medalla.position.copy(E.camera.position).addScaledVector(V1, 6.2);
        E.medalla.position.y += 0.25 + Math.sin(E.reloj * 1.5) * 0.05;
        E.medalla.lookAt(E.camera.position);
        E.medalla.rotateY(Math.sin(E.reloj * 1.2) * 0.12);
    }
    E.renderer.render(E.scene, E.camera);
}

// ------------------------------------------------------------------ montaje

function webgl() {
    try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; }
}
function montar(host, cfg) {
    if (E.renderer) return Promise.resolve(true);
    E.host = host; E.cfg = cfg;
    if (!webgl()) { host.classList.add("sin-webgl"); return Promise.resolve(false); }
    const tableta = esTableta();
    const renderer = new THREE.WebGLRenderer({ antialias: !tableta, powerPreference: "high-performance" });
    E.nivelCal = tableta ? 1 : 0;
    renderer.setPixelRatio(CAL[E.nivelCal].pr());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);
    E.renderer = renderer;
    const scene = new THREE.Scene();
    E.scene = scene;
    E.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.3, 200);
    crearTexturas();
    const hemi = new THREE.HemisphereLight(0xdcefff, 0x6fbf5a, 1.35);
    const sol = new THREE.DirectionalLight(0xfff1d6, 1.7);
    sol.position.set(-6, 12, 9);
    const relleno = new THREE.DirectionalLight(0xffffff, 0.45);
    relleno.position.set(6, 4, 10);
    scene.add(hemi, sol, relleno);
    E.luces = { hemi: hemi, sol: sol, base: null };
    E.raiz = new THREE.Group();
    scene.add(E.raiz);
    crearReservas(scene);
    const pjs = [crearPj("zoe", "nina.glb"), crearPj("zeus", "nino.glb")];
    pjs.forEach(function (p) { scene.add(p.grupo); });
    const cargaPjs = Promise.all(pjs.map(function (p) { return p.cargar(); }));
    enlazarEntrada(renderer.domElement);
    reacomodar();
    if (typeof ResizeObserver === "function") new ResizeObserver(reacomodar).observe(host);
    renderer.setAnimationLoop(tick);
    // respaldo: si el navegador deja de dar cuadros, la escena sigue avanzando
    setInterval(function () { if (performance.now() - E.ultimo > 250) tick(); }, 120);
    E.listo = true;
    return Promise.race([cargaPjs, sleep(12000)]).then(function () { return true; });
}

// ------------------------------------------------------------------ API para script.js

window.EscenaCaminito = {
    montar: montar,
    listo: function () { return E.listo; },
    al: function (n, fn) { (E.oyentes[n] = E.oyentes[n] || []).push(fn); },
    mundo: irAMundo,
    presentar: presentar,
    muestra: muestra,
    retirar: retirar,
    volverInicio: volverInicio,
    ayuda: ayuda,
    celebrarNivel: celebrarNivel,
    final: final,
    demo: demo,
    cancelarDemo: cancelarDemo,
    entrada: function (on) { E.entradaOn = !!on; E.idle = 0; if (!on) { E.pend = null; E.unToque = null; } },
    ocupado: function () { return E.ocupado; },
    paso: function () { return E.paso; },
    ayudaAutomatica: function (on) { E.ayudaAuto = !!on; },
    item: function () { return E.item; },
    pj: {
        entrar: entrarPj,
        salir: salirPj,
        poner: ponerPj,
        gesto: gestoPj,
        hablar: hablarPj,
        mirar: mirarA,
        dentro: dentroPj,
        /** Cabeza del personaje en pantalla (para el globo de diálogo). */
        pantalla: function (id) { const p = PJ[id]; if (!p) return null; return aPantalla(V1.set(p.grupo.position.x, p.grupo.position.y + ALTO_PJ + 0.2, p.grupo.position.z)); }
    },
    piezaPantalla: function (id) { const pz = pieza(id); return pz ? aPantalla(centroPieza(pz, V1)) : null; },
    pausar: function (on) { E.pausado = !!on; },
    reacomodar: reacomodar,
    calidad: function () { return { nivel: E.nivelCal, fps: Math.round(REND.fps), pr: E.renderer ? E.renderer.getPixelRatio() : 0, llamadas: E.renderer ? E.renderer.info.render.calls : 0, triangulos: E.renderer ? E.renderer.info.render.triangles : 0, memoria: E.renderer ? E.renderer.info.memory : null }; },
    step: function () { tick(); },
    probar: {
        /** Toca una pieza por id con un toque real simulado (dos toques en el nivel 2). */
        tocar: async function (id) {
            const pz = pieza(id);
            if (!pz) return false;
            const p = aPantalla(centroPieza(pz, V1));
            abajo(p.x, p.y, false);
            if (E.gesto === "doble") { await sleep(120); abajo(p.x, p.y, false); }
            return true;
        },
        /** Pies de Zeus y tope de cada piedra (para revisar que no se hunda al saltar). */
        medir: function () {
            const z = PJ.zeus, caja = new THREE.Box3();
            const pies = z && z.grupo ? caja.setFromObject(z.grupo).min.y : null;
            return { pies: pies, zeusY: z && z.grupo.position.y, piedras: E.piezas.map(function (pz) { return pz.piedra ? { id: pz.id, tope: new THREE.Box3().setFromObject(pz.piedra).max.y, x: pz.base.x } : null; }) };
        },
        /** Punto del mundo en la pantalla (para ajustar el encuadre). */
        proyectar: function (x, y, z) { return aPantalla(V1.set(x, y, z)); },
        diag: function () { return { mundo: E.mundoId, entradaOn: E.entradaOn, ocupado: E.ocupado, enMuestra: E.enMuestra, demoActivo: E.demoActivo, paso: E.paso, gesto: E.gesto, item: E.item && { secuencia: E.item.secuencia, opciones: E.item.opciones }, calidad: window.EscenaCaminito.calidad() }; }
    }
};
