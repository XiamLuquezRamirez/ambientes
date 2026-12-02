/**
 * GraficosCorteza — los dibujos de «¡La Corteza de Árbol!» (window.GraficosCorteza): todo SVG propio rasterizado a
 * lienzos antes de montar la escena. La corteza grande del escáner se dibuja A PARTIR de sus grietas (las mismas
 * líneas que sigue el dedo), así lo que se ilumina cae siempre dentro del canal. Lo mismo la pluma de la demo.
 * Además: partículas (aserrín, hojitas, polvo), íconos SUAVE / ÁSPERO, crayón, hoja de calco, hormiga, musgo,
 * copo de algodón y la medalla del explorador. Las demás muestras vienen de objetos.js (ObjetosTextura).
 *
 *   preparar()       → Promise: rasteriza todo una sola vez.
 *   lienzo(clave)    → canvas (con __escala) o null.   claves() → lista de claves.
 *   grietas(clave)   → {w, h, lineas: [[{x, y}…]…]} en píxeles del dibujo (sin escala) para "cortezaGrande" y "plumaGrande".
 *   relieve(clase)   → canvas 256 × 256 repetible: el relieve que deja el crayón al calcar.
 */
(function (global) {
    "use strict";

    var cache = {};
    var listo = null;

    // ------------------------------------------------------------------ ayudantes SVG

    function svg(w, h, cuerpo, defs) {
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + " " + h + '" width="' + w + '" height="' + h + '">' +
            (defs ? "<defs>" + defs + "</defs>" : "") + cuerpo + "</svg>";
    }
    function azar(s) {
        s = (s * 2654435761) >>> 0;
        return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    }
    function f1(n) { return (Math.round(n * 10) / 10).toString(); }
    function lin(id, c0, c1, horizontal) {
        return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
            '<stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient>';
    }
    function rad(id, c0, c1, cx, cy) {
        return '<radialGradient id="' + id + '" cx="' + (cx || 0.38) + '" cy="' + (cy || 0.32) + '" r="0.75"><stop offset="0" stop-color="' + c0 + '"/><stop offset="1" stop-color="' + c1 + '"/></radialGradient>';
    }
    /** Polilínea suave (Catmull-Rom → Bézier) por los puntos. */
    function curva(pts) {
        if (!pts.length) return "";
        var d = "M" + f1(pts[0].x) + " " + f1(pts[0].y);
        for (var i = 0; i < pts.length - 1; i++) {
            var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
            d += " C" + f1(p1.x + (p2.x - p0.x) / 6) + " " + f1(p1.y + (p2.y - p0.y) / 6) + " " + f1(p2.x - (p3.x - p1.x) / 6) + " " + f1(p2.y - (p3.y - p1.y) / 6) + " " + f1(p2.x) + " " + f1(p2.y);
        }
        return d;
    }
    /** Muestras de la curva anterior (para que la escena ilumine exactamente por donde pasa el canal). */
    function muestrear(pts, n) {
        var out = [];
        for (var i = 0; i < pts.length - 1; i++) {
            var p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
            var c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
            for (var k = 0; k < n; k++) {
                var t = k / n, u = 1 - t;
                out.push({ x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x, y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y });
            }
        }
        out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
        return out;
    }

    // ------------------------------------------------------------------ partículas (blancas: la escena las tiñe)

    function punto() { return svg(16, 16, '<circle cx="8" cy="8" r="7" fill="#fff"/>'); }
    function chispa() { return svg(40, 40, '<path d="M20 0 L23 17 L40 20 L23 23 L20 40 L17 23 L0 20 L17 17 Z" fill="#fff"/>'); }
    function estrella() {
        var p = "", i;
        for (i = 0; i < 10; i++) {
            var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22;
            p += (i ? "L" : "M") + f1(24 + Math.cos(a) * r) + " " + f1(24 + Math.sin(a) * r);
        }
        return svg(48, 48, '<path d="' + p + 'Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>');
    }
    /** Astillita de corteza. */
    function aserrin() { return svg(24, 18, '<path d="M2 9 L7 2 L17 3 L22 8 L18 15 L8 16 Z" fill="#fff"/><path d="M6 6 L15 6" stroke="#000" stroke-opacity="0.18" stroke-width="2"/>'); }
    /** Hojita con nervio (blanca, la escena la tiñe de verde, amarillo u ocre). */
    function hoja() {
        return svg(40, 28, '<path d="M2 14 C10 0 30 0 38 14 C30 28 10 28 2 14 Z" fill="#fff"/><path d="M4 14 L36 14 M14 14 L20 7 M22 14 L28 8 M14 14 L20 21 M22 14 L28 20" stroke="#000" stroke-opacity="0.2" stroke-width="1.6" fill="none"/>');
    }
    function mota() { return svg(48, 40, '<g fill="#fff"><circle cx="16" cy="24" r="12"/><circle cx="30" cy="22" r="13"/><circle cx="24" cy="13" r="11"/></g>'); }
    function aro() { return svg(120, 120, '<circle cx="60" cy="60" r="52" fill="none" stroke="#fff" stroke-width="7"/>'); }
    function resplandor() {
        return svg(200, 200, '<circle cx="100" cy="100" r="100" fill="url(#rs)"/>',
            '<radialGradient id="rs"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>');
    }
    function sombraSuelo() {
        return svg(220, 60, '<ellipse cx="110" cy="30" rx="108" ry="28" fill="url(#ss)"/>',
            '<radialGradient id="ss"><stop offset="0" stop-color="#000" stop-opacity="0.45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>');
    }

    // ------------------------------------------------------------------ íconos de SUAVE y ÁSPERO

    function icoSuave() {
        // nube-almohadón con plumita
        return svg(120, 100,
            '<path d="M22 70 C6 70 6 46 24 44 C24 24 50 18 60 32 C70 16 98 22 96 44 C114 46 112 70 96 70 Z" fill="#fff0f6" stroke="#c2255c" stroke-width="5" stroke-linejoin="round"/>' +
            '<path d="M40 60 C54 40 74 38 86 30" fill="none" stroke="#f783ac" stroke-width="5" stroke-linecap="round"/>' +
            '<path d="M52 52 l-6 -8 M62 46 l-5 -9 M72 41 l-3 -9" stroke="#f783ac" stroke-width="3" stroke-linecap="round"/>');
    }
    function icoAspero() {
        // trozo de corteza con grietas y una hojita
        var c = '<path d="M18 20 Q40 10 62 16 Q86 8 104 20 Q110 50 104 82 Q80 92 60 86 Q36 94 16 84 Q10 52 18 20 Z" fill="url(#ia)" stroke="#3b2414" stroke-width="5" stroke-linejoin="round"/>';
        [[34, 20, 86], [58, 18, 88], [84, 18, 84]].forEach(function (g, i) {
            c += '<path d="M' + g[0] + " " + g[1] + " q" + (i % 2 ? 7 : -7) + " 18 0 34 q" + (i % 2 ? -7 : 7) + " 18 0 " + (g[2] - g[1] - 34) + '" fill="none" stroke="#1f120a" stroke-width="6" stroke-linecap="round"/>';
        });
        c += '<path d="M84 28 C96 14 112 18 114 26 C104 36 92 36 84 28 Z" fill="#69db7c" stroke="#2b8a3e" stroke-width="3"/>';
        return svg(120, 100, c, lin("ia", "#a47148", "#5c3a1c"));
    }

    // ------------------------------------------------------------------ la corteza grande del escáner (540 × 360)

    /** Las cinco grietas principales (píxeles del dibujo): son las trayectorias que sigue el dedo. */
    var GRIETAS_CORTEZA = [
        [{ x: 92, y: 52 }, { x: 108, y: 112 }, { x: 88, y: 178 }, { x: 112, y: 246 }, { x: 98, y: 308 }],
        [{ x: 190, y: 40 }, { x: 174, y: 106 }, { x: 198, y: 172 }, { x: 180, y: 240 }, { x: 202, y: 316 }],
        [{ x: 284, y: 36 }, { x: 302, y: 98 }, { x: 280, y: 164 }, { x: 300, y: 232 }, { x: 282, y: 320 }],
        [{ x: 380, y: 42 }, { x: 364, y: 116 }, { x: 390, y: 186 }, { x: 372, y: 254 }, { x: 392, y: 314 }],
        [{ x: 466, y: 64 }, { x: 478, y: 128 }, { x: 458, y: 196 }, { x: 474, y: 276 }]
    ];
    function cortezaGrande() {
        var W = 540, H = 360, r = azar(41), c = "", i, k;
        var defs = lin("cg", "#9a6b43", "#4a2e19") + lin("cp", "#b8885c", "#6e4a2c") + rad("mu", "#c0eb75", "#5c940d", 0.4, 0.3) +
            '<filter id="sb" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter>' +
            '<path id="borde" d="' + borde() + '"/><clipPath id="cc"><use href="#borde"/></clipPath>';
        function borde() {
            // borde irregular, como un trozo arrancado del tronco
            var p = [], n = 34;
            for (var j = 0; j < n; j++) {
                var a = j / n * Math.PI * 2, rx = 258 + (r() - 0.5) * 16, ry = 168 + (r() - 0.5) * 14;
                var x = 270 + Math.cos(a) * rx * (Math.abs(Math.cos(a)) > 0.7 ? 1 : 1.02), y = 180 + Math.sin(a) * ry;
                // esquinas casi rectas: la corteza es una placa
                x = 270 + Math.sign(Math.cos(a)) * Math.min(Math.abs(x - 270), 252 + r() * 12);
                y = 180 + Math.sign(Math.sin(a)) * Math.min(Math.abs(y - 180), 160 + r() * 10);
                p.push({ x: x, y: y });
            }
            return curva(p.concat([p[0]])) + " Z";
        }
        // volumen: sombra de la placa y canto inferior más oscuro
        c += '<g transform="translate(6 12)" opacity="0.45" filter="url(#sb)"><use href="#borde" fill="#000"/></g>';
        c += '<use href="#borde" fill="#3b2414" transform="translate(0 9)"/>';
        c += '<use href="#borde" fill="url(#cg)" stroke="#2b1a0e" stroke-width="6"/>';
        c += '<g clip-path="url(#cc)">';
        // placas de corteza entre las grietas: cada una abombada, con su luz arriba y grietas finas
        var xs = [0, 100, 190, 292, 380, 470, 540];
        for (i = 0; i < xs.length - 1; i++) {
            var x0 = xs[i] + 10, x1 = xs[i + 1] - 10;
            for (var y = -r() * 50; y < H; ) {
                var h = 70 + r() * 80, w = x1 - x0, ix = x0 + (r() - 0.5) * 8;
                // placa irregular, más alta que ancha, abombada (luz arriba a la izquierda, sombra abajo)
                var pl = "M" + f1(ix + 6) + " " + f1(y + 4) + " Q" + f1(ix + w / 2) + " " + f1(y - 4 + r() * 6) + " " + f1(ix + w - 4) + " " + f1(y + 6) +
                    " Q" + f1(ix + w + 4) + " " + f1(y + h / 2) + " " + f1(ix + w - 6) + " " + f1(y + h - 4) +
                    " Q" + f1(ix + w / 2) + " " + f1(y + h + 4) + " " + f1(ix + 4) + " " + f1(y + h - 6) +
                    " Q" + f1(ix - 4) + " " + f1(y + h / 2) + " " + f1(ix + 6) + " " + f1(y + 4) + " Z";
                c += '<path d="' + pl + '" fill="#2b1a0e" opacity="0.5" transform="translate(2 5)"/>';
                c += '<path d="' + pl + '" fill="url(#cp)" opacity="' + f1(0.6 + r() * 0.35) + '"/>';
                c += '<path d="M' + f1(ix + 10) + " " + f1(y + 10) + " Q" + f1(ix + w / 2) + " " + f1(y + 4) + " " + f1(ix + w - 10) + " " + f1(y + 10) + '" stroke="#e2bf8f" stroke-width="3" fill="none" opacity="0.5" stroke-linecap="round"/>';
                c += '<path d="M' + f1(ix + 8) + " " + f1(y + 14) + " Q" + f1(ix + 3) + " " + f1(y + h / 2) + " " + f1(ix + 8) + " " + f1(y + h - 12) + '" stroke="#d4a373" stroke-width="2.5" fill="none" opacity="0.45" stroke-linecap="round"/>';
                // grietitas cortas (decoración, no se trazan)
                if (r() < 0.7) {
                    var gy = y + h * (0.3 + r() * 0.4), gx = ix + r() * w * 0.4;
                    c += '<path d="M' + f1(gx) + " " + f1(gy) + " l" + f1(10 + r() * 14) + " " + f1((r() - 0.5) * 10) + " l" + f1(8 + r() * 12) + " " + f1((r() - 0.5) * 10) + '" stroke="#2b1a0e" stroke-width="' + f1(2 + r() * 2) + '" fill="none" stroke-linecap="round" opacity="0.75"/>';
                }
                y += h + 4 + r() * 8;
            }
        }
        // vetas finas verticales
        for (i = 0; i < 40; i++) {
            var vx = r() * W, vy = r() * H, l = 30 + r() * 60;
            c += '<path d="M' + f1(vx) + " " + f1(vy) + " q" + f1((r() - 0.5) * 10) + " " + f1(l / 2) + " " + f1((r() - 0.5) * 6) + " " + f1(l) + '" stroke="' + (r() < 0.5 ? "#3b2414" : "#d4a373") + '" stroke-width="' + f1(1 + r() * 1.6) + '" fill="none" opacity="0.5" stroke-linecap="round"/>';
        }
        // grietas profundas (las que se siguen): sombra ancha, fondo negro y luz en el borde derecho
        GRIETAS_CORTEZA.forEach(function (g) {
            var d = curva(g);
            c += '<path d="' + d + '" stroke="#24150a" stroke-width="30" fill="none" stroke-linecap="round" opacity="0.35"/>';
            c += '<path d="' + d + '" stroke="#1a0e05" stroke-width="18" fill="none" stroke-linecap="round"/>';
            c += '<path d="' + d + '" stroke="#0b0602" stroke-width="8" fill="none" stroke-linecap="round"/>';
            c += '<path d="' + d + '" stroke="#e0b07a" stroke-width="3" fill="none" stroke-linecap="round" transform="translate(9 0)" opacity="0.65"/>';
            c += '<path d="' + d + '" stroke="#5c3a1c" stroke-width="3" fill="none" stroke-linecap="round" transform="translate(-8 1)" opacity="0.8"/>';
            // ramitas de la grieta
            for (k = 1; k < g.length - 1; k++) {
                var p = g[k], s = r() < 0.5 ? -1 : 1;
                c += '<path d="M' + f1(p.x) + " " + f1(p.y) + " q" + f1(s * 14) + " " + f1(6 + r() * 6) + " " + f1(s * (26 + r() * 14)) + " " + f1(4 + r() * 10) + '" stroke="#140a03" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.85"/>';
            }
        });
        // nudo de la madera
        c += '<ellipse cx="236" cy="268" rx="22" ry="14" fill="#5c3a1c" stroke="#24150a" stroke-width="4"/><ellipse cx="236" cy="266" rx="10" ry="6" fill="#2b1a0e"/>';
        // musgo y liquen
        [[40, 300, 26], [150, 26, 18], [520, 190, 22], [430, 340, 16]].forEach(function (m) {
            c += '<g fill="url(#mu)"><circle cx="' + m[0] + '" cy="' + m[1] + '" r="' + m[2] + '"/><circle cx="' + (m[0] + m[2] * 0.8) + '" cy="' + (m[1] + 4) + '" r="' + f1(m[2] * 0.7) + '"/><circle cx="' + (m[0] - m[2] * 0.7) + '" cy="' + (m[1] + 5) + '" r="' + f1(m[2] * 0.6) + '"/></g>';
        });
        for (i = 0; i < 18; i++) c += '<circle cx="' + f1(r() * W) + '" cy="' + f1(r() * H) + '" r="' + f1(2 + r() * 4) + '" fill="#e9fac8" opacity="0.55"/>';
        c += "</g>";
        // brillo general arriba a la izquierda (volumen)
        c += '<path d="M40 40 Q 140 14 250 22" stroke="#f3d5a8" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.4"/>';
        return svg(W, H, c, defs);
    }

    // ------------------------------------------------------------------ la pluma grande de la demo (520 × 300)

    var RAQUIS = [{ x: 40, y: 262 }, { x: 150, y: 196 }, { x: 270, y: 138 }, { x: 390, y: 86 }, { x: 488, y: 50 }];
    var GRIETAS_PLUMA = [
        RAQUIS,
        [{ x: 226, y: 158 }, { x: 214, y: 110 }, { x: 222, y: 60 }],
        [{ x: 330, y: 112 }, { x: 352, y: 156 }, { x: 382, y: 196 }]
    ];
    function plumaGrande() {
        var c = "", i, m = muestrear(RAQUIS, 12);
        var defs = lin("pg", "#ffdeeb", "#b197fc", true);
        // vexilos: contorno alrededor del raquis
        var sup = [], inf = [];
        m.forEach(function (p, j) {
            var t = j / (m.length - 1), anc = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 110 + 6;
            var q = m[Math.min(m.length - 1, j + 1)], o = m[Math.max(0, j - 1)], dx = q.x - o.x, dy = q.y - o.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
            var nx = -dy / L, ny = dx / L;
            sup.push({ x: p.x + nx * anc, y: p.y + ny * anc });
            inf.push({ x: p.x - nx * anc * 0.85, y: p.y - ny * anc * 0.85 });
        });
        var contorno = curva(sup) + " L" + inf.slice().reverse().map(function (p) { return f1(p.x) + " " + f1(p.y); }).join(" L") + " Z";
        c += '<path d="' + contorno + '" fill="#5f3dc4" opacity="0.25" transform="translate(6 10)"/>';
        c += '<path d="' + contorno + '" fill="url(#pg)" stroke="#7048e8" stroke-width="4" stroke-linejoin="round"/>';
        // barbas: líneas finas que salen del raquis
        for (i = 2; i < m.length - 2; i += 2) {
            var p = m[i], s2 = sup[i], s3 = inf[i];
            c += '<path d="M' + f1(p.x) + " " + f1(p.y) + " Q" + f1((p.x + s2.x) / 2 - 10) + " " + f1((p.y + s2.y) / 2) + " " + f1(s2.x - 14) + " " + f1(s2.y + 4) + '" stroke="#fff" stroke-width="2.4" fill="none" opacity="0.75"/>';
            c += '<path d="M' + f1(p.x) + " " + f1(p.y) + " Q" + f1((p.x + s3.x) / 2 + 10) + " " + f1((p.y + s3.y) / 2) + " " + f1(s3.x + 14) + " " + f1(s3.y - 4) + '" stroke="#fff" stroke-width="2.4" fill="none" opacity="0.75"/>';
        }
        GRIETAS_PLUMA.forEach(function (g, j) { c += '<path d="' + curva(g) + '" stroke="' + (j ? "#e5dbff" : "#f8f0fc") + '" stroke-width="' + (j ? 7 : 10) + '" fill="none" stroke-linecap="round"/>'; });
        // plumón suelto en la base
        c += '<g fill="#fff" opacity="0.85"><circle cx="58" cy="246" r="12"/><circle cx="74" cy="262" r="10"/><circle cx="46" cy="270" r="9"/></g>';
        return svg(520, 300, c, defs);
    }

    // ------------------------------------------------------------------ herramientas y personajes del laboratorio

    /** Crayón verde de cera con su papel (60 × 210); la punta queda arriba. */
    function crayon() {
        return svg(60, 210,
            '<path d="M14 40 L30 4 L46 40 Z" fill="#2f9e44" stroke="#1b5e20" stroke-width="4" stroke-linejoin="round"/>' +
            '<rect x="10" y="38" width="40" height="166" rx="8" fill="#40c057" stroke="#1b5e20" stroke-width="4"/>' +
            '<rect x="10" y="70" width="40" height="104" fill="#fff9db" stroke="#1b5e20" stroke-width="4"/>' +
            '<path d="M16 90 H44 M16 154 H44" stroke="#2f9e44" stroke-width="5"/>' +
            '<path d="M20 44 V198" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.4"/>');
    }
    /** Hoja de papel de calco con una esquina doblada (440 × 340). */
    function papel() {
        return svg(440, 340,
            '<rect x="8" y="12" width="424" height="324" rx="10" fill="#000" opacity="0.18"/>' +
            '<path d="M4 4 H392 L436 48 V332 H4 Z" fill="#fffdf7" stroke="#ced4da" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M392 4 V48 H436 Z" fill="#e9ecef" stroke="#ced4da" stroke-width="4" stroke-linejoin="round"/>' +
            '<g stroke="#e7f5ff" stroke-width="2">' + [60, 100, 140, 180, 220, 260, 300].map(function (y) { return '<path d="M20 ' + y + ' H420"/>'; }).join("") + "</g>");
    }
    /** Hormiguita exploradora mirando a la derecha (120 × 90). */
    function hormiga() {
        return svg(120, 90,
            '<g stroke="#212529" stroke-width="4" stroke-linecap="round" fill="none">' +
            '<path d="M44 52 L32 76 M58 54 L58 80 M70 52 L84 76 M48 46 L28 36 M64 46 L64 30 M74 46 L92 36"/>' +
            '<path d="M96 30 Q100 12 110 8 M90 30 Q88 12 96 4"/></g>' +
            '<ellipse cx="30" cy="50" rx="24" ry="18" fill="#c92a2a" stroke="#212529" stroke-width="4"/>' +
            '<ellipse cx="62" cy="48" rx="13" ry="11" fill="#e03131" stroke="#212529" stroke-width="4"/>' +
            '<circle cx="90" cy="40" r="17" fill="#e03131" stroke="#212529" stroke-width="4"/>' +
            '<circle cx="96" cy="36" r="6" fill="#fff"/><circle cx="98" cy="37" r="3" fill="#212529"/>' +
            '<path d="M88 50 Q94 54 100 49" stroke="#212529" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            '<ellipse cx="22" cy="42" rx="8" ry="4" fill="#fff" opacity="0.5"/>');
    }
    /** Hormiguero de la salida (110 × 70). */
    function hormiguero() {
        return svg(110, 70, '<path d="M4 66 Q20 10 55 8 Q90 10 106 66 Z" fill="#c69c72" stroke="#5c3d1e" stroke-width="4"/><ellipse cx="55" cy="52" rx="16" ry="12" fill="#3b2414"/><circle cx="30" cy="40" r="3" fill="#8b5e34"/><circle cx="80" cy="34" r="3" fill="#8b5e34"/>');
    }
    /** La hoja-premio de la meta (90 × 70). */
    function hojaMeta() {
        return svg(90, 70, '<path d="M6 36 C20 2 70 2 84 36 C70 68 20 68 6 36 Z" fill="#69db7c" stroke="#2b8a3e" stroke-width="4"/><path d="M10 36 H80 M30 36 L42 20 M48 36 L60 22 M30 36 L42 52 M48 36 L60 50" stroke="#2b8a3e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="66" cy="18" r="8" fill="#fff3bf" stroke="#e67700" stroke-width="3"/>');
    }
    /** Musgo del bosque (muestra suave, 240 × 240). */
    function musgo() {
        var r = azar(23), c = '<ellipse cx="120" cy="206" rx="92" ry="14" fill="#2b1a0e" opacity="0.25"/>';
        c += '<path d="M28 170 Q24 112 70 92 Q110 60 160 82 Q214 100 212 170 Q120 196 28 170 Z" fill="url(#mg)" stroke="#2b8a3e" stroke-width="5"/>';
        for (var i = 0; i < 70; i++) {
            var x = 40 + r() * 160, y = 92 + r() * 80;
            if (y < 90 + Math.abs(x - 120) * 0.35) continue;
            c += '<path d="M' + f1(x) + " " + f1(y) + " q" + f1((r() - 0.5) * 6) + " -8 " + f1((r() - 0.5) * 4) + ' -14" stroke="' + (r() < 0.5 ? "#d8f5a2" : "#8ce99a") + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
        }
        c += '<g fill="#fff" opacity="0.35"><circle cx="92" cy="104" r="12"/><circle cx="140" cy="96" r="9"/></g>';
        return svg(240, 240, c, rad("mg", "#b2f2bb", "#2f9e44", 0.4, 0.3));
    }
    /** Copo de algodón (240 × 240). */
    function copo() {
        var bolas = [[84, 128, 50], [156, 128, 50], [120, 92, 56], [120, 152, 48], [70, 100, 34], [170, 100, 34]];
        var sombra = bolas.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + (b[1] + 6) + '" r="' + b[2] + '" fill="#a5b4d6"/>'; }).join("");
        var cuerpo = bolas.map(function (b) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="url(#cp)"/>'; }).join("");
        return svg(240, 240, sombra + cuerpo + '<g fill="#fff" opacity="0.9"><circle cx="100" cy="74" r="14"/><circle cx="64" cy="92" r="8"/><circle cx="146" cy="112" r="10"/></g>', rad("cp", "#ffffff", "#e3eaf5", 0.4, 0.3));
    }
    /** Medalla del Explorador de Cortezas: rodaja de tronco con hoja dorada (240 × 240). */
    function medalla() {
        var anillos = "";
        for (var i = 0; i < 5; i++) anillos += '<circle cx="120" cy="118" r="' + (88 - i * 15) + '" fill="none" stroke="#8b5e34" stroke-width="3" opacity="0.7"/>';
        return svg(240, 240,
            '<circle cx="120" cy="126" r="106" fill="#2b1a0e" opacity="0.35"/>' +
            '<circle cx="120" cy="118" r="106" fill="url(#md)" stroke="#5c3a1c" stroke-width="10"/>' + anillos +
            '<path d="M70 132 C80 70 150 52 176 74 C170 132 120 162 70 132 Z" fill="url(#mh)" stroke="#b35900" stroke-width="6"/>' +
            '<path d="M78 128 Q120 96 168 78 M104 116 L100 92 M128 104 L128 80 M112 112 L132 122" stroke="#b35900" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            '<path d="M58 70 Q 90 40 140 36" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity="0.45"/>',
            rad("md", "#f3d5a8", "#b07a48") + lin("mh", "#ffe066", "#f59f00"));
    }
    function cintaMedalla() {
        return svg(160, 120, '<path d="M20 0 L70 0 L96 110 L72 96 L52 118 Z" fill="#40c057" stroke="#2b8a3e" stroke-width="4" stroke-linejoin="round"/><path d="M140 0 L90 0 L64 110 L88 96 L108 118 Z" fill="#fab005" stroke="#e67700" stroke-width="4" stroke-linejoin="round"/>');
    }

    // ------------------------------------------------------------------ relieve que deja el crayón al calcar

    var relieves = {};
    function relieve(clase) {
        if (relieves[clase]) return relieves[clase];
        if (typeof document === "undefined") return null;
        var cv = document.createElement("canvas");
        cv.width = cv.height = 256;
        var g = cv.getContext("2d"), r = azar(clase.charCodeAt(0) * 31 + clase.length), i;
        g.lineCap = "round";
        if (clase === "aspero") {
            // fondo de crayón con huecos blancos (granos y grietas): se ve el relieve
            g.fillStyle = "rgba(47,158,68,0.85)"; g.fillRect(0, 0, 256, 256);
            g.globalCompositeOperation = "destination-out";
            for (i = 0; i < 260; i++) { g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 3.4, 0, Math.PI * 2); g.fill(); }
            g.lineWidth = 4;
            for (i = 0; i < 18; i++) {
                var x = r() * 256, y = r() * 256;
                g.beginPath(); g.moveTo(x, y);
                for (var k = 0; k < 4; k++) { x += (r() - 0.5) * 30; y += 14 + r() * 16; g.lineTo(x, y); }
                g.stroke();
            }
            g.globalCompositeOperation = "source-over";
            for (i = 0; i < 160; i++) { g.fillStyle = "rgba(20,90,35," + (0.4 + r() * 0.5) + ")"; g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3); }
        } else {
            // mancha lisa y pareja: no aparece ningún dibujo
            g.fillStyle = "rgba(105,219,124,0.32)"; g.fillRect(0, 0, 256, 256);
            for (i = 0; i < 30; i++) {
                g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 6 + r() * 8;
                var y0 = r() * 256; g.beginPath(); g.moveTo(-10, y0); g.bezierCurveTo(80, y0 - 10, 170, y0 + 10, 266, y0); g.stroke();
            }
        }
        relieves[clase] = cv;
        return cv;
    }

    // ------------------------------------------------------------------ lista y rasterizado

    function lista() {
        return [
            ["punto", punto(), 1], ["chispa", chispa(), 1], ["estrella", estrella(), 1], ["aserrin", aserrin(), 1], ["hoja", hoja(), 1],
            ["mota", mota(), 1], ["aro", aro(), 1], ["resplandor", resplandor(), 1], ["sombraSuelo", sombraSuelo(), 1],
            ["icoSuave", icoSuave(), 1.4], ["icoAspero", icoAspero(), 1.4],
            ["cortezaGrande", cortezaGrande(), 1.5], ["plumaGrande", plumaGrande(), 1.5],
            ["crayon", crayon(), 1], ["papel", papel(), 1], ["hormiga", hormiga(), 1], ["hormiguero", hormiguero(), 1], ["hojaMeta", hojaMeta(), 1],
            ["obj-musgo", musgo(), 2.2], ["obj-algodon", copo(), 2.2],
            ["medalla", medalla(), 1.5], ["cintaMedalla", cintaMedalla(), 1.4]
        ];
    }

    /** Muestras que trae objetos.js (las mismas de «Encuentra la textura»). */
    var DE_OBJETOS = ["pluma", "pompon", "conejo", "lana", "seda", "corteza", "estropajo", "pina", "nuez", "lija", "cepillo", "piedraPomez", "rallador"];

    function listaCompleta() {
        var otros = (global.ObjetosTextura && global.ObjetosTextura.lista ? global.ObjetosTextura.lista() : [])
            .filter(function (p) { return DE_OBJETOS.indexOf(p[0]) >= 0; })
            .map(function (p) { return ["obj-" + p[0], p[1], 2.2]; });
        return lista().concat(otros);
    }

    function rasterizar(clave, fuente, k) {
        return new Promise(function (resolve) {
            var img = new Image();
            img.onload = function () {
                var c = document.createElement("canvas");
                c.width = Math.max(1, Math.round(img.width * k));
                c.height = Math.max(1, Math.round(img.height * k));
                c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                c.__escala = k;
                cache[clave] = c;
                resolve(true);
            };
            img.onerror = function () { console.warn("[GraficosCorteza] no se pudo dibujar", clave); resolve(false); };
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(fuente);
        });
    }

    function preparar() {
        if (!listo) listo = Promise.all(listaCompleta().map(function (p) { return rasterizar(p[0], p[1], p[2]); }));
        return listo;
    }

    var GRIETAS = {
        cortezaGrande: { w: 540, h: 360, lineas: GRIETAS_CORTEZA.map(function (g) { return muestrear(g, 10); }) },
        plumaGrande: { w: 520, h: 300, lineas: GRIETAS_PLUMA.map(function (g) { return muestrear(g, 10); }) }
    };

    global.GraficosCorteza = {
        preparar: preparar,
        lienzo: function (clave) { return cache[clave] || null; },
        claves: function () { return Object.keys(cache); },
        grietas: function (clave) { return GRIETAS[clave] || null; },
        relieve: relieve,
        fuentes: lista
    };
})(typeof window !== "undefined" ? window : globalThis);
