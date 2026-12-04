/**
 * EscenaPareja — «¡Buscando la Pareja Suave del Algodón!» (Phaser 4, mundo fijo de 1280 × 720). Cuatro actividades,
 * cada una con su escenario y su gesto (config.actividades[].mecanica), y 4 retos por actividad (3, 3, 4 y 4 opciones):
 *
 *   portal   El Espejo Mágico: arrastrar (o tocar dos veces) una opción hasta el portal de fusión, junto al modelo
 *            del marco dorado. La pareja se fusiona; lo distinto vibra («¡Boing-clack!») y vuelve a su plataforma.
 *   baul     El Baúl Mágico: tocar un cajón para abrirlo (el objeto sale y muestra su textura) y tocar el objeto otra
 *            vez para llevarlo junto al modelo de la tapa. Lo distinto vuelve al cajón y se queda visible.
 *   huellas  La Huella Secreta: tocar una placa de huella para verla en grande junto a la superficie del modelo y
 *            tocarla otra vez para elegirla. La correcta es la huella del propio modelo.
 *   fabrica  La Fábrica de Parejas: tocar una pieza de la cinta (el brazo la lleva al molde) y bajar la palanca.
 *            Las dos mitades encajan y la máquina fabrica un juguete; si no, rebotan y la pieza vuelve a la cinta.
 *
 * Cada reto se sortea al empezar (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js): dibuja,
 * lee el dedo y avisa con eventos (correcto, incorrecto, ayuda).
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VIOLETA = 0x9775fa, ROSA = 0xf783ac, BLANCO = 0xffffff;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x3bc9db];

    var L = {
        portal: { marco: { x: 250, y: 330 }, modelo: { x: 250, y: 340 }, centro: { x: 640, y: 330 }, rPortal: 118,
            ops: { 3: [{ x: 935, y: 220 }, { x: 1110, y: 360 }, { x: 935, y: 505 }], 4: [{ x: 925, y: 200 }, { x: 1110, y: 290 }, { x: 925, y: 440 }, { x: 1110, y: 530 }] },
            mota: { x: 440, y: 600 } },
        baul: { tapa: { x: 640, y: 222 }, yCajon: 478, wCajon: 118, hCajon: 108, ySale: 372, gap: { 3: 170, 4: 140 }, mota: { x: 930, y: 262 } },
        huellas: { modelo: { x: 640, y: 372 }, izq: { x: 515, y: 150 }, der: { x: 765, y: 150 }, wMitad: 232, hMitad: 172,
            yPlaca: 600, xs: { 3: [330, 640, 950], 4: [250, 510, 770, 1030] }, wPlaca: 190, hPlaca: 134, mota: { x: 1170, y: 400 } },
        fabrica: { molde: { x: 640, y: 400 }, yCinta: 622, yRiel: 318, palanca: { x: 1160, y: 380 }, boca: { x: 790, y: 250 }, caldera: { x: 640, y: 196 },
            estante: [{ x: 110, y: 214 }, { x: 210, y: 214 }, { x: 110, y: 344 }, { x: 210, y: 344 }], mota: { x: 900, y: 120 } }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, grupos: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { modelos: [] }, ctxAct: null, parejas: [[], [], [], []], primeraVez: true };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Pareja] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function hex(c) { return parseInt(String(c || "#ffffff").replace("#", ""), 16); }
    function ficha(id) { return S.fichas[id] || {}; }
    function grupo(id) { return S.grupos[ficha(id).grupo] || {}; }
    function acento(id) { return hex(grupo(id).acento || "#ffd43b"); }
    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(10,8,20," + a + ")"); g.addColorStop(0.6, "rgba(10,8,20," + a * 0.5 + ")"); g.addColorStop(1, "rgba(10,8,20,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    function cilindro(x, cx, yTop, rx, ry, alto, claro, oscuro, tapa) {
        x.beginPath(); x.moveTo(cx - rx, yTop); x.lineTo(cx - rx, yTop + alto);
        x.ellipse(cx, yTop + alto, rx, ry, 0, Math.PI, 0, true);
        x.lineTo(cx + rx, yTop); x.closePath();
        x.fillStyle = degradado(x, cx - rx, 0, cx + rx, 0, [[0, oscuro], [0.32, claro], [0.5, claro], [1, oscuro]]); x.fill();
        x.beginPath(); x.ellipse(cx, yTop, rx, ry, 0, 0, Math.PI * 2);
        x.fillStyle = tapa || claro; x.fill();
        x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 2; x.stroke();
    }
    function vineta(x, a) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(5,0,15,0)"); g.addColorStop(1, "rgba(5,0,15," + (a || 0.5) + ")");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }
    function cartel(x, cx, cy, w, txt, c0, c1, borde, letra) {
        redondo(x, cx - w / 2 + 4, cy - 19, w, 48, 24); x.fillStyle = "rgba(0,0,0,0.35)"; x.fill();
        redondo(x, cx - w / 2, cy - 24, w, 48, 24);
        x.fillStyle = degradado(x, 0, cy - 24, 0, cy + 24, [[0, c0], [1, c1]]); x.fill();
        x.strokeStyle = borde; x.lineWidth = 4; x.stroke();
        x.font = "bold 24px Fredoka, Arial"; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillStyle = letra; x.fillText(txt, cx, cy + 1);
    }

    // ------------------------------------------------------------------ huellas (patrón de superficie de cada objeto)

    /** Dibuja el patrón `patron` en (0,0,w,h) del contexto (ya recortado), con relieve: sombra, tinta y luz. */
    function pintarPatron(x, patron, w, h, semilla, tinta, k) {
        var r = azar(semilla), i, px, py, a;
        k = k || 1;
        var relieve = function (fn) {
            x.save(); x.translate(1.6 * k, 2 * k); x.globalAlpha = 0.45; fn("rgba(60,35,10,0.9)"); x.restore();
            x.save(); x.translate(-1 * k, -1 * k); x.globalAlpha = 0.55; fn("rgba(255,255,255,0.95)"); x.restore();
            fn(tinta);
        };
        x.lineCap = "round"; x.lineJoin = "round";
        if (patron === "nube") {
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 2.2 * k; r = azar(semilla); for (i = 0; i < 46 * (w * h) / 40000; i++) { px = r() * w; py = r() * h; a = (5 + r() * 9) * k; x.beginPath(); x.arc(px, py, a, r() * 6, r() * 6 + 3.6); x.stroke(); } });
        } else if (patron === "fibras") {
            var ang = 0.9 + (r() - 0.5) * 0.4;
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 2 * k; var q = azar(semilla + 3); for (i = 0; i < 220 * (w * h) / 40000; i++) { px = q() * w; py = q() * h; a = ang + (q() - 0.5) * 0.5; var l = (8 + q() * 8) * k; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 2, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); } });
        } else if (patron === "rizos") {
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 2.4 * k; var q = azar(semilla + 5), paso = 16 * k; for (py = paso / 2; py < h + paso; py += paso) for (px = (py / paso % 2) * paso / 2; px < w + paso; px += paso) { x.beginPath(); x.arc(px + (q() - 0.5) * 5 * k, py + (q() - 0.5) * 5 * k, (4 + q() * 3) * k, q() * 2, q() * 2 + 5); x.stroke(); } });
        } else if (patron === "huecos") {
            var q = azar(semilla + 7);
            for (i = 0; i < 60 * (w * h) / 40000; i++) {
                px = q() * w; py = q() * h; a = (3 + q() * 10) * k;
                x.fillStyle = "rgba(255,255,255,0.7)"; x.beginPath(); x.ellipse(px + 1.5 * k, py + 2 * k, a, a * 0.85, 0, 0, 6.3); x.fill();
                x.fillStyle = "rgba(70,45,15,0.55)"; x.beginPath(); x.ellipse(px, py, a, a * 0.85, 0, 0, 6.3); x.fill();
            }
        } else if (patron === "ondas") {
            var fase = r() * 6, inc = 0.03 + r() * 0.02;
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 3 * k; for (py = -20 * k; py < h + 20 * k; py += 13 * k) { x.beginPath(); for (px = 0; px <= w; px += 6) { var yy = py + Math.sin(px * inc / k + fase) * 7 * k; if (px) x.lineTo(px, yy); else x.moveTo(px, yy); } x.stroke(); } });
            x.fillStyle = degradado(x, 0, 0, w, h, [[0, "rgba(255,255,255,0)"], [0.45, "rgba(255,255,255,0.35)"], [0.55, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]); x.fillRect(0, 0, w, h);
        } else if (patron === "liso") {
            x.fillStyle = degradado(x, 0, 0, w, h, [[0, "rgba(255,255,255,0.15)"], [1, "rgba(60,35,10,0.12)"]]); x.fillRect(0, 0, w, h);
            var dx = r() * w * 0.4;
            x.fillStyle = "rgba(255,255,255,0.75)";
            x.beginPath(); x.moveTo(dx + w * 0.15, 0); x.lineTo(dx + w * 0.32, 0); x.lineTo(dx + w * 0.05, h); x.lineTo(dx - w * 0.12, h); x.closePath(); x.fill();
            x.fillStyle = "rgba(255,255,255,0.4)";
            x.beginPath(); x.moveTo(dx + w * 0.4, 0); x.lineTo(dx + w * 0.46, 0); x.lineTo(dx + w * 0.19, h); x.lineTo(dx + w * 0.13, h); x.closePath(); x.fill();
        } else if (patron === "grietas") {
            relieve(function (c) {
                x.strokeStyle = c; var q = azar(semilla + 11);
                for (i = 0; i < 7 * w / 200 + 2; i++) {
                    px = q() * w; x.lineWidth = (3 + q() * 3) * k; x.beginPath(); x.moveTo(px, -5);
                    for (py = 0; py < h + 10; py += 14 * k) { px += (q() - 0.5) * 16 * k; x.lineTo(px, py); if (q() < 0.18) { var bx = px, by = py; x.moveTo(bx, by); x.lineTo(bx + (q() - 0.5) * 30 * k, by + 14 * k); x.moveTo(px, py); } }
                    x.stroke();
                }
            });
        } else if (patron === "bultos") {
            var q2 = azar(semilla + 13);
            for (i = 0; i < 34 * (w * h) / 40000; i++) {
                px = q2() * w; py = q2() * h; a = (7 + q2() * 12) * k;
                x.fillStyle = "rgba(60,35,10,0.4)"; x.beginPath(); x.ellipse(px + 3 * k, py + 4 * k, a, a * 0.8, q2() * 3, 0, 6.3); x.fill();
                x.fillStyle = tinta; x.beginPath(); x.ellipse(px, py, a, a * 0.8, q2() * 3, 0, 6.3); x.fill();
                x.fillStyle = "rgba(255,255,255,0.55)"; x.beginPath(); x.ellipse(px - a * 0.3, py - a * 0.3, a * 0.35, a * 0.25, 0, 0, 6.3); x.fill();
            }
        } else if (patron === "escamas") {
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 2.6 * k; var paso = 22 * k; for (py = 0; py < h + paso; py += paso * 0.6) for (px = ((py / (paso * 0.6)) % 2) * paso / 2; px < w + paso; px += paso) { x.beginPath(); x.moveTo(px - paso / 2, py); x.lineTo(px, py - paso * 0.35); x.lineTo(px + paso / 2, py); x.lineTo(px, py + paso * 0.35); x.closePath(); x.stroke(); } });
        } else if (patron === "granos") {
            var q3 = azar(semilla + 17);
            for (i = 0; i < 700 * (w * h) / 40000; i++) {
                px = q3() * w; py = q3() * h; a = (1 + q3() * 1.6) * k;
                x.fillStyle = "rgba(255,255,255,0.8)"; x.fillRect(px - a - 0.6 * k, py - a - 0.6 * k, a * 2, a * 2);
                x.fillStyle = q3() < 0.5 ? "rgba(60,35,10,0.75)" : tinta; x.fillRect(px - a, py - a, a * 2, a * 2);
            }
        } else if (patron === "maraña") {
            relieve(function (c) { x.strokeStyle = c; x.lineWidth = 2 * k; var q = azar(semilla + 19); for (i = 0; i < 40 * (w * h) / 40000; i++) { px = q() * w; py = q() * h; x.beginPath(); x.moveTo(px, py); for (var j = 0; j < 4; j++) x.quadraticCurveTo(px + (q() - 0.5) * 50 * k, py + (q() - 0.5) * 50 * k, (px += (q() - 0.5) * 30 * k), (py += (q() - 0.5) * 30 * k)); x.stroke(); } });
        } else if (patron === "tejido") {
            relieve(function (c) { x.strokeStyle = c; var paso = 10 * k; for (py = 0; py < h; py += paso) for (px = 0; px < w; px += paso) { x.lineWidth = 3 * k; x.beginPath(); if (((px + py) / paso) % 2) { x.moveTo(px + 1, py + paso / 2); x.lineTo(px + paso - 1, py + paso / 2); } else { x.moveTo(px + paso / 2, py + 1); x.lineTo(px + paso / 2, py + paso - 1); } x.stroke(); } });
        }
    }
    /** Losa de arcilla mágica (todas del mismo color crema) con la huella impresa. */
    function lienzoPlaca(id, semilla, w, h, k) {
        var c = lienzo(w + 12, h + 16), x = c.getContext("2d");
        redondo(x, 6, 12, w, h, 18); x.fillStyle = "#8a6a3c"; x.fill();
        redondo(x, 6, 4, w, h, 18); x.fillStyle = degradado(x, 0, 4, 0, h, [[0, "#fbeed4"], [1, "#e2c99c"]]); x.fill();
        x.strokeStyle = "#a07a42"; x.lineWidth = 4; x.stroke();
        x.save(); redondo(x, 18, 16, w - 24, h - 24, 12); x.clip();
        x.fillStyle = "#ecd8b2"; x.fillRect(18, 16, w - 24, h - 24);
        x.translate(18, 16);
        pintarPatron(x, (ficha(id).huella || {}).patron || "liso", w - 24, h - 24, semilla, "#b8996a", k || 1);
        x.restore();
        redondo(x, 18, 16, w - 24, h - 24, 12); x.strokeStyle = "rgba(120,85,40,0.6)"; x.lineWidth = 3; x.stroke();
        return c;
    }
    /** Media figura (osito, estrella, cubo, corazón) con la textura del objeto, para la fábrica. */
    function caminoFigura(x, fig, cx, cy, s) {
        x.beginPath();
        if (fig === "estrella") { for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.42 : s; if (i) x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.closePath(); }
        else if (fig === "corazon") { x.moveTo(cx, cy + s * 0.9); x.bezierCurveTo(cx - s * 1.3, cy + s * 0.05, cx - s * 0.75, cy - s * 1.05, cx, cy - s * 0.45); x.bezierCurveTo(cx + s * 0.75, cy - s * 1.05, cx + s * 1.3, cy + s * 0.05, cx, cy + s * 0.9); x.closePath(); }
        else if (fig === "osito") { x.arc(cx, cy + s * 0.12, s * 0.78, 0, Math.PI * 2); x.moveTo(cx - s * 0.5 + s * 0.3, cy - s * 0.62); x.arc(cx - s * 0.5, cy - s * 0.62, s * 0.3, 0, Math.PI * 2); x.moveTo(cx + s * 0.5 + s * 0.3, cy - s * 0.62); x.arc(cx + s * 0.5, cy - s * 0.62, s * 0.3, 0, Math.PI * 2); }
        else redondo(x, cx - s * 0.85, cy - s * 0.85, s * 1.7, s * 1.7, s * 0.3);
    }
    function lienzoPieza(id, fig, lado) {
        var T = 180, s = 78, c = lienzo(T / 2 + 6, T), x = c.getContext("2d"), f = ficha(id);
        var dx = lado === "izq" ? 0 : -T / 2 + 6;
        x.save(); x.translate(dx, 0);
        x.beginPath(); if (lado === "izq") x.rect(0, 0, T / 2, T); else x.rect(T / 2, 0, T / 2, T); x.clip();
        caminoFigura(x, fig, T / 2, T / 2, s);
        x.save(); x.clip();
        x.fillStyle = f.color || "#dee2e6"; x.fillRect(0, 0, T, T);
        pintarPatron(x, (f.huella || {}).patron || "liso", T, T, 77 + (lado === "izq" ? 1 : 2), "rgba(0,0,0,0.22)", 0.8);
        x.fillStyle = degradado(x, 0, 0, 0, T, [[0, "rgba(255,255,255,0.35)"], [0.5, "rgba(255,255,255,0)"], [1, "rgba(0,0,0,0.25)"]]); x.fillRect(0, 0, T, T);
        var ob = G.lienzo("obj-" + id);
        if (ob) { var m = 76, ox = lado === "izq" ? T / 4 - m / 2 + 4 : T * 3 / 4 - m / 2 - 4; x.drawImage(ob, ox, T / 2 - m / 2 + 4, m, m); }
        x.restore();
        caminoFigura(x, fig, T / 2, T / 2, s); x.strokeStyle = "rgba(40,30,20,0.75)"; x.lineWidth = 5; x.stroke();
        x.restore();
        return c;
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    function fondoEspejo() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#1b0f3b"], [0.55, "#3b2a7a"], [1, "#2a1d5c"]]); x.fillRect(0, 0, W, H);
        // bóveda de piedra violeta con ventanales en arco
        for (i = 0; i < 4; i++) {
            var vx = 150 + i * 330;
            x.fillStyle = "#26164f"; x.beginPath(); x.moveTo(vx - 62, 250); x.lineTo(vx - 62, 120); x.arc(vx, 120, 62, Math.PI, 0); x.lineTo(vx + 62, 250); x.closePath(); x.fill();
            x.fillStyle = degradado(x, 0, 60, 0, 250, [[0, "#6b8cff"], [1, "#c5b3ff"]]); x.beginPath(); x.moveTo(vx - 50, 244); x.lineTo(vx - 50, 120); x.arc(vx, 120, 50, Math.PI, 0); x.lineTo(vx + 50, 244); x.closePath(); x.fill();
            x.strokeStyle = "#ffd43b"; x.lineWidth = 3; x.stroke();
            x.strokeStyle = "rgba(255,212,59,0.6)"; x.lineWidth = 2; x.beginPath(); x.moveTo(vx, 70); x.lineTo(vx, 244); x.moveTo(vx - 50, 160); x.lineTo(vx + 50, 160); x.stroke();
        }
        // estanterías con frascos de muestras y madejas
        [[20, 290, 260], [1020, 290, 260]].forEach(function (e) {
            for (var f = 0; f < 2; f++) {
                var y = e[1] + f * 90;
                x.fillStyle = "#5c3a1a"; x.fillRect(e[0], y, e[2], 10); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(e[0], y + 10, e[2], 6);
                for (var j = 0; j < 5; j++) {
                    var fx = e[0] + 20 + j * 50, col = ["#ffd8a8", "#d0bfff", "#a5d8ff", "#ffdeeb", "#c3fae8"][(j + f) % 5];
                    x.fillStyle = "rgba(255,255,255,0.25)"; redondo(x, fx, y - 52, 34, 52, 8); x.fill();
                    x.fillStyle = col; redondo(x, fx + 3, y - 30, 28, 28, 6); x.fill();
                    x.fillStyle = "#8a5a2b"; x.fillRect(fx + 6, y - 60, 22, 9);
                    x.fillStyle = "rgba(255,255,255,0.6)"; x.fillRect(fx + 6, y - 48, 4, 30);
                }
            }
        });
        // madejas de lana colgadas y rollos de tela
        [[330, "#ff8787"], [380, "#ffd43b"], [900, "#74c0fc"], [950, "#b197fc"]].forEach(function (m) {
            x.strokeStyle = "#e9ecef"; x.lineWidth = 2; x.beginPath(); x.moveTo(m[0], 0); x.lineTo(m[0], 40); x.stroke();
            x.fillStyle = m[1]; x.beginPath(); x.arc(m[0], 56, 18, 0, 6.3); x.fill();
            x.strokeStyle = "rgba(255,255,255,0.6)"; for (var t = -10; t <= 10; t += 6) { x.beginPath(); x.arc(m[0], 56, 18, 0.4 + t * 0.05, 2.6 + t * 0.05); x.stroke(); }
        });
        // suelo de baldosas en perspectiva
        x.fillStyle = degradado(x, 0, 470, 0, H, [[0, "#4b3a8f"], [1, "#2b1f5e"]]); x.fillRect(0, 470, W, H - 470);
        x.strokeStyle = "rgba(255,255,255,0.08)"; x.lineWidth = 2;
        for (i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 60, 470); x.lineTo(640 + i * 150, H); x.stroke(); }
        for (var yy = 490; yy < H; yy += 30 + (yy - 470) * 0.25) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        // camino de luz del marco al portal
        x.fillStyle = degradado(x, 250, 0, 640, 0, [[0, "rgba(255,212,59,0.25)"], [1, "rgba(177,151,252,0.35)"]]);
        x.beginPath(); x.moveTo(250, 470); x.lineTo(640, 470); x.lineTo(690, 560); x.lineTo(200, 560); x.closePath(); x.fill();
        // peana del portal
        sombraSuelo(x, 640, 486, 170, 26, 0.5);
        cilindro(x, 640, 446, 150, 26, 26, "#7c6bc9", "#3b2a7a", "#9b8cf0");
        // marco dorado (ornamentado) con su espejo
        var m = L.portal.marco;
        sombraSuelo(x, m.x, 486, 140, 20, 0.5);
        cilindro(x, m.x, 438, 108, 18, 34, "#ffe066", "#b07b00", "#fff3bf");
        x.save(); x.shadowColor = "#ffe066"; x.shadowBlur = 30;
        redondo(x, m.x - 128, m.y - 168, 256, 290, 40); x.fillStyle = degradado(x, m.x - 128, 0, m.x + 128, 0, [[0, "#b07b00"], [0.35, "#ffe066"], [0.6, "#fff3bf"], [1, "#b07b00"]]); x.fill();
        x.restore();
        redondo(x, m.x - 104, m.y - 144, 208, 242, 28); x.fillStyle = degradado(x, 0, m.y - 144, 0, m.y + 98, [[0, "#cbb8ff"], [0.5, "#6f5bd1"], [1, "#3b2a7a"]]); x.fill();
        x.strokeStyle = "#8a5a00"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.18)"; x.beginPath(); x.moveTo(m.x - 90, m.y - 130); x.lineTo(m.x - 40, m.y - 130); x.lineTo(m.x - 96, m.y + 20); x.closePath(); x.fill();
        // volutas del marco
        x.strokeStyle = "#fff3bf"; x.lineWidth = 5;
        [[-128, -168], [128, -168], [-128, 122], [128, 122]].forEach(function (p) { x.beginPath(); x.arc(m.x + p[0], m.y + p[1], 16, 0, 5); x.stroke(); });
        x.fillStyle = "#ffe066"; x.beginPath(); x.arc(m.x, m.y - 178, 16, 0, 6.3); x.fill(); x.fillStyle = "#e8590c"; x.beginPath(); x.arc(m.x, m.y - 178, 7, 0, 6.3); x.fill();
        // plataformas de la derecha (zona de las opciones)
        sombraSuelo(x, 1020, 560, 230, 40, 0.35);
        cartel(x, 690, 40, 430, "El Espejo Mágico de las Texturas", "#fff3bf", "#ffd43b", "#b07b00", "#5c3a00");
        vineta(x, 0.45);
        return c;
    }

    function fondoBaul() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        // pared de madera cálida
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#5a2d12"], [0.6, "#8a4b20"], [1, "#6b3615"]]); x.fillRect(0, 0, W, H);
        for (i = 0; i < W; i += 64) { x.fillStyle = i % 128 ? "rgba(0,0,0,0.12)" : "rgba(255,200,140,0.06)"; x.fillRect(i, 0, 62, 520); x.fillStyle = "rgba(0,0,0,0.3)"; x.fillRect(i + 62, 0, 2, 520); }
        // ventana redonda con atardecer
        x.fillStyle = "#3b1d06"; x.beginPath(); x.arc(250, 150, 92, 0, 6.3); x.fill();
        x.fillStyle = degradado(x, 0, 60, 0, 240, [[0, "#ffb3c6"], [0.55, "#ffd8a8"], [1, "#ffa94d"]]); x.beginPath(); x.arc(250, 150, 78, 0, 6.3); x.fill();
        x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(270, 176, 26, 0, 6.3); x.fill();
        x.strokeStyle = "#5c2e0a"; x.lineWidth = 7; x.beginPath(); x.moveTo(250, 72); x.lineTo(250, 228); x.moveTo(172, 150); x.lineTo(328, 150); x.stroke();
        // rayos de luz desde la ventana
        x.fillStyle = "rgba(255,230,180,0.08)"; x.beginPath(); x.moveTo(190, 150); x.lineTo(310, 150); x.lineTo(700, 640); x.lineTo(360, 640); x.closePath(); x.fill();
        // estanterías con cajitas de textura
        [[40, 300, 220], [1020, 160, 230], [1020, 300, 230]].forEach(function (e, n) {
            x.fillStyle = "#3b1d06"; x.fillRect(e[0], e[1], e[2], 12); x.fillStyle = "rgba(0,0,0,0.35)"; x.fillRect(e[0], e[1] + 12, e[2], 6);
            for (var j = 0; j < 4; j++) {
                var bx = e[0] + 10 + j * 54, col = ["#ffc9c9", "#d0bfff", "#a5d8ff", "#b2f2bb", "#ffec99"][(j + n) % 5];
                redondo(x, bx, e[1] - 40, 46, 40, 6); x.fillStyle = "#c77d3b"; x.fill(); x.strokeStyle = "#5c2e0a"; x.lineWidth = 3; x.stroke();
                redondo(x, bx + 10, e[1] - 32, 26, 18, 4); x.fillStyle = col; x.fill();
            }
        });
        // rollos de tela y ovillos
        [[70, 420, "#f783ac"], [130, 430, "#74c0fc"], [1150, 440, "#ffd43b"]].forEach(function (o) { x.fillStyle = o[2]; x.beginPath(); x.ellipse(o[0], o[1], 26, 40, 0, 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,0.4)"; x.beginPath(); x.ellipse(o[0] - 8, o[1] - 10, 8, 20, 0, 0, 6.3); x.fill(); });
        // suelo y alfombra
        x.fillStyle = degradado(x, 0, 520, 0, H, [[0, "#4a250c"], [1, "#2e1606"]]); x.fillRect(0, 520, W, H - 520);
        x.fillStyle = "#9c2c4d"; x.beginPath(); x.ellipse(640, 640, 520, 70, 0, 0, 6.3); x.fill();
        x.strokeStyle = "#ffd43b"; x.lineWidth = 5; x.setLineDash([16, 10]); x.beginPath(); x.ellipse(640, 640, 480, 58, 0, 0, 6.3); x.stroke(); x.setLineDash([]);
        // el Baúl Mágico: cuerpo (los cajones los dibuja la escena)
        sombraSuelo(x, 640, 612, 360, 40, 0.6);
        redondo(x, 330, 330, 620, 278, 22); x.fillStyle = degradado(x, 0, 330, 0, 608, [[0, "#b5682a"], [1, "#6b3615"]]); x.fill();
        x.strokeStyle = "#3b1d06"; x.lineWidth = 6; x.stroke();
        for (i = 0; i < 5; i++) { x.strokeStyle = "rgba(60,25,5,0.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(340, 380 + i * 48); x.bezierCurveTo(500, 370 + i * 48, 780, 395 + i * 48, 940, 378 + i * 48); x.stroke(); }
        // herrajes dorados
        x.fillStyle = "#fcc419"; x.strokeStyle = "#a66a00"; x.lineWidth = 3;
        [[330, 330], [904, 330], [330, 562], [904, 562]].forEach(function (p) { redondo(x, p[0], p[1], 46, 46, 8); x.fill(); x.stroke(); });
        x.fillRect(330, 404, 620, 10); x.fillRect(330, 560, 620, 8);
        // tapa curva
        x.beginPath(); x.moveTo(316, 344); x.bezierCurveTo(330, 236, 950, 236, 964, 344); x.closePath();
        x.fillStyle = degradado(x, 0, 250, 0, 344, [[0, "#d08040"], [1, "#8a4b20"]]); x.fill(); x.strokeStyle = "#3b1d06"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "#fcc419"; x.fillRect(620, 262, 40, 82); x.strokeStyle = "#a66a00"; x.strokeRect(620, 262, 40, 82);
        // mesa de exploración (lupa, pinzas y muestras)
        redondo(x, 1000, 560, 250, 22, 8); x.fillStyle = "#7a3e12"; x.fill();
        x.fillStyle = "#5c2e0a"; x.fillRect(1020, 582, 14, 70); x.fillRect(1216, 582, 14, 70);
        [["#ffc9c9", 1030], ["#d0bfff", 1070], ["#a5d8ff", 1110]].forEach(function (m) { redondo(x, m[1], 542, 32, 20, 5); x.fillStyle = m[0]; x.fill(); });
        x.strokeStyle = "#fcc419"; x.lineWidth = 6; x.beginPath(); x.arc(1190, 538, 18, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(1176, 552); x.lineTo(1160, 568); x.stroke();
        cartel(x, 700, 40, 460, "El Baúl de las Texturas Gemelas", "#fff4e6", "#ffc078", "#a63e00", "#5c2200");
        vineta(x, 0.4);
        return c;
    }

    function fondoHuellas() {
        var c = lienzo(W, H), x = c.getContext("2d"), i;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#06262e"], [0.6, "#0b4f5c"], [1, "#083640"]]); x.fillRect(0, 0, W, H);
        for (i = 0; i < W; i += 120) { x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(i, 0, 3, 480); }
        // tubos transparentes
        [[70, "#3bc9db"], [130, "#f783ac"], [1150, "#ffd43b"], [1210, "#69db7c"]].forEach(function (t) {
            redondo(x, t[0] - 18, 90, 36, 340, 18); x.fillStyle = "rgba(255,255,255,0.12)"; x.fill(); x.strokeStyle = "rgba(255,255,255,0.5)"; x.lineWidth = 3; x.stroke();
            x.fillStyle = "#adb5bd"; x.fillRect(t[0] - 22, 80, 44, 14); x.fillRect(t[0] - 22, 426, 44, 14);
        });
        // pantalla de comparación (marco de la proyectora)
        var a = L.huellas;
        x.save(); x.shadowColor = "#3bc9db"; x.shadowBlur = 30;
        redondo(x, 380, 44, 520, 214, 24); x.fillStyle = "#0b2f37"; x.fill();
        x.restore();
        redondo(x, 380, 44, 520, 214, 24); x.strokeStyle = "#99e9f2"; x.lineWidth = 6; x.stroke();
        x.fillStyle = "#99e9f2"; x.fillRect(637, 56, 6, 190);
        // máquina proyectora encima de la plataforma
        x.fillStyle = "#495057"; x.fillRect(620, 258, 40, 30);
        // plataforma de inspección
        sombraSuelo(x, 640, 452, 150, 26, 0.5);
        cilindro(x, 640, 410, 112, 22, 34, "#c5f6fa", "#0c8599", "#e3fafc");
        // gran mesa de exploración
        x.fillStyle = degradado(x, 0, 520, 0, 700, [[0, "#c08a50"], [1, "#7a4b1e"]]);
        x.beginPath(); x.moveTo(60, 520); x.lineTo(1220, 520); x.lineTo(1280, 700); x.lineTo(0, 700); x.closePath(); x.fill();
        x.fillStyle = "#5c3a1a"; x.fillRect(0, 700, W, 20);
        x.strokeStyle = "rgba(60,30,10,0.35)"; x.lineWidth = 2; for (i = 0; i < 6; i++) { x.beginPath(); x.moveTo(40, 540 + i * 28); x.lineTo(1240, 540 + i * 28); x.stroke(); }
        // paneles luminosos de los lados (la escena les pone patrones que cambian)
        [[200, 180], [1080, 180]].forEach(function (p) { redondo(x, p[0] - 80, p[1] - 70, 160, 140, 16); x.fillStyle = "#08343d"; x.fill(); x.strokeStyle = "#66d9e8"; x.lineWidth = 4; x.stroke(); });
        vineta(x, 0.45);
        return c;
    }

    function fondoFabrica() {
        var c = lienzo(W, H), x = c.getContext("2d"), i, j;
        // pared de ladrillo
        x.fillStyle = "#7a3b24"; x.fillRect(0, 0, W, H);
        for (j = 0; j < 22; j++) for (i = -1; i < 22; i++) {
            var bx = i * 64 + (j % 2) * 32, by = j * 26;
            x.fillStyle = ["#9c4a2c", "#8a4026", "#a8573a"][(i * 7 + j * 3) % 3]; x.fillRect(bx + 2, by + 2, 60, 22);
        }
        // ventanales altos
        [[300, 60], [980, 60]].forEach(function (v) { redondo(x, v[0] - 70, v[1], 140, 150, 12); x.fillStyle = degradado(x, 0, v[1], 0, v[1] + 150, [[0, "#a5d8ff"], [1, "#e7f5ff"]]); x.fill(); x.strokeStyle = "#343a40"; x.lineWidth = 8; x.stroke(); x.beginPath(); x.moveTo(v[0], v[1]); x.lineTo(v[0], v[1] + 150); x.moveTo(v[0] - 70, v[1] + 75); x.lineTo(v[0] + 70, v[1] + 75); x.stroke(); });
        // tubos luminosos en la pared
        x.lineCap = "round";
        [[["#3bc9db"], [[0, 280], [420, 280], [420, 120], [540, 120]]], [["#f783ac"], [[1280, 250], [880, 250], [880, 110], [740, 110]]]].forEach(function (t) {
            x.strokeStyle = "#343a40"; x.lineWidth = 22; x.beginPath(); t[1].forEach(function (p, k) { if (k) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.stroke();
            x.strokeStyle = t[0][0]; x.lineWidth = 10; x.stroke();
        });
        // estante de parejas
        x.fillStyle = "#5c3a1a"; redondo(x, 40, 120, 240, 300, 12); x.fill(); x.fillStyle = "#3b2208"; redondo(x, 52, 132, 216, 276, 8); x.fill();
        x.fillStyle = "#8a5a2b"; x.fillRect(52, 256, 216, 10); x.fillRect(52, 392, 216, 12);
        cartel(x, 160, 112, 200, "Parejas", "#fff3bf", "#ffd43b", "#b07b00", "#5c3a00");
        // máquina central (caldera con indicador)
        var m = L.fabrica.caldera;
        cilindro(x, m.x, m.y - 110, 120, 26, 200, "#ced4da", "#495057", "#f1f3f5");
        x.fillStyle = "#343a40"; x.fillRect(m.x - 30, m.y - 170, 60, 60); x.fillStyle = "#212529"; x.fillRect(m.x - 40, m.y - 180, 80, 16);
        x.fillStyle = "#fff"; x.beginPath(); x.arc(m.x - 50, m.y - 30, 30, 0, 6.3); x.fill(); x.strokeStyle = "#343a40"; x.lineWidth = 5; x.stroke();
        x.fillStyle = "#2b8a3e"; x.beginPath(); x.moveTo(m.x - 50, m.y - 30); x.arc(m.x - 50, m.y - 30, 26, Math.PI * 1.1, Math.PI * 1.5); x.closePath(); x.fill();
        // boca de salida
        var b = L.fabrica.boca;
        redondo(x, b.x - 50, b.y - 36, 100, 72, 20); x.fillStyle = "#495057"; x.fill(); redondo(x, b.x - 36, b.y - 24, 72, 48, 14); x.fillStyle = "#1a1d20"; x.fill();
        // riel de la grúa
        x.fillStyle = "#495057"; x.fillRect(330, L.fabrica.yRiel - 10, 860, 14); x.fillStyle = "#868e96"; x.fillRect(330, L.fabrica.yRiel - 10, 860, 4);
        [340, 1180].forEach(function (px) { x.fillStyle = "#343a40"; x.fillRect(px - 8, L.fabrica.yRiel - 4, 16, 400); });
        // plataforma de ensamblaje
        var mo = L.fabrica.molde;
        sombraSuelo(x, mo.x, mo.y + 104, 170, 24, 0.6);
        cilindro(x, mo.x, mo.y + 70, 150, 22, 30, "#adb5bd", "#495057", "#dee2e6");
        // suelo y cinta transportadora (los rodillos los mueve la escena)
        x.fillStyle = degradado(x, 0, 540, 0, H, [[0, "#495057"], [1, "#212529"]]); x.fillRect(0, 540, W, H - 540);
        var yc = L.fabrica.yCinta;
        x.fillStyle = "#212529"; x.fillRect(0, yc + 40, W, 26);
        for (i = 0; i < W; i += 90) { x.fillStyle = "#343a40"; x.fillRect(i + 30, yc + 60, 14, 60); }
        cartel(x, 690, 30, 420, "La Fábrica de Parejas", "#d3f9d8", "#69db7c", "#2b8a3e", "#0b3d1a");
        vineta(x, 0.4);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "pareja-algodon" }); }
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
            var terminar = function () { if (hecho) return; hecho = true; if (fin) { try { fin(); } catch (e) { console.error("[Pareja] tween", e); } } resolve(); };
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
            stroke: borde || "#2b1a5e", strokeThickness: Math.max(3, Math.round(tam / 6))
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
        this.mec = null;
        this.M = {};
        this.reto = null;
        this.resueltos = 0;

        this.lienzoTex("fondo-portal", fondoEspejo());
        this.lienzoTex("fondo-baul", fondoBaul());
        this.lienzoTex("fondo-huellas", fondoHuellas());
        this.lienzoTex("fondo-fabrica", fondoFabrica());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-portal").setOrigin(0, 0).setDepth(0);
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // estrellitas y motas de algodón que flotan
        this.motas = [];
        for (var i = 0; i < 18; i++) this.motas.push({ im: this.img(i % 3 ? "punto" : "estrellita", Math.random() * W, 80 + Math.random() * 520, 0.18 + Math.random() * 0.3).setDepth(3).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD), v: 6 + Math.random() * 12, f: Math.random() * 6 });
        this.luz = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(44).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
        this.velo = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff).setDepth(95).setAlpha(0);
        this.barra = this.img("brillo", -200, H / 2, 1).setDepth(96).setAlpha(0);
        this.barra.setDisplaySize(260, 900);
        this.mota = this.img("mota", -200, -200, 0.5).setDepth(50).setOrigin(0.5, 0.9).setVisible(false);

        this.input.on("pointerdown", function (p) { self.bajar(p.worldX, p.worldY, p.id, false); });
        this.input.on("pointermove", function (p) { self.mover(p.worldX, p.worldY, p.id); });
        this.input.on("pointerup", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        this.input.on("pointerupoutside", function (p) { self.subir(p.worldX, p.worldY, p.id); });
        var soltarTodo = function () { if (self.puntero && !self.puntero.demo) self.subir(self.puntero.x, self.puntero.y, self.puntero.id); };
        window.addEventListener("blur", soltarTodo);
        document.addEventListener("visibilitychange", function () { if (document.hidden) soltarTodo(); });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ piezas comunes

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        return this.tw({ targets: this.mota, y: y0 - 30, duration: 180, yoyo: true, repeat: (n || 2) - 1, ease: "Sine.easeOut" });
    };
    P.motaDuda = function () {
        if (!this.mota.visible) return Promise.resolve();
        var b = this.motaBase, self = this;
        this.duda(b.x, b.y - 60);
        return this.tw({ targets: this.mota, scaleY: (b.s * 0.82) / kz("mota"), scaleX: (b.s * 1.1) / kz("mota"), duration: 160, yoyo: true }).then(function () { self.mota.setScale(b.s / kz("mota")); });
    };
    P.motaGira = function () { if (!this.mota.visible) return Promise.resolve(); var self = this; return this.tw({ targets: this.mota, angle: 360, duration: 800, ease: "Sine.easeInOut" }).then(function () { self.mota.setAngle(0); }); };

    /** Un objeto: sombra + dibujo dentro de un contenedor. */
    P.crearObj = function (id, x, y, s) {
        var f = ficha(id);
        var key = this.textures.exists("obj-" + id) ? "obj-" + id : "punto";
        var som = this.img("sombra", 0, 64, 0.62).setAlpha(0.75);
        var im = this.img(key, 0, 0, 1);
        var c = this.add.container(x, y, [som, im]).setDepth(30).setScale(s);
        var o = { id: id, grupo: f.grupo, nombre: f.nombre || id, cont: c, im: im, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true, flota: false };
        this.objs.push(o);
        return o;
    };
    P.quitarObj = function (o) { if (!o) return; o.vivo = false; if (o.cont) o.cont.destroy(); this.objs = this.objs.filter(function (k) { return k !== o; }); };
    P.objEn = function (x, y, radio, filtro) {
        var mejor = null, d0 = radio || 80;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.modelo || (filtro && !filtro(o))) return;
            var d = dist(x, y, o.cont.x, o.cont.y) / Math.max(0.6, o.cont.scale * 2);
            if (d < d0) { d0 = d; mejor = o; }
        });
        return mejor;
    };
    P.entranObjs = function (lista) {
        var self = this;
        return Promise.all(lista.map(function (o, i) {
            var y0 = o.cont.y; o.cont.y = -120; o.cont.setAlpha(0);
            return sleep(i * 150).then(function () { sonar("aparece"); return self.tw({ targets: o.cont, y: y0, alpha: 1, duration: 620, ease: "Bounce.easeOut" }); });
        }));
    };
    P.chispas = function (x, y, n, key, colores, op) {
        op = op || {};
        for (var i = 0; i < n; i++) {
            var a = op.ang != null ? op.ang + (Math.random() - 0.5) * (op.abre || 1) : Math.random() * Math.PI * 2;
            var v = (op.vel || 200) * (0.4 + Math.random() * 0.8);
            var im = this.img(key || "chispa", x, y, (op.s || 0.4) * (0.6 + Math.random() * 0.8)).setDepth(op.depth || 60).setTint(colores[i % colores.length]);
            if (op.add) im.setBlendMode(Phaser.BlendModes.ADD);
            this.parts.push({ im: im, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (op.sube || 0), g: op.g == null ? 300 : op.g, t: 0, vida: (op.vida || 0.9) * (0.7 + Math.random() * 0.6), giro: (Math.random() - 0.5) * 8, confeti: !!op.confeti });
        }
    };
    P.onda = function (x, y, color, s) {
        var im = this.img("aro", x, y, 0.2).setDepth(58).setTint(color).setAlpha(0.9);
        return this.tw({ targets: im, scale: (s || 1.4) / kz("aro"), alpha: 0, duration: 650, ease: "Sine.easeOut", onComplete: function () { im.destroy(); } });
    };
    P.sacudir = function (obj, ms, fuerza) {
        var x0 = obj.x, y0 = obj.y, self = this;
        return this.anim(ms || 450, function (p) { var k = (1 - p) * (fuerza || 7); obj.x = x0 + (Math.random() - 0.5) * 2 * k; obj.y = y0 + (Math.random() - 0.5) * k; }, "Linear")
            .then(function () { obj.x = x0; obj.y = y0; return self; });
    };
    P.duda = function (x, y) {
        var q = this.texto(x, y - 40, "?", 46, "#fff3bf", "#e67700").setDepth(80).setAlpha(0);
        return this.tw({ targets: q, alpha: 1, y: q.y - 20, duration: 300, ease: "Back.easeOut" }).then(function () { setTimeout(function () { q.destroy(); }, 700); });
    };
    P.destello = function (color, a) {
        var self = this;
        this.luz.setFillStyle(color || 0xffffff).setAlpha(0);
        return this.tw({ targets: this.luz, alpha: a || 0.35, duration: 220, ease: "Sine.easeOut" }).then(function () { return self.tw({ targets: self.luz, alpha: 0, duration: 700 }); });
    };
    /** Explorar: el objeto muestra su textura (pelitos que se esponjan, huequitos, brillo, granitos) y suena. */
    P.explorar = function (o) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = o.grupo, f = ficha(o.id), s = c.scale;
        sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "mullido" || g === "demo") {
            this.chispas(x, y - 20, 7, "pelusa", [0xffffff, 0xf3f0ff], { vel: 90, g: -60, vida: 1.1, s: 0.5 });
            return this.tw({ targets: c, scaleY: s * 0.85, scaleX: s * 1.1, duration: 160, yoyo: true }).then(function () { c.setScale(s); return self; });
        }
        if (g === "esponjoso") {
            this.chispas(x, y - 20, 6, "burbuja", [0xffffff, 0xfff3bf], { vel: 80, g: -80, vida: 1.2, s: 0.5 });
            return this.tw({ targets: c, scaleY: s * 0.72, scaleX: s * 1.18, duration: 180, yoyo: true, ease: "Sine.easeOut" }).then(function () { c.setScale(s); return self; });
        }
        if (g === "sedoso" || g === "liso") {
            var b = this.img("brillo", x - 60 * s * 2, y, 0.8 * s * 2).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x + 60 * s * 2, alpha: 0, duration: 460, onComplete: function () { b.destroy(); } });
            if (g === "sedoso") return this.tw({ targets: c, angle: 8, duration: 140, yoyo: true, repeat: 1, ease: "Sine.easeInOut" }).then(function () { c.setAngle(0); return self; });
            return this.tw({ targets: c, scale: s * 1.1, duration: 120, yoyo: true }).then(function () { return self; });
        }
        this.chispas(x, y, 9, "grano", g === "aspero" ? [0xffc078, 0xffffff, 0xe8590c] : [0xc08552, 0x868e96, 0xffffff], { vel: 150, g: 280, vida: 0.6, s: 0.6 });
        return this.sacudir(c, 380, g === "aspero" ? 4 : 6);
    };
    /** Insignia de pareja encontrada que vuela hacia el progreso (arriba a la izquierda). */
    P.insignia = function (x, y) {
        var im = this.img("insignia", x, y, 0.2).setDepth(88), self = this;
        sonar("medalla");
        return this.tw({ targets: im, scale: 0.8 / kz("insignia"), duration: 300, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: im, x: 210, y: 46, scale: 0.3 / kz("insignia"), alpha: 0.2, duration: 650, delay: 350, ease: "Sine.easeIn" }); })
            .then(function () { im.destroy(); });
    };
    /** El elemento común en que se convierte una pareja (nube, burbujas, cinta, cristal, roca, remolino). */
    P.fusion = function (id, x, y) {
        var g = grupo(id), key = "fus-" + (g.fusion || "nube"), col = acento(id), self = this;
        var halo = this.img("resplandor", x, y, 0.5).setDepth(55).setTint(col).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        var im = this.img(key, x, y, 0.1).setDepth(56).setTint(col);
        sonar("fusion");
        this.chispas(x, y, 22, "estrellita", [col, 0xffffff, DORADO], { vel: 280, g: 120, vida: 1.1, s: 0.45, add: true });
        this.cosa(halo); this.cosa(im);
        return Promise.all([
            this.tw({ targets: halo, alpha: 0.9, scale: 1.8 / kz("resplandor"), duration: 500, ease: "Sine.easeOut" }),
            this.tw({ targets: im, scale: 0.75 / kz(key), duration: 600, ease: "Back.easeOut" })
        ]).then(function () { self.tw({ targets: im, angle: 6, y: y - 10, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" }); return { im: im, halo: halo }; });
    };

    // ------------------------------------------------------------------ entrada del dedo

    var GESTOS = {};
    P.bajar = function (x, y, id, demo) {
        if (this.mec === "fabrica" && this.M.cinta) this.M.cinta.parada = 3;
        if ((!this.entradaOn && !demo) || this.pausado || (this.ocupado && !demo)) return;
        if (this.puntero) return;
        this.tQuieto = 0;
        this.puntero = { id: id, x0: x, y0: y, x: x, y: y, demo: !!demo, mov: 0 };
        var h = GESTOS[this.mec];
        if (h && h.bajar) h.bajar.call(this, x, y, this.puntero);
    };
    P.mover = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        p.mov += dist(x, y, p.x, p.y);
        p.x = x; p.y = y;
        this.tQuieto = 0;
        var h = GESTOS[this.mec];
        if (h && h.mover) h.mover.call(this, x, y, p);
    };
    P.subir = function (x, y, id) {
        var p = this.puntero;
        if (!p || p.id !== id) return;
        this.puntero = null;
        var h = GESTOS[this.mec];
        if (h && h.subir) return h.subir.call(this, x, y, p);
    };

    /** Avisa a script.js del resultado de una jugada. */
    P.jugo = function (id, anim) {
        var ev = R.evaluar(this.reto, id, S.fichas);
        if (ev.resultado === "acierto") {
            this.resueltos++;
            S.parejas[S.a].push([this.reto.modelo, this.reto.pareja]);
            emitir("correcto", { id: id, modelo: this.reto.modelo, pareja: this.reto.pareja, anim: anim, completo: this.resueltos >= 4 });
        } else emitir("incorrecto", { id: id, modelo: this.reto.modelo });
        return ev.resultado;
    };

    // ================================================================== ACTIVIDAD 1: el Espejo Mágico (portal)

    P.montarPortal = function () {
        this.M = { giro: 0, vel: 0.6, cerca: 0, vibra: 0, abre: 0, hilo: null };
        this.ponerMota(L.portal.mota, 0.48);
    };
    P.ponerPortal = function (r) {
        var self = this, m = L.portal, n = r.opciones.length, pos = m.ops[n] || m.ops[3];
        var mod = this.crearObj(r.modelo, m.modelo.x, m.modelo.y, 0.6); mod.modelo = true; mod.x0 = m.modelo.x; mod.y0 = m.modelo.y;
        this.M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.2);
        sonar("portal");
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, pos[k].x, pos[k].y, 0.48); o.flota = true; o.k = k; return o; });
        this.destello(0xffe066, 0.18);
        return Promise.all([
            this.tw({ targets: mod.cont, alpha: 1, scale: 0.6, duration: 600, ease: "Back.easeOut" }),
            this.entranObjs(lista)
        ]);
    };
    function cercaPortal(x, y) { var c = L.portal.centro; return dist(x, y, c.x, c.y) < (Number(S.act.imanPx) || 150); }
    function enMarco(x, y) { var m = L.portal.marco; return x > m.x - 130 && x < m.x + 130 && y > m.y - 170 && y < m.y + 130; }
    GESTOS.portal = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 85);
            if (!o) return;
            p.o = o; o.cont.setDepth(40);
            this.motaMira(x);
            sonar("agarrar");
        },
        mover: function (x, y, p) {
            var o = p.o;
            if (!o || p.mov < 10) return;
            p.arrastra = true;
            o.cont.x = x; o.cont.y = y;
            o.cont.setScale(o.s * 1.08);
            this.M.cerca = cercaPortal(x, y) || enMarco(x, y) ? 1 : 0;
        },
        subir: function (x, y, p) {
            var o = p.o;
            this.M.cerca = 0;
            if (!o) return;
            o.cont.setDepth(30);
            if (p.arrastra) {
                if (cercaPortal(x, y) || enMarco(x, y)) return this.jugadaPortal(o);
                sonar("regreso");
                return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, duration: 420, ease: "Back.easeOut" });
            }
            if (!o.explorada) { o.explorada = true; return this.explorar(o); }
            return this.jugadaPortal(o);
        }
    };
    P.jugadaPortal = function (o, demo) {
        var self = this, m = L.portal, c = m.centro, mod = this.M.modelo;
        this.ocupado = true;
        sonar("portal");
        this.M.cerca = 1;
        var ida = Promise.all([
            this.tw({ targets: mod.cont, x: c.x - 62, y: c.y, scale: 0.5, duration: 520, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: c.x + 62, y: c.y, scale: 0.5, duration: 520, ease: "Sine.easeInOut" })
        ]);
        return ida.then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.fusionPortal(mod, o, demo);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorPortal(mod, o);
        });
    };
    P.fusionPortal = function (mod, o, demo) {
        var self = this, c = L.portal.centro, col = acento(o.id);
        this.M.abre = 1;
        sonar("armonia");
        this.destello(col, 0.4);
        this.chispas(c.x, c.y, 26, "estrellita", [DORADO, 0xffffff, col], { vel: 300, g: 60, vida: 1.2, s: 0.4, add: true });
        // los dos flotan, giran juntos y se funden en el centro del portal
        return this.anim(1100, function (t) {
            var a = t * Math.PI * 2, r = 62 * (1 - t * 0.85);
            mod.cont.x = c.x + Math.cos(a + Math.PI) * r; mod.cont.y = c.y - 30 * Math.sin(t * Math.PI) + Math.sin(a + Math.PI) * r * 0.4;
            o.cont.x = c.x + Math.cos(a) * r; o.cont.y = c.y - 30 * Math.sin(t * Math.PI) + Math.sin(a) * r * 0.4;
        }).then(function () {
            return Promise.all([
                self.tw({ targets: [mod.cont, o.cont], scale: 0.05, alpha: 0, duration: 300 }),
                self.fusion(o.id === "pluma" ? "algodon" : o.id, c.x, c.y)
            ]);
        }).then(function (res) {
            self.M.fus = res[1];
            self.motaSalta(2);
            return demo ? sleep(500) : self.insignia(c.x, c.y - 90);
        }).then(function () { self.M.abre = 0; self.M.cerca = 0; });
    };
    P.errorPortal = function (mod, o) {
        var self = this, m = L.portal;
        this.M.vibra = 1;
        sonar("boingClack");
        this.destello(0x5c3a8f, 0.25);
        this.motaDuda();
        return sleep(650).then(function () {
            self.M.vibra = 0; self.M.cerca = 0;
            sonar("regreso");
            return Promise.all([
                self.tw({ targets: mod.cont, x: m.modelo.x, y: m.modelo.y, scale: 0.6, duration: 520, ease: "Back.easeOut" }),
                self.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, duration: 520, ease: "Back.easeOut" })
            ]);
        }).then(function () { self.ocupado = false; });
    };
    P.salidaPortal = function () {
        var self = this, fus = this.M.fus;
        this.M.fus = null;
        sonar("portal");
        var quedan = this.objs.filter(function (o) { return o.vivo && !o.hecho; });
        var ps = quedan.map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 40, alpha: 0, duration: 380 }); });
        if (fus) ps.push(this.tw({ targets: [fus.im, fus.halo], scale: 0.01, angle: 360, alpha: 0, duration: 600, ease: "Sine.easeIn" }));
        return Promise.all(ps);
    };
    P.dibujarPortal = function (dt) {
        var M = this.M, c = L.portal.centro, g = this.gFx, b = this.gBase, self = this;
        M.vel = lerp(M.vel, M.abre ? 5 : M.cerca ? 2.6 : 0.6, 0.06);
        M.giro += M.vel * dt;
        g.clear(); b.clear();
        // plataformas flotantes (discos de cristal) debajo de cada opción
        this.objs.forEach(function (o) {
            if (!o.flota || !o.vivo) return;
            var y = o.y0 + 62 + Math.sin(self.t * 2 + o.k) * 4;
            b.fillStyle(0x000000, 0.25); b.fillEllipse(o.x0, y + 34, 120, 22);
            b.fillStyle(0xb197fc, 0.55); b.fillEllipse(o.x0, y, 124, 30);
            b.lineStyle(3, 0xe5dbff, 0.9); b.strokeEllipse(o.x0, y, 124, 30);
            b.fillStyle(0xffffff, 0.35); b.fillEllipse(o.x0 - 20, y - 5, 50, 8);
        });
        // marco: halo suave
        var mm = L.portal.marco;
        b.lineStyle(10, DORADO, 0.12 + Math.sin(this.t * 2) * 0.06); b.strokeRoundedRect(mm.x - 134, mm.y - 174, 268, 302, 44);
        // portal: anillos que giran en sentidos opuestos, centro que late y chispas en el borde
        var vib = M.vibra ? Math.sin(this.t * 60) * 6 : 0, cx = c.x + vib, R0 = L.portal.rPortal * (M.abre ? 1.15 : 1);
        var lat = 0.5 + Math.sin(this.t * 3) * 0.15 + M.cerca * 0.25 + M.abre * 0.3;
        g.fillStyle(0x7048e8, 0.25 + lat * 0.2); g.fillCircle(cx, c.y, R0 * 0.95);
        g.fillStyle(0xe5dbff, 0.35 + lat * 0.3); g.fillCircle(cx, c.y, R0 * 0.42);
        g.fillStyle(0xffffff, 0.5 + lat * 0.4); g.fillCircle(cx, c.y, R0 * 0.2);
        [[R0, 1, 0xffd43b, 6], [R0 * 0.8, -1.4, 0xb197fc, 5], [R0 * 0.62, 2, 0xf783ac, 4]].forEach(function (a) {
            for (var k = 0; k < 6; k++) {
                var a0 = M.giro * a[1] + k * Math.PI / 3;
                g.lineStyle(a[3], a[2], 0.85); g.beginPath(); g.arc(cx, c.y, a[0], a0, a0 + 0.7); g.strokePath();
            }
        });
        for (var k = 0; k < 10; k++) {
            var aa = -M.giro * 1.6 + k * 0.63, rr = R0 * (1.05 + Math.sin(this.t * 4 + k) * 0.05);
            g.fillStyle(0xffffff, 0.8); g.fillCircle(cx + Math.cos(aa) * rr, c.y + Math.sin(aa) * rr, 3 + (k % 3));
        }
        // hilo de luz entre el modelo y lo que se acerca
        var p = this.puntero;
        if (p && p.o && p.arrastra && this.M.modelo) {
            var mo = this.M.modelo.cont;
            g.lineStyle(4, 0xfff3bf, 0.3 + M.cerca * 0.5); g.lineBetween(mo.x, mo.y, p.o.cont.x, p.o.cont.y);
        }
    };
    P.celebrarPortal = function () {
        var self = this, c = L.portal.centro;
        this.M.abre = 1;
        sonar("fanfarria");
        this.destello(0xffe066, 0.45);
        // las fusiones de la actividad giran como una constelación en el techo
        var lista = S.parejas[S.a] || [], ims = [];
        lista.forEach(function (pr, k) {
            var g = grupo(pr[1]), key = "fus-" + (g.fusion || "nube");
            var im = self.cosa(self.img(key, c.x, c.y, 0.05).setDepth(57).setTint(acento(pr[1])));
            ims.push(im);
            setTimeout(function () { if (escena) { self.tw({ targets: im, x: 340 + k * 200, y: 120, scale: 0.5 / kz(key), duration: 800, ease: "Back.easeOut" }); sonar("chispa"); } }, k * 220);
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 4, Math.random() < 0.5 ? "estrellita" : "pelusa", CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.5, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 120);
        this.motaGira();
        return sleep(2600).then(function () { clearInterval(lluvia); return self.anim(600, function (t) { ims.forEach(function (im, k) { im.y = 120 + Math.sin(t * Math.PI * 2 + k) * 10; }); }); });
    };

    // ================================================================== ACTIVIDAD 2: el Baúl Mágico

    P.montarBaul = function () {
        this.M = { cajones: [], cupula: 0, pendulo: 0, brillo: 0 };
        this.ponerMota(L.baul.mota, 0.45);
    };
    P.ponerBaul = function (r) {
        var self = this, B = L.baul, n = r.opciones.length, gap = B.gap[n] || 150;
        var mod = this.crearObj(r.modelo, B.tapa.x, B.tapa.y, 0.42); mod.modelo = true;
        this.M.modelo = mod;
        mod.cont.setAlpha(0).setY(B.tapa.y + 60);
        this.M.cajones = r.opciones.map(function (id, k) {
            return { id: id, x: 640 + (k - (n - 1) / 2) * gap, y: B.yCajon, abre: 0, abreObj: 0, o: null, visto: false, brilla: 0, k: k };
        });
        sonar("baulAbre");
        this.M.cupula = 1;
        this.chispas(B.tapa.x, B.tapa.y, 16, "estrellita", [DORADO, 0xffffff], { vel: 160, g: 80, vida: 1, s: 0.35, add: true });
        return Promise.all([
            this.tw({ targets: mod.cont, alpha: 1, y: B.tapa.y, duration: 700, ease: "Back.easeOut" }),
            this.sacudir(this.fondo, 300, 3)
        ]).then(function () {
            return self.anim(500, function (t) { self.M.cajones.forEach(function (c, k) { c.brilla = clamp(t * 4 - k, 0, 1); }); });
        });
    };
    function cajonEn(M, x, y) {
        var B = L.baul;
        return (M.cajones || []).filter(function (c) { return Math.abs(x - c.x) < B.wCajon / 2 + 6 && Math.abs(y - (c.y + c.abre * 22)) < B.hCajon / 2 + 6; })[0] || null;
    }
    GESTOS.baul = {
        subir: function (x, y, p) {
            if (p.mov > 30) return;
            var M = this.M, self = this;
            // ¿tocó un objeto ya descubierto?
            var o = this.objEn(x, y, 75, function (k) { return k.listo; });
            if (o) return this.jugadaBaul(o);
            var c = cajonEn(M, x, y);
            if (!c) return;
            this.motaMira(c.x);
            if (c.o && c.o.listo) return this.jugadaBaul(c.o);
            if (c.abre > 0.5) return;
            return this.abrirCajon(c);
        }
    };
    P.abrirCajon = function (c, demo) {
        var self = this, B = L.baul;
        sonar("baulAbre");
        this.chispas(c.x, c.y, 14, "estrellita", [DORADO, 0xfff3bf, 0xffffff], { vel: 160, g: 60, vida: 0.9, s: 0.35, add: true });
        this.M.brillo = 1;
        return this.anim(380, function (t) { c.abre = t; }, "Back.easeOut").then(function () {
            if (!c.o) { c.o = self.crearObj(c.id, c.x, c.y, 0.1); c.o.cajon = c; }
            var o = c.o;
            o.cont.setPosition(c.x, c.y).setScale(0.1).setAlpha(1);
            o.listo = false;
            return self.tw({ targets: o.cont, y: B.ySale, scale: 0.4, duration: 520, ease: "Back.easeOut" }).then(function () {
                o.x0 = c.x; o.y0 = B.ySale; o.s = 0.4;
                return self.explorar(o);
            }).then(function () { o.listo = true; c.visto = true; return o; });
        });
    };
    P.jugadaBaul = function (o, demo) {
        var self = this, B = L.baul, mod = this.M.modelo, c = o.cajon;
        this.ocupado = true;
        o.listo = false;
        sonar("agarrar");
        this.chispas(o.cont.x, o.cont.y, 10, "chispa", [DORADO, 0xffffff], { vel: 120, g: 0, vida: 0.5, s: 0.4, add: true });
        return Promise.all([
            this.tw({ targets: mod.cont, x: B.tapa.x - 56, duration: 400 }),
            this.tw({ targets: o.cont, x: B.tapa.x + 56, y: B.tapa.y, scale: 0.42, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            var ok = demo ? true : o.id === self.reto.pareja;
            if (ok) {
                o.hecho = true;
                var anim = self.aciertoBaul(mod, o, c);
                if (!demo) self.jugo(o.id, anim);
                return anim;
            }
            self.jugo(o.id);
            return self.errorBaul(mod, o, c);
        });
    };
    P.aciertoBaul = function (mod, o, c) {
        var self = this, B = L.baul, col = acento(o.id);
        if (c) c.brilla = 2;
        sonar("melodiaBaul");
        this.destello(0xffd8a8, 0.3);
        this.chispas(B.tapa.x, B.tapa.y - 20, 24, "estrellita", [DORADO, 0xffffff, col], { vel: 240, g: 80, vida: 1.2, s: 0.4, add: true });
        this.motaSalta(2);
        return Promise.all([
            this.tw({ targets: o.cont, y: B.tapa.y - 46, duration: 300, yoyo: true, ease: "Sine.easeOut" }),
            this.tw({ targets: mod.cont, y: B.tapa.y - 46, duration: 300, yoyo: true, ease: "Sine.easeOut", delay: 90 })
        ]).then(function () {
            return self.anim(900, function (t) {
                var a = t * Math.PI * 2;
                mod.cont.x = B.tapa.x + Math.cos(a + Math.PI) * 56; mod.cont.y = B.tapa.y - 30 * Math.sin(t * Math.PI) + Math.sin(a + Math.PI) * 14;
                o.cont.x = B.tapa.x + Math.cos(a) * 56; o.cont.y = B.tapa.y - 30 * Math.sin(t * Math.PI) + Math.sin(a) * 14;
            });
        }).then(function () { return self.insignia(B.tapa.x, B.tapa.y - 100); });
    };
    P.errorBaul = function (mod, o, c) {
        var self = this, B = L.baul;
        sonar("duda");
        this.motaDuda();
        return this.tw({ targets: o.cont, angle: -10, duration: 120, yoyo: true, repeat: 1 }).then(function () {
            o.cont.setAngle(0);
            return Promise.all([
                self.tw({ targets: mod.cont, x: B.tapa.x, duration: 400 }),
                self.tw({ targets: o.cont, x: c.x, y: c.y, scale: 0.1, duration: 500, ease: "Sine.easeIn" })
            ]);
        }).then(function () {
            o.cont.setAlpha(0);
            sonar("baulCierra");
            return self.anim(320, function (t) { c.abre = 1 - t; });
        }).then(function () {
            // duda del cajón: se inclina a un lado y al otro
            c.duda = 1;
            return self.anim(600, function (t) { c.inclina = Math.sin(t * Math.PI * 3) * 8 * (1 - t); });
        }).then(function () { c.inclina = 0; c.duda = 0; self.ocupado = false; });
    };
    P.salidaBaul = function () {
        var self = this, B = L.baul, mod = this.M.modelo;
        var hechos = this.objs.filter(function (o) { return o.hecho || o.modelo; });
        (this.M.cajones || []).forEach(function (c) { c.sinMini = true; if (c.o && c.o.mini) { c.o.mini.destroy(); c.o.mini = null; } });
        sonar("baulCierra");
        return Promise.all(hechos.map(function (o) { return self.tw({ targets: o.cont, x: B.tapa.x, y: B.tapa.y + 60, scale: 0.1, alpha: 0, duration: 500, ease: "Sine.easeIn" }); })
            .concat(this.objs.filter(function (o) { return !o.hecho && !o.modelo; }).map(function (o) { return self.tw({ targets: o.cont, alpha: 0, duration: 300 }); }))
            .concat([this.anim(400, function (t) { self.M.cajones.forEach(function (c) { c.abre = c.abre * (1 - t); c.brilla = 1 - t; }); })]))
            .then(function () { return self.sacudir(self.fondo, 280, 4); });
    };
    P.dibujarBaul = function (dt) {
        var M = this.M, B = L.baul, b = this.gBase, g = this.gObj, f = this.gFx, self = this;
        b.clear(); g.clear(); f.clear();
        M.brillo = Math.max(0, M.brillo - dt * 1.2);
        // péndulo del reloj (pared derecha)
        var px = 1140, py = 400, ang = Math.sin(this.t * 2) * 0.35;
        b.fillStyle(0x3b1d06, 1); b.fillRoundedRect(px - 44, 330, 88, 190, 14); b.fillStyle(0xfff3bf, 1); b.fillCircle(px, 370, 30); b.lineStyle(3, 0x3b1d06, 1); b.strokeCircle(px, 370, 30);
        b.lineStyle(3, 0x3b1d06, 1); b.lineBetween(px, 370, px + Math.sin(this.t * 0.5) * 18, 370 - Math.cos(this.t * 0.5) * 18); b.lineBetween(px, 370, px + 12, 362);
        b.lineStyle(4, 0xfcc419, 1); b.lineBetween(px, 410, px + Math.sin(ang) * 70, 410 + Math.cos(ang) * 70); b.fillStyle(0xfcc419, 1); b.fillCircle(px + Math.sin(ang) * 70, 410 + Math.cos(ang) * 70, 13);
        // guirnalda de luces cálidas
        for (var k = 0; k < 18; k++) {
            var lx = 360 + k * 32, ly = 96 + Math.sin(k * 0.5) * 10 + Math.sin((k / 17) * Math.PI) * 30;
            var on = 0.5 + Math.sin(this.t * 3 + k) * 0.3 + M.brillo * 0.5;
            f.fillStyle([0xffd43b, 0xff8787, 0x74c0fc, 0x8ce99a][k % 4], clamp(on, 0.2, 1)); f.fillCircle(lx, ly, 6);
            f.fillStyle(0xffffff, clamp(on, 0, 1) * 0.15); f.fillCircle(lx, ly, 14);
        }
        // cúpula de cristal sobre la tapa
        var tp = B.tapa;
        b.fillStyle(0xfcc419, 1); b.fillEllipse(tp.x, tp.y + 52, 230, 26);
        b.lineStyle(3, 0xa66a00, 1); b.strokeEllipse(tp.x, tp.y + 52, 230, 26);
        f.lineStyle(3, 0xe7f5ff, 0.35 + M.cupula * 0.2); f.beginPath(); f.arc(tp.x, tp.y + 50, 112, Math.PI, 0); f.strokePath();
        f.fillStyle(0xffffff, 0.06); f.fillEllipse(tp.x, tp.y, 220, 110);
        f.lineStyle(5, 0xffffff, 0.35); f.beginPath(); f.arc(tp.x, tp.y + 50, 96, Math.PI * 1.15, Math.PI * 1.4); f.strokePath();
        // cajones (frente con cerradura de estrella; abiertos muestran el hueco con luz)
        (M.cajones || []).forEach(function (c) {
            var w = B.wCajon, h = B.hCajon, ab = c.abre, yy = c.y + ab * 24, inc = (c.inclina || 0) * Math.PI / 180;
            // hueco
            b.fillStyle(0x1a0c02, 1); b.fillRoundedRect(c.x - w / 2, c.y - h / 2, w, h, 10);
            if (ab > 0.05) {
                b.fillStyle(0xffe066, 0.25 * ab + (c.brilla > 1 ? 0.4 : 0)); b.fillRoundedRect(c.x - w / 2 + 6, c.y - h / 2 + 6, w - 12, h - 12, 8);
                f.fillStyle(0xfff3bf, 0.18 * ab); f.fillTriangle(c.x - w * 0.4, c.y - h / 2, c.x + w * 0.4, c.y - h / 2, c.x, B.ySale - 70);
            }
            // frente del cajón (sale hacia el niño al abrir)
            var fw = w * (1 + ab * 0.1), fh = (h - 8) * (1 - ab * 0.55), fy = yy + (ab ? h * 0.32 : 0) - fh / 2;
            var dx = Math.sin(inc) * 10;
            g.fillStyle(0x000000, 0.35); g.fillRoundedRect(c.x - fw / 2 + 4 + dx, fy + 6, fw, fh, 10);
            g.fillStyle(ab > 0.05 ? 0xc77d3b : 0xb5682a, 1); g.fillRoundedRect(c.x - fw / 2 + dx, fy, fw, fh, 10);
            g.lineStyle(4, c.brilla > 1 ? 0xffe066 : 0x5c2e0a, 1); g.strokeRoundedRect(c.x - fw / 2 + dx, fy, fw, fh, 10);
            if (c.brilla > 0 && c.brilla <= 1) { g.lineStyle(3, 0xffe066, 0.4 * c.brilla * (0.6 + Math.sin(self.t * 4 + c.k) * 0.4)); g.strokeRoundedRect(c.x - fw / 2 - 4 + dx, fy - 4, fw + 8, fh + 8, 12); }
            if (ab < 0.3) {
                // cerradura de estrella
                var sx = c.x + dx, sy = fy + fh * 0.62, pts = [];
                for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 6 : 14; pts.push({ x: sx + Math.cos(a) * rr, y: sy + Math.sin(a) * rr }); }
                g.fillStyle(0xfcc419, 1); g.fillPoints(pts, true);
                // ventanita: esmerilada, o con el objeto ya visto adentro
                g.fillStyle(c.visto ? 0xe7f5ff : 0xd0bfff, c.visto ? 0.85 : 0.5); g.fillRoundedRect(c.x - 30 + dx, fy + 8, 60, fh * 0.42, 8);
                g.lineStyle(2, 0x5c2e0a, 1); g.strokeRoundedRect(c.x - 30 + dx, fy + 8, 60, fh * 0.42, 8);
            }
            if (c.o && !c.sinMini) {
                // el objeto visto se ve pequeño en la ventanita cuando el cajón está cerrado
                if (!c.o.mini) { c.o.mini = self.img("obj-" + c.id, c.x, c.y, 0.17).setDepth(27).setVisible(false); self.cosa(c.o.mini); }
                c.o.mini.setVisible(ab < 0.3 && c.visto && !c.o.hecho).setPosition(c.x + dx, fy + 8 + fh * 0.21).setAlpha(0.9);
            }
        });
    };
    P.celebrarBaul = function () {
        var self = this, B = L.baul;
        sonar("campanadas");
        sonar("fanfarria");
        this.destello(0xffd8a8, 0.5);
        this.M.cajones.forEach(function (c) { c.brilla = 2; });
        this.anim(500, function (t) { self.M.cajones.forEach(function (c) { c.abre = t; }); });
        // la colección de parejas sale del baúl y se exhibe encima
        this.objs.forEach(function (o) { if (o.vivo) self.tw({ targets: o.cont, alpha: 0, scale: 0.1, y: B.tapa.y + 60, duration: 400 }); });
        var lista = S.parejas[S.a] || [], ims = [];
        lista.forEach(function (pr, k) {
            var x = 640 + (k - (lista.length - 1) / 2) * 190;
            [pr[0], pr[1]].forEach(function (id, j) {
                var im = self.cosa(self.img("obj-" + id, B.tapa.x, B.tapa.y + 60, 0.05).setDepth(60));
                ims.push(im);
                setTimeout(function () { if (escena) self.tw({ targets: im, x: x + (j ? 40 : -40), y: 150, scale: 0.36 / kz("obj-" + id), duration: 700, ease: "Back.easeOut" }); }, 200 + k * 200);
            });
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(640 + (Math.random() - 0.5) * 600, 330, 4, "estrellita", [DORADO, 0xffffff, 0xffc078], { vel: 260, g: 260, vida: 1.4, s: 0.4, ang: -Math.PI / 2, abre: 1.4, add: true }); }, 110);
        this.motaGira();
        return sleep(1500).then(function () {
            return self.anim(1400, function (t) { ims.forEach(function (im, k) { im.y = 150 - Math.abs(Math.sin(t * Math.PI * 3 + Math.floor(k / 2))) * 22; }); });
        }).then(function () { clearInterval(lluvia); });
    };

    // ================================================================== ACTIVIDAD 3: la Huella Secreta

    P.montarHuellas = function () {
        this.M = { placas: [], obs: null, escaneo: -1, junta: 0, panel: 0, panelT: 0, lupa: 0 };
        this.ponerMota(L.huellas.mota, 0.45);
        // paneles del fondo: patrones genéricos que cambian despacio (no tienen que ver con el reto)
        var self = this, ids = ["peluche", "lija", "seda", "corteza", "esponja", "canica", "piedra", "sacoYute"];
        this.M.paneles = [{ x: 200, y: 180 }, { x: 1080, y: 180 }].map(function (p, k) {
            var key = "panel-" + k + "-" + Date.now();
            self.lienzoTex(key, lienzoPlaca(ids[k], 3 + k, 150, 128, 0.8));
            var im = self.cosa(self.add.image(p.x, p.y, key).setDepth(2).setAlpha(0.35).setTint(0x99e9f2));
            return { im: im, x: p.x, y: p.y, n: k };
        });
        this.M.lupaIm = this.cosa(this.img("lupa", 560, 300, 0.55).setDepth(41));
        this.M.izq = this.cosa(this.add.image(L.huellas.izq.x, L.huellas.izq.y, "punto").setDepth(6).setVisible(false));
        this.M.der = this.cosa(this.add.image(L.huellas.der.x, L.huellas.der.y, "punto").setDepth(6).setVisible(false));
    };
    P.texHuella = function (id, semilla, w, h, k) {
        var key = "hue-" + id + "-" + semilla + "-" + w;
        this.lienzoTex(key, lienzoPlaca(id, semilla, w, h, k));
        return key;
    };
    P.ponerHuellas = function (r) {
        var self = this, A = L.huellas, n = r.opciones.length, xs = A.xs[n] || A.xs[3];
        var mod = this.crearObj(r.modelo, A.modelo.x, A.modelo.y, 0.5); mod.modelo = true;
        this.M.modelo = mod;
        mod.cont.setAlpha(0).setScale(0.2);
        // superficie del modelo ampliada en la mitad izquierda de la pantalla
        var semM = 100 + Math.floor(Math.random() * 900);
        this.M.izq.setTexture(this.texHuella(r.modelo, semM, A.wMitad, A.hMitad, 1.4)).setVisible(true).setAlpha(0);
        this.M.der.setVisible(false);
        this.M.placas = r.opciones.map(function (id, k) {
            var sem = id === r.modelo ? semM + 37 : 300 + Math.floor(Math.random() * 900);
            var key = self.texHuella(id, sem, A.wPlaca, A.hPlaca, 1);
            var im = self.cosa(self.add.image(xs[k], A.yPlaca, key).setDepth(30));
            var ang = id === r.modelo ? (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 6) : (Math.random() - 0.5) * 8;
            im.setAngle(ang);
            var big = self.texHuella(id, sem, A.wMitad, A.hMitad, 1.4);
            return { id: id, im: im, x: xs[k], y: A.yPlaca, ang: ang, big: big, hecho: false, k: k };
        });
        sonar("proyeccion");
        this.M.escaneo = 0;
        return Promise.all([
            this.tw({ targets: mod.cont, alpha: 1, scale: 0.5, duration: 600, ease: "Back.easeOut" }),
            this.tw({ targets: this.M.izq, alpha: 1, duration: 700 }),
            Promise.all(this.M.placas.map(function (p, k) { p.im.x = p.x + 900; return sleep(k * 120).then(function () { sonar("aparece"); return self.tw({ targets: p.im, x: p.x, duration: 600, ease: "Back.easeOut" }); }); }))
        ]).then(function () { self.M.escaneo = -1; });
    };
    function placaEn(M, x, y) {
        var A = L.huellas;
        return (M.placas || []).filter(function (p) { return !p.hecho && Math.abs(x - p.im.x) < A.wPlaca / 2 + 8 && Math.abs(y - p.im.y) < A.hPlaca / 2 + 12; })[0] || null;
    }
    function enPantallaDer(x, y) { var d = L.huellas.der; return Math.abs(x - d.x) < L.huellas.wMitad / 2 && Math.abs(y - d.y) < L.huellas.hMitad / 2; }
    GESTOS.huellas = {
        subir: function (x, y, p) {
            if (p.mov > 30) return;
            var M = this.M, pl = placaEn(M, x, y);
            if (!pl && enPantallaDer(x, y) && M.obs && M.obsListo) pl = M.obs;
            if (!pl) return;
            this.motaMira(pl.x);
            if (M.obs === pl && M.obsListo) return this.jugadaHuella(pl);
            return this.observar(pl);
        }
    };
    P.observar = function (pl) {
        var self = this, M = this.M, A = L.huellas, ant = M.obs;
        M.obs = pl; M.obsListo = false;
        if (ant && ant !== pl) this.tw({ targets: ant.im, y: ant.y, scale: 1, angle: ant.ang, duration: 260 });
        sonar("escaneo");
        sonar(ficha(pl.id).sonido || "aparece");
        M.der.setTexture(pl.big).setVisible(true).setAlpha(0).setScale(0.4).setPosition(A.der.x, A.der.y);
        this.chispas(pl.im.x, pl.im.y, 8, "chispa", [0x99e9f2, 0xffffff], { vel: 120, g: 0, vida: 0.6, s: 0.35, add: true });
        return Promise.all([
            this.tw({ targets: pl.im, y: pl.y - 20, scale: 1.1, angle: 0, duration: 260, ease: "Back.easeOut" }),
            this.tw({ targets: M.der, alpha: 1, scale: 1, duration: 360, ease: "Back.easeOut" }),
            this.anim(Number(S.act.escaneoMs) || 1300, function (t) { M.escaneo = t; })
        ]).then(function () { M.escaneo = -1; if (M.obs === pl) M.obsListo = true; });
    };
    P.jugadaHuella = function (pl, demo) {
        var self = this, M = this.M, mod = M.modelo;
        this.ocupado = true;
        M.obsListo = false;
        var ok = demo ? true : pl.id === this.reto.pareja;
        if (ok) {
            pl.hecho = true;
            var anim = this.aciertoHuella(pl, mod);
            if (!demo) this.jugo(pl.id, anim);
            return anim;
        }
        this.jugo(pl.id);
        return this.errorHuella(pl);
    };
    P.aciertoHuella = function (pl, mod) {
        var self = this, M = this.M, A = L.huellas, col = acento(this.reto ? this.reto.modelo : pl.id);
        sonar("proyeccion"); sonar("armonia");
        this.destello(0x99e9f2, 0.35);
        pl.im.setTint(0xfff3bf);
        // haz de partículas de la placa al modelo y de vuelta
        var viaje = function (x0, y0, x1, y1) {
            var bola = self.img("resplandor", x0, y0, 0.3).setDepth(60).setTint(col).setBlendMode(Phaser.BlendModes.ADD);
            return self.anim(520, function (t) { bola.x = lerp(x0, x1, t); bola.y = lerp(y0, y1, t) - Math.sin(t * Math.PI) * 60; self.chispas(bola.x, bola.y, 1, "estrellita", [col, 0xffffff], { vel: 30, g: 0, vida: 0.5, s: 0.3, add: true }); })
                .then(function () { bola.destroy(); });
        };
        return viaje(pl.im.x, pl.im.y, mod.cont.x, mod.cont.y).then(function () {
            self.chispas(mod.cont.x, mod.cont.y, 18, "estrellita", [col, DORADO, 0xffffff], { vel: 220, g: 80, vida: 1, s: 0.4, add: true });
            self.tw({ targets: mod.cont, scale: 0.58, duration: 200, yoyo: true });
            return viaje(mod.cont.x, mod.cont.y, pl.im.x, pl.im.y);
        }).then(function () {
            // las dos mitades de la pantalla se juntan: los patrones coinciden y brillan
            return Promise.all([
                self.tw({ targets: M.der, x: 640, duration: 500, ease: "Sine.easeInOut" }),
                self.tw({ targets: M.izq, x: 640, duration: 500, ease: "Sine.easeInOut" })
            ]);
        }).then(function () {
            M.junta = 1;
            self.chispas(640, 150, 24, "estrellita", [col, 0xffffff, DORADO], { vel: 260, g: 60, vida: 1, s: 0.4, add: true });
            self.M.panel = 1;
            self.M.paneles.forEach(function (p) { p.im.setTexture(pl.big).setAlpha(0.8).setTint(0xffffff).setDisplaySize(150, 128); });
            self.motaSalta(2);
            return self.insignia(640, 300);
        }).then(function () { return sleep(300); });
    };
    P.errorHuella = function (pl) {
        var self = this, M = this.M, A = L.huellas;
        sonar("desacuerdo");
        this.motaDuda();
        pl.im.setTint(0xffc9c9);
        M.diferencias = 1;
        return Promise.all([this.sacudir(M.izq, 500, 6), this.sacudir(M.der, 500, 6)]).then(function () { return sleep(900); }).then(function () {
            M.diferencias = 0;
            pl.im.clearTint();
            M.obs = null;
            return Promise.all([self.tw({ targets: pl.im, y: pl.y, scale: 1, angle: pl.ang, duration: 300 }), self.tw({ targets: M.der, alpha: 0, duration: 300 })]);
        }).then(function () { M.der.setVisible(false); self.ocupado = false; });
    };
    P.salidaHuellas = function () {
        var self = this, M = this.M, A = L.huellas;
        sonar("barrido");
        var ps = M.placas.map(function (p, k) { return sleep(k * 80).then(function () { return self.tw({ targets: p.im, x: p.im.x - 1000, duration: 500, ease: "Sine.easeIn" }); }); });
        ps.push(this.tw({ targets: [M.izq, M.der], alpha: 0, duration: 400 }));
        if (M.modelo) ps.push(this.tw({ targets: M.modelo.cont, alpha: 0, y: M.modelo.cont.y - 60, duration: 400 }));
        return Promise.all(ps).then(function () {
            M.placas.forEach(function (p) { p.im.destroy(); });
            M.placas = []; M.obs = null; M.junta = 0; M.panel = 0;
            M.izq.setPosition(A.izq.x, A.izq.y); M.der.setPosition(A.der.x, A.der.y).setVisible(false);
            M.paneles.forEach(function (p) { p.im.setAlpha(0.35).setTint(0x99e9f2); });
        });
    };
    P.dibujarHuellas = function (dt) {
        var M = this.M, A = L.huellas, g = this.gFx, b = this.gBase, t = this.t, self = this;
        g.clear(); b.clear();
        // burbujas de los tubos
        [[70, 0x3bc9db], [130, 0xf783ac], [1150, 0xffd43b], [1210, 0x69db7c]].forEach(function (tb, k) {
            var nivel = 300 + Math.sin(t * 0.7 + k) * 60;
            b.fillStyle(tb[1], 0.55); b.fillRoundedRect(tb[0] - 14, nivel, 28, 426 - nivel, 12);
            for (var j = 0; j < 3; j++) { var by = 426 - ((t * 40 + j * 50 + k * 20) % (426 - nivel)); b.fillStyle(0xffffff, 0.6); b.fillCircle(tb[0] + Math.sin(t * 3 + j) * 6, by, 3); }
        });
        // la lupa gira despacio sobre el modelo
        if (M.lupaIm) { M.lupaIm.setAngle(Math.sin(t * 0.8) * 10); M.lupaIm.y = 296 + Math.sin(t * 1.4) * 6; }
        // línea de escaneo en la pantalla y en la placa observada
        if (M.escaneo >= 0) {
            var y = A.izq.y - A.hMitad / 2 + M.escaneo * A.hMitad;
            g.lineStyle(5, 0x99e9f2, 0.9); g.lineBetween(A.izq.x - A.wMitad / 2, y, A.izq.x + A.wMitad / 2, y);
            if (M.der.visible) g.lineBetween(A.der.x - A.wMitad / 2, y, A.der.x + A.wMitad / 2, y);
            g.fillStyle(0x99e9f2, 0.12); g.fillRect(A.izq.x - A.wMitad / 2, y - 20, A.wMitad, 20);
            if (M.der.visible) g.fillRect(A.der.x - A.wMitad / 2, y - 20, A.wMitad, 20);
            if (M.obs) { var p = M.obs.im, ly = p.y - 60 + M.escaneo * 120; g.lineStyle(4, 0xffffff, 0.8); g.lineBetween(p.x - 90, ly, p.x + 90, ly); }
            if (M.modelo) { var mc = M.modelo.cont, my = mc.y - 60 + M.escaneo * 120; g.lineStyle(4, 0x99e9f2, 0.8); g.lineBetween(mc.x - 60, my, mc.x + 60, my); }
        }
        // marcas de diferencia (error): contornos de colores distintos en cada mitad
        if (M.diferencias) {
            var r0 = azar(7);
            for (var k = 0; k < 3; k++) {
                g.lineStyle(4, 0xff8787, 0.9); g.strokeCircle(A.izq.x + (r0() - 0.5) * 150, A.izq.y + (r0() - 0.5) * 100, 22 + r0() * 10);
                g.lineStyle(4, 0xffd43b, 0.9); g.strokeCircle(A.der.x + (r0() - 0.5) * 150, A.der.y + (r0() - 0.5) * 100, 22 + r0() * 10);
            }
            g.lineStyle(6, 0xff8787, 0.8); g.lineBetween(640, 70, 640, 230);
        }
        if (M.junta) { g.lineStyle(8, 0xfff3bf, 0.5 + Math.sin(t * 6) * 0.3); g.strokeRoundedRect(400, 60, 480, 182, 20); }
        // placa observada: aro de luz
        (M.placas || []).forEach(function (p) {
            if (p.hecho) { g.lineStyle(6, 0xffd43b, 0.9); g.strokeRoundedRect(p.im.x - A.wPlaca / 2 - 6, p.im.y - A.hPlaca / 2 - 4, A.wPlaca + 12, A.hPlaca + 12, 20); }
            else if (M.obs === p) { g.lineStyle(5, 0x99e9f2, 0.6 + Math.sin(t * 5) * 0.3); g.strokeRoundedRect(p.im.x - A.wPlaca / 2 - 6, p.im.y - A.hPlaca / 2 - 4, A.wPlaca + 12, A.hPlaca + 12, 20); }
            b.fillStyle(0x000000, 0.25); b.fillEllipse(p.x, p.y + A.hPlaca / 2 + 8, A.wPlaca * 0.9, 18);
        });
        // los paneles del fondo cambian de patrón despacio
        M.panelT += dt;
        if (!M.panel && M.panelT > 4) { M.panelT = 0; (M.paneles || []).forEach(function (p) { self.tw({ targets: p.im, alpha: 0.15, duration: 400, yoyo: true }); }); }
    };
    P.celebrarHuellas = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("proyeccion");
        this.destello(0x99e9f2, 0.5);
        // mosaico gigante con las huellas encontradas
        var lista = S.parejas[S.a] || [], ims = [];
        lista.forEach(function (pr, k) {
            var key = self.texHuella(pr[0], 500 + k, 220, 160, 1.2);
            var x = 640 + ((k % 2) - 0.5) * 240, y = 300 + (Math.floor(k / 2) - 0.5) * 180;
            var im = self.cosa(self.add.image(640, 360, key).setDepth(62).setScale(0.1).setAlpha(0));
            ims.push(im);
            setTimeout(function () { if (escena) { sonar("aparece"); self.tw({ targets: im, x: x, y: y, scale: 1, alpha: 1, duration: 600, ease: "Back.easeOut" }); } }, k * 220);
        });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 4, "confeti", CONFETI, { vel: 80, g: 160, vida: 4, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 120);
        this.motaGira();
        return sleep(1400).then(function () {
            return self.anim(1600, function (t) { ims.forEach(function (im, k) { im.setAngle(Math.sin(t * Math.PI * 2 + k) * 6); }); });
        }).then(function () { clearInterval(lluvia); });
    };

    // ================================================================== ACTIVIDAD 4: la Fábrica de Parejas

    P.montarFabrica = function () {
        var F = L.fabrica;
        this.M = { cinta: { off: 0, parada: 0, vel: Number(S.act.cintaPxS) || 60 }, piezas: [], molde: null, carro: { x: 900, gancho: 0, lleva: null }, giro: 0, velGiro: 0.6, tubos: 0, estante: [], humo: 0, palanca: 0, gap: 0 };
        this.ponerMota(F.mota, 0.42);
        this.M.palancaIm = this.cosa(this.img("palanca", F.palanca.x, F.palanca.y + 90, 0.8).setOrigin(0.5, 0.88).setDepth(31));
    };
    P.ponerFabrica = function (r) {
        var self = this, F = L.fabrica, n = r.opciones.length;
        var fig = (S.act.figuras || ["osito"])[Math.floor(Math.random() * (S.act.figuras || ["osito"]).length)];
        this.M.fig = fig;
        var kIzq = "pz-" + r.modelo + "-" + fig + "-izq";
        this.lienzoTex(kIzq, lienzoPieza(r.modelo, fig, "izq"));
        var mod = this.cosa(this.add.image(F.molde.x, F.molde.y, kIzq).setOrigin(1, 0.5).setDepth(30).setAlpha(0));
        this.M.molde = { izq: mod, der: null, id: r.modelo };
        this.M.modelo = { id: r.modelo, cont: mod };
        this.M.piezas = r.opciones.map(function (id, k) {
            var key = "pz-" + id + "-" + fig + "-der";
            self.lienzoTex(key, lienzoPieza(id, fig, "der"));
            var im = self.cosa(self.add.image(-200, F.yCinta - 60, key).setOrigin(0.5, 0.5).setDepth(32));
            return { id: id, im: im, k: k, base: k * (W / n), estado: "cinta", hecho: false };
        });
        this.M.cinta.parada = 0;
        sonar("cinta");
        sonar("brazo");
        return this.tw({ targets: mod, alpha: 1, duration: 500 }).then(function () { return sleep(500); });
    };
    function piezaEn(M, x, y) {
        return (M.piezas || []).filter(function (p) { return p.estado === "cinta" && Math.abs(x - p.im.x) < 66 && Math.abs(y - p.im.y) < 98; })[0] || null;
    }
    function enPalanca(x, y) { var pl = L.fabrica.palanca; return Math.abs(x - pl.x) < 70 && y > pl.y - 140 && y < pl.y + 110; }
    GESTOS.fabrica = {
        subir: function (x, y, p) {
            if (p.mov > 30) return;
            var M = this.M;
            if (enPalanca(x, y)) { if (M.molde && M.molde.der) return this.bajarPalanca(); sonar("palanca"); return this.sacudir(M.palancaIm, 250, 3); }
            var pz = piezaEn(M, x, y);
            if (pz) { this.motaMira(pz.im.x); return this.tomarPieza(pz); }
        }
    };
    /** El brazo de la grúa toma la pieza de la cinta y la lleva al molde (si había otra, la devuelve). */
    P.tomarPieza = function (pz) {
        var self = this, M = this.M, F = L.fabrica, car = M.carro;
        this.ocupado = true;
        M.cinta.parada = 99;
        var previa = M.molde.der;
        var paso = previa ? this.devolverPieza(previa) : Promise.resolve();
        sonar("agarrar");
        pz.estado = "brazo";
        this.chispas(pz.im.x, pz.im.y, 8, "chispa", [DORADO, 0xffffff], { vel: 100, g: 0, vida: 0.5, s: 0.35, add: true });
        return paso.then(function () {
            sonar("brazo");
            return self.tw({ targets: car, x: pz.im.x, duration: 500, ease: "Sine.easeInOut" });
        }).then(function () { return self.tw({ targets: car, gancho: 0.75, duration: 300 }); })
          .then(function () {
            car.lleva = pz;
            sonar(ficha(pz.id).sonido || "aparece");
            return self.tw({ targets: car, gancho: 0, duration: 300 });
        }).then(function () {
            sonar("brazo");
            return self.tw({ targets: car, x: F.molde.x + 58, duration: 700, ease: "Sine.easeInOut" });
        }).then(function () { return self.tw({ targets: car, gancho: 0.06, duration: 300 }); })
          .then(function () {
            car.lleva = null;
            pz.estado = "molde";
            pz.im.setOrigin(0, 0.5).setPosition(F.molde.x + 10, F.molde.y);
            M.molde.der = pz;
            M.gap = 10;
            sonar("soltar");
            return self.tw({ targets: car, gancho: 0, duration: 300 });
        }).then(function () { self.ocupado = false; M.cinta.parada = 2; });
    };
    P.devolverPieza = function (pz) {
        var self = this, M = this.M;
        M.molde.der = null;
        pz.estado = "vuelve";
        pz.im.setOrigin(0.5, 0.5);
        sonar("regreso");
        return this.tw({ targets: pz.im, y: L.fabrica.yCinta - 60, x: pz.im.x + 40, duration: 450, ease: "Sine.easeIn" }).then(function () { pz.estado = "cinta"; pz.base = pz.im.x - M.cinta.off; });
    };
    P.bajarPalanca = function (demo) {
        var self = this, M = this.M, F = L.fabrica, pz = M.molde.der;
        this.ocupado = true;
        sonar("palanca");
        return this.tw({ targets: M.palancaIm, angle: 38, duration: 260, ease: "Back.easeIn" }).then(function () {
            // la prensa junta las dos mitades y el escáner pasa por las dos caras
            sonar("escaneo");
            return self.anim(900, function (t) { M.gap = 10 * (1 - t); pz.im.x = F.molde.x + M.gap; M.escaneo = t; });
        }).then(function () {
            M.escaneo = -1;
            var ok = demo ? true : pz.id === self.reto.pareja;
            self.tw({ targets: M.palancaIm, angle: 0, duration: 400, ease: "Back.easeOut" });
            if (ok) {
                pz.hecho = true;
                var anim = self.aciertoFabrica(pz, demo);
                if (!demo) self.jugo(pz.id, anim);
                return anim;
            }
            self.jugo(pz.id);
            return self.errorFabrica(pz);
        });
    };
    P.aciertoFabrica = function (pz, demo) {
        var self = this, M = this.M, F = L.fabrica, izq = M.molde.izq, col = acento(pz.id);
        sonar("ensamble");
        sonar("engranaje");
        M.velGiro = 6; M.tubos = 1;
        this.destello(0xd3f9d8, 0.35);
        this.chispas(F.molde.x, F.molde.y, 20, "estrellita", [DORADO, 0xffffff, col], { vel: 220, g: 80, vida: 1, s: 0.4, add: true });
        // la figura completa entra en la caldera y sale como juguete por la boca
        var juguete = this.add.container(F.molde.x, F.molde.y).setDepth(33);
        izq.setPosition(0, 0); pz.im.setPosition(0, 0);
        juguete.add([izq, pz.im]);
        this.cosa(juguete);
        return this.tw({ targets: juguete, scale: 1.12, duration: 220, yoyo: true }).then(function () {
            return self.tw({ targets: juguete, x: F.caldera.x, y: F.caldera.y - 20, scale: 0.3, alpha: 0.2, duration: 600, ease: "Sine.easeIn" });
        }).then(function () {
            sonar("vapor");
            M.humo = 1.2;
            return self.sacudir(self.fondo, 400, 3);
        }).then(function () {
            juguete.setPosition(F.boca.x, F.boca.y).setScale(0.2).setAlpha(1);
            self.chispas(F.boca.x, F.boca.y, 16, "chispa", [DORADO, 0xffffff, col], { vel: 180, g: 120, vida: 0.8, s: 0.4, add: true });
            sonar("medalla");
            var k = M.estante.length, dst = F.estante[k % 4];
            M.estante.push(juguete);
            return self.tw({ targets: juguete, x: dst.x, y: dst.y, scale: 0.5, duration: 800, ease: "Sine.easeInOut" });
        }).then(function () {
            M.velGiro = 0.6; M.tubos = 0;
            self.motaSalta(2);
            return demo ? sleep(300) : self.insignia(F.molde.x, F.molde.y - 80);
        });
    };
    P.errorFabrica = function (pz) {
        var self = this, M = this.M, F = L.fabrica;
        sonar("desacuerdo");
        M.humo = 0.6; M.gris = 1;
        this.motaDuda();
        return Promise.all([this.sacudir(this.fondo, 400, 4), this.anim(400, function (t) { M.gap = Math.sin(t * Math.PI) * 30; pz.im.x = F.molde.x + M.gap + 10 * t; })]).then(function () {
            M.gris = 0;
            var car = M.carro;
            sonar("brazo");
            return self.tw({ targets: car, x: F.molde.x + 58, gancho: 0.06, duration: 400 });
        }).then(function () {
            var car = M.carro; car.lleva = pz; M.molde.der = null; pz.estado = "brazo"; pz.im.setOrigin(0.5, 0.5);
            return self.tw({ targets: car, gancho: 0, duration: 250 });
        }).then(function () {
            var car = M.carro, libre = self.huecoCinta();
            return self.tw({ targets: car, x: libre, duration: 600 }).then(function () { return self.tw({ targets: car, gancho: 0.75, duration: 250 }); }).then(function () {
                car.lleva = null; pz.estado = "cinta"; pz.im.setPosition(libre, F.yCinta - 60); pz.base = libre - M.cinta.off; sonar("soltar");
                return self.tw({ targets: car, gancho: 0, duration: 250 });
            });
        }).then(function () { self.ocupado = false; M.cinta.parada = 2; });
    };
    /** Un lugar visible y libre de la cinta para devolver una pieza. */
    P.huecoCinta = function () {
        var M = this.M, xs = (M.piezas || []).filter(function (p) { return p.estado === "cinta"; }).map(function (p) { return p.im.x; });
        for (var x = 200; x < 1100; x += 60) if (xs.every(function (q) { return Math.abs(q - x) > 160; })) return x;
        return 640;
    };
    P.salidaFabrica = function () {
        var self = this, M = this.M;
        sonar("cinta");
        var ps = (M.piezas || []).filter(function (p) { return !p.hecho; }).map(function (p) { return self.tw({ targets: p.im, x: p.im.x + 900, duration: 700, ease: "Sine.easeIn" }); });
        return Promise.all(ps).then(function () {
            (M.piezas || []).forEach(function (p) { if (!p.hecho) p.im.destroy(); });
            M.piezas = []; M.molde = null;
        });
    };
    P.dibujarFabrica = function (dt) {
        var M = this.M, F = L.fabrica, g = this.gFx, b = this.gBase, o = this.gObj, t = this.t, self = this;
        g.clear(); b.clear(); o.clear();
        // cinta: avanza en bucle salvo cuando el niño toca (se detiene un rato)
        var ci = M.cinta;
        if (ci.parada > 0) ci.parada -= dt; else ci.off += ci.vel * dt;
        var n = (M.piezas || []).length || 1;
        (M.piezas || []).forEach(function (p) {
            if (p.estado !== "cinta") return;
            var x = ((p.base + ci.off) % (W + 160) + W + 160) % (W + 160) - 80;
            p.im.x = x; p.im.y = F.yCinta - 60 + Math.sin(t * 8 + p.k) * 1;
        });
        var yc = F.yCinta;
        b.fillStyle(0x343a40, 1); b.fillRoundedRect(-10, yc + 30, W + 20, 24, 12);
        b.fillStyle(0x495057, 1); b.fillRect(0, yc + 34, W, 6);
        for (var x = -((ci.off) % 40); x < W; x += 40) { b.fillStyle(0x212529, 1); b.fillRect(x, yc + 30, 4, 24); }
        for (x = 20; x < W; x += 80) { b.fillStyle(0x868e96, 1); b.fillCircle(x, yc + 42, 9); b.lineStyle(2, 0x212529, 1); b.lineBetween(x, yc + 42, x + Math.cos(-ci.off / 9) * 8, yc + 42 + Math.sin(-ci.off / 9) * 8); }
        if (M.tubos) for (x = -((t * 300) % 120); x < W; x += 120) { b.fillStyle(0x69db7c, 0.9); b.fillTriangle(x, yc + 36, x + 20, yc + 42, x, yc + 48); }
        // engranajes de la pared
        M.giro += M.velGiro * dt;
        [[470, 150, 50, 1, 12], [810, 150, 40, -1, 10], [1060, 200, 30, 1, 8], [530, 220, 26, -1, 8]].forEach(function (e) {
            var a0 = M.giro * e[3] * (60 / e[2]);
            var pts = [];
            for (var i = 0; i < e[4] * 2; i++) { var a = a0 + i * Math.PI / e[4], rr = i % 2 ? e[2] * 0.8 : e[2]; pts.push({ x: e[0] + Math.cos(a) * rr, y: e[1] + Math.sin(a) * rr }); }
            b.fillStyle(0xadb5bd, 1); b.fillPoints(pts, true); b.lineStyle(3, 0x495057, 1); b.strokePoints(pts, true);
            b.fillStyle(0x495057, 1); b.fillCircle(e[0], e[1], e[2] * 0.3);
        });
        // tubos luminosos: laten, y con la fábrica activa corren luces
        var tl = 0.4 + Math.sin(t * 2) * 0.15 + (M.tubos ? 0.5 : 0);
        g.fillStyle(0x3bc9db, tl * 0.4); g.fillCircle(420, 200, 10 + tl * 6);
        g.fillStyle(0xf783ac, tl * 0.4); g.fillCircle(880, 180, 10 + tl * 6);
        // humo de la chimenea (de colores; gris si algo no encaja)
        if (M.humo > 0) M.humo -= dt * 0.5;
        if (Math.random() < 0.08 + Math.max(0, M.humo) * 0.5) this.chispas(F.caldera.x + (Math.random() - 0.5) * 30, F.caldera.y - 190, 1, "pelusa", M.gris ? [0x868e96, 0xadb5bd] : [0xffc9c9, 0xd0bfff, 0xa5d8ff, 0xb2f2bb], { vel: 30, g: -40, vida: 2, s: 0.9, ang: -Math.PI / 2, abre: 0.6 });
        // molde: hueco que late cuando espera la pieza
        if (M.molde && !M.molde.der && !M.demoOcupa) {
            g.lineStyle(4, 0xffe066, 0.5 + Math.sin(t * 5) * 0.4); g.strokeRoundedRect(F.molde.x + 6, F.molde.y - 92, 94, 184, 16);
        }
        if (M.escaneo >= 0 && M.escaneo != null) { var ys = F.molde.y - 90 + M.escaneo * 180; g.lineStyle(5, 0x99e9f2, 0.9); g.lineBetween(F.molde.x - 110, ys, F.molde.x + 110, ys); }
        // grúa: carro en el riel, cable y pinza (lleva la pieza colgando)
        var car = M.carro, yr = F.yRiel, largo = car.gancho * (F.yCinta - yr - 70);
        o.fillStyle(0xfab005, 1); o.fillRoundedRect(car.x - 34, yr - 22, 68, 30, 8); o.lineStyle(3, 0x7a5500, 1); o.strokeRoundedRect(car.x - 34, yr - 22, 68, 30, 8);
        o.fillStyle(0x343a40, 1); o.fillCircle(car.x - 20, yr - 18, 6); o.fillCircle(car.x + 20, yr - 18, 6);
        o.lineStyle(4, 0x343a40, 1); o.lineBetween(car.x, yr + 8, car.x, yr + 8 + largo);
        var py = yr + 8 + largo;
        o.lineStyle(6, 0x868e96, 1); o.lineBetween(car.x, py, car.x - 18, py + 18); o.lineBetween(car.x, py, car.x + 18, py + 18);
        if (car.lleva) car.lleva.im.setPosition(car.x, py + 60);
        // palanca: brilla cuando hay pieza en el molde
        if (M.molde && M.molde.der && !this.ocupado) { g.lineStyle(5, 0xff8787, 0.5 + Math.sin(t * 5) * 0.4); g.strokeCircle(F.palanca.x, F.palanca.y - 60, 40); }
        // juguetes del estante se mecen
        (M.estante || []).forEach(function (j, k) { if (j.active) j.angle = Math.sin(t * 2 + k) * (M.baile ? 14 : 3); });
    };
    P.celebrarFabrica = function () {
        var self = this, M = this.M;
        sonar("fanfarria"); sonar("motor");
        M.velGiro = 8; M.tubos = 1; M.baile = 1; M.cinta.vel = 260; M.cinta.parada = 0;
        this.destello(0xd3f9d8, 0.5);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, "confeti", CONFETI, { vel: 80, g: 160, vida: 4, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 100);
        (M.estante || []).forEach(function (j, k) { if (j.active) self.tw({ targets: j, y: j.y - 24, duration: 260, yoyo: true, repeat: 4, delay: k * 120 }); });
        this.motaGira();
        return sleep(3200).then(function () { clearInterval(lluvia); M.velGiro = 0.6; M.tubos = 0; M.baile = 0; M.cinta.vel = Number(S.act.cintaPxS) || 60; });
    };

    // ------------------------------------------------------------------ ciclo de actividades y retos

    var MONTAR = { portal: "montarPortal", baul: "montarBaul", huellas: "montarHuellas", fabrica: "montarFabrica" };
    var PONER = { portal: "ponerPortal", baul: "ponerBaul", huellas: "ponerHuellas", fabrica: "ponerFabrica" };
    var DIBUJAR = { portal: "dibujarPortal", baul: "dibujarBaul", huellas: "dibujarHuellas", fabrica: "dibujarFabrica" };
    var CELEBRAR = { portal: "celebrarPortal", baul: "celebrarBaul", huellas: "celebrarHuellas", fabrica: "celebrarFabrica" };
    var SALIDA = { portal: "salidaPortal", baul: "salidaBaul", huellas: "salidaHuellas", fabrica: "salidaFabrica" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gObj.clear(); this.gFx.clear(); this.gTop.clear();
        this.mota.setVisible(false).setAngle(0);
        this.M = {};
        this.reto = null;
        this.ocupado = false;
    };
    P.escenario = function (a, conBarrido) {
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "portal";
        S.a = a; S.act = act;
        var cambiar = function () { self.limpiar(); self.mec = mec; self.fondo.setTexture("fondo-" + mec); self[MONTAR[mec]](); };
        if (!conBarrido) { cambiar(); return Promise.resolve(); }
        sonar("barrido");
        this.barra.setAlpha(1).setX(-200);
        return Promise.all([
            this.tw({ targets: this.barra, x: W + 200, duration: 1100, ease: "Sine.easeInOut" }),
            this.tw({ targets: this.velo, alpha: 0.92, duration: 520, ease: "Sine.easeIn" }).then(function () { cambiar(); return self.tw({ targets: self.velo, alpha: 0, duration: 560, ease: "Sine.easeOut" }); })
        ]).then(function () { self.barra.setAlpha(0); });
    };
    /** Empieza una actividad: escenario (con barrido si cambia) y contexto de sorteo nuevo. */
    P.cargarActividad = function (a) {
        this.entradaOn = false;
        this.resueltos = 0;
        S.parejas[a] = [];
        S.ctxAct = { gruposUsados: [], objsUsados: [], posAnterior: -1, posCuentas: {} };
        var mec = (S.acts[a] || {}).mecanica || "portal";
        return this.escenario(a, this.mec != null && (this.mec !== mec || !!this.reto));
    };
    /** Empieza el reto i: retira lo del reto anterior, sortea y coloca lo nuevo. */
    P.cargarReto = function (i) {
        var self = this, act = S.act, mec = this.mec;
        this.entradaOn = false;
        S.i = i;
        var salida = this.reto ? this[SALIDA[mec]]() : Promise.resolve();
        return salida.then(function () {
            self.objs.slice().forEach(function (o) { if (!(mec === "fabrica" && o.estante)) self.quitarObj(o); });
            if (mec === "portal" && self.M.fus) self.M.fus = null;
            var c = S.ctxAct, clave = "pednia-pareja-" + act.id + "-" + i, anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var r = R.sortearReto(act, i, S.fichas, S.grupos, Math.random, {
                gruposUsados: c.gruposUsados, objsUsados: c.objsUsados, modelosPartida: S.partida.modelos,
                posAnterior: c.posAnterior, posCuentas: c.posCuentas, primeraVez: S.primeraVez && act.mecanica === "portal" && i === 0, firmaAnterior: anterior
            });
            if (r.respaldo) console.warn("[Pareja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            try { global.sessionStorage.setItem(clave, r.firma); } catch (e) { /* nada */ }
            if (act.mecanica === "portal" && i === 0) S.primeraVez = false;
            c.gruposUsados.push(r.grupo);
            c.objsUsados = c.objsUsados.concat(r.opciones, [r.modelo]);
            c.posAnterior = r.pos;
            c.posCuentas[r.pos] = (c.posCuentas[r.pos] || 0) + 1;
            S.partida.modelos.push(r.modelo);
            self.reto = r;
            self.estado = "presentando";
            self.ocupado = false;
            return self[PONER[mec]](r);
        });
    };
    P.celebrarActividad = function () { this.entradaOn = false; this.estado = "celebrando"; return this[CELEBRAR[this.mec]](); };

    P.senalar = function (que) {
        var self = this, mec = this.mec, pts = [];
        if (mec === "portal") pts = que === "opciones" ? this.objs.filter(function (o) { return o.flota; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; }) : [L.portal.modelo, L.portal.centro];
        else if (mec === "baul") pts = que === "opciones" ? (this.M.cajones || []).map(function (c) { return c; }) : [L.baul.tapa];
        else if (mec === "huellas") pts = que === "opciones" ? (this.M.placas || []).map(function (p) { return { x: p.x, y: p.y }; }) : [L.huellas.modelo, { x: 640, y: 150 }];
        else pts = que === "opciones" ? [{ x: 640, y: L.fabrica.yCinta }] : [L.fabrica.molde, { x: L.fabrica.palanca.x, y: L.fabrica.palanca.y - 60 }];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.6); sonar("chispa"); } }, i * 240); });
        return sleep(380 + pts.length * 240);
    };

    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "portal") { this.onda(L.portal.centro.x, L.portal.centro.y, 0xffe066, 2.4); this.objs.forEach(function (o, i) { if (o.flota && !o.hecho) setTimeout(function () { if (escena && o.vivo) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 120); }); }
        else if (mec === "baul") (M.cajones || []).forEach(function (c, i) { setTimeout(function () { if (escena) self.onda(c.x, c.y, 0xffe066, 1.3); }, i * 200); });
        else if (mec === "huellas") (M.placas || []).forEach(function (p, i) { if (!p.hecho) setTimeout(function () { if (escena) self.onda(p.im.x, p.im.y, 0x99e9f2, 1.4); }, i * 200); });
        else if (mec === "fabrica") { if (M.molde && M.molde.der) this.onda(L.fabrica.palanca.x, L.fabrica.palanca.y - 60, 0xff8787, 1.6); else (M.piezas || []).forEach(function (p, i) { if (p.estado === "cinta") setTimeout(function () { if (escena) self.onda(p.im.x, p.im.y, 0xffe066, 1.2); }, i * 200); }); }
        this.motaSalta(1);
    };

    // ------------------------------------------------------------------ demo con la pluma (no revela respuestas)

    P.manoA = function (mano, x0, y0, x1, y1, ms, fase, alPaso) {
        var self = this, n = Math.max(4, Math.round((ms || 800) / 50));
        var paso = Promise.resolve();
        for (var i = 1; i <= n; i++) (function (k) {
            paso = paso.then(function () {
                if (self.demoCancel) return;
                var x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n);
                mano(x, y, fase || "viaja");
                if (alPaso) alPaso(x, y);
                return sleep(50);
            });
        })(i);
        return paso;
    };
    P.tocarDemo = function (mano, x, y) { var self = this; mano(x, y, "presiona"); sonar("agarrar"); return sleep(300).then(function () { mano(x, y + 30, "viaja"); return sleep(250); }); };
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "pluma", idP = d.pareja || "pluma";
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        if (mec === "portal") {
            var m = L.portal, mod = this.crearObj(idM, m.modelo.x, m.modelo.y, 0.6); mod.demo = true; mod.modelo = true;
            var o = this.crearObj(idP, m.ops[3][1].x, m.ops[3][1].y, 0.48); o.demo = true; o.flota = true; o.k = 1;
            this.M.modelo = mod;
            return this.entranObjs([mod, o]).then(function () { mano(o.cont.x, o.cont.y, "aparece"); return sleep(600); })
                .then(function () { if (self.demoCancel) return; mano(o.cont.x, o.cont.y, "presiona"); sonar("agarrar"); return sleep(300); })
                .then(function () { self.M.cerca = 1; return self.manoA(mano, o.cont.x, o.cont.y, m.centro.x + 40, m.centro.y, 1300, "presiona", function (x, y) { o.cont.x = x; o.cont.y = y; }); })
                .then(function () { if (self.demoCancel) return; mano(m.centro.x + 120, m.centro.y + 120, "viaja"); emitir("demoAcierto"); return self.jugadaPortal(o, true); })
                .then(function () { var f = self.M.fus; self.M.fus = null; self.M.modelo = null; if (f) return self.tw({ targets: [f.im, f.halo], alpha: 0, scale: 0.01, duration: 500 }); })
                .then(hecho, hecho);
        }
        if (mec === "baul") {
            var B = L.baul, mb = this.crearObj(idM, B.tapa.x, B.tapa.y, 0.42); mb.demo = true; mb.modelo = true;
            this.M.modelo = mb;
            var c = { id: idP, x: 640, y: B.yCajon, abre: 0, o: null, visto: false, brilla: 1, k: 0 };
            this.M.cajones = [c];
            return this.entranObjs([mb]).then(function () { mano(c.x, c.y, "aparece"); return sleep(500); })
                .then(function () { return self.tocarDemo(mano, c.x, c.y); })
                .then(function () { return self.abrirCajon(c, true); })
                .then(function (ob) { if (self.demoCancel || !ob) return; ob.demo = true; return self.manoA(mano, c.x, c.y + 30, ob.cont.x, ob.cont.y, 500).then(function () { return self.tocarDemo(mano, ob.cont.x, ob.cont.y); }).then(function () { emitir("demoAcierto"); return self.jugadaBaul(ob, true); }); })
                .then(function () { self.M.cajones = []; self.M.modelo = null; self.ocupado = false; })
                .then(hecho, function () { self.M.cajones = []; return hecho(); });
        }
        if (mec === "huellas") {
            var A = L.huellas, mh = this.crearObj(idM, A.modelo.x, A.modelo.y, 0.5); mh.demo = true; mh.modelo = true;
            this.M.modelo = mh;
            this.M.izq.setTexture(this.texHuella(idM, 11, A.wMitad, A.hMitad, 1.4)).setVisible(true).setAlpha(1);
            var key = this.texHuella(idP, 48, A.wPlaca, A.hPlaca, 1);
            var pl = { id: idP, im: this.cosa(this.add.image(640, A.yPlaca, key).setDepth(30)), x: 640, y: A.yPlaca, ang: 0, big: this.texHuella(idP, 48, A.wMitad, A.hMitad, 1.4), k: 0 };
            this.M.placas = [pl];
            return this.entranObjs([mh]).then(function () { mano(pl.x, pl.y, "aparece"); return sleep(500); })
                .then(function () { return self.tocarDemo(mano, pl.x, pl.y); })
                .then(function () { return self.observar(pl); })
                .then(function () { if (self.demoCancel) return; return self.tocarDemo(mano, pl.x, pl.y - 20).then(function () { emitir("demoAcierto"); return self.jugadaHuella(pl, true); }); })
                .then(function () { return self.salidaHuellas(); })
                .then(function () { self.M.modelo = null; self.ocupado = false; })
                .then(hecho, hecho);
        }
        if (mec === "fabrica") {
            var F = L.fabrica;
            this.lienzoTex("pz-demo-izq", lienzoPieza(idM, "estrella", "izq"));
            this.lienzoTex("pz-demo-der", lienzoPieza(idP, "estrella", "der"));
            var izq = this.cosa(this.add.image(F.molde.x, F.molde.y, "pz-demo-izq").setOrigin(1, 0.5).setDepth(30));
            var der = this.cosa(this.add.image(500, F.yCinta - 60, "pz-demo-der").setDepth(32));
            var pz = { id: idP, im: der, k: 0, base: 500, estado: "cinta" };
            this.M.molde = { izq: izq, der: null, id: idM };
            this.M.piezas = [pz];
            this.M.cinta.parada = 0;
            return sleep(900).then(function () { self.M.cinta.parada = 99; mano(pz.im.x, pz.im.y, "aparece"); return sleep(500); })
                .then(function () { return self.tocarDemo(mano, pz.im.x, pz.im.y); })
                .then(function () { return self.tomarPieza(pz); })
                .then(function () { if (self.demoCancel) return; return self.manoA(mano, F.molde.x, F.molde.y + 80, F.palanca.x, F.palanca.y - 60, 700).then(function () { return self.tocarDemo(mano, F.palanca.x, F.palanca.y - 60); }).then(function () { emitir("demoAcierto"); return self.bajarPalanca(true); }); })
                .then(function () { (self.M.estante || []).forEach(function (j) { j.destroy(); }); self.M.estante = []; self.M.piezas = []; self.M.molde = null; self.ocupado = false; })
                .then(hecho, hecho);
        }
        return Promise.resolve();
    };

    // ------------------------------------------------------------------ cinemática final: el Gran Mural de las Parejas

    P.cinematica = function (t) {
        var self = this;
        t = t || {};
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x1b0f3b).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.92, duration: 600 });
        var tit = this.cosa(this.texto(W / 2, 44, t.titulo || "El Gran Mural de las Parejas", 36, "#fff3bf", "#5c3a00").setDepth(84).setAlpha(0));
        this.tw({ targets: tit, alpha: 1, duration: 600 });
        var cuad = [{ x: 330, y: 210 }, { x: 950, y: 210 }, { x: 330, y: 500 }, { x: 950, y: 500 }];
        var cols = [0x7950f2, 0xe8590c, 0x1098ad, 0x2f9e44], bailarines = [];
        var g = this.cosa(this.add.graphics().setDepth(81));
        cuad.forEach(function (q, a) {
            g.fillStyle(cols[a], 0.85); g.fillRoundedRect(q.x - 290, q.y - 128, 580, 256, 28);
            g.lineStyle(6, 0xffffff, 0.9); g.strokeRoundedRect(q.x - 290, q.y - 128, 580, 256, 28);
            var act = S.acts[a] || {};
            self.cosa(self.texto(q.x, q.y - 100, (act.nombre || "").replace(/^¡|!$/g, ""), 20, "#ffffff", "#1b0f3b").setDepth(84));
            var lista = S.parejas[a] || [];
            lista.forEach(function (pr, k) {
                var x = q.x - 210 + k * 140;
                pr.forEach(function (id, j) {
                    var im = self.cosa(self.img("obj-" + id, x + (j ? 26 : -26), q.y + 20, 0.01).setDepth(83));
                    bailarines.push({ im: im, y0: q.y + 20, f: k + a, j: j });
                    setTimeout(function () { if (escena) self.tw({ targets: im, scale: 0.27 / kz("obj-" + id), duration: 500, ease: "Back.easeOut" }); }, 300 + (a * 4 + k) * 90);
                });
            });
        });
        var med = this.cosa(this.img("medalla", W / 2, -200, 0.9).setDepth(86));
        var nom = this.cosa(this.texto(W / 2, -200, t.medalla || "", 26, "#fff3bf", "#5c3a00").setDepth(87));
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.9, confeti: true, ang: Math.PI / 2, abre: 1, depth: 88 }); }, 120);
        return this.anim(4200, function (p) {
            // baile coordinado de las parejas: saltitos alternados
            bailarines.forEach(function (b) { b.im.y = b.y0 - Math.abs(Math.sin(p * Math.PI * 8 + b.f + b.j * Math.PI / 2)) * 18; b.im.angle = Math.sin(p * Math.PI * 8 + b.f) * 8; });
        }, "Linear").then(function () {
            sonar("medalla");
            return Promise.all([
                self.tw({ targets: med, y: 340, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: nom, y: 470, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: g, alpha: 0.35, duration: 600 })
            ]);
        }).then(function () { self.chispas(W / 2, 340, 40, "estrellita", CONFETI, { vel: 360, g: 160, vida: 1.4, s: 0.5, depth: 88 }); return sleep(3600); })
          .then(function () { clearInterval(lluvia); });
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += dt;
        var self = this, pt = this.puntero;
        this.objs.forEach(function (o, i) {
            if (!o.vivo || !o.flota || o.hecho || (pt && pt.o === o) || self.ocupado) return;
            o.cont.y = o.y0 + Math.sin(self.t * 2 + (o.k || i)) * 4;
        });
        this.motas.forEach(function (m) { m.im.y -= m.v * dt; m.im.x += Math.sin(self.t + m.f) * 0.2; if (m.im.y < 70) { m.im.y = 600; m.im.x = Math.random() * W; } });
        if (this.mota.visible && this.motaBase && !this.mota.__tw) this.mota.x = this.motaBase.x + Math.sin(this.t * 1.3) * 3;
        if (this.mec && DIBUJAR[this.mec]) this[DIBUJAR[this.mec]](dt);
        if (this.entradaOn && this.ayudaAuto && !this.puntero && !this.ocupado) {
            this.tQuieto += dt;
            if (this.tQuieto > (Number(S.juego.ayudaMs) || 11000) / 1000) { this.tQuieto = 0; this.ayudaVisual(); emitir("ayuda"); }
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
    };

    // ------------------------------------------------------------------ montaje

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

    global.EscenaPareja = {
        montar: function (contenedor, config) {
            el = contenedor;
            S.cfg = config;
            S.fichas = config.objetos || {};
            S.grupos = config.grupos || {};
            S.acts = config.actividades || [];
            S.juego = config.juego || {};
            S.act = S.acts[0] || {};
            var av = R.validarConfig(config);
            if (av.length) console.warn("[Pareja] config", av);
            if (!Phaser || !el || !G) return Promise.resolve(false);
            return Promise.all([fuentesListas(), G.preparar(Object.keys(S.fichas))]).then(function () {
                return new Promise(function (resolve) {
                    espera = resolve;
                    juego = new Phaser.Game({
                        type: Phaser.AUTO, parent: el, backgroundColor: "#1b0f3b", banner: false,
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
            libre: async function () { for (var i = 0; i < 100 && escena.ocupado; i++) await sleep(100); },
            tocar: function (x, y) { escena.bajar(x, y, 91, false); return escena.subir(x, y, 91); },
            /** Juega la opción `id` del reto en curso con el gesto de la actividad. */
            elegir: async function (id) {
                var e = escena, P2 = global.EscenaPareja.probar, M = e.M;
                await P2.libre();
                if (e.mec === "portal") { var o = e.objs.filter(function (k) { return k.id === id && !k.modelo; })[0]; if (!o) return; await P2.tocar(o.cont.x, o.cont.y); await sleep(500); await P2.tocar(o.cont.x, o.cont.y); }
                if (e.mec === "baul") { var c = M.cajones.filter(function (k) { return k.id === id; })[0]; if (!c) return; if (!(c.o && c.o.listo)) { await P2.tocar(c.x, c.y); for (var i = 0; i < 40 && !(c.o && c.o.listo); i++) await sleep(100); } await P2.tocar(c.o.cont.x, c.o.cont.y); }
                if (e.mec === "huellas") { var pl = M.placas.filter(function (k) { return k.id === id; })[0]; if (!pl) return; await P2.tocar(pl.x, pl.y); for (var j = 0; j < 40 && !M.obsListo; j++) await sleep(100); await P2.tocar(pl.im.x, pl.im.y); }
                if (e.mec === "fabrica") { var pz = M.piezas.filter(function (k) { return k.id === id; })[0]; if (!pz) return; await P2.tocar(pz.im.x, pz.im.y); await P2.libre(); var pa = L.fabrica.palanca; await P2.tocar(pa.x, pa.y - 60); }
                await sleep(200);
                await P2.libre();
            },
            /** Resuelve el reto en curso con la jugada correcta. */
            resolver: function () { return escena && escena.reto ? global.EscenaPareja.probar.elegir(escena.reto.pareja) : Promise.resolve(); },
            /** Prueba un error con el primer distractor del reto. */
            errar: function () { var r = escena.reto; return global.EscenaPareja.probar.elegir(r.opciones.filter(function (id) { return id !== r.pareja; })[0]); }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
