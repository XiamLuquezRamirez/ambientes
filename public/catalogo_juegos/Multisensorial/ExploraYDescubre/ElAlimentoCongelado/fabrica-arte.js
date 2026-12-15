/**
 * PedniaFabricaArte — dibujos de «La fábrica polar de helados» (El alimento congelado, 5-6 años).
 * Arte del diseñador (img/diseno: fondo, tazón, leche, heladera, rueda, abanico, bombillo y termómetros) más piezas
 * en Phaser Graphics (frutas, helado, botón, tarjetas). Cada pieza se dibuja centrada en (0,0) y mide ≈100 unidades.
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
    var DIR = 'img/diseno/', VER = '?v=20261216b';
    /* Recursos del diseñador: [clave, archivo, ancho y alto de rasterizado]. */
    var ARTE = [
        ['df:fondo', 'fondo.svg', 1920, 1080], ['df:tazon', 'tazon.svg', 636, 315], ['df:leche', 'leche.svg', 461, 563],
        ['df:heladera', 'heladera.svg', 528, 612], ['df:rueda', 'rueda.svg', 443, 438], ['df:tallo', 'abanico-tallo.svg', 519, 642],
        ['df:aspas', 'abanico-aspas.svg', 519, 642], ['df:jaula', 'abanico-jaula.svg', 519, 642], ['df:bombillo', 'bombillo.svg', 318, 525],
        ['df:calor', 'term-calor.svg', 237, 660], ['df:frio', 'term-frio.svg', 237, 660]
    ];

    /** Imagen del diseño dentro de la pieza (se crea una sola vez). `atras`: debajo de lo dibujado en `g`. */
    function capa(g, nombre, clave, w, h, x, y, ox, oy, atras) {
        var c = g.cont; if (!c || !g.scene.textures.exists(clave)) return null;
        c.capas = c.capas || {};
        var im = c.capas[nombre];
        if (!im) {
            im = g.scene.add.image(x || 0, y || 0, clave).setOrigin(ox == null ? 0.5 : ox, oy == null ? 0.5 : oy).setDisplaySize(w, h);
            if (atras) c.addAt(im, 0); else c.add(im);
            c.capas[nombre] = im;
        }
        return im;
    }

    function geometria(w, h) { var u = h / 768; return { w: w, h: h, u: u, escenaY: h * 0.74, suelo: h * 0.92 }; }

    function lerp(c1, c2, t) {
        var r = Math.round(((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t), g = Math.round(((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t), b = Math.round((c1 & 255) * (1 - t) + (c2 & 255) * t);
        return (r << 16) | (g << 8) | b;
    }

    function copo(c, x, y, r, col) {
        c.strokeStyle = col; c.lineWidth = Math.max(1.5, r * 0.12); c.lineCap = 'round';
        for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.stroke(); }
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
        g.cont = cont; g.scene = scene;
        cont.add(g); fn(g, cont); cont.g = g;
        return cont;
    }

    /* ── Ingredientes ─────────────────────────────────────────── */

    function ingrediente(g, id) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(0, 36, 56, 10);
        if (id === 'leche') {
            capa(g, 'leche', 'df:leche', 72, 88, 0, -2);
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
        capa(g, 'tazon', 'df:tazon', 250, 124, 0, -12, 0.5, 0.12, true);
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

    /** La heladera del diseño enmarca la cuba (la cuba se ve dentro, sobre el interior oscuro). */
    function camara(g, k) {
        k = k || 0;
        capa(g, 'heladera', 'df:heladera', 344, 399, 0, 74);
        g.fillStyle(0xffffff, 0.8 * k);
        [[-104, -70], [-90, -58], [104, -70], [92, -58], [-104, 150], [104, 150], [-70, -72], [70, -72]].forEach(function (p, i) { g.fillCircle(p[0], p[1], 3 + (i % 3) * 2); });
        if (k > 0.02) { g.lineStyle(3, 0xdff3ff, 0.5 * k); g.strokeRoundedRect(-112, -90, 224, 290, 6); }
    }

    /** Dos termómetros del diseño (frío y calor) que se funden según `t` (0 frío … 1 calor). */
    function termometro(g, t) {
        t = Math.max(0, Math.min(1, t == null ? 1 : t));
        g.clear(); g.fillStyle(0x000000, 0.14); g.fillEllipse(2, 88, 56, 10);
        var f = capa(g, 'frio', 'df:frio', 61, 170, 0, 0), c = capa(g, 'calor', 'df:calor', 61, 170, 0, 0);
        if (f) f.setAlpha(1); if (c) c.setAlpha(t);
    }

    function boton(g, on) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 44, 100, 14);
        g.fillStyle(0x1864ab, 1); g.fillCircle(0, 0, 46); g.fillStyle(on ? 0x91c9fb : 0x4dabf7, 1); g.fillCircle(0, on ? 3 : -2, 36);
        g.lineStyle(5, 0xffffff, 1);
        for (var i = 0; i < 3; i++) { var a = i * Math.PI / 3; g.lineBetween(Math.cos(a) * 22, Math.sin(a) * 22 + (on ? 3 : -2), -Math.cos(a) * 22, -Math.sin(a) * 22 + (on ? 3 : -2)); }
    }

    function rueda(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 56, 100, 12);
        capa(g, 'rueda', 'df:rueda', 104, 103, 0, 0);
    }

    /** Abanico: tallo y jaula quietos; `cont.aspas` gira. */
    function ventilador(g) {
        g.fillStyle(0x000000, 0.14); g.fillEllipse(0, 78, 100, 12);
        var oy = (209.19 - 36) / 428;
        capa(g, 'tallo', 'df:tallo', 100, 124, 0, 0, 0.5, oy);
        var a = capa(g, 'aspas', 'df:aspas', 100, 124, 0, 0, 0.5, oy);
        capa(g, 'jaula', 'df:jaula', 100, 124, 0, 0, 0.5, oy);
        if (a) g.cont.aspas = a;
    }

    function lampara(g, on) {
        g.clear();
        g.lineStyle(4, 0x6b7785, 1); g.lineBetween(0, -400, 0, -34);
        g.fillStyle(0x868e96, 1); g.fillEllipse(0, -16, 124, 64); g.fillRoundedRect(-62, -16, 124, 18, 4);
        g.fillStyle(0xadb5bd, 1); g.fillEllipse(0, -20, 100, 44);
        var b = capa(g, 'bombillo', 'df:bombillo', 64, 106, 0, -6, 0.5, 0);
        if (b) { b.setFlipY(true); if (on) b.clearTint(); else b.setTint(0xcfd3d8); }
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
        PALETAS: PALETAS, CARTAS: CARTAS, FRUTAS: FRUTAS, ARTE: ARTE, DIR: DIR, VER: VER,
        geometria: geometria, glow: glow, pieza: pieza, lerp: lerp,
        ingrediente: ingrediente, cuba: cuba, camara: camara, termometro: termometro, boton: boton, rueda: rueda, ventilador: ventilador, lampara: lampara,
        helado: helado, manivela: manivela, escaner: escaner, icono: icono, tarjeta: tarjeta, pistaFrio: pistaFrio, pistaGusto: pistaGusto, medalla: medalla
    };
})(typeof window !== 'undefined' ? window : this);
