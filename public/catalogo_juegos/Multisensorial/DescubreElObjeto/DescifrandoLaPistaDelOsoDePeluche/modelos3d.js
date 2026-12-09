/**
 * modelos3d.js — piezas 3D por código de «El Radar del Detective Sensorial» (Multisensorial, 5-6 años, § 22; three.js r180):
 * el Radar de Pistas (pantalla de radar, antena, 3 domos-luz con pictograma y rótulo, botón de altavoz), Rastro (perrito robot
 * detective), las tarjetas de la bandeja, los botones y la perilla del mando, la garra, la insignia (placa de detective), las huellas
 * y los sistemas de partículas. Nada se carga de fuera: todo son geometrías, canvas y los SVG que da el config / InventarioTexturas.
 * Lo usa escena3d.js; los mundos (mundos3d.js) comparten las utilidades de aquí.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const TAU = Math.PI * 2;
export const COL = {
    marino: 0x22346b, marinoOsc: 0x15204a, oro: 0xffc83d, cian: 0x45e0ff, magenta: 0xff5fd2, violeta: 0x9b7bff, verde: 0x40c057,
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
export function matStd(color, o, clave) { return unico("ms" + color + (clave || JSON.stringify(o || {})), function () { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.55, metalness: 0.05 }, o || {})); }); }

// ------------------------------------------------------------------ geometrías compartidas

export function geoCaja(w, h, d) { return unico("caja" + w + "," + h + "," + d, function () { return new THREE.BoxGeometry(w, h, d); }); }
export function geoOcta() { return unico("octa", function () { return new THREE.OctahedronGeometry(1, 0); }); }
export function geoIco() { return unico("ico", function () { return new THREE.IcosahedronGeometry(1, 0); }); }
export function geoEsfera() { return unico("esfera", function () { return new THREE.SphereGeometry(1, 16, 12); }); }
export function geoPlano() { return unico("plano", function () { return new THREE.PlaneGeometry(1, 1); }); }
export function geoCil(seg) { seg = seg || 20; return unico("cil" + seg, function () { return new THREE.CylinderGeometry(1, 1, 1, seg); }); }

export function malla(g, m, cast, recibe) { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; o.receiveShadow = recibe !== false; return o; }

/** Forma de rectángulo con esquinas redondeadas (centrado). */
function formaRR(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
}
/** Caja de esquinas redondeadas y bisel (más redondeada que una caja), centrada; las medidas incluyen el bisel. */
export function geoCajaR(w, h, d, r) {
    return unico("cajaR" + [w, h, d, r].join(), function () {
        const b = r * 0.45, g = new THREE.ExtrudeGeometry(formaRR(w - b * 2, h - b * 2, Math.max(0.01, r - b)), { depth: Math.max(0.01, d - b * 2), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 });
        g.translate(0, 0, -(d - b * 2) / 2);
        return g;
    });
}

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
// ------------------------------------------------------------------ dibujo en canvas: texto y pictogramas

export const FUENTE = "'Fredoka','Arial Rounded MT Bold','Segoe UI',Arial,sans-serif";
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }

/** Plano con texto/dibujo en canvas: `pintar(...args)` limpia y llama a dibujar(ctx, ancho, alto, ...args). */
export function crearTextoPlano(ancho, alto, pxW, pxH, dibujar, sinBrillo) {
    const c = lienzo(pxW, pxH), x = c.getContext("2d"), tex = texDe(c);
    const m = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
    m.scale.set(ancho, alto, 1);
    void sinBrillo;
    const o = { mesh: m, cv: c, ctx: x, tex: tex, pintar: function () { x.clearRect(0, 0, pxW, pxH); dibujar.apply(null, [x, pxW, pxH].concat([].slice.call(arguments))); tex.needsUpdate = true; } };
    return o;
}
function texto(x, t, cx, cy, px, col, borde, max) {
    x.font = "bold " + px + "px " + FUENTE; x.textAlign = "center"; x.textBaseline = "middle";
    while (max && x.measureText(t).width > max && px > 14) { px -= 2; x.font = "bold " + px + "px " + FUENTE; }
    if (borde) { x.lineJoin = "round"; x.lineWidth = Math.max(4, px * 0.16); x.strokeStyle = borde; x.strokeText(t, cx, cy); }
    x.fillStyle = col; x.fillText(t, cx, cy);
}

/** Pictogramas de las 3 luces del radar: mano (textura), hoja (origen), engranaje (uso). Cuadrado S × S. */
function pictoMano(x, S, col, borde) {
    x.save(); x.translate(S / 2, S / 2 + S * 0.05); x.scale(S / 256, S / 256); x.fillStyle = col; x.strokeStyle = borde; x.lineWidth = 9; x.lineJoin = "round";
    [[-52, 92, -0.22], [-18, 114, -0.07], [17, 108, 0.07], [50, 88, 0.24]].forEach(function (d) { x.save(); x.translate(d[0], -2); x.rotate(d[2]); rr(x, -17, -d[1], 34, d[1] + 22, 17); x.fill(); x.stroke(); x.restore(); });
    x.save(); x.translate(-58, 46); x.rotate(-0.95); rr(x, -17, -72, 34, 90, 17); x.fill(); x.stroke(); x.restore();
    rr(x, -62, -4, 124, 100, 42); x.fill(); x.stroke();
    x.fillStyle = col; rr(x, -50, -12, 100, 40, 14); x.fill();
    x.restore();
}
function pictoHoja(x, S, col, borde) {
    x.save(); x.translate(S / 2, S / 2); x.scale(S / 256, S / 256); x.rotate(0.55); x.fillStyle = col; x.strokeStyle = borde; x.lineWidth = 9; x.lineJoin = "round"; x.lineCap = "round";
    x.beginPath(); x.moveTo(0, 104); x.bezierCurveTo(-106, 50, -88, -72, 0, -112); x.bezierCurveTo(88, -72, 106, 50, 0, 104); x.closePath(); x.fill(); x.stroke();
    x.lineWidth = 7; x.beginPath(); x.moveTo(0, 130); x.lineTo(0, -66); x.stroke();
    [[-1, 34], [1, 34], [-1, -2], [1, -2], [-1, -36], [1, -36]].forEach(function (v) { x.beginPath(); x.moveTo(0, v[1] + 26); x.lineTo(v[0] * 46, v[1] - 6); x.stroke(); });
    x.restore();
}
function pictoEngranaje(x, S, col, borde) {
    x.save(); x.translate(S / 2, S / 2); x.scale(S / 256, S / 256); x.fillStyle = col; x.strokeStyle = borde; x.lineWidth = 9; x.lineJoin = "round";
    const n = 8, w = TAU / n;
    x.beginPath();
    for (let i = 0; i < n; i++) { const a = i * w; [[a - w * 0.24, 78], [a - w * 0.17, 106], [a + w * 0.17, 106], [a + w * 0.24, 78]].forEach(function (p, j) { const X = Math.cos(p[0]) * p[1], Y = Math.sin(p[0]) * p[1]; if (i === 0 && j === 0) x.moveTo(X, Y); else x.lineTo(X, Y); }); }
    x.closePath(); x.fill(); x.stroke();
    x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(0, 0, 36, 0, TAU); x.fill(); x.globalCompositeOperation = "source-over";
    x.beginPath(); x.arc(0, 0, 36, 0, TAU); x.stroke(); x.restore();
}
function pictoAltavoz(x, S) {
    x.save(); x.scale(S / 256, S / 256);
    x.fillStyle = "#ffffff"; x.strokeStyle = "#7a4a00"; x.lineWidth = 9; x.lineJoin = "round";
    x.beginPath(); x.moveTo(44, 100); x.lineTo(86, 100); x.lineTo(130, 62); x.lineTo(130, 194); x.lineTo(86, 156); x.lineTo(44, 156); x.closePath(); x.fill(); x.stroke();
    x.strokeStyle = "#7a4a00"; x.lineWidth = 15; x.lineCap = "round";
    [[40, -0.85, 0.85], [68, -0.8, 0.8], [96, -0.75, 0.75]].forEach(function (a) { x.beginPath(); x.arc(138, 128, a[0], a[1], a[2]); x.stroke(); });
    x.restore();
}
export const IDENT = [{ c: 0xf06595, css: "#f06595" }, { c: 0x22b8cf, css: "#22b8cf" }, { c: 0x845ef7, css: "#845ef7" }];
function pintaPicto(x, k, S, col, borde) { x.clearRect(0, 0, S, S); (k === 0 ? pictoMano : k === 1 ? pictoHoja : pictoEngranaje)(x, S, col, borde); }

/** Pantalla redonda del radar: dibujo dinámico (barrido, anillos, ecos, estática). */
function crearPantallaRadar() {
    const N = 256, c = lienzo(N, N), x = c.getContext("2d"), tex = texDe(c);
    const cr = lienzo(64, 64), rx = cr.getContext("2d"), dato = rx.createImageData(64, 64);
    const COLM = { normal: 0x37f27a, escaneo: 0x8dffb8, ok: 0x5bff8a, casi: 0xffd43b, otro: 0xff922b };
    const S = { cv: c, tex: tex, modo: "normal", ang: 0, vel: 1.7, col: new THREE.Color(COLM.normal), colT: new THREE.Color(COLM.normal), ecos: [], estat: 0, objeto: 0, t: 0, acum: 0, onda: 0 };
    const r = azar(77);
    for (let i = 0; i < 7; i++) S.ecos.push({ a: r() * TAU, d: 30 + r() * 86, v: 0, w: 5 + r() * 4 });
    S.setModo = function (m, vel) { S.modo = m; S.colT.setHex(COLM[m] || COLM.normal); S.vel = vel || (m === "escaneo" ? 7 : 1.7); S.objeto = m === "normal" ? 0 : 1; if (m === "ok") S.onda = 1; };
    S.estatica = function (seg) { S.estat = seg; };
    S.dibujar = function (dt) {
        S.t += dt; S.ang += dt * S.vel; S.col.lerp(S.colT, Math.min(1, dt * 6)); S.onda = Math.max(0, S.onda - dt * 0.5);
        const rgb = Math.round(S.col.r * 255) + "," + Math.round(S.col.g * 255) + "," + Math.round(S.col.b * 255);
        x.clearRect(0, 0, N, N);
        const bg = x.createRadialGradient(128, 128, 4, 128, 128, 130); bg.addColorStop(0, "rgba(" + rgb + ",0.34)"); bg.addColorStop(0.7, "rgba(2,26,14,1)"); bg.addColorStop(1, "rgba(1,12,7,1)");
        x.fillStyle = bg; x.fillRect(0, 0, N, N);
        if (S.estat > 0) {
            S.estat -= dt;
            const d = dato.data, k = [S.col.r, S.col.g, S.col.b];
            for (let i = 0; i < 64 * 64; i++) { const v = Math.random() * 255 | 0, g = Math.random() < 0.5 ? 1 : 0.35; d[i * 4] = v * (0.45 + k[0] * 0.55) * g; d[i * 4 + 1] = v * (0.45 + k[1] * 0.55) * g; d[i * 4 + 2] = v * (0.45 + k[2] * 0.55) * g; d[i * 4 + 3] = 255; }
            rx.putImageData(dato, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(cr, 0, 0, N, N);
            const by = (S.t * 220) % N; x.fillStyle = "rgba(255,255,255,0.25)"; x.fillRect(0, by, N, 18);
            tex.needsUpdate = true; return;
        }
        x.strokeStyle = "rgba(" + rgb + ",0.55)"; x.lineWidth = 3;
        [40, 80, 120].forEach(function (R) { x.beginPath(); x.arc(128, 128, R, 0, TAU); x.stroke(); });
        x.strokeStyle = "rgba(" + rgb + ",0.32)"; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 128); x.lineTo(248, 128); x.moveTo(128, 8); x.lineTo(128, 248); x.stroke();
        for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, l = i % 3 === 0 ? 10 : 5; x.beginPath(); x.moveTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); x.lineTo(128 + Math.cos(a) * (124 - l), 128 + Math.sin(a) * (124 - l)); x.stroke(); }
        // barrido: cuña que se desvanece detrás de la aguja
        if (x.createConicGradient) {
            const g = x.createConicGradient(S.ang - 1.35, 128, 128); g.addColorStop(0, "rgba(" + rgb + ",0)"); g.addColorStop(0.2, "rgba(" + rgb + ",0.7)"); g.addColorStop(0.2005, "rgba(" + rgb + ",0)"); g.addColorStop(1, "rgba(" + rgb + ",0)");
            x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, TAU); x.fill();
        } else { for (let i = 0; i < 14; i++) { x.fillStyle = "rgba(" + rgb + "," + (0.5 - i * 0.035) + ")"; x.beginPath(); x.moveTo(128, 128); x.arc(128, 128, 124, S.ang - (i + 1) * 0.09, S.ang - i * 0.09); x.closePath(); x.fill(); } }
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = 3; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(S.ang) * 124, 128 + Math.sin(S.ang) * 124); x.stroke();
        // ecos: se encienden cuando pasa la aguja y se apagan despacio
        S.ecos.forEach(function (e) {
            const da = ((S.ang - e.a) % TAU + TAU) % TAU; if (da < 0.2) e.v = 1; e.v = Math.max(0, e.v - dt * 0.7);
            if (e.v > 0.02) { x.fillStyle = "rgba(" + rgb + "," + e.v + ")"; x.beginPath(); x.arc(128 + Math.cos(e.a) * e.d, 128 + Math.sin(e.a) * e.d, e.w * (0.7 + e.v * 0.5), 0, TAU); x.fill(); }
        });
        if (S.objeto) {   // el objeto escaneado late en el centro
            const p = 0.5 + 0.5 * Math.sin(S.t * 9);
            x.fillStyle = "rgba(255,255,255," + (0.65 + 0.3 * p) + ")"; x.beginPath(); x.arc(128, 128, 15 + p * 5, 0, TAU); x.fill();
            x.strokeStyle = "rgba(" + rgb + ",0.9)"; x.lineWidth = 4; x.beginPath(); x.arc(128, 128, 26 + p * 6, 0, TAU); x.stroke();
        }
        if (S.onda > 0) { x.strokeStyle = "rgba(255,255,255," + S.onda + ")"; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, (1 - S.onda) * 130, 0, TAU); x.stroke(); }
        // marco interior
        x.strokeStyle = "rgba(" + rgb + ",0.9)"; x.lineWidth = 6; x.beginPath(); x.arc(128, 128, 125, 0, TAU); x.stroke();
        tex.needsUpdate = true;
    };
    S.tick = function (dt) { S.acum += dt; if (S.acum < 1 / 30) return; const d = S.acum; S.acum = 0; S.dibujar(d); };
    S.dibujar(0.016);
    return S;
}

// ------------------------------------------------------------------ el Radar de Pistas

const EST_LUZ = {
    off: { c: null, k: 0.1, pic: 0.35, plaza: "#1b2a52" },
    on: { c: null, k: 0.95, pic: 1, plaza: "#26397a" },
    chk: { c: 0xffd43b, k: 1.25, pic: 1, plaza: "#8a6a00" },
    verde: { c: 0x00c83a, k: 0.9, pic: 1, plaza: "#2b8a3e" },
    amarilla: { c: 0xffc400, k: 0.9, pic: 1, plaza: "#a67c00" },
    naranja: { c: 0xff6a00, k: 0.9, pic: 0.9, plaza: "#b3500f" }
};

function pintaPlaca(x, w, h, t, est) {
    const E = EST_LUZ[est] || EST_LUZ.off;
    x.fillStyle = "#0b1233"; rr(x, 0, 0, w, h, 34); x.fill();
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, E.plaza); g.addColorStop(1, "#0f1840"); x.fillStyle = g; rr(x, 8, 8, w - 16, h - 16, 28); x.fill();
    x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 4; rr(x, 8, 8, w - 16, h - 16, 28); x.stroke();
    if (!t) texto(x, "?", w / 2, h / 2 + 4, 84, "rgba(255,255,255,0.35)", null);
    else texto(x, t, w / 2, h / 2 + 4, 78, "#ffffff", "rgba(0,0,0,0.55)", w - 56);
}

/** El radar: base en el suelo (y = 0), centrado, frente hacia +z. Mide ≈ 9 de ancho × 6 de alto (la pantalla redonda en el centro). */
export function crearRadar() {
    const raiz = new THREE.Group(), oro = matOro();
    const marino = matStd(COL.marino, { roughness: 0.42, metalness: 0.25 }, "rmar"), osc = matStd(COL.marinoOsc, { roughness: 0.5, metalness: 0.3 }, "rosc");
    const acero = matStd(0xc9d3ea, { roughness: 0.32, metalness: 0.75, envMapIntensity: 1.2 }, "racero");
    const R = { raiz: raiz, domos: [], cuerpo: new THREE.Group(), anclas: {} };
    raiz.add(R.cuerpo);
    // consola: base ancha, torre de la pantalla y cornisa
    const base = malla(geoCajaR(11.2, 1.1, 2.8, 0.3), marino, true, true); base.position.set(0, 0.55, 0); R.cuerpo.add(base);
    const pie = malla(geoCaja(11.5, 0.14, 3.0), osc, true, true); pie.position.y = 0.07; R.cuerpo.add(pie);
    const franja = malla(geoCaja(10.8, 0.07, 0.1), oro, false, false); franja.position.set(0, 1.1, 1.38); R.cuerpo.add(franja);
    const torre = malla(geoCajaR(5.8, 4.25, 1.5, 0.35), marino, true, true); torre.position.set(0, 3.12, -0.5); R.cuerpo.add(torre);
    const cornisa = malla(geoCajaR(6.1, 0.3, 1.7, 0.12), osc, true, true); cornisa.position.set(0, 5.3, -0.5); R.cuerpo.add(cornisa);
    [-2.8, 2.8].forEach(function (x) { const r = malla(geoCaja(0.12, 3.85, 0.12), oro, false, false); r.position.set(x, 3.12, 0.3); R.cuerpo.add(r); });
    // pantalla redonda con aro dorado
    R.pant = crearPantallaRadar();
    const disco = new THREE.Mesh(new THREE.CircleGeometry(1.34, 40), new THREE.MeshBasicMaterial({ map: R.pant.tex, toneMapped: false })); disco.position.set(0, 3.65, 0.27); R.cuerpo.add(disco);
    const aro = malla(new THREE.TorusGeometry(1.42, 0.14, 10, 40), oro, false, false); aro.position.set(0, 3.65, 0.27); R.cuerpo.add(aro);
    const aro2 = malla(new THREE.TorusGeometry(1.62, 0.07, 8, 40), acero, false, false); aro2.position.set(0, 3.65, 0.25); R.cuerpo.add(aro2);
    const brilloP = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0x37f27a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); brilloP.scale.set(5.2, 5.2, 1); brilloP.position.set(0, 3.65, 0.6); R.cuerpo.add(brilloP); R.brilloP = brilloP;
    const onda = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: 0x8dffb8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); onda.position.set(0, 3.65, 0.5); R.cuerpo.add(onda); R.onda = onda;
    R.anclas.pantalla = new THREE.Vector3(0, 3.65, 0.5);
    // antena parabólica pequeña que gira
    const mastil = malla(new THREE.CylinderGeometry(0.1, 0.14, 0.9, 8), acero, true, false); mastil.position.set(1.9, 5.85, -0.5); R.cuerpo.add(mastil);
    const dishG = new THREE.Group(); dishG.position.set(1.9, 6.35, -0.5); R.cuerpo.add(dishG); R.antena = dishG;
    const matPlato = new THREE.MeshStandardMaterial({ color: 0xf1f3fa, roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide, envMapIntensity: 1.2 });
    const plato = malla(new THREE.SphereGeometry(0.85, 20, 8, 0, TAU, 0, 0.95), matPlato, true, false); plato.rotation.x = -Math.PI / 2; plato.position.z = 0.0; dishG.add(plato);
    const brazo = malla(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), acero, false, false); brazo.rotation.x = Math.PI / 2; brazo.position.z = 0.4; dishG.add(brazo);
    const punta = malla(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a5a, toneMapped: false }), false, false); punta.position.z = 0.8; dishG.add(punta); R.puntaAntena = punta;
    dishG.rotation.x = -0.25;
    // leds y palanca decorativos (derecha)
    R.leds = [];
    for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(geoCaja(0.34, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: 0x37f27a, toneMapped: false })); l.position.set(4.7, 1.85 + i * 0.4, 0.3); R.cuerpo.add(l); R.leds.push(l); }
    const palanca = malla(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), acero, false, false); palanca.position.set(4.85, 1.45, 0.8); palanca.rotation.z = -0.5; R.cuerpo.add(palanca);
    const bola = malla(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff4d4d, roughness: 0.3 }), false, false); bola.position.set(5.1, 1.78, 0.8); R.cuerpo.add(bola); R.palanca = palanca; R.bolaPal = bola;
    // 3 domos de vidrio con pictograma y rótulo
    [-3.0, 0, 3.0].forEach(function (x, k) {
        const g = new THREE.Group(); g.position.set(x, 1.2, 0.75); g.scale.setScalar(1.6); R.cuerpo.add(g);
        const ring = malla(new THREE.CylinderGeometry(0.8, 0.86, 0.16, 28), oro, true, true); ring.position.y = 0.08; g.add(ring);
        const aroC = malla(new THREE.TorusGeometry(0.8, 0.05, 6, 28), new THREE.MeshBasicMaterial({ color: IDENT[k].c, toneMapped: false }), false, false); aroC.rotation.x = Math.PI / 2; aroC.position.y = 0.17; g.add(aroC);
        const mat = new THREE.MeshPhysicalMaterial({ color: 0xcfe0ff, emissive: IDENT[k].c, emissiveIntensity: 0.1, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.8, depthWrite: false });
        const vidrio = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 14, 0, TAU, 0, Math.PI / 2), mat); vidrio.position.y = 0.17; vidrio.renderOrder = 3; g.add(vidrio);
        const pic = crearTextoPlano(0.92, 0.92, 256, 256, function (x2, w, h, col) { pintaPicto(x2, k, w, col, "rgba(20,24,70,0.75)"); }); pic.pintar("#ffffff");
        pic.mesh.position.set(0, 0.5, 0); pic.mesh.renderOrder = 2; g.add(pic.mesh);
        const luz = new THREE.Mesh(new THREE.CircleGeometry(0.66, 24), new THREE.MeshBasicMaterial({ color: IDENT[k].c, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); luz.rotation.x = -Math.PI / 2; luz.position.y = 0.2; g.add(luz);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: IDENT[k].c, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(3.2, 3.2, 1); glow.position.y = 0.55; g.add(glow);
        const marco = malla(geoCajaR(2.7, 0.8, 0.12, 0.1), oro, false, false); marco.position.set(x, 0.55, 1.36); R.cuerpo.add(marco);
        const placa = crearTextoPlano(2.55, 0.66, 640, 165, pintaPlaca); placa.pintar("", "off"); placa.mesh.position.set(x, 0.55, 1.43); R.cuerpo.add(placa.mesh);
        R.domos.push({ k: k, g: g, mat: mat, pic: pic, luz: luz, glow: glow, placa: placa, est: "off", rotulo: "", col: new THREE.Color(IDENT[k].c).multiplyScalar(0.4), inten: 0.1, pul: 0, blink: false, tocado: 0 });
    });
    // botón de altavoz (esquina izquierda de la cubierta)
    {
        const g = new THREE.Group(); g.position.set(-4.9, 1.1, 0.75); R.cuerpo.add(g);
        const bs = malla(new THREE.CylinderGeometry(0.86, 0.92, 0.2, 28), oro, true, true); bs.position.y = 0.1; g.add(bs);
        const tapa = new THREE.Group(); tapa.position.y = 0.2; g.add(tapa);
        const cuerpoB = malla(new THREE.CylinderGeometry(0.7, 0.76, 0.34, 28), new THREE.MeshStandardMaterial({ color: 0xffc83d, roughness: 0.25, metalness: 0.1, emissive: 0xff9f1a, emissiveIntensity: 0.25 }), true, false); cuerpoB.position.y = 0.17; tapa.add(cuerpoB);
        const pico = crearTextoPlano(1.0, 1.0, 256, 256, function (x2, w) { x2.fillStyle = "#ffe08a"; x2.beginPath(); x2.arc(w / 2, w / 2, w / 2 - 4, 0, TAU); x2.fill(); pictoAltavoz(x2, w); });
        pico.pintar(); pico.mesh.rotation.x = -Math.PI / 2; pico.mesh.position.y = 0.355; tapa.add(pico.mesh);
        const ondas = [];
        for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(1.0 + i * 0.28, 0.05, 6, 20, Math.PI * 0.6), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0, toneMapped: false })); o.position.set(0, 0.8, 0.9); o.rotation.set(0, 0, -Math.PI * 0.3 - Math.PI / 2 + 0.0); g.add(o); ondas.push(o); }
        const hit = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.5; hit.userData.tag = { tipo: "altavoz" }; g.add(hit);
        R.altavoz = { g: g, tapa: tapa, ondas: ondas, hit: hit, pulsa: 0 };
    }
    // sombra blanda del radar en la mesa
    R.sombra = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false, toneMapped: false })); R.sombra.rotation.x = -Math.PI / 2; R.sombra.scale.set(11, 4.6, 1); R.sombra.position.set(0, 0.015, 0.1); raiz.add(R.sombra);

    R.setLuz = function (k, est) {
        const d = R.domos[k]; if (!d) return;
        const E = EST_LUZ[est] || EST_LUZ.off;
        d.est = est; d.blink = est === "amarilla"; d.pul = est === "off" ? d.pul : 1;
        d.cT = E.c == null ? (est === "on" ? IDENT[k].c : IDENT[k].c) : E.c; d.kT = E.k; d.picT = E.pic;
        if (est === "off") d.cT = IDENT[k].c;
        d.placa.pintar(d.rotulo, est);
    };
    R.setRotulo = function (k, t) { const d = R.domos[k]; if (!d) return; d.rotulo = t || ""; d.placa.pintar(d.rotulo, d.est); };
    R.limpiar = function () { for (let k = 0; k < 3; k++) { R.domos[k].rotulo = ""; R.setLuz(k, "off"); } };
    R.pos = function (nombre) { return R.cuerpo.localToWorld(R.anclas[nombre].clone()); };
    R.tick = function (dt, t, v) {
        const rapido = 1 + (v ? v.exc * 0.8 + v.fiesta * 2 : 0);
        R.pant.tick(dt);
        R.antena.rotation.y += dt * 0.9 * rapido; R.antena.rotation.x = -0.25 + Math.sin(t * 1.3) * 0.06;
        R.puntaAntena.material.color.setHex(Math.sin(t * 6 * rapido) > 0 ? 0xff5a5a : 0x5a1010);
        R.brilloP.material.color.copy(R.pant.col); R.brilloP.material.opacity = 0.35 + 0.15 * Math.sin(t * 3) + (R.pant.objeto ? 0.2 : 0);
        R.leds.forEach(function (l, i) { const on = Math.sin(t * 4 * rapido + i * 0.9) > -0.2; l.material.color.setHex(on ? (i > 3 ? 0xffd43b : 0x37f27a) : 0x0e3a20); });
        R.domos.forEach(function (d, k) {
            d.col.lerp(new THREE.Color(d.cT == null ? IDENT[k].c : d.cT), Math.min(1, dt * 10));
            d.inten = lerp(d.inten, (d.kT == null ? 0.1 : d.kT), Math.min(1, dt * 9));
            const bl = d.blink ? 0.55 + 0.45 * Math.sin(t * 11) : 1, base = d.est === "on" ? 0.12 * Math.sin(t * 3 + k) : 0;
            d.mat.emissive.copy(d.col); d.mat.emissiveIntensity = Math.max(0, (d.inten + base) * bl);
            const viv = d.est === "verde" || d.est === "amarilla" || d.est === "naranja";
            d.mat.color.copy(d.col).lerp(new THREE.Color(viv ? 0x000000 : 0xffffff), viv ? 0.35 : 0.5); d.mat.opacity = lerp(d.mat.opacity, viv ? 1 : 0.62, Math.min(1, dt * 8)); d.mat.envMapIntensity = viv ? 0.25 : 1.8; d.mat.clearcoat = viv ? 0.2 : 1;
            const gs = lerp(d.glow.scale.x, viv ? 4.4 : 3.2, Math.min(1, dt * 8)); d.glow.scale.set(gs, gs, 1);
            d.luz.material.color.copy(d.col); d.luz.material.opacity = clamp(d.inten * 0.38 * bl, 0.04, 0.8);
            d.glow.material.color.copy(d.col); d.glow.material.opacity = clamp((d.inten - 0.2) * 0.38 * bl, 0, d.est === "verde" || d.est === "amarilla" || d.est === "naranja" ? 0.45 : 0.8);
            d.pic.mesh.material.opacity = lerp(d.pic.mesh.material.opacity, d.picT == null ? 0.35 : d.picT, Math.min(1, dt * 8));
            d.pul = Math.max(0, d.pul - dt * 2.8); d.tocado = Math.max(0, d.tocado - dt * 2);
            const e = 1 + d.pul * 0.16 + (d.est === "verde" ? 0.025 * Math.sin(t * 6 + k) : 0);
            d.g.scale.set(e, e, e); d.pic.mesh.position.y = 0.5 + d.pul * 0.07 + (d.est === "on" ? 0.025 * Math.sin(t * 3 + k) : 0);
        });
        const A = R.altavoz; A.pulsa = Math.max(0, A.pulsa - dt);
        A.tapa.position.y = 0.2 - (A.pulsa > 0.4 ? 0.09 : 0);
        A.ondas.forEach(function (o, i) { o.material.opacity = A.pulsa > 0 ? 0.9 * (0.5 + 0.5 * Math.sin(t * 12 - i * 1.3)) : 0; });
        R.onda.material.opacity = Math.max(0, R.onda.material.opacity - dt * 1.4); R.onda.scale.setScalar(R.onda.scale.x + dt * 3.6);
    };
    R.pulsoOnda = function (col) { R.onda.material.color.setHex(col || 0x8dffb8); R.onda.material.opacity = 0.9; R.onda.scale.setScalar(0.5); };
    R.liberar = function () { liberar(raiz); R.pant.tex.dispose(); };
    for (let k = 0; k < 3; k++) { R.domos[k].cT = IDENT[k].c; R.domos[k].kT = 0.1; R.domos[k].picT = 0.35; }
    return R;
}
function texSombra() {
    return unico("sombraBlob", function () {
        const c = lienzo(128, 128), x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "rgba(10,6,30,0.55)"); g.addColorStop(0.6, "rgba(10,6,30,0.25)"); g.addColorStop(1, "rgba(10,6,30,0)");
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return texDe(c, false);
    });
}

// ------------------------------------------------------------------ Rastro, el perrito robot detective

/** Mide ≈ 2,3 de alto con el sombrero; mira hacia +z. API: act(tipo, ms), mirar(v), camina (0..1), tick(dt, t, v). */
export function crearRastro() {
    const raiz = new THREE.Group(), oro = matOro();
    const cAzul = matStd(0x4c6ef5, { roughness: 0.38, metalness: 0.2 }, "rtazul"), cClaro = matStd(0xe3eaff, { roughness: 0.5 }, "rtclaro"), cOsc = matStd(0x2f3f9e, { roughness: 0.5, metalness: 0.2 }, "rtosc");
    const blanca = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }), negra = new THREE.MeshBasicMaterial({ color: 0x14102e });
    const Rt = { raiz: raiz, camina: 0, alegre: 0, act: null, mirarA: null, ojos: [], patas: [], ult: -1 };
    const cuerpoG = new THREE.Group(); cuerpoG.position.y = 1.0; raiz.add(cuerpoG); Rt.cuerpo = cuerpoG;
    const torso = malla(geoEsfera(), cAzul, true, true); torso.scale.set(0.62, 0.52, 0.86); cuerpoG.add(torso);
    const panza = malla(geoEsfera(), cClaro, false, true); panza.scale.set(0.5, 0.4, 0.72); panza.position.set(0, -0.1, 0.1); cuerpoG.add(panza);
    const placaP = malla(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: 0x45e0ff, toneMapped: false }), false, false); placaP.position.set(0, -0.12, 0.8); placaP.rotation.x = -0.25; cuerpoG.add(placaP); Rt.pecho = placaP;
    // cabeza
    const cab = new THREE.Group(); cab.position.set(0, 0.6, 0.78); cuerpoG.add(cab); Rt.cabeza = cab;
    const crane = malla(geoEsfera(), cAzul, true, false); crane.scale.set(0.52, 0.47, 0.5); cab.add(crane);
    const hocico = malla(geoEsfera(), cClaro, true, false); hocico.scale.set(0.3, 0.23, 0.34); hocico.position.set(0, -0.12, 0.4); cab.add(hocico);
    const nariz = malla(geoEsfera(), new THREE.MeshStandardMaterial({ color: 0xff5a5a, emissive: 0xff2a2a, emissiveIntensity: 0.6, roughness: 0.25 }), false, false); nariz.scale.setScalar(0.11); nariz.position.set(0, -0.05, 0.72); cab.add(nariz); Rt.nariz = nariz;
    const sonrisa = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12, Math.PI), negra); sonrisa.position.set(0, -0.18, 0.66); sonrisa.rotation.z = Math.PI; cab.add(sonrisa); Rt.sonrisa = sonrisa;
    [-1, 1].forEach(function (s) {
        const o = new THREE.Group(); o.position.set(s * 0.21, 0.1, 0.38); cab.add(o);
        const b = malla(geoEsfera(), blanca, false, false); b.scale.set(0.17, 0.2, 0.12); o.add(b);
        const p = new THREE.Mesh(geoEsfera(), negra); p.scale.setScalar(0.1); p.position.z = 0.09; o.add(p);
        const br = new THREE.Mesh(geoEsfera(), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); br.scale.setScalar(0.035); br.position.set(0.03, 0.05, 0.1); p.add(br);
        Rt.ojos.push({ g: o, p: p, b: b });
        const oreja = new THREE.Group(); oreja.position.set(s * 0.4, 0.2, -0.02); cab.add(oreja); oreja.rotation.z = s * 0.35;
        const om = malla(geoEsfera(), cOsc, true, false); om.scale.set(0.12, 0.34, 0.2); om.position.y = -0.3; oreja.add(om);
        (Rt.orejas = Rt.orejas || []).push({ g: oreja, s: s });
    });
    // sombrero de detective
    const som = new THREE.Group(); som.position.set(0, 0.42, -0.02); som.rotation.z = 0.1; cab.add(som); Rt.sombrero = som;
    const matSom = matStd(0x8b5a2b, { roughness: 0.7 }, "rtsom");
    const ala = malla(geoCil(28), matSom, true, false); ala.scale.set(0.72, 0.045, 0.62); som.add(ala);
    const copa = malla(new THREE.CylinderGeometry(0.34, 0.4, 0.36, 20), matSom, true, false); copa.position.y = 0.2; som.add(copa);
    const cinta = malla(new THREE.CylinderGeometry(0.405, 0.41, 0.09, 20), matStd(0xc92a2a, { roughness: 0.5 }, "rtcinta"), false, false); cinta.position.y = 0.08; som.add(cinta);
    const hundido = malla(geoCaja(0.1, 0.03, 0.5), matStd(0x6d4520, {}, "rtsom2"), false, false); hundido.position.y = 0.385; som.add(hundido);
    // collar con placa
    const collar = malla(new THREE.TorusGeometry(0.32, 0.045, 6, 20), matStd(0xffd43b, { roughness: 0.35 }, "rtcollar"), false, false); collar.position.set(0, 0.34, 0.62); collar.rotation.x = Math.PI / 2 - 0.5; cuerpoG.add(collar);
    const chapa = malla(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), oro, false, false); chapa.position.set(0, 0.04, 0.9); chapa.rotation.x = Math.PI / 2 - 0.2; cuerpoG.add(chapa);
    // cola articulada con punta luminosa
    const cola = new THREE.Group(); cola.position.set(0, 0.12, -0.82); cuerpoG.add(cola); Rt.cola = cola;
    const c1 = malla(geoEsfera(), cOsc, false, false); c1.scale.set(0.1, 0.1, 0.2); c1.position.set(0, 0.1, -0.12); c1.rotation.x = 0.5; cola.add(c1);
    const c2 = malla(geoEsfera(), cOsc, false, false); c2.scale.set(0.09, 0.09, 0.2); c2.position.set(0, 0.28, -0.3); c2.rotation.x = 0.9; cola.add(c2);
    const c3 = malla(geoEsfera(), new THREE.MeshBasicMaterial({ color: 0x45e0ff, toneMapped: false }), false, false); c3.scale.setScalar(0.13); c3.position.set(0, 0.42, -0.42); cola.add(c3); Rt.puntaCola = c3;
    // patas (delanteras: 0 y 1; traseras: 2 y 3)
    [[-0.32, 0.46], [0.32, 0.46], [-0.32, -0.5], [0.32, -0.5]].forEach(function (p, i) {
        const g = new THREE.Group(); g.position.set(p[0], 0.62, p[1]); raiz.add(g);
        const l = malla(new THREE.CylinderGeometry(0.115, 0.1, 0.5, 10), cAzul, true, false); l.position.y = -0.25; g.add(l);
        const m = malla(geoEsfera(), cClaro, true, false); m.scale.set(0.15, 0.1, 0.2); m.position.set(0, -0.53, 0.05); g.add(m);
        Rt.patas.push({ g: g, i: i });
    });
    // lupa dorada con cristal (la lleva en la pata derecha delantera)
    const lupa = new THREE.Group(); lupa.position.set(0.62, 0.02, 0.62); cuerpoG.add(lupa); Rt.lupa = lupa;
    const mango = malla(new THREE.CylinderGeometry(0.04, 0.05, 0.55, 8), oro, false, false); mango.position.y = -0.1; mango.rotation.z = 0.0; lupa.add(mango);
    const aroL = malla(new THREE.TorusGeometry(0.3, 0.05, 8, 24), oro, true, false); aroL.position.y = 0.4; lupa.add(aroL);
    const cristal = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshPhysicalMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.38, roughness: 0.03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })); cristal.position.y = 0.4; lupa.add(cristal);
    const lupaBrillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xbff4ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); lupaBrillo.scale.set(0.9, 0.9, 1); lupaBrillo.position.set(0, 0.4, 0.05); lupa.add(lupaBrillo); Rt.lupaBrillo = lupaBrillo;
    lupa.rotation.set(-0.5, 0.2, -0.35);
    // signo «?» de duda
    const cq = lienzo(128, 128), xq = cq.getContext("2d"); texto(xq, "?", 64, 70, 110, "#ffffff", "#1f2a6b");
    const sig = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDe(cq), transparent: true, opacity: 0, depthWrite: false })); sig.scale.set(0.8, 0.8, 1); sig.position.set(0.1, 1.25, 0); cab.add(sig); Rt.duda = sig;
    const sombra = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false, toneMapped: false })); sombra.rotation.x = -Math.PI / 2; sombra.scale.set(2.4, 2.8, 1); sombra.position.y = 0.02; raiz.add(sombra);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.2; hit.userData.tag = { tipo: "rastro" }; raiz.add(hit); Rt.hit = hit;

    Rt.acto = function (tipo, ms) { Rt.act = { tipo: tipo, t0: Rt.t || 0, dur: (ms || 1200) / 1000 }; };
    Rt.punta = function () { return Rt.lupa.localToWorld(new THREE.Vector3(0, 0.4, 0.1)); };
    let parpadeo = 3, pT = 0;
    Rt.t = 0;
    Rt.tick = function (dt, t) {
        Rt.t = t;
        const A = Rt.act, u = A ? (t - A.t0) / A.dur : 2, tipo = A && u < 1 ? A.tipo : "";
        if (A && u >= 1) Rt.act = null;
        const alegre = Math.max(Rt.alegre, tipo === "alegre" || tipo === "baila" ? 1 : 0);
        // respiración, balanceo al caminar y saltitos
        const paso = t * 9.5, cam = Rt.camina;
        let y = 1.0 + Math.sin(t * 2.1) * 0.014 + Math.abs(Math.sin(paso)) * 0.05 * cam;
        if (tipo === "baila") y += Math.abs(Math.sin(u * TAU * 4)) * 0.45;
        else if (tipo === "alegre") y += Math.abs(Math.sin(u * TAU * 3)) * 0.22;
        else if (tipo === "salta") y += Math.sin(u * Math.PI) * 0.8;
        cuerpoG.position.y = y;
        cuerpoG.rotation.z = tipo === "baila" ? Math.sin(u * TAU * 4) * 0.2 : Math.sin(paso) * 0.04 * cam;
        raiz.rotation.z = 0;
        if (tipo === "baila") raiz.rotation.y = (Rt.ry0 == null ? 0 : Rt.ry0) + Math.sin(u * TAU * 2) * 0.7; else if (Rt.ry0 != null && !Rt.sigue) raiz.rotation.y = lerp(raiz.rotation.y, Rt.ry0, Math.min(1, dt * 6));
        // patas
        Rt.patas.forEach(function (p, i) {
            let a = Math.sin(paso + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * cam;
            if (tipo === "rasca" && i === 1) a = -1.25 + Math.sin(t * 20) * 0.28;
            if (tipo === "baila") a = Math.sin(u * TAU * 4 + i * 1.6) * 0.5;
            if (tipo === "alegre" && i < 2) a = -0.4 + Math.sin(u * TAU * 3 + i) * 0.35;
            if (tipo === "olfatea") a = i < 2 ? 0.12 : 0;
            p.g.rotation.x = lerp(p.g.rotation.x, a, Math.min(1, dt * 14));
        });
        // cola: lenta en reposo, rapidísima al estar contento
        Rt.cola.rotation.y = Math.sin(t * (2.6 + alegre * 13)) * (0.3 + alegre * 0.55);
        Rt.cola.rotation.z = Math.sin(t * 2) * 0.05; Rt.puntaCola.material.color.setHSL(0.52 + 0.1 * Math.sin(t * 2), 0.9, 0.6);
        // cabeza: mira lo que se le señala; olfatea hacia abajo; ladea al dudar
        let ry = 0, rx = 0, rz = 0;
        if (Rt.mirarA) {
            const l = raiz.worldToLocal(Rt.mirarA.clone()), h = Math.hypot(l.x, l.z) || 1;
            ry = clamp(Math.atan2(l.x, l.z), -1.0, 1.0); rx = clamp(-Math.atan2(l.y - 1.6, h) * 0.8, -0.5, 0.55);
        } else { ry = Math.sin(t * 0.7) * 0.25; }
        let nz = 0.78;
        if (tipo === "olfatea") { rx = 0.55 + Math.sin(u * 40) * 0.08; nz = 0.78 + Math.abs(Math.sin(u * 22)) * 0.09; cuerpoG.rotation.x = 0.1; } else cuerpoG.rotation.x = lerp(cuerpoG.rotation.x, 0, Math.min(1, dt * 8));
        if (tipo === "rasca") { rz = 0.32 + Math.sin(t * 20) * 0.05; rx = 0.1; }
        if (tipo === "alegre" || tipo === "baila") rx = -0.12 + Math.sin(t * 10) * 0.12;
        cab.rotation.set(lerp(cab.rotation.x, rx, Math.min(1, dt * 9)), lerp(cab.rotation.y, ry, Math.min(1, dt * 7)), lerp(cab.rotation.z, rz, Math.min(1, dt * 9)));
        cab.position.z = lerp(cab.position.z, nz, Math.min(1, dt * 12));
        Rt.sombrero.rotation.z = 0.1 + (tipo === "rasca" ? Math.sin(t * 20) * 0.1 : 0) + (alegre ? Math.sin(t * 12) * 0.07 : 0);
        Rt.sombrero.position.y = 0.42 + (alegre ? Math.abs(Math.sin(t * 10)) * 0.05 : 0);
        Rt.orejas.forEach(function (o) { o.g.rotation.z = o.s * (0.35 + Math.sin(t * 2 + o.s) * 0.05 + (alegre ? Math.abs(Math.sin(t * 10)) * 0.3 : 0) + cam * 0.2); });
        Rt.duda.material.opacity = lerp(Rt.duda.material.opacity, tipo === "rasca" ? 1 : 0, Math.min(1, dt * 10));
        Rt.duda.position.y = 1.15 + (tipo === "rasca" ? Math.sin(t * 8) * 0.06 : 0);
        // ojos: pupilas siguen el objetivo; parpadeo
        parpadeo -= dt; if (parpadeo < 0) { parpadeo = 2.5 + Math.random() * 3; pT = 0.16; }
        if (pT > 0) pT -= dt;
        const pe = pT > 0 ? 1 - Math.sin((1 - pT / 0.16) * Math.PI) : 1;
        Rt.ojos.forEach(function (o) {
            let px = 0, py = 0;
            if (Rt.mirarA) { const l = o.g.worldToLocal(Rt.mirarA.clone()), m = Math.hypot(l.x, l.y) || 1; px = clamp(l.x / m, -1, 1) * 0.05; py = clamp(l.y / m, -1, 1) * 0.05; }
            o.p.position.x = lerp(o.p.position.x, px, Math.min(1, dt * 10)); o.p.position.y = lerp(o.p.position.y, py, Math.min(1, dt * 10));
            o.b.scale.y = 0.2 * Math.max(0.1, pe);
        });
        // lupa: brilla y se mece
        Rt.lupa.rotation.z = -0.35 + Math.sin(t * 1.6) * 0.07 + (tipo === "olfatea" ? Math.sin(u * 20) * 0.12 : 0);
        Rt.lupaBrillo.material.opacity = 0.28 + 0.14 * Math.sin(t * 3) + (tipo === "olfatea" ? 0.3 : 0);
        Rt.nariz.material.emissiveIntensity = 0.5 + 0.35 * Math.sin(t * 5) + (tipo === "olfatea" ? 0.5 : 0);
        Rt.pecho.material.color.setHSL(0.5 + 0.08 * Math.sin(t * 2), 0.9, 0.6);
    };
    Rt.liberar = function () { liberar(raiz); };
    return Rt;
}

// ------------------------------------------------------------------ tarjeta de la bandeja (marco de color con volumen, nombre y brillo)

export const COLORES_TARJETA = [0x4dabf7, 0xf06595, 0x22b8cf, 0x9775fa];
/** Tarjeta en unidades de 1 de ancho × 1,12 de alto, de pie (la base en y = 0.06), inclinada hacia atrás. */
export function crearTarjeta(color, nombre) {
    const raiz = new THREE.Group(), g = new THREE.Group(); raiz.add(g); g.rotation.x = -0.17;
    const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.3, metalness: 0.15, emissive: color, emissiveIntensity: 0.14 });
    const marco = malla(geoCajaR(1.02, 1.14, 0.14, 0.14), mat, true, true); marco.position.set(0, 0.57, 0); g.add(marco);
    const panel = new THREE.Mesh(geoPlano(), new THREE.MeshStandardMaterial({ map: texPanelTarjeta(), roughness: 0.7, emissive: 0xffffff, emissiveMap: texPanelTarjeta(), emissiveIntensity: 0.25 }));
    panel.scale.set(0.86, 0.72, 1); panel.position.set(0, 0.67, 0.075); g.add(panel);
    const placa = crearTextoPlano(0.9, 0.2, 480, 107, function (x, w, h, t) {
        x.fillStyle = "#fff8e0"; rr(x, 2, 2, w - 4, h - 4, 30); x.fill(); x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 5; rr(x, 2, 2, w - 4, h - 4, 30); x.stroke();
        texto(x, t, w / 2, h / 2 + 3, 58, "#26397a", null, w - 40);
    });
    placa.pintar(nombre || ""); placa.mesh.position.set(0, 0.2, 0.082); g.add(placa.mesh);
    const oro = matOro();
    [[-0.43, 1.05], [0.43, 1.05], [-0.43, 0.1], [0.43, 0.1]].forEach(function (p) { const t = malla(geoEsfera(), oro, false, false); t.scale.setScalar(0.035); t.position.set(p[0], p[1], 0.08); g.add(t); });
    const brillo = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texRayoDiag(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); brillo.scale.set(0.5, 1.0, 1); brillo.position.set(0, 0.57, 0.09); g.add(brillo);
    const pie = malla(geoCaja(0.5, 0.06, 0.4), matStd(0x3a2a5a, {}, "tpie"), true, true); pie.position.set(0, 0.06, -0.16); raiz.add(pie);
    const hit = new THREE.Mesh(geoCaja(1.04, 1.16, 0.4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(0, 0.57, 0.05); g.add(hit);
    return { raiz: raiz, g: g, marco: marco, mat: mat, brillo: brillo, hit: hit, placa: placa, liberar: function () { liberar(raiz); } };
}
function texPanelTarjeta() {
    return unico("panelTarjeta", function () {
        const c = lienzo(128, 128), x = c.getContext("2d"), g = x.createRadialGradient(64, 56, 4, 64, 64, 92);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#eef4ff"); g.addColorStop(1, "#c9d8ff"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        x.fillStyle = "rgba(100,130,220,0.10)"; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { x.beginPath(); x.arc(8 + i * 14, 8 + j * 14, 1.8, 0, TAU); x.fill(); }
        return texDe(c, true);
    });
}
function texRayoDiag() {
    return unico("rayoDiag", function () {
        const c = lienzo(64, 128), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 64, 0);
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,0.95)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 128);
        return texDe(c, false);
    });
}

// ------------------------------------------------------------------ insignia: placa de detective (estrella dorada)

export function crearInsignia() {
    const raiz = new THREE.Group(), oro = matOro();
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.26 : 0.6; if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }); g.translate(0, 0, -0.04); g.userData = { compartido: true };
    const estrella = malla(g, oro, false, false); raiz.add(estrella);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5, b = malla(geoEsfera(), oro, false, false); b.scale.setScalar(0.07); b.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0); raiz.add(b); }
    const disco = malla(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 18), matStd(COL.marino, { roughness: 0.4 }, "insdisco"), false, false); disco.rotation.x = Math.PI / 2; disco.position.z = 0.09; raiz.add(disco);
    const lente = malla(new THREE.TorusGeometry(0.075, 0.025, 6, 14), new THREE.MeshBasicMaterial({ color: 0x45e0ff, toneMapped: false }), false, false); lente.position.set(-0.02, 0.02, 0.13); raiz.add(lente);
    const mango = malla(geoCaja(0.025, 0.1, 0.025), new THREE.MeshBasicMaterial({ color: 0x45e0ff, toneMapped: false }), false, false); mango.position.set(0.045, -0.06, 0.13); mango.rotation.z = 0.8; raiz.add(mango);
    return raiz;
}

// ------------------------------------------------------------------ brazos de dibujo animado (el objeto abraza la pantalla)

/** Dos bracitos con guantes blancos; origen en el centro del cuerpo, `ancho` = medio ancho del objeto. Cada brazo es un grupo que gira en el hombro. */
export function crearBrazos() {
    const raiz = new THREE.Group(), cGuante = matStd(0xffffff, { roughness: 0.4 }, "guante"), cBrazo = matStd(0x4c6ef5, { roughness: 0.4 }, "brazo");
    const brazos = [];
    [-1, 1].forEach(function (s) {
        const hombro = new THREE.Group(); raiz.add(hombro);
        const b1 = malla(new THREE.CylinderGeometry(0.07, 0.08, 1, 8), cBrazo, false, false); b1.position.y = 0.5; hombro.add(b1);
        const mano = malla(geoEsfera(), cGuante, false, false); mano.scale.set(0.22, 0.26, 0.14); mano.position.y = 1.02; hombro.add(mano);
        [-1, 0, 1].forEach(function (d) { const dedo = malla(geoEsfera(), cGuante, false, false); dedo.scale.setScalar(0.065); dedo.position.set(d * 0.11, 1.26 - Math.abs(d) * 0.04, 0); hombro.add(dedo); });
        brazos.push({ g: hombro, s: s, largo: b1, mano: mano });
    });
    return { raiz: raiz, brazos: brazos };
}

// ------------------------------------------------------------------ botones y perilla del mando

/** Botón de arcade grande: base dorada, tapa de color con glifo. glifo: "izq" | "der" | "baja" | "escanear". Radio R. */
export function crearBotonArc(R, color, glifo, rotulo) {
    const raiz = new THREE.Group(), oro = matOro(), inc = new THREE.Group(); raiz.add(inc); inc.rotation.x = 0.55;
    const base = malla(new THREE.CylinderGeometry(R * 1.16, R * 1.22, 0.18, 28), oro, true, true); base.position.y = 0.09; inc.add(base);
    const tapa = new THREE.Group(); tapa.position.y = 0.18; inc.add(tapa);
    const mat = new THREE.MeshStandardMaterial({ color: color, roughness: 0.22, metalness: 0.1, emissive: color, emissiveIntensity: 0.3 });
    const cuerpo = malla(new THREE.CylinderGeometry(R * 0.96, R, 0.32, 28), mat, true, false); cuerpo.position.y = 0.16; tapa.add(cuerpo);
    const cara = crearTextoPlano(R * 1.8, R * 1.8, 256, 256, function (x, w) {
        x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); x.fill();
        x.fillStyle = "#ffffff"; x.strokeStyle = "rgba(0,0,0,0.45)"; x.lineWidth = 12; x.lineJoin = "round";
        const flecha = function (dir) { x.save(); x.translate(w / 2, rotulo ? w * 0.4 : w / 2); x.rotate(dir); x.beginPath(); x.moveTo(-70, -34); x.lineTo(8, -34); x.lineTo(8, -70); x.lineTo(78, 0); x.lineTo(8, 70); x.lineTo(8, 34); x.lineTo(-70, 34); x.closePath(); x.stroke(); x.fill(); x.restore(); };
        if (glifo === "izq") flecha(Math.PI); else if (glifo === "der") flecha(0); else if (glifo === "baja") flecha(Math.PI / 2);
        else if (glifo === "escanear") { x.beginPath(); x.arc(w / 2, w * 0.4, 52, 0, TAU); x.stroke(); x.fillStyle = "rgba(255,255,255,0.35)"; x.fill(); x.strokeStyle = "#ffffff"; x.lineWidth = 9; x.beginPath(); x.arc(w / 2, w * 0.4, 52, 0, TAU); x.stroke(); x.beginPath(); x.arc(w / 2, w * 0.4, 24, 0, TAU); x.stroke(); x.fillStyle = "#ffffff"; x.beginPath(); x.arc(w / 2, w * 0.4, 8, 0, TAU); x.fill(); }
        if (rotulo) texto(x, rotulo, w / 2, w * 0.8, rotulo.length > 6 ? 40 : 46, "#ffffff", "rgba(0,0,0,0.6)", w - 30);
    });
    cara.pintar(); cara.mesh.rotation.x = -Math.PI / 2; cara.mesh.position.y = 0.335; tapa.add(cara.mesh);
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); brillo.scale.set(R * 4.2, R * 4.2, 1); brillo.position.y = 0.4; inc.add(brillo);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.35, R * 1.35, 0.9, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.3; inc.add(hit);
    const B = { raiz: raiz, tapa: tapa, hit: hit, mat: mat, brillo: brillo, pres: 0, R: R };
    B.tick = function (dt, t, activo) {
        B.pres = Math.max(0, B.pres - dt * 4);
        tapa.position.y = 0.18 - Math.sin(Math.min(1, B.pres) * Math.PI * 0.5) * 0.15;
        mat.emissiveIntensity = 0.3 + (activo ? 0.25 * (0.5 + 0.5 * Math.sin(t * 5)) : 0) + B.pres * 0.6;
        brillo.material.opacity = 0.2 + (activo ? 0.2 * (0.5 + 0.5 * Math.sin(t * 5)) : 0) + B.pres * 0.4;
    };
    return B;
}

/** Perilla grande: plato con marcas, rueda estriada que gira y un indicador. `giro` es el grupo que rota. */
export function crearPerilla(R) {
    const raiz = new THREE.Group(), oro = matOro(), inc = new THREE.Group(); raiz.add(inc); inc.rotation.x = 0.55;
    const plato = malla(new THREE.CylinderGeometry(R * 1.5, R * 1.58, 0.2, 32), matStd(COL.marinoOsc, { roughness: 0.45, metalness: 0.3 }, "plato"), true, true); plato.position.y = 0.1; inc.add(plato);
    const aroP = malla(new THREE.TorusGeometry(R * 1.5, 0.06, 6, 32), oro, false, false); aroP.rotation.x = Math.PI / 2; aroP.position.y = 0.2; inc.add(aroP);
    const marcas = new THREE.Group(); marcas.position.y = 0.21; inc.add(marcas);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const m = malla(geoCaja(0.16, 0.05, 0.38), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), false, false); m.position.set(Math.sin(a) * R * 1.3, 0, Math.cos(a) * R * 1.3); m.rotation.y = a; marcas.add(m); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; const m = malla(geoCaja(0.05, 0.03, 0.12), new THREE.MeshBasicMaterial({ color: 0x8aa0e8, toneMapped: false }), false, false); m.position.set(Math.sin(a) * R * 1.3, 0, Math.cos(a) * R * 1.3); m.rotation.y = a; marcas.add(m); }
    const giro = new THREE.Group(); giro.position.y = 0.2; inc.add(giro);
    const rueda = malla(new THREE.CylinderGeometry(R, R * 1.04, 0.5, 28), new THREE.MeshStandardMaterial({ color: 0xff7a59, roughness: 0.3, metalness: 0.2, emissive: 0xff4d2e, emissiveIntensity: 0.2 }), true, false); rueda.position.y = 0.25; giro.add(rueda);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, e = malla(geoCaja(0.12, 0.5, 0.1), matStd(0xd9480f, { roughness: 0.4 }, "estria"), false, false); e.position.set(Math.sin(a) * R * 1.0, 0.25, Math.cos(a) * R * 1.0); e.rotation.y = a; giro.add(e); }
    const tope = malla(new THREE.CylinderGeometry(R * 0.78, R * 0.78, 0.06, 24), matStd(0xffa94d, { roughness: 0.25, metalness: 0.2 }, "tope"), false, false); tope.position.y = 0.53; giro.add(tope);
    const ind = malla(geoCaja(0.2, 0.06, R * 0.95), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), false, false); ind.position.set(0, 0.58, -R * 0.42); giro.add(ind);
    const punta = malla(new THREE.ConeGeometry(0.17, 0.3, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), false, false); punta.rotation.x = -Math.PI / 2; punta.position.set(0, 0.58, -R * 0.95); giro.add(punta);
    const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrillo(), color: 0xffa94d, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); brillo.scale.set(R * 5, R * 5, 1); brillo.position.y = 0.5; inc.add(brillo);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.7, R * 1.7, 1, 14), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.4; inc.add(hit);
    return { raiz: raiz, giro: giro, hit: hit, brillo: brillo, R: R, inc: inc };
}

// ------------------------------------------------------------------ la garra de la vitrina

/** Carro sobre el riel con cable y pinza de 3 dedos. Origen en el carro; `setBajada(h)` alarga el cable; `setAbre(v)` abre (1) o cierra (0) los dedos. */
export function crearGarra() {
    const raiz = new THREE.Group(), acero = matStd(0xc9d3ea, { roughness: 0.3, metalness: 0.8 }, "gacero"), rojo = matStd(0xe03131, { roughness: 0.35, metalness: 0.2 }, "grojo");
    const carro = malla(geoCajaR(1.2, 0.5, 0.9, 0.12), rojo, true, false); raiz.add(carro);
    [[-0.45, 1], [0.45, 1]].forEach(function (p) { const r = malla(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), matStd(0x333b55, {}, "grueda"), false, false); r.rotation.z = Math.PI / 2; r.position.set(p[0], 0.3, 0); raiz.add(r); });
    const cable = malla(geoCil(8), acero, false, false); cable.scale.set(0.05, 1, 0.05); raiz.add(cable);
    const cabeza = new THREE.Group(); raiz.add(cabeza);
    const disco = malla(new THREE.CylinderGeometry(0.34, 0.42, 0.3, 16), rojo, true, false); cabeza.add(disco);
    const lamp = new THREE.Mesh(geoEsfera(), new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false })); lamp.scale.setScalar(0.08); lamp.position.set(0, 0.1, 0.4); cabeza.add(lamp);
    const dedos = [];
    for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3, piv = new THREE.Group(); piv.position.set(Math.sin(a) * 0.34, -0.1, Math.cos(a) * 0.34); piv.rotation.y = a; cabeza.add(piv);
        const d1 = malla(geoCaja(0.13, 0.6, 0.1), acero, true, false); d1.position.y = -0.3; piv.add(d1);
        const d2 = new THREE.Group(); d2.position.y = -0.6; piv.add(d2);
        const d3 = malla(geoCaja(0.13, 0.42, 0.1), acero, true, false); d3.position.y = -0.2; d2.add(d3);
        dedos.push({ piv: piv, d2: d2 });
    }
    const G = { raiz: raiz, cabeza: cabeza, dedos: dedos, bajada: 0, abre: 1 };
    G.setBajada = function (h) { G.bajada = h; cabeza.position.y = -0.55 - h; cable.scale.y = 0.55 + h; cable.position.y = -(0.55 + h) / 2; };
    G.setAbre = function (v) { G.abre = v; dedos.forEach(function (d) { d.piv.rotation.x = lerp(0.42, -0.5, v); d.d2.rotation.x = lerp(0.65, -0.2, v); }); };
    G.setBajada(0); G.setAbre(1);
    G.punta = function () { return cabeza.localToWorld(new THREE.Vector3(0, -0.8, 0)); };
    return G;
}

// ------------------------------------------------------------------ huella de patita (decal)

export function texPisada() {
    return unico("texPisada", function () {
        const c = lienzo(128, 128), x = c.getContext("2d");
        const formas = [[64, 82, 31, 27, 0], [28, 46, 11, 15, -0.5], [48, 28, 11, 15, -0.15], [80, 28, 11, 15, 0.15], [100, 46, 11, 15, 0.5]];
        x.fillStyle = "#1c1233"; formas.forEach(function (d) { x.beginPath(); x.ellipse(d[0], d[1], d[2] + 6, d[3] + 6, d[4], 0, TAU); x.fill(); });
        x.fillStyle = "#ffffff"; formas.forEach(function (d) { x.beginPath(); x.ellipse(d[0], d[1], d[2], d[3], d[4], 0, TAU); x.fill(); });
        return texDe(c, false);
    });
}
/** Huella plana (en el plano XZ, y = 0.04) de color; se enciende con `luz` (0 a 1). */
export function crearPisada(color) {
    const m = new THREE.Mesh(geoPlano(), new THREE.MeshBasicMaterial({ map: texPisada(), color: color, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.scale.set(0.8, 0.8, 1); m.renderOrder = 2;
    return m;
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
