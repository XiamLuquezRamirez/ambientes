/**
 * EscenaRadar — «Descifrando la Pista del Oso de Peluche», El Radar del Detective Sensorial (Multisensorial, 5-6 años, § 22 de
 * docs/juegos/polimotor/estructura.md). Escena three.js (r180): cada nivel es una maqueta 3D con su mecánica y el Radar de Pistas
 * (pantalla de radar, antena, 3 domos-luz con pictograma y rótulo) en el centro; Rastro, el perrito robot detective, hace de mascota.
 *   lanzar    La Central del Detective: deslizar rápido hacia arriba sobre una tarjeta de la bandeja lanza el objeto al radar.
 *   perilla   La Azotea de la Antena: girar la perilla (círculo con el dedo) mueve la antena gigante; ESCANEAR atrae al objeto apuntado.
 *   garra     La Sala de Pruebas: botones ◀ ▶ mueven la garra, ⬇ BAJAR atrapa lo de abajo y lo manda por el tubo al radar.
 *   huellas   El Parque de las Huellas: seguir con el dedo un camino de huellas lleva a Rastro hasta el objeto, que salta al radar.
 * API (ver CONTRATO.md): montar, listo, al, reacomodar, estado, entrada, ayudaAutomatica, escenario, cargarActividad, cargarReto, senalar,
 * latir, pista, celebrarActividad, demo, cancelarDemo, cinematica, mecanica, pausar, actividad, reto, progreso, aPantalla, zonaGlobo, probar.
 * Eventos: correcto, incorrecto, altavoz, ayuda, demoAcierto.
 * Piezas 3D en modelos3d.js; escenarios y disposición en mundos3d.js. Todo animado con un sistema de tweens propio con respaldo por tiempo.
 */
import * as THREE from "three";
import {
    TAU, clamp, lerp, azar, lienzo, texDe, texBrillo, texDegradado, crearEntorno, crearRadar, crearRastro, crearTarjeta, crearBrazos, crearBotonArc, crearPerilla,
    crearGarra, crearPisada, crearInsignia, crearFicha, prepararFicha, liberarFichas, crearChispas, crearEsquirlas, rasterizarSvg, liberar, unico, COLORES_TARJETA, crearTextoPlano, FUENTE
} from "./modelos3d.js?v=20261209f";
import { crearFichaObjeto, tieneModelo3D } from "./objetos3d.js?v=20261209a";
import { MUNDOS, DISP } from "./mundos3d.js?v=20261209f";

const W = 1280, H = 720;
const V3 = function (x, y, z) { return new THREE.Vector3(x, y, z); };
const UP = V3(0, 1, 0);
const COLR = { verde: 0x40c057, amarillo: 0xfcc419, naranja: 0xff922b };
const VERDES = [0x40c057, 0x8ce99a, 0xb2f2bb, 0xffffff, 0xfff3bf];
const BRILLOS = [0xfff3b0, 0x9fe8ff, 0xffd0f0, 0xffffff];
const CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac];
const MECANICAS = ["lanzar", "perilla", "garra", "huellas"];
const MEC_MUNDO = { lanzar: 0, perilla: 1, garra: 2, huellas: 3 };
const COL_HUELLA = [0xff3d8b, 0x12c2e9, 0x8a5cf6, 0xff922b];

// ------------------------------------------------------------------ estado
const E = {
    host: null, cfg: null, renderer: null, scene: null, camera: null, canvas: null, listo: false, pausado: false, t: 0, cb: {},
    viv: { exc: 0, fiesta: 0, lamp: { c: new THREE.Color(0x40c057), t: 0 }, dedo: null, garra: 0 },
    mundo: null, a: 0, mec: null, M: null, D: DISP[0], i: 0, reto: null, estado: "inicio", entradaOn: false, ocupado: false, ayudaAuto: true, tQuieto: 0,
    fichas: [], resueltos: 0, partida: null, puntero: null, demoCancel: false, demoOn: false, pistaN: 0,
    zoom: 0, zoomV: 0, shake: 0, camBase: null, mira: null, miraHasta: 0, latidoTk: 0, altavozT: 0, cine: null, escPts: 600, sweep: 0, orbita: 0, par: 0, entradaCine: null, hug: 0
};
const TW = [];
const RAY = new THREE.Raycaster();
const NDC = new THREE.Vector2();

// ------------------------------------------------------------------ utilidades
function emitir(n, d) { if (E.cb[n]) { try { E.cb[n](d); } catch (e) { console.error("[Radar] evento " + n, e); } } }
function sonar(n, a) { const s = window.SonidosRadar; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
function sonarAlguno(lista, a) { const s = window.SonidosRadar; if (!s) return; for (let i = 0; i < lista.length; i++) if (typeof s[lista[i]] === "function") { sonar(lista[i], a); return; } }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function R() { return window.ReglasRadar; }
function conf(k, d) { const v = E.cfg && E.cfg.juego ? Number(E.cfg.juego[k]) : NaN; return isFinite(v) ? v : d; }
function ficha(id) { return (E.cfg.objetos || {})[id] || {}; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
function mod(a, n) { return ((a % n) + n) % n; }
function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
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
        try { t.fn(t.e(u)); } catch (e) { console.error("[Radar] tween", e); }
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


function pxMundo(p) { return E.camera.position.distanceTo(p) / (H / (2 * Math.tan(THREE.MathUtils.degToRad(E.camera.fov) / 2))); }
/** Punto del mundo delante de la cámara (d de distancia, ox/oy a derecha/arriba). */
function enCamara(d, ox, oy) {
    const cam = E.camera; cam.updateMatrixWorld(true);
    const fwd = V3(0, 0, -1).applyQuaternion(cam.quaternion), rgt = V3(1, 0, 0).applyQuaternion(cam.quaternion), up = V3(0, 1, 0).applyQuaternion(cam.quaternion);
    return cam.position.clone().add(fwd.multiplyScalar(d)).add(rgt.multiplyScalar(ox || 0)).add(up.multiplyScalar(oy || 0));
}
/** Centro de la pantalla redonda del radar (mundo) y un poco adelante, donde «entran» los objetos. */
function pantallaPos() { E.rad.raiz.updateMatrixWorld(true); return E.rad.pos("pantalla"); }
/** Altura (mundo) del centro del objeto sobre la posición de su raíz, con la escala actual. */
function cent(f) { return ((f.alto / 2) * (f.norm || 1) + (f.baseYw || 0)) * f.raiz.scale.y; }
function colocarCentro(f, p) { f.raiz.position.set(p.x, p.y - cent(f), p.z); }
function centroDe(f) { return f.raiz.position.clone().add(V3(0, cent(f), 0)); }

// ------------------------------------------------------------------ montaje: renderer, escena y piezas fijas
function webglDisponible() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }

function texVidrio() {
    const c = lienzo(512, 288), x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, "rgba(255,255,255,0.0)"); g.addColorStop(0.3, "rgba(255,255,255,0.22)"); g.addColorStop(0.36, "rgba(255,255,255,0.02)"); g.addColorStop(0.62, "rgba(255,255,255,0.16)"); g.addColorStop(0.68, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,0.08)");
    x.fillStyle = g; x.fillRect(0, 0, 512, 288);
    x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 8; x.strokeRect(6, 6, 500, 276);
    return texDe(c, false);
}

function montar(contenedor, config) {
    E.host = contenedor; E.cfg = config;
    try { const av = R().validarConfig(config); if (av && av.length) console.warn("[Radar] config", av); } catch (e) { console.warn("[Radar] validarConfig", e); }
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
        scene.environmentIntensity = 0.5;
        E.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 220); scene.add(E.camera);
        // piezas fijas: partículas, radar, Rastro y luz de resultado
        E.fx = crearChispas(1100); scene.add(E.fx.pts);
        E.esq = crearEsquirlas(220); scene.add(E.esq.im);
        E.rad = crearRadar(); scene.add(E.rad.raiz);
        E.rastro = crearRastro(); scene.add(E.rastro.raiz);
        E.grupoF = new THREE.Group(); scene.add(E.grupoF);
        E.grupoM = new THREE.Group(); scene.add(E.grupoM);
        E.luzRes = new THREE.PointLight(0x40c057, 0, 18, 1.5); scene.add(E.luzRes);
        // anillo de impacto en el suelo/pantalla y estela de luz
        E.anillo = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40), new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        E.anillo.renderOrder = 8; scene.add(E.anillo);
        // velo, barra de barrido, brillo, tinte del resultado y «vidrio» del abrazo (hijos de la cámara)
        E.velo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0d0824, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); E.velo.position.z = -0.6; E.velo.scale.set(0.95, 0.56, 1); E.velo.renderOrder = 100; E.camera.add(E.velo);
        const cb = lienzo(64, 256), xb = cb.getContext("2d"), gb = xb.createLinearGradient(0, 0, 64, 0); gb.addColorStop(0, "rgba(255,255,255,0)"); gb.addColorStop(0.5, "rgba(190,240,255,1)"); gb.addColorStop(1, "rgba(255,255,255,0)"); xb.fillStyle = gb; xb.fillRect(0, 0, 64, 256);
        E.barra = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.7), new THREE.MeshBasicMaterial({ map: texDe(cb, false), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); E.barra.position.z = -0.59; E.barra.renderOrder = 101; E.camera.add(E.barra);
        E.glint = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.7), new THREE.MeshBasicMaterial({ map: texDe(cb, false), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); E.glint.position.z = -0.58; E.glint.rotation.z = 0.5; E.glint.renderOrder = 99; E.camera.add(E.glint);
        E.glintT = 4;
        E.tinte = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x40c057, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })); E.tinte.position.z = -0.62; E.tinte.scale.set(1.0, 0.58, 1); E.tinte.renderOrder = 98; E.camera.add(E.tinte);
        E.vidrio = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 1.47), new THREE.MeshBasicMaterial({ map: texVidrio(), transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); E.vidrio.position.z = -2.0; E.vidrio.renderOrder = 97; E.camera.add(E.vidrio);
        E.ondaV = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); E.ondaV.position.z = -1.99; E.ondaV.renderOrder = 98; E.camera.add(E.ondaV);

        enlazarEntrada(cv);
        reacomodar();
        if (typeof ResizeObserver === "function") new ResizeObserver(reacomodar).observe(contenedor);
        window.addEventListener("resize", reacomodar);
        E.camBase = { pos: V3().fromArray(DISP[0].cam.pos), mira: V3().fromArray(DISP[0].cam.mira) };
        activarMundo(0);
        colocarPiezas(0);
        E.camera.position.copy(E.camBase.pos); E.camera.lookAt(E.camBase.mira);
        renderer.setAnimationLoop(bucle);
        E.ultimo = performance.now();
        E.listo = true;
        try { renderer.compile(scene, E.camera); } catch (e) { /* sin precompilar */ }
        return Promise.resolve(true);
    } catch (e) {
        console.error("[Radar] no se pudo montar la escena 3D", e);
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
    const idx = MEC_MUNDO[mecDe(a)];
    const Wd = MUNDOS[idx](E);
    E.mundo = Wd; E.scene.add(Wd.grupo);
    E.scene.fog = Wd.fog; E.scene.background = Wd.fondo;
    if (Wd.sol) {
        Wd.sol.castShadow = true; Wd.sol.shadow.mapSize.set(1024, 1024);
        const s = Wd.sol.shadow.camera; s.left = -12; s.right = 12; s.top = 10; s.bottom = -8; s.near = 1; s.far = 44; s.updateProjectionMatrix();
        Wd.sol.shadow.bias = -0.0005; Wd.sol.shadow.normalBias = 0.03;
    }
    E.D = DISP[idx];
    E.camBase = { pos: V3().fromArray(Wd.cam.pos), mira: V3().fromArray(Wd.cam.mira) };
    E.a = a;
}
function mecDe(a) { const m = ((E.cfg && E.cfg.actividades || [])[a] || {}).mecanica; return MECANICAS.indexOf(m) >= 0 ? m : MECANICAS[a] || "lanzar"; }

/** Coloca el radar y a Rastro según el nivel. */
function colocarPiezas(a) {
    const mec = mecDe(a), D = DISP[MEC_MUNDO[mec]];
    E.mec = mec; E.D = D;
    E.rad.raiz.visible = true; E.rad.raiz.rotation.set(0, 0, 0);
    E.rad.raiz.position.set(D.radar.pos[0], D.radar.pos[1], D.radar.pos[2]); E.rad.raiz.scale.setScalar(D.radar.esc);
    E.rastro.raiz.position.set(D.rastro.pos[0], D.rastro.pos[1], D.rastro.pos[2]); E.rastro.raiz.scale.setScalar(D.rastro.esc);
    E.rastro.ry0 = D.rastro.ry; E.rastro.raiz.rotation.y = D.rastro.ry; E.rastro.camina = 0; E.rastroLibre = false;
    E.rastro.raiz.visible = (mec === "garra" || mec === "huellas");   // Rastro solo en los niveles 3 y 4
    E.rad.pant.setModo("normal");
    pedestalRadar(D);
}
/** Pedestal / consola bajo el radar elevado (se rehace en cada nivel). */
/** Rastro vuelve al punto central de partida (nivel 4: abajo al centro). */
function rastroCentro() {
    if (!E.D || !E.D.rastro) return;
    const Rt = E.rastro, p = E.D.rastro.pos;
    Rt.raiz.position.set(p[0], p[1], p[2]); Rt.ry0 = E.D.rastro.ry; Rt.raiz.rotation.y = E.D.rastro.ry; Rt.camina = 0; Rt.mirarA = null; E.rastroLibre = false;
}
function pedestalRadar(D) {
    if (E.pedestal) { E.scene.remove(E.pedestal); liberar(E.pedestal); E.pedestal = null; }
    const y0 = D.radar.piso, y1 = D.radar.pos[1] + 0.05, h = y1 - y0;
    if (!(h > 0.2)) return;
    const gr = new THREE.Group(), w = 11.2 * D.radar.esc, mt = new THREE.MeshStandardMaterial({ color: 0x1b2a6b, roughness: 0.5, metalness: 0.35 }), oro = new THREE.MeshStandardMaterial({ color: 0xf0b429, roughness: 0.35, metalness: 0.8 });
    const cu = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, h, 2.6), mt); cu.position.y = y0 + h / 2; cu.castShadow = true; cu.receiveShadow = true; gr.add(cu);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.14, 2.7), oro); fr.position.y = y1 - 0.02; gr.add(fr);
    const ba = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.14, 2.7), oro); ba.position.y = y0 + 0.07; gr.add(ba);
    const tira = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x7de8ff, toneMapped: false })); tira.position.set(0, y0 + h * 0.5, 1.33); gr.add(tira);
    gr.position.set(D.radar.pos[0], 0, D.radar.pos[2] - 0.1); E.pedestal = gr; E.scene.add(gr);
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
    v.exc = Math.max(0, v.exc - dt * 0.5); v.garra = Math.max(0, v.garra - dt * 1.2);
    if (v.lamp.t > 0) v.lamp.t -= dt;
    // la escena toma el color de la respuesta 2 a 3 s y se apaga suave
    const lp = clamp(v.lamp.t, 0, 1);
    E.luzRes.color.copy(v.lamp.c); E.luzRes.intensity = lerp(E.luzRes.intensity, lp * 150, Math.min(1, dt * 10));
    const c = E.rad.raiz.position; E.luzRes.position.set(c.x, c.y + 4.6 * E.rad.raiz.scale.x, c.z + 4);
    E.tinte.material.color.copy(v.lamp.c); E.tinte.material.opacity = lp * 0.15;
    E.glintT -= dt;
    if (E.glintT < 0) { E.glintT = 5 + Math.random() * 4; E.glintP = 0; }
    if (E.glintP != null) { E.glintP += dt * (0.8 + v.fiesta); E.glint.material.opacity = Math.sin(clamp(E.glintP, 0, 1) * Math.PI) * 0.3; E.glint.position.x = lerp(-0.5, 0.5, clamp(E.glintP, 0, 1)); if (E.glintP > 1) { E.glintP = null; E.glint.material.opacity = 0; } }
    E.vidrio.material.opacity = lerp(E.vidrio.material.opacity, E.hug * 0.55, Math.min(1, dt * 8));
    E.ondaV.material.opacity = Math.max(0, E.ondaV.material.opacity - dt * 1.8); E.ondaV.scale.setScalar(E.ondaV.scale.x + dt * 1.8);
    if (E.mundo) E.mundo.tick(dt, t);
    E.rad.tick(dt, t, v);
    actualizarRastro(dt, t);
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
    const b = E.camBase, cam = E.camera, calma = 1 - E.hug * 0.85;
    let pos = b.pos.clone(), mira = b.mira.clone();
    pos.x += Math.sin(t * 0.31) * 0.35 * calma; pos.y += Math.sin(t * 0.43) * 0.13 * calma; mira.x += Math.sin(t * 0.27) * 0.12 * calma;
    E.zoomV = lerp(E.zoomV, E.zoom, Math.min(1, dt * 3));
    if (E.zoomV > 0.001) {
        const c = pantallaPos();
        pos.lerp(V3(c.x, c.y - 0.6, c.z + 9.4), E.zoomV * 0.5); mira.lerp(c, E.zoomV * 0.75);
    }
    if (E.cine) {
        const u = clamp((E.t - E.cine.t0) / E.cine.dur, 0, 1), ang = Math.sin(u * Math.PI * 1.5) * 0.7, R0 = lerp(21, 24, Math.sin(u * Math.PI)), c = E.cine.c;
        pos.set(c.x + Math.sin(ang) * R0, c.y + lerp(2.4, 5.4, Math.sin(u * Math.PI)), c.z + Math.cos(ang) * R0); mira.set(c.x - 1.2, c.y - 0.6, c.z);
    }
    const dedo = E.viv.dedo; E.par = lerp(E.par, dedo ? clamp(dedo.x * 0.04, -0.4, 0.4) : 0, Math.min(1, dt * 3)); pos.x += E.par; mira.x += E.par * 0.4;
    if (E.orbita) { const rel = pos.clone().sub(mira); rel.applyAxisAngle(UP, E.orbita); pos.copy(mira).add(rel); }
    if (E.entradaCine) {
        const u = clamp((E.t - E.entradaCine.t0) / E.entradaCine.dur, 0, 1), k = Math.pow(1 - u, 3);
        pos.x += k * -5.5; pos.y += k * 3.4; pos.z += k * 8; mira.x += k * -1.6; mira.y += k * 0.6;
        if (u >= 1) E.entradaCine = null;
    }
    if (E.sweep) { pos.x += E.sweep * 3; mira.x -= E.sweep * 1.2; }
    if (E.shake > 0.002) { pos.x += (Math.random() - 0.5) * E.shake; pos.y += (Math.random() - 0.5) * E.shake * 0.6; E.shake = Math.max(0, E.shake - dt * 0.8); }
    cam.position.copy(pos); cam.lookAt(mira);
}

function mirarA(v, ms) { E.mira = v ? v.clone() : null; E.miraHasta = E.t + (ms || 1800) / 1000; if (E.mundo && E.mundo.mirarA && v) E.mundo.mirarA(v); }

/** Rastro: mira lo que el niño toca o lo que se le señala; se pone contento o duda según el resultado. */
function actualizarRastro(dt, t) {
    const Rt = E.rastro;
    if (!E.rastroLibre) { let tgt = null; if (E.mira && E.t < E.miraHasta) tgt = E.mira; else if (E.viv.dedo) tgt = E.viv.dedo; Rt.mirarA = tgt; }
    Rt.alegre = Math.max(0, Rt.alegre - dt * 0.35 * (E.viv.fiesta ? 0.3 : 1));
    Rt.tick(dt, t);
}

// ------------------------------------------------------------------ efectos (cinemática de cierre)
function actualizarEfectos(dt) {
    if (E.cine && E.cine.surtidor) {
        const b = E.cine.c.clone().add(V3(0, 3.6, 0.4));
        for (let i = 0; i < 4; i++) E.fx.emitir(b, 1, { dir: V3(0, 1, 0), abre: 0.25, vel: 7.5, g: 5.5, vida: 1.4, s: 0.55, colores: VERDES, arrastre: 0.1 });
        if (Math.random() < dt * 18) E.esq.emitir(b, 1, { vel: 6, arriba: true, s: 0.22, colores: VERDES.concat(CONFETI), vida: 2.4, g: 7 });
    }
    if (E.fiestaOn) {
        const b = pantallaPos();
        if (Math.random() < dt * 26) E.esq.emitir(V3(b.x + rnd(-7, 7), b.y + 6, b.z + rnd(-3, 3)), 1, { vel: 0.5, s: 0.16, colores: CONFETI, vida: 3.2, g: 2, plana: true });
        if (Math.random() < dt * 14) E.fx.emitir(V3(b.x + rnd(-6, 6), b.y + rnd(-2, 3), b.z + rnd(-2, 3)), 1, { vel: 0.4, g: 0, vida: 1.1, s: 0.5, colores: VERDES });
    }
}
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
    const f = { id: id, k: k, F: F, raiz: F.raiz, cuerpo: F.cuerpo, hit: F.hit, alto: alto, vivo: true, exp: false, yaw: 0, giro: 0, rz: 0, rx: 0, tx: 0, bob: 0, dy: 0, ap: 1, sq: V3(1, 1, 1), fase: Math.random() * 6, amp: 0.07, hecho: false, home: V3(), tarj: null, tdy: 0, tap: 1, baseYw: 0, enRadar: false };
    F.cuerpo.rotation.order = "YXZ";
    F.hit.userData.tag = { tipo: "ficha", f: f };
    if (E.mec === "lanzar") {
        const nom = ficha(id).nombre || id;
        f.tarj = crearTarjeta(COLORES_TARJETA[k % COLORES_TARJETA.length], cap(nom));
        f.tarj.hit.userData.tag = { tipo: "ficha", f: f };
        E.grupoF.add(f.tarj.raiz);
        if (F.blob) F.blob.visible = false;
    } else {
        const nom = cap(ficha(id).nombre || id);
        f.etq = crearTextoPlano(1, 0.34, 420, 143, function (x, w, h, t) {
            x.fillStyle = "rgba(255,248,225,0.96)"; x.strokeStyle = "#1b2a6b"; x.lineWidth = 8; x.beginPath(); x.roundRect(8, 8, w - 16, h - 16, 30); x.fill(); x.stroke();
            let px = 54, ls = [t]; x.font = "bold " + px + "px " + FUENTE;
            if (x.measureText(t).width > w - 44) {
                const ps = t.split(" "); let mejor = null;
                for (let i = 1; i < ps.length; i++) { const a2 = ps.slice(0, i).join(" "), b2 = ps.slice(i).join(" "), m2 = Math.max(x.measureText(a2).width, x.measureText(b2).width); if (!mejor || m2 < mejor.m) mejor = { a: a2, b: b2, m: m2 }; }
                if (mejor) ls = [mejor.a, mejor.b];
            }
            while (ls.some(function (q) { return x.measureText(q).width > w - 44; }) && px > 20) { px -= 2; x.font = "bold " + px + "px " + FUENTE; }
            x.fillStyle = "#1b2a6b"; x.textAlign = "center"; x.textBaseline = "middle";
            ls.forEach(function (q, i) { x.fillText(q, w / 2, h / 2 + 3 + (i - (ls.length - 1) / 2) * px * 1.05); });
        });
        f.etq.pintar(nom); f.etq.mesh.material.depthTest = false; f.etq.mesh.renderOrder = 30; f.raiz.add(f.etq.mesh);
    }
    E.fichas.push(f); E.grupoF.add(f.raiz);
    return f;
}
/** Pose de cada objeto: giro lento de vaivén, flotar con squash-stretch leve, aparición (ap), caída (dy) y gestos (sq, rx, rz, tx). La tarjeta se queda en su casilla. */
function aplicarFicha(f, t) {
    const c = f.cuerpo, es3 = !!f.F.es3d, flota = Math.sin(t * 1.3 + f.fase), est = es3 ? 0.028 * flota : 0, ap = Math.max(0.001, f.ap);
    const foco = H / (2 * Math.tan(THREE.MathUtils.degToRad(E.camera.fov) / 2));
    let n = 1;
    if (es3) {
        // tamaño uniforme en pantalla: todos los objetos miden `tam` px de lado mayor sin importar la distancia a la cámara
        const pw = f.raiz.getWorldPosition(V3()), d = E.camera.position.distanceTo(pw);
        n = E.D.tam * d / foco / (f.alto * 1.12) / (f.escBase || 1);
        n *= (f.corr || 1);
        f.norm = n;
        if (f.F.blob) f.F.blob.scale.set(f.alto * 1.15 * n, f.alto * 0.75 * n, 1);
        f.F.hit.scale.setScalar(f.alto * (f.hitK || 0.78) * n);
    }
    // calibración: se mide una vez (en reposo, sin giro) cuánto ocupa de verdad en pantalla y se corrige la escala hasta `tam` px de lado mayor
    if (es3 && (f.calib || 0) < 3 && f.ap > 0.97 && !f.exp && !f.enRadar && E.t - (f.calT || 0) > 0.25 && !f.dy && Math.abs(f.raiz.scale.x - (f.escBase || 1)) < 0.02) {
        f.calT = E.t;
        c.rotation.set(0, 0, 0); c.scale.set(n, n, n); c.position.set(0, f.alto / 2 * n, 0); c.updateMatrixWorld(true);
        const cj = cajaPx(f.F.cara), m = Math.max(cj.w, cj.h), obj = E.D.tam;
        if (m > 20) { f.corr = clamp((f.corr || 1) * obj / m, 0.5, 1.6); f.calib = (f.calib || 0) + 1; }
    }
    let baseY = 0;
    if (f.tarj) {
        // la tarjeta mide 1,42 veces el objeto; el objeto flota delante de su panel
        const T = f.tarj, cs = E.D.tam * 1.42 * E.camera.position.distanceTo(f.home) / foco, tap = Math.max(0.001, f.tap);
        baseY = 0.34 * cs; f.csT = cs;
        T.raiz.position.set(f.home.x, f.home.y + f.tdy, f.home.z - 0.3 * cs); T.raiz.scale.setScalar(cs * tap);
        T.brillo.material.opacity = Math.max(0, T.brillo.material.opacity);
    }
    f.baseYw = baseY;
    if (f.etq) { const pw = E.camera.position.distanceTo(f.raiz.getWorldPosition(V3())) / foco, k = E.D.tam * (E.D.etqK || 1.08) * pw * ap; f.etq.mesh.scale.set(k, k * 0.34, 1); if (E.mec === "huellas") f.etq.mesh.position.set(0, f.alto * 0.5 * n * 2.25 + E.D.tam * 0.16 * pw, 0.3); else f.etq.mesh.position.set(0, -E.D.tam * 0.2 * pw, E.D.tam * 0.25 * pw); f.etq.mesh.visible = ap > 0.3 && !f.enRadar; }
    c.rotation.set(f.rx, f.yaw + f.giro + (es3 ? Math.sin(t * 0.65 + f.fase) * 0.5 * (f.hugging ? 0 : 1) : 0), f.rz);
    c.scale.set(f.sq.x * (1 - est * 0.7) * ap * n, f.sq.y * (1 + est) * ap * n, f.sq.z * (1 - est * 0.7) * ap * n);
    c.position.set(f.tx, f.alto / 2 * n * f.sq.y * ap + f.bob + flota * f.amp + f.dy + baseY * ap, 0);
    f.F.hit.position.y = f.alto / 2 * n + f.bob + f.dy + baseY;
    if (f.F.blob && !f.tarj) { f.F.blob.position.y = f.sueloY != null ? f.sueloY - f.raiz.position.y + 0.03 : 0.02; const h = clamp(f.bob + f.dy + flota * f.amp + (f.sueloY != null ? f.raiz.position.y - f.sueloY : 0), 0, 5); f.F.blob.material.opacity = clamp(1 - h * 0.18, 0.35, 1) * ap; f.F.blob.scale.set(f.alto * (1.15 - h * 0.06) * ap * n, f.alto * (0.75 - h * 0.04) * ap * n, 1); }
}
function quitarFicha(f) {
    f.vivo = false;
    E.grupoF.remove(f.raiz); f.F.liberar();
    if (f.tarj) { E.grupoF.remove(f.tarj.raiz); f.tarj.liberar(); f.tarj = null; }
    const i = E.fichas.indexOf(f); if (i >= 0) E.fichas.splice(i, 1);
}
function posFicha(f) { return mundoDe(f.hit); }

function explorar(f) {
    if (f.exp || !f.vivo || f.enRadar) return Promise.resolve();
    f.exp = true;
    const d = ficha(f.id), a = animDe(f.id), p = posFicha(f), base = f.raiz.getWorldPosition(V3());
    sonarAlguno([d.reaccion, d.sonido, "aparece"].filter(Boolean));
    mirarA(p, 1800); E.rastro.acto("olfatea", 1300);
    if (f.tarj) { const br = f.tarj.brillo; br.material.opacity = 0.6; anim(700, function (u) { br.position.x = lerp(-0.5, 0.5, u); br.material.opacity = Math.sin(u * Math.PI) * 0.7; }, "linear"); }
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
    lista.forEach(function (f) { f.enRadar = true; });
    return Promise.all(lista.map(function (f, i) { return Promise.all([tw(f.raiz.scale, { x: 0.01, y: 0.01, z: 0.01 }, 300, "in", i * 50), f.tarj ? tw(f, { tap: 0.01 }, 300, "in", i * 50) : Promise.resolve()]); })).then(function () { lista.forEach(quitarFicha); if (E.M && E.M.vaciar) E.M.vaciar(); });
}

function colocarFichas(ids, demo) {
    const preparar = Promise.all(ids.filter(function (id) { return !tieneModelo3D(id); }).map(function (id) { return prepararFicha(id, svgDe(id)); }));
    return Promise.race([preparar, sleep(4500)]).then(function () {
        const fs = ids.map(function (id, k) { const f = nuevaFicha(id, k, E.D.tam / 100 * 1.6); f.demo = !!demo; return f; });
        E.M.colocar(fs);
        sonar("aparece");
        const modo = E.mec === "lanzar" ? "cae" : "crece";
        return Promise.all(fs.map(function (f, i) { return entradaFicha(f, i, modo); }));
    });
}
/** Las opciones entran una a una: la tarjeta cae con rebote y polvo, y el objeto crece con elástico sobre ella (o solo crece). */
function entradaFicha(f, i, modo) {
    f.ap = 0.001;
    if (modo === "cae") { f.tdy = 4.2; }
    return sleep(100 + i * 160).then(function () {
        if (!f.vivo) return;
        if (modo === "cae") {
            setTimeout(function () {
                if (!f.vivo) return;
                E.fx.emitir(f.home.clone().add(V3(0, 0.2, 0.4)), 12, { vel: 1.8, g: 0.4, vida: 0.7, s: 0.4, colores: [0xffffff, 0xe8e0ff, 0xd8f0ff], dispersa: 1.2, dir: V3(0, 0.15, 0), abre: 1.6 });
                sonarAlguno(["soltar", "tap"]);
            }, 560 * 0.36);
            return tw(f, { tdy: 0 }, 560, "bounce").then(function () {
                if (!f.vivo) return;
                f.F.brillo.material.opacity = 0.6; sonarAlguno(["pop", "aparece"]);
                return tw(f, { ap: 1 }, 520, "elastic").then(function () { f.F.brillo.material.opacity = 0; });
            });
        }
        f.F.brillo.material.opacity = 0.6; sonarAlguno(["pop", "aparece"]);
        E.fx.emitir(posFicha(f), 8, { vel: 1.8, g: 0, vida: 0.6, s: 0.35, colores: BRILLOS });
        return tw(f, { ap: 1 }, 620, "elastic").then(function () { f.F.brillo.material.opacity = 0; });
    });
}

// ------------------------------------------------------------------ las luces del radar
function textoPista(k) {
    const r = E.reto; if (!r || !r.pistas) return "";
    const e = (E.cfg.etiquetas || {})[r.pistas[k]] || {};
    return cap(e.corto || e.nombre || r.pistas[k] || "");
}
/** Enciende la luz k del radar con su rótulo (k = -1 las apaga todas). */
function pista(k) {
    if (!E.listo) return;
    if (k == null || k < 0) { E.pistaN = 0; E.rad.limpiar(); return; }
    k = Math.min(2, k | 0); E.zoom = 0;
    E.rad.setRotulo(k, textoPista(k)); E.rad.setLuz(k, "on"); E.rad.domos[k].pul = 1;
    E.pistaN = Math.max(E.pistaN, k + 1);
    sonarAlguno(["luz", "tic"]);
    const d = E.rad.domos[k], p = d.g.getWorldPosition(V3()).add(V3(0, 0.5 * E.rad.raiz.scale.y, 0.2));
    E.fx.emitir(p, 8, { vel: 1.6, g: 0, vida: 0.6, s: 0.3, colores: [0xfff3b0, 0xffffff] });
    E.rad.pulsoOnda(0x8dffb8);
    E.rastro.acto("olfatea", 900);
}
function pistasTodas() { for (let k = 0; k < 3; k++) { if (!E.rad.domos[k].rotulo) E.rad.setRotulo(k, textoPista(k)); } E.pistaN = 3; }
/** Tras un error: las luces vuelven a «pista dicha» (las que ya se habían leído). */
function restaurarLuces() { for (let k = 0; k < 3; k++) E.rad.setLuz(k, k < E.pistaN ? "on" : "off"); E.rad.pant.setModo("normal"); }
function latir(hasta) {
    const tk = ++E.latidoTk; let fin = false;
    Promise.resolve(hasta).then(function () { fin = true; }, function () { fin = true; });
    sonar("altavoz"); E.altavozT = 0.7; E.rad.altavoz.pulsa = 0.8;
    (function paso(n) {
        if (tk !== E.latidoTk || n > 15 || (fin && n >= 3)) return;
        const d = E.rad.domos[n % 3];
        if (d && d.est !== "verde" && d.est !== "amarilla" && d.est !== "naranja") { sonar("tic"); d.pul = 1; E.fx.emitir(d.g.getWorldPosition(V3()).add(V3(0, 0.6, 0.3)), 4, { vel: 1.4, g: 0, vida: 0.5, s: 0.28, colores: [0xfff3bf, 0x9fd0ff] }); }
        sleep(620).then(function () { paso(n + 1); });
    })(0);
}
/** Comprobación luz por luz con «tic»: verde si cumple; amarilla (casi) o naranja (otro) si no. */
function comprobarLuces(ev, n) {
    pistasTodas();
    let p = Promise.resolve();
    E.rad.pant.setModo("escaneo");
    for (let k = 0; k < (n || 3); k++) (function (k) {
        p = p.then(function () { return sleep(280); }).then(function () {
            sonar("tic"); E.rad.setLuz(k, "chk");
            const d = E.rad.domos[k], pos = d.g.getWorldPosition(V3()).add(V3(0, 0.55 * E.rad.raiz.scale.y, 0.3));
            E.fx.emitir(pos, 5, { vel: 1.6, g: 0, vida: 0.5, s: 0.3, colores: [0xfff3bf, 0xffd43b] });
            return sleep(300).then(function () {
                if (ev.cumple[k]) { E.rad.setLuz(k, "verde"); sonarAlguno(["luzVerde", "gemaOk"]); E.fx.emitir(pos, 8, { vel: 2.2, g: 0, vida: 0.6, s: 0.34, colores: [0x8ce99a, 0xffffff] }); return sleep(120); }
                E.rad.setLuz(k, ev.resultado === "casi" ? "amarilla" : "naranja"); sonarAlguno(["luzAmarilla", "gemaNo"]); return sleep(240);
            });
        });
    })(k);
    return p.then(function () { return sleep(260); });
}
function lampara(res) {
    const col = res === "acierto" ? COLR.verde : res === "casi" ? COLR.amarillo : COLR.naranja;
    E.viv.lamp.c.setHex(col); E.viv.lamp.t = 2.8;
    if (E.mundo && E.mundo.on) E.mundo.on(res);
}

// ------------------------------------------------------------------ vuelos del objeto
/** Se agacha un instante antes de saltar (≈ 130 ms). */
function anticipar(f) { return anim(130, function (u) { const s = Math.sin(u * Math.PI / 2); f.sq.set(1 + 0.16 * s, 1 - 0.3 * s, 1 + 0.16 * s); }, "linear"); }
/** En vuelo: se estira en el sentido del salto y deja estela de luz. */
function vueloFx(f, p) {
    const st = Math.sin(p * Math.PI);
    f.sq.set(1 - 0.1 * st, 1 + 0.2 * st, 1 - 0.1 * st);
    if (Math.random() < 0.85) E.fx.emitir(centroDe(f), 1, { vel: 0.35, g: 0, vida: 0.55, s: 0.34, colores: BRILLOS });
}
function finVuelo(f) { f.sq.set(1, 1, 1); f.sueloY = null; }
/** El objeto sale de donde está y llega, en arco, a la pantalla del radar (se hace pequeño y gira). */
function volarARadar(f, ms, alto, escala) {
    const a = centroDe(f), s0 = f.raiz.scale.x, s1 = escala || 0.62;
    f.enRadar = true; sonar("lanzar");
    mirarA(pantallaPos(), 1500);
    return anticipar(f).then(function () {
        return anim(ms || 760, function (p) {
            const b = pantallaPos().add(V3(0, 0, 0.7 * E.rad.raiz.scale.x));
            const q = V3().lerpVectors(a, b, p); q.y += Math.sin(p * Math.PI) * (alto == null ? 2.6 : alto);
            f.raiz.scale.setScalar(lerp(s0, s1, p)); colocarCentro(f, q);
            f.giro = p * TAU * 1.5; vueloFx(f, p);
        }, "sine");
    }).then(function () { finVuelo(f); f.giro = 0; sonarAlguno(["agarrar"]); });
}
/** Vuelta a su casilla desde el radar (arco corto con rebote). */
function volverCasa(f, ms) {
    const a = f.raiz.position.clone(), s0 = f.raiz.scale.x; sonar("regreso");
    return anim(ms || 560, function (p) {
        f.raiz.position.lerpVectors(a, f.home, p); f.raiz.position.y += Math.sin(p * Math.PI) * 1.4; f.giro = (1 - p) * f.giro; f.raiz.scale.setScalar(lerp(s0, 1, p));
    }, "sine").then(function () {
        f.giro = 0; f.raiz.scale.setScalar(1); f.raiz.position.copy(f.home);
        return anim(380, function (u) { const s = Math.sin(u * Math.PI * 2.2) * (1 - u); f.sq.set(1 + 0.18 * s, 1 - 0.26 * s, 1 + 0.18 * s); }, "linear");
    }).then(function () { f.sq.set(1, 1, 1); f.enRadar = false; });
}

// ------------------------------------------------------------------ resultados
/** Acierto (≈ 3 s): 3 luces verdes, ráfaga de estrellas verdes, el objeto crece 1,5× delante del radar, rebota y gira solo, tono triunfal y una placa de detective sube al marcador. */
function animAcierto(f, demo) {
    const P0 = pantallaPos();
    E.viv.fiesta = Math.max(E.viv.fiesta, 0.8); E.rastro.alegre = 1; E.rastro.acto("baila", 2600);
    f.hecho = true; f.hugging = true; f.yaw = 0; E.hug = 0;
    sonarAlguno(["triunfal", "tadaading", "fanfarria"]); E.rad.pulsoOnda(0x66ff99); E.rad.pant.setModo("ok"); E.shake = 0.08;
    E.fx.emitir(P0, 90, { vel: 7, g: 2, vida: 1.5, s: 0.58, colores: VERDES, arrastre: 0.8 });
    E.esq.emitir(P0, 50, { vel: 7.5, arriba: true, s: 0.22, colores: VERDES, vida: 2.2, g: 9 });
    const s0 = f.raiz.scale.x, a0 = centroDe(f), S = E.rad.raiz.scale.x;
    // el objeto se celebra solo, delante de la pantalla del radar y por debajo de la cabeza de las 3 luces: crece hasta 1,5 veces
    const meta = function (dy) { return pantallaPos().add(V3(0, 0.1 * S + (dy || 0), 1.3 * S)); };
    return anim(380, function (p) {
        const q = V3().lerpVectors(a0, meta(0), p); q.y += Math.sin(p * Math.PI) * 0.9; colocarCentro(f, q);
        f.raiz.scale.setScalar(lerp(s0, 1.35, p)); f.giro = p * TAU; vueloFx(f, p);
    }, "out").then(function () {
        f.giro = 0; sonarAlguno(["salto", "golpe", "chispa"]); sonar("medalla");
        E.fx.emitir(meta(0), 40, { vel: 3.2, g: 0, vida: 0.9, s: 0.45, colores: VERDES.concat(BRILLOS), arrastre: 0.5 });
        // rebotes con aplastamiento y vuelta
        const ins = demo ? Promise.resolve() : insignia(meta(0.8));
        const baile = anim(1700, function (p) {
            const sq = Math.pow(1 - p, 1.2), h = Math.abs(Math.sin(p * Math.PI * 3)) * 0.7 * sq, k = Math.sin(p * Math.PI * 3);
            colocarCentro(f, meta(h)); f.giro = p < 0.55 ? Math.sin(p / 0.55 * Math.PI / 2) * TAU : 0; f.rz = Math.sin(p * TAU * 2) * 0.12 * sq;
            f.sq.set(1 - 0.16 * k * sq * (k < 0 ? 1 : 0), 1 + 0.2 * Math.abs(k) * sq * (k < 0 ? -1 : 0.6), 1);
            if (Math.random() < 0.35) E.fx.emitir(centroDe(f).add(V3(rnd(-0.8, 0.8), rnd(-0.5, 0.8), 0.3)), 1, { vel: 0.8, g: 0, vida: 0.6, s: 0.4, colores: VERDES });
        }, "linear");
        return Promise.all([baile, ins]);
    }).then(function () {
        f.rz = 0; f.giro = 0; f.sq.set(1, 1, 1);
        return tw(f.raiz.scale, { x: 0.01, y: 0.01, z: 0.01 }, 340, "in");
    }).then(function () { E.zoom = 0; f.sq.set(1, 1, 1); });
}

/** La placa de detective sube al marcador de progreso. */
function insignia(desde) {
    const ins = crearInsignia(); ins.position.copy(desde); ins.scale.setScalar(0.1); E.scene.add(ins);
    sonar("medalla");
    const destino = pantallaAMundo(210, 46, 9), a = desde.clone();
    return tw(ins.scale, { x: 0.7, y: 0.7, z: 0.7 }, 320, "back").then(function () {
        return anim(760, function (p) {
            const b = pantallaAMundo(210, 46, 9); ins.position.lerpVectors(a, b, p); ins.position.y += Math.sin(p * Math.PI) * 0.8; ins.rotation.y += 0.25; ins.rotation.z = Math.sin(p * 9) * 0.2; ins.scale.setScalar(lerp(0.7, 0.16, p));
            if (Math.random() < 0.6) E.fx.emitir(ins.position, 1, { vel: 0.5, g: 0, vida: 0.5, s: 0.18, colores: [0xfff3b0, 0xffffff, 0xffd43b] });
        }, "in", 250);
    }).then(function () { E.scene.remove(ins); liberar(ins); void destino; });
}

/** Casi: 2 luces verdes y 1 amarilla parpadeando; el objeto se menea y vuelve. Otro: naranja suave, estática y «bip-bup». */
function reaccion(f, ev) {
    const tipo = ev.resultado, P = pantallaPos();
    E.shake = 0.25; E.rastro.acto("rasca", 2200);
    if (tipo === "casi") {
        const d = ficha(f.id);
        sonarAlguno(["luzAmarilla"]); sonarAlguno([d.reaccion, d.sonido].filter(Boolean));
        E.rad.pant.setModo("casi"); E.rad.pulsoOnda(COLR.amarillo);
        E.fx.emitir(P, 14, { vel: 2.4, g: 0, vida: 0.8, s: 0.34, colores: [0xfff3bf, 0xffd43b] });
        const y0 = f.raiz.position.y;
        return anim(900, function (p) { const r = Math.abs(Math.sin(p * Math.PI * 2.5)) * Math.pow(1 - p, 1.2); f.raiz.position.y = y0 + r * 0.9; f.rz = Math.sin(p * TAU * 3) * 0.2 * (1 - p); }, "linear").then(function () { f.rz = 0; f.raiz.position.y = y0; return sleep(700); });
    }
    sonarAlguno(["bipbup", "ups"]); sonarAlguno(["estatica"]);
    E.rad.pant.setModo("otro"); E.rad.pant.estatica(1.0); E.rad.pulsoOnda(COLR.naranja);
    E.fx.emitir(P, 16, { vel: 2.0, g: 1, vida: 0.8, s: 0.3, colores: [0xffd8a8, 0xff922b, 0xffffff] });
    const x0 = f.raiz.position.x;
    return anim(800, function (p) { f.raiz.position.x = x0 + Math.sin(p * 70) * 0.09 * (1 - p); f.rz = Math.sin(p * 55) * 0.07 * (1 - p); }, "linear").then(function () { f.rz = 0; f.raiz.position.x = x0; return sleep(500); });
}

/** Con el objeto ya en el radar: se comprueban las luces y viene el resultado (en la demo, la correcta se corta antes de resolver). */
function llegada(f, demo) {
    const r = E.reto, ev = R().evaluar(r, f.id, E.cfg) || { resultado: "otro" };
    if (!ev.cumple || ev.cumple.length < 3) { const ok = ev.resultado === "acierto"; ev.cumple = ev.cumple && ev.cumple.length ? ev.cumple.concat([ok, ok, ok]).slice(0, 3) : [ok, ok, ok]; }
    E.ocupado = true; E.zoom = 0.15; f.enRadar = true;
    sonarAlguno(["barrido"]); E.rad.pulsoOnda(0x8dffb8);
    const cortar = demo && ev.resultado === "acierto";
    if (cortar) { E.demoLlego = true; emitir("demoAcierto"); }
    return comprobarLuces(ev, cortar ? 1 : 3).then(function () {
        if (cortar) { E.zoom = 0; return; }   // la demo se detiene aquí: no resuelve ni revela la respuesta
        lampara(ev.resultado);
        if (ev.resultado === "acierto") {
            if (!demo) E.resueltos++;
            const an = animAcierto(f, demo);
            if (!demo) emitir("correcto", { id: f.id, reto: r, anim: an });
            return an.then(function () { E.ocupado = false; });
        }
        const fin = reaccion(f, ev);
        if (!demo) emitir("incorrecto", { id: f.id, reto: r, tipo: ev.resultado === "ajeno" ? "otro" : ev.resultado });
        return fin.then(function () { E.zoom = 0; return sleep(1400); }).then(function () { return E.M.regreso(f); }).then(function () { restaurarLuces(); f.enRadar = false; E.ocupado = false; });
    }, function (e) { console.error("[Radar] llegada", e); E.ocupado = false; });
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
    const l = E.rastro.raiz.visible ? [E.rad.altavoz.hit, E.rastro.hit] : [E.rad.altavoz.hit];
    return E.M && E.M.hits ? l.concat(E.M.hits()) : l;
}
function bajar(vx, vy, id, demo) {
    if (!E.listo || (!E.entradaOn && !demo) || E.pausado) return;
    if (E.puntero) return;
    E.tQuieto = 0;
    E.rad.raiz.updateMatrixWorld(true); E.rastro.raiz.updateMatrixWorld(true);
    const tag = pico(vx, vy, listaHits());
    if (!demo && tag && tag.tipo === "altavoz") { E.altavozT = 0.7; E.rad.altavoz.pulsa = 0.8; emitir("altavoz"); return; }
    if (tag && tag.tipo === "rastro" && !demo) { E.rastro.alegre = 0.8; E.rastro.acto("alegre", 1100); sonarAlguno(["pio", "tic"]); E.fx.emitir(E.rastro.raiz.position.clone().add(V3(0, 2.6, 0)), 10, { vel: 2.2, g: 0, vida: 0.8, s: 0.35, colores: BRILLOS }); return; }
    if (E.ocupado && !demo) return;
    E.puntero = { id: id, x0: vx, y0: vy, x: vx, y: vy, demo: !!demo, total: 0, t0: performance.now(), tag: tag };
    E.viv.dedo = E.mec === "huellas" ? sobrePlano(vx, vy, 0.26) : sobrePlano(vx, vy, 2.4);
    if (E.M && E.M.bajar) E.M.bajar(E.puntero, vx, vy, tag);
}
function mover(vx, vy, id) {
    const p = E.puntero;
    if (!p || p.id !== id) return;
    p.total += dist2(vx, vy, p.x, p.y);
    const px = p.x, py = p.y;
    p.x = vx; p.y = vy; E.tQuieto = 0;
    E.viv.dedo = E.mec === "huellas" ? sobrePlano(vx, vy, 0.26) : sobrePlano(vx, vy, 2.4);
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
/** Tubo (cilindro) entre dos puntos del mundo, para haces y rayos. */
function hg(f) { return (f.F.hObj || f.alto * 0.9) * (f.norm || 1); }
void hg;
function esperarCond(fn, tope) {
    const t0 = performance.now();
    return new Promise(function (res) { (function p() { if (fn() || performance.now() - t0 > (tope || 8000) || E.demoCancel) { res(); return; } setTimeout(p, 60); })(); });
}
const MEC = {};
/** Posición de los objetos de este reto (k de izquierda a derecha): cada mecánica la completa en su `colocar`. */
function colocarEn(f, x, y, z) { f.home.set(x, y, z); f.raiz.position.copy(f.home); }

// ---- lanzar: deslizar rápido hacia arriba sobre una tarjeta lanza el objeto al radar ------------------------------------------
MEC.lanzar = (function () {
    function lanzar(f, demo) {
        if (E.ocupado || f.enRadar) return Promise.resolve();
        E.ocupado = true; f.dy = 0; E.zoom = 0.1;
        return volarARadar(f, 780, 2.8, 0.6).then(function () { return llegada(f, !!demo); });
    }
    return {
        montar: function () { },
        desmontar: function () { },
        colocar: function (fs) { const B = E.D.bandeja; fs.forEach(function (f) { colocarEn(f, B.xs[f.k], B.y + 0.04, B.z); }); },
        hits: function () { const l = []; E.fichas.forEach(function (f) { l.push(f.hit); if (f.tarj) l.push(f.tarj.hit); }); return l; },
        tick: function () {
            E.fichas.forEach(function (f) { if (f.enRadar) return; const p = E.puntero; f.F.brillo.material.opacity = lerp(f.F.brillo.material.opacity, p && p.f === f ? 0.4 : 0, 0.2); });
        },
        bajar: function (p, vx, vy, tag) { if (tag && tag.tipo === "ficha" && !tag.f.enRadar) { p.f = tag.f; p.lanzado = false; sonarAlguno(["agarrar", "tap"]); } },
        mover: function (p, vx, vy) {
            const f = p.f; if (!f || p.lanzado || f.enRadar) return;
            const up = p.y0 - vy, dx = vx - p.x0, min = conf("lanzarMinPx", 50);
            f.dy = clamp(up * pxMundo(f.home) * 0.5, 0, 1.2); estela(vx, vy, 1);
            if (up >= min * 1.5 && up > Math.abs(dx) * 0.7) { p.lanzado = true; return lanzar(f, p.demo); }
        },
        subir: function (p, vx, vy) {
            const f = p.f; if (!f || p.lanzado) return;
            const up = p.y0 - vy, dx = vx - p.x0, min = conf("lanzarMinPx", 50);
            if (up >= min && up > Math.abs(dx) * 0.6) { p.lanzado = true; return lanzar(f, p.demo); }
            tw(f, { dy: 0 }, 260, "elastic");
            if (p.total < 26 && !f.enRadar) return explorar(f);
        },
        regreso: function (f) { return volverCasa(f, 640); },
        puntosGesto: function (f) {
            const c = aVirtual(posFicha(f)), pts = [], n = 8, largo = conf("lanzarMinPx", 50) * 3.4;
            for (let i = 0; i <= n; i++) pts.push({ x: c.x, y: c.y + 24 - i * largo / n });
            return { trazos: [pts], pausa: 1500, mantener: 140, ms: 520 };
        },
        vaciar: function () { },
        info: function () { return {}; }
    };
})();

// ---- perilla: girar la perilla mueve la antena gigante; ESCANEAR atrae el objeto apuntado ---------------------------------------
MEC.perilla = (function () {
    const S = { acc: 0, idx: 0, kn: null, bt: null, aim: V3(), objetivo: V3(), sobre: null, snap: null };
    const paso = function () { return conf("perillaPasoGrados", 90) * Math.PI / 180; };
    const n = function () { return Math.max(1, E.fichas.length); };
    function kIdx() { return mod(S.idx, n()); }
    function objetivoDe(f) { return posFicha(f).add(V3(0, 0.3, 0)); }
    function mundoMarcar() { if (!E.mundo || !E.mundo.anillos) return; E.mundo.anillos.forEach(function (a, k) { a.objetivo = S.sobre && S.sobre.k === k ? 1 : (E.fichas[kIdx()] && E.fichas[kIdx()].k === k ? 0.4 : 0); }); }
    function apuntarA(f) { S.sobre = null; if (f) S.objetivo.copy(objetivoDe(f)); mundoMarcar(); }
    function centroPerilla() { S.kn.raiz.updateMatrixWorld(true); return aVirtual(S.kn.raiz.localToWorld(V3(0, 0.4, 0))); }
    function girar(f0) { void f0; sonar("perilla"); E.viv.exc = Math.min(1, E.viv.exc + 0.3); if (E.mundo && E.mundo.on) E.mundo.on("perilla"); if (E.mundo && E.mundo.punta) E.fx.emitir(E.mundo.punta(), 14, { vel: 3, g: 0, vida: 0.5, s: 0.3, colores: [0x7de8ff, 0xffffff] }); S.kn.brillo.material.opacity = 0.9; }
    function escanear(demo) {
        if (E.ocupado) return Promise.resolve();
        S.bt.pres = 1; sonarAlguno(["tap", "tic"]);
        const f = S.sobre;
        if (!f || f.enRadar) { sonarAlguno(["ups"]); E.rastro.acto("rasca", 700); return Promise.resolve(); }
        E.ocupado = true; sonarAlguno(["perilla", "lanzar"]);
        E.mundo.haz.material.color.setHex(0xffffff); E.mundo.haz.material.opacity = 0.5;
        const y0 = f.raiz.position.y;
        return anim(520, function (p) { f.raiz.position.y = y0 + Math.sin(p * Math.PI / 2) * 1.0; f.rx = Math.sin(p * 30) * 0.06; if (Math.random() < 0.6) E.fx.emitir(posFicha(f), 1, { vel: 0.8, g: 0, vida: 0.6, s: 0.3, colores: [0x7de8ff, 0xffffff] }); }, "sine").then(function () {
            f.rx = 0; E.mundo.haz.material.color.setHex(0x7de8ff);
            return volarARadar(f, 820, 2.4, 0.6);
        }).then(function () { return llegada(f, !!demo); });
    }
    return {
        montar: function () {
            const M = E.D.mando;
            S.kn = crearPerilla(0.72); S.kn.raiz.position.set(M.perilla[0], M.y, M.perilla[1]); S.kn.hit.userData.tag = { tipo: "perilla" }; E.grupoM.add(S.kn.raiz);
            S.bt = crearBotonArc(0.74, 0x1c7ed6, "escanear", "ESCANEAR"); S.bt.raiz.position.set(M.boton[0], M.y, M.boton[1]); S.bt.hit.userData.tag = { tipo: "boton" }; E.grupoM.add(S.bt.raiz);
            S.acc = 0; S.idx = 0; S.sobre = null; S.snap = null; S.objetivo.set(5, 6, -2); S.aim.copy(S.objetivo);
        },
        desmontar: function () { E.grupoM.remove(S.kn.raiz, S.bt.raiz); liberar(S.kn.raiz); liberar(S.bt.raiz); },
        colocar: function (fs) {
            fs.forEach(function (f) { const s = E.D.slots[f.k]; colocarEn(f, s[0], s[1] + 0.03, s[2]); });
            // la antena empieza apuntando a un objeto que no es el correcto
            const r = E.reto, kc = r ? fs.findIndex(function (f) { return f.id === r.correcta; }) : -1, cand = fs.map(function (f) { return f.k; }).filter(function (k) { return k !== kc; });
            S.idx = cand.length ? cand[(Math.random() * cand.length) | 0] : 0; S.acc = S.idx * paso(); S.kn.giro.rotation.y = -S.acc;
            S.objetivo.copy(objetivoDe(fs.filter(function (f) { return f.k === S.idx; })[0] || fs[0])); S.aim.copy(S.objetivo).add(V3(0, 4, 0)); S.sobre = null; mundoMarcar();
        },
        hits: function () { return E.fichas.map(function (f) { return f.hit; }).concat([S.kn.hit, S.bt.hit]); },
        tick: function (dt, t) {
            S.aim.lerp(S.objetivo, 1 - Math.exp(-dt * (E.ocupado ? 2 : 4.6)));
            if (E.mundo && E.mundo.apuntar) E.mundo.apuntar(S.aim);
            const f = E.fichas.filter(function (q) { return q.k === kIdx(); })[0];
            if (!S.sobre && f && !f.enRadar && !E.ocupado && S.aim.distanceTo(S.objetivo) < 0.35) { S.sobre = f; mundoMarcar(); sonarAlguno(["hielo", "tic"]); explorar(f); }
            E.fichas.forEach(function (q) { q.bob = lerp(q.bob, S.sobre === q ? 0.3 : 0, Math.min(1, dt * 6)); });
            S.kn.brillo.material.opacity = lerp(S.kn.brillo.material.opacity, 0.3 + (E.puntero && E.puntero.knob ? 0.3 : 0), Math.min(1, dt * 6));
            S.bt.tick(dt, t, E.entradaOn && !E.ocupado && !!S.sobre);
        },
        bajar: function (p, vx, vy, tag) {
            if (tag && tag.tipo === "boton") { p.boton = true; return escanear(p.demo); }
            if (tag && tag.tipo === "perilla") { const c = centroPerilla(); p.knob = true; p.aPrev = Math.atan2(vy - c.y, vx - c.x); S.snap = null; return; }
            if (tag && tag.tipo === "ficha") p.f = tag.f;
        },
        mover: function (p, vx, vy) {
            if (!p.knob) return;
            const c = centroPerilla(), a = Math.atan2(vy - c.y, vx - c.x);
            let da = a - p.aPrev; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
            p.aPrev = a; S.acc += da; S.kn.giro.rotation.y = -S.acc;
            const idx = Math.round(S.acc / paso());
            if (idx !== S.idx) { S.idx = idx; girar(); apuntarA(E.fichas.filter(function (q) { return q.k === kIdx(); })[0]); }
        },
        subir: function (p) {
            if (p.knob) { const a0 = S.acc, ob = S.idx * paso(); anim(240, function (u) { S.acc = lerp(a0, ob, u); S.kn.giro.rotation.y = -S.acc; }, "back"); return; }
            if (p.f && p.total < 26 && !p.f.enRadar) return explorar(p.f);
        },
        regreso: function (f) { return volverCasa(f, 680).then(function () { S.sobre = null; mundoMarcar(); }); },
        puntosGesto: function (f) {
            const c = centroPerilla(), R0 = 78, trazos = [];
            let pasos = mod(f.k - S.idx, n()); const dir = pasos <= n() / 2 ? 1 : -1; if (dir < 0) pasos = n() - pasos;
            if (pasos > 0) {
                const pts = [], total = pasos * paso() + 0.22, N = Math.max(8, pasos * 9), a0 = -Math.PI / 2;
                for (let i = 0; i <= N; i++) { const a = a0 + dir * total * i / N; pts.push({ x: c.x + Math.cos(a) * R0, y: c.y + Math.sin(a) * R0 }); }
                trazos.push(pts);
            }
            trazos.push([function () { S.bt.raiz.updateMatrixWorld(true); return aVirtual(S.bt.raiz.localToWorld(V3(0, 0.4, 0))); }]);
            return { trazos: trazos, pausa: 900, mantener: 140, ms: 600 + pasos * 450 };
        },
        vaciar: function () { S.sobre = null; },
        info: function () { return { idx: kIdx(), acc: S.acc, sobre: S.sobre ? S.sobre.k : -1 }; }
    };
})();

// ---- garra: ◀ ▶ mueven la garra, ⬇ BAJAR atrapa lo de abajo y lo manda por el tubo al radar -----------------------------------
MEC.garra = (function () {
    const ESC = 0.87;
    const S = { G: null, col: 2, mov: false, bI: null, bD: null, bB: null, rep: 0, zc: 0, hBaja: 0.8, carga: null };
    function V2() { return E.D.vitrina; }
    function xCol(i) { return V2().cols[i]; }
    function puntaMundo() { E.mundo.grupo.updateMatrixWorld(true); S.G.raiz.updateMatrixWorld(true); return S.G.cabeza.getWorldPosition(V3()); }
    function moverCol(d) {
        if (E.ocupado || S.mov) return;
        const nc = S.col + d, ms = conf("garraPasoMs", 300);
        if (nc < 0 || nc >= V2().cols.length) { sonarAlguno(["ups"]); const x0 = S.G.raiz.position.x; anim(260, function (p) { S.G.raiz.position.x = x0 + Math.sin(p * 40) * 0.07 * (1 - p); }, "linear"); return; }
        S.mov = true; sonarAlguno(["garra", "servo"]); E.viv.garra = 1; if (E.mundo && E.mundo.on) E.mundo.on("garra");
        tw(S.G.raiz.position, { x: xCol(nc) }, ms, "sine", 0, function () { if (Math.random() < 0.5) E.fx.emitir(S.G.raiz.position.clone().add(V3(0, 0.3, 0.5)), 1, { vel: 1.2, g: 0, vida: 0.4, s: 0.2, colores: [0xfff3b0, 0xffffff] }); }).then(function () { S.col = nc; S.mov = false; });
    }
    function sobreObj(x) { return E.fichas.filter(function (f) { return !f.enRadar && Math.abs(f.home.x - x) < 0.6; })[0]; }
    function llevarCon(f, ox) { const c = puntaMundo(); f.raiz.scale.setScalar(0.95); colocarCentro(f, V3(c.x, c.y - 1.1 * ESC + (ox || 0), c.z)); }
    function bajarGarra(demo) {
        if (E.ocupado || S.mov) return Promise.resolve();
        E.ocupado = true; E.viv.garra = 1; sonarAlguno(["garra", "grua"]); if (E.mundo && E.mundo.on) E.mundo.on("garra");
        const G = S.G, h = S.hBaja, f = sobreObj(G.raiz.position.x), col0 = S.col;
        return anim(720, function (p) { G.setBajada(h * p); G.setAbre(1); }, "sine").then(function () {
            return anim(300, function (p) { G.setAbre(1 - p * 0.92); }, "sine");
        }).then(function () {
            if (!f) {   // vacía: no es un error, solo sube sin nada
                sonarAlguno(["duda", "ups"]); E.rastro.acto("rasca", 900);
                return anim(720, function (p) { G.setBajada(h * (1 - p)); }, "sine").then(function () { return anim(250, function (p) { G.setAbre(0.08 + p * 0.92); }, "sine"); }).then(function () { E.ocupado = false; });
            }
            f.enRadar = true; sonarAlguno(["agarrar", "agarre"]); E.fx.emitir(posFicha(f), 12, { vel: 2, g: 0, vida: 0.6, s: 0.3, colores: BRILLOS });
            return anim(720, function (p) { G.setBajada(h * (1 - p)); llevarCon(f, 0); f.rz = Math.sin(p * 9) * 0.05; }, "sine").then(function () {
                const x0 = G.raiz.position.x, xc = V2().chute[0];
                return anim(900, function (p) { G.raiz.position.x = lerp(x0, xc, p); llevarCon(f, 0); f.rz = Math.sin(p * 12) * 0.08 * (1 - p); }, "sine");
            }).then(function () { return carga(f, demo, col0); });
        });
    }
    /** Suelta en el embudo, recorre el tubo neumático y aparece en la pantalla del radar. */
    function carga(f, demo, col0) {
        const G = S.G, ch = V2().chute, c0 = centroDe(f);
        f.rz = 0; sonarAlguno(["soltar"]);
        anim(260, function (p) { G.setAbre(0.08 + p * 0.92); }, "sine");
        // la garra vuelve a su columna mientras el objeto viaja
        tw(G.raiz.position, { x: xCol(col0) }, 1300, "sine", 500);
        return anim(520, function (p) { colocarCentro(f, V3(lerp(c0.x, ch[0], p), lerp(c0.y, ch[1] - 0.2, p * p), lerp(c0.z, ch[2], p))); f.raiz.scale.setScalar(lerp(0.95, 0.55, p)); f.giro = p * 2; }, "in").then(function () {
            sonarAlguno(["tubo", "tuboAire", "rayo"]);
            const cur = E.mundo.curvaTubo;
            return anim(1300, function (p) { const q = cur.getPoint(p); colocarCentro(f, q); f.giro = p * TAU * 3; f.sq.set(1 + 0.12 * Math.sin(p * 30), 1 - 0.1 * Math.sin(p * 30), 1); if (Math.random() < 0.7) E.fx.emitir(q, 1, { vel: 0.5, g: 0, vida: 0.5, s: 0.28, colores: [0xbff4ff, 0xffffff] }); }, "sine");
        }).then(function () {
            f.sq.set(1, 1, 1);
            const a = centroDe(f);
            E.rad.pulsoOnda(0x8dffb8); sonarAlguno(["barrido"]);
            return anim(420, function (p) { const b = pantallaPos().add(V3(0, 0, 0.7 * E.rad.raiz.scale.x)); const q = V3().lerpVectors(a, b, p); q.y += Math.sin(p * Math.PI) * 0.8; colocarCentro(f, q); f.raiz.scale.setScalar(lerp(0.55, 0.62, p)); f.giro = p * TAU; }, "out");
        }).then(function () { f.giro = 0; return llegada(f, !!demo); });
    }
    function posBoton(B) { B.raiz.updateMatrixWorld(true); return aVirtual(B.raiz.localToWorld(V3(0, 0.45, 0))); }
    return {
        montar: function () {
            const M = E.D.mando, v = V2(), G = crearGarra(); S.G = G; S.zc = (v.z0 + v.z1) / 2;
            G.raiz.scale.setScalar(ESC); G.raiz.position.set(xCol(2), v.riel + 0.05, S.zc); E.grupoM.add(G.raiz); S.col = 2; S.mov = false;
            S.hBaja = (v.riel + 0.05 - (v.piso + 0.45)) / ESC - 0.55 - 1.12;
            S.bI = crearBotonArc(0.62, 0x1c7ed6, "izq"); S.bD = crearBotonArc(0.62, 0x1c7ed6, "der"); S.bB = crearBotonArc(0.76, 0xd6336c, "baja", "BAJAR");
            S.bI.raiz.position.set(M.izq[0], M.y, M.izq[1]); S.bD.raiz.position.set(M.der[0], M.y, M.der[1]); S.bB.raiz.position.set(M.baja[0], M.y, M.baja[1]);
            S.bI.hit.userData.tag = { tipo: "btn", id: "izq" }; S.bD.hit.userData.tag = { tipo: "btn", id: "der" }; S.bB.hit.userData.tag = { tipo: "btn", id: "baja" };
            E.grupoM.add(S.bI.raiz, S.bD.raiz, S.bB.raiz);
        },
        desmontar: function () { E.grupoM.remove(S.G.raiz, S.bI.raiz, S.bD.raiz, S.bB.raiz); [S.G.raiz, S.bI.raiz, S.bD.raiz, S.bB.raiz].forEach(liberar); },
        colocar: function (fs) {
            const v = V2(), libres = [0, 1, 2, 3, 4, 5];
            for (let i = libres.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = libres[i]; libres[i] = libres[j]; libres[j] = t; }
            const cols = libres.slice(0, fs.length).sort(function (a, b) { return a - b; });
            fs.forEach(function (f, i) { f.col = cols[i]; colocarEn(f, xCol(cols[i]), v.piso + 0.04, S.zc); });
            // la garra empieza sobre una columna sin la correcta
            const r = E.reto, fc = r ? fs.filter(function (f) { return f.id === r.correcta; })[0] : null;
            if (fc && fc.col === S.col) S.col = (S.col + 1) % 6;
            S.G.raiz.position.x = xCol(S.col);
        },
        hits: function () { return E.fichas.map(function (f) { return f.hit; }).concat([S.bI.hit, S.bD.hit, S.bB.hit]); },
        tick: function (dt, t) {
            const act = E.entradaOn && !E.ocupado;
            S.bI.tick(dt, t, act); S.bD.tick(dt, t, act); S.bB.tick(dt, t, act);
            if (E.mundo && E.mundo.marca) { E.mundo.marca.position.x = S.G.raiz.position.x; E.mundo.marca.visible = !E.ocupado || S.G.bajada < 0.2; }
            // mantener pulsado ◀ o ▶ repite el paso
            const p = E.puntero;
            if (p && p.rep && !E.ocupado && !S.mov && performance.now() - p.rep > 460 + conf("garraPasoMs", 300) * 0.3) { p.rep = performance.now(); moverCol(p.dir); }
            E.fichas.forEach(function (f) { if (!f.enRadar) f.bob = lerp(f.bob, Math.abs(f.home.x - S.G.raiz.position.x) < 0.6 && !E.ocupado ? 0.18 : 0, Math.min(1, dt * 8)); });
        },
        bajar: function (p, vx, vy, tag) {
            if (tag && tag.tipo === "btn") {
                const B = tag.id === "izq" ? S.bI : tag.id === "der" ? S.bD : S.bB; B.pres = 1; sonarAlguno(["tap", "tic"]); p.boton = true;
                if (tag.id === "baja") return bajarGarra(p.demo);
                p.dir = tag.id === "izq" ? -1 : 1; p.rep = performance.now(); return moverCol(p.dir);
            }
            if (tag && tag.tipo === "ficha") p.f = tag.f;
        },
        mover: function () { },
        subir: function (p) { if (p.f && p.total < 26 && !p.f.enRadar && !p.boton) return explorar(p.f); },
        regreso: function (f) { return volverCasa(f, 700); },
        puntosGesto: function (f) {
            const trazos = [], d = f.col - S.col, B = d < 0 ? S.bI : S.bD;
            for (let i = 0; i < Math.abs(d); i++) trazos.push([function () { return posBoton(B); }]);
            trazos.push([function () { return posBoton(S.bB); }]);
            return { trazos: trazos, pausa: conf("garraPasoMs", 300) + 260, mantener: 120, ms: 400 };
        },
        vaciar: function () { },
        info: function () { return { col: S.col, cols: E.fichas.map(function (f) { return f.col; }) }; }
    };
})();

// ---- huellas: seguir con el dedo un camino de huellas lleva a Rastro hasta el objeto, que salta al radar ------------------------
MEC.huellas = (function () {
    const S = { caminos: [], vivos: [], sendero: false, perdido: 0 };
    function suelo(v) { return V3(v.x, 0.05, v.z); }
    function crearCamino(i, f) {
        const T = f.home.clone(), S0 = V3(E.D.inicio[0] + (i - 1.5) * 1.5, 0, E.D.inicio[2]), dir = T.clone().sub(S0), L = dir.length(); dir.normalize();
        const perp = V3(-dir.z, 0, dir.x), sg = (i % 2 ? 1 : -1) * (Math.random() < 0.2 ? -1 : 1), s1 = sg * rnd(0.9, 1.5), s2 = -sg * rnd(0.3, 0.8);
        const pts = [S0.clone().add(dir.clone().multiplyScalar(0.9)), S0.clone().add(dir.clone().multiplyScalar(L * 0.34)).add(perp.clone().multiplyScalar(s1)), S0.clone().add(dir.clone().multiplyScalar(L * 0.68)).add(perp.clone().multiplyScalar(s2)), T.clone().sub(dir.clone().multiplyScalar(1.5))];
        pts.forEach(function (p) { p.y = 0; });
        const curva = new THREE.CatmullRomCurve3(pts), hs = [];
        const NH = Math.max(7, Math.round(curva.getLength() / 1.2)), hs0 = [];
        for (let j = 0; j < NH; j++) {
            const u = (j + 0.5) / NH, p = curva.getPointAt(u), tg = curva.getTangentAt(u), lat = (j % 2 ? 1 : -1) * 0.32;
            const m = crearPisada(COL_HUELLA[i % COL_HUELLA.length]); m.rotation.order = "YXZ"; m.rotation.x = -Math.PI / 2; m.rotation.y = Math.atan2(-tg.x, -tg.z);
            m.position.set(p.x - tg.z * lat, 0.26, p.z + tg.x * lat); E.grupoM.add(m);
            hs.push({ m: m, p: m.position.clone(), vis: false, luz: 0 });
        }
        return { i: i, f: f, n: NH, curva: curva, hs: hs, T: T, ult: -1, vivo: true, vis: 0 };
    }
    function pxs(c) { return c.hs.map(function (h) { return aVirtual(h.p); }); }
    function distSeg(px, py, a, b) { const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, t = clamp(((px - a.x) * vx + (py - a.y) * vy) / l2, 0, 1); return dist2(px, py, a.x + vx * t, a.y + vy * t); }
    function distPoli(P, vx, vy) { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, distSeg(vx, vy, P[i], P[i + 1])); return d; }
    function empezar() { S.caminos.forEach(function (c) { c.ult = -1; c.vivo = true; c.vis = 0; c.hs.forEach(function (h) { h.vis = false; }); }); }
    function muestra(vx, vy) {
        if (E.ocupado) return;
        const desvio = conf("huellasDesvioPx", 70), cob = conf("huellasCobertura", 0.75);
        let ganador = null;
        S.caminos.forEach(function (c) {
            if (!c.vivo) return;
            const P = pxs(c), fin = aVirtual(c.T);
            if (distPoli(P.concat([fin]), vx, vy) > desvio) { c.vivo = false; if (c.vis >= 3) S.perdido = 1; return; }
            P.forEach(function (q, j) {
                if (!c.hs[j].vis && j <= c.ult + 3 && dist2(vx, vy, q.x, q.y) < 58) { c.hs[j].vis = true; c.hs[j].luz = 1; c.vis++; c.ult = Math.max(c.ult, j); sonarAlguno(["pasoHuella", "pisada"]); E.fx.emitir(c.hs[j].p.clone().add(V3(0, 0.2, 0)), 5, { vel: 1.4, g: 0, vida: 0.5, s: 0.3, colores: [COL_HUELLA[c.i], 0xffffff] }); }
            });
            if (c.ult >= c.n - 2 && c.vis >= Math.ceil(c.n * cob) && !ganador) ganador = c;
        });
        if (ganador) exito(ganador);
        else if (S.perdido && S.caminos.every(function (c) { return !c.vivo; })) { S.perdido = 0; sonarAlguno(["ups"]); E.rastro.acto("rasca", 700); S.caminos.forEach(function (c) { c.hs.forEach(function (h) { h.vis = false; }); }); }
    }
    /** Rastro recorre el camino, huele el objeto y este salta al radar. */
    function exito(c) {
        const f = c.f, Rt = E.rastro;
        E.ocupado = true; E.rastroLibre = true; Rt.camina = 1; Rt.mirarA = null;
        const p0 = Rt.raiz.position.clone(), a0 = c.curva.getPointAt(0), dur = Math.max(1200, c.curva.getLength() / 4.2 * 1000);
        sonarAlguno(["pasoHuella"]);
        c.hs.forEach(function (h) { h.vis = true; });
        const camina = function (q, tg) { Rt.raiz.position.set(q.x, 0, q.z); Rt.ry0 = Math.atan2(tg.x, tg.z); };
        return anim(420, function (p) { const q = V3().lerpVectors(p0, a0, p); camina(q, a0.clone().sub(p0).normalize()); }, "sine").then(function () {
            return anim(dur, function (p) {
                const q = c.curva.getPointAt(p), tg = c.curva.getTangentAt(p); camina(q, tg);
                const j = Math.floor(p * c.n); c.hs.forEach(function (h, k) { if (k <= j && h.luz < 0.6) { h.luz = 1; } });
                if (Math.random() < 0.5) E.fx.emitir(Rt.punta(), 1, { vel: 0.6, g: 0, vida: 0.5, s: 0.3, colores: [COL_HUELLA[c.i], 0xffffff] });
            }, "linear");
        }).then(function () {
            Rt.camina = 0; Rt.mirarA = posFicha(f); Rt.ry0 = Math.atan2(c.T.x - Rt.raiz.position.x, c.T.z - Rt.raiz.position.z); Rt.acto("olfatea", 900); sonarAlguno(["aparece"]);
            return sleep(900);
        }).then(function () { Rt.mirarA = null; return volarARadar(f, 900, 3.2, 0.6); }).then(function () { return llegada(f, E.demoOn); });
    }
    return {
        montar: function () { S.caminos = []; E.rastroLibre = false; S.perdido = 0; },
        desmontar: function () { E.rastroLibre = false; },
        colocar: function (fs) {
            fs.forEach(function (f) { const s = E.D.slots[f.k]; colocarEn(f, s[0], 0.02, s[2]); });
            rastroCentro();
            S.caminos.forEach(function (c) { c.hs.forEach(function (h) { E.grupoM.remove(h.m); liberar(h.m); }); }); S.caminos = [];
            S.caminos = fs.map(function (f, i) { return crearCamino(i, f); });
        },
        hits: function () { return E.fichas.map(function (f) { return f.hit; }); },
        tick: function (dt, t) {
            S.caminos.forEach(function (c) {
                const alerta = E.entradaOn && !E.ocupado;
                c.hs.forEach(function (h, j) {
                    h.luz = Math.max(0, h.luz - dt * 1.1);
                    const onda = alerta ? Math.max(0, Math.sin(t * 3.4 - j * 0.55)) * 0.3 : 0.08;
                    const v = h.vis ? 1 : 0.7 + onda + h.luz * 0.3;
                    h.m.material.opacity = clamp(v, 0, 1); const e = 1.1 * (1 + (h.vis ? 0.12 : 0) + h.luz * 0.25); h.m.scale.set(e, e, 1);
                });
            });
            E.fichas.forEach(function (f) { if (!f.enRadar) f.bob = lerp(f.bob, 0, Math.min(1, dt * 6)); });
            // Rastro vuelve a su sitio cuando no está en una jugada
            if (!E.ocupado && !E.rastroLibre) { E.rastro.camina = lerp(E.rastro.camina, 0, Math.min(1, dt * 6)); }
        },
        bajar: function (p, vx, vy, tag) {
            empezar(); p.f = tag && tag.tipo === "ficha" ? tag.f : null;
            if (E.viv.dedo) { E.fx.emitir(E.viv.dedo.clone().add(V3(0, 0.15, 0)), 4, { vel: 0.8, g: 0, vida: 0.6, s: 0.3, colores: [0xfff3b0, 0xffffff] }); }
            muestra(vx, vy);
        },
        mover: function (p, vx, vy) {
            if (E.viv.dedo) { E.fx.emitir(E.viv.dedo.clone().add(V3(0, 0.15, 0)), 2, { vel: 0.5, g: 0, vida: 0.7, s: 0.3, colores: [0xfff3b0, 0x9fe8ff, 0xffd0f0], dispersa: 0.15 }); if (E.mundo && E.mundo.on && Math.random() < 0.2) E.mundo.on("estela"); }
            muestra(vx, vy);
        },
        subir: function (p) {
            if (!E.ocupado) { S.caminos.forEach(function (c) { c.hs.forEach(function (h) { h.vis = false; }); c.vis = 0; c.ult = -1; c.vivo = true; }); }
            if (p.f && p.total < 26 && !p.f.enRadar) return explorar(p.f);
        },
        regreso: function (f) {
            const Rt = E.rastro, c = S.caminos.filter(function (q) { return q.f === f; })[0], inicio = V3(E.D.rastro.pos[0], 0, E.D.rastro.pos[2]), p0 = Rt.raiz.position.clone();
            const vuelta = volverCasa(f, 700);
            Rt.camina = 1; Rt.ry0 = Math.atan2(inicio.x - p0.x, inicio.z - p0.z);
            const rastro = anim(1100, function (p) { Rt.raiz.position.lerpVectors(p0, inicio, p); }, "sine").then(function () { rastroCentro(); });
            return Promise.all([vuelta, rastro]).then(function () { if (c) c.hs.forEach(function (h) { h.vis = false; }); empezar(); });
        },
        puntosGesto: function (f) {
            const c = S.caminos.filter(function (q) { return q.f === f; })[0], pts = [];
            if (!c) return { trazos: [[]], pausa: 500, mantener: 100, ms: 800 };
            c.hs.forEach(function (h) { pts.push(function () { return aVirtual(h.p); }); });
            pts.push(function () { return aVirtual(c.T); });
            return { trazos: [pts], pausa: 600, mantener: 120, ms: 2200 };
        },
        vaciar: function () { S.caminos.forEach(function (c) { c.hs.forEach(function (h) { E.grupoM.remove(h.m); liberar(h.m); }); }); S.caminos = []; rastroCentro(); },
        info: function () { return { caminos: S.caminos.length }; }
    };
})();

// ------------------------------------------------------------------ nivel, reto, señales
function limpiarNivel() {
    E.latidoTk++;
    if (E.M && E.M.desmontar) { try { E.M.vaciar && E.M.vaciar(); E.M.desmontar(); } catch (e) { console.warn(e); } }
    E.fichas.slice().forEach(quitarFicha);
    E.grupoM.clear();
    E.fx.limpiar(); E.esq.limpiar();
    E.reto = null; E.ocupado = false; E.puntero = null; E.viv.dedo = null; E.M = null; E.zoom = 0; E.fiestaOn = false; E.viv.fiesta = 0; E.cine = null; E.hug = 0; E.rastroLibre = false;
    E.viv.lamp.t = 0; E.luzRes.intensity = 0; E.mira = null; E.pistaN = 0; E.rad.limpiar(); E.rad.pant.setModo("normal");
}
function montarNivel(a) {
    limpiarNivel();
    activarMundo(a);
    E.a = a;
    colocarPiezas(a);
    E.M = MEC[E.mec]; E.M.montar();
    if (E.mundo.mirarA) E.mundo.mirarA(null);
    E.entradaCine = { t0: E.t, dur: 1.8 };
}

function escenario(a) {
    const mec = mecDe(a);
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
/** El radar «cambia de caso»: pulso de luz y chispas. */
function radarCambia() {
    E.rad.pulsoOnda(0x8dffb8); sonarAlguno(["chispa", "barrido"]);
    E.fx.emitir(pantallaPos(), 18, { vel: 2.6, g: 0.5, vida: 0.8, s: 0.36, colores: [0xfff3bf, 0xffffff, 0x9fe8ff, 0x8ce99a] });
}
function cargarReto(i) {
    E.entradaOn = false;
    const salida = E.fichas.length ? salidaFichas() : Promise.resolve();
    return salida.then(function () {
        E.i = i;
        if (!E.partida) E.partida = R().nuevaPartida(E.cfg, Math.random);
        const r = E.partida.sortear(E.a, i);
        if (r.respaldo) console.warn("[Radar] reto de respaldo", r.avisos);
        E.reto = r; E.estado = "presentando"; E.ocupado = false; E.viv.lamp.t = 0; E.fiestaOn = false; E.hug = 0;
        E.pistaN = 0; E.rad.limpiar(); E.rad.pant.setModo("normal"); if (i > 0) radarCambia();
        return colocarFichas(r.opciones, false);
    });
}
function senalar(que) {
    if (que === "opciones") {
        E.fichas.forEach(function (f, i) { setTimeout(function () { if (!f.vivo) return; sonar("chispa"); E.fx.emitir(posFicha(f), 8, { vel: 1.8, g: 0, vida: 0.7, s: 0.34, colores: [0xfff3b0, 0xffffff] }); tw(f, { bob: f.bob + 0.5 }, 200, "out").then(function () { return tw(f, { bob: f.bob - 0.5 }, 260, "sine"); }); }, i * 220); });
        return sleep(1200);
    }
    E.zoom = 0; sonar("chispa");
    E.rad.domos.forEach(function (d, k) { setTimeout(function () { d.pul = 1; E.fx.emitir(d.g.getWorldPosition(V3()).add(V3(0, 0.6, 0.3)), 6, { vel: 1.6, g: 0, vida: 0.6, s: 0.3, colores: [0xfff3b0, 0x9fd0ff] }); }, k * 260); });
    E.altavozT = 1.2; E.rad.altavoz.pulsa = 1; mirarA(pantallaPos(), 1500); E.rastro.acto("olfatea", 900);
    return sleep(1200).then(function () { E.zoom = 0; });
}
function ayudaVisual() { E.altavozT = 3; E.rad.altavoz.pulsa = 1.4; mirarA(E.rad.altavoz.hit.getWorldPosition(V3()), 2500); latir(sleep(1800)); }

/** Fin del nivel: las 3 luces en verde, el radar da una vuelta, surtidor de estrellas y Rastro baila. */
function celebrarActividad() {
    E.entradaOn = false; E.estado = "celebrando";
    sonarAlguno(["fanfarria"]);
    E.viv.fiesta = 1; E.fiestaOn = true; E.rastro.alegre = 1; E.rastro.acto("baila", 3200);
    if (E.mundo && E.mundo.on) E.mundo.on("acierto");
    for (let k = 0; k < 3; k++) { if (!E.rad.domos[k].rotulo) E.rad.setRotulo(k, ["Textura", "Origen", "Uso"][k]); E.rad.setLuz(k, "verde"); }
    E.rad.pant.setModo("ok");
    const P = pantallaPos();
    E.fx.emitir(P, 70, { vel: 6, g: 2, vida: 1.6, s: 0.55, colores: VERDES });
    return salidaFichas().then(function () {
        E.zoom = 0.3; E.shake = 0.1; sonarAlguno(["medalla"]);
        const r0 = E.rad.raiz.rotation.y;
        tw(E.rad.raiz.rotation, { y: r0 + TAU }, 1700, "sine");
        return anim(2400, function (p) {
            const b = pantallaPos().add(V3(0, 1.8, 0));
            for (let i = 0; i < 3; i++) E.fx.emitir(b, 1, { dir: V3(0, 1, 0), abre: 0.25, vel: 7, g: 5.5, vida: 1.3, s: 0.5, colores: VERDES, arrastre: 0.1 });
            if (Math.random() < 0.3) E.esq.emitir(b, 1, { vel: 6, arriba: true, s: 0.22, colores: VERDES.concat(CONFETI), vida: 2.4, g: 7 });
            void p;
        }, "linear");
    }).then(function () { E.rad.raiz.rotation.y = 0; E.fiestaOn = false; E.viv.fiesta = 0; E.zoom = 0; });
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
    E.reto = rd; E.pistaN = 0; E.rad.limpiar();
    const cancelado = function () { return E.demoCancel; };
    const limpiar = function () {
        E.fichas.slice().forEach(quitarFicha);
        E.demoOn = false; E.ocupado = false; E.puntero = null; E.reto = previo; E.zoom = 0; E.fiestaOn = false; E.hug = 0; E.rastroLibre = false;
        E.latidoTk++; if (E.mec === "huellas") rastroCentro();
        E.pistaN = 0; E.rad.limpiar(); E.rad.pant.setModo("normal"); E.viv.lamp.t = 0; E.mira = null;
        if (E.M && E.M.vaciar) E.M.vaciar();
        E.estado = "jugando";
    };
    const hecho = function () { return sleep(400).then(limpiar, limpiar); };
    return colocarFichas(rd.opciones, true).then(function () {
        const por = function (id) { return E.fichas.filter(function (f) { return f.id === id; })[0]; };
        const primera = por(d.primera), buena = por(d.correcta);
        const al = aVirtual(E.rad.altavoz.hit.getWorldPosition(V3()));
        mano(al.x, al.y, "aparece");
        return sleep(500)
            .then(function () { if (cancelado()) return; mano(al.x, al.y, "presiona"); sonar("agarrar"); return sleep(300); })
            .then(function () {
                if (cancelado()) return;
                sonar("altavoz"); E.altavozT = 1.4; E.rad.altavoz.pulsa = 1.2;
                [0, 1, 2].forEach(function (k) { setTimeout(function () { if (!cancelado() && E.demoOn) pista(k); }, 300 + k * 800); });
                return sleep(3100);
            })
            .then(function () {
                if (cancelado() || !primera) return;
                const p = aVirtual(posFicha(primera).add(V3(0, 0.3, 0)));
                mano(p.x, p.y, "presiona"); sonar("agarrar");
                return sleep(280).then(function () { return explorar(primera); });
            })
            .then(function () { if (cancelado() || !primera) return; return ejecutarGesto(E.M.puntosGesto(primera), true, mano, 77).then(function () { return sleep(250); }).then(function () { return esperarLibre(); }); })
            .then(function () { if (cancelado() || !buena) return; E.demoLlego = false; return ejecutarGesto(E.M.puntosGesto(buena), true, mano, 78).then(function () { return esperarCond(function () { return E.demoLlego; }, 22000); }).then(function () { return sleep(900); }); });
    }).then(hecho, hecho);
}

// ------------------------------------------------------------------ cinemática final
function cinematica() {
    E.entradaOn = false; E.estado = "final";
    sonarAlguno(["fanfarria"]);
    const pone = (E.a === 0 && E.mec === "lanzar") ? Promise.resolve() : escenario(0);
    return pone.then(function () {
        limpiarNivel();
        // el radar queda grande en el centro de la Central; Rastro baila a su lado
        const D = DISP[0];
        E.rad.raiz.position.set(0, D.radar.pos[1], -1.0); E.rad.raiz.scale.setScalar(1.05); pedestalRadar({ radar: { pos: [0, D.radar.pos[1], -1.0], esc: 1.05, piso: D.radar.piso } });
        E.rastro.raiz.visible = true; E.rastro.raiz.position.set(-6.8, D.radar.piso, 0.8); E.rastro.raiz.scale.setScalar(1.1); E.rastro.ry0 = 0.5;
        for (let k = 0; k < 3; k++) { E.rad.setRotulo(k, ["Textura", "Origen", "Uso"][k]); E.rad.setLuz(k, "verde"); }
        E.rad.pant.setModo("ok");
        const c = pantallaPos(), dur = 6.2; E.rad.raiz.updateMatrixWorld(true);
        E.viv.fiesta = 1; E.fiestaOn = true; E.rastro.alegre = 1; E.rastro.acto("baila", 5600); E.zoom = 0;
        E.cine = { t0: E.t, dur: dur, surtidor: false, c: c };
        const ins = []; for (let i = 0; i < 4; i++) { const g = crearInsignia(); g.scale.setScalar(0.9); E.scene.add(g); ins.push(g); }
        sleep(700).then(function () { sonarAlguno(["triunfal", "tadaading"]); if (E.cine) E.cine.surtidor = true; if (E.mundo && E.mundo.on) E.mundo.on("acierto"); E.rad.pulsoOnda(0x66ff99); });
        tw(E.rad.raiz.rotation, { y: TAU }, 4300, "sine", 500);
        const medallas = setInterval(function () { sonar("medalla"); }, 900);
        return anim(dur * 1000, function (p) {
            ins.forEach(function (g, i) { const a = p * TAU * 1.4 + i * TAU / 4; g.position.set(c.x + Math.cos(a) * 4.4, c.y + 0.6 + Math.sin(p * 9 + i) * 0.4, c.z + 1.4 + Math.sin(a) * 2.4); g.rotation.y = a; });
            if (Math.random() < 0.08) sonar("chispa");
        }, "linear").then(function () {
            clearInterval(medallas);
            ins.forEach(function (g) { E.scene.remove(g); liberar(g); });
            E.fiestaOn = false; if (E.cine) E.cine.surtidor = false; E.rad.raiz.rotation.y = 0;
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
        const c = function (o) { return cajaPx(o); };
        return {
            fichas: E.fichas.map(function (f) { return { id: f.id, k: f.k, caja: cajaPx(f.F.cara), tarjeta: f.tarj ? cajaPx(f.tarj.marco) : null }; }),
            radar: c(E.rad.cuerpo), pantalla: aVirtual(pantallaPos()), domos: E.rad.domos.map(function (d) { return c(d.g); }), altavoz: c(E.rad.altavoz.g), rastro: c(E.rastro.raiz)
        };
    },
    info: function () { return E.M && E.M.info ? E.M.info() : null; },
    libre: function () { return esperarLibre(24000); },
    elegirPos: function (i) {
        return probar.libre().then(function () {
            const f = E.fichas.filter(function (q) { return q.k === i && q.vivo; })[0];
            if (!f) return;
            return ejecutarGesto(E.M.puntosGesto(f), false, null, 91);
        }).then(function () { return sleep(300); }).then(function () { return probar.libre(); });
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

window.EscenaRadar = {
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
    pista: function (k) { if (E.listo) pista(k); },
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
    zonaGlobo: function () { return (E.D && E.D.globo) || { x: 8, base: 300 }; },
    probar: probar
};
void liberarFichas; void rasterizarSvg; void azar; void TW; void unico; void texBrillo; void texDegradado; void UP;
