/**
 * PedniaFabricaArte — dibujos de «La fábrica polar de helados» (El alimento congelado, 5-6 años).
 * Todo es Canvas 2D / Phaser Graphics (sin archivos). Cada pieza se dibuja centrada en (0,0) y mide ≈100 unidades.
 */
(function (global) {
    'use strict';

    var PALETAS = [
        { id: 'azul', pared: ['#e6f6ff', '#bfe3fb'], suelo: ['#cfe8f7', '#a9d2ea'], mezcla: 0xffb3c7, claro: 0xffe3ea },
        { id: 'menta', pared: ['#e5fbf3', '#bdeedb'], suelo: ['#d2f0e6', '#a9dcc9'], mezcla: 0xd0bfff, claro: 0xeee8ff },
        { id: 'rosa', pared: ['#fff0f5', '#ffd3e3'], suelo: ['#f6dfe9', '#e8c0d3'], mezcla: 0xffd8a8, claro: 0xfff0dc }
    ];
    var CARTAS = ['helado', 'lija', 'tambor', 'libro', 'hielo'];
    var FRUTAS = ['fresa', 'platano', 'mango', 'mora'];

    function geometria(w, h) { var u = h / 768; return { w: w, h: h, u: u, escenaY: h * 0.74, suelo: h * 0.92 }; }

    function lerp(c1, c2, t) {
        var r = Math.round(((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t), g = Math.round(((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t), b = Math.round((c1 & 255) * (1 - t) + (c2 & 255) * t);
        return (r << 16) | (g << 8) | b;
    }

    function copo(c, x, y, r, col) {
        c.strokeStyle = col; c.lineWidth = Math.max(1.5, r * 0.12); c.lineCap = 'round';
        for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.stroke(); }
    }

    function fondo(scene, w, h, v) {
        var clave = 'pn_fabrica_fondo_' + v.pal.id + '_' + w + 'x' + h;
        if (scene.textures.exists(clave)) return clave;
        var t = scene.textures.createCanvas(clave, w, h), c = t.getContext(), G = geometria(w, h), u = G.u, pal = v.pal;
        var g = c.createLinearGradient(0, 0, 0, G.escenaY); g.addColorStop(0, pal.pared[0]); g.addColorStop(1, pal.pared[1]);
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        // Copos de papel pintado.
        for (var yy = 60 * u; yy < G.escenaY; yy += 110 * u) for (var xx = ((yy / (110 * u)) % 2) * 55 * u + 40 * u; xx < w; xx += 110 * u) copo(c, xx, yy, 9 * u, 'rgba(255,255,255,0.55)');
        // Ventanas con montañas nevadas.
        [[0.04, 0.26], [0.74, 0.26]].forEach(function (e) {
            var x0 = w * e[0], y0 = h * e[1], aw = w * 0.22, ah = h * 0.26;
            c.fillStyle = '#8fb4cc'; c.fillRect(x0 - 8 * u, y0 - 8 * u, aw + 16 * u, ah + 16 * u);
            var cl = c.createLinearGradient(0, y0, 0, y0 + ah); cl.addColorStop(0, '#bfe8ff'); cl.addColorStop(1, '#eaf8ff');
            c.fillStyle = cl; c.fillRect(x0, y0, aw, ah);
            c.fillStyle = '#9ec3da'; c.beginPath(); c.moveTo(x0, y0 + ah); c.lineTo(x0 + aw * 0.3, y0 + ah * 0.35); c.lineTo(x0 + aw * 0.55, y0 + ah); c.fill();
            c.beginPath(); c.moveTo(x0 + aw * 0.4, y0 + ah); c.lineTo(x0 + aw * 0.72, y0 + ah * 0.25); c.lineTo(x0 + aw, y0 + ah); c.fill();
            c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x0 + aw * 0.22, y0 + ah * 0.5); c.lineTo(x0 + aw * 0.3, y0 + ah * 0.35); c.lineTo(x0 + aw * 0.38, y0 + ah * 0.5); c.fill();
            c.beginPath(); c.moveTo(x0 + aw * 0.64, y0 + ah * 0.4); c.lineTo(x0 + aw * 0.72, y0 + ah * 0.25); c.lineTo(x0 + aw * 0.8, y0 + ah * 0.4); c.fill();
            c.strokeStyle = '#8fb4cc'; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(x0 + aw / 2, y0); c.lineTo(x0 + aw / 2, y0 + ah); c.moveTo(x0, y0 + ah / 2); c.lineTo(x0 + aw, y0 + ah / 2); c.stroke();
        });
        // Tuberías y carámbanos arriba.
        c.fillStyle = '#9aa7b4'; c.fillRect(0, 12 * u, w, 14 * u); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(0, 14 * u, w, 4 * u);
        [0.1, 0.35, 0.65, 0.9].forEach(function (f) { c.fillStyle = '#7d8a97'; c.fillRect(w * f - 8 * u, 8 * u, 16 * u, 22 * u); });
        c.fillStyle = 'rgba(255,255,255,0.9)';
        for (var x = 8 * u; x < w; x += 46 * u) { var L = (18 + ((x / u * 7) % 26)) * u; c.beginPath(); c.moveTo(x - 8 * u, 26 * u); c.lineTo(x + 8 * u, 26 * u); c.lineTo(x, 26 * u + L); c.fill(); }
        // Suelo de baldosas de acero.
        var m = c.createLinearGradient(0, G.escenaY, 0, G.suelo); m.addColorStop(0, pal.suelo[0]); m.addColorStop(1, pal.suelo[1]);
        c.fillStyle = m; c.fillRect(0, G.escenaY, w, G.suelo - G.escenaY);
        c.strokeStyle = 'rgba(80,120,150,0.25)'; c.lineWidth = 3 * u;
        for (var p = 0; p < w; p += 120 * u) { c.beginPath(); c.moveTo(p, G.escenaY); c.lineTo(p - 26 * u, G.suelo); c.stroke(); }
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, G.escenaY, w, 8 * u);
        c.fillStyle = '#6b8aa3'; c.fillRect(0, G.suelo, w, h - G.suelo);
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, G.suelo, w, 8 * u);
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

    /* ── Ingredientes ─────────────────────────────────────────── */

    function ingrediente(g, id) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 36, 56, 10);
        if (id === 'leche') {
            g.fillStyle(0xffffff, 1); g.fillRoundedRect(-24, -20, 48, 56, 6); g.fillStyle(0x74c0fc, 1); g.fillRect(-24, -2, 48, 22);
            g.fillStyle(0xffffff, 1); g.fillTriangle(-24, -20, 24, -20, 0, -38); g.fillStyle(0xe9ecef, 1); g.fillTriangle(-24, -20, 0, -20, 0, -38);
            g.fillStyle(0xffffff, 1); g.fillCircle(0, 9, 8); g.fillStyle(0x74c0fc, 1); g.fillCircle(0, 9, 4);
        } else if (id === 'fresa') {
            g.fillStyle(0xe03131, 1); g.fillTriangle(-26, -14, 26, -14, 0, 38); g.fillCircle(-14, -8, 14); g.fillCircle(14, -8, 14); g.fillCircle(0, 0, 18);
            g.fillStyle(0xffe066, 1); [[-10, 0], [8, -4], [0, 14], [12, 10], [-12, 12]].forEach(function (p) { g.fillEllipse(p[0], p[1], 3, 5); });
            g.fillStyle(0x2f9e44, 1); g.fillTriangle(-20, -18, 20, -18, 0, -4); g.fillRoundedRect(-3, -30, 6, 14, 3);
        } else if (id === 'platano') {
            g.lineStyle(20, 0xffd43b, 1); g.beginPath(); g.arc(0, -4, 30, 0.3, Math.PI - 0.1, false); g.strokePath();
            g.lineStyle(6, 0xf59f00, 0.5); g.beginPath(); g.arc(0, 4, 30, 0.4, Math.PI - 0.2, false); g.strokePath();
            g.fillStyle(0x7c5a2b, 1); g.fillRoundedRect(26, -2, 10, 10, 3);
        } else if (id === 'mango') {
            g.fillStyle(0xffa94d, 1); g.fillEllipse(0, 6, 56, 46); g.fillStyle(0xff8787, 0.5); g.fillEllipse(10, 12, 30, 28);
            g.fillStyle(0x2f9e44, 1); g.fillEllipse(-4, -20, 22, 10); g.fillStyle(0xffffff, 0.35); g.fillEllipse(-14, 0, 10, 20);
        } else {   // mora
            g.fillStyle(0x5f3dc4, 1); [[-10, 6], [10, 6], [0, -8], [-14, 22], [14, 22], [0, 20]].forEach(function (p) { g.fillCircle(p[0], p[1], 12); });
            g.fillStyle(0xffffff, 0.35); [[-13, 3], [7, 3], [-3, -11]].forEach(function (p) { g.fillCircle(p[0], p[1], 3); });
            g.fillStyle(0x2f9e44, 1); g.fillTriangle(-12, -16, 12, -16, 0, -6);
        }
    }

    /* ── Cuba y cámara ────────────────────────────────────────── */

    /** o = { color, nivel 0..1, k escarcha 0..1, giro } */
    function cuba(g, o) {
        o = o || {}; var n = o.nivel || 0, k = o.k || 0, col = lerp(o.color || 0xffb3c7, 0xffffff, k * 0.55);
        g.fillStyle(0x000000, 0.16); g.fillEllipse(0, 112, 240, 16);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(-84, 90, 16, 22, 4); g.fillRoundedRect(68, 90, 16, 22, 4);
        g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-100, 0, 200, 100, { tl: 8, tr: 8, bl: 70, br: 70 });
        g.fillStyle(0xffffff, 0.3); g.fillRoundedRect(-84, 14, 22, 62, 11);
        g.fillStyle(0xdee2e6, 1); g.fillRect(-100, 34, 200, 6);
        g.fillStyle(0x868e96, 1); g.fillEllipse(0, 2, 200, 46);
        g.fillStyle(0x495057, 1); g.fillEllipse(0, 4, 176, 34);
        if (n > 0.01) {
            g.fillStyle(col, 1); g.fillEllipse(0, 6 - 4 * n, 176 * (0.35 + 0.65 * n), 34 * (0.35 + 0.65 * n));
            var sw = o.giro || 0;
            g.lineStyle(3, 0xffffff, 0.55); g.beginPath(); g.arc(0, 5 - 4 * n, 40 * n + 6, sw, sw + 2.2, false); g.strokePath();
            g.beginPath(); g.arc(0, 5 - 4 * n, 22 * n + 4, sw + 3, sw + 5, false); g.strokePath();
        }
        if (k > 0.02) {
            g.fillStyle(0xffffff, 0.85 * k);
            [[-84, 0], [-50, -12], [-10, -16], [34, -14], [70, -4], [88, 6], [-72, 12], [60, 14]].forEach(function (p, i) { g.fillCircle(p[0], p[1] + 2, (3 + (i % 3) * 2) * k + 1); });
            g.lineStyle(2, 0xdff3ff, 0.9 * k); g.strokeEllipse(0, 2, 200, 46);
        }
    }

    function camara(g, k) {
        k = k || 0;
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 150, 360, 22);
        g.fillStyle(0xdff3ff, 1); g.fillRoundedRect(-170, -100, 340, 250, 24);
        g.lineStyle(6, 0x8fb4cc, 1); g.strokeRoundedRect(-170, -100, 340, 250, 24);
        g.fillStyle(0x2b4a73, 1); g.fillRoundedRect(-148, -78, 296, 206, 14);
        g.fillStyle(0x3d6aa3, 0.6); g.fillRoundedRect(-148, -78, 296, 70, 14);
        g.fillStyle(0xffffff, 0.8 * k);
        [[-140, -70], [-120, -62], [140, -70], [120, -62], [-140, 120], [140, 120], [-100, -72], [100, -72]].forEach(function (p, i) { g.fillCircle(p[0], p[1], 5 + (i % 3) * 3); });
        g.lineStyle(4, 0xffffff, 0.35); g.lineBetween(-148, -8, 148, -8);
        g.fillStyle(0x8fb4cc, 1); g.fillRoundedRect(-170, -30, 12, 60, 4);
    }

    function termometro(g, t) {
        t = Math.max(0, Math.min(1, t == null ? 1 : t));
        g.fillStyle(0x000000, 0.14); g.fillEllipse(2, 82, 56, 10);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-13, -84, 26, 146, 13); g.fillCircle(0, 64, 24);
        g.lineStyle(4, 0x8fb4cc, 1); g.strokeRoundedRect(-13, -84, 26, 146, 13); g.strokeCircle(0, 64, 24);
        var col = lerp(0x4dabf7, 0xff6b6b, t), h = 6 + 128 * t;
        g.fillStyle(col, 1); g.fillCircle(0, 64, 17); g.fillRoundedRect(-6, 56 - h, 12, h + 10, 6);
        g.lineStyle(3, 0x8fb4cc, 1); [-60, -36, -12, 12, 36].forEach(function (y, i) { g.lineBetween(14, y, i % 2 ? 22 : 28, y); });
        g.fillStyle(0xffffff, 0.5); g.fillEllipse(-4, 4, 4, 80);
    }

    function boton(g, on) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 44, 100, 14);
        g.fillStyle(0x1864ab, 1); g.fillCircle(0, 0, 46); g.fillStyle(on ? 0x91c9fb : 0x4dabf7, 1); g.fillCircle(0, on ? 3 : -2, 36);
        g.lineStyle(5, 0xffffff, 1);
        for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; g.lineBetween(Math.cos(a) * 22, Math.sin(a) * 22 + (on ? 3 : -2), -Math.cos(a) * 22, -Math.sin(a) * 22 + (on ? 3 : -2)); }
    }

    function rueda(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 50, 100, 12);
        g.lineStyle(10, 0x1971c2, 1); g.strokeCircle(0, 0, 38);
        g.lineStyle(7, 0x4dabf7, 1); for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.4; g.lineBetween(0, 0, Math.cos(a) * 38, Math.sin(a) * 38); }
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 12); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 7);
        g.fillStyle(0xe03131, 1); g.fillCircle(0, -38, 11); g.fillStyle(0xffa8a8, 1); g.fillCircle(-3, -41, 4);
    }

    function ventilador(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 58, 110, 12);
        g.fillStyle(0xdff3ff, 1); g.fillCircle(0, 0, 50); g.lineStyle(6, 0x8fb4cc, 1); g.strokeCircle(0, 0, 50);
        g.fillStyle(0x74c0fc, 1); for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2; g.fillEllipse(Math.cos(a) * 24, Math.sin(a) * 24, 36, 18); }
        g.fillStyle(0x1971c2, 1); g.fillCircle(0, 0, 10);
    }

    function lampara(g, on) {
        g.lineStyle(4, 0x6b7785, 1); g.lineBetween(0, -400, 0, -34);
        g.fillStyle(0x868e96, 1); g.fillEllipse(0, -16, 124, 64); g.fillRoundedRect(-62, -16, 124, 18, 4);
        g.fillStyle(0xadb5bd, 1); g.fillEllipse(0, -20, 100, 44);
        g.fillStyle(on ? 0xfff3bf : 0xe9ecef, 1); g.fillCircle(0, 8, 24); g.fillStyle(on ? 0xffd43b : 0xced4da, 1); g.fillCircle(0, 8, 14);
    }

    /** o = { d derretido 0..1, color, f escarcha 0..1 } */
    function helado(g, o) {
        o = o || {}; var d = Math.max(0, Math.min(1, o.d || 0)), col = o.color || 0xffb3c7, claro = lerp(col, 0xffffff, 0.55), f = o.f || 0;
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 96 + d * 2, 70 + d * 100, 12 + d * 8);
        if (d > 0.15) { g.fillStyle(col, 0.85); g.fillEllipse(0, 94, 30 + d * 150, 10 + d * 10); }
        g.fillStyle(0xe0a15a, 1); g.fillTriangle(-28, 0, 28, 0, 0, 92);
        g.lineStyle(2, 0xb97a2e, 0.7); g.lineBetween(-18, 0, 6, 70); g.lineBetween(18, 0, -6, 70); g.lineBetween(-26, 18, 26, 18); g.lineBetween(-18, 40, 18, 40);
        // bolas
        var ach = 1 - 0.4 * d, desl = d * 14;
        g.fillStyle(col, 1); g.fillEllipse(0, -4 + d * 8, 68, 56 * ach); g.fillEllipse(-26, 4, 22, 20); g.fillEllipse(26, 4, 22, 20);
        g.fillStyle(claro, 1); g.fillEllipse(desl, -40 + d * 22, 54, 46 * ach); g.fillStyle(0xffffff, 0.45); g.fillEllipse(desl - 12, -48 + d * 22, 14, 10);
        if (d < 0.7) { g.fillStyle(0xc2255c, 1); g.fillCircle(desl, -66 + d * 30, 8); g.lineStyle(2, 0x2f9e44, 1); g.lineBetween(desl, -72 + d * 30, desl + 6, -82 + d * 30); }
        if (d > 0.1) { g.fillStyle(col, 1); [[-30, 12, 24], [22, 14, 34], [-8, 22, 18]].forEach(function (p) { g.fillRoundedRect(p[0] - 4, p[1], 8, p[2] * d * 2, 4); g.fillCircle(p[0], p[1] + p[2] * d * 2, 5); }); }
        if (f > 0.02) { g.fillStyle(0xffffff, 0.9 * f); [[-34, -20], [30, -36], [38, 0], [-8, -62], [-38, 6]].forEach(function (p, i) { g.fillCircle(p[0], p[1], 3 + (i % 2) * 2); }); }
    }

    function manivela(g) {
        g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, 18); g.fillStyle(0xced4da, 1); g.fillCircle(0, 0, 11);
        g.fillStyle(0x1971c2, 1); g.fillRoundedRect(-6, -52, 12, 52, 5); g.fillCircle(0, -56, 15); g.fillStyle(0x91c9fb, 1); g.fillCircle(-4, -60, 5);
    }

    function escaner(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 6, 220, 36);
        g.fillStyle(0x5d7a96, 1); g.fillEllipse(0, 0, 210, 46);
        g.fillStyle(0xdff3ff, 0.95); g.fillEllipse(0, -3, 182, 34);
        g.lineStyle(3, 0xffffff, 0.8); g.strokeEllipse(0, -3, 182, 34); g.strokeEllipse(0, -3, 120, 22);
    }

    /* ── Tarjetas y pistas ────────────────────────────────────── */

    function icono(g, id) {
        if (id === 'helado') { g.fillStyle(0xe0a15a, 1); g.fillTriangle(-20, -2, 20, -2, 0, 40); g.fillStyle(0xff7aa2, 1); g.fillCircle(0, -14, 22); g.fillStyle(0xfff0b8, 1); g.fillCircle(0, -32, 16); g.fillStyle(0xc2255c, 1); g.fillCircle(0, -46, 6); }
        else if (id === 'lija') { g.fillStyle(0xc9a56b, 1); g.fillRoundedRect(-34, -22, 68, 46, 6); g.fillStyle(0x7a5a2b, 0.8); for (var i = 0; i < 18; i++) g.fillCircle(-28 + (i % 6) * 11, -16 + Math.floor(i / 6) * 14, 1.8); g.fillStyle(0xe0c28a, 1); g.fillRect(-34, -22, 68, 6); }
        else if (id === 'tambor') { g.fillStyle(0xc4572b, 1); g.fillRoundedRect(-30, -8, 60, 38, 8); g.fillStyle(0xffd43b, 1); g.fillRect(-30, 8, 60, 6); g.fillStyle(0x3a2412, 1); g.fillEllipse(0, -8, 60, 20); g.fillStyle(0xf6e8c4, 1); g.fillEllipse(0, -9, 54, 16); g.lineStyle(3, 0xadb5bd, 1); g.strokeEllipse(0, -8, 60, 20); }
        else if (id === 'libro') { g.fillStyle(0x1971c2, 1); g.fillRoundedRect(-30, -30, 60, 60, 5); g.fillStyle(0xfff3bf, 1); g.fillRoundedRect(-26, -26, 52, 52, 3); g.fillStyle(0x1971c2, 1); g.fillRect(-26, -26, 8, 52); g.lineStyle(2, 0x74c0fc, 1); [-12, 0, 12].forEach(function (y) { g.lineBetween(-12, y, 20, y); }); }
        else if (id === 'hielo') { g.fillStyle(0xbfe6ff, 0.85); g.fillRoundedRect(-26, -26, 52, 52, 8); g.lineStyle(3, 0xffffff, 0.95); g.strokeRoundedRect(-26, -26, 52, 52, 8); g.fillStyle(0xffffff, 0.6); g.fillRoundedRect(-18, -18, 12, 28, 5); g.fillStyle(0x91c9fb, 0.7); g.fillRoundedRect(6, 8, 14, 10, 4); }
        else { ingrediente(g, id); }
    }

    function tarjeta(g, id) {
        g.fillStyle(0x000000, 0.16); g.fillRoundedRect(-52, -44, 108, 108, 18);
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-54, -54, 108, 108, 18);
        g.lineStyle(4, 0x74c0fc, 1); g.strokeRoundedRect(-54, -54, 108, 108, 18);
        icono(g, id);
    }

    function pistaFrio(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0x74c0fc, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        g.fillStyle(0xe9f5ff, 1); g.fillRoundedRect(-8, -32, 16, 52, 8); g.fillCircle(0, 26, 13); g.fillStyle(0x4dabf7, 1); g.fillCircle(0, 26, 9); g.fillRoundedRect(-3, 6, 6, 22, 3);
        g.lineStyle(4, 0x74c0fc, 1); for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; g.lineBetween(36 + Math.cos(a) * 16, -6 + Math.sin(a) * 16, 36 - Math.cos(a) * 16, -6 - Math.sin(a) * 16); g.lineBetween(-36 + Math.cos(a) * 14, -6 + Math.sin(a) * 14, -36 - Math.cos(a) * 14, -6 - Math.sin(a) * 14); }
    }

    function pistaGusto(g) {
        g.fillStyle(0xffffff, 1); g.fillRoundedRect(-60, -45, 120, 90, 14); g.lineStyle(4, 0xf06595, 1); g.strokeRoundedRect(-60, -45, 120, 90, 14);
        // Boca abierta con la lengua afuera.
        g.fillStyle(0xe03131, 1); g.fillEllipse(-24, -8, 54, 30);
        g.fillStyle(0x6d1a2a, 1); g.fillEllipse(-24, -8, 40, 18);
        g.fillStyle(0xff8fab, 1); g.fillRoundedRect(-34, -8, 20, 32, { tl: 2, tr: 2, bl: 10, br: 10 });
        g.lineStyle(2, 0xc2255c, 0.8); g.lineBetween(-24, -2, -24, 16);
        // Helado de cucurucho.
        g.fillStyle(0xe0a15a, 1); g.fillTriangle(24, 8, 44, 8, 34, 36);
        g.fillStyle(0xffb3c7, 1); g.fillCircle(34, -4, 14); g.fillStyle(0xfff0b8, 1); g.fillCircle(34, -16, 9);
    }

    function medalla(g, clave) {
        if (clave === 'mezcla') { g.fillStyle(0xadb5bd, 1); g.fillRoundedRect(-34, -8, 68, 38, { tl: 4, tr: 4, bl: 22, br: 22 }); g.fillStyle(0xffb3c7, 1); g.fillEllipse(0, -8, 68, 20); g.lineStyle(3, 0xffffff, 0.8); g.beginPath(); g.arc(0, -8, 12, 0, 4, false); g.strokePath(); }
        else if (clave === 'frio') { g.lineStyle(7, 0x4dabf7, 1); for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; g.lineBetween(Math.cos(a) * 34, Math.sin(a) * 34, -Math.cos(a) * 34, -Math.sin(a) * 34); } g.fillStyle(0xffffff, 1); g.fillCircle(0, 0, 8); }
        else if (clave === 'calor') { g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, 20); g.lineStyle(6, 0xffa94d, 1); for (var j = 0; j < 8; j++) { var b = j * Math.PI / 4; g.lineBetween(Math.cos(b) * 28, Math.sin(b) * 28, Math.cos(b) * 38, Math.sin(b) * 38); } }
        else { icono(g, 'helado'); }
    }

    global.PedniaFabricaArte = {
        PALETAS: PALETAS, CARTAS: CARTAS, FRUTAS: FRUTAS,
        geometria: geometria, fondo: fondo, glow: glow, pieza: pieza, lerp: lerp,
        ingrediente: ingrediente, cuba: cuba, camara: camara, termometro: termometro, boton: boton, rueda: rueda, ventilador: ventilador, lampara: lampara,
        helado: helado, manivela: manivela, escaner: escaner, icono: icono, tarjeta: tarjeta, pistaFrio: pistaFrio, pistaGusto: pistaGusto, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
