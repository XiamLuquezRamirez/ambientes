/**
 * ArteDibujos — dibujos de «¡Frotado artístico de la naturaleza!» (Phaser Graphics, sin estado).
 *
 *  - DIBUJO[id](g, w, h, t, p): la muestra centrada en (0, 0) dentro de w × h (bandejas, piezas que viajan).
 *    p: { apretar, separar, temblor, reflejo, ondear, luz, astillas, alfa } (las reacciones al tocar).
 *  - LUPA[id](g, r, t): la textura vista de cerca dentro de un círculo de radio r.
 *  - RELIEVE[tipo](x, y): altura 0..1 del relieve en píxeles (lo que el crayón «recoge» al frotar).
 *  - marcas(tipo, x0, y0, w, h, opciones): los trazos de crayón del frotado de una zona, cada uno con su
 *    intensidad y el umbral de revelado (aparecen poco a poco según se frota esa celda).
 *  - huellaHoja(g, x, y, s, ang, intensidad, color): la huella estampada de una hoja con sus nervaduras.
 */
(function (global) {
    "use strict";

    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    /** Generador pseudoaleatorio fijo (las texturas no "bailan" entre cuadros). */
    function prng(semilla) {
        var a = semilla >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** Ruido fijo por celda entera (0..1). */
    function hash(i, j) {
        var h = Math.imul(i * 374761393 + j * 668265263, 1274126177) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0;
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    /** Recorta un polígono contra un rectángulo (reflejos del vidrio, la seda y el plástico). */
    function recortar(puntos, x0, y0, x1, y1) {
        var bordes = [
            function (p) { return p.x >= x0; }, function (p) { return p.x <= x1; },
            function (p) { return p.y >= y0; }, function (p) { return p.y <= y1; }
        ];
        var cortes = [
            function (a, b) { var t = (x0 - a.x) / (b.x - a.x); return { x: x0, y: a.y + (b.y - a.y) * t }; },
            function (a, b) { var t = (x1 - a.x) / (b.x - a.x); return { x: x1, y: a.y + (b.y - a.y) * t }; },
            function (a, b) { var t = (y0 - a.y) / (b.y - a.y); return { x: a.x + (b.x - a.x) * t, y: y0 }; },
            function (a, b) { var t = (y1 - a.y) / (b.y - a.y); return { x: a.x + (b.x - a.x) * t, y: y1 }; }
        ];
        var salida = puntos;
        for (var k = 0; k < 4; k++) {
            var entrada = salida;
            salida = [];
            if (!entrada.length) break;
            for (var i = 0; i < entrada.length; i++) {
                var a = entrada[(i + entrada.length - 1) % entrada.length], b = entrada[i];
                var ad = bordes[k](a), bd = bordes[k](b);
                if (bd) {
                    if (!ad) salida.push(cortes[k](a, b));
                    salida.push(b);
                } else if (ad) salida.push(cortes[k](a, b));
            }
        }
        return salida;
    }

    /** Banda de luz que cruza un rectángulo (reflejo). rf: -2 (fuera) .. 1.6. */
    function bandaLuz(g, rf, x0, y0, sw, sh, ancho, a) {
        var bx = rf * sw * 0.7;
        var banda = recortar([
            { x: bx - 12, y: y0 + sh + 4 }, { x: bx + 10, y: y0 - 4 }, { x: bx + 10 + ancho, y: y0 - 4 }, { x: bx - 12 + ancho, y: y0 + sh + 4 }
        ], x0 + 3, y0 + 3, x0 + sw - 3, y0 + sh - 3);
        if (banda.length > 2) { g.fillStyle(0xffffff, 0.7 * a); g.fillPoints(banda, true); }
    }

    // ------------------------------------------------------------------ formas reutilizables

    /** Contorno de una hoja: punta arriba (y negativa), base abajo. s = largo. */
    function contornoHoja(cx, cy, s, ang, ancho) {
        var pts = [], n = 18, an = ancho || 0.36;
        var co = Math.cos(ang), si = Math.sin(ang);
        var rot = function (x, y) { return { x: cx + x * co - y * si, y: cy + x * si + y * co }; };
        for (var i = 0; i <= n; i++) {
            var t = i / n;
            var y = lerp(s / 2, -s / 2, t);
            var w = Math.sin(t * Math.PI) * s * an * (1 - 0.25 * t) + (i % 3 === 1 ? 1.2 : 0);
            pts.push(rot(w, y));
        }
        for (var k = n - 1; k > 0; k--) {
            var t2 = k / n;
            var y2 = lerp(s / 2, -s / 2, t2);
            var w2 = Math.sin(t2 * Math.PI) * s * an * (1 - 0.25 * t2) + (k % 3 === 2 ? 1.2 : 0);
            pts.push(rot(-w2, y2));
        }
        return { pts: pts, rot: rot };
    }

    /** Nervaduras de una hoja: [ [p0, p1], ... ] (nervio central y laterales). */
    function nervios(s, rot, ancho) {
        var lineas = [[rot(0, s / 2 + s * 0.12), rot(0, -s / 2 + 2)]];
        var an = ancho || 0.36;
        for (var k = 0; k < 5; k++) {
            var y = lerp(s * 0.32, -s * 0.3, k / 4);
            var t = (s / 2 - y) / s;
            var w = Math.sin(t * Math.PI) * s * an * 0.85;
            lineas.push([rot(0, y), rot(w, y - s * 0.12)]);
            lineas.push([rot(0, y), rot(-w, y - s * 0.12)]);
        }
        return lineas;
    }

    // ------------------------------------------------------------------ muestras

    var PUFFS = [
        [-0.30, 0.10, 0.25], [-0.08, -0.06, 0.31], [0.20, 0.04, 0.27], [0.38, 0.17, 0.19], [-0.44, 0.22, 0.17],
        [0.04, 0.20, 0.27], [-0.20, -0.20, 0.21], [0.18, -0.18, 0.21], [-0.30, 0.28, 0.18], [0.28, 0.27, 0.18]
    ];

    var DIBUJO = {
        algodon: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var ap = clamp(p.apretar || 0, 0, 1);
            var sy = 1 - 0.42 * ap, sx = 1 + 0.16 * ap;
            var u = Math.min(w, h * 1.45) * 0.5;
            var baseY = u * 0.62;
            var i, c, x, y, r;
            g.fillStyle(0x9fb7c9, 0.25 * a);
            g.fillEllipse(0, baseY + 2, w * 0.82 * sx, 14);
            for (var capa = 0; capa < 2; capa++) {
                for (i = 0; i < PUFFS.length; i++) {
                    c = PUFFS[i];
                    x = c[0] * u * 2 * sx;
                    y = baseY - (baseY - c[1] * u * 1.7) * sy;
                    r = c[2] * u * (1 + 0.08 * ap) * (1 + 0.03 * Math.sin(t / 700 + i));
                    g.fillStyle(capa ? 0xffffff : 0xcfdbe8, a);
                    g.fillCircle(x + (capa ? 0 : 2), y + (capa ? 0 : 3), r);
                }
            }
            var sep = clamp(p.separar || 0, 0, 1);
            g.lineStyle(1.6, 0xe3eaf2, 0.85 * a);
            for (i = 0; i < 16; i++) {
                var ang = (i / 16) * Math.PI * 2 + Math.sin(t / 900 + i) * 0.08;
                var r0 = u * (0.62 + 0.06 * Math.sin(i * 3.1)) * (1 + sep * 0.25);
                var cx = Math.cos(ang) * r0 * sx, cy = baseY * 0.25 + Math.sin(ang) * r0 * 0.72 * sy;
                var largo = u * (0.16 + 0.1 * sep);
                g.lineBetween(cx, cy, cx + Math.cos(ang + 0.5) * largo, cy + Math.sin(ang + 0.5) * largo * 0.8);
            }
        },

        /** Trozo de tronco: placas marrones en relieve, grietas profundas, vetas y bordes que sobresalen. */
        corteza: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 22);
            var sw = w * 0.86, sh = h * 0.78;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 2;
            var rnd = prng(19);
            var forma = [], i, k;
            for (i = 0; i <= 10; i++) forma.push({ x: x0 + sw * i / 10, y: y0 + (rnd() - 0.5) * 8 });
            for (i = 10; i >= 0; i--) forma.push({ x: x0 + sw * i / 10 + (i % 2 ? 3 : -2), y: y0 + sh + (rnd() - 0.5) * 8 });
            g.fillStyle(0x3d2512, 0.3 * a);
            g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 6 }; }), true);
            g.fillStyle(0x4a2c14, a);
            g.fillPoints(forma, true);
            var nPl = 6, pw = (sw - 10) / nPl;
            for (i = 0; i < nPl; i++) {
                var salto = clamp(p.astillas || 0, 0, 1) * (i % 2 ? 3 : -2) * Math.abs(Math.sin(t / 70 + i));
                var px = x0 + 5 + i * pw;
                // cada placa partida en 2 o 3 trozos (fisuras horizontales)
                var cortes = [0, 0.38 + (i % 3) * 0.12, 1];
                if (i % 2) cortes = [0, 0.3, 0.68, 1];
                for (k = 0; k < cortes.length - 1; k++) {
                    var yy0 = y0 + 4 + (sh - 8) * cortes[k] + 2 + salto, yy1 = y0 + 4 + (sh - 8) * cortes[k + 1] - 2 + salto;
                    var pl = [
                        { x: px + 3 + (k % 2), y: yy0 }, { x: px + pw - 3, y: yy0 + 2 },
                        { x: px + pw - 2 - (k % 2) * 2, y: yy1 }, { x: px + 2, y: yy1 - 1 }
                    ];
                    g.fillStyle(i % 2 ? 0x8a5a2b : 0x7a4a22, a);
                    g.fillPoints(pl, true);
                    g.fillStyle(0xb07a45, 0.75 * a);
                    g.fillRect(px + 5, yy0 + 2, Math.max(2, pw * 0.22), Math.max(2, yy1 - yy0 - 5));
                    g.lineStyle(1.2, 0x5c3a1a, 0.8 * a);
                    g.lineBetween(px + pw * 0.55, yy0 + 3, px + pw * 0.5, yy1 - 3);
                }
            }
            // grietas (y la luz que las recorre al tocar)
            var luz = p.luz == null ? -1 : p.luz;
            for (i = 1; i < nPl; i++) {
                var gx = x0 + 5 + i * pw;
                var pts = [];
                for (k = 0; k <= 6; k++) pts.push({ x: gx + Math.sin(k * 2 + i) * 2.4, y: y0 + 2 + (sh - 4) * k / 6 });
                g.lineStyle(3.2, 0x1e1007, a);
                g.strokePoints(pts, false);
                if (luz > 0 && luz < 1.2) {
                    var hasta = Math.floor(clamp(luz, 0, 1) * 6);
                    g.lineStyle(2, 0xffd43b, 0.9 * a * (1.2 - luz));
                    g.strokePoints(pts.slice(0, hasta + 1), false);
                }
            }
            g.lineStyle(3, 0x2e1a0b, a);
            g.strokePoints(forma, true);
        },

        /** Tabla cepillada: uniforme, bordes rectos, vetas suaves y un reflejo que pasa. */
        maderaLisa: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var sw = w * 0.86, sh = h * 0.56;
            var x0 = -sw / 2, y0 = -sh / 2 + 4;
            g.fillStyle(0x7a4a22, 0.22 * a);
            g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 5);
            g.fillStyle(0xe0a96d, a);
            g.fillRoundedRect(x0, y0, sw, sh, 5);
            g.fillStyle(0xf0c48e, a);
            g.fillRoundedRect(x0 + 3, y0 + 3, sw - 6, sh * 0.3, 4);
            g.lineStyle(1.3, 0xc98b4f, 0.55 * a);
            for (var i = 0; i < 5; i++) {
                var yy = y0 + sh * (0.2 + i * 0.15);
                g.beginPath();
                for (var k = 0; k <= 12; k++) {
                    var xx = x0 + 4 + (sw - 8) * k / 12;
                    var yv = yy + Math.sin(k * 0.6 + i * 1.7) * 1.4;
                    if (k === 0) g.moveTo(xx, yv); else g.lineTo(xx, yv);
                }
                g.strokePath();
            }
            bandaLuz(g, p.reflejo == null ? -2 : p.reflejo, x0, y0, sw, sh, 26, a);
            g.lineStyle(2.5, 0xa8692f, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 5);
        },

        vidrio: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var sw = w * 0.8, sh = h * 0.62;
            var x0 = -sw / 2, y0 = -sh / 2 + 4;
            g.fillStyle(0x1864ab, 0.12 * a);
            g.fillRoundedRect(x0 + 5, y0 + 7, sw, sh, 14);
            g.fillStyle(0xd0ebff, 0.45 * a);
            g.fillRoundedRect(x0, y0, sw, sh, 14);
            g.fillStyle(0xa5d8ff, 0.35 * a);
            g.fillRoundedRect(x0, y0 + sh * 0.55, sw, sh * 0.45, { tl: 0, tr: 0, bl: 14, br: 14 });
            g.lineStyle(4, 0xffffff, 0.85 * a);
            g.lineBetween(x0 + sw * 0.16, y0 + sh * 0.78, x0 + sw * 0.34, y0 + sh * 0.18);
            g.lineStyle(2, 0xffffff, 0.75 * a);
            g.lineBetween(x0 + sw * 0.26, y0 + sh * 0.82, x0 + sw * 0.42, y0 + sh * 0.3);
            bandaLuz(g, p.reflejo == null ? -2 : p.reflejo, x0, y0, sw, sh, 26, a);
            g.lineStyle(4, 0x74c0fc, 0.95 * a);
            g.strokeRoundedRect(x0, y0, sw, sh, 14);
            g.lineStyle(1.5, 0xffffff, 0.9 * a);
            g.strokeRoundedRect(x0 + 4, y0 + 4, sw - 8, sh - 8, 11);
        },

        seda: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var sw = w * 0.82, sh = h * 0.6;
            var x0 = -sw / 2, y0 = -sh / 2 + 4;
            var onda = 2 + 7 * clamp(p.ondear || 0, 0, 1);
            var n = 16, i;
            var yArriba = function (k) { return y0 + Math.sin(k / n * Math.PI * 2 + t / 380) * onda * 0.6; };
            var yAbajo = function (k) { return y0 + sh + Math.sin(k / n * Math.PI * 2.4 + t / 300 + 1) * onda; };
            var forma = [];
            for (i = 0; i <= n; i++) forma.push({ x: x0 + sw * i / n, y: yArriba(i) });
            for (i = n; i >= 0; i--) forma.push({ x: x0 + sw * i / n, y: yAbajo(i) });
            g.fillStyle(0x862e9c, 0.18 * a);
            g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 6 }; }), true);
            g.fillStyle(0xd6336c, a);
            g.fillPoints(forma, true);
            for (var b = 0; b < 4; b++) {
                var u0 = (b + 0.15) / 4, u1 = (b + 0.6) / 4;
                var banda = [];
                for (i = 0; i <= 6; i++) { var u = lerp(u0, u1, i / 6); banda.push({ x: x0 + sw * u + Math.sin(t / 500 + b) * 2, y: yArriba(u * n) + 2 }); }
                for (i = 6; i >= 0; i--) { var u2 = lerp(u0, u1, i / 6); banda.push({ x: x0 + sw * u2 + Math.sin(t / 500 + b) * 4, y: yAbajo(u2 * n) - 2 }); }
                g.fillStyle(b % 2 ? 0xf06595 : 0xfaa2c1, 0.75 * a);
                g.fillPoints(banda, true);
            }
            bandaLuz(g, p.reflejo == null ? -2 : p.reflejo, x0, y0 + onda, sw, sh - onda * 2, 24, a);
            g.lineStyle(2.5, 0xa61e4d, a);
            g.strokePoints(forma, true);
        },

        /** Hoja seca con nervaduras marcadas: nervio central y venitas a los lados. */
        hojaNervada: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var s = Math.min(h * 1.05, w * 0.95);
            var giro = -1.25 + Math.sin(t / 900) * 0.04 + (p.temblor || 0) * 0.02 * Math.sin(t / 30);
            var hoja = contornoHoja(0, 2, s, giro, 0.34);
            var sombra = contornoHoja(4, 7, s, giro, 0.34);
            g.fillStyle(0x3b2a10, 0.22 * a); g.fillPoints(sombra.pts, true);
            g.fillStyle(0xb5a33c, a); g.fillPoints(hoja.pts, true);
            var brillo = clamp(p.luz == null ? 0 : (p.luz > 0 && p.luz < 1.2 ? 1.2 - p.luz : 0), 0, 1);
            nervios(s, hoja.rot, 0.34).forEach(function (l, i) {
                g.lineStyle(i === 0 ? 3 : 1.8, brillo > 0.05 ? 0xffe066 : 0x6b5a14, a);
                g.lineBetween(l[0].x, l[0].y, l[1].x, l[1].y);
            });
            g.lineStyle(2, 0x6b5a14, a); g.strokePoints(hoja.pts, true);
        },

        /** Pétalo rosado, liso y suave. */
        petalo: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var on = clamp(p.ondear || 0, 0, 1);
            var rx = w * 0.32, ry = h * 0.36;
            g.fillStyle(0xa61e4d, 0.15 * a); g.fillEllipse(5, 7, rx * 2, ry * 1.8);
            var pts = [];
            for (var i = 0; i <= 28; i++) {
                var an = i / 28 * Math.PI * 2;
                var r = 1 + 0.12 * Math.sin(an * 2) + on * 0.05 * Math.sin(an * 5 + t / 120);
                pts.push({ x: Math.cos(an) * rx * r, y: Math.sin(an) * ry * 0.9 * r - (an > Math.PI ? 0 : 4) });
            }
            g.fillStyle(0xfcc2d7, a); g.fillPoints(pts, true);
            g.fillStyle(0xf783ac, 0.6 * a); g.fillEllipse(0, ry * 0.35, rx * 0.9, ry * 0.6);
            g.fillStyle(0xffffff, 0.55 * a); g.fillEllipse(-rx * 0.35 + (p.reflejo > -1.6 ? p.reflejo * rx * 0.3 : 0), -ry * 0.35, rx * 0.6, ry * 0.25);
            g.lineStyle(2, 0xe64980, a); g.strokePoints(pts, true);
        },

        /** Tapa de plástico azul brillante. */
        plastico: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var sw = w * 0.74, sh = h * 0.56;
            var x0 = -sw / 2, y0 = -sh / 2 + 4;
            g.fillStyle(0x1864ab, 0.2 * a); g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 18);
            g.fillStyle(0x4dabf7, a); g.fillRoundedRect(x0, y0, sw, sh, 18);
            g.fillStyle(0x74c0fc, a); g.fillRoundedRect(x0 + 5, y0 + 4, sw - 10, sh * 0.42, 14);
            bandaLuz(g, p.reflejo == null ? -2 : p.reflejo, x0, y0, sw, sh, 22, a);
            g.fillStyle(0xffffff, 0.8 * a); g.fillCircle(x0 + sw * 0.82, y0 + sh * 0.25, 4);
            g.lineStyle(3, 0x1c7ed6, a); g.strokeRoundedRect(x0, y0, sw, sh, 18);
        },

        /** Hoja de papel liso, con una esquina doblada. */
        papel: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var on = clamp(p.ondear || 0, 0, 1);
            var sw = w * 0.72, sh = h * 0.68;
            var x0 = -sw / 2, y0 = -sh / 2 + 2;
            var cur = on * 5 * Math.sin(t / 90);
            var forma = [{ x: x0, y: y0 + cur }, { x: x0 + sw - 16, y: y0 }, { x: x0 + sw, y: y0 + 16 }, { x: x0 + sw, y: y0 + sh }, { x: x0, y: y0 + sh - cur }];
            g.fillStyle(0x495057, 0.18 * a); g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 5 }; }), true);
            g.fillStyle(0xf8f9fa, a); g.fillPoints(forma, true);
            g.lineStyle(1, 0xd0ebff, 0.9 * a);
            for (var k = 1; k < 6; k++) g.lineBetween(x0 + 6, y0 + sh * k / 6, x0 + sw - 6, y0 + sh * k / 6);
            g.fillStyle(0xdee2e6, a); g.fillTriangle(x0 + sw - 16, y0, x0 + sw, y0 + 16, x0 + sw - 16, y0 + 16);
            g.lineStyle(2, 0xadb5bd, a); g.strokePoints(forma, true);
        },

        piedraLisa: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var rx = w * 0.38, ry = h * 0.3;
            g.fillStyle(0x343a40, 0.22 * a); g.fillEllipse(5, 12, rx * 2, ry * 2);
            g.fillStyle(0x868e96, a); g.fillEllipse(0, 6, rx * 2, ry * 2);
            g.fillStyle(0xadb5bd, a); g.fillEllipse(-rx * 0.15, 6 - ry * 0.25, rx * 1.5, ry * 1.2);
            var rf = p.reflejo == null ? -2 : p.reflejo;
            g.fillStyle(0xffffff, (rf > -1.6 ? 0.9 : 0.6) * a);
            g.fillEllipse(-rx * 0.4 + (rf > -1.6 ? rf * rx * 0.3 : 0), 6 - ry * 0.5, rx * 0.5, ry * 0.25);
            g.lineStyle(2.5, 0x495057, a); g.strokeEllipse(0, 6, rx * 2, ry * 2);
        },

        /** Concha de mar: abanico con costillas que salen de la base. */
        concha: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var r = Math.min(w * 0.4, h * 0.62);
            var bx = 0, by = r * 0.55;
            var borde = [];
            for (var i = 0; i <= 24; i++) {
                var an = Math.PI + i / 24 * Math.PI;
                var rr = r * (1 + 0.05 * Math.cos(i * Math.PI));
                borde.push({ x: bx + Math.cos(an) * rr, y: by + Math.sin(an) * rr * 0.92 });
            }
            var forma = [{ x: bx - 9, y: by + 8 }].concat(borde).concat([{ x: bx + 9, y: by + 8 }]);
            g.fillStyle(0xa61e4d, 0.18 * a); g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 5 }; }), true);
            g.fillStyle(0xffd8d8, a); g.fillPoints(forma, true);
            var luz = p.luz == null ? -1 : p.luz;
            for (var k = 0; k <= 10; k++) {
                var an2 = Math.PI * 1.06 + k / 10 * Math.PI * 0.88;
                var brilla = luz > 0 && luz < 1.2 && Math.abs(k / 10 - luz) < 0.15;
                g.lineStyle(brilla ? 3 : 2.2, brilla ? 0xffffff : 0xe8857a, a);
                g.lineBetween(bx, by + 4, bx + Math.cos(an2) * r * 0.94, by + Math.sin(an2) * r * 0.86);
            }
            g.fillStyle(0xffa8a8, a); g.fillRoundedRect(bx - 12, by - 2, 24, 12, 4);
            g.fillStyle(0xffffff, 0.5 * a); g.fillEllipse(bx - r * 0.35, by - r * 0.55, r * 0.35, r * 0.14);
            g.lineStyle(2.2, 0xc92a2a, a); g.strokePoints(forma, true);
        },

        /** Piña de pino: escamas en filas, una encima de otra. */
        pina: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 24);
            var rx = Math.min(w * 0.26, h * 0.34), ry = h * 0.42;
            g.fillStyle(0x3d2512, 0.25 * a); g.fillEllipse(4 + jx, 8, rx * 2, ry * 2);
            g.fillStyle(0x6b3a1a, a); g.fillEllipse(jx, 2, rx * 2, ry * 2);
            var filas = 6;
            for (var f = 0; f < filas; f++) {
                var yy = -ry * 0.8 + f * ry * 1.6 / (filas - 1);
                var anchoF = Math.sqrt(Math.max(0, 1 - Math.pow(yy / ry, 2))) * rx;
                var n = Math.max(2, Math.round(anchoF / 9));
                for (var k = 0; k < n; k++) {
                    var xx = jx - anchoF + 6 + (k + (f % 2) * 0.5) * (anchoF * 2 - 12) / n;
                    var esc = [{ x: xx - 7, y: yy - 3 }, { x: xx, y: yy - 9 }, { x: xx + 7, y: yy - 3 }, { x: xx, y: yy + 6 }];
                    g.fillStyle((f + k) % 2 ? 0xa0522d : 0x8b4513, a); g.fillPoints(esc, true);
                    g.lineStyle(1.4, 0x3d2512, a); g.strokePoints(esc, true);
                }
            }
            g.fillStyle(0x5c3a1a, a); g.fillRect(jx - 3, -ry - 6, 6, 10);
        },

        /** Piedra porosa: gris claro con bultitos y muchos huequitos. */
        piedraPorosa: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 20);
            var rx = w * 0.4, ry = h * 0.34;
            var pts = [];
            for (var i = 0; i < 14; i++) {
                var an = i / 14 * Math.PI * 2;
                var r = 1 + 0.1 * Math.sin(i * 2.7);
                pts.push({ x: jx + Math.cos(an) * rx * r, y: 4 + Math.sin(an) * ry * r });
            }
            g.fillStyle(0x343a40, 0.22 * a); g.fillPoints(pts.map(function (q) { return { x: q.x + 4, y: q.y + 6 }; }), true);
            g.fillStyle(0xadb5bd, a); g.fillPoints(pts, true);
            var rnd = prng(61);
            for (var k = 0; k < 22; k++) {
                var x = jx + (rnd() - 0.5) * rx * 1.6, y = 4 + (rnd() - 0.5) * ry * 1.5;
                g.fillStyle(0xced4da, a); g.fillCircle(x - 1, y - 1, 2.4 + rnd() * 2);
                g.fillStyle(0x495057, a); g.fillCircle(x + 1.5, y + 1.5, 1.2 + rnd() * 1.4);
            }
            g.lineStyle(2.5, 0x495057, a); g.strokePoints(pts, true);
        }
    };

    // ------------------------------------------------------------------ lupa

    var LUPA = {
        algodon: function (g, r, t) {
            g.fillStyle(0xffffff, 1); g.fillCircle(0, 0, r);
            g.lineStyle(1.5, 0xc5d3e0, 1);
            var rnd = prng(3);
            for (var i = 0; i < 22; i++) {
                var a0 = rnd() * Math.PI * 2, d = rnd() * r * 0.7;
                var x = Math.cos(a0) * d, y = Math.sin(a0) * d, ang = rnd() * Math.PI, l = r * 0.35;
                g.lineBetween(x - Math.cos(ang) * l / 2, y - Math.sin(ang) * l / 2, x + Math.cos(ang) * l / 2 + Math.sin(t / 500 + i) * 1.5, y + Math.sin(ang) * l / 2);
            }
        },
        /** Corteza de cerca: surcos profundos y una luz que recorre las grietas. */
        corteza: function (g, r, t) {
            g.fillStyle(0x5c3a1a, 1); g.fillCircle(0, 0, r);
            for (var x = -r; x < r; x += 18) {
                var hh = Math.sqrt(Math.max(0, r * r - (x + 9) * (x + 9)));
                g.fillStyle(0x8a5a2b, 1); g.fillRect(x + 3, -hh + 2, 12, hh * 2 - 4);
                g.fillStyle(0xb07a45, 0.8); g.fillRect(x + 4, -hh + 4, 4, hh * 2 - 8);
            }
            var luzY = ((t / 900) % 1.4 - 0.2) * 2 * r - r;
            for (var gx = -r + 18; gx < r; gx += 18) {
                var hh2 = Math.sqrt(Math.max(0, r * r - gx * gx)) - 2;
                g.lineStyle(5, 0x1e1007, 1);
                g.beginPath(); g.moveTo(gx, -hh2);
                for (var k = 1; k <= 6; k++) g.lineTo(gx + Math.sin(k * 2 + gx) * 3, -hh2 + 2 * hh2 * k / 6);
                g.strokePath();
                if (Math.abs(luzY) < hh2) { g.fillStyle(0xffd43b, 0.85); g.fillCircle(gx + Math.sin(gx) * 2, luzY, 4); }
            }
            g.lineStyle(2, 0x1e1007, 0.9);
            g.lineBetween(-r * 0.6, r * 0.2, -r * 0.1, r * 0.25);
        },
        maderaLisa: function (g, r, t) {
            g.fillStyle(0xe0a96d, 1); g.fillCircle(0, 0, r);
            g.lineStyle(2, 0xc98b4f, 0.6);
            for (var y = -r + 10; y < r; y += 14) {
                var hw = Math.sqrt(Math.max(0, r * r - y * y)) - 2;
                g.lineBetween(-hw, y + Math.sin(y) * 2, hw, y - Math.sin(y) * 2);
            }
            var bx = Math.sin(t / 500) * r * 0.6;
            g.lineStyle(r * 0.2, 0xffffff, 0.55);
            g.lineBetween(bx - r * 0.3, r * 0.6, bx + r * 0.2, -r * 0.6);
        },
        vidrio: function (g, r, t) {
            g.fillStyle(0xe7f5ff, 1); g.fillCircle(0, 0, r);
            g.fillStyle(0xa5d8ff, 0.6); g.fillCircle(r * 0.1, r * 0.15, r * 0.8);
            var bx = Math.sin(t / 450) * r * 0.6;
            g.lineStyle(r * 0.22, 0xffffff, 0.8);
            g.lineBetween(bx - r * 0.3, r * 0.5, bx + r * 0.2, -r * 0.6);
        },
        seda: function (g, r, t) {
            g.fillStyle(0xf06595, 1); g.fillCircle(0, 0, r);
            g.lineStyle(1, 0xfaa2c1, 0.9);
            for (var yy = -r; yy < r; yy += 4) { var hw = Math.sqrt(Math.max(0, r * r - yy * yy)); g.lineBetween(-hw, yy, hw, yy); }
            g.fillStyle(0xffffff, 0.5); g.fillEllipse(Math.sin(t / 500) * r * 0.5, -r * 0.2, r * 0.9, r * 0.35);
        },
        hojaNervada: function (g, r, t) {
            g.fillStyle(0xb5a33c, 1); g.fillCircle(0, 0, r);
            g.lineStyle(6, 0x6b5a14, 1); g.lineBetween(-r * 0.2, r, r * 0.2, -r);
            g.lineStyle(3, 0x6b5a14, 1);
            for (var k = -2; k <= 2; k++) {
                var y = k * r * 0.35;
                g.lineBetween(-y * 0.2, y, -r * 0.85, y - r * 0.35);
                g.lineBetween(-y * 0.2, y, r * 0.85, y - r * 0.45);
            }
            g.fillStyle(0xffe066, 0.5 + 0.4 * Math.sin(t / 200)); g.fillCircle(0, 0, 4);
        },
        petalo: function (g, r) {
            g.fillStyle(0xfcc2d7, 1); g.fillCircle(0, 0, r);
            g.fillStyle(0xf783ac, 0.5); g.fillEllipse(0, r * 0.4, r * 1.4, r);
            g.fillStyle(0xffffff, 0.5); g.fillEllipse(-r * 0.3, -r * 0.35, r * 0.8, r * 0.3);
        },
        plastico: function (g, r, t) {
            g.fillStyle(0x4dabf7, 1); g.fillCircle(0, 0, r);
            var bx = Math.sin(t / 450) * r * 0.6;
            g.lineStyle(r * 0.25, 0xffffff, 0.6); g.lineBetween(bx - r * 0.3, r * 0.6, bx + r * 0.2, -r * 0.6);
        },
        papel: function (g, r) {
            g.fillStyle(0xf8f9fa, 1); g.fillCircle(0, 0, r);
            var rnd = prng(14);
            g.lineStyle(1, 0xdee2e6, 1);
            for (var i = 0; i < 16; i++) {
                var x = (rnd() - 0.5) * r * 1.4, y = (rnd() - 0.5) * r * 1.4;
                g.lineBetween(x, y, x + 8, y + (rnd() - 0.5) * 4);
            }
        },
        piedraLisa: function (g, r, t) {
            g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, r);
            g.fillStyle(0xadb5bd, 1); g.fillCircle(-r * 0.1, -r * 0.1, r * 0.75);
            g.fillStyle(0xffffff, 0.7); g.fillEllipse(-r * 0.3 + Math.sin(t / 500) * r * 0.2, -r * 0.35, r * 0.6, r * 0.25);
        },
        concha: function (g, r, t) {
            g.fillStyle(0xffd8d8, 1); g.fillCircle(0, 0, r);
            for (var k = 0; k < 9; k++) {
                var an = Math.PI * 1.1 + k / 8 * Math.PI * 0.8;
                var on = Math.abs(((t / 800) % 1) - k / 8) < 0.12;
                g.lineStyle(on ? 7 : 5, on ? 0xffffff : 0xe8857a, 1);
                g.lineBetween(0, r * 0.9, Math.cos(an) * r * 1.2, r * 0.9 + Math.sin(an) * r * 1.6);
            }
        },
        pina: function (g, r) {
            g.fillStyle(0x6b3a1a, 1); g.fillCircle(0, 0, r);
            for (var f = -2; f <= 2; f++) for (var k = -2; k <= 2; k++) {
                var x = k * r * 0.42 + (f % 2 ? r * 0.21 : 0), y = f * r * 0.36;
                if (x * x + y * y > r * r * 0.9) continue;
                var esc = [{ x: x - 13, y: y - 4 }, { x: x, y: y - 15 }, { x: x + 13, y: y - 4 }, { x: x, y: y + 10 }];
                g.fillStyle((f + k) % 2 ? 0xa0522d : 0x8b4513, 1); g.fillPoints(esc, true);
                g.lineStyle(2, 0x2e1a0b, 1); g.strokePoints(esc, true);
            }
        },
        piedraPorosa: function (g, r) {
            g.fillStyle(0xadb5bd, 1); g.fillCircle(0, 0, r);
            var rnd = prng(66);
            for (var i = 0; i < 20; i++) {
                var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.85;
                var x = Math.cos(a0) * d, y = Math.sin(a0) * d;
                if (i % 2) { g.fillStyle(0x495057, 1); g.fillCircle(x, y, 3 + rnd() * 4); }
                else { g.fillStyle(0xdee2e6, 1); g.fillCircle(x, y, 4 + rnd() * 5); g.fillStyle(0x868e96, 0.8); g.fillCircle(x + 2, y + 2, 2); }
            }
        }
    };

    // ------------------------------------------------------------------ relieves (x, y en píxeles) → 0..1

    var RELIEVE = {
        /** Placas verticales separadas por grietas onduladas, fisuras horizontales y vetas dentro de cada placa. */
        corteza: function (x, y) {
            var ancho = 44;
            var s = x + 9 * Math.sin(y / 41) + 4 * Math.sin(y / 13 + x / 70);
            var col = Math.floor(s / ancho);
            var dentro = s - col * ancho;
            var grieta = 3.5 + 3 * hash(col, 7) + 1.5 * Math.sin(y / 23 + col);
            var borde = Math.min(dentro, ancho - dentro);
            if (borde < grieta) return 0;
            // fisuras horizontales en algunas alturas de cada placa
            var tramo = 60 + 40 * hash(col, 3);
            var fy = (y + hash(col, 5) * 90) % tramo;
            if (fy < 3.2 && dentro > 8 && dentro < ancho - 8) return 0.05;
            var veta = 0.5 + 0.5 * Math.sin(dentro * 0.95 + Math.sin(y / 30 + col) * 2.2);
            var cerca = clamp((borde - grieta) / 7, 0, 1);
            return clamp(0.42 + 0.38 * veta * cerca + 0.2 * cerca, 0, 1);
        },
        /** Muchas hojitas con nervaduras (la copa del árbol). */
        hojas: function (x, y) {
            var t = 52;
            var i = Math.floor(x / t), j = Math.floor(y / t);
            var mejor = 0;
            for (var di = -1; di <= 1; di++) for (var dj = -1; dj <= 1; dj++) {
                var ci = i + di, cj = j + dj;
                var cx = (ci + 0.5) * t + (hash(ci, cj) - 0.5) * 18, cy = (cj + 0.5) * t + (hash(cj, ci) - 0.5) * 18;
                var ang = hash(ci * 3, cj * 5) * Math.PI * 2;
                var lx = (x - cx) * Math.cos(ang) + (y - cy) * Math.sin(ang);
                var ly = -(x - cx) * Math.sin(ang) + (y - cy) * Math.cos(ang);
                var largo = 30, anch = 13;
                var tt = (ly + largo) / (2 * largo);
                if (tt < 0 || tt > 1) continue;
                var w = Math.sin(tt * Math.PI) * anch;
                if (Math.abs(lx) > w) continue;
                var r = 0.4;
                if (Math.abs(lx) < 1.6) r = 1;
                else if ((((ly + Math.abs(lx) * 0.9) % 11) + 11) % 11 < 1.8) r = 0.9;
                if (Math.abs(lx) > w - 1.8) r = 0.75;
                mejor = Math.max(mejor, r);
            }
            return mejor;
        },
        /** Piedritas con huequitos (el suelo). */
        piedra: function (x, y) {
            var t = 26;
            var i = Math.floor(x / t), j = Math.floor(y / t);
            var mejor = 0;
            for (var di = -1; di <= 1; di++) for (var dj = -1; dj <= 1; dj++) {
                var ci = i + di, cj = j + dj;
                var cx = (ci + 0.5) * t + (hash(ci, cj) - 0.5) * 10, cy = (cj + 0.5) * t + (hash(cj, ci) - 0.5) * 10;
                var rr = 9 + 4 * hash(ci + 9, cj);
                var d = Math.hypot(x - cx, y - cy);
                if (d > rr) continue;
                var hueco = hash(Math.floor(x / 4) + ci, Math.floor(y / 4) + cj) < 0.12;
                mejor = Math.max(mejor, hueco ? 0.05 : 0.5 + 0.5 * (1 - d / rr));
            }
            return mejor;
        }
    };

    /** Relieves de una sola pieza dentro de una caja w × h (huellas del libro, nivel 3). */
    var PIEZA = {
        corteza: function (x, y) { return RELIEVE.corteza(x * 0.8, y * 0.8); },
        hoja: function (x, y, w, h) {
            var cx = w / 2, cy = h / 2, ang = -0.5;
            var lx = (x - cx) * Math.cos(ang) + (y - cy) * Math.sin(ang);
            var ly = -(x - cx) * Math.sin(ang) + (y - cy) * Math.cos(ang);
            var largo = h * 0.46, anch = h * 0.2;
            var tt = (ly + largo) / (2 * largo);
            if (tt < -0.15 || tt > 1) return 0;
            if (tt < 0) return Math.abs(lx) < 1.8 ? 1 : 0;
            var w2 = Math.sin(tt * Math.PI) * anch;
            if (Math.abs(lx) > w2) return 0;
            if (Math.abs(lx) < 2) return 1;
            if ((((ly + Math.abs(lx) * 0.9) % 13) + 13) % 13 < 2.4) return 0.95;
            if (Math.abs(lx) > w2 - 2.2) return 0.85;
            return 0.3;
        },
        concha: function (x, y, w, h) {
            var r = Math.min(w * 0.5, h * 0.42);
            var bx = w / 2, by = h / 2 + r * 0.45;
            var dx = x - bx, dy = by - y;
            var d = Math.hypot(dx, dy);
            if (dy < -4 || d > r) return 0;
            if (dy < 0) return Math.abs(dx) < 10 ? 0.6 : 0;
            var an = Math.atan2(dy, dx);
            var costilla = Math.cos(an * 22);
            return costilla > 0.15 ? 0.55 + 0.45 * costilla : 0.1;
        },
        pina: function (x, y, w, h) {
            var cx = w / 2, cy = h / 2, rx = w * 0.3, ry = h * 0.44;
            var e = Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2);
            if (e > 1) return 0;
            var fila = Math.floor((y - cy + ry) / 12);
            var xx = x - cx + (fila % 2) * 8;
            var lx = ((xx % 16) + 16) % 16 - 8, ly = ((y - cy + ry) % 12) - 6;
            var borde = Math.abs(lx) * 0.75 + Math.abs(ly) > 5.2;
            return borde ? 0.95 : 0.35;
        }
    };

    /**
     * Trazos de crayón de una zona (x0, y0, w, h) con el relieve `rel(x, y, w, h)`: cada trazo { x1, y1, x2, y2,
     * a (intensidad), umbral (cuánto hay que frotar esa celda para que aparezca), ancho }. Opciones: densidad
     * (píxeles² por intento), semilla, dentro(x, y) para limitar a una forma, vetas (trazos largos verticales).
     */
    function marcas(rel, x0, y0, w, h, o) {
        o = o || {};
        var rnd = prng(o.semilla || 7);
        var lista = [];
        var n = Math.round(w * h / (o.densidad || 26));
        for (var i = 0; i < n; i++) {
            var x = x0 + rnd() * w, y = y0 + rnd() * h;
            if (o.dentro && !o.dentro(x, y)) continue;
            var r = rel(x - x0, y - y0, w, h);
            if (r < 0.28) continue;
            var lg = o.largo || [5, 10];
            var largo = lg[0] + rnd() * (lg[1] - lg[0]);
            var ang = (o.ang == null ? -0.55 : o.ang) + (rnd() - 0.5) * 0.5;
            var dx = Math.cos(ang) * largo / 2, dy = Math.sin(ang) * largo / 2;
            lista.push({ x1: x - dx, y1: y - dy, x2: x + dx, y2: y + dy, a: clamp(r * (0.75 + rnd() * 0.35), 0, 1), umbral: rnd() * 0.75, ancho: 1.4 + rnd() * 1.6 });
        }
        if (o.vetas) {
            var nv = Math.round(w * h / 200);
            for (var k = 0; k < nv; k++) {
                var vx = x0 + rnd() * w, vy = y0 + rnd() * h;
                if (o.dentro && !o.dentro(vx, vy)) continue;
                if (rel(vx - x0, vy - y0, w, h) < 0.62) continue;
                var lv = 12 + rnd() * 14, av = Math.PI / 2 + (rnd() - 0.5) * 0.2;
                lista.push({ x1: vx, y1: vy - lv / 2, x2: vx + Math.cos(av) * 2, y2: vy + lv / 2, a: 0.95, umbral: 0.25 + rnd() * 0.5, ancho: 1.6 + rnd() * 1.2 });
            }
        }
        return lista;
    }

    /** Huella estampada de una hoja: forma tenue, nervaduras marcadas y motitas de pintura. */
    function huellaHoja(g, x, y, s, ang, intensidad, color) {
        var k = clamp(intensidad, 0, 1);
        if (k < 0.02) return;
        var hoja = contornoHoja(x, y, s, ang, 0.34);
        g.fillStyle(color, 0.28 * k); g.fillPoints(hoja.pts, true);
        g.lineStyle(2.2, color, 0.85 * k); g.strokePoints(hoja.pts, true);
        nervios(s, hoja.rot, 0.34).forEach(function (l, i) {
            g.lineStyle(i === 0 ? 3.4 : 2.2, color, (i === 0 ? 1 : 0.9) * k);
            g.lineBetween(l[0].x, l[0].y, l[1].x, l[1].y);
        });
        var rnd = prng(Math.round(x * 3 + y));
        for (var i = 0; i < 26; i++) {
            var px = (rnd() - 0.5) * s * 0.5, py = (rnd() - 0.5) * s * 0.85;
            var q = hoja.rot(px * 0.8, py);
            g.fillStyle(color, 0.5 * k * rnd()); g.fillCircle(q.x, q.y, 1 + rnd() * 1.4);
        }
    }

    /** Dibuja una hoja (la herramienta del nivel 2) con su pintura: tinta 0..1 la va cubriendo de color. */
    function hojaHerramienta(g, x, y, s, ang, tinta, color, a) {
        var hoja = contornoHoja(x, y, s, ang, 0.34);
        g.fillStyle(0xb5a33c, a); g.fillPoints(hoja.pts, true);
        if (tinta > 0.02) { g.fillStyle(color, 0.65 * clamp(tinta, 0, 1) * a); g.fillPoints(hoja.pts, true); }
        nervios(s, hoja.rot, 0.34).forEach(function (l, i) {
            g.lineStyle(i === 0 ? 3 : 1.8, 0x6b5a14, a);
            g.lineBetween(l[0].x, l[0].y, l[1].x, l[1].y);
        });
        g.lineStyle(2, 0x6b5a14, a); g.strokePoints(hoja.pts, true);
    }

    global.ArteDibujos = {
        DIBUJO: DIBUJO,
        LUPA: LUPA,
        RELIEVE: RELIEVE,
        PIEZA: PIEZA,
        marcas: marcas,
        huellaHoja: huellaHoja,
        hojaHerramienta: hojaHerramienta,
        contornoHoja: contornoHoja,
        prng: prng,
        hash: hash,
        recortar: recortar
    };
})(typeof window !== "undefined" ? window : globalThis);
