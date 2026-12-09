/**
 * modelos3d.js — piezas 3D por código de «El Cofre de Cristal» (three.js r180): el cofre de cristal, las gemas de pista,
 * Destello (la mascota), el altavoz, la insignia, las fichas troqueladas de las opciones y los sistemas de partículas.
 * Nada se carga de fuera: todo son geometrías, canvas y los SVG que da el config / InventarioTexturas.
 * Lo usa escena3d.js; los mundos (mundos3d.js) comparten las utilidades de aquí.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TAU = Math.PI * 2;
export const COL = {
    madera: 0x1c2c78, maderaClara: 0x2a40a0, oro: 0xffc83d, cian: 0x45e0ff, magenta: 0xff5fd2, violeta: 0x9b7bff, verde: 0x40c057,
    ambar: 0xfcc419, naranja: 0xff922b, blanco: 0xffffff
};

// ------------------------------------------------------------------ utilidades

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/** Marca un recurso como compartido: `liberar` no lo destruye. */
export function compartido(o) { o.userData = o.userData || {}; o.userData.compartido = true; return o; }

const _cache = new Map();
export function unico(clave, fabrica) { if (!_cache.has(clave)) _cache.set(clave, compartido(fabrica())); return _cache.get(clave); }

export function lienzo(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
export function texDe(canvas, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/** Fusiona piezas (geometría + color + transformación) en una sola geometría con colores de vértice (1 llamada de dibujo). */
export function fusionar(partes) {
    const lista = partes.map(function (p) {
        let g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
        g.deleteAttribute("uv");
        const m = new THREE.Matrix4().compose(
            new THREE.Vector3().fromArray(p.p || [0, 0, 0]),
            new THREE.Quaternion().setFromEuler(new THREE.Euler().fromArray(p.r || [0, 0, 0])),
            new THREE.Vector3().fromArray(p.s || [1, 1, 1])
        );
        g.applyMatrix4(m);
        const n = g.attributes.position.count, col = new THREE.Color(p.c == null ? 0xffffff : p.c), a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
        g.setAttribute("color", new THREE.BufferAttribute(a, 3));
        return g;
    });
    const r = mergeGeometries(lista, false);
    lista.forEach(function (g) { g.dispose(); });
    return r;
}

/** Sprite de brillo suave (textura radial). */
export function texBrillo() {
    return unico("texBrillo", function () {
        const c = lienzo(128, 128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.6)"); g.addColorStop(0.6, "rgba(255,255,255,0.16)"); g.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return texDe(c, false);
    });
}
/** Degradado vertical para cielos y rayos de luz (alfa o color). */
export function texDegradado(paradas, ancho, alto) {
    const c = lienzo(ancho || 4, alto || 256), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, c.height);
    paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); });
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    return texDe(c, true);
}

// ------------------------------------------------------------------ entorno de reflejos (sin imágenes externas)

/** Un «estudio» pintado en equirectangular: da reflejos a cristales y metales. */
export function crearEntorno(renderer, tono) {
    const c = lienzo(256, 128), x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, tono[0]); g.addColorStop(0.5, tono[1]); g.addColorStop(1, tono[2]);
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    x.fillStyle = "rgba(255,255,255,0.9)";
    [[40, 30, 36, 14], [120, 24, 50, 12], [200, 34, 30, 16], [80, 70, 26, 8], [170, 66, 40, 8]].forEach(function (b) { x.fillRect(b[0] - b[2] / 2, b[1] - b[3] / 2, b[2], b[3]); });
    x.fillStyle = "rgba(120,220,255,0.55)"; x.fillRect(10, 52, 60, 6); x.fillStyle = "rgba(255,150,230,0.5)"; x.fillRect(150, 50, 80, 6);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromEquirectangular(t);
    t.dispose(); pm.dispose();
    return rt.texture;
}

// ------------------------------------------------------------------ materiales compartidos

export function matOro() { return unico("oro", function () { return new THREE.MeshStandardMaterial({ color: COL.oro, metalness: 0.85, roughness: 0.28, envMapIntensity: 1.3 }); }); }
export function matMadera() {
    return unico("madera", function () {
        const c = lienzo(256, 256), x = c.getContext("2d");
        x.fillStyle = "#24379a"; x.fillRect(0, 0, 256, 256);
        const r = azar(5);
        for (let p = 0; p < 4; p++) {
            const X = p * 64;
            x.fillStyle = p % 2 ? "#2a40a8" : "#2234a0"; x.fillRect(X, 0, 64, 256);
            x.strokeStyle = "rgba(10,16,70,0.55)"; x.lineWidth = 3; x.beginPath(); x.moveTo(X + 1, 0); x.lineTo(X + 1, 256); x.stroke();
            for (let k = 0; k < 9; k++) { x.strokeStyle = "rgba(120,150,255,0.14)"; x.lineWidth = 1.5; const gx = X + 6 + r() * 52; x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + 6, 80, gx - 6, 170, gx + 2, 256); x.stroke(); }
            x.fillStyle = "rgba(255,210,90,0.8)"; [18, 238].forEach(function (y) { x.beginPath(); x.arc(X + 10, y, 3, 0, TAU); x.arc(X + 54, y, 3, 0, TAU); x.fill(); });
        }
        const t = texDe(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.05 });
    });
}
/** Cristal facetado: transparente, brillante, con un poco de iridiscencia. */
export function matCristal(color, emis, extra) {
    const clave = "cristal" + color + "-" + emis;
    return unico(clave, function () {
        return new THREE.MeshPhysicalMaterial(Object.assign({
            color: color, emissive: emis == null ? color : emis, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.05, flatShading: true,
            transparent: true, opacity: 0.88, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.5, iridescenceIOR: 1.4, envMapIntensity: 1.6
        }, extra || {}));
    });
}

// ------------------------------------------------------------------ geometrías compartidas

export function geoCaja(w, h, d) { return unico("caja" + w + "," + h + "," + d, function () { return new THREE.BoxGeometry(w, h, d); }); }
export function geoOcta() { return unico("octa", function () { return new THREE.OctahedronGeometry(1, 0); }); }
export function geoIco() { return unico("ico", function () { return new THREE.IcosahedronGeometry(1, 0); }); }
export function geoEsfera() { return unico("esfera", function () { return new THREE.SphereGeometry(1, 16, 12); }); }
export function geoPlano() { return unico("plano", function () { return new THREE.PlaneGeometry(1, 1); }); }

export function malla(g, m, cast, recibe) { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = recibe !== false; return o; }

// ------------------------------------------------------------------ SVG -> textura

export function rasterizarSvg(svg, tam) {
    return new Promise(function (res) {
        if (!svg) { res(null); return; }
        const img = new Image();
        let hecho = false;
        const fin = function (ok) {
            if (hecho) return;
            hecho = true;
            if (!ok) { res(null); return; }
            const c = lienzo(tam, tam), x = c.getContext("2d");
            try { x.drawImage(img, 0, 0, tam, tam); res(c); } catch (e) { res(null); }
        };
        img.onload = function () { fin(true); };
        img.onerror = function () { fin(false); };
        setTimeout(function () { fin(false); }, 3500);
        let s = svg;
        if (!/<svg[^>]*\swidth=/i.test(s)) s = s.replace(/<svg/i, '<svg width="' + tam + '" height="' + tam + '"');
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    });
}

/** Pegatina: el dibujo con un contorno blanco grueso (de esa silueta sale también el canto oscuro de la ficha). */
export function pegatina(origen, id) {
    const T = 512, M = 40, c = lienzo(T, T), x = c.getContext("2d");
    const dib = lienzo(T, T), dx = dib.getContext("2d");
    if (origen) dx.drawImage(origen, M, M, T - M * 2, T - M * 2);
    else {
        dx.fillStyle = "#8ecae6"; dx.beginPath(); dx.arc(T / 2, T / 2, T / 2 - M, 0, TAU); dx.fill();
        dx.fillStyle = "#fff"; dx.font = "bold 200px sans-serif"; dx.textAlign = "center"; dx.textBaseline = "middle"; dx.fillText(String(id || "?").charAt(0).toUpperCase(), T / 2, T / 2 + 10);
    }
    const sil = lienzo(T, T), sx = sil.getContext("2d");
    sx.drawImage(dib, 0, 0); sx.globalCompositeOperation = "source-in"; sx.fillStyle = "#ffffff"; sx.fillRect(0, 0, T, T);
    for (let a = 0; a < 20; a++) x.drawImage(sil, Math.cos(a / 20 * TAU) * 15, Math.sin(a / 20 * TAU) * 15);
    x.drawImage(sil, 0, 0);
    x.drawImage(dib, 0, 0);
    return c;
}

/** Pictograma de una gema: emoji sobre un disco (si el config no trae nada, un destello). */
export function pictograma(def) {
    const c = lienzo(256, 256), x = c.getContext("2d"), col = (def && def.color) || "#38bdf8";
    const g = x.createRadialGradient(128, 110, 10, 128, 128, 126);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#eaf6ff"); g.addColorStop(1, col);
    x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, TAU); x.fill();
    x.strokeStyle = col; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 119, 0, TAU); x.stroke();
    x.font = "140px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText((def && def.emoji) || "✨", 128, 138);
    return texDe(c);
}

// ------------------------------------------------------------------ el cofre de cristal

const ESTADOS_GEMA = {
    neutra: { c: 0x7aa2ff, e: 0x3552d6, i: 0.55, o: 0.9 },
    ambar: { c: 0xffd43b, e: 0xffb300, i: 1.4, o: 0.95 },
    verde: { c: 0x5be37d, e: 0x1fbf4a, i: 1.3, o: 0.95 },
    gris: { c: 0x555a66, e: 0x15161c, i: 0.1, o: 0.8 }
};

/** El cofre: base en el suelo (y=0), centro en x=0 / z=0, frente hacia +z. Mide ≈ 3 de ancho × 2,4 de alto. */
export function crearCofre() {
    const W = 3.0, D = 1.9, H = 1.45, R = D / 2;
    const raiz = new THREE.Group();
    const inclina = new THREE.Group(); raiz.add(inclina);   // gira un poco hacia lo que el niño toca
    const oro = matOro(), mad = matMadera();
    const C = { raiz: raiz, inclina: inclina, abre: 0, gemas: [], cristales: [], dim: { W: W, D: D, H: H } };

    const caja = malla(geoCaja(W, H, D), mad, true, true); caja.position.y = H / 2; inclina.add(caja);
    // herrajes: esquinas, bandas y base
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { const e = malla(geoCaja(0.2, H + 0.04, 0.2), oro, false); e.position.set(s[0] * (W / 2 - 0.02), H / 2, s[1] * (D / 2 - 0.02)); inclina.add(e); });
    [-0.95, 0.95].forEach(function (x) { const b = malla(geoCaja(0.2, H, D + 0.05), oro, false); b.position.set(x, H / 2, 0); inclina.add(b); });
    const zocalo = malla(geoCaja(W + 0.1, 0.12, D + 0.1), oro, false); zocalo.position.y = 0.06; inclina.add(zocalo);
    const borde = malla(geoCaja(W + 0.08, 0.1, D + 0.08), oro, false); borde.position.y = H - 0.04; inclina.add(borde);

    // interior luminoso de la boca (se ve cuando la tapa está abierta)
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, D - 0.5), new THREE.MeshBasicMaterial({ color: 0x4a74ff, transparent: true, opacity: 0, toneMapped: false }));
    interior.rotation.x = -Math.PI / 2; interior.position.y = H + 0.02; inclina.add(interior); C.interior = interior;

    // el gran «?» luminoso en el frente
    const cq = lienzo(256, 256), xq = cq.getContext("2d");
    const gq = xq.createRadialGradient(128, 128, 10, 128, 128, 128); gq.addColorStop(0, "rgba(120,230,255,0.55)"); gq.addColorStop(1, "rgba(120,230,255,0)");
    xq.fillStyle = gq; xq.fillRect(0, 0, 256, 256);
    xq.font = "bold 200px 'Fredoka','Arial Rounded MT Bold',Arial,sans-serif"; xq.textAlign = "center"; xq.textBaseline = "middle";
    xq.lineWidth = 16; xq.strokeStyle = "#0b1b5c"; xq.strokeText("?", 128, 140);
    xq.fillStyle = "#c9f4ff"; xq.shadowColor = "#45e0ff"; xq.shadowBlur = 28; xq.fillText("?", 128, 140);
    const signo = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texDe(cq), transparent: true, toneMapped: false, depthWrite: false }));
    signo.scale.set(1.15, 1.15, 1); signo.position.set(0, 0.7, D / 2 + 0.03); inclina.add(signo); C.signo = signo;

    // tapa abombada con bisagra real (pivote en el borde de atrás)
    const pivote = new THREE.Group(); pivote.position.set(0, H, -D / 2); inclina.add(pivote); C.pivote = pivote;
    const domo = malla(new THREE.CylinderGeometry(R, R, W, 24, 1, true, 0, Math.PI), mad, true, true);
    domo.rotation.z = Math.PI / 2; domo.position.set(0, 0, R); pivote.add(domo);
    const matInterior = new THREE.MeshStandardMaterial({ color: 0x0f1a55, roughness: 0.8, side: THREE.DoubleSide });
    [-1, 1].forEach(function (s) { const t = new THREE.Mesh(new THREE.CircleGeometry(R, 24, 0, Math.PI), matInterior); t.rotation.y = s * Math.PI / 2; t.position.set(s * W / 2, 0, R); pivote.add(t); });
    const fondoTapa = malla(geoCaja(W, 0.08, D), matInterior, false); fondoTapa.position.set(0, 0.04, R); pivote.add(fondoTapa);
    [-0.95, 0.95].forEach(function (x) { const arco = malla(new THREE.TorusGeometry(R + 0.03, 0.08, 6, 20, Math.PI), oro, false); arco.rotation.y = Math.PI / 2; arco.position.set(x, 0, R); pivote.add(arco); });
    const bordeT = malla(geoCaja(W + 0.08, 0.1, 0.1), oro, false); bordeT.position.set(0, 0.02, D + 0.03); pivote.add(bordeT);
    const cierre = malla(geoCaja(0.46, 0.5, 0.12), oro, false); cierre.position.set(0, -0.12, D + 0.06); pivote.add(cierre);
    const ojo = malla(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x0a0f33 }), false); ojo.rotation.x = Math.PI / 2; ojo.position.set(0, -0.12, D + 0.14); pivote.add(ojo);

    // tres gemas de pista grandes sobre la pendiente de la tapa
    const a = 0.62; // ángulo desde la vertical hacia el frente
    [-1.05, 0, 1.05].forEach(function (x, k) {
        const g = new THREE.Group();
        g.position.set(x, Math.cos(a) * (R + 0.06), R + Math.sin(a) * (R + 0.06));
        g.rotation.x = a - Math.PI / 2;
        const st = ESTADOS_GEMA.neutra;
        const mat = new THREE.MeshPhysicalMaterial({ color: st.c, emissive: st.e, emissiveIntensity: st.i, roughness: 0.1, flatShading: true, transparent: true, opacity: st.o, clearcoat: 1, iridescence: 0.6, envMapIntensity: 1.5 });
        const diamante = malla(geoOcta(), mat, false, false); diamante.scale.set(0.62, 0.62, 0.2); g.add(diamante);
        const aro = malla(new THREE.TorusGeometry(0.5, 0.07, 8, 24), oro, false, false); aro.position.z = 0.06; g.add(aro);
        const pic = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
        pic.scale.set(0.84, 0.84, 1); pic.position.z = 0.27; g.add(pic);
        const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        brillo.scale.set(1.8, 1.8, 1); brillo.position.z = 0.2; g.add(brillo);
        pivote.add(g);
        C.gemas.push({ grupo: g, mat: mat, pic: pic, brillo: brillo, estado: "neutra", base: g.position.clone(), pulso: 0, temblor: 0 });
    });

    // cristales facetados incrustados que lanzan reflejos
    const defs = [
        [-1.38, 0.34, 1.0, COL.cian, 0.2, 0.62, 0.16, 0.3], [1.4, 0.3, 0.98, COL.magenta, 0.19, 0.55, 0.15, -0.35], [-1.42, H + 0.02, -1.15, COL.violeta, 0.22, 0.8, 0.2, 0.2],
        [1.4, H + 0.02, -1.1, COL.cian, 0.2, 0.7, 0.18, -0.25], [0, H + 0.04, -D / 2 - 0.35, COL.magenta, 0.24, 0.95, 0.22, 0], [-0.75, H + 0.02, -D / 2 - 0.25, COL.violeta, 0.16, 0.55, 0.15, 0.2],
        [0.75, H + 0.02, -D / 2 - 0.25, COL.cian, 0.16, 0.6, 0.15, -0.2], [-1.5, 0.14, -0.4, COL.cian, 0.16, 0.36, 0.14, 0.4], [1.5, 0.16, -0.5, COL.violeta, 0.16, 0.4, 0.14, -0.4]
    ];
    defs.forEach(function (d, i) {
        const m = malla(geoOcta(), matCristal(d[3]), false, false);
        m.scale.set(d[4], d[5], d[6]); m.position.set(d[0], d[1] + d[5] * 0.7, d[2]); m.rotation.z = d[7]; m.rotation.y = i * 0.7;
        inclina.add(m); C.cristales.push({ m: m, y0: m.position.y, fase: i * 0.9 });
    });

    // luz y resplandor de la boca cuando se abre
    const luz = new THREE.PointLight(0xfff0b0, 0, 8, 1.6); luz.position.set(0, H + 0.5, 0); inclina.add(luz); C.luz = luz;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(5, 5, 1); glow.position.set(0, H + 0.4, 0); inclina.add(glow); C.glow = glow;
    C.boca = new THREE.Vector3(0, H + 0.3, 0.05);   // salida del tesoro (local a `raiz`)

    C.setAbre = function (v) { C.abre = v; pivote.rotation.x = -v * 1.95; interior.material.opacity = clamp(v * 1.3, 0, 0.9); };
    C.setGema = function (k, estado) {
        const g = C.gemas[k], st = ESTADOS_GEMA[estado] || ESTADOS_GEMA.neutra;
        g.estado = estado;
        g.mat.color.setHex(st.c); g.mat.emissive.setHex(st.e); g.mat.emissiveIntensity = st.i; g.mat.opacity = st.o;
        g.pic.material.opacity = estado === "gris" ? 0.35 : 1;
    };
    C.pintarPistas = function (defs3) {
        C.gemas.forEach(function (g, k) {
            if (g.pic.material.map) g.pic.material.map.dispose();
            g.pic.material.map = pictograma(defs3[k]);
            g.pic.material.needsUpdate = true;
            g.pic.material.opacity = 1;
            C.setGema(k, "neutra");
        });
    };
    C.liberar = function () { C.gemas.forEach(function (g) { if (g.pic.material.map) g.pic.material.map.dispose(); g.pic.material.dispose(); g.mat.dispose(); g.brillo.material.dispose(); }); signo.material.map.dispose(); signo.material.dispose(); glow.material.dispose(); matInterior.dispose(); };
    C.setAbre(0);
    return C;
}

// ------------------------------------------------------------------ Destello, la mascota (una gemita con ojos)

export function crearDestello() {
    const raiz = new THREE.Group(), cuerpoG = new THREE.Group(); raiz.add(cuerpoG);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x8eeaff, emissive: 0x2cb8ff, emissiveIntensity: 0.6, roughness: 0.06, flatShading: true, transparent: true, opacity: 0.93, clearcoat: 1, iridescence: 0.7, envMapIntensity: 1.6 });
    const cuerpo = malla(geoOcta(), mat, false, false); cuerpo.scale.set(0.62, 0.82, 0.6); cuerpoG.add(cuerpo);
    const blanca = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), negra = new THREE.MeshBasicMaterial({ color: 0x14102e });
    const ojos = [];
    [-1, 1].forEach(function (s) {
        const o = new THREE.Group(); o.position.set(s * 0.2, 0.1, 0.29); cuerpoG.add(o);
        const b = malla(geoEsfera(), blanca, false, false); b.scale.setScalar(0.17); o.add(b);
        const p = new THREE.Mesh(geoEsfera(), negra); p.scale.setScalar(0.085); p.position.z = 0.12; o.add(p);
        ojos.push({ g: o, p: p });
    });
    const boca = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 12, Math.PI), negra); boca.position.set(0, -0.13, 0.31); boca.rotation.z = Math.PI; cuerpoG.add(boca);
    const brillos = [];
    for (let i = 0; i < 3; i++) { const m = malla(geoOcta(), matCristal(COL.blanco, 0xffffff), false, false); m.scale.setScalar(0.07); cuerpoG.add(m); brillos.push(m); }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0x7be3ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(2.2, 2.2, 1); halo.position.z = -0.1; cuerpoG.add(halo);
    return {
        raiz: raiz, cuerpo: cuerpoG, mat: mat, ojos: ojos, boca: boca, brillos: brillos, halo: halo,
        liberar: function () { mat.dispose(); blanca.dispose(); negra.dispose(); boca.geometry.dispose(); boca.material.dispose && 0; halo.material.dispose(); }
    };
}

// ------------------------------------------------------------------ altavoz flotante

export function crearAltavoz() {
    const raiz = new THREE.Group(), oro = matOro();
    const cuerpo = new THREE.Group(); raiz.add(cuerpo);
    const matC = new THREE.MeshStandardMaterial({ color: 0x1a2a78, roughness: 0.45, metalness: 0.25 });
    const disco = malla(new THREE.CylinderGeometry(0.66, 0.66, 0.34, 28), matC, false, false); disco.rotation.x = Math.PI / 2; cuerpo.add(disco);
    const aro = malla(new THREE.TorusGeometry(0.66, 0.075, 8, 28), oro, false, false); aro.position.z = 0.17; cuerpo.add(aro);
    // pictograma de altavoz (cuerpo, bocina y ondas)
    const c = lienzo(256, 256), x = c.getContext("2d");
    const g = x.createRadialGradient(128, 110, 10, 128, 128, 128); g.addColorStop(0, "#3a63e8"); g.addColorStop(1, "#16257a");
    x.fillStyle = g; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill();
    x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(52, 100); x.lineTo(88, 100); x.lineTo(128, 64); x.lineTo(128, 192); x.lineTo(88, 156); x.lineTo(52, 156); x.closePath(); x.fill();
    x.strokeStyle = "#ffe08a"; x.lineWidth = 14; x.lineCap = "round";
    [[40, -0.9, 0.9], [66, -0.85, 0.85], [92, -0.8, 0.8]].forEach(function (a) { x.beginPath(); x.arc(136, 128, a[0], a[1], a[2]); x.stroke(); });
    const cara = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texDe(c), transparent: true, toneMapped: false })); cara.scale.set(1.28, 1.28, 1); cara.position.z = 0.19; cuerpo.add(cara);
    const ondas = [];
    for (let i = 0; i < 3; i++) {
        const m = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.8, toneMapped: false });
        const o = new THREE.Mesh(new THREE.TorusGeometry(0.95 + i * 0.28, 0.05, 6, 16, Math.PI * 0.6), m); o.position.set(0.05, 0, 0.1); o.rotation.z = -Math.PI * 0.3; cuerpo.add(o); ondas.push(o);
    }
    return { raiz: raiz, cuerpo: cuerpo, ondas: ondas, liberar: function () { matC.dispose(); cara.material.map.dispose(); cara.material.dispose(); ondas.forEach(function (o) { o.geometry.dispose(); o.material.dispose(); }); disco.geometry.dispose(); aro.geometry.dispose(); } };
}

// ------------------------------------------------------------------ insignia: cristal con llave

export function crearInsignia() {
    const raiz = new THREE.Group(), oro = matOro();
    const cr = malla(geoOcta(), matCristal(COL.cian), false, false); cr.scale.set(0.46, 0.6, 0.3); raiz.add(cr);
    const llave = new THREE.Group(); llave.position.set(0, 0, 0.26); llave.rotation.z = -0.7; raiz.add(llave);
    const anillo = malla(new THREE.TorusGeometry(0.13, 0.045, 8, 14), oro, false, false); anillo.position.y = 0.2; llave.add(anillo);
    const asta = malla(geoCaja(0.07, 0.36, 0.07), oro, false, false); asta.position.y = -0.06; llave.add(asta);
    [[-0.1, 0.07], [-0.1, -0.1]].forEach(function (d) { const t = malla(geoCaja(0.13, 0.06, 0.07), oro, false, false); t.position.set(d[0] * -1 + 0.07, d[1] - 0.12, 0); llave.add(t); });
    return raiz;
}

// ------------------------------------------------------------------ ficha troquelada (la opción)

const TEX_FICHAS = new Map();

/** Prepara (una vez) la textura pegatina de un objeto. */
export function prepararFicha(id, svg) {
    if (TEX_FICHAS.has(id)) return TEX_FICHAS.get(id).promesa;
    const rec = { tex: null, promesa: null };
    rec.promesa = rasterizarSvg(svg, 512).then(function (c) { rec.tex = texDe(pegatina(c, id)); return rec.tex; });
    TEX_FICHAS.set(id, rec);
    return rec.promesa;
}
export function liberarFichas() { TEX_FICHAS.forEach(function (r) { if (r.tex) r.tex.dispose(); }); TEX_FICHAS.clear(); }

const SOMBRA_TEX = function () {
    return unico("sombraBlob", function () {
        const c = lienzo(128, 128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(10,6,30,0.55)"); g.addColorStop(0.6, "rgba(10,6,30,0.25)"); g.addColorStop(1, "rgba(10,6,30,0)");
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return texDe(c, false);
    });
};

/** Ficha de pie: cara con contorno, canto oscuro con grosor, sombra blanda y esfera de impacto generosa. Mide `alto` de alto. */
export function crearFicha(id, alto, sombra) {
    const rec = TEX_FICHAS.get(id), tex = rec && rec.tex;
    const raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
    const matCara = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.34, side: THREE.DoubleSide });
    const matCanto = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, color: 0x2b2160, roughness: 0.85, side: THREE.DoubleSide });
    cuerpo.position.y = alto / 2;
    const cara = new THREE.Mesh(geoPlano(), matCara); cara.scale.set(alto, alto, 1); cara.castShadow = true; cara.position.z = 0.09; cuerpo.add(cara);
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(geoPlano(), matCanto); c.scale.set(alto, alto, 1); c.position.z = 0.09 - 0.045 * (i + 1); cuerpo.add(c); }
    const blob = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: SOMBRA_TEX(), transparent: true, depthWrite: false, toneMapped: false }));
    blob.rotation.x = -Math.PI / 2; blob.scale.set(alto * 1.1, alto * 0.7, 1); blob.position.y = 0.02; blob.visible = sombra !== false; raiz.add(blob);
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xfff3b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    brillo.scale.set(alto * 1.8, alto * 1.8, 1); brillo.position.set(0, alto / 2, -0.1); raiz.add(brillo);
    const hit = new THREE.Mesh(geoEsfera(), new THREE.MeshBasicMaterial({ visible: false }));
    hit.scale.setScalar(alto * 0.78); hit.position.y = alto / 2; raiz.add(hit);
    return {
        id: id, raiz: raiz, cuerpo: cuerpo, cara: cara, blob: blob, hit: hit, brillo: brillo, alto: alto, matCara: matCara, matCanto: matCanto,
        liberar: function () { matCara.dispose(); matCanto.dispose(); blob.material.dispose(); brillo.material.dispose(); hit.material.dispose(); }
    };
}

// ------------------------------------------------------------------ partículas de luz (Points con tamaño por partícula)

export function crearChispas(N) {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), tam = new Float32Array(N), alfa = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("col", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("tam", new THREE.BufferAttribute(tam, 1));
    geo.setAttribute("alfa", new THREE.BufferAttribute(alfa, 1));
    const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: texBrillo() }, esc: { value: 600 } },
        vertexShader: "attribute vec3 col; attribute float tam; attribute float alfa; varying vec3 vC; varying float vA; uniform float esc;\n" +
            "void main(){ vC = col; vA = alfa; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = max(0.0, tam * esc / -mv.z); gl_Position = projectionMatrix * mv; }",
        fragmentShader: "uniform sampler2D map; varying vec3 vC; varying float vA;\n" +
            "void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 8;
    const P = [];
    for (let i = 0; i < N; i++) P.push({ v: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, vida: 1, g: 0, s: 1, c: new THREE.Color(), arrastre: 0 });
    let sig = 0;
    const o = {
        pts: pts, mat: mat,
        /** Emite `n` partículas desde `p` (Vector3). op: vel, g, vida, s, colores[], abre (ángulo del cono, π = todas direcciones), dir (Vector3), arrastre. */
        emitir: function (p, n, op) {
            op = op || {};
            const cols = op.colores || [0xffffff];
            for (let i = 0; i < n; i++) {
                const q = P[sig]; sig = (sig + 1) % N;
                let dx, dy, dz;
                if (op.dir) {
                    const a = op.abre == null ? 0.6 : op.abre;
                    dx = op.dir.x + (Math.random() - 0.5) * a * 2; dy = op.dir.y + (Math.random() - 0.5) * a * 2; dz = op.dir.z + (Math.random() - 0.5) * a * 2;
                } else { dx = Math.random() * 2 - 1; dy = Math.random() * 2 - 1; dz = Math.random() * 2 - 1; }
                const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, v = (op.vel == null ? 3 : op.vel) * (0.4 + Math.random() * 0.8);
                q.v = true; q.x = p.x + (Math.random() - 0.5) * (op.dispersa || 0); q.y = p.y + (Math.random() - 0.5) * (op.dispersa || 0); q.z = p.z + (Math.random() - 0.5) * (op.dispersa || 0);
                q.vx = dx / l * v; q.vy = dy / l * v; q.vz = dz / l * v; q.t = 0; q.vida = (op.vida || 0.9) * (0.7 + Math.random() * 0.6);
                q.g = op.g == null ? 0 : op.g; q.s = (op.s || 0.3) * (0.6 + Math.random() * 0.8); q.arrastre = op.arrastre == null ? 0.6 : op.arrastre;
                q.c.setHex(cols[i % cols.length]);
            }
        },
        actualizar: function (dt, escala) {
            mat.uniforms.esc.value = escala;
            for (let i = 0; i < N; i++) {
                const q = P[i];
                if (!q.v) { alfa[i] = 0; continue; }
                q.t += dt;
                if (q.t >= q.vida) { q.v = false; alfa[i] = 0; continue; }
                const k = Math.max(0, 1 - q.arrastre * dt);
                q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt;
                q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
                const u = q.t / q.vida;
                pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
                col[i * 3] = q.c.r; col[i * 3 + 1] = q.c.g; col[i * 3 + 2] = q.c.b;
                tam[i] = q.s * (1 - u * 0.5); alfa[i] = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
            }
            geo.attributes.position.needsUpdate = true; geo.attributes.col.needsUpdate = true; geo.attributes.tam.needsUpdate = true; geo.attributes.alfa.needsUpdate = true;
        },
        limpiar: function () { P.forEach(function (q) { q.v = false; }); },
        liberar: function () { geo.dispose(); mat.dispose(); }
    };
    return o;
}

/** Esquirlas y confeti: mallas instanciadas que giran y caen (formas reales, no puntos). */
export function crearEsquirlas(N) {
    const matE = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.2, flatShading: true, envMapIntensity: 1.6 });
    const im = new THREE.InstancedMesh(geoOcta(), matE, N);
    im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), C = new THREE.Color();
    for (let i = 0; i < N; i++) { P.push({ v: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, wx: 0, wy: 0, s: 0.1, t: 0, vida: 1, g: 6, plana: false }); im.setColorAt(i, C.setHex(0xffffff)); M.makeScale(0, 0, 0); im.setMatrixAt(i, M); }
    let sig = 0;
    const o = {
        im: im,
        emitir: function (p, n, op) {
            op = op || {};
            const cols = op.colores || [0xffffff];
            for (let i = 0; i < n; i++) {
                const q = P[sig], idx = sig; sig = (sig + 1) % N;
                const a = Math.random() * TAU, e = (op.arriba ? 0.2 + Math.random() * 0.8 : Math.random() * 2 - 1), r = Math.sqrt(1 - e * e), v = (op.vel == null ? 4 : op.vel) * (0.5 + Math.random() * 0.7);
                q.v = true; q.x = p.x + (Math.random() - 0.5) * (op.dispersa || 0); q.y = p.y; q.z = p.z + (Math.random() - 0.5) * (op.dispersa || 0);
                q.vx = Math.cos(a) * r * v; q.vy = (op.arriba ? Math.abs(e) : e) * v; q.vz = Math.sin(a) * r * v;
                q.rx = Math.random() * TAU; q.ry = Math.random() * TAU; q.wx = (Math.random() - 0.5) * 14; q.wy = (Math.random() - 0.5) * 14;
                q.s = (op.s || 0.12) * (0.6 + Math.random() * 0.9); q.t = 0; q.vida = (op.vida || 2) * (0.7 + Math.random() * 0.6); q.g = op.g == null ? 6 : op.g; q.plana = !!op.plana;
                im.setColorAt(idx, C.setHex(cols[i % cols.length]));
            }
            if (im.instanceColor) im.instanceColor.needsUpdate = true;
        },
        actualizar: function (dt) {
            let sucio = false;
            for (let i = 0; i < N; i++) {
                const q = P[i];
                if (!q.v) continue;
                q.t += dt; sucio = true;
                if (q.t >= q.vida) { q.v = false; M.makeScale(0, 0, 0); im.setMatrixAt(i, M); continue; }
                q.vy -= q.g * dt; q.vx *= 1 - 0.3 * dt; q.vz *= 1 - 0.3 * dt;
                q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt;
                const u = q.t / q.vida, esc = q.s * (u > 0.8 ? (1 - u) / 0.2 : 1);
                Pp.set(q.x, q.y, q.z); E.set(q.rx, q.ry, 0); Q.setFromEuler(E);
                if (q.plana) S.set(esc * 1.3, esc * 0.18, esc * 0.8); else S.set(esc * 0.6, esc * 1.15, esc * 0.6);
                M.compose(Pp, Q, S); im.setMatrixAt(i, M);
            }
            if (sucio) im.instanceMatrix.needsUpdate = true;
        },
        limpiar: function () { for (let i = 0; i < N; i++) { P[i].v = false; M.makeScale(0, 0, 0); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; },
        liberar: function () { matE.dispose(); im.dispose(); }
    };
    return o;
}

/** Libera lo que cuelga de un grupo (salvo lo compartido). */
export function liberar(grupo) {
    grupo.traverse(function (o) {
        if (o.geometry && !(o.geometry.userData && o.geometry.userData.compartido)) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach(function (m) {
            if (m.userData && m.userData.compartido) return;
            ["map", "alphaMap", "emissiveMap"].forEach(function (k) { if (m[k] && !(m[k].userData && m[k].userData.compartido)) m[k].dispose(); });
            m.dispose();
        });
        if (o.isInstancedMesh) o.dispose();
    });
}
