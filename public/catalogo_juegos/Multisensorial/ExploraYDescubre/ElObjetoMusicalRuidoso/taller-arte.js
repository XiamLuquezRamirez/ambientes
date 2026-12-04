/**
 * PedniaTallerArte — arte (Canvas 2D) de «El objeto musical ruidoso».
 *
 * Patio de un taller del Caribe colombiano: cielo según la hora (mañana, tarde o noche), la Sierra al fondo,
 * casas coloniales de colores con tejas, balcones y buganvilla, palmas, una tarima con telón y bombillos,
 * y en primer plano el banco de trabajo (30 % inferior, todo el ancho) con virutas, martillo, tarro de
 * pintura y bolsa de semillas. Además, las texturas grandes de los instrumentos y las capas animadas
 * (banderines, nubes, pájaros, farolitos, luciérnagas y luces de la tarima).
 *
 * Medidas en unidades del dibujo: u = alto / 768. `geometria(w, h)` da las coordenadas que usa la escena.
 */
(function (global) {
    'use strict';

    var TAU = Math.PI * 2;

    /* ── Utilidades ─────────────────────────────────────────────── */

    function rg(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function rgb(hex) { var s = String(hex).replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
    function mez(a, b, t) {
        var A = rgb(a), B = rgb(b);
        return '#' + [0, 1, 2].map(function (i) { var x = Math.round(A[i] + (B[i] - A[i]) * lim(t, 0, 1)); return ('0' + x.toString(16)).slice(-2); }).join('');
    }
    function claro(a, t) { return mez(a, '#ffffff', t); }
    function oscuro(a, t) { return mez(a, '#000000', t); }
    function rgba(a, al) { var A = rgb(a); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + al + ')'; }
    function css(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
    function numOscuro(n, t) { var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255, k = 1 - t; return (Math.round(r * k) << 16) | (Math.round(g * k) << 8) | Math.min(255, Math.round(b * k * 1.08)); }
    function grad(c, x0, y0, x1, y1, paradas) { var g = c.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function radial(c, x, y, r0, r1, paradas) { var g = c.createRadialGradient(x, y, r0, x, y, r1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function caja(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
    function elipse(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
    function arco(c, x, y, w, h) { c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); }
    function lienzo(w, h) { var cv = global.document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
    function textura(scene, clave, w, h, dibujar) {
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h);
        dibujar(t.getContext(), w, h);
        t.refresh();
        return clave;
    }
    function salidaAtras(k) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }

    /* ── Horas del patio ────────────────────────────────────────── */

    var HORAS = {
        manana: { cielo: ['#4fa9ec', '#cdeeff'], horizonte: '#fff1cf', luz: '#fff4d6', farolitos: false, tinte: null,
            astro: 'sol', astroX: 0.13, astroY: 0.12, astroCol: '#fff1a0', nube: '#e8f4ff', montes: ['#9cc4da', '#79aab0'], ave: 0x3b2f4a },
        tarde: { cielo: ['#f07a5a', '#ffd68f'], horizonte: '#ffe6a8', luz: '#ffcf8a', farolitos: false, tinte: 'rgba(255,120,50,0.15)',
            astro: 'sol', astroX: 0.6, astroY: 0.31, astroCol: '#ffb347', nube: '#ffc9b0', montes: ['#c98ba0', '#a76f86'], ave: 0x4a2636 },
        noche: { cielo: ['#081236', '#2f3a86'], horizonte: '#4b4f9c', luz: '#ffc56e', farolitos: true, tinte: 'rgba(12,20,68,0.55)',
            astro: 'luna', astroX: 0.16, astroY: 0.11, astroCol: '#fff6d2', nube: '#6670b4', montes: ['#2c3472', '#222a60'], ave: 0x1a1a2e }
    };
    var COLORES_BOMBILLO = ['#ff5a5a', '#ffd43b', '#4dd4ff', '#7cff7c', '#ff9de2', '#ffa94d'];
    var TAMBOR = { w: 420, h: 520, bocaX: 210, bocaY: 70, bocaRx: 190, bocaRy: 46 };

    /* ── Geometría compartida con la escena ─────────────────────── */

    function geometria(w, h) {
        var u = h / 768, tw = Math.min(w * 0.3, h * 0.5), tx = w - tw - Math.max(12, w * 0.02);
        return {
            w: w, h: h, u: u,
            horizonte: h * 0.6,            // pie de las casas (línea del patio)
            bancoTop: h * 0.7,             // borde trasero del banco
            bancoY: h * 0.775,             // línea de apoyo de los instrumentos sobre el banco
            bancoFrente: h * 0.86,         // borde delantero del tablero
            base: h * 0.655,               // pie de la tarima sobre el patio
            limiteCasas: tx - Math.max(w * 0.1, 110 * u),
            tarima: { x: tx, y: h * 0.2, w: tw, h: h * 0.39 },   // boca del escenario; y + h = piso de la tarima
            cx: w * 0.5                    // centro del instrumento en el banco (= m().cx de la escena)
        };
    }

    /** 12 bombillos en dos guirnaldas bajo la cenefa de la tarima: { x, y (centro del vidrio), gancho, color }. */
    function bombillos(g) {
        var t = g.tarima, u = g.u, y0 = t.y + g.h * 0.03, x0 = t.x + t.w * 0.05, x1 = t.x + t.w * 0.95, pts = [];
        for (var i = 0; i < 12; i++) {
            var k = i / 11, sw = k < 0.5 ? 0 : 1, loc = k * 2 - sw, gy = y0 + Math.sin(Math.PI * loc) * g.h * 0.045;
            pts.push({ x: x0 + (x1 - x0) * k, gancho: gy, y: gy + 12 * u, color: COLORES_BOMBILLO[i % COLORES_BOMBILLO.length] });
        }
        return pts;
    }
    function cableY(g, x) {
        var t = g.tarima, y0 = t.y + g.h * 0.03, x0 = t.x + t.w * 0.05, x1 = t.x + t.w * 0.95, k = lim((x - x0) / (x1 - x0), 0, 1);
        var sw = k < 0.5 ? 0 : 1, loc = k * 2 - sw;
        return y0 + Math.sin(Math.PI * loc) * g.h * 0.045;
    }

    /** Farolitos: dos de pared sobre las casas y uno de poste entre las casas y la tarima (centro del vidrio). */
    function farolitos(g) {
        var u = g.u, hueco = g.tarima.x - g.limiteCasas;
        return [
            { x: Math.max(g.w * 0.07, 60 * u), y: g.horizonte - 152 * u, tipo: 'pared' },
            { x: g.w * 0.235, y: g.horizonte - 152 * u, tipo: 'pared' },
            { x: g.limiteCasas + hueco * 0.62, y: g.horizonte - 196 * u, tipo: 'poste' }
        ];
    }

    /* ── Cielo ──────────────────────────────────────────────────── */

    function cielo(c, g, H) {
        var w = g.w, h = g.h, u = g.u;
        c.fillStyle = grad(c, 0, 0, 0, g.horizonte, [[0, H.cielo[0]], [0.72, H.cielo[1]], [1, H.horizonte]]);
        c.fillRect(0, 0, w, h);
        if (H.astro === 'luna') {
            for (var i = 0; i < 110; i++) {
                var sx = rg(i) * w, sy = rg(i + 300) * g.horizonte * 0.75, sr = (0.6 + rg(i + 600) * 1.5) * u;
                c.fillStyle = 'rgba(255,255,240,' + (0.45 + rg(i + 900) * 0.55) + ')';
                elipse(c, sx, sy, sr, sr); c.fill();
                if (i % 11 === 0) { c.strokeStyle = 'rgba(255,255,230,0.7)'; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(sx - 6 * u, sy); c.lineTo(sx + 6 * u, sy); c.moveTo(sx, sy - 6 * u); c.lineTo(sx, sy + 6 * u); c.stroke(); }
            }
        }
        var ax = w * H.astroX, ay = h * H.astroY, ar = (H.astro === 'luna' ? 36 : (H.astroY > 0.2 ? 62 : 46)) * u;
        c.fillStyle = radial(c, ax, ay, ar * 0.6, ar * 4.2, [[0, rgba(H.astroCol, 0.55)], [1, rgba(H.astroCol, 0)]]);
        c.fillRect(ax - ar * 4.2, ay - ar * 4.2, ar * 8.4, ar * 8.4);
        c.fillStyle = radial(c, ax - ar * 0.3, ay - ar * 0.3, ar * 0.1, ar, [[0, '#ffffff'], [0.5, claro(H.astroCol, 0.3)], [1, H.astroCol]]);
        elipse(c, ax, ay, ar, ar); c.fill();
        if (H.astro === 'luna') {
            c.fillStyle = 'rgba(170,165,140,0.35)';
            [[-0.3, -0.2, 0.22], [0.3, 0.15, 0.16], [-0.05, 0.4, 0.12], [0.35, -0.35, 0.1]].forEach(function (q) { elipse(c, ax + q[0] * ar, ay + q[1] * ar, q[2] * ar, q[2] * ar); c.fill(); });
        }
        // Vetas de nubes lejanas (las nubes grandes se mueven en capasVivas).
        for (i = 0; i < 5; i++) {
            c.fillStyle = rgba(H.nube, H.astro === 'luna' ? 0.18 : 0.4);
            elipse(c, rg(i + 50) * w, h * (0.2 + rg(i + 60) * 0.14), (60 + rg(i + 70) * 120) * u, (5 + rg(i + 80) * 6) * u); c.fill();
        }
    }

    function montes(e, g, H) {
        var w = g.w, h = g.h, x;
        function perfil(f) {
            e.beginPath(); e.moveTo(0, g.horizonte);
            for (x = 0; x <= w + 8; x += 8) e.lineTo(x, g.horizonte - f(x / w));
            e.lineTo(w, g.horizonte); e.closePath();
        }
        var lejos = function (k) { return h * (0.12 + 0.06 * Math.sin(k * 6 + 0.5) + 0.035 * Math.sin(k * 17 + 2)); };
        perfil(lejos); e.fillStyle = H.montes[0]; e.fill();
        e.save(); perfil(lejos); e.clip();
        e.fillStyle = 'rgba(255,255,255,0.85)'; e.fillRect(0, 0, w, g.horizonte - h * 0.172);
        e.fillStyle = 'rgba(255,255,255,0.12)'; for (x = 0; x < w; x += w / 9) { e.beginPath(); e.moveTo(x, g.horizonte); e.lineTo(x + w * 0.05, g.horizonte - h * 0.2); e.lineTo(x + w * 0.07, g.horizonte); e.fill(); }
        e.restore();
        perfil(function (k) { return h * (0.07 + 0.04 * Math.sin(k * 9 + 3) + 0.02 * Math.sin(k * 23)); });
        e.fillStyle = H.montes[1]; e.fill();
        e.fillStyle = grad(e, 0, g.horizonte - h * 0.12, 0, g.horizonte, [[0, rgba(H.horizonte, 0)], [1, rgba(H.horizonte, 0.55)]]);
        e.fillRect(0, g.horizonte - h * 0.12, w, h * 0.12);
    }

    /* ── Vegetación ─────────────────────────────────────────────── */

    function hoja(e, px, py, ang, L, u, col, colLuz) {
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var ex = px + ca * L, ey = py + sa * L + L * 0.38, kx = px + ca * L * 0.55, ky = py + sa * L * 0.55 - L * 0.2;
        function B(t) { var a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t; return { x: a * px + b * kx + d * ex, y: a * py + b * ky + d * ey }; }
        e.lineCap = 'round';
        for (var k = 1; k <= 18; k++) {
            var t = k / 18, p = B(t), q = B(Math.min(1, t + 0.02)), tx = q.x - p.x, ty = q.y - p.y, n = Math.sqrt(tx * tx + ty * ty) || 1;
            tx /= n; ty /= n;
            var len = L * 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 3 * u;
            [1, -1].forEach(function (s) {
                e.strokeStyle = (k + (s > 0 ? 0 : 1)) % 4 === 0 ? colLuz : col; e.lineWidth = 4.2 * u;
                e.beginPath(); e.moveTo(p.x, p.y); e.lineTo(p.x - ty * s * len + tx * len * 0.45, p.y + tx * s * len + ty * len * 0.45 + len * 0.35); e.stroke();
            });
        }
        e.strokeStyle = oscuro(col, 0.3); e.lineWidth = 2.4 * u;
        e.beginPath(); e.moveTo(px, py); e.quadraticCurveTo(kx, ky, ex, ey); e.stroke();
    }

    function palma(e, x, base, alto, u, inclina) {
        var tx = x + inclina * alto * 0.16, ty = base - alto, kx = x + inclina * alto * 0.02, ky = base - alto * 0.5, g0 = 15 * u, g1 = 9 * u;
        e.fillStyle = grad(e, x - g0, 0, x + g0, 0, [[0, '#5e4226'], [0.4, '#b48d5c'], [1, '#4e3520']]);
        e.beginPath(); e.moveTo(x - g0, base); e.quadraticCurveTo(kx - g0, ky, tx - g1, ty); e.lineTo(tx + g1, ty); e.quadraticCurveTo(kx + g0, ky, x + g0, base); e.closePath(); e.fill();
        e.strokeStyle = 'rgba(50,28,10,0.4)'; e.lineWidth = 2 * u;
        for (var k = 1; k < 16; k++) {
            var t = k / 16, bx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * kx + t * t * tx, by = (1 - t) * (1 - t) * base + 2 * (1 - t) * t * ky + t * t * ty, wd = g0 + (g1 - g0) * t;
            e.beginPath(); e.moveTo(bx - wd, by); e.quadraticCurveTo(bx, by + 4 * u, bx + wd, by); e.stroke();
        }
        [-2.95, -2.55, -1.9, -1.2, -0.55, -0.15].forEach(function (a) { hoja(e, tx, ty, a, 120 * u, u, '#2a7436', '#3c9a48'); });
        [-3.05, -2.25, -0.9, -0.05, 0.35, 2.8].forEach(function (a) { hoja(e, tx, ty, a, 108 * u, u, '#3c9a48', '#6cc46a'); });
        e.fillStyle = '#6b4a1f';
        [[-7, 8], [6, 10], [0, 16]].forEach(function (q) { elipse(e, tx + q[0] * u, ty + q[1] * u, 7 * u, 7 * u); e.fill(); });
    }

    function buganvilla(e, x, y, u, i) {
        for (var k = 0; k < 34; k++) {
            var f = rg(i * 11 + k), px = x + (rg(i * 7 + k) - 0.5) * 80 * u * (1 - f * 0.55), py = y + f * 110 * u;
            e.fillStyle = k % 3 ? '#3d8b3d' : '#2e6f30'; elipse(e, px, py, 8 * u, 6 * u, rg(k) * 3); e.fill();
        }
        var cols = ['#e8368f', '#ff5fa8', '#c2185b', '#ff86c0'];
        for (k = 0; k < 46; k++) {
            var ff = rg(i * 13 + k + 5), qx = x + (rg(i * 5 + k + 3) - 0.5) * 84 * u * (1 - ff * 0.55), qy = y + ff * 104 * u;
            e.fillStyle = cols[k % 4]; elipse(e, qx, qy, (3.5 + rg(k + 9) * 3) * u, (3 + rg(k + 2) * 2.5) * u); e.fill();
        }
    }

    function maceta(e, x, y, u, i) {
        e.fillStyle = 'rgba(40,20,5,0.3)'; elipse(e, x + 3 * u, y, 26 * u, 6 * u); e.fill();
        for (var k = 0; k < 9; k++) {
            var a = -Math.PI / 2 + (k - 4) * 0.28;
            e.strokeStyle = k % 2 ? '#2f8a3a' : '#46a84c'; e.lineWidth = 7 * u; e.lineCap = 'round';
            e.beginPath(); e.moveTo(x, y - 30 * u); e.quadraticCurveTo(x + Math.cos(a) * 30 * u, y - 30 * u + Math.sin(a) * 40 * u, x + Math.cos(a) * 44 * u, y - 30 * u + Math.sin(a) * 34 * u + 10 * u); e.stroke();
        }
        var fl = ['#ff4d4d', '#ffd43b', '#ff7eb6'][i % 3];
        for (k = 0; k < 5; k++) { e.fillStyle = fl; elipse(e, x + (k - 2) * 12 * u, y - 62 * u + Math.abs(k - 2) * 8 * u, 7 * u, 7 * u); e.fill(); e.fillStyle = '#fff3b0'; elipse(e, x + (k - 2) * 12 * u, y - 62 * u + Math.abs(k - 2) * 8 * u, 2.5 * u, 2.5 * u); e.fill(); }
        e.fillStyle = grad(e, x - 22 * u, 0, x + 22 * u, 0, [[0, '#a8482a'], [0.4, '#e07a4a'], [1, '#8a3a20']]);
        e.beginPath(); e.moveTo(x - 22 * u, y - 34 * u); e.lineTo(x + 22 * u, y - 34 * u); e.lineTo(x + 16 * u, y); e.lineTo(x - 16 * u, y); e.closePath(); e.fill();
        e.fillStyle = '#c45a32'; caja(e, x - 25 * u, y - 38 * u, 50 * u, 9 * u, 3 * u); e.fill();
    }

    /* ── Casas coloniales ───────────────────────────────────────── */

    function barrotes(c, x0, y, ww, wh, u) {
        c.fillStyle = '#4e2c14';
        for (var k = 1; k < 5; k++) { caja(c, x0 + k * ww / 5 - 2 * u, y, 4 * u, wh, 2 * u); c.fill(); }
        c.fillRect(x0, y + wh * 0.5 - 2 * u, ww, 4 * u);
        c.fillStyle = 'rgba(255,255,255,0.2)';
        for (k = 1; k < 5; k++) c.fillRect(x0 + k * ww / 5 - 1.5 * u, y, 1.2 * u, wh);
    }

    function ventana(e, cx, y, ww, wh, u, ventanas, i) {
        var x0 = cx - ww / 2, pc = ['#2f8f6f', '#2b6cb0', '#b5542f', '#7b4fa0', '#d9480f'][i % 5];
        e.fillStyle = 'rgba(0,0,0,0.16)'; e.fillRect(x0 - 3 * u, y - 2 * u, ww + 12 * u, wh + 12 * u);
        // Postigos abiertos.
        [x0 - 6 * u - ww * 0.42, x0 + ww + 6 * u].forEach(function (px) {
            e.fillStyle = pc; e.fillRect(px, y - 2 * u, ww * 0.42, wh + 4 * u);
            e.fillStyle = 'rgba(0,0,0,0.18)'; for (var k = 1; k < 9; k++) e.fillRect(px + 2 * u, y + k * wh / 9, ww * 0.42 - 4 * u, 1.6 * u);
            e.strokeStyle = oscuro(pc, 0.35); e.lineWidth = 1.5 * u; e.strokeRect(px, y - 2 * u, ww * 0.42, wh + 4 * u);
        });
        e.fillStyle = '#fbf3e4'; e.fillRect(x0 - 6 * u, y - 6 * u, ww + 12 * u, wh + 12 * u);
        e.fillStyle = grad(e, 0, y, 0, y + wh, [[0, '#33456a'], [1, '#1b2438']]); e.fillRect(x0, y, ww, wh);
        e.fillStyle = 'rgba(255,255,255,0.12)'; e.beginPath(); e.moveTo(x0, y); e.lineTo(x0 + ww * 0.5, y); e.lineTo(x0, y + wh * 0.6); e.fill();
        ventanas.push({ x: x0, y: y, w: ww, h: wh, i: i });
        barrotes(e, x0, y, ww, wh, u);
        e.fillStyle = '#fbf3e4'; e.fillRect(x0 - 11 * u, y - 13 * u, ww + 22 * u, 7 * u);
        e.fillStyle = '#c4542e'; e.fillRect(x0 - 9 * u, y - 17 * u, ww + 18 * u, 4 * u);
        e.fillStyle = '#efe4cf'; e.fillRect(x0 - 11 * u, y + wh + 4 * u, ww + 22 * u, 6 * u);
        e.fillStyle = 'rgba(0,0,0,0.18)'; e.fillRect(x0 - 9 * u, y + wh + 10 * u, ww + 18 * u, 3 * u);
    }

    function puerta(e, cx, base, u, i) {
        var dw = 54 * u, dh = 104 * u, x0 = cx - dw / 2, col = ['#7a3e1d', '#2f6f5e', '#1f5f8b', '#8a2f2f', '#6a3d8a'][i % 5];
        e.fillStyle = 'rgba(0,0,0,0.15)'; arco(e, x0 - 4 * u, base - dh - 4 * u, dw + 16 * u, dh + 4 * u); e.fill();
        e.fillStyle = '#fbf3e4'; arco(e, x0 - 7 * u, base - dh - 7 * u, dw + 14 * u, dh + 7 * u); e.fill();
        e.fillStyle = grad(e, x0, 0, x0 + dw, 0, [[0, oscuro(col, 0.2)], [0.5, claro(col, 0.12)], [1, oscuro(col, 0.25)]]);
        arco(e, x0, base - dh, dw, dh); e.fill();
        e.fillStyle = 'rgba(0,0,0,0.22)';
        [0, 1].forEach(function (h2) { var px = x0 + h2 * dw / 2; caja(e, px + 6 * u, base - dh + dw * 0.45, dw / 2 - 12 * u, dh * 0.3, 3 * u); e.fill(); caja(e, px + 6 * u, base - dh * 0.42, dw / 2 - 12 * u, dh * 0.32, 3 * u); e.fill(); });
        e.fillStyle = 'rgba(30,15,5,0.6)'; e.fillRect(cx - 1 * u, base - dh + dw * 0.2, 2 * u, dh - dw * 0.2);
        e.fillStyle = '#ffd43b'; elipse(e, cx - 5 * u, base - dh * 0.5, 2.6 * u, 2.6 * u); e.fill(); elipse(e, cx + 5 * u, base - dh * 0.5, 2.6 * u, 2.6 * u); e.fill();
        e.fillStyle = '#d8cdb8'; e.fillRect(x0 - 10 * u, base - 4 * u, dw + 20 * u, 5 * u);
    }

    function balcon(e, xa, xb, y, u) {
        var col = '#6b3f22';
        e.fillStyle = 'rgba(0,0,0,0.2)'; e.fillRect(xa, y + 8 * u, xb - xa, 12 * u);
        e.fillStyle = col;
        for (var bx = xa + 10 * u; bx < xb - 6 * u; bx += 36 * u) { e.beginPath(); e.moveTo(bx, y + 8 * u); e.lineTo(bx + 10 * u, y + 8 * u); e.lineTo(bx + 4 * u, y + 26 * u); e.closePath(); e.fill(); }
        e.fillRect(xa - 4 * u, y, xb - xa + 8 * u, 9 * u);
        for (bx = xa + 3 * u; bx < xb - 2 * u; bx += 9 * u) e.fillRect(bx, y - 30 * u, 3.6 * u, 30 * u);
        e.fillRect(xa - 4 * u, y - 36 * u, xb - xa + 8 * u, 6 * u);
        e.fillStyle = 'rgba(255,255,255,0.22)'; e.fillRect(xa - 4 * u, y - 36 * u, xb - xa + 8 * u, 1.8 * u); e.fillRect(xa - 4 * u, y, xb - xa + 8 * u, 1.8 * u);
        for (var k = 0; k < 4; k++) {
            var px = xa + (xb - xa) * (0.15 + k * 0.23);
            e.fillStyle = '#3d8b3d'; elipse(e, px, y - 32 * u, 12 * u, 7 * u); e.fill(); elipse(e, px + 4 * u, y - 24 * u, 6 * u, 9 * u); e.fill();
            e.fillStyle = k % 2 ? '#ff4d6d' : '#ffd43b'; elipse(e, px - 4 * u, y - 36 * u, 3.5 * u, 3.5 * u); e.fill(); elipse(e, px + 6 * u, y - 33 * u, 3 * u, 3 * u); e.fill();
        }
    }

    function tejado(e, x, an, top, u) {
        var y0 = top - 26 * u, y1 = top + 8 * u, cx;
        e.fillStyle = grad(e, 0, top, 0, top + 30 * u, [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]); e.fillRect(x + 10 * u, top, an - 20 * u, 30 * u);
        e.fillStyle = '#5a3418'; for (cx = x + 16 * u; cx < x + an - 16 * u; cx += 28 * u) e.fillRect(cx, top + 4 * u, 7 * u, 10 * u);
        e.fillStyle = grad(e, 0, y0, 0, y1, [[0, '#b8482a'], [1, '#e8814e']]);
        e.beginPath(); e.moveTo(x + 6 * u, y0); e.lineTo(x + an - 6 * u, y0); e.lineTo(x + an, y1); e.lineTo(x, y1); e.closePath(); e.fill();
        for (cx = x + 3 * u; cx < x + an - 6 * u; cx += 13 * u) {
            e.fillStyle = 'rgba(255,222,190,0.3)'; e.fillRect(cx + 3 * u, y0 + 3 * u, 3 * u, y1 - y0 - 8 * u);
            e.fillStyle = 'rgba(90,30,10,0.3)'; e.fillRect(cx + 10.5 * u, y0, 1.8 * u, y1 - y0);
        }
        e.fillStyle = 'rgba(90,30,10,0.25)'; e.fillRect(x + 3 * u, y0 + (y1 - y0) * 0.45, an - 6 * u, 2 * u);
        for (cx = x + 3 * u; cx < x + an - 6 * u; cx += 13 * u) { e.fillStyle = '#b44726'; elipse(e, cx + 6.5 * u, y1, 6.5 * u, 4 * u); e.fill(); e.fillStyle = 'rgba(255,220,190,0.35)'; elipse(e, cx + 5 * u, y1 - 1 * u, 3 * u, 1.5 * u); e.fill(); }
        e.fillStyle = '#9c3a1f'; caja(e, x + 4 * u, y0 - 5 * u, an - 8 * u, 7 * u, 3 * u); e.fill();
        e.strokeStyle = 'rgba(80,25,8,0.6)'; e.lineWidth = 1.6 * u;
        e.beginPath(); e.moveTo(x + 6 * u, y0); e.lineTo(x + an - 6 * u, y0); e.lineTo(x + an, y1); e.lineTo(x, y1); e.closePath(); e.stroke();
    }

    function pretil(e, x, an, top, u, col) {
        e.fillStyle = grad(e, 0, top, 0, top + 24 * u, [[0, 'rgba(0,0,0,0.22)'], [1, 'rgba(0,0,0,0)']]); e.fillRect(x, top + 4 * u, an, 24 * u);
        e.fillStyle = claro(col, 0.2); e.fillRect(x - 3 * u, top - 26 * u, an + 6 * u, 26 * u);
        e.fillStyle = '#fbf3e4'; e.fillRect(x - 8 * u, top - 4 * u, an + 16 * u, 8 * u); e.fillRect(x - 6 * u, top - 31 * u, an + 12 * u, 6 * u);
        e.fillStyle = 'rgba(0,0,0,0.12)'; e.fillRect(x - 8 * u, top + 2 * u, an + 16 * u, 2 * u);
        for (var k = 0; k < 3; k++) { var px = x + an * (0.25 + k * 0.25); e.fillStyle = oscuro(col, 0.15); arco(e, px - 7 * u, top - 22 * u, 14 * u, 15 * u); e.fill(); }
        [x + 2 * u, x + an - 2 * u].forEach(function (px) { e.fillStyle = '#fbf3e4'; elipse(e, px, top - 38 * u, 6 * u, 7 * u); e.fill(); e.fillRect(px - 4 * u, top - 33 * u, 8 * u, 4 * u); });
    }

    function casa(e, x, an, top, base, col, i, u, ventanas) {
        var alto = base - top;
        e.fillStyle = grad(e, 0, top, 0, base, [[0, claro(col, 0.16)], [1, oscuro(col, 0.06)]]); e.fillRect(x, top, an, alto);
        for (var k = 0; k < 12; k++) {
            e.fillStyle = k % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(120,60,20,0.06)';
            elipse(e, x + rg(i * 31 + k) * an, top + rg(i * 17 + k + 5) * alto, (10 + rg(k + i) * 30) * u, (5 + rg(k * 3 + i) * 12) * u); e.fill();
        }
        e.fillStyle = 'rgba(255,255,255,0.55)'; e.fillRect(x, top, 6 * u, alto);
        e.fillStyle = 'rgba(0,0,0,0.1)'; e.fillRect(x + an - 5 * u, top, 5 * u, alto);
        e.fillStyle = oscuro(col, 0.3); e.fillRect(x, base - 18 * u, an, 18 * u);
        e.fillStyle = 'rgba(255,255,255,0.25)'; e.fillRect(x, base - 18 * u, an, 2 * u);
        if (an > 100 * u) puerta(e, x + an * (i % 2 ? 0.7 : 0.3), base, u, i);
        if (an > 150 * u) ventana(e, x + an * (i % 2 ? 0.3 : 0.72), base - 125 * u, 42 * u, 64 * u, u, ventanas, i);
        if (alto > 225 * u && an > 150 * u) {
            var vy = top + 38 * u;
            ventana(e, x + an * 0.3, vy, 36 * u, 56 * u, u, ventanas, i + 1);
            ventana(e, x + an * 0.7, vy, 36 * u, 56 * u, u, ventanas, i + 2);
            if (i % 2 === 0) balcon(e, x + an * 0.12, x + an * 0.88, vy + 58 * u, u);
        }
        if (i % 4 === 3) pretil(e, x, an, top, u, col); else tejado(e, x - 10 * u, an + 20 * u, top, u);
        if (i % 3 === 0 && an > 120 * u) buganvilla(e, x + (i % 2 ? an - 12 * u : 14 * u), top + 12 * u, u, i);
    }

    function casas(e, g, v, ventanas) {
        var u = g.u, base = g.horizonte, x = -24 * u, i = 0, s = String(v.madera.a);
        var off = (s.charCodeAt(1) + s.charCodeAt(3) + s.charCodeAt(5)) % 8;
        var COLS = ['#f7c948', '#3fbfc1', '#f2856b', '#8cd17d', '#b98ee0', '#ffae5e', '#5fa3f0', '#f59cc0'];
        var AN = [220, 175, 245, 195, 230, 185, 255, 205], AL = [235, 190, 265, 205, 250, 185, 270, 215];
        while (x < g.limiteCasas - 1 && i < 40) {
            var k = (i + off) % 8, ancho = AN[k] * u;
            if (g.limiteCasas - x < ancho * 1.45) ancho = g.limiteCasas - x;
            casa(e, x, ancho, base - AL[k] * u, base, COLS[k], i + off, u, ventanas);
            x += ancho; i += 1;
        }
    }

    /* ── Farolitos ──────────────────────────────────────────────── */

    function farolVidrio(c, f, u, encendido) {
        c.fillStyle = encendido ? grad(c, 0, f.y - 13 * u, 0, f.y + 13 * u, [[0, '#fff3c0'], [1, '#ffb43a']]) : 'rgba(225,238,255,0.6)';
        c.fillRect(f.x - 9 * u, f.y - 13 * u, 18 * u, 26 * u);
        c.strokeStyle = '#1e1e24'; c.lineWidth = 2.2 * u; c.strokeRect(f.x - 9 * u, f.y - 13 * u, 18 * u, 26 * u);
        c.beginPath(); c.moveTo(f.x, f.y - 13 * u); c.lineTo(f.x, f.y + 13 * u); c.stroke();
    }

    function farol(e, g, f) {
        var u = g.u;
        e.fillStyle = '#1e1e24'; e.strokeStyle = '#1e1e24'; e.lineWidth = 3 * u;
        if (f.tipo === 'poste') {
            e.fillStyle = 'rgba(30,15,5,0.25)'; elipse(e, f.x + 4 * u, g.horizonte + 6 * u, 18 * u, 5 * u); e.fill();
            e.fillStyle = grad(e, f.x - 5 * u, 0, f.x + 5 * u, 0, [[0, '#1c2b26'], [0.4, '#4a6a5e'], [1, '#14201c']]);
            e.fillRect(f.x - 4.5 * u, f.y + 16 * u, 9 * u, g.horizonte + 4 * u - f.y - 16 * u);
            e.fillStyle = '#1c2b26'; caja(e, f.x - 10 * u, g.horizonte - 14 * u, 20 * u, 18 * u, 3 * u); e.fill();
            e.fillRect(f.x - 7 * u, f.y + 14 * u, 14 * u, 6 * u);
        } else {
            e.beginPath(); e.moveTo(f.x - 24 * u, f.y - 34 * u); e.lineTo(f.x, f.y - 34 * u); e.quadraticCurveTo(f.x + 6 * u, f.y - 34 * u, f.x, f.y - 22 * u); e.stroke();
            e.fillStyle = '#1e1e24'; e.fillRect(f.x - 27 * u, f.y - 40 * u, 5 * u, 14 * u);
        }
        e.fillStyle = '#1e1e24';
        e.beginPath(); e.moveTo(f.x - 13 * u, f.y - 13 * u); e.lineTo(f.x + 13 * u, f.y - 13 * u); e.lineTo(f.x, f.y - 24 * u); e.closePath(); e.fill();
        e.fillRect(f.x - 11 * u, f.y + 13 * u, 22 * u, 5 * u);
        farolVidrio(e, f, u, false);
    }

    /* ── Patio, tarima y banco ──────────────────────────────────── */

    function hueco(e, g) {
        var u = g.u, top = g.horizonte - 70 * u, x0 = g.limiteCasas;
        palma(e, x0 + (g.tarima.x - x0) * 0.3, g.horizonte, 320 * u, u, -1);
        palma(e, g.tarima.x + g.tarima.w * 0.86, g.horizonte, 360 * u, u, 1);
        e.fillStyle = grad(e, 0, top, 0, g.horizonte, [[0, '#fbf3e4'], [1, '#e3d3b6']]); e.fillRect(x0, top, g.w - x0, g.horizonte - top);
        e.fillStyle = 'rgba(160,120,80,0.12)'; for (var k = 0; k < 8; k++) { elipse(e, x0 + rg(k + 200) * (g.w - x0), top + rg(k + 210) * 60 * u, 20 * u, 6 * u); e.fill(); }
        e.fillStyle = '#c4542e'; e.fillRect(x0 - 4 * u, top - 9 * u, g.w - x0 + 8 * u, 10 * u);
        e.fillStyle = 'rgba(255,220,190,0.35)'; e.fillRect(x0 - 4 * u, top - 9 * u, g.w - x0 + 8 * u, 2 * u);
        e.fillStyle = 'rgba(0,0,0,0.15)'; e.fillRect(x0, top + 1 * u, g.w - x0, 6 * u);
        buganvilla(e, x0 + 30 * u, top - 18 * u, u, 7);
    }

    function suelo(e, g) {
        var w = g.w, u = g.u, y0 = g.horizonte, y1 = g.bancoTop + 4 * u, y = y0;
        e.fillStyle = grad(e, 0, y0, 0, y1, [[0, '#cfae86'], [1, '#b88f62']]); e.fillRect(0, y0, w, y1 - y0);
        var alturas = [], suma = 0;
        for (var r = 0; r < 5; r++) { alturas.push(1 + r * 0.35); suma += 1 + r * 0.35; }
        for (r = 0; r < 5; r++) {
            var rh = (y1 - y0) * alturas[r] / suma, sw = (26 + r * 7) * u, sx = r % 2 ? -sw / 2 : 0, n = 0;
            for (; sx < w; sx += sw) {
                n += 1;
                e.fillStyle = mez('#dcc199', '#ad8758', rg(r * 97 + n));
                caja(e, sx + 1.5 * u, y + 1.2 * u, sw - 3 * u, rh - 2.4 * u, 4 * u); e.fill();
                e.fillStyle = 'rgba(255,255,255,0.18)'; e.fillRect(sx + 4 * u, y + 2 * u, sw - 9 * u, 1.4 * u);
            }
            y += rh;
        }
        e.fillStyle = grad(e, 0, y0, 0, y0 + 16 * u, [[0, 'rgba(40,20,5,0.3)'], [1, 'rgba(40,20,5,0)']]); e.fillRect(0, y0, w, 16 * u);
        maceta(e, Math.max(g.w * 0.015, 22 * u), y0 + 8 * u, u, 0);
        maceta(e, g.limiteCasas - 28 * u, y0 + 8 * u, u, 1);
    }

    function pliegues(e, xa, xb, a, b, n) {
        var gg = e.createLinearGradient(xa, 0, xb, 0);
        for (var k = 0; k <= n; k++) gg.addColorStop(k / n, k % 2 ? a : b);
        return gg;
    }

    function telon(e, xa, top, piso, ancho, dir, u) {
        var tieY = top + (piso - top) * 0.55, tieX = xa + dir * ancho * 0.36;
        function forma() {
            e.beginPath(); e.moveTo(xa, top); e.lineTo(xa + dir * ancho, top);
            e.quadraticCurveTo(xa + dir * ancho * 0.75, top + (tieY - top) * 0.6, tieX, tieY);
            e.quadraticCurveTo(xa + dir * ancho * 0.28, tieY + (piso - tieY) * 0.5, xa + dir * ancho * 0.55, piso);
            e.lineTo(xa, piso); e.closePath();
        }
        e.fillStyle = 'rgba(0,0,0,0.25)'; e.save(); e.translate(dir * 5 * u, 3 * u); forma(); e.fill(); e.restore();
        e.fillStyle = pliegues(e, xa, xa + dir * ancho, '#c8203a', '#ee4b60', 7); forma(); e.fill();
        e.save(); forma(); e.clip();
        e.strokeStyle = 'rgba(90,10,25,0.35)'; e.lineWidth = 2 * u;
        for (var k = 1; k < 5; k++) { e.beginPath(); e.moveTo(xa + dir * ancho * k / 5, top); e.quadraticCurveTo(xa + dir * ancho * k / 9, tieY - 20 * u, tieX - dir * 6 * u, tieY); e.stroke(); }
        e.fillStyle = 'rgba(255,255,255,0.12)'; e.fillRect(Math.min(xa, xa + dir * ancho), top, ancho, (tieY - top) * 0.3);
        e.restore();
        e.strokeStyle = '#6e0f22'; e.lineWidth = 2 * u; forma(); e.stroke();
        e.fillStyle = '#ffc53d'; caja(e, tieX - 18 * u, tieY - 6 * u, 36 * u, 12 * u, 6 * u); e.fill();
        e.strokeStyle = '#b07a10'; e.lineWidth = 1.5 * u; e.stroke();
        e.fillStyle = '#ffc53d'; e.beginPath(); e.moveTo(tieX - dir * 14 * u, tieY + 4 * u); e.lineTo(tieX - dir * 22 * u, tieY + 34 * u); e.lineTo(tieX - dir * 6 * u, tieY + 34 * u); e.closePath(); e.fill();
    }

    function tarima(e, g, v) {
        var t = g.tarima, u = g.u, h = g.h, M = v.madera, x0 = t.x, x1 = t.x + t.w, top = t.y, piso = t.y + t.h, base = g.base, P = 16 * u, k, x;
        e.fillStyle = 'rgba(40,20,5,0.3)'; elipse(e, (x0 + x1) / 2, base + 3 * u, t.w * 0.6, 10 * u); e.fill();
        // Telón de fondo con una luz suave en el centro.
        e.fillStyle = pliegues(e, x0, x1, '#6e1230', '#9c2244', 16); e.fillRect(x0, top, t.w, piso - top);
        e.fillStyle = radial(e, (x0 + x1) / 2, piso - (piso - top) * 0.35, 0, t.w * 0.55, [[0, 'rgba(255,214,150,0.3)'], [1, 'rgba(255,214,150,0)']]);
        e.fillRect(x0, top, t.w, piso - top);
        e.fillStyle = 'rgba(0,0,0,0.25)'; e.fillRect(x0, piso - 26 * u, t.w, 26 * u);
        // Piso de la tarima.
        var sup = 14 * u;
        e.fillStyle = grad(e, 0, piso - sup, 0, piso, [[0, claro(M.a, 0.3)], [1, M.a]]); e.fillRect(x0 - 10 * u, piso - sup, t.w + 20 * u, sup);
        e.strokeStyle = rgba(M.c, 0.35); e.lineWidth = 1.5 * u;
        for (x = x0; x < x1; x += 30 * u) { e.beginPath(); e.moveTo(x, piso - sup); e.lineTo(x + (x - (x0 + x1) / 2) * 0.06, piso); e.stroke(); }
        // Frente de tablas con banderitas de Colombia.
        e.fillStyle = grad(e, 0, piso, 0, base, [[0, M.b], [1, M.c]]); e.fillRect(x0 - 10 * u, piso, t.w + 20 * u, base - piso);
        e.fillStyle = 'rgba(30,15,5,0.4)'; for (x = x0 + 16 * u; x < x1; x += 26 * u) e.fillRect(x, piso, 2 * u, base - piso);
        e.fillStyle = 'rgba(255,240,210,0.4)'; e.fillRect(x0 - 10 * u, piso, t.w + 20 * u, 2.5 * u);
        var cols = ['#ffd43b', '#1c7ed6', '#e03131'];
        for (k = 0, x = x0 - 8 * u; x < x1 + 6 * u; x += 22 * u, k++) { e.fillStyle = cols[k % 3]; e.beginPath(); e.moveTo(x, piso + 3 * u); e.lineTo(x + 20 * u, piso + 3 * u); e.lineTo(x + 10 * u, piso + 19 * u); e.closePath(); e.fill(); }
        // Postes.
        [x0 + P / 2, x1 - P / 2].forEach(function (px) {
            e.fillStyle = grad(e, px - P / 2, 0, px + P / 2, 0, [[0, M.c], [0.4, claro(M.a, 0.15)], [1, M.c]]);
            e.fillRect(px - P / 2, top - h * 0.04, P, piso - top + h * 0.04);
            e.strokeStyle = oscuro(M.c, 0.3); e.lineWidth = 1.5 * u; e.strokeRect(px - P / 2, top - h * 0.04, P, piso - top + h * 0.04);
        });
        telon(e, x0 + P, top, piso - sup * 0.4, t.w * 0.3, 1, u);
        telon(e, x1 - P, top, piso - sup * 0.4, t.w * 0.3, -1, u);
        // Bambalina con flecos dorados.
        var n = 5, paso = (x1 - x0 - 2 * P) / n;
        for (k = 0; k < n; k++) {
            var xa = x0 + P + k * paso, xb = xa + paso, cy = top + h * 0.012;
            e.fillStyle = grad(e, 0, cy, 0, cy + h * 0.06, [[0, '#a8162e'], [1, '#e23a52']]);
            e.beginPath(); e.moveTo(xa, cy); e.lineTo(xb, cy); e.quadraticCurveTo((xa + xb) / 2, cy + h * 0.09, xa, cy); e.fill();
            e.strokeStyle = '#ffc53d'; e.lineWidth = 3 * u; e.beginPath(); e.moveTo(xb, cy); e.quadraticCurveTo((xa + xb) / 2, cy + h * 0.09, xa, cy); e.stroke();
            e.fillStyle = '#ffc53d'; elipse(e, xa, cy + 6 * u, 5 * u, 7 * u); e.fill();
        }
        // Cenefa pintada.
        var cTop = top - h * 0.045, cH = h * 0.057;
        e.fillStyle = 'rgba(0,0,0,0.25)'; e.fillRect(x0 - 12 * u, cTop + cH, t.w + 24 * u, 6 * u);
        e.fillStyle = grad(e, 0, cTop, 0, cTop + cH, [[0, '#24a3b5'], [1, '#126b78']]); caja(e, x0 - 14 * u, cTop, t.w + 28 * u, cH, 5 * u); e.fill();
        e.fillStyle = '#ffc53d'; e.fillRect(x0 - 14 * u, cTop + 3 * u, t.w + 28 * u, 3 * u); e.fillRect(x0 - 14 * u, cTop + cH - 6 * u, t.w + 28 * u, 3 * u);
        var flores = ['#ff6b6b', '#ffd43b', '#ffffff', '#ff9de2'];
        for (k = 0, x = x0 + 8 * u; x < x1; x += 36 * u, k++) {
            var fy = cTop + cH / 2;
            e.fillStyle = flores[k % 4];
            for (var p = 0; p < 5; p++) { var a = p / 5 * TAU; elipse(e, x + Math.cos(a) * 5 * u, fy + Math.sin(a) * 5 * u, 4 * u, 4 * u); e.fill(); }
            e.fillStyle = '#e8590c'; elipse(e, x, fy, 3 * u, 3 * u); e.fill();
        }
        e.strokeStyle = '#0c4a53'; e.lineWidth = 2 * u; caja(e, x0 - 14 * u, cTop, t.w + 28 * u, cH, 5 * u); e.stroke();
        // Guirnalda de bombillos (apagados; capasVivas los enciende).
        e.strokeStyle = '#2a2a2a'; e.lineWidth = 2 * u; e.beginPath();
        for (x = x0 + t.w * 0.05; x <= x0 + t.w * 0.95 + 1; x += 4 * u) { var yy = cableY(g, x); if (x === x0 + t.w * 0.05) e.moveTo(x, yy); else e.lineTo(x, yy); }
        e.stroke();
        bombillos(g).forEach(function (b) {
            e.fillStyle = '#2a2a2a'; e.fillRect(b.x - 3.5 * u, b.gancho, 7 * u, 6 * u);
            e.fillStyle = rgba(b.color, 0.45); elipse(e, b.x, b.y, 6 * u, 8 * u); e.fill();
            e.fillStyle = 'rgba(255,255,255,0.55)'; elipse(e, b.x - 2 * u, b.y - 3 * u, 1.8 * u, 2.6 * u); e.fill();
        });
    }

    function virutas(c, x, y, u, n, sem, M) {
        for (var k = 0; k < n; k++) {
            var px = x + (rg(sem + k) - 0.5) * 80 * u, py = y + (rg(sem + k + 9) - 0.5) * 26 * u, r = (7 + rg(sem + k + 3) * 7) * u, rot = rg(sem + k + 5) * TAU;
            c.fillStyle = 'rgba(40,20,5,0.18)'; elipse(c, px + 3 * u, py + 5 * u, r * 1.4, r * 0.5); c.fill();
            [[5.5, oscuro(M.b, 0.1)], [3.6, claro(M.a, 0.45)]].forEach(function (q) {
                c.strokeStyle = q[1]; c.lineWidth = q[0] * u; c.lineCap = 'round'; c.beginPath();
                for (var t = 0; t <= 1.001; t += 0.04) { var ang = t * 4.2 * Math.PI + rot, rr = r * (0.3 + t * 0.9), qx = px + Math.cos(ang) * rr * 1.5, qy = py + Math.sin(ang) * rr * 0.65; if (t === 0) c.moveTo(qx, qy); else c.lineTo(qx, qy); }
                c.stroke();
            });
        }
        c.fillStyle = rgba(claro(M.a, 0.35), 0.7);
        for (k = 0; k < 22; k++) { elipse(c, x + (rg(sem + k + 40) - 0.5) * 130 * u, y + (rg(sem + k + 60) - 0.5) * 34 * u, 1.6 * u, 1.1 * u); c.fill(); }
    }

    function martillo(c, x, y, u) {
        c.fillStyle = 'rgba(40,20,5,0.3)'; elipse(c, x + 6 * u, y + 14 * u, 96 * u, 12 * u, -0.15); c.fill();
        c.save(); c.translate(x, y); c.rotate(-0.28);
        c.fillStyle = grad(c, 0, -8 * u, 0, 8 * u, [[0, '#e8b070'], [0.5, '#b8763a'], [1, '#7a4a1e']]);
        caja(c, -84 * u, -8 * u, 156 * u, 16 * u, 8 * u); c.fill();
        c.strokeStyle = '#4a2a10'; c.lineWidth = 2 * u; c.stroke();
        c.strokeStyle = 'rgba(80,40,10,0.35)'; c.lineWidth = 1.2 * u;
        for (var k = 0; k < 6; k++) { c.beginPath(); c.moveTo(20 * u + k * 8 * u, -7 * u); c.lineTo(24 * u + k * 8 * u, 7 * u); c.stroke(); }
        var met = grad(c, -104 * u, 0, -74 * u, 0, [[0, '#5c666e'], [0.4, '#e9eef2'], [1, '#7c868e']]);
        c.fillStyle = met;
        c.beginPath(); c.moveTo(-100 * u, -26 * u); c.quadraticCurveTo(-106 * u, -60 * u, -74 * u, -68 * u); c.lineTo(-76 * u, -58 * u); c.quadraticCurveTo(-90 * u, -52 * u, -84 * u, -26 * u); c.closePath(); c.fill();
        c.strokeStyle = '#30363b'; c.stroke();
        caja(c, -104 * u, -30 * u, 30 * u, 50 * u, 5 * u); c.fill(); c.stroke();
        c.fillStyle = grad(c, -108 * u, 0, -70 * u, 0, [[0, '#4a5258'], [0.5, '#c9d0d5'], [1, '#5c666e']]);
        caja(c, -108 * u, 16 * u, 38 * u, 16 * u, 4 * u); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(-98 * u, -26 * u, 3 * u, 40 * u);
        c.restore();
    }

    function bolsa(c, x, y, u, sem) {
        c.fillStyle = 'rgba(40,20,5,0.3)'; elipse(c, x + 8 * u, y - 1 * u, 64 * u, 12 * u); c.fill();
        function forma() {
            c.beginPath(); c.moveTo(x - 46 * u, y - 6 * u);
            c.bezierCurveTo(x - 64 * u, y - 60 * u, x - 42 * u, y - 94 * u, x - 34 * u, y - 100 * u);
            c.lineTo(x + 34 * u, y - 100 * u);
            c.bezierCurveTo(x + 44 * u, y - 94 * u, x + 66 * u, y - 60 * u, x + 48 * u, y - 6 * u);
            c.quadraticCurveTo(x, y + 6 * u, x - 46 * u, y - 6 * u); c.closePath();
        }
        c.fillStyle = grad(c, x - 60 * u, 0, x + 60 * u, 0, [[0, '#8a6a3a'], [0.35, '#dcbc80'], [0.7, '#b08a50'], [1, '#6e4f24']]);
        forma(); c.fill();
        c.save(); forma(); c.clip();
        c.strokeStyle = 'rgba(90,60,20,0.2)'; c.lineWidth = 1.2 * u;
        for (var k = -70; k < 70; k += 6) { c.beginPath(); c.moveTo(x + k * u, y - 110 * u); c.lineTo(x + k * u + 8 * u, y + 10 * u); c.stroke(); }
        for (k = 0; k < 20; k++) { c.beginPath(); c.moveTo(x - 70 * u, y - k * 6 * u); c.lineTo(x + 70 * u, y - k * 6 * u - 4 * u); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; elipse(c, x - 22 * u, y - 52 * u, 12 * u, 34 * u, 0.15); c.fill();
        c.restore();
        c.strokeStyle = '#5a3e1a'; c.lineWidth = 2.4 * u; forma(); c.stroke();
        c.fillStyle = '#c9a468'; elipse(c, x, y - 100 * u, 40 * u, 13 * u); c.fill(); c.stroke();
        c.fillStyle = '#3a2a14'; elipse(c, x, y - 101 * u, 31 * u, 8 * u); c.fill();
        for (k = 0; k < 16; k++) {
            var sx = x + (rg(k + 120) - 0.5) * 52 * u, sy = y - 103 * u - rg(k + 140) * 9 * u;
            c.fillStyle = sem; elipse(c, sx, sy, 5 * u, 4 * u, rg(k) * 3); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.45)'; elipse(c, sx - 1.5 * u, sy - 1.5 * u, 1.5 * u, 1 * u); c.fill();
        }
        c.strokeStyle = '#6b4a24'; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(x - 36 * u, y - 86 * u); c.quadraticCurveTo(x, y - 78 * u, x + 37 * u, y - 86 * u); c.stroke();
        c.beginPath(); c.moveTo(x + 30 * u, y - 84 * u); c.quadraticCurveTo(x + 44 * u, y - 70 * u, x + 38 * u, y - 58 * u); c.stroke();
        for (k = 0; k < 7; k++) {
            var dx = x + 50 * u + rg(k + 160) * 40 * u, dy = y - 4 * u + (rg(k + 170) - 0.5) * 14 * u;
            c.fillStyle = sem; elipse(c, dx, dy, 4.6 * u, 3.6 * u, rg(k + 3) * 3); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.45)'; elipse(c, dx - 1.3 * u, dy - 1.3 * u, 1.3 * u, 0.9 * u); c.fill();
        }
    }

    function tarro(c, x, y, u, col) {
        c.fillStyle = 'rgba(40,20,5,0.3)'; elipse(c, x + 14 * u, y + 2 * u, 66 * u, 12 * u); c.fill();
        // Tapa recostada detrás.
        c.fillStyle = grad(c, x + 30 * u, 0, x + 70 * u, 0, [[0, '#8d969d'], [0.5, '#e3e8ec'], [1, '#7d868d']]);
        elipse(c, x + 52 * u, y - 30 * u, 14 * u, 34 * u, 0.2); c.fill();
        c.strokeStyle = '#3c4449'; c.lineWidth = 2 * u; c.stroke();
        c.fillStyle = col; elipse(c, x + 52 * u, y - 30 * u, 8 * u, 26 * u, 0.2); c.fill();
        function cuerpo() { c.beginPath(); c.moveTo(x - 38 * u, y - 84 * u); c.lineTo(x - 38 * u, y); c.ellipse(x, y, 38 * u, 10 * u, 0, Math.PI, 0, true); c.lineTo(x + 38 * u, y - 84 * u); c.closePath(); }
        c.fillStyle = grad(c, x - 38 * u, 0, x + 38 * u, 0, [[0, '#6b747b'], [0.3, '#e3e8ec'], [0.6, '#aeb7be'], [1, '#5f686f']]);
        cuerpo(); c.fill();
        c.save(); cuerpo(); c.clip();
        c.fillStyle = col; c.fillRect(x - 40 * u, y - 62 * u, 80 * u, 38 * u);
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x - 40 * u, y - 58 * u, 80 * u, 4 * u);
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + 14 * u, y - 90 * u, 30 * u, 100 * u);
        c.fillStyle = 'rgba(255,255,255,0.9)'; elipse(c, x - 6 * u, y - 40 * u, 7 * u, 9 * u); c.fill();
        c.fillStyle = col; elipse(c, x - 6 * u, y - 38 * u, 4 * u, 5 * u); c.fill();
        c.fillStyle = col;
        [[-26, 30], [-8, 18], [18, 40]].forEach(function (q) { caja(c, x + q[0] * u, y - 86 * u, 9 * u, q[1] * u, 4.5 * u); c.fill(); });
        c.restore();
        c.strokeStyle = '#3c4449'; c.lineWidth = 2.2 * u; cuerpo(); c.stroke();
        c.fillStyle = '#c9d0d5'; elipse(c, x, y - 84 * u, 38 * u, 10 * u); c.fill(); c.stroke();
        c.fillStyle = col; elipse(c, x, y - 84 * u, 32 * u, 7 * u); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)'; elipse(c, x - 12 * u, y - 86 * u, 8 * u, 2 * u); c.fill();
        // Brocha metida en la pintura.
        c.save(); c.translate(x + 6 * u, y - 86 * u); c.rotate(-0.55);
        c.fillStyle = grad(c, -10 * u, 0, 10 * u, 0, [[0, '#b9bfc4'], [0.5, '#ffffff'], [1, '#868d93']]); c.fillRect(-9 * u, -26 * u, 18 * u, 22 * u);
        c.fillStyle = grad(c, -6 * u, 0, 6 * u, 0, [[0, '#d9480f'], [0.5, '#ff8a3d'], [1, '#a8380a']]); caja(c, -6 * u, -84 * u, 12 * u, 60 * u, 6 * u); c.fill();
        c.strokeStyle = '#5a2306'; c.lineWidth = 1.5 * u; c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-3 * u, -80 * u, 2 * u, 50 * u);
        c.restore();
    }

    function clavosYlapiz(c, x, y, u) {
        for (var k = 0; k < 5; k++) {
            var a = rg(k + 300) * Math.PI, px = x + (rg(k + 310) - 0.5) * 50 * u, py = y + (rg(k + 320) - 0.5) * 18 * u, L = 22 * u;
            c.strokeStyle = '#6c757d'; c.lineWidth = 2.6 * u; c.lineCap = 'round';
            c.beginPath(); c.moveTo(px - Math.cos(a) * L / 2, py - Math.sin(a) * L / 2 * 0.4); c.lineTo(px + Math.cos(a) * L / 2, py + Math.sin(a) * L / 2 * 0.4); c.stroke();
            c.fillStyle = '#adb5bd'; elipse(c, px - Math.cos(a) * L / 2, py - Math.sin(a) * L / 2 * 0.4, 3.4 * u, 2.4 * u); c.fill();
        }
        c.save(); c.translate(x + 30 * u, y + 30 * u); c.rotate(0.12);
        c.fillStyle = 'rgba(40,20,5,0.25)'; c.fillRect(-36 * u, 6 * u, 84 * u, 6 * u);
        c.fillStyle = '#e03131'; caja(c, -40 * u, -6 * u, 70 * u, 12 * u, 2 * u); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(-38 * u, -4 * u, 66 * u, 2.5 * u);
        c.fillStyle = '#f0c48a'; c.beginPath(); c.moveTo(30 * u, -6 * u); c.lineTo(46 * u, -2 * u); c.lineTo(46 * u, 2 * u); c.lineTo(30 * u, 6 * u); c.closePath(); c.fill();
        c.fillStyle = '#343a40'; c.fillRect(44 * u, -2 * u, 4 * u, 4 * u);
        c.restore();
    }

    function banco(e, g, v) {
        var w = g.w, h = g.h, u = g.u, M = v.madera, y0 = g.bancoTop, y1 = g.bancoFrente, y2 = y1 + h * 0.06, x, p, j;
        e.fillStyle = grad(e, 0, y0 - 14 * u, 0, y0, [[0, 'rgba(40,20,5,0)'], [1, 'rgba(40,20,5,0.32)']]); e.fillRect(0, y0 - 14 * u, w, 14 * u);
        var cortes = [0, 0.2, 0.44, 0.71, 1];
        for (p = 0; p < 4; p++) {
            var a = y0 + (y1 - y0) * cortes[p], b = y0 + (y1 - y0) * cortes[p + 1], ph = b - a, tono = p % 2 ? 0.05 : 0.14;
            e.fillStyle = grad(e, 0, a, 0, b, [[0, claro(M.a, tono)], [0.6, M.a], [1, mez(M.a, M.b, 0.55)]]); e.fillRect(0, a, w, ph);
            e.save(); e.beginPath(); e.rect(0, a, w, ph); e.clip();
            for (j = 0; j < 7; j++) {
                var yy = a + ph * (j + 0.5) / 7, amp = ph * 0.12, fase = rg(p * 13 + j) * 6, fr = 0.004 + rg(p * 7 + j) * 0.006;
                e.strokeStyle = j % 3 === 0 ? 'rgba(255,235,200,0.18)' : rgba(M.c, 0.24); e.lineWidth = (1.2 + rg(j + p) * 1.6) * u;
                e.beginPath();
                for (x = 0; x <= w + 12; x += 12) { var yv = yy + Math.sin(x / u * fr + fase) * amp + Math.sin(x / u * 0.03 + j) * amp * 0.25; if (x === 0) e.moveTo(x, yv); else e.lineTo(x, yv); }
                e.stroke();
            }
            for (j = 0; j < 2; j++) {
                var kx = w * (0.08 + rg(p * 5 + j * 2 + 1) * 0.84), ky = (a + b) / 2 + (rg(p * 5 + j + 2) - 0.5) * ph * 0.3;
                e.fillStyle = oscuro(M.b, 0.15); elipse(e, kx, ky, 6 * u, 2.6 * u); e.fill();
                e.strokeStyle = rgba(M.c, 0.35); e.lineWidth = 1.4 * u;
                for (var r = 1; r < 4; r++) { elipse(e, kx, ky, (6 + r * 9) * u, (2.6 + r * 3) * u); e.stroke(); }
            }
            var jx = w * (0.1 + rg(p * 3 + 4) * 0.8);
            e.fillStyle = 'rgba(40,20,5,0.55)'; e.fillRect(jx, a, 2.5 * u, ph);
            e.fillStyle = '#5c5c5c';
            [[-9, 0.25], [7, 0.25], [-9, 0.75], [7, 0.75]].forEach(function (q) { elipse(e, jx + q[0] * u, a + ph * q[1], 2.6 * u, 2 * u); e.fill(); });
            e.restore();
            e.fillStyle = 'rgba(255,240,210,0.2)'; e.fillRect(0, a, w, 1.6 * u);
            if (p < 3) { e.fillStyle = 'rgba(40,20,5,0.55)'; e.fillRect(0, b - 2 * u, w, 2.5 * u); }
        }
        e.fillStyle = grad(e, 0, y0, 0, y0 + (y1 - y0) * 0.35, [[0, 'rgba(30,15,5,0.3)'], [1, 'rgba(30,15,5,0)']]); e.fillRect(0, y0, w, (y1 - y0) * 0.35);
        e.fillStyle = grad(e, 0, 0, w, 0, [[0, 'rgba(255,236,190,0.16)'], [0.5, 'rgba(255,236,190,0.04)'], [1, 'rgba(60,30,10,0.12)']]); e.fillRect(0, y0, w, y1 - y0);
        // Canto delantero.
        e.fillStyle = grad(e, 0, y1, 0, y2, [[0, M.b], [1, oscuro(M.c, 0.15)]]); e.fillRect(0, y1, w, y2 - y1);
        e.strokeStyle = rgba(M.c, 0.4); e.lineWidth = 1.4 * u;
        for (j = 0; j < 3; j++) { e.beginPath(); for (x = 0; x <= w + 12; x += 12) { var yc = y1 + (y2 - y1) * (0.3 + j * 0.22) + Math.sin(x / u * 0.008 + j * 2) * 2 * u; if (x === 0) e.moveTo(x, yc); else e.lineTo(x, yc); } e.stroke(); }
        e.fillStyle = 'rgba(255,240,210,0.5)'; e.fillRect(0, y1, w, 2.5 * u);
        e.fillStyle = 'rgba(0,0,0,0.3)'; e.fillRect(0, y2 - 3 * u, w, 3 * u);
        // Debajo del banco: sombra, patas y travesaño.
        e.fillStyle = grad(e, 0, y2, 0, h, [[0, '#2a1709'], [1, '#140a03']]); e.fillRect(0, y2, w, h - y2);
        e.fillStyle = grad(e, 0, y2 + (h - y2) * 0.45, 0, y2 + (h - y2) * 0.45 + 14 * u, [[0, M.c], [1, oscuro(M.c, 0.35)]]); e.fillRect(0, y2 + (h - y2) * 0.45, w, 14 * u);
        [w * 0.035, w * 0.5, w * 0.965].forEach(function (px) {
            e.fillStyle = grad(e, px - 20 * u, 0, px + 20 * u, 0, [[0, oscuro(M.c, 0.2)], [0.45, M.b], [1, oscuro(M.c, 0.3)]]);
            e.fillRect(px - 20 * u, y2, 40 * u, h - y2);
        });
        // Objetos sobre el banco (lejos del centro, donde va el instrumento).
        var sem = v.semilla && typeof v.semilla.c === 'number' ? css(v.semilla.c) : '#d62828';
        virutas(e, w * 0.04, y0 + 18 * u, u, 4, 11, M);
        virutas(e, w * 0.29, g.bancoFrente - 22 * u, u, 3, 23, M);
        virutas(e, w * 0.66, y0 + 62 * u, u, 5, 37, M);
        virutas(e, w * 0.75, g.bancoFrente - 14 * u, u, 3, 51, M);
        martillo(e, Math.max(w * 0.095, 116 * u), h * 0.8, u);
        bolsa(e, w * 0.2, g.bancoY + 8 * u, u, sem);
        tarro(e, w * 0.835, g.bancoY + 4 * u, u, '#1c9ad6');
        clavosYlapiz(e, w * 0.92, h * 0.815, u);
    }

    /* ── Luces y acabado ────────────────────────────────────────── */

    function luces(c, g, H, ventanas) {
        var u = g.u, w = g.w, h = g.h;
        if (H.farolitos) {
            ventanas.forEach(function (q, k) {
                if (rg(k + 77) < 0.25) return;
                c.fillStyle = grad(c, 0, q.y, 0, q.y + q.h, [[0, '#ffe9a8'], [1, '#ffaa40']]); c.fillRect(q.x, q.y, q.w, q.h);
                barrotes(c, q.x, q.y, q.w, q.h, u);
            });
            c.save(); c.globalCompositeOperation = 'lighter';
            ventanas.forEach(function (q, k) {
                if (rg(k + 77) < 0.25) return;
                var cx = q.x + q.w / 2, cy = q.y + q.h / 2;
                c.fillStyle = radial(c, cx, cy, 0, 60 * u, [[0, 'rgba(255,170,70,0.28)'], [1, 'rgba(255,170,70,0)']]); c.fillRect(cx - 60 * u, cy - 60 * u, 120 * u, 120 * u);
            });
            farolitos(g).forEach(function (f) {
                c.fillStyle = radial(c, f.x, f.y, 0, 130 * u, [[0, 'rgba(255,190,100,0.55)'], [1, 'rgba(255,190,100,0)']]); c.fillRect(f.x - 130 * u, f.y - 130 * u, 260 * u, 260 * u);
            });
            c.fillStyle = radial(c, g.cx, g.bancoY, 0, w * 0.5, [[0, 'rgba(255,170,90,0.26)'], [1, 'rgba(255,170,90,0)']]); c.fillRect(0, g.bancoTop - h * 0.2, w, h);
            var t = g.tarima;
            c.fillStyle = radial(c, t.x + t.w / 2, t.y + t.h * 0.6, 0, t.w * 0.6, [[0, 'rgba(255,140,90,0.18)'], [1, 'rgba(255,140,90,0)']]); c.fillRect(t.x - t.w * 0.2, t.y - t.h * 0.2, t.w * 1.4, t.h * 1.5);
            c.restore();
            farolitos(g).forEach(function (f) { farolVidrio(c, f, u, true); });
        } else if (H.tinte) {
            c.save(); c.globalCompositeOperation = 'lighter';
            c.fillStyle = radial(c, w * H.astroX, h * H.astroY, 0, w * 0.55, [[0, 'rgba(255,160,80,0.18)'], [1, 'rgba(255,160,80,0)']]); c.fillRect(0, 0, w, h);
            c.restore();
        }
    }

    function vineta(c, g) {
        var w = g.w, h = g.h;
        c.fillStyle = radial(c, w / 2, h * 0.45, Math.min(w, h) * 0.45, Math.max(w, h) * 0.85, [[0, 'rgba(30,15,5,0)'], [1, 'rgba(30,15,5,0.3)']]);
        c.fillRect(0, 0, w, h);
    }

    /* ── Fondo completo ─────────────────────────────────────────── */

    function fondo(scene, w, h, v) {
        w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
        var hora = HORAS[v.hora] ? v.hora : 'manana', H = HORAS[hora];
        var clave = 'ta_patio_' + hora + '_' + v.madera.a + '_' + (v.semilla ? v.semilla.n : '') + '_' + w + 'x' + h;
        return textura(scene, clave, w, h, function (c) {
            var g = geometria(w, h), u = g.u, ventanas = [];
            cielo(c, g, H);
            // El paisaje se pinta aparte para teñirlo según la hora sin tocar el cielo.
            var cv = lienzo(w, h), e = cv.getContext('2d');
            montes(e, g, H);
            palma(e, w * 0.045, g.horizonte - 120 * u, 230 * u, u, 1);
            palma(e, w * 0.31, g.horizonte - 150 * u, 210 * u, u, -1);
            casas(e, g, v, ventanas);
            hueco(e, g);
            suelo(e, g);
            farolitos(g).forEach(function (f) { farol(e, g, f); });
            tarima(e, g, v);
            banco(e, g, v);
            if (H.tinte) { e.save(); e.globalCompositeOperation = 'source-atop'; e.fillStyle = H.tinte; e.fillRect(0, 0, w, h); e.restore(); }
            c.drawImage(cv, 0, 0);
            luces(c, g, H, ventanas);
            vineta(c, g);
        });
    }

    /* ── Instrumentos ───────────────────────────────────────────── */

    /** Cuerpo del tambor (420×520): boca en (210, 70), aros arriba y abajo y cuerdas en zigzag. */
    function tambor(scene, v) {
        var M = v.madera;
        return textura(scene, 'ta_tambor_' + M.a + M.b, TAMBOR.w, TAMBOR.h, function (c) {
            var cx = TAMBOR.bocaX, bY = TAMBOR.bocaY, rx = TAMBOR.bocaRx, ry = TAMBOR.bocaRy, fY = 482, rxF = 150, ryF = 30, k, y;
            function silueta() {
                c.beginPath(); c.moveTo(cx - rx, bY);
                c.bezierCurveTo(cx - rx - 8, 220, cx - rxF - 16, 380, cx - rxF, fY);
                c.ellipse(cx, fY, rxF, ryF, 0, Math.PI, 0, true);
                c.bezierCurveTo(cx + rxF + 16, 380, cx + rx + 8, 220, cx + rx, bY);
                c.ellipse(cx, bY, rx, ry, 0, 0, Math.PI, true);
                c.closePath();
            }
            c.fillStyle = grad(c, cx - rx, 0, cx + rx, 0, [[0, M.c], [0.12, M.b], [0.3, M.a], [0.42, claro(M.a, 0.2)], [0.58, M.a], [0.84, M.b], [1, M.c]]);
            silueta(); c.fill();
            c.save(); silueta(); c.clip();
            for (k = 0; k < 18; k++) {
                var xk = cx - rx + (k + 0.5) / 18 * 2 * rx;
                c.strokeStyle = k % 4 === 0 ? 'rgba(255,230,190,0.16)' : rgba(M.c, 0.32); c.lineWidth = 1.5 + rg(k) * 1.5;
                c.beginPath();
                for (y = bY; y <= fY + 30; y += 6) { var t = (y - bY) / (fY - bY), fx = cx + (xk - cx) * (1 - t * (1 - rxF / rx)) + Math.sin(y * 0.05 + k * 1.7) * 2.5; if (y === bY) c.moveTo(fx, y); else c.lineTo(fx, y); }
                c.stroke();
            }
            [[cx - 70, 300, 1], [cx + 85, 210, 0.8]].forEach(function (q) {
                c.fillStyle = oscuro(M.b, 0.25); elipse(c, q[0], q[1], 5 * q[2], 10 * q[2]); c.fill();
                c.strokeStyle = rgba(M.c, 0.45); c.lineWidth = 1.6;
                for (var r = 1; r < 4; r++) { elipse(c, q[0], q[1], (5 + r * 5) * q[2], (10 + r * 9) * q[2]); c.stroke(); }
            });
            c.fillStyle = grad(c, cx - 130, 0, cx - 50, 0, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.32)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(cx - 130, 0, 80, 520);
            c.fillStyle = grad(c, 0, 360, 0, 520, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]); c.fillRect(0, 360, 420, 160);
            c.restore();
            // Cuerdas en zigzag entre el aro de arriba y el de abajo (solo la mitad visible).
            var N = 8, arriba = [], abajo = [];
            for (k = 0; k <= N; k++) {
                var th = (-78 + k * 156 / N) * Math.PI / 180, th2 = (-78 + (k + 0.5) * 156 / N) * Math.PI / 180;
                arriba.push({ x: cx + (rx + 2) * Math.sin(th), y: bY + 30 + ry * Math.cos(th) });
                if (k < N) abajo.push({ x: cx + (rxF + 4) * Math.sin(th2), y: fY - 16 + ryF * Math.cos(th2) });
            }
            [[10, '#6b4a24'], [6.5, '#f3e3bd'], [2, 'rgba(255,255,255,0.7)']].forEach(function (q, n) {
                c.strokeStyle = q[1]; c.lineWidth = q[0]; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
                for (var i = 0; i <= N; i++) {
                    var pa = arriba[i];
                    if (i === 0) c.moveTo(pa.x - (n === 2 ? 1.5 : 0), pa.y); else c.lineTo(pa.x - (n === 2 ? 1.5 : 0), pa.y);
                    if (i < N) c.lineTo(abajo[i].x - (n === 2 ? 1.5 : 0), abajo[i].y);
                }
                c.stroke();
            });
            // Aro de abajo.
            c.lineCap = 'butt';
            c.strokeStyle = oscuro(M.c, 0.15); c.lineWidth = 24; c.beginPath(); c.ellipse(cx, fY - 12, rxF + 6, ryF, 0, 0, Math.PI); c.stroke();
            c.strokeStyle = claro(M.b, 0.15); c.lineWidth = 5; c.beginPath(); c.ellipse(cx, fY - 22, rxF + 6, ryF, 0, 0.15, Math.PI - 0.15); c.stroke();
            abajo.forEach(function (p) { c.fillStyle = '#e8d3a0'; elipse(c, p.x, p.y + 2, 6, 5); c.fill(); c.strokeStyle = '#6b4a24'; c.lineWidth = 2; c.stroke(); });
            // Aro de arriba.
            c.strokeStyle = oscuro(M.c, 0.1); c.lineWidth = 28; c.beginPath(); c.ellipse(cx, bY + 18, rx + 4, ry + 2, 0, 0, Math.PI); c.stroke();
            c.strokeStyle = M.b; c.lineWidth = 16; c.beginPath(); c.ellipse(cx, bY + 14, rx + 4, ry + 2, 0, 0, Math.PI); c.stroke();
            c.strokeStyle = 'rgba(255,240,210,0.5)'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, bY + 9, rx + 4, ry + 2, 0, 0.2, Math.PI - 0.2); c.stroke();
            arriba.forEach(function (p) { c.fillStyle = '#e8d3a0'; elipse(c, p.x, p.y - 2, 6, 5); c.fill(); c.strokeStyle = '#6b4a24'; c.lineWidth = 2; c.stroke(); });
            // Boca.
            c.fillStyle = grad(c, 0, bY - ry, 0, bY + ry, [[0, claro(M.a, 0.2)], [1, M.b]]); elipse(c, cx, bY, rx, ry); c.fill();
            c.fillStyle = radial(c, cx, bY + 8, 10, rx - 12, [[0, '#4a2c12'], [1, '#1e1006']]); elipse(c, cx, bY, rx - 14, ry - 9); c.fill();
            c.strokeStyle = '#3a200c'; c.lineWidth = 4; silueta(); c.stroke();
            elipse(c, cx, bY, rx, ry); c.stroke();
        });
    }

    /** Cuero del tambor (400×104): elipse del tamaño de la boca del tambor. */
    function parche(scene, cu) {
        return textura(scene, 'ta_parche_' + cu.a + cu.b, 400, 104, function (c) {
            var cx = 200, cy = 52, rx = 190, ry = 46;
            c.fillStyle = radial(c, 170, 40, 6, 200, [[0, '#fffaf0'], [0.4, cu.a], [1, cu.b]]); elipse(c, cx, cy, rx, ry); c.fill();
            c.save(); elipse(c, cx, cy, rx, ry); c.clip();
            c.strokeStyle = 'rgba(140,100,50,0.13)'; c.lineWidth = 1.4;
            for (var k = 0; k < 26; k++) { var x = 20 + rg(k + 400) * 360, y = 10 + rg(k + 410) * 84; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 4 + rg(k) * 8, x + 30 + rg(k + 3) * 20, y + (rg(k + 5) - 0.5) * 10); c.stroke(); }
            c.fillStyle = 'rgba(120,80,30,0.13)';
            [[110, 44, 18, 7], [258, 62, 24, 8], [196, 34, 11, 5], [300, 40, 9, 4]].forEach(function (q) { elipse(c, q[0], q[1], q[2], q[3]); c.fill(); });
            c.restore();
            c.strokeStyle = 'rgba(100,60,20,0.35)'; c.lineWidth = 7; elipse(c, cx, cy, rx - 4, ry - 3); c.stroke();
            c.fillStyle = 'rgba(255,255,255,0.35)'; elipse(c, 150, 36, 64, 12, -0.08); c.fill();
            c.strokeStyle = '#6b4a24'; c.lineWidth = 3; elipse(c, cx, cy, rx, ry); c.stroke();
        });
    }

    /** Totumo de la maraca (200×190): boca en (100, 52), cuerpo centrado en (100, 112).
     *  Con `cerrado`: sin boca y con el anillo del mango abajo (la maraca ya armada, de pie). */
    function totumo(scene, cerrado) {
        return textura(scene, 'ta_totumo2' + (cerrado ? 'c' : ''), 200, 190, function (c) {
            c.fillStyle = radial(c, 72, 88, 8, 110, [[0, '#f2c27c'], [0.55, '#c0803a'], [1, '#6a3d14']]);
            elipse(c, 100, 112, 78, 74); c.fill();
            c.save(); elipse(c, 100, 112, 78, 74); c.clip();
            c.fillStyle = 'rgba(90,50,15,0.14)';
            for (var k = 0; k < 18; k++) { elipse(c, 30 + rg(k + 500) * 140, 50 + rg(k + 510) * 130, 4 + rg(k + 520) * 9, 3 + rg(k + 530) * 6, rg(k) * 3); c.fill(); }
            c.strokeStyle = '#5a3210'; c.lineWidth = 4; c.lineJoin = 'round';
            c.beginPath(); for (k = 0; k <= 12; k++) { var x = 26 + k * 12.5, y = 118 + (k % 2 ? -9 : 9); if (k === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
            c.strokeStyle = 'rgba(90,50,15,0.45)'; c.lineWidth = 2; c.beginPath(); c.ellipse(100, 104, 80, 12, 0, 0, Math.PI); c.stroke(); c.beginPath(); c.ellipse(100, 132, 80, 12, 0, 0, Math.PI); c.stroke();
            c.fillStyle = grad(c, 0, 120, 0, 190, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.28)']]); c.fillRect(0, 120, 200, 70);
            c.restore();
            c.fillStyle = 'rgba(255,255,255,0.42)'; elipse(c, 64, 94, 14, 28, -0.5); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.7)'; elipse(c, 58, 82, 4, 8, -0.5); c.fill();
            c.strokeStyle = '#4a2a0c'; c.lineWidth = 3.5; elipse(c, 100, 112, 78, 74); c.stroke();
            if (cerrado) {
                // Anillo donde entra el mango (abajo); la boca queda tapada.
                c.fillStyle = '#7a4a1e'; elipse(c, 100, 178, 24, 8); c.fill(); c.strokeStyle = '#4a2a0c'; c.lineWidth = 2.5; c.stroke();
                c.fillStyle = 'rgba(255,235,190,0.5)'; elipse(c, 94, 175, 10, 2.5); c.fill();
                return;
            }
            c.fillStyle = '#c99a5a'; elipse(c, 100, 52, 42, 14); c.fill(); c.strokeStyle = '#6b4218'; c.lineWidth = 3; c.stroke();
            c.fillStyle = radial(c, 100, 56, 2, 40, [[0, '#4a2c12'], [1, '#1e1006']]); elipse(c, 100, 52, 34, 10); c.fill();
        });
    }

    /** Mango torneado de la maraca (150×34, horizontal; la escena lo gira). */
    function mango(scene, v) {
        var M = v.madera;
        return textura(scene, 'ta_mango2_' + M.a, 150, 34, function (c) {
            var g = grad(c, 0, 4, 0, 30, [[0, claro(M.a, 0.3)], [0.45, M.a], [1, M.c]]);
            c.fillStyle = g; c.strokeStyle = oscuro(M.c, 0.3); c.lineWidth = 2;
            caja(c, 4, 10, 18, 14, 4); c.fill(); c.stroke();
            c.beginPath(); c.moveTo(20, 8); c.lineTo(116, 6); c.quadraticCurveTo(124, 17, 116, 28); c.lineTo(20, 26); c.closePath(); c.fill(); c.stroke();
            elipse(c, 132, 17, 15, 14); c.fill(); c.stroke();
            c.fillStyle = oscuro(M.b, 0.1); c.fillRect(26, 8, 5, 18); c.fillRect(104, 7, 5, 20);
            c.strokeStyle = rgba(M.c, 0.35); c.lineWidth = 1.2;
            for (var k = 0; k < 3; k++) { c.beginPath(); c.moveTo(34, 12 + k * 5); c.quadraticCurveTo(70, 10 + k * 5 + (k - 1) * 2, 100, 12 + k * 5); c.stroke(); }
            c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(32, 10, 72, 3); elipse(c, 127, 11, 6, 3); c.fill();
        });
    }

    /** Caña de la guacharaca (520×80). */
    function cana(scene) {
        return textura(scene, 'ta_cana', 520, 80, function (c) {
            c.fillStyle = grad(c, 0, 8, 0, 72, [[0, '#f2e39a'], [0.4, '#d4bb55'], [1, '#8a7a28']]);
            caja(c, 6, 8, 508, 64, 30); c.fill();
            c.save(); caja(c, 6, 8, 508, 64, 30); c.clip();
            c.strokeStyle = 'rgba(110,90,20,0.25)'; c.lineWidth = 1.2;
            for (var k = 0; k < 9; k++) { c.beginPath(); c.moveTo(10, 14 + k * 7); c.lineTo(510, 15 + k * 7 + (k % 2 ? 1 : -1)); c.stroke(); }
            [0.3, 0.68].forEach(function (f) {
                var x = 520 * f;
                c.fillStyle = '#8a7a28'; c.fillRect(x - 5, 8, 10, 64);
                c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x - 5, 8, 3, 64);
                c.fillStyle = 'rgba(60,50,10,0.35)'; c.fillRect(x + 5, 8, 4, 64);
            });
            c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(30, 17, 460, 8);
            c.fillStyle = grad(c, 0, 40, 0, 72, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.22)']]); c.fillRect(0, 40, 520, 32);
            c.restore();
            c.strokeStyle = '#5c4f14'; c.lineWidth = 3; caja(c, 6, 8, 508, 64, 30); c.stroke();
            c.fillStyle = '#c9b04a'; elipse(c, 22, 40, 10, 28); c.fill(); c.stroke();
            c.fillStyle = '#3a3008'; elipse(c, 22, 40, 6, 21); c.fill();
        });
    }

    /** Trinche de la guacharaca (190×50): púas de alambre a la izquierda, mango de madera a la derecha. */
    function trinche(scene) {
        return textura(scene, 'ta_trinche', 190, 50, function (c) {
            [13, 21, 29, 37].forEach(function (y) {
                c.strokeStyle = '#3c4449'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(106, 25 + (y - 25) * 0.5); c.quadraticCurveTo(60, y, 10, y + 2); c.stroke();
                c.strokeStyle = '#c9d0d5'; c.lineWidth = 2.6; c.stroke();
                c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(100, 25 + (y - 25) * 0.5 - 1); c.quadraticCurveTo(60, y - 1, 16, y + 1); c.stroke();
            });
            c.fillStyle = grad(c, 0, 14, 0, 36, [[0, '#e3e8ec'], [0.5, '#9aa5ae'], [1, '#5c666e']]); caja(c, 100, 14, 14, 22, 3); c.fill();
            c.strokeStyle = '#30363b'; c.lineWidth = 1.5; c.stroke();
            c.fillStyle = grad(c, 0, 10, 0, 40, [[0, '#f0b878'], [0.45, '#c98a4a'], [1, '#7a4a1e']]); caja(c, 112, 10, 74, 30, 14); c.fill();
            c.strokeStyle = '#4a2a10'; c.lineWidth = 2; c.stroke();
            c.strokeStyle = 'rgba(80,40,10,0.35)'; c.lineWidth = 1.2; for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(126 + k * 12, 12); c.lineTo(130 + k * 12, 38); c.stroke(); }
            c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(120, 14, 56, 3);
        });
    }

    /** Palito de clave (230×34): cilindro de madera con la veta y la cara del corte. */
    function clave(scene, v) {
        var M = v.madera;
        return textura(scene, 'ta_clave2_' + M.a, 230, 34, function (c) {
            c.fillStyle = grad(c, 0, 2, 0, 32, [[0, claro(M.a, 0.3)], [0.4, M.a], [1, M.c]]);
            caja(c, 2, 2, 226, 30, 15); c.fill();
            c.save(); caja(c, 2, 2, 226, 30, 15); c.clip();
            c.strokeStyle = rgba(M.c, 0.35); c.lineWidth = 1.3;
            for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(6, 8 + k * 6); c.bezierCurveTo(70, 6 + k * 6, 130, 12 + k * 6, 210, 8 + k * 6); c.stroke(); }
            c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(14, 6, 196, 3.5);
            c.restore();
            c.strokeStyle = oscuro(M.c, 0.3); c.lineWidth = 2; caja(c, 2, 2, 226, 30, 15); c.stroke();
            c.fillStyle = claro(M.a, 0.35); elipse(c, 213, 17, 9, 14); c.fill(); c.stroke();
            c.strokeStyle = rgba(M.b, 0.6); c.lineWidth = 1; elipse(c, 213, 17, 5, 8); c.stroke(); elipse(c, 213, 17, 2, 3.5); c.stroke();
        });
    }

    /** Halo radial; `color` es 'rgba(r,g,b,A)' y la A se cambia por la opacidad. */
    function glow(scene, claveT, color) {
        return textura(scene, claveT, 128, 128, function (c) {
            c.fillStyle = radial(c, 64, 64, 0, 64, [[0, color.replace('A', '0.9')], [1, color.replace('A', '0')]]);
            c.fillRect(0, 0, 128, 128);
        });
    }

    function nube(scene, hora) {
        var H = HORAS[hora] || HORAS.manana;
        return textura(scene, 'ta_nube_' + hora, 280, 120, function (c) {
            function forma() {
                c.beginPath();
                [[70, 78, 40], [122, 58, 52], [180, 62, 46], [226, 80, 34]].forEach(function (q) { c.moveTo(q[0] + q[2], q[1]); c.arc(q[0], q[1], q[2], 0, TAU); });
                if (c.roundRect) c.roundRect(40, 70, 210, 42, 21); else c.rect(40, 70, 210, 42);
            }
            c.fillStyle = grad(c, 0, 6, 0, 112, [[0, '#ffffff'], [0.6, claro(H.nube, 0.4)], [1, H.nube]]);
            forma(); c.fill();
            c.fillStyle = 'rgba(255,255,255,0.5)'; elipse(c, 112, 36, 30, 12); c.fill();
        });
    }

    /* ── Capas animadas ─────────────────────────────────────────── */

    /** Banderines, nubes, pájaros (de día), luciérnagas y farolitos (de noche) y las 12 luces de la tarima. */
    function capasVivas(scene, v) {
        var H = HORAS[v.hora] || HORAS.manana, noche = !!H.farolitos, ADD = Phaser.BlendModes.ADD, vivo = true, ultimoS = 0;
        var banderas = (v.banderas && v.banderas.length ? v.banderas : [0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c, 0xcc5de8, 0xff922b, 0xf783ac]).map(function (n) { return noche ? numOscuro(n, 0.4) : n; });
        var nubes = [0, 1, 2].map(function () { return scene.add.image(-999, -999, nube(scene, v.hora)).setDepth(0.5).setAlpha(noche ? 0.28 : 0.92); });
        var aves = scene.add.graphics().setDepth(0.6);
        var luci = scene.add.graphics().setDepth(1.1).setBlendMode(ADD);
        var bg = scene.add.graphics().setDepth(1);
        var tFarol = glow(scene, 'ta_glow_farol', 'rgba(255,190,105,A)');
        var faroles = noche ? [0, 1, 2].map(function () { return scene.add.image(-999, -999, tFarol).setBlendMode(ADD).setDepth(1.2); }) : [];
        var tBlanco = glow(scene, 'ta_glow_blanco', 'rgba(255,255,240,A)');
        var bombs = [];
        for (var i = 0; i < 12; i++) {
            var cb = rgb(COLORES_BOMBILLO[i % COLORES_BOMBILLO.length]);
            bombs.push({
                halo: scene.add.image(-999, -999, glow(scene, 'ta_glow_bomb' + (i % COLORES_BOMBILLO.length), 'rgba(' + cb.join(',') + ',A)')).setBlendMode(ADD).setDepth(1.3).setVisible(false),
                nucleo: scene.add.image(-999, -999, tBlanco).setBlendMode(ADD).setDepth(1.31).setVisible(false),
                on: false, t0: 0
            });
        }
        var todos = nubes.concat([aves, luci, bg], faroles, bombs.map(function (b) { return b.halo; }), bombs.map(function (b) { return b.nucleo; }));

        function update(s, pulso) {
            if (!vivo || !bg.active) return;
            ultimoS = s; pulso = pulso || 0;
            var w = scene.scale.width, h = scene.scale.height, g = geometria(w, h), u = g.u, k;
            // Nubes que cruzan despacio.
            nubes.forEach(function (n, j) {
                var esc = u * (0.75 + 0.22 * ((j * 2) % 3)), span = w + 360 * u, vel = (7 + j * 4) * u;
                n.setScale(esc).setPosition(((s * vel + j * span / 3) % span) - 180 * u, h * (0.05 + j * 0.028));
            });
            // Banderines (papel picado) que se mecen más con la música.
            bg.clear();
            for (var fila = 0; fila < 2; fila++) {
                var y0 = h * (0.03 + fila * 0.045), caida = h * (0.055 - fila * 0.018), n = 16;
                bg.lineStyle(2, noche ? 0x2a1a10 : 0x5a3a1a, 0.8); bg.beginPath();
                for (k = 0; k <= 24; k++) { var kk0 = k / 24; bg.lineTo(kk0 * w, y0 + Math.sin(kk0 * Math.PI) * caida); }
                bg.strokePath();
                for (k = 0; k < n; k++) {
                    var kk = (k + 0.5) / n, bx = kk * w, by = y0 + Math.sin(kk * Math.PI) * caida;
                    var mec = Math.sin(s * 2 + k + fila) * (3 + pulso * 9), lar = h * 0.045;
                    bg.fillStyle(banderas[(k + fila * 3) % banderas.length], 0.95);
                    bg.fillTriangle(bx - w * 0.016, by, bx + w * 0.016, by, bx + mec, by + lar);
                    bg.fillStyle(0xffffff, noche ? 0.15 : 0.35); bg.fillTriangle(bx - w * 0.006, by + 2, bx + w * 0.006, by + 2, bx + mec * 0.9, by + lar * 0.5);
                }
            }
            // Pájaros de día; luciérnagas de noche.
            aves.clear(); luci.clear();
            if (!noche) {
                var P = 15, ciclo = Math.floor(s / P), pr = (s % P) / 9;
                if (pr <= 1) {
                    var dir = ciclo % 2 ? -1 : 1, yb = h * (0.08 + rg(ciclo + 3) * 0.1), span2 = w + 260 * u;
                    for (k = 0; k < 3; k++) {
                        var ax = dir > 0 ? -120 * u + pr * span2 - k * 46 * u : w + 120 * u - pr * span2 + k * 46 * u;
                        var ay = yb + (k % 2 ? 14 : -8) * u * (k ? 1 : 0) + Math.sin(s * 1.5 + k) * 5 * u;
                        var al = Math.sin(s * 11 + k * 1.3) * 8 * u, e2 = 16 * u * (1 - k * 0.12);
                        aves.lineStyle(3.2 * u, H.ave, 0.85); aves.beginPath();
                        aves.moveTo(ax - e2, ay - al); aves.lineTo(ax - e2 * 0.45, ay - al * 0.3 - 3 * u); aves.lineTo(ax, ay);
                        aves.lineTo(ax + e2 * 0.45, ay - al * 0.3 - 3 * u); aves.lineTo(ax + e2, ay - al); aves.strokePath();
                    }
                }
            } else {
                for (k = 0; k < 18; k++) {
                    var lx = ((rg(k + 40) * w + Math.sin(s * 0.35 + k) * 40 * u) % w + w) % w, ly = h * (0.42 + rg(k + 90) * 0.2) + Math.sin(s * 0.8 + k * 2.1) * 14 * u;
                    var la = lim(Math.sin(s * 2.4 + k * 1.9) * 0.6 + 0.4, 0, 1);
                    luci.fillStyle(0xffe680, la * 0.25); luci.fillCircle(lx, ly, 9 * u);
                    luci.fillStyle(0xfff6c0, la); luci.fillCircle(lx, ly, 2.6 * u);
                }
            }
            // Farolitos que laten.
            if (faroles.length) {
                var pf = farolitos(g);
                faroles.forEach(function (img, j) {
                    var f = pf[j], tam = 190 * u * (1 + 0.08 * pulso + 0.03 * Math.sin(s * 7 + j));
                    img.setPosition(f.x, f.y).setDisplaySize(tam, tam).setAlpha(lim(0.55 + 0.12 * Math.sin(s * 2.3 + j * 1.7) + 0.25 * pulso, 0, 1));
                });
            }
            // Luces de la tarima.
            var pb = bombillos(g);
            bombs.forEach(function (b, j) {
                if (!b.on) { b.halo.setVisible(false); b.nucleo.setVisible(false); return; }
                var p = pb[j], kq = lim((s - b.t0) / 0.35, 0, 1), e = kq < 1 ? salidaAtras(kq) : 1, pl = lim(pulso, 0, 1);
                var lat = 1 + 0.15 * pl + 0.05 * Math.sin(s * 3 + j);
                // Halo de color pequeño (≈ la separación entre bombillos) y alfa moderado: sumados en ADD no deben
                // quemar a blanco. Núcleo blanco chico: se lee como un bombillo encendido.
                b.halo.setVisible(true).setPosition(p.x, p.y).setDisplaySize(44 * u * e * lat, 44 * u * e * lat).setAlpha(0.5 + 0.15 * pl);
                b.nucleo.setVisible(true).setPosition(p.x, p.y).setDisplaySize(11 * u * e, 14 * u * e).setAlpha(0.8);
            });
        }

        function encender(n) {
            n = lim(Math.round(n || 0), 0, 12);
            bombs.forEach(function (b, j) { var on = j < n; if (on && !b.on) b.t0 = ultimoS; b.on = on; });
        }

        function destruir() {
            if (!vivo) return;
            vivo = false;
            todos.forEach(function (o) { if (o && o.scene) o.destroy(); });
        }

        return { update: update, encender: encender, destruir: destruir };
    }

    global.PedniaTallerArte = {
        HORAS: HORAS,
        TAMBOR: TAMBOR,
        geometria: geometria,
        bombillos: bombillos,
        farolitos: farolitos,
        fondo: fondo,
        tambor: tambor,
        parche: parche,
        totumo: totumo,
        mango: mango,
        cana: cana,
        trinche: trinche,
        clave: clave,
        glow: glow,
        capasVivas: capasVivas
    };
})(window);
