/**
 * EscenaTaller — el Taller de restauración y texturas en Phaser 4 (window.EscenaTaller).
 *
 * Dibuja y anima; no decide (ReglasTaller valida y cuenta) ni enlaza pantallas (script.js). Todo se dibuja con
 * Graphics: el taller (paredes, banderines, lámparas, frascos, engranajes, tubos, robots, panel de diagnóstico), el
 * objeto a restaurar (registro OBJETOS: hoy el sillón con su cojín deformable), la cinta de 5 bandejas con las
 * muestras (registro DIBUJO: algodón, lija, piedra, madera, metal) y el panel de prueba con su lupa.
 *
 * El mundo mide 720 de alto y su ancho se adapta a la pantalla horizontal (960..1700): `calcularLayout` reparte las
 * zonas y `acomodar` vuelve a colocar todo cuando cambia el tamaño.
 *
 * Eventos (EscenaTaller.al): explora {id, primera}, prueba {id, primera}, rechazo {id}, descubierto {id},
 * porcion {hechos, total}, lleno, toqueVacio, ayuda {veces}, arrastre {id}, sonido (nombre).
 * Las animaciones que el flujo espera devuelven Promises con respaldo por tiempo.
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var R = global.ReglasTaller;
    var H = 720;
    var W = 1280;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var cfg = null, reto = null, materiales = {}, el = null, juego = null, escena = null, espera = null;
    /** Los retos de la misión (config.retos) y el que se juega ahora. */
    var retos = [], retoIdx = 0;
    /** Píxeles de pantalla por unidad del mundo (para dejar libres los botones redondos, que miden lo mismo siempre). */
    var escalaPantalla = 1;
    var cb = {};

    function emitir(n, d) {
        if (!cb[n]) return;
        try { cb[n](d); } catch (e) { console.error("[Taller] evento " + n, e); }
    }
    function sonar(n) { emitir("sonido", n); }

    var tVibra = 0;
    /** Vibración háptica breve, solo si el navegador la admite y no muy seguida. */
    function vibrar(patron) {
        if (!cfg || (cfg.juego && cfg.juego.vibracion === false)) return false;
        var nav = global.navigator;
        if (!nav || typeof nav.vibrate !== "function" || !patron) return false;
        // solo tras un toque real (el navegador bloquea la vibración sin gesto del usuario)
        if (nav.userActivation && !nav.userActivation.hasBeenActive) return false;
        var ahora = Date.now();
        if (ahora - tVibra < 260) return false;
        tVibra = ahora;
        try { return nav.vibrate(patron); } catch (e) { return false; }
    }

    // ------------------------------------------------------------------ utilidades

    var C = {
        turquesa: 0x22b8cf, turquesaClaro: 0x99e9f2, celeste: 0x74c0fc, amarillo: 0xffd43b, naranja: 0xff922b,
        menta: 0x96f2d7, mentaOsc: 0x38d9a9, rosa: 0xffc9de, rosaOsc: 0xf783ac, beige: 0xf8ead2, beigeOsc: 0xe9d3ae,
        marronClaro: 0xd9a066, madera: 0xc98b4f, maderaOsc: 0x8d5a2b, maderaClara: 0xe8b77a, blanco: 0xfffaf0,
        tinta: 0x2b2a5c, gris: 0x868e96
    };

    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function suave(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function hex(s) { var n = parseInt(String(s).replace("#", ""), 16); return isFinite(n) ? n : 0xffffff; }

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

    /** Recorta un polígono convexo/simple contra un rectángulo (para el reflejo del metal). */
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
                } else if (ad) {
                    salida.push(cortes[k](a, b));
                }
            }
        }
        return salida;
    }

    /** Nubecita (3 círculos) para el indicador de relleno. */
    function nubecita(g, x, y, k, llena, alfa) {
        var a = alfa == null ? 1 : alfa;
        if (llena) {
            g.fillStyle(0xd0ebff, a);
            g.fillCircle(x - 8 * k, y + 2 * k, 7 * k); g.fillCircle(x + 1 * k, y - 2 * k, 9 * k); g.fillCircle(x + 9 * k, y + 2 * k, 7 * k);
            g.fillStyle(0xffffff, a);
            g.fillCircle(x - 8 * k, y + 1 * k, 6 * k); g.fillCircle(x + 1 * k, y - 3 * k, 8 * k); g.fillCircle(x + 9 * k, y + 1 * k, 6 * k);
            g.fillRect(x - 8 * k, y + 1 * k, 17 * k, 6 * k);
        } else {
            g.lineStyle(2, 0xb0a48c, 0.8 * a);
            g.strokeCircle(x - 8 * k, y + 2 * k, 6 * k); g.strokeCircle(x + 1 * k, y - 2 * k, 8 * k); g.strokeCircle(x + 9 * k, y + 2 * k, 6 * k);
        }
    }

    /** Estrellita para el indicador de los retos de trabajo (lijar, trazar, martillar). */
    function estrellita(g, x, y, k, llena) {
        var pts = [];
        for (var i = 0; i < 10; i++) {
            var r = (i % 2 ? 5 : 11) * k, a = -Math.PI / 2 + i * Math.PI / 5;
            pts.push({ x: x + Math.cos(a) * r, y: y + 7 * k + Math.sin(a) * r });
        }
        if (llena) { g.fillStyle(0xffd43b, 1); g.fillPoints(pts, true); g.lineStyle(2, 0xf08c00, 1); g.strokePoints(pts, true); }
        else { g.lineStyle(2, 0xb0a48c, 0.8); g.strokePoints(pts, true); }
    }

    // ------------------------------------------------------------------ dibujo de las muestras (centradas en 0,0)

    var PUFFS = [
        [-0.30, 0.10, 0.25], [-0.08, -0.06, 0.31], [0.20, 0.04, 0.27], [0.38, 0.17, 0.19], [-0.44, 0.22, 0.17],
        [0.04, 0.20, 0.27], [-0.20, -0.20, 0.21], [0.18, -0.18, 0.21], [-0.30, 0.28, 0.18], [0.28, 0.27, 0.18]
    ];

    /**
     * p: { apretar 0..1 (se hunde), separar 0..1 (fibras), temblor (px), veta 0..1, reflejo -1..1, friccion 0..1, alfa }
     */
    var DIBUJO = {
        algodon: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var ap = clamp(p.apretar || 0, 0, 1);
            var sy = 1 - 0.42 * ap, sx = 1 + 0.16 * ap;
            var u = Math.min(w, h * 1.45) * 0.5;
            var baseY = u * 0.62;
            var i, c, x, y, r;
            // sombra en la bandeja
            g.fillStyle(0x9fb7c9, 0.25 * a);
            g.fillEllipse(0, baseY + 2, w * 0.82 * sx, 14);
            for (i = 0; i < PUFFS.length; i++) {
                c = PUFFS[i];
                x = c[0] * u * 2 * sx;
                y = baseY - (baseY - c[1] * u * 1.7) * sy;
                r = c[2] * u * (1 + 0.08 * ap) * (1 + 0.03 * Math.sin(t / 700 + i));
                g.fillStyle(0xcfdbe8, a);
                g.fillCircle(x + 2, y + 3, r);
            }
            for (i = 0; i < PUFFS.length; i++) {
                c = PUFFS[i];
                x = c[0] * u * 2 * sx;
                y = baseY - (baseY - c[1] * u * 1.7) * sy;
                r = c[2] * u * (1 + 0.08 * ap) * (1 + 0.03 * Math.sin(t / 700 + i));
                g.fillStyle(0xffffff, a);
                g.fillCircle(x, y, r);
            }
            g.fillStyle(0xf3f7fb, 0.9 * a);
            for (i = 0; i < PUFFS.length; i += 2) {
                c = PUFFS[i];
                g.fillCircle(c[0] * u * 2 * sx - c[2] * u * 0.3, baseY - (baseY - c[1] * u * 1.7) * sy - c[2] * u * 0.35, c[2] * u * 0.38);
            }
            // fibras sueltas alrededor
            var sep = clamp(p.separar || 0, 0, 1);
            g.lineStyle(1.6, 0xe3eaf2, 0.85 * a);
            for (i = 0; i < 16; i++) {
                var ang = (i / 16) * Math.PI * 2 + Math.sin(t / 900 + i) * 0.08;
                var r0 = u * (0.62 + 0.06 * Math.sin(i * 3.1)) * (1 + sep * 0.25);
                var cx = Math.cos(ang) * r0 * sx, cy = baseY * 0.25 + Math.sin(ang) * r0 * 0.72 * sy;
                var largo = u * (0.16 + 0.1 * sep);
                g.beginPath();
                g.moveTo(cx, cy);
                g.lineTo(cx + Math.cos(ang + 0.5) * largo, cy + Math.sin(ang + 0.5) * largo * 0.8 + Math.sin(t / 400 + i) * 1.5);
                g.strokePath();
            }
        },

        lija: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 18);
            var sw = w * 0.84, sh = h * 0.62;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 4;
            g.fillStyle(0x7a4a22, 0.25 * a);
            g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 8);
            g.fillStyle(0xc08a4b, a);
            g.fillRoundedRect(x0, y0, sw, sh, 8);
            g.lineStyle(3, 0x8a5a2b, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 8);
            // esquina doblada (el reverso del papel)
            g.fillStyle(0xf1e2c4, a);
            g.fillTriangle(x0 + sw, y0 + sh - 26, x0 + sw, y0 + sh, x0 + sw - 26, y0 + sh);
            g.fillStyle(0xd8b98a, a);
            g.fillTriangle(x0 + sw - 26, y0 + sh, x0 + sw, y0 + sh - 26, x0 + sw - 24, y0 + sh - 24);
            var rnd = prng(77);
            var n = Math.round(sw * sh / 55);
            for (var i = 0; i < n; i++) {
                var gx = x0 + 6 + rnd() * (sw - 12), gy = y0 + 5 + rnd() * (sh - 10);
                if (gx > x0 + sw - 26 && gy > y0 + sh - 26 + (x0 + sw - gx)) continue;
                var tipo = rnd();
                g.fillStyle(tipo < 0.4 ? 0x6b4220 : (tipo < 0.75 ? 0x9c6a35 : 0xf0d29c), a);
                g.fillCircle(gx, gy, 1.1 + rnd() * 1.6);
            }
            var fr = clamp(p.friccion || 0, 0, 1);
            if (fr > 0.02) {
                g.lineStyle(2.5, 0xfff3bf, fr * a);
                for (var k = 0; k < 4; k++) {
                    var yy = y0 + sh * (0.25 + k * 0.17);
                    var xx = x0 + sw * (0.2 + ((t / 260 + k * 0.3) % 1) * 0.6);
                    g.lineBetween(xx - 16, yy, xx + 16, yy - 3);
                }
            }
        },

        piedra: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 22);
            var rx = w * 0.4, ry = h * 0.36;
            var rnd = prng(31);
            var pts = [], sombra = [];
            for (var i = 0; i < 14; i++) {
                var ang = (i / 14) * Math.PI * 2;
                var k = 0.86 + rnd() * 0.16;
                pts.push({ x: jx + Math.cos(ang) * rx * k, y: 6 + Math.sin(ang) * ry * k });
                sombra.push({ x: jx + 5 + Math.cos(ang) * rx * k, y: 13 + Math.sin(ang) * ry * k });
            }
            g.fillStyle(0x343a40, 0.25 * a);
            g.fillPoints(sombra, true);
            g.fillStyle(0x868e96, a);
            g.fillPoints(pts, true);
            g.fillStyle(0x6c757d, a);
            g.fillEllipse(jx + rx * 0.12, 6 + ry * 0.42, rx * 1.5, ry * 0.7);
            g.fillStyle(0xadb5bd, a);
            g.fillEllipse(jx - rx * 0.28, 6 - ry * 0.38, rx * 0.8, ry * 0.5);
            g.fillStyle(0xced4da, 0.8 * a);
            g.fillEllipse(jx - rx * 0.36, 6 - ry * 0.46, rx * 0.32, ry * 0.18);
            g.fillStyle(0x495057, a);
            for (var j = 0; j < 7; j++) g.fillCircle(jx + (rnd() - 0.5) * rx * 1.3, 6 + (rnd() - 0.4) * ry * 1.1, 1.5 + rnd() * 2.2);
            g.lineStyle(2, 0x495057, 0.8 * a);
            g.beginPath();
            g.moveTo(jx + rx * 0.15, 6 - ry * 0.2);
            g.lineTo(jx + rx * 0.32, 6 + ry * 0.05);
            g.lineTo(jx + rx * 0.26, 6 + ry * 0.3);
            g.strokePath();
            g.lineStyle(3, 0x495057, a);
            g.strokePoints(pts, true);
        },

        madera: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 25);
            var sw = w * 0.86, sh = h * 0.5;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 6;
            g.fillStyle(0x7a4a22, 0.25 * a);
            g.fillRoundedRect(x0 + 4, y0 + 7, sw, sh, 6);
            g.fillStyle(0xd9a066, a);
            g.fillRoundedRect(x0, y0, sw, sh, 6);
            g.fillStyle(0xe8b77a, a);
            g.fillRect(x0 + 4, y0 + 3, sw - 8, sh * 0.25);
            var i, k;
            for (i = 0; i < 5; i++) {
                var yy = y0 + sh * (0.16 + i * 0.17);
                var brilla = i === 2 ? clamp(p.veta || 0, 0, 1) : 0;
                g.lineStyle(brilla > 0.05 ? 3 + brilla * 2 : 2, brilla > 0.05 ? 0xfff3bf : 0xa8692f, brilla > 0.05 ? 0.4 + brilla * 0.6 : 0.8 * a);
                g.beginPath();
                for (k = 0; k <= 12; k++) {
                    var xx = x0 + 6 + (sw - 12) * k / 12;
                    var yv = yy + Math.sin(k * 0.9 + i * 1.7) * 2.6;
                    if (k === 0) g.moveTo(xx, yv); else g.lineTo(xx, yv);
                }
                g.strokePath();
            }
            g.fillStyle(0xa8692f, a);
            g.fillEllipse(x0 + sw * 0.68, y0 + sh * 0.52, 16, 9);
            g.fillStyle(0x8d5a2b, a);
            g.fillEllipse(x0 + sw * 0.68, y0 + sh * 0.52, 8, 4);
            g.lineStyle(3, 0x8d5a2b, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 6);
        },

        metal: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var sw = w * 0.8, sh = h * 0.56;
            var x0 = -sw / 2, y0 = -sh / 2 + 6;
            g.fillStyle(0x343a40, 0.22 * a);
            g.fillRoundedRect(x0 + 4, y0 + 7, sw, sh, 12);
            g.fillStyle(0x9aa5b1, a);
            g.fillRoundedRect(x0, y0, sw, sh, 12);
            g.fillStyle(0xdee2e6, a);
            g.fillRoundedRect(x0 + 4, y0 + 4, sw - 8, sh * 0.46, 10);
            g.fillStyle(0xf8f9fa, 0.8 * a);
            g.fillRoundedRect(x0 + 10, y0 + 7, sw * 0.5, 5, 3);
            // reflejo que pasa (recortado a la placa)
            var rf = p.reflejo == null ? -2 : p.reflejo;
            var bx = rf * sw * 0.7;
            var banda = recortar([
                { x: bx - 12, y: y0 + sh + 4 }, { x: bx + 10, y: y0 - 4 }, { x: bx + 34, y: y0 - 4 }, { x: bx + 12, y: y0 + sh + 4 }
            ], x0 + 3, y0 + 3, x0 + sw - 3, y0 + sh - 3);
            if (banda.length > 2) {
                g.fillStyle(0xffffff, 0.75 * a);
                g.fillPoints(banda, true);
            }
            g.fillStyle(0x868e96, a);
            [[0.1, 0.22], [0.9, 0.22], [0.1, 0.8], [0.9, 0.8]].forEach(function (c) {
                g.fillCircle(x0 + sw * c[0], y0 + sh * c[1], 3.5);
            });
            g.fillStyle(0xf1f3f5, a);
            [[0.1, 0.22], [0.9, 0.22], [0.1, 0.8], [0.9, 0.8]].forEach(function (c) {
                g.fillCircle(x0 + sw * c[0] - 1, y0 + sh * c[1] - 1, 1.4);
            });
            g.lineStyle(3, 0x6c757d, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 12);
        }
    };

    /** Capa de material sobre el bloque de ensayo: de y=-h a 0, ancho w (anclada abajo). */
    var CAPA = {
        algodon: function (g, w, h, t, p) {
            var ap = clamp(p.apretar || 0, 0, 1);
            var hh = h * (1 - 0.45 * ap);
            var n = Math.max(4, Math.round(w / 26));
            var i, x, r;
            g.fillStyle(0xcfdbe8, 1);
            g.fillRoundedRect(-w / 2, -hh * 0.55, w, hh * 0.55, 6);
            for (i = 0; i < n; i++) {
                x = -w / 2 + (i + 0.5) * w / n;
                r = Math.min(w / n * 0.85, hh * 0.62) * (1 + 0.06 * Math.sin(t / 500 + i));
                g.fillStyle(0xdbe4ee, 1);
                g.fillCircle(x + 2, -hh * 0.5 + 3, r);
            }
            for (i = 0; i < n; i++) {
                x = -w / 2 + (i + 0.5) * w / n;
                r = Math.min(w / n * 0.85, hh * 0.62) * (1 + 0.06 * Math.sin(t / 500 + i));
                g.fillStyle(0xffffff, 1);
                g.fillCircle(x, -hh * 0.5, r);
            }
            g.fillStyle(0xffffff, 1);
            g.fillRect(-w / 2 + 2, -hh * 0.5, w - 4, hh * 0.5);
        },
        lija: function (g, w, h, t, p) {
            var jx = (p.temblor || 0) * Math.sin(t / 16);
            g.fillStyle(0xc08a4b, 1);
            g.fillRoundedRect(-w / 2 + jx, -h, w, h, 4);
            g.lineStyle(2, 0x8a5a2b, 1);
            g.strokeRoundedRect(-w / 2 + jx, -h, w, h, 4);
            var rnd = prng(5);
            for (var i = 0; i < w * h / 26; i++) {
                var tt = rnd();
                g.fillStyle(tt < 0.45 ? 0x6b4220 : (tt < 0.8 ? 0x9c6a35 : 0xf0d29c), 1);
                g.fillCircle(-w / 2 + jx + 3 + rnd() * (w - 6), -h + 3 + rnd() * (h - 6), 1 + rnd() * 1.5);
            }
        },
        piedra: function (g, w, h, t, p) {
            var jx = (p.temblor || 0) * Math.sin(t / 20);
            var rnd = prng(9);
            var pts = [{ x: -w / 2 + jx, y: 0 }];
            for (var i = 0; i <= 10; i++) pts.push({ x: -w / 2 + jx + w * i / 10, y: -h * (0.78 + rnd() * 0.22) });
            pts.push({ x: w / 2 + jx, y: 0 });
            g.fillStyle(0x868e96, 1);
            g.fillPoints(pts, true);
            g.fillStyle(0xadb5bd, 1);
            g.fillEllipse(-w * 0.2 + jx, -h * 0.62, w * 0.4, h * 0.3);
            g.fillStyle(0x495057, 1);
            for (var j = 0; j < 8; j++) g.fillCircle(-w / 2 + jx + rnd() * w, -h * 0.15 - rnd() * h * 0.6, 1.5 + rnd() * 2);
            g.lineStyle(2, 0x495057, 1);
            g.strokePoints(pts, true);
        },
        madera: function (g, w, h, t, p) {
            g.fillStyle(0xd9a066, 1);
            g.fillRoundedRect(-w / 2, -h, w, h, 4);
            for (var i = 0; i < 3; i++) {
                var yy = -h + h * (0.25 + i * 0.25);
                var b = i === 1 ? clamp(p.veta || 0, 0, 1) : 0;
                g.lineStyle(b > 0.05 ? 3 : 2, b > 0.05 ? 0xfff3bf : 0xa8692f, b > 0.05 ? 0.5 + b * 0.5 : 0.9);
                g.beginPath();
                for (var k = 0; k <= 10; k++) {
                    var xx = -w / 2 + 4 + (w - 8) * k / 10;
                    var yv = yy + Math.sin(k * 1.1 + i * 2) * 2;
                    if (k === 0) g.moveTo(xx, yv); else g.lineTo(xx, yv);
                }
                g.strokePath();
            }
            g.lineStyle(2, 0x8d5a2b, 1);
            g.strokeRoundedRect(-w / 2, -h, w, h, 4);
        },
        metal: function (g, w, h, t, p) {
            g.fillStyle(0x9aa5b1, 1);
            g.fillRoundedRect(-w / 2, -h, w, h, 6);
            g.fillStyle(0xdee2e6, 1);
            g.fillRoundedRect(-w / 2 + 3, -h + 3, w - 6, h * 0.45, 4);
            var rf = p.reflejo == null ? -2 : p.reflejo;
            var bx = rf * w * 0.6;
            var banda = recortar([
                { x: bx - 10, y: 2 }, { x: bx + 8, y: -h - 2 }, { x: bx + 28, y: -h - 2 }, { x: bx + 10, y: 2 }
            ], -w / 2 + 2, -h + 2, w / 2 - 2, -2);
            if (banda.length > 2) { g.fillStyle(0xffffff, 0.8); g.fillPoints(banda, true); }
            g.lineStyle(2, 0x6c757d, 1);
            g.strokeRoundedRect(-w / 2, -h, w, h, 6);
        }
    };

    /** Lo que se ve por la lupa (la textura de cerca), dentro de un círculo de radio r. */
    var LUPA = {
        algodon: function (g, r, t) {
            g.fillStyle(0xffffff, 1); g.fillCircle(0, 0, r);
            g.lineStyle(1.5, 0xc5d3e0, 1);
            var rnd = prng(3);
            for (var i = 0; i < 18; i++) {
                var a0 = rnd() * Math.PI * 2, d = rnd() * r * 0.7;
                var x = Math.cos(a0) * d, y = Math.sin(a0) * d;
                var ang = rnd() * Math.PI;
                var l = r * 0.35;
                g.beginPath();
                g.moveTo(x - Math.cos(ang) * l / 2, y - Math.sin(ang) * l / 2);
                g.lineTo(x + Math.cos(ang) * l / 2 + Math.sin(t / 500 + i) * 1.5, y + Math.sin(ang) * l / 2);
                g.strokePath();
            }
        },
        lija: function (g, r) {
            g.fillStyle(0xc08a4b, 1); g.fillCircle(0, 0, r);
            var rnd = prng(12);
            for (var i = 0; i < 60; i++) {
                var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.9;
                var tt = rnd();
                g.fillStyle(tt < 0.45 ? 0x6b4220 : (tt < 0.8 ? 0x9c6a35 : 0xf0d29c), 1);
                g.fillCircle(Math.cos(a0) * d, Math.sin(a0) * d, 2 + rnd() * 2.5);
            }
        },
        piedra: function (g, r) {
            g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, r);
            var rnd = prng(21);
            for (var i = 0; i < 14; i++) {
                var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.8;
                g.fillStyle(rnd() < 0.5 ? 0x495057 : 0xadb5bd, 1);
                g.fillCircle(Math.cos(a0) * d, Math.sin(a0) * d, 2 + rnd() * 4);
            }
        },
        madera: function (g, r) {
            g.fillStyle(0xd9a066, 1); g.fillCircle(0, 0, r);
            g.lineStyle(2.5, 0xa8692f, 1);
            for (var yy = -r + 6; yy < r; yy += 8) {
                var hw = Math.sqrt(Math.max(0, r * r - yy * yy)) - 2;
                g.beginPath();
                for (var k = 0; k <= 8; k++) {
                    var x = -hw + 2 * hw * k / 8;
                    var y = yy + Math.sin(k + yy) * 2;
                    if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
                }
                g.strokePath();
            }
        },
        metal: function (g, r, t) {
            g.fillStyle(0xadb5bd, 1); g.fillCircle(0, 0, r);
            var bx = Math.sin(t / 600) * r * 0.6;
            g.lineStyle(9, 0xffffff, 0.7);
            var pts = [];
            for (var i = 0; i <= 16; i++) {
                var y = -r + 2 * r * i / 16;
                var x = bx + y * 0.4;
                if (x * x + y * y < r * r * 0.92) pts.push({ x: x, y: y });
            }
            if (pts.length > 1) g.strokePoints(pts, false);
            g.fillStyle(0xf8f9fa, 0.8);
            g.fillCircle(-r * 0.4, -r * 0.4, r * 0.15);
        }
    };

    // ------------------------------------------------------------------ objetos a restaurar (registro)

    /**
     * Cada objeto: marco (estático, se redibuja al restaurar), zona (rect donde se acepta el material),
     * boca (por dónde entra), cuerpo (lo que cambia con el relleno). Hoy solo el sillón.
     */
    var OBJETOS = {
        sillon: {
            trabajo: "rellenar",
            tocarVacio: function (sc, x) {
                if (sc.cojin.f >= 0.2) return;
                sonar("material:piedra");
                sc.onda(x, this.arriba(sc.L, sc.cojin, x - sc.L.sillon.x), 0.6);
            },
            /** Medidas relativas al centro del sillón (x) y a la altura del asiento (y = L.sillon.asiento). */
            medidas: { mitad: 150, respaldoY: 262, brazoY: 404, delantal: 46 },

            marco: function (g, L, rest, t) {
                var cx = L.sillon.x, AS = L.sillon.asiento, piso = L.piso;
                var m = this.medidas;
                var mad = C.madera, osc = C.maderaOsc, clara = C.maderaClara;
                g.clear();
                // sombra en el piso y brillo de restaurado
                g.fillStyle(0x6b4f2a, 0.22);
                g.fillEllipse(cx, piso + 2, 380, 26);
                if (rest > 0.01) {
                    g.fillStyle(0xfff3bf, 0.22 * rest);
                    g.fillCircle(cx, AS - 90, 230 + 10 * Math.sin(t / 400));
                    g.fillStyle(0xffffff, 0.16 * rest);
                    g.fillCircle(cx, AS - 90, 180);
                }
                // postes traseros
                g.fillStyle(osc, 1);
                g.fillRoundedRect(cx - m.mitad + 4, m.respaldoY, 20, piso - m.respaldoY, 6);
                g.fillRoundedRect(cx + m.mitad - 24, m.respaldoY, 20, piso - m.respaldoY, 6);
                // respaldo: travesaño curvo arriba, listones y travesaño abajo
                var arco = [];
                for (var i = 0; i <= 16; i++) {
                    var u = i / 16;
                    arco.push({ x: cx - m.mitad + 2 + (2 * m.mitad - 4) * u, y: m.respaldoY - 26 * Math.sin(u * Math.PI) });
                }
                var travesano = arco.concat([{ x: cx + m.mitad - 2, y: m.respaldoY + 30 }, { x: cx - m.mitad + 2, y: m.respaldoY + 30 }]);
                g.fillStyle(mad, 1);
                g.fillPoints(travesano, true);
                g.lineStyle(4, osc, 1);
                g.strokePoints(travesano, true);
                g.fillStyle(clara, 0.7);
                g.fillRect(cx - m.mitad + 14, m.respaldoY + 4, 2 * m.mitad - 28, 6);
                for (var s = 0; s < 5; s++) {
                    var sx = cx - 104 + s * 52;
                    g.fillStyle(C.marronClaro, 1);
                    g.fillRoundedRect(sx - 12, m.respaldoY + 30, 24, AS - m.respaldoY - 48, 6);
                    g.lineStyle(3, osc, 1);
                    g.strokeRoundedRect(sx - 12, m.respaldoY + 30, 24, AS - m.respaldoY - 48, 6);
                    g.lineStyle(2, 0xa8692f, 0.7);
                    g.lineBetween(sx - 3, m.respaldoY + 42, sx - 1, AS - 32);
                }
                g.fillStyle(mad, 1);
                g.fillRoundedRect(cx - m.mitad + 4, AS - 22, 2 * m.mitad - 8, 18, 5);
                g.lineStyle(3, osc, 1);
                g.strokeRoundedRect(cx - m.mitad + 4, AS - 22, 2 * m.mitad - 8, 18, 5);
                // brazos
                [-1, 1].forEach(function (lado) {
                    var bx = cx + lado * (m.mitad + 14);
                    g.fillStyle(osc, 1);
                    g.fillRoundedRect(bx - 9, m.brazoY + 8, 18, AS - m.brazoY, 5);
                    g.fillStyle(mad, 1);
                    g.fillRoundedRect(bx - 30, m.brazoY - 4, 60, 18, 9);
                    g.lineStyle(3, osc, 1);
                    g.strokeRoundedRect(bx - 30, m.brazoY - 4, 60, 18, 9);
                    g.fillStyle(clara, 0.8);
                    g.fillRoundedRect(bx - 24, m.brazoY - 1, 40, 4, 2);
                });
                // asiento delgado de madera
                g.fillStyle(mad, 1);
                g.fillRoundedRect(cx - m.mitad - 14, AS, 2 * m.mitad + 28, 16, 6);
                g.lineStyle(3, osc, 1);
                g.strokeRoundedRect(cx - m.mitad - 14, AS, 2 * m.mitad + 28, 16, 6);
                // patas delanteras y delantal (aquí va el indicador)
                g.fillStyle(osc, 1);
                g.fillRoundedRect(cx - m.mitad + 2, AS + 16, 22, piso - AS - 16, 6);
                g.fillRoundedRect(cx + m.mitad - 24, AS + 16, 22, piso - AS - 16, 6);
                g.fillStyle(0x5c3a1a, 1);
                g.fillRoundedRect(cx - m.mitad - 2, piso - 8, 30, 10, 4);
                g.fillRoundedRect(cx + m.mitad - 28, piso - 8, 30, 10, 4);
                g.fillStyle(mad, 1);
                g.fillRoundedRect(cx - m.mitad + 8, AS + 16, 2 * m.mitad - 16, m.delantal, 8);
                g.lineStyle(3, osc, 1);
                g.strokeRoundedRect(cx - m.mitad + 8, AS + 16, 2 * m.mitad - 16, m.delantal, 8);
                // acabado de restaurado: barniz brillante y un moño en el respaldo
                if (rest > 0.01) {
                    g.lineStyle(4, 0xffffff, 0.55 * rest);
                    g.beginPath();
                    for (var j = 2; j <= 14; j++) {
                        var uu = j / 16;
                        var xx = cx - m.mitad + 2 + (2 * m.mitad - 4) * uu, yy = m.respaldoY - 26 * Math.sin(uu * Math.PI) + 6;
                        if (j === 2) g.moveTo(xx, yy); else g.lineTo(xx, yy);
                    }
                    g.strokePath();
                    g.lineBetween(cx - m.mitad - 6, AS + 4, cx + m.mitad - 30, AS + 4);
                    var k = suave(rest);
                    var by = m.respaldoY - 34;
                    g.fillStyle(C.rosaOsc, 1);
                    g.fillTriangle(cx, by, cx - 30 * k, by - 16 * k, cx - 30 * k, by + 16 * k);
                    g.fillTriangle(cx, by, cx + 30 * k, by - 16 * k, cx + 30 * k, by + 16 * k);
                    g.fillStyle(0xe64980, 1);
                    g.fillCircle(cx, by, 8 * k);
                    g.fillStyle(C.rosaOsc, 1);
                    g.fillTriangle(cx - 4 * k, by + 4, cx - 16 * k, by + 30 * k, cx - 4 * k, by + 26 * k);
                    g.fillTriangle(cx + 4 * k, by + 4, cx + 16 * k, by + 30 * k, cx + 4 * k, by + 26 * k);
                }
            },

            /** Grosor del cojín según el relleno visible f (0..1) y la compresión. */
            grosor: function (f) { return 8 + 56 * clamp(f, 0, 1.15); },

            /** Altura del borde de arriba del cojín en x (relativo al centro del sillón). */
            arriba: function (L, c, x) {
                var AS = L.sillon.asiento;
                var th = this.grosor(c.f);
                var hw = this.medidas.mitad - 2;
                var u = clamp(x / hw, -1, 1);
                var y = AS - th * (1 - 0.3 * c.squash) - th * 0.22 * (1 - u * u) * (c.f > 0.15 ? 1 : 0.2);
                // Zeus sentado: el centro se hunde y los lados se levantan
                y += th * 0.3 * c.squash * Math.exp(-(x * x) / 4200) - th * 0.12 * c.squash * (u * u);
                // la mano de Zeus aprieta en un punto
                if (c.hundir > 0.01) y += 18 * c.hundir * Math.exp(-((x - c.hundirX) * (x - c.hundirX)) / 500);
                // bultos de algodón que van entrando
                for (var i = 0; i < c.bultos.length; i++) {
                    var b = c.bultos[i];
                    y -= b.a * Math.exp(-((x - b.x) * (x - b.x)) / 900);
                }
                // los toques sobre el cojín lo hacen rebotar
                y -= c.rebote * 8 * (1 - u * u);
                return Math.min(y, AS - 6);
            },

            /** Por dónde entra el relleno (punto del mundo). */
            boca: function (L, c) {
                var AS = L.sillon.asiento;
                var th = this.grosor(c.f) * (1 - 0.3 * c.squash);
                return { x: L.sillon.x + this.medidas.mitad - 34, y: AS - th * 0.55 - 6 };
            },

            /** Zona amplia y tolerante donde se acepta soltar o tocar. */
            zona: function (L, c) {
                var AS = L.sillon.asiento;
                var th = this.grosor(c.f);
                var m = this.medidas;
                return { x0: L.sillon.x - m.mitad - 60, x1: L.sillon.x + m.mitad + 80, y0: AS - th - 120, y1: AS + 40 };
            },

            /**
             * El cojín: funda (con la abertura a la derecha), lunares, arrugas si está vacío, costura y botones
             * de capitoné cuando queda restaurado. c = { f, squash, hundir, hundirX, bultos, rebote, cosido, rest, brilloBoca }
             */
            cuerpo: function (g, L, c, t) {
                var cx = L.sillon.x, AS = L.sillon.asiento;
                var hw = this.medidas.mitad - 2;
                var self = this;
                g.clear();
                var N = 30;
                var top = [];
                for (var i = 0; i <= N; i++) {
                    var x = -hw + 2 * hw * i / N;
                    top.push({ x: cx + x, y: self.arriba(L, c, x) });
                }
                var th = AS - top[N / 2].y;
                var r = Math.min(14, th * 0.45);
                var forma = top.slice();
                forma.push({ x: cx + hw + r * 0.4, y: AS - r }, { x: cx + hw - 4, y: AS });
                forma.push({ x: cx - hw + 4, y: AS }, { x: cx - hw - r * 0.4, y: AS - r });
                // sombra
                g.fillStyle(0x5c3a1a, 0.25);
                g.fillEllipse(cx, AS + 2, 2 * hw + 20, 10);
                // funda
                var tela = c.rest > 0.5 ? 0x4fd1e0 : 0x3bc9db;
                g.fillStyle(0x15aabf, 1);
                g.fillPoints(forma.map(function (p) { return { x: p.x + 2, y: p.y + 4 }; }), true);
                g.fillStyle(tela, 1);
                g.fillPoints(forma, true);
                // luz de arriba
                if (th > 14) {
                    var luz = top.slice(3, N - 2).map(function (p) { return { x: p.x, y: p.y + 5 }; });
                    g.lineStyle(Math.min(8, th * 0.16), 0xc5f6fa, 0.75);
                    g.strokePoints(luz, false);
                }
                // lunares
                g.fillStyle(0xfff3bf, 0.95);
                for (var dx = -hw + 22; dx < hw - 50; dx += 34) {
                    var yt = self.arriba(L, c, dx);
                    for (var dy = yt + 12; dy < AS - 7; dy += 18) {
                        var off = ((Math.round((dy - yt) / 18)) % 2) * 17;
                        if (dx + off < hw - 50) g.fillCircle(cx + dx + off, dy, 3.2);
                    }
                }
                // arrugas de la funda vacía
                var arr = clamp(1 - c.f * 2.2, 0, 1);
                if (arr > 0.02) {
                    g.lineStyle(2, 0x0c8599, 0.8 * arr);
                    for (var k = 0; k < 7; k++) {
                        var ax = cx - hw + 26 + k * 36;
                        var ay = self.arriba(L, c, ax - cx) + 3;
                        g.beginPath();
                        g.moveTo(ax, ay); g.lineTo(ax + 8, ay + 4); g.lineTo(ax + 16, ay + 1);
                        g.strokePath();
                    }
                }
                // borde
                g.lineStyle(3, 0x0b7285, 1);
                g.strokePoints(forma, true);
                // ribete amarillo cuando queda restaurado
                if (c.rest > 0.01) {
                    g.lineStyle(4, C.amarillo, c.rest);
                    g.strokePoints(top, false);
                }
                // abertura de la funda (derecha): hueco oscuro, solapa levantada y cremallera
                var b = self.boca(L, c);
                var abierta = 1 - c.cosido;
                var hx = b.x, hy = b.y;
                var bw = 46, bh = Math.max(8, th * 0.52);
                if (abierta > 0.02) {
                    if (c.brilloBoca > 0.02) {
                        g.fillStyle(0xfff3bf, 0.35 * c.brilloBoca);
                        g.fillEllipse(hx, hy, bw + 46, bh + 40);
                        g.lineStyle(5, 0xffd43b, c.brilloBoca);
                        g.strokeEllipse(hx, hy, bw + 18 + 6 * Math.sin(t / 150), bh + 14);
                    }
                    g.fillStyle(0x0b4f5c, abierta);
                    g.fillEllipse(hx, hy, bw * abierta + 6, bh * (0.4 + 0.6 * abierta));
                    // algodón asomando por dentro cuando ya hay relleno
                    if (c.f > 0.1) {
                        g.fillStyle(0xffffff, abierta);
                        g.fillCircle(hx - 6, hy + bh * 0.12, Math.min(9, bh * 0.3));
                        g.fillCircle(hx + 6, hy + bh * 0.18, Math.min(7, bh * 0.25));
                    }
                    // solapa
                    g.fillStyle(0x66d9e8, abierta);
                    g.fillTriangle(hx - bw / 2 - 2, hy - bh * 0.35, hx + bw / 2 + 4, hy - bh * 0.35, hx + bw * 0.2, hy - bh * 0.35 - 18 * abierta);
                    g.lineStyle(2, 0x0b7285, abierta);
                    g.strokeTriangle(hx - bw / 2 - 2, hy - bh * 0.35, hx + bw / 2 + 4, hy - bh * 0.35, hx + bw * 0.2, hy - bh * 0.35 - 18 * abierta);
                    // dientes de la cremallera
                    g.fillStyle(0xced4da, abierta);
                    for (var z = 0; z < 6; z++) g.fillRect(hx - bw / 2 + 4 + z * 7, hy + bh * 0.32 + (z % 2) * 2, 4, 3);
                }
                // costura mágica: puntadas en cruz que van cerrando la abertura
                if (c.cosido > 0.01) {
                    var nP = 6;
                    g.lineStyle(3, 0xf06595, 1);
                    for (var q = 0; q < nP; q++) {
                        if (q / nP > c.cosido) break;
                        var qx = hx - bw / 2 + 4 + q * (bw / (nP - 1));
                        g.lineBetween(qx - 4, hy - 5, qx + 4, hy + 5);
                        g.lineBetween(qx + 4, hy - 5, qx - 4, hy + 5);
                    }
                }
                // botones de capitoné (acolchado terminado)
                if (c.rest > 0.01) {
                    var k2 = suave(c.rest);
                    [-90, -30, 30].forEach(function (bx) {
                        var by = (self.arriba(L, c, bx) + AS) / 2 - 2;
                        g.lineStyle(2, 0x0b7285, 0.6 * k2);
                        g.lineBetween(cx + bx - 12, by - 6, cx + bx, by);
                        g.lineBetween(cx + bx + 12, by - 6, cx + bx, by);
                        g.lineBetween(cx + bx, by, cx + bx, by + 9);
                        g.fillStyle(C.rosaOsc, 1);
                        g.fillCircle(cx + bx, by, 5 * k2);
                        g.fillStyle(0xffffff, 0.8);
                        g.fillCircle(cx + bx - 1.5, by - 1.5, 1.6 * k2);
                    });
                }
            }
        }
    };

    /** Brillo común detrás de un objeto restaurado. */
    function brilloRest(g, L, rest, t, cy, r) {
        if (rest <= 0.01) return;
        g.fillStyle(0xfff3bf, 0.22 * rest);
        g.fillCircle(L.sillon.x, cy, r + 10 * Math.sin(t / 400));
        g.fillStyle(0xffffff, 0.16 * rest);
        g.fillCircle(L.sillon.x, cy, r * 0.78);
    }

    /** Cartelito cómico que salta (¡TOC!, ¡AUCH!, ¡TAC!). */
    function onomatopeya(sc, texto, x, y, color) {
        var tx = sc.textoToc;
        tx.setText(texto).setColor(color || "#ff922b");
        tx.setPosition(x, y).setAlpha(1).setScale(0.3).setAngle(-10);
        sc.tweens.add({ targets: tx, scale: 1, duration: 260, ease: "Back.easeOut" });
        sc.tweens.add({ targets: tx, alpha: 0, y: y - 40, delay: 900, duration: 400 });
    }

    /** Espera que se corta si la demo se omite. */
    function pausaDemo(sc, ms) { return sc.demoCancelada ? Promise.resolve() : sleep(ms); }

    // ------------------------------------------------------------------ Reto 2: la mesa rústica (frotar con la lija)

    /** Manchas de pintura vieja sobre la mesa: dx desde el centro, y del mundo, y el símbolo que esconden. */
    var MANCHAS = [[-128, 394, "estrella"], [-60, 418, "corazon"], [6, 390, "pez"], [70, 416, "flor"], [132, 396, "luna"], [-4, 426, "x"]];

    function simbolo(g, tipo, x, y, a) {
        g.fillStyle(0xc92a2a, a);
        g.lineStyle(3, 0xc92a2a, a);
        if (tipo === "estrella") {
            var pts = [];
            for (var i = 0; i < 10; i++) { var r = i % 2 ? 5 : 12, an = -Math.PI / 2 + i * Math.PI / 5; pts.push({ x: x + Math.cos(an) * r, y: y + Math.sin(an) * r * 0.7 }); }
            g.fillPoints(pts, true);
        } else if (tipo === "corazon") {
            g.fillCircle(x - 5, y - 3, 6); g.fillCircle(x + 5, y - 3, 6); g.fillTriangle(x - 11, y - 1, x + 11, y - 1, x, y + 10);
        } else if (tipo === "pez") {
            g.fillEllipse(x - 2, y, 20, 10); g.fillTriangle(x + 6, y, x + 14, y - 6, x + 14, y + 6);
        } else if (tipo === "flor") {
            for (var k = 0; k < 5; k++) { var b = k / 5 * Math.PI * 2; g.fillCircle(x + Math.cos(b) * 6, y + Math.sin(b) * 4, 4); }
            g.fillStyle(0xfab005, a); g.fillCircle(x, y, 3);
        } else if (tipo === "luna") {
            g.fillCircle(x, y, 9); g.fillStyle(0xe8b77a, a); g.fillCircle(x + 5, y - 3, 8);
        } else {
            g.lineStyle(5, 0xc92a2a, a); g.lineBetween(x - 10, y - 7, x + 10, y + 7); g.lineBetween(x + 10, y - 7, x - 10, y + 7);
        }
    }

    OBJETOS.mesa = {
        trabajo: "frotar",
        total: function () { return MANCHAS.length; },
        estado: function () {
            return {
                manchas: MANCHAS.map(function (m, i) { return { dx: m[0], y: m[1], tipo: m[2], hp: 1, hecho: false, semilla: 11 + i * 7 }; }),
                lija: { x: 0, y: 0, on: false, vis: 0, rot: 0 }, tSon: 0, barrido: -1
            };
        },
        marco: function (g, L, rest, t) {
            var cx = L.sillon.x, piso = L.piso;
            g.clear();
            g.fillStyle(0x6b4f2a, 0.22);
            g.fillEllipse(cx, piso + 2, 440, 26);
            brilloRest(g, L, rest, t, 410, 250);
            g.fillStyle(C.maderaOsc, 1);
            g.fillRoundedRect(cx - 160, 440, 18, piso - 450, 5);
            g.fillRoundedRect(cx + 142, 440, 18, piso - 450, 5);
            g.fillRect(cx - 176, 520, 352, 10);
            g.fillStyle(C.madera, 1);
            g.fillRoundedRect(cx - 198, 446, 24, piso - 446, 6);
            g.fillRoundedRect(cx + 174, 446, 24, piso - 446, 6);
            g.lineStyle(3, C.maderaOsc, 1);
            g.strokeRoundedRect(cx - 198, 446, 24, piso - 446, 6);
            g.strokeRoundedRect(cx + 174, 446, 24, piso - 446, 6);
            g.fillStyle(0xa8692f, 1);
            g.fillRoundedRect(cx - 206, 432, 412, 22, 6);
            g.lineStyle(3, C.maderaOsc, 1);
            g.strokeRoundedRect(cx - 206, 432, 412, 22, 6);
            var sup = [{ x: cx - 172, y: 368 }, { x: cx + 172, y: 368 }, { x: cx + 206, y: 434 }, { x: cx - 206, y: 434 }];
            g.fillStyle(rest > 0.5 ? 0xf0c48a : C.marronClaro, 1);
            g.fillPoints(sup, true);
            g.lineStyle(2, 0xa8692f, 0.7);
            for (var i = 0; i < 5; i++) {
                var yy = 376 + i * 12, k = (yy - 368) / 66;
                var x0 = cx - 172 - 34 * k + 10, x1 = cx + 172 + 34 * k - 10;
                g.beginPath();
                for (var s = 0; s <= 10; s++) {
                    var xx = lerp(x0, x1, s / 10), y2 = yy + Math.sin(s * 1.3 + i) * 2;
                    if (s === 0) g.moveTo(xx, y2); else g.lineTo(xx, y2);
                }
                g.strokePath();
            }
            g.lineStyle(3, C.maderaOsc, 1);
            g.strokePoints(sup, true);
            if (rest > 0.01) {
                g.lineStyle(4, 0xffffff, 0.5 * rest);
                g.lineBetween(cx - 160, 374, cx + 150, 374);
            }
        },
        cuerpo: function (g, L, c, t) {
            var cx = L.sillon.x;
            g.clear();
            // símbolos que aparecen al quitar la pintura
            c.manchas.forEach(function (m) {
                if (m.hp < 1) simbolo(g, m.tipo, cx + m.dx, m.y, clamp((1 - m.hp) * 1.4, 0, 1));
            });
            // el mapa del tesoro completo cuando la mesa queda restaurada
            if (c.rest > 0.01) {
                g.fillStyle(0xc92a2a, 0.8 * c.rest);
                for (var i = 0; i < c.manchas.length - 1; i++) {
                    var a = c.manchas[i], b = c.manchas[i + 1];
                    for (var d = 0.25; d < 0.8; d += 0.12) g.fillCircle(cx + lerp(a.dx, b.dx, d), lerp(a.y, b.y, d), 2.2);
                }
            }
            // pintura vieja descascarada y astillas
            c.manchas.forEach(function (m) {
                if (m.hp <= 0) return;
                var rnd = prng(m.semilla);
                var k = 0.55 + 0.45 * m.hp;
                var pts = [];
                for (var j = 0; j < 12; j++) {
                    var an = j / 12 * Math.PI * 2, rr = (24 + rnd() * 10) * k;
                    pts.push({ x: cx + m.dx + Math.cos(an) * rr, y: m.y + Math.sin(an) * rr * 0.55 });
                }
                g.fillStyle(0x7d9a8f, 0.95 * Math.min(1, m.hp * 1.6));
                g.fillPoints(pts, true);
                g.fillStyle(0xa9c2b8, 0.9 * Math.min(1, m.hp * 1.6));
                g.fillEllipse(cx + m.dx - 6 * k, m.y - 4 * k, 18 * k, 7 * k);
                g.lineStyle(2, 0x5c3a1a, 0.9 * m.hp);
                for (var q = 0; q < 3; q++) {
                    var sx = cx + m.dx + (rnd() - 0.5) * 40 * k, sy = m.y + (rnd() - 0.5) * 14 * k;
                    g.lineBetween(sx, sy, sx + 9, sy - 4);
                }
            });
            // destello que barre la mesa terminada
            if (c.barrido > -1) {
                var bx = cx - 220 + 440 * c.barrido;
                var banda = recortar([{ x: bx - 20, y: 436 }, { x: bx + 10, y: 366 }, { x: bx + 40, y: 366 }, { x: bx + 10, y: 436 }], cx - 206, 366, cx + 206, 436);
                if (banda.length > 2) { g.fillStyle(0xffffff, 0.6); g.fillPoints(banda, true); }
            }
            // la lija: en la esquina de la mesa o en la mano del niño
            var l = c.lija;
            if (c.equipado || l.vis > 0.01) {
                var lx = l.on ? l.x : cx + 160, ly = l.on ? l.y : 384;
                g.save();
                g.translateCanvas(lx, ly);
                g.rotateCanvas(l.rot);
                g.scaleCanvas(0.72, 0.72);
                DIBUJO.lija(g, 90, 64, t, { temblor: l.on ? 1.5 : 0, friccion: l.on ? 0.8 : 0 });
                g.restore();
            }
        },
        actualizar: function (sc, dt) {
            var l = sc.cojin.lija;
            l.vis += ((sc.cojin.equipado ? 1 : 0) - l.vis) * Math.min(1, dt * 6);
            if (!l.on) l.rot *= 0.9;
        },
        zona: function (L) { return { x0: L.sillon.x - 240, x1: L.sillon.x + 240, y0: 320, y1: 470 }; },
        boca: function (L) { return { x: L.sillon.x, y: 400 }; },
        bajar: function (sc, x, y) {
            var l = sc.cojin.lija;
            l.on = true; l.x = x; l.y = y;
            this.mover(sc, x + 0.01, y);
        },
        mover: function (sc, x, y) {
            var c = sc.cojin, l = c.lija, cx = sc.L.sillon.x;
            var dx = x - l.x, dy = y - l.y;
            var d = Math.hypot(dx, dy);
            l.x = x; l.y = y;
            l.rot = clamp(dx / 40, -0.4, 0.4);
            if (!l.on || d < 0.5) return;
            var frota = false;
            c.manchas.forEach(function (m) {
                if (m.hecho || Math.hypot(x - (cx + m.dx), (y - m.y) * 1.4) > 62) return;
                frota = true;
                m.hp -= Math.min(d, 40) / 230;
                if (Math.random() < 0.5) sc.motas(x, y + 6, 2, { tex: "punto", tint: 0x9cb3a9, v: 70, sube: 10, g: 240, s0: 0.5, s1: 0.2, vida: 600 });
                if (m.hp <= 0) {
                    m.hp = 0;
                    m.hecho = true;
                    sc.motas(cx + m.dx, m.y, 7, { tex: "chispa", tint: 0xffd43b, v: 70, sube: 30, s0: 0.35, vida: 800, giro: 3 });
                    sonar("brillo");
                    sc.contar();
                }
            });
            if (frota && sc.t - c.tSon > 170) {
                c.tSon = sc.t;
                sonar("pulir");
                sc.motas(x, y + 8, 3, { tex: "punto", tint: 0xd9a066, v: 60, sube: 10, g: 220, s0: 0.45, s1: 0.15, vida: 600 });
                vibrar([6]);
            }
        },
        subir: function (sc) { sc.cojin.lija.on = false; },
        tocarVacio: function (sc, x, y) {
            sonar("rasp");
            sc.motas(x, y, 4, { tex: "punto", tint: 0x5c3a1a, v: 60, g: 200, s0: 0.4, vida: 500 });
        },
        /** Zoe pasa la mano y se pincha con una astilla: ¡AUCH! */
        intro: function (sc) {
            var cx = sc.L.sillon.x;
            sonar("rasp");
            sc.motas(cx - 60, 410, 10, { tex: "punto", tint: 0x5c3a1a, v: 90, sube: 30, g: 220, s0: 0.5, s1: 0.2, vida: 700 });
            onomatopeya(sc, "¡AUCH!", cx - 40, 320, "#e8590c");
            sc.cameras.main.shake(200, 0.004);
            return sleep(900);
        },
        /** El niño ya tiene la lija: la mano frota la primera mancha (sin contar). */
        demo: function (sc, mano) {
            var c = sc.cojin, l = c.lija, cx = sc.L.sillon.x;
            var m = c.manchas[2];
            var o = { u: 0 };
            l.on = true;
            return sc.animar({
                targets: o, u: 1, duration: 2000, ease: "Linear",
                onUpdate: function () {
                    if (sc.demoCancelada) return;
                    var x = cx + m.dx + Math.sin(o.u * Math.PI * 6) * 40, y = m.y + Math.sin(o.u * Math.PI * 3) * 6;
                    l.rot = Math.cos(o.u * Math.PI * 6) * 0.3;
                    l.x = x; l.y = y;
                    mano(x, y + 12, "presiona");
                    if (Math.random() < 0.3) { sc.motas(x, y + 6, 2, { tex: "punto", tint: 0xd9a066, v: 50, g: 220, s0: 0.4, vida: 500 }); sonar("pulir"); }
                }
            }).then(function () { l.on = false; });
        },
        /** La mesa brilla y el mapa del tesoro se une. */
        final: function (sc) {
            var c = sc.cojin, cx = sc.L.sillon.x;
            c.barrido = 0;
            sonar("brillo");
            return sc.animar({ targets: c, barrido: 1, duration: 1100, ease: "Sine.easeInOut" }).then(function () {
                c.barrido = -1;
                var x = c.manchas[c.manchas.length - 1];
                sc.motas(cx + x.dx, x.y, 14, { tex: "chispa", tint: 0xffd43b, v: 90, sube: 40, s0: 0.4, vida: 1000, giro: 3 });
                sonar("acierto");
                return sleep(700);
            });
        },
        autoPaso: function (sc) {
            var c = sc.cojin, cx = sc.L.sillon.x;
            var m = c.manchas.filter(function (q) { return !q.hecho; })[0];
            if (!m) return;
            this.bajar(sc, cx + m.dx - 30, m.y);
            for (var i = 0; i < 12; i++) this.mover(sc, cx + m.dx + (i % 2 ? 30 : -30), m.y);
            this.subir(sc);
        }
    };

    // ------------------------------------------------------------------ Reto 3: el tobogán de canicas (trazar con metal)

    var TRAMOS = 60;

    function puntoRampa(L, u) {
        var cx = L.sillon.x;
        var p0 = { x: cx - 168, y: 270 }, p1 = { x: cx - 30, y: 262 }, p2 = { x: cx + 10, y: 474 }, p3 = { x: cx + 158, y: 476 };
        var v = 1 - u;
        return {
            x: v * v * v * p0.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * p3.x,
            y: v * v * v * p0.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * p3.y
        };
    }

    function puntosRampa(L) {
        var pts = [];
        for (var i = 0; i <= TRAMOS; i++) pts.push(puntoRampa(L, i / TRAMOS));
        return pts;
    }

    OBJETOS.tobogan = {
        trabajo: "trazar",
        total: function () { return 6; },
        estado: function () { return { cubierto: 0, canica: 0, trazo: 0, on: false, tSon: 0, vaso: 0 }; },
        marco: function (g, L, rest, t) {
            var cx = L.sillon.x, piso = L.piso;
            g.clear();
            g.fillStyle(0x6b4f2a, 0.2);
            g.fillEllipse(cx, piso + 2, 460, 24);
            brilloRest(g, L, rest, t, 380, 250);
            // torre de bloques con escalerita (arriba empieza la rampa)
            var colores = [0x74c0fc, 0xffa8a8, 0xffe066, 0x8ce99a];
            for (var i = 0; i < 4; i++) {
                var y0 = piso - (i + 1) * 74;
                g.fillStyle(colores[i], 1);
                g.fillRoundedRect(cx - 222, y0, 64, 72, 8);
                g.lineStyle(3, 0x495057, 0.4);
                g.strokeRoundedRect(cx - 222, y0, 64, 72, 8);
            }
            g.lineStyle(4, C.maderaOsc, 1);
            g.lineBetween(cx - 236, 290, cx - 236, piso);
            for (var e = 0; e < 8; e++) g.lineBetween(cx - 244, 300 + e * 34, cx - 228, 300 + e * 34);
            // patas de la rampa
            [0.35, 0.62, 0.85].forEach(function (u) {
                var p = puntoRampa(L, u);
                g.fillStyle(C.madera, 1);
                g.fillRoundedRect(p.x - 7, p.y + 10, 14, piso - p.y - 10, 4);
                g.lineStyle(2, C.maderaOsc, 1);
                g.strokeRoundedRect(p.x - 7, p.y + 10, 14, piso - p.y - 10, 4);
            });
            // vaso donde caen las canicas
            var fin = puntoRampa(L, 1);
            g.fillStyle(0xe7f5ff, 0.9);
            g.fillRoundedRect(fin.x + 14, fin.y - 4, 54, 64, 10);
            g.lineStyle(3, 0x74c0fc, 1);
            g.strokeRoundedRect(fin.x + 14, fin.y - 4, 54, 64, 10);
            g.fillStyle(0xffffff, 0.6);
            g.fillRect(fin.x + 22, fin.y + 4, 5, 46);
        },
        cuerpo: function (g, L, c, t) {
            var pts = puntosRampa(L);
            var n = Math.round(c.cubierto);
            g.clear();
            g.lineStyle(28, 0x343a40, 0.18);
            g.strokePoints(pts.map(function (p) { return { x: p.x + 4, y: p.y + 8 }; }), false);
            // rampa rugosa (madera vieja con bultos y grietas)
            g.lineStyle(24, 0xa0724a, 1);
            g.strokePoints(pts, false);
            g.lineStyle(3, 0x6b4220, 0.9);
            g.strokePoints(pts.map(function (p) { return { x: p.x, y: p.y + 10 }; }), false);
            for (var i = 2; i < TRAMOS; i += 4) {
                var p = pts[i];
                g.fillStyle(0x6b4220, 1);
                g.fillCircle(p.x + (i % 8 ? 4 : -4), p.y - 4, 3.5);
                if (i % 12 === 2) { g.lineStyle(2, 0x5c3a1a, 1); g.lineBetween(p.x - 6, p.y - 6, p.x + 6, p.y + 4); }
            }
            // lámina de metal trazada por el niño (y el trazo fantasma de la demo)
            var trazo = Math.max(n, Math.round(c.trazo));
            if (trazo > 0) {
                var tramo = pts.slice(0, trazo + 1);
                var alfa = n > 0 ? 1 : 0.55;
                g.lineStyle(24, 0xadb5bd, alfa);
                g.strokePoints(tramo, false);
                g.lineStyle(8, 0xf1f3f5, 0.9 * alfa);
                g.strokePoints(tramo.map(function (p) { return { x: p.x, y: p.y - 6 }; }), false);
                if (n > 4) {
                    var k = Math.floor((t / 30) % n);
                    var a = pts[k], b = pts[Math.min(n, k + 3)];
                    g.lineStyle(10, 0xffffff, 0.9);
                    g.lineBetween(a.x, a.y - 4, b.x, b.y - 4);
                }
            }
            // pista: por dónde seguir
            if (c.equipado && n < TRAMOS && !c.on) {
                var sig = pts[Math.min(TRAMOS, n + 3)];
                g.lineStyle(5, 0xffd43b, 0.6 + 0.4 * Math.sin(t / 160));
                g.strokeCircle(sig.x, sig.y, 22 + 4 * Math.sin(t / 160));
                g.fillStyle(0xffd43b, 0.8);
                for (var q = 1; q <= 4; q++) {
                    var pp = pts[Math.min(TRAMOS, n + 3 + q * 5)];
                    g.fillCircle(pp.x, pp.y - 2, 4);
                }
            }
            // la canica
            var pc = puntoRampa(L, clamp(c.canica, 0, 1));
            var cy = pc.y - 16 + (c.vaso > 0 ? c.vaso * 40 : 0);
            var cxm = pc.x + (c.vaso > 0 ? c.vaso * 30 : 0);
            g.fillStyle(0x1c7ed6, 1);
            g.fillCircle(cxm, cy, 12);
            g.fillStyle(0x74c0fc, 1);
            g.fillCircle(cxm - 2, cy - 2, 8);
            g.fillStyle(0xffffff, 0.9);
            g.fillCircle(cxm - 4, cy - 5, 3);
        },
        zona: function (L) { return { x0: L.sillon.x - 230, x1: L.sillon.x + 230, y0: 220, y1: 510 }; },
        boca: function (L) { return puntoRampa(L, 0.06); },
        bajar: function (sc, x, y) { sc.cojin.on = true; this.mover(sc, x, y); },
        mover: function (sc, x, y) {
            var c = sc.cojin;
            if (!c.on) return;
            var pts = puntosRampa(sc.L);
            var n = Math.round(c.cubierto), mejor = -1, dmin = 52;
            for (var k = n; k <= Math.min(TRAMOS, n + 9); k++) {
                var d = Math.hypot(x - pts[k].x, y - pts[k].y);
                if (d < dmin) { dmin = d; mejor = k; }
            }
            if (mejor <= n) return;
            if (mejor >= TRAMOS - 2) mejor = TRAMOS;
            c.cubierto = mejor;
            sc.particula("chispa", pts[mejor].x, pts[mejor].y - 6, { vida: 500, s0: 0.1, s1: 0.6, tint: 0xffffff, giro: 3 });
            if (sc.t - c.tSon > 200) { c.tSon = sc.t; sonar("material:metal"); vibrar([6]); }
            var meta = Math.floor(mejor / TRAMOS * sc.relleno.total + 1e-6);
            var guarda = 0;
            while (sc.relleno.hechos + sc.relleno.enCamino < meta && !sc.relleno.lleno && guarda++ < 10) sc.contar();
        },
        subir: function (sc) { sc.cojin.on = false; },
        tocarVacio: function (sc, x, y) {
            sonar("material:piedra");
            sc.onda(x, y, 0.5);
        },
        /** La canica baja, choca con los bultos (tac, tac) y se queda atascada. */
        intro: function (sc) {
            var c = sc.cojin;
            var p = puntoRampa(sc.L, 0.38);
            setTimeout(function () { sonar("material:piedra"); }, 500);
            setTimeout(function () { sonar("material:piedra"); }, 850);
            return sc.animar({ targets: c, canica: 0.38, duration: 1100, ease: "Bounce.easeOut" }).then(function () {
                onomatopeya(sc, "¡TAC!", p.x + 40, p.y - 70, "#e8590c");
                sc.amb.robotMira = p.x;
                return sleep(700);
            });
        },
        /** La mano traza el comienzo de la rampa (trazo fantasma, sin contar). */
        demo: function (sc, mano) {
            var c = sc.cojin;
            return sc.animar({
                targets: c, trazo: 18, duration: 1800, ease: "Linear",
                onUpdate: function () {
                    if (sc.demoCancelada) return;
                    var p = puntoRampa(sc.L, c.trazo / TRAMOS);
                    mano(p.x, p.y + 6, "presiona");
                }
            }).then(function () { return pausaDemo(sc, 300); }).then(function () { c.trazo = 0; });
        },
        /** La canica baja por el metal liso hasta el vaso: ¡clin! */
        final: function (sc) {
            var c = sc.cojin;
            sonar("fiu");
            return sc.animar({
                targets: c, canica: 1, duration: 1200, ease: "Quad.easeIn",
                onUpdate: function () {
                    var p = puntoRampa(sc.L, c.canica);
                    if (Math.random() < 0.5) sc.particula("chispa", p.x, p.y - 16, { vida: 500, s0: 0.1, s1: 0.5, tint: 0x99e9f2, giro: 3 });
                }
            }).then(function () {
                return sc.animar({ targets: c, vaso: 1, duration: 300, ease: "Quad.easeIn" });
            }).then(function () {
                var p = puntoRampa(sc.L, 1);
                sonar("material:metal");
                sc.motas(p.x + 40, p.y + 10, 14, { tex: "chispa", tint: 0xffd43b, v: 90, sube: 40, s0: 0.4, vida: 1000, giro: 3 });
                sc.amb.robotSalto = 1;
                return sleep(700);
            });
        },
        autoPaso: function (sc) {
            var c = sc.cojin;
            var pts = puntosRampa(sc.L);
            var n = Math.round(c.cubierto);
            this.bajar(sc, pts[n].x, pts[n].y);
            for (var k = n + 2; k <= Math.min(TRAMOS, n + 11); k += 2) this.mover(sc, pts[k].x, pts[k].y);
            this.subir(sc);
        }
    };

    // ------------------------------------------------------------------ Reto 4: el puente de juguete (martillar madera)

    var RANURAS = 6, FALTAN = [1, 3, 4];

    function ranuraX(L, i) { return L.sillon.x - 165 + i * 55; }

    OBJETOS.puente = {
        trabajo: "martillar",
        total: function () { return FALTAN.length * 2; },
        estado: function () {
            return {
                tablas: FALTAN.map(function (i) { return { i: i, puesta: 0, clavos: [0, 0] }; }),
                martillo: null, carro: -205, rueda: 0, inclina: 0
            };
        },
        marco: function (g, L, rest, t) {
            var cx = L.sillon.x, piso = L.piso;
            g.clear();
            brilloRest(g, L, rest, t, 420, 250);
            // río de juguete
            g.fillStyle(0x74c0fc, 1);
            g.fillRoundedRect(cx - 170, 512, 340, piso - 512, 12);
            g.lineStyle(3, 0xd0ebff, 0.9);
            for (var w = 0; w < 3; w++) {
                g.beginPath();
                for (var s = 0; s <= 12; s++) {
                    var xx = cx - 150 + s * 25, yy = 526 + w * 13 + Math.sin(s + w + t / 400) * 3;
                    if (s === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
                }
                g.strokePath();
            }
            // torres de bloques a cada lado
            [-1, 1].forEach(function (lado) {
                var x0 = cx + lado * 200 - 34;
                [[0xffa8a8, 0], [0xffe066, 1], [0x8ce99a, 2]].forEach(function (b) {
                    var y0 = piso - (b[1] + 1) * 44;
                    g.fillStyle(b[0], 1);
                    g.fillRoundedRect(x0, y0, 68, 42, 7);
                    g.lineStyle(3, 0x495057, 0.35);
                    g.strokeRoundedRect(x0, y0, 68, 42, 7);
                });
            });
            // barandas de cuerda
            g.lineStyle(3, C.maderaOsc, 1);
            for (var p = 0; p <= RANURAS; p++) {
                var px = cx - 165 + p * 55;
                g.lineBetween(px, 432, px, 404);
            }
            g.lineStyle(3, 0xc98b4f, 1);
            g.beginPath();
            for (var q = 0; q <= 20; q++) {
                var x = cx - 200 + q * 20, y = 404 + Math.sin(q / 20 * Math.PI) * 10;
                if (q === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokePath();
        },
        cuerpo: function (g, L, c, t) {
            var cx = L.sillon.x;
            g.clear();
            for (var i = 0; i < RANURAS; i++) {
                var x0 = ranuraX(L, i) + 2;
                var tb = null;
                for (var k = 0; k < c.tablas.length; k++) if (c.tablas[k].i === i) tb = c.tablas[k];
                if (!tb) {
                    g.fillStyle(0xa8692f, 1);
                    g.fillRoundedRect(x0, 432, 51, 16, 4);
                    g.lineStyle(2, C.maderaOsc, 1);
                    g.strokeRoundedRect(x0, 432, 51, 16, 4);
                    continue;
                }
                if (tb.puesta <= 0.01) {
                    // hueco: se ven los bordes rotos
                    g.lineStyle(3, C.maderaOsc, 0.7);
                    g.lineBetween(x0, 440, x0 + 8, 444);
                    g.lineBetween(x0 + 51, 440, x0 + 43, 444);
                    if (c.equipado === false && Math.sin(t / 200) > 0) { g.lineStyle(3, 0xffd43b, 0.5); g.strokeRoundedRect(x0, 432, 51, 16, 4); }
                    continue;
                }
                var yy = 432 - (1 - tb.puesta) * 130;
                g.fillStyle(C.marronClaro, tb.puesta);
                g.fillRoundedRect(x0, yy, 51, 16, 4);
                g.lineStyle(2, C.maderaOsc, tb.puesta);
                g.strokeRoundedRect(x0, yy, 51, 16, 4);
                g.lineStyle(1.5, 0xa8692f, tb.puesta);
                g.lineBetween(x0 + 4, yy + 6, x0 + 46, yy + 7);
                if (tb.puesta < 1) continue;
                tb.clavos.forEach(function (golpes, j) {
                    var nx = x0 + (j ? 40 : 11), alto = 14 * (1 - golpes / 2);
                    if (golpes < 2 && c.equipado) {
                        g.lineStyle(3, 0xffd43b, 0.5 + 0.5 * Math.sin(t / 150 + j));
                        g.strokeCircle(nx, 432 - alto / 2, 14);
                    }
                    g.fillStyle(0x868e96, 1);
                    g.fillRect(nx - 2, 432 - alto, 4, alto + 2);
                    g.fillStyle(0xadb5bd, 1);
                    g.fillEllipse(nx, 432 - alto, 12, 5);
                });
            }
            // martillo que golpea
            var m = c.martillo;
            if (m) {
                var u = (t - m.t0) / 260;
                if (u > 1) c.martillo = null;
                else {
                    var ang = u < 0.5 ? lerp(-1.1, 0.15, u * 2) : lerp(0.15, -0.6, (u - 0.5) * 2);
                    g.save();
                    g.translateCanvas(m.x + 46, m.y - 10);
                    g.rotateCanvas(ang);
                    g.fillStyle(0xc98b4f, 1);
                    g.fillRoundedRect(-4, -4, 8, 54, 3);
                    g.fillStyle(0x495057, 1);
                    g.fillRoundedRect(-58, -12, 40, 20, 4);
                    g.fillRoundedRect(-22, -8, 22, 12, 3);
                    g.restore();
                }
            }
            // el carrito de juguete
            g.save();
            g.translateCanvas(cx + c.carro, 432);
            g.rotateCanvas(c.inclina);
            g.fillStyle(0xfa5252, 1);
            g.fillRoundedRect(-30, -26, 60, 18, 6);
            g.fillStyle(0xff8787, 1);
            g.fillRoundedRect(-16, -40, 30, 16, 6);
            g.fillStyle(0xd0ebff, 1);
            g.fillRoundedRect(-11, -36, 20, 9, 3);
            [-17, 17].forEach(function (wx) {
                g.fillStyle(0x212529, 1);
                g.fillCircle(wx, -7, 8);
                g.fillStyle(0xadb5bd, 1);
                g.fillCircle(wx, -7, 3);
                g.lineStyle(2, 0xadb5bd, 1);
                g.lineBetween(wx, -7, wx + Math.cos(c.rueda) * 6, -7 + Math.sin(c.rueda) * 6);
            });
            g.restore();
        },
        zona: function (L) { return { x0: L.sillon.x - 240, x1: L.sillon.x + 240, y0: 360, y1: 480 }; },
        boca: function (L) { return { x: L.sillon.x, y: 440 }; },
        /** Las tres tablas caen en su hueco una tras otra. */
        equipar: function (sc) {
            var c = sc.cojin;
            return Promise.all(c.tablas.map(function (tb, k) {
                return sleep(k * 280).then(function () {
                    return sc.animar({ targets: tb, puesta: 1, duration: 380, ease: "Bounce.easeOut" }).then(function () {
                        sonar("material:madera");
                        sc.motas(ranuraX(sc.L, tb.i) + 27, 440, 4, { tex: "punto", tint: 0xd9a066, v: 60, g: 200, s0: 0.4, vida: 500 });
                    });
                });
            }));
        },
        clavoEn: function (sc, x, y) {
            var c = sc.cojin, mejor = null, dmin = 40;
            c.tablas.forEach(function (tb) {
                if (tb.puesta < 1) return;
                tb.clavos.forEach(function (golpes, j) {
                    if (golpes >= 2) return;
                    var nx = ranuraX(sc.L, tb.i) + 2 + (j ? 40 : 11);
                    var d = Math.hypot(x - nx, (y - 428) * 0.7);
                    if (d < dmin) { dmin = d; mejor = { tb: tb, j: j, x: nx }; }
                });
            });
            return mejor;
        },
        bajar: function (sc, x, y) {
            var c = sc.cojin;
            var cl = this.clavoEn(sc, x, y);
            if (!cl) { sc.motas(x, y, 2, { tex: "chispa", tint: 0xffd43b, v: 30, s0: 0.2, vida: 400 }); return; }
            cl.tb.clavos[cl.j]++;
            c.martillo = { x: cl.x, y: 426, t0: sc.t };
            sonar("material:madera");
            vibrar([18]);
            sc.motas(cl.x, 430, 4, { tex: "punto", tint: 0xd9a066, v: 60, sube: 20, g: 220, s0: 0.4, vida: 500 });
            sc.onda(cl.x, 432, 0.4);
            if (cl.tb.clavos[cl.j] >= 2) {
                sc.motas(cl.x, 426, 6, { tex: "chispa", tint: 0xffd43b, v: 60, sube: 30, s0: 0.35, vida: 700, giro: 3 });
                sonar("brillo");
                sc.contar();
            }
        },
        mover: function () { },
        subir: function () { },
        tocarVacio: function (sc, x, y) {
            sonar("rebote");
            sc.motas(x, y, 3, { tex: "chispa", tint: 0xffd43b, v: 40, s0: 0.3, vida: 500 });
        },
        /** El carrito llega, la rueda se cae en el hueco y retrocede. */
        intro: function (sc) {
            var c = sc.cojin;
            var avanzar = function (dest, ms) {
                return sc.animar({ targets: c, carro: dest, duration: ms, ease: "Sine.easeInOut", onUpdate: function () { c.rueda += 0.3; } });
            };
            sonar("robot");
            return avanzar(-118, 900).then(function () {
                sonar("rebote");
                onomatopeya(sc, "¡UPS!", sc.L.sillon.x - 90, 340, "#e8590c");
                return sc.animar({ targets: c, inclina: 0.35, duration: 220, ease: "Quad.easeOut", yoyo: true });
            }).then(function () { c.inclina = 0; return avanzar(-205, 700); });
        },
        /** La mano martilla un clavo dos veces (sin contar). */
        demo: function (sc, mano) {
            var c = sc.cojin;
            var tb = c.tablas[0];
            var nx = ranuraX(sc.L, tb.i) + 13;
            var golpe = function () {
                if (sc.demoCancelada) return Promise.resolve();
                mano(nx, 430, "presiona");
                c.martillo = { x: nx, y: 426, t0: sc.t };
                sonar("material:madera");
                return sleep(500).then(function () { if (!sc.demoCancelada) mano(nx, 410, "viaja"); return pausaDemo(sc, 300); });
            };
            mano(nx, 400, "aparece");
            return pausaDemo(sc, 400).then(golpe).then(golpe);
        },
        /** El carrito cruza el puente arreglado: ¡pip, pip! */
        final: function (sc) {
            var c = sc.cojin;
            sonar("robot");
            return sc.animar({
                targets: c, carro: 205, duration: 1800, ease: "Sine.easeInOut",
                onUpdate: function () {
                    c.rueda += 0.35;
                    if (Math.random() < 0.3) sc.particula("chispa", sc.L.sillon.x + c.carro - 30, 420, { vida: 500, s0: 0.1, s1: 0.5, tint: 0xffd43b, giro: 3 });
                }
            }).then(function () {
                sonar("acierto");
                sc.amb.robotSalto = 1;
                sc.motas(sc.L.sillon.x + 205, 400, 12, { tex: "chispa", tint: 0xf783ac, v: 80, sube: 40, s0: 0.35, vida: 900, giro: 3 });
                return sleep(600);
            });
        },
        autoPaso: function (sc) {
            var c = sc.cojin;
            for (var k = 0; k < c.tablas.length; k++) {
                var tb = c.tablas[k];
                for (var j = 0; j < 2; j++) {
                    if (tb.clavos[j] < 2 && tb.puesta >= 1) {
                        var nx = ranuraX(sc.L, tb.i) + 2 + (j ? 40 : 11);
                        this.bajar(sc, nx, 428);
                        this.bajar(sc, nx, 428);
                        return;
                    }
                }
            }
        }
    };

    // ------------------------------------------------------------------ distribución

    function calcularLayout(w) {
        var L = { W: w, H: H, piso: 566 };
        L.zoeX = clamp(w * 0.075, 72, 120);
        L.zeusX = w - clamp(w * 0.075, 72, 120);
        var pw = clamp(w * 0.16, 168, 214);
        L.prueba = { x: L.zoeX + 82 + pw / 2, w: pw, mesaY: 474 };
        var izq = L.prueba.x + pw / 2 + 26, der = L.zeusX - 82;
        var esp = der - izq;
        var sillonX = izq + Math.min(esp, 380) / 2 + Math.max(0, esp - 380) * 0.28;
        L.sillon = { x: sillonX, asiento: 484 };
        var sDer = sillonX + 200;
        L.diag = der - sDer > 118 ? { x: (sDer + der) / 2, y: 286, w: Math.min(176, der - sDer - 16), h: 112 } : null;
        // cinta: deja libre la esquina de abajo a la derecha (accesibilidad y volumen miden ~160 px de pantalla)
        var x0 = 22, x1 = w - clamp(168 / escalaPantalla, 168, 340);
        var slot = (x1 - x0) / 5;
        var tw = Math.min(176, slot - 14);
        L.bandejas = [];
        for (var i = 0; i < 5; i++) L.bandejas.push({ x: x0 + slot * (i + 0.5), y: 648, w: tw, h: 118 });
        L.lamparas = [{ x: w * 0.2, y: 118 }, { x: w * 0.8, y: 118 }];
        L.frascos = { x: L.prueba.x, y: 266, w: Math.min(pw + 40, 250) };
        return L;
    }

    // ------------------------------------------------------------------ la escena

    function hacerTexturas(s) {
        var g = s.make.graphics({ x: 0, y: 0 }, false);
        g.fillStyle(0xffffff, 0.35); g.fillCircle(16, 16, 15);
        g.fillStyle(0xffffff, 0.7); g.fillCircle(16, 16, 10);
        g.fillStyle(0xffffff, 1); g.fillCircle(16, 16, 6);
        g.generateTexture("mota", 32, 32);
        g.clear();
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(16, 0, 19, 13, 13, 13); g.fillTriangle(16, 32, 19, 19, 13, 19);
        g.fillTriangle(0, 16, 13, 13, 13, 19); g.fillTriangle(32, 16, 19, 13, 19, 19);
        g.fillCircle(16, 16, 4);
        g.generateTexture("chispa", 32, 32);
        g.clear();
        g.fillStyle(0xffffff, 1); g.fillCircle(6, 6, 5);
        g.generateTexture("punto", 12, 12);
        g.clear();
        g.lineStyle(2, 0xffffff, 1);
        g.beginPath(); g.moveTo(2, 10); g.lineTo(9, 5); g.lineTo(17, 8); g.lineTo(24, 3); g.strokePath();
        g.generateTexture("fibra", 26, 14);
        g.destroy();
    }

    var EscenaTaller = function () { Phaser.Scene.call(this, { key: "EscenaTaller" }); };
    EscenaTaller.prototype = Object.create(Phaser.Scene.prototype);
    EscenaTaller.prototype.constructor = EscenaTaller;

    var P = EscenaTaller.prototype;

    P.create = function () {
        escena = this;
        this.t = 0;
        this.L = calcularLayout(W);
        this.estado = "presentacion-taller";
        this.entradaOn = false;
        this.tQuieto = 0;
        this.ayudas = 0;
        this.ayudaAuto = true;
        this.pausado = false;
        this.descubierto = false;
        this.seleccion = null;
        this.vistos = {};
        this.probados = {};
        this.iniciarReto();
        this.prueba = { id: null, alto: 0, p: {}, reaccionT: 0, foco: 0, luz: 0 };
        this.amb = { lampara: [0, 0], lamparaBase: 0, frasco: {}, engranaje: 0.2, engranajeObj: 0.2, banderin: 0.3, banderinObj: 0.3, robotMira: null, robotSalto: 0, diag: null, diagT: 0, pulso: 0, fiesta: false, tubos: 1 };
        this.particulas = [];
        this.vuelos = [];
        this.foco = { on: 0, obj: 0 };
        this.pistaId = null;
        this.puntero = null;
        this.hover = null;
        hacerTexturas(this);

        this.capas = {
            fondo: this.add.graphics().setDepth(0),
            deco: this.add.graphics().setDepth(2),
            banderines: this.add.graphics().setDepth(3),
            lamparas: this.add.graphics().setDepth(4),
            frascos: this.add.graphics().setDepth(5),
            diag: this.add.graphics().setDepth(5),
            robots: this.add.graphics().setDepth(6),
            sillon: this.add.graphics().setDepth(10),
            cojin: this.add.graphics().setDepth(11),
            indicador: this.add.graphics().setDepth(12),
            mesa: this.add.graphics().setDepth(10),
            bloque: this.add.graphics().setDepth(11),
            lupa: this.add.graphics().setDepth(12),
            cinta: this.add.graphics().setDepth(20),
            efectos: this.add.graphics().setDepth(40),
            guia: this.add.graphics().setDepth(41),
            foco: this.add.graphics().setDepth(60)
        };
        this.engranajes = [];
        var self = this;
        this.bandejas = [];
        this.crearBandejas();
        this.textoIndicador = this.add.text(0, 0, reto.indicador || "RELLENANDO", {
            fontFamily: FUENTE, fontSize: "14px", fontStyle: "bold", color: "#8d5a2b"
        }).setOrigin(0.5).setDepth(13);
        this.textoPrueba = this.add.text(0, 0, "PANEL DE PRUEBA", {
            fontFamily: FUENTE, fontSize: "15px", fontStyle: "bold", color: "#ffffff"
        }).setOrigin(0.5).setDepth(9);
        this.chipPrueba = this.add.text(0, 0, "", {
            fontFamily: FUENTE, fontSize: "17px", fontStyle: "bold", color: "#2b2a5c",
            backgroundColor: "#fff3bf", padding: { x: 10, y: 5 }
        }).setOrigin(0.5).setDepth(46).setAlpha(0);
        this.textoDiag = this.add.text(0, 0, "DIAGNÓSTICO", {
            fontFamily: FUENTE, fontSize: "12px", fontStyle: "bold", color: "#c5f6fa"
        }).setOrigin(0.5).setDepth(6);
        this.textoToc = this.add.text(0, 0, "¡TOC!", {
            fontFamily: FUENTE, fontSize: "40px", fontStyle: "bold", color: "#ff922b", stroke: "#ffffff", strokeThickness: 8
        }).setOrigin(0.5).setDepth(50).setAlpha(0);
        this.textoQuestion = this.add.text(0, 0, "?", {
            fontFamily: FUENTE, fontSize: "30px", fontStyle: "bold", color: "#74c0fc"
        }).setOrigin(0.5).setDepth(13);

        this.input.on("pointerdown", this.alBajar, this);
        this.input.on("pointermove", this.alMover, this);
        this.input.on("pointerup", this.alSubir, this);
        this.input.on("pointerupoutside", this.alSubir, this);
        this.input.on("gameout", function () { self.hover = null; });
        if (this.game.canvas) this.game.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

        this.acomodar(W);
        this.cameras.main.setZoom(1.12);
        this.cameras.main.setAlpha(0);
        if (espera) { var r = espera; espera = null; r(true); }
    };

    /** Estado limpio del reto actual: progreso, objeto (con lo propio de su mecánica) y exploración. */
    P.iniciarReto = function () {
        var obj = OBJETOS[reto.objeto];
        this.descubierto = false;
        this.seleccion = null;
        this.vistos = {};
        this.probados = {};
        this.ayudas = 0;
        this.pistaId = null;
        this.puntero = null;
        this.relleno = R.crearRelleno(obj.total ? obj.total(reto) : R.porciones(reto));
        var c = { f: 0, fObj: 0, squash: 0, hundir: 0, hundirX: 0, bultos: [], rebote: 0, cosido: 0, rest: 0, brilloBoca: 0, equipado: false };
        var extra = obj.estado ? obj.estado() : {};
        Object.keys(extra).forEach(function (k) { c[k] = extra[k]; });
        this.cojin = c;
    };

    /** Las cinco bandejas del reto (las muestras se barajan en cada reto). */
    P.crearBandejas = function () {
        var self = this;
        (this.bandejas || []).forEach(function (b) { b.g.destroy(); b.nombre.destroy(); b.chip.destroy(); });
        var ids = (reto.muestras || Object.keys(materiales)).slice(0, 5);
        if (reto.barajar) ids = R.barajar(ids, Math.random);
        this.bandejas = ids.map(function (id, i) {
            var b = {
                id: id, i: i, mat: materiales[id] || {},
                g: self.add.graphics().setDepth(22),
                brillo: 0, brilloObj: 0, alza: 0, alzaObj: 0, p: { apretar: 0, separar: 0, temblor: 0, veta: 0, reflejo: -2, friccion: 0 },
                apretarObj: 0, crecer: 0.2, chipT: 0
            };
            b.nombre = self.add.text(0, 0, (b.mat.nombre || id).toUpperCase(), {
                fontFamily: FUENTE, fontSize: "19px", fontStyle: "bold", color: "#2b2a5c"
            }).setOrigin(0.5).setDepth(23);
            b.chip = self.add.text(0, 0, b.mat.etiqueta || "", {
                fontFamily: FUENTE, fontSize: "18px", fontStyle: "bold", color: "#ffffff",
                backgroundColor: "#0c8599", padding: { x: 12, y: 6 }
            }).setOrigin(0.5).setDepth(45).setAlpha(0);
            return b;
        });
    };

    /** Cambia al reto i: el taller se funde a blanco, se cambia el objeto y las muestras, y vuelve. */
    P.cargarReto = function (i) {
        var self = this;
        var cam = this.cameras.main;
        var cambiar = function () {
            retoIdx = i;
            reto = retos[i] || reto;
            self.fiesta(false);
            self.iniciarReto();
            self.crearBandejas();
            self.retirarPrueba();
            self.textoIndicador.setText(reto.indicador || "");
            self.amb.lamparaBase = 0.3;
            self.amb.robotMira = null;
            self.acomodar(self.L.W);
            self.cambiarEstado("presentacion-taller");
        };
        if (i === retoIdx && !this.retoCargado) { this.retoCargado = true; return Promise.resolve(); }
        this.retoCargado = true;
        cam.setAlpha(1);
        cam.setZoom(1);
        return new Promise(function (resolve) {
            cam.fadeOut(350, 255, 255, 255);
            setTimeout(function () {
                try { cam.resetFX(); } catch (e) { /* sin efectos */ }
                cambiar();
                cam.fadeIn(450, 255, 255, 255);
                sonar("aparece");
                // respaldo: si el navegador casi no da cuadros, el fundido no termina solo
                setTimeout(function () { try { cam.resetFX(); } catch (e) { /* sin efectos */ } resolve(); }, 520);
            }, 380);
        });
    };

    /** Una unidad de trabajo hecha (porción, mancha, tramo, clavo): cuenta una sola vez y avisa. */
    P.contar = function () {
        if (!R.reservar(this.relleno)) return null;
        return this.registrar();
    };

    P.registrar = function () {
        vibrar([12]);
        var r = R.llegar(this.relleno);
        this.tPop = this.t;
        this.cojin.fObj = r.hechos / r.total;
        this.ambiente("relleno");
        if (r.recienLleno) {
            this.entradaOn = false;
            this.seleccion = null;
            this.hover = null;
            this.puntero = null;
            this.cambiarEstado("cojin-completo");
        } else {
            this.cambiarEstado("rellenando");
        }
        emitir("porcion", { hechos: r.hechos, total: r.total });
        if (r.recienLleno) emitir("lleno", { total: r.total });
        return r;
    };

    /**
     * El material correcto en los retos que no son de relleno: vuela al objeto y se convierte en la herramienta
     * (lija en la mano, lámina de metal lista, tablas en su sitio). No cuenta progreso.
     */
    P.equiparCon = function (pz) {
        var self = this, obj = OBJETOS[reto.objeto];
        if (this.descubierto) { this.devolver(pz); this.estadoLibre(); return; }
        this.descubierto = true;
        this.pistaId = null;
        this.cambiarEstado("aplicacion");
        var boca = obj.boca(this.L, this.cojin);
        sonar("material:" + (pz.mat.sonido || ""));
        this.animar({
            targets: pz, x: boca.x, y: boca.y, s: 0.4, duration: 380, ease: "Quad.easeIn",
            onUpdate: function () { self.dibujarPieza(pz); },
            onComplete: function () {
                pz.g.destroy();
                self.motas(boca.x, boca.y, 8, { tex: "chispa", tint: 0xffd43b, v: 70, s0: 0.4, vida: 700, giro: 3 });
                Promise.resolve(obj.equipar ? obj.equipar(self) : null).then(function () {
                    self.cojin.equipado = true;
                    self.cambiarEstado("rellenando");
                    emitir("descubierto", { id: pz.id });
                });
            }
        });
    };

    /** Vuelve a colocar todo para un ancho de mundo nuevo. */
    P.acomodar = function (w) {
        this.L = calcularLayout(w);
        if (this.cojin) this.cojin.restDibujado = null;
        this.cameras.main.setSize(w, H);
        this.cameras.main.centerOn(w / 2, H / 2);
        this.dibujarFondo();
        this.redibujarMesa();
        var self = this;
        this.bandejas.forEach(function (b, i) {
            var c = self.L.bandejas[i];
            b.x = c.x; b.y = c.y; b.w = c.w; b.h = c.h;
            b.nombre.setPosition(c.x, c.y + c.h / 2 - 18);
            b.nombre.setFontSize(c.w < 150 ? "16px" : "19px");
        });
        var L = this.L;
        this.textoIndicador.setPosition(L.sillon.x, L.sillon.asiento + 28);
        this.textoPrueba.setPosition(L.prueba.x, 310);
        this.textoDiag.setVisible(!!L.diag);
        if (L.diag) this.textoDiag.setPosition(L.diag.x, L.diag.y - L.diag.h / 2 + 12);
        this.textoQuestion.setPosition(L.prueba.x + L.prueba.w * 0.36, L.prueba.mesaY - 72);
    };

    // ------------------------------------------------------------------ fondo estático

    P.dibujarFondo = function () {
        var g = this.capas.fondo, L = this.L, w = L.W;
        g.clear();
        // pared de tablones claros (beige y crema alternados)
        var tabla = 64;
        for (var x = 0, i = 0; x < w; x += tabla, i++) {
            g.fillStyle(i % 2 ? 0xf8ead2 : 0xf3e1c2, 1);
            g.fillRect(x, 0, tabla, L.piso);
            g.lineStyle(2, 0xe2c99c, 0.7);
            g.lineBetween(x, 0, x, L.piso);
            g.fillStyle(0xe2c99c, 0.6);
            g.fillCircle(x + 10, 150 + (i % 3) * 120, 2.5);
        }
        // zócalo verde menta
        g.fillStyle(0xc3fae8, 1);
        g.fillRect(0, 420, w, L.piso - 420);
        g.fillStyle(0x96f2d7, 1);
        g.fillRect(0, 414, w, 10);
        g.lineStyle(2, 0x63e6be, 1);
        for (var z = 0; z < w; z += 46) g.lineBetween(z, 430, z, L.piso);
        // piso
        g.fillStyle(0xd9a066, 1);
        g.fillRect(0, L.piso, w, H - L.piso);
        // viga del techo
        g.fillStyle(0xc98b4f, 1);
        g.fillRect(0, 0, w, 26);
        g.fillStyle(0x8d5a2b, 1);
        g.fillRect(0, 22, w, 6);
        // estante de restauración (bajo el letrero del HUD)
        var ex0 = w * 0.29, ex1 = w * 0.71;
        g.fillStyle(0x8d5a2b, 0.35);
        g.fillRect(ex0 + 6, 112, ex1 - ex0, 10);
        g.fillStyle(0xc98b4f, 1);
        g.fillRoundedRect(ex0, 100, ex1 - ex0, 14, 4);
        g.fillStyle(0x8d5a2b, 1);
        g.fillTriangle(ex0 + 30, 114, ex0 + 30, 142, ex0 + 54, 114);
        g.fillTriangle(ex1 - 30, 114, ex1 - 30, 142, ex1 - 54, 114);
        // rollos de tela en las puntas del estante
        var rollos = [[ex0 + 18, 0xffc9de, 0xf783ac], [ex0 + 46, 0x99e9f2, 0x22b8cf], [ex1 - 46, 0xffec99, 0xfab005], [ex1 - 18, 0xb2f2bb, 0x40c057]];
        rollos.forEach(function (r) {
            g.fillStyle(r[1], 1); g.fillRoundedRect(r[0] - 12, 50, 24, 50, 6);
            g.fillStyle(r[2], 1); g.fillEllipse(r[0], 52, 24, 10);
            g.fillStyle(0xffffff, 0.8); g.fillEllipse(r[0], 52, 8, 4);
            g.lineStyle(2, r[2], 0.6); g.lineBetween(r[0] - 12, 70, r[0] + 12, 66);
        });
        // tablero de herramientas (arriba a la izquierda)
        var tx = Math.max(18, L.zoeX - 70), ty = 128;
        g.fillStyle(0xffe8cc, 1);
        g.fillRoundedRect(tx, ty, 150, 64, 8);
        g.lineStyle(3, 0xd9a066, 1);
        g.strokeRoundedRect(tx, ty, 150, 64, 8);
        g.fillStyle(0xd9a066, 1);
        for (var hx = tx + 12; hx < tx + 146; hx += 14) for (var hy = ty + 10; hy < ty + 60; hy += 14) g.fillCircle(hx, hy, 1.6);
        // tubos transparentes por la pared derecha
        var tubX = L.diag ? L.diag.x : w - 210;
        g.fillStyle(0xe7f5ff, 0.75);
        g.fillRoundedRect(tubX - 60, 26, 14, (L.diag ? L.diag.y - L.diag.h / 2 : 300) - 26, 7);
        g.fillRoundedRect(tubX + 46, 26, 14, (L.diag ? L.diag.y - L.diag.h / 2 : 300) - 26, 7);
        g.lineStyle(2, 0x74c0fc, 0.8);
        g.strokeRoundedRect(tubX - 60, 26, 14, (L.diag ? L.diag.y - L.diag.h / 2 : 300) - 26, 7);
        g.strokeRoundedRect(tubX + 46, 26, 14, (L.diag ? L.diag.y - L.diag.h / 2 : 300) - 26, 7);
        this.tuboX = [tubX - 53, tubX + 53];
        this.tuboY1 = L.diag ? L.diag.y - L.diag.h / 2 : 300;
        // cartel del panel de prueba
        g.fillStyle(0x15aabf, 1);
        g.fillRoundedRect(L.prueba.x - 84, 296, 168, 28, 14);
        g.lineStyle(3, 0xffffff, 1);
        g.strokeRoundedRect(L.prueba.x - 84, 296, 168, 28, 14);
        // estante de frascos
        var fr = L.frascos;
        g.fillStyle(0x8d5a2b, 0.3);
        g.fillRect(fr.x - fr.w / 2 + 6, fr.y + 6, fr.w, 10);
        g.fillStyle(0xc98b4f, 1);
        g.fillRoundedRect(fr.x - fr.w / 2, fr.y, fr.w, 12, 4);
        // panel de diagnóstico (marco)
        if (L.diag) {
            var d = L.diag;
            g.fillStyle(0xadb5bd, 1);
            g.fillRoundedRect(d.x - d.w / 2 - 6, d.y - d.h / 2 - 6, d.w + 12, d.h + 12, 14);
            g.fillStyle(0x495057, 1);
            g.fillRoundedRect(d.x - d.w / 2, d.y - d.h / 2, d.w, d.h, 10);
            g.fillStyle(0xced4da, 1);
            g.fillRect(d.x - 4, d.y + d.h / 2 + 6, 8, 40);
        }
        // mostrador de la cinta de materiales
        var cy0 = 578;
        g.fillStyle(0x0c8599, 1);
        g.fillRect(0, cy0, w, H - cy0);
        g.fillStyle(0x99e9f2, 1);
        g.fillRect(0, cy0, w, 12);
        g.fillStyle(0x3bc9db, 1);
        g.fillRect(0, cy0 + 12, w, 8);
        g.fillStyle(0x15aabf, 1);
        for (var bx = 18; bx < w; bx += 64) { g.fillCircle(bx, H - 14, 4); }
        // engranajes (se dibujan en update porque giran)
        this.engranajes = [
            { x: tx + 172, y: 160, r: 24, dientes: 9, color: 0xffd43b, dir: 1 },
            { x: tx + 205, y: 186, r: 16, dientes: 7, color: 0xff922b, dir: -1.5 }
        ];
        if (L.diag) {
            this.engranajes.push({ x: L.diag.x + L.diag.w / 2 - 6, y: L.diag.y - L.diag.h / 2 - 26, r: 20, dientes: 8, color: 0x63e6be, dir: 1.2 });
            this.engranajes.push({ x: L.diag.x + L.diag.w / 2 + 22, y: L.diag.y - L.diag.h / 2 - 4, r: 13, dientes: 6, color: 0xf783ac, dir: -1.8 });
        }
        // robots ayudantes: uno en el estante de frascos y otro sobre el panel de diagnóstico (o en el estante alto)
        this.robots = [
            { x: fr.x - fr.w / 2 + 2, y: fr.y, color: 0x74c0fc, salto: 0 },
            L.diag ? { x: L.diag.x - L.diag.w / 2 + 26, y: L.diag.y - L.diag.h / 2 - 6, color: 0xffa8a8, salto: 0 } : { x: ex1 - 80, y: 100, color: 0xffa8a8, salto: 0 }
        ];
    };

    /** Mesa del panel de prueba (estática). */
    P.redibujarMesa = function () {
        var g = this.capas.mesa, L = this.L, pr = L.prueba;
        var x0 = pr.x - pr.w / 2, y = pr.mesaY;
        g.clear();
        g.fillStyle(0x6b4f2a, 0.2);
        g.fillEllipse(pr.x, L.piso + 2, pr.w + 20, 18);
        g.fillStyle(C.maderaOsc, 1);
        g.fillRoundedRect(x0 + 10, y + 14, 14, L.piso - y - 14, 4);
        g.fillRoundedRect(x0 + pr.w - 24, y + 14, 14, L.piso - y - 14, 4);
        g.fillStyle(0xffd8a8, 1);
        g.fillRoundedRect(x0 + 16, y + 14, pr.w - 32, 34, 6);
        g.lineStyle(2, C.maderaOsc, 1);
        g.strokeRoundedRect(x0 + 16, y + 14, pr.w - 32, 34, 6);
        g.fillStyle(C.madera, 1);
        g.fillRoundedRect(x0, y, pr.w, 16, 6);
        g.lineStyle(3, C.maderaOsc, 1);
        g.strokeRoundedRect(x0, y, pr.w, 16, 6);
        // soporte de la lupa
        var lx = pr.x + pr.w * 0.36;
        g.fillStyle(0x868e96, 1);
        g.fillRoundedRect(lx - 14, y - 8, 28, 9, 4);
        g.fillRect(lx - 3, y - 44, 6, 38);
        // cajón con el botón para retirar la muestra
        this.botonRetirar = { x: x0 + 36, y: y + 31, r: 26 };
        // poste de la luz indicadora
        g.fillStyle(0x868e96, 1);
        g.fillRect(x0 + 12, y - 50, 5, 50);
    };

    // ------------------------------------------------------------------ partículas propias

    P.particula = function (tex, x, y, o) {
        o = o || {};
        if (this.particulas.length > 220) return null;
        var im = this.add.image(x, y, tex).setDepth(o.depth || 42);
        if (o.tint != null) im.setTint(o.tint);
        im.setAlpha(o.alfa == null ? 1 : o.alfa);
        var p = {
            im: im, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, vida: o.vida || 1000, edad: 0,
            s0: o.s0 == null ? 0.5 : o.s0, s1: o.s1 == null ? 0.1 : o.s1, a0: o.alfa == null ? 1 : o.alfa,
            giro: o.giro || 0, arrastre: o.arrastre || 0, flotar: o.flotar || 0
        };
        im.setScale(p.s0);
        this.particulas.push(p);
        return p;
    };

    P.motas = function (x, y, n, o) {
        o = o || {};
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2, v = (o.v || 60) * (0.4 + Math.random());
            this.particula(o.tex || "mota", x + (Math.random() - 0.5) * (o.dx || 20), y + (Math.random() - 0.5) * (o.dy || 14), {
                vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.sube || 30), g: o.g == null ? -10 : o.g,
                vida: (o.vida || 1100) * (0.7 + Math.random() * 0.6), s0: o.s0 || 0.45, s1: o.s1 == null ? 0.1 : o.s1,
                tint: o.tint, alfa: o.alfa, giro: o.giro || 0, flotar: o.flotar || 0, depth: o.depth
            });
        }
    };

    P.actualizarParticulas = function (dt) {
        var vivas = [];
        for (var i = 0; i < this.particulas.length; i++) {
            var p = this.particulas[i];
            p.edad += dt * 1000;
            var u = p.edad / p.vida;
            if (u >= 1) { p.im.destroy(); continue; }
            p.vy += p.g * dt;
            p.im.x += (p.vx + Math.sin(p.edad / 300) * p.flotar) * dt;
            p.im.y += p.vy * dt;
            p.im.setScale(lerp(p.s0, p.s1, u));
            p.im.setAlpha(p.a0 * (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85));
            if (p.giro) p.im.rotation += p.giro * dt;
            vivas.push(p);
        }
        this.particulas = vivas;
    };

    // ------------------------------------------------------------------ bucle

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += delta;
        var t = this.t;
        var self = this;

        // ayuda por inactividad
        if (this.entradaOn && !this.puntero && this.ayudaAuto) {
            this.tQuieto += delta;
            var ms = Number((cfg.juego || {}).ayudaQuietoMs) || 11000;
            if (this.tQuieto > ms) {
                this.tQuieto = 0;
                this.ayudas++;
                if (this.ayudas >= 2) this.pista(this.descubierto ? "boca" : R.correcto(reto, materiales));
                emitir("ayuda", { veces: this.ayudas, estado: this.estado, descubierto: this.descubierto, seleccion: this.seleccion });
            }
        }

        this.actualizarAmbiente(dt, t);
        this.actualizarBandejas(dt, t);
        this.actualizarArrastre(dt, t);
        this.actualizarCojin(dt, t);
        this.actualizarPrueba(dt, t);
        this.actualizarParticulas(dt);
        this.dibujarFoco(dt);
    };

    // ------------------------------------------------------------------ ambiente vivo (reacciona a los eventos)

    P.actualizarAmbiente = function (dt, t) {
        var a = this.amb, L = this.L, g;
        a.engranaje += (a.engranajeObj - a.engranaje) * Math.min(1, dt * 2);
        a.banderin += (a.banderinObj - a.banderin) * Math.min(1, dt * 2);
        a.pulso = Math.max(0, a.pulso - dt * 0.8);
        a.robotSalto = Math.max(0, a.robotSalto - dt);
        var base = a.lamparaBase + (a.fiesta ? 0.5 + 0.3 * Math.sin(t / 180) : 0);
        for (var i = 0; i < 2; i++) a.lampara[i] = Math.max(base, a.lampara[i] - dt * 1.4);
        Object.keys(a.frasco).forEach(function (k) { a.frasco[k] = Math.max(0, a.frasco[k] - dt * 0.9); });

        // banderines
        g = this.capas.banderines;
        g.clear();
        var colores = [0xffc9de, 0x99e9f2, 0xffec99, 0xb2f2bb, 0xffd8a8, 0xd0bfff];
        var n = Math.ceil(L.W / 44);
        g.lineStyle(2, 0x8d5a2b, 1);
        g.beginPath();
        for (var b = 0; b <= n; b++) {
            var bx = b * 44, by = 32 + 8 * Math.sin(b / n * Math.PI * 3);
            if (b === 0) g.moveTo(bx, by); else g.lineTo(bx, by);
        }
        g.strokePath();
        for (var c = 0; c < n; c++) {
            var cx = c * 44 + 22, cy = 32 + 8 * Math.sin((c + 0.5) / n * Math.PI * 3);
            var sw = Math.sin(t / 260 + c * 0.9) * 7 * a.banderin;
            g.fillStyle(colores[c % colores.length], 1);
            g.fillTriangle(cx - 14, cy, cx + 14, cy, cx + sw, cy + 26);
        }

        // lámparas de laboratorio
        g = this.capas.lamparas;
        g.clear();
        var tonos = [0x3bc9db, 0xff922b];
        for (var l = 0; l < L.lamparas.length; l++) {
            var lp = L.lamparas[l], e = clamp(a.lampara[l], 0, 1.5);
            g.lineStyle(3, 0x495057, 1);
            g.lineBetween(lp.x, 26, lp.x, lp.y - 34);
            if (e > 0.02) {
                g.fillStyle(0xfff3bf, 0.18 * Math.min(1, e));
                g.fillTriangle(lp.x - 26, lp.y, lp.x + 26, lp.y, lp.x + 110 * Math.min(1.2, 0.6 + e), lp.y + 230);
                g.fillTriangle(lp.x - 26, lp.y, lp.x + 26, lp.y, lp.x - 110 * Math.min(1.2, 0.6 + e), lp.y + 230);
                g.fillStyle(0xfff9db, 0.35 * Math.min(1, e));
                g.fillCircle(lp.x, lp.y + 2, 34 + 10 * e);
            }
            g.fillStyle(tonos[l], 1);
            g.fillTriangle(lp.x - 36, lp.y, lp.x + 36, lp.y, lp.x, lp.y - 40);
            g.fillStyle(0xffffff, 0.35);
            g.fillTriangle(lp.x - 22, lp.y - 4, lp.x - 8, lp.y - 4, lp.x - 2, lp.y - 30);
            g.fillStyle(e > 0.05 ? 0xfff3bf : 0xe9ecef, 1);
            g.fillCircle(lp.x, lp.y + 4, 11);
        }

        // engranajes y tubos con burbujas
        g = this.capas.deco;
        g.clear();
        var vel = a.engranaje * (a.fiesta ? 3 : 1);
        this.engranajes.forEach(function (en) {
            en.ang = (en.ang || 0) + vel * en.dir * dt;
            g.fillStyle(en.color, 1);
            for (var d = 0; d < en.dientes; d++) {
                var an = en.ang + d / en.dientes * Math.PI * 2;
                var x1 = en.x + Math.cos(an) * en.r, y1 = en.y + Math.sin(an) * en.r;
                g.fillCircle(x1, y1, en.r * 0.24);
            }
            g.fillCircle(en.x, en.y, en.r * 0.92);
            g.fillStyle(0xffffff, 0.7);
            g.fillCircle(en.x, en.y, en.r * 0.36);
            g.lineStyle(2, 0x495057, 0.5);
            g.strokeCircle(en.x, en.y, en.r * 0.36);
        });
        var self = this;
        if (this.tuboX) {
            var largo = this.tuboY1 - 30;
            this.tuboX.forEach(function (tx, k) {
                for (var q = 0; q < 5; q++) {
                    var u = ((t / 1000) * (0.12 + vel * 0.2) * a.tubos + q / 5 + k * 0.1) % 1;
                    g.fillStyle(k ? 0xffc9de : 0x99e9f2, 0.9);
                    g.fillCircle(tx, 30 + (k ? u : 1 - u) * largo, 4);
                }
            });
        }
        // herramientas colgadas que se mecen
        var tx0 = Math.max(18, L.zoeX - 70) + 22;
        var mec = Math.sin(t / 500) * (0.05 + a.pulso * 0.35);
        [0xff922b, 0x3bc9db, 0xf783ac, 0x40c057].forEach(function (col, k) {
            var px = tx0 + k * 34, py = 140;
            var ang = mec * (k % 2 ? -1 : 1);
            var ex = px + Math.sin(ang) * 40, ey = py + Math.cos(ang) * 40;
            g.lineStyle(k === 1 ? 4 : 6, col, 1);
            g.lineBetween(px, py, ex, ey);
            g.fillStyle(col, 1);
            if (k === 0) g.fillRoundedRect(ex - 10, ey - 6, 20, 10, 3);
            else if (k === 1) { g.strokeCircle(ex - 5, ey + 4, 5); g.strokeCircle(ex + 5, ey + 4, 5); }
            else if (k === 2) g.fillCircle(ex, ey + 2, 6);
            else g.fillTriangle(ex - 6, ey - 2, ex + 6, ey - 2, ex, ey + 12);
            g.fillStyle(0x495057, 1);
            g.fillCircle(px, py, 3);
        });

        // frascos de materiales (uno por muestra: brillan cuando se toca su material)
        g = this.capas.frascos;
        g.clear();
        var fr = L.frascos;
        var ids = Object.keys(materiales);
        var paso = (fr.w - 30) / ids.length;
        ids.forEach(function (id, k) {
            var m = materiales[id];
            var brillo = clamp(a.frasco[id] || 0, 0, 1);
            var temb = (a.pulso > 0.05 ? Math.sin(t / 30 + k) * 2 * a.pulso : 0) + brillo * Math.sin(t / 40) * 1.5;
            var jx = fr.x - fr.w / 2 + 22 + paso * (k + 0.5) + temb, jy = fr.y;
            if (brillo > 0.02) {
                g.fillStyle(0xfff3bf, 0.5 * brillo);
                g.fillCircle(jx, jy - 22, 30);
            }
            g.fillStyle(hex(m.frasco || "#e7f5ff"), 0.9);
            g.fillRoundedRect(jx - 14, jy - 44, 28, 44, 7);
            g.fillStyle(hex(m.color || "#ffffff"), 1);
            g.fillRoundedRect(jx - 11, jy - 22, 22, 19, 5);
            if (id === "algodon") { g.fillStyle(0xffffff, 1); g.fillCircle(jx - 4, jy - 22, 6); g.fillCircle(jx + 4, jy - 21, 6); }
            g.lineStyle(2, 0x74c0fc, 0.9);
            g.strokeRoundedRect(jx - 14, jy - 44, 28, 44, 7);
            g.fillStyle(0xff922b, 1);
            g.fillRoundedRect(jx - 12, jy - 50, 24, 8, 3);
            g.fillStyle(0xffffff, 0.6);
            g.fillRect(jx - 9, jy - 38, 3, 20);
        });

        // panel de diagnóstico: dibuja la "onda" del último material tocado
        g = this.capas.diag;
        g.clear();
        if (L.diag) {
            var d = L.diag;
            a.diagT += dt;
            var x0 = d.x - d.w / 2 + 10, x1 = d.x + d.w / 2 - 10, yc = d.y + 8;
            g.lineStyle(1, 0x2f9e44, 0.35);
            for (var gx = x0; gx <= x1; gx += 16) g.lineBetween(gx, d.y - d.h / 2 + 22, gx, d.y + d.h / 2 - 8);
            var tipo = a.diag ? (materiales[a.diag] || {}).reaccion : null;
            var col = tipo === "esponjoso" ? 0xffffff : (tipo === "rugoso" ? 0xffa94d : (tipo === "duro" ? 0xadb5bd : (tipo === "vetas" ? 0xffd8a8 : (tipo === "brillo" ? 0x99e9f2 : 0x69db7c))));
            g.lineStyle(3, col, 1);
            g.beginPath();
            for (var s = 0; s <= 40; s++) {
                var xx = x0 + (x1 - x0) * s / 40;
                var ph = s / 40 * Math.PI * 4 - t / 300;
                var yy;
                if (tipo === "esponjoso") yy = Math.sin(ph) * 14;
                else if (tipo === "rugoso") yy = (s % 2 ? 1 : -1) * (6 + 6 * Math.abs(Math.sin(s * 7.3 + t / 90)));
                else if (tipo === "duro") yy = (s === 20 ? -24 : 0);
                else if (tipo === "vetas") yy = Math.sin(ph * 2) * 6;
                else if (tipo === "brillo") yy = Math.abs(Math.sin(ph)) * -16;
                else yy = Math.sin(ph * 0.5) * 3;
                if (s === 0) g.moveTo(xx, yc + yy); else g.lineTo(xx, yc + yy);
            }
            g.strokePath();
            // lucecitas de actividad
            for (var lz = 0; lz < 4; lz++) {
                var on = (Math.floor(t / 200) + lz) % 4 === 0 || a.pulso > 0.3;
                g.fillStyle(on ? [0x51cf66, 0xffd43b, 0xff8787, 0x74c0fc][lz] : 0x343a40, 1);
                g.fillCircle(d.x - d.w / 2 + 14 + lz * 14, d.y + d.h / 2 + 14, 4);
            }
        }

        // robots ayudantes (miran la muestra tocada y celebran)
        g = this.capas.robots;
        g.clear();
        this.robots.forEach(function (rb, k) {
            var salto = a.fiesta ? Math.abs(Math.sin(t / 220 + k)) * 16 : a.robotSalto * 14 * Math.abs(Math.sin(t / 90));
            var x = rb.x, y = rb.y - salto;
            var mira = a.robotMira != null ? clamp((a.robotMira - x) / 300, -1, 1) : Math.sin(t / 1500 + k) * 0.4;
            g.fillStyle(0x495057, 1);
            g.fillRect(x - 10, y - 8, 6, 8); g.fillRect(x + 4, y - 8, 6, 8);
            g.fillStyle(rb.color, 1);
            g.fillRoundedRect(x - 16, y - 34, 32, 28, 8);
            g.fillStyle(0xffffff, 0.9);
            g.fillCircle(x, y - 20, 6);
            g.fillStyle(0xdee2e6, 1);
            g.fillRoundedRect(x - 18, y - 62, 36, 28, 10);
            g.fillStyle(0x212529, 1);
            g.fillRoundedRect(x - 14, y - 58, 28, 20, 7);
            g.fillStyle(0x69db7c, 1);
            g.fillCircle(x - 6 + mira * 4, y - 49, 3.2);
            g.fillCircle(x + 6 + mira * 4, y - 49, 3.2);
            if (a.fiesta || a.robotSalto > 0.2) {
                g.lineStyle(2, 0x69db7c, 1);
                g.beginPath(); g.arc(x + mira * 4, y - 45, 6, 0.2, Math.PI - 0.2, false); g.strokePath();
            }
            g.lineStyle(2, 0x495057, 1);
            g.lineBetween(x, y - 62, x, y - 72);
            var parp = (Math.floor(t / 400) + k) % 2 === 0 || a.pulso > 0.2;
            g.fillStyle(parp ? 0xff6b6b : 0x868e96, 1);
            g.fillCircle(x, y - 74, 4);
            // brazos (arriba al celebrar)
            var arriba = a.fiesta || a.robotSalto > 0.2;
            g.lineStyle(4, rb.color, 1);
            g.lineBetween(x - 16, y - 28, x - 26, arriba ? y - 46 : y - 14);
            g.lineBetween(x + 16, y - 28, x + 26, arriba ? y - 46 : y - 14);
        });

        // fiesta: motas de algodón flotando por todo el taller
        if (a.fiesta && Math.random() < dt * 14) {
            this.particula("mota", Math.random() * L.W, H + 10, { vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 50, vida: 5000, s0: 0.3 + Math.random() * 0.4, s1: 0.2, flotar: 30, alfa: 0.9 });
            if (Math.random() < 0.4) this.particula("chispa", Math.random() * L.W, Math.random() * 400, { vida: 900, s0: 0.1, s1: 0.6, tint: [0xffd43b, 0xf783ac, 0x3bc9db][Math.floor(Math.random() * 3)], giro: 3 });
        }
    };

    /** Reacción del taller a un evento del juego. */
    P.ambiente = function (evento, id) {
        var a = this.amb, L = this.L;
        if (evento === "explora") {
            if (id) a.frasco[id] = 1;
            a.diag = id;
            var b = this.bandeja(id);
            a.robotMira = b ? b.x : null;
            var cerca = b && b.x > L.W / 2 ? 1 : 0;
            a.lampara[cerca] = Math.max(a.lampara[cerca], id === "algodon" ? 1.3 : 0.7);
            a.banderinObj = 0.5;
        } else if (evento === "arrastre") {
            a.pulso = Math.max(a.pulso, 0.4);
            a.engranajeObj = 0.8;
        } else if (evento === "relleno") {
            a.pulso = 1;
            a.engranajeObj = 1.6;
            a.lampara[0] = Math.max(a.lampara[0], 0.9);
            a.lampara[1] = Math.max(a.lampara[1], 0.9);
            a.tubos = 2.4;
            Object.keys(materiales).forEach(function (k) { a.frasco[k] = Math.max(a.frasco[k] || 0, 0.4); });
            a.frasco.algodon = 1;
        } else if (evento === "prueba") {
            a.diag = id;
            a.robotMira = L.prueba.x;
            a.robotSalto = 0.4;
            if (id) a.frasco[id] = 1;
        } else if (evento === "rechazo") {
            a.robotMira = L.sillon.x;
        } else if (evento === "calma") {
            a.engranajeObj = 0.2;
            a.banderinObj = 0.3;
            a.tubos = 1;
        }
    };

    // ------------------------------------------------------------------ bandejas

    P.bandeja = function (id) {
        for (var i = 0; i < this.bandejas.length; i++) if (this.bandejas[i].id === id) return this.bandejas[i];
        return null;
    };

    P.bandejaEn = function (x, y) {
        for (var i = 0; i < this.bandejas.length; i++) {
            var b = this.bandejas[i];
            if (Math.abs(x - b.x) <= b.w / 2 + 6 && Math.abs(y - b.y) <= b.h / 2 + 12) return b;
        }
        return null;
    };

    P.actualizarBandejas = function (dt, t) {
        var self = this;
        var gc = this.capas.cinta;
        gc.clear();
        // rodillos de la cinta: giran mientras se explora o arrastra
        var rod = (this.t / 1000) * (1 + this.amb.engranaje * 3);
        for (var rx = 10; rx < this.L.W; rx += 36) {
            gc.fillStyle(0x0b7285, 1);
            gc.fillCircle(rx, 584, 5);
            gc.lineStyle(1.5, 0xc5f6fa, 0.9);
            gc.lineBetween(rx - Math.cos(rod) * 4, 584 - Math.sin(rod) * 4, rx + Math.cos(rod) * 4, 584 + Math.sin(rod) * 4);
        }
        this.bandejas.forEach(function (b) {
            var g = b.g, p = b.p, mat = b.mat;
            var esHover = self.hover === b && !self.puntero;
            var sel = self.seleccion === b.id;
            b.brilloObj = sel ? 1 : (esHover ? 0.8 : 0);
            if (self.pistaId === b.id) b.brilloObj = Math.max(b.brilloObj, 0.55 + 0.45 * Math.sin(t / 200));
            b.brillo += (b.brilloObj - b.brillo) * Math.min(1, dt * 8);
            b.alzaObj = sel ? 1 : (esHover ? 0.5 : 0);
            b.alza += (b.alzaObj - b.alza) * Math.min(1, dt * 10);
            p.apretar += (b.apretarObj - p.apretar) * Math.min(1, dt * (b.apretarObj > p.apretar ? 4 : 9));
            p.separar = Math.max(p.separar - dt * 1.2, b.apretarObj * 0.9);
            p.temblor = Math.max(0, p.temblor - dt * 6);
            p.veta = Math.max(0, p.veta - dt * 1.1);
            p.friccion = Math.max(0, p.friccion - dt * 2);
            if (p.reflejo > -1.6) p.reflejo += dt * 2.4;
            if (p.reflejo > 1.6) p.reflejo = -2;
            if (mat.reaccion === "brillo" && p.reflejo <= -1.6 && Math.random() < dt * 0.25) p.reflejo = -1.5;
            if (mat.reaccion === "vetas" && Math.random() < dt * 0.12) p.veta = Math.max(p.veta, 0.4);
            b.crecer += (1 - b.crecer) * Math.min(1, dt * 5);
            var x = b.x, y = b.y - b.alza * 8;
            g.clear();
            if (b.brillo > 0.02) {
                g.fillStyle(0xfff3bf, 0.55 * b.brillo);
                g.fillRoundedRect(x - b.w / 2 - 10, y - b.h / 2 - 10, b.w + 20, b.h + 20, 26);
                g.lineStyle(4, 0xffd43b, b.brillo);
                g.strokeRoundedRect(x - b.w / 2 - 6, y - b.h / 2 - 6, b.w + 12, b.h + 12, 24);
            }
            g.fillStyle(0x0b7285, 0.35);
            g.fillRoundedRect(x - b.w / 2 + 4, b.y - b.h / 2 + 8, b.w, b.h, 20);
            g.fillStyle(0xe3fafc, 1);
            g.fillRoundedRect(x - b.w / 2, y - b.h / 2, b.w, b.h, 20);
            g.lineStyle(4, 0x22b8cf, 1);
            g.strokeRoundedRect(x - b.w / 2, y - b.h / 2, b.w, b.h, 20);
            g.fillStyle(0xffffff, 1);
            g.fillRoundedRect(x - b.w / 2 + 8, y - b.h / 2 + 8, b.w - 16, b.h - 44, 14);
            g.fillStyle(0xffd43b, 1);
            g.fillRoundedRect(x - b.w / 2 + 12, y + b.h / 2 - 32, b.w - 24, 26, 13);
            // la muestra
            g.save();
            g.translateCanvas(x, y - 16);
            g.scaleCanvas(b.crecer, b.crecer);
            var dib = DIBUJO[mat.dibujo || b.id];
            if (dib) dib(g, b.w - 30, b.h - 46, t, p);
            g.restore();
            b.nombre.setPosition(x, y + b.h / 2 - 19);
            // motas que flotan sobre el algodón (ambiente propio de la muestra)
            if (mat.reaccion === "esponjoso" && Math.random() < dt * 1.6) {
                self.particula("mota", x + (Math.random() - 0.5) * b.w * 0.6, y - 30, { vy: -18, vx: (Math.random() - 0.5) * 10, vida: 1800, s0: 0.22, s1: 0.05, flotar: 12, alfa: 0.8, depth: 24 });
            }
            if (mat.reaccion === "rugoso" && Math.random() < dt * 0.5) {
                self.particula("chispa", x + (Math.random() - 0.5) * b.w * 0.5, y - 18 + (Math.random() - 0.5) * 20, { vida: 500, s0: 0.05, s1: 0.25, tint: 0xfff3bf, depth: 24 });
            }
            // etiqueta de la propiedad
            if (b.chipT > 0) {
                b.chipT -= dt * 1000;
                var mitadChip = b.chip.width / 2 + 8;
                b.chip.setPosition(clamp(x, mitadChip, self.L.W - mitadChip), y - b.h / 2 - 24 - (b.chipT > 1700 ? (b.chipT - 1700) / 10 : 0));
                b.chip.setAlpha(b.chipT > 300 ? 1 : Math.max(0, b.chipT / 300));
            } else if (b.chip.alpha) b.chip.setAlpha(0);
        });
    };

    /**
     * Explorar una muestra: la bandeja se ilumina, la muestra reacciona según su propiedad, suena, vibra (si se
     * puede) y aparece la etiqueta. fuerte = toque/presión; si no, es el paso del cursor (más suave).
     */
    P.reaccionMuestra = function (b, fuerte, silencioso) {
        var p = b.p, mat = b.mat, x = b.x, y = b.y - 16;
        var k = fuerte ? 1 : 0.55;
        switch (mat.reaccion) {
            case "esponjoso":
                if (fuerte) b.apretarObj = 0;
                p.apretar = Math.max(p.apretar, 0.7 * k);
                p.separar = Math.max(p.separar, 0.6 * k);
                this.motas(x, y - 10, fuerte ? 10 : 4, { v: 50, sube: 40, s0: 0.4, vida: 1300, flotar: 14 });
                if (fuerte) this.nubecitaPuff(x, y - 26);
                break;
            case "rugoso":
                p.temblor = 3 * k;
                p.friccion = 1 * k;
                this.motas(x, y + 6, fuerte ? 12 : 5, { tex: "punto", v: 80, sube: 10, g: 220, s0: 0.5, s1: 0.2, tint: 0xa8692f, vida: 700 });
                break;
            case "duro":
                p.temblor = 2.2 * k;
                this.onda(x, y + 4, fuerte ? 1 : 0.6);
                break;
            case "vetas":
                p.veta = 1;
                this.particula("chispa", x + 20, y - 4, { vida: 600, s0: 0.1, s1: 0.8, tint: 0xfff3bf, giro: 2, depth: 26 });
                break;
            case "brillo":
                p.reflejo = -1.5;
                this.particula("chispa", x - 20, y - 14, { vida: 700, s0: 0.1, s1: 0.9, tint: 0xffffff, giro: 3, depth: 26 });
                break;
        }
        if (!silencioso) sonar("material:" + (mat.sonido || ""));
        b.chip.setText(mat.etiqueta || "");
        b.chipT = 2000;
    };

    P.nubecitaPuff = function (x, y) {
        for (var i = 0; i < 6; i++) {
            var a = i / 6 * Math.PI * 2;
            this.particula("mota", x + Math.cos(a) * 10, y + Math.sin(a) * 6, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 26 - 20, vida: 900, s0: 0.9, s1: 0.3, alfa: 0.85, depth: 26 });
        }
    };

    /** Onda de impacto (piedra, asiento duro). */
    P.onda = function (x, y, k) {
        var self = this;
        var o = { r: 10, a: 0.9 };
        var g = this.add.graphics().setDepth(41);
        this.tweens.add({
            targets: o, r: 60 * (k || 1), a: 0, duration: 520, ease: "Cubic.easeOut",
            onUpdate: function () { g.clear(); g.lineStyle(4, 0xffffff, o.a); g.strokeEllipse(x, y, o.r * 2, o.r * 0.9); },
            onComplete: function () { g.destroy(); }
        });
        return self;
    };

    // ------------------------------------------------------------------ entrada: tocar, presionar, arrastrar

    var RESERVADAS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, hold: 1, repeatDelay: 1, onUpdate: 1, onComplete: 1, onStart: 1 };

    /**
     * Tween con respaldo por tiempo: si el navegador casi no da cuadros (pestaña o panel en segundo plano), al
     * vencer el plazo deja los valores finales (o los iniciales si es yoyo) y llama onComplete una sola vez.
     * Devuelve una Promise que se resuelve al terminar.
     */
    P.animar = function (cfg) {
        var self = this;
        var objetivos = Array.isArray(cfg.targets) ? cfg.targets : [cfg.targets];
        var inicio = objetivos.map(function (o) {
            var copia = {};
            Object.keys(cfg).forEach(function (k) { if (!RESERVADAS[k] && o) copia[k] = o[k]; });
            return copia;
        });
        var alTerminar = cfg.onComplete, alActualizar = cfg.onUpdate;
        var hecho = false;
        return new Promise(function (resolve) {
            var terminar = function () {
                if (hecho) return;
                hecho = true;
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Taller] tween", e); } }
                resolve();
            };
            cfg.onComplete = terminar;
            var tw = self.tweens.add(cfg);
            var plazo = (Number(cfg.duration) || 0) * (cfg.yoyo ? 2 : 1) + (Number(cfg.delay) || 0) + 450;
            setTimeout(function () {
                if (hecho) return;
                try { if (tw && tw.remove) tw.remove(); else if (tw && tw.stop) tw.stop(); } catch (e) { /* ya terminó */ }
                objetivos.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(cfg).forEach(function (k) {
                        if (RESERVADAS[k]) return;
                        if (cfg.yoyo) o[k] = inicio[i][k];
                        else if (typeof cfg[k] === "number") o[k] = cfg[k];
                    });
                });
                if (alActualizar) { try { alActualizar(); } catch (e) { /* noop */ } }
                terminar();
            }, plazo);
        });
    };

    P.puede = function (accion) { return R.puede(this.estado, accion); };

    P.cambiarEstado = function (nuevo) {
        if (this.estado === nuevo) return;
        this.estado = nuevo;
        emitir("estado", nuevo);
    };

    /** Volver al estado de manipulación que toca (antes o después de descubrir el material). */
    P.estadoLibre = function () {
        if (this.relleno.lleno) return;
        this.cambiarEstado(this.descubierto ? "rellenando" : (this.seleccion ? "seleccionado" : "exploracion"));
    };

    P.alBajar = function (pointer) {
        this.tQuieto = 0;
        if (this.demoActiva || !this.entradaOn || this.puntero) return;
        this.scale.updateBounds();
        this.hover = null;
        var x = pointer.worldX, y = pointer.worldY;
        // botón para retirar la muestra del panel de prueba
        var br = this.botonRetirar;
        if (br && Math.hypot(x - br.x, y - br.y) < br.r) {
            if (this.puede("retirarPrueba")) { this.retirarPrueba(); sonar("boton"); }
            return;
        }
        var b = this.bandejaEn(x, y);
        if (b) {
            if (!this.puede("explorar")) return;
            this.puntero = { id: pointer.id, b: b, x0: x, y0: y, x: x, y: y, arrastra: false, t0: this.t };
            this.explorar(b, true);
            if (b.mat.reaccion === "esponjoso") b.apretarObj = 1;
            if (b.mat.reaccion === "rugoso") b.p.friccion = 1;
            return;
        }
        var objT = OBJETOS[reto.objeto];
        var z = objT.zona(this.L, this.cojin);
        if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1) {
            if (this.descubierto && objT.trabajo !== "rellenar") {
                // frotar, trazar o martillar: la mecánica propia del objeto
                if (this.puede("tocarZona") && this.cojin.equipado) {
                    this.puntero = { id: pointer.id, trabajo: true, x: x, y: y, t0: this.t };
                    objT.bajar(this, x, y);
                }
                return;
            }
            this.tocarObjeto(x, y);
            return;
        }
        if (this.enPrueba(x, y)) { this.tocarPrueba(); return; }
    };

    P.alMover = function (pointer) {
        var x = pointer.worldX, y = pointer.worldY;
        var pt = this.puntero;
        if (!pt) {
            // paso del cursor (solo ratón): ilumina y anima la bandeja
            if (pointer.wasTouch || this.demoActiva || !this.entradaOn) { this.hover = null; return; }
            var b = this.bandejaEn(x, y);
            if (b !== this.hover) {
                this.hover = b;
                if (b && this.puede("explorar")) { this.reaccionMuestra(b, false); this.ambiente("explora", b.id); }
            }
            if (this.game.canvas) this.game.canvas.style.cursor = b ? "grab" : "default";
            return;
        }
        if (pointer.id !== pt.id) return;
        pt.x = x; pt.y = y;
        this.tQuieto = 0;
        if (pt.trabajo) { if (this.puede("tocarZona")) OBJETOS[reto.objeto].mover(this, x, y); return; }
        if (!pt.arrastra && Math.hypot(x - pt.x0, y - pt.y0) > 14 && this.puede("arrastrar")) {
            pt.arrastra = true;
            pt.b.apretarObj = 0;
            this.empezarArrastre(pt.b, x, y);
        }
        if (pt.b.mat.reaccion === "rugoso" && !pt.arrastra && Math.random() < 0.3) {
            pt.b.p.temblor = 2;
            this.motas(x, y, 1, { tex: "punto", v: 50, g: 200, tint: 0xa8692f, s0: 0.4, vida: 500 });
            sonar("material:rasp");
        }
    };

    P.alSubir = function (pointer) {
        var pt = this.puntero;
        if (!pt || pointer.id !== pt.id) return;
        this.puntero = null;
        if (pt.trabajo) { var ot = OBJETOS[reto.objeto]; if (ot.subir) ot.subir(this); return; }
        pt.b.apretarObj = 0;
        if (pt.arrastra) this.soltarArrastre(pointer.worldX, pointer.worldY);
        else if (pt.b.mat.reaccion === "esponjoso" && this.t - pt.t0 > 350) {
            // soltó tras mantener presionado: el algodón recupera su volumen
            this.motas(pt.b.x, pt.b.y - 30, 5, { v: 40, sube: 30, s0: 0.35, vida: 1000 });
            sonar("material:puff");
        }
    };

    /** Tocar (o presionar) una muestra: explorarla y seleccionarla. */
    P.explorar = function (b, fuerte) {
        var primera = !this.vistos[b.id];
        this.vistos[b.id] = true;
        this.seleccion = b.id;
        this.pistaId = this.pistaId === b.id ? null : this.pistaId;
        this.reaccionMuestra(b, fuerte);
        if (fuerte) vibrar(b.mat.vibracion);
        this.ambiente("explora", b.id);
        if (!this.descubierto) this.cambiarEstado("seleccionado");
        emitir("explora", { id: b.id, primera: primera, material: b.mat });
    };

    // ------------------------------------------------------------------ porciones que viajan

    /** Pieza de material (Graphics) que se arrastra o vuela. */
    P.crearPieza = function (id, x, y) {
        var mat = materiales[id] || {};
        var g = this.add.graphics().setDepth(48);
        var pieza = { id: id, mat: mat, g: g, x: x, y: y, s: 1, p: { apretar: 0, separar: 0.3, temblor: 0, veta: 0, reflejo: -2, friccion: 0 }, rot: 0 };
        this.dibujarPieza(pieza);
        return pieza;
    };

    P.dibujarPieza = function (pz) {
        var g = pz.g;
        g.clear();
        g.save();
        g.translateCanvas(pz.x, pz.y);
        g.rotateCanvas(pz.rot || 0);
        g.scaleCanvas(pz.s, pz.s);
        var dib = DIBUJO[pz.mat.dibujo || pz.id];
        if (dib) dib(g, pz.mat.reaccion === "esponjoso" ? 86 : 78, pz.mat.reaccion === "esponjoso" ? 64 : 58, this.t, pz.p);
        g.restore();
    };

    P.empezarArrastre = function (b, x, y) {
        this.arrastre = this.crearPieza(b.id, b.x, b.y - 16);
        this.arrastre.desde = b;
        this.cambiarEstado("arrastre");
        sonar("agarrar");
        b.crecer = 0.75;
        this.ambiente("arrastre", b.id);
        emitir("arrastre", { id: b.id });
    };

    P.actualizarArrastre = function (dt, t) {
        var pz = this.arrastre;
        var c = this.cojin;
        var cerca = 0;
        if (pz && this.puntero) {
            var tx = this.puntero.x, ty = this.puntero.y - 20;
            pz.x += (tx - pz.x) * Math.min(1, dt * 18);
            pz.y += (ty - pz.y) * Math.min(1, dt * 18);
            pz.rot = clamp((tx - pz.x) / 400, -0.3, 0.3);
            var boca = OBJETOS[reto.objeto].boca(this.L, c);
            var dist = Math.hypot(pz.x - boca.x, pz.y - boca.y);
            cerca = clamp(1 - (dist - 60) / 260, 0, 1);
            // el algodón se adapta un poquito a la funda al acercarse
            pz.s = 1 - 0.15 * cerca;
            if (pz.mat.reaccion === "esponjoso") {
                pz.p.apretar = 0.3 * cerca;
                if (Math.random() < dt * 9) this.particula("fibra", pz.x + (Math.random() - 0.5) * 40, pz.y + (Math.random() - 0.5) * 20, { vx: (Math.random() - 0.5) * 20, vy: 10, vida: 700, s0: 0.8, s1: 0.4, alfa: 0.8, giro: 1, depth: 47 });
                if (pz.desde && Math.random() < dt * 4) this.particula("mota", pz.desde.x + (Math.random() - 0.5) * 40, pz.desde.y - 20, { vy: -12, vida: 900, s0: 0.25, s1: 0.05, depth: 24 });
            }
            this.dibujarPieza(pz);
            // guía visual: línea punteada hasta la funda (cuando ya se acerca)
            var gg = this.capas.guia;
            gg.clear();
            if (cerca > 0.05 && !c.cosido) {
                gg.fillStyle(0xffd43b, 0.9 * cerca);
                for (var i = 1; i < 8; i++) {
                    var u = i / 8;
                    var qx = lerp(pz.x, boca.x, u), qy = lerp(pz.y, boca.y, u) - Math.sin(u * Math.PI) * 40;
                    gg.fillCircle(qx, qy, 4 + 2 * Math.sin(t / 120 + i));
                }
            }
        } else if (this.capas.guia) {
            this.capas.guia.clear();
        }
        // la boca se ilumina al acercar material o cuando hay pista
        var objetivo = Math.max(cerca, this.pistaId === "boca" ? 0.6 + 0.4 * Math.sin(t / 200) : 0);
        c.brilloBoca += (objetivo - c.brilloBoca) * Math.min(1, dt * 8);
    };

    P.soltarArrastre = function (x, y) {
        var pz = this.arrastre;
        this.arrastre = null;
        if (!pz) return;
        var z = OBJETOS[reto.objeto].zona(this.L, this.cojin);
        if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1 && !this.relleno.lleno) {
            this.aplicar(pz, "arrastre");
        } else if (this.enPrueba(x, y)) {
            this.probar(pz);
        } else {
            this.devolver(pz);
            this.estadoLibre();
        }
    };

    P.enPrueba = function (x, y) {
        var pr = this.L.prueba;
        return Math.abs(x - pr.x) <= pr.w / 2 + 34 && y >= pr.mesaY - 140 && y <= pr.mesaY + 60;
    };

    /** La pieza regresa volando a su bandeja. */
    P.devolver = function (pz, ms) {
        var self = this;
        var b = this.bandeja(pz.id);
        sonar("soltar");
        return new Promise(function (resolve) {
            self.animar({
                targets: pz, x: b ? b.x : pz.x, y: b ? b.y - 16 : pz.y, s: 0.6, rot: 0, duration: ms || 420, ease: "Cubic.easeInOut",
                onUpdate: function () { self.dibujarPieza(pz); },
                onComplete: function () { pz.g.destroy(); if (b) b.crecer = 1.12; resolve(); }
            });
            setTimeout(resolve, (ms || 420) + 400);
        });
    };

    /** Vuela de la bandeja hasta un punto (para los toques y la demo). */
    P.volarPieza = function (id, hx, hy, ms) {
        var b = this.bandeja(id);
        var pz = this.crearPieza(id, b ? b.x : hx, b ? b.y - 16 : hy);
        var self = this;
        var x0 = pz.x, y0 = pz.y;
        var o = { u: 0 };
        return new Promise(function (resolve) {
            self.animar({
                targets: o, u: 1, duration: ms || 520, ease: "Sine.easeInOut",
                onUpdate: function () {
                    pz.x = lerp(x0, hx, o.u);
                    pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 90;
                    self.dibujarPieza(pz);
                },
                onComplete: function () { resolve(pz); }
            });
        });
    };

    // ------------------------------------------------------------------ aplicar al objeto

    /** Intento de aplicar un material al objeto (por arrastre o por toque). */
    P.aplicar = function (pz, modo) {
        if (!this.puede("aplicar")) { this.devolver(pz); return; }
        var v = R.validar(reto, pz.id, materiales);
        this.cambiarEstado("validacion");
        if (!v.ok) { this.rechazar(pz); return; }
        if (OBJETOS[reto.objeto].trabajo !== "rellenar") { this.equiparCon(pz); return; }
        if (!R.reservar(this.relleno)) { this.devolver(pz); this.estadoLibre(); return; }
        var primera = !this.descubierto;
        if (primera) {
            this.descubierto = true;
            this.pistaId = null;
            this.cambiarEstado("aplicacion");
            emitir("descubierto", { id: pz.id });
        }
        this.meterPorcion(pz, false);
    };

    /**
     * La muestra que no sirve se acerca, se detiene antes de entrar, rebota y vuelve a su bandeja.
     * demo = true: solo la animación (sin avisar al flujo ni cambiar el estado). Devuelve una Promise.
     */
    P.rechazar = function (pz, demo) {
        var self = this;
        var boca = OBJETOS[reto.objeto].boca(this.L, this.cojin);
        var dx = pz.x - boca.x, dy = pz.y - boca.y;
        var d = Math.hypot(dx, dy) || 1;
        var px = boca.x + dx / d * 70, py = boca.y + dy / d * 70 - 10;
        this.ambiente("rechazo", pz.id);
        if (!demo) emitir("rechazo", { id: pz.id, material: pz.mat });
        return this.animar({
            targets: pz, x: px, y: py, s: 0.9, duration: 300, ease: "Cubic.easeOut",
            onUpdate: function () { self.dibujarPieza(pz); }
        }).then(function () {
            sonar("rebote");
            // la funda "dice que no": salen estrellitas amables
            self.motas(px, py - 10, 4, { tex: "chispa", v: 60, sube: 30, tint: 0xffd43b, s0: 0.35, vida: 700, giro: 3 });
            return self.animar({
                targets: pz, x: px + dx / d * 46, y: py - 34, rot: 0.25, duration: 260, ease: "Quad.easeOut",
                onUpdate: function () { self.dibujarPieza(pz); }
            });
        }).then(function () {
            return self.devolver(pz, 520);
        }).then(function () {
            if (!demo) self.estadoLibre();
        });
    };

    /** Una porción entra por la abertura: se achica, entra, el cojín se expande y aparecen fibras. */
    P.meterPorcion = function (pz, demo) {
        var self = this;
        var obj = OBJETOS[reto.objeto];
        var boca = obj.boca(this.L, this.cojin);
        var b = this.bandeja(pz.id);
        if (b) b.crecer = 0.55;
        sonar("relleno");
        this.ambiente("relleno");
        var paso1 = new Promise(function (resolve) {
            self.animar({
                targets: pz, x: boca.x + 10, y: boca.y - 6, s: 0.55, rot: -0.4, duration: 340, ease: "Quad.easeIn",
                onUpdate: function () { self.dibujarPieza(pz); },
                onComplete: resolve
            });
        });
        return paso1.then(function () {
            return new Promise(function (resolve) {
                self.animar({
                    targets: pz, x: boca.x - 16, y: boca.y + 2, s: 0.05, duration: 260, ease: "Quad.easeIn",
                    onUpdate: function () { self.dibujarPieza(pz); },
                    onComplete: function () { pz.g.destroy(); resolve(); }
                });
            });
        }).then(function () {
            self.motas(boca.x, boca.y, 8, { tex: "fibra", v: 70, sube: 30, g: 40, s0: 0.9, s1: 0.4, vida: 800, giro: 2 });
            self.motas(boca.x, boca.y, 4, { tex: "chispa", v: 50, tint: 0xffd43b, s0: 0.3, vida: 700 });
            // bulto que viaja de la boca hacia el centro y se reparte
            var bulto = { x: obj.medidas.mitad - 40, a: 14 };
            self.cojin.bultos.push(bulto);
            self.animar({
                targets: bulto, x: -40 + Math.random() * 60, a: 0, duration: 900, ease: "Sine.easeOut",
                onComplete: function () { var i = self.cojin.bultos.indexOf(bulto); if (i >= 0) self.cojin.bultos.splice(i, 1); }
            });
            if (demo) {
                self.cojin.fObj = Math.min(1, self.cojin.fObj + 1 / self.relleno.total);
                return null;
            }
            return self.registrar();
        });
    };

    /** Toque sobre el objeto: rellena (si ya se descubrió), intenta con lo seleccionado o muestra lo duro que está. */
    P.tocarObjeto = function (x, y) {
        var self = this;
        this.cojin.rebote = 1;
        if (this.puede("tocarZona")) {
            var id = R.correcto(reto, materiales);
            if (!R.reservar(this.relleno)) return;
            var boca = OBJETOS[reto.objeto].boca(this.L, this.cojin);
            this.motas(x, y, 3, { v: 30, s0: 0.3, vida: 600 });
            this.volarPieza(id, boca.x + 40, boca.y - 40, 460).then(function (pz) {
                self.meterPorcion(pz, false);
            });
            return;
        }
        if (this.seleccion && this.puede("aplicar")) {
            var sel = this.seleccion;
            var bocaS = OBJETOS[reto.objeto].boca(this.L, this.cojin);
            this.cambiarEstado("validacion");
            this.volarPieza(sel, bocaS.x + 80, bocaS.y - 70, 480).then(function (pz) { self.aplicar(pz, "toque"); });
            return;
        }
        // sin material: el objeto muestra su problema (el asiento duro hace ¡toc!, la mesa raspa…)
        var oo = OBJETOS[reto.objeto];
        if (oo.tocarVacio) oo.tocarVacio(this, x, y);
        emitir("toqueVacio", {});
    };

    // ------------------------------------------------------------------ panel de prueba

    P.tocarPrueba = function () {
        var self = this;
        if (!this.seleccion || !this.puede("probar")) { emitir("toqueVacio", { prueba: true }); return; }
        var pr = this.L.prueba;
        this.volarPieza(this.seleccion, pr.x, pr.mesaY - 40, 480).then(function (pz) { self.probar(pz); });
    };

    /** La muestra se aplica de forma temporal al bloque de ensayo (no se gasta ni completa el reto). */
    P.probar = function (pz, demo) {
        var self = this;
        var pr = this.L.prueba;
        if (!demo && !this.puede("probar")) { this.devolver(pz); return Promise.resolve(); }
        if (!demo) this.cambiarEstado("prueba");
        var b = this.bandeja(pz.id);
        if (b) b.crecer = 1.15;
        return new Promise(function (resolve) {
            self.animar({
                targets: pz, x: pr.x - pr.w * 0.1, y: pr.mesaY - 34, s: 0.7, rot: 0, duration: 260, ease: "Quad.easeIn",
                onUpdate: function () { self.dibujarPieza(pz); },
                onComplete: function () {
                    pz.g.destroy();
                    self.ponerEnPrueba(pz.id);
                    var primera = !self.probados[pz.id];
                    self.probados[pz.id] = true;
                    if (!demo) {
                        self.ambiente("prueba", pz.id);
                        emitir("prueba", { id: pz.id, primera: primera, material: materiales[pz.id] });
                        setTimeout(function () {
                            if (self.estado === "prueba") self.cambiarEstado(self.descubierto ? "rellenando" : "resultado-prueba");
                        }, 1300);
                    }
                    resolve();
                }
            });
        });
    };

    P.ponerEnPrueba = function (id) {
        var pb = this.prueba;
        var mat = materiales[id] || {};
        pb.id = id;
        pb.alto = 0;
        pb.reaccionT = 0;
        pb.p = { apretar: 0, temblor: 0, veta: 0, reflejo: -2 };
        pb.luz = 1;
        this.chipPrueba.setText(mat.etiqueta || "");
        this.chipPrueba.setAlpha(1);
        this.chipPrueba.setScale(0.4);
        this.tweens.add({ targets: this.chipPrueba, scale: 1, duration: 400, ease: "Back.easeOut" });
        sonar("material:" + (mat.sonido || ""));
        var pr = this.L.prueba;
        if (mat.reaccion === "duro") this.onda(pr.x - pr.w * 0.1, pr.mesaY - 30, 0.9);
        if (mat.reaccion === "esponjoso") this.nubecitaPuff(pr.x - pr.w * 0.1, pr.mesaY - 50);
    };

    P.retirarPrueba = function () {
        var pb = this.prueba;
        if (!pb.id) return;
        var pr = this.L.prueba;
        this.motas(pr.x - pr.w * 0.1, pr.mesaY - 30, 6, { tex: "chispa", tint: 0x99e9f2, v: 60, s0: 0.3, vida: 600 });
        pb.id = null;
        pb.luz = 0;
        this.chipPrueba.setAlpha(0);
    };

    P.actualizarPrueba = function (dt, t) {
        var g = this.capas.bloque, gl = this.capas.lupa, L = this.L, pr = L.prueba, pb = this.prueba;
        var x = pr.x - pr.w * 0.1, y = pr.mesaY;
        var bw = pr.w * 0.6;
        g.clear();
        // bloque neutro
        g.fillStyle(0xe9d3ae, 1);
        g.fillRoundedRect(x - bw / 2, y - 22, bw, 22, 6);
        g.lineStyle(2, 0xb08d57, 1);
        g.strokeRoundedRect(x - bw / 2, y - 22, bw, 22, 6);
        g.fillStyle(0xf8ead2, 1);
        g.fillRect(x - bw / 2 + 4, y - 19, bw - 8, 5);
        // capa del material de prueba con su reacción
        if (pb.id) {
            var mat = materiales[pb.id] || {};
            pb.reaccionT += dt;
            pb.alto += ((mat.reaccion === "esponjoso" ? 34 : 14) - pb.alto) * Math.min(1, dt * 7);
            var rt = pb.reaccionT, p = pb.p;
            if (mat.reaccion === "esponjoso") {
                // se comprime y recupera su volumen dos veces
                p.apretar = rt < 2.4 ? Math.max(0, Math.sin(rt * Math.PI / 0.8)) * 0.8 * (rt < 1.6 ? 1 : 0.5) : 0;
                if (rt < 2.4 && Math.random() < dt * 6) this.particula("mota", x + (Math.random() - 0.5) * bw, y - 40, { vy: -24, vida: 1000, s0: 0.25, s1: 0.05, depth: 13 });
            } else if (mat.reaccion === "rugoso") {
                p.temblor = rt < 1.2 ? 2.5 : 0;
                if (rt < 1.2 && Math.random() < dt * 14) this.particula("chispa", x + (Math.random() - 0.5) * bw, y - 30, { vida: 400, s0: 0.1, s1: 0.4, tint: 0xffa94d, depth: 13 });
            } else if (mat.reaccion === "duro") {
                p.temblor = rt < 0.5 ? 1.8 : 0;
            } else if (mat.reaccion === "vetas") {
                p.veta = rt < 1.6 ? 0.5 + 0.5 * Math.sin(rt * 6) : 0.2;
            } else if (mat.reaccion === "brillo") {
                p.reflejo = rt < 2 ? ((rt * 1.6) % 2) - 1 : -2;
            }
            g.save();
            g.translateCanvas(x, y - 22);
            var capa = CAPA[mat.dibujo || pb.id];
            if (capa) capa(g, bw, pb.alto, t, p);
            g.restore();
            this.chipPrueba.setPosition(clamp(pr.x, 100, L.W - 100), 350);
        }
        // luz indicadora
        pb.luz = Math.max(pb.id ? 0.35 : 0, pb.luz - dt * 0.8);
        var lx = pr.x - pr.w / 2 + 14, ly = y - 56;
        var colLuz = pb.id ? (pb.id === "algodon" ? 0x69db7c : 0xffd43b) : 0x868e96;
        if (pb.luz > 0.05) { g.fillStyle(colLuz, 0.35 * pb.luz); g.fillCircle(lx, ly, 18); }
        g.fillStyle(pb.id ? colLuz : 0xadb5bd, 1);
        g.fillCircle(lx, ly, 9);
        g.fillStyle(0xffffff, 0.7);
        g.fillCircle(lx - 3, ly - 3, 3);
        // botón para retirar
        var br = this.botonRetirar;
        if (br) {
            g.fillStyle(0xff8787, 1);
            g.fillCircle(br.x, br.y, 14);
            g.lineStyle(3, 0xffffff, 1);
            g.lineBetween(br.x - 5, br.y - 5, br.x + 5, br.y + 5);
            g.lineBetween(br.x + 5, br.y - 5, br.x - 5, br.y + 5);
            g.lineStyle(2, 0xc92a2a, 1);
            g.strokeCircle(br.x, br.y, 14);
        }
        // lupa: la textura de cerca
        gl.clear();
        var lupaX = pr.x + pr.w * 0.36, lupaY = y - 72, r = 28;
        gl.save();
        gl.translateCanvas(lupaX, lupaY);
        if (pb.id && LUPA[pb.id]) LUPA[pb.id](gl, r, t);
        else { gl.fillStyle(0xe7f5ff, 1); gl.fillCircle(0, 0, r); }
        gl.restore();
        this.textoQuestion.setVisible(!pb.id);
        gl.lineStyle(7, 0xf783ac, 1);
        gl.strokeCircle(lupaX, lupaY, r + 2);
        gl.fillStyle(0xffffff, 0.45);
        gl.fillEllipse(lupaX - 12, lupaY - 13, 14, 8);
    };

    // ------------------------------------------------------------------ el objeto (sillón)

    P.actualizarCojin = function (dt, t) {
        var c = this.cojin, L = this.L, obj = OBJETOS[reto.objeto];
        // el relleno visible crece con un rebote elástico
        var dif = c.fObj - c.f;
        c.vel = (c.vel || 0) + dif * dt * 60;
        c.vel *= Math.pow(0.04, dt);
        c.f += c.vel * dt;
        if (Math.abs(dif) < 0.001 && Math.abs(c.vel) < 0.001) { c.f = c.fObj; c.vel = 0; }
        c.rebote = Math.max(0, c.rebote - dt * 4);
        if (c.restDibujado !== c.rest || c.restDibujado == null || c.rest > 0) {
            obj.marco(this.capas.sillon, L, c.rest, t);
            c.restDibujado = c.rest;
        }
        if (obj.actualizar) obj.actualizar(this, dt, t);
        obj.cuerpo(this.capas.cojin, L, c, t);
        // indicador integrado en el objeto (en el sillón, su delantal)
        var gi = this.capas.indicador;
        gi.clear();
        var cx = L.sillon.x, AS = L.sillon.asiento;
        gi.fillStyle(0xfff9db, 1);
        gi.fillRoundedRect(cx - 132, AS + 19, 264, 42, 12);
        gi.lineStyle(2, 0xd9a066, 1);
        gi.strokeRoundedRect(cx - 132, AS + 19, 264, 42, 12);
        var n = this.relleno.total, h = this.relleno.hechos;
        var paso = 236 / n;
        for (var i = 0; i < n; i++) {
            var lleno = i < h;
            var px = cx - 118 + paso * (i + 0.5);
            var pop = lleno && i === h - 1 ? 1 + 0.25 * Math.max(0, Math.sin(Math.min(1, (this.t - (this.tPop || 0)) / 400) * Math.PI)) : 1;
            if (reto.icono === "estrella") estrellita(gi, px, AS + 41, 0.85 * pop, lleno);
            else nubecita(gi, px, AS + 48, 0.85 * pop, lleno);
        }
        this.textoIndicador.setPosition(cx, AS + 29);
    };

    // ------------------------------------------------------------------ foco (destacar el cojín) y pistas

    P.dibujarFoco = function (dt) {
        var f = this.foco;
        f.on += (f.obj - f.on) * Math.min(1, dt * 5);
        var g = this.capas.foco;
        g.clear();
        if (f.on < 0.01) return;
        var L = this.L;
        var boca = OBJETOS[reto.objeto].boca(L, this.cojin);
        var cx = L.sillon.x + 30, cy = L.sillon.asiento - 40;
        var r = 215;
        // oscuridad con un agujero redondo (polígono "ojo de cerradura": rectángulo + círculo al revés)
        for (var k = 0; k < 3; k++) {
            var rr = r + k * 16;
            var pts = [{ x: -10, y: -10 }, { x: L.W + 10, y: -10 }, { x: L.W + 10, y: H + 10 }, { x: -10, y: H + 10 }, { x: -10, y: -10 }];
            for (var i = 0; i <= 48; i++) {
                var an = -Math.PI / 2 - i / 48 * Math.PI * 2;
                pts.push({ x: cx + Math.cos(an) * rr, y: cy + Math.sin(an) * rr });
            }
            g.fillStyle(0x1c1440, 0.17 * f.on);
            g.fillPoints(pts, true);
        }
        g.lineStyle(6, 0xffd43b, 0.9 * f.on);
        g.strokeCircle(boca.x, boca.y, 40 + 6 * Math.sin(this.t / 160));
        // flecha que señala la funda abierta
        var ay = boca.y - 70 - 8 * Math.sin(this.t / 200);
        g.fillStyle(0xffd43b, f.on);
        g.fillTriangle(boca.x - 16, ay, boca.x + 16, ay, boca.x, ay + 24);
        g.fillRect(boca.x - 6, ay - 26, 12, 28);
    };

    /** Pista visual: "boca" ilumina la abertura; un id hace brillar esa bandeja. null la apaga. */
    P.pista = function (id) { this.pistaId = id || null; };

    // ------------------------------------------------------------------ secuencias que espera el flujo

    P.presentarTaller = function () {
        var self = this;
        var cam = this.cameras.main;
        cam.setAlpha(1);
        cam.fadeIn(500, 255, 255, 255);
        this.animar({ targets: cam, zoom: 1, duration: 1700, ease: "Sine.easeInOut" });
        setTimeout(function () { self.amb.lampara[0] = 1.2; sonar("aparece"); }, 500);
        setTimeout(function () { self.amb.lampara[1] = 1.2; self.amb.lamparaBase = 0.25; }, 900);
        setTimeout(function () { self.amb.robotSalto = 0.6; sonar("robot"); }, 1300);
        return sleep(1800);
    };

    /** Zeus se sienta en el asiento duro: ¡TOC! cómico, el sillón tiembla y suelta polvillo. */
    P.golpeDuro = function () {
        var self = this;
        var L = this.L;
        var cx = L.sillon.x, AS = L.sillon.asiento;
        sonar("sillonDuro");
        this.onda(cx, AS - 10, 1.4);
        this.motas(cx, AS - 6, 10, { tex: "punto", tint: 0xc98b4f, v: 90, sube: 20, g: 200, s0: 0.5, s1: 0.2, vida: 700 });
        this.textoToc.setPosition(cx + 120, AS - 120).setAlpha(1).setScale(0.3).setAngle(-12);
        this.tweens.add({ targets: this.textoToc, scale: 1.1, duration: 260, ease: "Back.easeOut" });
        this.tweens.add({ targets: this.textoToc, alpha: 0, y: AS - 160, delay: 900, duration: 400 });
        var cam = this.cameras.main;
        cam.shake(260, 0.006);
        return sleep(700);
    };

    P.destacar = function (on) { this.foco.obj = on ? 1 : 0; };

    P.cojinCompleto = function () {
        var self = this, c = this.cojin, L = this.L;
        c.fObj = 1;
        c.vel = (c.vel || 0) + 1.6;
        sonar("inflar");
        for (var i = 0; i < 24; i++) {
            this.particula("mota", L.sillon.x + (Math.random() - 0.5) * 300, L.sillon.asiento - 40, { vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, g: 30, vida: 1600, s0: 0.5, s1: 0.1, flotar: 20 });
        }
        this.amb.lampara[0] = this.amb.lampara[1] = 1.3;
        return sleep(1300);
    };

    /** Aguja con hilo rosa que cose la abertura de un lado a otro. */
    P.coser = function () {
        var self = this, c = this.cojin;
        var g = this.add.graphics().setDepth(30);
        var o = { u: 0 };
        var puntadas = 0;
        return new Promise(function (resolve) {
            self.animar({
                targets: o, u: 1, duration: 2000, ease: "Linear",
                onUpdate: function () {
                    c.cosido = o.u;
                    var boca = OBJETOS[reto.objeto].boca(self.L, c);
                    var x = boca.x - 23 + 46 * o.u, y = boca.y - 14 + Math.sin(o.u * Math.PI * 6) * 10;
                    g.clear();
                    g.lineStyle(3, 0xf06595, 1);
                    g.lineBetween(boca.x - 23, boca.y, x, y);
                    g.lineStyle(4, 0xced4da, 1);
                    g.lineBetween(x, y, x + 26, y - 22);
                    g.fillStyle(0xf8f9fa, 1);
                    g.fillCircle(x + 26, y - 22, 3);
                    if (Math.floor(o.u * 6) > puntadas) {
                        puntadas = Math.floor(o.u * 6);
                        sonar("puntada");
                        self.particula("chispa", x, y, { vida: 500, s0: 0.1, s1: 0.6, tint: 0xf783ac, giro: 3 });
                    }
                },
                onComplete: function () {
                    g.destroy();
                    c.cosido = 1;
                    sonar("brillo");
                    resolve();
                }
            });
            setTimeout(function () { c.cosido = 1; g.destroy(); resolve(); }, 3200);
        });
    };

    /** El sillón queda restaurado: barniz, moño, botones de capitoné, brillo y motas. */
    P.restaurar = function () {
        var self = this, c = this.cojin, L = this.L;
        sonar("acierto");
        this.animar({ targets: c, rest: 1, duration: 1100, ease: "Sine.easeOut" });
        for (var i = 0; i < 18; i++) {
            this.particula("chispa", L.sillon.x + (Math.random() - 0.5) * 360, L.sillon.asiento - 80 - Math.random() * 180, { vida: 1000 + Math.random() * 600, s0: 0.1, s1: 0.7, tint: [0xffd43b, 0xffffff, 0xf783ac][i % 3], giro: 3 });
        }
        this.amb.lamparaBase = 0.6;
        return sleep(1400);
    };

    /** La mano de Zeus aprieta el cojín en x (mundo). */
    P.hundir = function (x, ms) {
        var c = this.cojin;
        c.hundirX = x - this.L.sillon.x;
        var self = this;
        return new Promise(function (resolve) {
            self.animar({ targets: c, hundir: 1, duration: (ms || 700) / 2, ease: "Sine.easeOut", yoyo: true, onComplete: resolve });
            setTimeout(resolve, (ms || 700) + 300);
        });
    };

    /** Compresión del cojín al sentarse (0 libre, 1 aplastado). */
    P.sentarCojin = function (v, ms) {
        var c = this.cojin, self = this;
        return new Promise(function (resolve) {
            self.animar({ targets: c, squash: v, duration: ms || 600, ease: v > c.squash ? "Quad.easeIn" : "Back.easeOut", onComplete: resolve });
            setTimeout(resolve, (ms || 600) + 300);
        });
    };

    P.fiesta = function (on) {
        this.amb.fiesta = !!on;
        this.amb.banderinObj = on ? 1.4 : 0.3;
        this.amb.engranajeObj = on ? 1.2 : 0.2;
        this.amb.lamparaBase = on ? 0.9 : 0.6;
        if (on) { sonar("robot"); this.amb.robotSalto = 1; }
    };

    // ------------------------------------------------------------------ demostración automática (no cuenta)

    /**
     * mano(x, y, fase) mueve la mano del tutorial (coordenadas del mundo). Enseña cómo se juega SIN revelar el
     * material correcto: el asiento duro, explorar dos muestras que no sirven, probar otra en el panel y llevar una
     * al cojín, donde rebota. Al final todo vuelve a cero.
     */
    P.demo = function (mano) {
        var self = this;
        var L = this.L;
        this.demoActiva = true;
        this.demoCancelada = false;
        var vivo = function () { return !self.demoCancelada; };
        var esperar = function (ms) { return vivo() ? sleep(ms) : Promise.resolve(); };
        var ir = function (x, y, ms) {
            if (!vivo()) return Promise.resolve();
            mano(x, y, "viaja");
            return esperar(ms || 600);
        };
        var algodon = this.bandeja(R.correcto(reto, materiales));
        var otras = this.bandejas.filter(function (b) { return b !== algodon; });
        var boca = function () { return OBJETOS[reto.objeto].boca(self.L, self.cojin); };
        var arrastrar = function (b, hx, hy, alSoltar) {
            if (!vivo()) return Promise.resolve();
            mano(b.x, b.y - 10, "presiona");
            var pz = self.crearPieza(b.id, b.x, b.y - 16);
            b.crecer = 0.75;
            var o = { u: 0 };
            var x0 = b.x, y0 = b.y - 16;
            return new Promise(function (resolve) {
                self.animar({
                    targets: o, u: 1, duration: 1100, ease: "Sine.easeInOut",
                    onUpdate: function () {
                        pz.x = lerp(x0, hx, o.u);
                        pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 70;
                        self.dibujarPieza(pz);
                        if (vivo()) mano(pz.x, pz.y + 20, "presiona");
                        if (b.mat.reaccion === "esponjoso" && Math.random() < 0.25) self.particula("fibra", pz.x, pz.y, { vy: 14, vida: 600, s0: 0.7, s1: 0.3, depth: 47 });
                    },
                    onComplete: function () { resolve(alSoltar(pz)); }
                });
            });
        };
        var pasos = Promise.resolve()
            .then(function () { mano(L.sillon.x - 40, L.sillon.asiento - 60, "aparece"); return esperar(500); })
            // 1. el asiento está duro: toc y no se hunde
            .then(function () { if (!vivo()) return; mano(L.sillon.x - 40, L.sillon.asiento - 12, "presiona"); sonar("material:piedra"); self.onda(L.sillon.x - 40, L.sillon.asiento - 8, 0.7); return esperar(700); })
            // 2. explorar dos muestras que no sirven
            .then(function () { return ir(otras[0].x, otras[0].y - 10, 700); })
            .then(function () { if (!vivo()) return; mano(otras[0].x, otras[0].y - 10, "presiona"); self.reaccionMuestra(otras[0], true); self.ambiente("explora", otras[0].id); return esperar(900); })
            .then(function () { return ir(otras[1].x, otras[1].y - 10, 600); })
            .then(function () { if (!vivo()) return; mano(otras[1].x, otras[1].y - 10, "presiona"); self.reaccionMuestra(otras[1], true); self.ambiente("explora", otras[1].id); return esperar(900); })
            // 3. otra muestra (que tampoco sirve) se lleva al panel de prueba para ver cómo es
            .then(function () { return arrastrar(otras[2], L.prueba.x - L.prueba.w * 0.1, L.prueba.mesaY - 40, function (pz) { return self.probar(pz, true); }); })
            .then(function () { return esperar(1400); })
            // 4. se lleva una al cojín: no sirve, rebota y vuelve a su bandeja
            .then(function () { return arrastrar(otras[0], boca().x + 20, boca().y - 20, function (pz) { return self.rechazar(pz, true); }); })
            .then(function () { return esperar(500); })
            // 5. la mano recorre la cinta: hay que seguir buscando
            .then(function () { return ir(otras[3].x, otras[3].y - 30, 700); })
            .then(function () { return ir(otras[1].x, otras[1].y - 30, 700); })
            .then(function () { return esperar(400); });
        return pasos.then(function () { self.limpiarDemo(); }, function (e) { self.limpiarDemo(); throw e; });
    };

    P.cancelarDemo = function () { this.demoCancelada = true; };

    /** Deja el cojín vacío y el panel limpio, como antes de la demo. */
    P.limpiarDemo = function () {
        this.demoActiva = false;
        this.cojin.fObj = 0;
        this.cojin.bultos.length = 0;
        this.retirarPrueba();
        this.seleccion = null;
        this.vistos = {};
        this.probados = {};
        this.bandejas.forEach(function (b) { b.apretarObj = 0; b.crecer = 1; b.chipT = 0; });
        this.amb.robotMira = null;
        this.ambiente("calma");
    };

    // ------------------------------------------------------------------ coordenadas y Phaser

    function lienzoRect() {
        var c = juego && juego.canvas;
        return c ? c.getBoundingClientRect() : null;
    }

    function aPantalla(x, y) {
        var r = lienzoRect();
        var w = escena ? escena.L.W : W;
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / w, y: r.top + y * r.height / H };
    }

    function aMundo(x, y) {
        var r = lienzoRect();
        var w = escena ? escena.L.W : W;
        if (!r) return { x: x, y: y };
        return { x: (x - r.left) * w / r.width, y: (y - r.top) * H / r.height };
    }

    /** Ancho del mundo que llena la pantalla horizontal (alto fijo 720). */
    function anchoPara(elem) {
        var w = elem.clientWidth || global.innerWidth || 1280;
        var h = elem.clientHeight || global.innerHeight || 720;
        var ancho = Math.round(clamp(H * w / Math.max(1, h), 960, 1700));
        // FIT: la escala la decide el lado que más limita
        escalaPantalla = Math.max(0.2, Math.min(w / ancho, h / H));
        return ancho;
    }

    function reacomodar() {
        if (!juego || !escena || !el) return;
        var antes = escalaPantalla;
        var w = anchoPara(el);
        if (w !== escena.L.W) {
            juego.scale.setGameSize(w, H);
            escena.acomodar(w);
        } else if (Math.abs(antes - escalaPantalla) > 0.01) {
            escena.acomodar(w);
        }
        juego.scale.refresh();
    }

    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([
            Promise.all([document.fonts.load("700 20px Fredoka"), document.fonts.load("600 20px Fredoka")]),
            sleep(1500)
        ]).catch(function () { /* sin fuente: Arial */ });
    }

    function crearJuego() {
        W = anchoPara(el);
        juego = new Phaser.Game({
            type: Phaser.AUTO,
            parent: el,
            backgroundColor: "#f3e1c2",
            banner: false,
            scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
            input: { activePointers: 2 },
            render: { antialias: true },
            scene: [EscenaTaller]
        });
        global.__pedniaPhaserGame = juego;
    }

    function conEscena(fn) {
        return function () {
            if (!escena) return Promise.resolve();
            return fn.apply(null, arguments);
        };
    }

    global.EscenaTaller = {
        montar: function (contenedor, config) {
            el = contenedor;
            cfg = config;
            materiales = config.materiales || {};
            retos = config.retos || [];
            retoIdx = 0;
            reto = retos[0] || {};
            retos.forEach(function (r, i) {
                var avisos = R.revisarReto(r, materiales);
                if (avisos.length) console.warn("[Taller] avisos del reto " + (i + 1), avisos);
                if (!OBJETOS[r.objeto]) console.warn("[Taller] el reto " + (i + 1) + " pide un objeto que no existe: " + r.objeto);
            });
            if (!Phaser || !el || !OBJETOS[reto.objeto]) return Promise.resolve(false);
            return fuentesListas().then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    crearJuego();
                    setTimeout(function () {
                        if (espera === resolve) { espera = null; resolve(!!escena); }
                    }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (nombre, fn) { cb[nombre] = fn; },
        reacomodar: reacomodar,
        estado: function (n) {
            if (n && escena && R.esEstado(n)) escena.cambiarEstado(n);
            return escena ? escena.estado : null;
        },
        entrada: function (on) { if (escena) { escena.entradaOn = !!on; escena.tQuieto = 0; if (!on) escena.hover = null; } },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        pista: function (id) { if (escena) escena.pista(id); },
        presentarTaller: conEscena(function () { return escena.presentarTaller(); }),
        golpeDuro: conEscena(function () { return escena.golpeDuro(); }),
        destacar: function (on) { if (escena) escena.destacar(on); },
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.cancelarDemo(); },
        cojinCompleto: conEscena(function () { return escena.cojinCompleto(); }),
        coser: conEscena(function () { return escena.coser(); }),
        restaurar: conEscena(function () { return escena.restaurar(); }),
        hundir: conEscena(function (x, ms) { return escena.hundir(x, ms); }),
        sentarCojin: conEscena(function (v, ms) { return escena.sentarCojin(v, ms); }),
        fiesta: function (on) { if (escena) escena.fiesta(on); },
        ambiente: function (ev, id) { if (escena) escena.ambiente(ev, id); },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll();
        },
        /** Medidas del mundo para colocar a Zoe y Zeus. */
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        /** Altura del cojín en el centro del sillón (donde se sienta Zeus). */
        cargarReto: conEscena(function (i) { return escena.cargarReto(i); }),
        introObjeto: conEscena(function () { var o = OBJETOS[reto.objeto]; return o.intro ? o.intro(escena) : null; }),
        finalObjeto: conEscena(function () { var o = OBJETOS[reto.objeto]; return o.final ? o.final(escena) : null; }),
        demoTrabajo: conEscena(function (mano) {
            var o = OBJETOS[reto.objeto];
            if (!o.demo) return null;
            escena.demoActiva = true;
            escena.demoCancelada = false;
            var fin = function () { escena.demoActiva = false; };
            return Promise.resolve(o.demo(escena, mano)).then(fin, fin);
        }),
        retoActual: function () { return { idx: retoIdx, total: retos.length, reto: reto }; },
        alturaAsiento: function () {
            if (!escena || !OBJETOS[reto.objeto].arriba) return 420;
            return OBJETOS[reto.objeto].arriba(escena.L, escena.cojin, 0);
        },
        relleno: function () { return escena ? { hechos: escena.relleno.hechos, total: escena.relleno.total, lleno: escena.relleno.lleno, descubierto: escena.descubierto } : null; },
        aPantalla: aPantalla,
        aMundo: aMundo,
        /** Pruebas sin dedo real (las mismas rutas que la entrada). */
        probar: {
            tocar: function (id) {
                var b = escena && escena.bandeja(id);
                if (!b || !escena.entradaOn || !escena.puede("explorar")) return false;
                escena.explorar(b, true);
                return true;
            },
            arrastrar: function (id, destino) {
                var b = escena && escena.bandeja(id);
                if (!b || !escena.entradaOn || !escena.puede("arrastrar")) return false;
                escena.explorar(b, true);
                escena.empezarArrastre(b, b.x, b.y);
                var L = escena.L, x, y;
                if (destino === "prueba") { x = L.prueba.x; y = L.prueba.mesaY - 40; }
                else { var bo = OBJETOS[reto.objeto].boca(L, escena.cojin); x = bo.x; y = bo.y; }
                escena.arrastre.x = x; escena.arrastre.y = y;
                escena.soltarArrastre(x, y);
                return true;
            },
            tocarCojin: function () {
                if (!escena || !escena.entradaOn) return false;
                escena.tocarObjeto(escena.L.sillon.x, escena.L.sillon.asiento - 30);
                return true;
            },
            tocarPrueba: function () { if (!escena || !escena.entradaOn) return false; escena.tocarPrueba(); return true; },
            /** Una unidad de la mecánica del reto (frotar una mancha, trazar un tramo, un golpe de martillo). */
            trabajar: function () {
                var o = OBJETOS[reto.objeto];
                if (!escena || !escena.entradaOn || !o.autoPaso || !escena.puede("tocarZona") || !escena.cojin.equipado) return false;
                o.autoPaso(escena);
                return true;
            },
            retirar: function () { if (!escena) return false; escena.retirarPrueba(); return true; },
            vibrar: vibrar,
            escena: function () { return escena; }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
