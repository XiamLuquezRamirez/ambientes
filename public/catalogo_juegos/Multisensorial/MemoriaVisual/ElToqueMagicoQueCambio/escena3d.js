/**
 * EscenaToque — escena three.js de «El Toque Mágico 3D — ¿Qué Cambió?» (window.EscenaToque).
 *
 * Patrón tomado del juego three.js de Polimotor «El Tren de Colores» (escena-tren.js): UN solo WebGLRenderer y un
 * solo ciclo (setAnimationLoop + respaldo por setInterval si el navegador deja de dar cuadros), resolución moderada
 * (≤ 1,5 en PC, ≤ 1,25 en tableta, sin antialias en tableta) que baja sola si faltan cuadros, el kit low-poly de
 * public/assets/modelos cargado una vez y dibujado con InstancedMesh por material, y reservas fijas de partículas
 * (chispas, estrellas, confeti y nube mágica): no se crean objetos en cada efecto. Diferencia con el Tren: Zoe y
 * Zeus (assets/modelos/nina.glb y nino.glb, los livianos) viven dentro de esta misma escena, no en lienzos aparte.
 * Sombras simuladas (manchas suaves bajo cada objeto): no hay mapas de sombra en tiempo real.
 *
 * Cuatro mundos (uno por nivel) y el mundo final; cada uno se arma al entrar y se libera al salir:
 *   globos    parque mágico: pedestales, globos con cuerda, árboles, flores, camino, bancas, faroles, cerca, nubes y pájaros
 *   flores    jardín: riachuelo, fuente, rocas, arbustos y mariposas; la regadera de Zoe riega mientras se sostiene
 *   animales  claro del bosque: tocones, setas, troncos, luciérnagas; la varita de Zeus suelta la nube de estrellas
 *   formas    taller: máquina con engranajes, embudo, tubos, cristales y panel; los objetos van en pedestales
 *
 * La escena dibuja, anima y lee los gestos (tocar, mantener, frotar, deslizar); ReglasToque decide si el puesto es el
 * que cambió; script.js ordena el flujo y las voces. Eventos: correcto, incorrecto, pista, ayuda, demoAcierto, demoError.
 */
import * as THREE from "three";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as M from "./modelos3d.js?v=20261210a";

const R = function () { return window.ReglasToque; };
const S = function () { return window.SonidosToque || {}; };
function son(nombre, a) { const s = S(); if (typeof s[nombre] === "function") s[nombre](a); }
const reducido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

const FOV = 34;
const ELEVA = 0.2;                 // radianes de la cámara sobre el horizonte
const ANCHO_VISTA = 6.3;           // mitad del ancho que siempre se ve (objetos y personajes)
const SUELO_VISTA = -0.95;         // se ve un poco de suelo bajo los pies: ahí van los botones de abajo
const LUGAR_PJ = { zoe: -5.0, zeus: 5.0 };
const FUERA_PJ = { zoe: -17, zeus: 17 };
const Z_PJ = 0.9;
const ALTO_PJ = 2.15;

const E = {
    host: null, cfg: null, renderer: null, scene: null, camera: null, listo: false, oyentes: {},
    reloj: 0, ultimo: 0, pausado: false, nivelCal: 0, menosEfectos: false,
    mundo: null, mundoId: null, item: null, piezas: [], entradaOn: false, ayudaAuto: true, idle: 0,
    ptr: null, seleccion: -1, ocupado: false, demoActivo: false, demoCancelado: false,
    tinte: null, fiesta: 0, camIntro: 0, encuadre: { mira: new THREE.Vector3(), pos: new THREE.Vector3() },
    luces: null, raiz: null
};

// ------------------------------------------------------------------ utilidades

function emitir(n, d) { (E.oyentes[n] || []).forEach(function (fn) { try { fn(d || {}); } catch (e) { console.error(e); } }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function lerp(a, b, u) { return a + (b - a) * u; }
function clamp01(u) { return Math.max(0, Math.min(1, u)); }
function suave(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
function elastico(u) { u = clamp01(u); return u === 0 || u === 1 ? u : Math.pow(2, -9 * u) * Math.sin((u * 10 - 0.75) * (2 * Math.PI / 3)) + 1; }
function azar(a, b) { return a + Math.random() * (b - a); }
function hexDe(id) { const c = E.cfg && E.cfg.juego && E.cfg.juego.colores && E.cfg.juego.colores[id]; return c ? new THREE.Color(c.hex).getHex() : 0xffffff; }

const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(), EU = new THREE.Euler();
const COL = new THREE.Color(), COL2 = new THREE.Color();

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
}
function texCielo(arriba, medio, abajo, sol) {
    const c = lienzo(8, 256), g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, arriba); gr.addColorStop(0.55, medio); gr.addColorStop(1, abajo);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    const t = texDe(c);
    t.userData = { propia: true };
    return t;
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
function texMadera() {
    const c = lienzo(256, 256), g = c.getContext("2d");
    for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? "#c98b55" : "#d89a62"; g.fillRect(0, i * 32, 256, 32);
        g.fillStyle = "rgba(90,50,20,0.35)"; g.fillRect(0, i * 32, 256, 2);
        for (let k = 0; k < 6; k++) { g.strokeStyle = "rgba(120,70,30,0.25)"; g.beginPath(); g.moveTo(0, i * 32 + 6 + k * 4); g.bezierCurveTo(80, i * 32 + 3 + k * 4, 160, i * 32 + 10 + k * 4, 256, i * 32 + 5 + k * 4); g.stroke(); }
    }
    return texDe(c, 6);
}
function texAgua() {
    const c = lienzo(128, 128), g = c.getContext("2d");
    g.fillStyle = "#4dabf7"; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
        g.strokeStyle = i % 3 ? "rgba(255,255,255,0.35)" : "rgba(165,216,255,0.8)"; g.lineWidth = azar(1.5, 3);
        const y = Math.random() * 128, x = Math.random() * 128;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 22, y); g.stroke();
    }
    const t = texDe(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
}
function texPared() {
    const c = lienzo(512, 256), g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#5f3dc4"); gr.addColorStop(1, "#9775fa");
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    // ventanas redondas con estrellas
    [90, 256, 422].forEach(function (x) {
        g.fillStyle = "#1b1446"; g.beginPath(); g.arc(x, 90, 44, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#ffd43b"; g.lineWidth = 8; g.stroke();
        g.fillStyle = "#fff"; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + azar(-30, 30), 90 + azar(-30, 30), azar(1, 2.5), 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = "rgba(255,212,59,0.6)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 44, 90); g.lineTo(x + 44, 90); g.moveTo(x, 46); g.lineTo(x, 134); g.stroke();
    });
    // repisas con frascos
    g.fillStyle = "#3b2f7a"; g.fillRect(0, 196, 512, 10);
    for (let i = 0; i < 14; i++) { g.fillStyle = ["#ff6b6b", "#ffd43b", "#69db7c", "#4dabf7", "#f783ac"][i % 5]; g.fillRect(14 + i * 36, 170, 18, 26); g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(17 + i * 36, 174, 4, 16); }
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
    CH = new Reserva(420, TX.brillo, 0.32);
    ES = new Reserva(220, TX.estrella, 0.5);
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
        CONF.p[i].set(cx + azar(-ancho, ancho), y + azar(0, 1.5), azar(-2, 2));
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

// ------------------------------------------------------------------ nubecitas mágicas (InstancedMesh fija de bocanadas)

/*
 * Una nubecita de dibujo animado sobre cada objeto (no un muro): 12 bocanadas con la base plana y la copa
 * redonda, blanca y luminosa, y una carita que parpadea. Cada mundo la trae a su manera (modo): desliza (llega
 * volando desde arriba a la izquierda), sube (brota del suelo), barrido (aparece una tras otra detrás del haz),
 * mariposa (aparece donde pasa la mariposa). Todo vive en una InstancedMesh fija de 4 × 12 bocanadas y 4 caritas.
 */
const PLANTILLA_NUBE = [
    // base (plana)
    [-0.78, -0.28, 0.02, 0.42], [-0.28, -0.34, 0.12, 0.48], [0.28, -0.34, 0.12, 0.48], [0.8, -0.28, 0.02, 0.4],
    // cuerpo
    [-0.48, 0.1, 0, 0.58], [0.12, 0.26, 0.04, 0.7], [0.66, 0.06, 0, 0.5],
    // copa
    [-0.14, 0.66, -0.04, 0.44], [0.36, 0.58, -0.06, 0.4],
    // relleno del frente (tapa del todo)
    [0, -0.02, 0.36, 0.56], [-0.5, -0.1, 0.3, 0.4], [0.54, -0.1, 0.3, 0.4]
];
const NUBE = { max: 4, n: 0, malla: null, caras: [], u: 0, modo: "desliza", activa: false, nubes: [] };
function texCarita() {
    const c = lienzo(128, 96), g = c.getContext("2d");
    g.fillStyle = "rgba(255,143,171,0.55)";
    g.beginPath(); g.ellipse(26, 58, 13, 8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(102, 58, 13, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#4a3b7a";
    g.beginPath(); g.ellipse(40, 40, 7, 10, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(88, 40, 7, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(42, 36, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(90, 36, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a3b7a"; g.lineWidth = 5; g.lineCap = "round";
    g.beginPath(); g.arc(64, 56, 12, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    return texDe(c);
}
function crearNube(scene) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 });
    NUBE.n = NUBE.max * PLANTILLA_NUBE.length;
    NUBE.malla = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), m, NUBE.n);
    NUBE.malla.frustumCulled = false;
    NUBE.malla.renderOrder = 10;
    for (let i = 0; i < NUBE.n; i++) { M4.makeScale(0, 0, 0); NUBE.malla.setMatrixAt(i, M4); }
    NUBE.malla.visible = false;
    scene.add(NUBE.malla);
    const tc = texCarita();
    for (let j = 0; j < NUBE.max; j++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tc, transparent: true, depthWrite: false }));
        sp.renderOrder = 11; sp.visible = false;
        scene.add(sp);
        NUBE.caras.push(sp);
        NUBE.nubes.push({ c: new THREE.Vector3(), r: 1, d: 0, f: Math.random() * 6, parp: 0 });
    }
}
/** Prepara una nubecita por pieza, del tamaño del objeto, y la deja lista para entrar. */
function prepararNubes(modo) {
    NUBE.modo = modo;
    const pzs = E.piezas.slice().sort(function (a, b) { return a.puesto - b.puesto; });
    NUBE.cuantas = Math.min(NUBE.max, pzs.length);
    for (let j = 0; j < NUBE.max; j++) {
        const nb = NUBE.nubes[j], pz = pzs[j];
        NUBE.caras[j].visible = false;
        if (!pz) continue;
        centroPieza(pz, nb.c);
        pz.obj.updateWorldMatrix(true, false);
        const esc = pz.obj.matrixWorld.getMaxScaleOnAxis();
        // tapa el objeto entero con margen, sin chocar con la vecina (puestos a ~2,1-2,35 de distancia)
        nb.r = Math.min(pzs.length >= 4 ? 1.08 : 1.2, Math.max(0.85, pz.ud.radio * esc * 1.75));
        nb.c.z += 0.55;
        // orden de llegada: de izquierda a derecha
        nb.d = NUBE.cuantas > 1 ? j / (NUBE.cuantas - 1) : 0;
    }
}
/** Actualiza las bocanadas según el modo y el avance u (0 entra, ~0,3 tapa del todo, ~0,72 empieza a irse, 1 se fue). */
function actualizarNube(dt) {
    if (!NUBE.activa) return;
    const u = NUBE.u, P = PLANTILLA_NUBE, r0 = E.reloj;
    for (let j = 0; j < NUBE.max; j++) {
        const nb = NUBE.nubes[j], cara = NUBE.caras[j];
        let esc = 0, dx = 0, dy = 0;
        if (j < NUBE.cuantas) {
            // cada una entra un poco después que la anterior (escalonado) y se va igual
            const ret = NUBE.modo === "sube" ? 0.06 : 0.1;
            const a = clamp01((u - nb.d * ret) / 0.2), s = clamp01((u - 0.72 - nb.d * ret * 0.6) / 0.2);
            const cubre = suave(a) * (1 - suave(s));
            esc = NUBE.modo === "desliza" ? cubre : rebote(a) * (1 - suave(s));
            if (NUBE.modo === "desliza") { dx = (1 - suave(a)) * -5 + suave(s) * 5; dy = (1 - suave(a)) * 2.2 + suave(s) * 1.2; }
            else if (NUBE.modo === "sube") dy = (1 - suave(a)) * -1.6 + suave(s) * 1.4;
        }
        const ox = nb.c.x + dx + Math.sin(r0 * 1.1 + nb.f) * 0.05, oy = nb.c.y + dy + Math.sin(r0 * 1.6 + nb.f) * 0.06, oz = nb.c.z;
        for (let k = 0; k < P.length; k++) {
            const b = P[k];
            const t = esc * nb.r * b[3] * (1 + 0.05 * Math.sin(r0 * 2.6 + nb.f + k));
            M4.compose(V1.set(ox + b[0] * nb.r, oy + b[1] * nb.r, oz + b[2] * nb.r), Q.identity(), S1.set(t * 1.08, t * 0.94, t));
            NUBE.malla.setMatrixAt(j * P.length + k, M4);
        }
        cara.visible = esc > 0.05;
        if (cara.visible) {
            // la carita parpadea de vez en cuando
            const parpadea = Math.sin(r0 * 0.9 + nb.f * 3) > 0.96;
            const w = nb.r * 0.95 * esc;
            cara.position.set(ox + 0.04 * nb.r, oy + 0.08 * nb.r, oz + nb.r * 0.95);
            cara.scale.set(w, w * 0.75 * (parpadea ? 0.55 : 1), 1);
        }
    }
    NUBE.malla.instanceMatrix.needsUpdate = true;
}
function rebote(a) {
    // sale con un pequeño rebote (pop de dibujo animado: easeOutBack)
    if (a <= 0) return 0;
    if (a >= 1) return 1;
    const c1 = 1.70158, x = a - 1;
    return 1 + (c1 + 1) * x * x * x + c1 * x * x;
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
        }).catch(function (e) { console.warn("[EscenaToque] no se pudo cargar " + ruta, e); return null; }));
    }
    return KIT.get(ruta);
}
/** Copias quietas de un modelo del kit con instancias. lista: [[x, z, alto, giro], …]. */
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

const GESTOS = { saluda: ["Saludar"], senala: ["Senalar"], celebra: ["Celebrar", "Aplaudir", "Saltar"], piensa: ["Pensar"], final: ["Bailar", "Celebrar"] };
const PJ = {};
function crearPj(id, archivo, mira) {
    const p = { id: id, grupo: new THREE.Group(), cuerpo: null, mixer: null, acc: {}, actual: null, listo: false, caminando: false, hablando: false, enGesto: false, turnos: {}, yaw: mira, yawObj: mira, mira: mira, alto: ALTO_PJ };
    p.grupo.position.set(FUERA_PJ[id], 0, Z_PJ);
    p.grupo.visible = false;
    p.sombra = sombra(p.grupo, 0.55, 0, 0, 0);
    p.cargar = function () {
        return crearCargadorGltf().loadAsync(new URL("../../../../assets/modelos/" + archivo, import.meta.url).href).then(function (gltf) {
            const m = gltf.scene;
            const caja = new THREE.Box3().setFromObject(m);
            const k = ALTO_PJ / Math.max(0.01, caja.max.y - caja.min.y);
            m.scale.setScalar(k);
            m.position.y = -caja.min.y * k;
            m.traverse(function (o) { if (o.isMesh) { o.frustumCulled = false; } });
            p.cuerpo = new THREE.Group();
            p.cuerpo.add(m);
            p.grupo.add(p.cuerpo);
            p.mixer = new THREE.AnimationMixer(m);
            (gltf.animations || []).forEach(function (c) { p.acc[c.name] = p.mixer.clipAction(c); });
            ["Quieto", "Hablar", "Caminar"].forEach(function (n) { if (p.acc[n]) p.acc[n].setLoop(THREE.LoopRepeat, Infinity); });
            p.mixer.addEventListener("finished", function (ev) { if (ev.action !== p.actual) return; p.enGesto = false; cruzarPj(p, basePj(p), 0.35); });
            p.listo = true;
            cruzarPj(p, basePj(p), 0);
        }).catch(function (e) { console.warn("[EscenaToque] no se pudo cargar " + archivo, e); });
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
/** Camina de verdad hasta x (clip Caminar con el ritmo ajustado a la velocidad) y mira hacia la escena. */
function caminarPj(id, x, seg) {
    const p = PJ[id];
    if (!p) return Promise.resolve();
    const x0 = p.grupo.position.x, dur = seg || 2.4;
    if (Math.abs(x - x0) < 0.05) { p.grupo.position.x = x; return Promise.resolve(); }
    p.grupo.visible = true;
    p.caminando = true; p.enGesto = false;
    p.yawObj = x > x0 ? Math.PI / 2 : -Math.PI / 2;
    if (p.listo) {
        cruzarPj(p, basePj(p), 0.2);
        const vel = Math.abs(x - x0) / dur;
        if (p.acc.Caminar) p.acc.Caminar.setEffectiveTimeScale(Math.max(0.8, Math.min(2.2, vel / 2.2)));
    }
    let pasos = 0;
    return animar(dur, function (u) {
        p.grupo.position.x = lerp(x0, x, u);
        const n = Math.floor(u * dur * 3);
        if (n > pasos) { pasos = n; if (p.grupo.position.x > -9 && p.grupo.position.x < 9) son("paso"); }
    }).then(function () {
        p.caminando = false;
        p.yawObj = Math.abs(x) > 12 ? p.yawObj : p.mira;
        if (Math.abs(x) > 12) p.grupo.visible = false;
        if (p.listo) cruzarPj(p, basePj(p), 0.3);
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
        p.yaw += (p.yawObj - p.yaw) * Math.min(1, dt * 7);
        if (p.cuerpo) p.cuerpo.rotation.y = p.yaw;
    });
}

// ------------------------------------------------------------------ mundos

const MAGIA = {
    globos: { modo: "desliza", color: 0xffffff, emisivo: 0xffffff, estrellas: 0xffd43b, sonido: "puff" },
    flores: { modo: "mariposa", color: 0xffe3f1, emisivo: 0xfff0f6, estrellas: 0xffffff, sonido: "magia" },
    animales: { modo: "sube", color: 0xe5dbff, emisivo: 0xf3f0ff, estrellas: 0xffd43b, sonido: "magia" },
    formas: { modo: "barrido", color: 0xd3f9fc, emisivo: 0xe3fafc, estrellas: 0x9ef0ff, sonido: "maquina" }
};
const TOPE = { globos: 4.05, flores: 2.75, animales: 2.55, formas: 3.95, final: 4.2 };

/** Puestos: x por cantidad y altura/profundidad por disposición. */
function puesto(n, i, disp) {
    const xs = n >= 4 ? [-3.2, -1.07, 1.07, 3.2] : [-2.35, 0, 2.35];
    let h = 0, z = 0;
    if (disp === "arco") { const c = (n - 1) / 2; const d = Math.abs(i - c) / Math.max(1, c); h = (1 - d) * 0.45; z = -(1 - d) * 0.55; }
    else if (disp === "ola") { h = [0.05, 0.42, 0.12, 0.5][i % 4]; z = [0.15, -0.3, 0.2, -0.35][i % 4]; }
    return { x: xs[i] || 0, h: h, z: z };
}

function nuevoMundo(id) {
    const g = new THREE.Group();
    g.name = "mundo-" + id;
    E.raiz.add(g);
    return { id: id, grupo: g, vivos: [], propias: [], mariposas: [], actualizar: null };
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
function luces(cielo1, suelo1, intensidad, sol) {
    E.luces.hemi.color.set(cielo1); E.luces.hemi.groundColor.set(suelo1); E.luces.hemi.intensity = intensidad;
    E.luces.base = { cielo: new THREE.Color(cielo1), suelo: new THREE.Color(suelo1), i: intensidad };
    E.luces.sol.color.set(sol || 0xfff1d6);
}
function motas(m, n, color, zona) {
    const pos = new Float32Array(n * 3), dat = [];
    for (let i = 0; i < n; i++) {
        const d = { x: azar(zona[0], zona[1]), y: azar(zona[2], zona[3]), z: azar(zona[4], zona[5]), f: Math.random() * 6, v: azar(0.2, 0.5) };
        dat.push(d); pos[i * 3] = d.x; pos[i * 3 + 1] = d.y; pos[i * 3 + 2] = d.z;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: TX.brillo, color: color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    m.grupo.add(pts);
    m.propias.push(geo, pts.material);
    m.vivos.push(function (dt, r, rapido) {
        if (E.entradaOn && !rapido && (Math.floor(r * 30) % 2)) return;     // durante el juego, a medio ritmo
        for (let i = 0; i < n; i++) {
            const d = dat[i];
            pos[i * 3] = d.x + Math.sin(r * d.v * (rapido ? 3 : 1) + d.f) * 0.4;
            pos[i * 3 + 1] = d.y + Math.sin(r * d.v * 1.3 * (rapido ? 3 : 1) + d.f * 2) * 0.3;
        }
        geo.attributes.position.needsUpdate = true;
    });
}
function mariposas(m, n, zona) {
    const cols = [0xf783ac, 0xffd43b, 0x74c0fc, 0xb197fc, 0xff922b];
    for (let i = 0; i < n; i++) {
        const b = M.crearMariposa(cols[i % cols.length]);
        b.scale.setScalar(0.85);
        const d = { cx: azar(zona[0], zona[1]), cy: azar(zona[2], zona[3]), cz: azar(zona[4], zona[5]), rx: azar(1, 2.2), f: Math.random() * 6, v: azar(0.35, 0.6) };
        b.userData.vuelo = d;
        m.grupo.add(b);
        m.mariposas.push(b);
    }
    m.vivos.push(function (dt, r, rapido) {
        m.mariposas.forEach(function (b) {
            const d = b.userData.vuelo, ud = b.userData;
            if (ud.guiada) return;
            const k = rapido ? 2.5 : 1, t = r * d.v * k + d.f;
            const x = d.cx + Math.cos(t) * d.rx, z = d.cz + Math.sin(t * 1.3) * 0.8, y = d.cy + Math.sin(t * 2.1) * 0.35;
            b.lookAt(V1.set(x + (x - b.position.x) * 5, y, z + (z - b.position.z) * 5));
            b.position.set(x, y, z);
            const ala = Math.sin(r * 16 * k + ud.fase) * 0.9;
            ud.der.rotation.z = ala; ud.izq.rotation.z = -ala;
        });
    });
}

/**
 * Reparte puntos al azar en una franja sin que se toquen (min de separación). Deja libre el sitio de Zoe y Zeus
 * (x ±5, z ≈ 0,9) y lo que tape los objetos del centro. Devuelve [[x, z, alto, giro], …] para instanciarKit.
 */
function sembrar(n, zona, alto, sep, libres) {
    const out = [];
    for (let k = 0; k < n * 30 && out.length < n; k++) {
        const x = azar(zona[0], zona[1]), z = azar(zona[2], zona[3]);
        if (Math.abs(Math.abs(x) - 5) < 0.8 && Math.abs(z - 0.9) < 0.9) continue;
        if (libres && libres.some(function (l) { return Math.abs(x - l[0]) < l[2] && Math.abs(z - l[1]) < l[3]; })) continue;
        if (out.some(function (o) { return Math.hypot(o[0] - x, o[1] - z) < sep; })) continue;
        out.push([x, z, alto * azar(0.8, 1.2), azar(0, Math.PI * 2)]);
    }
    return out;
}
/** Matas de pasto (3 hojas) en una InstancedMesh: el frente del escenario deja de verse pelado. */
let GEO_MATA = null;
function matas(m, n, zona, color) {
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
    const lista = sembrar(n, zona, 1, 0.45);
    const im = new THREE.InstancedMesh(GEO_MATA, M.mat(color || 0x5aa944, { plano: true }), lista.length);
    lista.forEach(function (it, i) { const k = azar(0.55, 0.9); M4.compose(V1.set(it[0], 0, it[1]), Q.setFromAxisAngle(EJE_Y, it[3]), S1.set(k * 1.2, k * azar(0.6, 0.9), k * 1.2)); im.setMatrixAt(i, M4); });
    m.grupo.add(im);
    return im;
}
/** Pájaros del kit que cruzan el cielo con aleteo (suben y bajan) y dan la vuelta al salir. */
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
/** Animalitos del kit quietos que respiran y saltan de alegría con el niño (fondo que reacciona). */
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
/** Flores, hongos y matas al frente y entre el camino y los objetos (bajitos: no tapan nada). */
function alfombraFlores(m, t, rutas, colorMata) {
    rutas.forEach(function (r) {
        t.push(instanciarKit(m.grupo, "03_flores_y_suelo/" + r[0], sembrar(r[1], [-5.2, 5.2, 2.2, 4.8], r[2], 0.6)));
        t.push(instanciarKit(m.grupo, "03_flores_y_suelo/" + r[0], sembrar(Math.ceil(r[1] / 2), [-6.5, 6.5, -2.9, -1.4], r[2] * 0.9, 0.7)));
    });
    matas(m, 32, [-5.6, 5.6, 1.6, 5], colorMata);
    matas(m, 24, [-8, 8, -3, -1.2], colorMata);
}

/** Parque mágico (nivel 1 y base del final). */
function construirParque(m) {
    cielo("#5fb8ff", "#a9dcff", "#e8f7ff");
    E.scene.fog = new THREE.Fog(0xd6efff, 30, 80);
    luces(0xdcefff, 0x6fbf5a, 1.35, 0xfff1d6);
    suelo(m, texPasto("#78c850", "#a6e36f", "#4f9e3a", ["#ffffff", "#ffd43b", "#ff8fab"]));
    // camino de tierra clara que cruza al fondo
    const camino = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf1d9a8 }));
    camino.position.set(0, 0.01, -3.6); camino.rotation.y = 0.08;
    m.grupo.add(camino); m.propias.push(camino.geometry, camino.material);
    for (let i = 0; i < 18; i++) {
        const piedra = new THREE.Mesh(M.esfera(0.12, 6, 4), M.mat(0xdcc193, { plano: true }));
        piedra.position.set(-15 + i * 1.8 + azar(-0.3, 0.3), 0.02, -3.6 + azar(-0.7, 0.7) - (i * 1.8 - 15) * 0.08);
        piedra.scale.y = 0.4;
        m.grupo.add(piedra);
    }
    // kit: colinas, árboles, flores y nubes (instancias)
    const t = [];
    t.push(instanciarKit(m.grupo, "01_relieve/colinas", [[-20, -26, 7, 0.3], [16, -30, 8, -0.5], [0, -36, 9, 0.1]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/ceiba", [[-9.5, -6.5, 5.2, 0.4], [10.5, -7.5, 5.8, 1.2], [-14, -11, 6, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/mango", [[-6.2, -9.5, 4.2, 1], [7, -10.5, 4.4, 0.3], [15, -13, 5, 2.5], [-3, -14, 4.6, 0.8], [3.4, -15, 4.2, 2]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/arbusto", [[-8.4, -3.2, 1.2, 0], [8.8, -3.6, 1.3, 1], [-11, -1, 1.1, 2], [11.5, -0.5, 1.2, 0.4], [-4.6, -6, 1, 1.5], [5, -6.5, 1.1, 2.3]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/macizo_flores", [[-7.6, 2.2, 0.6, 0], [7.8, 2.6, 0.6, 1], [-10, 4, 0.7, 2], [10.4, 4.6, 0.7, 0.5]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/tulipan", [[-6.6, -1.8, 0.7, 0], [6.9, -2.2, 0.7, 1], [-7.3, -1.2, 0.6, 2], [7.5, -1.4, 0.6, 0.4]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/girasol", [[-9.2, -2.1, 1.3, 0.3], [9.6, -2.4, 1.4, 1.1], [-7.4, 1.8, 1.5, 0.2], [7.6, 2.2, 1.6, 2.8]]));
    // parque de verdad: bancas y faroles junto al camino, cerca al fondo, conejitos y pájaros
    t.push(instanciarKit(m.grupo, "12_props/banca", [[-7.4, -2.5, 0.85, 0.12], [7.6, -2.7, 0.85, -0.12]]));
    t.push(instanciarKit(m.grupo, "12_props/farola", [[-5.6, -4.9, 2.3, 0], [5.8, -5.1, 2.3, 0], [-12.5, -4.4, 2.3, 0], [12.6, -4.7, 2.3, 0]]));
    const cerca = [];
    for (let x = -14.3; x <= 14.3; x += 2.2) cerca.push([x, -5.6 - x * 0.08, 0.7, 0]);
    t.push(instanciarKit(m.grupo, "12_props/valla", cerca));
    animalitos(m, t, [["04_animales/conejo", -6.6, -1.2, 0.5, 0.5], ["04_animales/conejo", 6.9, -1.6, 0.45, -0.7], ["04_animales/pato", -10.2, 0.8, 0.5, 0.9], ["04_animales/gallina", 10.6, 1.2, 0.55, -1]]);
    pajaros(m, t, ["05_aves_insectos_peces/ave_azul", "05_aves_insectos_peces/ave_roja", "05_aves_insectos_peces/ave_amarilla"], [5.2, 7.4, -7]);
    alfombraFlores(m, t, [["margarita", 7, 0.42], ["tulipan", 5, 0.55], ["silvestre", 6, 0.42], ["campanula", 4, 0.5]], 0x69b84c);
    const listaNubes = [[-14, -22, 2.6, 0, 10], [-4, -26, 3, 1, 12.5], [8, -24, 2.4, 2, 11], [18, -28, 3.2, 0.5, 13], [-22, -30, 3, 0, 14], [26, -32, 2.8, 0, 12], [0, -34, 3.4, 0, 15]];
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/nube", listaNubes, true).then(function (mallas) {
        m.nubes = { mallas: mallas, lista: listaNubes };
    }));
    m.vivos.push(function (dt, r, rapido) {
        if (!m.nubes || !m.nubes.mallas.length) return;
        const kit = m.nubes.mallas[0].userData.kit;
        m.nubes.lista.forEach(function (it, i) {
            const x = ((it[0] + r * (rapido ? 1.6 : 0.35) * (1 + i * 0.2) + 30) % 60) - 30;
            const k = it[2] / kit.m.alto;
            M4.compose(V1.set(x, it[4] - kit.m.piso * k, it[1]), Q.identity(), S1.set(k, k, k));
            m.nubes.mallas.forEach(function (im) { im.setMatrixAt(i, M4); });
        });
        m.nubes.mallas.forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
    });
    motas(m, 36, 0xfff3bf, [-8, 8, 0.5, 5, -4, 2]);
    mariposas(m, 2, [-8, 8, 1.8, 3.2, -2.5, 1]);
    return Promise.all(t);
}

/** Jardín de las flores cambiantes. */
function construirJardin(m) {
    cielo("#ffb3d9", "#ffd8e8", "#fff4e6");
    E.scene.fog = new THREE.Fog(0xffe3ef, 28, 75);
    luces(0xfff0f6, 0x7ccf6a, 1.4, 0xfff4e0);
    suelo(m, texPasto("#86d465", "#b6ee8a", "#5aa944", ["#ffffff", "#ff8fab", "#b197fc"]));
    // riachuelo detrás del cantero
    const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-30, 0, -6), new THREE.Vector3(-10, 0, -4.4), new THREE.Vector3(-3, 0, -5.4), new THREE.Vector3(5, 0, -4.2), new THREE.Vector3(14, 0, -5.6), new THREE.Vector3(30, 0, -4.8)]);
    const n = 90, ancho = 1.5, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
        const u = i / n, p = curva.getPointAt(u), tg = curva.getTangentAt(u);
        const nx = -tg.z, nz = tg.x;
        pos.push(p.x + nx * ancho, 0.03, p.z + nz * ancho, p.x - nx * ancho, 0.03, p.z - nz * ancho);
        uv.push(u * 14, 0, u * 14, 1);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const gRio = new THREE.BufferGeometry();
    gRio.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gRio.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    gRio.setIndex(idx); gRio.computeVertexNormals();
    const tA = texAgua();
    const rio = new THREE.Mesh(gRio, new THREE.MeshPhongMaterial({ map: tA, shininess: 90, emissive: 0x1c7ed6, emissiveIntensity: 0.12, side: THREE.DoubleSide }));
    m.grupo.add(rio); m.propias.push(gRio, rio.material, tA);
    m.vivos.push(function (dt, r, rapido) { tA.offset.x = -r * (rapido ? 0.5 : 0.12); });
    // orilla de piedras
    for (let i = 0; i < 40; i++) {
        const u = i / 40, p = curva.getPointAt(0.25 + u * 0.5), lado = i % 2 ? 1 : -1;
        const s = new THREE.Mesh(M.esfera(azar(0.14, 0.26), 6, 5), M.mat([0xced4da, 0xadb5bd, 0xe9ecef][i % 3], { plano: true }));
        s.position.set(p.x + azar(-0.3, 0.3), 0.05, p.z + lado * 1.55);
        s.scale.y = 0.55; m.grupo.add(s);
    }
    // puentecito de madera
    const puente = new THREE.Group();
    for (let i = 0; i < 7; i++) {
        const tabla = new THREE.Mesh(M.caja(0.34, 0.1, 2.6), M.mat(0xc98b55, { brillo: 10 }));
        tabla.position.set(-1.1 + i * 0.37, 0.28 + Math.sin(i / 6 * Math.PI) * 0.18, 0);
        puente.add(tabla);
    }
    puente.position.set(-6.8, 0, -4.4); puente.rotation.y = 0.15;
    m.grupo.add(puente);
    // fuente mágica al fondo con chispitas de agua
    const fuente = M.crearFuente();
    fuente.position.set(7.4, 0, -2.6);
    m.grupo.add(fuente);
    sombra(m.grupo, 1.2, 7.4, -2.6);
    m.vivos.push(function (dt, r, rapido) {
        fuente.userData.agua.scale.setScalar(1 + Math.sin(r * 4) * 0.12);
        if (Math.random() < (rapido ? 0.6 : 0.18) * dt * 30 && !E.menosEfectos) CH.emitir({ p: V1.set(7.4, 1.5, -2.6), v: [azar(-0.6, 0.6), azar(1.2, 2), azar(-0.6, 0.6)], color: 0xa5d8ff, vida: 0.9, grav: 3 });
    });
    const t = [];
    t.push(instanciarKit(m.grupo, "01_relieve/colinas", [[-18, -24, 6, 0.2], [18, -26, 7, -0.4]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/arbusto", [[-8.6, -1.8, 1.4, 0], [9.8, -0.6, 1.3, 1], [-10.5, 1.5, 1.2, 2], [-5, -7.5, 1.6, 1.5], [3, -8, 1.5, 2.3], [11, -7, 1.7, 0.4]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/mango", [[-12, -10, 5, 1], [13, -11, 5.4, 0.3], [0, -14, 4.6, 2]]));
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/roca", [[-7.6, 0.6, 0.7, 0.5], [9.2, 2, 0.8, 1.6], [-9.6, -5.6, 1, 2.2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/macizo_flores", [[-7, 3.2, 0.7, 0], [7.6, 3.4, 0.7, 1.2], [-11, -3, 0.7, 2], [12, -2.6, 0.7, 0.5]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/campanula", [[-6.4, -2, 0.8, 0], [6, -1.2, 0.8, 1], [-8, 4.4, 0.7, 2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/margarita", [[-9, 0.2, 0.6, 0.3], [8.6, 1, 0.6, 1.1], [10, 3.4, 0.6, 2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/girasol", [[-7.3, 1.9, 1.6, 0.3], [7.5, 2.1, 1.5, 2.4], [-10.8, -0.6, 1.8, 1], [11.2, -0.2, 1.7, 0.6]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/platanera", [[-13, -3, 2.6, 0.4], [13.4, -3.6, 2.8, 1.8]]));
    animalitos(m, t, [["04_animales/pato", -2.8, -5.1, 0.5, 1.4], ["04_animales/pato", -1.9, -5.3, 0.38, 1.6], ["04_animales/pato", 3.6, -4.5, 0.48, -1.4], ["04_animales/conejo", -9.6, 2.4, 0.5, 0.6]]);
    pajaros(m, t, ["05_aves_insectos_peces/ave_amarilla", "05_aves_insectos_peces/ave_roja"], [4.8, 6.6, -8]);
    alfombraFlores(m, t, [["tulipan", 8, 0.55], ["campanula", 6, 0.5], ["margarita", 6, 0.42]], 0x74c556);
    mariposas(m, 4, [-8, 8, 1.5, 3, -3, 0.5]);
    motas(m, 26, 0xffd6ec, [-8, 8, 0.4, 3.5, -3, 2]);
    // regadera de Zoe (flota y riega mientras se sostiene una flor)
    const reg = M.crearRegadera();
    reg.position.set(-4.3, 2.4, 0.4);
    reg.scale.setScalar(1.25);
    m.grupo.add(reg);
    m.regadera = reg;
    m.regaderaCasa = reg.position.clone();
    m.vivos.push(function (dt, r) { if (!reg.userData.ocupada) { reg.position.y = m.regaderaCasa.y + Math.sin(r * 1.6) * 0.12; reg.rotation.z = Math.sin(r * 1.1) * 0.08; } });
    return Promise.all(t);
}

/** Claro del bosque mágico. */
function construirBosque(m) {
    cielo("#3d8b6e", "#a8e0b4", "#fff2cc");
    E.scene.fog = new THREE.Fog(0xcfe8c9, 20, 60);
    luces(0xfff5d6, 0x3f7d3a, 1.3, 0xffe8b0);
    suelo(m, texPasto("#5ea545", "#86c95e", "#3f7d2f", ["#ffd43b", "#ff922b", "#a9e34b"]));
    // claro: una mancha de pasto más claro y hojas caídas
    const claro = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9ad870, transparent: true, opacity: 0.55 }));
    claro.position.set(0, 0.012, 0); m.grupo.add(claro); m.propias.push(claro.geometry, claro.material);
    const t = [];
    t.push(instanciarKit(m.grupo, "02_vegetacion/ceiba", [[-9, -5, 6, 0.4], [9.5, -6, 6.4, 1.2], [-13, -2, 6.6, 2], [13.5, -1.5, 6.2, 0.8], [-4.5, -11, 6.4, 1.6], [5, -12, 6.8, 2.6]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/mango", [[-7, -8.5, 4.6, 1], [7.2, -9, 4.8, 0.3], [0, -15, 5, 2], [-15, -9, 5.4, 0.6], [15.5, -9, 5.2, 1.4]]));
    t.push(instanciarKit(m.grupo, "02_vegetacion/arbusto", [[-7.8, -2.4, 1.4, 0], [8.2, -2.6, 1.5, 1], [-10.8, 1.6, 1.4, 2], [11, 2.2, 1.3, 0.4], [-3.6, -5.2, 1.2, 1.5], [3.8, -5.6, 1.3, 2.3]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/hongos", [[-6.6, -0.6, 0.6, 0.3], [6.8, -0.2, 0.7, 1.4], [-2.4, -3.8, 0.5, 2], [2.8, -4, 0.55, 0.7], [-9.4, 3, 0.6, 1.2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/tronco_caido", [[-5.6, -4.2, 0.9, 0.4], [9.6, 0.8, 0.8, 1.9]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/tocon", [[6.4, -4.4, 0.7, 0.2], [-9.2, -1.2, 0.6, 1]]));
    t.push(instanciarKit(m.grupo, "06_rocas_y_cielo/roca", [[-7.2, 1.4, 0.7, 0.5], [7.6, 1.8, 0.8, 1.6], [0.8, -6.4, 0.9, 2.2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/silvestre", [[-5.4, 2.6, 0.5, 0], [5.6, 2.8, 0.5, 1], [-8.6, -3.6, 0.5, 2]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/tocon", [[-6.9, 2.6, 0.55, 0.6]]));
    t.push(instanciarKit(m.grupo, "03_flores_y_suelo/tronco_caido", [[7.2, 3, 0.6, 2.6]]));
    animalitos(m, t, [["04_animales/conejo", -6.2, 3.4, 0.5, 0.7], ["04_animales/zorro", -11, -2.6, 0.75, 0.9]]);
    pajaros(m, t, ["05_aves_insectos_peces/guacamaya", "05_aves_insectos_peces/ave_amarilla"], [4.6, 6.4, -8]);
    alfombraFlores(m, t, [["hongos", 6, 0.32], ["silvestre", 6, 0.42], ["margarita", 4, 0.4]], 0x5a9e40);
    // animalitos del fondo (los del kit, quietos, que se asoman y respiran)
    const fondo = [];
    [["04_animales/conejo", -4.2, -7.2, 0.6, 0.6], ["04_animales/pato", 4.6, -7.6, 0.55, -0.6], ["04_animales/garza", 10.5, -4.6, 1.3, -1.2]].forEach(function (a) {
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
    motas(m, 40, 0xfff3a3, [-8, 8, 0.4, 4, -6, 2]);
    mariposas(m, 2, [-7, 7, 1.6, 3, -4, -1]);
    // varita de Zeus clavada en una piedra, a un lado del claro
    const piedra = new THREE.Mesh(M.esfera(0.45, 8, 6), M.mat(0xadb5bd, { plano: true }));
    piedra.position.set(3.9, 0.15, -1.6); piedra.scale.set(1.2, 0.6, 1);
    m.grupo.add(piedra);
    const varita = M.crearVarita();
    varita.position.set(3.9, 0.35, -1.6); varita.rotation.z = -0.15;
    m.grupo.add(varita);
    m.varita = varita;
    m.vivos.push(function (dt, r) { if (!varita.userData.activa) varita.userData.estrella.rotation.y = r * 1.2; });
    return Promise.all(t);
}

/** Taller mágico de las transformaciones. */
function construirTaller(m) {
    E.scene.background = new THREE.Color(0x2b1d5e);
    E.scene.fog = new THREE.Fog(0x2b1d5e, 22, 50);
    luces(0xe5dbff, 0x5f3dc4, 1.55, 0xfff4e6);
    const tM = texMadera();
    const piso = suelo(m, tM, 0xffffff, 30);
    piso.material.map.repeat.set(10, 10);
    const tP = texPared();
    const pared = new THREE.Mesh(new THREE.PlaneGeometry(34, 12), new THREE.MeshLambertMaterial({ map: tP }));
    pared.position.set(0, 6, -7.5); m.grupo.add(pared); m.propias.push(tP, pared.geometry, pared.material);
    [-1, 1].forEach(function (s) {
        const lat = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshLambertMaterial({ color: 0x7048e8 }));
        lat.position.set(s * 14, 6, 0); lat.rotation.y = -s * Math.PI / 2;
        m.grupo.add(lat); m.propias.push(lat.geometry, lat.material);
    });
    // máquina al fondo, sobre su tarima
    const maq = M.crearMaquina();
    maq.position.set(0, 0, -3.3);
    m.grupo.add(maq);
    sombra(m.grupo, 2.4, 0, -3.3);
    m.maquina = maq;
    // cinta transportadora bajo los pedestales
    const cinta = new THREE.Mesh(M.cajaRedonda(8.6, 0.2, 1.7, 0.08), M.mat(0x3b2f7a, { brillo: 50 }));
    cinta.position.set(0, 0.1, 0); m.grupo.add(cinta);
    const rayas = [];
    for (let i = 0; i < 16; i++) { const r = new THREE.Mesh(M.caja(0.08, 0.02, 1.5), M.mat(0xffd43b, { emisivo: 0.4 })); r.position.set(-4 + i * 0.53, 0.215, 0); m.grupo.add(r); rayas.push(r); }
    // lámparas del techo
    const lamparas = [];
    [-5, 0, 5].forEach(function (x) {
        const cable = new THREE.Mesh(M.cilindro(0.02, 0.02, 3, 4), M.mat(0x222222)); cable.position.set(x, 8.2, -1.5); m.grupo.add(cable);
        const l = new THREE.Mesh(M.esfera(0.32, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff3bf })); l.position.set(x, 6.6, -1.5); m.grupo.add(l); lamparas.push(l);
        m.propias.push(l.material);
    });
    // estantes laterales con cristales y ruedas
    const cristales = [];
    [[-7.6, -2.2], [7.6, -2.4], [-9.4, 0.6], [9.4, 0.8]].forEach(function (p, i) {
        const est = new THREE.Mesh(M.cajaRedonda(1.6, 2.2, 0.8, 0.1), M.mat(0x5f3dc4, { brillo: 30 }));
        est.position.set(p[0], 1.1, p[1]); m.grupo.add(est);
        for (let k = 0; k < 2; k++) {
            const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshPhongMaterial({ color: FIESTA[(i * 2 + k) % 5], emissive: FIESTA[(i * 2 + k) % 5], emissiveIntensity: 0.5, flatShading: true }));
            c.position.set(p[0] - 0.4 + k * 0.8, 2.55, p[1]); c.scale.y = 1.4; m.grupo.add(c); cristales.push(c);
            m.propias.push(c.geometry, c.material);
        }
        const rueda = new THREE.Mesh(M.toro(0.4, 0.1, 8, 20), M.mat(0xffd43b, { brillo: 60 }));
        rueda.position.set(p[0], 1.1, p[1] + 0.45); m.grupo.add(rueda); cristales.push(rueda);
    });
    const ud = maq.userData;
    m.vivos.push(function (dt, r, rapido) {
        const k = (m.turbo || 0) > 0 ? 7 : (rapido ? 3 : 0.5);
        ud.engranajes.forEach(function (g) { g.rotation.z += g.userData.vel * dt * k; });
        ud.ruedas.forEach(function (w) { w.rotation.y += dt * k * 0.6; });
        ud.luces.forEach(function (l, i) { l.material.emissiveIntensity = 0.35 + (Math.sin(r * (k > 1 ? 9 : 2.2) + i * 1.3) > 0.2 ? 0.7 : 0); });
        ud.ondas.forEach(function (o, i) { o.scale.y = 0.4 + Math.abs(Math.sin(r * (k > 1 ? 8 : 2) + i)) * 1.4; });
        ud.cristales.forEach(function (c, i) { c.rotation.y = r * (0.8 + i * 0.3) * (k > 1 ? 4 : 1); });
        ud.antena.material.emissiveIntensity = 0.4 + Math.abs(Math.sin(r * 3)) * 0.8;
        cristales.forEach(function (c, i) { c.rotation.y = r * 0.6 + i; });
        rayas.forEach(function (ra, i) { ra.position.x = ((i * 0.53 + r * (k > 1 ? 1.2 : 0.15)) % 8.48) - 4.24; });
        lamparas.forEach(function (l, i) { l.material.color.setHSL(0.13, 1, 0.82 + Math.sin(r * 1.5 + i) * 0.06); });
        if (m.turbo > 0) m.turbo -= dt;
    });
    motas(m, 28, 0x9ef0ff, [-7, 7, 0.5, 5, -4, 2]);
    // el frente del taller: alfombra de franjas, cajas apiladas, botes de pintura y engranajes sueltos
    const cA = lienzo(256, 64), gA = cA.getContext("2d");
    ["#f06595", "#fcc419", "#22b8cf", "#7048e8", "#51cf66"].forEach(function (c, i) { gA.fillStyle = c; gA.fillRect(0, i * 12.8, 256, 12.8); });
    gA.fillStyle = "rgba(255,255,255,0.5)"; for (let x = 6; x < 256; x += 16) { gA.beginPath(); gA.arc(x, 32, 2.5, 0, Math.PI * 2); gA.fill(); }
    const tA = texDe(cA);
    const alf = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 2.1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tA }));
    alf.position.set(0, 0.015, 3.3); m.grupo.add(alf); m.propias.push(tA, alf.geometry, alf.material);
    const flecos = new THREE.Mesh(M.caja(8.4, 0.02, 0.12), M.mat(0xfff3bf)); flecos.position.set(0, 0.02, 4.38); m.grupo.add(flecos);
    const flecos2 = flecos.clone(); flecos2.position.z = 2.22; m.grupo.add(flecos2);
    const cajas = [];
    [[-5.6, -1.5, 0, 0xffa94d], [-6.5, -1.1, 0, 0x74c0fc], [-6.0, -1.3, 1, 0xff8787], [5.7, -1.6, 0, 0x8ce99a], [6.6, -1.2, 0, 0xffd43b], [6.15, -1.4, 1, 0xb197fc], [-9.8, -0.6, 0, 0x74c0fc], [10, -0.2, 0, 0xffa94d]].forEach(function (c) {
        const k = new THREE.Mesh(M.cajaRedonda(0.85, 0.85, 0.85, 0.06), M.mat(c[3], { brillo: 15 }));
        k.position.set(c[0], 0.43 + c[2] * 0.85, c[1]); k.rotation.y = azar(-0.4, 0.4); m.grupo.add(k); cajas.push(k);
        const cinta2 = new THREE.Mesh(M.caja(0.87, 0.12, 0.2), M.mat(0xffffff)); cinta2.position.copy(k.position).setY(k.position.y + 0.1); cinta2.rotation.y = k.rotation.y; m.grupo.add(cinta2);
    });
    [[-3.1, 3.3, 0xf06595], [-2.55, 3.7, 0x22b8cf], [2.7, 3.5, 0xfcc419], [3.25, 3.15, 0x51cf66]].forEach(function (b) {
        const bote = new THREE.Mesh(M.cilindro(0.22, 0.2, 0.34, 14), M.mat(0xdee2e6, { brillo: 60 })); bote.position.set(b[0], 0.17, b[1]); m.grupo.add(bote);
        const pin = new THREE.Mesh(M.cilindro(0.2, 0.2, 0.03, 14), M.mat(b[2], { brillo: 40 })); pin.position.set(b[0], 0.345, b[1]); m.grupo.add(pin);
        const go = new THREE.Mesh(M.esfera(0.09, 8, 6), M.mat(b[2], { brillo: 40 })); go.position.set(b[0] + 0.18, 0.3, b[1] + 0.12); go.scale.set(1, 0.5, 1); m.grupo.add(go);
    });
    const sueltos = [];
    [[-1.2, 3.9, 0.24], [1.0, 3.3, 0.2], [-5.6, -0.2, 0.3], [5.7, -0.4, 0.28]].forEach(function (g, i) {
        const e2 = new THREE.Group();
        e2.add(new THREE.Mesh(M.toro(g[2], g[2] * 0.32, 6, 16), M.mat(i % 2 ? 0xffd43b : 0xadb5bd, { brillo: 70 })));
        for (let d = 0; d < 8; d++) { const di = new THREE.Mesh(M.caja(g[2] * 0.32, g[2] * 0.36, g[2] * 0.25), M.mat(i % 2 ? 0xffd43b : 0xadb5bd, { brillo: 70 })); const an = d / 8 * Math.PI * 2; di.position.set(Math.cos(an) * g[2] * 1.3, Math.sin(an) * g[2] * 1.3, 0); di.rotation.z = an; e2.add(di); }
        e2.rotation.x = -Math.PI / 2; e2.position.set(g[0], 0.06, g[1]); m.grupo.add(e2); sueltos.push(e2);
    });
    m.vivos.push(function (dt, r, rapido) {
        // los engranajes del piso giran con la máquina y las cajas brincan cuando el niño acierta
        const k = (m.turbo || 0) > 0 ? 5 : (rapido ? 3 : 0.3);
        sueltos.forEach(function (g, i) { g.rotation.z += dt * k * (i % 2 ? 1 : -1); });
        cajas.forEach(function (c, i) { c.position.y = c.userData.y0 == null ? (c.userData.y0 = c.position.y) : c.userData.y0 + (rapido ? Math.max(0, Math.sin(r * 8 + i)) * 0.15 : 0); });
    });
    return Promise.resolve();
}

/** Mundo final: el parque iluminado con la máquina al fondo, flores, animalitos y globos que suben. */
function construirFinal(m) {
    const p = construirParque(m);
    E.luces.hemi.intensity = 1.6;
    const maq = M.crearMaquina();
    maq.scale.setScalar(0.62);
    maq.position.set(5.6, 0, -4.6);
    maq.rotation.y = -0.35;
    m.grupo.add(maq);
    m.maquina = maq;
    m.vivos.push(function (dt, r) { maq.userData.engranajes.forEach(function (g) { g.rotation.z += g.userData.vel * dt * 4; }); maq.userData.luces.forEach(function (l, i) { l.material.emissiveIntensity = Math.sin(r * 8 + i) > 0 ? 1 : 0.3; }); });
    const cols = ["rojo", "amarillo", "azul", "violeta", "rosa", "naranja"];
    const flores = [];
    [-6.6, -5.6, -4.6, -3.6].forEach(function (x, i) {
        const f = M.crearFlor(["margarita", "tulipan", "campanita"][i % 3], hexDe(cols[i]), 0.9);
        f.position.set(x, 0, -2.2 + (i % 2) * 0.4); m.grupo.add(f); flores.push(f);
        f.userData.abrir(0);
    });
    const animales = [];
    [["conejo", -4.3], ["oso", -2.9], ["zorro", 2.9], ["pato", 4.3]].forEach(function (a, i) {
        const an = M.crearAnimal(a[0]);
        an.position.set(a[1], 0, 2.3);
        an.scale.setScalar(0.85);
        m.grupo.add(an); animales.push(an);
        sombra(m.grupo, 0.5, a[1], 2.3);
    });
    const globos = [];
    for (let i = 0; i < 9; i++) {
        const g = M.crearGlobo(hexDe(FIESTA_IDS[i % FIESTA_IDS.length]));
        g.position.set(azar(-6, 6), azar(-3, 0), azar(-3, -1));
        g.userData.vel = azar(0.6, 1.1);
        m.grupo.add(g); globos.push(g);
        m.piezasPropias = (m.piezasPropias || []).concat([g.userData.cuerpo.material]);
    }
    m.vivos.push(function (dt, r) {
        flores.forEach(function (f, i) { f.userData.abrir(clamp01((r - (m.t0 || 0)) * 0.6 - i * 0.15)); f.userData.cabeza.rotation.y = r * 0.8; });
        animales.forEach(function (a, i) { a.userData.raiz.position.y = Math.max(0, Math.sin(r * 5 + i * 1.4)) * 0.35; a.userData.raiz.rotation.y = Math.sin(r * 2 + i) * 0.4; });
        globos.forEach(function (g, i) {
            g.position.y += dt * g.userData.vel;
            g.position.x += Math.sin(r + i) * dt * 0.2;
            if (g.position.y > 9) { g.position.y = -1.5; g.position.x = azar(-6, 6); }
        });
    });
    m.t0 = E.reloj;
    return p;
}
const FIESTA_IDS = ["rojo", "amarillo", "azul", "verde", "naranja", "violeta", "rosa"];

const CONSTRUIR = { globos: construirParque, flores: construirJardin, animales: construirBosque, formas: construirTaller, final: construirFinal };

function liberarMundo(m) {
    if (!m) return;
    E.raiz.remove(m.grupo);
    m.grupo.traverse(function (o) {
        if (o.isInstancedMesh && o.userData.compartido) { o.dispose(); return; }
    });
    m.propias.forEach(function (x) { if (x && x.dispose) x.dispose(); });
    (m.piezasPropias || []).forEach(function (x) { if (x && x.dispose) x.dispose(); });
}

// ------------------------------------------------------------------ piezas del ítem (lo que el niño mira y toca)

function crearPieza(nivel, o, i, item) {
    const n = item.cantidad, pu = puesto(n, i, item.disposicion);
    const g = new THREE.Group();
    g.position.set(pu.x, 0, pu.z);
    E.mundo.grupo.add(g);
    const pz = { puesto: i, grupo: g, obj: null, ud: null, base: new THREE.Vector3(pu.x, 0, pu.z), wob: 0, salto: 0, fase: Math.random() * 6, propias: [], escala: 1, lev: 0, extra: {} };
    if (nivel === "globos") {
        const ped = M.crearPedestal([0xffc9de, 0xc5f6fa, 0xfff3bf, 0xd3f9d8][i % 4]);
        g.add(ped);
        sombra(g, 0.6, 0, 0);
        const globo = M.crearGlobo(hexDe(o.color));
        globo.position.set(0, 2.35 + pu.h * 1.3, 0);
        g.add(globo);
        const cuerda = new THREE.Mesh(M.cilindro(0.012, 0.012, 1, 4), M.mat(0xf8f9fa));
        g.add(cuerda);
        pz.obj = globo; pz.ud = globo.userData; pz.extra.cuerda = cuerda; pz.alturaObj = globo.position.y;
        pz.propias.push(globo.userData.cuerpo.material);
    } else if (nivel === "flores") {
        const mac = M.crearMacizo();
        g.add(mac);
        const flor = M.crearFlor(o.especie || "margarita", hexDe(o.color), 0.95 + pu.h * 0.9);
        flor.scale.setScalar(1.25);
        g.add(flor);
        sombra(g, 0.55, 0, 0.1);
        pz.obj = flor; pz.ud = flor.userData; pz.alturaObj = 0;
        pz.propias.push(flor.userData.petalos[0].material);
        flor.userData.abrir(0.2);
    } else if (nivel === "animales") {
        const h = 0.28 + pu.h * 0.6;
        const toc = M.crearTocon(h);
        g.add(toc);
        sombra(g, 0.75, 0, 0);
        const an = M.crearAnimal(o.id);
        an.position.y = h;
        an.scale.setScalar(1.05);
        g.add(an);
        pz.obj = an; pz.ud = an.userData; pz.alturaObj = h;
        Object.keys(an.userData.accesorios).forEach(function (k) { if (an.userData.accesorios[k].userData.mat) pz.propias.push(an.userData.accesorios[k].userData.mat); });
        if (o.collar) an.userData.ponerAccesorio("collar", hexDe(o.collar), true);
    } else {
        const h = 0.34 + pu.h * 0.7;
        const b = M.crearBaseTaller(h, [0x66d9ff, 0xffd43b, 0xf783ac, 0x69db7c][i % 4]);
        g.add(b);
        sombra(g, 0.7, 0, 0, 0.21);
        const f = M.crearForma(o.id, hexDe(o.color));
        f.position.y = h;
        g.add(f);
        pz.obj = f; pz.ud = f.userData; pz.alturaObj = h; pz.extra.base = b;
        pz.propias.push(f.userData.cuerpo.material);
    }
    pz.colorBase = o.color;
    g.scale.setScalar(0.001);
    return pz;
}

/** Centro de la pieza en el mundo (para tocarla y para la mano de la demo). */
function centroPieza(pz, v) {
    pz.obj.updateWorldMatrix(true, false);
    return (v || new THREE.Vector3()).copy(pz.ud.centro).applyMatrix4(pz.obj.matrixWorld);
}

function actualizarPiezas(dt) {
    const r = E.reloj;
    E.piezas.forEach(function (pz) {
        pz.wob = Math.max(0, pz.wob - dt * 1.6);
        pz.salto = Math.max(0, pz.salto - dt * 1.8);
        const brinco = Math.abs(Math.sin(pz.salto * Math.PI * 2)) * pz.salto * 0.7;
        const tembla = Math.sin(r * 22) * pz.wob * 0.28;
        if (E.mundoId === "globos") {
            const gl = pz.obj;
            if (!pz.volando) {
                gl.position.x = Math.sin(r * 0.9 + pz.fase) * 0.07;
                gl.position.y = pz.alturaObj + Math.sin(r * 1.3 + pz.fase) * 0.09 + brinco;
                gl.rotation.z = Math.sin(r * 1.1 + pz.fase) * 0.06 + tembla;
            }
            // cuerda del pedestal al nudo
            const c = pz.extra.cuerda;
            V1.set(0, 0.62, 0); V2.copy(gl.position);
            const largo = V1.distanceTo(V2);
            c.position.copy(V1).lerp(V2, 0.5);
            c.scale.set(1, largo, 1);
            c.quaternion.setFromUnitVectors(V3.set(0, 1, 0), V2.sub(V1).normalize());
            c.visible = gl.visible && gl.scale.x > 0.05;
        } else if (E.mundoId === "flores") {
            pz.obj.rotation.z = Math.sin(r * 1.2 + pz.fase) * 0.04 + tembla * 0.6;
            pz.obj.position.y = brinco * 0.5;
            if (!pz.regando && !pz.girando) pz.ud.cabeza.rotation.y = Math.sin(r * 0.5 + pz.fase) * 0.3;
        } else if (E.mundoId === "animales") {
            const ud = pz.ud;
            ud.raiz.position.y = brinco + Math.max(0, Math.sin(r * 2 + pz.fase)) * 0.02;
            ud.raiz.rotation.z = tembla * 0.7;
            ud.raiz.scale.y = 1 + Math.sin(r * 2.6 + pz.fase) * 0.015 - pz.wob * Math.abs(Math.sin(r * 16)) * 0.08;
            ud.cabeza.rotation.y = Math.sin(r * 0.7 + pz.fase) * 0.25;
            ud.orejas.forEach(function (o, k) { o.rotation.x = Math.sin(r * 3 + k + pz.fase) * 0.06 + pz.wob * Math.sin(r * 20 + k) * 0.3; });
            if (Math.sin(r * 0.9 + pz.fase * 3) > 0.985) ud.ojos.forEach(function (o) { o.scale.y = 0.15; }); else ud.ojos.forEach(function (o) { o.scale.y = 1.2; });
        } else if (E.mundoId === "formas") {
            if (!pz.volando) {
                pz.obj.rotation.y += dt * (0.5 + pz.wob * 8);
                pz.obj.position.y = pz.alturaObj + brinco + pz.lev;
            }
            pz.extra.base.userData.anillo.material.emissiveIntensity = E.seleccion === pz.puesto ? 1.2 + Math.sin(r * 8) * 0.5 : 0.9;
        }
    });
}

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
    const tope = TOPE[E.mundoId] || 4;
    const alto = tope - SUELO_VISTA;
    const tv = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dw = ANCHO_VISTA / (tv * asp), dh = (alto / 2) / tv;
    const d = Math.max(dw, dh) * 1.04;
    const cy = (tope + SUELO_VISTA) / 2;
    E.encuadre.mira.set(0, cy, 0.3);
    E.encuadre.pos.set(0, cy + Math.sin(ELEVA) * d, 0.3 + Math.cos(ELEVA) * d);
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
    const u = suave(E.camIntro);
    E.camera.position.copy(E.encuadre.pos);
    E.camera.position.y += u * 3;
    E.camera.position.z += u * 5;
    E.camera.position.x += u * -2;
    if (!reducido) { E.camera.position.x += Math.sin(E.reloj * 0.21) * 0.06; E.camera.position.y += Math.sin(E.reloj * 0.29) * 0.04; }
    if (E.mundoId === "final") { E.camera.position.x += Math.sin(E.reloj * 0.35) * 1.2; }
    E.camera.lookAt(E.encuadre.mira);
}
/** Punto del mundo → píxeles de la ventana (clientX/clientY). */
function aPantalla(v) {
    const r = E.renderer.domElement.getBoundingClientRect();
    V3.copy(v).project(E.camera);
    return { x: r.left + (V3.x + 1) / 2 * r.width, y: r.top + (1 - V3.y) / 2 * r.height, frente: V3.z < 1 };
}
const VP = new THREE.Vector3();
function pxPorUnidad(v) {
    const a = aPantalla(v), b = aPantalla(VP.set(v.x + 1, v.y, v.z));
    return Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
}

// ------------------------------------------------------------------ gestos (Pointer Events + demo con punteros simulados)

/** Pieza bajo el dedo: la más cercana a su centro en pantalla, con un radio generoso (niños de 3-4 años). */
function elegirPieza(x, y) {
    let mejor = -1, md = Infinity;
    E.piezas.forEach(function (pz) {
        const c = centroPieza(pz, V1);
        const p = aPantalla(c);
        const rad = Math.max(78, pz.ud.radio * pxPorUnidad(c) * 1.35);
        const d = Math.hypot(p.x - x, p.y - y) / rad;
        if (d < 1 && d < md) { md = d; mejor = pz.puesto; }
    });
    return mejor;
}
function pieza(i) { return E.piezas.find(function (p) { return p.puesto === i; }) || null; }
function puedeTocar(demo) { return demo ? E.demoActivo : (E.entradaOn && !E.ocupado && !E.demoActivo); }

function chispaToque(x, y) {
    // el fondo responde al toque: chispas en el suelo bajo el dedo
    const r = E.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    RAYO.setFromCamera(ndc, E.camera);
    const p = RAYO.ray.intersectPlane(PLANO_SUELO, V2);
    if (p) destellos(p.setY(0.3), 0xffffff, 6, 1.4);
}
const RAYO = new THREE.Raycaster(), PLANO_SUELO = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function abajo(x, y, id, demo) {
    if (!puedeTocar(demo)) return;
    if (E.ptr && E.ptr.id !== id) return;
    E.idle = 0;
    const gesto = E.gesto;
    let k = elegirPieza(x, y);
    // deslizar: si ya había uno elegido y ahora se toca la máquina, se lanza ese
    if (gesto === "deslizar" && k < 0 && E.seleccion >= 0 && cercaDeMaquina(x, y)) { lanzar(E.seleccion, demo); E.seleccion = -1; return; }
    if (k < 0) { if (!demo) chispaToque(x, y); return; }
    son("toque");
    E.ptr = { id: id, puesto: k, x0: x, y0: y, x: x, y: y, t: 0, dist: 0, prog: 0, hecho: false, demo: !!demo };
    if (gesto === "tocar") { E.ptr.hecho = true; decidir(k, demo); E.ptr = null; return; }
    if (gesto === "mantener") empezarRiego(k);
    if (gesto === "deslizar") { const pz = pieza(k); pz.lev = 0; }
}
function mover(x, y, id) {
    const p = E.ptr;
    if (!p || p.id !== id || p.hecho) return;
    const dx = x - p.x, dy = y - p.y;
    p.x = x; p.y = y;
    if (E.gesto === "frotar") {
        if (elegirPieza(x, y) === p.puesto) {
            p.dist += Math.hypot(dx, dy);
            if (Math.random() < 0.35) { son("frote"); const pz = pieza(p.puesto); destellos(centroPieza(pz, V1), 0xfff3bf, 2, 1, true); }
            avanceFrote(p);
        }
    } else if (E.gesto === "deslizar") {
        const pz = pieza(p.puesto);
        const k = 1 / pxPorUnidad(centroPieza(pz, V1));
        pz.lev = Math.max(0, Math.min(1.4, (p.y0 - y) * k));
        pz.obj.position.x = Math.max(-0.6, Math.min(0.6, (x - p.x0) * k));
    } else if (E.gesto === "mantener") {
        if (elegirPieza(x, y) !== p.puesto) cortarRiego(true);
    }
}
function arriba(x, y, id) {
    const p = E.ptr;
    if (!p || p.id !== id) return;
    E.ptr = null;
    if (p.hecho) return;
    if (E.gesto === "mantener") {
        cortarRiego(false, p);
        if (p.t < 0.4 && !p.demo) emitir("pista", { gesto: "mantener" });
    } else if (E.gesto === "frotar") {
        const pz = pieza(p.puesto);
        if (p.dist < 25 && !p.demo) { emitir("pista", { gesto: "frotar" }); pz.salto = 0.5; }
        if (p.puesto === E.item.cambia) volverAccesorio(pz, p.prog);
    } else if (E.gesto === "deslizar") {
        const pz = pieza(p.puesto);
        const sube = p.y0 - y, movio = Math.hypot(x - p.x0, y - p.y0);
        if (sube > 55 || cercaDeMaquina(x, y)) { lanzar(p.puesto, p.demo); E.seleccion = -1; return; }
        // vuelve a su lugar
        const l0 = pz.lev, x0 = pz.obj.position.x;
        animar(0.35, function (u) { pz.lev = l0 * (1 - suave(u)); pz.obj.position.x = x0 * (1 - suave(u)); });
        if (movio < 14) { E.seleccion = p.puesto; pz.salto = 0.6; son("boing"); if (!p.demo) emitir("pista", { gesto: "deslizar" }); }
    }
}
function enlazarEntrada(c) {
    c.style.touchAction = "none";
    c.addEventListener("pointerdown", function (ev) {
        if (ev.isPrimary === false || (ev.button != null && ev.button > 0)) return;
        ev.preventDefault();
        try { c.setPointerCapture(ev.pointerId); } catch (e) { /* sintético */ }
        abajo(ev.clientX, ev.clientY, ev.pointerId, false);
    }, { passive: false });
    c.addEventListener("pointermove", function (ev) { if (E.ptr && !E.ptr.demo) { ev.preventDefault(); mover(ev.clientX, ev.clientY, ev.pointerId); } }, { passive: false });
    const fin = function (ev) { if (E.ptr && !E.ptr.demo) arriba(ev.clientX, ev.clientY, ev.pointerId); };
    c.addEventListener("pointerup", fin);
    c.addEventListener("pointercancel", fin);
    c.addEventListener("lostpointercapture", fin);
    window.addEventListener("blur", function () { if (E.ptr && !E.ptr.demo) arriba(E.ptr.x, E.ptr.y, E.ptr.id); });
}

// ---------- decisión común

function decidir(k, demo) {
    const res = R().evaluar(E.item, k);
    if (res === "acierto") {
        E.ocupado = true;
        const anim = celebrarPieza(k);
        E.animAcierto = anim;
        emitir(demo ? "demoAcierto" : "correcto", { puesto: k, anim: anim });
    } else {
        errorPieza(k);
        emitir(demo ? "demoError" : "incorrecto", { puesto: k, item: E.item });
    }
}

// ---------- mantener (regar)

function empezarRiego(k) {
    const pz = pieza(k), m = E.mundo;
    if (!pz || !m.regadera) return;
    pz.regando = true;
    m.regadera.userData.ocupada = true;
    m.regadera.userData.destino = k;
}
function cortarRiego(fuera, pp) {
    const m = E.mundo, p = pp || E.ptr;
    E.piezas.forEach(function (pz) { pz.regando = false; });
    if (m && m.regadera) m.regadera.userData.ocupada = false;
    // soltó (o se salió de la flor) antes de terminar: la flor vuelve poco a poco a su color nuevo
    if (p && !p.hecho && E.item && p.puesto === E.item.cambia && p.prog > 0 && !E.ocupado) {
        const pz = pieza(p.puesto), desde = p.prog;
        animar(0.6, function (u) { if (!E.ocupado) colorRiego(pz, desde * (1 - u)); });
    }
    if (fuera && p) p.hecho = true;
}
function colorRiego(pz, prog) {
    pz.ud.teñir(COL.set(hexDe(E.item.cambio.despues)).lerp(COL2.set(hexDe(E.item.cambio.antes)), suave(prog)).getHex());
    pz.ud.abrir(0.2 + 0.8 * prog);
}
function actualizarRiego(dt) {
    const m = E.mundo;
    if (!m || !m.regadera) return;
    const reg = m.regadera, p = E.ptr;
    if (reg.userData.ocupada && p && !p.hecho) {
        const pz = pieza(p.puesto);
        const c = centroPieza(pz, V1);
        // la regadera vuela sobre la flor y se inclina
        reg.position.lerp(V2.set(c.x - 0.75, c.y + 1.25, c.z + 0.2), Math.min(1, dt * 7));
        reg.rotation.z = lerp(reg.rotation.z, -0.75, Math.min(1, dt * 6));
        p.t += dt;
        if (Math.random() < dt * 22) {
            const b = V3.copy(reg.userData.boca).applyMatrix4(reg.matrixWorld);
            CH.emitir({ p: b, v: [azar(0.2, 0.7), azar(-0.4, 0.2), azar(-0.2, 0.2)], color: 0x74c0fc, vida: 0.7, grav: 6 });
        }
        if (Math.floor(p.t * 3) !== Math.floor((p.t - dt) * 3)) son("riego");
        if (p.puesto !== E.item.cambia) {
            if (p.t > 0.45) { p.hecho = true; cortarRiego(false); decidir(p.puesto, p.demo); }
        } else {
            p.prog = Math.min(1, p.prog + dt / 1.15);
            colorRiego(pz, p.prog);
            if (p.prog >= 1) { p.hecho = true; cortarRiego(false); decidir(p.puesto, p.demo); }
        }
    } else {
        reg.position.lerp(m.regaderaCasa, Math.min(1, dt * 3));
        reg.rotation.z = lerp(reg.rotation.z, 0, Math.min(1, dt * 4));
    }
}

// ---------- frotar (quitar la magia)

function avanceFrote(p) {
    const pz = pieza(p.puesto);
    if (p.puesto !== E.item.cambia) {
        if (p.dist > 110) { p.hecho = true; decidir(p.puesto, p.demo); }
        return;
    }
    p.prog = Math.min(1, p.dist / 320);
    mostrarCambioAnimal(pz, 1 - p.prog);
    if (p.prog >= 1) { p.hecho = true; decidir(p.puesto, p.demo); }
}
/** u = 1: el cambio entero; 0: sin cambio (accesorio encogido, collar con su color de antes). */
function mostrarCambioAnimal(pz, u) {
    const c = E.item.cambio;
    if (c.tipo === "collar") {
        pz.ud.ponerAccesorio("collar", COL.set(hexDe(c.antes)).lerp(COL2.set(hexDe(c.despues)), u).getHex(), true);
        return;
    }
    const a = pz.ud.accesorios[c.tipo];
    if (!a) return;
    a.visible = u > 0.02;
    const k = Math.max(0.001, 0.25 + 0.75 * u);
    // las manchas se encogen cada una en su sitio; los demás accesorios, desde su anclaje (cabeza o cuello)
    if (c.tipo === "manchas") a.children.forEach(function (ch) { ch.scale.set(k, k, 0.45 * k); });
    else a.scale.setScalar(k);
}
function volverAccesorio(pz, desde) {
    if (E.ocupado || !E.item) return;
    // si se dejó de frotar a medias, la magia vuelve a aparecer
    animar(0.5, function (u) { mostrarCambioAnimal(pz, lerp(1 - desde, 1, suave(u))); });
}

// ---------- deslizar (a la máquina)

function cercaDeMaquina(x, y) {
    const m = E.mundo;
    if (!m || !m.maquina) return false;
    const b = aPantalla(V1.copy(m.maquina.userData.boca).applyMatrix4(m.maquina.matrixWorld));
    return Math.hypot(b.x - x, b.y - y) < 150;
}
function lanzar(k, demo) {
    const pz = pieza(k), m = E.mundo;
    if (!pz || !m.maquina || E.ocupado) return;
    E.ocupado = true;
    son("whoosh");
    const ok = R().evaluar(E.item, k) === "acierto";
    const boca = V1.copy(m.maquina.userData.boca).applyMatrix4(m.maquina.matrixWorld);
    const a = centroPieza(pz, new THREE.Vector3());
    const local = pz.grupo.worldToLocal(boca.clone());
    const inicio = pz.obj.position.clone();
    const yBase = pz.alturaObj;
    pz.volando = true;
    const fin = new THREE.Vector3(local.x, local.y - pz.ud.alto * 0.5, local.z);
    if (ok) {
        // entra al embudo, la máquina lo procesa y vuelve arreglado
        const anim = animar(0.75, function (u) {
            const e = suave(u);
            pz.obj.position.set(lerp(inicio.x, fin.x, e), lerp(inicio.y + pz.lev, fin.y, e) + Math.sin(e * Math.PI) * 1.2, lerp(inicio.z, fin.z, e));
            pz.obj.scale.setScalar(pz.escala * (1 - 0.7 * e));
        }).then(function () {
            pz.obj.visible = false;
            m.turbo = 1.6; son("maquina");
            m.maquina.userData.bocaLuz.material = M.mat(0xffd43b, { emisivo: 1 });
            return sleep(1300);
        }).then(function () {
            restaurarForma(pz, true);
            pz.obj.visible = true;
            destellos(boca, null, 18, 2.6, true);
            m.maquina.userData.bocaLuz.material = M.mat(0x9ef0ff, { emisivo: 0.9 });
            return animar(0.8, function (u) {
                const e = suave(u);
                pz.obj.position.set(lerp(fin.x, 0, e), lerp(fin.y, yBase, e) + Math.sin(e * Math.PI) * 1.4, lerp(fin.z, 0, e));
                pz.obj.scale.setScalar(lerp(0.3, 1, e));
            });
        }).then(function () {
            pz.volando = false; pz.lev = 0; pz.escala = 1; pz.salto = 1;
            confeti(V2.set(pz.base.x, yBase + 1, pz.base.z), 40, 0.6);
            son("acierto");
        });
        E.animAcierto = anim;
        emitir(demo ? "demoAcierto" : "correcto", { puesto: k, anim: anim });
    } else {
        // sube hacia la máquina, la tapa se ilumina suave y rebota a su lugar girando
        const tapa = m.maquina.userData.tapa;
        const medio = inicio.clone().lerp(fin, 0.72);
        const anim = animar(0.5, function (u) {
            const e = suave(u);
            pz.obj.position.set(lerp(inicio.x, medio.x, e), lerp(inicio.y + pz.lev, medio.y, e), lerp(inicio.z, medio.z, e));
        }).then(function () {
            tapa.material.opacity = 0.85; tapa.material.emissiveIntensity = 0.6;
            son("error", "clic");
            return animar(0.7, function (u) {
                const e = suave(u);
                pz.obj.position.set(lerp(medio.x, 0, e), lerp(medio.y, yBase, e) + Math.sin(e * Math.PI) * 0.6, lerp(medio.z, 0, e));
                pz.obj.rotation.y += 0.35;
            });
        }).then(function () {
            pz.volando = false; pz.lev = 0; pz.wob = 0.6;
            animar(0.6, function (u) { tapa.material.opacity = 0.85 * (1 - u); tapa.material.emissiveIntensity = 0.6 * (1 - u); });
            E.ocupado = false;
        });
        emitir(demo ? "demoError" : "incorrecto", { puesto: k, item: E.item, anim: anim });
    }
}
function restaurarForma(pz, inmediato) {
    const c = E.item.cambio;
    if (c.tipo === "color") pz.ud.teñir(hexDe(c.antes));
    pz.ud.cuerpo.scale.set(1, 1, 1);
    pz.escala = 1;
    pz.obj.scale.setScalar(1);
}

// ------------------------------------------------------------------ reacciones

function errorPieza(k) {
    const pz = pieza(k);
    if (!pz) return;
    pz.wob = 1;
    tinte(0xffa94d);
    if (E.mundoId === "globos") son("error", "goma");
    else if (E.mundoId === "animales") { son("error", "risita"); pz.salto = 0.4; }
    else if (E.mundoId === "flores") son("error", "hoja");
    // el animal o la flor se calma enseguida; la entrada sigue abierta (se reintenta el mismo ítem)
}

/** Acierto: animación propia de cada nivel; devuelve la Promise que el flujo espera. */
function celebrarPieza(k) {
    const pz = pieza(k), it = E.item;
    tinte(0x69db7c);
    son("acierto");
    const c = centroPieza(pz, new THREE.Vector3());
    if (E.mundoId === "globos") {
        // salta, explota suave en confeti y vuelve con su color de antes
        pz.salto = 1;
        return sleep(550).then(function () {
            son("pop");
            confeti(c, 70, 0.5, 0.9);
            destellos(c, null, 20, 2.6, true);
            return animar(0.14, function (u) { pz.obj.scale.setScalar(1 + u * 0.25); });
        }).then(function () {
            pz.obj.scale.setScalar(0.001);
            return sleep(500);
        }).then(function () {
            pz.ud.teñir(hexDe(it.cambio.antes));
            son("aparece", 1);
            return animar(0.7, function (u) { pz.obj.scale.setScalar(Math.max(0.001, elastico(u))); });
        }).then(function () { destellos(c, 0xffd43b, 14, 2, true); });
    }
    if (E.mundoId === "flores") {
        pz.girando = true;
        pz.ud.teñir(hexDe(it.cambio.antes));
        const b = E.mundo.mariposas[0];
        if (b) b.userData.guiada = true;
        return animar(1.4, function (u) {
            pz.ud.cabeza.rotation.y = suave(u) * Math.PI * 4;
            pz.ud.abrir(1);
            if (b) { const a = u * Math.PI * 4; b.position.set(c.x + Math.cos(a) * 1, c.y + 0.6 + Math.sin(u * Math.PI) * 0.6, c.z + Math.sin(a) * 0.8); b.lookAt(V1.set(c.x + Math.cos(a + 0.4) * 1, b.position.y, c.z + Math.sin(a + 0.4) * 0.8)); b.userData.der.rotation.z = Math.sin(u * 60); b.userData.izq.rotation.z = -Math.sin(u * 60); }
            if (Math.random() < 0.4) destellos(c, null, 2, 1.6, true);
        }).then(function () { pz.girando = false; if (b) b.userData.guiada = false; destellos(c, null, 22, 2.4, true); });
    }
    if (E.mundoId === "animales") {
        mostrarCambioAnimal(pz, 0);
        if (it.cambio.tipo !== "collar") { const a = pz.ud.accesorios[it.cambio.tipo]; if (a) a.visible = false; }
        destellos(c, 0xffd43b, 26, 2.8, true);
        if (E.mundo.varita) E.mundo.varita.userData.estrella.rotation.y += 6;
        pz.salto = 1;
        return animar(1.2, function (u) { pz.ud.raiz.rotation.y = suave(u) * Math.PI * 2; }).then(function () { pz.ud.raiz.rotation.y = 0; });
    }
    return Promise.resolve();
}

function tinte(hex) { E.tinte = { color: new THREE.Color(hex), t: 2.2 }; }
function actualizarLuz(dt) {
    const L = E.luces;
    if (!L.base) return;
    let k = 0;
    if (E.tinte) { E.tinte.t -= dt; k = Math.min(1, E.tinte.t / 0.6) * 0.45; if (E.tinte.t <= 0) E.tinte = null; }
    L.hemi.color.copy(L.base.cielo);
    if (k > 0) L.hemi.color.lerp(E.tinte.color, k);
    L.hemi.intensity = L.base.i * (1 - (E.oscuro || 0) * 0.45) + (E.fiesta > 0 ? Math.sin(E.reloj * 10) * 0.15 : 0);
}

// ------------------------------------------------------------------ fases del ítem

function limpiarPiezas() {
    E.piezas.forEach(function (pz) {
        if (pz.grupo.parent) pz.grupo.parent.remove(pz.grupo);
        pz.propias.forEach(function (m) { if (m && m.dispose) m.dispose(); });
    });
    E.piezas = [];
    E.seleccion = -1;
}

/** Coloca y presenta los objetos del ítem (aparecen uno a uno con brillo). */
async function presentar(item) {
    limpiarPiezas();
    E.item = item;
    E.ocupado = false;
    E.gesto = gestoDe(item.nivel);
    const lista = item.objetos.map(function (o, i) { return crearPieza(item.nivel, o, i, item); });
    E.piezas = lista;
    for (let i = 0; i < lista.length; i++) {
        const pz = lista[i];
        son("aparece", i);
        destellos(V1.copy(pz.base).setY(1.2), null, 10, 2, true);
        animar(0.7, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, elastico(u))); });
        if (E.mundoId === "flores") animar(1.6, function (u) { pz.ud.abrir(0.2 + 0.8 * Math.sin(u * Math.PI) * 0.9 + 0.1 * u); });
        await sleep(260);
    }
    await sleep(500);
}
function gestoDe(nivel) {
    const r = (E.cfg.retos || []).find(function (x) { return x.id === nivel; });
    return (r && r.gesto) || "tocar";
}
/** Resalta la pieza i (cuando la voz la nombra). */
function resaltar(i) {
    const pz = pieza(i);
    if (!pz) return;
    pz.salto = 0.55;
    son("nombra", i);
    destellos(centroPieza(pz, V1), 0xffffff, 8, 1.4, true);
}

/** Efecto mágico: tapa los objetos ~ocultarMs, aplica el cambio en el momento tapado y se va. */
async function magia(item) {
    const mg = MAGIA[item.nivel] || MAGIA.globos;
    const oc = Math.max(1200, Number(E.cfg.juego && E.cfg.juego.ocultarMs) || 2000) / 1000;
    const n = item.cantidad;
    NUBE.malla.material.color.set(mg.color);
    NUBE.malla.material.emissive.set(mg.emisivo);
    prepararNubes(mg.modo);
    NUBE.u = 0;
    NUBE.activa = true;
    NUBE.malla.visible = true;
    const m = E.mundo;
    son(mg.sonido);
    // preludio propio de cada mundo
    if (item.nivel === "flores") {
        E.oscuro = 1;
        const b = m.mariposas[0];
        if (b) b.userData.guiada = true;
        m.guia = b;
    } else if (item.nivel === "animales" && m.varita) {
        m.varita.userData.activa = true;
        const v = m.varita;
        animar(0.9, function (u) { v.position.y = 0.35 + Math.sin(u * Math.PI) * 1.6; v.rotation.z = -0.15 + Math.sin(u * Math.PI * 3) * 0.6; v.userData.estrella.rotation.y = u * 20; }).then(function () { v.userData.activa = false; });
        destellos(V1.set(3.9, 2.2, -1.6), 0xffd43b, 20, 3, true);
        await sleep(500);
    } else if (item.nivel === "formas") {
        m.turbo = oc + 1.6;
        m.haz = m.haz || crearHaz(m);
        m.haz.visible = true;
    }
    const total = oc + 1.4;      // entrada (≈0,3) + tapado (oc) + salida
    let cambiado = false;
    await animar(total, function (u) {
        NUBE.u = u;
        if (item.nivel === "flores" && m.guia) {
            const x = lerp(-7, 7, u);
            m.guia.position.set(x, 1.6 + Math.sin(u * 20) * 0.4, 1.4);
            m.guia.lookAt(V1.set(x + 1, m.guia.position.y, 1.4));
            m.guia.userData.der.rotation.z = Math.sin(u * 90); m.guia.userData.izq.rotation.z = -Math.sin(u * 90);
            if (Math.random() < 0.5) ES.emitir({ p: m.guia.position, v: [azar(-0.3, 0.3), azar(-0.6, 0), azar(-0.3, 0.3)], color: 0xffd6ec, vida: 1.2, grav: 0.4 });
        }
        if (item.nivel === "formas" && m.haz) m.haz.position.x = lerp(-5.5, 5.5, clamp01(u / 0.35));
        if (Math.random() < 0.35 && !E.menosEfectos) ES.emitir({ p: V2.set(azar(-4, 4), azar(0.5, 3), 1.6), v: [azar(-0.5, 0.5), azar(0.2, 1), 0.3], color: mg.estrellas, vida: 1.1, grav: 0 });
        if (!cambiado && u > 0.42) { cambiado = true; aplicarCambio(item); }
    });
    NUBE.activa = false;
    NUBE.malla.visible = false;
    NUBE.caras.forEach(function (c) { c.visible = false; });
    E.oscuro = 0;
    if (m.guia) { m.guia.userData.guiada = false; m.guia = null; }
    if (m.haz) m.haz.visible = false;
    son("revela");
    E.piezas.forEach(function (pz) { destellos(centroPieza(pz, V1), mg.estrellas, 5, 1.2, true); });
}
function crearHaz(m) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 1.8), new THREE.MeshBasicMaterial({ color: 0x9ef0ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    h.position.set(-5.5, 2.1, 0.2);
    m.grupo.add(h); m.propias.push(h.geometry, h.material);
    return h;
}
/** El cambio del ítem (en el momento en que la magia tapa los objetos). */
function aplicarCambio(item) {
    const pz = pieza(item.cambia), c = item.cambio;
    if (!pz) return;
    if (item.nivel === "globos" || item.nivel === "flores") { pz.ud.teñir(hexDe(c.despues)); if (pz.ud.abrir) pz.ud.abrir(0.2); return; }
    if (item.nivel === "animales") {
        if (c.tipo === "collar") pz.ud.ponerAccesorio("collar", hexDe(c.despues), true);
        else pz.ud.ponerAccesorio(c.tipo, hexDe(c.color), true);
        return;
    }
    if (c.tipo === "forma") { const f = (E.cfg.juego.formas || {})[pz.ud.id] || { escala: [1, 1.5, 1] }; pz.ud.cuerpo.scale.set(f.escala[0], f.escala[1], f.escala[2]); }
    else if (c.tipo === "tamano") { const t = (E.cfg.juego.tamanos || {})[c.valor] || { k: 1.5 }; pz.escala = t.k; pz.obj.scale.setScalar(t.k); }
    else pz.ud.teñir(hexDe(c.despues));
}

/** Los objetos se van (al pasar al ítem siguiente). */
async function retirar() {
    const lista = E.piezas.slice();
    lista.forEach(function (pz, i) { setTimeout(function () { animar(0.35, function (u) { pz.grupo.scale.setScalar(Math.max(0.001, 1 - suave(u))); }); }, i * 80); });
    await sleep(520 + lista.length * 80);
    limpiarPiezas();
    E.item = null;
}

/** Pista visual: cada objeto late por turno con un anillo de luz (no señala la respuesta). */
function ayuda() {
    E.piezas.forEach(function (pz, i) {
        setTimeout(function () { if (!pz.grupo.parent) return; pz.salto = 0.45; destellos(centroPieza(pz, V1), 0xfff3bf, 8, 1.2, true); son("nombra", i); }, i * 450);
    });
}

/** Cierre del nivel: todo el mundo se acelera, confeti y estrellas. */
function celebrarNivel() {
    E.fiesta = 3;
    son("insignia");
    confeti(V1.set(0, 3.5, 0), 120, 3, 1.1);
    E.piezas.forEach(function (pz, i) { setTimeout(function () { pz.salto = 1; destellos(centroPieza(pz, V2), null, 14, 2.4, true); }, i * 160); });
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
        for (let i = 0; i < item.cantidad && vivo(); i++) { resaltar(i); await sleep(520); }
        await sleep(item.observarMs || 2200);
        if (!vivo()) return;
        await magia(item);
        if (!vivo()) return;
        await sleep(600);
        // primero se equivoca una vez
        const malo = (item.cambia + 1) % item.cantidad;
        await gestoDemo(malo, mano, vivo);
        if (!vivo()) return;
        await sleep(1300);
        while (E.ocupado && vivo()) await sleep(100);
        // después hace el gesto completo con el que cambió
        await gestoDemo(item.cambia, mano, vivo);
        if (!vivo()) return;
        await sleep(300);
        await Promise.race([E.animAcierto || Promise.resolve(), sleep(5000)]);
        await sleep(700);
    } finally {
        mano(null);
        E.ptr = null;
        await retirar();
        E.ocupado = false;
        E.demoActivo = false;
    }
}
function cancelarDemo() { E.demoCancelado = true; E.ptr = null; }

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
async function gestoDemo(k, mano, vivo) {
    const pz = pieza(k);
    if (!pz) return;
    const p = aPantalla(centroPieza(pz, V1));
    const desde = ultimaMano || { x: p.x - 160, y: p.y + 200 };
    if (!ultimaMano) mano(desde.x, desde.y, "aparece");
    await viajarMano(mano, desde, p, 0.8);
    ultimaMano = p;
    if (!vivo()) return;
    mano(p.x, p.y, "presiona");
    const ID = -7;
    abajo(p.x, p.y, ID, true);
    if (E.gesto === "mantener") {
        const t0 = performance.now();
        while (E.ptr && !E.ptr.hecho && vivo() && performance.now() - t0 < 2600) await sleep(60);
        arriba(p.x, p.y, ID);
    } else if (E.gesto === "frotar") {
        for (let i = 0; i < 16 && E.ptr && !E.ptr.hecho && vivo(); i++) {
            const x = p.x + (i % 2 ? 46 : -46);
            mano(x, p.y + (i % 2 ? 8 : -8), "presiona");
            mover(x, p.y, ID);
            await sleep(110);
        }
        arriba(p.x, p.y, ID);
    } else if (E.gesto === "deslizar") {
        const b = aPantalla(V2.copy(E.mundo.maquina.userData.boca).applyMatrix4(E.mundo.maquina.matrixWorld));
        const meta = { x: lerp(p.x, b.x, 0.55), y: lerp(p.y, b.y, 0.55) };
        for (let i = 1; i <= 12 && vivo(); i++) {
            const u = i / 12, x = lerp(p.x, meta.x, u), y = lerp(p.y, meta.y, u);
            mano(x, y, "presiona");
            mover(x, y, ID);
            await sleep(45);
        }
        arriba(meta.x, meta.y, ID);
        ultimaMano = meta;
    } else {
        await sleep(200);
    }
    mano(ultimaMano.x, ultimaMano.y, "viaja");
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
    NUBE.activa = false; NUBE.malla.visible = false; NUBE.caras.forEach(function (c) { c.visible = false; });
    const carga = (CONSTRUIR[id] || construirParque)(E.mundo);
    encuadrar();
    E.camIntro = 1;
    await Promise.race([carga, sleep(6000)]);
    try { E.renderer.compile(E.scene, E.camera); } catch (e) { /* nada */ }
    host.classList.remove("fundido");
    await sleep(reducido ? 50 : 900);
}

async function final() {
    await irAMundo("final");
    E.fiesta = 999;
    son("fiesta");
    const prom = [caminarPj("zoe", -1.3, 2.6), caminarPj("zeus", 1.3, 2.6)];
    await Promise.all(prom);
    gestoPj("zoe", "celebra"); gestoPj("zeus", "celebra");
    for (let i = 0; i < 6; i++) {
        lluviaConfeti(0, 7, 6, 30);
        for (let k = 0; k < 10; k++) ES.emitir({ p: V1.set(azar(-6, 6), 7, azar(-2, 1)), v: [0, -azar(1.5, 3), 0], color: 0xffd43b, vida: 2.5, grav: 0.3 });
        await sleep(650);
    }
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
    if (E.mundo) E.mundo.vivos.forEach(function (fn) { fn(dt, E.reloj, rapido); });
    actualizarPiezas(dt);
    actualizarRiego(dt);
    actualizarNube(dt);
    actualizarPjs(dt);
    actualizarLuz(dt);
    CH.actualizar(dt); ES.actualizar(dt); actualizarConfeti(dt);
    if (E.entradaOn && !E.ptr && !E.ocupado && E.ayudaAuto) {
        E.idle += dt;
        const lim = (Number(E.cfg.juego && E.cfg.juego.ayudaMs) || 14000) / 1000;
        if (E.idle > lim) { E.idle = 0; ayuda(); emitir("ayuda", {}); }
    }
    actualizarCamara(dt);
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
    crearNube(scene);
    const pjs = [crearPj("zoe", "nina.glb", 0.45), crearPj("zeus", "nino.glb", -0.45)];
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

window.EscenaToque = {
    montar: montar,
    listo: function () { return E.listo; },
    al: function (n, fn) { (E.oyentes[n] = E.oyentes[n] || []).push(fn); },
    mundo: irAMundo,
    presentar: presentar,
    resaltar: resaltar,
    magia: magia,
    retirar: retirar,
    ayuda: ayuda,
    celebrarNivel: celebrarNivel,
    final: final,
    demo: demo,
    cancelarDemo: cancelarDemo,
    entrada: function (on) { E.entradaOn = !!on; E.idle = 0; if (!on) { E.ptr = null; cortarRiego(false); } },
    ocupado: function () { return E.ocupado; },
    liberar: function () { E.ocupado = false; },
    ayudaAutomatica: function (on) { E.ayudaAuto = !!on; },
    item: function () { return E.item; },
    pj: {
        caminar: caminarPj,
        entrar: function (id, seg) { return caminarPj(id, LUGAR_PJ[id], seg || 2.6); },
        salir: function (id, seg) { return caminarPj(id, FUERA_PJ[id], seg || 2.6); },
        poner: function (id, dentro) { const p = PJ[id]; if (!p) return; p.grupo.position.x = dentro ? LUGAR_PJ[id] : FUERA_PJ[id]; p.grupo.visible = !!dentro; p.yawObj = p.yaw = p.mira; },
        gesto: gestoPj,
        hablar: hablarPj,
        dentro: function (id) { const p = PJ[id]; return !!p && p.grupo.visible && Math.abs(p.grupo.position.x) < 9; },
        /** Cabeza del personaje en pantalla (para el globo de diálogo). */
        pantalla: function (id) { const p = PJ[id]; if (!p) return null; return aPantalla(V1.set(p.grupo.position.x, ALTO_PJ + 0.2, p.grupo.position.z)); }
    },
    piezaPantalla: function (i) { const pz = pieza(i); return pz ? aPantalla(centroPieza(pz, V1)) : null; },
    pausar: function (on) { E.pausado = !!on; },
    reacomodar: reacomodar,
    calidad: function () { return { nivel: E.nivelCal, fps: Math.round(REND.fps), pr: E.renderer ? E.renderer.getPixelRatio() : 0, llamadas: E.renderer ? E.renderer.info.render.calls : 0, triangulos: E.renderer ? E.renderer.info.render.triangles : 0, memoria: E.renderer ? E.renderer.info.memory : null }; },
    step: function () { tick(); },
    probar: {
        /** Resuelve el ítem en curso con el gesto real (punteros simulados). */
        resolver: function () { return E.item ? probarGesto(E.item.cambia) : null; },
        errar: function () { return E.item ? probarGesto((E.item.cambia + 1) % E.item.cantidad) : null; },
        tocarPuesto: function (i) { return probarGesto(i); },
        diag: function () { return { entradaOn: E.entradaOn, ocupado: E.ocupado, demoActivo: E.demoActivo, ptr: E.ptr && { id: E.ptr.id, puesto: E.ptr.puesto, hecho: E.ptr.hecho }, gesto: E.gesto, seleccion: E.seleccion }; }
    }
};
async function probarGesto(k) {
    const pz = pieza(k);
    if (!pz) return false;
    const p = aPantalla(centroPieza(pz, V1));
    const ID = 99;
    abajo(p.x, p.y, ID, false);
    if (E.gesto === "mantener") { const t0 = performance.now(); while (E.ptr && !E.ptr.hecho && performance.now() - t0 < 3000) await sleep(50); arriba(p.x, p.y, ID); }
    else if (E.gesto === "frotar") { for (let i = 0; i < 20 && E.ptr && !E.ptr.hecho; i++) { mover(p.x + (i % 2 ? 46 : -46), p.y, ID); await sleep(30); } arriba(p.x, p.y, ID); }
    else if (E.gesto === "deslizar") { mover(p.x, p.y - 40, ID); mover(p.x, p.y - 120, ID); arriba(p.x, p.y - 120, ID); }
    return true;
}
