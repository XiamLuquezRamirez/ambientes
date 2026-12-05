/**
 * PedniaEspectroArte — dibujos de «El laboratorio de la luz» (El espectro de luz, 5-6 años).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada «pieza» se dibuja centrada en (0,0) y mide ≈100 unidades.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'lavanda', pared: ['#ece8ff', '#d3c9f7'], panel: '#ffffff', banco: ['#c9d3e6', '#9fb0cc'], frente: '#8fa3c7' },
        { id: 'turquesa', pared: ['#dcf6f6', '#b8e9ea'], panel: '#ffffff', banco: ['#cfe0e4', '#a4c0c8'], frente: '#7fb2bd' },
        { id: 'durazno', pared: ['#fff0dc', '#ffdcb5'], panel: '#ffffff', banco: ['#e6d8c8', '#c8b49c'], frente: '#c9a27c' }
    ];

    // Los siete colores del arcoíris, en orden.
    var ESPECTRO = [
        { id: 'rojo', color: 0xe03131, nombre: 'rojo' },
        { id: 'naranja', color: 0xff922b, nombre: 'naranja' },
        { id: 'amarillo', color: 0xffd43b, nombre: 'amarillo' },
        { id: 'verde', color: 0x51cf66, nombre: 'verde' },
        { id: 'azul', color: 0x339af0, nombre: 'azul' },
        { id: 'anil', color: 0x4263eb, nombre: 'añil' },
        { id: 'violeta', color: 0x9c36b5, nombre: 'violeta' }
    ];

    var CARTAS = ['arcoiris', 'sol', 'campana', 'flor', 'bombillo'];

    function sombra(c, k) {
        var r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * (1 + k)))), g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * (1 + k)))), b = Math.max(0, Math.min(255, Math.round((c & 255) * (1 + k))));
        return (r << 16) | (g << 8) | b;
    }

    function geometria(w, h) {
        var u = h / 768;
        var sw = Math.min(w * 0.42, 560 * u * 1.4);
        return { w: w, h: h, u: u, mesaY: h * 0.69, frenteY: h * 0.69 + h * 0.03, suelo: h * 0.87, pantalla: { x: w / 2 - sw / 2, y: h * 0.09, w: sw, h: h * 0.29 } };
    }

    /* ── Fondo (textura 2D) ───────────────────────────────────── */

    function fondo(scene, w, h, v) {
        var clave = 'pn_esp_fondo_' + v.pal.id + '_' + v.lado + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal, P = G.pantalla;
        var g = c.createLinearGradient(0, 0, 0, G.mesaY); g.addColorStop(0, pal.pared[0]); g.addColorStop(1, pal.pared[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Paneles de pared.
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 3 * u;
        for (var x = 0; x < w; x += 140 * u) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, G.mesaY); c.stroke(); }
        c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(0, G.mesaY - 14 * u, w, 14 * u);
        // Pantalla «cielo del laboratorio».
        c.fillStyle = '#3a4a6b'; c.fillRect(P.x - 14 * u, P.y - 14 * u, P.w + 28 * u, P.h + 28 * u);
        var cl = c.createLinearGradient(0, P.y, 0, P.y + P.h); cl.addColorStop(0, '#9ccbff'); cl.addColorStop(1, '#e9f5ff');
        c.fillStyle = cl; c.fillRect(P.x, P.y, P.w, P.h);
        c.fillStyle = 'rgba(255,255,255,0.9)';
        [[0.2, 0.3, 0.07], [0.55, 0.2, 0.06], [0.78, 0.42, 0.08]].forEach(function (n) { var cx = P.x + P.w * n[0], cy = P.y + P.h * n[1], r = P.h * n[2] * 1.6; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.arc(cx + r * 1.1, cy + r * 0.2, r * 0.8, 0, 7); c.arc(cx - r * 1.0, cy + r * 0.25, r * 0.7, 0, 7); c.fill(); });
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(P.x, P.y, P.w * 0.14, P.h);
        c.fillStyle = '#e03131'; c.beginPath(); c.arc(P.x - 4 * u, P.y - 4 * u, 7 * u, 0, 7); c.fill();
        // Repisas con frascos a los lados.
        [0.1, 0.9].forEach(function (f, i) {
            var ex = f * w, ew = Math.min(w * 0.16, 200 * u), ey = h * (i ? 0.3 : 0.26);
            c.fillStyle = '#8fa3c7'; c.fillRect(ex - ew / 2, ey, ew, 10 * u);
            var cols = i ? ['#ffd43b', '#ff922b', '#74c0fc'] : ['#51cf66', '#cc5de8', '#ff8787'];
            cols.forEach(function (col, k) {
                var fx = ex - ew * 0.3 + k * ew * 0.3;
                c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(fx - 12 * u, ey - 52 * u, 24 * u, 52 * u);
                c.fillStyle = col; c.fillRect(fx - 12 * u, ey - 30 * u, 24 * u, 30 * u);
                c.fillStyle = '#e9ecef'; c.fillRect(fx - 7 * u, ey - 62 * u, 14 * u, 12 * u);
            });
        });
        // Cartel: espectro.
        var qx = (v.lado === 'izq' ? 0.2 : 0.8) * w, qy = h * 0.4;
        c.fillStyle = '#fff'; c.fillRect(qx - 50 * u, qy, 100 * u, 66 * u);
        ESPECTRO.forEach(function (e, i) { c.fillStyle = '#' + ('000000' + e.color.toString(16)).slice(-6); c.fillRect(qx - 42 * u + i * 12 * u, qy + 8 * u, 11 * u, 50 * u); });
        // Banco óptico.
        var m = c.createLinearGradient(0, G.mesaY, 0, G.mesaY + h * 0.03); m.addColorStop(0, pal.banco[0]); m.addColorStop(1, pal.banco[1]);
        c.fillStyle = m; c.fillRect(0, G.mesaY, w, h * 0.03);
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, G.mesaY + 4 * u, w, 3 * u);
        c.fillStyle = pal.frente; c.fillRect(0, G.frenteY, w, G.suelo - G.frenteY);
        c.fillStyle = 'rgba(255,255,255,0.22)';
        for (var s = 0; s < w; s += 110 * u) c.fillRect(s + 10 * u, G.frenteY + 10 * u, 90 * u, G.suelo - G.frenteY - 20 * u);
        // Riel del banco.
        c.fillStyle = '#6b7a99'; c.fillRect(w * 0.04, G.mesaY - 6 * u, w * 0.92, 6 * u);
        // Piso.
        var cu = 56 * u;
        for (var r = 0; G.suelo + r * cu < h; r++) for (var k = 0; k * cu < w; k++) { c.fillStyle = (r + k) % 2 ? '#f4f6fb' : '#dde4f2'; c.fillRect(k * cu, G.suelo + r * cu, cu, cu); }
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

    /* ── Equipo del laboratorio ───────────────────────────────── */

    /** Lámpara mirando a la derecha; el rayo sale por x≈+50. */
    function lampara(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 56, 110, 12);
        g.fillStyle(0x7a89a8, 1); g.fillRoundedRect(-52, -30, 78, 60, 12);
        g.fillStyle(0x9aa9c6, 1); g.fillRoundedRect(-52, -30, 78, 18, 12);
        g.fillStyle(0x5d6b88, 1); [-44, -34, -24].forEach(function (x) { g.fillRect(x, -38, 5, 12); });
        g.fillStyle(0xaeb9d3, 1); g.fillTriangle(26, -30, 52, -16, 52, 16); g.fillTriangle(26, -30, 26, 30, 52, 16);
        g.fillStyle(0xfff3b0, 1); g.fillEllipse(50, 0, 14, 34);
        g.fillStyle(0xffffff, 0.8); g.fillEllipse(49, -4, 6, 18);
        g.fillStyle(0x3a4a6b, 1); g.fillCircle(-18, 8, 6);
    }

    /** Prisma de vidrio (triángulo) que se llena de agua: `nivel` 0..1. */
    function prisma(g, nivel) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 78, 150, 12);
        g.fillStyle(0x7a89a8, 1); g.fillRoundedRect(-52, 64, 104, 14, 5);
        g.fillStyle(0xdff3ff, 0.32); g.fillTriangle(0, -78, -64, 64, 64, 64);
        if (nivel > 0.01) {
            var yt = 64 - 142 * Math.min(1, nivel), hw = 64 * (yt + 78) / 142;
            g.fillStyle(0x74c0fc, 0.78); g.beginPath(); g.moveTo(-64, 64); g.lineTo(64, 64); g.lineTo(hw, yt); g.lineTo(-hw, yt); g.closePath(); g.fillPath();
            g.fillStyle(0xffffff, 0.5); g.fillEllipse(0, yt, hw * 2 - 4, 6);
        }
        g.lineStyle(5, 0xffffff, 0.95); g.strokeTriangle(0, -78, -64, 64, 64, 64);
        g.lineStyle(2, 0x9ccbff, 0.9); g.strokeTriangle(0, -70, -57, 58, 57, 58);
        g.fillStyle(0xffffff, 0.6); g.fillTriangle(-10, -40, -20, -10, -14, -38);
    }

    function nube(g, col) {
        col = col || 0x9aa5b8;
        g.fillStyle(sombra(col, -0.15), 1); g.fillEllipse(0, 12, 96, 30);
        g.fillStyle(col, 1); g.fillCircle(-26, 2, 22); g.fillCircle(2, -8, 28); g.fillCircle(28, 4, 20); g.fillEllipse(0, 10, 88, 28);
        g.fillStyle(0xffffff, 0.3); g.fillEllipse(-8, -16, 26, 10);
    }

    function nubeLluvia(g) {
        nube(g, 0x6f8bb5);
        g.fillStyle(0x74c0fc, 1);
        [[-22, 36], [0, 44], [22, 36]].forEach(function (p) { g.fillTriangle(p[0] - 5, p[1], p[0] + 5, p[1], p[0], p[1] - 14); g.fillCircle(p[0], p[1] + 2, 5); });
    }

    function gotero(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 56, 50, 8);
        g.fillStyle(0xdff3ff, 0.9); g.fillRoundedRect(-14, -24, 28, 60, 12);
        g.fillStyle(0x74c0fc, 0.9); g.fillRoundedRect(-11, -6, 22, 40, 10);
        g.fillStyle(0xe03131, 1); g.fillCircle(0, -34, 20); g.fillRoundedRect(-20, -34, 40, 12, 6);
        g.fillStyle(0xffffff, 0.45); g.fillEllipse(-8, -42, 10, 8);
        g.fillStyle(0xdff3ff, 1); g.fillTriangle(-6, 36, 6, 36, 0, 54);
    }

    function gota(g, col) {
        g.fillStyle(col || 0x74c0fc, 1); g.fillTriangle(-9, 4, 9, 4, 0, -18); g.fillCircle(0, 6, 10);
        g.fillStyle(0xffffff, 0.6); g.fillEllipse(-4, 4, 4, 7);
    }

    /** Grifo con rueda de llave (la rueda es otro dibujo: llaveRueda). */
    function grifo(g) {
        g.fillStyle(0x9aa9c6, 1); g.fillRoundedRect(-8, -18, 16, 40, 5); g.fillRoundedRect(-8, 14, 40, 14, 6); g.fillRoundedRect(22, 14, 14, 36, 6);
        g.fillStyle(0x7a89a8, 1); g.fillRoundedRect(-14, -26, 28, 12, 5);
        g.fillStyle(0xffffff, 0.35); g.fillRect(-4, -14, 4, 28);
    }
    function llaveRueda(g) {
        g.fillStyle(0xe03131, 1); g.fillRoundedRect(-30, -7, 60, 14, 7); g.fillRoundedRect(-7, -30, 14, 60, 7);
        g.fillStyle(0xb02525, 1); g.fillCircle(0, 0, 10); g.fillStyle(0xffa8a8, 1); g.fillCircle(-2, -2, 4);
    }

    function perilla(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 34, 80, 10);
        g.fillStyle(0x5d6b88, 1); g.fillCircle(0, 0, 40);
        g.fillStyle(0xaeb9d3, 1); g.fillCircle(0, 0, 33);
        g.fillStyle(0x7a89a8, 1); g.fillCircle(0, 0, 24);
        g.fillStyle(0xffd43b, 1); g.fillRoundedRect(-4, -34, 8, 26, 3);
        g.fillStyle(0xffffff, 0.4); g.fillEllipse(-10, -10, 14, 8);
    }

    function espejo(g) {
        g.fillStyle(0x7a89a8, 1); g.fillRoundedRect(-36, -8, 72, 16, 5);
        g.fillStyle(0xe3f6ff, 1); g.fillRoundedRect(-33, -5, 66, 10, 3);
        g.fillStyle(0xffffff, 0.9); g.fillRect(-26, -4, 20, 3);
    }

    function marca(g) {
        g.lineStyle(4, 0xffd43b, 0.9); g.strokeCircle(0, 0, 30); g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(0, 0, 38);
        g.fillStyle(0xffd43b, 0.25); g.fillCircle(0, 0, 30);
    }

    function bloque(g, color, ancho, alto) {
        g.fillStyle(sombra(color, -0.25), 1); g.fillRoundedRect(-ancho / 2, -alto / 2 + 3, ancho, alto, 10);
        g.fillStyle(color, 1); g.fillRoundedRect(-ancho / 2, -alto / 2, ancho, alto, 10);
        g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(-ancho / 2 + 8, -alto / 2 + 4, ancho * 0.55, alto * 0.22, 5);
    }

    function escaner(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 6, 220, 36);
        g.fillStyle(0x5d6b88, 1); g.fillEllipse(0, 0, 210, 46);
        g.fillStyle(0x9ccbff, 0.85); g.fillEllipse(0, -3, 182, 34);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeEllipse(0, -3, 182, 34); g.strokeEllipse(0, -3, 120, 22);
    }

    /* ── Tarjetas de opciones ─────────────────────────────────── */

    function tarjeta(g, id) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0x9ccbff, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        icono(g, id);
    }

    function icono(g, id) {
        if (id === 'arcoiris') {
            for (var i = 0; i < 7; i++) { g.lineStyle(5, ESPECTRO[i].color, 1); g.beginPath(); g.arc(0, 22, 40 - i * 4.5, Math.PI, 0, false); g.strokePath(); }
            g.fillStyle(0xffffff, 1); g.fillCircle(-40, 24, 11); g.fillCircle(-28, 20, 13); g.fillCircle(40, 24, 11); g.fillCircle(28, 20, 13);
        } else if (id === 'sol') {
            g.fillStyle(0xffd43b, 1); for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; g.fillTriangle(Math.cos(a - 0.2) * 24, Math.sin(a - 0.2) * 24, Math.cos(a + 0.2) * 24, Math.sin(a + 0.2) * 24, Math.cos(a) * 42, Math.sin(a) * 42); }
            g.fillCircle(0, 0, 24); g.fillStyle(0xfff3b0, 1); g.fillCircle(-6, -6, 10);
        } else if (id === 'campana') {
            g.fillStyle(0xffd43b, 1); g.beginPath(); g.arc(0, 4, 30, Math.PI, 0, false); g.lineTo(34, 24); g.lineTo(-34, 24); g.closePath(); g.fillPath();
            g.fillStyle(0xf59f00, 1); g.fillRoundedRect(-38, 22, 76, 8, 4); g.fillCircle(0, 36, 8); g.fillStyle(0xffffff, 0.5); g.fillEllipse(-12, -8, 8, 22);
        } else if (id === 'flor') {
            [0xff6b9d, 0xff8fab, 0xffa8c5].forEach(function (col, j) { g.fillStyle(col, 1); for (var q = 0; q < 5; q++) { var a2 = q * Math.PI * 2 / 5 + j * 0.3; g.fillCircle(Math.cos(a2) * 22, Math.sin(a2) * 22 - 6, 13 - j * 2); } });
            g.fillStyle(0xffd43b, 1); g.fillCircle(0, -6, 11); g.lineStyle(5, 0x2b8a3e, 1); g.lineBetween(0, 6, 0, 40);
        } else {   // bombillo
            g.fillStyle(0xfff3b0, 1); g.fillCircle(0, -8, 30); g.fillStyle(0xffe066, 1); g.fillCircle(0, -8, 20);
            g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-14, 18, 28, 22, 5); g.fillStyle(0x868e96, 1); g.fillRect(-14, 26, 28, 3); g.fillRect(-14, 33, 28, 3);
            g.lineStyle(3, 0xf08c00, 1); g.beginPath(); g.moveTo(-8, 18); g.lineTo(-4, 0); g.lineTo(0, 10); g.lineTo(4, 0); g.lineTo(8, 18); g.strokePath();
        }
    }

    /** Pista 1: sol + gotas. Pista 2: 7 franjas. Se dibujan en una tarjetita de 120×90. */
    function pistaGotas(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0x74c0fc, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.fillStyle(0xffd43b, 1); g.fillCircle(-26, -14, 15); for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; g.fillTriangle(-26 + Math.cos(a - 0.2) * 15, -14 + Math.sin(a - 0.2) * 15, -26 + Math.cos(a + 0.2) * 15, -14 + Math.sin(a + 0.2) * 15, -26 + Math.cos(a) * 24, -14 + Math.sin(a) * 24); }
        g.fillStyle(0x6f8bb5, 1); g.fillCircle(18, -12, 14); g.fillCircle(34, -8, 11); g.fillEllipse(26, -4, 44, 14);
        g.fillStyle(0x74c0fc, 1); [[14, 18], [26, 28], [38, 16], [8, 32]].forEach(function (p) { g.fillTriangle(p[0] - 4, p[1], p[0] + 4, p[1], p[0], p[1] - 10); g.fillCircle(p[0], p[1] + 2, 4); });
    }
    function pistaColores(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xffd43b, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        ESPECTRO.forEach(function (e, i) { g.fillStyle(e.color, 1); g.fillRoundedRect(-46 + i * 13.2, -30, 11.5, 60, 3); });
    }

    function medalla(g, clave) {
        if (clave === 'luz') icono(g, 'sol');
        else if (clave === 'gotas') { g.fillStyle(0x74c0fc, 1); g.fillTriangle(-24, 10, 24, 10, 0, -44); g.fillCircle(0, 14, 24); g.fillStyle(0xffffff, 0.6); g.fillEllipse(-9, 12, 8, 16); }
        else if (clave === 'colores') ESPECTRO.forEach(function (e, i) { g.fillStyle(e.color, 1); g.fillRoundedRect(-45 + i * 13, -36, 12, 72, 3); });
        else icono(g, 'arcoiris');
    }

    global.PedniaEspectroArte = {
        PALETAS: PALETAS, ESPECTRO: ESPECTRO, CARTAS: CARTAS,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza, sombra: sombra,
        lampara: lampara, prisma: prisma, nube: nube, nubeLluvia: nubeLluvia, gotero: gotero, gota: gota, grifo: grifo, llaveRueda: llaveRueda,
        perilla: perilla, espejo: espejo, marca: marca, bloque: bloque, escaner: escaner, tarjeta: tarjeta, icono: icono,
        pistaGotas: pistaGotas, pistaColores: pistaColores, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
