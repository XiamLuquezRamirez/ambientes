/**
 * PedniaEspectroArte — dibujos de «El laboratorio de la luz» (El espectro de luz, 5-6 años).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada «pieza» se dibuja centrada en (0,0) y mide ≈100 unidades.
 */
(function (global) {
    'use strict';

    // Cada partida tiñe la pared del laboratorio del diseño con una de estas paletas.
    var PALETAS = [
        { id: 'lavanda', tinte: 0xe2dcfb },
        { id: 'turquesa', tinte: 0xd4efee },
        { id: 'durazno', tinte: 0xffffff }
    ];

    // Piezas del diseño (SVG en img/diseno).
    var DIS = 'img/diseno/';
    var ARCHIVOS = [
        ['esp_fondo', 'fondo.svg', 1600, 900], ['esp_prisma', 'prisma.svg', 500, 500], ['esp_lamp_base', 'lampara_base.svg', 500, 500],
        ['esp_lamp_cab', 'lampara_cabeza.svg', 500, 500], ['esp_nube', 'nube.svg', 500, 500], ['esp_boton', 'boton.svg', 500, 500]
    ];
    function cargar(scene) { ARCHIVOS.forEach(function (a) { if (!scene.textures.exists(a[0])) scene.load.svg(a[0], DIS + a[1], { width: a[2], height: a[3] }); }); }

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

    // El fondo del diseño mide 1280×720 y se ajusta «cover»; todo lo demás se mide sobre él.
    function geometria(w, h) {
        var u = h / 768, k = Math.max(w / 1280, h / 720), ox = (w - 1280 * k) / 2, oy = (h - 720 * k) / 2;
        return {
            w: w, h: h, u: u, k: k, ox: ox, oy: oy,
            mesaY: oy + 468 * k, frenteY: oy + 482 * k, suelo: oy + 668 * k,
            pantalla: { x: ox + 471 * k, y: oy + 85 * k, w: 334 * k, h: 208 * k }
        };
    }

    /** Imagen de fondo del laboratorio; `der` la refleja: el soporte de tubos queda siempre del lado de los colores. */
    function fondo(scene, w, h, v) {
        var G = geometria(w, h), im = scene.add.image(G.ox + 640 * G.k, G.oy + 360 * G.k, 'esp_fondo').setDepth(0);
        im.setDisplaySize(1280 * G.k, 720 * G.k).setFlipX(v.lado === 'der').setTint(v.pal.tinte);
        return im;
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

    /* Lámpara del diseño: base fija + cabeza que gira sobre su pivote. Origen del contenedor = pivote (177,264 de 500). */
    var PIV = { x: 177, y: 264 }, LENTE = { x: 281.4, y: 144.5 };
    function lampara(g, c) {
        var sc = c.scene, base = sc.add.image(0, 0, 'esp_lamp_base').setOrigin(PIV.x / 500, PIV.y / 500);
        var cab = sc.add.image(0, 0, 'esp_lamp_cab').setOrigin(PIV.x / 500, PIV.y / 500).setAngle(-9.3);
        c.add([base, cab]); c.cab = cab;
    }

    /** Prisma de vidrio del diseño; `nivel` 0..1 es el agua que lo llena (se dibuja en `g`, sobre la imagen). */
    var PK = 0.45;   // caja de 500 → unidades
    function prisma(g, nivel, c) {
        if (c && !c.img) { c.img = c.scene.add.image(0, 4 * PK, 'esp_prisma').setScale(PK); c.addAt(c.img, 0); }
        if (nivel > 0.01) {
            var ay = -66, by = 76, yt = by - (by - ay) * Math.min(1, nivel);
            var ix = function (y, x0) { return x0 * (y - ay) / (by - ay); };
            var hl = 74 * (yt - ay) / (by - ay), hr = 78 * (yt - ay) / (by - ay);
            g.fillStyle(0x4dabf7, 0.6); g.beginPath(); g.moveTo(-74, by); g.lineTo(78, by); g.lineTo(hr + 2, yt); g.lineTo(-hl + 2, yt); g.closePath(); g.fillPath();
            g.fillStyle(0xffffff, 0.45); g.fillEllipse(2, yt, hl + hr - 4, 5);
            void ix;
        }
    }

    function nube(g, col, c) {
        if (c === undefined && col && col.scene) { c = col; col = null; }
        var im = c.scene.add.image(0, 0, 'esp_nube').setScale(0.25);
        if (col) im.setTint(col);
        c.add(im); c.nubeImg = im;
    }

    function nubeLluvia(g, c) {
        nube(g, 0x8ea8d6, c);
        g.fillStyle(0x74c0fc, 1);
        [[-22, 30], [0, 38], [22, 30]].forEach(function (p) { g.fillTriangle(p[0] - 5, p[1], p[0] + 5, p[1], p[0], p[1] - 14); g.fillCircle(p[0], p[1] + 2, 5); });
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

    function perilla(g, c) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 38, 80, 10);
        var im = c.scene.add.image(0, 0, 'esp_boton').setOrigin(261.4 / 500, 284.9 / 500).setScale(0.34);
        c.add(im);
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
        geometria: geometria, fondo: fondo, cargar: cargar, PIV: PIV, LENTE: LENTE, PK: PK, glow: glow, pieza: pieza, sombra: sombra,
        lampara: lampara, prisma: prisma, nube: nube, nubeLluvia: nubeLluvia, gotero: gotero, gota: gota, grifo: grifo, llaveRueda: llaveRueda,
        perilla: perilla, espejo: espejo, marca: marca, bloque: bloque, escaner: escaner, tarjeta: tarjeta, icono: icono,
        pistaGotas: pistaGotas, pistaColores: pistaColores, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
