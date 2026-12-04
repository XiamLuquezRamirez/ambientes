/**
 * PedniaPanaderiaArte — dibujos de «La panadería del aroma».
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada «pieza» se dibuja centrada en (0,0),
 * mide ≈100 unidades y se escala con el contenedor.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'durazno', pared: ['#ffe9c2', '#ffd59a'], azulejo: '#fff7e6', banderas: ['#ff6b6b', '#ffd43b', '#4dabf7', '#69db7c', '#f783ac'], horno: 0xc92a2a, hornoClaro: 0xe8590c, toldo: '#e8590c' },
        { id: 'menta', pared: ['#d8f5e3', '#b7ead0'], azulejo: '#f4fffa', banderas: ['#ff8787', '#ffe066', '#74c0fc', '#8ce99a', '#da77f2'], horno: 0x1b7f79, hornoClaro: 0x2fb5a8, toldo: '#2fb5a8' },
        { id: 'rosa', pared: ['#ffe3ec', '#ffc9dc'], azulejo: '#fff5f8', banderas: ['#ff6b9d', '#ffd43b', '#74c0fc', '#8ce99a', '#b197fc'], horno: 0x9c36b5, hornoClaro: 0xd0509b, toldo: '#d6336c' }
    ];

    var PASTELES = {
        galleta: { nombre: 'la galleta', masa: 0xe0a458, masa2: 0xb8793a, aroma: 0xe9a44c },
        cupcake: { nombre: 'el cupcake', masa: 0xf2c078, masa2: 0xd9964a, aroma: 0xf783ac },
        concha: { nombre: 'la concha', masa: 0xf6d9a0, masa2: 0xe0b66a, aroma: 0xffa8c5 },
        torta: { nombre: 'la torta de fresa', masa: 0xffe3a3, masa2: 0xe8bd62, aroma: 0xff6b8a }
    };

    var ANIMALES = [
        { id: 'osito', cara: 0xc98a4a, orejas: 0xc98a4a, hocico: 0xf5d9b0, nariz: 0x3a2412 },
        { id: 'conejo', cara: 0xf4f1ee, orejas: 0xf4f1ee, hocico: 0xffd6e0, nariz: 0xf06595, largas: true },
        { id: 'gatito', cara: 0xffa94d, orejas: 0xffa94d, hocico: 0xfff0d9, nariz: 0xf06595, puntas: true },
        { id: 'perrito', cara: 0xe9ecef, orejas: 0x6d4c33, hocico: 0xffffff, nariz: 0x2b2b2b, caidas: true },
        { id: 'pollito', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'raton', cara: 0xced4da, orejas: 0xf8b9c9, hocico: 0xf1f3f5, nariz: 0xf06595 }
    ];

    var INGREDIENTES = ['harina', 'huevo', 'azucar', 'mantequilla', 'leche'];
    var NOMBRES = { harina: 'la harina', huevo: 'el huevo', azucar: 'el azúcar', mantequilla: 'la mantequilla', leche: 'la leche' };
    var NO_DULCES = ['pan', 'queso', 'tomate'];

    function hex(n) { var s = n.toString(16); while (s.length < 6) s = '0' + s; return '#' + s; }

    /* ── Fondo (textura 2D) ───────────────────────────────────── */

    function geometria(w, h) {
        var u = h / 768;
        return { w: w, h: h, u: u, mesaY: h * 0.7, frenteY: h * 0.7 + h * 0.035, suelo: h * 0.88 };
    }

    /** Pared, ventana, estantes, banderines, mostrador y piso: una sola imagen del tamaño de la pantalla. */
    function fondo(scene, w, h, v) {
        var clave = 'pn_fondo_' + v.pal.id + '_' + v.lado + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.mesaY); g.addColorStop(0, pal.pared[0]); g.addColorStop(1, pal.pared[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Azulejos en la mitad baja de la pared.
        var az = 46 * u, y0 = h * 0.46;
        c.fillStyle = pal.azulejo; c.fillRect(0, y0, w, G.mesaY - y0);
        c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 2;
        for (var x = 0; x < w; x += az) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x, G.mesaY); c.stroke(); }
        for (var y = y0; y < G.mesaY; y += az) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, y0 - 5 * u, w, 5 * u);
        // Ventana con cielo y sol (los animalitos se asoman en vivo).
        var vx = (v.lado === 'izq' ? 0.7 : 0.3) * w, vw = Math.min(w * 0.2, 280 * u), vh = h * 0.27, vy = h * 0.16;
        var cl = c.createLinearGradient(0, vy, 0, vy + vh); cl.addColorStop(0, '#8fd3ff'); cl.addColorStop(1, '#d9f1ff');
        c.fillStyle = cl; c.fillRect(vx - vw / 2, vy, vw, vh);
        c.fillStyle = '#ffe066'; c.beginPath(); c.arc(vx + vw * 0.22, vy + vh * 0.28, vw * 0.1, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.9)';
        [[-0.2, 0.3, 0.12], [-0.05, 0.38, 0.09], [0.1, 0.62, 0.1]].forEach(function (n) { c.beginPath(); c.arc(vx + vw * n[0], vy + vh * n[1], vw * n[2], 0, 7); c.arc(vx + vw * (n[0] + n[2]), vy + vh * (n[1] + 0.02), vw * n[2] * 0.8, 0, 7); c.fill(); });
        c.strokeStyle = '#8a5326'; c.lineWidth = 10 * u; c.strokeRect(vx - vw / 2, vy, vw, vh);
        c.lineWidth = 5 * u; c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx, vy + vh); c.moveTo(vx - vw / 2, vy + vh / 2); c.lineTo(vx + vw / 2, vy + vh / 2); c.stroke();
        c.fillStyle = '#a0642a'; c.fillRect(vx - vw / 2 - 10 * u, vy + vh, vw + 20 * u, 12 * u);
        // Toldo del puesto de la ventana.
        c.fillStyle = pal.toldo;
        for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffffff' : pal.toldo; c.beginPath(); c.moveTo(vx - vw / 2 - 14 * u + i * (vw + 28 * u) / 6, vy - 26 * u); c.lineTo(vx - vw / 2 - 14 * u + (i + 1) * (vw + 28 * u) / 6, vy - 26 * u); c.lineTo(vx - vw / 2 - 14 * u + (i + 1) * (vw + 28 * u) / 6, vy); c.arc(vx - vw / 2 - 14 * u + (i + 0.5) * (vw + 28 * u) / 6, vy, (vw + 28 * u) / 12, 0, Math.PI); c.lineTo(vx - vw / 2 - 14 * u + i * (vw + 28 * u) / 6, vy); c.fill(); }
        // Estante con panes.
        var ex = (v.lado === 'izq' ? 0.2 : 0.8) * w, ew = Math.min(w * 0.2, 260 * u), ey = h * 0.4;
        c.fillStyle = '#a0642a'; c.fillRect(ex - ew / 2, ey, ew, 12 * u); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(ex - ew / 2, ey + 12 * u, ew, 5 * u);
        for (var p = 0; p < 4; p++) {
            var px = ex - ew * 0.36 + p * ew * 0.24;
            c.fillStyle = '#d9a05a'; c.beginPath(); c.ellipse(px, ey - 14 * u, 26 * u, 16 * u, 0, 0, 7); c.fill();
            c.strokeStyle = '#a8702f'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(px - 10 * u, ey - 22 * u); c.lineTo(px - 4 * u, ey - 8 * u); c.moveTo(px + 2 * u, ey - 24 * u); c.lineTo(px + 8 * u, ey - 10 * u); c.stroke();
        }
        // Cartel del centro.
        var cw = Math.min(w * 0.2, 250 * u), cy = h * 0.35;
        c.fillStyle = '#8a5326'; c.fillRect(w / 2 - cw / 2, cy, cw, 54 * u);
        c.fillStyle = '#fff1d0'; c.fillRect(w / 2 - cw / 2 + 5 * u, cy + 5 * u, cw - 10 * u, 44 * u);
        c.fillStyle = '#8a3d12'; c.font = 'bold ' + Math.round(30 * u) + 'px Fredoka, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('PAN FRESCO', w / 2, cy + 28 * u);
        // Banderines arriba.
        for (var b = 0; b < 24; b++) {
            var bx = (b + 0.5) * w / 24, by = 18 * u + Math.sin(b / 24 * Math.PI) * 14 * u;
            c.fillStyle = pal.banderas[b % pal.banderas.length]; c.beginPath(); c.moveTo(bx - 15 * u, by); c.lineTo(bx + 15 * u, by); c.lineTo(bx, by + 34 * u); c.fill();
        }
        c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; c.beginPath();
        for (var s = 0; s <= 24; s++) { var sx = s * w / 24, sy = 18 * u + Math.sin(s / 24 * Math.PI) * 14 * u; if (s) c.lineTo(sx, sy); else c.moveTo(sx, sy); } c.stroke();
        // Mostrador de madera.
        var m = c.createLinearGradient(0, G.mesaY, 0, G.mesaY + h * 0.035); m.addColorStop(0, '#e0a965'); m.addColorStop(1, '#b97b3c');
        c.fillStyle = m; c.fillRect(0, G.mesaY, w, h * 0.035);
        c.fillStyle = '#9a6330'; c.fillRect(0, G.frenteY, w, G.suelo - G.frenteY);
        c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 3 * u;
        for (var q = 0; q < w; q += 90 * u) { c.beginPath(); c.moveTo(q, G.frenteY); c.lineTo(q, G.suelo); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, G.frenteY + 6 * u, w, 8 * u);
        // Piso de cuadros.
        var cu = 56 * u;
        for (var r = 0; G.suelo + r * cu < h; r++) for (var k = 0; k * cu < w; k++) { c.fillStyle = (r + k) % 2 ? '#f6e3bf' : '#e9c88f'; c.fillRect(k * cu, G.suelo + r * cu, cu, cu); }
        t.refresh();
        return clave;
    }

    /** Brillo suave (para el horno, la nariz y los aromas). */
    function glow(scene, clave, color) {
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, 128, 128), c = t.getContext();
        var g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, color.replace('A', '0.95')); g.addColorStop(0.45, color.replace('A', '0.35')); g.addColorStop(1, color.replace('A', '0'));
        c.fillStyle = g; c.fillRect(0, 0, 128, 128); t.refresh();
        return clave;
    }

    /* ── Piezas (Graphics) ────────────────────────────────────── */

    function pieza(scene, fn, depth) {
        var cont = scene.add.container(0, 0).setDepth(depth || 10), g = scene.add.graphics();
        cont.add(g); fn(g, cont); cont.g = g;
        return cont;
    }

    function ingrediente(g, id) {
        if (id === 'harina') {
            g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 44, 70, 14);
            g.fillStyle(0xf8f4ea, 1); g.fillRoundedRect(-32, -38, 64, 80, 14);
            g.fillStyle(0xe9e1cf, 1); g.fillRoundedRect(-32, 20, 64, 22, 12);
            g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-36, -48, 72, 16, 8);
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-18, -12, 36, 26, 6);
            g.fillStyle(0xfcc419, 1); g.fillTriangle(-6, 8, 0, -8, 6, 8);
        } else if (id === 'huevo') {
            g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 44, 70, 14);
            [[-14, 4], [16, 12]].forEach(function (p, i) {
                g.fillStyle(i ? 0xf3dcb4 : 0xfff3dc, 1); g.fillEllipse(p[0], p[1], 40, 52);
                g.fillStyle(0xffffff, 0.7); g.fillEllipse(p[0] - 8, p[1] - 10, 9, 15);
            });
        } else if (id === 'azucar') {
            g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 44, 70, 14);
            g.fillStyle(0xe3f3ff, 0.9); g.fillRoundedRect(-28, -28, 56, 72, 12);
            g.fillStyle(0xffffff, 1); g.fillRoundedRect(-24, -10, 48, 50, 8);
            g.fillStyle(0xf783ac, 1); g.fillRoundedRect(-32, -42, 64, 16, 7);
            g.fillStyle(0xffffff, 0.8); [[-8, 0], [8, 12], [-4, 24], [10, -2]].forEach(function (p) { g.fillCircle(p[0], p[1], 2.5); });
        } else if (id === 'mantequilla') {
            g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 44, 80, 14);
            g.fillStyle(0xffe066, 1); g.fillRoundedRect(-38, -16, 76, 54, 10);
            g.fillStyle(0xfff3a8, 1); g.fillRoundedRect(-38, -16, 76, 18, 9);
            g.fillStyle(0xfcc419, 1); g.fillRect(-38, 18, 76, 20);
            g.fillStyle(0xffffff, 0.7); g.fillRoundedRect(-28, -10, 22, 6, 3);
        } else {   // leche
            g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 44, 60, 14);
            g.fillStyle(0xffffff, 1); g.fillRoundedRect(-24, -24, 48, 68, 10);
            g.fillStyle(0xd0ebff, 1); g.fillRoundedRect(-24, 4, 48, 40, 10);
            g.fillStyle(0x339af0, 1); g.fillRoundedRect(-18, -40, 36, 20, 6);
            g.fillStyle(0xffffff, 1); g.fillCircle(0, 18, 9); g.fillStyle(0x339af0, 1); g.fillCircle(0, 18, 5);
        }
    }

    function bol(g) {
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 64, 190, 22);
        g.fillStyle(0x74c0fc, 1); g.beginPath(); g.arc(0, -4, 92, 0, Math.PI, false); g.closePath(); g.fillPath();
        g.fillStyle(0xa5d8ff, 1); g.beginPath(); g.arc(0, -4, 92, 0.15, Math.PI * 0.5, false); g.lineTo(0, -4); g.closePath(); g.fillPath();
        g.fillStyle(0xffffff, 0.45); g.fillEllipse(-50, 30, 18, 34);
        g.fillStyle(0xe7f5ff, 1); g.fillEllipse(0, -4, 190, 30);
        g.fillStyle(0xc5e4fb, 1); g.fillEllipse(0, -2, 168, 20);
    }

    function masa(g, k, col) {
        g.fillStyle(col || 0xf7e3b5, 1); g.fillEllipse(0, 0, 160 * k, 20 + 28 * k);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-30 * k, -4 * k, 40 * k, 8 + 8 * k);
    }

    /** Pastel entero (centrado): tipo galleta | cupcake | concha | torta. */
    function pastel(g, tipo) {
        var P = PASTELES[tipo] || PASTELES.galleta;
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 40, 100, 14);
        if (tipo === 'galleta') {
            g.fillStyle(P.masa2, 1); g.fillCircle(0, 4, 46); g.fillStyle(P.masa, 1); g.fillCircle(0, 0, 44);
            g.fillStyle(0x5e3714, 1); [[-18, -14], [14, -22], [22, 6], [-6, 8], [-24, 16], [6, 26], [-2, -30]].forEach(function (p) { g.fillRoundedRect(p[0] - 5, p[1] - 4, 10, 8, 3); });
            g.fillStyle(0xffffff, 0.3); g.fillEllipse(-14, -20, 26, 10);
        } else if (tipo === 'cupcake') {
            g.fillStyle(0xf783ac, 1); g.fillTriangle(-34, 0, 34, 0, 22, 40); g.fillTriangle(-34, 0, -22, 40, 22, 40);
            g.fillStyle(0xe64980, 1); [-18, -6, 6, 18].forEach(function (x) { g.fillRect(x - 1.5, 4, 3, 34); });
            g.fillStyle(P.masa, 1); g.fillEllipse(0, -2, 78, 28);
            g.fillStyle(0xffffff, 1); g.fillCircle(0, -14, 30); g.fillCircle(0, -36, 22); g.fillCircle(0, -52, 12);
            g.fillStyle(0xfcc2d7, 1); g.fillEllipse(-8, -14, 14, 20);
        } else if (tipo === 'concha') {
            g.fillStyle(P.masa2, 1); g.fillEllipse(0, 12, 96, 40);
            g.fillStyle(0xffb3cf, 1); g.fillEllipse(0, -6, 92, 74);
            g.fillStyle(0xffd0e1, 1); g.fillEllipse(-8, -14, 64, 40);
            g.lineStyle(3, 0xffffff, 0.9); [-26, -9, 9, 26].forEach(function (x) { g.lineBetween(x, -34, x * 1.2, 14); });
            g.lineBetween(-36, -6, 36, -6);
        } else {   // torta de fresa
            g.fillStyle(P.masa2, 1); g.fillRoundedRect(-46, 6, 92, 34, 8);
            g.fillStyle(0xff8fab, 1); g.fillRect(-46, 18, 92, 6);
            g.fillStyle(P.masa, 1); g.fillRoundedRect(-40, -24, 80, 34, 8);
            g.fillStyle(0xff8fab, 1); g.fillRect(-40, -10, 80, 6);
            g.fillStyle(0xffffff, 1); g.fillRoundedRect(-44, -34, 88, 16, 8);
            g.fillStyle(0xff4d6d, 1); g.fillCircle(0, -42, 11); g.fillStyle(0xffffff, 0.6); g.fillCircle(-4, -46, 3); g.fillStyle(0x2b8a3e, 1); g.fillTriangle(-7, -52, 7, -52, 0, -46);
        }
    }

    function rebanada(g, tipo) {
        var P = PASTELES[tipo] || PASTELES.galleta;
        g.fillStyle(P.masa2, 1); g.fillTriangle(-26, 18, 26, 18, 0, -26);
        g.fillStyle(P.masa, 1); g.fillTriangle(-20, 10, 20, 10, 0, -20);
        g.fillStyle(0xffffff, 1); g.fillTriangle(-20, -2, 20, -2, 0, -20);
        g.fillStyle(0xff4d6d, 1); g.fillCircle(0, -14, 5);
    }

    function campana(g) {
        g.fillStyle(0xe9ecef, 1); g.fillEllipse(0, 48, 130, 16);
        g.fillStyle(0xced4da, 1); g.fillEllipse(0, 52, 130, 10);
        g.fillStyle(0xd0ebff, 0.62); g.beginPath(); g.arc(0, 46, 60, Math.PI, 0, false); g.lineTo(60, 46); g.lineTo(-60, 46); g.closePath(); g.fillPath();
        g.fillStyle(0xffffff, 0.55); g.fillEllipse(-28, 6, 14, 40);
        g.lineStyle(3, 0xffffff, 0.8); g.beginPath(); g.arc(0, 46, 60, Math.PI, 0, false); g.strokePath();
        g.fillStyle(0xadb5bd, 1); g.fillCircle(0, -18, 8);
    }

    function nariz(g) {
        g.lineStyle(5, 0xb5524a, 1); g.strokeEllipse(0, 12, 110, 84);
        g.fillStyle(0xf4a99a, 1); g.fillEllipse(0, 12, 110, 84);
        g.fillStyle(0xffc9bd, 1); g.fillEllipse(0, -12, 56, 76);
        g.fillStyle(0xf4a99a, 1); g.fillCircle(-34, 24, 26); g.fillCircle(34, 24, 26); g.fillEllipse(0, 22, 68, 40);
        g.fillStyle(0xc9625a, 1); g.fillEllipse(-22, 34, 20, 14); g.fillEllipse(22, 34, 20, 14);
        g.fillStyle(0xffffff, 0.7); g.fillEllipse(-8, -22, 12, 26);
        g.fillStyle(0xd9776a, 0.5); [[-12, 2], [4, 0], [14, 8], [-4, 10]].forEach(function (p) { g.fillCircle(p[0], p[1], 2); });
    }

    function animal(g, tipo, boca) {
        var A = ANIMALES.filter(function (a) { return a.id === tipo; })[0] || ANIMALES[0];
        if (A.largas) { g.fillStyle(A.orejas, 1); g.fillEllipse(-22, -54, 20, 64); g.fillEllipse(22, -54, 20, 64); g.fillStyle(0xffc9d7, 1); g.fillEllipse(-22, -52, 9, 44); g.fillEllipse(22, -52, 9, 44); }
        else if (A.puntas) { g.fillStyle(A.orejas, 1); g.fillTriangle(-40, -22, -14, -48, -6, -30); g.fillTriangle(40, -22, 14, -48, 6, -30); g.fillStyle(0xffc9d7, 1); g.fillTriangle(-34, -28, -18, -42, -14, -32); g.fillTriangle(34, -28, 18, -42, 14, -32); }
        else if (A.caidas) { g.fillStyle(A.orejas, 1); g.fillEllipse(-44, -6, 22, 46); g.fillEllipse(44, -6, 22, 46); }
        else if (!A.pico) { g.fillStyle(A.orejas, 1); g.fillCircle(-34, -36, 15); g.fillCircle(34, -36, 15); g.fillStyle(A.hocico, 1); g.fillCircle(-34, -36, 8); g.fillCircle(34, -36, 8); }
        else { g.fillStyle(0xff922b, 1); g.fillTriangle(-6, -52, 6, -52, 0, -70); }
        g.fillStyle(A.cara, 1); g.fillCircle(0, 0, 44);
        g.fillStyle(A.hocico, 1); if (!A.pico) g.fillEllipse(0, 14, 46, 32);
        g.fillStyle(0x2b2b2b, 1); g.fillCircle(-16, -6, 5.5); g.fillCircle(16, -6, 5.5);
        g.fillStyle(0xffffff, 1); g.fillCircle(-14, -8, 2); g.fillCircle(18, -8, 2);
        g.fillStyle(0xff8fab, 0.55); g.fillCircle(-30, 10, 7); g.fillCircle(30, 10, 7);
        if (A.pico) { g.fillStyle(A.nariz, 1); g.fillTriangle(-9, 6, 9, 6, 0, 20); }
        else { g.fillStyle(A.nariz, 1); g.fillEllipse(0, 8, 14, 10); }
        if (boca) { g.fillStyle(0x7a1f2b, 1); g.fillEllipse(0, 24, 18, 14); g.fillStyle(0xff8787, 1); g.fillEllipse(0, 28, 10, 6); }
        else { g.lineStyle(2.5, 0x3a2412, 1); g.beginPath(); g.arc(0, 18, 8, 0.2, Math.PI - 0.2, false); g.strokePath(); }
    }

    function horno(g, pal) {
        g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 118, 190, 20);
        g.fillStyle(0x6c757d, 1); g.fillRoundedRect(-30, -128, 22, 40, 4);
        g.fillStyle(pal.horno, 1); g.fillRoundedRect(-92, -92, 184, 206, 22);
        g.fillStyle(pal.hornoClaro, 1); g.fillRoundedRect(-92, -92, 184, 38, 22); g.fillRect(-92, -72, 184, 18);
        g.fillStyle(0xffffff, 0.2); g.fillRoundedRect(-84, -86, 168, 8, 4);
        [-52, -18, 18, 52].forEach(function (x) { g.fillStyle(0xf1f3f5, 1); g.fillCircle(x, -74, 11); g.fillStyle(0x495057, 1); g.fillRect(x - 1.5, -84, 3, 11); });
        g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-70, -40, 140, 130, 16);
        g.fillStyle(0x2a1f1f, 1); g.fillRoundedRect(-60, -30, 120, 114, 12);
    }

    /** Puerta del horno: vidrio oscuro + marco; `ab` 0..1 la abre hacia abajo. */
    function puertaHorno(g, ab, brillo) {
        g.clear();
        var alto = 114 * (1 - ab * 0.82);
        g.fillStyle(0x2b2b33, 1); g.fillRoundedRect(-60, -30 + (114 - alto), 120, alto, 12);
        if (brillo > 0 && alto > 30) { g.fillStyle(0xff922b, 0.35 + 0.5 * brillo); g.fillRoundedRect(-54, -24 + (114 - alto), 108, alto - 12, 10); g.fillStyle(0xffe066, 0.4 * brillo); g.fillEllipse(0, 40 + (114 - alto) * 0.5, 80, alto * 0.45); }
        g.lineStyle(5, 0xadb5bd, 1); g.strokeRoundedRect(-60, -30 + (114 - alto), 120, alto, 12);
        g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-44, -22 + (114 - alto), 88, 8, 4);
    }

    function bandeja(g) {
        g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 14, 150, 14);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(-72, -8, 144, 20, 8);
        g.fillStyle(0xced4da, 1); g.fillRoundedRect(-68, -8, 136, 8, 4);
    }

    function platoAdorno(g, tipo, sin) {
        if (!sin) { g.fillStyle(0xe9ecef, 1); g.fillEllipse(0, 20, 92, 22); g.fillStyle(0xf8f9fa, 1); g.fillEllipse(0, 15, 80, 18); }
        if (tipo === 'crema') { g.fillStyle(0xffffff, 1); g.fillCircle(0, 6, 22); g.fillCircle(0, -10, 16); g.fillCircle(0, -22, 9); }
        else if (tipo === 'fresa') { g.fillStyle(0xff4d6d, 1); [[-20, 8], [4, 12], [22, 4]].forEach(function (p) { g.fillTriangle(p[0] - 13, p[1] - 12, p[0] + 13, p[1] - 12, p[0], p[1] + 14); g.fillCircle(p[0], p[1] - 14, 8); }); g.fillStyle(0x2b8a3e, 1); [[-20, 8], [4, 12], [22, 4]].forEach(function (p) { g.fillTriangle(p[0] - 5, p[1] - 22, p[0] + 5, p[1] - 22, p[0], p[1] - 14); }); }
        else if (tipo === 'chispas') { [0xff6b6b, 0xfcc419, 0x4dabf7, 0x69db7c, 0xcc5de8].forEach(function (col, i) { for (var j = 0; j < 5; j++) { g.fillStyle(col, 1); g.fillRoundedRect(-26 + j * 11 + (i % 2) * 3, 4 - i * 4 + (j % 2) * 5, 8, 3.5, 2); } }); }
        else if (tipo === 'cereza') { g.fillStyle(0xc2255c, 1); g.fillCircle(-16, 8, 12); g.fillCircle(14, 10, 12); g.lineStyle(3, 0x2b8a3e, 1); g.lineBetween(-16, 0, -4, -22); g.lineBetween(14, 2, -4, -22); g.fillStyle(0xffffff, 0.6); g.fillCircle(-20, 4, 3); g.fillCircle(10, 6, 3); }
        else if (tipo === 'estrellas') { g.fillStyle(0xffd43b, 1); [[-20, 8, 11], [10, 4, 14], [26, 14, 9]].forEach(function (p) { g.fillCircle(p[0], p[1], p[2] * 0.75); g.fillTriangle(p[0] - p[2], p[1] - p[2] * 0.3, p[0] + p[2], p[1] - p[2] * 0.3, p[0], p[1] + p[2] * 0.95); g.fillTriangle(p[0] - p[2], p[1] + p[2] * 0.6, p[0] + p[2], p[1] + p[2] * 0.6, p[0], p[1] - p[2] * 1.1); }); }
        else { g.fillStyle(0xfff3bf, 1); g.fillEllipse(0, 4, 52, 24); g.fillStyle(0xffffff, 1); g.fillCircle(-10, -4, 12); g.fillCircle(12, -2, 10); }
    }

    function noDulce(g, tipo) {
        if (tipo === 'pan') { g.fillStyle(0xd9a05a, 1); g.fillRoundedRect(-40, -16, 80, 32, 16); g.lineStyle(3, 0xa8702f, 1); [-22, -2, 18].forEach(function (x) { g.lineBetween(x - 4, -12, x + 6, 10); }); }
        else if (tipo === 'queso') { g.fillStyle(0xffd43b, 1); g.fillTriangle(-40, 18, 40, 18, 40, -22); g.fillStyle(0xf59f00, 1); g.fillCircle(14, 2, 6); g.fillCircle(26, -8, 4); g.fillCircle(-4, 10, 4); }
        else { g.fillStyle(0xe03131, 1); g.fillCircle(0, 2, 28); g.fillStyle(0xff6b6b, 0.6); g.fillEllipse(-10, -10, 14, 8); g.fillStyle(0x2b8a3e, 1); g.fillTriangle(-12, -24, 12, -24, 0, -12); }
    }

    function lampara(g) {
        g.lineStyle(3, 0x3a2412, 1); g.lineBetween(0, 0, 0, 40);
        g.fillStyle(0x3a2412, 1); g.fillTriangle(-30, 78, 30, 78, 0, 36);
        g.fillStyle(0xfff3b0, 1); g.fillEllipse(0, 80, 40, 14);
    }

    global.PedniaPanaderiaArte = {
        PALETAS: PALETAS, PASTELES: PASTELES, ANIMALES: ANIMALES, INGREDIENTES: INGREDIENTES, NOMBRES: NOMBRES, NO_DULCES: NO_DULCES,
        hex: hex, geometria: geometria, fondo: fondo, glow: glow, pieza: pieza,
        ingrediente: ingrediente, bol: bol, masa: masa, pastel: pastel, rebanada: rebanada, campana: campana,
        nariz: nariz, animal: animal, horno: horno, puertaHorno: puertaHorno, bandeja: bandeja,
        platoAdorno: platoAdorno, noDulce: noDulce, lampara: lampara
    };
})(typeof window !== 'undefined' ? window : this);
