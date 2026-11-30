/**
 * Guia3D — Zoe (nina.glb) y Guia3DZeus (nino.glb) en «El taller de restauración y texturas» (three.js).
 *
 * Los modelos no traen un clip para sentarse: la pose de sentado (caderas y rodillas dobladas, el cuerpo baja) y la
 * de inclinarse para tocar el cojín se aplican por código encima del clip que suene, con un peso 0..1 que se anima.
 * Dónde está cada personaje en la pantalla lo decide script.js (mueve la caja .guia-pj); aquí solo se dibuja.
 * Si no hay WebGL, queda el GIF.
 *   Guia3D / Guia3DZeus: hablar, gesto, caminar, mirar, sentar, inclinar, listo.
 */
import * as THREE from "three";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { agregarLucesModelo } from "../../../intro3d/js/luces-modelo.js";

const FOV = 28;
const reducido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Gesto → clips del modelo (se turnan si hay varios). */
const GESTOS = {
    saluda: ["Saludar"],
    senala: ["Senalar"],
    celebra: ["Celebrar", "Aplaudir", "Saltar"],
    aplaude: ["Aplaudir"],
    duda: ["Pensar"],
    piensa: ["Pensar"],
    mira: ["Mirar_alrededor"],
    final: ["Bailar"],
    susto: ["Asustado"],
    timido: ["Timido"],
    risa: ["Reir"],
    si: ["Decir_si"],
    no: ["Decir_no"],
    estirarse: ["Estirarse"],
    triste: ["Triste"]
};

/*
 * Pose de sentado. Medida en el esqueleto de los dos modelos: el muslo gira hacia delante sobre el eje X local de
 * cadera_* (negativo) y la rodilla se dobla hacia atrás sobre el X local de rodilla_* (positivo). El cuerpo no baja
 * aquí (bajar = 0): script.js sube o baja la caja del personaje para que la cadera quede sobre el cojín.
 */
const POSE = { cadera: -1.42, rodilla: 1.5, columna: 0.1, bajar: 0, inclinar: 0.42 };

function crearGuia(opciones) {
    const URL_MODELO = opciones.url;
    const ESCALA = opciones.escala || 1.12;
    const selector = opciones.selector;
    const etiqueta = opciones.etiqueta;
    let yawObjetivo = opciones.yaw;

    let host = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let mixer = null;
    let mesh = null;
    let acciones = {};
    let actual = null;
    let hablando = false;
    let enGesto = false;
    let caminando = false;
    const turnos = {};
    let listo = false;
    let ultimo = performance.now();
    let huesos = null;
    const guardadas = new Map();
    // pesos de las poses por código: valor actual, objetivo y velocidad (por segundo)
    const pose = {
        sentado: { v: 0, obj: 0, vel: 1 },
        inclinar: { v: 0, obj: 0, vel: 2 }
    };
    const pendientes = { sentado: null, inclinar: null };
    const qTmp = new THREE.Quaternion();
    const ejeX = new THREE.Vector3(1, 0, 0);

    function clip(nombre) {
        return acciones[nombre] || null;
    }

    function base() {
        if (caminando) {
            return (hablando && clip("Caminar_y_hablar")) || clip("Caminar") || clip("Quieto");
        }
        return hablando ? (clip("Hablar") || clip("Quieto")) : clip("Quieto");
    }

    function cruzar(siguiente, dur) {
        if (!siguiente || siguiente === actual) return;
        siguiente.reset();
        siguiente.setEffectiveWeight(1);
        siguiente.play();
        if (actual) actual.crossFadeTo(siguiente, dur != null ? dur : 0.3, false);
        actual = siguiente;
    }

    function apagarOtros(a) {
        Object.keys(acciones).forEach(function (k) {
            if (acciones[k] !== a && acciones[k].isRunning()) acciones[k].fadeOut(0.25);
        });
    }

    function caminar(on) {
        caminando = !!on;
        if (!listo) return;
        enGesto = false;
        ["Caminar", "Caminar_y_hablar"].forEach(function (n) {
            if (acciones[n]) acciones[n].setLoop(THREE.LoopRepeat, Infinity);
        });
        actual = null;
        const b = base();
        cruzar(b, 0.25);
        apagarOtros(b);
    }

    /** "derecha", "izquierda", "frente" o un ángulo en radianes. */
    function mirar(lado) {
        if (typeof lado === "number") { yawObjetivo = lado; return; }
        yawObjetivo = lado === "derecha" ? 1.45 : (lado === "izquierda" ? -1.45 : (lado === "atras" ? Math.PI : opciones.yaw));
    }

    function encuadrar() {
        if (!renderer || !camera || !host) return;
        const lienzo = renderer.domElement;
        const w = Math.max(48, lienzo.clientWidth || host.clientWidth);
        const h = Math.max(48, lienzo.clientHeight || host.clientHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
        const dist = Math.max(1.0 / t, 0.62 / (t * camera.aspect));
        camera.position.set(0, 0.92, dist);
        camera.lookAt(0, 0.9, 0);
        camera.updateProjectionMatrix();
    }

    /** Antes del mixer: deja los huesos como los dejó el clip (si el clip no los mueve, no se acumula la pose). */
    function restaurarHuesos() {
        guardadas.forEach(function (q, hueso) { hueso.quaternion.copy(q); });
    }

    function girar(hueso, ang) {
        if (!hueso || !ang) return;
        if (!guardadas.has(hueso)) guardadas.set(hueso, new THREE.Quaternion());
        guardadas.get(hueso).copy(hueso.quaternion);
        qTmp.setFromAxisAngle(ejeX, ang);
        hueso.quaternion.multiply(qTmp);
    }

    function aplicarPose() {
        if (!huesos) return;
        guardadas.forEach(function (q, hueso) { q.copy(hueso.quaternion); });
        const s = pose.sentado.v;
        const k = pose.inclinar.v;
        // suavizado (ease in-out) para que no se vea mecánico
        const se = s * s * (3 - 2 * s);
        girar(huesos.caderaL, POSE.cadera * se);
        girar(huesos.caderaR, POSE.cadera * se);
        girar(huesos.rodillaL, POSE.rodilla * se);
        girar(huesos.rodillaR, POSE.rodilla * se);
        girar(huesos.columna, POSE.columna * se + POSE.inclinar * k);
        mesh.position.y = -POSE.bajar * se + Number(opciones.extraY || 0);
    }

    function avanzarPoses(dt) {
        ["sentado", "inclinar"].forEach(function (n) {
            const p = pose[n];
            if (p.v === p.obj) return;
            const paso = p.vel * dt;
            p.v = Math.abs(p.obj - p.v) <= paso ? p.obj : p.v + Math.sign(p.obj - p.v) * paso;
            if (p.v === p.obj && pendientes[n]) {
                const r = pendientes[n];
                pendientes[n] = null;
                r();
            }
        });
    }

    function animar() {
        requestAnimationFrame(animar);
        const ahora = performance.now();
        const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
        ultimo = ahora;
        restaurarHuesos();
        if (mixer) mixer.update(reducido ? dt * 0.6 : dt);
        avanzarPoses(dt);
        if (mesh) {
            aplicarPose();
            mesh.rotation.y += (yawObjetivo - mesh.rotation.y) * Math.min(1, dt * 6);
        }
        if (renderer) renderer.render(scene, camera);
    }

    function webglDisponible() {
        try {
            const c = document.createElement("canvas");
            return !!(c.getContext("webgl2") || c.getContext("webgl"));
        } catch (e) {
            return false;
        }
    }

    async function montar() {
        host = document.querySelector(selector);
        if (!host || renderer || !webglDisponible()) return;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 30);
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = "guia-3d-canvas";
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);
        agregarLucesModelo(scene);
        encuadrar();

        try {
            const gltf = await new Promise(function (resolve, reject) {
                crearCargadorGltf().load(URL_MODELO, resolve, undefined, reject);
            });
            mesh = gltf.scene;
            mesh.scale.setScalar(ESCALA);
            mesh.rotation.y = opciones.yaw;
            scene.add(mesh);
            mixer = new THREE.AnimationMixer(mesh);
            (gltf.animations || []).forEach(function (c) {
                acciones[c.name] = mixer.clipAction(c);
            });
            ["Quieto", "Hablar"].forEach(function (n) {
                if (acciones[n]) acciones[n].setLoop(THREE.LoopRepeat, Infinity);
            });
            mixer.addEventListener("finished", function (ev) {
                if (ev.action !== actual) return;
                enGesto = false;
                cruzar(base(), 0.35);
            });
            huesos = {
                caderaL: mesh.getObjectByName("cadera_L"),
                caderaR: mesh.getObjectByName("cadera_R"),
                rodillaL: mesh.getObjectByName("rodilla_L"),
                rodillaR: mesh.getObjectByName("rodilla_R"),
                columna: mesh.getObjectByName("columna")
            };
            cruzar(base(), 0);
            encuadrar();
            animar();
            listo = true;
            host.classList.add("guia-3d-lista");
            if (typeof ResizeObserver === "function") new ResizeObserver(encuadrar).observe(host);
            else window.addEventListener("resize", encuadrar);
        } catch (e) {
            console.warn("[Guia3D] no se pudo cargar " + etiqueta + "; queda el GIF", e);
            renderer.domElement.remove();
            renderer.dispose();
            renderer = null;
        }
    }

    function hablar(on) {
        hablando = !!on;
        if (!listo || enGesto) return;
        cruzar(base(), 0.25);
    }

    function gesto(nombre) {
        if (!listo || caminando) return;
        const lista = GESTOS[nombre];
        if (!lista) return;
        turnos[nombre] = (turnos[nombre] || 0) + 1;
        const a = clip(lista[(turnos[nombre] - 1) % lista.length]);
        if (!a) return;
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        enGesto = true;
        actual = null;
        cruzar(a, 0.25);
        apagarOtros(a);
    }

    /** Lleva una pose por código a `valor` (0..1) en `ms`. Resuelve al llegar (con respaldo por tiempo). */
    function animarPose(nombre, valor, ms) {
        const p = pose[nombre];
        const obj = Math.max(0, Math.min(1, Number(valor) || 0));
        const dur = Math.max(1, ms == null ? 600 : ms) / 1000;
        p.obj = obj;
        p.vel = Math.max(0.01, Math.abs(obj - p.v) / dur);
        if (!listo) { p.v = obj; return Promise.resolve(); }
        if (pendientes[nombre]) pendientes[nombre]();
        return new Promise(function (resolve) {
            pendientes[nombre] = resolve;
            setTimeout(function () {
                if (pendientes[nombre] === resolve) { pendientes[nombre] = null; p.v = p.obj; resolve(); }
            }, dur * 1000 + 400);
        });
    }

    return {
        montar: montar,
        caminar: caminar,
        mirar: mirar,
        hablar: hablar,
        gesto: gesto,
        sentar: function (v, ms) { return animarPose("sentado", v, ms); },
        inclinar: function (v, ms) { return animarPose("inclinar", v, ms); },
        sentado: function () { return pose.sentado.v; },
        lienzo: function () { return renderer ? renderer.domElement : null; },
        listo: function () { return listo; },
        /** Pruebas: ajustar la pose a mano. */
        _pose: function (o) { Object.assign(POSE, o || {}); return POSE; }
    };
}

const zoe = crearGuia({
    url: new URL("../../../intro3d/models/nina.glb", import.meta.url).href,
    selector: "#guia .guia-pj",
    yaw: 0.42,
    etiqueta: "Zoe"
});
const zeus = crearGuia({
    url: new URL("../../../intro3d/models/nino.glb", import.meta.url).href,
    selector: "#guia-zeus .guia-pj",
    yaw: -0.42,
    etiqueta: "Zeus"
});

window.Guia3D = zoe;
window.Guia3DZeus = zeus;

function arrancar() {
    zoe.montar();
    zeus.montar();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancar);
} else {
    arrancar();
}
