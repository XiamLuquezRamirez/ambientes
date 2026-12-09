/**
 * EscenaCristal — «¡Descubre el Objeto Escondido! (vidrio)», El Cofre de Cristal (Multisensorial, 3-4 años, § 21 de
 * docs/juegos/polimotor/estructura.md). Escena three.js (r180) en lugar de Phaser: cada nivel es una maqueta 3D con su mecánica.
 *   carrusel  Cueva de cristales: el aro de objetos gira al deslizar el dedo; tocar el cofre llama al objeto del frente.
 *   faro      Costa de hielo de noche: el haz salta de islote en islote; el gran botón envía al objeto iluminado.
 *   burbujas  Jardín de burbujas de día: 1.er toque detiene y explora la burbuja, 2.º la revienta y el objeto cae al cofre.
 *   cuerda    Torre de cristal al atardecer: cortar la cuerda con un trazo; el objeto baja en paracaídas al cofre.
 * API idéntica a EscenaBosque (ver CONTRATO.md): montar, listo, al, reacomodar, estado, entrada, ayudaAutomatica, escenario,
 * cargarActividad, cargarReto, senalar, latir, celebrarActividad, demo, cancelarDemo, cinematica, mecanica, pausar, actividad,
 * reto, progreso, aPantalla, zonaGlobo, probar. Eventos: correcto, incorrecto, altavoz, ayuda, demoAcierto.
 * Piezas 3D en modelos3d.js; escenarios en mundos3d.js. Todo animado con un sistema de tweens propio con respaldo por tiempo.
 */
import * as THREE from "three";
import {
    TAU, clamp, lerp, azar, lienzo, texDe, texBrillo, texDegradado, crearEntorno, crearCofre, crearDestello, crearAltavoz, crearInsignia, crearFicha, prepararFicha,
    liberarFichas, crearChispas, crearEsquirlas, rasterizarSvg, matCristal, matOro, liberar, unico
} from "./modelos3d.js?v=20261207f";
import { crearFichaObjeto, tieneModelo3D } from "./objetos3d.js?v=20261207f";
import { MUNDOS } from "./mundos3d.js?v=20261207f";

const W = 1280, H = 720;
const V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
const UP = V3(0, 1, 0);
const COLR = { verde: 0x40c057, amarillo: 0xfcc419, naranja: 0xff922b };
const CRISTALES = [0x45e0ff, 0xff5fd2, 0x9b7bff, 0xffffff, 0xffd43b, 0x62f5c2];

/** Diseño de cada mecánica: cofre, altavoz, Destello, globo de texto y si el cofre está siempre abierto. */
const LAY = {
    carrusel: { cofre: [0, 1.3, -0.8], esc: 1.1, abre: 0, altavoz: [3.3, 4.2, -0.4], altEsc: 0.9, destello: [-3.3, 4.0, -0.4], globo: { x: 8, base: 660 }, ficha: 1.9, tam: 138 },
    faro: { cofre: [2.0, 0.15, -2.6], esc: 1.05, abre: 0, altavoz: [4.7, 3.4, -2.2], altEsc: 0.9, destello: [-0.7, 3.3, -2.2], globo: { x: 700, base: 160 }, ficha: 1.75, tam: 138 },
    // burbujas y cuerda: cofre pequeño abajo al centro, altavoz y Destello chicos a los lados, zona de juego libre arriba
    burbujas: { cofre: [0, 0.3, 0.84], esc: 0.75, abre: 0.78, altavoz: [2.1, 1.15, 1.0], altEsc: 0.66, destello: [-1.9, 1.2, 1.0], destEsc: 0.85, globo: { x: 8, base: 706 }, ficha: 2.2, tam: 126 },
    cuerda: { cofre: [0, 0.3, 0.84], esc: 0.6, abre: 0.78, altavoz: [2.1, 1.15, 1.0], altEsc: 0.66, destello: [-1.9, 1.2, 1.0], destEsc: 0.85, globo: { x: 8, base: 706 }, ficha: 1.9, tam: 138 }
};
const MEC_MUNDO = { carrusel: 0, faro: 1, burbujas: 2, cuerda: 3 };

// ------------------------------------------------------------------ estado
const E = {
    host: null, cfg: null, renderer: null, scene: null, camera: null, canvas: null, listo: false, pausado: false, t: 0, cb: {},
    viv: { exc: 0, fiesta: 0, lamp: { c: new THREE.Color(0x40c057), t: 0 }, dedo: null },
    mundo: null, a: 0, mec: null, M: null, lay: null, i: 0, reto: null, estado: "inicio", entradaOn: false, ocupado: false, ayudaAuto: true, tQuieto: 0,
    fichas: [], resueltos: 0, partida: null, puntero: null, demoCancel: false, demoOn: false, demoCortar: false,
    zoom: 0, zoomV: 0, shake: 0, camBase: null, mira: null, miraHasta: 0, latidoTk: 0, altavozT: 0, cine: null, hop: 3, escPts: 600, sweep: 0, orbita: 0, par: 0, relame: 0, cofreAnhela: 0, pestanea: 2, pestaneoT: 0, entradaCine: null
};
const TW = [];
const RAY = new THREE.Raycaster();
const NDC = new THREE.Vector2();

// ------------------------------------------------------------------ utilidades
function emitir(n, d) { if (E.cb[n]) { try { E.cb[n](d); } catch (e) { console.error("[Cristal] evento " + n, e); } } }
function sonar(n, a) { const s = window.SonidosCristal; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
function sonarAlguno(lista, a) { const s = window.SonidosCristal; if (!s) return; for (let i = 0; i < lista.length; i++) if (typeof s[lista[i]] === "function") { sonar(lista[i], a); return; } }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function R() { return window.ReglasCristal; }
function conf(k, d) { const v = E.cfg && E.cfg.juego ? Number(E.cfg.juego[k]) : NaN; return isFinite(v) ? v : d; }
function ficha(id) { return (E.cfg.objetos || {})[id] || {}; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }

// ------------------------------------------------------------------ tweens propios
const EASE = {
    linear: function (t) { return t; },
    sine: function (t) { return 0.5 - Math.cos(t * Math.PI) / 2; },
    in: function (t) { return t * t * t; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    back: function (t) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    elastic: function (t) { return t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1; },
    bounce: function (t) { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; } t -= 2.625 / d; return n * t * t + 0.984375; }
};
/** Anima `fn(p)` (p de 0 a 1 con la curva `ease`) durante `ms`; siempre se resuelve (respaldo por tiempo). */
function anim(ms, fn, ease, retraso) {
    return new Promise(function (res) {
        const t = { ms: Math.max(1, ms), t: -(retraso || 0) / 1000, fn: fn, e: EASE[ease || "sine"] || EASE.sine, hecho: false };
        t.fin = function () { if (t.hecho) return; t.hecho = true; clearTimeout(t.timer); try { fn(1); } catch (e) { console.error(e); } const i = TW.indexOf(t); if (i >= 0) TW.splice(i, 1); res(); };
        t.timer = setTimeout(t.fin, ms + (retraso || 0) + 700);
        TW.push(t);
    });
}
/** Lleva las propiedades numéricas de `obj` a los valores de `a` en `ms`. */
function tw(obj, a, ms, ease, retraso, alPaso) {
    let d = null;
    return anim(ms, function (p) {
        if (!d) { d = {}; Object.keys(a).forEach(function (k) { d[k] = obj[k]; }); }
        Object.keys(a).forEach(function (k) { obj[k] = lerp(d[k], a[k], p); });
        if (alPaso) alPaso(p);
    }, ease, retraso);
}
function avanzarTweens(dt) {
    for (let i = TW.length - 1; i >= 0; i--) {
        const t = TW[i];
        if (t.hecho) continue;
        t.t += dt;
        if (t.t < 0) continue;
        const u = Math.min(1, t.t / (t.ms / 1000));
        try { t.fn(t.e(u)); } catch (e) { console.error("[Cristal] tween", e); }
        if (u >= 1) t.fin();
    }
}

// ------------------------------------------------------------------ proyección virtual (1280 × 720) <-> 3D
function aVirtual(v) {
    const p = v.clone().project(E.camera);
    return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H };
}
function pantallaAMundo(vx, vy, dist) {
    const p = V3(vx / W * 2 - 1, 1 - vy / H * 2, 0.5).unproject(E.camera);
    const d = p.sub(E.camera.position).normalize();
    return E.camera.position.clone().add(d.multiplyScalar(dist));
}
/** Punto del mundo bajo el pixel virtual, sobre el plano horizontal y = `y`. */
function sobrePlano(vx, vy, y) {
    NDC.set(vx / W * 2 - 1, 1 - vy / H * 2);
    RAY.setFromCamera(NDC, E.camera);
    const o = RAY.ray.origin, d = RAY.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    const t = (y - o.y) / d.y;
    return t > 0 ? o.clone().add(d.clone().multiplyScalar(t)) : null;
}
function aPantalla(x, y) {
    const c = E.canvas, r = c ? c.getBoundingClientRect() : null;
    if (!r || !r.width) return { x: x, y: y };
    return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
}
function pico(vx, vy, lista) {
    NDC.set(vx / W * 2 - 1, 1 - vy / H * 2);
    RAY.setFromCamera(NDC, E.camera);
    const hs = RAY.intersectObjects(lista, false);
    return hs.length ? hs[0].object.userData.tag : null;
}
function mundoDe(obj) { const v = V3(); obj.getWorldPosition(v); return v; }

// ------------------------------------------------------------------ montaje: renderer, escena y piezas fijas
function webglDisponible() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }

function texRayos() {
    const c = lienzo(512, 512), x = c.getContext("2d");
    x.translate(256, 256);
    for (let i = 0; i < 16; i++) {
        x.rotate(TAU / 16);
        const g = x.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, -9 - (i % 2) * 8); x.lineTo(256, 9 + (i % 2) * 8); x.closePath(); x.fill();
    }
    return texDe(c, false);
}

function montar(contenedor, config) {
    E.host = contenedor; E.cfg = config;
    try { const av = R().validarConfig(config); if (av && av.length) console.warn("[Cristal] config", av); } catch (e) { console.warn("[Cristal] validarConfig", e); }
    if (!contenedor || !webglDisponible()) return Promise.resolve(false);
    try {
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        const cv = renderer.domElement; cv.style.touchAction = "none"; cv.style.position = "absolute"; cv.style.display = "block";
        if (getComputedStyle(contenedor).position === "static") contenedor.style.position = "relative";
        contenedor.appendChild(cv);
        E.renderer = renderer; E.canvas = cv;
        const scene = new THREE.Scene(); E.scene = scene;
        scene.environment = crearEntorno(renderer, ["#7fa6ff", "#bfd2ff", "#40306a"]);
        scene.environmentIntensity = 0.45;
        E.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 220); scene.add(E.camera);
        // piezas fijas: partículas, cofre, Destello, altavoz, luces de resultado y de reflejos
        E.fx = crearChispas(900); scene.add(E.fx.pts);
        E.esq = crearEsquirlas(160); scene.add(E.esq.im);
        E.cofre = crearCofre(); scene.add(E.cofre.raiz);
        E.dest = crearDestello(); scene.add(E.dest.raiz);
        E.alt = crearAltavoz(); scene.add(E.alt.raiz);
        E.grupoF = new THREE.Group(); scene.add(E.grupoF);
        E.grupoM = new THREE.Group(); scene.add(E.grupoM);
        E.luzRes = new THREE.PointLight(0x40c057, 0, 16, 1.5); scene.add(E.luzRes);
        E.luzCris = new THREE.PointLight(0x45e0ff, 55, 20, 2); scene.add(E.luzCris);
        E.cofre.raiz.userData.tagCofre = { tipo: "cofre" };
        const hitC = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.0, 2.6), new THREE.MeshBasicMaterial({ visible: false })); hitC.position.set(0, 1.4, 0); hitC.userData.tag = { tipo: "cofre" }; E.cofre.inclina.add(hitC); E.hitCofre = hitC;
        const hitA = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hitA.userData.tag = { tipo: "altavoz" }; E.alt.raiz.add(hitA); E.hitAlt = hitA;
        const hitD = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hitD.userData.tag = { tipo: "destello" }; E.dest.raiz.add(hitD); E.hitDest = hitD;
        // rayos de luz y arcoíris del destello de acierto
        const rm = new THREE.MeshBasicMaterial({ map: texRayos(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xfff3b0, toneMapped: false });
        E.rayos = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), rm); E.rayos.renderOrder = 7; scene.add(E.rayos);
        E.arco = new THREE.Group(); E.arco.visible = false;
        ["#ff5f5f", "#ff9a3c", "#ffe14a", "#5be37d", "#4dabf7", "#9b7bff"].forEach(function (c, i) {
            const m = new THREE.Mesh(new THREE.TorusGeometry(3.4 - i * 0.2, 0.1, 6, 36, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); E.arco.add(m);
        });
        scene.add(E.arco);
        // anillo de impacto (aterrizaje en el cofre) y columna de luz del acierto
        E.anillo = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        E.anillo.rotation.x = -Math.PI / 2; E.anillo.renderOrder = 8; scene.add(E.anillo);
        E.columna = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.5, 11, 28, 1, true), new THREE.MeshBasicMaterial({ map: texDegradado([[0, "rgba(255,255,255,0)"], [0.12, "rgba(255,255,255,0.95)"], [0.6, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]], 4, 128), color: 0xfff1b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        E.columna.renderOrder = 7; E.columna.visible = false; scene.add(E.columna);
        // velo y barra de barrido (hijos de la cámara)
        E.velo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0d0824, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); E.velo.position.z = -0.6; E.velo.scale.set(0.95, 0.56, 1); E.velo.renderOrder = 100; E.camera.add(E.velo);
        const cb = lienzo(64, 256), xb = cb.getContext("2d"), gb = xb.createLinearGradient(0, 0, 64, 0); gb.addColorStop(0, "rgba(255,255,255,0)"); gb.addColorStop(0.5, "rgba(190,240,255,1)"); gb.addColorStop(1, "rgba(255,255,255,0)"); xb.fillStyle = gb; xb.fillRect(0, 0, 64, 256);
        E.barra = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.7), new THREE.MeshBasicMaterial({ map: texDe(cb, false), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); E.barra.position.z = -0.59; E.barra.renderOrder = 101; E.camera.add(E.barra);
        E.glint = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.7), new THREE.MeshBasicMaterial({ map: texDe(cb, false), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); E.glint.position.z = -0.58; E.glint.rotation.z = 0.5; E.glint.renderOrder = 99; E.camera.add(E.glint);
        E.glintT = 4;

        enlazarEntrada(cv);
        reacomodar();
        if (typeof ResizeObserver === "function") new ResizeObserver(reacomodar).observe(contenedor);
        window.addEventListener("resize", reacomodar);
        E.camBase = { pos: V3(0, 4.6, 12.8), mira: V3(0, 2.2, 0) };
        activarMundo(0);
        colocarPiezas(0);
        E.camera.position.copy(E.camBase.pos); E.camera.lookAt(E.camBase.mira);
        renderer.setAnimationLoop(bucle);
        E.ultimo = performance.now();
        // respaldo: si el navegador deja de dar cuadros (pestaña oculta), los relojes siguen por los respaldos de cada animación
        E.listo = true;
        try { renderer.compile(scene, E.camera); } catch (e) { /* sin precompilar */ }
        return Promise.resolve(true);
    } catch (e) {
        console.error("[Cristal] no se pudo montar la escena 3D", e);
        return Promise.resolve(false);
    }
}

function reacomodar() {
    if (!E.host || !E.renderer) return;
    const r = E.host.getBoundingClientRect();
    let w = r.width || window.innerWidth, h = r.height || window.innerHeight;
    let cw = w, ch = w * 9 / 16;
    if (ch > h) { ch = h; cw = h * 16 / 9; }
    cw = Math.max(2, Math.floor(cw)); ch = Math.max(2, Math.floor(ch));
    E.renderer.setSize(cw, ch, false);
    E.canvas.style.width = cw + "px"; E.canvas.style.height = ch + "px";
    E.canvas.style.left = Math.round((w - cw) / 2) + "px"; E.canvas.style.top = Math.round((h - ch) / 2) + "px";
    E.camera.aspect = cw / ch; E.camera.updateProjectionMatrix();
    E.escPts = E.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(E.camera.fov) / 2));
}

// ------------------------------------------------------------------ mundos
function activarMundo(a) {
    if (E.mundo) { E.scene.remove(E.mundo.grupo); E.mundo.liberar(); E.mundo = null; }
    const Wd = MUNDOS[a](E);
    E.mundo = Wd; E.scene.add(Wd.grupo);
    E.scene.fog = Wd.fog; E.scene.background = Wd.fondo;
    if (Wd.sol) {
        Wd.sol.castShadow = true; Wd.sol.shadow.mapSize.set(1024, 1024);
        const s = Wd.sol.shadow.camera; s.left = -11; s.right = 11; s.top = 9; s.bottom = -7; s.near = 1; s.far = 40; s.updateProjectionMatrix();
        Wd.sol.shadow.bias = -0.0005; Wd.sol.shadow.normalBias = 0.03;
    }
    E.camBase = { pos: V3().fromArray(Wd.cam.pos), mira: V3().fromArray(Wd.cam.mira) };
    E.a = a;
}

/** Coloca cofre, altavoz y Destello según la mecánica. */
function colocarPiezas(a) {
    const mec = ((E.cfg.actividades || [])[a] || {}).mecanica || "carrusel";
    const L = LAY[mec] || LAY.carrusel;
    E.lay = L; E.mec = mec;
    E.cofre.raiz.position.set(L.cofre[0], L.cofre[1], L.cofre[2]); E.cofre.raiz.scale.setScalar(L.esc);
    E.cofre.setAbre(L.abre); E.perma = L.abre;
    E.alt.raiz.position.set(L.altavoz[0], L.altavoz[1], L.altavoz[2]); E.altBase = V3(L.altavoz[0], L.altavoz[1], L.altavoz[2]);
    E.dest.raiz.position.set(L.destello[0], L.destello[1], L.destello[2]); E.destBase = V3(L.destello[0], L.destello[1], L.destello[2]);
    E.alt.raiz.scale.setScalar(L.altEsc || 1.15); E.dest.raiz.scale.setScalar(L.destEsc || 1.25);
}
function boca() {
    const v = E.cofre.boca.clone();
    E.cofre.inclina.updateWorldMatrix(true, false);
    return E.cofre.inclina.localToWorld(v);
}

// ------------------------------------------------------------------ cuadro a cuadro
function bucle(ahora) {
    const dt = Math.min(0.05, Math.max(0, (ahora - (E.ultimo || ahora)) / 1000));
    E.ultimo = ahora;
    if (!E.pausado) actualizar(dt);
    E.renderer.render(E.scene, E.camera);
}

function actualizar(dt) {
    E.t += dt;
    const t = E.t, v = E.viv;
    avanzarTweens(dt);
    v.exc = Math.max(0, v.exc - dt * 0.5);
    if (v.lamp.t > 0) v.lamp.t -= dt;
    // luz del resultado: toma el color de la respuesta 2 a 3 s y se apaga suave
    const lp = clamp(v.lamp.t, 0, 1);
    E.luzRes.color.copy(v.lamp.c); E.luzRes.intensity = lerp(E.luzRes.intensity, lp * 150, Math.min(1, dt * 10));
    const c = E.cofre.raiz.position; E.luzRes.position.set(c.x, c.y + 3.2 * E.lay.esc, c.z + 2.4);
    // luz de cristal que barre la escena (reflejos que recorren la maqueta)
    const a = t * 0.55 * (1 + v.fiesta);
    E.luzCris.position.set(c.x + Math.sin(a) * 6.5, 3 + Math.sin(a * 1.7) * 1.2, c.z + Math.cos(a) * 3.8 + 1);
    E.luzCris.color.setHSL(0.5 + 0.28 * Math.sin(t * 0.3), 0.9, 0.62);
    E.glintT -= dt;
    if (E.glintT < 0) { E.glintT = 5 + Math.random() * 4; E.glintP = 0; }
    if (E.glintP != null) { E.glintP += dt * (0.8 + v.fiesta); E.glint.material.opacity = Math.sin(clamp(E.glintP, 0, 1) * Math.PI) * 0.38; E.glint.position.x = lerp(-0.5, 0.5, clamp(E.glintP, 0, 1)); if (E.glintP > 1) { E.glintP = null; E.glint.material.opacity = 0; } }
    if (E.mundo) E.mundo.tick(dt, t);
    actualizarCofre(dt, t);
    actualizarPersonajes(dt, t);
    if (E.M && E.M.tick) E.M.tick(dt, t);
    E.fichas.forEach(function (f) { aplicarFicha(f, t, dt); });
    actualizarEfectos(dt, t);
    E.fx.actualizar(dt, E.escPts); E.esq.actualizar(dt);
    camara(dt, t);
    // ayuda por inactividad
    if (E.entradaOn && E.ayudaAuto && !E.puntero && !E.ocupado && !E.demoOn) {
        E.tQuieto += dt;
        if (E.tQuieto > conf("ayudaMs", 12000) / 1000) { E.tQuieto = 0; ayudaVisual(); emitir("ayuda"); }
    }
}

function camara(dt, t) {
    const b = E.camBase, cam = E.camera;
    let pos = b.pos.clone(), mira = b.mira.clone();
    pos.x += Math.sin(t * 0.31) * 0.35; pos.y += Math.sin(t * 0.43) * 0.13; mira.x += Math.sin(t * 0.27) * 0.12;
    E.zoomV = lerp(E.zoomV, E.zoom, Math.min(1, dt * 3));
    if (E.zoomV > 0.001) {
        const c = E.cofre.raiz.position;
        pos.lerp(V3(c.x, c.y + 3.4, c.z + 7.2), E.zoomV * 0.5); mira.lerp(V3(c.x, c.y + 2.0 * E.lay.esc, c.z), E.zoomV * 0.75);
    }
    if (E.cine) {
        const u = clamp((E.t - E.cine.t0) / E.cine.dur, 0, 1), ang = lerp(-0.85, 0.9, EASE.sine(u)), R0 = lerp(10, 17.5, EASE.out(Math.min(1, u * 1.4)));
        const c = E.cofre.raiz.position;
        pos.set(c.x + Math.sin(ang) * R0, c.y + lerp(3.4, 6.4, u), c.z + Math.cos(ang) * R0); mira.set(c.x, c.y + 2.4, c.z);
    }
    const dedo = E.viv.dedo; E.par = lerp(E.par, dedo ? clamp(dedo.x * 0.05, -0.5, 0.5) : 0, Math.min(1, dt * 3)); pos.x += E.par; mira.x += E.par * 0.4;
    if (E.orbita) { const rel = pos.clone().sub(mira); rel.applyAxisAngle(UP, E.orbita); pos.copy(mira).add(rel); }
    if (E.entradaCine) {
        const u = clamp((E.t - E.entradaCine.t0) / E.entradaCine.dur, 0, 1), k = Math.pow(1 - u, 3);
        pos.x += k * -5.5; pos.y += k * 3.4; pos.z += k * 9; mira.x += k * -1.6; mira.y += k * 0.6;
        if (u >= 1) E.entradaCine = null;
    }
    if (E.sweep) { pos.x += E.sweep * 3; mira.x -= E.sweep * 1.2; }
    if (E.shake > 0.002) { pos.x += (Math.random() - 0.5) * E.shake; pos.y += (Math.random() - 0.5) * E.shake * 0.6; E.shake = Math.max(0, E.shake - dt * 0.8); }
    cam.position.copy(pos); cam.lookAt(mira);
}

function mirarA(v, ms) { E.mira = v ? v.clone() : null; E.miraHasta = E.t + (ms || 1800) / 1000; }

function actualizarCofre(dt, t) {
    const C = E.cofre, v = E.viv, rapido = 1 + v.exc * 0.8 + v.fiesta * 2;
    // respira y da saltitos de vez en cuando
    const gol = C.golpe || 0;
    C.inclina.scale.set(1 + gol * 0.07, 1 + Math.sin(t * 1.6 * rapido) * 0.014 - gol * 0.14, 1 + gol * 0.07);
    // se relame: entreabre la tapa cuando un objeto se acerca
    E.relame = lerp(E.relame, E.cofreAnhela ? 1 : 0, Math.min(1, dt * 9));
    const off = E.relame * 0.26 * (1 + Math.sin(t * 22) * 0.12);
    C.pivote.rotation.x += (C._off || 0) - off; C._off = off;
    // el «?» pestañea de vez en cuando
    E.pestanea -= dt; if (E.pestanea < 0) { E.pestanea = 2.6 + Math.random() * 3.2; E.pestaneoT = 0.18; }
    if (E.pestaneoT > 0) E.pestaneoT -= dt;
    const pe = E.pestaneoT > 0 ? 1 - Math.sin((1 - E.pestaneoT / 0.18) * Math.PI) : 1;
    C.signo.scale.set(1.15 * (1 + (1 - pe) * 0.1), 1.15 * Math.max(0.08, pe), 1);
    E.hop -= dt;
    if (E.hop < 0 && !E.ocupado && C.abre < 0.05) { E.hop = 5 + Math.random() * 4; anim(520, function (p) { C.raiz.position.y = E.lay.cofre[1] + Math.sin(p * Math.PI) * 0.35 * (1 - p * 0.3); }, "linear"); }
    // se inclina hacia lo que el niño toca
    let tz = 0, tx = 0;
    if (E.mira && E.t < E.miraHasta) {
        const dx = E.mira.x - C.raiz.position.x, dz = E.mira.z - C.raiz.position.z;
        tz = clamp(-dx * 0.03, -0.14, 0.14); tx = clamp(dz * 0.012, -0.05, 0.08);
    }
    C.inclina.rotation.z = lerp(C.inclina.rotation.z, tz + (C.vibra || 0), Math.min(1, dt * 6)); C.inclina.rotation.x = lerp(C.inclina.rotation.x, tx, Math.min(1, dt * 6));
    C.inclina.position.x = C.vibraX || 0;
    C.cristales.forEach(function (c, i) { c.m.rotation.y += dt * (0.4 + i * 0.05) * rapido; c.m.position.y = c.y0 + Math.sin(t * 1.4 + c.fase) * 0.03; const f = 0.55 + 0.4 * Math.sin(t * 2.2 * rapido + c.fase); c.m.material.emissiveIntensity = f + v.fiesta * 0.8; });
    // gemas: pulso y temblor
    C.gemas.forEach(function (g, k) {
        const base = g.base;
        g.grupo.position.x = base.x + (g.temblor > 0 ? Math.sin(t * 90) * 0.05 * g.temblor : 0); g.temblor = Math.max(0, g.temblor - dt * 3);
        g.grupo.scale.setScalar(1 + g.pulso * 0.35); g.pulso = Math.max(0, g.pulso - dt * 3.2);
        g.brillo.material.opacity = g.estado === "ambar" ? 0.7 : g.estado === "verde" ? 0.4 + 0.15 * Math.sin(t * 6 + k) : 0.05;
        g.pic.material.color.setScalar(g.estado === "gris" ? 0.4 : 1);
    });
    C.glow.material.opacity = clamp(C.abre, 0, 1) * (0.55 + 0.2 * Math.sin(t * 7));
    C.luz.intensity = clamp(C.abre - (E.perma || 0), 0, 1) * 60;
    if (E.perma) { C.glow.material.opacity = 0.18 + 0.08 * Math.sin(t * 3); }
    // altavoz flotante
    const tocado = E.altavozT > 0; if (tocado) E.altavozT -= dt;
    E.alt.raiz.position.y = E.altBase.y + Math.sin(t * 2.1) * 0.12 + (tocado ? Math.abs(Math.sin(t * 8)) * 0.35 : 0);
    E.alt.cuerpo.scale.setScalar(1 + (tocado ? 0.08 * Math.sin(t * 16) : 0));
    E.alt.cuerpo.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.1;
    E.alt.ondas.forEach(function (o, i) { o.material.opacity = (tocado ? 0.95 : 0.55) * (0.5 + 0.5 * Math.sin(t * (tocado ? 10 : 3) - i * 1.2)); });
}

function actualizarPersonajes(dt, t) {
    const D = E.dest, st = D.estado || "normal", v = E.viv;
    D.raiz.position.y = E.destBase.y + Math.sin(t * 1.8) * 0.13 + (st === "alegre" ? Math.abs(Math.sin(t * 7)) * 0.5 : 0);
    D.raiz.position.x = E.destBase.x + (st === "alegre" ? Math.sin(t * 5) * 0.35 : 0);
    D.cuerpo.rotation.y = st === "alegre" ? t * 6 : Math.sin(t * 0.8) * 0.2;
    D.cuerpo.rotation.z = Math.sin(t * 1.5) * 0.06;
    const opaco = st === "opaco";
    D.mat.emissiveIntensity = lerp(D.mat.emissiveIntensity, opaco ? 0.08 : 0.55 + 0.2 * Math.sin(t * 3) + v.fiesta * 0.5, Math.min(1, dt * 5));
    D.mat.opacity = lerp(D.mat.opacity, opaco ? 0.55 : 0.93, Math.min(1, dt * 5));
    D.halo.material.opacity = lerp(D.halo.material.opacity, opaco ? 0.08 : 0.45 + 0.15 * Math.sin(t * 3), Math.min(1, dt * 5));
    D.boca.rotation.z = lerp(D.boca.rotation.z, opaco ? 0 : Math.PI, Math.min(1, dt * 6));
    // los ojos siguen lo que el niño toca
    let tgt = null;
    if (E.mira && E.t < E.miraHasta) tgt = E.mira; else if (E.viv.dedo) tgt = E.viv.dedo;
    D.ojos.forEach(function (o) {
        let px = 0, py = 0;
        if (tgt) { const l = D.raiz.worldToLocal(tgt.clone()); const m = Math.hypot(l.x, l.y) || 1; px = clamp(l.x / m, -1, 1) * 0.07; py = clamp(l.y / m, -1, 1) * 0.06; }
        o.p.position.x = lerp(o.p.position.x, px, Math.min(1, dt * 8)); o.p.position.y = lerp(o.p.position.y, py - (opaco ? 0.04 : 0), Math.min(1, dt * 8));
    });
    if (D.acc) {
        const A = D.acc, u = (E.t - A.t0) / A.dur;
        if (u >= 1) { D.acc = null; D.cuerpo.rotation.x = 0; D.cuerpo.scale.setScalar(1); }
        else if (A.tipo === "voltereta") { D.cuerpo.rotation.x = EASE.sine(u) * TAU * 2; D.raiz.position.y += Math.sin(u * Math.PI) * 1.7; }
        else if (A.tipo === "susto") { D.raiz.position.y += Math.sin(Math.min(1, u * 2) * Math.PI) * 0.8; D.raiz.position.x -= Math.sin(Math.min(1, u * 2) * Math.PI) * 0.6; D.cuerpo.rotation.z += Math.sin(t * 50) * 0.14 * (1 - u); D.cuerpo.scale.setScalar(1 + 0.12 * Math.sin(Math.min(1, u * 3) * Math.PI)); }
        else if (A.tipo === "aplaude") {
            const pal = Math.abs(Math.sin(t * 16)); D.cuerpo.scale.set(1 + 0.1 * pal, 1 - 0.06 * pal, 1); D.raiz.position.y += Math.abs(Math.sin(t * 8)) * 0.25;
            if (Math.floor(t * 16 / Math.PI) !== A.ult) { A.ult = Math.floor(t * 16 / Math.PI); E.fx.emitir(D.raiz.position.clone().add(V3(0.9 * (A.ult % 2 ? 1 : -1), 0.1, 0.2)), 4, { vel: 1.8, g: 0, vida: 0.45, s: 0.3, colores: [0xfff3bf, 0xffd43b, 0xffffff] }); sonarAlguno(["tic"]); }
        }
    }
    D.brillos.forEach(function (b, i) { const a = t * (1.4 + i * 0.3) + i * 2.1; b.position.set(Math.cos(a) * 0.85, Math.sin(a * 1.2) * 0.7, Math.sin(a) * 0.5); b.rotation.y = t * 2; b.scale.setScalar(0.06 + 0.04 * Math.sin(t * 5 + i)); });
    if (st === "alegre" && Math.random() < dt * 20) E.fx.emitir(D.raiz.position, 1, { vel: 1.8, g: -1, vida: 0.8, s: 0.3, colores: CRISTALES });
}
function destelloAccion(tipo, ms) { E.dest.acc = { tipo: tipo, t0: E.t, dur: ms / 1000, ult: -1 }; }
function destelloEstado(est, ms) { E.dest.estado = est; if (ms) setTimeout(function () { if (E.dest.estado === est) E.dest.estado = "normal"; }, ms); }

// ------------------------------------------------------------------ efectos del escenario (rayos, arcoíris, estelas)
function actualizarEfectos(dt, t) {
    if (E.rayosT > 0) {
        E.rayosT -= dt; const u = clamp(E.rayosT / E.rayosDur, 0, 1);
        E.rayos.material.opacity = Math.sin(u * Math.PI) * 0.5; E.rayos.scale.setScalar(0.45 + (1 - u) * 0.7);
        E.rayos.quaternion.copy(E.camera.quaternion); E.rayos.rotateZ(t * 0.6);
    } else E.rayos.material.opacity = 0;
    if (E.cine && E.cine.surtidor) {
        // surtidor de luz que sale del cofre abierto
        const b = boca();
        for (let i = 0; i < 3; i++) E.fx.emitir(b, 1, { dir: V3(0, 1, 0), abre: 0.22, vel: 7, g: 5.5, vida: 1.3, s: 0.5, colores: CRISTALES, arrastre: 0.1 });
        if (Math.random() < dt * 14) E.esq.emitir(b, 1, { vel: 6, arriba: true, s: 0.2, colores: CRISTALES, vida: 2.4, g: 7 });
    }
    if (E.fiestaOn) {
        const b = boca();
        if (Math.random() < dt * 22) E.esq.emitir(V3(b.x + rnd(-6, 6), b.y + 7, b.z + rnd(-3, 3)), 1, { vel: 0.5, s: 0.16, colores: [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac], vida: 3.2, g: 2, plana: true });
        if (Math.random() < dt * 14) E.fx.emitir(V3(b.x + rnd(-5, 5), b.y + 2 + rnd(0, 4), b.z + rnd(-3, 2)), 1, { vel: 0.4, g: 0, vida: 1.1, s: 0.5, colores: CRISTALES });
    }
}

// ------------------------------------------------------------------ fichas troqueladas (las opciones)
function animDe(id) {
    const f = ficha(id);
    if (f.anim) return f.anim;
    const e = f.etiquetas || [];
    return e.indexOf("suave") !== -1 ? "suave" : e.indexOf("blandito") !== -1 ? "blando" : e.indexOf("rugoso") !== -1 ? "rugoso" : e.indexOf("aspero") !== -1 ? "aspero" : "liso";
}
function svgDe(id) {
    const f = ficha(id);
    if (f.svg) return f.svg;
    const I = window.InventarioTexturas;
    return I && I.svgDe ? I.svgDe(id) : null;
}
function nuevaFicha(id, k, alto) {
    const F = (tieneModelo3D(id) && crearFichaObjeto(id, alto)) || crearFicha(id, alto);
    const f = { id: id, k: k, F: F, raiz: F.raiz, cuerpo: F.cuerpo, hit: F.hit, alto: alto, vivo: true, enCofre: false, exp: false, yaw: 0, giro: 0, rz: 0, rx: 0, tx: 0, bob: 0, dy: 0, ap: 1, sq: V3(1, 1, 1), fase: Math.random() * 6, amp: 0.07, hecho: false };
    F.cuerpo.rotation.order = "YXZ";
    F.hit.userData.tag = { tipo: "ficha", f: f };
    E.fichas.push(f); E.grupoF.add(f.raiz);
    return f;
}
/** Pose de cada cuadro: giro lento de vaivén, flotar con squash-stretch leve, aparición (ap), caída (dy) y gestos (sq, rx, rz, tx). */
function aplicarFicha(f, t) {
    const c = f.cuerpo, es3 = !!f.F.es3d, flota = Math.sin(t * 1.3 + f.fase), est = es3 ? 0.028 * flota : 0, ap = Math.max(0.001, f.ap);
    // tamaño uniforme en pantalla: todos los objetos miden `tam` px de lado mayor sin importar la distancia a la cámara
    let n = 1;
    if (es3) {
        const pw = f.raiz.getWorldPosition(V3()), d = E.camera.position.distanceTo(pw), foco = H / (2 * Math.tan(THREE.MathUtils.degToRad(E.camera.fov) / 2));
        n = ((E.lay && E.lay.tam) || 128) * d / foco / (f.alto * 1.12) / (f.escBase || 1);
        n *= (f.corr || 1);
        f.norm = n;
        if (f.F.blob) f.F.blob.scale.set(f.alto * 1.15 * n, f.alto * 0.75 * n, 1);
        f.F.hit.scale.setScalar(f.alto * (f.hitK || 0.78) * n);
    }
    // calibración: se mide una vez (en reposo, sin giro) cuánto ocupa de verdad en pantalla y se corrige la escala hasta `tam` px de lado mayor
    if (es3 && (f.calib || 0) < 3 && f.ap > 0.97 && !f.exp && !f.enCofre && E.t - (f.calT || 0) > 0.25 && !f.dy && Math.abs(f.raiz.scale.x - (f.escBase || 1)) < 0.02) {
        f.calT = E.t;
        c.rotation.set(0, 0, 0); c.scale.set(n, n, n); c.position.set(0, f.alto / 2 * n, 0); c.updateMatrixWorld(true);
        const cj = cajaPx(f.F.cara), m = Math.max(cj.w, cj.h), obj = (E.lay && E.lay.tam) || 128;
        if (m > 20) { f.corr = clamp((f.corr || 1) * obj / m, 0.5, 1.6); f.calib = (f.calib || 0) + 1; }
    }
    c.rotation.set(f.rx, f.yaw + f.giro + (es3 ? Math.sin(t * 0.65 + f.fase) * 0.5 : 0), f.rz);
    c.scale.set(f.sq.x * (1 - est * 0.7) * ap * n, f.sq.y * (1 + est) * ap * n, f.sq.z * (1 - est * 0.7) * ap * n);
    c.position.set(f.tx, f.alto / 2 * n * f.sq.y * ap + f.bob + flota * f.amp + f.dy, 0);
    f.F.hit.position.y = f.alto / 2 * n + f.bob + f.dy;
    if (f.F.blob) { f.F.blob.position.y = f.sueloY != null ? f.sueloY - f.raiz.position.y + 0.03 : 0.02; const h = clamp(f.bob + f.dy + flota * f.amp + (f.sueloY != null ? f.raiz.position.y - f.sueloY : 0), 0, 5); f.F.blob.material.opacity = clamp(1 - h * 0.18, 0.35, 1) * ap; f.F.blob.scale.set(f.alto * (1.15 - h * 0.06) * ap, f.alto * (0.75 - h * 0.04) * ap, 1); }
}
function quitarFicha(f) {
    f.vivo = false;
    E.grupoF.remove(f.raiz); f.F.liberar();
    const i = E.fichas.indexOf(f); if (i >= 0) E.fichas.splice(i, 1);
}
function posFicha(f) { return mundoDe(f.hit); }

function explorar(f) {
    if (f.exp || !f.vivo) return Promise.resolve();
    f.exp = true;
    const d = ficha(f.id), a = animDe(f.id), p = posFicha(f), base = f.raiz.getWorldPosition(V3());
    sonarAlguno([d.reaccion, d.sonido, "aparece"].filter(Boolean));
    mirarA(p, 1800);
    E.viv.exc = Math.min(1, E.viv.exc + 0.35);
    const fin = function () { f.giro = 0; f.rz = 0; f.rx = 0; f.tx = 0; f.sq.set(1, 1, 1); f.exp = false; if (f.F.glint) f.F.glint.material.opacity = 0; };
    let pr;
    if (a === "suave") {          // se hunde mullido, rebota y suelta pelusitas
        E.fx.emitir(p, 12, { vel: 0.9, g: -0.4, vida: 1.6, s: 0.34, colores: [0xffffff, 0xfff0d6, 0xffe0f0], dispersa: 1 });
        pr = anim(1000, function (u) { const d1 = Math.sin(u * TAU * 1.5) * Math.pow(1 - u, 1.6); f.sq.set(1 + 0.12 * d1, 1 - 0.22 * d1, 1 + 0.12 * d1); f.rz = Math.sin(u * TAU * 2) * 0.1 * (1 - u); f.bob = Math.max(0, -d1) * 0.18; }, "linear");
    } else if (a === "blando") {  // squash blandito y recupera con gelatina
        sonarAlguno(["squish", "plof"]);
        E.fx.emitir(p, 8, { vel: 1.1, g: -0.3, vida: 1.2, s: 0.34, colores: [0xffffff, 0xffe8f4], dispersa: 0.7 });
        pr = anim(1100, function (u) { const s = Math.sin(u * Math.PI * 3.6) * Math.pow(1 - u, 1.3); f.sq.set(1 + 0.3 * s, 1 - 0.5 * s, 1 + 0.26 * s); f.bob = Math.max(0, -s) * 0.22; }, "linear");
    } else if (a === "aspero") {  // vibra y suelta granitos
        pr = anim(820, function (u) { const k = 1 - u * 0.5; f.tx = Math.sin(u * 110) * 0.09 * k; f.rz = Math.sin(u * 83) * 0.06 * k; f.sq.set(1 + Math.sin(u * 70) * 0.025, 1, 1); if (Math.random() < 0.55 && u < 0.92) E.fx.emitir(p, 1, { vel: 1.0, g: 4.2, vida: 0.9, s: 0.2, colores: [0xc9a26b, 0xe2c08d, 0x8c6a35, 0xb88b52], dir: V3(0, 0.25, 0.4), abre: 1.3, dispersa: 0.5 }); }, "linear");
    } else if (a === "rugoso") {  // tiembla marcando bultos, sueltan trocitos
        pr = anim(900, function (u) { const k = 1 - u * 0.4, w = u * 40; f.rz = Math.sin(w) * 0.07 * k; f.rx = Math.cos(w * 0.8) * 0.06 * k; f.tx = Math.sin(w * 1.7) * 0.03 * k; f.sq.set(1 + Math.max(0, Math.sin(w * 1.3)) * 0.05, 1 + Math.max(0, Math.sin(w * 1.3 + 2)) * 0.05, 1); if (Math.random() < 0.18 && u < 0.9) E.fx.emitir(p, 1, { vel: 0.9, g: 3.2, vida: 0.8, s: 0.18, colores: [0x8c6a35, 0x6e8b3d, 0xa8845a], dir: V3(0, 0.2, 0.3), abre: 1.2, dispersa: 0.5 }); }, "linear");
    } else {                      // liso/duro: gira sobre su eje con un destello que recorre la superficie
        sonar("destello"); sonarAlguno(["clinc", "clin", "cristalBrilla"]);
        const gl = f.F.glint;
        pr = anim(1050, function (u) {
            f.giro = EASE.sine(u) * TAU; f.F.brillo.material.opacity = Math.sin(u * Math.PI) * 0.5;
            if (gl) { const g1 = clamp((u - 0.15) / 0.55, 0, 1); gl.position.x = lerp(-0.6, 0.6, g1) * f.alto * 0.7; gl.material.opacity = Math.sin(g1 * Math.PI) * 0.95; }
            if (u > 0.55 && u < 0.62) { E.fx.emitir(p, 5, { vel: 1.8, g: 0, vida: 0.5, s: 0.26, colores: [0xffffff, 0xe7f5ff, 0xfff3bf], dispersa: 0.9 }); }
        }, "linear");
    }
    void base;
    return pr.then(fin, fin);
}

/** Retira las fichas del reto anterior (se hunden y se apagan). */
function salidaFichas() {
    const lista = E.fichas.slice();
    lista.forEach(function (f) { f.enCofre = true; });
    return Promise.all(lista.map(function (f, i) { return tw(f.raiz.scale, { x: 0.01, y: 0.01, z: 0.01 }, 300, "in", i * 50); })).then(function () { lista.forEach(quitarFicha); if (E.M && E.M.vaciar) E.M.vaciar(); });
}

function colocarFichas(ids, demo) {
    const preparar = Promise.all(ids.filter(function (id) { return !tieneModelo3D(id); }).map(function (id) { return prepararFicha(id, svgDe(id)); }));
    return Promise.race([preparar, sleep(4500)]).then(function () {
        const fs = ids.map(function (id, k) { const f = nuevaFicha(id, k, E.lay.ficha); f.demo = !!demo; return f; });
        E.M.colocar(fs);
        sonar("aparece");
        const modo = E.mec === "burbujas" || E.mec === "cuerda" ? "crece" : "cae";
        return Promise.all(fs.map(function (f, i) { return entradaFicha(f, i, modo); }));
    });
}
/** Las opciones entran una a una: caen con rebote y polvo (carrusel, faro) o crecen con elástico (burbujas, cuerda). */
function entradaFicha(f, i, modo) {
    f.ap = 0.001; if (modo === "cae") f.dy = 3.6;
    return sleep(100 + i * 150).then(function () {
        if (!f.vivo) return;
        if (modo === "crece") {
            f.F.brillo.material.opacity = 0.6; sonarAlguno(["pop", "aparece"]);
            return tw(f, { ap: 1 }, 620, "elastic").then(function () { f.F.brillo.material.opacity = 0; });
        }
        f.ap = 1;
        setTimeout(function () {
            if (!f.vivo) return;
            const b = f.raiz.getWorldPosition(V3());
            E.fx.emitir(b, 10, { vel: 1.6, g: 0.4, vida: 0.7, s: 0.34, colores: [0xffffff, 0xe8e0ff, 0xd8f0ff], dispersa: 1, dir: V3(0, 0.15, 0), abre: 1.6 });
            sonarAlguno(["soltar", "tap"]);
            anim(380, function (u) { const s = Math.sin(u * Math.PI * 2.2) * (1 - u); f.sq.set(1 + 0.2 * s, 1 - 0.28 * s, 1 + 0.2 * s); }, "linear").then(function () { f.sq.set(1, 1, 1); });
        }, 560 * 0.36);
        return tw(f, { dy: 0 }, 560, "bounce");
    });
}

// ------------------------------------------------------------------ gemas, luces de resultado y reacciones
function pulsarGema(k, estado) {
    const g = E.cofre.gemas[k]; if (!g) return Promise.resolve();
    g.pulso = 1; E.cofre.setGema(k, estado || "ambar");
    const p = E.cofre.gemas[k].grupo.getWorldPosition(V3());
    E.fx.emitir(p, 5, { vel: 1.6, g: 0, vida: 0.5, s: 0.3, colores: [0xfff3bf, 0xffd43b] });
    return sleep(200);
}
function resetGemas() { E.cofre.gemas.forEach(function (g, k) { E.cofre.setGema(k, "neutra"); g.temblor = 0; }); }
function latir(hasta) {
    const tk = ++E.latidoTk; let fin = false;
    Promise.resolve(hasta).then(function () { fin = true; }, function () { fin = true; });
    sonar("altavoz");
    (function paso(n) {
        if (tk !== E.latidoTk || n > 15 || (fin && n >= 3)) return;
        const k = n % 3, g = E.cofre.gemas[k];
        if (g && g.estado === "neutra") { sonar("tic"); g.pulso = 1; E.fx.emitir(g.grupo.getWorldPosition(V3()), 4, { vel: 1.4, g: 0, vida: 0.5, s: 0.28, colores: [0xfff3bf, 0x9fd0ff] }); }
        sleep(620).then(function () { paso(n + 1); });
    })(0);
}
function comprobarGemas(ev, n) {
    let p = Promise.resolve();
    for (let k = 0; k < (n || 3); k++) (function (k) {
        p = p.then(function () { return sleep(300); }).then(function () {
            sonar("tic");
            return pulsarGema(k, "ambar").then(function () {
                const g = E.cofre.gemas[k];
                if (ev.cumple[k]) { E.cofre.setGema(k, "verde"); sonar("gemaOk"); E.fx.emitir(g.grupo.getWorldPosition(V3()), 7, { vel: 2.2, g: 0, vida: 0.6, s: 0.32, colores: [0x8ce99a, 0xffffff] }); return sleep(120); }
                E.cofre.setGema(k, "gris"); sonar("gemaNo"); g.temblor = 1; return sleep(260);
            });
        });
    })(k);
    return p.then(function () { return sleep(300); });
}
function lampara(res) {
    const col = res === "acierto" ? COLR.verde : res === "casi" ? COLR.amarillo : COLR.naranja;
    E.viv.lamp.c.setHex(col); E.viv.lamp.t = 2.8;
    if (res === "casi") sonar("luzAmarilla"); else if (res === "acierto") sonar("luzVerde"); else sonar("ups");
}
function vibrarCofre(ms, fuerza) {
    return anim(ms, function (p) { const k = (1 - p) * fuerza; E.cofre.vibraX = Math.sin(p * 70) * k * 0.12; E.cofre.vibra = Math.sin(p * 60) * k * 0.025; }, "linear").then(function () { E.cofre.vibraX = 0; E.cofre.vibra = 0; });
}

/** Reacción del cofre ante un error (según el tipo) mientras el objeto está sobre la boca. */
function reaccion(f, ev) {
    const tipo = ev.resultado, b = boca();
    destelloEstado("opaco", 2400);
    E.shake = 0.3;
    if (tipo === "casi") {
        const d = ficha(f.id);
        sonarAlguno([d.reaccion, d.sonido].filter(Boolean));
        E.fx.emitir(b, 10, { vel: 2.4, g: 0, vida: 0.8, s: 0.3, colores: [0xfff3bf, 0xffd43b] });
        return Promise.all([tw(f.raiz.position, { y: f.raiz.position.y + 0.9 }, 260, "out"), tw(E.cofre.pivote.rotation, { x: -0.22 }, 130, "sine")]).then(function () { return Promise.all([tw(f.raiz.position, { y: f.raiz.position.y - 0.9 }, 260, "sine"), tw(E.cofre.pivote.rotation, { x: -E.perma * 1.95 }, 220, "sine")]); }).then(function () { return sleep(300); });
    }
    if (tipo === "aspero") {
        sonar("raspa");
        E.fx.emitir(b, 24, { vel: 1.8, g: 4, vida: 1.3, s: 0.24, colores: [0xc9a26b, 0xe2c08d, 0x8c6a35, 0xd8d0c0], dispersa: 1.4, dir: V3(0, 0.5, 0.6), abre: 1.3 });
        return Promise.all([vibrarCofre(760, 1.6), tw(f.raiz.position, { x: f.raiz.position.x + 0.0 }, 760)]).then(function () { return sleep(200); });
    }
    if (tipo === "blando") {
        sonarAlguno(["boing", "squish"]);
        E.fx.emitir(b, 8, { vel: 1.4, g: -0.3, vida: 1.2, s: 0.4, colores: [0xffffff, 0xffe8f4], dispersa: 0.8 });
        const y0 = f.raiz.position.y;
        return anim(1000, function (p) { const r = Math.abs(Math.sin(p * Math.PI * 2.5)) * Math.pow(1 - p, 1.3); f.raiz.position.y = y0 + r * 1.3; const sq = Math.max(0, 1 - r * 6) * 0 + (r < 0.05 ? 0.25 * (0.05 - r) * 20 : 0); f.sq.set(1 + sq * 0.5, 1 - sq * 0.8, 1); }, "linear").then(function () { f.raiz.position.y = y0; f.sq.set(1, 1, 1); return sleep(150); });
    }
    sonar("toctoc");
    return Promise.all([vibrarCofre(520, 0.8)]).then(function () { return sleep(250); });
}

/** Acierto por fases (≈3 s): anticipación, tapa con rebote, columna de luz, el objeto sube y crece, órbita de cámara y cierre suave. */
function animAcierto(f, demo) {
    const C = E.cofre, b = boca(), col = [0xffffff, 0xfff3bf, 0x45e0ff, 0xff5fd2, 0x9b7bff, 0x62f5c2];
    E.viv.fiesta = Math.max(E.viv.fiesta, 0.8); destelloEstado("alegre", 2800); destelloAccion("aplaude", 1500);
    if (E.mundo && E.mundo.on) E.mundo.on("acierto");
    f.hecho = true; E.cofreAnhela = 0;
    const colM = E.columna.material;
    return vibrarCofre(260, 0.7).then(function () {
        sonar("cofreAbre"); E.shake = 0.14;
        return tw(C, { abre: 1.12 }, 230, "out", 0, function () { C.setAbre(C.abre); });
    }).then(function () {
        tw(C, { abre: 1 }, 160, "sine", 0, function () { C.setAbre(C.abre); });
        sonar("chimeglimmer"); setTimeout(function () { sonar("cristalBrilla"); }, 350);
        E.zoom = 1;
        E.rayosT = E.rayosDur = 1.9; E.rayos.position.copy(b); E.rayos.position.y += 0.3; E.rayos.material.color.setHex(0xfff3b0);
        E.columna.position.set(b.x, b.y + 5.2, b.z); E.columna.scale.set(0.2, 1, 0.2); E.columna.visible = true; colM.opacity = 0;
        tw(E.columna.scale, { x: 1, z: 1 }, 380, "out"); tw(colM, { opacity: 0.5 }, 260, "out");
        E.arco.position.set(b.x, b.y - 0.8, b.z - 1.2); E.arco.visible = true; E.arco.scale.setScalar(0.1);
        E.arco.children.forEach(function (m) { m.material.opacity = 0.85; });
        tw(E.arco.scale, { x: 1.45, y: 1.45, z: 1.45 }, 650, "out");
        E.fx.emitir(b, 80, { vel: 6.5, g: 2, vida: 1.5, s: 0.55, colores: col, arrastre: 0.8 });
        E.esq.emitir(b, 44, { vel: 7, arriba: true, s: 0.22, colores: col, vida: 2.2, g: 9 });
        tw(E, { orbita: 0.22 }, 1500, "sine");
        const base = f.raiz.position.clone();
        return anim(900, function (p) {
            f.raiz.position.set(lerp(base.x, b.x, Math.min(1, p * 3)), b.y + Math.sin(p * Math.PI * 0.5) * 2.6 + Math.sin(p * 9) * 0.04, lerp(base.z, b.z + 1.2, p));
            f.giro = p * TAU * 1.5;
            const s = lerp(0.5, 1.45, EASE.out(Math.min(1, p))) + Math.sin(p * Math.PI * 3) * 0.05 * (1 - p); f.raiz.scale.setScalar(s);
            if (Math.random() < 0.7) E.fx.emitir(f.raiz.position.clone().add(V3(0, f.alto * 0.5, 0)), 1, { vel: 0.5, g: 0, vida: 0.6, s: 0.3, colores: col });
        }, "out");
    }).then(function () {
        f.giro = 0;
        E.fx.emitir(f.raiz.position.clone().add(V3(0, f.alto * 0.5, 0)), 20, { vel: 3, g: 0, vida: 0.9, s: 0.4, colores: col });
        const ins = demo ? Promise.resolve() : insignia(b);
        const reb = anim(480, function (u) { const sn = Math.sin(u * Math.PI * 3) * (1 - u); f.sq.set(1 + 0.12 * sn, 1 - 0.14 * sn, 1 + 0.12 * sn); }, "linear");
        return Promise.all([ins, reb]);
    }).then(function () { return sleep(100); }).then(function () {
        tw(colM, { opacity: 0 }, 420); E.arco.children.forEach(function (m) { tw(m.material, { opacity: 0 }, 500); });
        tw(E, { orbita: 0 }, 520, "sine");
        return Promise.all([tw(f.raiz.scale, { x: 0.01, y: 0.01, z: 0.01 }, 340, "in"), tw(C, { abre: E.perma || 0 }, 420, "out", 0, function () { C.setAbre(C.abre); })]);
    }).then(function () { E.arco.visible = false; E.columna.visible = false; E.orbita = 0; E.zoom = 0; f.sq.set(1, 1, 1); aterrizajeCofre(null); });
}
/** Impacto en el cofre: golpecito, anillo de luz y polvo. */
function aterrizajeCofre(f) {
    if (!f) return;
    const b = boca();
    E.cofre.golpe = 1; tw(E.cofre, { golpe: 0 }, 420, "elastic");
    E.anillo.position.set(b.x, b.y - 0.1, b.z); E.anillo.scale.setScalar(0.5); E.anillo.material.opacity = 0.9;
    tw(E.anillo.scale, { x: 3.2, y: 3.2, z: 3.2 }, 520, "out"); tw(E.anillo.material, { opacity: 0 }, 520, "sine");
    E.fx.emitir(b, 10, { vel: 2.2, g: 1, vida: 0.7, s: 0.3, colores: [0xfff3bf, 0xffffff, 0x9fe8ff], dispersa: 1.2 });
    E.cofreAnhela = 0;
}
/** Error con humor: el cofre escupe el objeto con un «puaj» y este vuelve rodando. */
function puaj(f) {
    const b = boca();
    destelloAccion("susto", 900);
    E.fx.emitir(b.clone().add(V3(0, 0.4, 0.8)), 6, { vel: 1.4, g: -0.2, vida: 1.1, s: 0.45, colores: [0xa9e34b, 0xc0eb75, 0xffffff] });
    E.cofre.golpe = 1; tw(E.cofre, { golpe: 0 }, 500, "elastic");
    const p0 = f.raiz.position.clone();
    return anim(320, function (u) { f.raiz.position.set(p0.x + u * 0.3, p0.y + Math.sin(u * Math.PI) * 1.4, p0.z + u * 1.4); f.giro = -u * TAU; const s = Math.sin(u * Math.PI); f.sq.set(1 - 0.12 * s, 1 + 0.2 * s, 1 - 0.12 * s); }, "out").then(function () { f.giro = 0; f.sq.set(1, 1, 1); });
}

function insignia(desde) {
    const ins = crearInsignia(); ins.position.copy(desde).add(V3(0, 1.2, 0.8)); ins.scale.setScalar(0.1); E.scene.add(ins);
    sonar("medalla");
    const destino = pantallaAMundo(210, 46, 9);
    const a = ins.position.clone();
    return tw(ins.scale, { x: 1.5, y: 1.5, z: 1.5 }, 320, "back").then(function () {
        return anim(700, function (p) {
            ins.position.lerpVectors(a, destino, p); ins.position.y += Math.sin(p * Math.PI) * 1.2; ins.rotation.y += 0.25; ins.rotation.z = Math.sin(p * 9) * 0.2; ins.scale.setScalar(lerp(1.5, 0.55, p));
            if (Math.random() < 0.6) E.fx.emitir(ins.position, 1, { vel: 0.8, g: 0, vida: 0.5, s: 0.3, colores: [0x9fe8ff, 0xffffff, 0xffd43b] });
        }, "in", 300);
    }).then(function () { E.scene.remove(ins); liberar(ins); });
}

// ------------------------------------------------------------------ entrada: puntero sobre el canvas (coordenadas virtuales)
function enlazarEntrada(cv) {
    const virt = function (ev) { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; };
    cv.addEventListener("pointerdown", function (ev) {
        if (ev.isPrimary === false || (ev.button != null && ev.button > 0)) return;
        ev.preventDefault();
        const p = virt(ev);
        try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* puntero sintético */ }
        bajar(p.x, p.y, ev.pointerId, false);
    }, { passive: false });
    cv.addEventListener("pointermove", function (ev) { ev.preventDefault(); const p = virt(ev); mover(p.x, p.y, ev.pointerId); }, { passive: false });
    const fin = function (ev) { const p = virt(ev); subir(p.x, p.y, ev.pointerId); };
    cv.addEventListener("pointerup", fin); cv.addEventListener("pointercancel", fin); cv.addEventListener("lostpointercapture", fin);
    const soltarTodo = function () { if (E.puntero && !E.puntero.demo) subir(E.puntero.x, E.puntero.y, E.puntero.id); };
    window.addEventListener("blur", soltarTodo);
    document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });
}

function listaHits() {
    const l = [E.hitAlt, E.hitCofre, E.hitDest];
    return E.M && E.M.hits ? l.concat(E.M.hits()) : l;
}
function bajar(vx, vy, id, demo) {
    if (!E.listo || (!E.entradaOn && !demo) || E.pausado) return;
    if (E.puntero) return;
    E.tQuieto = 0;
    E.cofre.raiz.updateWorldMatrix(true, true);
    const tag = pico(vx, vy, listaHits());
    if (!demo && tag && tag.tipo === "altavoz") { E.altavozT = 0.7; emitir("altavoz"); return; }
    if (tag && tag.tipo === "destello" && !demo) { destelloEstado("alegre", 1100); sonar("destello"); E.fx.emitir(E.dest.raiz.position, 12, { vel: 2.4, g: 0, vida: 0.8, s: 0.35, colores: CRISTALES }); return; }
    if (E.ocupado && !demo) return;
    E.puntero = { id: id, x0: vx, y0: vy, x: vx, y: vy, demo: !!demo, total: 0, t0: performance.now(), tag: tag };
    E.viv.dedo = sobrePlano(vx, vy, 2.4);
    if (E.M && E.M.bajar) E.M.bajar(E.puntero, vx, vy, tag);
}
function mover(vx, vy, id) {
    const p = E.puntero;
    if (!p || p.id !== id) return;
    p.total += dist2(vx, vy, p.x, p.y);
    const px = p.x, py = p.y;
    p.x = vx; p.y = vy; E.tQuieto = 0;
    E.viv.dedo = sobrePlano(vx, vy, 2.4);
    if (E.M && E.M.mover) E.M.mover(p, vx, vy, px, py);
}
function subir(vx, vy, id) {
    const p = E.puntero;
    if (!p || p.id !== id) return;
    E.puntero = null; E.viv.dedo = null;
    if (E.M && E.M.subir) return E.M.subir(p, vx, vy);
}
/** Estela de luz que sigue al dedo (en el plano z ≈ 1). */
function estela(vx, vy, n) {
    const pw = pantallaAMundo(vx, vy, E.camera.position.distanceTo(V3(0, 3, 1.5)));
    E.fx.emitir(pw, n || 2, { vel: 0.5, g: 0, vida: 0.7, s: 0.34, colores: [0xfff3b0, 0x9fe8ff, 0xffd0f0], dispersa: 0.12 });
}

// ------------------------------------------------------------------ la jugada: el objeto llega a la boca del cofre
/** Con el objeto ya en el cofre: se comprueban las gemas y viene el resultado (en la demo, la correcta se corta antes de resolver). */
function llegada(f, demo) {
    const r = E.reto, ev = R().evaluar(r, f.id, E.cfg) || { resultado: "otro" };
    if (!ev.cumple || ev.cumple.length < 3) { const ok = ev.resultado === "acierto"; ev.cumple = ev.cumple && ev.cumple.length ? ev.cumple.concat([ok, ok, ok]).slice(0, 3) : [ok, ok, ok]; }
    E.ocupado = true; E.zoom = 0; aterrizajeCofre(f);
    const cortar = demo && ev.resultado === "acierto";
    if (cortar) { E.demoLlego = true; emitir("demoAcierto"); }
    return comprobarGemas(ev, cortar ? 1 : 3).then(function () {
        if (cortar) return;   // la demo se detiene aquí: no abre el cofre ni revela la respuesta
        lampara(ev.resultado);
        if (ev.resultado === "acierto") {
            if (!demo) E.resueltos++;
            const an = animAcierto(f, demo);
            if (!demo) emitir("correcto", { id: f.id, reto: r, anim: an });
            return an.then(function () { E.ocupado = false; });
        }
        const fin = reaccion(f, ev).then(function () { return (ev.resultado === "aspero" || ev.resultado === "otro" || ev.resultado === "ajeno") ? puaj(f) : null; });
        if (!demo) emitir("incorrecto", { id: f.id, reto: r, tipo: ev.resultado === "ajeno" ? "otro" : ev.resultado });
        return fin.then(function () { return E.M.regreso(f); }).then(function () { resetGemas(); f.enCofre = false; E.ocupado = false; });
    }, function (e) { console.error("[Cristal] llegada", e); E.ocupado = false; });
}

// ------------------------------------------------------------------ vuelo del objeto hacia el cofre (anticipación, estela, estiramiento y sombra que lo sigue)
/** Se agacha un instante antes de saltar (≈ 130 ms). */
function anticipar(f) { return anim(130, function (u) { const s = Math.sin(u * Math.PI / 2); f.sq.set(1 + 0.16 * s, 1 - 0.3 * s, 1 + 0.16 * s); }, "linear"); }
/** En vuelo: se estira en el sentido del salto y deja estela de luz. */
function vueloFx(f, p) {
    const st = Math.sin(p * Math.PI);
    f.sq.set(1 - 0.1 * st, 1 + 0.2 * st, 1 - 0.1 * st);
    if (Math.random() < 0.85) E.fx.emitir(f.raiz.position.clone().add(V3(0, f.alto * 0.5, 0)), 1, { vel: 0.35, g: 0, vida: 0.55, s: 0.32, colores: [0xfff3b0, 0x9fe8ff, 0xffd0f0, 0xffffff] });
}
function finVuelo(f) { f.sq.set(1, 1, 1); f.sueloY = null; }

// ------------------------------------------------------------------ MECÁNICAS
const MEC = {};

/** Tubo (cilindro) entre dos puntos del mundo, para cuerdas, haces y rayos. */
/** Altura real (mundo) del objeto 3D de una ficha, con la normalización de tamaño ya aplicada. */
function hg(f) { return (f.F.hObj || f.alto * 0.9) * (f.norm || 1); }
function tubo(mat, radio) { const m = new THREE.Mesh(unicoCil(), mat); m.userData.radio = radio; return m; }
let _cil = null;
function unicoCil() { if (!_cil) { _cil = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false); _cil.userData = { compartido: true }; } return _cil; }
function estirar(m, a, b, radio) {
    const d = b.clone().sub(a), l = d.length() || 0.001;
    m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(radio, l, radio); m.quaternion.setFromUnitVectors(UP, d.normalize());
}

// ---- carrusel: el aro de objetos gira alrededor del cofre ------------------------------------------------------------------
MEC.carrusel = (function () {
    const RX = 5.6, RZ = 3.9, KPX = 0.0058, ALTO = 4.2;
    const S = { ang: 0, vel: 0, snap: null, frente: 0, rayo: null, cono: null, spot: null };
    const cuarto = Math.PI / 2;
    /** Toque: si el rayo atraviesa el cofre, gana el cofre aunque la ficha del frente esté delante (solo explora la parte de la ficha que no lo solapa). */
    function picoCarrusel(vx, vy) {
        NDC.set(vx / W * 2 - 1, 1 - vy / H * 2); RAY.setFromCamera(NDC, E.camera);
        const tags = RAY.intersectObjects(listaHits(), false).map(function (h) { return h.object.userData.tag; });
        if (!tags.length) return null;
        const fr = E.fichas.filter(function (q) { return q.k === frenteIdx(); })[0];
        if (tags[0].tipo === "ficha" && tags[0].f === fr) { const c = tags.filter(function (t) { return t.tipo === "cofre"; })[0]; if (c) return c; }
        return tags[0];
    }
    function theta(f) { return S.ang + f.k * cuarto; }
    function frenteIdx() { return ((Math.round(-S.ang / cuarto) % 4) + 4) % 4; }
    function colocarFicha(f) {
        const th = theta(f), c = E.cofre.raiz.position;
        f.raiz.position.set(c.x + Math.sin(th) * RX, 0.2 + (1 - Math.cos(th)) / 2 * ALTO, c.z + Math.cos(th) * RZ);
        f.yaw = -Math.sin(th) * 0.45; f.amp = 0.05;
        f.hitK = 0.5;   // toque ajustado al dibujo: no tapa al cofre
    }
    function snapA(objetivo) {
        if (S.snap) return S.snap;
        const a0 = S.ang; S.vel = 0;
        const p = anim(conf("carruselEncajeMs", 420), function (u) { S.ang = lerp(a0, objetivo, u); }, "back").then(function () { S.snap = null; S.ang = objetivo; llegadaFrente(); });
        S.snap = p; return p;
    }
    function llegadaFrente() {
        const f = E.fichas.filter(function (q) { return q.k === frenteIdx(); })[0];
        if (f && E.entradaOn !== undefined && !E.ocupado) { sonar("carruselTic"); explorar(f); E.viv.exc = Math.min(1, E.viv.exc + 0.4); }
    }
    function traerAlFrente(f) {
        let objetivo = -f.k * cuarto, d = objetivo - S.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
        return snapA(S.ang + d);
    }
    function dxPara(f) { let objetivo = -f.k * cuarto, d = objetivo - S.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); return d / KPX; }
    function saltaAlCofre(f) {
        if (f.enCofre) return Promise.resolve();
        E.ocupado = true; f.enCofre = true; sonar("soltar");
        const a = f.raiz.position.clone(), b = boca();
        const ms = Math.min(conf("carruselCofreMs", 900), 760);
        mirarA(b, 1500); f.sueloY = a.y; E.cofreAnhela = 1;
        return anticipar(f).then(function () {
            return anim(ms, function (p) {
                f.raiz.position.set(lerp(a.x, b.x, p), lerp(a.y, b.y + 0.1, p) + Math.sin(p * Math.PI) * 3.0, lerp(a.z, b.z, p));
                f.giro = p * TAU; f.raiz.scale.setScalar(lerp(1, 0.55, p)); f.yaw = lerp(f.yaw, 0, p); vueloFx(f, p);
            }, "linear");
        }).then(function () { finVuelo(f); sonar("agarrar"); return llegada(f, E.puntero ? E.puntero.demo : E.demoOn); });
    }
    return {
        montar: function () {
            // rayo de luz sobre el hueco de enfrente
            const m = new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
            S.cono = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.3, 8, 20, 1, true), m); S.cono.renderOrder = 6;
            const c = E.cofre.raiz.position; S.cono.position.set(c.x, 4.1, c.z + RZ); E.grupoM.add(S.cono);
            const sueloLuz = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.65, 32), new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
            sueloLuz.rotation.x = -Math.PI / 2; sueloLuz.position.set(c.x, 0.06, c.z + RZ); E.grupoM.add(sueloLuz); S.anillo = sueloLuz;
            S.spot = new THREE.SpotLight(0xfff0c0, 70, 14, 0.5, 0.6, 1.3); S.spot.position.set(c.x, 8.5, c.z + RZ + 0.5); S.spot.target.position.set(c.x, 0.5, c.z + RZ); E.grupoM.add(S.spot, S.spot.target);
            S.ang = 0; S.vel = 0; S.snap = null;
        },
        desmontar: function () { E.grupoM.remove(S.cono, S.spot, S.spot.target); S.cono.geometry.dispose(); S.cono.material.dispose(); },
        colocar: function (fs) {
            // al frente siempre empieza un distractor (nunca la correcta)
            const r = E.reto, kc = r ? fs.findIndex(function (f) { return f.id === r.correcta; }) : -1;
            const cand = fs.map(function (f) { return f.k; }).filter(function (k) { return k !== kc; });
            const k0 = cand.length ? cand[Math.floor(Math.random() * cand.length)] : 0;
            S.ang = -k0 * cuarto; S.frente = k0; S.vel = 0; S.snap = null; fs.forEach(colocarFicha);
        },
        hits: function () { return E.fichas.map(function (f) { return f.hit; }); },
        tick: function (dt) {
            const ocupada = E.ocupado;
            if (!ocupada && !S.snap) {
                const p = E.puntero;
                if (p && p.arr) { /* el dedo manda */ }
                else if (Math.abs(S.vel) > 0.9) { S.ang += S.vel * dt; S.vel *= Math.pow(conf("carruselInercia", 0.92), dt * 60); }
                else if (E.fichas.length && !p) { const ob = Math.round(S.ang / cuarto) * cuarto; if (Math.abs(ob - S.ang) > 0.002 || Math.abs(S.vel) > 0) { S.vel = 0; snapA(ob); } }
            }
            const fi = frenteIdx();
            if (fi !== S.frente) { S.frente = fi; sonar("carruselTic"); if (E.mundo && E.mundo.on) E.mundo.on("giro"); }
            E.fichas.forEach(function (f) {
                if (f.enCofre) return;
                colocarFicha(f);
                const th = theta(f), cerca = Math.max(0, Math.cos(th));
                const delFrente = f.k === fi && !S.snap && Math.abs(S.vel) < 1;
                f.bob = delFrente ? 0.28 : 0; f.F.brillo.material.opacity = lerp(f.F.brillo.material.opacity, delFrente ? 0.35 : 0, Math.min(1, dt * 6));
                void cerca;
            });
            S.cono.material.opacity = 0.05 + 0.025 * Math.sin(E.t * 2); S.anillo.visible = E.fichas.length > 0; S.anillo.scale.setScalar(1 + 0.05 * Math.sin(E.t * 4));
            S.cono.visible = E.fichas.length > 0; S.spot.visible = E.fichas.length > 0;
        },
        bajar: function (p, vx, vy, tag) {
            if (S.snap) { return; }
            p.arr = false; p.lx = vx; p.vel = 0; p.tag0 = picoCarrusel(vx, vy) || tag; S.vel = 0;
        },
        mover: function (p, vx, vy) {
            if (S.snap) return;
            const dx = vx - p.lx; p.lx = vx;
            if (!p.arr && p.total >= conf("carruselArrastreMin", 24)) p.arr = true;
            if (p.arr) { S.ang += dx * KPX; S.vel = lerp(S.vel, dx * KPX * 60, 0.35); estela(vx, vy, 1); }
        },
        subir: function (p, vx, vy) {
            if (p.arr) { S.vel = p.demo ? 0 : clamp(S.vel, -5, 5); return; }
            // toque: sobre el cofre lo llama; sobre una ficha la trae al frente y explora
            const tag = p.tag0 || picoCarrusel(vx, vy);
            if (!tag) return;
            if (tag.tipo === "cofre") { const f = E.fichas.filter(function (q) { return q.k === frenteIdx(); })[0]; if (f && !E.ocupado) { const esp = S.snap || Promise.resolve(); return esp.then(function () { return saltaAlCofre(f); }); } }
            if (tag.tipo === "ficha" && !E.ocupado) { const f = tag.f; if (f.k === frenteIdx() && !S.snap) { explorar(f); } else traerAlFrente(f); }
        },
        regreso: function (f) {
            const ms = 520; f.enCofre = true;
            const a = f.raiz.position.clone(); sonar("regreso");
            return anim(ms, function (p) {
                const th = theta(f), c = E.cofre.raiz.position, b = V3(c.x + Math.sin(th) * RX, 0.2 + (1 - Math.cos(th)) / 2 * ALTO, c.z + Math.cos(th) * RZ);
                f.raiz.position.lerpVectors(a, b, p); f.raiz.position.y += Math.sin(p * Math.PI) * 1.2; f.giro = (1 - p) * f.giro; f.raiz.scale.setScalar(lerp(0.55, 1, p));
            }, "sine").then(function () { f.giro = 0; f.raiz.scale.setScalar(1); f.enCofre = false; });
        },
        puntosGesto: function (f) {
            const trazos = [], dx = dxPara(f);
            if (Math.abs(dx) > 8) {
                const x0 = clamp(640 - dx / 2, 140, 1000), pts = [];
                for (let i = 0; i <= 12; i++) pts.push({ x: x0 + dx * Math.sin(i / 12 * Math.PI / 2), y: 672 });   // frena al final: sin inercia
                trazos.push(pts);
            }
            trazos.push([function () { return aVirtual(boca().add(V3(0, 0.4, 0.6))); }]);
            return { trazos: trazos, pausa: 1500, mantener: 120, ms: 900 };
        },
        vaciar: function () { },
        info: function () { return { ang: S.ang, frente: frenteIdx() }; }
    };
})();

// ---- faro: el haz salta de islote en islote y el gran botón envía al objeto iluminado -------------------------------------------
MEC.faro = (function () {
    const S = { idx: 0, sobre: null, transito: false, timer: 0, haz: null, cono: null, spot: null, destino: V3(), origen: V3(), boton: null, prev: null, prevT: -9, rayo: null, enviando: false, pres: 0 };
    const XS = [-1.7, 0.55, 2.8, 5.05], ZF = 3.1;   // los islotes van a la derecha: la izquierda queda libre para Zoe, su globo y el botón
    function centro(f) { return f.raiz.position.clone().add(V3(0, f.alto * 0.6, 0)); }
    function apuntar(p) { S.destino.copy(p); }
    function botonPos() { return V3(-3.6, 0.1, 3.5); }
    function siguiente() {
        if (!E.fichas.length) return;
        S.transito = true;
        if (S.sobre) { S.prev = S.sobre; S.prevT = E.t; }
        S.sobre = null; S.idx = (S.idx + 1) % E.fichas.length;
        const f = E.fichas[S.idx], a = S.destino.clone(), b = centro(f), ms = conf("faroGiroMs", 700);
        sonar("faro");
        anim(ms, function (p) { S.destino.lerpVectors(a, b, p); S.destino.y += Math.sin(p * Math.PI) * 1.4; }, "sine").then(function () {
            S.transito = false; S.sobre = f; S.llegoT = E.t; mirarA(posFicha(f), 1800);
            if (E.mundo && E.mundo.mirarA) E.mundo.mirarA(centro(f));
            sonar("hielo");
            E.fx.emitir(centro(f), 10, { vel: 1.6, g: 0, vida: 0.8, s: 0.3, colores: [0xfff3b0, 0xbfeaff, 0xffffff] });
            S.timer = conf("faroPausaMs", 1800) / 1000;
        });
    }
    function enviar(f) {
        if (E.ocupado || f.enCofre) return Promise.resolve();
        E.ocupado = true; f.enCofre = true; S.enviando = true; sonar("rayo");
        const a = f.raiz.position.clone(), b = boca(), ms = 760;
        mirarA(b, 1500); f.sueloY = a.y; E.cofreAnhela = 1;
        S.rayo.visible = true;
        return anticipar(f).then(function () {
            return anim(ms, function (p) {
                f.raiz.position.set(lerp(a.x, b.x, p), lerp(a.y, b.y, p) + Math.sin(p * Math.PI) * 2.6, lerp(a.z, b.z, p));
                f.giro = p * TAU * 1.5; f.raiz.scale.setScalar(lerp(1, 0.55, p)); vueloFx(f, p);
                estirar(S.rayo, S.destinoLampa, f.raiz.position.clone().add(V3(0, f.alto * 0.5, 0)), 0.06 + 0.05 * Math.sin(p * 30));
            }, "sine");
        }).then(function () { finVuelo(f); S.rayo.visible = false; S.enviando = false; sonar("agarrar"); return llegada(f, E.puntero ? E.puntero.demo : E.demoOn); });
    }
    function botonAprieta() {
        if (E.ocupado) return;
        const listo = S.sobre || (S.prev && E.t - S.prevT < conf("faroBotonMs", 350) / 1000 ? S.prev : null);
        S.pres = 1; tw(S, { pres: 0 }, 480, "elastic"); sonar("tap");
        if (!listo || listo.enCofre) { sonar("toctoc"); return; }
        enviar(listo);
    }
    return {
        montar: function () {
            const lamp = (E.mundo.lampara || V3(-5.5, 6.5, -3)).clone(); S.destinoLampa = lamp;
            const mHaz = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
            S.cono = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), mHaz); S.cono.renderOrder = 6; S.cono.frustumCulled = false; E.grupoM.add(S.cono);
            S.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff1b0, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); S.halo.renderOrder = 8; E.grupoM.add(S.halo);
            S.spot = new THREE.SpotLight(0xfff0c0, 260, 40, 0.3, 0.55, 1.2); S.spot.position.copy(lamp); E.grupoM.add(S.spot, S.spot.target);
            S.rayo = tubo(new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 0.08); S.rayo.visible = false; S.rayo.frustumCulled = false; E.grupoM.add(S.rayo);
            // el gran botón luminoso (abajo al centro)
            const g = new THREE.Group(), oro = matOro();
            const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.35, 28), new THREE.MeshStandardMaterial({ color: 0x1a2a78, roughness: 0.45, metalness: 0.3 })); base.position.y = 0.17; base.castShadow = true; g.add(base);
            const aro = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.1, 8, 28), oro); aro.rotation.x = Math.PI / 2; aro.position.y = 0.36; g.add(aro);
            const mc = new THREE.MeshPhysicalMaterial({ color: 0xffd25a, emissive: 0xffa800, emissiveIntensity: 0.6, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.95 });
            const cupula = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 12, 0, TAU, 0, Math.PI / 2), mc); cupula.position.y = 0.36; g.add(cupula);
            const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffe08a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(4.2, 4.2, 1); halo.position.y = 0.8; g.add(halo);
            const hit = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.6; hit.userData.tag = { tipo: "boton" }; g.add(hit);
            g.position.copy(botonPos()); g.scale.setScalar(0.78); E.grupoM.add(g);
            S.boton = { g: g, mc: mc, halo: halo, hit: hit, cupula: cupula };
            S.idx = -1; S.sobre = null; S.transito = false; S.timer = 1.2; S.prev = null; S.destino.copy(E.mundo.lampara).add(V3(0, -1, 4));
        },
        desmontar: function () { E.grupoM.clear(); },
        colocar: function (fs) {
            fs.forEach(function (f, i) { f.raiz.position.set(XS[i], 0.2, ZF + (i % 2 === 0 ? 0.12 : -0.12)); f.amp = 0.04; });
            S.idx = -1; S.sobre = null; S.transito = false; S.timer = 1.0; S.prev = null;
            if (E.mundo.mirarA) E.mundo.mirarA(null);
        },
        hits: function () { return E.fichas.map(function (f) { return f.hit; }).concat([S.boton.hit]); },
        tick: function (dt, t) {
            const lamp = S.destinoLampa;
            if (E.fichas.length && !E.ocupado && !S.transito) {
                if (S.sobre) { S.timer -= dt; if (S.timer <= 0) siguiente(); }
                else if (!S.sobre) { S.timer -= dt; if (S.timer <= 0) siguiente(); }
            }
            // haz: cono del faro al destino
            const dst = S.destino.clone();
            if (S.sobre && !S.transito) dst.copy(centro(S.sobre));
            const visible = E.fichas.length > 0;
            S.cono.visible = visible && !S.enviando; S.spot.visible = visible;
            const dir = dst.clone().sub(lamp), largo = dir.length();
            S.cono.position.copy(lamp).add(dst).multiplyScalar(0.5);
            S.cono.scale.set(1.05 + (S.sobre ? 0 : 0.2), largo, 1.05 + (S.sobre ? 0 : 0.2));
            S.cono.quaternion.setFromUnitVectors(UP, lamp.clone().sub(dst).normalize());
            S.spot.target.position.copy(dst); S.cono.material.opacity = 0.2 + 0.05 * Math.sin(t * 3);
            S.halo.position.copy(dst); S.halo.visible = visible && !S.enviando; S.halo.material.opacity = lerp(S.halo.material.opacity, S.sobre && !S.transito ? 0.55 : 0.3, Math.min(1, dt * 8)); S.halo.scale.setScalar(S.sobre && !S.transito ? 3.0 + 0.2 * Math.sin(t * 6) : 2.0);
            if (E.mundo.mirarA && !S.sobre && !S.transito) E.mundo.mirarA(null);
            // el iluminado se eleva
            E.fichas.forEach(function (f) { if (f.enCofre) return; const objetivo = S.sobre === f ? 0.8 : 0; f.bob = lerp(f.bob, objetivo, Math.min(1, dt * 6)); f.F.brillo.material.opacity = lerp(f.F.brillo.material.opacity, S.sobre === f ? 0.5 : 0, Math.min(1, dt * 6)); });
            // botón: se enciende cuando la luz está sobre un objeto
            const listo = !!S.sobre && !E.ocupado;
            const b = S.boton;
            b.mc.emissiveIntensity = lerp(b.mc.emissiveIntensity, listo ? 1.5 + Math.sin(t * 8) * 0.4 : 0.35, Math.min(1, dt * 8)); b.halo.material.opacity = lerp(b.halo.material.opacity, listo ? 0.9 : 0.25, Math.min(1, dt * 8));
            b.cupula.scale.y = 1 - S.pres * 0.35 + (listo ? Math.sin(t * 8) * 0.03 : 0); 
        },
        bajar: function (p, vx, vy, tag) { p.tag0 = tag; },
        mover: function () { },
        subir: function (p, vx, vy) {
            const tag = p.tag0 || pico(vx, vy, listaHits());
            if (!tag || p.total > 40) return;
            if (tag.tipo === "boton") { botonAprieta(); return; }
            if (tag.tipo === "ficha" && !E.ocupado) explorar(tag.f);
        },
        regreso: function (f) {
            const a = f.raiz.position.clone(), b = V3(XS[f.k], 0.2, ZF + (f.k % 2 === 0 ? 0.12 : -0.12)); sonar("regreso");
            return anim(560, function (p) { f.raiz.position.lerpVectors(a, b, p); f.raiz.position.y += Math.sin(p * Math.PI) * 1.5; f.giro = (1 - p) * f.giro; f.raiz.scale.setScalar(lerp(0.55, 1, p)); }, "sine").then(function () { f.giro = 0; f.raiz.scale.setScalar(1); S.timer = 0.5; });
        },
        puntosGesto: function (f) {
            const bp = function () { return aVirtual(botonPos().add(V3(0, 0.8, 0))); };
            return { trazos: [[bp]], mantener: 140, esperar: function () { return esperarCond(function () { return S.sobre === f && !S.transito && E.t - (S.llegoT || 0) > 0.5; }, 45000); } };
        },
        vaciar: function () { S.sobre = null; S.prev = null; },
        info: function () { return { sobre: S.sobre && S.sobre.id }; }
    };
})();

function esperarCond(fn, tope) {
    const t0 = performance.now();
    return new Promise(function (res) { (function p() { if (fn() || performance.now() - t0 > tope || E.demoCancel) { res(); return; } setTimeout(p, 60); })(); });
}

// ---- burbujas: el primer toque detiene y explora, el segundo revienta y el objeto cae al cofre ----------------------------------
MEC.burbujas = (function () {
    const S = { bs: [], tg: 0 };
    const R0 = 1.25;
    function crearBurbuja(f, i) {
        const g = new THREE.Group();
        const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.3, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [250, 820], clearcoat: 1, envMapIntensity: 2.6, depthWrite: false, emissive: 0x88ccff, emissiveIntensity: 0.05 });
        const esf = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat); esf.scale.setScalar(R0); esf.renderOrder = 5; g.add(esf);
        const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); brillo.scale.set(0.55, 0.3, 1); brillo.position.set(-0.5, 0.62, 0.9); g.add(brillo);
        const luz = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); luz.scale.set(R0 * 3.6, R0 * 3.6, 1); luz.position.z = -0.2; g.add(luz);
        const hit = new THREE.Mesh(new THREE.SphereGeometry(R0 * 1.12, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.tag = { tipo: "burbuja", f: f }; g.add(hit);
        E.grupoM.add(g);
        const b = { f: f, g: g, mat: mat, esf: esf, hit: hit, luz: luz, casa: V3(-4.05 + i * 2.7, i % 2 ? 4.45 : 3.6, i % 2 ? -0.25 : 0.25), pos: V3(), detenida: false, hasta: 0, viva: true, esc: 0, fase: i * 1.7 };
        flotar(b);
        return b;
    }
    /** Cada burbuja flota en su carril con un vaivén suave (sin choques ni topes, que la hacían temblar). */
    function flotar(b) {
        const u = S.tg * conf("burbujaVel", 0.35) / 0.35;
        b.pos.set(b.casa.x + 0.45 * Math.sin(u * 0.6) + 0.15 * Math.sin(u * 1.0 + b.fase),
            b.casa.y + 0.25 * Math.sin(u * 0.85 + b.fase * 1.3),
            b.casa.z + 0.2 * Math.sin(u * 0.4 + b.fase * 0.7));
    }
    function ponerFicha(b) { const f = b.f; f.raiz.position.copy(b.pos); f.raiz.position.y -= (f.F.hObj || f.alto * 0.9) * (f.norm || 1) * 0.5 * 0.8 * Math.max(0.01, b.esc); f.raiz.scale.setScalar(0.8 * b.esc); }
    function reventar(b) {
        sonar("pop");
        const p = b.pos.clone();
        E.fx.emitir(p, 34, { vel: 4.5, g: 3, vida: 1.1, s: 0.34, colores: [0xff9ad8, 0x9ad8ff, 0xfff09a, 0xa8ffcf, 0xffffff], arrastre: 1.2 });
        if (E.mundo && E.mundo.on) E.mundo.on("pop", p);
        E.shake = 0.1; E.viv.exc = Math.min(1, E.viv.exc + 0.5);
        b.viva = false; b.g.visible = false;
        const f = b.f; E.ocupado = true; f.enCofre = true;
        const a = f.raiz.position.clone(), c = boca(); c.y -= 0.7;
        mirarA(c, 1500); f.sueloY = Math.min(a.y, c.y) - 0.2; E.cofreAnhela = 1;
        // el objeto sale de la burbuja con un saltito y cae al cofre abierto en arco, girando
        return anim(800, function (u) {
            f.raiz.position.set(lerp(a.x, c.x, EASE.sine(u)) + Math.sin(u * 14) * 0.25 * (1 - u), lerp(a.y, c.y, u * u) + Math.sin(Math.min(1, u * 1.6) * Math.PI) * 0.9, lerp(a.z, c.z, u));
            f.giro = u * TAU * 1.5; f.rz = Math.sin(u * 9) * 0.2 * (1 - u); f.raiz.scale.setScalar(lerp(0.8, 0.5, u)); vueloFx(f, u);
        }, "linear").then(function () { finVuelo(f); f.rz = 0; f.giro = 0; sonar("agarrar"); return llegada(f, E.puntero ? E.puntero.demo : E.demoOn); });
    }
    return {
        montar: function () { S.bs = []; },
        desmontar: function () { S.bs.forEach(function (b) { E.grupoM.remove(b.g); liberar(b.g); }); S.bs = []; },
        colocar: function (fs) {
            S.bs.forEach(function (b) { E.grupoM.remove(b.g); liberar(b.g); }); S.bs = [];
            fs.forEach(function (f, i) { f.amp = 0.04; f.escBase = 0.8; f.F.blob.visible = false; const b = crearBurbuja(f, i); S.bs.push(b); tw(b, { esc: 1 }, 680, "elastic", i * 130); });
        },
        hits: function () { return S.bs.filter(function (b) { return b.viva && b.f.vivo; }).map(function (b) { return b.hit; }); },
        tick: function (dt, t) {
            const now = E.t;
            if (!E.ocupado && !S.bs.some(function (b) { return b.viva && b.detenida && now <= b.hasta; })) S.tg += dt;
            S.bs.forEach(function (b) {
                if (!b.viva) return;
                if (b.detenida && now > b.hasta) b.detenida = false;
                flotar(b);
                const s = b.esc * (1 + 0.025 * Math.sin(t * 2.6 + b.fase) + (b.detenida ? 0.05 : 0)); b.g.position.copy(b.pos); b.g.scale.setScalar(Math.max(0.001, s)); b.g.rotation.y = t * 0.3;
                b.luz.material.opacity = lerp(b.luz.material.opacity, b.detenida ? 0.55 + 0.15 * Math.sin(t * 10) : 0, Math.min(1, dt * 8));
                b.mat.emissiveIntensity = b.detenida ? 0.5 : 0.1; b.mat.opacity = b.detenida ? 0.4 : 0.3;
                if (!b.f.enCofre) { ponerFicha(b); b.f.yaw = Math.sin(t * 0.8 + b.fase) * 0.35; b.f.bob = 0; }
            });
        },
        bajar: function (p, vx, vy, tag) { p.tag0 = tag; },
        mover: function () { },
        subir: function (p, vx, vy) {
            const tag = p.tag0 || pico(vx, vy, listaHits());
            if (!tag || p.total > 60 || tag.tipo !== "burbuja" || E.ocupado) return;
            const b = S.bs.filter(function (q) { return q.f === tag.f; })[0];
            if (!b || !b.viva) return;
            if (b.detenida) { b.detenida = false; return reventar(b); }
            S.bs.forEach(function (o) { if (o !== b) o.detenida = false; });
            b.detenida = true; b.hasta = E.t + conf("burbujaExploraMs", 1400) / 1000 + 1.8; sonar("globoChoca");
            return explorar(b.f);
        },
        regreso: function (f) {
            const b = S.bs.filter(function (q) { return q.f === f; })[0];
            sonar("regreso");
            const a = f.raiz.position.clone();
            flotar(b); b.esc = 0.01;
            return anim(700, function (u) { f.raiz.position.lerpVectors(a, V3(b.pos.x, b.pos.y - 0.7, b.pos.z), u); f.raiz.position.y += Math.sin(u * Math.PI) * 1.4; f.raiz.scale.setScalar(lerp(0.5, 0.8, u)); }, "sine").then(function () {
                b.viva = true; b.g.visible = true; b.detenida = false; f.enCofre = false; f.raiz.scale.setScalar(0.8);
                return tw(b, { esc: 1 }, 400, "back");
            });
        },
        puntosGesto: function (f) {
            const b = function () { const bb = S.bs.filter(function (q) { return q.f === f; })[0]; return aVirtual(bb ? bb.pos.clone() : V3(0, 4, 0)); };
            return { trazos: [[b], [b]], pausa: 600, mantener: 100 };
        },
        vaciar: function () { S.bs.forEach(function (b) { E.grupoM.remove(b.g); liberar(b.g); }); S.bs = []; },
        info: function () { return { burbujas: S.bs.length }; }
    };
})();

// ---- cuerda: objetos colgados de globos; cortar la cuerda con un trazo ------------------------------------------------------------
MEC.cuerda = (function () {
    const S = { cs: [], parac: null };
    const XS = [-4.3, -2.0, 2.0, 4.3], LONGS = [2.6, 1.15, 1.15, 2.6], ZP = -0.5, PIVOT_Y = 4.6, GLOBO_ESC = 0.85;
    const COLS = [0xff5f6d, 0x45e0ff, 0xffd43b, 0xb28cff];
    function crearGlobo(i) {
        const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: COLS[i % 4], roughness: 0.25, metalness: 0.1, emissive: COLS[i % 4], emissiveIntensity: 0.18 });
        const bola = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), mat); bola.scale.set(1, 1.18, 1); bola.position.y = 0.85; bola.castShadow = true; g.add(bola);
        const nudo = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 8), mat); nudo.rotation.x = Math.PI; nudo.position.y = -0.1; g.add(nudo);
        const brillo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })); brillo.position.set(-0.28, 1.2, 0.5); brillo.scale.set(1, 1.6, 0.5); g.add(brillo);
        return g;
    }
    function crearCuerda(f, i) {
        const globo = crearGlobo(i);
        // cuerda gruesa trenzada rojo y crema, bien visible sobre fondos claros
        const cv = lienzo(32, 64), cx = cv.getContext("2d"); cx.fillStyle = "#f6e7c8"; cx.fillRect(0, 0, 32, 64); cx.fillStyle = "#c2261d";
        for (let k = -1; k < 5; k++) { cx.beginPath(); cx.moveTo(0, k * 16); cx.lineTo(32, k * 16 + 10); cx.lineTo(32, k * 16 + 18); cx.lineTo(0, k * 16 + 8); cx.closePath(); cx.fill(); }
        const tx = texDe(cv, true); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
        const mc = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8, emissive: 0x401008, emissiveIntensity: 0.3 });
        const cuerda = tubo(mc, 0.11); cuerda.frustumCulled = false;
        const nudo = new THREE.Mesh(unico("nudoCuerda", function () { const g = new THREE.SphereGeometry(0.22, 12, 8); g.scale(1, 0.8, 1); return g; }), new THREE.MeshStandardMaterial({ color: 0xc2261d, roughness: 0.6 })); nudo.castShadow = true; f.raiz.add(nudo);
        const anillo = new THREE.Mesh(unico("anilloCuerda", function () { return new THREE.TorusGeometry(0.2, 0.05, 6, 14); }), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.3 })); nudo.add(anillo); anillo.position.y = 0.2;
        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.tag = { tipo: "globo", f: f }; globo.add(hit); hit.position.y = 1;
        E.grupoM.add(globo, cuerda);
        return { f: f, globo: globo, cuerda: cuerda, mc: mc, nudo: nudo, x: XS[i], long: LONGS[i], fase: i * 1.9, sway: 0.1, cortada: false, vuela: 0, esc: 0 };
    }
    function pivot(c, t) { return V3(c.x + Math.sin(t * 0.5 + c.fase) * 0.15, PIVOT_Y + Math.sin(t * 0.8 + c.fase) * 0.12, ZP); }
    function colgar(c, t) {
        if (c.cortada) return;
        const pv = pivot(c, t), ang = Math.sin(t * 1.1 + c.fase) * c.sway, f = c.f;
        f.raiz.position.set(pv.x + Math.sin(ang) * c.long, pv.y - Math.cos(ang) * c.long - hg(f), ZP); f.rz = ang * 0.6;
        c.globo.position.copy(pv); c.globo.scale.setScalar(Math.max(0.001, c.esc * GLOBO_ESC)); c.globo.rotation.z = ang * 0.4;
        const tope = f.raiz.position.clone().add(V3(0, hg(f) + 0.18, 0)); estirar(c.cuerda, pv, tope, 0.11); c.cuerda.visible = c.esc > 0.5;
        c.mc.map.repeat.set(1, Math.max(1, pv.distanceTo(tope) * 1.1)); c.nudo.position.set(0, hg(f) + 0.02, 0); c.nudo.scale.setScalar(Math.max(0.01, c.esc));
        c.sway = lerp(c.sway, 0.1, 0.02);
    }
    function cortar(c) {
        if (c.cortada || E.ocupado) return Promise.resolve();
        c.cortada = true; E.ocupado = true; c.f.enCofre = true;
        sonarAlguno(["corte", "tijera"]);
        const f = c.f, pv = c.globo.position.clone();
        E.fx.emitir(pv.clone().add(V3(0, -1, 0)), 14, { vel: 2.6, g: 2, vida: 0.7, s: 0.28, colores: [0xfff3b0, 0xffffff, 0xffd43b] });
        E.shake = 0.08; if (E.mundo && E.mundo.on) E.mundo.on("estela");
        // el globo sale volando
        anim(1400, function (u) { c.globo.position.set(pv.x + Math.sin(u * 5) * 0.5, pv.y + u * u * 9, pv.z); c.globo.rotation.z = u * 1.2; c.globo.scale.setScalar(Math.max(0.01, (1 - u * 0.4) * GLOBO_ESC)); }, "linear").then(function () { c.globo.visible = false; });
        c.cuerda.visible = false;
        // el objeto baja en paracaídas
        const par = new THREE.Group();
        const dosel = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: COLS[(f.k + 1) % 4], roughness: 0.4, side: THREE.DoubleSide, emissive: COLS[(f.k + 1) % 4], emissiveIntensity: 0.2 })); dosel.scale.set(1, 0.8, 1); par.add(dosel);
        const lineas = []; for (let i = 0; i < 4; i++) { const ln = tubo(new THREE.MeshBasicMaterial({ color: 0xfff1d0 }), 0.02); par.add(ln); lineas.push(ln); }
        E.grupoM.add(par); par.scale.setScalar(0.01);
        const a = f.raiz.position.clone(), bc = boca(); bc.y -= 0.5; sonar("paracaidas");
        mirarA(bc, 1800); f.sueloY = bc.y - 0.3; E.cofreAnhela = 1;
        return anim(900, function (u) {
            const x = lerp(a.x, bc.x, EASE.sine(u)) + Math.sin(u * 9) * 0.6 * (1 - u), y = lerp(a.y, bc.y, u);
            f.raiz.position.set(x, y, lerp(a.z, bc.z, u)); f.rz = Math.sin(u * 9) * 0.3 * (1 - u);
            const abre = clamp(u * 5, 0, 1); par.scale.setScalar(Math.max(0.01, abre)); par.position.set(x, y + hg(f) + 1.5, f.raiz.position.z); par.rotation.z = Math.sin(u * 9) * 0.25 * (1 - u);
            const top = par.position.clone().add(V3(0, 0.1, 0)), pie = V3(x, y + hg(f), f.raiz.position.z);
            lineas.forEach(function (ln, i) { const o = V3((i - 1.5) * 0.7 * abre, 0.2 * abre, 0).applyAxisAngle(UP, 0).add(par.position); estirar(ln, o, pie, 0.02); void top; });
            f.raiz.scale.setScalar(lerp(1, 0.6, u * u));
            if (Math.random() < 0.6) E.fx.emitir(f.raiz.position.clone().add(V3(0, f.alto * 0.5, 0)), 1, { vel: 0.35, g: 0, vida: 0.5, s: 0.3, colores: [0xfff3b0, 0x9fe8ff, 0xffd0f0] });
        }, "linear").then(function () {
            E.grupoM.remove(par); liberar(par); f.rz = 0; finVuelo(f); sonar("agarrar");
            return llegada(f, E.puntero ? E.puntero.demo : E.demoOn);
        });
    }
    // ¿el segmento (a→b) del dedo cruza la cuerda proyectada (p→q)? (con tolerancia generosa)
    function cruza(ax, ay, bx, by, px, py, qx, qy, tol) {
        const d1 = segDist(ax, ay, bx, by, px, py, qx, qy);
        return d1 <= tol;
    }
    function segDist(ax, ay, bx, by, cx, cy, dx, dy) {
        // distancia mínima entre dos segmentos 2D (0 si se cruzan)
        const o = function (x1, y1, x2, y2, x3, y3) { return (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1); };
        if (o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) < 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) < 0) return 0;
        const pd = function (px, py, x1, y1, x2, y2) { const vx = x2 - x1, vy = y2 - y1, l = vx * vx + vy * vy || 1e-6, t = clamp(((px - x1) * vx + (py - y1) * vy) / l, 0, 1); return dist2(px, py, x1 + vx * t, y1 + vy * t); };
        return Math.min(pd(ax, ay, cx, cy, dx, dy), pd(bx, by, cx, cy, dx, dy), pd(cx, cy, ax, ay, bx, by), pd(dx, dy, ax, ay, bx, by));
    }
    function proyCuerda(c) {
        const pv = pivot(c, E.t), f = c.f;
        return { a: aVirtual(pv), b: aVirtual(f.raiz.position.clone().add(V3(0, hg(f), 0))) };
    }
    return {
        montar: function () { S.cs = []; },
        desmontar: function () { S.cs.forEach(function (c) { E.grupoM.remove(c.globo, c.cuerda); liberar(c.globo); liberar(c.cuerda); }); S.cs = []; },
        colocar: function (fs) {
            S.cs.forEach(function (c) { E.grupoM.remove(c.globo, c.cuerda); liberar(c.globo); }); S.cs = [];
            fs.forEach(function (f, i) { f.amp = 0; f.F.blob.visible = false; const c = crearCuerda(f, i); S.cs.push(c); tw(c, { esc: 1 }, 680, "elastic", i * 110); });
        },
        hits: function () { return S.cs.map(function (c) { return c.f.hit; }).concat(S.cs.map(function (c) { return c.globo.children[c.globo.children.length - 1]; })); },
        tick: function (dt, t) {
            S.cs.forEach(function (c) {
                if (c.cortada) return;
                // el dedo mece los globos cercanos
                if (E.puntero && E.viv.dedo) { const d = Math.abs(E.viv.dedo.x - c.x); if (d < 2.4) c.sway = Math.min(0.3, c.sway + dt * 0.5); }
                colgar(c, t); c.f.yaw = Math.sin(t * 0.7 + c.fase) * 0.25; c.f.bob = 0;
            });
        },
        bajar: function (p, vx, vy, tag) { p.tag0 = tag; p.cruces = {}; p.px = vx; p.py = vy; },
        mover: function (p, vx, vy, px, py) {
            if (E.ocupado) return;
            estela(vx, vy, 2); if (E.mundo && E.mundo.on && Math.random() < 0.3) E.mundo.on("estela");
            const tol = conf("cuerdaCruce", true) ? 24 : 40, min = conf("cuerdaCortePx", 60);
            S.cs.forEach(function (c, i) {
                if (c.cortada) return;
                const pr = proyCuerda(c);
                if (cruza(px, py, vx, vy, pr.a.x, pr.a.y, pr.b.x, pr.b.y, tol)) p.cruces[i] = true;
                if (p.cruces[i] && p.total >= min) { cortar(c); }
            });
        },
        subir: function (p, vx, vy) {
            if (E.ocupado) return;
            const min = conf("cuerdaCortePx", 60);
            if (p.total >= min) { S.cs.forEach(function (c, i) { if (p.cruces && p.cruces[i] && !c.cortada) cortar(c); }); return; }
            const tag = p.tag0 || pico(vx, vy, listaHits());
            if (tag && (tag.tipo === "ficha" || tag.tipo === "globo") && p.total < 40) { const f = tag.f; if (f) { const c = S.cs.filter(function (q) { return q.f === f; })[0]; if (c) c.sway = 0.35; explorar(f); } }
        },
        regreso: function (f) {
            const c = S.cs.filter(function (q) { return q.f === f; })[0];
            const a = f.raiz.position.clone(); sonar("regreso");
            c.globo.visible = true; c.globo.position.set(c.x, PIVOT_Y, ZP); c.esc = 0.01; c.cortada = true;
            return anim(800, function (u) { const pv = V3(c.x, PIVOT_Y, ZP), b = V3(pv.x, pv.y - c.long - hg(f), ZP); f.raiz.position.lerpVectors(a, b, u); f.raiz.position.y += Math.sin(u * Math.PI) * 1.2; f.raiz.scale.setScalar(lerp(0.6, 1, u)); c.globo.position.copy(pv); c.globo.scale.setScalar(Math.max(0.01, u * GLOBO_ESC)); }, "sine").then(function () {
                c.cortada = false; c.esc = 1; c.globo.rotation.z = 0; f.enCofre = false; f.raiz.scale.setScalar(1);
            });
        },
        puntosGesto: function (f) {
            const c = function () { const cc = S.cs.filter(function (q) { return q.f === f; })[0], pr = proyCuerda(cc); return { x: (pr.a.x + pr.b.x) / 2, y: (pr.a.y + pr.b.y) / 2 }; };
            const pts = []; for (let i = 0; i <= 6; i++) pts.push((function (i) { return function () { const m = c(); return { x: m.x - 90 + 180 * i / 6, y: m.y + (i - 3) * 2 }; }; })(i));
            return { trazos: [pts], ms: 700 };
        },
        vaciar: function () { S.cs.forEach(function (c) { E.grupoM.remove(c.globo, c.cuerda); liberar(c.globo); }); S.cs = []; },
        info: function () { return { cuerdas: S.cs.length }; }
    };
})();

// ------------------------------------------------------------------ nivel, reto, señales
function limpiarNivel() {
    E.latidoTk++;
    if (E.M && E.M.desmontar) { try { E.M.vaciar && E.M.vaciar(); E.M.desmontar(); } catch (e) { console.warn(e); } }
    E.fichas.slice().forEach(quitarFicha);
    E.grupoM.clear();
    E.fx.limpiar(); E.esq.limpiar();
    E.reto = null; E.ocupado = false; E.puntero = null; E.viv.dedo = null; E.M = null; E.zoom = 0; E.fiestaOn = false; E.viv.fiesta = 0; E.cine = null;
    E.rayosT = 0; E.arco.visible = false; E.viv.lamp.t = 0; E.luzRes.intensity = 0; E.mira = null;
    resetGemas();
}
function montarNivel(a) {
    limpiarNivel();
    activarMundo(MEC_MUNDO[((E.cfg.actividades || [])[a] || {}).mecanica || "carrusel"]);
    E.a = a;
    colocarPiezas(a);
    E.M = MEC[E.mec]; E.M.montar();
    if (E.mundo.mirarA) E.mundo.mirarA(null);
    E.dest.estado = "normal";
    E.entradaCine = { t0: E.t, dur: 1.8 };
}

function escenario(a) {
    const mec = ((E.cfg.actividades || [])[a] || {}).mecanica || "carrusel";
    E.estado = "escenario";
    if (!E.M) { montarNivel(a); return anim(500, function (p) { E.velo.material.opacity = 1 - p; }, "linear").then(function () { E.velo.material.opacity = 0; }); }
    if (E.mec === mec && E.a === a) { return Promise.resolve(); }
    sonar("barrido");
    E.barra.material.opacity = 1; E.barra.position.x = -0.6;
    return Promise.all([
        anim(1150, function (p) { E.barra.position.x = lerp(-0.6, 0.6, p); E.sweep = Math.sin(p * Math.PI) * 0.35; }, "sine").then(function () { E.barra.material.opacity = 0; E.sweep = 0; }),
        anim(520, function (p) { E.velo.material.opacity = p * 0.95; }, "in").then(function () { montarNivel(a); return anim(560, function (p) { E.velo.material.opacity = (1 - p) * 0.95; }, "out"); })
    ]).then(function () { E.velo.material.opacity = 0; });
}
function cargarActividad(a) {
    E.entradaOn = false; E.resueltos = 0;
    if (a === 0 || !E.partida) E.partida = R().nuevaPartida(E.cfg, Math.random);
    return escenario(a);
}
function pintarPistas(r) {
    const et = E.cfg.etiquetas || {};
    E.cofre.pintarPistas(r.pistas.map(function (p) { return (et[p] || {}).pictograma || { emoji: "✨", color: "#38bdf8" }; }));
}
function cofreCambia() {
    const C = E.cofre; C.golpe = 0.6; tw(C, { golpe: 0 }, 520, "elastic"); sonar("chispa");
    E.fx.emitir(boca(), 14, { vel: 2.4, g: 0.5, vida: 0.8, s: 0.34, colores: [0xfff3bf, 0xffffff, 0x9fe8ff] });
}
function cargarReto(i) {
    E.entradaOn = false;
    const salida = E.fichas.length ? salidaFichas() : Promise.resolve();
    return salida.then(function () {
        E.i = i;
        if (!E.partida) E.partida = R().nuevaPartida(E.cfg, Math.random);
        const r = E.partida.sortear(E.a, i);
        if (r.respaldo) console.warn("[Cristal] reto de respaldo", r.avisos);
        E.reto = r; E.estado = "presentando"; E.ocupado = false; E.viv.lamp.t = 0; E.fiestaOn = false;
        E.cofre.setAbre(E.perma || 0);
        resetGemas(); pintarPistas(r); if (i > 0) cofreCambia();
        return colocarFichas(r.opciones, false);
    });
}
function senalar(que) {
    const C = E.cofre, b = boca();
    if (que === "opciones") {
        E.fichas.forEach(function (f, i) { setTimeout(function () { if (!f.vivo) return; sonar("chispa"); E.fx.emitir(posFicha(f), 8, { vel: 1.8, g: 0, vida: 0.7, s: 0.34, colores: [0xfff3b0, 0xffffff] }); tw(f, { bob: f.bob + 0.5 }, 200, "out").then(function () { return tw(f, { bob: f.bob - 0.5 }, 260, "sine"); }); }, i * 220); });
        return sleep(1200);
    }
    E.zoom = 0.55; sonar("chispa");
    C.gemas.forEach(function (g, k) { setTimeout(function () { g.pulso = 1; E.fx.emitir(g.grupo.getWorldPosition(V3()), 6, { vel: 1.6, g: 0, vida: 0.6, s: 0.3, colores: [0xfff3b0, 0x9fd0ff] }); }, k * 260); });
    E.altavozT = 1.2; E.fx.emitir(E.alt.raiz.position, 8, { vel: 1.6, g: 0, vida: 0.7, s: 0.3, colores: [0xfff3b0] }); mirarA(b, 1500);
    return sleep(1200).then(function () { E.zoom = 0; });
}
function ayudaVisual() { E.altavozT = 3; mirarA(E.alt.raiz.position, 2500); latir(sleep(1800)); }

function celebrarActividad() {
    E.entradaOn = false; E.estado = "celebrando";
    sonar("fanfarria");
    E.viv.fiesta = 1; E.fiestaOn = true; destelloEstado("alegre", 3000);
    if (E.mundo && E.mundo.on) E.mundo.on("acierto");
    const C = E.cofre, b = boca();
    E.fx.emitir(b, 60, { vel: 6, g: 2, vida: 1.6, s: 0.55, colores: CRISTALES });
    return salidaFichas().then(function () {
        E.zoom = 0.6; E.shake = 0.1;
        sonar("cofreAbre"); sonar("chimeglimmer");
        E.rayosT = E.rayosDur = 2.4; E.rayos.position.copy(b);
        return tw(C, { abre: 1 }, 320, "back", 0, function () { C.setAbre(C.abre); });
    }).then(function () {
        E.esq.emitir(b, 50, { vel: 7, arriba: true, s: 0.24, colores: CRISTALES, vida: 2.6, g: 8 });
        return sleep(2200);
    }).then(function () { return tw(C, { abre: E.perma || 0 }, 380, "sine", 0, function () { C.setAbre(C.abre); }); }).then(function () { E.fiestaOn = false; E.viv.fiesta = 0; E.zoom = 0; });
}

// ------------------------------------------------------------------ demo
function ejecutarGesto(g, demo, mano, pid) {
    const pt = function (q) { return typeof q === "function" ? q() : q; }, trazos = g.trazos;
    pid = pid || 77;
    const n = trazos.reduce(function (s, tz) { return s + tz.length; }, 0), espera = (g.ms || 800) / Math.max(1, n);
    let paso = Promise.resolve();
    if (g.esperar) paso = paso.then(function () { if (mano && trazos[0] && trazos[0][0]) { const p0 = pt(trazos[0][0]); mano(p0.x, p0.y, "viaja"); } return g.esperar(); });
    trazos.forEach(function (pts, k) {
        paso = paso.then(function () {
            if (demo && E.demoCancel) return;
            if (!pts.length) return;
            const p0 = pt(pts[0]);
            if (mano) mano(p0.x, p0.y, "presiona");
            bajar(p0.x, p0.y, pid, demo);
            let sub = g.mantener ? sleep(g.mantener) : Promise.resolve();
            pts.slice(1).forEach(function (q) { sub = sub.then(function () { if (demo && E.demoCancel) return; const pq = pt(q); if (mano) mano(pq.x, pq.y, "presiona"); mover(pq.x, pq.y, pid); return sleep(espera); }); });
            return sub.then(function () {
                const u = pt(pts[pts.length - 1]);
                if (mano) mano(u.x + 40, u.y + 40, "viaja");
                const r = subir(u.x, u.y, pid);
                return k < trazos.length - 1 ? Promise.resolve(r).then(function () { return sleep(g.pausa || 120); }) : r;
            });
        });
    });
    return paso;
}
function esperarLibre(tope) {
    const t0 = performance.now();
    return new Promise(function (res) { (function p() { if (!E.ocupado || performance.now() - t0 > (tope || 14000)) { res(); return; } setTimeout(p, 100); })(); });
}

function demo(mano) {
    E.demoCancel = false; E.demoOn = true; E.estado = "demo";
    const d = E.cfg.demo || {}, previo = E.reto;
    const rd = { escondido: d.escondido || "demo", objeto: d.correcta, pistas: (d.pistas || []).slice(), opciones: (d.opciones || []).slice(), correcta: d.correcta, casi: null, lejanas: [], pos: (d.opciones || []).indexOf(d.correcta), demo: true };
    E.reto = rd;
    const cancelado = function () { return E.demoCancel; };
    const limpiar = function () {
        E.fichas.slice().forEach(quitarFicha);
        E.demoOn = false; E.ocupado = false; E.puntero = null; E.reto = previo; E.zoom = 0; E.fiestaOn = false;
        E.latidoTk++;
        E.cofre.setAbre(E.perma || 0); resetGemas(); E.viv.lamp.t = 0; E.mira = null;
        if (E.M && E.M.vaciar) E.M.vaciar();
        if (E.M && E.M.montar && E.mec === "carrusel") { /* el aro vuelve a empezar al colocar nuevas fichas */ }
        E.estado = "jugando";
    };
    const hecho = function () { return sleep(400).then(limpiar, limpiar); };
    pintarPistas(rd);
    return colocarFichas(rd.opciones, true).then(function () {
        const por = function (id) { return E.fichas.filter(function (f) { return f.id === id; })[0]; };
        const primera = por(d.primera), buena = por(d.correcta);
        const al = aVirtual(E.alt.raiz.position.clone());
        mano(al.x, al.y, "aparece");
        return sleep(500)
            .then(function () { if (cancelado()) return; mano(al.x, al.y, "presiona"); sonar("agarrar"); return sleep(300); })
            .then(function () { if (cancelado()) return; sonar("altavoz"); E.altavozT = 1.4; latir(sleep(2400)); return sleep(2500); })
            .then(function () {
                if (cancelado() || !primera) return;
                const p = aVirtual(posFicha(primera).add(V3(0, 0.3, 0)));
                mano(p.x, p.y, "presiona"); sonar("agarrar");
                return sleep(280).then(function () { return explorar(primera); });
            })
            .then(function () { if (cancelado() || !primera) return; return ejecutarGesto(E.M.puntosGesto(primera), true, mano, 77).then(function () { return sleep(250); }).then(function () { return esperarLibre(); }); })
            .then(function () { if (cancelado() || !buena) return; E.demoLlego = false; return ejecutarGesto(E.M.puntosGesto(buena), true, mano, 78).then(function () { return esperarCond(function () { return E.demoLlego; }, 20000); }).then(function () { return sleep(900); }); });
    }).then(hecho, hecho);
}

// ------------------------------------------------------------------ cinemática final
function cinematica() {
    E.entradaOn = false; E.estado = "final";
    sonar("fanfarria");
    const hecho = function () { };
    void hecho;
    const pone = (E.a === 0 && E.mec === "carrusel") ? Promise.resolve() : (function () { E.cfg._cineHecho = true; return escenario(0); })();
    return pone.then(function () {
        limpiarNivel();
        // el cofre de cristal queda grande en el centro del escenario de la cueva
        E.cofre.raiz.position.set(0, 0, 0); E.cofre.raiz.scale.setScalar(1.5); E.lay = { cofre: [0, 0, 0], esc: 1.5, abre: 0, altavoz: [3.6, 4, 0], destello: [-3.6, 3.6, 0] }; E.perma = 0;
        E.altBase = V3(3.8, 4.0, 0.5); E.destBase = V3(-3.8, 3.4, 0.5); E.alt.raiz.position.copy(E.altBase); E.dest.raiz.position.copy(E.destBase);
        E.alt.raiz.visible = false;
        E.viv.fiesta = 1; E.fiestaOn = true; E.zoom = 0; destelloEstado("alegre", 5600);
        const C = E.cofre, b = boca();
        // insignias: una por nivel, girando alrededor del cofre
        const ins = []; for (let i = 0; i < 4; i++) { const g = crearInsignia(); g.scale.setScalar(1.3); E.scene.add(g); ins.push(g); }
        const dur = 5.4; E.cine = { t0: E.t, dur: dur, surtidor: false };
        sleep(500).then(function () {
            sonar("cofreAbre"); sonar("chimeglimmer");
            E.rayosT = E.rayosDur = 3; E.rayos.position.copy(b);
            tw(C, { abre: 1 }, 380, "back", 0, function () { C.setAbre(C.abre); }).then(function () { if (E.cine) E.cine.surtidor = true; sonar("cristalBrilla"); });
            if (E.mundo && E.mundo.on) E.mundo.on("acierto");
        });
        const medallas = setInterval(function () { sonar("medalla"); }, 900);
        return anim(dur * 1000, function (p) {
            ins.forEach(function (g, i) { const a = p * TAU * 1.4 + i * TAU / 4; g.position.set(b.x + Math.cos(a) * 3.6, b.y + 1.0 + Math.sin(p * 9 + i) * 0.4, b.z + Math.sin(a) * 2.4); g.rotation.y = a; });
            if (Math.random() < 0.08) sonar("chispa");
        }, "linear").then(function () {
            clearInterval(medallas);
            ins.forEach(function (g) { E.scene.remove(g); liberar(g); });
            E.fiestaOn = false; if (E.cine) E.cine.surtidor = false;
            E.alt.raiz.visible = true;
        });
    });
}

// ------------------------------------------------------------------ pruebas
/** Rectángulo (en px virtuales) que ocupa un objeto 3D en pantalla; solo para pruebas de encuadre. */
function cajaPx(obj) {
    obj.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(obj, true), v = V3(), r = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
        const p = aVirtual(v); r.x0 = Math.min(r.x0, p.x); r.x1 = Math.max(r.x1, p.x); r.y0 = Math.min(r.y0, p.y); r.y1 = Math.max(r.y1, p.y);
    }
    return { x: Math.round(r.x0), y: Math.round(r.y0), w: Math.round(r.x1 - r.x0), h: Math.round(r.y1 - r.y0) };
}
const probar = {
    escena: function () { return E; },
    medir: function () {
        return {
            fichas: E.fichas.map(function (f) { return { id: f.id, k: f.k, caja: cajaPx(f.F.cara) }; }),
            altavoz: cajaPx(E.alt.cuerpo), altavozDisco: (function () { const c = E.alt.raiz.position, d = V3(1, 0, 0).transformDirection(E.camera.matrixWorld).multiplyScalar(0.74 * E.alt.raiz.scale.x); return Math.round(Math.abs(aVirtual(c.clone().add(d)).x - aVirtual(c.clone().sub(d)).x)); })(), destello: cajaPx(E.dest.cuerpo || E.dest.raiz), cofre: cajaPx(E.cofre.inclina)
        };
    },
    info: function () { return E.M && E.M.info ? E.M.info() : null; },
    libre: function () { return esperarLibre(20000); },
    elegirPos: function (i) {
        return probar.libre().then(function () {
            const f = E.fichas.filter(function (q) { return q.k === i && q.vivo; })[0];
            if (!f) return;
            const g = E.M.puntosGesto(f);
            // si hace falta girar el carrusel, primero se gira y se espera a que asiente; después se arrastra (la prueba no depende del reloj)
            const previo = (E.mec === "carrusel" && g.trazos.length > 1) ? ejecutarGesto({ trazos: [g.trazos[0]], pausa: 200, mantener: 60, ms: g.ms }, false, null, 90).then(function () { return sleep(700); }) : Promise.resolve();
            return previo.then(function () {
                return new Promise(function (res) { const t0 = performance.now(); (function p() { const i = E.M.info && E.M.info(); if (!i || i.frente === undefined || i.frente === f.k || performance.now() - t0 > 6000) res(); else setTimeout(p, 150); })(); });
            }).then(function () { return ejecutarGesto(E.mec === "carrusel" && g.trazos.length > 1 ? E.M.puntosGesto(f) : g, false, null, 91); }).then(function () { return sleep(200); }).then(function () { return probar.libre(); });
        });
    },
    elegir: function (id) {
        const f = E.fichas.filter(function (q) { return q.id === id; })[0];
        return f ? probar.elegirPos(f.k) : Promise.resolve();
    },
    resolver: function () { return E.reto ? probar.elegir(E.reto.correcta) : Promise.resolve(); },
    errar: function (tipo) {
        const r = E.reto; let id = null;
        if (!r) return Promise.resolve();
        r.opciones.forEach(function (o) {
            if (id || o === r.correcta) return;
            const res = R().evaluar(r, o, E.cfg).resultado;
            if (res === tipo || (tipo === "lejano" && res !== "casi" && res !== "acierto") || (tipo === "otro" && res === "otro")) id = o;
        });
        if (!id) id = tipo === "casi" ? r.casi : r.lejanas[0];
        return probar.elegir(id);
    }
};

// ------------------------------------------------------------------ API pública (se define de forma síncrona al evaluar el módulo)
function conEscena(fn) { return function () { return E.listo ? fn.apply(null, arguments) : Promise.resolve(); }; }

window.EscenaCristal = {
    montar: montar,
    listo: function () { return !!E.listo; },
    al: function (n, fn) { E.cb[n] = fn; },
    reacomodar: function () { reacomodar(); },
    estado: function () { return E.listo ? E.estado : null; },
    entrada: function (on) {
        if (!E.listo) return;
        E.entradaOn = !!on; E.tQuieto = 0;
        if (on) E.estado = "jugando";
        if (!on && E.puntero && !E.puntero.demo) subir(E.puntero.x, E.puntero.y, E.puntero.id);
    },
    ayudaAutomatica: function (on) { E.ayudaAuto = !!on; },
    escenario: conEscena(escenario),
    cargarActividad: conEscena(cargarActividad),
    cargarReto: conEscena(cargarReto),
    senalar: conEscena(senalar),
    latir: function (hasta) { if (E.listo) latir(hasta); },
    celebrarActividad: conEscena(celebrarActividad),
    demo: conEscena(demo),
    cancelarDemo: function () { E.demoCancel = true; },
    cinematica: conEscena(cinematica),
    mecanica: function () { return E.listo ? E.mec : null; },
    pausar: function (on) { E.pausado = !!on; },
    actividad: function () { return { n: E.a, total: (E.cfg && E.cfg.actividades || []).length, act: (E.cfg && E.cfg.actividades || [])[E.a] || {}, reto: E.i }; },
    reto: function () { return E.reto; },
    progreso: function () { return { n: E.resueltos, total: 4 }; },
    aPantalla: aPantalla,
    zonaGlobo: function () { return (E.lay && E.lay.globo) || { x: 8, base: 450 }; },
    probar: probar
};
void clamp; void matCristal; void liberarFichas; void rasterizarSvg; void azar; void TW;
