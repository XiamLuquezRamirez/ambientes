/**
 * EscenaTaller — reto 2 del Taller de restauración y texturas: «¡La mesa mágica de madera rústica!» (Phaser 4).
 *
 * Misma base que el reto 1 (el sillón): mundo de 720 de alto con ancho 960..1700, cinta de 5 bandejas abajo,
 * robots, engranajes, banderines y lámparas del taller, partículas propias, `animar` (tween con respaldo por
 * tiempo) y las mismas coordenadas para que script.js coloque a Zoe y Zeus. Lo propio es la zona de carpintería
 * (banco con cajones, tablero de herramientas que se mecen, frascos de clavos, tablones, virutas, cartel luminoso,
 * lupa de restauración que vuela hasta la muestra tocada) y la superficie que se lija.
 *
 * Cuatro niveles (config.retos), cada uno con su objeto (OBJETOS: mesa, cofre, letrero, puerta), su grabado
 * escondido (GRABADOS: mapa, llave, barco, sol), su dirección de frote (de lado a lado, de arriba abajo o libre),
 * sus muestras y, la puerta, dos fases (lija gruesa para la pintura y lija fina para la aspereza). La superficie
 * es una cuadrícula de celdas (ReglasTaller.crearLijado) que la lija va limpiando.
 *
 * No decide (ReglasTaller valida y mide el lijado) ni enlaza pantallas (script.js).
 *
 * Eventos (EscenaTaller.al): explora {id, primera, correcta}, rechazo {id}, descubierto {id}, lijado {p, total,
 * estado}, completo {ultima}, toqueVacio, fuera, direccion, ayuda {veces}, arrastre {id}, estado, sonido (nombre).
 */
(function (global) {
    "use strict";

    var Phaser = global.Phaser;
    var R = global.ReglasTaller;
    var H = 720;
    var W = 1280;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";

    var cfg = null, retos = [], nivel = 0, fase = 0, reto = null, req = null, materiales = {};
    var el = null, juego = null, escena = null, espera = null;
    /** Píxeles de pantalla por unidad del mundo (para dejar libres los botones redondos). */
    var escalaPantalla = 1;
    var cb = {};

    function emitir(n, d) {
        if (!cb[n]) return;
        try { cb[n](d); } catch (e) { console.error("[Taller] evento " + n, e); }
    }
    function sonar(n) { emitir("sonido", n); }

    /** Nivel n y fase f: reto (el nivel) y req (lo que pide la fase: necesita, dirección, capa, textos…). */
    function ponerNivel(n, f) {
        nivel = Math.max(0, Math.min(retos.length - 1, n || 0));
        reto = retos[nivel] || {};
        fase = f || 0;
        req = R.requisito(reto, fase);
    }

    var tVibra = 0;
    /** Vibración háptica breve, solo si el navegador la admite y no muy seguida. */
    function vibrar(patron) {
        if (!cfg || (cfg.juego && cfg.juego.vibracion === false)) return false;
        var nav = global.navigator;
        if (!nav || typeof nav.vibrate !== "function" || !patron) return false;
        if (nav.userActivation && !nav.userActivation.hasBeenActive) return false;
        var ahora = Date.now();
        if (ahora - tVibra < 260) return false;
        tVibra = ahora;
        try { return nav.vibrate(patron); } catch (e) { return false; }
    }

    // ------------------------------------------------------------------ utilidades

    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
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

    /** Recorta un polígono contra un rectángulo (reflejos del vidrio, la seda y el metal). */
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

    // ------------------------------------------------------------------ dibujo de las muestras (centradas en 0,0)

    var PUFFS = [
        [-0.30, 0.10, 0.25], [-0.08, -0.06, 0.31], [0.20, 0.04, 0.27], [0.38, 0.17, 0.19], [-0.44, 0.22, 0.17],
        [0.04, 0.20, 0.27], [-0.20, -0.20, 0.21], [0.18, -0.18, 0.21], [-0.30, 0.28, 0.18], [0.28, 0.27, 0.18]
    ];

    /** Colores de los granos de la lija (oscuros, medios y brillantes). */
    var GRANOS = [0x5c3a1a, 0x8a5a2b, 0xb98245, 0xf3dcae];

    /** Contorno ondulado de una hoja (lijas). */
    function bordeHoja(x0, y0, sw, sh, dx, dy) {
        var pts = [], i, n = 14;
        for (i = 0; i <= n; i++) pts.push({ x: x0 + sw * i / n + dx, y: y0 + Math.sin(i * 1.7) * 1.8 + dy });
        for (i = 1; i <= n; i++) pts.push({ x: x0 + sw + Math.sin(i * 2.3) * 1.8 + dx, y: y0 + sh * i / n + dy });
        for (i = n - 1; i >= 0; i--) pts.push({ x: x0 + sw * i / n + dx, y: y0 + sh + Math.sin(i * 1.3) * 1.8 + dy });
        for (i = n - 1; i > 0; i--) pts.push({ x: x0 + Math.sin(i * 2.9) * 1.8 + dx, y: y0 + sh * i / n + dy });
        return pts;
    }

    /** Hoja de lija: o = { fondo, borde, granos: [mín, máx] de radio, densidad (área por grano), colores }. */
    function hojaLija(g, w, h, t, p, o) {
        var a = p.alfa == null ? 1 : p.alfa;
        var jx = (p.temblor || 0) * Math.sin(t / 18);
        var sw = w * 0.84, sh = h * 0.66;
        var x0 = -sw / 2 + jx, y0 = -sh / 2 + 2;
        g.fillStyle(0x5c3a1a, 0.25 * a);
        g.fillPoints(bordeHoja(x0, y0, sw, sh, 4, 6), true);
        g.fillStyle(o.fondo, a);
        var forma = bordeHoja(x0, y0, sw, sh, 0, 0);
        g.fillPoints(forma, true);
        var rnd = prng(77);
        var n = Math.round(sw * sh / o.densidad);
        var cols = o.colores || GRANOS;
        for (var i = 0; i < n; i++) {
            var gx = x0 + 5 + rnd() * (sw - 10), gy = y0 + 4 + rnd() * (sh - 8);
            var tipo = Math.floor(rnd() * cols.length);
            g.fillStyle(cols[tipo], a);
            g.fillCircle(gx, gy, o.granos[0] + rnd() * (o.granos[1] - o.granos[0]));
        }
        g.lineStyle(2.5, o.borde, a);
        g.strokePoints(forma, true);
        g.fillStyle(0xf6ead0, a);
        g.fillTriangle(x0 + sw, y0 + sh - 22, x0 + sw, y0 + sh, x0 + sw - 22, y0 + sh);
        g.fillStyle(0xdcc08f, a);
        g.fillTriangle(x0 + sw - 22, y0 + sh, x0 + sw, y0 + sh - 22, x0 + sw - 19, y0 + sh - 19);
        var fr = clamp(p.friccion || 0, 0, 1);
        if (fr > 0.02) {
            g.lineStyle(2.5, 0xfff3bf, fr * a);
            for (var k = 0; k < 4; k++) {
                var yy = y0 + sh * (0.22 + k * 0.18);
                var xx = x0 + sw * (0.18 + ((t / 240 + k * 0.3) % 1) * 0.6);
                g.lineBetween(xx - 14, yy, xx + 14, yy - 3);
            }
        }
    }

    /**
     * p: { apretar 0..1, separar 0..1, temblor (px), veta 0..1, reflejo -2..1.6, friccion 0..1, ondear 0..1,
     *      astillas 0..1, alfa }
     */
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

        /** Hoja de lija: papel marrón con bordes ondulados, granos visibles y la esquina doblada. */
        lija: function (g, w, h, t, p) {
            hojaLija(g, w, h, t, p, { fondo: 0xc08a4b, borde: 0x7a4a22, granos: [0.9, 2.7], densidad: 30 });
        },
        /** Lija gruesa: oscura, granos grandes y separados. */
        lijaGruesa: function (g, w, h, t, p) {
            hojaLija(g, w, h, t, p, { fondo: 0x8a5a2b, borde: 0x4a2c12, granos: [1.8, 3.8], densidad: 46, colores: [0x3d2512, 0x5c3a1a, 0xc9a26a, 0xf3dcae] });
        },
        /** Lija fina: clara, granitos muy pequeños y apretados. */
        lijaFina: function (g, w, h, t, p) {
            hojaLija(g, w, h, t, p, { fondo: 0xe9c98f, borde: 0xb08a55, granos: [0.5, 1.1], densidad: 10, colores: [0xc9a26a, 0xb08a55, 0xfff3d6] });
        },

        /** Tablón de madera rugosa: bordes imperfectos, vetas marcadas, nudo y astillas levantadas. */
        maderaRugosa: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 25);
            var sw = w * 0.9, sh = h * 0.5;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 6;
            var rnd = prng(41);
            var arriba = [], abajo = [], i;
            for (i = 0; i <= 12; i++) {
                arriba.push({ x: x0 + sw * i / 12, y: y0 + (rnd() - 0.5) * 6 });
                abajo.push({ x: x0 + sw * i / 12, y: y0 + sh + (rnd() - 0.5) * 6 });
            }
            var forma = arriba.concat(abajo.reverse());
            g.fillStyle(0x5c3a1a, 0.25 * a);
            g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 7 }; }), true);
            g.fillStyle(0xb07a45, a);
            g.fillPoints(forma, true);
            g.fillStyle(0xc98f55, a);
            g.fillRect(x0 + 6, y0 + 4, sw - 12, sh * 0.22);
            for (i = 0; i < 6; i++) {
                var yy = y0 + sh * (0.12 + i * 0.15);
                var brilla = i === 2 || i === 4 ? clamp(p.veta || 0, 0, 1) : 0;
                g.lineStyle(brilla > 0.05 ? 3 + brilla * 2 : 2.2, brilla > 0.05 ? 0xffe8a3 : 0x7a4a22, brilla > 0.05 ? 0.5 + brilla * 0.5 : 0.85 * a);
                g.beginPath();
                for (var k = 0; k <= 14; k++) {
                    var xx = x0 + 4 + (sw - 8) * k / 14;
                    var yv = yy + Math.sin(k * 1.3 + i * 2.1) * 3.2 + (k % 3 === 0 ? 1.5 : 0);
                    if (k === 0) g.moveTo(xx, yv); else g.lineTo(xx, yv);
                }
                g.strokePath();
            }
            g.fillStyle(0x8a5a2b, a);
            g.fillEllipse(x0 + sw * 0.3, y0 + sh * 0.55, 20, 11);
            g.fillStyle(0x5c3a1a, a);
            g.fillEllipse(x0 + sw * 0.3, y0 + sh * 0.55, 9, 5);
            for (i = 0; i < 14; i++) {
                g.fillStyle(0x6b4220, 0.7 * a);
                g.fillCircle(x0 + 6 + rnd() * (sw - 12), y0 + 5 + rnd() * (sh - 10), 1 + rnd());
            }
            var salto = clamp(p.astillas || 0, 0, 1);
            g.fillStyle(0xe8c08a, a);
            g.lineStyle(1.5, 0x7a4a22, a);
            [[0.16, 0], [0.47, 0], [0.74, 0], [0.6, 1], [0.88, 1]].forEach(function (s, k) {
                var sx = x0 + sw * s[0];
                var sy = s[1] ? y0 + sh : y0;
                var dir = s[1] ? 1 : -1;
                var alto = (9 + (k % 2) * 4) * (1 + 0.6 * salto * Math.abs(Math.sin(t / 60 + k)));
                var tri = [{ x: sx - 4, y: sy }, { x: sx + 5, y: sy }, { x: sx + 7 + k % 2 * 3, y: sy + dir * alto }];
                g.fillPoints(tri, true);
                g.strokePoints(tri, true);
            });
            g.lineStyle(3, 0x6b4220, a);
            g.strokePoints(forma, true);
        },

        /** Corteza de árbol: placas oscuras con grietas profundas. */
        corteza: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 22);
            var sw = w * 0.84, sh = h * 0.62;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 4;
            var rnd = prng(19);
            var forma = [], i;
            for (i = 0; i <= 10; i++) forma.push({ x: x0 + sw * i / 10, y: y0 + (rnd() - 0.5) * 8 });
            for (i = 10; i >= 0; i--) forma.push({ x: x0 + sw * i / 10, y: y0 + sh + (rnd() - 0.5) * 8 });
            g.fillStyle(0x3d2512, 0.25 * a);
            g.fillPoints(forma.map(function (q) { return { x: q.x + 4, y: q.y + 6 }; }), true);
            g.fillStyle(0x6b4220, a);
            g.fillPoints(forma, true);
            // placas en relieve
            for (i = 0; i < 6; i++) {
                var px = x0 + 6 + i * (sw - 12) / 6, pw = (sw - 12) / 6 - 4;
                var salto = clamp(p.astillas || 0, 0, 1) * (i % 2 ? 3 : -2) * Math.abs(Math.sin(t / 70 + i));
                g.fillStyle(i % 2 ? 0x8a5a2b : 0x7a4a22, a);
                g.fillRoundedRect(px + 2, y0 + 6 + (i % 3) * 3 + salto, pw, sh - 14 - (i % 2) * 6, 4);
                g.fillStyle(0xa8692f, 0.7 * a);
                g.fillRect(px + 4, y0 + 8 + (i % 3) * 3 + salto, pw * 0.35, sh - 22);
            }
            g.lineStyle(2.5, 0x2e1a0b, a);
            for (i = 1; i < 6; i++) {
                var gx = x0 + 6 + i * (sw - 12) / 6;
                g.beginPath(); g.moveTo(gx, y0 + 2);
                for (var k = 1; k <= 5; k++) g.lineTo(gx + Math.sin(k * 2 + i) * 3, y0 + sh * k / 5);
                g.strokePath();
            }
            g.lineStyle(3, 0x3d2512, a);
            g.strokePoints(forma, true);
        },

        /** Cartón corrugado: canto ondulado a la vista y rayitas paralelas. */
        carton: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 20);
            var sw = w * 0.84, sh = h * 0.56;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 4;
            g.fillStyle(0x7a4a22, 0.2 * a);
            g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 4);
            g.fillStyle(0xd4a373, a);
            g.fillRoundedRect(x0, y0, sw, sh, 4);
            g.lineStyle(1.5, 0xb07a45, 0.8 * a);
            for (var i = 1; i < 9; i++) g.lineBetween(x0 + sw * i / 9, y0 + 14, x0 + sw * i / 9, y0 + sh - 3);
            // canto: la onda de dentro del cartón
            var on = 1 + 0.6 * clamp(p.ondear || 0, 0, 1) * Math.abs(Math.sin(t / 60));
            g.fillStyle(0xe6c79c, a);
            g.fillRect(x0, y0, sw, 12);
            g.lineStyle(2, 0x8a5a2b, a);
            g.beginPath();
            for (var k = 0; k <= 40; k++) {
                var xx = x0 + sw * k / 40, yy = y0 + 6 + Math.sin(k / 40 * Math.PI * 12) * 4 * on;
                if (k === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
            }
            g.strokePath();
            g.lineStyle(2.5, 0x8a5a2b, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 4);
        },

        /** Esponja: bloque amarillo con huequitos y la capa verde de fregar. */
        esponja: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var ap = clamp(p.apretar || 0, 0, 1);
            var sw = w * 0.78 * (1 + 0.12 * ap), sh = h * 0.6 * (1 - 0.38 * ap);
            var x0 = -sw / 2, y0 = h * 0.3 - sh;
            g.fillStyle(0x7a4a22, 0.18 * a);
            g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 12);
            g.fillStyle(0xffd43b, a);
            g.fillRoundedRect(x0, y0, sw, sh, 12);
            g.fillStyle(0x40c057, a);
            g.fillRoundedRect(x0, y0, sw, Math.max(6, sh * 0.26), { tl: 12, tr: 12, bl: 0, br: 0 });
            var rnd = prng(8);
            g.fillStyle(0xf59f00, a);
            for (var i = 0; i < 16; i++) g.fillEllipse(x0 + 8 + rnd() * (sw - 16), y0 + sh * 0.35 + rnd() * sh * 0.55, 4 + rnd() * 5, 3 + rnd() * 3 * (1 - ap * 0.5));
            g.lineStyle(2.5, 0xe67700, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 12);
        },

        /** Placa de metal: lisa, brillante, con tornillos y reflejo que pasa. */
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
            var rf = p.reflejo == null ? -2 : p.reflejo;
            var bx = rf * sw * 0.7;
            var banda = recortar([
                { x: bx - 12, y: y0 + sh + 4 }, { x: bx + 10, y: y0 - 4 }, { x: bx + 34, y: y0 - 4 }, { x: bx + 12, y: y0 + sh + 4 }
            ], x0 + 3, y0 + 3, x0 + sw - 3, y0 + sh - 3);
            if (banda.length > 2) { g.fillStyle(0xffffff, 0.75 * a); g.fillPoints(banda, true); }
            [[0.1, 0.22], [0.9, 0.22], [0.1, 0.8], [0.9, 0.8]].forEach(function (c) {
                g.fillStyle(0x868e96, a); g.fillCircle(x0 + sw * c[0], y0 + sh * c[1], 3.5);
                g.fillStyle(0xf1f3f5, a); g.fillCircle(x0 + sw * c[0] - 1, y0 + sh * c[1] - 1, 1.4);
            });
            g.lineStyle(3, 0x6c757d, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 12);
        },

        /** Corcho: tapón cortado en plancha, con muchos puntitos (parece áspero, pero es blando). */
        corcho: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var jx = (p.temblor || 0) * Math.sin(t / 22);
            var sw = w * 0.8, sh = h * 0.56;
            var x0 = -sw / 2 + jx, y0 = -sh / 2 + 5;
            g.fillStyle(0x7a4a22, 0.2 * a);
            g.fillRoundedRect(x0 + 4, y0 + 6, sw, sh, 10);
            g.fillStyle(0xc8a27a, a);
            g.fillRoundedRect(x0, y0, sw, sh, 10);
            var rnd = prng(23);
            for (var i = 0; i < Math.round(sw * sh / 22); i++) {
                var tt = rnd();
                g.fillStyle(tt < 0.4 ? 0x8a5a2b : (tt < 0.75 ? 0xa67c52 : 0xe3c9a6), a);
                g.fillCircle(x0 + 4 + rnd() * (sw - 8), y0 + 4 + rnd() * (sh - 8), 0.8 + rnd() * 1.6);
            }
            g.lineStyle(2.5, 0x8a5a2b, a);
            g.strokeRoundedRect(x0, y0, sw, sh, 10);
        },

        /** Ovillo de lana rosada: hebras curvas y una punta suelta. */
        lana: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var ap = clamp(p.apretar || 0, 0, 1);
            var r = Math.min(w, h) * 0.36;
            var sx = 1 + 0.14 * ap, sy = 1 - 0.28 * ap;
            var cy = h * 0.06 + r * 0.28 * ap;
            g.fillStyle(0xa61e4d, 0.18 * a);
            g.fillEllipse(4, cy + r * sy + 2, r * 2.2 * sx, 10);
            g.fillStyle(0xf783ac, a);
            g.fillEllipse(0, cy, r * 2 * sx, r * 2 * sy);
            g.lineStyle(2, 0xe64980, a);
            for (var i = 0; i < 7; i++) {
                var an = i / 7 * Math.PI;
                g.beginPath();
                for (var k = 0; k <= 12; k++) {
                    var u = -1 + 2 * k / 12;
                    var x = u * r * 0.95 * sx, y = Math.sin(an) * (1 - u * u) * r * 0.6 * sy;
                    var rx = x * Math.cos(an) - y * Math.sin(an) * 0.4, ry = cy + x * Math.sin(an) * 0.5 + y;
                    if (k === 0) g.moveTo(rx, ry); else g.lineTo(rx, ry);
                }
                g.strokePath();
            }
            g.lineStyle(3, 0xf783ac, a);
            g.beginPath(); g.moveTo(r * 0.8 * sx, cy + r * 0.4); g.lineTo(r * 1.3, cy + r * 0.7 + Math.sin(t / 300) * 3); g.lineTo(r * 1.6, cy + r * 0.5); g.strokePath();
            g.fillStyle(0xffffff, 0.35 * a);
            g.fillEllipse(-r * 0.35, cy - r * 0.45, r * 0.6, r * 0.3);
        },

        /** Piedra lisa del río: ovalada, gris, con brillo. */
        piedraLisa: function (g, w, h, t, p) {
            var a = p.alfa == null ? 1 : p.alfa;
            var rx = w * 0.38, ry = h * 0.3;
            g.fillStyle(0x343a40, 0.22 * a);
            g.fillEllipse(5, 12, rx * 2, ry * 2);
            g.fillStyle(0x868e96, a);
            g.fillEllipse(0, 6, rx * 2, ry * 2);
            g.fillStyle(0xadb5bd, a);
            g.fillEllipse(-rx * 0.15, 6 - ry * 0.25, rx * 1.5, ry * 1.2);
            var rf = p.reflejo == null ? -2 : p.reflejo;
            g.fillStyle(0xffffff, (rf > -1.6 ? 0.9 : 0.6) * a);
            g.fillEllipse(-rx * 0.4 + (rf > -1.6 ? rf * rx * 0.3 : 0), 6 - ry * 0.5, rx * 0.5, ry * 0.25);
            g.lineStyle(2.5, 0x495057, a);
            g.strokeEllipse(0, 6, rx * 2, ry * 2);
        },

        /** Tela de seda: pliegues que ondean, reflejos y borde fino. */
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
                for (i = 0; i <= 6; i++) {
                    var u = lerp(u0, u1, i / 6);
                    banda.push({ x: x0 + sw * u + Math.sin(t / 500 + b) * 2, y: yArriba(u * n) + 2 });
                }
                for (i = 6; i >= 0; i--) {
                    var u2 = lerp(u0, u1, i / 6);
                    banda.push({ x: x0 + sw * u2 + Math.sin(t / 500 + b) * 4, y: yAbajo(u2 * n) - 2 });
                }
                g.fillStyle(b % 2 ? 0xf06595 : 0xfaa2c1, 0.75 * a);
                g.fillPoints(banda, true);
            }
            var rf = p.reflejo == null ? -2 : p.reflejo;
            var bx = rf * sw * 0.7;
            var luz = recortar([
                { x: bx - 16, y: y0 + sh + 6 }, { x: bx + 8, y: y0 - 6 }, { x: bx + 30, y: y0 - 6 }, { x: bx + 6, y: y0 + sh + 6 }
            ], x0 + 2, y0 + onda, x0 + sw - 2, y0 + sh - onda);
            if (luz.length > 2) { g.fillStyle(0xffffff, 0.7 * a); g.fillPoints(luz, true); }
            g.fillStyle(0xffffff, 0.55 * a);
            g.fillEllipse(x0 + sw * 0.28, y0 + sh * 0.32, sw * 0.22, 5);
            g.lineStyle(2.5, 0xa61e4d, a);
            g.strokePoints(forma, true);
        },

        /** Lámina de vidrio: transparente, bordes redondeados, reflejos azulados y destello que la cruza. */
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
            var rf = p.reflejo == null ? -2 : p.reflejo;
            var bx = rf * sw * 0.7;
            var banda = recortar([
                { x: bx - 14, y: y0 + sh + 4 }, { x: bx + 10, y: y0 - 4 }, { x: bx + 36, y: y0 - 4 }, { x: bx + 12, y: y0 + sh + 4 }
            ], x0 + 4, y0 + 4, x0 + sw - 4, y0 + sh - 4);
            if (banda.length > 2) { g.fillStyle(0xffffff, 0.8 * a); g.fillPoints(banda, true); }
            g.lineStyle(4, 0x74c0fc, 0.95 * a);
            g.strokeRoundedRect(x0, y0, sw, sh, 14);
            g.lineStyle(1.5, 0xffffff, 0.9 * a);
            g.strokeRoundedRect(x0 + 4, y0 + 4, sw - 8, sh - 8, 11);
            g.fillStyle(0xffffff, a);
            g.fillCircle(x0 + sw * 0.82, y0 + sh * 0.22, 3);
        }
    };

    /** Granos de lija vistos con lupa (piedritas pegadas al papel). */
    function lupaGranos(g, r, t, fondo, n, tam, semilla) {
        g.fillStyle(fondo, 1); g.fillCircle(0, 0, r);
        var rnd = prng(semilla);
        for (var i = 0; i < n; i++) {
            var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.86;
            var x = Math.cos(a0) * d, y = Math.sin(a0) * d;
            var rr = r * (tam[0] + rnd() * tam[1]);
            var tipo = Math.floor(rnd() * 3);
            g.fillStyle(0x3d2512, 0.45); g.fillCircle(x + rr * 0.3, y + rr * 0.4, rr);
            g.fillStyle(GRANOS[tipo], 1);
            var pts = [];
            for (var k = 0; k < 6; k++) {
                var an = k / 6 * Math.PI * 2 + rnd();
                pts.push({ x: x + Math.cos(an) * rr * (0.75 + rnd() * 0.35), y: y + Math.sin(an) * rr * (0.75 + rnd() * 0.35) });
            }
            g.fillPoints(pts, true);
            g.fillStyle(0xfff3bf, 0.5 + 0.4 * (0.5 + 0.5 * Math.sin(t / 200 + i)));
            g.fillCircle(x - rr * 0.35, y - rr * 0.35, rr * 0.3);
        }
    }

    /** Lo que se ve por la lupa (la textura de cerca), dentro de un círculo de radio r. */
    var LUPA = {
        algodon: function (g, r, t) {
            g.fillStyle(0xffffff, 1); g.fillCircle(0, 0, r);
            g.lineStyle(1.5, 0xc5d3e0, 1);
            var rnd = prng(3);
            for (var i = 0; i < 22; i++) {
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
        lija: function (g, r, t) { lupaGranos(g, r, t, 0xb07a45, 46, [0.06, 0.06], 12); },
        lijaGruesa: function (g, r, t) { lupaGranos(g, r, t, 0x7a4a22, 22, [0.1, 0.08], 31); },
        lijaFina: function (g, r, t) { lupaGranos(g, r, t, 0xdcb97e, 120, [0.025, 0.025], 44); },
        maderaRugosa: function (g, r) {
            g.fillStyle(0xb07a45, 1); g.fillCircle(0, 0, r);
            g.lineStyle(3, 0x7a4a22, 1);
            for (var yy = -r + 8; yy < r; yy += 10) {
                var hw = Math.sqrt(Math.max(0, r * r - yy * yy)) - 2;
                g.beginPath();
                for (var k = 0; k <= 10; k++) {
                    var x = -hw + 2 * hw * k / 10;
                    var y = yy + Math.sin(k * 0.9 + yy) * 3;
                    if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
                }
                g.strokePath();
            }
            g.fillStyle(0xe8c08a, 1);
            g.fillTriangle(-r * 0.2, r * 0.1, r * 0.35, r * 0.02, r * 0.45, -r * 0.3);
            g.lineStyle(2, 0x6b4220, 1);
            g.strokeTriangle(-r * 0.2, r * 0.1, r * 0.35, r * 0.02, r * 0.45, -r * 0.3);
        },
        corteza: function (g, r) {
            g.fillStyle(0x6b4220, 1); g.fillCircle(0, 0, r);
            g.lineStyle(5, 0x2e1a0b, 1);
            for (var x = -r + 10; x < r; x += 16) {
                var hh = Math.sqrt(Math.max(0, r * r - x * x)) - 2;
                g.beginPath(); g.moveTo(x, -hh);
                for (var k = 1; k <= 6; k++) g.lineTo(x + Math.sin(k * 2 + x) * 4, -hh + 2 * hh * k / 6);
                g.strokePath();
            }
            g.fillStyle(0xa8692f, 0.6); g.fillEllipse(-r * 0.3, -r * 0.2, r * 0.3, r * 0.8);
        },
        carton: function (g, r) {
            g.fillStyle(0xe6c79c, 1); g.fillCircle(0, 0, r);
            g.lineStyle(4, 0x8a5a2b, 1);
            g.beginPath();
            for (var k = 0; k <= 30; k++) {
                var x = -r + 2 * r * k / 30, y = Math.sin(k / 30 * Math.PI * 6) * r * 0.25;
                if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.strokePath();
            g.lineStyle(3, 0xb07a45, 1);
            g.lineBetween(-r * 0.9, -r * 0.4, r * 0.9, -r * 0.4); g.lineBetween(-r * 0.9, r * 0.4, r * 0.9, r * 0.4);
        },
        esponja: function (g, r) {
            g.fillStyle(0xffd43b, 1); g.fillCircle(0, 0, r);
            var rnd = prng(5);
            g.fillStyle(0xf08c00, 1);
            for (var i = 0; i < 18; i++) {
                var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.8;
                g.fillEllipse(Math.cos(a0) * d, Math.sin(a0) * d, 6 + rnd() * 8, 5 + rnd() * 6);
            }
        },
        metal: function (g, r, t) {
            g.fillStyle(0xadb5bd, 1); g.fillCircle(0, 0, r);
            var bx = Math.sin(t / 600) * r * 0.6;
            g.lineStyle(9, 0xffffff, 0.7);
            g.lineBetween(bx - r * 0.35, r * 0.6, bx + r * 0.15, -r * 0.6);
            g.fillStyle(0xf8f9fa, 0.8); g.fillCircle(-r * 0.4, -r * 0.4, r * 0.15);
        },
        corcho: function (g, r) {
            g.fillStyle(0xc8a27a, 1); g.fillCircle(0, 0, r);
            var rnd = prng(29);
            for (var i = 0; i < 40; i++) {
                var a0 = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r * 0.88;
                g.fillStyle(rnd() < 0.5 ? 0x8a5a2b : 0xe3c9a6, 1);
                g.fillCircle(Math.cos(a0) * d, Math.sin(a0) * d, 2 + rnd() * 3);
            }
        },
        lana: function (g, r, t) {
            g.fillStyle(0xf783ac, 1); g.fillCircle(0, 0, r);
            g.lineStyle(3, 0xfcc2d7, 1);
            for (var k = 0; k < 5; k++) {
                g.beginPath();
                for (var i = 0; i <= 14; i++) {
                    var x = -r * 0.85 + 1.7 * r * i / 14, y = -r * 0.6 + k * r * 0.3 + Math.sin(i * 1.3 + k + t / 600) * 4;
                    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
                }
                g.strokePath();
            }
        },
        piedraLisa: function (g, r, t) {
            g.fillStyle(0x868e96, 1); g.fillCircle(0, 0, r);
            g.fillStyle(0xadb5bd, 1); g.fillCircle(-r * 0.1, -r * 0.1, r * 0.75);
            g.fillStyle(0xffffff, 0.7); g.fillEllipse(-r * 0.3 + Math.sin(t / 500) * r * 0.2, -r * 0.35, r * 0.6, r * 0.25);
        },
        seda: function (g, r, t) {
            g.fillStyle(0xf06595, 1); g.fillCircle(0, 0, r);
            g.lineStyle(1, 0xfaa2c1, 0.9);
            for (var yy = -r; yy < r; yy += 4) {
                var hw = Math.sqrt(Math.max(0, r * r - yy * yy));
                g.lineBetween(-hw, yy, hw, yy);
            }
            g.fillStyle(0xffffff, 0.5);
            g.fillEllipse(Math.sin(t / 500) * r * 0.5, -r * 0.2, r * 0.9, r * 0.35);
        },
        vidrio: function (g, r, t) {
            g.fillStyle(0xe7f5ff, 1); g.fillCircle(0, 0, r);
            g.fillStyle(0xa5d8ff, 0.6); g.fillCircle(r * 0.1, r * 0.15, r * 0.8);
            var bx = Math.sin(t / 450) * r * 0.6;
            g.lineStyle(r * 0.22, 0xffffff, 0.8);
            g.lineBetween(bx - r * 0.3, r * 0.5, bx + r * 0.2, -r * 0.6);
            g.fillStyle(0xffffff, 0.9);
            g.fillCircle(-r * 0.45, -r * 0.4, r * 0.12);
        }
    };

    // ------------------------------------------------------------------ grabados escondidos (coordenadas u, v)

    var ISLA = [
        [0.24, 0.42], [0.3, 0.28], [0.4, 0.22], [0.5, 0.26], [0.58, 0.2], [0.67, 0.27], [0.7, 0.4], [0.66, 0.52],
        [0.71, 0.63], [0.64, 0.76], [0.52, 0.8], [0.43, 0.74], [0.33, 0.78], [0.25, 0.68], [0.21, 0.55]
    ];
    var RUTA = [[0.07, 0.82], [0.14, 0.72], [0.22, 0.62], [0.3, 0.6], [0.37, 0.52], [0.43, 0.46], [0.5, 0.5], [0.55, 0.56]];

    /**
     * Cada grabado: partes {nombre: [desde, hasta]} (progreso) y dibujar(c), con c = { g, P2(u, v), vis(parte),
     * surco(puntos, grosor, alfa, cerrado), curva(lista, pasos, nombre), circulo(u, v, rpx, k), oro, t, S }.
     */
    var GRABADOS = {
        mapa: {
            partes: { olas: [0.03, 0.3], costa: [0.08, 0.45], ruta: [0.3, 0.55], montana: [0.45, 0.7], palmera: [0.5, 0.72], brujula: [0.55, 0.78], equis: [0.7, 0.88], cofre: [0.8, 0.95] },
            dibujar: function (c) {
                var g = c.g, P2 = c.P2, surco = c.surco, oro = c.oro;
                var aO = c.vis("olas");
                [[0.08, 0.3], [0.12, 0.55], [0.8, 0.62], [0.86, 0.85], [0.75, 0.15], [0.38, 0.9]].forEach(function (o) {
                    var pts = [];
                    for (var k = 0; k <= 8; k++) pts.push(P2(o[0] + k * 0.012, o[1] + Math.sin(k / 8 * Math.PI * 2) * 0.02));
                    surco(pts, 2, aO * 0.85);
                });
                var aC = c.vis("costa");
                var isla = c.curva(ISLA.concat([ISLA[0]]), 90, "isla");
                if (aC > 0.02) { g.fillStyle(0xc98b4f, 0.55 * aC); g.fillPoints(isla, true); }
                surco(isla, 3, aC, true);
                var interior = ISLA.map(function (q) { return [0.47 + (q[0] - 0.47) * 0.86, 0.5 + (q[1] - 0.5) * 0.84]; });
                surco(c.curva(interior.concat([interior[0]]), 70, "islaIn"), 1.4, aC * 0.7, true);
                var aR = c.vis("ruta");
                if (aR > 0.02) {
                    var ruta = c.curva(RUTA, 70, "ruta");
                    for (var r = 0; r < ruta.length; r += 4) {
                        g.fillStyle(0xf1c98f, 0.8 * aR); g.fillCircle(ruta[r].x, ruta[r].y + 1.5, 3.2);
                        g.fillStyle(oro > 0.02 ? 0xf08c00 : 0x5c3a1a, aR); g.fillCircle(ruta[r].x, ruta[r].y, 2.8);
                    }
                    var b0 = P2(0.065, 0.86);
                    g.fillStyle(0x5c3a1a, aR);
                    g.fillTriangle(b0.x - 16, b0.y, b0.x + 16, b0.y, b0.x + 9, b0.y + 8);
                    g.fillTriangle(b0.x, b0.y - 2, b0.x, b0.y - 22, b0.x + 12, b0.y - 6);
                }
                var aM = c.vis("montana");
                if (aM > 0.02) {
                    surco([P2(0.33, 0.42), P2(0.4, 0.28), P2(0.47, 0.42)], 3, aM);
                    surco([P2(0.42, 0.38), P2(0.44, 0.34), P2(0.51, 0.42)], 2.4, aM);
                    surco([P2(0.375, 0.34), P2(0.4, 0.31), P2(0.425, 0.34)], 1.8, aM * 0.8);
                }
                var aP = c.vis("palmera");
                if (aP > 0.02) {
                    var t1 = P2(0.62, 0.5);
                    surco([P2(0.6, 0.66), P2(0.615, 0.58), t1], 2.6, aP);
                    [[0.55, 0.47], [0.57, 0.42], [0.67, 0.43], [0.69, 0.49]].forEach(function (h) {
                        surco([t1, P2((0.62 + h[0]) / 2, (0.5 + h[1]) / 2 - 0.03), P2(h[0], h[1])], 2, aP);
                    });
                }
                var aB = c.vis("brujula");
                if (aB > 0.02) c.estrellaBrujula(0.85, 0.32, 30, aB);
                var aX = c.vis("equis");
                if (aX > 0.02) c.equis(0.555, 0.57, 13, aX);
                var aK = c.vis("cofre");
                if (aK > 0.02) c.cofrecito(0.62, 0.74, aK);
            }
        },

        /** La tapa del cofre: una llave dorada, estrellas y el barquito que lleva al nivel siguiente. */
        llave: {
            partes: { borde: [0.03, 0.3], aro: [0.12, 0.45], cana: [0.3, 0.6], dientes: [0.48, 0.72], estrellas: [0.6, 0.84], barco: [0.75, 0.95] },
            dibujar: function (c) {
                var g = c.g, P2 = c.P2, surco = c.surco, oro = c.oro;
                var aB = c.vis("borde");
                if (aB > 0.02) {
                    var marco = [P2(0.06, 0.08), P2(0.94, 0.08), P2(0.94, 0.92), P2(0.06, 0.92)];
                    surco(marco, 2, aB * 0.8, true);
                    [[0.06, 0.08], [0.94, 0.08], [0.94, 0.92], [0.06, 0.92]].forEach(function (q) { var p = P2(q[0], q[1]); g.fillStyle(0x5c3a1a, aB); g.fillCircle(p.x, p.y, 5); });
                }
                var dorado = function (a) { return oro > 0.02 ? 0xfab005 : 0xb07a45; };
                var aA = c.vis("aro");
                if (aA > 0.02) {
                    var ce = P2(0.28, 0.48);
                    g.fillStyle(dorado(), 0.85 * aA); g.fillCircle(ce.x, ce.y, 34);
                    g.fillStyle(0xd9a066, aA); g.fillCircle(ce.x, ce.y, 16);
                    surco(c.circulo(0.28, 0.48, 34), 3, aA, true);
                    surco(c.circulo(0.28, 0.48, 16), 2.4, aA, true);
                }
                var aC = c.vis("cana");
                if (aC > 0.02) {
                    var c0 = P2(0.36, 0.48), c1 = P2(0.8, 0.48);
                    g.fillStyle(dorado(), 0.85 * aC); g.fillRect(c0.x, c0.y - 8, c1.x - c0.x, 16);
                    surco([{ x: c0.x, y: c0.y - 8 }, { x: c1.x, y: c1.y - 8 }], 2.4, aC);
                    surco([{ x: c0.x, y: c0.y + 8 }, { x: c1.x, y: c1.y + 8 }], 2.4, aC);
                }
                var aD = c.vis("dientes");
                if (aD > 0.02) {
                    [[0.66, 22], [0.73, 32], [0.79, 16]].forEach(function (d) {
                        var p0 = P2(d[0], 0.48);
                        g.fillStyle(dorado(), 0.85 * aD); g.fillRect(p0.x - 7, p0.y + 8, 14, d[1]);
                        surco([{ x: p0.x - 7, y: p0.y + 8 }, { x: p0.x - 7, y: p0.y + 8 + d[1] }, { x: p0.x + 7, y: p0.y + 8 + d[1] }, { x: p0.x + 7, y: p0.y + 8 }], 2, aD);
                    });
                }
                var aE = c.vis("estrellas");
                if (aE > 0.02) [[0.18, 0.2], [0.5, 0.18], [0.16, 0.8], [0.55, 0.82]].forEach(function (q, k) { c.estrellita(q[0], q[1], 9 + (k % 2) * 3, aE); });
                var aS = c.vis("barco");
                if (aS > 0.02) c.barquito(0.86, 0.24, aS);
            }
        },

        /** El letrero del barco: un barco pirata con velas, bandera y olas. */
        barco: {
            partes: { olas: [0.03, 0.35], casco: [0.15, 0.5], mastil: [0.3, 0.6], velas: [0.45, 0.75], bandera: [0.6, 0.85], sol: [0.7, 0.95] },
            dibujar: function (c) {
                var g = c.g, P2 = c.P2, surco = c.surco, oro = c.oro;
                var aO = c.vis("olas");
                if (aO > 0.02) for (var f = 0; f < 2; f++) {
                    var pts = [];
                    for (var k = 0; k <= 40; k++) pts.push(P2(0.06 + 0.88 * k / 40, 0.82 + f * 0.08 + Math.sin(k / 40 * Math.PI * 8 + f) * 0.025));
                    surco(pts, 2.4, aO);
                }
                var aC = c.vis("casco");
                if (aC > 0.02) {
                    var casco = [P2(0.25, 0.62), P2(0.75, 0.62), P2(0.66, 0.8), P2(0.33, 0.8)];
                    g.fillStyle(0x8a5a2b, 0.7 * aC); g.fillPoints(casco, true);
                    surco(casco, 3, aC, true);
                    for (var v = 0; v < 4; v++) { var o = P2(0.38 + v * 0.08, 0.7); g.fillStyle(0x5c3a1a, aC); g.fillCircle(o.x, o.y, 5); }
                }
                var aM = c.vis("mastil");
                if (aM > 0.02) { surco([P2(0.5, 0.62), P2(0.5, 0.1)], 3.4, aM); surco([P2(0.36, 0.62), P2(0.36, 0.28)], 2.6, aM); }
                var aV = c.vis("velas");
                if (aV > 0.02) {
                    var v1 = [P2(0.51, 0.14), P2(0.68, 0.32), P2(0.51, 0.52)], v2 = [P2(0.37, 0.3), P2(0.47, 0.42), P2(0.37, 0.54)];
                    g.fillStyle(0xf1c98f, 0.8 * aV); g.fillPoints(v1, true); g.fillPoints(v2, true);
                    surco(v1, 2.4, aV, true); surco(v2, 2.2, aV, true);
                }
                var aB = c.vis("bandera");
                if (aB > 0.02) {
                    var b = [P2(0.5, 0.1), P2(0.6, 0.12), P2(0.5, 0.18)];
                    g.fillStyle(oro > 0.02 ? 0xfab005 : 0x343a40, 0.9 * aB); g.fillPoints(b, true);
                    surco(b, 2, aB, true);
                }
                var aS = c.vis("sol");
                if (aS > 0.02) { c.estrellita(0.84, 0.2, 18, aS); c.estrellita(0.14, 0.24, 10, aS); c.estrellita(0.22, 0.12, 7, aS); }
            }
        },

        /** La puerta del tesoro: un gran sol grabado, marco decorado y la cerradura. */
        sol: {
            partes: { marco: [0.03, 0.3], circulo: [0.15, 0.45], rayos: [0.3, 0.62], estrella: [0.5, 0.78], cerradura: [0.65, 0.9], esquinas: [0.75, 0.97] },
            dibujar: function (c) {
                var g = c.g, P2 = c.P2, surco = c.surco, oro = c.oro;
                var aM = c.vis("marco");
                if (aM > 0.02) {
                    surco([P2(0.07, 0.06), P2(0.93, 0.06), P2(0.93, 0.94), P2(0.07, 0.94)], 2.6, aM, true);
                    surco([P2(0.11, 0.1), P2(0.89, 0.1), P2(0.89, 0.9), P2(0.11, 0.9)], 1.6, aM * 0.7, true);
                }
                var ce = P2(0.5, 0.42);
                var aR = c.vis("rayos");
                if (aR > 0.02) for (var k = 0; k < 16; k++) {
                    var an = k / 16 * Math.PI * 2;
                    var r0 = 52, r1 = k % 2 ? 78 : 96;
                    surco([{ x: ce.x + Math.cos(an) * r0, y: ce.y + Math.sin(an) * r0 }, { x: ce.x + Math.cos(an) * r1, y: ce.y + Math.sin(an) * r1 }], k % 2 ? 2 : 3, aR);
                }
                var aC = c.vis("circulo");
                if (aC > 0.02) {
                    g.fillStyle(oro > 0.02 ? 0xfab005 : 0xc98b4f, 0.7 * aC); g.fillCircle(ce.x, ce.y, 46);
                    surco(c.circulo(0.5, 0.42, 46), 3, aC, true);
                }
                var aE = c.vis("estrella");
                if (aE > 0.02) c.estrellaBrujula(0.5, 0.42, 34, aE, true);
                var aK = c.vis("cerradura");
                if (aK > 0.02) {
                    var k0 = P2(0.5, 0.8);
                    g.fillStyle(oro > 0.02 ? 0xfab005 : 0x8a5a2b, aK); g.fillRoundedRect(k0.x - 18, k0.y - 22, 36, 44, 8);
                    g.fillStyle(0x3d2512, aK); g.fillCircle(k0.x, k0.y - 6, 6); g.fillTriangle(k0.x - 5, k0.y - 4, k0.x + 5, k0.y - 4, k0.x, k0.y + 12);
                }
                var aQ = c.vis("esquinas");
                if (aQ > 0.02) [[0.18, 0.17], [0.82, 0.17], [0.18, 0.83], [0.82, 0.83]].forEach(function (q) { c.estrellita(q[0], q[1], 11, aQ); });
            }
        }
    };

    // ------------------------------------------------------------------ objetos que se restauran (superficie + cuerpo)

    /**
     * superficie(L): el cuadrilátero que se lija (xb0, xb1 atrás arriba; xf0, xf1 adelante abajo; y0, y1).
     * Si xb = xf es una tabla de frente (letrero, puerta). cuerpo(g, S, L): lo que rodea la superficie.
     */
    var OBJETOS = {
        mesa: {
            superficie: function (L) { var M = L.mesa; return { cx: M.cx, xb0: M.xb0, xb1: M.xb1, xf0: M.xf0, xf1: M.xf1, y0: M.y0, y1: M.y1 }; },
            cuerpo: function () { /* la mesa se dibuja siempre */ }
        },
        cofre: {
            superficie: function (L) {
                var cx = L.mesa.cx;
                return { cx: cx, xb0: cx - 158, xb1: cx + 158, xf0: cx - 184, xf1: cx + 184, y0: 228, y1: 410 };
            },
            cuerpo: function (g, S, L) {
                var y1 = S.y1, alto = 70;
                g.fillStyle(0x3d2512, 0.3); g.fillEllipse(S.cx, y1 + alto + 6, S.xf1 - S.xf0 + 40, 22);
                // costados en perspectiva
                g.fillStyle(0x6b4220, 1);
                g.fillPoints([{ x: S.xb0, y: S.y0 }, { x: S.xf0, y: y1 }, { x: S.xf0, y: y1 + alto }, { x: S.xb0 + 6, y: S.y0 + 40 }], true);
                g.fillPoints([{ x: S.xb1, y: S.y0 }, { x: S.xf1, y: y1 }, { x: S.xf1, y: y1 + alto }, { x: S.xb1 - 6, y: S.y0 + 40 }], true);
                // frente del cofre con tablas y flejes
                g.fillStyle(0x8a5a2b, 1); g.fillRect(S.xf0, y1 + 8, S.xf1 - S.xf0, alto - 8);
                g.lineStyle(2, 0x5c3a1a, 0.8);
                for (var k = 1; k < 3; k++) g.lineBetween(S.xf0, y1 + 8 + k * (alto - 8) / 3, S.xf1, y1 + 8 + k * (alto - 8) / 3);
                g.fillStyle(0x868e96, 1);
                [0.12, 0.88].forEach(function (u) { var x = lerp(S.xf0, S.xf1, u); g.fillRect(x - 9, y1 + 6, 18, alto - 6); });
                g.fillStyle(0xfab005, 1); g.fillRoundedRect(S.cx - 20, y1 + 14, 40, 36, 6);
                g.fillStyle(0x3d2512, 1); g.fillCircle(S.cx, y1 + 28, 5); g.fillTriangle(S.cx - 4, y1 + 30, S.cx + 4, y1 + 30, S.cx, y1 + 42);
                // canto de la tapa
                g.fillStyle(0x5c3a1a, 1); g.fillRect(S.xf0 - 4, y1 - 2, S.xf1 - S.xf0 + 8, 12);
                g.lineStyle(3, 0x3d2512, 1); g.strokeRect(S.xf0, y1 + 8, S.xf1 - S.xf0, alto - 8);
            },
            /** Las tablas de la tapa van de arriba abajo (pista visual de la dirección). */
            vetaVertical: true
        },
        letrero: {
            superficie: function (L) {
                var cx = L.mesa.cx, w = Math.min(500, (L.mesa.xf1 - L.mesa.xf0) - 40);
                return { cx: cx, xb0: cx - w / 2, xb1: cx + w / 2, xf0: cx - w / 2, xf1: cx + w / 2, y0: 206, y1: 424 };
            },
            cuerpo: function (g, S) {
                // sogas desde la viga
                g.lineStyle(5, 0xc9a26a, 1);
                g.lineBetween(S.xb0 + 40, 26, S.xb0 + 40, S.y0 - 10);
                g.lineBetween(S.xb1 - 40, 26, S.xb1 - 40, S.y0 - 10);
                g.lineStyle(2, 0x8a5a2b, 1);
                for (var y = 34; y < S.y0 - 10; y += 10) { g.lineBetween(S.xb0 + 37, y, S.xb0 + 43, y + 5); g.lineBetween(S.xb1 - 43, y, S.xb1 - 37, y + 5); }
                // marco de la tabla
                g.fillStyle(0x3d2512, 0.25); g.fillRoundedRect(S.xb0 - 10, S.y0 - 6, S.xb1 - S.xb0 + 28, S.y1 - S.y0 + 26, 18);
                g.fillStyle(0x6b4220, 1); g.fillRoundedRect(S.xb0 - 16, S.y0 - 16, S.xb1 - S.xb0 + 32, S.y1 - S.y0 + 32, 18);
                g.fillStyle(0xfab005, 1);
                [[S.xb0 - 4, S.y0 - 4], [S.xb1 + 4, S.y0 - 4], [S.xb0 - 4, S.y1 + 4], [S.xb1 + 4, S.y1 + 4]].forEach(function (q) { g.fillCircle(q[0], q[1], 6); });
                g.fillStyle(0x3d2512, 1); g.fillCircle(S.xb0 + 40, S.y0 - 6, 6); g.fillCircle(S.xb1 - 40, S.y0 - 6, 6);
            }
        },
        puerta: {
            superficie: function (L) {
                var cx = L.mesa.cx;
                return { cx: cx, xb0: cx - 200, xb1: cx + 200, xf0: cx - 200, xf1: cx + 200, y0: 190, y1: 476 };
            },
            cuerpo: function (g, S) {
                var x0 = S.xb0 - 30, x1 = S.xb1 + 30;
                g.fillStyle(0x3d2512, 0.25); g.fillRoundedRect(x0 + 10, S.y0 - 70, x1 - x0, S.y1 - S.y0 + 96, 30);
                // arco de piedra
                g.fillStyle(0x868e96, 1);
                g.fillRect(x0, S.y0 - 10, x1 - x0, S.y1 - S.y0 + 26);
                g.fillEllipse(S.cx, S.y0 - 4, x1 - x0, 140);
                g.fillStyle(0xadb5bd, 1);
                for (var k = 0; k < 9; k++) {
                    var an = Math.PI + k / 8 * Math.PI;
                    g.fillRoundedRect(S.cx + Math.cos(an) * (x1 - x0) * 0.44 - 16, S.y0 - 4 + Math.sin(an) * 58 - 10, 32, 20, 5);
                }
                g.fillStyle(0x5c3a1a, 1);
                g.fillEllipse(S.cx, S.y0 + 2, S.xb1 - S.xb0, 100);
                // bisagras
                g.fillStyle(0x495057, 1);
                [0.2, 0.8].forEach(function (v) { var y = lerp(S.y0, S.y1, v); g.fillRoundedRect(S.xb0 - 14, y - 10, 70, 20, 6); });
            },
            /** Lo que va por encima de la pintura (no se lija): la argolla. */
            frente: function (g, S, t) {
                var x = S.xb1 - 46, y = lerp(S.y0, S.y1, 0.55);
                g.fillStyle(0x495057, 1); g.fillCircle(x, y - 14, 8);
                g.lineStyle(6, 0xfab005, 1); g.strokeCircle(x, y + 6 + Math.sin(t / 700) * 1.5, 16);
            }
        }
    };

    // ------------------------------------------------------------------ distribución

    function calcularLayout(w) {
        var L = { W: w, H: H, piso: 566 };
        L.zoeX = clamp(w * 0.075, 72, 120);
        L.zeusX = w - clamp(w * 0.075, 72, 120);
        var izq = L.zoeX + 132, der = L.zeusX - 132;
        L.izq = izq; L.der = der;
        var mw = clamp((der - izq) * 0.74, 440, 650);
        var cx = w / 2;
        L.mesa = { cx: cx, xf0: cx - mw / 2, xf1: cx + mw / 2, xb0: cx - mw / 2 + 36, xb1: cx + mw / 2 - 36, y0: 300, y1: 486, faldon: 34 };
        L.banco = { y: 380, x0: izq - 30, x1: der + 30 };
        var x0 = 22, x1 = w - clamp(168 / escalaPantalla, 168, 340);
        var slot = (x1 - x0) / 5;
        var tw = Math.min(176, slot - 14);
        L.bandejas = [];
        for (var i = 0; i < 5; i++) L.bandejas.push({ x: x0 + slot * (i + 0.5), y: 648, w: tw, h: 118 });
        L.lamparas = [{ x: cx - mw * 0.36, y: 104 }, { x: cx + mw * 0.36, y: 104 }];
        L.cartel = { x: cx, y: 150 };
        L.tablero = { x0: izq - 8, x1: cx - 150, y0: 170, y1: 272 };
        L.repisa = { x0: cx + 150, x1: der + 8, y: 266 };
        L.sup = OBJETOS[(reto && reto.objeto) || "mesa"].superficie(L);
        return L;
    }

    /** Punto de la superficie para (u, v) en 0..1 (v = 0 arriba/atrás, 1 abajo/adelante). */
    function mx(M, u, v) {
        var xl = lerp(M.xb0, M.xf0, v), xr = lerp(M.xb1, M.xf1, v);
        return xl + (xr - xl) * u;
    }
    function my(M, v) { return lerp(M.y0, M.y1, v); }
    function aUV(M, x, y) {
        var v = (y - M.y0) / (M.y1 - M.y0);
        var xl = lerp(M.xb0, M.xf0, v), xr = lerp(M.xb1, M.xf1, v);
        return { u: (x - xl) / (xr - xl), v: v };
    }
    function anchoEn(M, v) { return lerp(M.xb1 - M.xb0, M.xf1 - M.xf0, clamp(v, 0, 1)); }
    function contorno(M) { return [{ x: M.xb0, y: M.y0 }, { x: M.xb1, y: M.y0 }, { x: M.xf1, y: M.y1 }, { x: M.xf0, y: M.y1 }]; }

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
        g.lineStyle(4, 0xffffff, 1);
        g.beginPath(); g.arc(14, 14, 9, 0.2, Math.PI * 1.7, false); g.strokePath();
        g.lineStyle(2, 0xffffff, 0.8);
        g.beginPath(); g.arc(14, 14, 4, 1, Math.PI * 2.2, false); g.strokePath();
        g.generateTexture("viruta", 28, 28);
        g.clear();
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(0, 6, 22, 2, 22, 9);
        g.generateTexture("astilla", 24, 12);
        g.clear();
        g.fillStyle(0xffffff, 1);
        g.fillPoints([{ x: 2, y: 4 }, { x: 9, y: 0 }, { x: 15, y: 5 }, { x: 12, y: 13 }, { x: 4, y: 12 }], true);
        g.generateTexture("escama", 16, 14);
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
        this.amb = {
            lampara: [0, 0], lamparaBase: 0, apunta: 0, apuntaObj: 0, cartel: 0, engranaje: 0.2, engranajeObj: 0.2,
            banderin: 0.3, banderinObj: 0.3, robotMira: null, robotSalto: 0, robotCerca: 0, robotCercaObj: 0, trabajo: 0,
            pulso: 0, fiesta: false, aguja: 0, agujaObj: 0, luces: 0
        };
        this.lupaObj = { x: 0, y: 0, id: null, hasta: 0, zoom: 0 };
        this.particulas = [];
        this.foco = { on: 0, obj: 0, tipo: "mesa" };
        this.puntero = null;
        this.hover = null;
        this.bandejas = [];
        hacerTexturas(this);

        this.capas = {
            fondo: this.add.graphics().setDepth(0),
            deco: this.add.graphics().setDepth(2),
            banderines: this.add.graphics().setDepth(3),
            lamparas: this.add.graphics().setDepth(4),
            cartel: this.add.graphics().setDepth(4),
            repisa: this.add.graphics().setDepth(5),
            robots: this.add.graphics().setDepth(6),
            madera: this.add.graphics().setDepth(10),
            mesaMapa: this.add.graphics().setDepth(10.2),
            objeto: this.add.graphics().setDepth(10.5),
            mapa: this.add.graphics().setDepth(11),
            pintura: this.add.graphics().setDepth(12),
            frente: this.add.graphics().setDepth(12.5),
            mesaFx: this.add.graphics().setDepth(13),
            indicador: this.add.graphics().setDepth(14),
            cinta: this.add.graphics().setDepth(20),
            herramienta: this.add.graphics().setDepth(30),
            flechas: this.add.graphics().setDepth(31),
            efectos: this.add.graphics().setDepth(40),
            lupa: this.add.graphics().setDepth(47),
            foco: this.add.graphics().setDepth(60)
        };
        this.engranajes = [];
        var self = this;
        this.textoIndicador = this.add.text(0, 0, "", {
            fontFamily: FUENTE, fontSize: "14px", fontStyle: "bold", color: "#fff3bf"
        }).setOrigin(0, 0.5).setDepth(15);
        this.letras = "CARPINTERÍA".split("").map(function (ch) {
            return self.add.text(0, 0, ch, { fontFamily: FUENTE, fontSize: "30px", fontStyle: "bold", color: "#7a5230" }).setOrigin(0.5).setDepth(5);
        });
        this.textoAy = this.add.text(0, 0, "", {
            fontFamily: FUENTE, fontSize: "34px", fontStyle: "bold", color: "#ff922b", stroke: "#ffffff", strokeThickness: 8
        }).setOrigin(0.5).setDepth(50).setAlpha(0);
        this.flechasA = 0;

        this.input.on("pointerdown", this.alBajar, this);
        this.input.on("pointermove", this.alMover, this);
        this.input.on("pointerup", this.alSubir, this);
        this.input.on("pointerupoutside", this.alSubir, this);
        this.input.on("gameout", function () { self.hover = null; });
        if (this.game.canvas) this.game.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });

        this.prepararNivel();
        this.acomodar(W);
        this.cameras.main.setZoom(1.12);
        this.cameras.main.setAlpha(0);
        if (espera) { var r = espera; espera = null; r(true); }
    };

    /** Estado limpio del nivel actual: bandejas nuevas, superficie con pintura, nada descubierto. */
    P.prepararNivel = function () {
        var self = this;
        this.descubierto = false;
        this.seleccion = null;
        this.vistos = {};
        this.herr = null;
        this.pistaId = null;
        this.marcaMancha = null;
        this.tFrag = [];
        this.mapaP = 0;
        this.mapaDibujado = -1;
        this.mesaFx = { brillo: 0, brilloObj: 0, cerca: 0, pulido: 0, zonaInicio: 0, temblor: 0, oro: 0 };
        this.lupaObj.id = null;
        // bandejas del nivel
        this.bandejas.forEach(function (b) { b.g.destroy(); b.nombre.destroy(); b.chip.destroy(); });
        var ids = (reto.muestras || Object.keys(materiales)).slice(0, 5);
        if (reto.barajar) ids = R.barajar(ids, Math.random);
        this.bandejas = ids.map(function (id, i) {
            var b = {
                id: id, i: i, mat: materiales[id] || {},
                g: self.add.graphics().setDepth(22),
                brillo: 0, brilloObj: 0, alza: 0, alzaObj: 0,
                p: { apretar: 0, separar: 0, temblor: 0, veta: 0, reflejo: -2, friccion: 0, ondear: 0, astillas: 0 },
                apretarObj: 0, crecer: 1, chipT: 0, vacia: false
            };
            b.nombre = self.add.text(0, 0, (b.mat.nombre || id).toUpperCase(), {
                fontFamily: FUENTE, fontSize: "18px", fontStyle: "bold", color: "#2b2a5c"
            }).setOrigin(0.5).setDepth(23);
            b.chip = self.add.text(0, 0, b.mat.etiqueta || "", {
                fontFamily: FUENTE, fontSize: "18px", fontStyle: "bold", color: "#ffffff",
                backgroundColor: "#0c8599", padding: { x: 12, y: 6 }
            }).setOrigin(0.5).setDepth(45).setAlpha(0);
            return b;
        });
        this.textoIndicador.setText(reto.indicador || "RESTAURANDO");
        this.L = calcularLayout(this.L ? this.L.W : W);
        this.prepararFase();
    };

    /** La cuadrícula de la fase actual (pintura o aspereza), con sus manchas si el nivel las tiene. */
    P.prepararFase = function () {
        var lj = {};
        var base = (cfg.juego || {}).lijado || {};
        Object.keys(base).forEach(function (k) { lj[k] = base[k]; });
        Object.keys(reto.lijado || {}).forEach(function (k) { lj[k] = reto.lijado[k]; });
        var cols = clamp(Math.round(lj.columnas) || 20, 6, 40), filas = clamp(Math.round(lj.filas) || 7, 3, 16);
        var S = this.L.sup;
        var mascara = reto.zonas ? R.mascaraZonas(cols, filas, reto.zonas, (S.y1 - S.y0) / Math.max(1, S.xf1 - S.xf0)) : null;
        this.umbral = clamp(Number(lj.umbral) || 0.9, 0.6, 0.98);
        this.lijado = R.crearLijado(cols, filas, {
            fuerza: Number(lj.fuerza) || undefined, topePasada: Number(lj.topePasada) || undefined,
            vecinas: lj.vecinas == null ? undefined : Number(lj.vecinas), mascara: mascara, direccion: req.direccion || "h"
        });
        this.capa = req.capa || "pintura";
        this.colores = (req.pintura || ["#6f9c8f", "#8fb7a8"]).map(hex);
        this.tam = clamp(Number(reto.tamanoLija) || 1, 0.5, 1.3);
        this.prog = 0;
        this.progVisto = -1;
        this.avisoDir = { p: 0, o: 0, t: 0 };
        this.pinturaSucia = true;
        this.generarDeterioro();
    };

    /** Progreso del nivel completo (con dos fases, cada una es la mitad). */
    P.progTotal = function () {
        return clamp((fase + Math.min(1, this.prog / this.umbral)) / (req.totalFases || 1), 0, 1);
    };

    /** Vuelve a colocar todo para un ancho de mundo nuevo. */
    P.acomodar = function (w) {
        this.L = calcularLayout(w);
        this.cameras.main.setSize(w, H);
        this.cameras.main.centerOn(w / 2, H / 2);
        this.curvasMapa = null;
        this.dibujarFondo();
        this.dibujarMadera();
        this.pinturaSucia = true;
        this.mapaDibujado = -1;
        var self = this, L = this.L;
        this.bandejas.forEach(function (b, i) {
            var c = L.bandejas[i];
            b.x = c.x; b.y = c.y; b.w = c.w; b.h = c.h;
            b.nombre.setPosition(c.x, c.y + c.h / 2 - 18);
            b.nombre.setFontSize(c.w < 150 ? "15px" : "18px");
        });
        var anchos = this.letras.map(function (t) { return t.width * 0.95; });
        var total = anchos.reduce(function (a, b) { return a + b; }, 0);
        var x = L.cartel.x - total / 2;
        this.letras.forEach(function (t, i) { t.setPosition(x + anchos[i] / 2, L.cartel.y); x += anchos[i]; });
        this.cartelAncho = total;
        var casa = this.casaLupa();
        if (!this.lupaObj.x) { this.lupaObj.x = casa.x; this.lupaObj.y = casa.y; }
        if (this.herr) this.limitarHerr(this.herr);
        this.robots.forEach(function (rb) { rb.x = rb.casa; });
        self.amb.robotCerca = self.amb.robotCerca || 0;
    };

    P.casaLupa = function () {
        var L = this.L;
        return { x: (L.mesa.xf1 + L.der) / 2 + 6, y: L.banco.y - 34 };
    };

    // ------------------------------------------------------------------ fondo estático

    P.dibujarFondo = function () {
        var g = this.capas.fondo, L = this.L, w = L.W, M = L.mesa;
        g.clear();
        var tabla = 64;
        for (var x = 0, i = 0; x < w; x += tabla, i++) {
            g.fillStyle(i % 2 ? 0xf6e2c4 : 0xf0d8b4, 1);
            g.fillRect(x, 0, tabla, L.piso);
            g.lineStyle(2, 0xdcbd8c, 0.7);
            g.lineBetween(x, 0, x, L.piso);
            g.fillStyle(0xdcbd8c, 0.6);
            g.fillCircle(x + 10, 150 + (i % 3) * 120, 2.5);
        }
        g.fillStyle(0xc3fae8, 1);
        g.fillRect(0, 430, w, L.piso - 430);
        g.fillStyle(0x96f2d7, 1);
        g.fillRect(0, 424, w, 10);
        g.fillStyle(0xc98b4f, 1);
        g.fillRect(0, L.piso, w, H - L.piso);
        g.fillStyle(0xc98b4f, 1);
        g.fillRect(0, 0, w, 26);
        g.fillStyle(0x8d5a2b, 1);
        g.fillRect(0, 22, w, 6);
        var T = L.tablero;
        g.fillStyle(0x8d5a2b, 0.3);
        g.fillRoundedRect(T.x0 + 6, T.y0 + 6, T.x1 - T.x0, T.y1 - T.y0, 10);
        g.fillStyle(0xffe8cc, 1);
        g.fillRoundedRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0, 10);
        g.lineStyle(4, 0xc98b4f, 1);
        g.strokeRoundedRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0, 10);
        g.fillStyle(0xd9a066, 1);
        for (var hx = T.x0 + 12; hx < T.x1 - 6; hx += 16) for (var hy = T.y0 + 12; hy < T.y1 - 6; hy += 16) g.fillCircle(hx, hy, 1.7);
        g.lineStyle(2, 0xc98b4f, 0.8);
        var ancho = T.x1 - T.x0;
        this.herramientas = [];
        var tipos = ["martillo", "serrucho", "cepillo", "martillo2", "escuadra"];
        var n = clamp(Math.floor(ancho / 62), 2, 5);
        for (var k = 0; k < n; k++) {
            var px = T.x0 + ancho * (k + 0.5) / n, py = T.y0 + 20;
            g.strokeRoundedRect(px - 20, py + 10, 40, 62, 8);
            this.herramientas.push({ x: px, y: py, tipo: tipos[k % tipos.length] });
        }
        var Rr = L.repisa;
        g.fillStyle(0x8d5a2b, 0.3);
        g.fillRect(Rr.x0 + 6, Rr.y + 8, Rr.x1 - Rr.x0, 10);
        g.fillStyle(0xc98b4f, 1);
        g.fillRoundedRect(Rr.x0, Rr.y, Rr.x1 - Rr.x0, 13, 4);
        g.fillStyle(0x8d5a2b, 1);
        g.fillTriangle(Rr.x0 + 20, Rr.y + 13, Rr.x0 + 20, Rr.y + 38, Rr.x0 + 42, Rr.y + 13);
        g.fillTriangle(Rr.x1 - 20, Rr.y + 13, Rr.x1 - 20, Rr.y + 38, Rr.x1 - 42, Rr.y + 13);
        var tb = [[L.izq - 40, 0xd9a066], [L.izq - 18, 0xc98b4f], [L.der + 6, 0xe8b77a], [L.der + 28, 0xc98b4f]];
        tb.forEach(function (q, k) {
            var pts = [{ x: q[0], y: L.banco.y }, { x: q[0] + 18, y: L.banco.y }, { x: q[0] + 30 + (k % 2) * 6, y: 196 + k * 10 }, { x: q[0] + 12 + (k % 2) * 6, y: 196 + k * 10 }];
            g.fillStyle(q[1], 1);
            g.fillPoints(pts, true);
            g.lineStyle(2, 0x8d5a2b, 0.8);
            g.strokePoints(pts, true);
        });
        var B = L.banco;
        g.fillStyle(0x8d5a2b, 1);
        g.fillRect(B.x0, B.y + 14, B.x1 - B.x0, L.piso - B.y - 14);
        g.fillStyle(0xa8692f, 1);
        g.fillRect(B.x0 + 4, B.y + 18, B.x1 - B.x0 - 8, L.piso - B.y - 22);
        var cajon = 92;
        for (var cxj = B.x0 + 10; cxj + cajon < B.x1 - 6; cxj += cajon + 8) {
            for (var fila = 0; fila < 2; fila++) {
                var cy = B.y + 26 + fila * 76;
                g.fillStyle(0xd9a066, 1);
                g.fillRoundedRect(cxj, cy, cajon, 66, 6);
                g.lineStyle(2, 0x8d5a2b, 1);
                g.strokeRoundedRect(cxj, cy, cajon, 66, 6);
                g.fillStyle(0xffd43b, 1);
                g.fillRoundedRect(cxj + cajon / 2 - 14, cy + 28, 28, 8, 4);
            }
        }
        g.fillStyle(0xe8b77a, 1);
        g.fillRoundedRect(B.x0 - 6, B.y, B.x1 - B.x0 + 12, 18, 5);
        g.lineStyle(3, 0x8d5a2b, 1);
        g.strokeRoundedRect(B.x0 - 6, B.y, B.x1 - B.x0 + 12, 18, 5);
        g.fillStyle(0x868e96, 1);
        g.fillRoundedRect(B.x0 + 8, B.y - 20, 30, 22, 4);
        g.fillStyle(0x495057, 1);
        g.fillRect(B.x0 + 20, B.y - 34, 6, 16);
        g.fillRect(B.x0 + 8, B.y - 36, 30, 5);
        var cy0 = 578;
        g.fillStyle(0x0c8599, 1);
        g.fillRect(0, cy0, w, H - cy0);
        g.fillStyle(0x99e9f2, 1);
        g.fillRect(0, cy0, w, 12);
        g.fillStyle(0x3bc9db, 1);
        g.fillRect(0, cy0 + 12, w, 8);
        g.fillStyle(0x15aabf, 1);
        for (var bx = 18; bx < w; bx += 64) g.fillCircle(bx, H - 14, 4);
        this.engranajes = [
            { x: T.x1 + 20, y: T.y0 + 34, r: 22, dientes: 9, color: 0xffd43b, dir: 1 },
            { x: T.x1 + 30, y: T.y0 + 70, r: 14, dientes: 7, color: 0xff922b, dir: -1.6 },
            { x: T.x0 + 16, y: T.y0 - 14, r: 18, dientes: 8, color: 0x63e6be, dir: 1.2 }
        ];
        this.frascos = [];
        var nf = clamp(Math.floor((Rr.x1 - Rr.x0 - 100) / 38), 1, 3);
        for (var f = 0; f < nf; f++) this.frascos.push({ x: Rr.x0 + 30 + f * 38, y: Rr.y, color: [0xffc9de, 0x99e9f2, 0xffec99][f] });
        this.panelTextura = { x: Rr.x1 - 62, y: Rr.y - 118 };
        var r1 = Rr.x1 - 40;
        var r2 = (L.izq + M.xf0) / 2 + 4;
        this.robots = [
            { casa: r1, cerca: Rr.x0 + 24, x: r1, y: Rr.y, color: 0x74c0fc },
            { casa: r2, cerca: M.xf0 - 30, x: r2, y: B.y, color: 0xffa8a8 }
        ];
        var rnd = prng(9);
        this.virutasPiso = [];
        for (var v = 0; v < 14; v++) {
            var lado = rnd() < 0.5;
            var vx = lado ? lerp(B.x0 + 20, M.xf0 - 10, rnd()) : lerp(M.xf1 + 10, B.x1 - 20, rnd());
            this.virutasPiso.push({ x: vx, y: v % 2 ? B.y - 3 : L.piso - 4 - rnd() * 6, r: 0.5 + rnd() * 0.4, fase: rnd() * 6, color: [0xe8b77a, 0xffd8a8, 0xd9a066][v % 3] });
        }
    };

    /** Madera con vetas dentro de un cuadrilátero (la mesa o el objeto del nivel). */
    P.maderaEn = function (g, M, color, semilla, vertical) {
        var top = contorno(M);
        g.fillStyle(color, 1);
        g.fillPoints(top, true);
        var i, k;
        for (i = 0; i < 12; i++) {
            var w0 = (i + 0.5) / 12;
            g.lineStyle(i % 3 ? 1.6 : 2.4, i % 2 ? 0xb07a45 : 0xc98b4f, 0.85);
            g.beginPath();
            for (k = 0; k <= 24; k++) {
                var s = k / 24;
                var d = w0 + Math.sin(s * 7 + i * 1.3 + semilla) * 0.012 + Math.sin(s * 19 + i) * 0.004;
                var u = vertical ? d : s, v = vertical ? s : d;
                if (k === 0) g.moveTo(mx(M, u, v), my(M, v)); else g.lineTo(mx(M, u, v), my(M, v));
            }
            g.strokePath();
        }
        g.lineStyle(2, 0xa8692f, 0.7);
        [0.34, 0.67].forEach(function (q) {
            if (vertical) g.lineBetween(mx(M, q, 0), M.y0, mx(M, q, 1), M.y1);
            else g.lineBetween(mx(M, 0, q), my(M, q), mx(M, 1, q), my(M, q));
        });
        g.lineStyle(3, 0x8a5a2b, 1);
        g.strokePoints(top, true);
    };

    /** La mesa (siempre), el mapa ya descubierto (desde el nivel 2) y el objeto del nivel con su madera. */
    P.dibujarMadera = function () {
        var g = this.capas.madera, L = this.L, M = L.mesa;
        g.clear();
        var fy = M.y1 + M.faldon;
        g.fillStyle(0x6b4f2a, 0.25);
        g.fillEllipse(M.cx, L.piso + 4, M.xf1 - M.xf0 + 40, 20);
        [M.xf0 + 26, M.xf1 - 26].forEach(function (px) {
            g.fillStyle(0x7a4a22, 1);
            g.fillRoundedRect(px - 13, fy - 4, 26, L.piso - fy + 4, 6);
            g.fillStyle(0x9c6a35, 1);
            g.fillEllipse(px, fy + 16, 32, 12);
            g.fillEllipse(px, L.piso - 10, 30, 10);
        });
        g.fillStyle(0x8a5a2b, 1);
        g.fillRoundedRect(M.xf0 + 4, M.y1, M.xf1 - M.xf0 - 8, M.faldon, { tl: 0, tr: 0, bl: 10, br: 10 });
        g.lineStyle(3, 0x5c3a1a, 1);
        g.strokeRoundedRect(M.xf0 + 4, M.y1, M.xf1 - M.xf0 - 8, M.faldon, { tl: 0, tr: 0, bl: 10, br: 10 });
        g.fillStyle(0xa8692f, 1);
        g.fillRect(M.xf0 - 4, M.y1 - 2, M.xf1 - M.xf0 + 8, 12);
        this.maderaEn(g, M, 0xd9a066, 0, false);
        [[0.2, 0.3], [0.78, 0.7]].forEach(function (n) {
            var x = mx(M, n[0], n[1]), y = my(M, n[1]);
            g.fillStyle(0xb07a45, 1); g.fillEllipse(x, y, 26, 12);
            g.fillStyle(0x8a5a2b, 1); g.fillEllipse(x, y, 12, 5);
        });
        // desde el nivel 2 la mesa ya está restaurada y muestra su mapa
        var gm = this.capas.mesaMapa;
        gm.clear();
        if (reto.objeto !== "mesa") {
            gm.fillStyle(0xffffff, 0.12);
            gm.fillPoints(contorno(M), true);
            this.dibujarGrabado(gm, M, "mapa", 1, 0, "mesa");
        }
        // el objeto del nivel y su madera
        var go = this.capas.objeto;
        go.clear();
        var obj = OBJETOS[reto.objeto] || OBJETOS.mesa;
        if (reto.objeto !== "mesa") {
            obj.cuerpo(go, L.sup, L);
            this.maderaEn(go, L.sup, reto.objeto === "puerta" ? 0xc98b4f : 0xd9a066, nivel * 3, !!obj.vetaVertical || reto.objeto === "puerta");
        }
    };

    /** Astillas, manchas y la forma de cada escama: solo sobre las celdas que tienen pintura. */
    P.generarDeterioro = function () {
        var l = this.lijado;
        var rnd = prng(55 + nivel * 7 + fase);
        var celda = function (u, v) { return Math.min(l.filas - 1, Math.floor(v * l.filas)) * l.cols + Math.min(l.cols - 1, Math.floor(u * l.cols)); };
        var activas = [];
        for (var i = 0; i < l.activa.length; i++) if (l.activa[i]) activas.push(i);
        var alAzar = function () {
            var c = activas[Math.floor(rnd() * activas.length)];
            return { u: ((c % l.cols) + 0.2 + rnd() * 0.6) / l.cols, v: (Math.floor(c / l.cols) + 0.2 + rnd() * 0.6) / l.filas };
        };
        this.astillasMesa = [];
        this.manchas = [];
        if (!activas.length) return;
        var nA = this.capa === "aspereza" ? 18 : 10;
        for (var a = 0; a < nA; a++) {
            var q = alAzar();
            this.astillasMesa.push({ u: q.u, v: q.v, celda: celda(q.u, q.v), ang: (rnd() - 0.5) * 0.6, largo: 12 + rnd() * 8 });
        }
        if (this.capa === "pintura") for (var m = 0; m < 8; m++) {
            var q2 = alAzar();
            this.manchas.push({ u: q2.u, v: q2.v, r: 10 + rnd() * 14, tipo: m % 3, celda: celda(q2.u, q2.v) });
        }
        this.escamas = [];
        var rp = prng(321 + nivel);
        for (var c = 0; c < l.cols * l.filas; c++) {
            var radios = [];
            for (var k = 0; k < 8; k++) radios.push(0.75 + rp() * 0.5);
            this.escamas.push({ radios: radios, dx: (rp() - 0.5) * 0.3, dy: (rp() - 0.5) * 0.3, tono: rp() });
        }
    };

    // ------------------------------------------------------------------ la superficie: pintura, grabado, brillo e indicador

    /** Pintura vieja (escamas por celda) o aspereza (pelusa y rayitas): solo se redibuja cuando cambia. */
    P.dibujarPintura = function () {
        var g = this.capas.pintura, S = this.L.sup, l = this.lijado;
        g.clear();
        var cols = l.cols, filas = l.filas;
        var self = this;
        var c, f, pp, e;
        if (this.capa === "aspereza") {
            for (f = 0; f < filas; f++) for (c = 0; c < cols; c++) {
                pp = l.pintura[f * cols + c];
                if (pp < 0.04) continue;
                e = this.escamas[f * cols + c];
                var u0 = c / cols, v0 = f / filas;
                var x0 = mx(S, u0, v0), y0 = my(S, v0), x1 = mx(S, u0 + 1 / cols, v0 + 1 / filas), y1 = my(S, v0 + 1 / filas);
                g.fillStyle(0xb9a58c, 0.5 * pp);
                g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
                g.lineStyle(1.4, 0x7a6450, 0.85 * pp);
                for (var k = 0; k < 4; k++) {
                    var px = lerp(x0, x1, (k + e.tono) / 4.5), py = lerp(y0, y1, (k * 0.27 + e.dx + 0.3) % 1);
                    g.lineBetween(px, py, px + 6 * e.radios[k], py - 3 * e.radios[k + 2]);
                }
                g.fillStyle(0x5c4a38, 0.7 * pp);
                g.fillCircle(lerp(x0, x1, e.radios[5] - 0.5), lerp(y0, y1, e.radios[6] - 0.5), 1.4);
            }
        } else {
            var dibujar = function (c2, f2, p2, color, escalaR) {
                var es = self.escamas[f2 * cols + c2];
                var uc = (c2 + 0.5 + es.dx) / cols, vc = (f2 + 0.5 + es.dy) / filas;
                var ru = 0.78 / cols * escalaR, rv = 0.8 / filas * escalaR;
                var k2 = Math.pow(p2, 0.6);
                var pts = [];
                for (var q = 0; q < 8; q++) {
                    var an = q / 8 * Math.PI * 2;
                    var uu = clamp(uc + Math.cos(an) * ru * es.radios[q] * k2, 0, 1);
                    var vv = clamp(vc + Math.sin(an) * rv * es.radios[q] * k2, 0, 1);
                    pts.push({ x: mx(S, uu, vv), y: my(S, vv) });
                }
                g.fillStyle(color, 1);
                g.fillPoints(pts, true);
            };
            var c0 = this.colores[0], c1 = this.colores[1] || c0;
            for (f = 0; f < filas; f++) for (c = 0; c < cols; c++) {
                pp = l.pintura[f * cols + c];
                if (pp < 0.04) continue;
                dibujar(c, f, pp, c0, 1.08);
            }
            for (f = 0; f < filas; f++) for (c = 0; c < cols; c++) {
                pp = l.pintura[f * cols + c];
                if (pp < 0.3) continue;
                e = this.escamas[f * cols + c];
                dibujar(c, f, (pp - 0.3) / 0.7, e.tono < 0.5 ? c1 : c0, 0.8);
            }
            this.manchas.forEach(function (m) {
                var a = clamp((l.pintura[m.celda] - 0.35) / 0.5, 0, 1);
                if (a < 0.03) return;
                var x = mx(S, m.u, m.v), y = my(S, m.v);
                if (m.tipo === 0) {
                    g.fillStyle(0x3d2f25, 0.35 * a); g.fillEllipse(x, y, m.r * 2.2, m.r);
                } else if (m.tipo === 1) {
                    g.lineStyle(2, 0x2e2620, 0.7 * a);
                    g.beginPath(); g.moveTo(x - m.r, y); g.lineTo(x - m.r * 0.3, y - 5); g.lineTo(x + 2, y + 3); g.lineTo(x + m.r, y - 2); g.strokePath();
                } else {
                    g.fillStyle(0xffffff, 0.22 * a); g.fillEllipse(x, y, m.r * 2.6, m.r * 1.1);
                }
            });
        }
        this.astillasMesa.forEach(function (s) {
            var a = clamp((l.pintura[s.celda] - 0.2) / 0.4, 0, 1);
            if (a < 0.03) return;
            var x = mx(S, s.u, s.v), y = my(S, s.v);
            var dx = Math.cos(s.ang) * s.largo, dy = Math.sin(s.ang) * s.largo * 0.5;
            g.fillStyle(0xe8c08a, a);
            g.fillTriangle(x - dx * 0.5, y - dy * 0.5 + 3, x - dx * 0.5, y - dy * 0.5 - 2, x + dx * 0.5, y + dy * 0.5 - 6);
            g.lineStyle(1.5, 0x7a4a22, a);
            g.strokeTriangle(x - dx * 0.5, y - dy * 0.5 + 3, x - dx * 0.5, y - dy * 0.5 - 2, x + dx * 0.5, y + dy * 0.5 - 6);
        });
        this.pinturaSucia = false;
    };

    /** Dibuja un grabado (registro GRABADOS) en la superficie S con progreso p (0..1) y brillo dorado oro. */
    P.dibujarGrabado = function (g, S, id, p, oro, clave) {
        var gr = GRABADOS[id];
        if (!gr) return;
        var self = this;
        var P2 = function (u, v) { return { x: mx(S, u, v), y: my(S, v) }; };
        var OSC = 0x5c3a1a, CLA = 0xf1c98f;
        var surco = function (pts, grosor, a, cerrado) {
            if (a < 0.02 || pts.length < 2) return;
            g.lineStyle(grosor + 1, CLA, 0.8 * a);
            g.strokePoints(pts.map(function (q) { return { x: q.x, y: q.y + 1.6 }; }), !!cerrado);
            g.lineStyle(grosor, OSC, a);
            g.strokePoints(pts, !!cerrado);
            if (oro > 0.02) { g.lineStyle(grosor * 0.5, 0xffd43b, oro * a); g.strokePoints(pts, !!cerrado); }
        };
        var cacheTodo = this.curvasMapa || (this.curvasMapa = {});
        var cache = cacheTodo[clave] || (cacheTodo[clave] = {});
        var c = {
            g: g, S: S, oro: oro, t: this.t, P2: P2, surco: surco,
            vis: function (n) { var d = gr.partes[n]; return R.visibilidad(p, d[0], d[1], 0.9); },
            curva: function (lista, pasos, nombre) {
                if (cache[nombre]) return cache[nombre];
                var cv = new Phaser.Curves.Spline(lista.map(function (q) { var pt = P2(q[0], q[1]); return new Phaser.Math.Vector2(pt.x, pt.y); }));
                cache[nombre] = cv.getPoints(pasos || 60).map(function (v) { return { x: v.x, y: v.y }; });
                return cache[nombre];
            },
            circulo: function (u, v, r, k) {
                var ce = P2(u, v), pts = [];
                for (var q = 0; q <= 32; q++) pts.push({ x: ce.x + Math.cos(q / 32 * Math.PI * 2) * r, y: ce.y + Math.sin(q / 32 * Math.PI * 2) * r * (k || 1) });
                return pts;
            },
            estrellita: function (u, v, r, a) {
                var ce = P2(u, v), pts = [];
                for (var s = 0; s < 10; s++) {
                    var an = s / 10 * Math.PI * 2 - Math.PI / 2, lr = s % 2 ? r * 0.45 : r;
                    pts.push({ x: ce.x + Math.cos(an) * lr, y: ce.y + Math.sin(an) * lr });
                }
                g.fillStyle(oro > 0.02 ? 0xffd43b : 0xc98b4f, 0.8 * a);
                g.fillPoints(pts, true);
                surco(pts, 1.6, a, true);
            },
            estrellaBrujula: function (u, v, br, a, redonda) {
                var bc = P2(u, v), k = redonda ? 1 : 0.62;
                surco(c.circulo(u, v, br, k), 2.4, a, true);
                var pts = [];
                for (var s = 0; s < 8; s++) {
                    var an = s / 8 * Math.PI * 2 - Math.PI / 2;
                    var lr = s % 2 ? br * 0.38 : br * 0.95;
                    pts.push({ x: bc.x + Math.cos(an) * lr, y: bc.y + Math.sin(an) * lr * k });
                }
                g.fillStyle(oro > 0.02 ? 0xfab005 : 0x8a5a2b, 0.8 * a);
                g.fillPoints(pts, true);
                surco(pts, 1.6, a, true);
                if (!redonda) surco([{ x: bc.x - 5, y: bc.y - br * k - 6 }, { x: bc.x - 5, y: bc.y - br * k - 18 }, { x: bc.x + 5, y: bc.y - br * k - 6 }, { x: bc.x + 5, y: bc.y - br * k - 18 }], 2, a);
            },
            equis: function (u, v, xr, a) {
                var xc = P2(u, v);
                g.lineStyle(9, 0x8a5a2b, 0.6 * a);
                g.lineBetween(xc.x - xr, xc.y - xr * 0.7 + 2, xc.x + xr, xc.y + xr * 0.7 + 2);
                g.lineBetween(xc.x + xr, xc.y - xr * 0.7 + 2, xc.x - xr, xc.y + xr * 0.7 + 2);
                g.lineStyle(6, 0xfab005, a);
                g.lineBetween(xc.x - xr, xc.y - xr * 0.7, xc.x + xr, xc.y + xr * 0.7);
                g.lineBetween(xc.x + xr, xc.y - xr * 0.7, xc.x - xr, xc.y + xr * 0.7);
                if (oro > 0.02) { g.fillStyle(0xfff3bf, 0.5 * oro); g.fillCircle(xc.x, xc.y, 24 + 6 * Math.sin(self.t / 150)); }
            },
            cofrecito: function (u, v, a) {
                var kc = P2(u, v), kw = 30, kh = 18;
                g.fillStyle(0xa8692f, 0.85 * a);
                g.fillRoundedRect(kc.x - kw / 2, kc.y - kh / 2, kw, kh, 3);
                g.fillStyle(0x8a5a2b, 0.9 * a);
                g.fillRoundedRect(kc.x - kw / 2, kc.y - kh / 2 - 9, kw, 11, { tl: 8, tr: 8, bl: 0, br: 0 });
                g.lineStyle(2, OSC, a);
                g.strokeRoundedRect(kc.x - kw / 2, kc.y - kh / 2, kw, kh, 3);
                g.fillStyle(0xfab005, a);
                g.fillRect(kc.x - 3, kc.y - kh / 2 - 2, 6, 8);
            },
            barquito: function (u, v, a) {
                var b0 = P2(u, v);
                g.fillStyle(OSC, a);
                g.fillTriangle(b0.x - 18, b0.y, b0.x + 18, b0.y, b0.x + 10, b0.y + 9);
                g.fillTriangle(b0.x, b0.y - 2, b0.x, b0.y - 24, b0.x + 14, b0.y - 6);
            }
        };
        gr.dibujar(c);
    };

    P.dibujarMapa = function () {
        var g = this.capas.mapa;
        g.clear();
        this.dibujarGrabado(g, this.L.sup, reto.grabado || "mapa", this.mapaP, this.mesaFx.oro, "nivel");
        this.mapaDibujado = this.mapaP;
    };

    /** Brillo, zona válida, zona de inicio, flechas de dirección, marca de mancha e indicador del faldón. */
    P.actualizarMesa = function (dt, t) {
        var fx = this.mesaFx, L = this.L, M = L.mesa, S = L.sup, g = this.capas.mesaFx;
        fx.brillo += (Math.max(fx.brilloObj, fx.cerca * 0.8) - fx.brillo) * Math.min(1, dt * 6);
        fx.temblor = Math.max(0, fx.temblor - dt * 3);
        if (this.pinturaSucia) this.dibujarPintura();
        if (Math.abs(this.mapaP - this.mapaDibujado) > 0.004 || fx.oro > 0.01) this.dibujarMapa();
        g.clear();
        var top = contorno(S);
        var pul = clamp(fx.pulido, 0, 1);
        if (pul > 0.02) {
            for (var k = 0; k < 3; k++) {
                var u0 = ((t / 9000 + k * 0.33) % 1.3) - 0.15;
                var banda = recortar([
                    { x: mx(S, u0, 1), y: S.y1 }, { x: mx(S, u0 + 0.05, 0), y: S.y0 }, { x: mx(S, u0 + 0.12, 0), y: S.y0 }, { x: mx(S, u0 + 0.07, 1), y: S.y1 }
                ], Math.min(S.xf0, S.xb0), S.y0, Math.max(S.xf1, S.xb1), S.y1);
                if (banda.length > 2) { g.fillStyle(0xffffff, 0.12 * pul); g.fillPoints(banda, true); }
            }
        }
        if (fx.brillo > 0.02) {
            g.lineStyle(10, 0xffd43b, 0.35 * fx.brillo);
            g.strokePoints(top, true);
            g.lineStyle(4, 0xfff3bf, 0.9 * fx.brillo);
            g.strokePoints(top, true);
        }
        if (fx.cerca > 0.05) {
            g.fillStyle(0x69db7c, 0.12 * fx.cerca);
            g.fillPoints(top, true);
            for (var i = 0; i < 36; i++) {
                var u = i / 36;
                [[u, 0], [u, 1]].forEach(function (q) {
                    g.fillStyle(0x2f9e44, 0.8 * fx.cerca);
                    g.fillCircle(mx(S, q[0], q[1]), my(S, q[1]), 3.2);
                });
            }
        }
        if (fx.zonaInicio > 0.02 && this.herr) {
            var pulso = 1 + 0.08 * Math.sin(t / 180);
            g.lineStyle(5, 0xffd43b, 0.8 * fx.zonaInicio);
            g.strokeEllipse(this.herr.x, this.herr.y + 6, 190 * this.tam * pulso, 92 * this.tam * pulso);
        }
        // marca de una mancha que falta (ayuda del letrero)
        var mm = this.marcaMancha;
        if (mm && t < mm.hasta) {
            var r = 34 + 8 * Math.sin(t / 140);
            g.lineStyle(5, 0xff922b, 0.9);
            g.strokeCircle(mm.x, mm.y, r);
            g.lineStyle(2, 0xffffff, 0.9);
            g.strokeCircle(mm.x, mm.y, r + 6);
        }
        // objetos por encima de la pintura (la argolla de la puerta)
        var gf = this.capas.frente;
        gf.clear();
        var obj = OBJETOS[reto.objeto];
        if (obj && obj.frente) obj.frente(gf, S, t);
        // flechas de la dirección del nivel
        var gfl = this.capas.flechas;
        gfl.clear();
        var verFlechas = this.herr && this.puede("lijar") && !this.puntero && (this.estado === "herramienta-preparada" || this.tQuieto > 3500);
        if (this.demoDir) verFlechas = true;
        this.flechasA += ((verFlechas ? 1 : 0) - this.flechasA) * Math.min(1, dt * 6);
        if (this.flechasA > 0.03 && (this.herr || this.demoDir)) {
            var cx = this.demoDir ? this.demoDir.x : this.herr.x, cy = this.demoDir ? this.demoDir.y : this.herr.y;
            this.dibujarFlechas(gfl, cx, cy - 6, t, this.flechasA);
        }
        // indicador integrado en el faldón: placa y 6 fragmentos
        var gi = this.capas.indicador;
        gi.clear();
        var y = M.y1 + M.faldon / 2 + 1;
        var x0 = M.cx - 170, x1 = M.cx + 170;
        gi.fillStyle(0x5c3a1a, 1);
        gi.fillRoundedRect(x0 - 8, y - 14, x1 - x0 + 16, 28, 12);
        gi.lineStyle(2, 0xfab005, 1);
        gi.strokeRoundedRect(x0 - 8, y - 14, x1 - x0 + 16, 28, 12);
        this.textoIndicador.setPosition(x0, y + 1);
        var frag = 6, prog = this.progTotal();
        var fx0 = x0 + this.textoIndicador.width + 14;
        var paso = (x1 - fx0) / frag;
        for (var q = 0; q < frag; q++) {
            var lleno = prog >= (q + 1) / frag - 0.001;
            var parcial = clamp((prog - q / frag) * frag, 0, 1);
            var px = fx0 + paso * (q + 0.5);
            var pop = lleno && this.tFrag[q] ? 1 + 0.3 * Math.max(0, Math.sin(Math.min(1, (this.t - this.tFrag[q]) / 400) * Math.PI)) : 1;
            var s = 8 * pop;
            gi.fillStyle(lleno ? 0xf6e2b3 : 0x8a5a2b, 1);
            gi.fillPoints([{ x: px - s, y: y - s * 0.8 }, { x: px + s * 0.7, y: y - s }, { x: px + s, y: y + s * 0.7 }, { x: px - s * 0.6, y: y + s }], true);
            if (!lleno && parcial > 0.05) {
                gi.fillStyle(0xf6e2b3, 0.35 + 0.4 * parcial);
                gi.fillCircle(px, y, s * 0.55 * parcial + 1);
            }
            if (lleno) {
                gi.lineStyle(2, 0x8a5a2b, 1);
                if (q % 2) gi.lineBetween(px - 4, y - 3, px + 4, y + 3); else gi.strokeCircle(px, y, 3);
                if (q === frag - 1) { gi.lineStyle(2.5, 0xe03131, 1); gi.lineBetween(px - 4, y - 4, px + 4, y + 4); gi.lineBetween(px + 4, y - 4, px - 4, y + 4); }
            }
        }
    };

    /** ◀ ▶, ▲ ▼ o la flecha circular de «libre», sobre la lija. */
    P.dibujarFlechas = function (g, x, y, t, a) {
        var dir = req.direccion || "h";
        var col = 0xffd43b, borde = 0x8d5a2b;
        var tri = function (cx, cy, ang, s) {
            var pts = [0, 2.4, -2.4].map(function (d, i) {
                var an = ang + (i === 0 ? 0 : (i === 1 ? 2.4 : -2.4));
                return { x: cx + Math.cos(an) * s, y: cy + Math.sin(an) * s };
            });
            g.fillStyle(col, a); g.fillPoints(pts, true);
            g.lineStyle(3, borde, a); g.strokePoints(pts, true);
        };
        var osc = Math.sin(t / 220) * 22;
        if (dir === "h") { tri(x - 80 + osc, y - 66, Math.PI, 20); tri(x + 80 + osc, y - 66, 0, 20); }
        else if (dir === "v") { tri(x + 100, y - 46 + osc, -Math.PI / 2, 20); tri(x + 100, y + 46 + osc, Math.PI / 2, 20); }
        else {
            var r = 70 * this.tam + 16, an0 = t / 300;
            g.lineStyle(7, borde, a); g.beginPath(); g.arc(x, y, r, an0, an0 + 4.6, false); g.strokePath();
            g.lineStyle(4, col, a); g.beginPath(); g.arc(x, y, r, an0, an0 + 4.6, false); g.strokePath();
            tri(x + Math.cos(an0 + 4.6) * r, y + Math.sin(an0 + 4.6) * r, an0 + 4.6 + Math.PI / 2, 16);
        }
    };

    // ------------------------------------------------------------------ partículas propias

    P.particula = function (tex, x, y, o) {
        o = o || {};
        if (this.particulas.length > 200) return null;
        var im = this.add.image(x, y, tex).setDepth(o.depth || 42);
        if (o.tint != null) im.setTint(o.tint);
        im.setAlpha(o.alfa == null ? 1 : o.alfa);
        var p = {
            im: im, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, vida: o.vida || 1000, edad: 0,
            s0: o.s0 == null ? 0.5 : o.s0, s1: o.s1 == null ? 0.1 : o.s1, a0: o.alfa == null ? 1 : o.alfa,
            giro: o.giro || 0, flotar: o.flotar || 0, suelo: o.suelo || 0
        };
        if (o.rot) im.rotation = o.rot;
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
                tint: o.tint, alfa: o.alfa, giro: o.giro || 0, flotar: o.flotar || 0, depth: o.depth, rot: Math.random() * 6, suelo: o.suelo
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
            if (p.suelo && p.im.y > p.suelo) { p.im.y = p.suelo; p.vy = 0; p.vx *= 0.8; p.giro *= 0.8; }
            p.im.setScale(lerp(p.s0, p.s1, u));
            p.im.setAlpha(p.a0 * (u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88));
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
        this.dtReal = Math.min(250, delta);
        var t = this.t;
        if (this.entradaOn && !this.puntero && this.ayudaAuto) {
            this.tQuieto += delta;
            var ms = Number((cfg.juego || {}).ayudaQuietoMs) || 10000;
            if (this.tQuieto > ms) {
                this.tQuieto = 0;
                this.ayudas++;
                if (this.ayudas >= 2 && !this.descubierto) this.pista(R.correcto(req, materiales));
                if (this.descubierto && reto.zonas) this.marcarMancha();
                emitir("ayuda", { veces: this.ayudas, estado: this.estado, descubierto: this.descubierto, seleccion: this.seleccion, manchas: !!reto.zonas });
            }
        } else if (this.puntero) this.tQuieto = 0;

        this.actualizarAmbiente(dt, t);
        this.actualizarBandejas(dt, t);
        this.actualizarArrastre(dt, t);
        this.actualizarLijado(dt, t);
        this.actualizarMesa(dt, t);
        this.actualizarHerramienta(dt, t);
        this.actualizarLupa(dt, t);
        this.actualizarParticulas(dt);
        this.dibujarFoco(dt);
    };

    /** Señala la mancha que tiene más pintura (ayuda del letrero). */
    P.marcarMancha = function () {
        var l = this.lijado, S = this.L.sup, mejor = -1, mv = 0.15;
        for (var i = 0; i < l.pintura.length; i++) if (l.activa[i] && l.pintura[i] > mv) { mv = l.pintura[i]; mejor = i; }
        if (mejor < 0) return;
        var u = ((mejor % l.cols) + 0.5) / l.cols, v = (Math.floor(mejor / l.cols) + 0.5) / l.filas;
        this.marcaMancha = { x: mx(S, u, v), y: my(S, v), hasta: this.t + 3500 };
    };

    // ------------------------------------------------------------------ ambiente vivo (reacciona a los eventos)

    P.actualizarAmbiente = function (dt, t) {
        var a = this.amb, L = this.L, M = L.mesa, S = L.sup, g;
        a.engranaje += (a.engranajeObj + a.trabajo * 1.6 - a.engranaje) * Math.min(1, dt * 2);
        a.banderin += (a.banderinObj - a.banderin) * Math.min(1, dt * 2);
        a.pulso = Math.max(0, a.pulso - dt * 0.8);
        a.robotSalto = Math.max(0, a.robotSalto - dt);
        a.trabajo = Math.max(0, a.trabajo - dt * 1.5);
        a.apunta += (a.apuntaObj - a.apunta) * Math.min(1, dt * 3);
        a.aguja += (a.agujaObj - a.aguja) * Math.min(1, dt * 4);
        var base = a.lamparaBase + (a.fiesta ? 0.5 + 0.3 * Math.sin(t / 180) : 0);
        for (var i = 0; i < 2; i++) a.lampara[i] = Math.max(base, a.lampara[i] - dt * 1.2);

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

        g = this.capas.lamparas;
        g.clear();
        var luzMesa = clamp(this.mesaFx.brillo * 0.6 + this.prog * 0.5, 0, 1);
        for (var l = 0; l < L.lamparas.length; l++) {
            var lp = L.lamparas[l], e = clamp(a.lampara[l] + (l === 1 ? a.apunta * 0.6 : 0) + luzMesa * 0.3, 0, 1.6);
            var giro = l === 1 ? -0.5 * a.apunta : 0;
            g.lineStyle(3, 0x495057, 1);
            g.lineBetween(lp.x, 26, lp.x, lp.y - 34);
            var dirx = Math.sin(giro), diry = Math.cos(giro);
            if (e > 0.02) {
                var cx2 = lp.x + dirx * 260, cy2 = lp.y + diry * 260;
                var px = diry, py = -dirx;
                var ab = 90 * Math.min(1.2, 0.6 + e);
                g.fillStyle(0xffe8a3, 0.16 * Math.min(1, e));
                g.fillTriangle(lp.x - px * 24, lp.y - py * 24, lp.x + px * 24, lp.y + py * 24, cx2 + px * ab, cy2 + py * ab);
                g.fillTriangle(lp.x - px * 24, lp.y - py * 24, lp.x + px * 24, lp.y + py * 24, cx2 - px * ab, cy2 - py * ab);
                g.fillStyle(0xfff3bf, 0.35 * Math.min(1, e));
                g.fillCircle(lp.x, lp.y + 2, 30 + 10 * e);
            }
            g.save();
            g.translateCanvas(lp.x, lp.y);
            g.rotateCanvas(-giro);
            g.fillStyle(l ? 0xe8590c : 0xf08c00, 1);
            g.fillTriangle(-34, 0, 34, 0, 0, -38);
            g.fillStyle(0xffffff, 0.35);
            g.fillTriangle(-20, -4, -7, -4, -2, -28);
            g.fillStyle(e > 0.05 ? 0xfff3bf : 0xe9ecef, 1);
            g.fillCircle(0, 4, 10);
            g.restore();
        }

        g = this.capas.cartel;
        g.clear();
        var C2 = L.cartel, cw = (this.cartelAncho || 220) + 40;
        g.fillStyle(0x5c3a1a, 1);
        g.fillRoundedRect(C2.x - cw / 2, C2.y - 26, cw, 52, 14);
        g.lineStyle(4, 0xc98b4f, 1);
        g.strokeRoundedRect(C2.x - cw / 2, C2.y - 26, cw, 52, 14);
        g.lineStyle(2, 0x495057, 1);
        g.lineBetween(C2.x - cw / 2 + 20, C2.y - 26, C2.x - cw / 2 + 30, 26);
        g.lineBetween(C2.x + cw / 2 - 20, C2.y - 26, C2.x + cw / 2 - 30, 26);
        var on = a.cartel;
        var self = this;
        var brillo = (a.fiesta ? 0.75 + 0.25 * Math.sin(t / 120) : 0.85) + a.trabajo * 0.15;
        this.letras.forEach(function (tx, k) {
            var enc = clamp(on * self.letras.length - k, 0, 1);
            var parpadeo = enc > 0 && enc < 1 && Math.sin(t / 30 + k) > 0;
            var luz = enc >= 1 ? brillo : (parpadeo ? 0.6 : 0);
            if (luz > 0.05) { g.fillStyle(0xffd43b, 0.28 * luz); g.fillCircle(tx.x, tx.y, 17); }
            tx.setColor(luz > 0.05 ? (a.fiesta && k % 2 ? "#ffe066" : "#fff3bf") : "#a07a52");
        });
        var neon = on >= 1 ? brillo : 0;
        g.lineStyle(3, neon > 0 ? 0xffa94d : 0x8a5a2b, 1);
        g.lineBetween(C2.x - cw / 2 + 12, C2.y + 10, C2.x - cw / 2 + 26, C2.y - 10);
        g.strokeRect(C2.x - cw / 2 + 20, C2.y - 16, 14, 8);
        g.lineBetween(C2.x + cw / 2 - 30, C2.y - 6, C2.x + cw / 2 - 12, C2.y + 8);

        g = this.capas.deco;
        g.clear();
        var vel = a.engranaje * (a.fiesta ? 3 : 1);
        this.engranajes.forEach(function (en) {
            en.ang = (en.ang || 0) + vel * en.dir * dt;
            g.fillStyle(en.color, 1);
            for (var d = 0; d < en.dientes; d++) {
                var an = en.ang + d / en.dientes * Math.PI * 2;
                g.fillCircle(en.x + Math.cos(an) * en.r, en.y + Math.sin(an) * en.r, en.r * 0.24);
            }
            g.fillCircle(en.x, en.y, en.r * 0.92);
            g.fillStyle(0xffffff, 0.7);
            g.fillCircle(en.x, en.y, en.r * 0.36);
            g.lineStyle(2, 0x495057, 0.5);
            g.strokeCircle(en.x, en.y, en.r * 0.36);
        });
        var mec = Math.sin(t / 520) * (0.05 + a.pulso * 0.3 + a.trabajo * 0.12);
        (this.herramientas || []).forEach(function (h, k) {
            var ang = mec * (k % 2 ? -1 : 1);
            g.save();
            g.translateCanvas(h.x, h.y);
            g.rotateCanvas(ang);
            g.fillStyle(0x495057, 1);
            g.fillCircle(0, 0, 3);
            if (h.tipo === "martillo" || h.tipo === "martillo2") {
                g.fillStyle(0xd9a066, 1); g.fillRoundedRect(-4, 6, 8, 54, 3);
                g.fillStyle(h.tipo === "martillo" ? 0xff6b6b : 0x4dabf7, 1); g.fillRoundedRect(-18, 2, 36, 16, 5);
                g.fillStyle(0xffffff, 0.5); g.fillRect(-14, 5, 10, 3);
            } else if (h.tipo === "serrucho") {
                g.fillStyle(0xadb5bd, 1);
                g.fillPoints([{ x: -12, y: 18 }, { x: 10, y: 18 }, { x: 4, y: 70 }, { x: -12, y: 70 }], true);
                g.fillStyle(0x868e96, 1);
                for (var d = 0; d < 8; d++) g.fillTriangle(-12, 22 + d * 6, -12, 28 + d * 6, -17, 25 + d * 6);
                g.fillStyle(0xff922b, 1); g.fillRoundedRect(-12, 2, 24, 18, 6);
                g.fillStyle(0xffe8cc, 1); g.fillEllipse(0, 11, 10, 7);
            } else if (h.tipo === "cepillo") {
                g.fillStyle(0xc98b4f, 1); g.fillRoundedRect(-20, 30, 40, 22, 6);
                g.fillStyle(0x51cf66, 1); g.fillRoundedRect(-6, 14, 12, 20, 4);
                g.fillStyle(0xadb5bd, 1); g.fillRect(-16, 48, 32, 5);
                g.lineStyle(2, 0x495057, 1); g.lineBetween(0, 2, 0, 14);
            } else {
                g.fillStyle(0xfab005, 1); g.fillRect(-14, 6, 8, 56); g.fillRect(-14, 54, 34, 8);
                g.lineStyle(1.5, 0x8d5a2b, 1);
                for (var m = 0; m < 5; m++) g.lineBetween(-14, 14 + m * 9, -10, 14 + m * 9);
            }
            g.restore();
        });
        (this.virutasPiso || []).forEach(function (v) {
            var mueve = Math.sin(t / 400 + v.fase) * (0.08 + a.trabajo * 0.25);
            g.save();
            g.translateCanvas(v.x + mueve * 6, v.y);
            g.rotateCanvas(mueve);
            g.lineStyle(3.5 * v.r * 2, v.color, 1);
            g.beginPath(); g.arc(0, -6 * v.r, 8 * v.r, 0.3, Math.PI * 1.8, false); g.strokePath();
            g.restore();
        });

        g = this.capas.repisa;
        g.clear();
        (this.frascos || []).forEach(function (f, k) {
            var temb = (a.trabajo > 0.05 ? Math.sin(t / 25 + k) * 1.5 * a.trabajo : 0) + (a.pulso > 0.05 ? Math.sin(t / 30 + k) * 2 * a.pulso : 0);
            var x = f.x + temb, y = f.y;
            g.fillStyle(0xe7f5ff, 0.85);
            g.fillRoundedRect(x - 14, y - 44, 28, 44, 7);
            g.lineStyle(2, 0x495057, 0.9);
            for (var q = 0; q < 5; q++) {
                var nx = x - 8 + (q * 37 % 16), ny = y - 6 - (q * 13 % 22);
                g.lineBetween(nx, ny, nx + (q % 2 ? 5 : -5), ny - 8);
                g.fillStyle(0x495057, 1); g.fillCircle(nx + (q % 2 ? 5 : -5), ny - 8, 1.8);
            }
            g.lineStyle(2, 0x74c0fc, 0.9);
            g.strokeRoundedRect(x - 14, y - 44, 28, 44, 7);
            g.fillStyle(f.color, 1);
            g.fillRoundedRect(x - 12, y - 50, 24, 8, 3);
            g.fillStyle(0xffffff, 0.6);
            g.fillRect(x - 9, y - 38, 3, 20);
        });
        var pt0 = this.panelTextura;
        var pxp = pt0.x, pyp = pt0.y;
        g.fillStyle(0x495057, 1);
        g.fillRoundedRect(pxp - 40, pyp - 26, 80, 52, 10);
        g.fillStyle(0xf8f9fa, 1);
        g.fillRoundedRect(pxp - 34, pyp - 20, 68, 36, 8);
        g.lineStyle(5, 0x74c0fc, 1);
        g.beginPath(); g.arc(pxp, pyp + 12, 24, Math.PI, Math.PI * 1.5, false); g.strokePath();
        g.lineStyle(5, 0xff922b, 1);
        g.beginPath(); g.arc(pxp, pyp + 12, 24, Math.PI * 1.5, Math.PI * 2, false); g.strokePath();
        var angA = Math.PI + clamp(a.aguja, 0, 1) * Math.PI + Math.sin(t / 90) * 0.04 * (a.trabajo + a.pulso);
        g.lineStyle(3, 0x212529, 1);
        g.lineBetween(pxp, pyp + 12, pxp + Math.cos(angA) * 20, pyp + 12 + Math.sin(angA) * 20);
        g.fillStyle(0x212529, 1);
        g.fillCircle(pxp, pyp + 12, 4);
        for (var lz = 0; lz < 3; lz++) {
            var onz = (Math.floor(t / 220) + lz) % 3 === 0 || a.trabajo > 0.3 || a.fiesta;
            g.fillStyle(onz ? [0x51cf66, 0xffd43b, 0xff8787][lz] : 0x343a40, 1);
            g.fillCircle(pxp - 14 + lz * 14, pyp + 22, 3);
        }

        g = this.capas.robots;
        g.clear();
        a.robotCerca += ((a.robotCercaObj || 0) - a.robotCerca) * Math.min(1, dt * 1.6);
        this.robots.forEach(function (rb, k) {
            rb.x = lerp(rb.casa, rb.cerca, a.robotCerca);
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
            if (a.fiesta || a.robotSalto > 0.2 || a.trabajo > 0.3) {
                g.lineStyle(2, 0x69db7c, 1);
                g.beginPath(); g.arc(x + mira * 4, y - 45, 6, 0.2, Math.PI - 0.2, false); g.strokePath();
            }
            g.lineStyle(2, 0x495057, 1);
            g.lineBetween(x, y - 62, x, y - 72);
            var parp = (Math.floor(t / 400) + k) % 2 === 0 || a.pulso > 0.2 || a.trabajo > 0.2;
            g.fillStyle(parp ? 0xff6b6b : 0x868e96, 1);
            g.fillCircle(x, y - 74, 4);
            g.lineStyle(4, rb.color, 1);
            if (a.fiesta || a.robotSalto > 0.2) {
                g.lineBetween(x - 16, y - 28, x - 26, y - 46);
                g.lineBetween(x + 16, y - 28, x + 26, y - 46);
            } else if (a.trabajo > 0.1) {
                var vaiven = Math.sin(t / 80 + k) * 8;
                g.lineBetween(x - 16, y - 28, x - 24 + vaiven, y - 18);
                g.lineBetween(x + 16, y - 28, x + 24 + vaiven, y - 18);
                g.fillStyle(0xc08a4b, 1);
                g.fillRect(x - 30 + vaiven, y - 22, 14, 7);
            } else {
                g.lineBetween(x - 16, y - 28, x - 26, y - 14);
                g.lineBetween(x + 16, y - 28, x + 26, y - 14);
            }
        });

        // luces doradas alrededor del objeto al descubrir su grabado
        g = this.capas.efectos;
        g.clear();
        if (a.luces > 0.02) {
            var lx0 = Math.min(S.xf0, S.xb0) - 20, lx1 = Math.max(S.xf1, S.xb1) + 20, ly = S.y0 - 30;
            for (var lzz = 0; lzz < 14; lzz++) {
                var u = lzz / 13;
                var xx = lerp(lx0, lx1, u), yy = ly - Math.sin(u * Math.PI) * 24;
                var on2 = (Math.floor(t / 160) + lzz) % 3 !== 0;
                g.fillStyle(0xffd43b, (on2 ? 0.9 : 0.35) * a.luces);
                g.fillCircle(xx, yy, 5);
                g.fillStyle(0xfff3bf, (on2 ? 0.4 : 0.1) * a.luces);
                g.fillCircle(xx, yy, 11);
            }
        }
        if (a.fiesta && Math.random() < dt * 12) {
            this.particula("viruta", Math.random() * L.W, -10, { vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 50, vida: 5000, s0: 0.6 + Math.random() * 0.4, s1: 0.4, flotar: 30, alfa: 0.95, giro: 2, tint: [0xffd43b, 0xffa94d, 0xe8b77a][Math.floor(Math.random() * 3)] });
            if (Math.random() < 0.4) this.particula("chispa", Math.random() * L.W, Math.random() * 400, { vida: 900, s0: 0.1, s1: 0.6, tint: [0xffd43b, 0xf783ac, 0x3bc9db][Math.floor(Math.random() * 3)], giro: 3 });
        }
    };

    /** Reacción del taller a un evento del juego. */
    P.ambiente = function (evento, id) {
        var a = this.amb, L = this.L;
        if (evento === "explora") {
            var b = this.bandeja(id);
            a.robotMira = b ? b.x : null;
            var cerca = b && b.x > L.W / 2 ? 1 : 0;
            a.lampara[cerca] = Math.max(a.lampara[cerca], 0.8);
            a.banderinObj = 0.5;
            var m = materiales[id] || {};
            a.agujaObj = m.reaccion === "rugoso" ? (m.dibujo === "lijaFina" ? 0.8 : 1) : (m.reaccion === "astillas" ? 0.7 : (m.reaccion === "ondas" ? 0.5 : (m.reaccion === "esponjoso" ? 0.2 : 0.06)));
            a.pulso = Math.max(a.pulso, 0.3);
        } else if (evento === "arrastre") {
            a.pulso = Math.max(a.pulso, 0.4);
            a.engranajeObj = 0.8;
        } else if (evento === "elegida") {
            a.apuntaObj = 1;
            a.robotCercaObj = 1;
            a.robotSalto = 0.5;
            a.lampara[0] = a.lampara[1] = 1.2;
            this.mesaFx.brilloObj = Math.max(this.mesaFx.brilloObj, 0.35);
            sonar("robot");
        } else if (evento === "lijar") {
            a.trabajo = Math.min(1, a.trabajo + 0.25);
            a.agujaObj = Math.max(a.agujaObj, 0.3);
        } else if (evento === "rechazo") {
            a.robotMira = L.sup.cx;
            a.pulso = Math.max(a.pulso, 0.5);
        } else if (evento === "calma") {
            a.engranajeObj = 0.2;
            a.banderinObj = 0.3;
            a.apuntaObj = 0;
            a.robotCercaObj = 0;
            a.agujaObj = 0;
            a.robotMira = null;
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
            var sel = self.seleccion === b.id && !b.vacia;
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
            p.ondear = Math.max(0, p.ondear - dt * 0.7);
            p.astillas = Math.max(0, p.astillas - dt * 1.5);
            if (p.reflejo > -1.6) p.reflejo += dt * 2.4;
            if (p.reflejo > 1.6) p.reflejo = -2;
            if ((mat.reaccion === "cristal" || mat.reaccion === "tela") && p.reflejo <= -1.6 && Math.random() < dt * 0.25) p.reflejo = -1.5;
            if (mat.reaccion === "astillas" && Math.random() < dt * 0.12) p.veta = Math.max(p.veta, 0.4);
            b.crecer += (1 - b.crecer) * Math.min(1, dt * 5);
            var x = b.x, y = b.y - b.alza * 10;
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
            g.lineStyle(1, 0xe3fafc, 1);
            for (var tx = x - b.w / 2 + 16; tx < x + b.w / 2 - 12; tx += 10) g.lineBetween(tx, y - b.h / 2 + 10, tx, y + b.h / 2 - 38);
            g.fillStyle(0xffd43b, 1);
            g.fillRoundedRect(x - b.w / 2 + 12, y + b.h / 2 - 32, b.w - 24, 26, 13);
            if (b.vacia) {
                g.lineStyle(2, 0xc08a4b, 0.6);
                g.strokeRoundedRect(x - (b.w - 30) * 0.42, y - 16 - (b.h - 46) * 0.33, (b.w - 30) * 0.84, (b.h - 46) * 0.66, 6);
            } else {
                g.save();
                g.translateCanvas(x, y - 16);
                g.scaleCanvas(b.crecer, b.crecer);
                var dib = DIBUJO[mat.dibujo || b.id];
                if (dib) dib(g, b.w - 30, b.h - 46, t, p);
                g.restore();
            }
            if (sel && !b.vacia) {
                g.lineStyle(3, 0xffffff, 0.6 + 0.4 * Math.sin(t / 150));
                g.strokeRoundedRect(x - b.w / 2 + 6, y - b.h / 2 + 6, b.w - 12, b.h - 40, 14);
            }
            b.nombre.setPosition(x, y + b.h / 2 - 19);
            // etiqueta de la propiedad (también se apaga en una bandeja vacía)
            if (b.chipT > 0) {
                b.chipT -= self.dtReal || dt * 1000;
                var mitadChip = b.chip.width / 2 + 8;
                b.chip.setPosition(clamp(x, mitadChip, self.L.W - mitadChip), y - b.h / 2 - 24 - (b.chipT > 1900 ? (b.chipT - 1900) / 10 : 0));
                b.chip.setAlpha(b.chipT > 300 ? 1 : Math.max(0, b.chipT / 300));
            } else if (b.chip.alpha) b.chip.setAlpha(0);
            if (b.vacia) return;
            if (mat.reaccion === "esponjoso" && Math.random() < dt * 1.4) {
                self.particula("mota", x + (Math.random() - 0.5) * b.w * 0.6, y - 30, { vy: -18, vx: (Math.random() - 0.5) * 10, vida: 1800, s0: 0.22, s1: 0.05, flotar: 12, alfa: 0.8, depth: 24, tint: b.id === "algodon" ? undefined : hex(mat.color) });
            }
            if (mat.reaccion === "rugoso" && Math.random() < dt * 0.5) {
                self.particula("punto", x + (Math.random() - 0.5) * b.w * 0.5, y - 12 + (Math.random() - 0.5) * 20, { vida: 500, vy: 20, s0: 0.25, s1: 0.1, tint: 0x8a5a2b, depth: 24 });
            }
            if (mat.reaccion === "cristal" && Math.random() < dt * 0.4) {
                self.particula("chispa", x + (Math.random() - 0.5) * b.w * 0.5, y - 26 + (Math.random() - 0.5) * 20, { vida: 600, s0: 0.05, s1: 0.4, tint: 0xd0ebff, giro: 2, depth: 24 });
            }
        });
    };

    /**
     * Explorar una muestra: la bandeja se ilumina, la muestra reacciona, suena, vibra (si se puede), aparece la
     * etiqueta y la lupa de restauración vuela a verla de cerca. fuerte = toque; si no, el paso del cursor.
     */
    P.reaccionMuestra = function (b, fuerte, silencioso) {
        var p = b.p, mat = b.mat, x = b.x, y = b.y - 16;
        var k = fuerte ? 1 : 0.55;
        var tinte = hex(mat.color);
        switch (mat.reaccion) {
            case "esponjoso":
                if (fuerte) b.apretarObj = 0;
                p.apretar = Math.max(p.apretar, 0.7 * k);
                p.separar = Math.max(p.separar, 0.6 * k);
                this.motas(x, y - 10, fuerte ? 10 : 4, { v: 50, sube: 40, s0: 0.4, vida: 1300, flotar: 14, depth: 26, tint: b.id === "algodon" ? undefined : tinte });
                if (fuerte && b.id === "algodon") this.nubecitaPuff(x, y - 26);
                break;
            case "rugoso":
                p.temblor = 3 * k;
                p.friccion = 1 * k;
                this.motas(x, y + 6, fuerte ? 14 : 5, { tex: "punto", v: 70, sube: 10, g: 220, s0: mat.dibujo === "lijaFina" ? 0.2 : (mat.dibujo === "lijaGruesa" ? 0.5 : 0.35), s1: 0.15, tint: 0x8a5a2b, vida: 700, depth: 26 });
                this.motas(x, y, fuerte ? 6 : 2, { v: 40, sube: 30, s0: 0.25, tint: 0xe8c99a, vida: 900, depth: 26 });
                break;
            case "astillas":
                p.astillas = 1;
                p.veta = 1;
                p.temblor = 1.5 * k;
                this.motas(x, y - 6, fuerte ? 6 : 2, { tex: b.id === "maderaRugosa" ? "astilla" : "escama", v: 90, sube: 60, g: 260, s0: 0.6, s1: 0.4, tint: b.id === "maderaRugosa" ? 0xe8c08a : tinte, vida: 800, giro: 6, depth: 26 });
                break;
            case "ondas":
                p.ondear = 1;
                p.temblor = 2 * k;
                break;
            case "tela":
                p.ondear = 1;
                p.reflejo = -1.5;
                this.particula("chispa", x - 10, y - 10, { vida: 700, s0: 0.1, s1: 0.7, tint: 0xffffff, giro: 2, depth: 26 });
                break;
            case "cristal":
                p.reflejo = -1.5;
                this.particula("chispa", x + 18, y - 16, { vida: 800, s0: 0.1, s1: 1.1, tint: 0xffffff, giro: 3, depth: 26 });
                this.particula("chispa", x - 22, y + 4, { vida: 600, s0: 0.1, s1: 0.6, tint: 0xa5d8ff, giro: -3, depth: 26 });
                break;
        }
        if (!silencioso) sonar("material:" + (mat.sonido || ""));
        b.chip.setText(mat.etiqueta || "");
        b.chipT = 2200;
        if (fuerte) this.mirarConLupa(b.id);
    };

    P.nubecitaPuff = function (x, y) {
        for (var i = 0; i < 6; i++) {
            var a = i / 6 * Math.PI * 2;
            this.particula("mota", x + Math.cos(a) * 10, y + Math.sin(a) * 6, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 26 - 20, vida: 900, s0: 0.9, s1: 0.3, alfa: 0.85, depth: 26 });
        }
    };

    // ------------------------------------------------------------------ lupa de restauración

    P.mirarConLupa = function (id) {
        var lo = this.lupaObj;
        lo.id = id;
        lo.hasta = this.t + (materiales[id] && materiales[id].reaccion === "rugoso" ? 3000 : 2000);
        sonar("lupa");
    };

    P.actualizarLupa = function (dt, t) {
        var lo = this.lupaObj, g = this.capas.lupa;
        var b = lo.id ? this.bandeja(lo.id) : null;
        var activa = b && !b.vacia && t < lo.hasta;
        if (!activa && lo.id && t >= lo.hasta) lo.id = null;
        var casa = this.casaLupa();
        var tx = activa ? b.x : casa.x, ty = activa ? b.y - 18 : casa.y;
        var k = Math.min(1, (this.dtReal || 16) / 1000 * 7);
        lo.x += (tx - lo.x) * k;
        lo.y += (ty - lo.y) * k;
        var grande = activa && materiales[lo.id].reaccion === "rugoso";
        lo.zoom += ((activa ? (grande ? 1.25 : 1) : 0) - lo.zoom) * Math.min(1, dt * 6);
        g.clear();
        var r = 22 + 30 * lo.zoom;
        g.lineStyle(9, 0x8d5a2b, 1);
        g.lineBetween(lo.x + r * 0.7, lo.y + r * 0.7, lo.x + r * 0.7 + 26, lo.y + r * 0.7 + 22);
        g.lineStyle(4, 0xc98b4f, 1);
        g.lineBetween(lo.x + r * 0.7 + 2, lo.y + r * 0.7, lo.x + r * 0.7 + 24, lo.y + r * 0.7 + 19);
        g.save();
        g.translateCanvas(lo.x, lo.y);
        if (lo.zoom > 0.15 && lo.id && LUPA[(materiales[lo.id] || {}).dibujo || lo.id]) {
            LUPA[(materiales[lo.id] || {}).dibujo || lo.id](g, r, t);
        } else {
            g.fillStyle(0xe7f5ff, 0.7);
            g.fillCircle(0, 0, r);
        }
        g.restore();
        g.lineStyle(7, 0xfab005, 1);
        g.strokeCircle(lo.x, lo.y, r + 2);
        g.fillStyle(0xffffff, 0.4);
        g.fillEllipse(lo.x - r * 0.4, lo.y - r * 0.45, r * 0.5, r * 0.28);
    };

    // ------------------------------------------------------------------ entrada: tocar, arrastrar, lijar

    var RESERVADAS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, hold: 1, repeatDelay: 1, onUpdate: 1, onComplete: 1, onStart: 1 };

    /**
     * Tween con respaldo por tiempo: si el navegador casi no da cuadros (pestaña o panel en segundo plano), al
     * vencer el plazo deja los valores finales (o los iniciales si es yoyo) y llama onComplete una sola vez.
     */
    P.animar = function (cfgT) {
        var self = this;
        var objetivos = Array.isArray(cfgT.targets) ? cfgT.targets : [cfgT.targets];
        var inicio = objetivos.map(function (o) {
            var copia = {};
            Object.keys(cfgT).forEach(function (k) { if (!RESERVADAS[k] && o) copia[k] = o[k]; });
            return copia;
        });
        var alTerminar = cfgT.onComplete, alActualizar = cfgT.onUpdate;
        var hecho = false;
        return new Promise(function (resolve) {
            var terminar = function () {
                if (hecho) return;
                hecho = true;
                if (alTerminar) { try { alTerminar(); } catch (e) { console.error("[Taller] tween", e); } }
                resolve();
            };
            cfgT.onComplete = terminar;
            var tw = self.tweens.add(cfgT);
            var plazo = (Number(cfgT.duration) || 0) * (cfgT.yoyo ? 2 : 1) + (Number(cfgT.delay) || 0) + 450;
            setTimeout(function () {
                if (hecho) return;
                try { if (tw && tw.remove) tw.remove(); else if (tw && tw.stop) tw.stop(); } catch (e) { /* ya terminó */ }
                objetivos.forEach(function (o, i) {
                    if (!o) return;
                    Object.keys(cfgT).forEach(function (k) {
                        if (RESERVADAS[k]) return;
                        if (cfgT.yoyo) o[k] = inicio[i][k];
                        else if (typeof cfgT[k] === "number") o[k] = cfgT[k];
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

    P.estadoLibre = function () {
        if (this.prog >= this.umbral) return;
        if (this.descubierto) this.cambiarEstado(this.prog > 0.001 || this.lijado.frotes > 0 ? R.estadoLijado(this.prog, this.umbral) : "herramienta-preparada");
        else this.cambiarEstado(this.seleccion ? "seleccion-muestra" : "exploracion");
    };

    /** ¿(x, y) está sobre la superficie del nivel? margen = tolerancia en píxeles del mundo. */
    P.enMesa = function (x, y, margen) {
        var S = this.L.sup, m = margen || 0;
        if (y < S.y0 - m || y > S.y1 + m) return false;
        var uv = aUV(S, x, clamp(y, S.y0, S.y1));
        var ancho = anchoEn(S, uv.v);
        return uv.u >= -m / ancho && uv.u <= 1 + m / ancho;
    };

    P.alBajar = function (pointer) {
        this.tQuieto = 0;
        if (this.demoActiva || !this.entradaOn || this.puntero) return;
        this.scale.updateBounds();
        this.hover = null;
        var x = pointer.worldX, y = pointer.worldY;
        var b = this.bandejaEn(x, y);
        if (b) {
            if (!this.puede("explorar")) return;
            if (b.vacia) { this.pista(null); if (this.herr) this.herr.salto = 1; sonar("boton"); return; }
            this.puntero = { id: pointer.id, b: b, x0: x, y0: y, x: x, y: y, arrastra: false, t0: this.t, modo: "bandeja" };
            this.explorar(b, true);
            if (b.mat.reaccion === "esponjoso") b.apretarObj = 1;
            if (b.mat.reaccion === "rugoso") b.p.friccion = 1;
            return;
        }
        if (this.herr && this.puede("lijar") && this.enMesa(x, y, 70)) {
            this.puntero = { id: pointer.id, x0: x, y0: y, x: x, y: y, t0: this.t, modo: "lijar" };
            this.empezarLijado(x, y);
            return;
        }
        if (this.enMesa(x, y, 20)) { this.tocarMesa(x, y); return; }
    };

    P.alMover = function (pointer) {
        var x = pointer.worldX, y = pointer.worldY;
        var pt = this.puntero;
        if (!pt) {
            if (pointer.wasTouch || this.demoActiva || !this.entradaOn) { this.hover = null; return; }
            var b = this.bandejaEn(x, y);
            if (b && b.vacia) b = null;
            if (b !== this.hover) {
                this.hover = b;
                if (b && this.puede("explorar")) { this.reaccionMuestra(b, false); this.ambiente("explora", b.id); }
            }
            var sobreMesa = this.herr && this.puede("lijar") && this.enMesa(x, y, 70);
            if (this.game.canvas) this.game.canvas.style.cursor = b || sobreMesa ? "grab" : "default";
            return;
        }
        if (pointer.id !== pt.id) return;
        pt.x = x; pt.y = y;
        this.tQuieto = 0;
        if (pt.modo === "lijar" || pt.modo === "muerto") return;
        if (!pt.arrastra && Math.hypot(x - pt.x0, y - pt.y0) > 14 && this.puede("arrastrar")) {
            pt.arrastra = true;
            pt.b.apretarObj = 0;
            this.empezarArrastre(pt.b, x, y);
        }
        if (pt.b && pt.b.mat.reaccion === "rugoso" && !pt.arrastra && Math.random() < 0.3) {
            pt.b.p.temblor = 2;
            this.motas(x, y, 1, { tex: "punto", v: 50, g: 200, tint: 0x8a5a2b, s0: 0.3, vida: 500 });
            sonar("material:" + (pt.b.mat.sonido || "rasp"));
        }
    };

    P.alSubir = function (pointer) {
        var pt = this.puntero;
        if (!pt || pointer.id !== pt.id) return;
        this.puntero = null;
        if (pt.modo === "lijar") { this.soltarLija(); return; }
        if (pt.modo === "muerto") return;
        pt.b.apretarObj = 0;
        if (pt.arrastra) this.soltarArrastre(pointer.worldX, pointer.worldY);
        else if (pt.b.mat.reaccion === "esponjoso" && this.t - pt.t0 > 350) {
            this.motas(pt.b.x, pt.b.y - 30, 5, { v: 40, sube: 30, s0: 0.35, vida: 1000 });
            sonar("material:" + (pt.b.mat.sonido || "puff"));
        }
    };

    /** Tocar una muestra: explorarla y seleccionarla (la elegida se levanta con un contorno luminoso). */
    P.explorar = function (b, fuerte) {
        var primera = !this.vistos[b.id];
        this.vistos[b.id] = true;
        this.seleccion = b.id;
        this.pistaId = this.pistaId === b.id ? null : this.pistaId;
        this.reaccionMuestra(b, fuerte);
        if (fuerte) vibrar(b.mat.vibracion);
        this.ambiente("explora", b.id);
        var ok = R.validar(req, b.id, materiales).ok;
        if (!this.descubierto) {
            this.cambiarEstado("seleccion-muestra");
            if (ok) {
                this.ambiente("elegida", b.id);
                this.destacarUnRato(1600);
            }
        }
        emitir("explora", { id: b.id, primera: primera, material: b.mat, correcta: ok });
    };

    // ------------------------------------------------------------------ piezas que viajan

    P.crearPieza = function (id, x, y) {
        var mat = materiales[id] || {};
        var g = this.add.graphics().setDepth(48);
        var pieza = { id: id, mat: mat, g: g, x: x, y: y, s: 1, p: { apretar: 0, separar: 0.3, temblor: 0, veta: 0, reflejo: -2, friccion: 0, ondear: 0.5, astillas: 0 }, rot: 0 };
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
        if (dib) dib(g, 120, 78, this.t, pz.p);
        g.restore();
    };

    P.empezarArrastre = function (b) {
        this.arrastre = this.crearPieza(b.id, b.x, b.y - 16);
        this.arrastre.desde = b;
        sonar("agarrar");
        b.crecer = 0.75;
        this.ambiente("arrastre", b.id);
        emitir("arrastre", { id: b.id });
    };

    P.actualizarArrastre = function (dt) {
        var pz = this.arrastre;
        var cerca = 0;
        var S = this.L.sup;
        if (pz && this.puntero && this.puntero.modo === "bandeja") {
            var tx = this.puntero.x, ty = this.puntero.y - 24;
            pz.x += (tx - pz.x) * Math.min(1, dt * 18);
            pz.y += (ty - pz.y) * Math.min(1, dt * 18);
            pz.rot = clamp((tx - pz.x) / 400, -0.3, 0.3);
            var dist = Math.max(0, pz.y - S.y1) + (this.enMesa(pz.x, S.y1, 0) ? 0 : 120);
            cerca = clamp(1 - (dist - 20) / 200, 0, 1);
            if (pz.mat.reaccion === "rugoso" && Math.random() < dt * 8) this.particula("punto", pz.x + (Math.random() - 0.5) * 50, pz.y + 20, { vy: 40, g: 200, vida: 500, s0: 0.25, s1: 0.1, tint: 0x8a5a2b, depth: 47 });
            if (pz.mat.reaccion === "tela") pz.p.ondear = 0.8;
            this.dibujarPieza(pz);
            // al entrar en la superficie se valida sin soltar: la lija se queda y sigue lijando; las otras rebotan
            if (this.enMesa(this.puntero.x, this.puntero.y, 10)) {
                this.arrastre = null;
                this.mesaFx.cerca = 0;
                var pt = this.puntero;
                pt.modo = "muerto";
                this.aplicar(pz, pt);
                return;
            }
        }
        this.mesaFx.cerca += (cerca - this.mesaFx.cerca) * Math.min(1, dt * 8);
    };

    P.soltarArrastre = function (x, y) {
        var pz = this.arrastre;
        this.arrastre = null;
        this.mesaFx.cerca = 0;
        if (!pz) return;
        if (this.enMesa(x, y, 50) || this.enMesa(pz.x, pz.y + 20, 50)) {
            this.aplicar(pz, null);
        } else {
            this.devolver(pz);
            this.estadoLibre();
        }
    };

    P.devolver = function (pz, ms) {
        var self = this;
        var b = this.bandeja(pz.id);
        sonar("soltar");
        return new Promise(function (resolve) {
            self.animar({
                targets: pz, x: b ? b.x : pz.x, y: b ? b.y - 16 : pz.y, s: 0.7, rot: 0, duration: ms || 420, ease: "Cubic.easeInOut",
                onUpdate: function () { self.dibujarPieza(pz); },
                onComplete: function () { pz.g.destroy(); if (b) b.crecer = 1.12; resolve(); }
            });
        });
    };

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
                    pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 80;
                    self.dibujarPieza(pz);
                },
                onComplete: function () { resolve(pz); }
            });
        });
    };

    // ------------------------------------------------------------------ aplicar a la superficie

    /** Llevar una muestra: la que sirve se queda (descubierta); las demás se detienen y rebotan. */
    P.aplicar = function (pz, puntero) {
        if (!this.puede("aplicar")) { this.devolver(pz); return; }
        var v = R.validar(req, pz.id, materiales);
        var antes = this.estado;
        this.cambiarEstado("validacion");
        if (!v.ok) { this.rechazar(pz); return; }
        if (this.descubierto) { this.devolver(pz); this.cambiarEstado(antes); return; }
        this.descubierto = true;
        this.pistaId = null;
        this.seleccion = pz.id;
        var b = this.bandeja(pz.id);
        if (b) b.vacia = true;
        var S = this.L.sup;
        var sigue = puntero && this.puntero === puntero;
        var hx = sigue ? puntero.x : mx(S, 0.22, 0.55), hy = sigue ? puntero.y : my(S, 0.55);
        this.herr = { id: pz.id, x: pz.x, y: pz.y, rot: pz.rot, s: 1, salto: 0, quieto: true, p: { temblor: 0, friccion: 0 } };
        pz.g.destroy();
        this.limitarHerr(this.herr, hx, hy);
        this.herr.destX = this.herr.x; this.herr.destY = this.herr.y;
        this.herr.x = pz.x; this.herr.y = pz.y;
        this.mesaFx.brilloObj = 0.5;
        this.mesaFx.zonaInicio = 1;
        this.ambiente("elegida", pz.id);
        sonar("acierto");
        this.motas(this.herr.destX, this.herr.destY, 10, { tex: "chispa", v: 70, sube: 20, tint: 0xffd43b, s0: 0.35, vida: 800, giro: 3 });
        this.cambiarEstado("herramienta-preparada");
        emitir("descubierto", { id: pz.id });
        if (sigue) {
            puntero.modo = "lijar";
            this.empezarLijado(puntero.x, puntero.y);
        }
    };

    P.rechazar = function (pz) {
        var self = this, S = this.L.sup;
        var px = clamp(pz.x, Math.min(S.xf0, S.xb0) + 40, Math.max(S.xf1, S.xb1) - 40), py = S.y1 + 40;
        this.ambiente("rechazo", pz.id);
        this.animar({
            targets: pz, x: px, y: py, s: 0.9, duration: 220, ease: "Cubic.easeOut",
            onUpdate: function () { self.dibujarPieza(pz); },
            onComplete: function () {
                sonar("rebote");
                self.mesaFx.temblor = 1;
                self.motas(px, py - 40, 4, { tex: "chispa", v: 60, sube: 30, tint: 0xffd43b, s0: 0.35, vida: 700, giro: 3 });
                self.animar({
                    targets: pz, y: py + 70, rot: 0.25, duration: 260, ease: "Quad.easeOut",
                    onUpdate: function () { self.dibujarPieza(pz); },
                    onComplete: function () { self.devolver(pz, 520).then(function () { self.estadoLibre(); }); }
                });
            }
        });
        emitir("rechazo", { id: pz.id, material: pz.mat });
    };

    /** Toque sobre la superficie sin lija: aplica lo seleccionado o muestra lo áspera que está. */
    P.tocarMesa = function (x, y) {
        var self = this, S = this.L.sup;
        if (this.seleccion && !this.descubierto && this.puede("aplicar")) {
            var sel = this.seleccion;
            this.cambiarEstado("validacion");
            this.volarPieza(sel, clamp(x, Math.min(S.xf0, S.xb0) + 60, Math.max(S.xf1, S.xb1) - 60), S.y1 + 30, 480).then(function (pz) {
                self.cambiarEstado("seleccion-muestra");
                self.aplicar(pz, null);
            });
            return;
        }
        sonar("astilla");
        this.motas(x, y, 4, { tex: "astilla", v: 80, sube: 50, g: 260, s0: 0.55, s1: 0.35, tint: 0xe8c08a, vida: 700, giro: 6 });
        emitir("toqueVacio", {});
    };

    // ------------------------------------------------------------------ la lija sobre la superficie

    /** Mantiene la lija encima de la superficie (nunca sale de ella). */
    P.limitarHerr = function (h, x, y) {
        var S = this.L.sup, k = this.tam;
        var yy = clamp(y == null ? h.y : y, S.y0 + 34 * k, S.y1 - 30 * k);
        var uv = aUV(S, x == null ? h.x : x, yy);
        var mu = 62 * k / anchoEn(S, uv.v);
        var u = clamp(uv.u, mu, 1 - mu);
        h.x = mx(S, u, uv.v);
        h.y = yy;
    };

    P.empezarLijado = function (x, y) {
        var h = this.herr;
        if (!h) return;
        h.quieto = false;
        h.ultX = h.x; h.ultY = h.y;
        this.mesaFx.zonaInicio = 0;
        this.acumSonido = 0;
        if (this.estado === "herramienta-preparada") this.cambiarEstado("inicio-lijado");
        sonar("agarrar");
    };

    P.soltarLija = function () {
        var h = this.herr;
        if (h) { h.quieto = true; h.p.friccion = 0; }
        if (this.game.canvas) this.game.canvas.style.cursor = "default";
    };

    /** Cada cuadro: la lija sigue al dedo (dentro de la superficie) y limpia según el recorrido. */
    P.actualizarLijado = function (dt) {
        var h = this.herr;
        if (!h) return;
        var S = this.L.sup;
        if (h.destX != null) {
            h.x += (h.destX - h.x) * Math.min(1, dt * 9);
            h.y += (h.destY - h.y) * Math.min(1, dt * 9);
            if (Math.hypot(h.destX - h.x, h.destY - h.y) < 1) { h.x = h.destX; h.y = h.destY; h.destX = null; }
            if (!this.puntero || this.puntero.modo !== "lijar") return;
            h.destX = null;
        }
        var pt = this.puntero;
        var automatica = h.auto;
        if (!automatica && (!pt || pt.modo !== "lijar")) return;
        if (!automatica) {
            if (!this.enMesa(pt.x, pt.y, 70)) {
                if (!this.avisoFuera) { this.avisoFuera = true; emitir("fuera", {}); }
                return;
            }
            this.avisoFuera = false;
            var objetivo = { x: h.x, y: h.y };
            this.limitarHerr(objetivo, pt.x, pt.y + 10);
            h.x += (objetivo.x - h.x) * Math.min(1, dt * 22);
            h.y += (objetivo.y - h.y) * Math.min(1, dt * 22);
        }
        var dx = h.x - (h.ultX == null ? h.x : h.ultX), dy = h.y - (h.ultY == null ? h.y : h.ultY);
        h.ultX = h.x; h.ultY = h.y;
        h.rot += (clamp((dx + dy * 0.4) / 30, -0.18, 0.18) - h.rot) * Math.min(1, dt * 10);
        if (Math.abs(dx) + Math.abs(dy) < 0.15) return;
        if (!this.puede("lijar") && !automatica) return;
        var r = { quitado: 0.02 };
        if (!automatica) {
            var l = this.lijado;
            var uv = aUV(S, h.x, h.y);
            var celW = anchoEn(S, uv.v) / l.cols, celH = (S.y1 - S.y0) / l.filas;
            r = R.frotar(l, uv.u * l.cols, uv.v * l.filas, 70 * this.tam / celW, 48 * this.tam / celH, dx / celW, dy / celH);
            this.vigilarDireccion(dx, dy);
        }
        h.p.friccion = 1;
        h.p.temblor = 1.2;
        var rapidez = clamp((Math.abs(dx) + Math.abs(dy)) / (dt * 600), 0, 1);
        if (r.quitado > 0.0005) {
            this.pinturaSucia = true;
            this.ambiente("lijar");
            this.mesaFx.brilloObj = Math.max(this.mesaFx.brilloObj, 0.25 + this.prog * 0.4);
            var k = clamp(r.quitado * 4, 0, 1);
            var lado = (req.direccion === "v" ? dy : dx) > 0 ? -1 : 1;
            var pintura = this.capa === "pintura";
            if (Math.random() < 0.35 + k) this.particula("mota", h.x + lado * 60 * this.tam + (Math.random() - 0.5) * 20, h.y + 10, { vx: lado * 40 * Math.random(), vy: -30 - Math.random() * 30, g: -8, vida: 1000, s0: 0.25, s1: 0.5, tint: 0xf3dcae, alfa: 0.7, flotar: 10 });
            if (Math.random() < 0.18 + k * 0.5) this.particula("viruta", h.x + lado * 58 * this.tam, h.y + (Math.random() - 0.5) * 30, { vx: lado * (60 + Math.random() * 80), vy: -80 - Math.random() * 60, g: 420, vida: 1500, s0: 0.45, s1: 0.4, tint: [0xe8b77a, 0xffd8a8, 0xd9a066][Math.floor(Math.random() * 3)], giro: 5 * lado, suelo: this.L.piso - 2 });
            if (pintura && Math.random() < 0.25 + k) this.particula("escama", h.x + lado * 50 * this.tam, h.y + (Math.random() - 0.5) * 24, { vx: lado * (30 + Math.random() * 50), vy: -50 - Math.random() * 40, g: 360, vida: 900, s0: 0.6, s1: 0.4, tint: this.colores[0], giro: 4, suelo: S.y1 + 30 });
        } else if (Math.random() < 0.15) {
            this.particula("mota", h.x + (Math.random() - 0.5) * 80, h.y + 8, { vy: -20, vida: 700, s0: 0.2, s1: 0.35, tint: 0xf3dcae, alfa: 0.5 });
        }
        this.acumSonido = (this.acumSonido || 0) + Math.abs(dx) + Math.abs(dy);
        if (this.acumSonido > 38) {
            this.acumSonido = 0;
            sonar((materiales[h.id] || {}).dibujo === "lijaFina" ? "material:roce" : "rasc:" + rapidez.toFixed(2));
            if (!automatica) vibrar([6]);
        }
        if (automatica) return;
        this.actualizarProgreso();
    };

    /** Si el niño frota sobre todo en el eje que no es, avisa (cada pocos segundos). */
    P.vigilarDireccion = function (dx, dy) {
        var dir = req.direccion || "h";
        if (dir === "libre") return;
        var v = this.avisoDir;
        v.p += Math.abs(dir === "v" ? dy : dx);
        v.o += Math.abs(dir === "v" ? dx : dy);
        if (v.p + v.o < 260) return;
        if (v.o > v.p * 1.8 && this.t - v.t > 6000) { v.t = this.t; emitir("direccion", { direccion: dir }); }
        v.p = 0; v.o = 0;
    };

    /** Progreso real (de las celdas): estado del lijado, grabado, pulido y avisos al flujo. */
    P.actualizarProgreso = function () {
        var p = R.progreso(this.lijado);
        this.prog = p;
        var total = this.progTotal();
        this.mapaP = Math.min(total, 0.999) * 0.97;
        this.mesaFx.pulido = Math.max(this.mesaFx.pulido, this.capa === "aspereza" ? p : p * 0.5);
        var frag = Math.floor(total * 6 + 0.0001);
        for (var q = 0; q < frag; q++) if (!this.tFrag[q]) { this.tFrag[q] = this.t; sonar("brillo"); }
        if (p >= this.umbral) {
            if (this.estado !== "lijado-completo") {
                this.entradaOn = false;
                this.puntero = null;
                this.soltarLija();
                this.seleccion = null;
                this.hover = null;
                this.pistaId = null;
                this.marcaMancha = null;
                this.lupaObj.id = null;
                this.bandejas.forEach(function (b) { b.chipT = 0; });
                this.cambiarEstado("lijado-completo");
                emitir("lijado", { p: p, total: total, estado: this.estado });
                emitir("completo", { p: p, nivel: nivel, fase: fase, ultima: fase >= (req.totalFases || 1) - 1 });
            }
            return;
        }
        this.cambiarEstado(R.estadoLijado(p, this.umbral));
        if (Math.abs(p - this.progVisto) >= 0.01) {
            this.progVisto = p;
            emitir("lijado", { p: p, total: total, estado: this.estado });
        }
    };

    /** Dibuja la herramienta en la superficie (la lija elegida, con su tamaño del nivel). */
    P.actualizarHerramienta = function (dt, t) {
        var g = this.capas.herramienta;
        g.clear();
        var h = this.herr;
        if (!h) return;
        var k = this.tam;
        h.salto = Math.max(0, h.salto - dt * 2);
        h.p.friccion = Math.max(0, h.p.friccion - dt * 3);
        h.p.temblor = Math.max(0, h.p.temblor - dt * 4);
        var lev = h.quieto ? 6 + Math.sin(t / 300) * 2 + h.salto * 14 * Math.abs(Math.sin(t / 80)) : 0;
        g.fillStyle(0x3d2512, 0.25);
        g.fillEllipse(h.x + 6, h.y + 18 * k, 128 * k, 30 * k);
        if (h.quieto) {
            g.lineStyle(6, 0xffd43b, 0.45 + 0.3 * Math.sin(t / 160));
            g.strokeRoundedRect(h.x - 66 * k, h.y - 36 * k - lev, 132 * k, 72 * k, 12);
        }
        g.save();
        g.translateCanvas(h.x, h.y - lev);
        g.rotateCanvas(h.rot || 0);
        var dib = DIBUJO[(materiales[h.id] || {}).dibujo || "lija"] || DIBUJO.lija;
        dib(g, 150 * k, 104 * k, t, h.p);
        g.restore();
    };

    // ------------------------------------------------------------------ foco y pistas

    P.dibujarFoco = function (dt) {
        var f = this.foco;
        f.on += (f.obj - f.on) * Math.min(1, dt * 5);
        var g = this.capas.foco;
        g.clear();
        if (f.on < 0.01) return;
        var L = this.L, S = L.sup;
        var cx, cy, rx, ry;
        if (f.tipo === "bandejas") {
            var b0 = L.bandejas[0], b4 = L.bandejas[4];
            cx = (b0.x + b4.x) / 2; cy = b0.y; rx = (b4.x - b0.x) / 2 + b0.w * 0.75; ry = 92;
        } else {
            var x0 = Math.min(S.xf0, S.xb0), x1 = Math.max(S.xf1, S.xb1);
            cx = (x0 + x1) / 2; cy = (S.y0 + S.y1) / 2 + 10; rx = (x1 - x0) / 2 + 60; ry = (S.y1 - S.y0) / 2 + 60;
        }
        for (var k = 0; k < 3; k++) {
            var e = k * 16;
            var pts = [{ x: -10, y: -10 }, { x: L.W + 10, y: -10 }, { x: L.W + 10, y: H + 10 }, { x: -10, y: H + 10 }, { x: -10, y: -10 }];
            for (var i = 0; i <= 56; i++) {
                var an = -Math.PI / 2 - i / 56 * Math.PI * 2;
                pts.push({ x: cx + Math.cos(an) * (rx + e), y: cy + Math.sin(an) * (ry + e) });
            }
            g.fillStyle(0x1c1440, 0.16 * f.on);
            g.fillPoints(pts, true);
        }
        g.lineStyle(5, 0xffd43b, 0.85 * f.on);
        g.strokeEllipse(cx, cy, (rx - 6) * 2, (ry - 6) * 2);
    };

    P.destacar = function (on, tipo) { this.foco.obj = on ? 1 : 0; if (tipo) this.foco.tipo = tipo; };

    P.destacarUnRato = function (ms) {
        var self = this;
        this.destacar(true, "mesa");
        clearTimeout(this.tFoco);
        this.tFoco = setTimeout(function () { self.destacar(false); }, ms || 1500);
    };

    P.pista = function (id) { this.pistaId = id || null; };

    // ------------------------------------------------------------------ secuencias que espera el flujo

    P.presentarTaller = function () {
        var self = this;
        var cam = this.cameras.main;
        cam.setAlpha(1);
        cam.fadeIn(500, 255, 255, 255);
        setTimeout(function () { try { cam.resetFX(); } catch (e) { /* noop */ } }, 900);
        this.animar({ targets: cam, zoom: 1, duration: 1800, ease: "Sine.easeInOut" });
        setTimeout(function () { self.amb.lampara[0] = 1.2; sonar("aparece"); }, 400);
        setTimeout(function () { self.amb.lampara[1] = 1.2; self.amb.lamparaBase = 0.3; }, 750);
        setTimeout(function () { sonar("neon"); self.animar({ targets: self.amb, cartel: 1, duration: 900, ease: "Linear" }); }, 1000);
        setTimeout(function () { self.amb.robotSalto = 0.6; self.amb.pulso = 0.6; sonar("robot"); }, 1500);
        return sleep(2100);
    };

    /** Zoe pasa la mano por la mesa: un rastro sobre la madera y saltan astillas (¡ay!). */
    P.manoEnMesa = function () {
        var self = this, S = this.L.sup;
        var o = { u: 0 };
        var g = this.add.graphics().setDepth(31);
        return new Promise(function (resolve) {
            self.animar({
                targets: o, u: 1, duration: 1300, ease: "Sine.easeInOut",
                onUpdate: function () {
                    var u = 0.05 + o.u * 0.4, v = 0.5 + Math.sin(o.u * Math.PI * 2) * 0.08;
                    var x = mx(S, u, v), y = my(S, v);
                    g.clear();
                    g.fillStyle(0xffffff, 0.35);
                    g.fillEllipse(x, y, 60, 26);
                    g.fillStyle(0xffd8a8, 0.9);
                    g.fillEllipse(x, y - 4, 40, 18);
                    for (var d = 0; d < 4; d++) g.fillEllipse(x + 14 + d * 2, y - 12 + d * 6, 16, 7);
                    if (Math.random() < 0.15) sonar("material:rasp");
                },
                onComplete: function () {
                    g.destroy();
                    var x = mx(S, 0.45, 0.5), y = my(S, 0.5);
                    sonar("astilla");
                    self.motas(x, y, 9, { tex: "astilla", v: 120, sube: 90, g: 300, s0: 0.7, s1: 0.4, tint: 0xe8c08a, vida: 900, giro: 7 });
                    self.textoAy.setText("¡AY!").setPosition(x + 40, y - 80).setAlpha(1).setScale(0.3).setAngle(-10);
                    self.tweens.add({ targets: self.textoAy, scale: 1, duration: 240, ease: "Back.easeOut" });
                    self.tweens.add({ targets: self.textoAy, alpha: 0, y: y - 120, delay: 800, duration: 400 });
                    self.cameras.main.shake(180, 0.004);
                    resolve();
                }
            });
        });
    };

    /** Zoe intenta limpiar con un paño: frota, pero la pintura vieja no se va. */
    P.pano = function () {
        var self = this, S = this.L.sup;
        var o = { u: 0 };
        var g = this.add.graphics().setDepth(31);
        return new Promise(function (resolve) {
            self.animar({
                targets: o, u: 1, duration: 1800, ease: "Linear",
                onUpdate: function () {
                    var u = 0.22 + Math.sin(o.u * Math.PI * 6) * 0.1, v = 0.45;
                    var x = mx(S, u, v), y = my(S, v);
                    var pts = [{ x: x - 34, y: y - 16 }, { x: x + 30, y: y - 20 }, { x: x + 36, y: y + 14 }, { x: x - 30, y: y + 18 }];
                    g.clear();
                    g.fillStyle(0x74c0fc, 1);
                    g.fillPoints(pts, true);
                    g.lineStyle(2, 0x1c7ed6, 1);
                    g.strokePoints(pts, true);
                    g.lineStyle(2, 0xd0ebff, 1);
                    for (var k = -2; k <= 2; k++) g.lineBetween(x + k * 12 - 3, y - 15, x + k * 12 + 3, y + 15);
                    if (Math.random() < 0.08) sonar("pano");
                },
                onComplete: function () {
                    g.destroy();
                    var x = mx(S, 0.22, 0.45), y = my(S, 0.45);
                    self.textoAy.setText("?").setPosition(x, y - 70).setAlpha(1).setScale(0.3).setAngle(0);
                    self.tweens.add({ targets: self.textoAy, scale: 1.3, duration: 260, ease: "Back.easeOut" });
                    self.tweens.add({ targets: self.textoAy, alpha: 0, delay: 900, duration: 400 });
                    resolve();
                }
            });
        });
    };

    /** Las astillas y la pintura vieja se marcan un momento (para que se entienda qué hay que restaurar). */
    P.senalarDeterioro = function () {
        var self = this, S = this.L.sup;
        this.astillasMesa.forEach(function (s, i) {
            setTimeout(function () {
                self.particula("chispa", mx(S, s.u, s.v), my(S, s.v) - 6, { vida: 700, s0: 0.1, s1: 0.7, tint: 0xffa94d, giro: 3, depth: 31 });
            }, i * 70);
        });
        this.mesaFx.brilloObj = 0.6;
        setTimeout(function () { self.mesaFx.brilloObj = 0; }, 1600);
        return sleep(1100);
    };

    /** La última pasada automática: la lija cruza la superficie y se lleva lo que quedaba. */
    P.lijadoFinal = function () {
        var self = this, S = this.L.sup, h = this.herr;
        if (!h) return Promise.resolve();
        h.quieto = false;
        h.auto = true;
        var o = { u: 0 };
        var l = this.lijado;
        var inicial = R.copiarPintura(l);
        var vertical = req.direccion === "v";
        return new Promise(function (resolve) {
            self.animar({
                targets: o, u: 1, duration: 1500, ease: "Sine.easeInOut",
                onUpdate: function () {
                    if (vertical) {
                        var uu = 0.15 + o.u * 0.7;
                        var vv = 0.5 + Math.sin(o.u * Math.PI * 6) * 0.3;
                        h.x = mx(S, uu, vv); h.y = my(S, vv);
                    } else {
                        var u = 0.08 + o.u * 0.84;
                        h.x = mx(S, u, 0.5);
                        h.y = my(S, 0.5) + Math.sin(o.u * Math.PI * 4) * 30;
                    }
                    self.limitarHerr(h);
                    for (var f = 0; f < l.filas; f++) for (var c = 0; c < l.cols; c++) {
                        var i = f * l.cols + c;
                        var k = clamp((o.u * 1.2 - c / l.cols), 0, 1);
                        l.pintura[i] = inicial[i] * (1 - k);
                    }
                    self.pinturaSucia = true;
                    self.mesaFx.pulido = Math.max(self.mesaFx.pulido, self.capa === "aspereza" || (req.totalFases || 1) === 1 ? 0.5 + 0.5 * o.u : 0.3);
                    self.amb.trabajo = 1;
                },
                onComplete: function () {
                    R.limpiarTodo(l);
                    self.pinturaSucia = true;
                    self.prog = 1;
                    self.mapaP = Math.max(self.mapaP, self.progTotal() * 0.97);
                    h.auto = false;
                    h.quieto = true;
                    sonar("ding");
                    resolve();
                }
            });
        }).then(function () { return sleep(700); });
    };

    /** El grabado termina de aparecer, se ilumina en dorado y el objeto da un brillo cálido. */
    P.revelarMapa = function () {
        var self = this, S = this.L.sup, fx = this.mesaFx;
        this.cambiarEstado("revelado-final");
        sonar("mapa");
        this.animar({ targets: this, mapaP: 1, duration: 900, ease: "Sine.easeOut" });
        fx.brilloObj = 1;
        this.amb.luces = 0;
        this.animar({ targets: this.amb, luces: 1, duration: 800 });
        if (this.herr) this.animar({ targets: this.herr, x: Math.max(S.xf1, S.xb1) - 40 * this.tam, y: S.y1 + 6, rot: 0.3, duration: 600, ease: "Sine.easeInOut" });
        var o = { v: 0 };
        this.animar({
            targets: o, v: 1, duration: 2200, ease: "Linear",
            onUpdate: function () { fx.oro = Math.sin(o.v * Math.PI); },
            onComplete: function () { fx.oro = 0.25; self.mapaDibujado = -1; }
        });
        for (var i = 0; i < 26; i++) {
            (function (k) {
                setTimeout(function () {
                    var u = Math.random(), v = Math.random();
                    self.particula("chispa", mx(S, u, v), my(S, v), { vida: 900, s0: 0.1, s1: 0.8, tint: [0xffd43b, 0xffffff, 0xffa94d][k % 3], giro: 3, depth: 31 });
                }, k * 60);
            })(i);
        }
        this.amb.lamparaBase = 0.8;
        return sleep(2300);
    };

    /** Fase siguiente (la puerta): la lija gruesa vuelve a su bandeja y aparece la aspereza para la lija fina. */
    P.siguienteFase = function () {
        var self = this;
        var h = this.herr;
        var b = h ? this.bandeja(h.id) : null;
        var vuelta = Promise.resolve();
        if (h && b) {
            vuelta = this.animar({ targets: h, x: b.x, y: b.y - 16, duration: 600, ease: "Cubic.easeInOut" }).then(function () { b.vacia = false; b.crecer = 1.15; });
        }
        return vuelta.then(function () {
            self.herr = null;
            ponerNivel(nivel, fase + 1);
            self.descubierto = false;
            self.seleccion = null;
            self.pistaId = null;
            self.ayudas = 0;
            self.tFrag = self.tFrag || [];
            self.prepararFase();
            self.mesaFx.brilloObj = 0;
            self.ambiente("calma");
            // la madera ya sin pintura se ve áspera: un temblor de polvillo sobre la superficie
            var S = self.L.sup;
            for (var i = 0; i < 14; i++) {
                var u = Math.random(), v = Math.random();
                self.particula("mota", mx(S, u, v), my(S, v), { vy: -20, vida: 900, s0: 0.2, s1: 0.5, tint: 0xb9a58c, alfa: 0.8 });
            }
            sonar("material:rasp");
            self.cambiarEstado("exploracion");
            return sleep(400);
        });
    };

    /** Cambia de nivel: fundido, objeto y bandejas nuevas, superficie con pintura. */
    P.cargarNivel = function (n) {
        var self = this;
        var cam = this.cameras.main;
        cam.fadeOut(350, 255, 248, 235);
        return sleep(420).then(function () {
            ponerNivel(n, 0);
            self.amb.fiesta = false;
            self.amb.luces = 0;
            self.amb.lamparaBase = 0.3;
            self.ambiente("calma");
            self.prepararNivel();
            self.acomodar(self.L.W);
            self.mapaP = 0;
            self.mapaDibujado = -1;
            self.cambiarEstado("presentacion-mesa");
            cam.fadeIn(500, 255, 248, 235);
            // respaldo: con pocos cuadros el fundido de la cámara no termina
            setTimeout(function () { try { cam.resetFX(); } catch (e) { /* noop */ } }, 900);
            sonar("aparece");
            return sleep(550);
        });
    };

    P.fiesta = function (on) {
        this.amb.fiesta = !!on;
        this.amb.banderinObj = on ? 1.4 : 0.3;
        this.amb.engranajeObj = on ? 1.2 : 0.2;
        this.amb.lamparaBase = on ? 0.9 : 0.6;
        if (on) { sonar("robot"); this.amb.robotSalto = 1; }
    };

    // ------------------------------------------------------------------ demostraciones (no cuentan)

    /**
     * Demo del nivel 1 (no cuenta y NO muestra cuál es la herramienta correcta): destaca la mesa y las cinco
     * muestras, toca dos que no sirven, lleva una de ellas a la mesa (se detiene, rebota y vuelve) y termina con el
     * gesto de frotar de lado a lado, con flechas y sin herramienta. El niño descubre la lija solo.
     */
    P.demo = function (mano) {
        var self = this;
        var S = this.L.sup;
        this.demoActiva = true;
        this.demoCancelada = false;
        this.copiaDemo = R.copiarPintura(this.lijado);
        var vivo = function () { return !self.demoCancelada; };
        var esperar = function (ms) { return vivo() ? sleep(ms) : Promise.resolve(); };
        var ir = function (x, y, ms) {
            if (!vivo()) return Promise.resolve();
            mano(x, y, "viaja");
            return esperar(ms || 600);
        };
        var buena = R.correcto(req, materiales);
        // solo muestras que no sirven, elegidas al azar
        var otras = R.barajar(this.bandejas.filter(function (b) { return b.id !== buena; }), Math.random);
        var tocar = function (b) {
            if (!vivo()) return Promise.resolve();
            mano(b.x, b.y - 10, "presiona");
            self.reaccionMuestra(b, true);
            self.ambiente("explora", b.id);
            return esperar(1000);
        };
        /** La muestra viaja a la mesa, se detiene antes de tocarla, rebota y vuelve a su bandeja. */
        var probarEnMesa = function (b) {
            if (!vivo()) return Promise.resolve();
            mano(b.x, b.y - 10, "presiona");
            var pz = self.crearPieza(b.id, b.x, b.y - 16);
            b.crecer = 0.75;
            var o = { u: 0 }, x0 = pz.x, y0 = pz.y, hx = S.cx, hy = S.y1 + 40;
            return self.animar({
                targets: o, u: 1, duration: 1000, ease: "Sine.easeInOut",
                onUpdate: function () {
                    pz.x = lerp(x0, hx, o.u); pz.y = lerp(y0, hy, o.u) - Math.sin(o.u * Math.PI) * 50;
                    self.dibujarPieza(pz);
                    if (vivo()) mano(pz.x, pz.y + 20, "presiona");
                }
            }).then(function () {
                sonar("rebote");
                self.motas(hx, hy - 40, 4, { tex: "chispa", v: 60, sube: 30, tint: 0xffd43b, s0: 0.35, vida: 700, giro: 3 });
                return self.animar({ targets: pz, y: hy + 60, rot: 0.25, duration: 260, ease: "Quad.easeOut", onUpdate: function () { self.dibujarPieza(pz); } });
            }).then(function () {
                if (vivo()) mano(b.x, b.y - 40, "viaja");
                return self.devolver(pz, 520);
            });
        };
        var pasos = Promise.resolve()
            .then(function () { mano(S.cx, S.y0 + 40, "aparece"); return esperar(400); })
            .then(function () { self.destacar(true, "mesa"); return esperar(900); })
            .then(function () { self.destacar(true, "bandejas"); return ir(self.L.bandejas[2].x, self.L.bandejas[2].y - 70, 900); })
            .then(function () { self.destacar(false); return ir(otras[0].x, otras[0].y - 10, 500); })
            .then(function () { return tocar(otras[0]); })
            .then(function () { return ir(otras[1].x, otras[1].y - 10, 500); })
            .then(function () { return tocar(otras[1]); })
            // probar una que no sirve: la mesa no la acepta
            .then(function () { return probarEnMesa(otras[1]); })
            .then(function () { return esperar(400); })
            // el gesto de lijar, sin herramienta: de lado a lado con flechas
            .then(function () {
                if (!vivo()) return;
                return self.gestoFrotar(mano, vivo);
            });
        return pasos.then(function () { self.limpiarDemo(); }, function (e) { self.limpiarDemo(); throw e; });
    };

    /** La mano frota en la dirección de la fase (con flechas y polvillo); no limpia nada. */
    P.gestoFrotar = function (mano, vivo) {
        var self = this, S = this.L.sup;
        var dir = (reto.fases && reto.fases.length ? R.requisito(reto, 0) : req).direccion || "h";
        var punto = function (u, v) { var p = { x: mx(S, u, v), y: my(S, v) }; self.demoDir = p; if (vivo()) mano(p.x, p.y + 10, "presiona"); };
        var zona = reto.zonas && reto.zonas[0];
        var o = { u: 0 };
        return this.animar({
            targets: o, u: 1, duration: 3200, ease: "Linear",
            onUpdate: function () {
                if (!vivo()) return;
                var ida = 0.5 - 0.5 * Math.cos(o.u * Math.PI * 4);
                if (dir === "v") punto(0.5, 0.2 + 0.6 * ida);
                else if (dir === "libre" && zona) punto(zona.u + Math.cos(o.u * Math.PI * 6) * zona.r * 0.6, zona.v + Math.sin(o.u * Math.PI * 6) * zona.r * 0.6 * (S.xf1 - S.xf0) / (S.y1 - S.y0));
                else if (dir === "libre") punto(0.5 + Math.cos(o.u * Math.PI * 6) * 0.15, 0.5 + Math.sin(o.u * Math.PI * 6) * 0.2);
                else punto(0.2 + 0.6 * ida, 0.5);
                if (Math.random() < 0.2) self.particula("mota", self.demoDir.x, self.demoDir.y + 8, { vy: -20, vida: 600, s0: 0.2, s1: 0.35, tint: 0xf3dcae, alfa: 0.6 });
            }
        }).then(function () { self.demoDir = null; }, function (e) { self.demoDir = null; throw e; });
    };

    /** Demo corta de los niveles 2 a 4: la mano frota en la dirección del nivel (con flechas); no limpia nada. */
    P.demoDireccion = function (mano) {
        var self = this, S = this.L.sup;
        this.demoActiva = true;
        this.demoCancelada = false;
        var vivo = function () { return !self.demoCancelada; };
        mano(S.cx, S.y0 + 30, "aparece");
        return sleep(400).then(function () {
            if (vivo()) return self.gestoFrotar(mano, vivo);
        }).then(function () {
            self.demoActiva = false;
        }, function (e) { self.demoActiva = false; throw e; });
    };

    P.cancelarDemo = function () { this.demoCancelada = true; };

    /** Deja la mesa deteriorada, la lija en su bandeja y el taller en calma, como antes de la demo. */
    P.limpiarDemo = function () {
        this.demoActiva = false;
        if (this.copiaDemo) R.ponerPintura(this.lijado, this.copiaDemo);
        this.lijado.frotes = 0;
        this.copiaDemo = null;
        this.tFrag = [];
        this.progVisto = -1;
        this.mesaFx.cerca = 0;
        this.pinturaSucia = true;
        this.prog = 0;
        this.mapaP = 0;
        this.mesaFx.pulido = 0;
        this.mesaFx.brilloObj = 0;
        this.mesaFx.zonaInicio = 0;
        this.herr = null;
        this.seleccion = null;
        this.vistos = {};
        this.foco.obj = 0;
        this.lupaObj.id = null;
        this.bandejas.forEach(function (b) { b.apretarObj = 0; b.crecer = 1; b.chipT = 0; b.vacia = false; });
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

    function anchoPara(elem) {
        var w = elem.clientWidth || global.innerWidth || 1280;
        var h = elem.clientHeight || global.innerHeight || 720;
        var ancho = Math.round(clamp(H * w / Math.max(1, h), 960, 1700));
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
            ponerNivel(0, 0);
            retos.forEach(function (r) {
                var avisos = R.revisarReto(r, materiales);
                if (avisos.length) console.warn("[Taller] avisos del nivel " + (r.id || ""), avisos);
            });
            if (!Phaser || !el) return Promise.resolve(false);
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
        manoEnMesa: conEscena(function () { return escena.manoEnMesa(); }),
        pano: conEscena(function () { return escena.pano(); }),
        senalarDeterioro: conEscena(function () { return escena.senalarDeterioro(); }),
        destacar: function (on, tipo) { if (escena) escena.destacar(on, tipo); },
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        demoDireccion: conEscena(function (mano) { return escena.demoDireccion(mano); }),
        cancelarDemo: function () { if (escena) escena.cancelarDemo(); },
        lijadoFinal: conEscena(function () { return escena.lijadoFinal(); }),
        revelarMapa: conEscena(function () { return escena.revelarMapa(); }),
        siguienteFase: conEscena(function () { return escena.siguienteFase(); }),
        cargarNivel: conEscena(function (n) { return escena.cargarNivel(n); }),
        fiesta: function (on) { if (escena) escena.fiesta(on); },
        ambiente: function (ev, id) { if (escena) escena.ambiente(ev, id); },
        pausar: function (on) {
            if (!escena) return;
            escena.pausado = !!on;
            if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll();
        },
        /** Nivel y fase actuales, y lo que pide la fase (necesita, dirección, textos). */
        nivel: function () { return { nivel: nivel, fase: fase, total: retos.length, reto: reto, req: req }; },
        layout: function () { return escena ? escena.L : calcularLayout(W); },
        /** p: progreso de la fase; total: del nivel (con sus fases). */
        lijado: function () { return escena ? { p: escena.prog, total: escena.progTotal(), umbral: escena.umbral, descubierto: escena.descubierto, frotes: escena.lijado.frotes } : null; },
        /** Punto de la superficie del nivel (u, v en 0..1) en el mundo. */
        puntoMesa: function (u, v) { var S = (escena ? escena.L : calcularLayout(W)).sup; return { x: mx(S, u, v), y: my(S, v) }; },
        aPantalla: aPantalla,
        aMundo: aMundo,
        /** Pruebas sin dedo real (las mismas rutas que la entrada). */
        probar: {
            tocar: function (id) {
                var b = escena && escena.bandeja(id);
                if (!b || !escena.entradaOn || !escena.puede("explorar") || b.vacia) return false;
                escena.explorar(b, true);
                return true;
            },
            arrastrar: function (id) {
                var b = escena && escena.bandeja(id);
                if (!b || !escena.entradaOn || !escena.puede("arrastrar") || b.vacia) return false;
                escena.explorar(b, true);
                escena.empezarArrastre(b);
                var S = escena.L.sup;
                var x = S.cx, y = S.y1 + 30;
                escena.arrastre.x = x; escena.arrastre.y = y;
                escena.soltarArrastre(x, y - 40);
                return true;
            },
            /** n idas y vueltas en la dirección dir ("h", "v" o "libre"; por defecto la del nivel), a la altura v. */
            frotar: function (n, v, fuera, dir) {
                if (!escena || !escena.herr || !escena.entradaOn) return false;
                var S = escena.L.sup;
                var d = dir || req.direccion || "h";
                var vv = v == null ? 0.5 : v;
                escena.puntero = { id: -9, x: escena.herr.x, y: fuera ? S.y1 + 200 : my(S, vv), modo: "lijar" };
                escena.empezarLijado(escena.herr.x, escena.puntero.y);
                var pasos = 0, total = (n || 2) * 30;
                return new Promise(function (resolve) {
                    var tic = function () {
                        if (!escena.puntero || escena.puntero.id !== -9 || pasos >= total) {
                            if (escena.puntero && escena.puntero.id === -9) { escena.puntero = null; escena.soltarLija(); }
                            resolve(escena.prog);
                            return;
                        }
                        var s = 0.5 - 0.5 * Math.cos(pasos / 30 * Math.PI);
                        if (!fuera) {
                            if (d === "v") { escena.puntero.x = mx(S, clamp(vv, 0.05, 0.95), 0.1 + 0.8 * s); escena.puntero.y = my(S, 0.1 + 0.8 * s); }
                            else if (d === "libre") { var an = pasos / 6; var u0 = clamp(vv, 0.1, 0.9); escena.puntero.x = mx(S, u0 + Math.cos(an) * 0.06, 0.5); escena.puntero.y = my(S, clamp(0.5 + Math.sin(an) * 0.12 + (s - 0.5) * 0.7, 0, 1)); }
                            else escena.puntero.x = mx(S, 0.1 + 0.8 * s, clamp(vv, 0, 1));
                        }
                        escena.actualizarLijado(0.016, escena.t);
                        pasos++;
                        setTimeout(tic, 16);
                    };
                    tic();
                });
            },
            /** Limpia toda la superficie de golpe (para llegar rápido al final del nivel o la fase). */
            completar: function () {
                if (!escena || !escena.herr) return false;
                R.limpiarTodo(escena.lijado);
                escena.pinturaSucia = true;
                escena.actualizarProgreso();
                return true;
            },
            tocarMesa: function () { if (!escena || !escena.entradaOn) return false; var S = escena.L.sup; escena.alBajar({ id: -8, worldX: S.cx, worldY: S.y0 + 60 }); escena.alSubir({ id: -8, worldX: 0, worldY: 0 }); return true; },
            vibrar: vibrar,
            escena: function () { return escena; }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
