/**
 * EscenaBosque — «¡Descubre el Objeto Escondido! (corteza de Árbol)», El Cofre del Bosque (Multisensorial, 3-4 años,
 * § 20 de docs/juegos/polimotor/estructura.md). Phaser 4, mundo de 1280 × 720. Cuatro niveles, cada uno con su escenario
 * pintado, su fondo vivo y su gesto; 4 retos sorteados por nivel, 4 opciones por reto y 2 pistas (2 gemas) por cofre:
 *   tocar2     El Cofre del Bosque (claro del bosque): tocar una tarjeta la «despierta» (se levanta con un aro) y tocar la cerradura del cofre la envía.
 *   sacudir    El Árbol de las Sorpresas (árbol gigante de otoño): los objetos cuelgan de ramas; mover el dedo de lado a lado sobre uno (juego.sacudirGiros cambios de dirección, ≥ juego.sacudirTramoPx cada tramo) lo balancea hasta que cae al cofre, abierto al pie del árbol.
 *   resorte    Los Hongos Saltarines (bosque de hongos): cada objeto está sobre un hongo-trampolín; jalar hacia abajo (hasta juego.resorteMaxPx) y soltar con ≥ juego.resorteMinPx lo lanza al cofre de la casita del árbol.
 *   picotear   El Pájaro Carpintero (bosque de troncos al atardecer): cada objeto está en el hueco de un tronco; tocar 3 veces seguidas el mismo tronco (juego.picoToques, juego.picoVentanaMs entre toques) y el carpintero lo lleva al cofre del nido.
 * Cómo está organizada la mecánica por nivel: cada nivel tiene su entrada en las tablas FONDO (fondo pintado), AMB (capa
 * viva), NIV (posición del cofre y de la fila de objetos, y los ganchos crear / tick / fx / montar / alAcierto / regreso), GESTOS
 * (el dedo: bajar / mover / subir) y GESTO_DEMO (puntos con los que la mano de la demo y las pruebas hacen el gesto). MEC_GESTO
 * dice qué gesto usa cada nivel. Todos terminan en resultado (gemas una por una; acierto, casi, suave u otra).
 * Comprobación común: las 2 gemas de pista se revisan una por una (tic; verde si el objeto cumple, gris y tiembla si no) y
 * luego el resultado: acierto (el cofre se abre entre crujidos y pajaritos y brotan hojitas, «¡Croc-yay!»), casi (luz amarilla y
 * la reacción propia del objeto), suave (luz naranja y el tono grave del cofre: «muy suavecito») u otra (luz naranja, toc-toc).
 * Decide ReglasBosque (reglas.js); dibuja GraficosBosque.
 */
(function (global) {
    "use strict";

    var R = global.ReglasBosque;
    var G = global.GraficosBosque;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, AZUL = 0x339af0;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var ORO = [0xffd43b, 0xfff3bf, 0xffe066, 0xfab005];
    var PELUSAS = [0xfff3bf, 0xffe8cc, 0xf8f0fc, 0xffffff];
    var GRANOS = [0xc9a26b, 0x8c6a35, 0xe2c08d, 0x6e4f22];
    var HOJAS = [0x69db7c, 0x51cf66, 0x2f9e44, 0xffa94d, 0xf08c00, 0xd9480f, 0xffd43b];
    var FLORES = [0xf783ac, 0xffd43b, 0xffffff, 0xda77f2, 0xff8787];
    /** Cofre de un nivel: `y` es la base; con escala `s` (el del nivel 1 es de tamaño completo). lock = cerradura, boca = salida del tesoro. */
    function cofreEn(x, y, s, altavoz, llavin) {
        return {
            x: x, y: y, s: s, tapaY: -182, lock: { x: x, y: y + (290 - 422) * s }, boca: { x: x, y: y + (236 - 422) * s },
            gemas: [[-50, -46], [50, -46]], altavoz: altavoz, llavin: llavin, escalaLlavin: 0.55,
            cae: y - 62 * s, insignia: y + (236 - 422) * s + 54, aviso: y + (236 - 422) * s - 86
        };
    }

    // la rama izquierda del árbol gigante del nivel 2 (la derecha es su espejo): de ella cuelgan los objetos
    var RAMA = { p0: [620, 232], c: [420, 118], p2: [60, 140] };
    function ramaPt(t) {
        var a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
        return { x: a * RAMA.p0[0] + b * RAMA.c[0] + c * RAMA.p2[0], y: a * RAMA.p0[1] + b * RAMA.c[1] + c * RAMA.p2[1] };
    }
    /** Altura de la rama (izquierda o su espejo) sobre la vertical `x`. */
    function yRama(x) {
        var xx = x > 640 ? W - x : x, lo = 0, hi = 1;
        for (var k = 0; k < 30; k++) { var m = (lo + hi) / 2; if (ramaPt(m).x > xx) lo = m; else hi = m; }
        return Math.round(ramaPt((lo + hi) / 2).y);
    }
    var SOGA = 130;   // largo de la soga de la que cuelga cada tarjeta (nivel 2)
    var XS = [295, 525, 755, 985];

    /** Diseño de cada nivel (cofre y fila de objetos). Los ganchos de cada nivel (crear, tick, fx, montar, regreso) se agregan abajo. */
    var NIV = {
        tocar2: { cofre: cofreEn(640, 422, 1, { x: 884, y: 248 }, { x: 392, y: 334 }), tarjetas: { xs: XS, y: 590, escalaObj: 0.56, mitad: 90 } },
        sacudir: {
            cofre: cofreEn(640, 684, 0.62, { x: 892, y: 606 }, { x: 392, y: 616 }), perma: true,
            tarjetas: { xs: XS, ys: XS.map(yRama), escalaObj: 0.5, mitad: 100, cy: SOGA }
        },
        resorte: { cofre: cofreEn(640, 312, 0.7, { x: 872, y: 236 }, { x: 418, y: 262 }), tarjetas: { xs: XS, y: 600, escalaObj: 0.5, mitad: 84, cy: -48 } },
        picotear: { cofre: cofreEn(640, 322, 0.7, { x: 872, y: 248 }, { x: 418, y: 270 }), tarjetas: { xs: XS, y: 560, escalaObj: 0.5, mitad: 88, mitadY: 150, cy: 70 } }
    };
    var L = {
        cofre: NIV.tocar2.cofre,
        tarjetas: NIV.tocar2.tarjetas,
        iman: 130,
        marcador: { x: 210, y: 46 }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { escondidos: [] }, ctxAct: null, conjuntoAnterior: null, hallados: [[], [], [], []] };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Bosque] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosBosque; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function frac(v) { return v - Math.floor(v); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function ficha(id) { return S.fichas[id] || {}; }
    /** Gesto con que se explora un objeto: el suyo (`anim`) o el de su textura. */
    function animDe(id) {
        var f = ficha(id);
        if (f.anim) return f.anim;
        var e = f.etiquetas || [];
        return e.indexOf("suave") !== -1 ? "suave" : e.indexOf("liso") !== -1 ? "liso" : e.indexOf("rugoso") !== -1 ? "rugoso" : e.indexOf("aspero") !== -1 ? "aspero" : "blando";
    }
    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(8,4,16," + a + ")"); g.addColorStop(0.6, "rgba(8,4,16," + a * 0.5 + ")"); g.addColorStop(1, "rgba(8,4,16,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    function vineta(x, a, c) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(" + (c || "14,6,28") + ",0)"); g.addColorStop(1, "rgba(" + (c || "14,6,28") + "," + (a || 0.5) + ")");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }

    // ------------------------------------------------------------------ fondos pintados (Canvas 2D, una vez)

    /** Árbol lejano: tronco y copa de bolas (sin detalles, para dar profundidad). */
    function arbolPlano(x, cx, base, w, alto, tono, copa) {
        x.fillStyle = tono[0]; x.fillRect(cx - w / 2, base - alto, w, alto);
        x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(cx + w * 0.12, base - alto, w * 0.38, alto);
        (copa || [[0, 0, 2.4], [-1.2, 0.9, 1.8], [1.2, 0.9, 1.8], [0, -1, 1.6], [-0.7, -0.5, 1.5], [0.8, -0.4, 1.5]]).forEach(function (c) {
            x.fillStyle = tono[1]; x.beginPath(); x.arc(cx + c[0] * w, base - alto + c[1] * w, c[2] * w / 2, 0, 6.3); x.fill();
        });
        x.fillStyle = "rgba(255,255,255,0.1)"; x.beginPath(); x.arc(cx - w * 0.5, base - alto - w * 0.3, w * 0.5, 0, 6.3); x.fill();
    }
    /** Pasto con briznas: faja de color con motas oscuras. */
    function briznas(x, r, n, x0, y0, x1, y1, col) {
        x.strokeStyle = col || "rgba(20,80,20,0.5)"; x.lineWidth = 2; x.lineCap = "round";
        for (var g = 0; g < n; g++) { var gx = x0 + r() * (x1 - x0), gy = y0 + r() * (y1 - y0); x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - 3, gy - 9); x.moveTo(gx + 3, gy); x.lineTo(gx + 5, gy - 8); x.stroke(); }
    }
    function helecho(x, cx, base, s) {
        x.lineCap = "round";
        for (var k = -4; k <= 4; k++) {
            var a = -Math.PI / 2 + k * 0.28, len = (70 - Math.abs(k) * 6) * s, ex = cx + Math.cos(a) * len, ey = base + Math.sin(a) * len;
            x.strokeStyle = "#1f7a3a"; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(cx, base); x.quadraticCurveTo(cx + Math.cos(a) * len * 0.5, base + Math.sin(a) * len * 0.5 - 10 * s, ex, ey); x.stroke();
            for (var j = 1; j < 7; j++) { var u = j / 7, px = lerp(cx, ex, u), py = lerp(base, ey, u) - Math.sin(u * Math.PI) * 10 * s; x.fillStyle = j % 2 ? "#2f9e44" : "#37b24d"; x.beginPath(); x.ellipse(px, py, 9 * s * (1 - u * 0.5), 3.2 * s, a + Math.PI / 2, 0, 6.3); x.fill(); }
        }
    }
    function hongoPintado(x, cx, base, s, cap, mota) {
        sombraSuelo(x, cx + 6 * s, base + 2, 30 * s, 6 * s, 0.35);
        x.fillStyle = "#f3e6c8"; redondo(x, cx - 9 * s, base - 30 * s, 18 * s, 30 * s, 6 * s); x.fill();
        x.strokeStyle = "rgba(120,90,40,0.5)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = cap; x.beginPath(); x.ellipse(cx, base - 30 * s, 28 * s, 20 * s, 0, Math.PI, 0); x.lineTo(cx + 28 * s, base - 28 * s); x.quadraticCurveTo(cx, base - 22 * s, cx - 28 * s, base - 28 * s); x.closePath(); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = mota || "#fff"; [[-10, -42, 5], [8, -46, 6], [16, -36, 4], [-18, -34, 3.5]].forEach(function (m) { x.beginPath(); x.arc(cx + m[0] * s, base + m[1] * s, m[2] * s, 0, 6.3); x.fill(); });
    }
    function tocon(x, cx, base, s) {
        sombraSuelo(x, cx + 8 * s, base + 4, 80 * s, 12 * s, 0.4);
        var g = degradado(x, cx - 60 * s, 0, cx + 60 * s, 0, [[0, "#6d4421"], [0.5, "#a0692f"], [1, "#5c3a1a"]]);
        x.fillStyle = g; x.beginPath(); x.moveTo(cx - 56 * s, base); x.quadraticCurveTo(cx - 50 * s, base - 46 * s, cx - 44 * s, base - 62 * s); x.lineTo(cx + 44 * s, base - 62 * s); x.quadraticCurveTo(cx + 50 * s, base - 46 * s, cx + 58 * s, base); x.closePath(); x.fill();
        x.strokeStyle = "#3a2410"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e8c49a"; x.beginPath(); x.ellipse(cx, base - 62 * s, 44 * s, 15 * s, 0, 0, 6.3); x.fill(); x.stroke();
        x.strokeStyle = "rgba(120,70,30,0.7)"; x.lineWidth = 2.2;
        [0.8, 0.58, 0.36, 0.16].forEach(function (k) { x.beginPath(); x.ellipse(cx, base - 62 * s, 44 * s * k, 15 * s * k, 0, 0, 6.3); x.stroke(); });
        x.fillStyle = "#5c940d"; x.beginPath(); x.ellipse(cx - 30 * s, base - 6 * s, 16 * s, 7 * s, 0, 0, 6.3); x.fill();
    }
    function flor(x, cx, cy, col) {
        x.strokeStyle = "#2f9e44"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy + 12); x.stroke();
        x.fillStyle = col; for (var k = 0; k < 5; k++) { var a = k * 1.2566; x.beginPath(); x.arc(cx + Math.cos(a) * 4.5, cy + Math.sin(a) * 4.5, 3.4, 0, 6.3); x.fill(); }
        x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(cx, cy, 2.6, 0, 6.3); x.fill();
    }
    function arbusto(x, cx, base, s, bayas) {
        sombraSuelo(x, cx + 10, base + 3, 76 * s, 9 * s, 0.38);
        [[0, -36, 40], [-38, -24, 30], [38, -24, 30], [-16, -54, 28], [20, -52, 26]].forEach(function (c, k) { x.fillStyle = k % 2 ? "#2f9e44" : "#37b24d"; x.beginPath(); x.arc(cx + c[0] * s, base + c[1] * s, c[2] * s, 0, 6.3); x.fill(); });
        x.fillStyle = "rgba(255,255,255,0.12)"; x.beginPath(); x.arc(cx - 18 * s, base - 60 * s, 18 * s, 0, 6.3); x.fill();
        if (bayas) { x.fillStyle = "#e03131"; [[-22, -30], [10, -58], [30, -28], [-4, -18], [26, -50]].forEach(function (b) { x.beginPath(); x.arc(cx + b[0] * s, base + b[1] * s, 4.5 * s, 0, 6.3); x.fill(); }); }
    }
    function piedras(x, cx, base, s) {
        [[0, 0, 22, 12, "#adb5bd"], [24, 4, 14, 8, "#ced4da"], [-20, 5, 12, 7, "#868e96"]].forEach(function (p) { x.fillStyle = p[4]; x.beginPath(); x.ellipse(cx + p[0] * s, base + p[1] * s, p[2] * s, p[3] * s, 0, 0, 6.3); x.fill(); x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 1.5; x.stroke(); });
    }

    // nivel 1: claro del bosque de día
    var RAYOS = [[120, 210, 560, 330], [300, 390, 720, 480], [470, 560, 880, 640], [640, 730, 1000, 1080]];
    function fondoClaro() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(41);
        x.fillStyle = degradado(x, 0, 0, 0, 480, [[0, "#bfe8ff"], [0.45, "#e6f7d4"], [1, "#a8d878"]]); x.fillRect(0, 0, W, 500);
        // árboles en tres planos
        [[80, 480, 16, 280], [250, 484, 18, 330], [410, 482, 14, 250], [880, 482, 16, 300], [1060, 484, 18, 340], [1180, 480, 14, 260]].forEach(function (a) { arbolPlano(x, a[0], a[1], a[2], a[3], ["#86a99a", "#a7cdb4"]); });
        [[170, 490, 26, 330], [345, 492, 24, 380], [560, 488, 22, 300], [740, 490, 24, 320], [960, 492, 26, 370], [1120, 488, 24, 340]].forEach(function (a) { arbolPlano(x, a[0], a[1], a[2], a[3], ["#4f8a5b", "#6fae6c"]); });
        // rayos de sol entre las copas
        RAYOS.forEach(function (q, k) { x.fillStyle = "rgba(255,244,180," + (0.16 - k * 0.02) + ")"; x.beginPath(); x.moveTo(q[0], 0); x.lineTo(q[1], 0); x.lineTo(q[3], 520); x.lineTo(q[2], 520); x.closePath(); x.fill(); });
        // pasto y claro
        x.fillStyle = degradado(x, 0, 470, 0, H, [[0, "#7fc750"], [1, "#3f8f2e"]]); x.fillRect(0, 470, W, H - 470);
        x.fillStyle = "rgba(0,0,0,0.14)"; x.fillRect(0, 470, W, 6);
        var cl = x.createRadialGradient(640, 560, 40, 640, 560, 560); cl.addColorStop(0, "rgba(255,247,190,0.5)"); cl.addColorStop(1, "rgba(255,247,190,0)");
        x.fillStyle = cl; x.beginPath(); x.ellipse(640, 560, 560, 170, 0, 0, 6.3); x.fill();
        briznas(x, r, 50, 0, 490, W, 700);
        // árboles grandes de los lados (primer plano)
        [[26, 62], [1254, 62]].forEach(function (a) {
            x.fillStyle = degradado(x, a[0] - 40, 0, a[0] + 40, 0, [[0, "#5a3a1c"], [0.5, "#8a5a2b"], [1, "#4a2f15"]]);
            x.beginPath(); x.moveTo(a[0] - 52, 720); x.quadraticCurveTo(a[0] - 40, 560, a[0] - 28, 330); x.lineTo(a[0] + 28, 330); x.quadraticCurveTo(a[0] + 40, 560, a[0] + 52, 720); x.closePath(); x.fill();
            x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 3; for (var v = -16; v <= 16; v += 16) { x.beginPath(); x.moveTo(a[0] + v, 340); x.lineTo(a[0] + v * 1.6, 700); x.stroke(); }
        });
        // utilería: tocón, hongos, helechos, arbusto con bayas, flores, piedras
        arbusto(x, 1190, 484, 1, true);
        tocon(x, 1128, 560, 1);
        hongoPintado(x, 1052, 582, 0.9, "#e03131"); hongoPintado(x, 1196, 600, 0.7, "#f76707", "#fff3bf");
        helecho(x, 112, 600, 1); helecho(x, 168, 650, 0.8); helecho(x, 1226, 704, 0.9); helecho(x, 40, 690, 0.8);
        piedras(x, 150, 540, 1); piedras(x, 1010, 690, 0.8);
        for (var f = 0; f < 22; f++) { var fx = r() < 0.5 ? 20 + r() * 190 : 1060 + r() * 200, fy = 520 + r() * 180; flor(x, fx, fy, FLORES_CSS[f % 5]); }
        for (var g = 0; g < 8; g++) flor(x, 230 + r() * 820, 690 + r() * 24, FLORES_CSS[(g + 2) % 5]);
        vineta(x, 0.3, "6,30,10");
        return c;
    }
    var FLORES_CSS = ["#ff8787", "#ffd43b", "#ffffff", "#da77f2", "#74c0fc"];

    // nivel 2: árbol gigante de otoño
    function hojasCopa(x, r, cx, cy, rx, ry, n, tonos) {
        for (var k = 0; k < n; k++) {
            var a = r() * 6.283, d = Math.sqrt(r()), px = cx + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d;
            x.fillStyle = tonos[k % tonos.length]; x.beginPath(); x.ellipse(px, py, 20 + r() * 26, 14 + r() * 18, r() * 3, 0, 6.3); x.fill();
        }
    }
    function calabaza(x, cx, base, s) {
        sombraSuelo(x, cx + 8, base + 3, 44 * s, 7 * s, 0.35);
        x.fillStyle = "#f76707"; x.strokeStyle = "#a63f00"; x.lineWidth = 2.5;
        [[-14, 0], [14, 0], [0, 0]].forEach(function (c, k) { x.beginPath(); x.ellipse(cx + c[0] * s, base - 20 * s, (k === 2 ? 20 : 16) * s, 20 * s, 0, 0, 6.3); x.fill(); x.stroke(); });
        x.fillStyle = "#5c940d"; x.fillRect(cx - 3 * s, base - 48 * s, 6 * s, 10 * s);
    }
    function cerca(x, x0, x1, y) {
        sombraSuelo(x, (x0 + x1) / 2, y + 4, (x1 - x0) / 2 + 10, 7, 0.3);
        x.fillStyle = "#c9a26b"; x.strokeStyle = "#7a5a2a"; x.lineWidth = 2;
        for (var px = x0; px <= x1; px += 26) { redondo(x, px - 5, y - 44, 10, 46, 3); x.fill(); x.stroke(); }
        x.fillRect(x0 - 6, y - 34, x1 - x0 + 12, 7); x.fillRect(x0 - 6, y - 16, x1 - x0 + 12, 7);
    }
    function madriguera(x, cx, base) {
        sombraSuelo(x, cx, base + 4, 90, 12, 0.35);
        x.fillStyle = "#8a5a2b"; x.beginPath(); x.ellipse(cx, base, 84, 40, 0, Math.PI, 0); x.lineTo(cx + 84, base + 8); x.lineTo(cx - 84, base + 8); x.closePath(); x.fill();
        x.fillStyle = "#6f9c2e"; x.beginPath(); x.ellipse(cx, base - 8, 86, 40, 0, Math.PI, 0); x.lineTo(cx + 86, base - 8); x.closePath(); x.fill();
        x.fillStyle = "#1d1208"; x.beginPath(); x.ellipse(cx, base, 28, 22, 0, Math.PI, 0); x.lineTo(cx + 28, base + 8); x.lineTo(cx - 28, base + 8); x.closePath(); x.fill();
        x.strokeStyle = "#3a2410"; x.lineWidth = 4; x.beginPath(); x.ellipse(cx, base, 28, 22, 0, Math.PI, 0); x.stroke();
    }
    function columpio(x, cx, ramaY) {
        x.strokeStyle = "#7a5a2a"; x.lineWidth = 4; x.lineCap = "round";
        x.beginPath(); x.moveTo(cx - 28, ramaY); x.lineTo(cx - 28, ramaY + 180); x.moveTo(cx + 28, ramaY); x.lineTo(cx + 28, ramaY + 180); x.stroke();
        x.fillStyle = "#c98f4a"; redondo(x, cx - 40, ramaY + 178, 80, 12, 5); x.fill(); x.strokeStyle = "#7a4a1c"; x.lineWidth = 2.5; x.stroke();
    }
    function fondoArbol() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(53);
        x.fillStyle = degradado(x, 0, 0, 0, 500, [[0, "#ffb86b"], [0.5, "#ffe0a8"], [1, "#fff3d6"]]); x.fillRect(0, 0, W, 520);
        var sol = x.createRadialGradient(1040, 330, 10, 1040, 330, 200); sol.addColorStop(0, "rgba(255,244,180,0.9)"); sol.addColorStop(1, "rgba(255,244,180,0)");
        x.fillStyle = sol; x.fillRect(840, 130, 400, 400);
        // colinas de otoño
        [["#e8a35d", 470, 380], ["#d9783a", 500, 440], ["#b5532b", 540, 490]].forEach(function (h, k) {
            x.fillStyle = h[0]; x.beginPath(); x.moveTo(0, h[2]); x.quadraticCurveTo(220 + k * 60, h[1] - 60, 480, h[2] + 10); x.quadraticCurveTo(760, h[1] - 90 + k * 20, 980, h[2] - 10); x.quadraticCurveTo(1150, h[1] - 50, 1280, h[2] + 20); x.lineTo(1280, 560); x.lineTo(0, 560); x.fill();
        });
        // el pasto de la pradera
        x.fillStyle = degradado(x, 0, 520, 0, H, [[0, "#9cb83c"], [1, "#6f8a1f"]]); x.fillRect(0, 520, W, H - 520);
        x.fillStyle = "rgba(0,0,0,0.1)"; x.fillRect(0, 520, W, 5);
        briznas(x, r, 60, 0, 540, W, 710, "rgba(70,60,10,0.4)");
        // tronco gigante con raíces
        var tg = degradado(x, 540, 0, 740, 0, [[0, "#5c3a1a"], [0.45, "#8a5a2b"], [1, "#4a2f15"]]);
        x.fillStyle = tg; x.beginPath(); x.moveTo(470, 700); x.quadraticCurveTo(560, 640, 566, 540); x.quadraticCurveTo(556, 400, 584, 232); x.lineTo(696, 232); x.quadraticCurveTo(724, 400, 714, 540); x.quadraticCurveTo(720, 640, 810, 700); x.closePath(); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.3)"; x.lineWidth = 3; for (var v = -2; v <= 2; v++) { x.beginPath(); x.moveTo(640 + v * 26, 240); x.quadraticCurveTo(640 + v * 34, 480, 640 + v * 60, 690); x.stroke(); }
        x.fillStyle = "#1d1208"; x.beginPath(); x.ellipse(616, 470, 22, 34, 0, 0, 6.3); x.fill(); x.strokeStyle = "#3a2410"; x.lineWidth = 4; x.stroke();
        // ramas gruesas (izquierda y espejo)
        x.lineCap = "round";
        [1, -1].forEach(function (m) {
            var X = function (v) { return m > 0 ? v : W - v; };
            [[17, "#4a2f15"], [11, "#8a5a2b"]].forEach(function (ln) {
                x.strokeStyle = ln[1]; x.lineWidth = ln[0]; x.beginPath(); x.moveTo(X(RAMA.p0[0] + 20), RAMA.p0[1] + 30); x.quadraticCurveTo(X(RAMA.c[0]), RAMA.c[1], X(RAMA.p2[0]), RAMA.p2[1]); x.stroke();
            });
            x.strokeStyle = "#8a5a2b"; x.lineWidth = 8; x.beginPath(); x.moveTo(X(330), ramaPt(0.65).y); x.quadraticCurveTo(X(300), 90, X(250), 40); x.stroke();
        });
        // copa de otoño
        var tonos = ["#e8590c", "#f76707", "#fd7e14", "#f08c00", "#d9480f", "#ffa94d"];
        hojasCopa(x, r, 320, 70, 380, 120, 70, tonos); hojasCopa(x, r, 960, 70, 380, 120, 70, tonos); hojasCopa(x, r, 640, 60, 300, 90, 50, tonos);
        hojasCopa(x, r, 120, 130, 130, 70, 22, tonos); hojasCopa(x, r, 1160, 130, 130, 70, 22, tonos);
        x.fillStyle = degradado(x, 0, 0, 0, 220, [[0, "rgba(120,40,0,0.45)"], [1, "rgba(120,40,0,0)"]]); x.fillRect(0, 0, W, 220);
        // utilería: columpio, madriguera, cerca, calabazas, montones de hojas, hongos
        columpio(x, 128, ramaPt(0.93).y + 2);
        madriguera(x, 1000, 668);
        cerca(x, 30, 200, 704);
        calabaza(x, 330, 708, 1); calabaza(x, 372, 714, 0.7);
        [[150, 650, 70], [1090, 560, 56], [250, 700, 50]].forEach(function (m) { hojasCopa(x, r, m[0], m[1], m[2], m[2] * 0.28, 18, tonos); });
        hongoPintado(x, 1220, 590, 0.8, "#c92a2a"); hongoPintado(x, 60, 560, 0.7, "#e8590c", "#fff3bf");
        piedras(x, 800, 712, 0.8);
        vineta(x, 0.28, "60,20,0");
        return c;
    }

    // nivel 3: bosque de hongos tras la lluvia
    var ARCO = { x: 1010, y: 520, r: 360 };
    function hongoGigante(x, cx, base, s, cap, mota) {
        sombraSuelo(x, cx + 14 * s, base + 6, 92 * s, 14 * s, 0.4);
        x.fillStyle = degradado(x, cx - 30 * s, 0, cx + 30 * s, 0, [[0, "#d9c7a0"], [0.5, "#f6ead2"], [1, "#c9b78e"]]); redondo(x, cx - 30 * s, base - 150 * s, 60 * s, 150 * s, 18 * s); x.fill();
        x.strokeStyle = "rgba(120,90,40,0.4)"; x.lineWidth = 3; x.stroke();
        x.fillStyle = cap[1]; x.beginPath(); x.ellipse(cx, base - 148 * s, 112 * s, 94 * s, 0, Math.PI, 0); x.quadraticCurveTo(cx, base - 118 * s, cx - 112 * s, base - 148 * s); x.closePath(); x.fill();
        x.fillStyle = cap[0]; x.beginPath(); x.ellipse(cx - 8 * s, base - 152 * s, 98 * s, 78 * s, 0, Math.PI, 0); x.quadraticCurveTo(cx, base - 132 * s, cx - 106 * s, base - 150 * s); x.closePath(); x.fill();
        x.fillStyle = mota; [[-50, -204, 14], [4, -226, 16], [56, -196, 12], [-18, -178, 9], [30, -170, 8]].forEach(function (m) { x.beginPath(); x.arc(cx + m[0] * s, base + m[1] * s, m[2] * s, 0, 6.3); x.fill(); });
        x.fillStyle = "rgba(255,255,255,0.25)"; x.beginPath(); x.ellipse(cx - 42 * s, base - 218 * s, 30 * s, 12 * s, -0.5, 0, 6.3); x.fill();
    }
    function charco(x, cx, cy, rx, ry) {
        x.fillStyle = "rgba(60,100,130,0.55)"; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 6.3); x.fill();
        x.fillStyle = "rgba(190,225,245,0.55)"; x.beginPath(); x.ellipse(cx - rx * 0.08, cy - ry * 0.12, rx * 0.88, ry * 0.7, 0, 0, 6.3); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 2; x.beginPath(); x.ellipse(cx - rx * 0.3, cy - ry * 0.2, rx * 0.3, ry * 0.2, 0, 3.6, 5.4); x.stroke();
    }
    function casitaArbol(x) {
        // plataforma, pared con ventana, techo y escalera de pegas sobre el tronco
        x.fillStyle = "#6a4a28"; x.fillRect(440, 330, 400, 18); x.fillStyle = "#8a6238"; x.fillRect(440, 318, 400, 14);
        x.strokeStyle = "rgba(0,0,0,0.3)"; x.lineWidth = 2; for (var p = 460; p < 840; p += 34) { x.beginPath(); x.moveTo(p, 320); x.lineTo(p, 348); x.stroke(); }
        sombraSuelo(x, 640, 352, 220, 10, 0.3);
        x.fillStyle = "#b5835a"; x.fillRect(450, 84, 380, 236);
        x.strokeStyle = "rgba(80,50,20,0.45)"; x.lineWidth = 3; for (var q = 450; q <= 830; q += 38) { x.beginPath(); x.moveTo(q, 84); x.lineTo(q, 320); x.stroke(); }
        x.fillStyle = "rgba(0,0,0,0.16)"; x.fillRect(450, 84, 380, 24);
        x.fillStyle = "#74c0fc"; x.beginPath(); x.arc(790, 170, 30, 0, 6.3); x.fill(); x.strokeStyle = "#5c3a1a"; x.lineWidth = 7; x.stroke();
        x.lineWidth = 4; x.beginPath(); x.moveTo(790, 140); x.lineTo(790, 200); x.moveTo(760, 170); x.lineTo(820, 170); x.stroke();
        x.fillStyle = "#ffe066"; redondo(x, 480, 144, 20, 26, 6); x.fill(); x.strokeStyle = "#5c3a1a"; x.lineWidth = 3; x.stroke(); x.beginPath(); x.moveTo(490, 130); x.lineTo(490, 144); x.stroke();
        // techo
        x.fillStyle = "#a4262c"; x.beginPath(); x.moveTo(420, 96); x.lineTo(640, 4); x.lineTo(860, 96); x.closePath(); x.fill(); x.strokeStyle = "#5c1218"; x.lineWidth = 5; x.stroke();
        x.strokeStyle = "rgba(0,0,0,0.25)"; x.lineWidth = 2; for (var t = 1; t < 5; t++) { x.beginPath(); x.moveTo(lerp(640, 420, t / 5), lerp(4, 96, t / 5)); x.lineTo(lerp(640, 860, t / 5), lerp(4, 96, t / 5)); x.stroke(); }
        // barandal
        x.strokeStyle = "#5c3a1a"; x.lineWidth = 5; x.beginPath(); x.moveTo(440, 300); x.lineTo(440, 318); x.moveTo(840, 300); x.lineTo(840, 318); x.stroke();
    }
    function fondoHongos() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(67);
        x.fillStyle = degradado(x, 0, 0, 0, 520, [[0, "#8aa5b8"], [0.5, "#bcd7d8"], [1, "#e0f0d8"]]); x.fillRect(0, 0, W, 520);
        // arcoíris suave
        ["#fa5252", "#ff922b", "#ffd43b", "#69db7c", "#4dabf7", "#845ef7"].forEach(function (col, k) { x.strokeStyle = col; x.globalAlpha = 0.35; x.lineWidth = 12; x.beginPath(); x.arc(ARCO.x, ARCO.y, ARCO.r - k * 12, Math.PI * 1.08, Math.PI * 1.92); x.stroke(); });
        x.globalAlpha = 1;
        // árboles lejanos entre la bruma
        [[70, 500, 22, 360], [220, 504, 24, 300], [1040, 500, 22, 320], [1210, 504, 24, 380]].forEach(function (a) { arbolPlano(x, a[0], a[1], a[2], a[3], ["#6f8f86", "#8fb0a2"]); });
        x.fillStyle = "rgba(220,240,235,0.35)"; x.fillRect(0, 300, W, 200);
        // hongos enormes de los lados y casita del árbol
        hongoGigante(x, 100, 560, 1.15, ["#e03131", "#a61e1e"], "#fff"); hongoGigante(x, 1190, 580, 1.0, ["#f76707", "#c2410c"], "#fff3bf");
        // tronco del árbol de la casita
        x.fillStyle = degradado(x, 590, 0, 690, 0, [[0, "#5a3a1c"], [0.5, "#8a5a2b"], [1, "#4a2f15"]]); x.beginPath(); x.moveTo(560, 724); x.quadraticCurveTo(596, 640, 600, 520); x.lineTo(600, 330); x.lineTo(680, 330); x.lineTo(680, 520); x.quadraticCurveTo(684, 640, 720, 724); x.closePath(); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.3)"; x.lineWidth = 3; [616, 640, 664].forEach(function (px) { x.beginPath(); x.moveTo(px, 340); x.lineTo(px + (px - 640) * 0.3, 700); x.stroke(); });
        // copa oscura sobre la casita
        [[640, 20, 300, 90], [430, 30, 170, 70], [850, 30, 170, 70], [640, 60, 200, 50]].forEach(function (cp) { x.fillStyle = "#1f6f3a"; x.beginPath(); x.ellipse(cp[0], cp[1], cp[2], cp[3], 0, 0, 6.3); x.fill(); });
        x.fillStyle = "#2b8a3e"; [[540, 24, 120, 40], [760, 24, 120, 40]].forEach(function (cp) { x.beginPath(); x.ellipse(cp[0], cp[1], cp[2], cp[3], 0, 0, 6.3); x.fill(); });
        casitaArbol(x);
        // escalera de pegas en el tronco
        x.strokeStyle = "#e8c49a"; x.lineCap = "round"; for (var q = 360; q < 690; q += 34) { x.lineWidth = 10; x.strokeStyle = "#3a2410"; x.beginPath(); x.moveTo(606, q); x.lineTo(674, q); x.stroke(); x.lineWidth = 6; x.strokeStyle = "#c98f4a"; x.beginPath(); x.moveTo(606, q); x.lineTo(674, q); x.stroke(); }
        // suelo húmedo del bosque
        x.fillStyle = degradado(x, 0, 500, 0, H, [[0, "#6fa83f"], [1, "#35722a"]]); x.beginPath(); x.moveTo(0, 520); x.quadraticCurveTo(300, 484, 640, 512); x.quadraticCurveTo(980, 490, 1280, 516); x.lineTo(1280, H); x.lineTo(0, H); x.fill();
        x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(0, 512, W, 4);
        briznas(x, r, 50, 0, 540, W, 710, "rgba(10,70,20,0.5)");
        // charcos con reflejo, hongos chicos, helechos, caracolito de piedra
        charco(x, 130, 690, 90, 20); charco(x, 1170, 704, 100, 18); charco(x, 640, 716, 120, 12);
        hongoPintado(x, 222, 700, 0.55, "#b197fc", "#fff"); hongoPintado(x, 1070, 706, 0.6, "#ff8787", "#fff");
        helecho(x, 40, 640, 0.9); helecho(x, 1240, 700, 0.9);
        piedras(x, 330, 505, 0.8);
        vineta(x, 0.3, "6,30,24");
        return c;
    }

    // nivel 4: bosque de troncos al atardecer
    var NIDO = { x: 640, y: 336 };
    function zarza(x, cx, base, dir) {
        x.lineCap = "round";
        for (var k = 0; k < 6; k++) {
            var a = -Math.PI / 2 - dir * (0.4 + k * 0.22), len = 120 + k * 26, ex = cx + Math.cos(a) * len * dir * -1, ey = base + Math.sin(a) * len * 0.55;
            ex = cx + dir * len * (0.5 + k * 0.1); ey = base - 60 - k * 14 + Math.sin(k) * 24;
            x.strokeStyle = "#3b1d2a"; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, base); x.quadraticCurveTo(cx + dir * len * 0.3, base - 80 - k * 6, ex, ey); x.stroke();
            x.fillStyle = "#7a2d4a"; for (var s = 1; s < 5; s++) { var u = s / 5; x.beginPath(); x.moveTo(lerp(cx, ex, u), lerp(base, ey, u) - 6); x.lineTo(lerp(cx, ex, u) + 4, lerp(base, ey, u) - 14); x.lineTo(lerp(cx, ex, u) + 7, lerp(base, ey, u) - 5); x.fill(); }
            x.fillStyle = "#9c36b5"; x.beginPath(); x.arc(ex, ey, 7, 0, 6.3); x.fill(); x.fillStyle = "#e599f7"; x.beginPath(); x.arc(ex - 2, ey - 2, 2.4, 0, 6.3); x.fill();
        }
        x.fillStyle = "#2a1020"; x.beginPath(); x.ellipse(cx, base + 4, 80, 20, 0, 0, 6.3); x.fill();
    }
    function buhoDormido(x, cx, base) {
        sombraSuelo(x, cx, base + 2, 34, 6, 0.4);
        x.fillStyle = "#6d4c41"; x.beginPath(); x.ellipse(cx, base - 36, 30, 38, 0, 0, 6.3); x.fill();
        x.fillStyle = "#d7ccc8"; x.beginPath(); x.ellipse(cx, base - 26, 18, 24, 0, 0, 6.3); x.fill();
        x.fillStyle = "#4e342e"; x.beginPath(); x.moveTo(cx - 24, base - 60); x.lineTo(cx - 12, base - 76); x.lineTo(cx - 6, base - 62); x.fill(); x.beginPath(); x.moveTo(cx + 24, base - 60); x.lineTo(cx + 12, base - 76); x.lineTo(cx + 6, base - 62); x.fill();
        x.strokeStyle = "#2b1b17"; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.arc(cx - 11, base - 54, 7, 0.2, Math.PI - 0.2); x.stroke(); x.beginPath(); x.arc(cx + 11, base - 54, 7, 0.2, Math.PI - 0.2); x.stroke();
        x.fillStyle = "#ffa94d"; x.beginPath(); x.moveTo(cx - 4, base - 48); x.lineTo(cx + 4, base - 48); x.lineTo(cx, base - 40); x.fill();
    }
    function nidoPintado(x) {
        sombraSuelo(x, NIDO.x, NIDO.y + 22, 270, 16, 0.4);
        x.fillStyle = degradado(x, 0, NIDO.y - 40, 0, NIDO.y + 52, [[0, "#9a6b3a"], [1, "#4f3318"]]);
        x.beginPath(); x.ellipse(NIDO.x, NIDO.y, 252, 52, 0, 0, 6.3); x.fill();
        var r = azar(5);
        for (var k = 0; k < 110; k++) {
            var a = r() * 6.283, d = 0.55 + r() * 0.45, px = NIDO.x + Math.cos(a) * 250 * d, py = NIDO.y + Math.sin(a) * 50 * d, an = r() * 3;
            x.strokeStyle = ["#7a4a1c", "#c28a4a", "#5c3a1a", "#e0b070"][k % 4]; x.lineWidth = 2.5 + r() * 2; x.lineCap = "round";
            x.beginPath(); x.moveTo(px - Math.cos(an) * 26, py - Math.sin(an) * 8); x.lineTo(px + Math.cos(an) * 26, py + Math.sin(an) * 8); x.stroke();
        }
        x.fillStyle = "rgba(20,10,0,0.45)"; x.beginPath(); x.ellipse(NIDO.x, NIDO.y - 8, 196, 24, 0, 0, 6.3); x.fill();
    }
    function fondoAtardecer() {
        var c = lienzo(W, H), x = c.getContext("2d"), r = azar(79);
        x.fillStyle = degradado(x, 0, 0, 0, 560, [[0, "#3b2a6b"], [0.35, "#a8467a"], [0.7, "#ff8a5c"], [1, "#ffcf70"]]); x.fillRect(0, 0, W, 560);
        for (var s = 0; s < 60; s++) { x.fillStyle = "rgba(255,255,255," + (0.15 + r() * 0.5) + ")"; x.beginPath(); x.arc(r() * W, r() * 180, 0.6 + r() * 1.2, 0, 6.3); x.fill(); }
        // nubes alargadas
        [[260, 140, 280, 18], [900, 190, 360, 22], [560, 280, 220, 14]].forEach(function (n) { x.fillStyle = "rgba(255,180,160,0.45)"; x.beginPath(); x.ellipse(n[0], n[1], n[2], n[3], 0, 0, 6.3); x.fill(); x.fillStyle = "rgba(255,220,190,0.35)"; x.beginPath(); x.ellipse(n[0] + 30, n[1] - 5, n[2] * 0.7, n[3] * 0.6, 0, 0, 6.3); x.fill(); });
        // sol bajo
        var sol = x.createRadialGradient(1010, 470, 20, 1010, 470, 320); sol.addColorStop(0, "rgba(255,240,170,0.95)"); sol.addColorStop(0.35, "rgba(255,170,90,0.5)"); sol.addColorStop(1, "rgba(255,120,80,0)");
        x.fillStyle = sol; x.fillRect(660, 150, 620, 500);
        x.fillStyle = "#fff0a8"; x.beginPath(); x.arc(1010, 480, 84, 0, 6.3); x.fill();
        // siluetas de bosque lejano
        x.fillStyle = "#6a2f5c"; x.beginPath(); x.moveTo(0, 520); for (var b = 0; b <= 32; b++) x.lineTo(b * 40, 470 + ((b * 53) % 40) - Math.sin(b * 0.7) * 16); x.lineTo(W, 520); x.fill();
        [[90, 520, 14, 190], [300, 524, 12, 140], [470, 520, 14, 170], [840, 522, 12, 150], [1180, 520, 16, 200]].forEach(function (a) { arbolPlano(x, a[0], a[1], a[2], a[3], ["#4b1f4e", "#5e2a60"]); });
        // suelo del bosque
        x.fillStyle = degradado(x, 0, 520, 0, H, [[0, "#4a2f3f"], [1, "#1d1220"]]); x.fillRect(0, 520, W, H - 520);
        x.fillStyle = "rgba(255,170,90,0.14)"; x.beginPath(); x.ellipse(1010, 540, 380, 26, 0, 0, 6.3); x.fill();
        // rama gruesa de un lado a otro y el nido grande
        x.lineCap = "round";
        [[22, "#2a1a10"], [14, "#5c3a1a"], [6, "#8a5a2b"]].forEach(function (ln) { x.strokeStyle = ln[1]; x.lineWidth = ln[0] * 2; x.beginPath(); x.moveTo(-20, 368); x.quadraticCurveTo(640, 396, 1300, 364); x.stroke(); });
        nidoPintado(x);
        buhoDormido(x, 1120, 358);
        // hojas colgando de la rama
        for (var h = 0; h < 14; h++) { var hx = 40 + h * 90 + r() * 30, hy = 368 + Math.sin(hx * 0.004) * 12; x.fillStyle = ["#e8590c", "#f08c00", "#c2410c", "#d9480f"][h % 4]; x.beginPath(); x.ellipse(hx, hy + 14, 7, 14, r() - 0.5, 0, 6.3); x.fill(); }
        // zarzas, helechos oscuros, piedras y hongos (utilería)
        zarza(x, 60, 716, 1); zarza(x, 1230, 716, -1);
        hongoPintado(x, 1160, 690, 0.7, "#9c36b5", "#f3d9fa"); hongoPintado(x, 140, 560, 0.55, "#d9480f", "#ffd8a8");
        piedras(x, 1048, 706, 0.8);
        vineta(x, 0.4, "20,6,30");
        return c;
    }
    var FONDO = { tocar2: fondoClaro, sacudir: fondoArbol, resorte: fondoHongos, picotear: fondoAtardecer };


    // ------------------------------------------------------------------ la escena

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "cofre-bosque" }); }
    Escena.prototype = Object.create(Phaser.Scene.prototype);
    Escena.prototype.constructor = Escena;
    var P = Escena.prototype;

    var NO_PROPS = { targets: 1, duration: 1, ease: 1, delay: 1, yoyo: 1, repeat: 1, onComplete: 1, onUpdate: 1, hold: 1, repeatDelay: 1 };

    /** Tween como Promise; si la pestaña se oculta y el tween no corre, un plazo lo termina en su valor final. */
    P.tw = function (c) {
        var self = this, fin = c.onComplete, hecho = false;
        var obj = Array.isArray(c.targets) ? c.targets : [c.targets];
        var ini = obj.map(function (o) { var k = {}; Object.keys(c).forEach(function (p) { if (!NO_PROPS[p] && o) k[p] = o[p]; }); return k; });
        return new Promise(function (resolve) {
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Bosque] tween", e); } } resolve(); };
            c.onComplete = terminar;
            var t = self.tweens.add(c);
            var plazo = (Number(c.duration) || 0) * (c.yoyo ? 2 : 1) * ((c.repeat || 0) + 1) + (Number(c.delay) || 0) + (Number(c.hold) || 0) + 700;
            setTimeout(function () {
                if (hecho) return;
                try { t.remove(); } catch (e) { /* ya terminó */ }
                obj.forEach(function (o, i) {
                    if (!o || (o.active === false && o.scene === undefined)) return;
                    Object.keys(c).forEach(function (p) { if (NO_PROPS[p]) return; try { if (c.yoyo) o[p] = ini[i][p]; else if (typeof c[p] === "number") o[p] = c[p]; } catch (e) { /* destruido */ } });
                });
                if (c.onUpdate) { try { c.onUpdate(); } catch (e) { /* nada */ } }
                terminar();
            }, plazo);
        });
    };
    P.anim = function (ms, paso, ease) {
        var d = { p: 0 };
        return this.tw({ targets: d, p: 1, duration: ms, ease: ease || "Sine.easeInOut", onUpdate: function () { paso(d.p); } }).then(function () { paso(1); });
    };
    P.img = function (key, x, y, s) { var im = this.add.image(x, y, key); im.setScale((s == null ? 1 : s) / kz(key)); return im; };
    P.texto = function (x, y, txt, tam, color, borde) {
        return this.add.text(x, y, txt, {
            fontFamily: FUENTE, fontSize: tam + "px", fontStyle: "bold", color: color || "#ffffff", align: "center",
            stroke: borde || "#4c2a85", strokeThickness: Math.max(3, Math.round(tam / 6))
        }).setOrigin(0.5);
    };
    P.lienzoTex = function (key, canvas) { if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas); return key; };
    P.cosa = function (o) { this.cosas.push(o); return o; };

    P.create = function () {
        escena = this;
        var self = this;
        G.claves().forEach(function (k) { if (!self.textures.exists(k)) self.textures.addCanvas(k, G.lienzo(k)); });
        this.t = 0;
        this.estado = "inicio";
        this.entradaOn = false;
        this.ocupado = false;
        this.demoCancel = false;
        this.ayudaAuto = true;
        this.pausado = false;
        this.tQuieto = 0;
        this.parts = [];
        this.objs = [];
        this.cosas = [];
        this.puntero = null;
        this.hover = null;
        this.mec = null;
        this.M = {};
        this.reto = null;
        this.cof = null;
        this.resueltos = 0;
        this.latidoTk = 0;
        this.despierta = null;
        this.pico = null;
        this.cp = null;
        Object.keys(FONDO).forEach(function (k) { self.lienzoTex("fondo-" + k, FONDO[k]()); });
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-tocar2").setOrigin(0, 0).setDepth(0);
        this.gAmb = this.add.graphics().setDepth(1);
        this.amb = {};
        this.gBase = this.add.graphics().setDepth(4);
        this.gLlavin = this.add.graphics().setDepth(15);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        this.luz = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(44).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0x120a2a).setDepth(95).setAlpha(0);
        this.barra = this.img("brillo", -200, H / 2, 1).setDepth(96).setAlpha(0);
        this.barra.setDisplaySize(260, 900);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("pointerupoutside", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        var soltarTodo = function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id); };
        window.addEventListener("blur", soltarTodo);
        document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });

        if (espera) { var rs = espera; espera = null; rs(true); }
    };

    // ------------------------------------------------------------------ partículas y efectos comunes

    P.chispas = function (x, y, n, key, colores, op) {
        op = op || {};
        for (var i = 0; i < n; i++) {
            var a = op.ang != null ? op.ang + (Math.random() - 0.5) * (op.abre || 1) : Math.random() * Math.PI * 2;
            var v = (op.vel || 200) * (0.4 + Math.random() * 0.8);
            var im = this.img(key || "chispa", x, y, (op.s || 0.4) * (0.6 + Math.random() * 0.8)).setDepth(op.depth || 60).setTint(colores[i % colores.length]);
            if (op.add) im.setBlendMode(Phaser.BlendModes.ADD);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (op.sube || 0), g: op.g == null ? 300 : op.g, t: 0, vida: (op.vida || 0.9) * (0.7 + Math.random() * 0.6), giro: (Math.random() - 0.5) * (op.giro == null ? 8 : op.giro), confeti: !!op.confeti });
        }
    };
    P.onda = function (x, y, color, s) {
        var im = this.img("aro", x, y, 0.2).setDepth(58).setTint(color).setAlpha(0.9);
        return this.tw({ targets: im, scale: (s || 1.4) / kz("aro"), alpha: 0, duration: 650, ease: "Sine.easeOut", onComplete: function () { im.destroy(); } });
    };
    P.sacudir = function (obj, ms, fuerza) {
        var x0 = obj.x, y0 = obj.y, self = this;
        return this.anim(ms || 450, function (p) { var k = (1 - p) * (fuerza || 7); obj.x = x0 + (Math.random() - 0.5) * 2 * k; obj.y = y0 + (Math.random() - 0.5) * k * 0.5; }, "Linear")
            .then(function () { obj.x = x0; obj.y = y0; return self; });
    };
    P.destello = function (color, a) {
        var self = this;
        this.luz.setFillStyle(color || 0xffffff).setAlpha(0);
        return this.tw({ targets: this.luz, alpha: a || 0.3, duration: 220, ease: "Sine.easeOut" }).then(function () { return self.tw({ targets: self.luz, alpha: 0, duration: 700 }); });
    };
    P.barrerBrillo = function (x, y, ancho) {
        var b = this.img("brillo", x - (ancho || 50), y, 0.6).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
        return this.tw({ targets: b, x: x + (ancho || 50) + 10, alpha: 0, duration: 460, onComplete: function () { b.destroy(); } });
    };
    /** Burbujita de texto sobre un punto («¡Miau!»). */
    P.globito = function (x, y, txt) {
        var t = this.texto(x, y, txt, 40, "#fff3bf", "#e67700").setDepth(82).setAlpha(0).setScale(0.5);
        this.tw({ targets: t, alpha: 1, scale: 1, y: y - 24, duration: 260, ease: "Back.easeOut" });
        setTimeout(function () { if (t.scene) t.destroy(); }, 1500);
    };
    /** Insignia (estrella con llave) que vuela al marcador o a (tx, ty). */
    P.insignia = function (x, y, tx, ty) {
        var im = this.img("insignia", x, y, 0.2).setDepth(88), self = this;
        sonar("medalla");
        return this.tw({ targets: im, scale: 0.8 / kz("insignia"), duration: 300, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: im, x: tx == null ? L.marcador.x : tx, y: ty == null ? L.marcador.y : ty, scale: 0.34 / kz("insignia"), alpha: tx == null ? 0.2 : 1, duration: 650, delay: 350, ease: "Sine.easeIn" }); })
            .then(function () { if (tx == null) im.destroy(); else self.cosa(im); });
    };
    P.insigniaPractica = function (x, y) {
        var im = this.cosa(this.img("insignia", x, y, 0.2).setDepth(88).setAlpha(0.9)), self = this;
        return this.tw({ targets: im, scale: 0.7 / kz("insignia"), duration: 300, ease: "Back.easeOut" }).then(function () { return self.tw({ targets: im, alpha: 0, y: y - 40, duration: 700, delay: 300 }); });
    };

    // ------------------------------------------------------------------ el cofre mágico, las gemas, el altavoz y Llavín

    P.montarCofre = function () {
        var self = this, K = L.cofre;
        var caja = this.img("cofre-caja", 0, 0, 1).setOrigin(0.5, 1);
        var tapaImg = this.img("cofre-tapa", 0, 0, 1).setOrigin(0.5, 1);
        var gemas = [];
        K.gemas.forEach(function (g) {
            var base = self.img("gema-neutra", g[0], g[1], 0.58), p = self.img("punto", g[0], g[1], 0.38);
            gemas.push({ base: base, pic: p, bx: g[0], by: g[1], estado: "neutra" });
        });
        var tapa = this.add.container(0, K.tapaY, [tapaImg].concat(gemas.reduce(function (a, g) { return a.concat([g.base, g.pic]); }, [])));
        var brillo = this.img("resplandor", 0, (K.boca.y - K.y) / (K.s || 1), 2.6).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(0xffe066);
        var grupo = this.cosa(this.add.container(K.x, K.y, [brillo, caja, tapa]).setDepth(10).setScale(K.s || 1));
        var altavoz = this.cosa(this.img("altavoz", K.altavoz.x, K.altavoz.y, 0.85).setDepth(12));
        var llavin = this.cosa(this.img("llavin", K.llavin.x, K.llavin.y, K.escalaLlavin).setDepth(14));
        this.cof = { grupo: grupo, caja: caja, tapa: tapa, tapaImg: tapaImg, gemas: gemas, brillo: brillo, altavoz: altavoz, llavin: llavin, llBase: { x: K.llavin.x, y: K.llavin.y }, esconde: 0, abre: 0, mira: null, miraHasta: 0, pulso: 0 };
        this.M = { lamp: null, fiesta: 0 };
        if ((NIV[this.mec] || {}).perma) { this.cof.tapa.y = K.tapaY - 66; this.cof.tapa.angle = -5; this.cof.abre = 0.3; }
    };
    /** Altura de reposo de la tapa: más arriba si el cofre del nivel está siempre abierto. */
    P.tapaBase = function () { return L.cofre.tapaY - ((NIV[this.mec] || {}).perma ? 66 : 0); };

    /** Pictogramas de las 2 pistas en las gemas. */
    P.pintarPistas = function (pistas) {
        var self = this;
        this.cof.gemas.forEach(function (g, k) {
            var key = "pic-" + pistas[k];
            if (!self.textures.exists(key)) key = "punto";
            g.pic.setTexture(key).setScale(0.38 / kz(key)).setAlpha(1);
            g.estado = "neutra";
        });
    };
    P.estadoGema = function (k, estado) {
        var g = this.cof.gemas[k];
        g.estado = estado;
        g.base.setTexture(estado === "verde" ? "gema-verde" : estado === "gris" ? "gema-gris" : estado === "ambar" ? "gema-ambar" : "gema-neutra");
        g.pic.setAlpha(estado === "gris" ? 0.4 : 1);
    };
    P.resetGemas = function () {
        var self = this;
        if (!this.cof) return;
        this.cof.gemas.forEach(function (g, k) { self.estadoGema(k, "neutra"); g.base.setScale(0.58 / kz("gema-neutra")); g.base.x = g.bx; g.pic.x = g.bx; });
    };
    /** Una gema late (escala y destello ámbar); `color` deja ese color al terminar. */
    P.pulsarGema = function (k, tras) {
        var self = this, g = this.cof && this.cof.gemas[k];
        if (!g) return Promise.resolve();
        var s0 = 0.58 / kz("gema-neutra"), s1 = s0 * 1.35, previo = g.estado;
        this.estadoGema(k, "ambar");
        this.chispas(this.cof.grupo.x + (this.cof.tapa.x + g.bx) * (L.cofre.s || 1), this.cof.grupo.y + (this.cof.tapa.y + g.by) * (L.cofre.s || 1), 4, "chispa", ORO, { vel: 90, g: 0, vida: 0.45, s: 0.28, add: true });
        return this.tw({ targets: g.base, scale: s1, duration: 140, yoyo: true, ease: "Sine.easeOut" }).then(function () { self.estadoGema(k, tras || previo); g.base.setScale(s0); });
    };
    /** Las 2 gemas laten una tras otra mientras dura `hasta` (la voz de Zoe): mínimo tres latidos. */
    P.latir = function (hasta) {
        var self = this, tk = ++this.latidoTk, fin = false;
        if (!this.cof) return;
        Promise.resolve(hasta).then(function () { fin = true; }, function () { fin = true; });
        sonar("altavoz");
        (function paso(n) {
            if (tk !== self.latidoTk || !self.cof || n > 14 || (fin && n >= 3)) return;
            if (self.cof.gemas[n % 2].estado === "neutra") { sonar("tic"); self.pulsarGema(n % 2); }
            sleep(760).then(function () { paso(n + 1); });
        })(0);
    };
    P.estadoDedo = function () { return this.puntero ? { x: this.puntero.x, y: this.puntero.y } : this.dedoLibre; };
    /** Llavín mira hacia un punto un rato. */
    P.llavinMira = function (x, y, ms) { if (!this.cof) return; this.cof.mira = { x: x, y: y }; this.cof.miraHasta = this.t + (ms || 1800) / 1000; };
    P.llavinEsconde = function () {
        var self = this, c = this.cof;
        if (!c) return Promise.resolve();
        sonar("llavin", false);
        var d = { v: c.esconde };
        return this.tw({ targets: d, v: 1, duration: 260, ease: "Back.easeIn", onUpdate: function () { c.esconde = d.v; } })
            .then(function () { return sleep(1100); })
            .then(function () { return self.tw({ targets: d, v: 0, duration: 380, ease: "Back.easeOut", onUpdate: function () { c.esconde = d.v; } }); });
    };
    P.llavinGira = function () {
        var self = this, c = this.cof;
        if (!c) return Promise.resolve();
        sonar("llavin", true);
        var y0 = c.llBase.y;
        return Promise.all([
            this.tw({ targets: c.llavin, angle: 360, duration: 900, ease: "Sine.easeInOut" }).then(function () { c.llavin.setAngle(0); }),
            this.tw({ targets: c.llBase, y: y0 - 50, duration: 220, yoyo: true, repeat: 1, ease: "Sine.easeOut" }).then(function () { c.llBase.y = y0; })
        ]);
    };
    /** Dibuja las pupilas de Llavín (miran a la tarjeta tocada o al dedo), el aro del imán y las ondas del cofre. */
    P.dibujarCofre = function (dt) {
        var c = this.cof, g = this.gLlavin, t = this.t, M = this.M;
        g.clear();
        if (!c) return;
        var K = L.cofre;
        // el cofre tiembla un poco en reposo (más fuerte de vez en cuando)
        var ratito = Math.pow(Math.max(0, Math.sin(t * 0.8)), 10), amp = M.abierto || c.abre > 0.05 ? 0 : 0.35 + ratito * 1.7;
        c.grupo.angle = Math.sin(t * 26) * amp * (0.7 + 0.3 * Math.sin(t * 3));
        c.grupo.x = K.x + Math.sin(t * 31 + 1) * amp * 1.2;
        // brillo de la boca cuando se abre
        c.brillo.setAlpha(clamp(c.abre, 0, 1) * (0.75 + 0.2 * Math.sin(t * 8)));
        // altavoz flotante
        var tocado = (this.M.ayudaAltavoz || 0) > 0;
        if (tocado) this.M.ayudaAltavoz -= dt;
        var salto = tocado ? Math.abs(Math.sin(t * 7)) * 10 : 0;
        c.altavoz.y = K.altavoz.y + Math.sin(t * 2.2) * 5 - salto;
        c.altavoz.setScale((0.85 + (tocado ? 0.05 * Math.sin(t * 14) : 0)) / kz("altavoz"));
        // Llavín: flota, mira y se esconde
        var sc = K.escalaLlavin;
        c.llavin.x = c.llBase.x;
        c.llavin.y = c.llBase.y + Math.sin(t * 2.6) * 4 + c.esconde * 110;
        c.llavin.setScale(sc * (1 - c.esconde * 0.35) / kz("llavin"));
        var obj = (c.mira && this.t < c.miraHasta) ? c.mira : this.puntero || null;
        var ang = c.llavin.rotation, k = c.llavin.scaleX * kz("llavin");
        [[65, 50], [95, 50]].forEach(function (e) {
            var ox = (e[0] - 80) * k, oy = (e[1] - 80) * k, ca = Math.cos(ang), sa = Math.sin(ang);
            var ex = c.llavin.x + ox * ca - oy * sa, ey = c.llavin.y + ox * sa + oy * ca;
            var dx = 0, dy = 3 * k;
            if (obj) { var d = dist(obj.x, obj.y, ex, ey) || 1; dx = (obj.x - ex) / d * 4.5 * k; dy = (obj.y - ey) / d * 5.5 * k; }
            g.fillStyle(0x2b1406, 1); g.fillCircle(ex + dx, ey + dy, 6 * k);
            g.fillStyle(0xffffff, 1); g.fillCircle(ex + dx - 2 * k, ey + dy - 2 * k, 2 * k);
        });
        // aro del imán de la cerradura mientras se arrastra una tarjeta
        var p = this.puntero, f = this.gFx, NN = NIV[this.mec];
        f.clear();
        if (NN && NN.fx) NN.fx.call(this, f, t);
        if (p && p.arr && p.tarjeta) {
            var cerca = p.cerca, pulso = 1 + Math.sin(t * 9) * 0.06;
            f.lineStyle(cerca ? 9 : 5, cerca ? 0x69db7c : 0xffe066, cerca ? 0.95 : 0.6); f.strokeCircle(K.lock.x, K.lock.y, (cerca ? 58 : 50) * pulso);
            if (cerca) { f.fillStyle(0x69db7c, 0.2); f.fillCircle(K.lock.x, K.lock.y, 84 * pulso); }
            else { f.lineStyle(3, 0xffe066, 0.28); f.strokeCircle(K.lock.x, K.lock.y, L.iman); }
        }
        // rayos de luz que salen del cofre abierto
        if (c.abre > ((NIV[this.mec] || {}).perma ? 0.5 : 0.05)) {
            for (var r = 0; r < 9; r++) {
                var a = -Math.PI / 2 + (r - 4) * 0.28 + Math.sin(t * 1.4 + r) * 0.05;
                f.fillStyle(0xfff3bf, 0.16 * c.abre);
                f.fillTriangle(K.boca.x, K.boca.y, K.boca.x + Math.cos(a - 0.06) * 520, K.boca.y + Math.sin(a - 0.06) * 520, K.boca.x + Math.cos(a + 0.06) * 520, K.boca.y + Math.sin(a + 0.06) * 520);
            }
        }
        var hv = this.hover;
        if (hv && hv.vivo && !this.ocupado && !this.puntero) { f.lineStyle(6, 0xffe066, 0.8); if (this.mec === "tocar2") f.strokeRoundedRect(hv.cont.x - 94, hv.cont.y - 94, 188, 188, 30); else f.strokeCircle(hv.cont.x, hv.cont.y + (L.tarjetas.cy || 0), 88); }
    };

    /** Abre la tapa con un brillo (si el cofre está siempre abierto solo se enciende la luz); devuelve una promesa. */
    P.abrirTapa = function () {
        var c = this.cof, self = this, perma = (NIV[this.mec] || {}).perma, d = { v: c.abre };
        sonar("cofreAbre");
        return Promise.all([
            perma ? Promise.resolve() : this.tw({ targets: c.tapa, y: L.cofre.tapaY - 66, angle: -5, duration: 520, ease: "Back.easeOut" }),
            this.tw({ targets: d, v: 1, duration: 520, onUpdate: function () { c.abre = d.v; } })
        ]).then(function () { self.chispas(L.cofre.boca.x, L.cofre.boca.y, 22, "estrellita", ORO, { vel: 360, g: 260, vida: 1.3, s: 0.5, ang: -Math.PI / 2, abre: 1.6, add: true }); });
    };
    P.cerrarTapa = function () {
        var c = this.cof, perma = (NIV[this.mec] || {}).perma, base = perma ? 0.3 : 0, d = { v: c.abre };
        sonar("cofreCierra");
        return Promise.all([
            perma ? Promise.resolve() : this.tw({ targets: c.tapa, y: L.cofre.tapaY, angle: 0, duration: 420, ease: "Sine.easeIn" }),
            this.tw({ targets: d, v: base, duration: 420, onUpdate: function () { c.abre = d.v; } })
        ]).then(function () { c.abre = base; });
    };

    // ------------------------------------------------------------------ tarjetas (las 4 opciones)

    P.crearTarjeta = function (id, x, y) {
        var N = NIV[this.mec];
        if (N && N.crear) return N.crear.call(this, id, x, y);
        var key = this.textures.exists("obj-" + id) ? "obj-" + id : "punto";
        var som = this.img("sombra", 0, 92, 0.85).setAlpha(0.5);
        var bg = this.img("tarjeta", 0, 0, 1);
        var im = this.img(key, 0, -2, L.tarjetas.escalaObj);
        var c = this.add.container(x, y, [som, bg, im]).setDepth(30);
        var o = { id: id, cont: c, bg: bg, im: im, imS: im.scaleX, som: som, x0: x, y0: y, vivo: true, hecho: false, enCofre: false };
        this.objs.push(o);
        return o;
    };
    P.quitarObj = function (o) { if (!o) return; o.vivo = false; if (o.cont) o.cont.destroy(); this.objs = this.objs.filter(function (k) { return k !== o; }); };
    P.objEn = function (x, y) {
        var mejor = null, d0 = 1e9, T = L.tarjetas, m = T.mitad + 6, mY = (T.mitadY || T.mitad) + 6, cy = T.cy || 0;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.enCofre) return;
            var dx = Math.abs(x - o.cont.x), dy = Math.abs(y - (o.cont.y + cy));
            if (dx < m && dy < mY && dx + dy < d0) { d0 = dx + dy; mejor = o; }
        });
        return mejor;
    };
    P.entranObjs = function (lista) {
        var self = this, d = L.tarjetas.entra == null ? 150 : L.tarjetas.entra;
        return Promise.all(lista.map(function (o, i) {
            var y0 = o.cont.y; o.cont.y = y0 + d; o.cont.setAlpha(0);
            return sleep(i * 130).then(function () { sonar("aparece"); return self.tw({ targets: o.cont, y: y0, alpha: 1, duration: 560, ease: "Back.easeOut" }); }).then(function () { o.listo = true; });
        }));
    };
    /** Partículas del material al tocar una tarjeta. */
    P.particulasDe = function (id, x, y, n, fuerza) {
        var a = animDe(id), k = fuerza || 1;
        if (a === "suave" || a === "blando") this.chispas(x, y, n, "pelusa", PELUSAS, { vel: 70 * k, g: -30, vida: 1.1, s: 0.5, giro: 3 });
        else if (a === "liso") this.chispas(x, y, Math.ceil(n / 2) + 1, "chispa", [0xffffff, 0xe7f5ff, 0xfff3bf], { vel: 110 * k, g: 0, vida: 0.5, s: 0.36, add: true });
        else this.chispas(x, y, n + 2, "grano", GRANOS, { vel: 140 * k, g: 320, vida: 0.7, s: 0.9 });
    };
    /** Explorar: la imagen del objeto hace el gesto de su textura y suena; la tarjeta no se mueve. */
    P.explorar = function (o) {
        var self = this, im = o.im, s = o.imS, x = o.cont.x, y = o.cont.y + (o.imY0 || 0), a = animDe(o.id), f = ficha(o.id);
        sonar(f.sonido || "aparece");
        this.llavinMira(x, y, 1800);
        this.particulasDe(o.id, x, y - 30, 6);
        var y0 = o.imY0 == null ? -2 : o.imY0;
        var fin = function () { im.setScale(s); im.setAngle(0); im.y = y0; im.x = 0; return self; };
        if (a === "suave") return this.tw({ targets: im, scaleY: s * 0.82, scaleX: s * 1.1, duration: 140, yoyo: true, repeat: 1, ease: "Sine.easeOut" }).then(fin);
        if (a === "blando") return this.tw({ targets: im, scaleY: s * 0.7, scaleX: s * 1.16, duration: 170, yoyo: true, repeat: 1, ease: "Sine.easeOut" }).then(fin);
        if (a === "liso") { this.barrerBrillo(x, y, 60); return this.tw({ targets: im, y: y0 - 14, duration: 110, yoyo: true, ease: "Sine.easeOut" }).then(fin); }
        if (a === "rugoso") return this.tw({ targets: im, angle: 5, duration: 55, yoyo: true, repeat: 3 }).then(fin);
        return this.tw({ targets: im, x: 5, duration: 40, yoyo: true, repeat: 5 }).then(fin);
    };
    P.devolver = function (o) {
        o.cont.setDepth(30);
        o.som.setAlpha(0.5);
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: 1, angle: 0, duration: 280, ease: "Back.easeOut" });
    };

    // ------------------------------------------------------------------ resultado: comprobar las gemas, abrir o no el cofre

    P.evaluarOpcion = function (id) { return R.evaluar(this.reto, id, S.cfg); };
    function colorDe(ev) { return ev.resultado === "acierto" ? VERDE : ev.resultado === "casi" ? AMARILLO : NARANJA; }
    P.lamparaColor = function (ev) {
        this.M.lamp = { col: colorDe(ev), t: 2.8 };
        if (ev.resultado === "casi") sonar("luzAmarilla"); else if (ev.resultado !== "acierto") sonar("ups"); else sonar("luzVerde");
    };
    /** Revisa las 2 gemas una por una (tic): verde si cumple, gris y temblando si no. */
    P.comprobarGemas = function (ev) {
        var self = this, p = Promise.resolve();
        [0, 1].forEach(function (k) {
            p = p.then(function () { return sleep(330); }).then(function () {
                if (!self.cof) return;
                sonar("tic");
                return self.pulsarGema(k, "ambar").then(function () {
                    if (!self.cof) return;
                    var g = self.cof.gemas[k], x0 = g.bx;
                    if (ev.cumple[k]) {
                        self.estadoGema(k, "verde"); sonar("gemaOk");
                        self.chispas(self.cof.grupo.x + g.bx * (L.cofre.s || 1), self.cof.grupo.y + (self.cof.tapa.y + g.by) * (L.cofre.s || 1), 5, "chispa", [0x8ce99a, 0xffffff], { vel: 100, g: 0, vida: 0.5, s: 0.3, add: true });
                        return sleep(120);
                    }
                    self.estadoGema(k, "gris"); sonar("gemaNo");
                    return self.tw({ targets: [g.base, g.pic], x: x0 + 6, duration: 45, yoyo: true, repeat: 4 }).then(function () { g.base.x = x0; g.pic.x = x0; });
                });
            });
        });
        return p.then(function () { return sleep(350); });
    };

    /** Reacción propia del objeto al quedar «casi»: los animales hacen su sonido; los demás repiten su gesto. */
    P.reaccion = function (id, vol) {
        var self = this, f = ficha(id), r = f.reaccion, x = vol.x, y = vol.y, s = vol.scaleX;
        var texto = { miau: "¡Miau!", pio: "¡Pío, pío!", bee: "¡Beee!", croar: "¡Cruá!" }[r];
        sonar(r || f.sonido || "aparece");
        if (texto) this.globito(x, y - 90, texto);
        this.particulasDe(id, x, y, 5);
        return this.tw({ targets: vol, y: y - 40, angle: 8, scaleX: s * 1.08, scaleY: s * 1.08, duration: 200, yoyo: true, repeat: 1, ease: "Sine.easeOut" }).then(function () { vol.setAngle(0).setScale(s); vol.setPosition(x, y); void self; });
    };

    /** La jugada: la tarjeta suelta su objeto, que vuela a la cerradura; se revisan las gemas y viene el resultado. */
    P.elegir = function (o, demo) {
        var self = this, K = L.cofre, M = this.M;
        this.ocupado = true;
        o.enCofre = true;
        sonar("soltar");
        var ev = this.evaluarOpcion(o.id);
        var vol = this.cosa(this.img("obj-" + o.id, o.cont.x, o.cont.y - 2, L.tarjetas.escalaObj * (o.cont.scaleX || 1)).setDepth(65));
        o.im.setVisible(false);
        o.cont.setAlpha(0.5);
        this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: 1, duration: 260, ease: "Sine.easeOut" }).then(function () { o.cont.setDepth(30); });
        var s0 = vol.scaleX;
        return this.tw({ targets: vol, x: K.lock.x, y: K.lock.y + 10, scaleX: s0 * 0.62, scaleY: s0 * 0.62, duration: 420, ease: "Sine.easeInOut" })
            .then(function () { sonar("agarrar"); return self.resultado(o, vol, ev, demo); });
    };
    /** Con el objeto ya en el cofre (cualquier nivel): se revisan las gemas y viene el resultado; en error el objeto vuelve a su sitio. */
    P.resultado = function (o, vol, ev, demo) {
        var self = this, N = NIV[this.mec] || {};
        if (!ev || !ev.cumple) { this.ocupado = false; if (vol) this.quitarVol(vol); return Promise.resolve(); }
        return this.comprobarGemas(ev).then(function () {
            self.lamparaColor(ev);
            if (ev.resultado === "acierto") {
                if (demo) emitir("demoAcierto");
                if (N.alAcierto) N.alAcierto.call(self, o);
                var anim = self.animAcierto(o, vol, demo);
                if (!demo) self.jugo(o.id, anim, ev);
                return anim.then(function () { self.ocupado = false; });
            }
            var fin = ev.resultado === "casi" ? self.animCasi(o, vol) : self.animLejano(o, vol, ev);
            if (!demo) self.jugo(o.id, null, ev);
            return fin.then(function () { return (N.regreso || self.volverObjeto).call(self, o, vol); }).then(function () { self.ocupado = false; });
        });
    };
    P.jugo = function (id, anim, ev) {
        ev = ev || this.evaluarOpcion(id);
        if (ev.resultado === "acierto") {
            this.resueltos++;
            S.hallados[S.a].push(this.reto.objeto);
            emitir("correcto", { id: id, objeto: this.reto.objeto, anim: anim, completo: this.resueltos >= 4 });
        } else emitir("incorrecto", { id: id, tipo: ev.resultado, reto: this.reto, cumple: ev.cumple });
        return ev.resultado;
    };
    P.animCasi = function (o, vol) {
        var self = this, K = L.cofre;
        this.destello(0xfff3bf, 0.16);
        this.llavinEsconde();
        this.tw({ targets: this.cof.tapa, y: this.tapaBase() - 10, duration: 90, yoyo: true, repeat: 1 });
        return this.reaccion(o.id, vol).then(function () { return sleep(500); });
    };
    /** Objeto «suave» (tono grave, pelusa) u «otra» textura (toc-toc, virutas): luz naranja y el cofre se sacude. */
    P.animLejano = function (o, vol, ev) {
        var K = L.cofre, suave = ev && ev.resultado === "suave";
        sonar(suave ? "graveSuave" : "toctoc");
        this.llavinEsconde();
        this.destello(0xff922b, 0.14);
        if (suave) this.chispas(K.lock.x, K.lock.y, 6, "pelusa", PELUSAS, { vel: 70, g: -20, vida: 1.1, s: 0.5, giro: 3 });
        else this.chispas(K.lock.x, K.lock.y, 5, "grano", GRANOS, { vel: 90, g: 280, vida: 0.6, s: 0.6 });
        var g = this.cof.grupo;
        return this.anim(520, function (p) { var k = (1 - p) * (suave ? 2.4 : 4); g.angle = Math.sin(p * 40) * k; g.x = K.x + Math.sin(p * 46) * k * 1.4; }, "Linear")
            .then(function () { g.angle = 0; g.x = K.x; return sleep(300); });
    };
    /** El objeto vuelve a su tarjeta y las gemas se apagan para reintentar con las mismas opciones. */
    P.volverObjeto = function (o, vol) {
        var self = this;
        sonar("regreso");
        var s1 = L.tarjetas.escalaObj;
        return this.tw({ targets: vol, x: o.x0, y: o.y0 - 2, scaleX: s1, scaleY: s1, duration: 480, ease: "Sine.easeInOut" }).then(function () {
            vol.destroy();
            self.cosas = self.cosas.filter(function (k) { return k !== vol; });
            if (!o.vivo) return;
            o.im.setVisible(true);
            o.cont.setAlpha(1);
            o.enCofre = false;
            self.resetGemas();
        });
    };
    /** Acierto: el cofre se abre con brillo, el objeto sale de un salto con cascabeles y aparece la insignia. */
    P.animAcierto = function (o, vol, demo) {
        var self = this, K = L.cofre, M = this.M, s0 = vol.scaleX;
        M.abierto = true;
        o.hecho = true;
        this.llavinGira();
        this.destello(0xd3f9d8, 0.3);
        return this.abrirTapa().then(function () {
            sonar("crocyay"); setTimeout(function () { if (escena) sonar("pio"); }, 500);
            self.chispas(K.boca.x, K.boca.y, 26, "chispa", CONFETI, { vel: 380, g: 380, vida: 1.6, s: 0.5, ang: -Math.PI / 2, abre: 2, confeti: false });
            self.chispas(K.boca.x, K.boca.y, 14, "hoja", HOJAS, { vel: 300, g: 260, vida: 1.8, s: 0.55, ang: -Math.PI / 2, abre: 1.8, giro: 5, depth: 66 });
            vol.setPosition(K.boca.x, K.boca.y + 10);
            // salto: sube por encima de la tapa y cae delante del cofre
            return self.anim(900, function (t) {
                vol.x = K.boca.x + Math.sin(t * Math.PI * 2) * 30 * (1 - t); vol.y = lerp(K.boca.y, K.cae, t) - Math.sin(t * Math.PI) * 230 * (K.s || 1);
                vol.setScale(lerp(s0 * 0.62, s0 * 1.35, Math.sin(Math.min(1, t * 1.4) * Math.PI / 2)));
                vol.angle = Math.sin(t * Math.PI * 2) * 14;
            }, "Linear");
        }).then(function () {
            vol.setAngle(0);
            self.onda(K.boca.x, K.cae, VERDE, 2.6);
            return self.anim(520, function (t) { var u = Math.sin(t * Math.PI * 3) * (1 - t); vol.setScale(s0 * 1.35 * (1 + 0.1 * u), s0 * 1.35 * (1 - 0.12 * u)); }, "Linear");
        }).then(function () {
            return demo ? self.insigniaPractica(K.boca.x, K.insignia - 10) : self.insignia(K.boca.x, K.insignia);
        }).then(function () { return sleep(200); }).then(function () {
            return Promise.all([self.tw({ targets: vol, scale: 0.02, alpha: 0, duration: 320 }), self.cerrarTapa()]);
        }).then(function () { vol.destroy(); self.cosas = self.cosas.filter(function (k) { return k !== vol; }); M.abierto = false; });
    };


    // ------------------------------------------------------------------ niveles: objetos, gestos y viaje al cofre

    var HONGO_COLS = [[0xe03131, 0xa61e1e], [0xf76707, 0xc2410c], [0x9c36b5, 0x6f1d86], [0x1c7ed6, 0x0b4f8a]];
    var TRONCO_COLS = [[0x7a5230, 0x4a2f15], [0x8a6238, 0x58381c], [0x6d4a2a, 0x3f2812], [0x80593a, 0x4d3019]];

    function claveObj(sc, id) { return sc.textures.exists("obj-" + id) ? "obj-" + id : "punto"; }
    function nuevoObj(sc, id, x, y, hijos, im, imY0, extra) {
        var c = sc.add.container(x, y, hijos).setDepth(30);
        var o = { id: id, cont: c, bg: null, im: im, imS: im.scaleX, imY0: imY0, som: hijos[0], x0: x, y0: y, vivo: true, hecho: false, enCofre: false, k: sc.objs.length };
        Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
        sc.objs.push(o);
        return o;
    }
    P.quitarVol = function (vol) { if (vol && vol.scene) vol.destroy(); this.cosas = this.cosas.filter(function (k) { return k !== vol; }); };
    /** Mueve `sp` de `a` a `b` por un arco (sube `alto` píxeles en el medio); opcionalmente cambia la escala y gira. */
    P.arco = function (sp, a, b, alto, ms, e0, e1, giro) {
        return this.anim(ms, function (p) {
            sp.x = lerp(a.x, b.x, p); sp.y = lerp(a.y, b.y, p) - Math.sin(p * Math.PI) * alto;
            if (e0 != null) sp.setScale(lerp(e0, e1, p));
            if (giro) sp.angle = Math.sin(p * Math.PI) * giro;
        }, "Sine.easeInOut").then(function () { if (giro) sp.angle = 0; });
    };

    /** El objeto sale de su soporte hacia la cerradura del cofre (cae o va en arco) y allí se evalúa. */
    P.viajeAlCofre = function (o, demo, tipo, alto) {
        var self = this, K = L.cofre, ev = this.evaluarOpcion(o.id);
        var a = { x: o.cont.x, y: o.cont.y + (o.imY0 || 0) }, b = { x: K.lock.x, y: K.lock.y + 10 };
        var vol = this.cosa(this.img("obj-" + o.id, a.x, a.y, L.tarjetas.escalaObj).setDepth(65));
        var s0 = vol.scaleX;
        o.im.setVisible(false);
        sonar("soltar");
        var mov = tipo === "caida"
            ? this.anim(640, function (p) { vol.x = lerp(a.x, b.x, p) + Math.sin(p * Math.PI * 3) * 10 * (1 - p); vol.y = lerp(a.y, b.y, p * p); vol.setScale(lerp(s0, s0 * 0.62, p)); vol.angle = Math.sin(p * Math.PI * 2) * 16 * (1 - p); }, "Linear")
            : this.arco(vol, a, b, alto || 150, 800, s0, s0 * 0.62, 16);
        return mov.then(function () { vol.setAngle(0); sonar("agarrar"); return self.resultado(o, vol, ev, demo); });
    };
    /** Error: el objeto vuelve de un salto a su soporte. */
    P.vueltaDeSalto = function (o, vol, conArco) {
        var self = this, s1 = L.tarjetas.escalaObj / kz("obj-" + o.id), b = { x: o.cont.x, y: o.cont.y + (o.imY0 || 0) };
        sonar("regreso");
        var mov = conArco ? this.arco(vol, { x: vol.x, y: vol.y }, b, 120, 760, vol.scaleX, s1, -12)
            : this.tw({ targets: vol, x: b.x, y: b.y, scaleX: s1, scaleY: s1, duration: 440, ease: "Sine.easeInOut" });
        return mov.then(function () { self.quitarVol(vol); if (o.vivo) o.im.setVisible(true); });
    };

    // ---- nivel 1: tocar la tarjeta (se despierta) y tocar la cerradura (se envía) ----------------------------------------

    NIV.tocar2.tick = function (dt) {
        var self = this;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.enCofre || !o.listo) return;
            var on = o === self.despierta ? 1 : 0;
            o.alza = lerp(o.alza || 0, on, Math.min(1, dt * 10));
            o.cont.y = o.y0 - 30 * o.alza + Math.sin(self.t * 6 + o.k) * 1.8 * o.alza;
            o.cont.setScale(1 + 0.07 * o.alza);
            o.cont.angle = Math.sin(self.t * 2.2 + o.k) * (0.5 + 2.4 * o.alza);
        });
    };
    NIV.tocar2.fx = function (g, t) {
        var o = this.despierta, K = L.cofre;
        if (!o || !o.vivo || o.enCofre) return;
        var r = 98 + Math.sin(t * 7) * 4;
        g.lineStyle(7, 0xffe066, 0.9); g.strokeRoundedRect(o.cont.x - r, o.cont.y - r, r * 2, r * 2, 32);
        g.lineStyle(3, 0xffffff, 0.45); g.strokeRoundedRect(o.cont.x - r - 9, o.cont.y - r - 9, r * 2 + 18, r * 2 + 18, 38);
        g.lineStyle(6, 0x69db7c, 0.7 + 0.2 * Math.sin(t * 8)); g.strokeCircle(K.lock.x, K.lock.y, 48 + Math.sin(t * 8) * 5);
    };
    P.despertar = function (o) {
        this.despierta = o;
        sonar("despierta");
        this.onda(o.cont.x, o.cont.y, 0xffe066, 1.3);
        this.llavinMira(o.cont.x, o.cont.y, 1800);
        return this.explorar(o);
    };
    P.enviarDespierta = function (demo) {
        var o = this.despierta;
        if (!o || !o.vivo) return Promise.resolve();
        this.despierta = null; o.alza = 0;
        return this.elegir(o, demo);
    };
    P.cofreSuave = function () {
        var g = this.cof && this.cof.grupo;
        if (!g) return Promise.resolve();
        sonar("toc");
        this.llavinMira(L.cofre.lock.x, L.cofre.lock.y, 1200);
        return this.anim(380, function (p) { g.angle = Math.sin(p * 30) * (1 - p) * 2.6; }, "Linear").then(function () { g.angle = 0; });
    };
    var GESTOS = {};
    GESTOS.tocar2 = {
        bajar: function (x, y, p) { var o = this.objEn(x, y); p.tarjeta = o; p.activo = true; if (o) this.llavinMira(o.cont.x, o.cont.y, 1500); },
        mover: function () { },
        subir: function (x, y, p) {
            if (p.mov >= 16) return;
            var o = this.objEn(p.x0, p.y0), K = L.cofre;
            if (o && o.vivo && !o.enCofre) { if (this.despierta === o) return; return this.despertar(o); }
            if (dist(p.x0, p.y0, K.lock.x, K.lock.y) < 86) return this.despierta && this.despierta.vivo ? this.enviarDespierta(p.demo) : this.cofreSuave();
        }
    };

    // ---- nivel 2: objetos colgados de las ramas; sacudir de lado a lado --------------------------------------------------

    NIV.sacudir.crear = function (id, x, y) {
        var bal = this.add.container(0, 0), soga = this.add.graphics();
        soga.lineStyle(7, 0x4a3015, 1); soga.lineBetween(0, 0, 0, SOGA - 84);
        soga.lineStyle(3, 0xd6b27a, 1); soga.lineBetween(0, 0, 0, SOGA - 84);
        soga.fillStyle(0x4a3015, 1); soga.fillCircle(0, 0, 8); soga.fillStyle(0xd6b27a, 1); soga.fillCircle(0, 0, 4);
        var bg = this.img("tarjeta", 0, SOGA, 1);
        var im = this.img(claveObj(this, id), 0, SOGA - 2, L.tarjetas.escalaObj);
        bal.add([soga, bg, im]);
        return nuevoObj(this, id, x, y, [bal], im, SOGA - 2, { tipo: "colgante", bal: bal, bg: bg, fase: Math.random() * 6, agita: 0, cambios: 0 });
    };
    NIV.sacudir.tick = function (dt) {
        var self = this, g = Number(S.juego.sacudirGiros) || 3;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "colgante") return;
            o.agita = Math.max(0, o.agita - dt * 1.5);
            o.fase += dt * (1.4 + o.agita * 9);
            var sac = clamp(o.cambios / g, 0, 1);
            o.bal.angle = Math.sin(o.fase) * (1.3 + o.agita * (5 + 12 * sac));
            if (o.agita > 0.45 && Math.random() < dt * 5) self.chispas(o.cont.x + (Math.random() - 0.5) * 60, o.cont.y + 6, 1, "hoja", HOJAS, { vel: 30, g: 150, vida: 1.7, s: 0.36, depth: 31, giro: 5 });
        });
    };
    /** Tras la sacudida el objeto se suelta de la tarjeta y cae al cofre abierto. */
    P.soltarCae = function (o, demo) {
        this.ocupado = true; o.enCofre = true; o.agita = 0;
        sonar("caer");
        this.chispas(o.cont.x, o.cont.y + SOGA * 0.6, 8, "hoja", HOJAS, { vel: 120, g: 200, vida: 1.4, s: 0.4, depth: 31, giro: 6 });
        o.cont.setAlpha(0.6);
        return this.viajeAlCofre(o, demo, "caida");
    };
    NIV.sacudir.alAcierto = function (o) { this.tw({ targets: o.cont, alpha: 0, y: o.cont.y - 40, duration: 700, delay: 300, ease: "Sine.easeIn" }); };
    NIV.sacudir.regreso = function (o, vol) {
        var self = this;
        return this.vueltaDeSalto(o, vol, false).then(function () { o.cont.setAlpha(1); o.cambios = 0; o.enCofre = false; self.resetGemas(); });
    };
    GESTOS.sacudir = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y);
            p.tarjeta = o; p.activo = !!o; p.dir = 0; p.tramo = 0; p.cambios = 0; p.lx = x;
            if (o) this.llavinMira(o.cont.x, o.cont.y + SOGA, 1500);
        },
        mover: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo || o.enCofre || p.hecho) return;
            var dx = x - p.lx; p.lx = x;
            if (!dx) return;
            var J = S.juego, minimo = Number(J.sacudirTramoPx) || 18, giros = Number(J.sacudirGiros) || 3, d = dx > 0 ? 1 : -1;
            if (p.mov > 8) o.agita = 1;
            if (p.dir === 0) { p.dir = d; p.tramo = Math.abs(dx); }
            else if (d === p.dir) p.tramo += Math.abs(dx);
            else if (p.tramo >= minimo) { p.cambios++; p.dir = d; p.tramo = Math.abs(dx); o.cambios = p.cambios; sonar("rama", p.cambios); }
            if (p.cambios >= giros) { p.hecho = true; this.soltarCae(o, p.demo); }
        },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo || p.hecho || o.enCofre) return;
            if (p.mov < 14) return this.explorar(o);
            o.cambios = 0;
        }
    };

    // ---- nivel 3: hongos-trampolín; jalar hacia abajo y soltar ------------------------------------------------------------

    function dibujarHongo(o, hv) {
        var g = o.gh, c = o.col, capY = -14 + 48 * hv, an = 1 + 0.2 * hv, al = 1 - 0.28 * hv, w = 24 * (1 + 0.28 * hv);
        g.clear();
        g.fillStyle(0xeadfc2, 1); g.fillRoundedRect(-w, capY, w * 2, 66 - capY, 10);
        g.fillStyle(0xc9b88a, 0.55); g.fillRect(w * 0.35, capY + 6, w * 0.45, 58 - capY);
        g.fillStyle(c[1], 1); g.fillEllipse(0, capY + 12, 150 * an, 30 * al);
        g.fillStyle(c[0], 1); g.fillEllipse(0, capY - 6, 154 * an, 70 * al);
        g.fillStyle(0xffffff, 0.35); g.fillEllipse(-34 * an, capY - 24 * al, 40 * an, 12 * al);
        g.fillStyle(0xffffff, 0.92);
        [[-48, -8, 9], [-10, -22, 11], [36, -12, 10], [58, 2, 6], [14, 0, 6]].forEach(function (m) { g.fillEllipse(m[0] * an, capY + m[1] * al, m[2] * 2 * an, m[2] * 1.6 * al); });
    }
    NIV.resorte.crear = function (id, x, y) {
        var som = this.img("sombra", 0, 62, 1.0).setAlpha(0.45), gh = this.add.graphics();
        var im = this.img(claveObj(this, id), 0, -92, L.tarjetas.escalaObj);
        var cuerpo = this.add.container(0, 0, [im]);
        var o = nuevoObj(this, id, x, y, [som, gh, cuerpo], im, -92, { tipo: "hongo", gh: gh, cuerpo: cuerpo, hund: 0, col: HONGO_COLS[this.objs.length % 4] });
        dibujarHongo(o, 0);
        return o;
    };
    NIV.resorte.tick = function () {
        var t = this.t;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "hongo") return;
            var hv = o.hund + (o.enCofre ? 0 : 0.022 * Math.sin(t * 2.2 + o.k));
            dibujarHongo(o, hv);
            o.cuerpo.y = 46 * hv;
        });
    };
    P.rebotarHongo = function (o, fuerte) {
        var self = this;
        return this.tw({ targets: o, hund: fuerte ? -0.4 : -0.12, duration: 110, ease: "Quad.easeOut" })
            .then(function () { return self.tw({ targets: o, hund: 0, duration: 800, ease: "Elastic.easeOut" }); });
    };
    P.lanzarHongo = function (o, demo) {
        var self = this, K = L.cofre, ev = this.evaluarOpcion(o.id);
        this.ocupado = true; o.enCofre = true;
        sonar("boing");
        this.llavinMira(o.cont.x, o.cont.y - 120, 2000);
        var a = { x: o.cont.x, y: o.cont.y + o.imY0 + 46 * o.hund };
        var vol = this.cosa(this.img("obj-" + o.id, a.x, a.y, L.tarjetas.escalaObj).setDepth(65)), vs = vol.scaleX;
        o.im.setVisible(false);
        this.M.lanzo = { x: o.cont.x, t: 1.2 };
        this.chispas(o.cont.x, o.cont.y - 50, 10, "pelusa", [0xffffff, 0xd0ebff, 0xfff3bf], { vel: 160, g: 120, vida: 0.9, s: 0.5 });
        this.rebotarHongo(o, true);
        return this.arco(vol, a, { x: K.lock.x, y: K.lock.y + 10 }, 170, 820, vs, vs * 0.62, 18).then(function () { sonar("agarrar"); return self.resultado(o, vol, ev, demo); });
    };
    NIV.resorte.alAcierto = function (o) { this.chispas(o.cont.x, o.cont.y - 60, 12, "flor", FLORES, { vel: 150, g: 160, vida: 1.2, s: 0.45, ang: -Math.PI / 2, abre: 2 }); };
    NIV.resorte.regreso = function (o, vol) {
        var self = this, s1 = L.tarjetas.escalaObj / kz("obj-" + o.id);
        sonar("regreso");
        return this.arco(vol, { x: vol.x, y: vol.y }, { x: o.cont.x, y: o.cont.y + o.imY0 }, 140, 780, vol.scaleX, s1, -14).then(function () {
            self.quitarVol(vol);
            if (o.vivo) o.im.setVisible(true);
            sonar("resorte");
            o.hund = 0.35;
            return self.rebotarHongo(o, false);
        }).then(function () { o.enCofre = false; self.resetGemas(); });
    };
    GESTOS.resorte = {
        bajar: function (x, y, p) { var o = this.objEn(x, y); p.tarjeta = o; p.activo = !!o; if (o) this.llavinMira(o.cont.x, o.cont.y - 100, 1500); },
        mover: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo || o.enCofre) return;
            var mx = Number(S.juego.resorteMaxPx) || 90, dy = Math.max(0, y - p.y0);
            o.hund = clamp(dy / mx, 0, 1);
            if (dy > 12 && !p.crujio) { p.crujio = true; sonar("resorte"); }
        },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo || o.enCofre) return;
            var mn = Number(S.juego.resorteMinPx) || 60;
            if (p.mov < 14) { o.hund = 0; return this.explorar(o); }
            if (y - p.y0 >= mn) return this.lanzarHongo(o, p.demo);
            return this.rebotarHongo(o, false);
        }
    };

    // ---- nivel 4: objetos en el hueco de un tronco; el carpintero los lleva tras 3 toques seguidos -------------------------

    function dibujarTronco(g, c) {
        g.fillStyle(0x000000, 0.22); g.fillEllipse(0, 168, 176, 18);
        g.fillStyle(c[1], 1); g.fillRoundedRect(-66, -118, 132, 288, 22);
        g.fillStyle(c[0], 1); g.fillRoundedRect(-60, -118, 104, 288, 20);
        g.lineStyle(3, c[1], 0.65);
        for (var i = 0; i < 4; i++) g.lineBetween(-46 + i * 26, -96, -50 + i * 26, 150);
        g.fillStyle(0xe0b070, 1); g.fillEllipse(0, -118, 132, 26);
        g.lineStyle(2.5, 0x9c6a30, 0.8); g.strokeEllipse(0, -118, 96, 18); g.strokeEllipse(0, -118, 56, 10);
        g.fillStyle(0x2a160a, 1); g.fillEllipse(0, 4, 114, 132);
        g.fillStyle(0x0f0703, 1); g.fillEllipse(0, -4, 100, 112);
        g.fillStyle(0x5c940d, 0.9); g.fillEllipse(-52, 146, 40, 14);
    }
    NIV.picotear.crear = function (id, x, y) {
        var c = TRONCO_COLS[this.objs.length % 4];
        var som = this.img("sombra", 0, 168, 1.3).setAlpha(0.4), gt = this.add.graphics(), gl = this.add.graphics();
        dibujarTronco(gt, c);
        gl.lineStyle(9, c[1], 1); gl.strokeEllipse(0, 4, 118, 136);
        gl.lineStyle(3, 0x1a0e06, 0.7); gl.strokeEllipse(0, 4, 108, 126);
        var im = this.img(claveObj(this, id), 0, 8, L.tarjetas.escalaObj);
        return nuevoObj(this, id, x, y, [som, gt, im, gl], im, 8, { tipo: "tronco", tiembla: 0 });
    };
    function dibujarCp(g, c, t) {
        var d = c.dir, x = c.x, y = c.y + (c.espera ? Math.sin(t * 7) * 4 : 0), vuela = c.vuela || c.espera;
        var f = Math.sin(t * (vuela ? 34 : 6)), pica = c.pica || 0;
        g.fillStyle(0x1a1a1a, 1); g.fillTriangle(x - d * 16, y + 4, x - d * 46, y + 24, x - d * 28, y - 4);
        g.fillStyle(0x2b2b2b, 1); g.fillEllipse(x, y + 8, 46, 36);
        g.fillStyle(0xf8f9fa, 1); g.fillEllipse(x + d * 4, y + 14, 24, 22);
        g.fillStyle(0xe03131, 1); g.fillEllipse(x - d * 6, y + 26, 16, 8);
        g.fillStyle(0x111111, 1); g.fillEllipse(x - d * 4, y + 4 - (vuela ? f * 12 : 0), 32, 12 + (vuela ? Math.abs(f) * 14 : 4));
        g.fillStyle(0xffffff, 0.9); g.fillCircle(x - d * 10, y + 2 - (vuela ? f * 12 : 0), 2.4); g.fillCircle(x - d * 2, y + 4 - (vuela ? f * 12 : 0), 2.4);
        var hx = x + d * (22 + pica * 10), hy = y - 8 + pica * 10;
        g.fillStyle(0x2b2b2b, 1); g.fillCircle(hx, hy, 16);
        g.fillStyle(0xe03131, 1); g.fillTriangle(hx - d * 2, hy - 14, hx - d * 18, hy - 12, hx - d * 4, hy - 30);
        g.fillStyle(0xf8f9fa, 1); g.fillCircle(hx + d * 2, hy + 3, 9);
        g.fillStyle(0xffffff, 1); g.fillCircle(hx + d * 5, hy - 3, 5.4);
        g.fillStyle(0x111111, 1); g.fillCircle(hx + d * 6.5, hy - 3, 2.6);
        g.fillStyle(0xffd43b, 1); g.fillTriangle(hx + d * 12, hy - 5, hx + d * 12, hy + 6, hx + d * 36, hy + 1);
    }
    NIV.picotear.tick = function (dt) {
        var self = this, ven = Number(S.juego.picoVentanaMs) || 2500, cp = this.cp;
        if (this.pico && !this.ocupado && Date.now() - this.pico.t > ven) this.pico = null;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "tronco") return;
            o.tiembla = Math.max(0, o.tiembla - dt * 4);
            o.cont.angle = Math.sin(self.t * 70) * o.tiembla * 2.2;
        });
        if (cp && cp.vol) { cp.vol.x = cp.x + cp.dir * 36; cp.vol.y = cp.y + 12; }
    };
    NIV.picotear.fx = function (g, t) {
        var self = this, pico = this.pico;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.tipo !== "tronco" || !o.listo || o.enCofre) return;
            var n = pico && pico.id === o.id ? pico.n : 0;
            for (var k = 0; k < 3; k++) {
                var px = o.cont.x + (k - 1) * 30, py = o.cont.y - 140;
                g.fillStyle(0x000000, 0.3); g.fillCircle(px, py + 2, 11);
                if (k < n) { g.fillStyle(0xffd43b, 1); g.fillCircle(px, py, 10); g.fillStyle(0xffffff, 0.7); g.fillCircle(px - 3, py - 3, 3); }
                else { g.lineStyle(3, 0xffffff, 0.55); g.strokeCircle(px, py, 9.5); }
            }
        });
        if (this.cp) dibujarCp(g, this.cp, t);
        void self;
    };
    P.cpVuela = function (x, y, ms, alto) {
        var cp = this.cp, ax = cp.x, ay = cp.y;
        if (Math.abs(x - ax) > 4) cp.dir = x > ax ? 1 : -1;
        cp.vuela = true; cp.espera = false;
        sonar("aleteo");
        return this.anim(ms, function (p) { cp.x = lerp(ax, x, p); cp.y = lerp(ay, y, p) - Math.sin(p * Math.PI) * (alto || 60); }, "Sine.easeInOut").then(function () { cp.vuela = false; });
    };
    P.cpSale = function () {
        var self = this, cp = this.cp;
        if (!cp) return Promise.resolve();
        cp.vol = null;
        return this.cpVuela(cp.side < 0 ? -140 : W + 140, 90, 1000, 80).then(function () { if (self.cp === cp) self.cp = null; });
    };
    /** Un toque más en el tronco `o`: tres seguidos llaman al carpintero. */
    P.picar = function (o, demo) {
        var J = S.juego, n = Number(J.picoToques) || 3, ven = Number(J.picoVentanaMs) || 2500, ahora = Date.now();
        if (this.pico && this.pico.id === o.id && ahora - this.pico.t <= ven) this.pico.n++; else this.pico = { id: o.id, n: 1, t: ahora };
        this.pico.t = ahora;
        o.tiembla = 1;
        sonar("picoteo");
        this.chispas(o.cont.x, o.cont.y - 80, 5, "grano", GRANOS, { vel: 130, g: 320, vida: 0.6, s: 0.7, depth: 60 });
        this.llavinMira(o.cont.x, o.cont.y, 1400);
        if (this.pico.n >= n) return this.llevarCp(o, demo);
        return Promise.resolve();
    };
    P.llevarCp = function (o, demo) {
        var self = this, K = L.cofre, ev = this.evaluarOpcion(o.id), side = o.cont.x < 640 ? -1 : 1;
        this.ocupado = true; o.enCofre = true;
        var cp = this.cp = { x: side < 0 ? -100 : W + 100, y: 170, dir: -side, side: side, vuela: false, espera: false, pica: 0, vol: null };
        var junto = { x: o.cont.x + side * 92, y: o.cont.y - 30 };
        return this.cpVuela(junto.x, junto.y, 850, 70).then(function () {
            cp.dir = -side;
            return self.anim(900, function (p) { cp.pica = Math.max(0, Math.sin(p * Math.PI * 6)); if (Math.abs(Math.sin(p * Math.PI * 6)) > 0.97) sonar("picoteo"); }, "Linear");
        }).then(function () {
            cp.pica = 0;
            var a = { x: o.cont.x, y: o.cont.y + o.imY0 };
            var vol = self.cosa(self.img("obj-" + o.id, a.x, a.y, L.tarjetas.escalaObj).setDepth(65)), vs = vol.scaleX;
            o.im.setVisible(false);
            sonar("agarrar");
            return self.anim(260, function (p) { vol.x = lerp(a.x, cp.x + cp.dir * 36, p); vol.y = lerp(a.y, cp.y + 12, p); vol.setScale(lerp(vs, vs * 0.9, p)); }, "Sine.easeOut").then(function () {
                cp.vol = vol;
                var dir = K.lock.x > cp.x ? 1 : -1;
                return self.cpVuela(K.lock.x - dir * 36, K.lock.y + 10 - 12, 950, 110).then(function () {
                    cp.vol = null; cp.espera = true;
                    vol.setPosition(K.lock.x, K.lock.y + 10).setScale(vs * 0.62);
                    self.pico = null;
                    return self.resultado(o, vol, ev, demo);
                });
            });
        });
    };
    NIV.picotear.alAcierto = function () { this.cpSale(); };
    NIV.picotear.regreso = function (o, vol) {
        var self = this, cp = this.cp, s1 = L.tarjetas.escalaObj / kz("obj-" + o.id);
        if (!cp) return this.vueltaDeSalto(o, vol, false).then(function () { o.enCofre = false; self.resetGemas(); });
        sonar("regreso");
        cp.vol = vol; cp.espera = false;
        var junto = { x: o.cont.x + cp.side * 92, y: o.cont.y - 30 };
        return this.cpVuela(junto.x, junto.y, 950, 100).then(function () {
            cp.vol = null;
            var b = { x: o.cont.x, y: o.cont.y + o.imY0 };
            return self.anim(300, function (p) { vol.x = lerp(vol.x, b.x, p); vol.y = lerp(vol.y, b.y, p); vol.setScale(lerp(vol.scaleX, s1, p)); }, "Sine.easeIn");
        }).then(function () {
            self.quitarVol(vol);
            if (o.vivo) o.im.setVisible(true);
            self.cpSale();
            o.enCofre = false; self.pico = null; self.resetGemas();
        });
    };
    GESTOS.picotear = {
        bajar: function (x, y, p) { var o = this.objEn(x, y); p.tarjeta = o; p.activo = !!o; },
        mover: function () { },
        subir: function (x, y, p) {
            var o = p.tarjeta;
            if (!o || !o.vivo || o.enCofre || p.mov >= 16) return;
            return this.picar(o, p.demo);
        }
    };

    /** Qué gesto del dedo usa cada nivel. */
    var MEC_GESTO = { tocar2: "tocar2", sacudir: "sacudir", resorte: "resorte", picotear: "picotear" };
    function gestoDe(mec) { return GESTOS[MEC_GESTO[mec] || "tocar2"]; }

    P.bajar = function (x, y, id, demo) {
        if ((!this.entradaOn && !demo) || this.pausado || (this.ocupado && !demo)) return;
        if (this.puntero) return;
        this.tQuieto = 0;
        // el altavoz repite la pista (no cuenta como jugada)
        if (!demo && this.cof && dist(x, y, L.cofre.altavoz.x, L.cofre.altavoz.y) < 52) {
            this.M.ayudaAltavoz = 0.6;
            emitir("altavoz");
            return;
        }
        this.puntero = { id: id, x0: x, y0: y, x: x, y: y, demo: !!demo, mov: 0, t0: Date.now(), pts: [{ x: x, y: y }] };
        var h = gestoDe(this.mec);
        if (h && h.bajar) h.bajar.call(this, x, y, this.puntero);
    };
    P.mover = function (x, y, id) {
        var p = this.puntero;
        this.dedoLibre = { x: x, y: y };
        if (!p) { this.hover = this.entradaOn && !this.ocupado && !this.pausado ? this.objEn(x, y) : null; return; }
        if (p.id !== id) return;
        p.mov += dist(x, y, p.x, p.y);
        p.x = x; p.y = y;
        this.tQuieto = 0;
        var h = gestoDe(this.mec);
        if (h && h.mover) h.mover.call(this, x, y, p);
    };
    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        var h = gestoDe(this.mec);
        if (h && h.subir) return h.subir.call(this, x, y, p);
    };

    function aura(g, M, col, fz, t) {
        var K = L.cofre;
        if (col) { g.fillStyle(col, 0.22 * fz); g.fillCircle(K.x, K.lock.y + 10, 230 + Math.sin(t * 6) * 8); g.fillStyle(col, 0.14 * fz); g.fillCircle(K.x, K.lock.y + 10, 330); }
        void M;
    }

    // ---- ayudas comunes de la capa viva ----------------------------------------------------------------------------------

    function luciernagas(g, A, t, dt, n, r, exc, col) {
        A.lu = A.lu || [];
        while (A.lu.length < n) A.lu.push({ x: r.x0 + Math.random() * (r.x1 - r.x0), y: r.y0 + Math.random() * (r.y1 - r.y0), ph: Math.random() * 6, v: 8 + Math.random() * 14 });
        var p = escena.puntero;
        A.lu.forEach(function (f) {
            f.ph += dt;
            f.x += Math.cos(f.ph * 0.9 + f.v) * f.v * dt * (1 + exc); f.y += Math.sin(f.ph * 1.3) * f.v * dt * 0.8;
            if (p && exc > 0.3) { f.x += (p.x - f.x) * dt * 0.4 * exc; f.y += (p.y - f.y) * dt * 0.4 * exc; }
            f.x = clamp(f.x, r.x0, r.x1); f.y = clamp(f.y, r.y0, r.y1);
            var a = 0.3 + 0.5 * Math.pow(Math.sin(f.ph * 3), 2);
            g.fillStyle(col, a * 0.3); g.fillCircle(f.x, f.y, 10);
            g.fillStyle(0xffffff, a); g.fillCircle(f.x, f.y, 2.6);
        });
    }
    function mariposa(g, x, y, s, t, c1, c2) {
        var a = 0.25 + 0.75 * Math.abs(Math.sin(t * 11));
        g.fillStyle(c1, 0.95); g.fillEllipse(x - 7 * s * a - 1, y - 4 * s, 14 * s * a, 17 * s); g.fillEllipse(x + 7 * s * a + 1, y - 4 * s, 14 * s * a, 17 * s);
        g.fillStyle(c2, 0.95); g.fillEllipse(x - 5 * s * a - 1, y + 5 * s, 10 * s * a, 11 * s); g.fillEllipse(x + 5 * s * a + 1, y + 5 * s, 10 * s * a, 11 * s);
        g.fillStyle(0x3b2a1a, 1); g.fillEllipse(x, y, 3.5 * s, 16 * s);
    }
    function vagar(b, dt, r, vel, exc) {
        if (b.tx == null || dist(b.x, b.y, b.tx, b.ty) < 14) { b.tx = r.x0 + Math.random() * (r.x1 - r.x0); b.ty = r.y0 + Math.random() * (r.y1 - r.y0); }
        var d = dist(b.x, b.y, b.tx, b.ty) || 1, v = vel * (1 + exc * 0.8);
        b.ph += dt * 6;
        b.x += (b.tx - b.x) / d * v * dt; b.y += (b.ty - b.y) / d * v * dt + Math.sin(b.ph) * 22 * dt;
    }
    function lluviaHojas(sc, dt, tasa, x0, x1, y) {
        if (Math.random() < dt * tasa) sc.chispas(x0 + Math.random() * (x1 - x0), y, 1, "hoja", HOJAS, { vel: 35, g: 28, vida: 12, s: 0.38, ang: Math.PI / 2, abre: 1.4, depth: 3, giro: 2, confeti: true });
    }
    function aveV(g, x, y, t, s, col) {
        var f = Math.sin(t * 9) * 7 * s;
        g.lineStyle(4 * s, col || 0x212529, 1); g.beginPath(); g.moveTo(x - 16 * s, y - f); g.lineTo(x, y); g.lineTo(x + 16 * s, y - f); g.strokePath();
    }
    function tinte(g, col, fz, alto) { if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, alto || 480); } }

    var AMB = {};

    // ---- nivel 1: el claro del bosque ---------------------------------------------------------------------------------------

    var FLORES_FRENTE = [[236, 694, 0xff8787], [338, 702, 0xffd43b], [912, 698, 0xffffff], [1008, 706, 0xda77f2], [1098, 692, 0x74c0fc]];
    AMB.tocar2 = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, self = this;
        aura(g, M, col, fz, t);
        RAYOS.forEach(function (q, k) {
            var a = (0.06 + 0.06 * Math.sin(t * 0.8 + k * 1.4)) * (1 + exc * 0.9);
            g.fillStyle(0xfff4b0, a);
            g.fillTriangle(q[0], 0, q[1], 0, q[3], 520); g.fillTriangle(q[0], 0, q[3], 520, q[2], 520);
        });
        luciernagas(g, A, t, dt, 16, { x0: 40, y0: 150, x1: 1240, y1: 640 }, exc, 0xfff3a0);
        A.mar = A.mar || [{ x: 200, y: 400, ph: 0, c: [0xff8787, 0xffd43b] }, { x: 1000, y: 300, ph: 3, c: [0x74c0fc, 0xffffff] }, { x: 640, y: 120, ph: 5, c: [0xda77f2, 0xffe066] }];
        A.mar.forEach(function (b) { vagar(b, dt, { x0: 60, y0: 120, x1: 1220, y1: 560 }, 60, exc); mariposa(g, b.x, b.y, 1.1, t + b.ph, b.c[0], b.c[1]); });
        // flores del primer plano: cabecean con el viento y se abren más con el dedo
        FLORES_FRENTE.forEach(function (f, k) {
            var s = Math.sin(t * 1.7 + k) * (4 + exc * 7), x = f[0], y = f[1], h = 40 + exc * 6;
            g.lineStyle(4, 0x2f9e44, 1); g.lineBetween(x, y + 20, x + s, y - h);
            g.fillStyle(f[2], 1); for (var q = 0; q < 6; q++) { var an = q * 1.047 + t * 0.3; g.fillCircle(x + s + Math.cos(an) * (9 + exc * 2), y - h + Math.sin(an) * (9 + exc * 2), 6.4); }
            g.fillStyle(0xffd43b, 1); g.fillCircle(x + s, y - h, 5.5);
            if (k === 1) { var ba = t * 3; g.fillStyle(0xffd43b, 1); g.fillEllipse(x + s + Math.cos(ba) * 26, y - h + Math.sin(ba * 1.3) * 14, 9, 7); g.fillStyle(0x212529, 1); g.fillRect(x + s + Math.cos(ba) * 26 - 1, y - h + Math.sin(ba * 1.3) * 14 - 3, 2, 6); }
        });
        lluviaHojas(this, dt, 0.6 + exc * 4, 200, 1080, -10);
        tinte(g, col, fz, 480);
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(200 + Math.random() * 880, -10, 1, Math.random() < 0.5 ? "flor" : "hoja", Math.random() < 0.5 ? FLORES : HOJAS, { vel: 40, g: 200, vida: 3, s: 0.4, ang: Math.PI / 2, abre: 1, depth: 3, confeti: true });
    };

    // ---- nivel 2: el árbol gigante de otoño ---------------------------------------------------------------------------------

    function conejo(g, x, y, t, asoma, salto) {
        var by = y + (1 - asoma) * 46 - salto;
        g.fillStyle(0xe9e2d0, 1); g.fillEllipse(x, by + 20, 44, 36);
        g.fillStyle(0xf1ece0, 1); g.fillCircle(x, by, 18);
        g.fillStyle(0xf1ece0, 1); g.fillEllipse(x - 8, by - 32 + Math.sin(t * 4) * 2, 10, 32); g.fillEllipse(x + 8, by - 32 - Math.sin(t * 4) * 2, 10, 32);
        g.fillStyle(0xffb3c1, 1); g.fillEllipse(x - 8, by - 32, 5, 22); g.fillEllipse(x + 8, by - 32, 5, 22);
        g.fillStyle(0x212529, 1); g.fillCircle(x - 6, by - 2, 2.4); g.fillCircle(x + 6, by - 2, 2.4);
        g.fillStyle(0xff8fa3, 1); g.fillCircle(x, by + 5, 3);
    }
    AMB.sacudir = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        aura(g, M, col, fz, t);
        // rayo de sol que respira y se agranda con el dedo
        var sol = 0.1 + 0.05 * Math.sin(t * 0.9) + exc * 0.05;
        g.fillStyle(0xfff0b0, sol); g.fillTriangle(1040, 330, 700, 0, 980, 0); g.fillTriangle(1040, 330, 1250, 0, 980, 0);
        lluviaHojas(this, dt, 1.4 + exc * 7, 80, 1200, -10);
        luciernagas(g, A, t, dt, 10, { x0: 60, y0: 200, x1: 1220, y1: 660 }, exc * 0.5, 0xffd8a0);
        // pájaro que cruza de vez en cuando
        A.tAve = A.tAve == null ? 4 : A.tAve - dt;
        if (!A.ave && A.tAve < 0) { var d = Math.random() < 0.5 ? 1 : -1; A.ave = { x: d > 0 ? -40 : W + 40, y: 180 + Math.random() * 120, d: d }; A.tAve = 8 + Math.random() * 6; }
        if (A.ave) { A.ave.x += A.ave.d * (150 + exc * 100) * dt; A.ave.y += Math.sin(t * 2) * 20 * dt; aveV(g, A.ave.x, A.ave.y, t, 1.3, 0x5c3a1a); if (A.ave.x < -60 || A.ave.x > W + 60) A.ave = null; }
        // el conejito de la madriguera asoma; si hay fiesta, sale a saltar
        A.tCon = A.tCon == null ? 3 : A.tCon - dt;
        if (A.tCon < 0) { A.conAs = A.conAs > 0.5 ? 0 : 1; A.tCon = A.conAs ? 2.8 : 5 + Math.random() * 3; }
        var quiere = (A.fiestaLocal > 0 || exc > 0.9) ? 1 : (A.conAs || 0);
        A.asoma = lerp(A.asoma || 0, quiere, Math.min(1, dt * 4));
        if (A.asoma > 0.03) conejo(g, 1000, 668, t, A.asoma, A.fiestaLocal > 0 ? Math.abs(Math.sin(t * 8)) * 34 : 0);
        tinte(g, col, fz, 520);
        if (A.fiestaLocal > 0 && Math.random() < 0.6) this.chispas(120 + Math.random() * 1040, -10, 1, "hoja", HOJAS, { vel: 50, g: 180, vida: 4, s: 0.42, ang: Math.PI / 2, abre: 1.2, depth: 3, giro: 4, confeti: true });
    };

    // ---- nivel 3: el bosque de hongos tras la lluvia -------------------------------------------------------------------------

    var DECOR = [[175, 676, 0.9, 0xe03131], [405, 690, 0.7, 0xf76707], [875, 694, 0.7, 0x9c36b5], [1068, 684, 0.85, 0x1c7ed6]];
    var CHARCOS = [[130, 690, 90], [1170, 704, 100], [640, 716, 120]];
    AMB.resorte = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        aura(g, M, col, fz, t);
        // el arcoíris brilla más con el dedo
        ["#fa5252", "#ff922b", "#ffd43b", "#69db7c", "#4dabf7", "#845ef7"].forEach(function (c, k) {
            var n = parseInt(c.slice(1), 16), a = 0.08 + 0.1 * Math.pow(Math.sin(t * 1.2 - k * 0.5), 2) + exc * 0.1;
            g.lineStyle(10, n, a); g.beginPath(); g.arc(ARCO.x, ARCO.y, ARCO.r - k * 12, Math.PI * 1.08, Math.PI * 1.92); g.strokePath();
        });
        // farolito de la casita
        g.fillStyle(0xffe066, 0.16 + 0.07 * Math.sin(t * 3)); g.fillCircle(490, 157, 46);
        // hongos chiquitos del fondo: rebotan cuando sale un objeto
        var lz = M.lanzo;
        if (lz) { lz.t -= dt; if (lz.t <= 0) M.lanzo = lz = null; }
        DECOR.forEach(function (d, k) {
            var reb = lz ? Math.max(0, lz.t / 1.2) * Math.sin((1.2 - lz.t) * 16 - Math.abs(d[0] - lz.x) * 0.012) : 0;
            var sw = Math.sin(t * 2.4 + k) * exc * 1.6, x = d[0], y = d[1] - reb * 16, s = d[2] * (1 + reb * 0.1), ch = 1 - reb * 0.12;
            g.fillStyle(0xeadfc2, 1); g.fillRoundedRect(x - 9 * s + sw, y - 28 * s, 18 * s, 30 * s, 6);
            g.fillStyle(d[3], 1); g.fillEllipse(x + sw, y - 32 * s, 66 * s, 38 * s * ch);
            g.fillStyle(0xffffff, 0.9); g.fillCircle(x - 12 * s + sw, y - 36 * s, 4.5 * s); g.fillCircle(x + 10 * s + sw, y - 40 * s, 5.5 * s);
        });
        // gotas que caen de las hojas a los charcos
        A.go = A.go || []; A.ri = A.ri || [];
        if (Math.random() < dt * (1.6 + exc * 3)) { var c = CHARCOS[Math.floor(Math.random() * 3)]; A.go.push({ x: c[0] + (Math.random() - 0.5) * c[2] * 0.7, y: 20 + Math.random() * 80, fin: c[1], v: 0 }); }
        for (var i = A.go.length - 1; i >= 0; i--) {
            var q = A.go[i]; q.v += 900 * dt; q.y += q.v * dt;
            g.fillStyle(0x9ad0f5, 0.9); g.fillEllipse(q.x, q.y, 5, 10);
            if (q.y >= q.fin) { A.ri.push({ x: q.x, y: q.fin, t: 0 }); sonar("gota"); A.go.splice(i, 1); }
        }
        for (var j = A.ri.length - 1; j >= 0; j--) {
            var r = A.ri[j]; r.t += dt;
            if (r.t > 0.9) { A.ri.splice(j, 1); continue; }
            g.lineStyle(2, 0xffffff, 0.7 * (1 - r.t / 0.9)); g.strokeEllipse(r.x, r.y, 10 + r.t * 70, 3 + r.t * 16);
        }
        luciernagas(g, A, t, dt, 14, { x0: 40, y0: 330, x1: 1240, y1: 690 }, exc, 0xc5f6fa);
        A.mar = A.mar || [{ x: 300, y: 450, ph: 1, c: [0xb197fc, 0xffffff] }, { x: 900, y: 420, ph: 4, c: [0xffd43b, 0xffa94d] }];
        A.mar.forEach(function (b) { vagar(b, dt, { x0: 60, y0: 330, x1: 1220, y1: 640 }, 55, exc); mariposa(g, b.x, b.y, 1.0, t + b.ph, b.c[0], b.c[1]); });
        tinte(g, col, fz, 520);
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(120 + Math.random() * 1040, -10, 1, Math.random() < 0.5 ? "flor" : "estrellita", Math.random() < 0.5 ? FLORES : ORO, { vel: 40, g: 200, vida: 3, s: 0.4, ang: Math.PI / 2, abre: 1, depth: 3, confeti: true });
    };

    // ---- nivel 4: el bosque de troncos al atardecer ---------------------------------------------------------------------------

    function zeta(g, x, y, s, a) { g.lineStyle(3 * s, 0xffffff, a); g.beginPath(); g.moveTo(x - 7 * s, y - 7 * s); g.lineTo(x + 7 * s, y - 7 * s); g.lineTo(x - 7 * s, y + 7 * s); g.lineTo(x + 7 * s, y + 7 * s); g.strokePath(); }
    AMB.picotear = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        aura(g, M, col, fz, t);
        if (!A.est) { var r = azar(3); A.est = []; for (var i = 0; i < 46; i++) A.est.push([r() * W, r() * 260, r() * 6, 1 + r() * 1.6]); }
        A.est.forEach(function (e) {
            var a = 0.25 + 0.6 * Math.pow(Math.sin(t * (1 + exc) * e[3] + e[2]), 2);
            g.fillStyle(0xffffff, a); g.fillCircle(e[0], e[1], 1.5 + a);
        });
        // el sol bajo late y las nubes alargadas pasan despacio
        g.fillStyle(0xffe08a, 0.09 + 0.05 * Math.sin(t * 1.1) + exc * 0.05); g.fillCircle(1010, 480, 150 + Math.sin(t * 1.1) * 8);
        A.nb = A.nb == null ? 0 : A.nb + dt * (14 + exc * 20);
        [[0, 150, 260], [520, 230, 200], [900, 110, 300]].forEach(function (n, k) {
            var x = ((n[0] + A.nb * (0.6 + k * 0.3)) % (W + 600)) - 300;
            g.fillStyle(0xffc2a0, 0.3); g.fillEllipse(x, n[1], n[2], 18); g.fillStyle(0xffe0c8, 0.22); g.fillEllipse(x + 20, n[1] - 5, n[2] * 0.7, 11);
        });
        // aves que cruzan
        A.tAve = A.tAve == null ? 3 : A.tAve - dt;
        if (!A.ave && A.tAve < 0) { var d = Math.random() < 0.5 ? 1 : -1; A.ave = { x: d > 0 ? -40 : W + 40, y: 120 + Math.random() * 150, d: d }; A.tAve = 7 + Math.random() * 5; }
        if (A.ave) { A.ave.x += A.ave.d * (140 + exc * 110) * dt; aveV(g, A.ave.x, A.ave.y + Math.sin(t * 2) * 10, t, 1.2, 0x2a1030); if (A.ave.x < -60 || A.ave.x > W + 60) A.ave = null; }
        // el búho de la rama duerme (zzz) y despierta con la fiesta o con el dedo
        var des = A.fiestaLocal > 0 || exc > 0.9;
        A.bu = lerp(A.bu || 0, des ? 1 : 0, Math.min(1, dt * 5));
        if (A.bu > 0.2) {
            [[1109, 304], [1131, 304]].forEach(function (e) {
                g.fillStyle(0xffd43b, A.bu); g.fillCircle(e[0], e[1], 8);
                g.fillStyle(0x111111, A.bu); g.fillCircle(e[0] + Math.sin(t * 2) * 2, e[1], 3.4);
            });
        } else {
            for (var z = 0; z < 3; z++) { var u = (t * 0.5 + z / 3) % 1; zeta(g, 1146 + u * 30, 290 - u * 70, 0.7 + u * 0.7, (1 - u) * 0.8); }
        }
        luciernagas(g, A, t, dt, 14, { x0: 40, y0: 300, x1: 1240, y1: 690 }, exc, 0xffd8a0);
        tinte(g, col, fz, 520);
        if (A.fiestaLocal > 0 && Math.random() < 0.5) this.chispas(120 + Math.random() * 1040, -10, 1, Math.random() < 0.5 ? "estrellita" : "hoja", Math.random() < 0.5 ? ORO : HOJAS, { vel: 40, g: 200, vida: 3, s: 0.4, ang: Math.PI / 2, abre: 1, depth: 3, confeti: true });
    };

    P.ambiente = function (dt) {
        var g = this.gAmb, M = this.M || {}, A = this.amb || (this.amb = {});
        g.clear();
        var l = M.lamp, col = l && l.t > 0 ? l.col : null, fz = col ? Math.min(1, l.t / 2) : 0;
        if (l && l !== A.lampVista) {
            A.lampVista = l; A.golpe = 1;
            if (l.col === VERDE) A.fiestaLocal = 2.6;
        }
        A.golpe = Math.max(0, (A.golpe || 0) - dt * 0.8);
        A.fiestaLocal = Math.max(0, (A.fiestaLocal || 0) - dt);
        A.toque = lerp(A.toque || 0, this.puntero && (this.puntero.arr || this.puntero.activo) ? 1 : 0, Math.min(1, dt * 4));
        var exc = Math.min(1.5, A.toque * 0.7 + (A.fiestaLocal > 0 ? 1 : 0) + ((M.fiesta || 0) ? 1 : 0));
        if (this.mec && AMB[this.mec]) AMB[this.mec].call(this, g, dt, A, exc, col, fz);
    };

    // ================================================================== niveles: montaje, sorteo y cierre

    P.decor = function (dt) { var M = this.M; if (M.lamp && M.lamp.t > 0) M.lamp.t -= dt; };

    var MONTAR = { tocar2: "montarCofre", sacudir: "montarCofre", resorte: "montarCofre", picotear: "montarCofre" };

    P.limpiar = function () {
        var self = this;
        this.latidoTk++;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.cof = null;
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gFx.clear(); this.gTop.clear(); this.gAmb.clear(); this.gLlavin.clear();
        this.amb = {};
        this.M = {};
        this.reto = null;
        this.ocupado = false;
        this.puntero = null;
        this.hover = null;
        this.despierta = null;
        this.pico = null;
        this.cp = null;
    };
    P.escenario = function (a, conBarrido) {
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "tocar2";
        S.a = a; S.act = act;
        var cambiar = function () { self.limpiar(); self.mec = mec; L.cofre = NIV[mec].cofre; L.tarjetas = NIV[mec].tarjetas; self.fondo.setTexture("fondo-" + mec); self[MONTAR[mec]](); if (NIV[mec].montar) NIV[mec].montar.call(self); };
        if (!conBarrido) { cambiar(); return Promise.resolve(); }
        sonar("barrido");
        this.barra.setAlpha(1).setX(-200);
        return Promise.all([
            this.tw({ targets: this.barra, x: W + 200, duration: 1100, ease: "Sine.easeInOut" }),
            this.tw({ targets: this.velo, alpha: 0.92, duration: 520, ease: "Sine.easeIn" }).then(function () { cambiar(); return self.tw({ targets: self.velo, alpha: 0, duration: 560, ease: "Sine.easeOut" }); })
        ]).then(function () { self.barra.setAlpha(0); });
    };
    /** Empieza un nivel: escenario (con barrido si cambia) y contexto de sorteo nuevo. */
    P.cargarActividad = function (a) {
        this.entradaOn = false;
        this.resueltos = 0;
        S.hallados[a] = [];
        S.ctxAct = { objsUsados: [], posAnterior: -1, posCuentas: {} };
        if (a === 0) { S.partida.escondidos = []; S.conjuntoAnterior = null; S.hallados = [[], [], [], []]; }
        var mec = (S.acts[a] || {}).mecanica || "tocar2";
        return this.escenario(a, this.mec != null && (this.mec !== mec || !!this.reto));
    };
    /** Retira las tarjetas del reto anterior. */
    P.salidaCofre = function () {
        var self = this, lista = this.objs.filter(function (o) { return o.vivo; }), dy = L.tarjetas.entra != null && L.tarjetas.entra < 0 ? -140 : 120;
        this.latidoTk++;
        this.despierta = null; this.pico = null;
        lista.forEach(function (o) { o.listo = false; o.enCofre = true; });
        return Promise.all(lista.map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + dy, alpha: 0, duration: 340, ease: "Sine.easeIn" }); })).then(function () {
            lista.forEach(function (o) { self.quitarObj(o); });
            self.resetGemas();
        });
    };
    /** Empieza el reto i: retira lo del reto anterior, sortea y coloca lo nuevo. */
    P.cargarReto = function (i) {
        var self = this, act = S.act;
        this.entradaOn = false;
        var salida = this.reto ? this.salidaCofre() : Promise.resolve();
        return salida.then(function () {
            S.i = i;
            self.objs.slice().forEach(function (o) { self.quitarObj(o); });
            self.hover = null;
            self.despierta = null; self.pico = null;
            var c = S.ctxAct;
            var r = R.sortearReto(act, i, S.cfg, Math.random, {
                objsUsados: c.objsUsados, escondidos: S.partida.escondidos, posAnterior: c.posAnterior, posCuentas: c.posCuentas, conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Bosque] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            S.conjuntoAnterior = R.conjunto(r);
            c.objsUsados = c.objsUsados.concat(r.opciones);
            c.posAnterior = r.pos;
            c.posCuentas[r.pos] = (c.posCuentas[r.pos] || 0) + 1;
            S.partida.escondidos.push(r.escondido);
            self.reto = r;
            self.estado = "presentando";
            self.ocupado = false;
            if (self.M) { self.M.lamp = null; self.M.abierto = false; }
            return self.ponerCaja(r, false);
        });
    };
    P.ponerCaja = function (r, demo) {
        var self = this, K = L.tarjetas, lista = [];
        this.resetGemas();
        this.pintarPistas(r.pistas);
        r.opciones.forEach(function (id, k) { var o = self.crearTarjeta(id, K.xs[k], K.ys ? K.ys[k] : K.y); o.k = k; if (demo) o.demo = true; lista.push(o); });
        return this.entranObjs(lista);
    };
    /** Cierre del nivel: el cofre se abre y los objetos descubiertos salen a bailar entre confeti y monedas. */
    P.celebrarActividad = function () {
        var self = this, M = this.M, K = L.cofre;
        this.entradaOn = false; this.estado = "celebrando";
        sonar("fanfarria");
        M.fiesta = 1;
        this.destello(0xfff3bf, 0.35);
        var salida = this.salidaCofre();
        var hallados = (S.hallados[S.a] || []).slice(0, 4);
        var xs = [330, 540, 740, 950], ims = [];
        var parpadeo = setInterval(function () { if (escena && self.M) self.M.lamp = { col: VERDE, t: 0.3 }; }, 500);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "hoja" : "flor", Math.random() < 0.5 ? HOJAS : FLORES, { vel: 60, g: 140, vida: 3.5, s: 0.5, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.llavinGira();
        return salida.then(function () { return self.abrirTapa(); }).then(function () {
            M.abierto = true;
            hallados.forEach(function (id, k) {
                var im = self.cosa(self.img("obj-" + id, K.boca.x, K.boca.y + 20, 0.12).setDepth(84));
                ims.push(im);
                setTimeout(function () {
                    if (!escena) return;
                    sonar("ting");
                    self.anim(700, function (t) { im.x = lerp(K.boca.x, xs[k], t); im.y = lerp(K.boca.y, 560, t) - Math.sin(t * Math.PI) * 240; im.setScale(lerp(0.12, 0.5, t) / kz("obj-" + id)); }, "Linear");
                }, 200 + k * 260);
            });
            return sleep(1700);
        }).then(function () {
            return self.anim(1500, function (p) { ims.forEach(function (im, k) { im.y = 560 - Math.abs(Math.sin(p * Math.PI * 4 + k * 0.7)) * 36; im.angle = Math.sin(p * Math.PI * 6 + k) * 8; }); }, "Linear");
        }).then(function () {
            clearInterval(lluvia); clearInterval(parpadeo); M.fiesta = 0;
            return Promise.all([self.tw({ targets: ims, alpha: 0, duration: 400 }), self.cerrarTapa()]);
        }).then(function () { ims.forEach(function (im) { im.destroy(); }); M.abierto = false; });
    };
    /** Señala el cofre (las gemas y el altavoz) o las tarjetas con ondas amarillas. */
    P.senalar = function (que) {
        var self = this, pts = [];
        if (que === "opciones") pts = this.objs.filter(function (o) { return o.vivo && !o.hecho; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; });
        else pts = [{ x: L.cofre.x, y: L.cofre.aviso }, L.cofre.altavoz];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };
    /** Ayuda tras un rato sin jugar: el altavoz salta y las gemas laten, sin señalar ninguna opción. */
    P.ayudaVisual = function () { this.M.ayudaAltavoz = 3; this.llavinMira(L.cofre.altavoz.x, L.cofre.altavoz.y, 2500); };

    P.manoA = function (mano, x0, y0, x1, y1, ms, fase) {
        var self = this, n = Math.max(4, Math.round((ms || 800) / 50)), paso = Promise.resolve();
        for (var i = 1; i <= n; i++) (function (k) {
            paso = paso.then(function () { if (self.demoCancel) return; mano(lerp(x0, x1, k / n), lerp(y0, y1, k / n), fase || "viaja"); return sleep(50); });
        })(i);
        return paso;
    };
    P.tocarDemo = function (mano, x, y) { mano(x, y, "presiona"); sonar("agarrar"); return sleep(300).then(function () { mano(x, y + 30, "viaja"); return sleep(250); }); };
    /** Ejecuta un gesto (uno o varios trazos) con el dedo `pid`; `mano` (demo) lo dibuja. */
    P.ejecutarGesto = function (gesto, ms, pid, demo, mano) {
        var self = this, trazos = gesto.trazos || [gesto], pausa = gesto.pausa || 120, paso = Promise.resolve();
        var n = trazos.reduce(function (s, tz) { return s + tz.length; }, 0);
        if (gesto.esperar) paso = paso.then(gesto.esperar);
        trazos.forEach(function (pts, k) {
            paso = paso.then(function () {
                var espera = gesto.tiempos ? gesto.tiempos[k] / Math.max(1, pts.length - 1) : (ms || 900) / Math.max(1, n);
                if (demo && self.demoCancel) return;
                if (!pts.length) return;
                if (mano) mano(pts[0].x, pts[0].y, "presiona");
                self.bajar(pts[0].x, pts[0].y, pid, demo);
                var sub = gesto.mantener ? sleep(gesto.mantener) : Promise.resolve();
                pts.slice(1).forEach(function (q) { sub = sub.then(function () { if (demo && self.demoCancel) return; if (mano) mano(q.x, q.y, "presiona"); self.mover(q.x, q.y, pid); return sleep(espera); }); });
                return sub.then(function () {
                    var u = pts[pts.length - 1];
                    if (mano) mano(u.x + 40, u.y + 40, "viaja");
                    var r = self.subir(u.x, u.y, pid);
                    return k < trazos.length - 1 ? Promise.resolve(r).then(function () { return sleep(pausa); }) : r;
                });
            });
        });
        if (gesto.despues) paso = paso.then(gesto.despues);
        return paso;
    };
    P.gestoDemo = function (mano, pts, ms) { return this.ejecutarGesto(pts, ms, 77, true, mano); };
    function linea(x0, y0, x1, y1, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n) }); return l; }

    /** Puntos del gesto que hace la mano de la demo y las pruebas, según el nivel. */
    var GESTO_DEMO = {
        // tocar la tarjeta y luego la cerradura
        tocar2: function (o) { return { trazos: [[{ x: o.x0, y: o.y0 }], [{ x: L.cofre.lock.x, y: L.cofre.lock.y + 10 }]], pausa: 650, mantener: 140 }; },
        // zigzag de lado a lado sobre el objeto colgado (3 cambios de dirección)
        sacudir: function (o) {
            var cx = o.cont.x, cy = o.cont.y + SOGA, d = 34;
            return { trazos: [[{ x: cx, y: cy }, { x: cx + d, y: cy }, { x: cx - d, y: cy }, { x: cx + d, y: cy }, { x: cx - d, y: cy }]], tiempos: [1000] };
        },
        // jalar el hongo hacia abajo y soltar
        resorte: function (o) { var cy = o.cont.y - 40; return { trazos: [linea(o.cont.x, cy, o.cont.x, cy + 100, 10)], tiempos: [900] }; },
        // tres toques seguidos en el tronco
        picotear: function (o) { var p = { x: o.cont.x, y: o.cont.y }; return { trazos: [[p], [p], [p]], pausa: 380, mantener: 90 }; }
    };
    P.puntosGesto = function (o) { return GESTO_DEMO[MEC_GESTO[this.mec] || "tocar2"].call(this, o); };
    P.duracionGesto = function () { return 900; };


    /** Demo con objetos de práctica (cepillo, botón, cojín y globo): toca el altavoz y una tarjeta, prueba primero una que
     *  no es (el botón) y al final lleva el cepillo. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, d = S.cfg.demo || {}, M = this.M;
        this.demoCancel = false;
        M.demoOn = true;
        var pistas = d.pistas || ["aspero", "cepillar"];
        var rd = { escondido: "demo", objeto: d.correcta, pistas: pistas, opciones: d.opciones.slice(), correcta: d.correcta, casi: null, lejanas: [], pos: d.opciones.indexOf(d.correcta), demo: true };
        var previo = this.reto;
        this.reto = rd;
        var limpiar = function () {
            self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); });
            self.cosas.filter(function (c) { return c && c.texture && /^obj-/.test(c.texture.key); }).forEach(function (c) { c.destroy(); });
            self.ocupado = false; self.puntero = null; self.reto = previo;
            self.despierta = null; self.pico = null; self.cp = null;
            if (self.cof) { self.cof.abre = (NIV[self.mec] || {}).perma ? 0.3 : 0; self.cof.tapa.setPosition(0, self.tapaBase()).setAngle((NIV[self.mec] || {}).perma ? -5 : 0); self.resetGemas(); }
            if (self.M) { self.M.demoOn = false; self.M.lamp = null; self.M.abierto = false; self.M.lanzo = null; }
        };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 200) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(250); }).then(esperarLibre); };
        return this.ponerCaja(rd, true).then(function () {
            var cartas = self.objs.filter(function (o) { return o.demo; });
            var por = function (id) { return cartas.filter(function (o) { return o.id === id; })[0]; };
            var primera = por(d.primera || "boton"), buena = por(d.correcta);
            mano(L.cofre.altavoz.x, L.cofre.altavoz.y, "aparece");
            return sleep(500)
                .then(function () { if (no()) return; return self.tocarDemo(mano, L.cofre.altavoz.x, L.cofre.altavoz.y); })
                .then(function () { if (no()) return; sonar("altavoz"); self.M.ayudaAltavoz = 1.2; self.latir(sleep(2400)); return sleep(2500); })
                .then(function () { if (no() || !primera) return; return self.tocarDemo(mano, primera.cont.x, primera.cont.y).then(function () { if (primera.vivo) return self.explorar(primera); }); })
                .then(function () { return probar(primera); })
                .then(function () { return probar(buena); });
        }).then(hecho, hecho);
    };

    // ------------------------------------------------------------------ escena de finalización (sin resumen)

    /** Los cofres de los 4 niveles se abren a la vez: los objetos saltan, llueven hojas y flores, cruzan pájaros y mariposas,
     *  Llavín baila y las insignias brillan. Breve; después vienen las cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x0f2a14).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.8, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var xs = [235, 505, 775, 1045], cofres = [], objs = [];
        var defecto = ["corteza", "piedra", "esponja", "algodon"];
        xs.forEach(function (x, k) {
            var caja = self.cosa(self.img("cofre-caja", x, 470, 0.62).setOrigin(0.5, 1).setDepth(83));
            var tapa = self.cosa(self.img("cofre-tapa", x, 470 - 118, 0.62).setOrigin(0.5, 1).setDepth(84));
            var id = (S.hallados[k] || [])[0] || defecto[k];
            var ob = self.cosa(self.img(claveObj(self, id), x, 440, 0.01).setDepth(86));
            cofres.push({ caja: caja, tapa: tapa, x: x }); objs.push({ im: ob, id: id, x: x });
        });
        var llavin = this.cosa(this.img("llavin", W / 2, 600, 0.9).setDepth(88));
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 400 + i * 160, 130, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.7 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 700 + k * 300); });
        var lluvia = setInterval(function () {
            if (!escena) return;
            self.chispas(Math.random() * W, -20, 3, "hoja", HOJAS, { vel: 80, g: 150, vida: 4.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1.2, depth: 89, giro: 4 });
            self.chispas(Math.random() * W, -20, 2, "flor", FLORES, { vel: 70, g: 140, vida: 4.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89, giro: 3 });
            self.chispas(Math.random() * W, -20, 1, "estrellita", ORO, { vel: 80, g: 170, vida: 4.5, s: 0.5, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89, add: true });
        }, 110);
        M.fiesta = 1;
        sonar("cofreAbre");
        cofres.forEach(function (c, k) {
            self.tw({ targets: c.tapa, y: c.tapa.y - 46, angle: -4, duration: 520, ease: "Back.easeOut" });
            setTimeout(function () { if (escena) { sonar("crocyay"); self.chispas(c.x, 360, 14, "estrellita", ORO, { vel: 300, g: 240, vida: 1.2, s: 0.45, ang: -Math.PI / 2, abre: 1.6, add: true, depth: 90 }); } }, 400 + k * 150);
        });
        return this.anim(5200, function (p) {
            g.clear();
            var t = self.t;
            cofres.forEach(function (c, k) {
                g.fillStyle(0xd3f9d8, 0.1 + 0.06 * Math.sin(t * 5 + k)); g.fillCircle(c.x, 360, 120 + Math.sin(t * 3 + k) * 8);
                var o = objs[k], u = frac(p * 5 + k * 0.2), sal = Math.sin(u * Math.PI);
                o.im.setScale(0.5 / kz(o.im.texture.key)); o.im.y = 330 - sal * 90; o.im.x = c.x; o.im.angle = Math.sin(p * 20 + k) * 8;
            });
            // pájaros que cruzan y mariposas que revolotean
            for (var b = 0; b < 4; b++) { var bx = ((p * 1500 + b * 380) % (W + 240)) - 120; aveV(g, bx, 170 + b * 36 + Math.sin(t * 3 + b) * 14, t + b, 1.4, 0xf1f3f5); }
            for (var m = 0; m < 5; m++) mariposa(g, 160 + m * 240 + Math.sin(t * 1.3 + m * 2) * 80, 560 + Math.cos(t * 1.7 + m) * 50, 1.3, t + m, [0xff8787, 0xffd43b, 0x74c0fc, 0xda77f2, 0x69db7c][m], 0xffffff);
            llavin.y = 600 - Math.abs(Math.sin(p * Math.PI * 10)) * 50; llavin.angle = Math.sin(p * Math.PI * 12) * 18;
            ins.forEach(function (im, k) { im.y = 130 - Math.abs(Math.sin(p * Math.PI * 8 + k * 0.8)) * 14; im.angle = Math.sin(t * 3 + k) * 6; });
            if (Math.random() < 0.04) sonar("chispa");
        }, "Linear").then(function () { clearInterval(lluvia); M.fiesta = 0; });
    };


    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += dt;
        var self = this;
        this.decor(dt);
        this.ambiente(dt);
        var NN = NIV[this.mec];
        if (NN && NN.tick) NN.tick.call(this, dt);
        this.dibujarCofre(dt);
        if (this.entradaOn && this.ayudaAuto && !this.puntero && !this.ocupado) {
            this.tQuieto += dt;
            if (this.tQuieto > (Number(S.juego.ayudaMs) || 12000) / 1000) { this.tQuieto = 0; this.ayudaVisual(); emitir("ayuda"); }
        }
        for (var k = this.parts.length - 1; k >= 0; k--) {
            var p = this.parts[k];
            p.t += dt;
            if (p.t >= p.vida || (p.confeti && p.im.y > H + 20)) { p.im.destroy(); this.parts.splice(k, 1); continue; }
            p.vy += p.g * dt;
            p.im.x += p.vx * dt; p.im.y += p.vy * dt;
            p.im.rotation += p.giro * dt;
            if (!p.confeti) p.im.setAlpha(1 - p.t / p.vida);
        }
        void self;
    };
    function aPantalla(x, y) {
        var c = juego && juego.canvas, r = c ? c.getBoundingClientRect() : null;
        if (!r) return { x: x, y: y };
        return { x: r.left + x * r.width / W, y: r.top + y * r.height / H };
    }
    function fuentesListas() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        return Promise.race([document.fonts.load("700 20px Fredoka"), sleep(1500)]).catch(function () { /* Arial */ });
    }
    function conEscena(fn) { return function () { return escena ? fn.apply(null, arguments) : Promise.resolve(); }; }

    global.EscenaBosque = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            S.fichas = config.objetos || {};
            S.acts = config.actividades || [];
            S.juego = config.juego || {};
            S.act = S.acts[0] || {};
            var av = R.validarConfig(config);
            if (av.length) console.warn("[Bosque] config", av);
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(Object.keys(S.fichas))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0f2a14", banner: false,
                        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
                        input: { activePointers: 2 }, render: { antialias: true }, scene: [Escena]
                    });
                    global.__pedniaPhaserGame = juego;
                    setTimeout(function () { if (espera === resolve) { espera = null; resolve(!!escena); } }, 8000);
                });
            });
        },
        listo: function () { return !!escena; },
        al: function (n, fn) { cb[n] = fn; },
        reacomodar: function () { if (juego) { juego.scale.refresh(); juego.scale.updateBounds(); } },
        estado: function () { return escena ? escena.estado : null; },
        entrada: function (on) {
            if (!escena) return;
            escena.entradaOn = !!on;
            escena.tQuieto = 0;
            if (on) { escena.estado = "jugando"; if (escena.input) escena.scale.updateBounds(); }
            if (!on && escena.puntero && !escena.puntero.demo) escena.subir(escena.puntero.x, escena.puntero.y, escena.puntero.id);
        },
        ayudaAutomatica: function (on) { if (escena) escena.ayudaAuto = !!on; },
        escenario: conEscena(function (a) { return escena.escenario(a, false); }),
        cargarActividad: conEscena(function (a) { return escena.cargarActividad(a); }),
        cargarReto: conEscena(function (i) { return escena.cargarReto(i); }),
        senalar: conEscena(function (que) { return escena.senalar(que); }),
        /** Las 2 gemas laten una tras otra mientras dura la promesa (la voz de Zoe). */
        latir: function (hasta) { if (escena) escena.latir(hasta); },
        celebrarActividad: conEscena(function () { return escena.celebrarActividad(); }),
        demo: conEscena(function (mano) { return escena.demo(mano); }),
        cancelarDemo: function () { if (escena) escena.demoCancel = true; },
        cinematica: conEscena(function (t) { return escena.cinematica(t); }),
        mecanica: function () { return escena ? escena.mec : null; },
        pausar: function (on) { if (!escena) return; escena.pausado = !!on; if (on) escena.tweens.pauseAll(); else escena.tweens.resumeAll(); },
        actividad: function () { return { n: S.a, total: S.acts.length, act: S.act, reto: S.i }; },
        reto: function () { return escena ? escena.reto : null; },
        progreso: function () { return { n: escena ? escena.resueltos : 0, total: 4 }; },
        aPantalla: aPantalla,
        /** Pruebas: gestos sin dedo. */
        probar: {
            escena: function () { return escena; },
            libre: async function () { for (var i = 0; i < 160 && escena.ocupado; i++) await sleep(100); },
            /** Juega la opción `id` del reto en curso con el gesto del nivel. */
            elegir: async function (id) {
                var e = escena, P3 = global.EscenaBosque.probar;
                await P3.libre();
                var o = e.objs.filter(function (k) { return k.id === id && k.vivo && !k.enCofre; })[0];
                if (!o) return;
                await e.ejecutarGesto(e.puntosGesto(o), e.duracionGesto(), 91, false, null);
                await sleep(200);
                await P3.libre();
            },
            /** Juega la opción en la posición `i` (0 a 3, de izquierda a derecha) con el gesto del nivel. */
            elegirPos: async function (i) {
                var e = escena, o = e.objs.filter(function (k) { return k.k === i && k.vivo; })[0];
                if (!o) return;
                await global.EscenaBosque.probar.elegir(o.id);
            },
            /** Resuelve el reto en curso con la jugada correcta. */
            resolver: function () { return escena && escena.reto ? global.EscenaBosque.probar.elegir(escena.reto.correcta) : Promise.resolve(); },
            /** Prueba un error: «casi» (tipo "casi"), «suave» (objeto blando), «otra» (otra textura) o «lejano» (cualquiera de las dos últimas). */
            errar: function (tipo) {
                var r = escena.reto, id = null;
                r.opciones.forEach(function (o) {
                    if (id || o === r.correcta) return;
                    var res = R.evaluar(r, o, S.cfg).resultado;
                    if (res === tipo || (tipo === "lejano" && (res === "suave" || res === "otra"))) id = o;
                });
                if (!id) id = tipo === "casi" ? r.casi : r.lejanas[0];
                return global.EscenaBosque.probar.elegir(id);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);