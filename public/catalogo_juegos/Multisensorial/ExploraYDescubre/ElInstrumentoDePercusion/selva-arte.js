/**
 * PedniaSelvaArte — dibujos de «La banda de la selva» (El instrumento de percusión, 5-6 años).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada «pieza» se dibuja centrada en (0,0) y mide ≈100 unidades.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'selva', cielo: ['#c5f3bd', '#8fd88f'], hoja: ['#2f9e5b', '#46b86f'], madera: ['#c98a4a', '#a86d34'], foco: 'rgba(255,248,200,0.30)' },
        { id: 'atardecer', cielo: ['#ffe0b5', '#ffb98a'], hoja: ['#2f8f5a', '#4aa86a'], madera: ['#b9804a', '#9a6433'], foco: 'rgba(255,230,180,0.30)' },
        { id: 'noche', cielo: ['#b4c3ff', '#7c8be0'], hoja: ['#236b56', '#35906f'], madera: ['#a97a4d', '#8a5f35'], foco: 'rgba(255,255,230,0.32)' }
    ];

    var ANIMALES = ['mono', 'tigre', 'elefante', 'loro'];
    var GOLPE = ['tambor', 'pandereta', 'platillos', 'xilofono', 'triangulo'];
    var SOPLO = ['trompeta', 'flauta', 'silbato'];
    var CARTAS = ['tambor', 'pelota', 'perfume', 'helado', 'trompeta'];

    function geometria(w, h) {
        var u = h / 768;
        return { w: w, h: h, u: u, escenaY: h * 0.74, suelo: h * 0.92 };
    }

    /* ── Fondo (textura 2D) ───────────────────────────────────── */

    function hoja(c, x, y, len, ang, col) {
        c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col;
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0); c.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.92, 0); c.stroke();
        c.restore();
    }

    function fondo(scene, w, h, v) {
        var clave = 'pn_selva_fondo_' + v.pal.id + '_' + v.lado + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.escenaY); g.addColorStop(0, pal.cielo[0]); g.addColorStop(1, pal.cielo[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Follaje de fondo.
        var seed = 7;
        function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
        for (var i = 0; i < 22; i++) hoja(c, rnd() * w, G.escenaY * (0.25 + rnd() * 0.6), (90 + rnd() * 120) * u, -Math.PI / 2 + (rnd() - 0.5) * 1.6, pal.hoja[i % 2] + '88');
        // Rayos de foco.
        c.fillStyle = pal.foco;
        [0.22, 0.5, 0.78].forEach(function (f) { c.beginPath(); c.moveTo(w * f - 14 * u, 0); c.lineTo(w * f + 14 * u, 0); c.lineTo(w * f + 150 * u, G.escenaY); c.lineTo(w * f - 150 * u, G.escenaY); c.fill(); });
        // Hojas grandes en las esquinas y lianas.
        [[0, 0, 1], [w, 0, -1]].forEach(function (q) { for (var k = 0; k < 5; k++) hoja(c, q[0], q[1] - 10 * u, (260 + k * 40) * u, q[2] > 0 ? 0.25 + k * 0.28 : Math.PI - 0.25 - k * 0.28, pal.hoja[k % 2]); });
        c.strokeStyle = '#2b7a46'; c.lineWidth = 5 * u;
        [0.18, 0.34, 0.66, 0.82].forEach(function (f, i) { c.beginPath(); c.moveTo(w * f, 0); c.bezierCurveTo(w * f + 30 * u, 60 * u, w * f - 30 * u, 110 * u, w * f + 8 * u, (150 + i * 14) * u); c.stroke(); c.fillStyle = '#ff8fab'; c.beginPath(); c.arc(w * f + 8 * u, (150 + i * 14) * u, 9 * u, 0, 7); c.fill(); });
        // Escenario de madera.
        var m = c.createLinearGradient(0, G.escenaY, 0, G.suelo); m.addColorStop(0, pal.madera[0]); m.addColorStop(1, pal.madera[1]);
        c.fillStyle = m; c.fillRect(0, G.escenaY, w, G.suelo - G.escenaY);
        c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 3 * u;
        for (var p = 0; p < w; p += 110 * u) { c.beginPath(); c.moveTo(p, G.escenaY); c.lineTo(p - 30 * u, G.suelo); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, G.escenaY, w, 8 * u);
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

    /* ── Tambor ───────────────────────────────────────────────── */

    /** Posiciones (unidades del dibujo) de los 4 tornillos del aro. */
    var TORNILLOS = [[-92, -42], [92, -42], [-52, -6], [52, -6]];

    /** Tambor: o = { piel:bool, aro:bool, tension:0..1 }. La boca (elipse) está en (0,-30), 200×60. */
    function tambor(g, o) {
        o = o || { piel: true, aro: true, tension: 1 };
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 114, 230, 16);
        g.fillStyle(0x6b4a2b, 1); g.fillRoundedRect(-88, 64, 14, 50, 5); g.fillRoundedRect(74, 64, 14, 50, 5); g.fillRoundedRect(-7, 70, 14, 44, 5);
        g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-100, -30, 200, 100, 20);
        g.fillStyle(0xffd43b, 1); g.fillRect(-100, 14, 200, 14);
        g.fillStyle(0xc4572b, 1); for (var i = 0; i < 10; i++) g.fillTriangle(-100 + i * 20, 14, -90 + i * 20, 28, -80 + i * 20, 14);
        g.fillStyle(0xffffff, 0.16); g.fillRoundedRect(-92, -24, 26, 88, 10);
        g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -30, 200, 60);
        if (o.piel) {
            var t = o.tension == null ? 1 : o.tension;
            g.fillStyle(t < 1 ? 0xe0cf9f : 0xf6e8c4, 1); g.fillEllipse(0, -32 + (1 - t) * 4, 190, 54 - (1 - t) * 8);
            if (t < 1) {
                g.lineStyle(2.5, 0xa88b52, 0.85 * (1 - t));
                for (var k = 0; k < 9; k++) { var a = k * Math.PI * 2 / 9 + 0.3; g.lineBetween(Math.cos(a) * 88, -32 + Math.sin(a) * 24, Math.cos(a + 0.5) * 26, -32 + Math.sin(a + 0.5) * 8); }
            } else { g.fillStyle(0xffffff, 0.45); g.fillEllipse(-34, -42, 60, 12); }
        }
        if (o.aro) {
            g.lineStyle(8, 0xadb5bd, 1); g.strokeEllipse(0, -30, 200, 60); g.lineStyle(3, 0xe9ecef, 0.9); g.strokeEllipse(0, -32, 196, 56);
            TORNILLOS.forEach(function (p) { g.fillStyle(0x868e96, 1); g.fillCircle(p[0], p[1], 8); g.fillStyle(0xf1f3f5, 1); g.fillCircle(p[0], p[1], 5); g.lineStyle(2, 0x495057, 1); g.lineBetween(p[0] - 4, p[1], p[0] + 4, p[1]); });
        }
    }

    function piel(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 20, 150, 18);
        g.fillStyle(0xd9b878, 1); g.fillEllipse(0, 0, 150, 56);
        g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -2, 138, 46);
        g.lineStyle(2, 0xa88b52, 0.8); g.strokeEllipse(0, -2, 120, 36);
    }
    function aro(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 24, 160, 14);
        g.lineStyle(9, 0xadb5bd, 1); g.strokeEllipse(0, 0, 150, 52); g.lineStyle(3, 0xe9ecef, 0.9); g.strokeEllipse(0, -2, 146, 48);
    }
    function baqueta(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 52, 30, 8);
        g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-4, -34, 8, 86, 4);
        g.fillStyle(0xf3d9a8, 1); g.fillCircle(0, -40, 11); g.fillStyle(0xffffff, 0.6); g.fillCircle(-3, -44, 3);
    }
    function mano(g) {
        g.fillStyle(0xffcf9e, 1); g.fillEllipse(0, 14, 44, 42);
        [[-17, -12, -0.2], [-6, -20, 0], [6, -20, 0], [17, -12, 0.2]].forEach(function (f) { g.fillRoundedRect(f[0] - 5, f[1] - 14, 10, 34, 5); });
        g.fillEllipse(-26, 10, 14, 26);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-4, 8, 14, 20);
    }
    function llave(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0xe03131, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0xffa8a8, 1); g.fillCircle(-4, -60, 5);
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

    /* ── Animales de la banda ─────────────────────────────────── */

    function animal(g, id, boca) {
        if (id === 'mono') {
            g.fillStyle(0x8a5a33, 1); g.fillCircle(-46, -4, 18); g.fillCircle(46, -4, 18); g.fillStyle(0xe8c49a, 1); g.fillCircle(-46, -4, 10); g.fillCircle(46, -4, 10);
            g.fillCircle(0, 0, 0); g.fillStyle(0x8a5a33, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0xe8c49a, 1); g.fillEllipse(0, 6, 62, 52); g.fillCircle(-12, -14, 14); g.fillCircle(12, -14, 14);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-12, -14, 4.5); g.fillCircle(12, -14, 4.5); g.fillCircle(-4, 6, 2); g.fillCircle(4, 6, 2);
        } else if (id === 'tigre') {
            g.fillStyle(0xffa94d, 1); g.fillCircle(-32, -34, 14); g.fillCircle(32, -34, 14); g.fillStyle(0xfff0d9, 1); g.fillCircle(-32, -34, 7); g.fillCircle(32, -34, 7);
            g.fillStyle(0xffa94d, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0x2b2b2b, 1); [[-30, -26], [-36, -14], [30, -26], [36, -14], [0, -40]].forEach(function (p) { g.fillRoundedRect(p[0] - 9, p[1] - 3, 18, 6, 3); });
            g.fillStyle(0xfff0d9, 1); g.fillEllipse(0, 12, 56, 34);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-15, -6, 5); g.fillCircle(15, -6, 5); g.fillStyle(0xf06595, 1); g.fillEllipse(0, 6, 14, 10);
        } else if (id === 'elefante') {
            g.fillStyle(0xadb5bd, 1); g.fillEllipse(-50, 0, 40, 62); g.fillEllipse(50, 0, 40, 62); g.fillStyle(0xffc9d7, 1); g.fillEllipse(-50, 2, 22, 40); g.fillEllipse(50, 2, 22, 40);
            g.fillStyle(0xced4da, 1); g.fillCircle(0, -4, 42);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-13, 10, 26, 46, 12); g.fillEllipse(0, 56, 30, 16);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-16, -12, 5); g.fillCircle(16, -12, 5);
        } else {   // loro
            g.fillStyle(0xe03131, 1); g.fillTriangle(-8, -40, 0, -64, 8, -40); g.fillTriangle(-22, -34, -16, -56, -6, -38); g.fillTriangle(22, -34, 16, -56, 6, -38);
            g.fillStyle(0x40c057, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0xfff3bf, 1); g.fillCircle(-17, -6, 13); g.fillCircle(17, -6, 13);
            g.fillStyle(0x2b2b2b, 1); g.fillCircle(-17, -6, 5); g.fillCircle(17, -6, 5);
            g.fillStyle(0xffa94d, 1); g.fillTriangle(-10, 4, 10, 4, 0, 30); g.fillStyle(0xf08c00, 1); g.fillTriangle(-10, 4, 10, 4, 0, 14);
        }
        g.fillStyle(0xff8fab, 0.5); g.fillCircle(-32, 12, 6); g.fillCircle(32, 12, 6);
        if (boca && id !== 'loro' && id !== 'elefante') { g.fillStyle(0x7a1f2b, 1); g.fillEllipse(0, 24, 18, 14); }
    }

    /* ── Instrumentos y tarjetas ──────────────────────────────── */

    function icono(g, id) {
        if (id === 'tambor') {
            g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-34, -8, 68, 40, 8); g.fillStyle(0xffd43b, 1); g.fillRect(-34, 8, 68, 7);
            g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -8, 68, 22); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -9, 62, 18);
            g.lineStyle(3, 0xadb5bd, 1); g.strokeEllipse(0, -8, 68, 22);
        } else if (id === 'pandereta') {
            g.fillStyle(0xd9a05a, 1); g.fillCircle(0, 0, 34); g.fillStyle(0xf6e8c4, 1); g.fillCircle(0, 0, 27);
            [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (k) { var a = k * Math.PI / 4; g.fillStyle(0xffd43b, 1); g.fillCircle(Math.cos(a) * 34, Math.sin(a) * 34, 6); g.fillStyle(0xf59f00, 1); g.fillCircle(Math.cos(a) * 34, Math.sin(a) * 34, 2.5); });
        } else if (id === 'platillos') {
            g.fillStyle(0xf59f00, 1); g.fillEllipse(-14, 8, 62, 16); g.fillStyle(0xffd43b, 1); g.fillEllipse(14, -8, 62, 16);
            g.fillStyle(0xfff3b0, 1); g.fillEllipse(14, -10, 20, 6); g.fillEllipse(-14, 6, 20, 6);
            g.fillStyle(0x6b4a2b, 1); g.fillCircle(-14, 8, 4); g.fillCircle(14, -8, 4);
        } else if (id === 'xilofono') {
            [0xe03131, 0xff922b, 0xffd43b, 0x51cf66, 0x339af0].forEach(function (c, i) { g.fillStyle(c, 1); g.fillRoundedRect(-36 + i * 15, -26 + i * 4, 12, 56 - i * 7, 4); });
            g.fillStyle(0x6b4a2b, 1); g.fillRect(-40, 18, 80, 5); g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(20, -44, 4, 34, 2); g.fillCircle(22, -46, 6);
        } else if (id === 'triangulo') {
            g.lineStyle(7, 0xadb5bd, 1); g.strokeTriangle(-30, 24, 30, 24, 0, -30); g.lineStyle(2, 0xffffff, 0.8); g.lineBetween(-4, -20, -22, 18);
            g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(26, -22, 5, 40, 2);
        } else if (id === 'trompeta') {
            g.fillStyle(0xf59f00, 1); g.fillRoundedRect(-40, -6, 54, 12, 6); g.fillTriangle(10, -6, 44, -26, 44, 26); g.fillTriangle(10, 6, 10, -6, 44, 26);
            g.fillStyle(0xffd43b, 1); g.fillRoundedRect(-30, -4, 36, 4, 2); g.fillStyle(0x868e96, 1); [-12, -2, 8].forEach(function (x) { g.fillRoundedRect(x - 3, -18, 6, 14, 3); });
            g.fillStyle(0xfff3b0, 1); g.fillEllipse(42, 0, 8, 38);
        } else if (id === 'flauta') {
            g.fillStyle(0xced4da, 1); g.fillRoundedRect(-44, -7, 88, 14, 7); g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-44, -5, 88, 4, 2);
            g.fillStyle(0x495057, 1); [-14, -2, 10, 22, 34].forEach(function (x) { g.fillCircle(x, 2, 3.5); });
        } else if (id === 'silbato') {
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-30, -14, 52, 28, 10); g.fillCircle(-6, 0, 20); g.fillStyle(0xffffff, 0.4); g.fillEllipse(-14, -8, 14, 7);
            g.fillStyle(0x2b2b2b, 1); g.fillRect(-28, -12, 14, 7); g.lineStyle(4, 0x868e96, 1); g.strokeCircle(24, -2, 8);
        } else if (id === 'pelota') {
            g.fillStyle(0xff6b6b, 1); g.fillCircle(0, 0, 34); g.fillStyle(0xffffff, 1); g.fillTriangle(-34, 0, 34, 0, 0, -34); g.fillStyle(0x339af0, 1); g.fillTriangle(-30, 14, 30, 14, 0, 34);
            g.lineStyle(3, 0x2b2b2b, 0.5); g.strokeCircle(0, 0, 34); g.fillStyle(0xffffff, 0.45); g.fillEllipse(-12, -14, 12, 8);
        } else if (id === 'perfume') {
            g.fillStyle(0xf783ac, 1); g.fillRoundedRect(-22, -8, 44, 42, 10); g.fillStyle(0xffd6e7, 0.9); g.fillRoundedRect(-14, 0, 28, 26, 6);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-8, -24, 16, 16, 3); g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-6, -34, 12, 10, 3);
        } else {   // helado
            g.fillStyle(0xe0a15a, 1); g.fillTriangle(-22, -4, 22, -4, 0, 40); g.fillStyle(0xff7aa2, 1); g.fillCircle(0, -14, 22); g.fillStyle(0xfff0b8, 1); g.fillCircle(0, -32, 16);
            g.fillStyle(0xc2255c, 1); g.fillCircle(0, -46, 6);
        }
    }

    function tarjeta(g, id) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        icono(g, id);
    }

    /** Caja de clasificación: tipo 'golpe' (baquetas) o 'soplo' (aire). */
    function caja(g, tipo) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-72, -44, 152, 104, 16);
        g.fillStyle(0x8a5326, 1); g.fillRoundedRect(-76, -50, 152, 104, 16);
        g.fillStyle(0xffe9a8, 1); g.fillRoundedRect(-66, -40, 132, 84, 12);
        if (tipo === 'golpe') {
            g.lineStyle(6, 0xd9a05a, 1); g.lineBetween(-30, 30, 14, -24); g.lineBetween(30, 30, -14, -24);
            g.fillStyle(0xf3d9a8, 1); g.fillCircle(14, -26, 9); g.fillCircle(-14, -26, 9);
            g.lineStyle(3, 0xe03131, 0.9); g.beginPath(); g.arc(0, 36, 18, Math.PI, 0, false); g.strokePath();
        } else {
            g.lineStyle(5, 0x74c0fc, 1);
            [[-34, -16], [-34, 2], [-34, 20]].forEach(function (p, i) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + 40 + i * 6, p[1]); g.strokePath(); g.beginPath(); g.arc(p[0] + 44 + i * 6, p[1] - 5, 5, Math.PI / 2, Math.PI * 2.2, false); g.strokePath(); });
        }
    }

    function pistaParche(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-34, -4, 68, 36, 8); g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -4, 68, 22); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -5, 62, 18);
        g.lineStyle(3, 0xadb5bd, 1); g.strokeEllipse(0, -4, 68, 22);
    }
    function pistaGolpe(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xff922b, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.lineStyle(5, 0xd9a05a, 1); g.lineBetween(-34, 26, -6, -14); g.lineBetween(34, 26, 6, -14);
        g.fillStyle(0xf3d9a8, 1); g.fillCircle(-5, -17, 7); g.fillCircle(5, -17, 7);
        g.lineStyle(3, 0xe03131, 0.9); [14, 24, 34].forEach(function (r) { g.beginPath(); g.arc(0, 30, r, Math.PI * 1.15, Math.PI * 1.85, false); g.strokePath(); });
    }

    function medalla(g, clave) {
        if (clave === 'parche') { g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 0, 80, 34); g.lineStyle(6, 0xadb5bd, 1); g.strokeEllipse(0, 0, 80, 34); g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-38, 4, 76, 34, 8); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 4, 72, 26); g.lineStyle(5, 0xadb5bd, 1); g.strokeEllipse(0, 4, 72, 26); }
        else if (clave === 'vibra') { g.lineStyle(7, 0xe03131, 1); [14, 28, 42].forEach(function (r) { g.beginPath(); g.arc(0, 18, r, Math.PI * 1.15, Math.PI * 1.85, false); g.strokePath(); }); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, 24, 36, 14); }
        else if (clave === 'banda') { g.lineStyle(7, 0xd9a05a, 1); g.lineBetween(-30, 36, 0, -20); g.lineBetween(30, 36, 0, -20); g.fillStyle(0xf3d9a8, 1); g.fillCircle(-1, -26, 10); g.fillCircle(7, -22, 10); }
        else icono(g, 'tambor');
    }

    global.PedniaSelvaArte = {
        PALETAS: PALETAS, ANIMALES: ANIMALES, GOLPE: GOLPE, SOPLO: SOPLO, CARTAS: CARTAS, TORNILLOS: TORNILLOS,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza,
        tambor: tambor, piel: piel, aro: aro, baqueta: baqueta, mano: mano, llave: llave, marca: marca, escaner: escaner,
        animal: animal, icono: icono, tarjeta: tarjeta, caja: caja, pistaParche: pistaParche, pistaGolpe: pistaGolpe, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
