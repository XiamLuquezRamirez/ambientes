/**
 * Zoe (nina.glb) y Zeus (nino.glb) en 3D para «¿Quién se Escondió? El Parque de los Objetos Mágicos».
 *
 * Cada personaje tiene su caja (#pj-zoe / #pj-zeus); script.js la coloca sobre el parque y la desplaza al caminar.
 * Aquí solo se dibuja: clips Quieto / Hablar / Caminar del GLB, gestos de una vez y giro suave hacia donde mira.
 *   window.PjParque = { zoe, zeus }  →  caminar(on), mirar(lado), hablar(on), gesto(nombre), listo()
 * Si no hay WebGL o el modelo no carga, la caja queda vacía (el globo sigue diciendo quién habla).
 */
import * as THREE from "three";
import { crearCargadorGltf } from "../../../intro3d/js/cargador-gltf.js";
import { agregarLucesModelo } from "../../../intro3d/js/luces-modelo.js";

const reducido = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
/* Saludo, atención, sorpresa, alegría, celebración, duda y espera (lo que pide el enunciado), con los clips del GLB. */
const GESTOS = {
    saluda: ["Saludar"],
    senala: ["Senalar"],
    sorpresa: ["Asustado"],
    alegria: ["Reir", "Decir_si"],
    celebra: ["Celebrar", "Saltar", "Aplaudir"],
    duda: ["Pensar"],
    espera: ["Mirar_alrededor", "Estirarse"],
    final: ["Bailar"]
};
/* Cámara: el cuerpo entero llena la caja con los pies abajo (la caja mide 0,62 de ancho por 1 de alto). */
const FOV = 28;
const CAM_Y = 0.76;
const CAM_Z = 3.2;

function crearPj(op) {
    let host = null, renderer = null, scene = null, camera = null, mesh = null, mixer = null;
    const acciones = {};
    const turnos = {};
    let actual = null, listo = false, hablando = false, caminando = false, enGesto = false, ritmo = 1;
    let yawObjetivo = op.yaw, ultimo = performance.now();

    function clip(n) { return acciones[n] || null; }
    function base() {
        if (caminando) return clip("Caminar") || clip("Quieto");
        if (hablando) return clip("Hablar") || clip("Quieto");
        return clip("Quieto");
    }
    /** Pasa a la acción `a` apagando todas las demás (nunca quedan dos clips sumados: eso hacía «deslizarse» al caminar). */
    function cruzar(a, d) {
        if (!a) return;
        const dur = d == null ? 0.25 : d;
        const escala = a === acciones.Caminar ? ritmo : 1;
        if (a === actual) { a.setEffectiveTimeScale(escala); return; }
        a.enabled = true;
        a.reset();
        a.setEffectiveTimeScale(escala);
        a.setEffectiveWeight(1);
        a.fadeIn(dur).play();
        Object.keys(acciones).forEach(function (n) {
            const b = acciones[n];
            if (b !== a && b.isRunning() && b.getEffectiveWeight() > 0) b.fadeOut(dur);
        });
        actual = a;
    }
    function encuadrar() {
        if (!renderer || !host) return;
        const w = Math.max(40, host.clientWidth || 100), h = Math.max(60, host.clientHeight || 160);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    function animar() {
        requestAnimationFrame(animar);
        const ahora = performance.now();
        const dt = Math.min(0.05, (ahora - ultimo) / 1000 || 0.016);
        ultimo = ahora;
        // las mezclas avanzan aunque esté fuera del parque (si no, al volver entra con dos clips sumados y «se desliza»)
        if (mixer) mixer.update(reducido ? dt * 0.6 : dt);
        if (mesh) mesh.rotation.y += (yawObjetivo - mesh.rotation.y) * Math.min(1, dt * 7);
        // la caja es position: fixed (offsetParent siempre es null): solo se deja de dibujar fuera del parque
        if (!host || host.style.visibility === "hidden") return;
        renderer.render(scene, camera);
    }
    function webgl() {
        try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
    }

    async function montar() {
        host = document.querySelector(op.selector);
        if (!host || renderer || !webgl()) return;
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(FOV, 0.62, 0.1, 30);
        camera.position.set(0, CAM_Y, CAM_Z);
        camera.lookAt(0, CAM_Y, 0);
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.className = "pj-canvas";
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);
        agregarLucesModelo(scene);
        encuadrar();
        try {
            const gltf = await new Promise(function (resolve, reject) { crearCargadorGltf().load(op.url, resolve, undefined, reject); });
            mesh = gltf.scene;
            mesh.scale.setScalar(op.escala);
            mesh.rotation.y = yawObjetivo;
            scene.add(mesh);
            mixer = new THREE.AnimationMixer(mesh);
            (gltf.animations || []).forEach(function (c) { acciones[c.name] = mixer.clipAction(c); });
            ["Quieto", "Hablar", "Caminar"].forEach(function (n) { if (acciones[n]) acciones[n].setLoop(THREE.LoopRepeat, Infinity); });
            mixer.addEventListener("finished", function (ev) {
                if (ev.action !== actual) return;
                enGesto = false;
                cruzar(base(), 0.35);
            });
            cruzar(base(), 0);
            listo = true;
            host.classList.add("pj-listo");
            animar();
            if (typeof ResizeObserver === "function") new ResizeObserver(encuadrar).observe(host);
            else window.addEventListener("resize", encuadrar);
        } catch (e) {
            console.warn("[PjParque] no se pudo cargar " + op.etiqueta, e);
            renderer.domElement.remove();
            renderer.dispose();
            renderer = null;
        }
    }

    return {
        montar: montar,
        listo: function () { return listo; },
        /** Para pruebas: clips con peso, p. ej. { Caminar: 1 }. */
        pesos: function () {
            const r = {};
            Object.keys(acciones).forEach(function (n) { const w = acciones[n].getEffectiveWeight(); if (acciones[n].isRunning() && w > 0.01) r[n] = Math.round(w * 100) / 100; });
            return r;
        },
        /** Camina en el sitio (script.js mueve la caja). */
        caminar: function (on, velocidad) {
            caminando = !!on;
            // los pasos siguen al desplazamiento: ~270 unidades/s del mundo es el paso natural del clip
            ritmo = velocidad ? Math.max(0.8, Math.min(1.8, velocidad / 270)) : 1;
            if (caminando) enGesto = false;
            if (listo) cruzar(base(), 0.2);
        },
        /** 1 = mira/camina a la derecha, -1 = a la izquierda, 0 = de frente (un poco hacia el centro); otro número = ángulo. */
        mirar: function (lado) {
            if (lado === 1) yawObjetivo = Math.PI / 2;
            else if (lado === -1) yawObjetivo = -Math.PI / 2;
            else if (!lado) yawObjetivo = op.yaw;
            else yawObjetivo = Number(lado);
        },
        hablar: function (on) {
            hablando = !!on;
            if (listo && !enGesto && !caminando) cruzar(base(), 0.25);
        },
        gesto: function (nombre) {
            if (!listo || caminando) return;
            const lista = GESTOS[nombre];
            if (!lista) return;
            turnos[nombre] = (turnos[nombre] || 0) + 1;
            const a = clip(lista[(turnos[nombre] - 1) % lista.length]);
            if (!a) return;
            a.setLoop(THREE.LoopOnce, 1);
            a.clampWhenFinished = true;
            enGesto = true;
            if (a === actual) { a.reset().play(); return; }
            cruzar(a, 0.25);
        }
    };
}

const BASE = "../../../intro3d/models/";
const zoe = crearPj({ url: new URL(BASE + "nina.glb", import.meta.url).href, selector: "#pj-zoe", yaw: 0.35, escala: 1.18, etiqueta: "Zoe" });
const zeus = crearPj({ url: new URL(BASE + "nino.glb", import.meta.url).href, selector: "#pj-zeus", yaw: -0.35, escala: 1.12, etiqueta: "Zeus" });
window.PjParque = { zoe: zoe, zeus: zeus };

function arrancar() { zoe.montar(); zeus.montar(); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar);
else arrancar();
