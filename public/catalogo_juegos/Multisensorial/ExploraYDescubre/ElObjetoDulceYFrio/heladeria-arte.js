/**
 * PedniaHeladeriaArte — dibujos de «La heladería» (El objeto dulce y frío).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada «pieza» se dibuja centrada en (0,0),
 * mide ≈100 unidades y se escala con el contenedor.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'fresa', pared: ['#ffe3ee', '#ffc7dc'], toldo: ['#ff6b9d', '#ffffff'], frente: '#ffb3cf', mesa: ['#ffffff', '#f3d9e4'], cong: 0x4dabf7, congClaro: 0x91c9fb },
        { id: 'menta', pared: ['#dcf7ec', '#bdeedb'], toldo: ['#2fb5a8', '#ffffff'], frente: '#8fe3d0', mesa: ['#ffffff', '#cfeee4'], cong: 0xf783ac, congClaro: 0xfbb4cf },
        { id: 'cielo', pared: ['#e1f1ff', '#c1e1ff'], toldo: ['#4dabf7', '#ffffff'], frente: '#9ccbf5', mesa: ['#ffffff', '#d4e6f8'], cong: 0xffa94d, congClaro: 0xffc98a }
    ];

    var SABORES = [
        { id: 'fresa', color: 0xff7aa2, nombre: 'fresa' },
        { id: 'chocolate', color: 0x7b4a2d, nombre: 'chocolate' },
        { id: 'vainilla', color: 0xfff0b8, nombre: 'vainilla' },
        { id: 'limon', color: 0xf3e45c, nombre: 'limón' },
        { id: 'mora', color: 0x9b6ad6, nombre: 'mora' },
        { id: 'menta', color: 0x7fe0b8, nombre: 'menta' },
        { id: 'mango', color: 0xffb347, nombre: 'mango' }
    ];

    var ANIMALES = [
        { id: 'osito', cara: 0xc98a4a, orejas: 0xc98a4a, hocico: 0xf5d9b0, nariz: 0x3a2412 },
        { id: 'conejo', cara: 0xf4f1ee, orejas: 0xf4f1ee, hocico: 0xffd6e0, nariz: 0xf06595, largas: true },
        { id: 'gatito', cara: 0xffa94d, orejas: 0xffa94d, hocico: 0xfff0d9, nariz: 0xf06595, puntas: true },
        { id: 'perrito', cara: 0xe9ecef, orejas: 0x6d4c33, hocico: 0xffffff, nariz: 0x2b2b2b, caidas: true },
        { id: 'pollito', cara: 0xffe066, orejas: 0xffe066, hocico: 0xff922b, nariz: 0xff922b, pico: true },
        { id: 'raton', cara: 0xced4da, orejas: 0xf8b9c9, hocico: 0xf1f3f5, nariz: 0xf06595 }
    ];

    var NO_COMESTIBLES = ['lija', 'tambor', 'libro'];
    var SIROPES = [{ id: 'fresa', color: 0xe8365d }, { id: 'chocolate', color: 0x5a3320 }, { id: 'caramelo', color: 0xe09a1f }];

    function sombra(c, k) {
        var r = Math.max(0, Math.min(255, Math.round(((c >> 16) & 255) * (1 + k)))), g = Math.max(0, Math.min(255, Math.round(((c >> 8) & 255) * (1 + k)))), b = Math.max(0, Math.min(255, Math.round((c & 255) * (1 + k))));
        return (r << 16) | (g << 8) | b;
    }

    /* ── Fondo (textura 2D) ───────────────────────────────────── */

    function geometria(w, h) {
        var u = h / 768;
        return { w: w, h: h, u: u, mesaY: h * 0.68, frenteY: h * 0.68 + h * 0.035, suelo: h * 0.86 };
    }

    function conoMini(c, x, y, s, col) {
        c.fillStyle = '#e0a15a'; c.beginPath(); c.moveTo(x - 9 * s, y); c.lineTo(x + 9 * s, y); c.lineTo(x, y + 26 * s); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(x, y - 4 * s, 11 * s, 0, 7); c.fill();
    }

    function fondo(scene, w, h, v) {
        var clave = 'pn_hel_fondo_' + v.pal.id + '_' + v.lado + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.mesaY); g.addColorStop(0, pal.pared[0]); g.addColorStop(1, pal.pared[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Franjas suaves en la pared.
        c.fillStyle = 'rgba(255,255,255,0.28)';
        for (var f = 0; f < w; f += 120 * u) c.fillRect(f, 0, 60 * u, G.mesaY);
        // Ventana con cielo y sol.
        var vx = (v.lado === 'izq' ? 0.72 : 0.28) * w, vw = Math.min(w * 0.2, 280 * u), vh = h * 0.27, vy = h * 0.22;
        var cl = c.createLinearGradient(0, vy, 0, vy + vh); cl.addColorStop(0, '#8fd3ff'); cl.addColorStop(1, '#e3f5ff');
        c.fillStyle = cl; c.fillRect(vx - vw / 2, vy, vw, vh);
        c.fillStyle = '#ffe066'; c.beginPath(); c.arc(vx + vw * 0.2, vy + vh * 0.28, vw * 0.11, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.95)';
        [[-0.2, 0.34, 0.12], [-0.02, 0.42, 0.09], [0.12, 0.66, 0.1]].forEach(function (n) { c.beginPath(); c.arc(vx + vw * n[0], vy + vh * n[1], vw * n[2], 0, 7); c.arc(vx + vw * (n[0] + n[2]), vy + vh * (n[1] + 0.02), vw * n[2] * 0.8, 0, 7); c.fill(); });
        c.strokeStyle = '#ffffff'; c.lineWidth = 10 * u; c.strokeRect(vx - vw / 2, vy, vw, vh);
        c.lineWidth = 5 * u; c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx, vy + vh); c.moveTo(vx - vw / 2, vy + vh / 2); c.lineTo(vx + vw / 2, vy + vh / 2); c.stroke();
        c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(vx - vw / 2 - 10 * u, vy + vh, vw + 20 * u, 10 * u);
        // Carta del menú (sobre el congelador).
        var mx = (v.lado === 'izq' ? 0.3 : 0.7) * w, mw = Math.min(w * 0.19, 250 * u), my = h * 0.2, mh = h * 0.26;
        c.fillStyle = '#5b4636'; c.fillRect(mx - mw / 2 - 6 * u, my - 6 * u, mw + 12 * u, mh + 12 * u);
        c.fillStyle = '#fffaf0'; c.fillRect(mx - mw / 2, my, mw, mh);
        c.fillStyle = '#8a3d12'; c.font = 'bold ' + Math.round(24 * u) + 'px Fredoka, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('SABORES', mx, my + 24 * u);
        var cols = ['#ff7aa2', '#7b4a2d', '#fff0b8', '#9b6ad6', '#7fe0b8', '#ffb347'];
        for (var q = 0; q < 6; q++) conoMini(c, mx - mw * 0.3 + (q % 3) * mw * 0.3, my + mh * 0.38 + Math.floor(q / 3) * mh * 0.32, u * 0.95, cols[q]);
        // Toldo a rayas con volados.
        var th = h * 0.1, n = 12, ww = w / n;
        for (var i = 0; i < n; i++) {
            c.fillStyle = pal.toldo[i % 2];
            c.beginPath(); c.moveTo(i * ww, 0); c.lineTo((i + 1) * ww, 0); c.lineTo((i + 1) * ww, th); c.arc((i + 0.5) * ww, th, ww / 2, 0, Math.PI); c.lineTo(i * ww, th); c.fill();
        }
        c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(0, 0, w, 8 * u);
        // Rótulo colgante.
        var rw = Math.min(w * 0.2, 260 * u), ry = th + 22 * u;
        c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(w / 2 - rw * 0.35, th + 12 * u); c.lineTo(w / 2 - rw * 0.35, ry); c.moveTo(w / 2 + rw * 0.35, th + 12 * u); c.lineTo(w / 2 + rw * 0.35, ry); c.stroke();
        c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect ? c.roundRect(w / 2 - rw / 2, ry, rw, 52 * u, 14 * u) : c.rect(w / 2 - rw / 2, ry, rw, 52 * u); c.fill();
        c.lineWidth = 5 * u; c.strokeStyle = pal.toldo[0]; c.stroke();
        c.fillStyle = pal.toldo[0]; c.font = 'bold ' + Math.round(30 * u) + 'px Fredoka, Arial, sans-serif'; c.fillText('HELADOS', w / 2, ry + 27 * u);
        // Mostrador.
        var m = c.createLinearGradient(0, G.mesaY, 0, G.mesaY + h * 0.035); m.addColorStop(0, pal.mesa[0]); m.addColorStop(1, pal.mesa[1]);
        c.fillStyle = m; c.fillRect(0, G.mesaY, w, h * 0.035);
        c.fillStyle = pal.frente; c.fillRect(0, G.frenteY, w, G.suelo - G.frenteY);
        c.fillStyle = 'rgba(255,255,255,0.45)';
        for (var s = 0; s < w; s += 80 * u) c.fillRect(s, G.frenteY, 40 * u, G.suelo - G.frenteY);
        c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(0, G.suelo - 10 * u, w, 10 * u);
        // Piso de cuadros.
        var cu = 56 * u;
        for (var r = 0; G.suelo + r * cu < h; r++) for (var k = 0; k * cu < w; k++) { c.fillStyle = (r + k) % 2 ? '#ffffff' : '#e3eef9'; c.fillRect(k * cu, G.suelo + r * cu, cu, cu); }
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

    /* ── Helado ───────────────────────────────────────────────── */

    function cono(g) {
        g.fillStyle(0xd9944a, 1); g.fillTriangle(-32, -30, 32, -30, 0, 64);
        g.fillStyle(0xe8b068, 1); g.fillTriangle(-32, -30, 4, -30, 0, 64);
        g.lineStyle(2.5, 0xb06f2c, 0.8);
        [[-20, -30, 10, 36], [0, -30, 20, 10], [20, -30, -10, 36], [0, -30, -20, 10]].forEach(function (l) { g.lineBetween(l[0], l[1], l[0] + l[2], l[1] + 56 + (l[3] > 20 ? 6 : 0)); });
        g.fillStyle(0xc98339, 1); g.fillRoundedRect(-36, -38, 72, 12, 6);
        g.fillStyle(0xe8b068, 1); g.fillRoundedRect(-32, -36, 40, 4, 2);
    }

    function bola(g, x, y, col, r) {
        r = r || 30;
        g.fillStyle(sombra(col, -0.2), 1); g.fillCircle(x, y + 3, r);
        g.fillStyle(col, 1); g.fillCircle(x, y, r);
        [-2, -1, 0, 1, 2].forEach(function (i) { g.fillCircle(x + i * 13, y + r * 0.7, 9); });
        g.fillStyle(0xffffff, 0.38); g.fillEllipse(x - 11, y - 12, 14, 9);
    }

    function estrellitaFria(g, x, y, s, a) {
        g.fillStyle(0xffffff, a); g.fillTriangle(x - s, y, x, y - s * 0.28, x, y + s * 0.28); g.fillTriangle(x + s, y, x, y - s * 0.28, x, y + s * 0.28);
        g.fillTriangle(x, y - s, x - s * 0.28, y, x + s * 0.28, y); g.fillTriangle(x, y + s, x - s * 0.28, y, x + s * 0.28, y);
    }

    var CHISPAS = [[-14, -10, 0xff6b6b], [10, -16, 0xffd43b], [20, 2, 0x4dabf7], [-22, 6, 0x69db7c], [2, 4, 0xcc5de8], [-4, -24, 0xff8787], [26, -12, 0xffd43b]];

    /** Helado entero. H = { bolas:[colores], sirope:color|null, chispas:bool, cereza:bool, tibio:bool, frio:0..1 }. */
    function helado(g, H) {
        var n = H.bolas.length, ty = -34 - Math.max(0, n - 1) * 38;
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 72, 92, 12);
        cono(g);
        H.bolas.forEach(function (col, i) { bola(g, 0, -34 - i * 38, col); });
        if (n && H.sirope) {
            g.fillStyle(H.sirope, 0.96); g.fillEllipse(0, ty - 16, 54, 22);
            [[-20, 0, 24], [-4, 4, 34], [14, 0, 20], [24, 6, 28]].forEach(function (d) { g.fillRoundedRect(d[0] - 4, ty - 14 + d[1], 8, d[2], 4); g.fillCircle(d[0], ty - 14 + d[1] + d[2], 5); });
        }
        if (n && H.chispas) CHISPAS.forEach(function (p) { g.fillStyle(p[2], 1); g.fillRoundedRect(p[0] - 4, ty + p[1] - 2, 8, 3.5, 2); });
        if (n && H.cereza) {
            g.lineStyle(3, 0x2b8a3e, 1); g.lineBetween(0, ty - 32, 12, ty - 52);
            g.fillStyle(0xc2255c, 1); g.fillCircle(0, ty - 22, 12); g.fillStyle(0xffffff, 0.6); g.fillCircle(-4, ty - 26, 3);
        }
        if (n && H.tibio) {
            g.fillStyle(sombra(H.bolas[0], 0), 1);
            g.fillEllipse(-28, -22, 9, 24); g.fillCircle(-28, -8, 5); g.fillEllipse(26, -26, 8, 20); g.fillCircle(26, -14, 4.5);
            g.fillStyle(sombra(H.bolas[0], 0), 0.8); g.fillEllipse(0, 68, 70, 10);
        }
        if (n && H.frio > 0) {
            var f = H.frio;
            g.lineStyle(3.5, 0xffffff, 0.3 + 0.55 * f);
            H.bolas.forEach(function (col, i) { g.strokeCircle(0, -34 - i * 38, 31); });
            g.fillStyle(0xdff3ff, 0.05 + 0.1 * f); H.bolas.forEach(function (col, i) { g.fillCircle(0, -34 - i * 38, 30); });
            estrellitaFria(g, -22, ty - 6, 9, f); estrellitaFria(g, 20, ty + 10, 7, f); estrellitaFria(g, -4, ty - 28, 6, f * 0.9);
            if (n > 1) estrellitaFria(g, 24, -34 - 38 * Math.min(n - 1, 1), 8, f);
        }
    }

    function tina(g, col) {
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 44, 100, 14);
        g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-44, -8, 88, 50, 12);
        g.fillStyle(col, 1); g.fillRoundedRect(-44, 8, 88, 22, 6);
        g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(-36, 12, 30, 5, 2);
        g.fillStyle(0xe9ecef, 1); g.fillEllipse(0, -8, 92, 26);
        g.fillStyle(sombra(col, -0.1), 1); g.fillEllipse(0, -10, 80, 20);
        g.fillStyle(col, 1); g.fillCircle(-16, -16, 17); g.fillCircle(8, -20, 20); g.fillCircle(24, -12, 14);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-4, -28, 14, 7);
    }

    function copo(g, s) {
        s = s || 1; g.lineStyle(5 * s, 0xffffff, 1);
        for (var k = 0; k < 3; k++) {
            var a = k * Math.PI / 3, dx = Math.cos(a) * 30 * s, dy = Math.sin(a) * 30 * s;
            g.lineBetween(-dx, -dy, dx, dy);
            [0.55].forEach(function (t) { var px = dx * t, py = dy * t, nx = -Math.sin(a) * 9 * s, ny = Math.cos(a) * 9 * s; g.lineBetween(px - nx, py - ny, px + nx, py + ny); g.lineBetween(-px - nx, -py - ny, -px + nx, -py + ny); });
        }
        g.fillStyle(0xbfe6ff, 1); g.fillCircle(0, 0, 7 * s);
    }

    function hielo(g) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 34, 70, 10);
        g.fillStyle(0xbfe6ff, 0.95); g.fillRoundedRect(-30, -30, 60, 60, 12);
        g.fillStyle(0xeaf7ff, 0.9); g.fillRoundedRect(-24, -24, 30, 22, 8);
        g.lineStyle(3, 0xffffff, 0.9); g.strokeRoundedRect(-30, -30, 60, 60, 12);
        g.fillStyle(0xffffff, 0.8); g.fillTriangle(10, 6, 24, 6, 24, 20);
    }

    function sirope(g, col) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 50, 60, 10);
        g.fillStyle(col, 1); g.fillRoundedRect(-22, -22, 44, 68, 12);
        g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(-16, -12, 8, 40, 4);
        g.fillStyle(0xf1f3f5, 1); g.fillRoundedRect(-14, -40, 28, 22, 6); g.fillStyle(col, 1); g.fillTriangle(-6, -40, 6, -40, 0, -54);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-14, 6, 28, 22, 4);
    }

    function frascoChispas(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 50, 60, 10);
        g.fillStyle(0xe3f3ff, 0.9); g.fillRoundedRect(-24, -26, 48, 72, 12);
        CHISPAS.forEach(function (p, i) { g.fillStyle(p[2], 1); g.fillRoundedRect(-16 + (i % 3) * 12, -6 + Math.floor(i / 3) * 14, 8, 3.5, 2); g.fillRoundedRect(-18 + (i % 2) * 20, 24 - (i % 3) * 3, 8, 3.5, 2); });
        g.fillStyle(0xf783ac, 1); g.fillRoundedRect(-28, -42, 56, 18, 7);
    }

    function cerezaPieza(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 24, 40, 8);
        g.lineStyle(4, 0x2b8a3e, 1); g.lineBetween(0, -8, 12, -34);
        g.fillStyle(0xc2255c, 1); g.fillCircle(0, 6, 16); g.fillStyle(0xffffff, 0.6); g.fillCircle(-5, 0, 4);
    }

    function cuchara(g) {
        g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-5, -4, 10, 78, 5);
        g.fillStyle(0xced4da, 1); g.fillEllipse(0, -18, 40, 50);
        g.fillStyle(0xf1f3f5, 1); g.fillEllipse(-3, -22, 22, 32);
    }

    function manivela(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0xe03131, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0xffa8a8, 1); g.fillCircle(-4, -60, 5);
    }

    function congelador(g, pal) {
        g.fillStyle(0x000000, 0.18); g.fillEllipse(0, 118, 190, 20);
        g.fillStyle(pal.cong, 1); g.fillRoundedRect(-80, -100, 160, 218, 22);
        g.fillStyle(pal.congClaro, 1); g.fillRoundedRect(-80, -100, 160, 34, 22); g.fillRect(-80, -82, 160, 16);
        g.fillStyle(0xffffff, 0.22); g.fillRoundedRect(-72, -94, 144, 7, 4);
        g.fillStyle(0xeaf7ff, 1); g.fillRoundedRect(-62, -50, 124, 148, 14);
        g.fillStyle(0x1b3b5a, 1); g.fillRoundedRect(-54, -42, 108, 132, 10);
        g.fillStyle(0xcfeeff, 1); g.fillTriangle(-4, -66, 4, -66, 0, -78);
        g.fillStyle(0xffffff, 1); g.fillCircle(-40, -84, 7); g.fillCircle(-22, -84, 7);
    }

    /** Puerta del congelador: blanca con asa; `ab` 0..1 la abre (se encoge hacia un lado). */
    function puertaCong(g, ab, brillo) {
        g.clear();
        var ancho = 108 * (1 - ab * 0.85);
        if (ab > 0.05) { g.fillStyle(0xcfeeff, 0.35 + 0.4 * brillo); g.fillRoundedRect(-54, -42, 108, 132, 10); }
        g.fillStyle(0xf1f9ff, 1); g.fillRoundedRect(-54, -42, ancho, 132, 10);
        g.lineStyle(4, 0x9ccbf5, 1); g.strokeRoundedRect(-54, -42, ancho, 132, 10);
        g.fillStyle(0x9ccbf5, 1); g.fillRoundedRect(-54 + ancho - 16, 0, 8, 46, 4);
        if (ab < 0.4) { g.fillStyle(0xcfeeff, 1); estrellitaFria(g, -24, -14, 10, 0.9); estrellitaFria(g, 8, 36, 8, 0.8); }
    }

    function noComestible(g, tipo) {
        if (tipo === 'lija') {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 30, 80, 10);
            g.fillStyle(0xc9a26b, 1); g.fillRoundedRect(-36, -26, 72, 52, 6);
            g.fillStyle(0xa67c45, 1); for (var i = 0; i < 18; i++) g.fillCircle(-28 + (i % 6) * 11, -16 + Math.floor(i / 6) * 16, 2);
            g.fillStyle(0xe8d3ad, 1); g.fillRect(-36, 14, 72, 8);
        } else if (tipo === 'tambor') {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 34, 80, 10);
            g.fillStyle(0xe03131, 1); g.fillRoundedRect(-34, -14, 68, 46, 8);
            g.fillStyle(0xffe3e3, 1); g.fillEllipse(0, -14, 68, 22);
            g.lineStyle(2.5, 0xffffff, 0.9); g.lineBetween(-24, -8, -10, 30); g.lineBetween(-10, -8, 4, 30); g.lineBetween(4, -8, 18, 30); g.lineBetween(18, -8, 30, 24);
            g.fillStyle(0xc98a4a, 1); g.fillRoundedRect(-40, -44, 5, 36, 2); g.fillRoundedRect(36, -44, 5, 36, 2);
        } else {
            g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 32, 80, 10);
            g.fillStyle(0x1c7ed6, 1); g.fillRoundedRect(-30, -30, 60, 62, 5);
            g.fillStyle(0xf8f9fa, 1); g.fillRect(-26, -26, 52, 54);
            g.fillStyle(0xffd43b, 1); g.fillRect(-26, -26, 8, 54);
            g.lineStyle(2.5, 0x868e96, 1); [-14, -2, 10, 22].forEach(function (y) { g.lineBetween(-12, y, 22, y); });
        }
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

    function lampara(g) {
        g.lineStyle(3, 0x5b4636, 1); g.lineBetween(0, 0, 0, 40);
        g.fillStyle(0xffffff, 1); g.fillTriangle(-30, 78, 30, 78, 0, 36);
        g.fillStyle(0xfff3b0, 1); g.fillEllipse(0, 80, 40, 14);
    }

    global.PedniaHeladeriaArte = {
        PALETAS: PALETAS, SABORES: SABORES, ANIMALES: ANIMALES, NO_COMESTIBLES: NO_COMESTIBLES, SIROPES: SIROPES,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza, sombra: sombra,
        cono: cono, bola: bola, helado: helado, tina: tina, copo: copo, hielo: hielo, sirope: sirope, frascoChispas: frascoChispas,
        cerezaPieza: cerezaPieza, cuchara: cuchara, manivela: manivela, congelador: congelador, puertaCong: puertaCong,
        noComestible: noComestible, animal: animal, lampara: lampara
    };
})(typeof window !== 'undefined' ? window : this);
