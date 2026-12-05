/**
 * PedniaTallerArte — dibujos de «El taller del perfumista» (La esencia concentrada, 5-6 años).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada pieza se dibuja centrada en (0,0) y mide ≈100 unidades.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'rosa', pared: ['#ffeaf1', '#ffc9dc'], petalo: 0xf06595, esencia: 0xf783ac, madera: ['#c98a4a', '#a86d34'] },
        { id: 'lavanda', pared: ['#f0e9ff', '#d3c3ff'], petalo: 0x9775fa, esencia: 0xb197fc, madera: ['#c08a52', '#9d6b3a'] },
        { id: 'menta', pared: ['#e3f8ec', '#b9ecd0'], petalo: 0xffa94d, esencia: 0xffc078, madera: ['#b9814a', '#946236'] }
    ];
    var CARTAS = ['perfume', 'campana', 'carro', 'algodon', 'jabon'];
    var TIPOS_FRASCO = ['frasco', 'bolsa', 'caja'];

    function geometria(w, h) { var u = h / 768; return { w: w, h: h, u: u, escenaY: h * 0.74, suelo: h * 0.92 }; }

    function hoja(c, x, y, len, ang, col) {
        c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.3, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.3, 0, 0); c.fill(); c.restore();
    }

    function botellaEstante(c, x, y, s, col) {
        c.fillStyle = col; c.beginPath(); c.arc(x, y - 18 * s, 18 * s, 0, 7); c.fill();
        c.fillRect(x - 6 * s, y - 52 * s, 12 * s, 22 * s);
        c.fillStyle = '#e9d8a6'; c.fillRect(x - 8 * s, y - 58 * s, 16 * s, 8 * s);
        c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(x - 7 * s, y - 22 * s, 4 * s, 8 * s, 0, 0, 7); c.fill();
    }

    function fondo(scene, w, h, v) {
        var clave = 'pn_taller_fondo_' + v.pal.id + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.escenaY); g.addColorStop(0, pal.pared[0]); g.addColorStop(1, pal.pared[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Papel pintado de florecitas.
        c.fillStyle = 'rgba(255,255,255,0.35)';
        for (var yy = 40 * u; yy < G.escenaY; yy += 90 * u) for (var xx = ((yy / (90 * u)) % 2) * 45 * u + 30 * u; xx < w; xx += 90 * u) { c.beginPath(); c.arc(xx, yy, 7 * u, 0, 7); c.fill(); c.beginPath(); c.arc(xx + 11 * u, yy, 4 * u, 0, 7); c.fill(); c.beginPath(); c.arc(xx - 11 * u, yy, 4 * u, 0, 7); c.fill(); }
        // Estantes laterales con frascos.
        var cols = ['#74c0fc', '#f783ac', '#b197fc', '#ffd43b', '#69db7c', '#ff8787'];
        [[0.02, 0.3], [0.72, 0.3], [0.02, 0.5], [0.72, 0.5]].forEach(function (e, k) {
            var x0 = w * e[0], y0 = h * e[1], aw = w * 0.26;
            c.fillStyle = '#8a5a2b'; c.fillRect(x0, y0, aw, 10 * u); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(x0, y0 + 10 * u, aw, 5 * u);
            for (var i = 0; i < 5; i++) botellaEstante(c, x0 + aw * (0.1 + i * 0.2), y0, u * (0.8 + ((i + k) % 3) * 0.12), cols[(i + k * 2) % 6]);
        });
        // Ramos de flores secas colgando arriba.
        [0.12, 0.88].forEach(function (f) {
            c.strokeStyle = '#8a5a2b'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(w * f, 0); c.lineTo(w * f, 40 * u); c.stroke();
            for (var i = 0; i < 6; i++) { c.fillStyle = ['#' + pal.petalo.toString(16).padStart(6, '0'), '#ffd43b', '#ffffff'][i % 3]; c.beginPath(); c.arc(w * f + (i - 2.5) * 9 * u, 55 * u + (i % 2) * 10 * u, 9 * u, 0, 7); c.fill(); }
            hoja(c, w * f, 44 * u, 40 * u, 1.9, '#4f9d63'); hoja(c, w * f, 44 * u, 40 * u, 1.2, '#4f9d63');
        });
        // Mesa de trabajo.
        var m = c.createLinearGradient(0, G.escenaY, 0, G.suelo); m.addColorStop(0, pal.madera[0]); m.addColorStop(1, pal.madera[1]);
        c.fillStyle = m; c.fillRect(0, G.escenaY, w, G.suelo - G.escenaY);
        c.strokeStyle = 'rgba(0,0,0,0.14)'; c.lineWidth = 3 * u;
        for (var p = 0; p < w; p += 130 * u) { c.beginPath(); c.moveTo(p, G.escenaY); c.lineTo(p - 20 * u, G.suelo); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, G.escenaY, w, 8 * u);
        c.fillStyle = '#6b4a2b'; c.fillRect(0, G.suelo, w, h - G.suelo);
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, G.suelo, w, 8 * u);
        t.refresh();
        return clave;
    }

    function glow(scene, clave, color) {
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 128, 128), c = t.getContext();
        var g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, color.replace('A', '0.95')); g.addColorStop(0.45, color.replace('A', '0.35')); g.addColorStop(1, color.replace('A', '0'));
        c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.refresh();
        return clave;
    }

    function pieza(scene, fn, depth) {
        var cont = scene.add.container(0, 0).setDepth(depth || 10), g = scene.add.graphics();
        cont.add(g); fn(g, cont); cont.g = g;
        return cont;
    }

    /* ── Flores y pétalos ─────────────────────────────────────── */

    function petalo(g, color) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(2, 4, 22, 34);
        g.fillStyle(color, 1); g.fillEllipse(0, 0, 22, 34);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-4, -6, 7, 14);
    }

    function flor(g, color) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 62, 60, 10);
        g.fillStyle(0x4f9d63, 1); g.fillRoundedRect(-3, 8, 6, 54, 3);
        g.fillEllipse(-16, 40, 26, 12); g.fillEllipse(16, 30, 26, 12);
        for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; g.fillStyle(color, 1); g.fillEllipse(Math.cos(a) * 22, Math.sin(a) * 22 - 14, 26, 26); }
        g.fillStyle(0xffffff, 0.25); g.fillEllipse(-12, -30, 10, 10);
        g.fillStyle(0xffd43b, 1); g.fillCircle(0, -14, 12); g.fillStyle(0xf59f00, 1); g.fillCircle(-3, -16, 4);
    }

    /* ── Estaciones de trabajo ────────────────────────────────── */

    /** Posición (en unidades del dibujo) por donde sale el líquido. */
    var BOCA = { cuenco: { x: 0, y: 0 }, mortero: { x: 84, y: 8 }, prensa: { x: -112, y: 58 }, alambique: { x: 118, y: 72 } };

    function petalosMonton(g, o, cx, cy, ancho, alto, n) {
        var sx = [-0.5, 0.2, -0.1, 0.6, -0.3, 0.35, 0, -0.6, 0.5, 0.1, -0.2, 0.7, -0.45, 0.25];
        for (var i = 0; i < n; i++) {
            g.fillStyle(i % 3 === 0 ? 0xffffff : o.color, i % 3 === 0 ? 0.5 : 1);
            g.fillEllipse(cx + sx[i % 14] * ancho * 0.5, cy + ((i * 7) % 5 - 2) * alto * 0.12, 22, 14);
        }
    }

    /** tipo: cuenco | mortero | prensa | alambique. o = { color, p (pétalos 0..1), k (avance 0..1), f (fuego 0..1) }. */
    function estacion(g, tipo, o) {
        o = o || {}; var p = o.p == null ? 1 : o.p, k = o.k || 0, f = o.f || 0, n = Math.round(p * 14);
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 112, 240, 16);
        if (tipo === 'cuenco') {
            g.fillStyle(0xa86d34, 1); g.fillRoundedRect(-100, 10, 200, 100, { tl: 8, tr: 8, bl: 70, br: 70 });
            g.fillStyle(0xffffff, 0.14); g.fillRoundedRect(-84, 20, 24, 70, 12);
            g.fillStyle(0x6b4a2b, 1); g.fillEllipse(0, 12, 200, 44);
            g.fillStyle(0x3a2412, 1); g.fillEllipse(0, 14, 180, 34);
            petalosMonton(g, o, 0, 12, 170, 34, n);
            g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-40, 104, 80, 10, 5);
        } else if (tipo === 'mortero') {
            g.fillStyle(0x868e96, 1); g.fillRoundedRect(-92, 0, 184, 108, { tl: 10, tr: 10, bl: 74, br: 74 });
            g.fillStyle(0xffffff, 0.2); g.fillRoundedRect(-78, 14, 22, 70, 11);
            g.fillStyle(0x5c636a, 1); g.fillEllipse(0, 2, 190, 44);
            g.fillStyle(0x343a40, 1); g.fillEllipse(0, 4, 168, 32);
            petalosMonton(g, o, 0, 4, 150, 30, Math.max(0, Math.round(n * (1 - k))));
            if (k > 0) { g.fillStyle(o.esencia, 0.85); g.fillEllipse(0, 6, 150 * Math.min(1, k * 1.2), 22); }
            g.fillStyle(0xced4da, 1); g.fillRoundedRect(-14, 90, 28, 16, 6); g.fillStyle(0x868e96, 1); g.fillRect(70, -2, 28, 12);
            // maja
            var dy = -70 - (o.alza || 0) * 40;
            g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-9, dy - 40, 18, 90, 8); g.fillStyle(0xf3d9a8, 1); g.fillEllipse(0, dy + 50, 40, 22);
        } else if (tipo === 'prensa') {
            g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-84, 78, 168, 32, 8);
            g.fillStyle(0xa86d34, 1); g.fillRoundedRect(-60, 30, 120, 52, { tl: 4, tr: 4, bl: 14, br: 14 });
            g.fillStyle(0x3a2412, 1); g.fillEllipse(0, 32, 118, 16);
            petalosMonton(g, o, 0, 32, 100, 12, Math.max(0, Math.round(n * (1 - k * 0.8))));
            g.fillStyle(0x6b4a2b, 1); g.fillRoundedRect(-84, -80, 14, 160, 6); g.fillRoundedRect(70, -80, 14, 160, 6); g.fillRoundedRect(-84, -92, 168, 22, 8);
            var py = -50 + k * 70;
            g.fillStyle(0x868e96, 1); g.fillRoundedRect(-8, -80, 16, py + 40, 4);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-52, py + 18, 104, 14, 5);
            g.fillStyle(0xced4da, 1); g.fillRect(-84, 70, -28, 0);
            g.fillStyle(0x868e96, 1); g.fillRoundedRect(-120, 64, 40, 12, 4); g.fillStyle(0x343a40, 1); g.fillEllipse(-116, 76, 8, 4);
        } else {   // alambique
            g.fillStyle(0x495057, 1); g.fillRoundedRect(-70, 86, 140, 22, 8); g.fillRect(-52, 70, 8, 20); g.fillRect(44, 70, 8, 20);
            if (f > 0.02) {
                g.fillStyle(0xff922b, 0.95); g.fillTriangle(-26, 86, 26, 86, 0, 86 - 44 * f); g.fillStyle(0xffd43b, 1); g.fillTriangle(-14, 86, 14, 86, 0, 86 - 26 * f);
            }
            g.fillStyle(0xbfe6ff, 0.45); g.fillCircle(0, 20, 58); g.fillRoundedRect(-14, -50, 28, 50, 6);
            g.fillStyle(o.esencia, 0.8); g.fillEllipse(0, 40, 100, 44 + k * 10);
            petalosMonton(g, o, 0, 40, 90, 20, Math.max(0, Math.round(n * (1 - k))));
            g.lineStyle(5, 0xffffff, 0.7); g.strokeCircle(0, 20, 58);
            g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-18, -58, 36, 14, 5);
            g.lineStyle(10, 0xb08a3a, 1); g.beginPath(); g.moveTo(6, -52); g.lineTo(60, -52); g.lineTo(110, -10); g.lineTo(118, 60); g.strokePath();
            g.lineStyle(4, 0xffe9a8, 0.6); g.beginPath(); g.moveTo(6, -52); g.lineTo(60, -52); g.lineTo(110, -10); g.lineTo(118, 60); g.strokePath();
            g.fillStyle(0xb08a3a, 1); g.fillRoundedRect(108, 56, 20, 14, 4);
        }
    }

    /* ── Recipientes ─────────────────────────────────────────── */

    function copa(g, nivel, color) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 52, 80, 10);
        var h = 80 * Math.max(0, Math.min(1, nivel));
        if (h > 1) { g.fillStyle(color, 0.9); g.fillRoundedRect(-26, 48 - h, 52, h, { tl: 0, tr: 0, bl: 12, br: 12 }); g.fillStyle(0xffffff, 0.35); g.fillEllipse(0, 48 - h, 52, 8); }
        g.fillStyle(0xbfe6ff, 0.28); g.fillRoundedRect(-28, -34, 56, 84, { tl: 2, tr: 2, bl: 14, br: 14 });
        g.lineStyle(3, 0xffffff, 0.8); g.strokeRoundedRect(-28, -34, 56, 84, { tl: 2, tr: 2, bl: 14, br: 14 });
        g.fillStyle(0xffffff, 0.5); g.fillRoundedRect(-20, -26, 6, 50, 3);
    }

    /** Frasco de perfume de cristal. o = { nivel 0..1, color, tapa } */
    function frasco(g, o) {
        o = o || {}; var nivel = o.nivel || 0;
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 54, 96, 12);
        g.fillStyle(0xdff3ff, 0.55); g.fillRoundedRect(-40, -16, 80, 68, 20);
        if (nivel > 0.01) { var h = 54 * nivel; g.fillStyle(o.color || 0xf783ac, 0.92); g.fillRoundedRect(-34, 46 - h, 68, h, { tl: 6, tr: 6, bl: 15, br: 15 }); g.fillStyle(0xffffff, 0.4); g.fillEllipse(0, 46 - h, 68, 7); }
        g.lineStyle(4, 0xffffff, 0.9); g.strokeRoundedRect(-40, -16, 80, 68, 20);
        g.fillStyle(0xffffff, 0.55); g.fillRoundedRect(-30, -6, 8, 40, 4);
        g.fillStyle(0xdff3ff, 0.7); g.fillRoundedRect(-14, -30, 28, 16, 4); g.lineStyle(3, 0xffffff, 0.8); g.strokeRoundedRect(-14, -30, 28, 16, 4);
        if (o.tapa) {
            g.fillStyle(0xf2b705, 1); g.fillRoundedRect(-17, -42, 34, 14, 4); g.fillStyle(0xffe066, 1); g.fillRoundedRect(-17, -42, 34, 5, 3);
            g.fillStyle(0xe9ecef, 1); g.fillRoundedRect(-8, -56, 16, 16, 4); g.fillStyle(0xadb5bd, 1); g.fillRect(8, -52, 12, 5);
        }
    }

    function rociador(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 20, 50, 8);
        g.fillStyle(0xf2b705, 1); g.fillRoundedRect(-18, -2, 36, 16, 4); g.fillStyle(0xffe066, 1); g.fillRoundedRect(-18, -2, 36, 5, 3);
        g.fillStyle(0xe9ecef, 1); g.fillRoundedRect(-9, -18, 18, 18, 4); g.fillStyle(0xadb5bd, 1); g.fillRect(9, -14, 13, 5);
        g.fillStyle(0xe9ecef, 1); g.fillRect(-2, 14, 4, 22);
    }

    function bolsa(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 54, 96, 12);
        g.fillStyle(0xd9b878, 1); g.fillRoundedRect(-40, -12, 80, 64, { tl: 8, tr: 8, bl: 18, br: 18 });
        g.fillStyle(0xc49a52, 1); g.fillRect(-40, -12, 80, 10);
        g.lineStyle(4, 0x8a5a33, 1); g.lineBetween(-18, -12, -8, -30); g.lineBetween(18, -12, 8, -30); g.strokeCircle(0, -34, 9);
        g.lineStyle(2, 0xa8782f, 0.7); g.lineBetween(-24, 10, -24, 42); g.lineBetween(0, 10, 0, 42); g.lineBetween(24, 10, 24, 42);
    }

    function caja(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 54, 100, 12);
        g.fillStyle(0xc9965a, 1); g.fillRoundedRect(-42, -6, 84, 58, 6); g.fillStyle(0xd9a86a, 1); g.fillRoundedRect(-42, -6, 84, 14, 4);
        g.fillStyle(0xb7804a, 1); g.fillTriangle(-42, -6, -20, -26, -4, -6); g.fillTriangle(42, -6, 20, -26, 4, -6);
        g.fillStyle(0xefd9a8, 1); g.fillRoundedRect(-14, 16, 28, 16, 3);
    }

    function manivela(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0x7c4a21, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0xd9a05a, 1); g.fillCircle(-4, -60, 5);
    }

    function marca(g) {
        g.lineStyle(4, 0xffd43b, 0.9); g.strokeCircle(0, 0, 30); g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(0, 0, 38);
        g.fillStyle(0xffd43b, 0.25); g.fillCircle(0, 0, 30);
    }

    function escaner(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 6, 220, 36);
        g.fillStyle(0x5d4a36, 1); g.fillEllipse(0, 0, 210, 46);
        g.fillStyle(0xffe9a8, 0.9); g.fillEllipse(0, -3, 182, 34);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeEllipse(0, -3, 182, 34); g.strokeEllipse(0, -3, 120, 22);
    }

    /* ── Tarjetas ─────────────────────────────────────────────── */

    function icono(g, id) {
        if (id === 'perfume') {
            g.fillStyle(0xf783ac, 1); g.fillRoundedRect(-22, -8, 44, 42, 10); g.fillStyle(0xffd6e7, 0.9); g.fillRoundedRect(-14, 0, 28, 26, 6);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-8, -24, 16, 16, 3); g.fillStyle(0xf2b705, 1); g.fillRoundedRect(-6, -34, 12, 10, 3);
        } else if (id === 'campana') {
            g.fillStyle(0xffd43b, 1); g.fillTriangle(-30, 24, 30, 24, 0, -26); g.fillEllipse(0, -10, 44, 52); g.fillRoundedRect(-34, 18, 68, 12, 6);
            g.fillStyle(0xf59f00, 1); g.fillCircle(0, 36, 7); g.fillStyle(0xfff3b0, 0.8); g.fillEllipse(-9, -8, 8, 28);
        } else if (id === 'carro') {
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-38, -2, 76, 26, 8); g.fillRoundedRect(-22, -22, 44, 24, 8);
            g.fillStyle(0xbfe6ff, 1); g.fillRoundedRect(-17, -17, 15, 14, 3); g.fillRoundedRect(2, -17, 15, 14, 3);
            g.fillStyle(0x343a40, 1); g.fillCircle(-22, 26, 10); g.fillCircle(22, 26, 10); g.fillStyle(0xced4da, 1); g.fillCircle(-22, 26, 4); g.fillCircle(22, 26, 4);
        } else if (id === 'algodon') {
            g.fillStyle(0xffffff, 1); [[-16, 4, 18], [4, -8, 20], [18, 6, 17], [-2, 12, 18], [-20, -8, 14]].forEach(function (c) { g.fillCircle(c[0], c[1], c[2]); });
            g.lineStyle(3, 0xced4da, 0.8); g.strokeCircle(4, -8, 20); g.strokeCircle(-16, 4, 18); g.fillStyle(0xe7f5ff, 0.8); g.fillCircle(0, 4, 10);
        } else if (id === 'jabon') {
            g.fillStyle(0x74c0fc, 1); g.fillRoundedRect(-30, -10, 60, 38, 12); g.fillStyle(0xa5d8ff, 1); g.fillRoundedRect(-30, -10, 60, 12, 8);
            g.fillStyle(0xffffff, 0.9); g.fillCircle(-20, -22, 8); g.fillCircle(-6, -30, 6); g.fillCircle(14, -24, 9); g.lineStyle(2, 0x74c0fc, 0.8); g.strokeCircle(14, -24, 9); g.strokeCircle(-20, -22, 8);
        }
    }

    function tarjeta(g, id) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        icono(g, id);
    }

    function pistaFrasco(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0x74c0fc, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.fillStyle(0xdff3ff, 0.8); g.fillRoundedRect(-24, -12, 48, 46, 14); g.fillStyle(0xf783ac, 0.9); g.fillRoundedRect(-19, 6, 38, 24, { tl: 3, tr: 3, bl: 10, br: 10 });
        g.lineStyle(3, 0x74c0fc, 1); g.strokeRoundedRect(-24, -12, 48, 46, 14); g.fillStyle(0xdff3ff, 0.9); g.fillRoundedRect(-9, -26, 18, 14, 3); g.lineStyle(2, 0x74c0fc, 1); g.strokeRoundedRect(-9, -26, 18, 14, 3);
    }

    function pistaAroma(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xf06595, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.lineStyle(4, 0xf783ac, 0.9);
        [-26, -6, 14].forEach(function (x, i) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x - 8, 14); g.lineTo(x + 8, -2); g.lineTo(x - 4, -18); g.strokePath(); });
        g.fillStyle(0xf783ac, 1); [[34, -24], [30, 8]].forEach(function (c) { for (var i = 0; i < 5; i++) { var a = i * 1.2566; g.fillEllipse(c[0] + Math.cos(a) * 7, c[1] + Math.sin(a) * 7, 9, 9); } g.fillStyle(0xffd43b, 1); g.fillCircle(c[0], c[1], 4); g.fillStyle(0xf783ac, 1); });
    }

    function medalla(g, clave) {
        if (clave === 'petalos') { for (var i = 0; i < 5; i++) { var a = i * 1.2566; g.fillStyle(0xf06595, 1); g.fillEllipse(Math.cos(a) * 18, Math.sin(a) * 18, 26, 26); } g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 11); }
        else if (clave === 'esencia') { g.fillStyle(0xf783ac, 1); g.fillTriangle(-22, 8, 22, 8, 0, -38); g.fillCircle(0, 12, 24); g.fillStyle(0xffffff, 0.55); g.fillEllipse(-9, 8, 8, 16); }
        else if (clave === 'frasco') { frasco(g, { nivel: 0.8, color: 0xf783ac, tapa: true }); g.y = 0; }
        else { icono(g, 'perfume'); g.lineStyle(4, 0xf783ac, 0.9); [[38, -20], [44, -4], [38, 12]].forEach(function (p) { g.lineBetween(p[0] - 8, p[1], p[0] + 6, p[1]); }); }
    }

    global.PedniaTallerArte = {
        PALETAS: PALETAS, CARTAS: CARTAS, TIPOS_FRASCO: TIPOS_FRASCO, BOCA: BOCA,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza,
        petalo: petalo, flor: flor, estacion: estacion, copa: copa, frasco: frasco, rociador: rociador, bolsa: bolsa, caja: caja,
        manivela: manivela, marca: marca, escaner: escaner, icono: icono, tarjeta: tarjeta, pistaFrasco: pistaFrasco, pistaAroma: pistaAroma, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
