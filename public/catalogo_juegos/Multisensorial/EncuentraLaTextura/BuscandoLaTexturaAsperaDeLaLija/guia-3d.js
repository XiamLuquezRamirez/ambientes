/**
 * Guia3D — Zoe (nina.glb) y Guia3DZeus (nino.glb) en "Encuentra la textura" (three.js).
 *
 * Los dos sostienen una lupa de texturas (malla propia, en el hueso muneca_R) y reaccionan con gestos según el
 * material que el niño toca: acariciar (lo suave), arrugar la cara (lo rasposo), golpecitos (lo duro) y rascarse la
 * cabeza (Zeus con la lija). Zoe puede sostener un coco (muneca_L) en el reto de la piedra del río.
 * Si no hay WebGL, queda el GIF.
 *   Guia3D / Guia3DZeus: hablar, gesto, caminar, mirar, coco, puntoMano, listo.
 */
import * as THREE from "three";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { agregarLucesModelo } from "../../../intro3d/js/luces-modelo.js";

const FOV = 28;
const reducido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Clip del modelo + movimiento propio de la lupa. */
const GESTOS = {
    saluda: { clips: ["Saludar"] },
    senala: { clips: ["Senalar"] },
    celebra: { clips: ["Celebrar", "Aplaudir", "Saltar"] },
    duda: { clips: ["Pensar"] },
    final: { clips: ["Bailar"] },
    abrazo: { clips: ["Timido"], lupa: "acariciar" },
    acariciar: { clips: ["Reir"], lupa: "acariciar" },
    arrugar: { clips: ["Asustado"], lupa: "temblar" },
    golpear: { clips: ["Decir_si"], lupa: "golpear" },
    rascar: { clips: ["Pensar"], lupa: "temblar" },
    risa: { clips: ["Reir"], lupa: "acariciar" },
    no: { clips: ["Decir_no"], lupa: "golpear" }
};

/** Lupa de texturas: aro de color, cristal con brillo y mango de madera. */
function crearLupa(colorAro) {
    const g = new THREE.Group();
    const aro = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.028, 14, 40),
        new THREE.MeshStandardMaterial({ color: colorAro, roughness: 0.35, metalness: 0.25 })
    );
    g.add(aro);
    const cristal = new THREE.Mesh(
        new THREE.CircleGeometry(0.15, 32),
        new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide })
    );
    g.add(cristal);
    const reflejo = new THREE.Mesh(
        new THREE.CircleGeometry(0.035, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    reflejo.position.set(-0.06, 0.06, 0.005);
    g.add(reflejo);
    const mango = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.032, 0.24, 12),
        new THREE.MeshStandardMaterial({ color: 0x9c6b3e, roughness: 0.6 })
    );
    mango.position.set(0, -0.28, 0);
    g.add(mango);
    const anillo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: colorAro, roughness: 0.4, metalness: 0.3 })
    );
    anillo.position.set(0, -0.16, 0);
    g.add(anillo);
    return g;
}

/** Coco: esfera café con fibras (rayas) y los tres "ojitos". */
function crearCoco() {
    const g = new THREE.Group();
    const lienzo = document.createElement("canvas");
    lienzo.width = 128;
    lienzo.height = 64;
    const c = lienzo.getContext("2d");
    c.fillStyle = "#7a4b28";
    c.fillRect(0, 0, 128, 64);
    for (let i = 0; i < 160; i++) {
        c.strokeStyle = i % 2 ? "#5e3a1e" : "#a5714a";
        c.lineWidth = 1.5;
        const x = Math.random() * 128, y = Math.random() * 64;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 4 + Math.random() * 6, y + (Math.random() - 0.5) * 3);
        c.stroke();
    }
    const tex = new THREE.CanvasTexture(lienzo);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bola = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 24, 18),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })
    );
    bola.scale.set(1, 1.08, 1);
    g.add(bola);
    const ojo = new THREE.MeshStandardMaterial({ color: 0x3a220d, roughness: 1 });
    [[-0.045, 0.1], [0.045, 0.1], [0, 0.03]].forEach(function (p) {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), ojo);
        o.position.set(p[0], p[1], 0.155);
        g.add(o);
    });
    return g;
}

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
    let turnoCelebra = 0;
    let listo = false;
    let ultimo = performance.now();
    let lupa = null;
    let lupaBase = null;
    let lupaAnim = { tipo: null, t: 0, dur: 0 };
    let coco = null;
    let cocoPedido = false;
    const tmp = new THREE.Vector3();

    function clip(nombre) {
        return acciones[nombre] || null;
    }

    function base() {
        if (caminando) {
            return (hablando && clip("Caminar_y_hablar")) || clip("Caminar") || clip("Quieto");
        }
        return hablando ? (clip("Hablar") || clip("Quieto")) : clip("Quieto");
    }

    function caminar(on) {
        caminando = !!on;
        if (!listo) return;
        enGesto = false;
        ["Caminar", "Caminar_y_hablar"].forEach(function (n) {
            if (acciones[n]) acciones[n].setLoop(THREE.LoopRepeat, Infinity);
        });
        actual = null;
        cruzar(base(), 0.25);
        Object.keys(acciones).forEach(function (k) {
            if (acciones[k] !== actual && acciones[k].isRunning()) acciones[k].fadeOut(0.25);
        });
    }

    function mirar(lado) {
        yawObjetivo = lado === "derecha" ? 1.45 : (lado === "izquierda" ? -1.45 : opciones.yaw);
    }

    function cruzar(siguiente, dur) {
        if (!siguiente || siguiente === actual) return;
        siguiente.reset();
        siguiente.setEffectiveWeight(1);
        siguiente.play();
        if (actual) actual.crossFadeTo(siguiente, dur != null ? dur : 0.3, false);
        actual = siguiente;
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

    /*
     * La lupa y el coco viven en la escena (no dentro del hueso): cada cuadro se colocan siguiendo la mano.
     * Así no dependen de cómo estén orientados los ejes de cada esqueleto.
     */
    const pA = new THREE.Vector3(), pB = new THREE.Vector3(), dir = new THREE.Vector3();
    const ejeX = new THREE.Vector3(), ejeZ = new THREE.Vector3(), base3 = new THREE.Matrix4();
    const qExtra = new THREE.Quaternion(), eExtra = new THREE.Euler();
    let huesos = null;

    function ponerLupa() {
        lupa = crearLupa(opciones.colorLupa || 0xf783ac);
        lupa.scale.setScalar(opciones.lupaTam || 0.74);
        scene.add(lupa);
        huesos = {
            antR: mesh.getObjectByName("antebrazo_R") || mesh.getObjectByName("codo_R"),
            munR: mesh.getObjectByName("muneca_R"),
            antL: mesh.getObjectByName("antebrazo_L") || mesh.getObjectByName("codo_L"),
            munL: mesh.getObjectByName("muneca_L")
        };
        if (!huesos.antR || !huesos.munR) { scene.remove(lupa); lupa = null; }
    }

    function ponerCoco() {
        if (coco || !mesh) return;
        coco = crearCoco();
        coco.scale.setScalar(opciones.cocoTam || 0.75);
        scene.add(coco);
    }

    /** Puño de una mano: un poco más allá de la muñeca, siguiendo el antebrazo. Deja la dirección en `dir`. */
    function puno(ant, mun, out, largo) {
        ant.getWorldPosition(pA);
        mun.getWorldPosition(pB);
        dir.subVectors(pB, pA);
        const l = dir.length() || 1;
        dir.multiplyScalar(1 / l);
        out.copy(pB).addScaledVector(dir, largo * l);
        return out;
    }

    /** Coloca la lupa: el mango en el puño, el aro más allá y el cristal mirando a la cámara. */
    function moverLupa(dt) {
        if (!lupa || !huesos) return;
        mesh.updateMatrixWorld(true);
        const k = lupa.scale.x;
        const fist = puno(huesos.antR, huesos.munR, tmp, 0.35);
        // eje Y de la lupa = hacia donde apunta la mano; Z = hacia la cámara (sin componente en Y)
        ejeZ.subVectors(camera.position, fist);
        ejeZ.addScaledVector(dir, -ejeZ.dot(dir)).normalize();
        ejeX.crossVectors(dir, ejeZ).normalize();
        base3.makeBasis(ejeX, dir, ejeZ);
        lupa.quaternion.setFromRotationMatrix(base3);
        // movimiento propio según el gesto (se suma al del cuerpo)
        const a = lupaAnim;
        let rx = 0, rz = 0, ry = 0;
        if (a.tipo) {
            a.t += dt;
            const u = Math.min(1, a.t / a.dur);
            const env = Math.sin(u * Math.PI);
            if (a.tipo === "acariciar") rz = Math.sin(a.t * 7) * 0.5 * env;
            else if (a.tipo === "temblar") { rz = Math.sin(a.t * 38) * 0.2 * env; rx = Math.sin(a.t * 31) * 0.14 * env; }
            else if (a.tipo === "golpear") rx = Math.abs(Math.sin(a.t * 9)) * 0.8 * env;
            if (u >= 1) a.tipo = null;
        }
        ry = Math.sin(performance.now() / 900) * 0.12;
        eExtra.set(rx, ry, rz);
        qExtra.setFromEuler(eExtra);
        lupa.quaternion.multiply(qExtra);
        // el centro del mango (y = -0.28 en la lupa) queda en el puño
        pA.set(0, 0.28 * k, 0).applyQuaternion(lupa.quaternion);
        lupa.position.copy(fist).add(pA);
    }

    function moverCoco() {
        if (!coco || !coco.visible || !huesos || !huesos.antL || !huesos.munL) return;
        const fist = puno(huesos.antL, huesos.munL, pB, 0.45);
        coco.position.copy(fist);
        coco.position.z += 0.08;
        coco.rotation.y = 0.4;
    }

    function animar() {
        requestAnimationFrame(animar);
        const ahora = performance.now();
        const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
        ultimo = ahora;
        if (mixer) mixer.update(reducido ? dt * 0.6 : dt);
        if (mesh) {
            moverLupa(dt);
            moverCoco();
        }
        if (mesh) mesh.rotation.y += (yawObjetivo - mesh.rotation.y) * Math.min(1, dt * 6);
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
            cruzar(base(), 0);
            ponerLupa();
            if (cocoPedido) ponerCoco();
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
        const def = GESTOS[nombre];
        if (!def) return;
        if (def.lupa) lupaAnim = { tipo: def.lupa, t: 0, dur: def.lupa === "temblar" ? 1.0 : 1.4 };
        let nombreClip = def.clips[0];
        if (def.clips.length > 1) nombreClip = def.clips[turnoCelebra++ % def.clips.length];
        const a = clip(nombreClip);
        if (!a) return;
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        enGesto = true;
        actual = null;
        cruzar(a, 0.25);
        Object.keys(acciones).forEach(function (k) {
            if (acciones[k] !== a && acciones[k].isRunning()) acciones[k].fadeOut(0.25);
        });
    }

    /** Muestra u oculta el coco en la mano izquierda (se puede pedir antes de que cargue el modelo). */
    function ponerQuitarCoco(on) {
        cocoPedido = !!on;
        if (on) { if (listo) ponerCoco(); if (coco) coco.visible = true; }
        else if (coco) coco.visible = false;
    }

    /** Dónde está una mano en la pantalla (px de la ventana): "L" o "R". */
    function puntoMano(lado) {
        if (!listo || !renderer) return null;
        const hueso = mesh.getObjectByName(lado === "R" ? "muneca_R" : "muneca_L");
        if (!hueso) return null;
        mesh.updateMatrixWorld(true);
        hueso.getWorldPosition(tmp);
        tmp.project(camera);
        const r = renderer.domElement.getBoundingClientRect();
        return { x: r.left + (tmp.x + 1) / 2 * r.width, y: r.top + (1 - tmp.y) / 2 * r.height };
    }

    return {
        montar: montar,
        caminar: caminar,
        mirar: mirar,
        lienzo: function () { return renderer ? renderer.domElement : null; },
        hablar: hablar,
        gesto: gesto,
        coco: ponerQuitarCoco,
        puntoMano: puntoMano,
        listo: function () { return listo; }
    };
}

const zoe = crearGuia({
    url: new URL("../../../intro3d/models/nina.glb", import.meta.url).href,
    selector: "#guia .guia-pj",
    yaw: 0.42,
    etiqueta: "Zoe",
    colorLupa: 0xf06595
});
const zeus = crearGuia({
    url: new URL("../../../intro3d/models/nino.glb", import.meta.url).href,
    selector: "#guia-zeus .guia-pj",
    yaw: -0.42,
    etiqueta: "Zeus",
    colorLupa: 0xfab005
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
