/**
 * ObservaEscenarios — arte de «¿Qué objeto falta?» dibujado por código (Phaser Graphics).
 *
 * Aquí solo se DIBUJA y se anima; las reglas están en logica.js y el flujo en museo.js.
 *   fondo(sc, id, cont)   -> {animar(t, dt, vida)}   cuatro lugares: museo, tienda, cocina, jardín
 *   peana(g, id, w)       -> pedestal / repisa / tocón bajo cada objeto (borde superior en y = 0)
 *   bandeja(g, id, w, h)  -> zona donde se amontonan las piezas (esquina superior izquierda en 0,0)
 *   travieso(sc, tipo)    -> {cont, bolsa, animar(t)}   fantasma, ratón, cuervo y viento
 * Todo se dibuja en coordenadas lógicas de 1280 x 720 y se extiende más allá para cubrir cualquier pantalla.
 */
(function (global) {
    "use strict";

    var X0 = -520, X1 = 1800, Y0 = -320, YF = 1060;   // extensión del fondo (más grande que el área lógica)
    var PI = Math.PI;

    function mix(a, b, t) {
        t = Math.max(0, Math.min(1, t));
        var r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t;
        var g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t;
        var bl = (a & 255) + ((b & 255) - (a & 255)) * t;
        return ((r & 255) << 16) | ((g & 255) << 8) | (bl & 255);
    }
    function R(g, col, a, x, y, w, h) { g.fillStyle(col, a); g.fillRect(x, y, w, h); }
    function RR(g, col, a, x, y, w, h, r) { g.fillStyle(col, a); g.fillRoundedRect(x, y, w, h, r); }
    function C(g, col, a, x, y, r) { g.fillStyle(col, a); g.fillCircle(x, y, r); }
    function E(g, col, a, x, y, w, h) { g.fillStyle(col, a); g.fillEllipse(x, y, w, h); }
    function P(g, col, a, pts) {
        g.fillStyle(col, a);
        g.beginPath();
        g.moveTo(pts[0], pts[1]);
        for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
        g.closePath();
        g.fillPath();
    }
    function LN(g, col, a, w, x1, y1, x2, y2) {
        g.lineStyle(w, col, a);
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.strokePath();
    }
    function grad(g, x, y, w, h, c1, c2, pasos) {
        pasos = pasos || 24;
        for (var i = 0; i < pasos; i++) {
            g.fillStyle(mix(c1, c2, i / Math.max(1, pasos - 1)), 1);
            g.fillRect(x, y + (h * i) / pasos, w, h / pasos + 1);
        }
    }
    function gradH(g, x, y, w, h, c1, c2, pasos) {
        pasos = pasos || 16;
        for (var i = 0; i < pasos; i++) {
            g.fillStyle(mix(c1, c2, i / Math.max(1, pasos - 1)), 1);
            g.fillRect(x + (w * i) / pasos, y, w / pasos + 1, h);
        }
    }
    function mota(sc, cont, x, y, esc, col, alfa) {
        var m = sc.add.image(x, y, "halo").setScale(esc).setTint(col).setAlpha(alfa).setBlendMode(Phaser.BlendModes.ADD);
        cont.add(m);
        return m;
    }
    function nuevoG(sc, cont) { var g = sc.add.graphics(); cont.add(g); return g; }

    /* ─────────────────────────── MUSEO ─────────────────────────── */

    function fondoMuseo(sc, cont) {
        var g = nuevoG(sc, cont);
        grad(g, X0, Y0, X1 - X0, 800, 0xf4e8cc, 0xd6c293, 28);
        // friso y molduras del techo
        R(g, 0x4a2f20, 1, X0, Y0, X1 - X0, 350);
        R(g, 0x6d4630, 1, X0, 20, X1 - X0, 12);
        R(g, 0xd4a64a, 1, X0, 32, X1 - X0, 5);
        // pilastras de los lados
        [[-30, 120], [1190, 120]].forEach(function (p) {
            gradH(g, p[0], 38, p[1] - 30, 450, 0xf3ead2, 0xcdbf9b, 10);
            R(g, 0xb59a62, 1, p[0] - 6, 38, p[1] - 18, 14);
            R(g, 0xb59a62, 1, p[0] - 6, 474, p[1] - 18, 14);
        });
        R(g, 0xe9dfc4, 1, X0, 38, 390, 450); R(g, 0xe9dfc4, 1, 1210, 38, 600, 450);
        // panel de terciopelo (la vitrina de las obras)
        RR(g, 0xd4a64a, 1, 100, 140, 1080, 352, 22);
        RR(g, 0x6b1830, 1, 110, 150, 1060, 332, 16);
        for (var i = 0; i < 27; i++) for (var j = 0; j < 8; j++) {
            var cx = 130 + i * 40 + (j % 2) * 20, cy = 168 + j * 42;
            P(g, 0xffffff, 0.05, [cx, cy - 12, cx + 12, cy, cx, cy + 12, cx - 12, cy]);
        }
        grad(g, 110, 150, 1060, 330, 0x8a2142, 0x4b0f22, 12);
        g.setAlpha(1);
        var vel = nuevoG(sc, cont);
        for (i = 0; i < 27; i++) for (j = 0; j < 8; j++) {
            cx = 130 + i * 40 + (j % 2) * 20; cy = 168 + j * 42;
            P(vel, 0xffd7a0, 0.06, [cx, cy - 11, cx + 11, cy, cx, cy + 11, cx - 11, cy]);
        }
        RR(vel, 0xd4a64a, 1, 100, 140, 1080, 10, 5);
        P(vel, 0xffffff, 0.05, [200, 150, 330, 150, 250, 482, 120, 482]);
        P(vel, 0xffffff, 0.04, [700, 150, 760, 150, 680, 482, 620, 482]);
        // zócalo y suelo de parquet
        R(g, 0x5a3a28, 1, X0, 486, X1 - X0, 28);
        R(g, 0xd4a64a, 1, X0, 486, X1 - X0, 4);
        grad(g, X0, 514, X1 - X0, YF - 514, 0xd29b5b, 0x7e4f26, 20);
        for (i = -18; i <= 18; i++) LN(g, 0x5a3a1a, 0.22, 2, 640 + i * 70, 514, 640 + i * 150, YF);
        [540, 575, 620, 680, 760, 870].forEach(function (y) { LN(g, 0x5a3a1a, 0.2, 2, X0, y, X1, y); });
        // alfombra roja bajo las piezas
        RR(g, 0x5e0f1f, 1, 96, 512, 1088, 220, 12);
        RR(g, 0x8f1d36, 1, 108, 522, 1064, 200, 8);
        g.lineStyle(4, 0xd4a64a, 1); g.strokeRoundedRect(116, 530, 1048, 184, 6);
        // postes con cuerda de terciopelo
        [60, 1220].forEach(function (x) {
            E(g, 0x000000, 0.18, x, 716, 60, 14);
            R(g, 0xb8902f, 1, x - 5, 600, 10, 114);
            C(g, 0xe8c24a, 1, x, 596, 13);
            E(g, 0xb8902f, 1, x, 714, 44, 12);
        });
        // focos del riel y sus conos de luz (respiran)
        var riel = nuevoG(sc, cont);
        R(riel, 0x2d2018, 1, X0, 4, X1 - X0, 8);
        var conos = nuevoG(sc, cont);
        conos.setBlendMode(Phaser.BlendModes.ADD);
        var focos = [250, 445, 640, 835, 1030];
        focos.forEach(function (x) {
            R(riel, 0x111111, 1, x - 3, 12, 6, 12);
            C(riel, 0x2d2018, 1, x, 30, 11);
            C(riel, 0xfff2b0, 1, x, 36, 6);
        });
        var motas = [];
        for (i = 0; i < 16; i++) motas.push({ m: mota(sc, cont, 200 + Math.random() * 880, 180 + Math.random() * 300, 0.05 + Math.random() * 0.05, 0xfff2c0, 0.5), f: Math.random() * 6, v: 4 + Math.random() * 8, x0: 200 + Math.random() * 880 });
        return {
            animar: function (t, dt, v) {
                var k = 0.1 + 0.025 * v.nivel + 0.025 * Math.sin(t / 700);
                conos.clear();
                focos.forEach(function (x, i) {
                    var a = k * (0.85 + 0.3 * Math.sin(t / 900 + i));
                    P(conos, 0xffe9a8, a, [x - 8, 38, x + 8, 38, x + 120, 480, x - 120, 480]);
                });
                motas.forEach(function (o) {
                    o.m.y -= o.v * dt / 1000;
                    if (o.m.y < 170) o.m.y = 470;
                    o.m.x = o.x0 + Math.sin(t / 1400 + o.f) * 18;
                    o.m.alpha = 0.25 + 0.25 * Math.sin(t / 600 + o.f) + 0.05 * v.nivel;
                });
            }
        };
    }

    /* ─────────────────────────── TIENDA ─────────────────────────── */

    function fondoTienda(sc, cont) {
        var g = nuevoG(sc, cont);
        grad(g, X0, Y0, X1 - X0, 880, 0xa4e4d8, 0x6fc7bb, 24);
        for (var i = -8; i < 40; i++) for (var j = -9; j < 14; j++) C(g, 0xffffff, 0.16, -500 + i * 64 + (j % 2) * 32, -300 + j * 64, 6);
        // estantería de madera detrás de las peanas
        RR(g, 0x8a5a2b, 1, 96, 136, 1088, 360, 14);
        RR(g, 0xf1d9a8, 1, 108, 148, 1064, 336, 8);
        for (i = 0; i < 19; i++) for (j = 0; j < 6; j++) C(g, 0xd9bd86, 1, 132 + i * 56, 170 + j * 56, 3.2);
        R(g, 0xb9803f, 1, 96, 136, 1088, 10);
        // toldo a rayas con volantes
        var toldo = nuevoG(sc, cont);
        for (i = -12; i < 38; i++) {
            var cx = i * 40;
            R(toldo, i % 2 ? 0xffffff : 0xe03131, 1, cx, Y0, 40, 400);
            toldo.fillStyle(i % 2 ? 0xffffff : 0xe03131, 1);
            toldo.fillCircle(cx + 20, 80, 20);
            toldo.fillStyle(0x000000, 0.08);
            toldo.fillCircle(cx + 20, 86, 20);
        }
        R(g, 0x000000, 0.12, X0, 100, X1 - X0, 8);
        // suelo de baldosas (cuadros en perspectiva)
        R(g, 0x7a5a3a, 1, X0, 496, X1 - X0, 16);
        grad(g, X0, 512, X1 - X0, YF - 512, 0xf6efdc, 0xe6dcc0, 10);
        for (j = 0; j < 8; j++) {
            var y = 512 + j * j * 4 + j * 14, h = 14 + j * 8;
            for (i = -20; i < 40; i++) {
                if ((i + j) % 2) {
                    var w = 60 + j * 14;
                    R(g, 0x9bd9cf, 0.7, 640 + (i - 7) * w, y, w, h);
                }
            }
        }
        // mostrador (donde se amontonan las piezas)
        RR(g, 0x6e4422, 1, 88, 526, 1104, 220, 10);
        RR(g, 0xc98d4e, 1, 96, 534, 1088, 36, 8);
        grad(g, 100, 570, 1080, 160, 0xb97b3f, 0x8a5a2b, 8);
        R(g, 0xe0a867, 1, 100, 536, 1080, 6);
        for (i = 0; i < 13; i++) LN(g, 0x6e4422, 0.25, 2, 100 + i * 90, 574, 100 + i * 90, 730);
        // letrero colgante y globos
        var cartel = sc.add.container(1090, 100); cont.add(cartel);
        var cg = nuevoG(sc, cartel);
        LN(cg, 0x5a3a28, 1, 3, -30, -4, -12, 26); LN(cg, 0x5a3a28, 1, 3, 30, -4, 12, 26);
        RR(cg, 0xfff3c4, 1, -52, 24, 104, 46, 10);
        cg.lineStyle(4, 0xe03131, 1); cg.strokeRoundedRect(-52, 24, 104, 46, 10);
        var txt = sc.add.text(0, 47, "ABIERTO", { fontFamily: "Fredoka, sans-serif", fontSize: "22px", fontStyle: "700", color: "#c92a2a" }).setOrigin(0.5);
        cartel.add(txt);
        var globos = [];
        [[1176, 0xffd43b], [1206, 0xff6b6b], [1236, 0x4dabf7], [1262, 0x51cf66]].forEach(function (b, k) {
            var gl = sc.add.container(b[0], 360); cont.add(gl);
            var gg = nuevoG(sc, gl);
            LN(gg, 0xffffff, 0.8, 2, 0, 28, 0, 230);
            E(gg, b[1], 1, 0, 0, 56, 70);
            P(gg, b[1], 1, [-5, 34, 5, 34, 0, 42]);
            E(gg, 0xffffff, 0.45, -12, -14, 12, 20);
            globos.push({ c: gl, f: k * 1.7, y0: 360 });
        });
        var focos = nuevoG(sc, cont); focos.setBlendMode(Phaser.BlendModes.ADD);
        return {
            animar: function (t, dt, v) {
                cartel.rotation = Math.sin(t / 700) * 0.07 * (1 + v.nivel * 0.2);
                globos.forEach(function (o) {
                    o.c.y = o.y0 + Math.sin(t / 900 + o.f) * 12;
                    o.c.rotation = Math.sin(t / 1100 + o.f) * 0.08;
                });
                focos.clear();
                for (var i = 0; i < 5; i++) {
                    var a = (0.03 + 0.012 * v.nivel) * (0.8 + 0.3 * Math.sin(t / 500 + i));
                    focos.fillStyle(0xfff2b0, a);
                    focos.fillCircle(220 + i * 210, 170, 90);
                }
            }
        };
    }

    /* ─────────────────────────── COCINA ─────────────────────────── */

    function fondoCocina(sc, cont) {
        var g = nuevoG(sc, cont);
        grad(g, X0, Y0, X1 - X0, 880, 0xf7fbff, 0xdbe9f5, 20);
        for (var i = -12; i < 40; i++) for (var j = -8; j < 10; j++) {
            RR(g, 0xffffff, 1, -500 + i * 62 + 2, -300 + j * 62 + 2, 58, 58, 6);
            RR(g, 0xcfe3f2, 0.55, -500 + i * 62 + 4, -300 + j * 62 + 4, 54, 54, 5);
        }
        for (i = -12; i < 40; i++) for (j = -8; j < 10; j++) {
            if ((i * 3 + j * 5) % 7 === 0) { C(g, 0x4dabf7, 0.35, -500 + i * 62 + 31, -300 + j * 62 + 31, 9); C(g, 0xffffff, 0.8, -500 + i * 62 + 31, -300 + j * 62 + 31, 4); }
        }
        // tablón de madera detrás de la repisa
        RR(g, 0x7a4a24, 1, 100, 140, 1080, 346, 12);
        grad(g, 110, 150, 1060, 326, 0xe8c48c, 0xc99a5e, 10);
        for (j = 0; j < 7; j++) LN(g, 0x9a6a38, 0.35, 2, 110, 196 + j * 46, 1170, 196 + j * 46);
        // cortina de cuadros arriba
        var cor = nuevoG(sc, cont);
        for (i = -14; i < 36; i++) for (j = 0; j < 10; j++) {
            R(cor, (i + j) % 2 ? 0xffffff : 0xe03131, 1, i * 40, Y0 + j * 40, 40, 40);
        }
        R(cor, 0xe03131, 1, X0, Y0, X1 - X0, 340);
        for (i = -14; i < 36; i++) R(cor, (i % 2) ? 0xffffff : 0xe03131, 1, i * 40, 20, 40, 22);
        for (i = -14; i < 36; i++) { cor.fillStyle(i % 2 ? 0xffffff : 0xe03131, 1); cor.fillCircle(i * 40 + 20, 42, 20); }
        R(cor, 0x000000, 0.1, X0, 20, X1 - X0, 3);
        // suelo de terracota y mesa con mantel
        R(g, 0x6e3b1f, 1, X0, 496, X1 - X0, 16);
        grad(g, X0, 512, X1 - X0, YF - 512, 0xd98a52, 0xb06836, 12);
        for (j = 0; j < 9; j++) LN(g, 0x7a4220, 0.3, 2, X0, 512 + j * j * 4 + j * 16, X1, 512 + j * j * 4 + j * 16);
        for (i = -20; i <= 20; i++) LN(g, 0x7a4220, 0.25, 2, 640 + i * 60, 512, 640 + i * 150, YF);
        RR(g, 0x5a3a28, 1, 88, 530, 1104, 220, 12);
        RR(g, 0xffffff, 1, 96, 538, 1088, 200, 8);
        for (i = 0; i < 27; i++) for (j = 0; j < 5; j++) {
            if ((i + j) % 2 === 0) R(g, 0xe03131, 0.3, 96 + i * 40.3, 538 + j * 40, 40.3, 40);
        }
        R(g, 0x000000, 0.08, 96, 538, 1088, 8);
        // utensilios colgando de un riel a la izquierda y olla a la derecha
        var utensilios = [];
        var rail = nuevoG(sc, cont);
        RR(rail, 0x4a4f57, 1, 1186, 150, 80, 8, 3);
        [[1202, "cuchara"], [1226, "batidor"], [1250, "cucharon"]].forEach(function (u, k) {
            var c = sc.add.container(u[0], 158); cont.add(c);
            var ug = nuevoG(sc, c);
            LN(ug, 0x4a4f57, 1, 4, 0, 0, 0, 90 + k * 10);
            if (k === 0) E(ug, 0xadb5bd, 1, 0, 108, 22, 30);
            else if (k === 1) { ug.lineStyle(3, 0xadb5bd, 1); ug.strokeEllipse(0, 112, 22, 40); ug.strokeEllipse(0, 112, 8, 40); }
            else { C(ug, 0xadb5bd, 1, 0, 118, 16); R(ug, 0x4a4f57, 1, -2, 100, 4, 8); }
            utensilios.push({ c: c, f: k * 1.3 });
        });
        var olla = sc.add.container(1224, 452); cont.add(olla);
        var og = nuevoG(sc, olla);
        RR(og, 0x868e96, 1, -34, -8, 68, 40, 8);
        R(og, 0x495057, 1, -42, -12, 84, 8);
        R(og, 0xadb5bd, 1, -52, 6, 18, 6); R(og, 0xadb5bd, 1, 34, 6, 18, 6);
        E(og, 0xffffff, 0.25, -14, 8, 20, 10);
        var vapor = [];
        for (i = 0; i < 6; i++) vapor.push({ m: mota(sc, cont, 1224, 440, 0.28, 0xffffff, 0), f: i / 6 });
        var haz = nuevoG(sc, cont); haz.setBlendMode(Phaser.BlendModes.ADD);
        return {
            animar: function (t, dt, v) {
                utensilios.forEach(function (o) { o.c.rotation = Math.sin(t / 800 + o.f) * 0.08; });
                vapor.forEach(function (o) {
                    var p = ((t / (2400 - v.nivel * 200)) + o.f) % 1;
                    o.m.y = 436 - p * 150; o.m.x = 1224 + Math.sin(p * 6 + o.f * 9) * 16 * p;
                    o.m.setScale(0.18 + p * 0.5); o.m.alpha = (1 - p) * 0.55;
                });
                olla.rotation = Math.sin(t / 130) * 0.01 * (1 + v.nivel);
                haz.clear();
                var a = 0.07 + 0.02 * v.nivel + 0.02 * Math.sin(t / 900);
                P(haz, 0xfff0b0, a, [-40, 40, 60, 40, 440, 500, 200, 500]);
                P(haz, 0xfff0b0, a * 0.8, [140, 40, 240, 40, 700, 500, 520, 500]);
            }
        };
    }

    /* ─────────────────────────── JARDÍN ─────────────────────────── */

    function fondoJardin(sc, cont) {
        var g = nuevoG(sc, cont);
        grad(g, X0, Y0, X1 - X0, 880, 0x7fcdf7, 0xe3f6ff, 26);
        // sol con rayos
        var sol = sc.add.container(200, 70); cont.add(sol);
        var sg = nuevoG(sc, sol);
        for (var i = 0; i < 12; i++) {
            var a = i * PI / 6;
            P(sg, 0xffe066, 0.55, [Math.cos(a - 0.09) * 50, Math.sin(a - 0.09) * 50, Math.cos(a) * 96, Math.sin(a) * 96, Math.cos(a + 0.09) * 50, Math.sin(a + 0.09) * 50]);
        }
        C(sg, 0xffd43b, 1, 0, 0, 46); C(sg, 0xfff3a0, 1, -8, -8, 26);
        // nubes
        var nubes = [];
        [[300, 110, 1], [760, 70, 0.8], [1100, 140, 1.15], [-200, 90, 0.9]].forEach(function (n, k) {
            var c = sc.add.container(n[0], n[1]); cont.add(c);
            var cg = nuevoG(sc, c);
            E(cg, 0xffffff, 0.95, 0, 8, 150, 40); C(cg, 0xffffff, 0.95, -30, -4, 28); C(cg, 0xffffff, 0.95, 8, -14, 36); C(cg, 0xffffff, 0.95, 44, -2, 24);
            E(cg, 0xcfe8f7, 0.5, 0, 22, 130, 14);
            c.setScale(n[2]);
            nubes.push({ c: c, v: 6 + k * 3 });
        });
        // colinas
        var col = nuevoG(sc, cont);
        E(col, 0x9bdc7a, 1, 260, 500, 900, 330); E(col, 0x86cf62, 1, 900, 520, 1000, 300); E(col, 0x72bf4e, 1, 1400, 500, 700, 280); E(col, 0x72bf4e, 1, -250, 510, 800, 300);
        // cerca de madera
        var ce = nuevoG(sc, cont);
        R(ce, 0xc58a4e, 1, X0, 410, X1 - X0, 10); R(ce, 0xc58a4e, 1, X0, 440, X1 - X0, 10);
        for (i = -16; i < 40; i++) {
            RR(ce, 0xdba35f, 1, i * 52, 380, 38, 100, 6);
            P(ce, 0xdba35f, 1, [i * 52, 384, i * 52 + 19, 364, i * 52 + 38, 384]);
            R(ce, 0xffffff, 0.2, i * 52 + 4, 386, 6, 90);
        }
        // pérgola con enredadera que enmarca las piezas
        var pe = nuevoG(sc, cont);
        [100, 1180].forEach(function (x) {
            RR(pe, 0xa9743b, 1, x - 18, 130, 36, 360, 6);
            R(pe, 0xffffff, 0.15, x - 12, 136, 6, 350);
        });
        RR(pe, 0xa9743b, 1, 70, 120, 1140, 30, 8);
        R(pe, 0xffffff, 0.15, 74, 124, 1132, 6);
        for (i = 0; i < 24; i++) {
            var vx = 90 + i * 48;
            C(pe, 0x3f9a3f, 1, vx, 156 + Math.sin(i * 1.4) * 10, 15 + (i % 3) * 3);
            C(pe, 0x57b857, 1, vx + 12, 150 + Math.sin(i * 2) * 8, 11);
            if (i % 3 === 0) { C(pe, [0xff6b6b, 0xffd43b, 0xf783ac][(i / 3) % 3], 1, vx + 4, 170 + Math.sin(i) * 6, 7); C(pe, 0xfff3a0, 1, vx + 4, 170 + Math.sin(i) * 6, 3); }
        }
        // pasto y tierra
        grad(g, X0, 490, X1 - X0, YF - 490, 0x6fc24a, 0x3c8a2e, 16);
        var hierba = [];
        for (i = 0; i < 70; i++) {
            var hx = -100 + i * 22 + (i % 3) * 5, hy = 500 + (i % 5) * 4;
            var hc = sc.add.container(hx, hy); cont.add(hc);
            var hg = nuevoG(sc, hc);
            P(hg, 0x4aa23a, 1, [-5, 0, 0, -22 - (i % 4) * 4, 5, 0]); P(hg, 0x5fb94b, 1, [1, 0, 8, -16, 10, 0]);
            hierba.push({ c: hc, f: i * 0.5 });
        }
        // árboles a los lados
        [[18, 330], [1262, 340]].forEach(function (a) {
            var tg = nuevoG(sc, cont);
            RR(tg, 0x8a5a2b, 1, a[0] - 16, a[1], 32, 170, 6);
            C(tg, 0x3f9a3f, 1, a[0], a[1] - 30, 74); C(tg, 0x57b857, 1, a[0] - 26, a[1] - 44, 44); C(tg, 0x4aa23a, 1, a[0] + 30, a[1] - 10, 40);
            C(tg, 0xff6b6b, 1, a[0] - 20, a[1] - 20, 7); C(tg, 0xff6b6b, 1, a[0] + 26, a[1] - 54, 7); C(tg, 0xffd43b, 1, a[0] + 4, a[1] + 14, 6);
        });
        // flores que se mecen delante de la cerca
        var flores = [];
        [60, 150, 1130, 1230, 560, 760].forEach(function (x, k) {
            var fc = sc.add.container(x, 500 + (k % 3) * 6); cont.add(fc);
            var fg = nuevoG(sc, fc);
            LN(fg, 0x2f9e44, 1, 4, 0, 0, 0, -44);
            var pc = [0xff6b6b, 0xffd43b, 0xf783ac, 0xb197fc][k % 4];
            for (var p = 0; p < 6; p++) { var an = p * PI / 3; C(fg, pc, 1, Math.cos(an) * 10, -52 + Math.sin(an) * 10, 8); }
            C(fg, 0xfff3a0, 1, 0, -52, 7);
            flores.push({ c: fc, f: k });
        });
        return {
            animar: function (t, dt, v) {
                sol.rotation = t / 9000;
                nubes.forEach(function (o) {
                    o.c.x += o.v * dt / 1000;
                    if (o.c.x > 1500) o.c.x = -300;
                });
                hierba.forEach(function (o) { o.c.rotation = Math.sin(t / 700 + o.f) * 0.08; });
                flores.forEach(function (o) { o.c.rotation = Math.sin(t / 900 + o.f) * (0.1 + 0.03 * v.nivel); });
            }
        };
    }

    /* ─────────────────────────── PEANAS Y BANDEJAS ─────────────────────────── */

    function peana(g, id, w) {
        if (id === "museo") {
            RR(g, 0xd4a64a, 1, -w / 2 - 2, -2, w + 4, 6, 3);
            RR(g, 0xfdfaf2, 1, -w / 2, 0, w, 12, 3);
            RR(g, 0xe6dfcd, 1, -w * 0.4, 12, w * 0.8, 20, 2);
            R(g, 0xffffff, 0.5, -w * 0.4 + 4, 14, 8, 16);
            RR(g, 0xd5ccb4, 1, -w * 0.5, 32, w, 9, 3);
            RR(g, 0x000000, 0.18, -w * 0.5, 41, w, 5, 2);
        } else if (id === "tienda") {
            RR(g, 0xc98d4e, 1, -w / 2, 0, w, 15, 4);
            R(g, 0xf0c486, 1, -w / 2 + 3, 1, w - 6, 4);
            P(g, 0x8a5a2b, 1, [-w * 0.3, 15, -w * 0.3 + 18, 15, -w * 0.3, 38]);
            P(g, 0x8a5a2b, 1, [w * 0.3, 15, w * 0.3 - 18, 15, w * 0.3, 38]);
            RR(g, 0xfff3c4, 1, w * 0.18, 5, 30, 18, 3); C(g, 0xe03131, 1, w * 0.18 + 7, 14, 4);
            LN(g, 0x8a5a2b, 1, 1.5, w * 0.18 + 30, 10, w * 0.18 + 36, 4);
        } else if (id === "cocina") {
            RR(g, 0xb9783e, 1, -w / 2, 0, w, 13, 3);
            R(g, 0xe0a06a, 1, -w / 2 + 3, 1, w - 6, 3);
            RR(g, 0x4a4f57, 1, -w * 0.32, 13, 7, 26, 2); RR(g, 0x4a4f57, 1, -w * 0.32, 33, 22, 6, 2);
            RR(g, 0x4a4f57, 1, w * 0.32 - 7, 13, 7, 26, 2); RR(g, 0x4a4f57, 1, w * 0.32 - 15, 33, 22, 6, 2);
            RR(g, 0xffffff, 1, -w * 0.25, -2, w * 0.5, 4, 2); RR(g, 0x4dabf7, 1, -w * 0.25, -2, w * 0.5, 2, 1);
        } else {
            E(g, 0x000000, 0.18, 0, 36, w * 1.05, 12);
            RR(g, 0x8a5a2b, 1, -w * 0.46, 6, w * 0.92, 32, 6);
            for (var i = -2; i <= 2; i++) LN(g, 0x6e4422, 0.5, 2, i * w * 0.16, 10, i * w * 0.16 + 3, 36);
            E(g, 0xe6b872, 1, 0, 6, w, 20);
            g.lineStyle(2, 0xb07a3c, 0.8); g.strokeEllipse(0, 6, w * 0.7, 13); g.strokeEllipse(0, 6, w * 0.4, 7);
        }
    }

    function bandeja(g, id, w, h) {
        if (id === "museo") {
            E(g, 0x000000, 0.2, w / 2, h + 8, w, 24);
            RR(g, 0xb07a3c, 1, 0, 6, w, h, 18);
            RR(g, 0x8a5a2b, 1, 0, h - 14, w, 20, 14);
            RR(g, 0x7a1f3a, 1, 12, 16, w - 24, h - 34, 12);
            RR(g, 0x9b2a4a, 1, 12, 16, w - 24, 16, 10);
            g.lineStyle(4, 0xd4a64a, 1); g.strokeRoundedRect(12, 16, w - 24, h - 34, 12);
        } else if (id === "tienda") {
            E(g, 0x000000, 0.15, w / 2, h + 6, w, 18);
            RR(g, 0xf0c486, 1, 0, 6, w, h - 20, 14);
            RR(g, 0xfff3c4, 0.55, 14, 16, w - 28, h - 40, 10);
            for (var i = 0; i < 9; i++) C(g, 0xe0a867, 0.8, 60 + i * 105, h - 20, 4);
            g.lineStyle(3, 0xc98d4e, 1); g.strokeRoundedRect(0, 6, w, h - 20, 14);
        } else if (id === "cocina") {
            E(g, 0x000000, 0.14, w / 2, h + 6, w, 18);
            RR(g, 0xffffff, 1, 0, 6, w, h - 20, 14);
            for (var a = 0; a < 24; a++) for (var b = 0; b < 4; b++) if ((a + b) % 2 === 0) { g.fillStyle(0xe03131, 0.32); g.fillRect(8 + a * 39, 14 + b * 31, 39, 31); }
            g.lineStyle(4, 0xc92a2a, 1); g.strokeRoundedRect(0, 6, w, h - 20, 14);
        } else {
            E(g, 0x000000, 0.2, w / 2, h + 6, w, 20);
            RR(g, 0x8a5a2b, 1, 0, 8, w, h - 18, 14);
            RR(g, 0x5a3a1c, 1, 14, 20, w - 28, h - 42, 10);
            for (var s = 0; s < 40; s++) C(g, 0x6e4a26, 1, 30 + (s * 53) % (w - 60), 30 + (s * 29) % (h - 60), 3);
            for (var m = 0; m < 11; m++) { P(g, 0x4aa23a, 1, [20 + m * 92, 14, 24 + m * 92, -4, 30 + m * 92, 14]); C(g, [0xff6b6b, 0xffd43b, 0xf783ac][m % 3], 1, 24 + m * 92, -8, 6); }
        }
    }

    /* ─────────────────────────── TRAVIESOS ─────────────────────────── */

    function travieso(sc, tipo) {
        var cont = sc.add.container(0, 0);
        var cuerpo = sc.add.container(0, 0); cont.add(cuerpo);
        var g = nuevoG(sc, cuerpo);
        var bolsa = sc.add.container(0, 0); cont.add(bolsa);
        var bg = nuevoG(sc, bolsa);
        var anim = function () {};
        var halo;
        // bolsa de tela con un nudo
        E(bg, 0x000000, 0.2, 2, 28, 50, 10);
        C(bg, 0xb07a3c, 1, 0, 8, 26); C(bg, 0xc98d4e, 1, -7, 2, 12);
        P(bg, 0x8a5a2b, 1, [-8, -14, 8, -14, 12, -26, 0, -20, -12, -26]);
        R(bg, 0x6e4422, 1, -9, -15, 18, 4);
        var q = sc.add.text(0, 10, "?", { fontFamily: "Fredoka, sans-serif", fontSize: "26px", fontStyle: "700", color: "#fff3c4" }).setOrigin(0.5);
        bolsa.add(q);
        bolsa.setScale(0);

        if (tipo === "fantasma") {
            halo = sc.add.image(0, -6, "halo").setScale(1.2).setTint(0x9ad8ff).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD);
            cuerpo.addAt(halo, 0);
            var cola = sc.add.container(0, 30); cuerpo.add(cola);
            var cg = nuevoG(sc, cola);
            P(cg, 0xeaf6ff, 1, [-46, -40, 46, -40, 50, 20, 34, 40, 20, 18, 0, 44, -20, 18, -34, 40, -50, 20]);
            C(g, 0xeaf6ff, 1, 0, -6, 48);
            E(g, 0xffffff, 0.7, -16, -26, 22, 14);
            E(g, 0x15223b, 1, -17, -8, 14, 24); E(g, 0x15223b, 1, 17, -8, 14, 24);
            C(g, 0xffffff, 1, -14, -14, 4); C(g, 0xffffff, 1, 20, -14, 4);
            E(g, 0x15223b, 1, 0, 16, 16, 20);
            C(g, 0xffa8c8, 0.7, -34, 6, 7); C(g, 0xffa8c8, 0.7, 34, 6, 7);
            C(g, 0xeaf6ff, 1, -54, 8, 11); C(g, 0xeaf6ff, 1, 54, 8, 11);
            anim = function (t) {
                cola.scaleY = 1 + Math.sin(t / 160) * 0.14; cola.skewX = Math.sin(t / 220) * 0.2;
                cuerpo.y = Math.sin(t / 320) * 8; cuerpo.rotation = Math.sin(t / 500) * 0.1;
                halo.alpha = 0.55 + Math.sin(t / 260) * 0.2;
            };
        } else if (tipo === "raton") {
            halo = sc.add.image(0, 0, "halo").setScale(0.9).setTint(0xffe9a0).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
            cuerpo.addAt(halo, 0);
            var cuerda = nuevoG(sc, cuerpo);
            cuerda.lineStyle(6, 0xe8a0b4, 1); cuerda.beginPath(); cuerda.moveTo(-40, 8); cuerda.lineTo(-62, 20); cuerda.lineTo(-80, 6); cuerda.lineTo(-96, 18); cuerda.strokePath();
            E(g, 0x9aa1ad, 1, 0, 6, 92, 58); E(g, 0xc8cdd5, 1, 6, 14, 60, 34);
            C(g, 0x9aa1ad, 1, 40, -4, 28);
            C(g, 0x9aa1ad, 1, 28, -30, 17); C(g, 0xffb3c6, 1, 28, -30, 10);
            C(g, 0x9aa1ad, 1, 52, -28, 17); C(g, 0xffb3c6, 1, 52, -28, 10);
            C(g, 0xffffff, 1, 46, -8, 9); C(g, 0x15223b, 1, 48, -8, 5); C(g, 0xffffff, 1, 50, -10, 2);
            C(g, 0xff7b9c, 1, 66, 2, 6);
            LN(g, 0x6c7380, 1, 2, 62, 4, 86, -2); LN(g, 0x6c7380, 1, 2, 62, 8, 86, 12);
            E(g, 0xffb3c6, 1, -12, 34, 18, 10); E(g, 0xffb3c6, 1, 18, 34, 18, 10);
            anim = function (t) { cuerpo.y = Math.abs(Math.sin(t / 110)) * -5; cuerpo.rotation = Math.sin(t / 110) * 0.05; };
        } else if (tipo === "cuervo") {
            halo = sc.add.image(0, 0, "halo").setScale(0.8).setTint(0x8a7bd8).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
            cuerpo.addAt(halo, 0);
            var ala = sc.add.container(-6, -6); cuerpo.add(ala);
            var ag = nuevoG(sc, ala);
            P(ag, 0x2b2f42, 1, [0, 0, -70, -52, -96, -26, -64, 14]);
            P(ag, 0x40466a, 1, [0, -4, -56, -40, -78, -22, -52, 6]);
            P(g, 0x15182a, 1, [-34, 8, -86, 26, -78, 38, -30, 24]);
            E(g, 0x1f2338, 1, 0, 8, 90, 58);
            E(g, 0x40466a, 1, 6, 16, 54, 30);
            C(g, 0x1f2338, 1, 40, -14, 26);
            P(g, 0xffa94d, 1, [62, -14, 92, -6, 62, 2]);
            C(g, 0xffe066, 1, 46, -20, 8); C(g, 0x000000, 1, 48, -20, 4);
            LN(g, 0xffa94d, 1, 3, -6, 36, -8, 52); LN(g, 0xffa94d, 1, 3, 12, 36, 14, 52);
            anim = function (t) { ala.rotation = Math.sin(t / 70) * 0.65 + 0.2; cuerpo.y = Math.sin(t / 140) * 5; };
        } else {
            var cola2 = nuevoG(sc, cuerpo);
            var remolinos = [];
            for (var i = 0; i < 3; i++) remolinos.push(i);
            halo = sc.add.image(0, 0, "halo").setScale(1.1).setTint(0xcdf2ff).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
            cuerpo.addAt(halo, 0);
            C(g, 0xe9f8ff, 1, -18, 8, 30); C(g, 0xe9f8ff, 1, 14, -8, 38); C(g, 0xe9f8ff, 1, 40, 12, 28); E(g, 0xe9f8ff, 1, 8, 20, 90, 36);
            E(g, 0xffffff, 0.8, -4, -22, 28, 14);
            E(g, 0x15223b, 1, 4, -10, 9, 15); E(g, 0x15223b, 1, 28, -6, 9, 15);
            C(g, 0xffa8c8, 0.7, -2, 8, 7); C(g, 0xffa8c8, 0.7, 36, 10, 7);
            C(g, 0x6aa9d6, 1, 66, 4, 7); C(g, 0x15223b, 1, 66, 4, 3);
            var hojas = [];
            [0x66bb44, 0xf59f00, 0x88d65a, 0xe8590c, 0x66bb44].forEach(function (c, k) {
                var h = nuevoG(sc, cuerpo);
                E(h, c, 1, 0, 0, 22, 11); LN(h, 0x2d6a2d, 1, 1.5, -9, 0, 9, 0);
                hojas.push({ h: h, f: k * 1.26 });
            });
            anim = function (t) {
                cola2.clear();
                for (var s = 0; s < 3; s++) {
                    cola2.lineStyle(5 - s, 0xffffff, 0.55 - s * 0.12);
                    cola2.beginPath();
                    for (var u = 0; u <= 1.001; u += 0.1) {
                        var xx = -50 - u * 150, yy = 10 + Math.sin(u * 9 - t / 90 + s * 2) * (10 + u * 18) + (s - 1) * 22;
                        if (u === 0) cola2.moveTo(xx, yy); else cola2.lineTo(xx, yy);
                    }
                    cola2.strokePath();
                }
                hojas.forEach(function (o) {
                    var a = t / 260 + o.f;
                    o.h.x = -80 - 70 * Math.abs(Math.sin(a * 0.5 + o.f)); o.h.y = Math.sin(a * 1.5) * 50; o.h.rotation = a;
                });
                cuerpo.y = Math.sin(t / 240) * 6;
            };
        }
        var bp = { fantasma: [54, 38], raton: [-78, -8], cuervo: [6, 64], viento: [12, 62] }[tipo];
        bolsa.setPosition(bp[0], bp[1]);
        return { cont: cont, cuerpo: cuerpo, bolsa: bolsa, bolsaX: bp[0], animar: anim, tipo: tipo };
    }

    var FONDOS = { museo: fondoMuseo, tienda: fondoTienda, cocina: fondoCocina, jardin: fondoJardin };

    global.ObservaEscenarios = {
        fondo: function (sc, id, cont) { return (FONDOS[id] || FONDOS.museo)(sc, cont); },
        peana: peana,
        bandeja: bandeja,
        travieso: travieso,
        mix: mix
    };
})(window);
