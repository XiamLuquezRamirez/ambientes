/**
 * EscenaPareja — «Identificación de la Textura Sedosa (seda)», El Taller de la Seda (Phaser 4, mundo fijo de
 * 1280 × 720). Cuatro niveles, cada uno con su escenario y su gesto (config.actividades[].mecanica), 4 retos por nivel
 * y 5 opciones por reto (§ 16 de docs/juegos/polimotor/estructura.md):
 *
 *   dobletoque  El Escáner de Ondas (el reto original): dos toques seguidos (< act.dobleMs) sobre un objeto de la
 *               bandeja; vuela a la placa junto al modelo y el monitor dibuja las ondas de los dos. Un toque explora.
 *   izar        Las Banderas del Viento: jalar hacia abajo la cuerda de un mástil, a tirones (cada tirón sube a lo sumo
 *               0,45); arriba, el viento lo mueve junto a la bandera del modelo. Sin jalar 2,5 s, el objeto baja solo.
 *   rio         El Río de Seda: llevar con el dedo el barquito de un objeto por el río hasta el pabellón; si el dedo se
 *               sale del agua (act.desvioPx), el barco vuelve a su muelle sin error. Tocar un barquito explora.
 *   lupa        La Lupa de Ondas: llevar la lupa sobre un objeto (el monitor muestra su onda en vivo) y soltarla allí.
 *
 * En los cuatro, el monitor de ondas compara la onda del modelo con la del objeto. La conducta visible sale del grupo
 * del objeto (sedoso, aspero, papel, punzante, pulido) y nunca de si es la respuesta. Cada reto se sortea al empezar
 * (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js): dibuja, lee el dedo y avisa con eventos
 * (correcto, incorrecto, ayuda, demoAcierto). Sedita, el gusano de seda ayudante, usa la textura «mota».
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, LILA = 0xb197fc;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var SEDA = [0xe599f7, 0xb197fc, 0xffffff, 0xfcc2d7, 0x99e9f2];
    var YUTE = [0xc9a26b, 0x8c6a35, 0xe2c08d, 0x6e4f22];
    var PETALOS = [0xffc9de, 0xfcc2d7, 0xffdeeb, 0xffffff];

    var RIO = [{ x: 640, y: 590 }, { x: 610, y: 520 }, { x: 660, y: 455 }, { x: 770, y: 420 }, { x: 870, y: 375 }, { x: 940, y: 315 }, { x: 1010, y: 272 }, { x: 1046, y: 258 }];
    var L = {
        dobletoque: {
            placaA: { x: 540, y: 372 }, placaB: { x: 742, y: 372 }, arco: { x0: 452, x1: 830, y: 262 }, monitor: { x: 420, y: 70, w: 440, h: 150 },
            bandeja: [300, 470, 640, 810, 980], bandejaY: 612, carretes: [{ x: 1092, y: 300 }, { x: 1172, y: 300 }, { x: 1092, y: 430 }, { x: 1172, y: 430 }],
            lampara: { x: 641, y: 246 }, mota: { x: 190, y: 520 }, escala: 0.46, escalaPlaca: 0.5
        },
        izar: {
            mastiles: [540, 670, 800, 930, 1060], polea: 206, abajo: 590, arriba: 268, poste: { x: 250, y: 292 },
            monitor: { x: 176, y: 586, w: 360, h: 112 }, lampara: { x: 250, y: 196 }, mota: { x: 466, y: 566 }, escala: 0.38
        },
        rio: {
            muelles: [240, 410, 580, 750, 920], muelleY: 662, laguna: { x: 640, y: 652, rx: 540, ry: 78 }, fin: RIO[RIO.length - 1],
            atraque: { x: 1032, y: 262 }, modelo: { x: 1160, y: 226 }, monitor: { x: 400, y: 36, w: 380, h: 108 },
            lampara: { x: 1150, y: 338 }, mota: { x: 1216, y: 606 }, escala: 0.34
        },
        lupa: {
            mesa: [260, 450, 640, 830, 1020], mesaY: 566, casa: { x: 640, y: 372 }, modelo: { x: 1130, y: 330 }, monitor: { x: 440, y: 40, w: 400, h: 120 },
            lampara: { x: 1130, y: 452 }, mota: { x: 960, y: 470 }, escala: 0.4
        }
    };

    var cb = {};
    var S = { cfg: null, fichas: {}, grupos: {}, acts: [], a: 0, act: {}, i: 0, juego: {}, partida: { modelos: [] }, ctxAct: null, parejas: [[], [], [], []], conjuntoAnterior: null };
    var juego = null, escena = null, el = null, espera = null;

    // ------------------------------------------------------------------ utilidades

    function emitir(n, d) { if (cb[n]) { try { cb[n](d); } catch (e) { console.error("[Pareja] evento " + n, e); } } }
    function sonar(n, a) { var s = global.SonidosCestas; if (s && typeof s[n] === "function") { try { s[n](a); } catch (e) { /* sin audio */ } } }
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function dist(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
    function frac(v) { return v - Math.floor(v); }
    function ruido(n) { return frac(Math.sin(n * 12.9898 + 78.233) * 43758.5453) - 0.5; }
    function kz(key) { var c = G.lienzo(key); return c && c.__escala ? c.__escala : 1; }
    function azar(s) { s = (s * 2654435761) >>> 0 || 7; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    function lienzo(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
    function redondo(x, X, Y, w, h, r) {
        x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
        x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
    }
    function degradado(x, x0, y0, x1, y1, paradas) { var g = x.createLinearGradient(x0, y0, x1, y1); paradas.forEach(function (p) { g.addColorStop(p[0], p[1]); }); return g; }
    function ficha(id) { return S.fichas[id] || {}; }
    /** Grupo para la conducta visible: el suyo, o (objetos de práctica de la demo) el de `grupoVis`. */
    function grupoVis(id) { var f = ficha(id); return f.grupo === "demo" ? f.grupoVis : f.grupo; }
    function grupo(id) { return S.grupos[grupoVis(id)] || {}; }
    /** Animación con que se mueve un objeto: sedoso, rasposo, papel, punzante, pulido. */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "pulido"; }
    function ondaDe(id) { return grupo(id).onda || "pulida"; }
    /** Punto (0..1) de una polilínea. */
    function enCamino(pts, u) {
        var largo = 0, tramos = [];
        for (var i = 1; i < pts.length; i++) { var d = dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); tramos.push(d); largo += d; }
        var meta = clamp(u, 0, 1) * largo;
        for (var k = 0; k < tramos.length; k++) {
            if (meta <= tramos[k] || k === tramos.length - 1) { var f = tramos[k] ? clamp(meta / tramos[k], 0, 1) : 0; return { x: lerp(pts[k].x, pts[k + 1].x, f), y: lerp(pts[k].y, pts[k + 1].y, f) }; }
            meta -= tramos[k];
        }
        return pts[pts.length - 1];
    }
    function distSegmento(px, py, a, b) {
        var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, u = l2 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1) : 0;
        return dist(px, py, a.x + dx * u, a.y + dy * u);
    }
    /** Distancia del dedo al agua (0 dentro de la laguna o del cauce del río). */
    function distAgua(x, y) {
        var lg = L.rio.laguna, kx = (x - lg.x) / lg.rx, ky = (y - lg.y) / lg.ry, k = Math.sqrt(kx * kx + ky * ky);
        var dl = k <= 1 ? 0 : (k - 1) * lg.ry;
        var dr = 1e9;
        for (var i = 1; i < RIO.length; i++) dr = Math.min(dr, distSegmento(x, y, RIO[i - 1], RIO[i]));
        return Math.min(dl, Math.max(0, dr - 34));
    }
    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(10,20,30," + a + ")"); g.addColorStop(0.6, "rgba(10,20,30," + a * 0.5 + ")"); g.addColorStop(1, "rgba(10,20,30,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    function vineta(x, a) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(20,0,30,0)"); g.addColorStop(1, "rgba(20,0,30," + (a || 0.5) + ")");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }
    function techo(x, h, c0, c1) {
        x.fillStyle = degradado(x, 0, 0, 0, h, [[0, c0], [1, c1]]); x.fillRect(0, 0, W, h);
        x.fillStyle = "rgba(0,0,0,0.14)"; x.fillRect(0, h, W, 6);
    }
    /** Zócalo de la pared, con molduras. */
    function zocalo(x, Y0, Y1, c, filo) {
        x.fillStyle = c; x.fillRect(0, Y0, W, Y1 - Y0);
        x.fillStyle = filo; x.fillRect(0, Y0, W, 7);
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(0, Y0 + 7, W, 2);
        x.strokeStyle = "rgba(0,0,0,0.09)"; x.lineWidth = 2;
        for (var i = 0; i < W; i += 160) { redondo(x, i + 14, Y0 + 18, 132, Y1 - Y0 - 28, 8); x.stroke(); }
    }
    /** Piso de tablas de madera con perspectiva. */
    function pisoMadera(x, Y, c0, c1) {
        x.fillStyle = degradado(x, 0, Y, 0, H, [[0, c0], [1, c1]]); x.fillRect(0, Y, W, H - Y);
        x.strokeStyle = "rgba(90,48,14,0.2)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 70, Y); x.lineTo(640 + i * 170, H); x.stroke(); }
        for (var j = 1; j < 5; j++) { var yy = Y + (H - Y) * Math.pow(j / 5, 1.5); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(0, Y, W, 4);
    }
    /** Papel tapiz con rombitos. */
    function paredTapiz(x, c0, c1, motivo) {
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, c0], [1, c1]]); x.fillRect(0, 0, W, H);
        x.fillStyle = motivo;
        for (var i = 0; i < W + 60; i += 60) for (var j = 0; j < 540; j += 60) {
            var cx = i + ((j / 60) % 2) * 30, cy = j + 30;
            x.beginPath(); x.moveTo(cx, cy - 7); x.lineTo(cx + 5, cy); x.lineTo(cx, cy + 7); x.lineTo(cx - 5, cy); x.closePath(); x.fill();
        }
    }
    /** Marco del monitor de ondas (la pantalla y las ondas las dibuja la escena). */
    function marcoMonitor(x, m, pie) {
        x.fillStyle = "#343a40"; redondo(x, m.x - 12, m.y - 12, m.w + 24, m.h + 24, 18); x.fill();
        x.fillStyle = "#ae3ec9"; x.beginPath(); x.arc(m.x + m.w - 4, m.y - 4, 6, 0, 6.3); x.fill();
        x.fillStyle = "rgba(255,255,255,0.12)"; redondo(x, m.x - 6, m.y - 8, m.w * 0.5, 5, 3); x.fill();
        if (pie) { x.fillStyle = "#495057"; x.fillRect(m.x + m.w / 2 - 12, m.y + m.h + 12, 24, pie); }
    }

    // ------------------------------------------------------------------ utilería pintada (Canvas 2D)

    /** Rollo de tela tumbado: cilindro con brillo y la espiral de la tela en la cara derecha. */
    function rolloTela(x, cx, cy, r, w, c0, c1, brillo) {
        x.fillStyle = degradado(x, 0, cy - r, 0, cy + r, [[0, c0], [0.45, brillo || c0], [1, c1]]);
        redondo(x, cx - w / 2, cy - r, w, 2 * r, r * 0.5); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(cx - w / 2 + 6, cy - r * 0.55, w - 18, 3);
        x.fillStyle = c1; x.beginPath(); x.ellipse(cx + w / 2 - 4, cy, r * 0.42, r, 0, 0, 6.3); x.fill();
        x.strokeStyle = c0; x.lineWidth = 1.5; [0.75, 0.5, 0.28].forEach(function (k) { x.beginPath(); x.ellipse(cx + w / 2 - 4, cy, r * 0.42 * k, r * k, 0, 0, 6.3); x.stroke(); });
    }
    /** Carrete de hilo pintado (vertical). */
    function carretePintado(x, cx, cy, s, col) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        x.fillStyle = "#d9a066"; redondo(x, -14, -22, 28, 6, 3); x.fill(); redondo(x, -14, 16, 28, 6, 3); x.fill();
        x.fillStyle = col; x.fillRect(-10, -16, 20, 32);
        x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 1.2;
        for (var i = -12; i < 16; i += 4) { x.beginPath(); x.moveTo(-10, i); x.lineTo(10, i + 2); x.stroke(); }
        x.fillStyle = "rgba(255,255,255,0.5)"; x.fillRect(-7, -14, 3, 28);
        x.restore();
    }
    /** Maniquí de modista sobre su trípode. */
    function maniqui(x, cx, by, s, col, col2) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 0, 60, 10, 0.3);
        x.strokeStyle = "#5c3d14"; x.lineWidth = 7; x.lineCap = "round";
        x.beginPath(); x.moveTo(0, -84); x.lineTo(0, -6); x.moveTo(0, -12); x.lineTo(-40, 0); x.moveTo(0, -12); x.lineTo(40, 0); x.moveTo(0, -12); x.lineTo(0, 2); x.stroke();
        x.fillStyle = col; x.beginPath();
        x.moveTo(-34, -250); x.bezierCurveTo(-46, -220, -30, -190, -36, -160); x.bezierCurveTo(-44, -130, -40, -100, -30, -84);
        x.lineTo(30, -84); x.bezierCurveTo(40, -100, 44, -130, 36, -160); x.bezierCurveTo(30, -190, 46, -220, 34, -250); x.closePath(); x.fill();
        x.fillStyle = col2 || "rgba(255,255,255,0.3)"; x.beginPath(); x.moveTo(-34, -250); x.lineTo(34, -250); x.lineTo(30, -236); x.lineTo(-30, -236); x.closePath(); x.fill();
        x.strokeStyle = "rgba(0,0,0,0.18)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -248); x.lineTo(0, -86); x.stroke();
        x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.ellipse(-16, -190, 6, 40, 0.1, 0, 6.3); x.fill();
        x.fillStyle = "#5c3d14"; redondo(x, -8, -272, 16, 24, 5); x.fill(); x.beginPath(); x.arc(0, -276, 9, 0, 6.3); x.fill();
        // cinta métrica colgada al cuello
        x.strokeStyle = "#fcc419"; x.lineWidth = 6; x.beginPath(); x.moveTo(-28, -244); x.bezierCurveTo(-40, -200, -46, -170, -48, -140); x.moveTo(28, -244); x.bezierCurveTo(40, -200, 44, -180, 46, -150); x.stroke();
        x.restore();
    }
    /** Maceta con flores. */
    function macetaFlor(x, cx, by, s, flor) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 2, 44, 8, 0.25);
        [[-0.5, -70], [0, -84], [0.5, -70], [-0.25, -60], [0.3, -58]].forEach(function (h) {
            x.strokeStyle = "#2f9e44"; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -40); x.quadraticCurveTo(h[0] * 30, -50, h[0] * 46, h[1]); x.stroke();
            for (var p = 0; p < 5; p++) { var a = p * 1.256; x.fillStyle = flor; x.beginPath(); x.ellipse(h[0] * 46 + Math.cos(a) * 7, h[1] + Math.sin(a) * 7, 6, 4, a, 0, 6.3); x.fill(); }
            x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(h[0] * 46, h[1], 4, 0, 6.3); x.fill();
        });
        x.fillStyle = "#e8590c"; x.beginPath(); x.moveTo(-30, -44); x.lineTo(30, -44); x.lineTo(22, 0); x.lineTo(-22, 0); x.closePath(); x.fill();
        x.fillStyle = "#d9480f"; x.fillRect(-34, -48, 68, 10);
        x.fillStyle = "rgba(255,255,255,0.22)"; x.fillRect(-18, -36, 6, 30);
        x.restore();
    }
    /** Cerezo en flor. */
    function cerezo(x, cx, by, s) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 0, 110, 16, 0.3);
        x.fillStyle = "#5c3d2e";
        x.beginPath(); x.moveTo(-16, 0); x.bezierCurveTo(-10, -60, -26, -110, -8, -170); x.lineTo(10, -170); x.bezierCurveTo(0, -110, 18, -60, 16, 0); x.closePath(); x.fill();
        x.strokeStyle = "#5c3d2e"; x.lineCap = "round";
        [[-4, -150, -80, -210, 10], [4, -160, 70, -230, 9], [0, -170, -10, -250, 8], [-8, -110, -90, -140, 7], [6, -120, 90, -160, 7]].forEach(function (r) { x.lineWidth = r[4]; x.beginPath(); x.moveTo(r[0], r[1]); x.quadraticCurveTo((r[0] + r[2]) / 2, r[1] - 30, r[2], r[3]); x.stroke(); });
        var rr = azar(19);
        [[-80, -220, 62], [70, -240, 66], [-6, -270, 70], [-96, -150, 46], [96, -170, 50], [0, -200, 60]].forEach(function (c) {
            for (var i = 0; i < 26; i++) {
                var a = rr() * 6.3, d = rr() * c[2];
                x.fillStyle = ["#ffc9de", "#fcc2d7", "#ffdeeb", "#f783ac"][i % 4];
                x.beginPath(); x.arc(c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d * 0.8, 10 + rr() * 12, 0, 6.3); x.fill();
            }
        });
        x.restore();
    }
    /** Farol de piedra del jardín. */
    function farolPiedra(x, cx, by, s) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 2, 30, 6, 0.3);
        x.fillStyle = "#868e96"; x.fillRect(-8, -44, 16, 44); redondo(x, -20, -6, 40, 8, 3); x.fill();
        x.fillStyle = "#adb5bd"; redondo(x, -22, -70, 44, 28, 4); x.fill();
        x.fillStyle = "#ffe066"; x.fillRect(-10, -64, 20, 16);
        x.fillStyle = "#868e96"; x.beginPath(); x.moveTo(-32, -70); x.lineTo(32, -70); x.lineTo(14, -88); x.lineTo(-14, -88); x.closePath(); x.fill();
        x.beginPath(); x.arc(0, -92, 6, 0, 6.3); x.fill();
        x.restore();
    }
    /** Ovillo de lana. */
    function ovillo(x, cx, cy, r, col) {
        x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 1.5;
        for (var i = -2; i <= 2; i++) { x.beginPath(); x.ellipse(cx, cy, r * 0.95, r * (0.3 + Math.abs(i) * 0.12), i * 0.5, 0, 6.3); x.stroke(); }
    }
    /** Tijeras abiertas. */
    function tijeras(x, cx, cy, ang) {
        x.save(); x.translate(cx, cy); x.rotate(ang);
        x.fillStyle = "#ced4da"; x.beginPath(); x.moveTo(0, 0); x.lineTo(70, -8); x.lineTo(70, -2); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(0, 0); x.lineTo(68, 12); x.lineTo(66, 18); x.closePath(); x.fill();
        x.strokeStyle = "#e03131"; x.lineWidth = 6; x.beginPath(); x.ellipse(-16, -8, 12, 8, 0.3, 0, 6.3); x.stroke(); x.beginPath(); x.ellipse(-14, 12, 12, 8, -0.3, 0, 6.3); x.stroke();
        x.fillStyle = "#495057"; x.beginPath(); x.arc(2, 2, 3, 0, 6.3); x.fill();
        x.restore();
    }
    /** Cinta métrica a lo largo de un borde. */
    function cintaMetrica(x, X0, Y, X1) {
        x.fillStyle = "#fcc419"; x.fillRect(X0, Y, X1 - X0, 12);
        x.fillStyle = "#5c3d14";
        for (var p = X0 + 4, i = 0; p < X1; p += 8, i++) x.fillRect(p, Y, 1.5, i % 5 ? 4 : 8);
    }
    /** Pila de telas dobladas. */
    function pilaTelas(x, X, Y, cols) {
        cols.forEach(function (c, k) {
            var y = Y - (k + 1) * 14;
            x.fillStyle = c; redondo(x, X + (k % 2) * 3, y, 86, 14, 5); x.fill();
            x.fillStyle = "rgba(255,255,255,0.35)"; x.fillRect(X + 6 + (k % 2) * 3, y + 3, 70, 2);
            x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(X + (k % 2) * 3, y + 11, 86, 3);
        });
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** El laboratorio de telas: papel tapiz lila, repisas con rollos de tela, la máquina de coser con su tablero de hilos,
     *  el muestrario de telas, el maniquí, la mesa del escáner, la bandeja, la repisa de carretes y el cesto de ovillos. */
    function fondoDoble() {
        var c = lienzo(W, H), x = c.getContext("2d"), E = L.dobletoque;
        paredTapiz(x, "#e5dbff", "#f3f0ff", "rgba(151,117,250,0.18)");
        techo(x, 24, "#9775fa", "#845ef7");
        x.fillStyle = degradado(x, 0, 24, 0, 420, [[0, "rgba(255,255,255,0.4)"], [1, "rgba(255,255,255,0)"]]);
        x.beginPath(); x.moveTo(470, 24); x.lineTo(810, 24); x.lineTo(900, 420); x.lineTo(380, 420); x.closePath(); x.fill();
        zocalo(x, 440, 520, "#d0bfff", "#9775fa");
        // repisas con rollos de tela
        [[210, [["#e599f7", "#9c36b5", "#f8f0fc"], ["#74c0fc", "#1864ab", "#e7f5ff"], ["#ffd43b", "#e67700", "#fff9db"]]], [330, [["#c9a26b", "#7a5a2b"], ["#ff8787", "#c92a2a", "#fff5f5"], ["#63e6be", "#087f5b", "#e6fcf5"]]]].forEach(function (rep) {
            x.fillStyle = "#a87442"; x.fillRect(30, rep[0], 300, 10); x.fillStyle = "rgba(0,0,0,0.15)"; x.fillRect(30, rep[0] + 10, 300, 5);
            rep[1].forEach(function (cl, k) { rolloTela(x, 82 + k * 92, rep[0] - 22, 22, 84, cl[0], cl[1], cl[2]); });
        });
        // tablero de hilos (los carretes de la pared)
        x.fillStyle = "#e9c891"; redondo(x, 900, 66, 128, 190, 12); x.fill(); x.strokeStyle = "#a87442"; x.lineWidth = 4; x.stroke();
        ["#e64980", "#7950f2", "#15aabf", "#fab005", "#40c057", "#fa5252", "#4c6ef5", "#f783ac", "#20c997", "#fd7e14", "#be4bdb", "#228be6"].forEach(function (col, k) {
            carretePintado(x, 922 + (k % 4) * 28, 100 + Math.floor(k / 4) * 56, 0.8, col);
        });
        // mesita y máquina de coser (la aguja, el volante y el carrete se mueven en la escena)
        sombraSuelo(x, 970, 522, 90, 10, 0.3);
        x.fillStyle = "#a87442"; x.fillRect(896, 440, 150, 14); x.fillRect(906, 452, 10, 70); x.fillRect(1026, 452, 10, 70);
        x.fillStyle = "#f8f0fc"; redondo(x, 904, 406, 134, 34, 8); x.fill();
        x.fillStyle = "#ae3ec9"; redondo(x, 996, 300, 40, 108, 12); x.fill();
        x.fillStyle = "#ae3ec9"; redondo(x, 916, 296, 120, 36, 14); x.fill();
        x.fillStyle = "#9c36b5"; redondo(x, 916, 296, 40, 70, 10); x.fill();
        x.fillStyle = "rgba(255,255,255,0.35)"; redondo(x, 924, 302, 100, 6, 3); x.fill();
        x.fillStyle = "#fcc419"; x.font = "bold 13px Fredoka, Arial"; x.textAlign = "center"; x.fillText("SEDITA", 990, 320);
        x.fillStyle = "#ced4da"; x.fillRect(928, 366, 18, 8); x.fillRect(920, 400, 34, 6);
        // muestrario de telas
        x.fillStyle = "rgba(0,0,0,0.15)"; redondo(x, 1050, 42, 210, 150, 10); x.fill();
        x.fillStyle = "#fff0f6"; redondo(x, 1044, 36, 210, 150, 10); x.fill(); x.strokeStyle = "#ae3ec9"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e64980"; x.beginPath(); x.arc(1149, 44, 6, 0, 6.3); x.fill();
        x.font = "bold 16px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#862e9c"; x.fillText("MUESTRARIO", 1149, 70);
        [["SEDA", "#da77f2", "#f8f0fc"], ["RASO", "#3bc9db", "#e3fafc"], ["YUTE", "#c9a26b", null], ["PAPEL", "#f1f3f5", null]].forEach(function (m, k) {
            var sx = 1062 + k * 48;
            x.fillStyle = m[1]; x.fillRect(sx, 82, 38, 62);
            if (m[2]) { x.fillStyle = degradado(x, sx, 82, sx + 38, 144, [[0, "rgba(255,255,255,0)"], [0.5, m[2]], [1, "rgba(255,255,255,0)"]]); x.fillRect(sx, 82, 38, 62); }
            else if (k === 2) { x.strokeStyle = "#8c6a35"; x.lineWidth = 1.5; for (var q = 0; q < 62; q += 5) { x.beginPath(); x.moveTo(sx, 82 + q); x.lineTo(sx + 38, 82 + q); x.stroke(); } for (var q2 = 0; q2 < 38; q2 += 5) { x.beginPath(); x.moveTo(sx + q2, 82); x.lineTo(sx + q2, 144); x.stroke(); } }
            else { x.strokeStyle = "#adb5bd"; x.lineWidth = 1.5; for (var q3 = 90; q3 < 140; q3 += 7) { x.beginPath(); x.moveTo(sx + 4, q3); x.lineTo(sx + 34, q3); x.stroke(); } }
            x.strokeStyle = "#862e9c"; x.lineWidth = 2; x.strokeRect(sx, 82, 38, 62);
            x.fillStyle = "#862e9c"; x.font = "bold 12px Fredoka, Arial"; x.fillText(m[0], sx + 19, 162);
        });
        pisoMadera(x, 520, "#e9c891", "#c99a62");
        // alfombra bajo el panel
        x.fillStyle = "rgba(174,62,201,0.22)"; x.beginPath(); x.ellipse(641, 548, 360, 30, 0, 0, 6.3); x.fill();
        sombraSuelo(x, 641, 512, 300, 26, 0.3);
        x.fillStyle = "#f8f0fc"; redondo(x, 410, 410, 462, 70, 18); x.fill(); x.strokeStyle = "#be4bdb"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#eebefa"; x.fillRect(430, 476, 422, 30);
        x.fillStyle = "#862e9c"; [470, 812].forEach(function (p) { x.fillRect(p - 10, 500, 20, 40); });
        [[452, "#ff6b6b"], [476, "#ffd43b"], [500, "#69db7c"]].forEach(function (b) { x.fillStyle = b[1]; x.beginPath(); x.arc(b[0], 492, 7, 0, 6.3); x.fill(); });
        [800, 828].forEach(function (px) { x.fillStyle = "#495057"; x.beginPath(); x.arc(px, 492, 9, 0, 6.3); x.fill(); x.fillStyle = "#f8f9fa"; x.fillRect(px - 1, 484, 2, 8); });
        x.fillStyle = "#495057"; redondo(x, E.arco.x0 - 22, 250, 24, 180, 10); x.fill(); redondo(x, E.arco.x1 - 2, 250, 24, 180, 10); x.fill();
        marcoMonitor(x, E.monitor, 26);
        x.strokeStyle = "#495057"; x.lineWidth = 5; x.beginPath(); x.moveTo(420, 200); x.bezierCurveTo(395, 260, 400, 340, 410, 420); x.stroke();
        x.strokeStyle = "#ae3ec9"; x.lineWidth = 4; x.beginPath(); x.moveTo(860, 200); x.bezierCurveTo(885, 240, 880, 300, 904, 330); x.stroke();
        sombraSuelo(x, 640, 668, 420, 22, 0.28);
        x.fillStyle = "#f3f0ff"; redondo(x, 210, 560, 860, 104, 30); x.fill(); x.strokeStyle = "#9775fa"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; redondo(x, 226, 568, 828, 14, 7); x.fill();
        E.bandeja.forEach(function (bx) { x.fillStyle = "#e5dbff"; x.beginPath(); x.ellipse(bx, 640, 62, 16, 0, 0, 6.3); x.fill(); x.strokeStyle = "#7048e8"; x.lineWidth = 3; x.stroke(); });
        x.fillStyle = "#a87442"; [E.carretes[0].y + 44, E.carretes[2].y + 44].forEach(function (y) { x.fillRect(1040, y, 190, 10); });
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#862e9c"; x.fillText("HILOS DE SEDA", 1132, 228);
        maniqui(x, 78, 712, 0.92, "#f3d9fa", "#e599f7");
        // cesto de ovillos y retazos
        sombraSuelo(x, 1180, 706, 90, 12, 0.3);
        x.fillStyle = "#c98548"; x.beginPath(); x.moveTo(1104, 620); x.lineTo(1256, 620); x.lineTo(1240, 704); x.lineTo(1120, 704); x.closePath(); x.fill();
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 2; for (var t = 630; t < 704; t += 10) { x.beginPath(); x.moveTo(1108, t); x.lineTo(1252, t); x.stroke(); }
        ovillo(x, 1140, 612, 22, "#f783ac"); ovillo(x, 1186, 604, 26, "#9775fa"); ovillo(x, 1230, 614, 20, "#3bc9db");
        x.strokeStyle = "#9775fa"; x.lineWidth = 3; x.beginPath(); x.moveTo(1200, 626); x.bezierCurveTo(1210, 660, 1170, 690, 1210, 714); x.stroke();
        vineta(x, 0.16);
        return c;
    }
    /** La terraza en el cielo: cielo de mañana, colinas lejanas, la baranda blanca, macetas con flores, el poste del modelo
     *  con su remate, los cinco mástiles con sus poleas y bases, el palito del molinete y el piso de baldosas. */
    function fondoIzar() {
        var c = lienzo(W, H), x = c.getContext("2d"), Z = L.izar;
        x.fillStyle = degradado(x, 0, 0, 0, 520, [[0, "#4dabf7"], [0.6, "#a5d8ff"], [1, "#fff0f6"]]); x.fillRect(0, 0, W, H);
        var sol = x.createRadialGradient(1180, 90, 10, 1180, 90, 220); sol.addColorStop(0, "rgba(255,249,219,0.95)"); sol.addColorStop(0.25, "rgba(255,236,153,0.5)"); sol.addColorStop(1, "rgba(255,236,153,0)");
        x.fillStyle = sol; x.fillRect(900, 0, 380, 330);
        // nubes lejanas pintadas
        [[160, 300, 1.2], [760, 250, 1], [1040, 330, 0.9]].forEach(function (n) {
            x.fillStyle = "rgba(255,255,255,0.55)";
            [[0, 0, 40], [34, -12, 32], [66, 0, 36], [30, 10, 34]].forEach(function (b) { x.beginPath(); x.arc(n[0] + b[0] * n[2], n[1] + b[1] * n[2], b[2] * n[2], 0, 6.3); x.fill(); });
        });
        // colinas lejanas en dos planos
        var colina = function (y0, amp, f, col) { x.beginPath(); x.moveTo(0, 520); for (var px = 0; px <= W; px += 16) x.lineTo(px, y0 + Math.sin(px / 170 + f) * amp + Math.sin(px / 61 + f) * amp * 0.25); x.lineTo(W, 520); x.closePath(); x.fillStyle = col; x.fill(); };
        colina(420, 22, 0.6, "#b2f2bb"); colina(452, 18, 2.4, "#8ce99a");
        // la baranda blanca de la terraza
        x.fillStyle = "#f8f9fa"; x.fillRect(0, 468, W, 14); x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(0, 482, W, 4);
        for (var b = 10; b < W; b += 36) { x.fillStyle = "#f1f3f5"; redondo(x, b, 486, 14, 74, 6); x.fill(); x.fillStyle = "rgba(0,0,0,0.08)"; x.fillRect(b + 10, 488, 4, 70); }
        x.fillStyle = "#e9ecef"; x.fillRect(0, 556, W, 10);
        // piso de baldosas
        x.fillStyle = degradado(x, 0, 566, 0, H, [[0, "#ffd8a8"], [1, "#f4a261"]]); x.fillRect(0, 566, W, H - 566);
        x.strokeStyle = "rgba(170,90,30,0.25)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 80, 566); x.lineTo(640 + i * 200, H); x.stroke(); }
        for (var j = 1; j < 4; j++) { var yy = 566 + (H - 566) * Math.pow(j / 4, 1.4); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        macetaFlor(x, 120, 604, 1, "#f783ac"); macetaFlor(x, 1240, 640, 0.9, "#ffd43b"); macetaFlor(x, 600, 470, 0.55, "#b197fc");
        // palito del molinete (las aspas giran en la escena)
        x.strokeStyle = "#868e96"; x.lineWidth = 6; x.lineCap = "round"; x.beginPath(); x.moveTo(400, 400); x.lineTo(400, 562); x.stroke();
        // poste del modelo con su bandera, remate y base
        var p = Z.poste;
        sombraSuelo(x, p.x, 606, 60, 10, 0.3);
        x.fillStyle = degradado(x, p.x - 8, 0, p.x + 8, 0, [[0, "#ced4da"], [0.5, "#ffffff"], [1, "#adb5bd"]]); x.fillRect(p.x - 7, 214, 14, 390);
        x.fillStyle = "#ae3ec9"; redondo(x, p.x - 36, 590, 72, 18, 8); x.fill();
        // los cinco mástiles con sus poleas y bases
        Z.mastiles.forEach(function (mx) {
            sombraSuelo(x, mx + 10, 668, 54, 9, 0.3);
            x.fillStyle = degradado(x, mx - 6, 0, mx + 6, 0, [[0, "#ced4da"], [0.5, "#ffffff"], [1, "#adb5bd"]]); x.fillRect(mx - 5, Z.polea - 6, 10, 662 - Z.polea);
            x.fillStyle = "#fcc419"; x.beginPath(); x.arc(mx, Z.polea - 12, 8, 0, 6.3); x.fill();
            x.fillStyle = "#495057"; x.beginPath(); x.arc(mx + 17, Z.polea, 9, 0, 6.3); x.fill(); x.fillStyle = "#adb5bd"; x.beginPath(); x.arc(mx + 17, Z.polea, 3, 0, 6.3); x.fill();
            x.fillStyle = "#1c7ed6"; redondo(x, mx - 30, 654, 76, 14, 6); x.fill();
            x.fillStyle = "#495057"; x.fillRect(mx + 10, 610, 14, 5);
        });
        marcoMonitor(x, Z.monitor, 0);
        vineta(x, 0.12);
        return c;
    }
    /** El jardín del río al atardecer: cielo rosado, sol que se pone, montañas, el cerezo, la laguna con muelles, el río de
     *  seda con su puente rojo, los faroles de piedra y el pabellón donde espera el modelo. */
    function fondoRio() {
        var c = lienzo(W, H), x = c.getContext("2d"), Rr = L.rio, lg = Rr.laguna;
        x.fillStyle = degradado(x, 0, 0, 0, 420, [[0, "#5f3dc4"], [0.45, "#f783ac"], [1, "#ffc078"]]); x.fillRect(0, 0, W, 420);
        var sol = x.createRadialGradient(860, 330, 10, 860, 330, 200); sol.addColorStop(0, "rgba(255,244,230,0.95)"); sol.addColorStop(0.3, "rgba(255,192,120,0.6)"); sol.addColorStop(1, "rgba(255,192,120,0)");
        x.fillStyle = sol; x.fillRect(600, 100, 520, 330);
        x.fillStyle = "#fff4e6"; x.beginPath(); x.arc(860, 330, 40, 0, 6.3); x.fill();
        // montañas lejanas
        x.fillStyle = "#9c36b5"; x.beginPath(); x.moveTo(0, 360); x.lineTo(140, 250); x.lineTo(280, 340); x.lineTo(420, 230); x.lineTo(560, 330); x.lineTo(700, 280); x.lineTo(820, 350); x.lineTo(1000, 260); x.lineTo(1160, 330); x.lineTo(1280, 280); x.lineTo(1280, 420); x.lineTo(0, 420); x.closePath(); x.fill();
        x.fillStyle = "rgba(255,255,255,0.25)"; [[140, 250], [420, 230], [1000, 260]].forEach(function (m) { x.beginPath(); x.moveTo(m[0], m[1]); x.lineTo(m[0] - 26, m[1] + 22); x.lineTo(m[0] + 26, m[1] + 22); x.closePath(); x.fill(); });
        // pasto del jardín
        x.fillStyle = degradado(x, 0, 360, 0, H, [[0, "#69db7c"], [1, "#2b8a3e"]]);
        x.beginPath(); x.moveTo(0, 380); for (var px = 0; px <= W; px += 20) x.lineTo(px, 372 + Math.sin(px / 140) * 10); x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fill();
        var rr = azar(41);
        for (var i = 0; i < 160; i++) { var gx = rr() * W, gy = 390 + rr() * 330; x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + 3, gy - 8); x.stroke(); }
        // la laguna y el río (el agua viva la dibuja la escena)
        var agua = function (ancho, col) {
            x.strokeStyle = col; x.lineWidth = ancho; x.lineCap = "round"; x.lineJoin = "round";
            x.beginPath(); x.moveTo(RIO[0].x, RIO[0].y + 20); RIO.forEach(function (q) { x.lineTo(q.x, q.y); }); x.stroke();
            x.fillStyle = col; x.beginPath(); x.ellipse(lg.x, lg.y, lg.rx + (ancho - 76) / 2, lg.ry + (ancho - 76) / 2, 0, 0, 6.3); x.fill();
        };
        agua(96, "#c0eb75"); agua(84, "#8d6e63"); agua(76, "#4dabf7"); agua(54, "#74c0fc");
        x.strokeStyle = "rgba(255,255,255,0.35)"; x.lineWidth = 3; x.beginPath(); RIO.forEach(function (q, k) { if (k) x.lineTo(q.x - 14, q.y - 6); else x.moveTo(q.x - 14, q.y - 6); }); x.stroke();
        // nenúfares
        [[300, 630], [1040, 690], [520, 700], [880, 612]].forEach(function (n) { x.fillStyle = "#2f9e44"; x.beginPath(); x.ellipse(n[0], n[1], 22, 9, 0, 0.3, 6.0); x.lineTo(n[0], n[1]); x.fill(); x.fillStyle = "#ffdeeb"; x.beginPath(); x.arc(n[0] + 4, n[1] - 4, 5, 0, 6.3); x.fill(); });
        // muelles de madera
        Rr.muelles.forEach(function (mx) {
            x.fillStyle = "#a87442"; redondo(x, mx - 52, Rr.muelleY + 30, 104, 12, 4); x.fill();
            x.fillStyle = "#7a4f32"; [mx - 46, mx + 42].forEach(function (q) { x.fillRect(q, Rr.muelleY + 30, 6, 30); });
        });
        // puente rojo sobre el río
        x.strokeStyle = "#c92a2a"; x.lineWidth = 12; x.lineCap = "butt"; x.beginPath(); x.moveTo(752, 470); x.quadraticCurveTo(800, 360, 864, 330); x.stroke();
        x.strokeStyle = "#e03131"; x.lineWidth = 5; x.beginPath(); x.moveTo(742, 440); x.quadraticCurveTo(790, 330, 852, 300); x.stroke();
        for (var k = 0; k < 6; k++) { var u = k / 5, bx = lerp(752, 864, u), by = 470 - Math.sin(u * Math.PI * 0.9) * 90 - u * 40; x.strokeStyle = "#c92a2a"; x.lineWidth = 4; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx - 10, by - 30); x.stroke(); }
        // el pabellón
        sombraSuelo(x, 1150, 300, 110, 14, 0.3);
        x.fillStyle = "#e9c891"; redondo(x, 1060, 252, 196, 40, 6); x.fill(); x.fillStyle = "#c99a62"; x.fillRect(1060, 284, 196, 8);
        x.fillStyle = "#a87442"; for (var e = 0; e < 3; e++) x.fillRect(1100 + e * 8, 292 + e * 14, 100 - e * 16, 14);
        x.fillStyle = "#c92a2a"; [1074, 1236].forEach(function (q) { x.fillRect(q - 7, 150, 14, 104); });
        x.fillStyle = "#862e9c"; x.beginPath(); x.moveTo(1030, 156); x.quadraticCurveTo(1150, 120, 1276, 156); x.lineTo(1250, 110); x.quadraticCurveTo(1150, 80, 1056, 110); x.closePath(); x.fill();
        x.fillStyle = "#ae3ec9"; x.beginPath(); x.moveTo(1080, 110); x.quadraticCurveTo(1150, 60, 1226, 110); x.closePath(); x.fill();
        x.fillStyle = "#fcc419"; x.beginPath(); x.arc(1153, 70, 8, 0, 6.3); x.fill();
        x.fillStyle = "#f8f0fc"; x.fillRect(1084, 160, 142, 8);
        // atracadero del pabellón
        x.fillStyle = "#a87442"; redondo(x, 1000, 270, 70, 10, 3); x.fill();
        cerezo(x, 200, 470, 1);
        cerezo(x, 1236, 470, 0.55);
        farolPiedra(x, 480, 560, 0.9); farolPiedra(x, 1000, 420, 0.75); farolPiedra(x, 360, 470, 0.7);
        marcoMonitor(x, Rr.monitor, 0);
        vineta(x, 0.2);
        return c;
    }
    /** El taller de la modista: pared crema a rayas, la ventana con su paisaje, repisas con pilas de telas, rosetones de las
     *  lámparas, la mesa larga de corte con su cinta métrica, tijeras, alfiletero y carretes, el cojín de la lupa y el
     *  pedestal del modelo; piso de madera en espiga. */
    function fondoLupa() {
        var c = lienzo(W, H), x = c.getContext("2d"), Lu = L.lupa;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#fff4e6"], [1, "#ffe8cc"]]); x.fillRect(0, 0, W, H);
        for (var s = 0; s < W; s += 48) { x.fillStyle = "rgba(232,89,12,0.07)"; x.fillRect(s, 0, 22, 500); }
        techo(x, 22, "#e8590c", "#d9480f");
        zocalo(x, 430, 500, "#ffd8a8", "#e8590c");
        // la ventana con su paisaje (las cortinas las mueve la escena)
        x.fillStyle = "#f8f9fa"; redondo(x, 52, 100, 300, 290, 10); x.fill();
        x.fillStyle = degradado(x, 0, 112, 0, 378, [[0, "#74c0fc"], [1, "#d0ebff"]]); x.fillRect(66, 112, 272, 266);
        x.fillStyle = "#8ce99a"; x.beginPath(); x.moveTo(66, 330); x.quadraticCurveTo(160, 290, 240, 320); x.quadraticCurveTo(300, 300, 338, 316); x.lineTo(338, 378); x.lineTo(66, 378); x.closePath(); x.fill();
        x.fillStyle = "#fff"; [[120, 160], [250, 190]].forEach(function (n) { x.beginPath(); x.arc(n[0], n[1], 18, 0, 6.3); x.arc(n[0] + 20, n[1] - 6, 16, 0, 6.3); x.arc(n[0] + 38, n[1], 14, 0, 6.3); x.fill(); });
        x.fillStyle = "#f8f9fa"; x.fillRect(196, 112, 10, 266); x.fillRect(66, 240, 272, 10);
        x.fillStyle = "#e9ecef"; x.fillRect(40, 388, 324, 14);
        x.strokeStyle = "#868e96"; x.lineWidth = 5; x.beginPath(); x.moveTo(36, 94); x.lineTo(368, 94); x.stroke();
        // repisas con pilas de telas
        [[930, 150], [930, 250]].forEach(function (r, k) {
            x.fillStyle = "#a87442"; x.fillRect(r[0], r[1], 320, 10); x.fillStyle = "rgba(0,0,0,0.15)"; x.fillRect(r[0], r[1] + 10, 320, 5);
            pilaTelas(x, r[0] + 10, r[1], k ? ["#ffc9c9", "#a5d8ff", "#ffec99", "#d0bfff"] : ["#e599f7", "#99e9f2", "#ffa8a8"]);
            pilaTelas(x, r[0] + 116, r[1], k ? ["#b2f2bb", "#fcc2d7", "#c5f6fa"] : ["#ffd8a8", "#eebefa", "#a5d8ff", "#ffe066"]);
            rolloTela(x, r[0] + 260, r[1] - 22, 22, 86, k ? "#74c0fc" : "#f783ac", k ? "#1864ab" : "#a61e4d", "#ffffff");
        });
        // rosetones de las lámparas colgantes
        [300, 892].forEach(function (lx) { x.fillStyle = "#495057"; redondo(x, lx - 16, 22, 32, 10, 4); x.fill(); });
        // reloj de la modista: un costurero redondo en la pared
        x.fillStyle = "#fff"; x.beginPath(); x.arc(470, 250, 40, 0, 6.3); x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 6; x.stroke();
        for (var h = 0; h < 12; h++) { var a = h / 12 * 6.283; x.fillStyle = "#495057"; x.beginPath(); x.arc(470 + Math.cos(a) * 30, 250 + Math.sin(a) * 30, h % 3 ? 2 : 3.5, 0, 6.3); x.fill(); }
        // piso de madera en espiga
        x.fillStyle = degradado(x, 0, 500, 0, H, [[0, "#d9a066"], [1, "#a0682e"]]); x.fillRect(0, 500, W, H - 500);
        x.strokeStyle = "rgba(90,48,14,0.25)"; x.lineWidth = 2;
        for (var f = 0; f < 6; f++) for (var q = -1; q < 28; q++) { var y0 = 510 + f * 36, x0 = q * 48 + (f % 2) * 24; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + 24, y0 + 18); x.lineTo(x0 + 48, y0); x.stroke(); }
        // mesa larga de corte
        sombraSuelo(x, 640, 640, 520, 22, 0.32);
        x.fillStyle = "#8a5a2b"; [190, 1090].forEach(function (p) { x.fillRect(p - 10, 600, 20, 70); });
        x.fillStyle = "#c99a62"; redondo(x, 150, 520, 980, 84, 14); x.fill(); x.strokeStyle = "#8a5a2b"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.25)"; redondo(x, 166, 528, 948, 10, 5); x.fill();
        cintaMetrica(x, 160, 590, 1120);
        Lu.mesa.forEach(function (mx) { x.fillStyle = "rgba(255,244,230,0.8)"; x.beginPath(); x.ellipse(mx, 600, 62, 13, 0, 0, 6.3); x.fill(); x.strokeStyle = "#e8590c"; x.lineWidth = 3; x.stroke(); });
        tijeras(x, 1150, 520, -0.4);
        // alfiletero y carretes en la punta de la mesa
        x.fillStyle = "#e03131"; x.beginPath(); x.arc(176, 512, 20, Math.PI, 0); x.fill(); x.fillStyle = "#2f9e44"; x.fillRect(154, 510, 44, 8);
        [[166, 494], [178, 492], [188, 498]].forEach(function (pp) { x.strokeStyle = "#868e96"; x.lineWidth = 2; x.beginPath(); x.moveTo(pp[0], pp[1] + 12); x.lineTo(pp[0], pp[1]); x.stroke(); x.fillStyle = "#fcc419"; x.beginPath(); x.arc(pp[0], pp[1], 3, 0, 6.3); x.fill(); });
        carretePintado(x, 222, 504, 0.9, "#7950f2"); carretePintado(x, 248, 504, 0.9, "#f783ac");
        // cojín de la lupa sobre su columnita
        var cs = Lu.casa;
        x.fillStyle = "#868e96"; x.fillRect(cs.x - 8, cs.y + 40, 16, 120);
        x.fillStyle = "#ae3ec9"; x.beginPath(); x.ellipse(cs.x, cs.y + 40, 64, 18, 0, 0, 6.3); x.fill();
        x.fillStyle = "#da77f2"; x.beginPath(); x.ellipse(cs.x, cs.y + 34, 58, 14, 0, 0, 6.3); x.fill();
        x.fillStyle = "#fcc419"; [[cs.x - 58, cs.y + 40], [cs.x + 58, cs.y + 40]].forEach(function (b) { x.beginPath(); x.arc(b[0], b[1] + 6, 5, 0, 6.3); x.fill(); });
        // pedestal del modelo
        var md = Lu.modelo;
        sombraSuelo(x, md.x, md.y + 130, 80, 12, 0.3);
        x.fillStyle = "#f8f0fc"; redondo(x, md.x - 64, md.y + 46, 128, 22, 10); x.fill(); x.strokeStyle = "#ae3ec9"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#e5dbff"; x.fillRect(md.x - 40, md.y + 66, 80, 62);
        x.fillStyle = "#d0bfff"; redondo(x, md.x - 56, md.y + 124, 112, 12, 5); x.fill();
        maniqui(x, 1240, 712, 0.8, "#fff3bf", "#fcc419");
        marcoMonitor(x, Lu.monitor, 0);
        vineta(x, 0.14);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "textura-sedosa" }); }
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
            stroke: borde || "#5f3dc4", strokeThickness: Math.max(3, Math.round(tam / 6))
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
        this.resueltos = 0;

        this.lienzoTex("fondo-dobletoque", fondoDoble());
        this.lienzoTex("fondo-izar", fondoIzar());
        this.lienzoTex("fondo-rio", fondoRio());
        this.lienzoTex("fondo-lupa", fondoLupa());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-dobletoque").setOrigin(0, 0).setDepth(0);
        this.gAmb = this.add.graphics().setDepth(1);
        this.amb = {};
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // hilachas de seda y chispitas que flotan por el taller (el fondo vivo común)
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img(i % 3 ? "hilacha" : "chispa", Math.random() * W, 80 + Math.random() * 520, i % 3 ? 0.35 + Math.random() * 0.25 : 0.25 + Math.random() * 0.2).setDepth(3).setAlpha(0.35).setTint(SEDA[i % SEDA.length]), v: 5 + Math.random() * 10, f: Math.random() * 6 });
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

    // ------------------------------------------------------------------ Sedita

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        this.chispas(this.mota.x, y0 - 70, 6, "hilacha", SEDA, { vel: 90, g: 60, vida: 1, s: 0.35 });
        return this.tw({ targets: this.mota, y: y0 - 30, duration: 180, yoyo: true, repeat: (n || 2) - 1, ease: "Sine.easeOut" });
    };
    P.motaDuda = function () {
        if (!this.mota.visible) return Promise.resolve();
        var b = this.motaBase, self = this;
        this.duda(b.x, b.y - 100);
        return this.tw({ targets: this.mota, scaleY: (b.s * 0.82) / kz("mota"), scaleX: (b.s * 1.1) / kz("mota"), duration: 160, yoyo: true }).then(function () { self.mota.setScale(b.s / kz("mota")); });
    };
    P.motaGira = function () { if (!this.mota.visible) return Promise.resolve(); var self = this; return this.tw({ targets: this.mota, angle: 360, duration: 800, ease: "Sine.easeInOut" }).then(function () { self.mota.setAngle(0); }); };

    // ------------------------------------------------------------------ piezas comunes

    /** Un objeto: sombra + dibujo dentro de un contenedor. */
    P.crearObj = function (id, x, y, s) {
        var f = ficha(id);
        var key = this.textures.exists("obj-" + id) ? "obj-" + id : "punto";
        var som = this.img("sombra", 0, 74, 0.62).setAlpha(0.6);
        var im = this.img(key, 0, 0, 1);
        var c = this.add.container(x, y, [som, im]).setDepth(30).setScale(s);
        var o = { id: id, grupo: f.grupo, nombre: f.nombre || id, cont: c, im: im, imS: im.scaleX, som: som, x0: x, y0: y, s: s, hecho: false, vivo: true, ola: 0 };
        this.objs.push(o);
        return o;
    };
    P.quitarObj = function (o) { if (!o) return; o.vivo = false; if (o.cont) o.cont.destroy(); this.objs = this.objs.filter(function (k) { return k !== o; }); };
    P.objEn = function (x, y, radio, filtro) {
        var mejor = null, d0 = radio || 80;
        this.objs.forEach(function (o) {
            if (!o.vivo || o.hecho || o.modelo || (filtro && !filtro(o))) return;
            var d = dist(x, y, o.cont.x, o.cont.y);
            if (d < d0) { d0 = d; mejor = o; }
        });
        return mejor;
    };
    P.entranObjs = function (lista) {
        var self = this;
        return Promise.all(lista.map(function (o, i) {
            var y0 = o.cont.y; o.cont.y = y0 - 140; o.cont.setAlpha(0);
            return sleep(i * 130).then(function () { sonar("aparece"); return self.tw({ targets: o.cont, y: y0, alpha: 1, duration: 600, ease: "Bounce.easeOut" }); });
        }));
    };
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
    /** Las partículas del material de un objeto: hilachas de seda, fibras de yute, papelitos, chispas de alambre o brillos. */
    P.particulas = function (id, x, y, n, fuerza) {
        var g = gVis(id), k = fuerza || 1;
        if (g === "sedoso") { this.chispas(x, y, n, "hilacha", SEDA, { vel: 70 * k, g: -30, vida: 1.3, s: 0.4, giro: 2 }); this.chispas(x, y, Math.ceil(n / 3), "chispa", [0xffffff, 0xf3d9fa], { vel: 60 * k, g: 0, vida: 0.6, s: 0.28, add: true }); }
        else if (g === "rasposo") this.chispas(x, y, n, "grano", YUTE, { vel: 150 * k, g: 320, vida: 0.7, s: 0.9 });
        else if (g === "papel") this.chispas(x, y, Math.ceil(n * 0.7), "confeti", [0xf8f9fa, 0xdee2e6, 0xadb5bd], { vel: 110 * k, g: 200, vida: 0.8, s: 0.5 });
        else if (g === "punzante") this.chispas(x, y, n, "chispa", [0xffffff, 0xced4da, 0x74c0fc], { vel: 180 * k, g: 0, vida: 0.4, s: 0.32, add: true });
        else this.chispas(x, y, Math.ceil(n / 2), "chispa", [0xffffff, 0xfff3bf], { vel: 120 * k, g: 0, vida: 0.45, s: 0.38, add: true });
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
        return this.tw({ targets: this.luz, alpha: a || 0.3, duration: 220, ease: "Sine.easeOut" }).then(function () { return self.tw({ targets: self.luz, alpha: 0, duration: 700 }); });
    };
    P.barrerBrillo = function (x, y, ancho) {
        var b = this.img("brillo", x - (ancho || 50), y, 0.6).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
        return this.tw({ targets: b, x: x + (ancho || 50) + 10, alpha: 0, duration: 460, onComplete: function () { b.destroy(); } });
    };

    /** Explorar: el objeto hace el gesto de su grupo y suena. Vuelve a su posición. */
    P.explorar = function (o, mudo) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = gVis(o.id), f = ficha(o.id);
        if (!mudo) sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "sedoso") {
            // la tela ondea y se desliza un poco, suelta hilachas brillantes
            o.ola = 1.6;
            this.particulas(o.id, x, y - 10, 8);
            return this.tw({ targets: c, x: x + 12, duration: 260, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.x = x; return self; });
        }
        if (g === "papel") {
            if (!mudo) setTimeout(function () { sonar("papel"); }, 140);
            this.particulas(o.id, x, y - 10, 4);
            return this.tw({ targets: c, angle: 7, duration: 70, yoyo: true, repeat: 3, ease: "Linear" }).then(function () { c.setAngle(0); return self; });
        }
        if (g === "punzante") {
            this.particulas(o.id, x, y - 10, 7);
            return this.tw({ targets: c, angle: 3, duration: 40, yoyo: true, repeat: 5 }).then(function () { c.setAngle(0); return self; });
        }
        if (g === "pulido") {
            this.barrerBrillo(x, y, 50);
            this.particulas(o.id, x + 20, y - 30, 4);
            return this.tw({ targets: c, y: y - 10, duration: 90, yoyo: true }).then(function () { c.y = y; return self; });
        }
        // rasposo
        this.particulas(o.id, x, y + 10, 10);
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de error del grupo del objeto elegido (quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, g = gVis(o.id);
        if (g === "sedoso") { sonar("seda"); return this.explorar(o, true); }
        if (g === "papel") {
            sonar("papel"); setTimeout(function () { sonar("papel"); }, 160);
            this.particulas(o.id, x0, y0, 8, 1.2);
            return this.tw({ targets: c, angle: 10, x: x0 + 8, duration: 90, yoyo: true, repeat: 2, ease: "Linear" }).then(function () { c.setAngle(0); c.x = x0; });
        }
        if (g === "punzante") {
            sonar("clin"); setTimeout(function () { sonar("clin"); }, 150);
            this.particulas(o.id, x0, y0, 12, 1.3);
            return this.sacudir(c, 380, 5);
        }
        if (g === "pulido") {
            sonar("tap");
            this.barrerBrillo(x0, y0, 60);
            return this.tw({ targets: c, y: y0 - 26, duration: 150, ease: "Quad.easeOut" }).then(function () { return self.tw({ targets: c, y: y0, duration: 240, ease: "Bounce.easeOut" }); });
        }
        sonar("rasc");
        this.particulas(o.id, x0, y0 + 10, 12, 1.2);
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo ondea y suelta hilachas, sin señalar ninguna opción. */
    P.puff = function (o) { var c = o.cont; o.ola = 1.4; this.particulas(o.id, c.x, c.y, 8); sonar("seda"); };
    /** Insignia (carrete de hilo de seda) que vuela al contador o a (tx, ty). */
    P.insignia = function (x, y, tx, ty) {
        var im = this.img("insignia", x, y, 0.2).setDepth(88), self = this;
        sonar("medalla");
        return this.tw({ targets: im, scale: 0.8 / kz("insignia"), duration: 300, ease: "Back.easeOut" })
            .then(function () { return self.tw({ targets: im, x: tx == null ? 210 : tx, y: ty == null ? 46 : ty, scale: 0.34 / kz("insignia"), alpha: tx == null ? 0.2 : 1, duration: 650, delay: 350, ease: "Sine.easeIn" }); })
            .then(function () { if (tx == null) im.destroy(); else self.cosa(im); });
    };
    P.insigniaPractica = function (x, y) {
        var im = this.cosa(this.img("insignia", x, y, 0.2).setDepth(88).setAlpha(0.9)), self = this;
        return this.tw({ targets: im, scale: 0.7 / kz("insignia"), duration: 300, ease: "Back.easeOut" }).then(function () { return self.tw({ targets: im, alpha: 0, y: y - 40, duration: 700, delay: 300 }); });
    };
    /** La pareja se une: las dos telas se juntan en (x, y) y se deslizan una sobre otra entre hilachas, destellos y un aro
     *  verde; luego la insignia. */
    P.unir = function (mod, o, x, y, demo, destino) {
        var self = this;
        sonar("sedaLuz");
        this.M.verde = 1;
        mod.ola = 2; o.ola = 2;
        return Promise.all([
            this.tw({ targets: mod.cont, x: x - 46, y: y, duration: 600, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: x + 46, y: y, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            sonar("luzVerde");
            self.onda(x, y, VERDE, 1.8);
            self.chispas(x, y, 18, "hilacha", SEDA, { vel: 200, g: -20, vida: 1.4, s: 0.5, giro: 3 });
            self.chispas(x, y, 12, "estrellita", [DORADO, 0xffffff, VERDE], { vel: 260, g: 120, vida: 1, s: 0.4, add: true });
            var rs = self.cosa(self.img("resplandor", x, y, 0.1).setDepth(55).setTint(0xe5dbff).setAlpha(0.85).setBlendMode(Phaser.BlendModes.ADD));
            sonar("seda");
            return Promise.all([
                self.tw({ targets: rs, scale: 1.6 / kz("resplandor"), duration: 520, ease: "Back.easeOut" }),
                // las telas se deslizan una sobre otra, suaves, en ondas
                self.anim(1200, function (t) {
                    var k = Math.sin(t * Math.PI * 3) * 40, w = Math.sin(t * Math.PI * 6) * 8;
                    mod.cont.x = x - 46 + k; o.cont.x = x + 46 - k; mod.cont.y = y + w; o.cont.y = y - w;
                    mod.ola = 2; o.ola = 2;
                    if (Math.random() < 0.25) self.chispas(x + (Math.random() - 0.5) * 80, y, 1, "chispa", [0xffffff, 0xf3d9fa], { vel: 50, g: -20, vida: 0.7, s: 0.3, add: true });
                }, "Linear")
            ]).then(function () { return Promise.all([self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: x, duration: 380 }), self.tw({ targets: rs, alpha: 0, duration: 500, delay: 200 })]); });
        }).then(function () {
            if (demo) return self.insigniaPractica(x, y - 60);
            return self.insignia(x, y - 60, destino && destino.x, destino && destino.y);
        });
    };

    // ------------------------------------------------------------------ resultado y lámpara

    function demoOk(o) { var d = S.cfg.demo || {}; return grupoVis(o.id) === grupoVis(d.modelo || "pluma"); }
    /** ¿Acierto? ¿Es gemelo visual del modelo? (la demo nunca avisa a script.js). */
    P.resultado = function (o, demo) {
        if (demo) return { ok: demoOk(o), gemelo: false };
        var ev = R.evaluar(this.reto, o.id, S.fichas);
        return { ok: ev.resultado === "acierto", gemelo: !!ev.gemelo };
    };
    function colorDe(res) { return res.ok ? VERDE : res.gemelo ? AMARILLO : NARANJA; }
    /** Enciende la lámpara del equipo (verde, amarilla o naranja) y la deja apagarse sola. */
    P.lamparaColor = function (res) {
        var M = this.M;
        M.lamp = { col: colorDe(res), t: 2.6 };
        if (!res.ok) { sonar(res.gemelo ? "luzAmarilla" : "ups"); this.motaDuda(); }
    };
    function pintaLampara(g, f, x, y, M, t) {
        var l = M.lamp, on = l && l.t > 0, col = on ? l.col : 0xdee2e6, a = on ? Math.min(1, l.t) : 1;
        g.fillStyle(0x343a40, 1); g.fillRoundedRect(x - 34, y - 14, 68, 28, 12);
        g.fillStyle(col, on ? 0.95 : 0.8); g.fillCircle(x, y - 2, 18);
        g.fillStyle(0xffffff, 0.55); g.fillCircle(x - 6, y - 8, 6);
        if (on) { f.fillStyle(col, 0.22 * a); f.fillCircle(x, y, 46 + Math.sin(t * 10) * 4); f.fillStyle(col, 0.12 * a); f.fillCircle(x, y, 80); }
    }
    /** Avisa a script.js del resultado de una jugada. */
    P.jugo = function (id, anim) {
        var ev = R.evaluar(this.reto, id, S.fichas);
        if (ev.resultado === "acierto") {
            this.resueltos++;
            S.parejas[S.a].push([this.reto.modelo, this.reto.pareja]);
            emitir("correcto", { id: id, modelo: this.reto.modelo, pareja: this.reto.pareja, anim: anim, completo: this.resueltos >= 4 });
        } else emitir("incorrecto", { id: id, modelo: this.reto.modelo, gemelo: !!ev.gemelo });
        return ev.resultado;
    };
    /** Cierra una jugada: acierto (`alAcierto`) o error (`alError`), con la lámpara, el monitor y los eventos. */
    P.cerrarJugada = function (o, demo, alAcierto, alError) {
        var self = this, res = this.resultado(o, demo), M = this.M;
        this.lamparaColor(res);
        if (res.ok) {
            o.hecho = true;
            if (demo) emitir("demoAcierto");
            var anim = alAcierto();
            if (!demo) this.jugo(o.id, anim);
            return anim.then(function () { self.ocupado = false; M.verde = 0; M.ondaO = null; });
        }
        if (!demo) this.jugo(o.id);
        return Promise.resolve(alError()).then(function () { self.ocupado = false; M.ondaO = null; });
    };

    // ------------------------------------------------------------------ entrada del dedo

    var GESTOS = {};
    P.bajar = function (x, y, id, demo) {
        if ((!this.entradaOn && !demo) || this.pausado || (this.ocupado && !demo)) return;
        if (this.puntero) return;
        this.tQuieto = 0;
        this.puntero = { id: id, x0: x, y0: y, x: x, y: y, demo: !!demo, mov: 0, t0: Date.now(), pts: [{ x: x, y: y }] };
        var h = GESTOS[this.mec];
        if (h && h.bajar) h.bajar.call(this, x, y, this.puntero);
        this.motaMira(x);
    };
    P.mover = function (x, y, id) {
        var p = this.puntero;
        if (!p) { this.hover = this.entradaOn && !this.ocupado && !this.pausado ? this.objEn(x, y, 80) : null; this.dedoLibre = { x: x, y: y }; return; }
        if (p.id !== id) return;
        p.mov += dist(x, y, p.x, p.y);
        p.px = p.x; p.py = p.y;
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

    // ------------------------------------------------------------------ monitor de ondas (los cuatro niveles)

    /** Altura (−1..1) de la onda de un grupo en u (0..1) y tiempo t. */
    function ondaY(tipo, u, t) {
        switch (tipo) {
            case "seda": return Math.sin(u * Math.PI * 2.4 + t * 1.8) * 0.46 + Math.sin(u * Math.PI * 1.1 - t * 0.9) * 0.12;
            case "crestas": {
                var v = u * 13 + t * 0.6, n = Math.floor(v), f = frac(v), diente = f < 0.45 ? f / 0.45 : (1 - f) / 0.55;
                return (diente * 2 - 1) * (0.5 + 0.38 * Math.abs(Math.sin(n * 2.3)));
            }
            case "quebrada": { var q = u * 10 + t * 0.5, m = Math.floor(q); return lerp(ruido(m) * 1.3, ruido(m + 1) * 1.3, frac(q)); }
            case "picos": { var w = u * 9 + t * 0.7, fw = frac(w), pico = fw < 0.14 ? 1 - Math.abs(fw - 0.07) / 0.07 : 0; return pico * 0.95 - 0.3 + 0.03 * Math.sin(u * 60); }
            case "pulida": { var c = frac(t * 0.35) * 1.4 - 0.2; return 0.02 * Math.sin(u * 30) + Math.exp(-Math.pow(u - c, 2) * 500) * 0.6; }
            default: return 0;
        }
    }
    /** Pantalla del monitor: modelo arriba, objeto abajo; con el acierto las dos ondas fluyen juntas en verde. */
    P.pintarMonitor = function (m) {
        var M = this.M, b = this.gBase, f = this.gFx, t = this.t, ver = M.verde || 0;
        b.fillStyle(0x1b1033, 1); b.fillRoundedRect(m.x, m.y, m.w, m.h, 10);
        b.lineStyle(1, LILA, 0.22);
        for (var gx = m.x + 20; gx < m.x + m.w; gx += 40) b.lineBetween(gx, m.y + 6, gx, m.y + m.h - 6);
        b.lineBetween(m.x + 8, m.y + m.h / 2, m.x + m.w - 8, m.y + m.h / 2);
        var amp = m.h * 0.17;
        var canal = function (tipo, cy, col, a) {
            if (!tipo) return;
            var pts = [];
            for (var i = 0; i <= 90; i++) { var u = i / 90; pts.push({ x: m.x + 14 + u * (m.w - 28), y: cy - ondaY(tipo, u, t) * amp }); }
            f.lineStyle(7, col, 0.18 * a); f.strokePoints(pts, false);
            f.lineStyle(3, col, a); f.strokePoints(pts, false);
        };
        var y1 = m.y + m.h * 0.28, y2 = m.y + m.h * 0.72;
        if (M.ondaM) canal(M.ondaM, y1 + (ver ? m.h * 0.08 : 0), ver ? VERDE : 0xe5dbff, 1);
        if (M.ondaO) canal(ver ? M.ondaM : M.ondaO, y2 - (ver ? m.h * 0.08 : 0), ver ? VERDE : (M.lamp && M.lamp.t > 0 ? M.lamp.col : 0x66d9e8), M.ondaOa == null ? 1 : M.ondaOa);
        if (ver) { f.fillStyle(VERDE, 0.1 + 0.06 * Math.sin(t * 8)); f.fillRoundedRect(m.x, m.y, m.w, m.h, 10); }
    };
    /** El monitor dibuja la onda del objeto poco a poco mientras suena el escaneo. */
    P.analizar = function (o, ms) {
        var M = this.M, self = this;
        sonar("escaneo");
        M.ondaO = ondaDe(o.id); M.ondaOa = 0;
        return this.anim(ms || 900, function (t) { M.ondaOa = t; if (Math.random() < 0.15) self.particulas(o.id, o.cont.x, o.cont.y, 1); });
    };

    // ================================================================== NIVEL 1: El Escáner de Ondas (doble toque; el reto original)

    var DOBLE = function () { return Number(S.act.dobleMs) || 450; };
    P.montarDoble = function () {
        this.M = { lamp: null, arco: -1, ondaM: null, ondaO: null, verde: 0, placaB: null, carretes: 0, toque: null };
        this.ponerMota(L.dobletoque.mota, 0.46);
    };
    P.ponerDoble = function (r) {
        var self = this, E = L.dobletoque, M = this.M;
        M.ondaO = null; M.verde = 0; M.placaB = null; M.toque = null;
        var mod = this.crearObj(r.modelo, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, E.bandeja[k], E.bandejaY, E.escala); o.bandeja = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.escanearModelo(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** El arco baja sobre el modelo: barrido de luz, su onda en el monitor y sus hilachas. */
    P.escanearModelo = function (mod, corta) {
        var self = this, M = this.M, E = L.dobletoque;
        sonar("escaneo");
        M.ondaM = ondaDe(mod.id);
        return this.anim(corta ? 700 : 1300, function (t) { M.arco = lerp(E.placaA.x - 80, E.placaA.x + 80, t); }, "Sine.easeInOut")
            .then(function () { M.arco = -1; self.puff(mod); });
    };
    GESTOS.dobletoque = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 80, function (k) { return k.bandeja; });
            if (o) { p.o = o; o.cont.setScale(o.s * 0.94); }
        },
        subir: function (x, y, p) {
            var o = p.o, M = this.M, ahora = Date.now();
            if (!o) return;
            o.cont.setScale(o.s);
            if (p.mov > 22 || !o.bandeja) return;
            if (M.toque && M.toque.o === o && ahora - M.toque.t < DOBLE()) { M.toque = null; sonar("toque", 2); return this.jugadaDoble(o, p.demo); }
            // primer toque: el aro «1» espera el segundo; si no llega, el objeto hace su gesto completo
            M.toque = { o: o, t: ahora };
            sonar("toque", 1);
            o.ola = 0.8;
            this.particulas(o.id, o.cont.x, o.cont.y - 20, 3);
        }
    };
    P.aBandeja = function (o) {
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 380, ease: "Back.easeOut" }).then(function () { o.cont.setDepth(30); o.bandeja = true; });
    };
    P.jugadaDoble = function (o, demo) {
        var self = this, M = this.M, E = L.dobletoque, mod = M.modelo, x0 = o.cont.x, y0 = o.cont.y;
        this.ocupado = true; o.bandeja = false; M.placaB = o;
        sonar("soltar");
        o.cont.setDepth(40);
        this.particulas(o.id, x0, y0, 8, 1.2);
        return this.anim(520, function (t) { o.cont.x = lerp(x0, E.placaB.x, t); o.cont.y = lerp(y0, E.placaB.y, t) - Math.sin(t * Math.PI) * 120; o.cont.scale = lerp(E.escala, E.escalaPlaca, t); }, "Sine.easeInOut").then(function () {
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return self.anim(1400, function (t) { M.arco = lerp(E.arco.x0 + 30, E.arco.x1 - 30, t); M.ondaOa = Math.min(1, t * 1.6); }, "Sine.easeInOut");
        }).then(function () {
            M.arco = -1;
            return self.explorar(o);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xf3d9fa, 0.3);
                var k = Math.min(3, S.parejas[S.a].length), fr = E.carretes[demo ? 0 : k];
                return self.unir(mod, o, 641, 300, demo, demo ? null : fr).then(function () { if (!demo) M.carretes = k + 1; });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(500); }).then(function () {
                    M.placaB = null;
                    o.cont.setScale(E.escalaPlaca);
                    return self.aBandeja(o);
                });
            });
        });
    };
    P.salidaDoble = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.toque = null;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 50, alpha: 0, duration: 380 }); }));
    };
    P.dibujarDoble = function (dt) {
        var M = this.M, E = L.dobletoque, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        this.pintarMonitor(E.monitor);
        // el primer toque caduca: el objeto hace su gesto completo
        if (M.toque && Date.now() - M.toque.t >= DOBLE()) { var ot = M.toque.o; M.toque = null; if (ot.vivo && ot.bandeja && !this.ocupado) this.explorar(ot); }
        [E.placaA, E.placaB].forEach(function (pl, k) {
            b.fillStyle(0x000000, 0.12); b.fillEllipse(pl.x, pl.y + 78, 170, 30);
            b.fillStyle(0xf8f0fc, 0.92); b.fillEllipse(pl.x, pl.y + 64, 164, 40);
            b.lineStyle(4, k && M.placaB ? DORADO : 0xae3ec9, 1); b.strokeEllipse(pl.x, pl.y + 64, 164, 40);
            b.fillStyle(0xffffff, 0.5); b.fillEllipse(pl.x - 30, pl.y + 58, 60, 10);
        });
        if (!M.placaB && !this.ocupado) {
            var pB = E.placaB, lat = 1 + Math.sin(t * 4) * 0.08;
            f.lineStyle(4, 0xae3ec9, 0.55); f.strokeCircle(pB.x, pB.y, 58 * lat);
            if (!this.q) this.q = this.cosa(this.texto(pB.x, pB.y, "?", 54, "#f3d9fa", "#862e9c").setDepth(28));
            this.q.setVisible(true).setScale(lat);
        } else if (this.q) this.q.setVisible(false);
        var ax0 = E.arco.x0, ax1 = E.arco.x1, ay = E.arco.y;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(ax0 - 20, ay - 22, ax1 - ax0 + 40, 26, 12);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(ax0 - 14, ay - 18, ax1 - ax0 + 28, 8, 4);
        if (M.arco > 0) {
            f.fillStyle(0xda77f2, 0.2); f.fillTriangle(M.arco - 10, ay, M.arco + 10, ay, M.arco + 70, ay + 190); f.fillTriangle(M.arco - 10, ay, M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.lineStyle(5, 0xf3d9fa, 0.9); f.lineBetween(M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.fillStyle(0xffffff, 1); f.fillCircle(M.arco, ay, 8);
        }
        pintaLampara(g, f, E.lampara.x, E.lampara.y - 10, M, t);
        // el aro «1» del primer toque se va cerrando mientras espera el segundo
        if (M.toque && M.toque.o.vivo) {
            var o1 = M.toque.o, resto = 1 - (Date.now() - M.toque.t) / DOBLE();
            f.lineStyle(7, 0x000000, 0.2); f.strokeCircle(o1.cont.x, o1.cont.y, 68);
            f.lineStyle(7, 0xda77f2, 1); f.beginPath(); f.arc(o1.cont.x, o1.cont.y, 68, -Math.PI / 2, -Math.PI / 2 + Math.max(0, resto) * Math.PI * 2); f.strokePath();
            if (!this.uno) this.uno = this.cosa(this.texto(0, 0, "1", 34, "#ffffff", "#862e9c").setDepth(72));
            this.uno.setVisible(true).setPosition(o1.cont.x + 56, o1.cont.y - 56);
        } else if (this.uno) this.uno.setVisible(false);
        // carretes de hilo: se llenan de seda uno por acierto
        E.carretes.forEach(function (cr, k) {
            var lleno = k < (M.carretes || 0);
            g.fillStyle(0xd9a066, 1); g.fillRoundedRect(cr.x - 30, cr.y - 46, 60, 12, 5); g.fillRoundedRect(cr.x - 30, cr.y + 30, 60, 12, 5);
            g.fillStyle(0xe9c891, 1); g.fillRect(cr.x - 12, cr.y - 34, 24, 64);
            if (lleno) {
                g.fillStyle(0xcc5de8, 1); g.fillRoundedRect(cr.x - 24, cr.y - 34, 48, 64, 6);
                g.lineStyle(1.5, 0xf3d9fa, 0.8); for (var i = -30; i < 30; i += 5) g.lineBetween(cr.x - 24, cr.y + i, cr.x + 24, cr.y + i + 3);
                g.fillStyle(0xffffff, 0.5); g.fillRect(cr.x - 16, cr.y - 30, 5, 56);
                f.fillStyle(VERDE, 0.14 + 0.08 * Math.sin(t * 3 + k)); f.fillCircle(cr.x, cr.y, 50);
            }
        });
        // dos aritos que laten sobre el objeto señalado: el gesto es tocar dos veces
        var hv = this.hover;
        if (hv && hv.vivo && hv.bandeja && !this.ocupado && !M.toque) {
            var ph = (t * 2.2) % 1, hx = hv.cont.x, hy = hv.cont.y - 86;
            f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 66);
            f.fillStyle(0xffffff, ph < 0.25 || (ph > 0.4 && ph < 0.65) ? 0.95 : 0.3); f.fillCircle(hx - 14, hy, 9); f.fillCircle(hx + 14, hy, 9);
        }
        void self;
    };

    // ================================================================== NIVEL 2: Las Banderas del Viento (izar a tirones)

    P.montarIzar = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, alto: [0, 0, 0, 0, 0], base: [0, 0, 0, 0, 0], tUlt: [0, 0, 0, 0, 0], estira: null, rafaga: 0, arriba: null };
        this.ponerMota(L.izar.mota, 0.38);
    };
    function yIzado(k) { var Z = L.izar; return lerp(Z.abajo, Z.arriba, k); }
    P.ponerIzar = function (r) {
        var self = this, Z = L.izar, M = this.M;
        M.ondaO = null; M.verde = 0; M.alto = [0, 0, 0, 0, 0]; M.base = [0, 0, 0, 0, 0]; M.estira = null; M.arriba = null;
        var mod = this.crearObj(r.modelo, Z.poste.x, 560, 0.4); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, Z.mastiles[k], Z.abajo, Z.escala); o.mastil = true; o.k = k; return o; });
        sonar("ondear");
        // la bandera del modelo sube a su poste y ondea con el viento
        return this.entranObjs([mod]).then(function () { return self.anim(S.i === 0 ? 1200 : 700, function (t) { mod.cont.y = lerp(560, Z.poste.y, t); mod.ola = 1.5; }, "Sine.easeInOut"); })
            .then(function () { self.puff(mod); M.rafaga = 1; return self.entranObjs(lista); });
    };
    GESTOS.izar = {
        bajar: function (x, y, p) {
            var Z = L.izar, M = this.M, mejor = -1, d0 = 74;
            Z.mastiles.forEach(function (mx, k) { var d = Math.abs(x - (mx + 10)); if (d < d0 && y > Z.polea + 20) { d0 = d; mejor = k; } });
            if (mejor < 0) return;
            var o = this.objs.filter(function (k) { return k.vivo && k.mastil && k.k === mejor; })[0];
            if (!o) return;
            p.o = o; p.k = mejor; p.toca = dist(x, y, o.cont.x, o.cont.y) < 62;
            M.base[mejor] = M.alto[mejor];
            sonar("agarrar");
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (p.k == null || p.hecho) return;
            var d = clamp(y - p.y0, 0, 140), k = p.k, antes = M.alto[k];
            M.estira = { k: k, d: d };
            M.alto[k] = Math.min(1, M.base[k] + 0.45 * Math.min(1, d / 110));
            M.tUlt[k] = Date.now();
            if (M.alto[k] - antes > 0.04) { sonar("tiron", M.alto[k]); M.rafaga = Math.min(1.5, M.rafaga + 0.25); }
            if (M.alto[k] >= 0.999) { p.hecho = true; M.estira = null; this.izado(p.o, p.demo); }
        },
        subir: function (x, y, p) {
            var M = this.M, k = p.k;
            if (k == null || p.hecho) return;
            M.estira = null;
            M.base[k] = M.alto[k]; M.tUlt[k] = Date.now();
            if (p.toca && p.mov < 14 && M.alto[k] < 0.05) return this.explorar(p.o);
        }
    };
    /** El objeto llega arriba: el viento sopla y lo mueve junto a la bandera del modelo según su textura. */
    P.izado = function (o, demo) {
        var self = this, M = this.M, Z = L.izar, mod = M.modelo;
        this.ocupado = true; o.mastil = false; M.arriba = o;
        sonar("ondear"); M.rafaga = 1.5;
        M.ondaO = ondaDe(o.id); M.ondaOa = 0;
        sonar("escaneo");
        return Promise.all([this.alViento(o), this.anim(1200, function (t) { M.ondaOa = t; })]).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xd0ebff, 0.3);
                M.arriba = null;
                return self.unir(mod, o, 800, 330, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(300); }).then(function () {
                    sonar("regreso");
                    var a0 = M.alto[o.k];
                    return self.anim(700, function (t) { M.alto[o.k] = a0 * (1 - t); M.base[o.k] = M.alto[o.k]; }, "Sine.easeIn");
                }).then(function () { M.alto[o.k] = 0; M.base[o.k] = 0; M.arriba = null; o.mastil = true; o.cont.setAngle(0); });
            });
        });
        void Z;
    };
    /** Arriba, con el viento: lo sedoso ondea fluido, el papel aletea y cruje, lo áspero cuelga tieso, lo punzante
     *  tintinea y lo pulido apenas gira. */
    P.alViento = function (o) {
        var self = this, c = o.cont, g = gVis(o.id), x0 = c.x;
        if (g === "sedoso") { sonar("seda"); return this.anim(1300, function (t) { o.ola = 2; c.x = x0 + Math.sin(t * Math.PI * 4) * 10; if (Math.random() < 0.15) self.particulas(o.id, c.x + 40, c.y, 1); }, "Linear").then(function () { c.x = x0; }); }
        if (g === "papel") { return this.anim(1300, function (t) { c.angle = Math.sin(t * Math.PI * 14) * 9; if (Math.random() < 0.06) sonar("papel"); }, "Linear").then(function () { c.angle = 0; }); }
        if (g === "punzante") { return this.anim(1300, function (t) { c.angle = Math.sin(t * Math.PI * 6) * 3; if (Math.random() < 0.05) { sonar("clin"); self.particulas(o.id, c.x, c.y, 2); } }, "Linear").then(function () { c.angle = 0; }); }
        if (g === "rasposo") { sonar("rasc"); return this.anim(1300, function (t) { c.angle = Math.sin(t * Math.PI * 2) * 2; }, "Linear").then(function () { c.angle = 0; }); }
        sonar("tap"); this.barrerBrillo(c.x, c.y, 40);
        return this.anim(1300, function (t) { c.angle = Math.sin(t * Math.PI * 2) * 4; }, "Linear").then(function () { c.angle = 0; });
    };
    P.salidaIzar = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("ondear");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.mastil = false; return self.tw({ targets: o.cont, y: o.cont.y - 80, alpha: 0, duration: 420 }); }));
    };
    P.dibujarIzar = function (dt) {
        var M = this.M, Z = L.izar, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this, ahora = Date.now();
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        this.pintarMonitor(Z.monitor);
        M.rafaga = Math.max(0, (M.rafaga || 0) - dt * 0.6);
        // el modelo ondea siempre como bandera
        if (M.modelo && M.modelo.vivo && !M.verde) { M.modelo.ola = Math.max(M.modelo.ola, 1.2); g.lineStyle(3, 0xf8f9fa, 1); g.lineBetween(Z.poste.x, 214, Z.poste.x, M.modelo.cont.y - 40); }
        var p = this.puntero;
        Z.mastiles.forEach(function (mx, k) {
            var o = self.objs.filter(function (q) { return q.vivo && q.k === k && !q.modelo && (q.mastil || q === M.arriba); })[0];
            // sin jalar 2,5 s, el objeto baja solo
            var jalando = p && p.k === k && !p.hecho;
            if (o && o.mastil && !jalando && M.alto[k] > 0 && ahora - M.tUlt[k] > 2500) { M.alto[k] = Math.max(0, M.alto[k] - dt * 0.5); M.base[k] = M.alto[k]; }
            if (o && (o.mastil || o === M.arriba)) o.cont.y = yIzado(M.alto[k]);
            if (o && M.alto[k] > 0.05 && o.mastil) o.ola = Math.max(o.ola, M.alto[k] * 0.6);
            var oy = o ? o.cont.y : yIzado(0), est = M.estira && M.estira.k === k ? M.estira.d : 0;
            var asa = 626 + est * 0.5 + (M.ayudaCuerda || 0);
            // driza: del gancho del objeto a la polea, y de la polea baja la cuerda que se jala
            g.lineStyle(3, 0xf8f0fc, 1); g.lineBetween(mx, Z.polea, mx, oy - 44);
            g.lineStyle(3, 0xe9ecef, 1); g.lineBetween(mx + 17, Z.polea + 6, mx + 17, asa);
            g.lineStyle(3, 0xadb5bd, 1); g.lineBetween(mx + 17, asa + 14, mx + 17, 612);
            g.fillStyle(0xd9a066, 1); g.fillRoundedRect(mx + 9, asa, 16, 16, 5);
            g.fillStyle(0x495057, 1); g.fillCircle(mx, oy - 44, 4);
            // tres muescas del recorrido en el mástil
            for (var q = 1; q <= 3; q++) { var my = lerp(Z.abajo - 44, Z.arriba - 44, q / 3); g.fillStyle(M.alto[k] >= q / 3 - 0.02 ? VERDE : 0xced4da, 1); g.fillCircle(mx - 12, my, 4); }
        });
        pintaLampara(g, f, Z.lampara.x, Z.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.mastil && !this.ocupado && !this.puntero) {
            var bx = Z.mastiles[hv.k] + 17, by = 600 + Math.abs(Math.sin(t * 4)) * 14;
            f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 58);
            f.fillStyle(0xffffff, 0.95); f.fillTriangle(bx - 12, by + 20, bx + 12, by + 20, bx, by + 38); f.fillRect(bx - 4, by - 6, 8, 26);
        }
    };

    // ================================================================== NIVEL 3: El Río de Seda (conducir el barquito)

    P.montarRio = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, guia: 0, arrastre: null, estela: [] };
        this.ponerMota(L.rio.mota, 0.36);
    };
    P.ponerRio = function (r) {
        var self = this, Rr = L.rio, M = this.M;
        M.ondaO = null; M.verde = 0; M.arrastre = null;
        var mod = this.crearObj(r.modelo, Rr.modelo.x, Rr.modelo.y, 0.36); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, Rr.muelles[k], Rr.muelleY, Rr.escala); o.barco = true; o.k = k; return o; });
        sonar("chapoteo");
        return this.entranObjs([mod]).then(function () {
            // la corriente pasa junto al modelo: se desliza y brilla
            self.puff(mod); M.guia = 1.2;
            return sleep(S.i === 0 ? 700 : 250);
        }).then(function () { return self.entranObjs(lista); });
    };
    var DESVIO = function () { return Number(S.act.desvioPx) || 70; };
    GESTOS.rio = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 76, function (k) { return k.barco; });
            if (!o) return;
            p.o = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y;
            o.barco = false; o.cont.y = o.y0;
            o.cont.setDepth(40); this.M.arrastre = o;
            sonar("agarrar");
        },
        mover: function (x, y, p) {
            var o = p.o, M = this.M, Rr = L.rio;
            if (!o || p.hecho) return;
            if (dist(x, y, p.x0, p.y0) < 10 && p.mov < 14) return;
            var bx = x + p.dx, by = y + p.dy;
            o.cont.x = bx; o.cont.y = by;
            o.cont.angle = clamp((x - (p.px || x)) * 1.5, -12, 12);
            if (Math.random() < 0.25) sonar("chapoteo");
            M.estela.push({ x: bx, y: by + 30, t: 0 });
            if (distAgua(bx, by + 20) > DESVIO()) { p.hecho = true; return this.alMuelle(o, true); }
            if (dist(bx, by, Rr.fin.x, Rr.fin.y) < 44) { p.hecho = true; this.llegada(o, p.demo); }
        },
        subir: function (x, y, p) {
            var o = p.o;
            if (!o || p.hecho) return;
            this.M.arrastre = null;
            if (p.mov < 14) { o.cont.setDepth(30); o.cont.setPosition(o.x0, o.y0); o.barco = true; return this.explorar(o); }
            return this.alMuelle(o, false);
        }
    };
    /** El barquito vuelve a su muelle (fuera del agua o soltado a medio río): nunca es error. */
    P.alMuelle = function (o, desvio) {
        var M = this.M;
        M.arrastre = null;
        if (desvio) { this.chispas(o.cont.x, o.cont.y + 30, 8, "gota", [0xa5d8ff, 0xffffff], { vel: 120, g: 300, vida: 0.6, s: 0.3 }); }
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, angle: 0, duration: 520, ease: "Sine.easeInOut" }).then(function () { o.cont.setDepth(30); o.barco = true; });
    };
    /** Llega al pabellón: la corriente pasa por el modelo y por el objeto; la seda se desliza y brilla, lo demás frena. */
    P.llegada = function (o, demo) {
        var self = this, M = this.M, Rr = L.rio, mod = M.modelo, c = o.cont;
        this.ocupado = true; o.barco = false; M.arrastre = null;
        return this.tw({ targets: c, x: Rr.atraque.x, y: Rr.atraque.y, angle: 0, duration: 300 }).then(function () {
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            sonar("escaneo");
            return Promise.all([self.enCorriente(o), self.anim(1100, function (t) { M.ondaOa = t; })]);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xffdeeb, 0.3);
                return self.unir(mod, o, 1110, 230, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(300); }).then(function () {
                    // vuelve río abajo hasta su muelle
                    sonar("chapoteo");
                    var camino = RIO.slice().reverse().concat([{ x: o.x0, y: o.y0 }]);
                    return self.anim(1300, function (t) { var q = enCamino(camino, t); c.x = q.x; c.y = q.y; }, "Sine.easeInOut");
                }).then(function () { c.setPosition(o.x0, o.y0).setAngle(0).setDepth(30); o.barco = true; });
            });
        });
    };
    P.enCorriente = function (o) {
        var self = this, c = o.cont, g = gVis(o.id), x0 = c.x;
        if (g === "sedoso") { sonar("seda"); this.barrerBrillo(c.x, c.y, 50); return this.anim(1100, function (t) { o.ola = 1.6; c.x = x0 + Math.sin(t * Math.PI * 2) * 8; if (Math.random() < 0.3) self.chispas(c.x - 40 + Math.random() * 80, c.y + 34, 1, "chispa", [0xffffff, 0xf3d9fa, 0xa5d8ff], { vel: 40, g: -20, vida: 0.7, s: 0.3, add: true }); }, "Linear").then(function () { c.x = x0; }); }
        // lo que no es sedoso frena el agua: espuma y gotas que chocan
        sonar(g === "papel" ? "papel" : g === "punzante" ? "clin" : g === "rasposo" ? "rasc" : "tap");
        this.chispas(c.x - 40, c.y + 30, 10, "gota", [0xa5d8ff, 0xffffff], { vel: 140, g: 320, vida: 0.7, s: 0.3, ang: -Math.PI / 2, abre: 1.4 });
        return this.anim(1100, function (t) { c.angle = Math.sin(t * Math.PI * 8) * 3 * (1 - t); if (Math.random() < 0.2) self.chispas(c.x - 50, c.y + 34, 1, "burbuja", [0xffffff], { vel: 30, g: -10, vida: 0.6, s: 0.3 }); }, "Linear").then(function () { c.angle = 0; });
    };
    P.salidaRio = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("chapoteo");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.barco = false; return self.tw({ targets: o.cont, x: o.cont.x + 60, alpha: 0, duration: 420 }); }));
    };
    /** Barquito de papel de colores bajo el objeto. */
    function barquito(g, x, y, s, col) {
        g.fillStyle(0x000000, 0.12); g.fillEllipse(x, y + 22 * s, 120 * s, 16 * s);
        g.fillStyle(col, 1); g.fillTriangle(x - 60 * s, y, x + 60 * s, y, x + 40 * s, y + 20 * s); g.fillTriangle(x - 60 * s, y, x + 40 * s, y + 20 * s, x - 40 * s, y + 20 * s);
        g.fillStyle(0xffffff, 0.35); g.fillRect(x - 50 * s, y + 2 * s, 100 * s, 4 * s);
    }
    P.dibujarRio = function (dt) {
        var M = this.M, Rr = L.rio, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt);
        this.pintarMonitor(Rr.monitor);
        // guía: lucecitas que suben por el río (al presentar y en la ayuda)
        M.guia = Math.max(0, (M.guia || 0) - dt * 0.5);
        if (M.guia > 0) for (var i = 0; i < 12; i++) { var q = enCamino(RIO, frac(t * 0.3 + i / 12)); f.fillStyle(0xfff3bf, 0.8 * Math.min(1, M.guia)); f.fillCircle(q.x, q.y, 5); }
        // estela del barco que se arrastra
        for (var e = M.estela.length - 1; e >= 0; e--) { var es = M.estela[e]; es.t += dt; if (es.t > 0.8) { M.estela.splice(e, 1); continue; } b.lineStyle(2, 0xffffff, 0.5 * (1 - es.t / 0.8)); b.strokeEllipse(es.x, es.y, 20 + es.t * 60, 6 + es.t * 16); }
        this.objs.forEach(function (o, k) {
            if (!o.vivo || o.modelo) return;
            o.im.y = o.barco ? Math.sin(t * 2 + k) * 3 : 0;
            barquito(g, o.cont.x, o.cont.y + 30, 0.8, CONFETI[(o.k || 0) % CONFETI.length]);
        });
        pintaLampara(g, f, Rr.lampara.x, Rr.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.barco && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y + 10, 60 + Math.sin(t * 6) * 4); if (!M.guia) M.guia = 0.6; }
    };

    // ================================================================== NIVEL 4: La Lupa de Ondas (llevar la lupa y soltarla)

    P.montarLupa = function () {
        var cs = L.lupa.casa;
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, lupa: { x: cs.x, y: cs.y }, sobre: null, lleva: false };
        this.ponerMota(L.lupa.mota, 0.38);
    };
    P.ponerLupa = function (r) {
        var self = this, Lu = L.lupa, M = this.M;
        M.ondaO = null; M.verde = 0; M.sobre = null; M.lleva = false; M.lupa = { x: Lu.casa.x, y: Lu.casa.y };
        var mod = this.crearObj(r.modelo, Lu.modelo.x, Lu.modelo.y, 0.42); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, Lu.mesa[k], Lu.mesaY, Lu.escala); o.mesa = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { self.puff(mod); return sleep(S.i === 0 ? 500 : 200); }).then(function () { return self.entranObjs(lista); });
    };
    GESTOS.lupa = {
        bajar: function (x, y, p) {
            var M = this.M;
            if (dist(x, y, M.lupa.x, M.lupa.y) < 80) { p.lupa = true; p.ox = M.lupa.x - x; p.oy = M.lupa.y - y; M.lleva = true; sonar("agarrar"); return; }
            p.toca = this.objEn(x, y, 70, function (k) { return k.mesa; });
        },
        mover: function (x, y, p) {
            var M = this.M;
            if (!p.lupa || p.hecho) return;
            M.lupa.x = clamp(x + p.ox, 40, W - 40); M.lupa.y = clamp(y + p.oy, 60, H - 40);
            var o = this.objEn(M.lupa.x, M.lupa.y, 72, function (k) { return k.mesa; });
            if (o !== M.sobre) {
                if (M.sobre && M.sobre.vivo && M.sobre.mesa) M.sobre.cont.setScale(M.sobre.s);
                M.sobre = o;
                if (o) { o.cont.setScale(o.s * 1.12); M.ondaO = ondaDe(o.id); M.ondaOa = 1; sonar(ficha(o.id).sonido || "tap"); if (gVis(o.id) === "sedoso") o.ola = 1.2; }
                else M.ondaO = null;
            }
        },
        subir: function (x, y, p) {
            var M = this.M;
            if (p.lupa) {
                M.lleva = false;
                if (M.sobre && M.sobre.vivo && M.sobre.mesa) return this.posar(M.sobre, p.demo);
                return this.lupaACasa();
            }
            if (p.toca && p.mov < 14) return this.explorar(p.toca);
        }
    };
    P.lupaACasa = function () {
        var M = this.M, cs = L.lupa.casa, l = M.lupa, x0 = l.x, y0 = l.y;
        if (M.sobre && M.sobre.vivo) M.sobre.cont.setScale(M.sobre.s);
        M.sobre = null; M.ondaO = null;
        sonar("regreso");
        return this.anim(420, function (t) { l.x = lerp(x0, cs.x, t); l.y = lerp(y0, cs.y, t); }, "Back.easeOut");
    };
    /** La lupa se posa sobre el objeto: lo agranda, compara su onda con la del modelo y la lámpara da el resultado. */
    P.posar = function (o, demo) {
        var self = this, M = this.M, l = M.lupa, x0 = l.x, y0 = l.y, mod = M.modelo;
        this.ocupado = true; o.mesa = false;
        sonar("soltar");
        return this.anim(260, function (t) { l.x = lerp(x0, o.cont.x, t); l.y = lerp(y0, o.cont.y, t); }).then(function () {
            M.ondaO = ondaDe(o.id); M.ondaOa = 0.3;
            return Promise.all([self.analizar(o, 1000), self.explorar(o)]);
        }).then(function () {
            M.sobre = null;
            return self.cerrarJugada(o, demo, function () {
                self.destello(0xfff3bf, 0.3);
                self.lupaACasa();
                return self.unir(mod, o, 800, 330, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(300); }).then(function () {
                    o.cont.setScale(o.s); o.mesa = true;
                    return self.lupaACasa();
                });
            });
        });
    };
    P.salidaLupa = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.sobre = null;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.mesa = false; return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 400 }); }));
    };
    P.dibujarLupa = function (dt) {
        var M = this.M, Lu = L.lupa, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, l = M.lupa;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(Lu.monitor);
        pintaLampara(g, f, Lu.lampara.x, Lu.lampara.y, M, t);
        if (!l) return;
        // la lupa: aro dorado, vidrio con brillo y mango de madera
        var en = !M.lleva && !this.ocupado && dist(l.x, l.y, Lu.casa.x, Lu.casa.y) < 4, flota = en ? Math.sin(t * 2.2) * 5 : 0, lx = l.x, ly = l.y + flota;
        top.fillStyle(0x000000, 0.15); top.fillEllipse(lx + 10, ly + 70, 90, 16);
        top.lineStyle(14, 0x8a5a2b, 1); top.lineBetween(lx + 38, ly + 38, lx + 80, ly + 80);
        top.lineStyle(6, 0xd9a066, 1); top.lineBetween(lx + 40, ly + 40, lx + 78, ly + 78);
        top.fillStyle(0xe3fafc, M.sobre ? 0.18 : 0.3); top.fillCircle(lx, ly, 48);
        top.lineStyle(10, 0xfab005, 1); top.strokeCircle(lx, ly, 52);
        top.lineStyle(3, 0xfff3bf, 1); top.strokeCircle(lx, ly, 46);
        top.lineStyle(5, 0xffffff, 0.75); top.beginPath(); top.arc(lx, ly, 36, Math.PI * 1.1, Math.PI * 1.45); top.strokePath();
        // ondas en vivo dentro del vidrio mientras pasa sobre un objeto
        if (M.sobre && M.ondaO) {
            var pts = [];
            for (var i = 0; i <= 30; i++) { var u = i / 30; pts.push({ x: lx - 34 + u * 68, y: ly - ondaY(M.ondaO, u, t) * 16 }); }
            top.lineStyle(3, 0x66d9e8, 0.95); top.strokePoints(pts, false);
        }
        if (en && this.entradaOn) { f.lineStyle(4, 0xffffff, 0.5 + 0.3 * Math.sin(t * 5)); f.strokeCircle(lx, ly, 64 + Math.sin(t * 5) * 4); }
        var hv = this.hover;
        if (hv && hv.vivo && hv.mesa && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(hv.cont.x, hv.cont.y, 60); }
    };

    // ================================================================== fondo vivo de cada nivel
    // Capa `gAmb` (detrás del equipo): reacciona al dedo (`A.toque`) y al resultado de cada jugada (`M.lamp`): verde =
    // fiesta, amarillo/naranja = un parpadeo de ese color. `M.fiesta` (cierres) acelera todo.

    var AMB = {};
    /** Cenefa de tela que cuelga del techo en ondas (festones) con borlas. */
    function festones(g, t, agita, col, y0) {
        for (var i = 0; i < W; i += 80) {
            var hondo = 26 + Math.sin(t * 1.6 + i * 0.05) * 4 * (1 + agita * 2) + agita * 8, pts = [];
            for (var k = 0; k <= 10; k++) { var u = k / 10; pts.push({ x: i + u * 80, y: y0 + Math.sin(u * Math.PI) * hondo }); }
            pts.push({ x: i + 80, y: y0 }); pts.push({ x: i, y: y0 });
            g.fillStyle(col, 0.95); g.fillPoints(pts, true);
            g.lineStyle(2, 0xffffff, 0.45); g.strokePoints(pts.slice(0, 11), false);
            var bx = i + Math.sin(t * 2.2 + i) * 3 * (1 + agita * 3);
            g.lineStyle(2, 0xfcc419, 1); g.lineBetween(i, y0, bx, y0 + 22);
            g.fillStyle(0xfcc419, 1); g.fillTriangle(bx - 5, y0 + 22, bx + 5, y0 + 22, bx, y0 + 34);
        }
    }
    AMB.dobletoque = function (g, dt, A, exc, col, fz) {
        var t = this.t, ocup = this.ocupado;
        // festones del techo y cortina lateral: ondean y se agitan con cada toque
        festones(g, t, A.toque + (A.golpe || 0), col || 0xb197fc, 24);
        var pts = [];
        for (var y = 24; y <= 712; y += 24) pts.push({ x: 30 + Math.sin(t * 1.3 + y / 70) * (5 + exc * 8), y: y });
        pts.push({ x: 0, y: 712 }); pts.push({ x: 0, y: 24 });
        g.fillStyle(0xcc5de8, 0.9); g.fillPoints(pts, true);
        g.lineStyle(3, 0xf3d9fa, 0.6); g.strokePoints(pts.slice(0, pts.length - 2), false);
        // máquina de coser: la aguja cose cuando el escáner trabaja; el volante y el carrete giran
        A.aguja = (A.aguja || 0) + dt * (ocup ? 26 : 1.2 + exc * 10);
        var ay = 372 + Math.abs(Math.sin(A.aguja)) * 18;
        g.lineStyle(4, 0xced4da, 1); g.lineBetween(937, 358, 937, ay); g.fillStyle(0x868e96, 1); g.fillCircle(937, ay, 3);
        g.fillStyle(0x7048e8, 1); g.fillCircle(1042, 350, 18); g.fillStyle(0xd0bfff, 1); g.fillCircle(1042, 350, 7);
        for (var r = 0; r < 3; r++) { var a = A.aguja * 0.6 + r * 2.09; g.lineStyle(3, 0xf3d9fa, 1); g.lineBetween(1042, 350, 1042 + Math.cos(a) * 16, 350 + Math.sin(a) * 16); }
        var sw = Math.sin(A.aguja * 0.6) * 6;
        g.fillStyle(0xd9a066, 1); g.fillRect(1000, 280, 26, 5); g.fillStyle(0xf783ac, 1); g.fillRect(1004 + sw * 0.1, 266, 18, 14);
        g.lineStyle(1.5, 0xf783ac, 0.9); g.beginPath(); g.moveTo(1013, 272); g.lineTo(980, 300 + sw); g.lineTo(944, 330); g.lineTo(937, 358); g.strokePath();
        // los carretes del tablero bailan un poquito
        if (A.toque > 0.2 || col) for (var c = 0; c < 4; c++) { g.fillStyle(col || 0xffffff, 0.25); g.fillCircle(922 + c * 28, 100 + Math.sin(t * 6 + c) * 2, 12); }
        // pañuelo del maniquí al viento
        var px = 78, py = 482, pf = [];
        for (var k = 0; k <= 8; k++) pf.push({ x: px + 12 + k * 9, y: py + k * 4 + Math.sin(t * 3 + k * 0.7) * (3 + k * 0.8) * (1 + exc) });
        for (var j = 8; j >= 0; j--) pf.push({ x: px + 12 + j * 9, y: py + 14 + j * 4 + Math.sin(t * 3 + j * 0.7 + 0.4) * (3 + j * 0.8) * (1 + exc) });
        g.fillStyle(0xe64980, 0.95); g.fillPoints(pf, true);
        if (col) { g.fillStyle(col, 0.14 * fz); g.fillEllipse(641, 360, 640, 300); }
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(Math.random() * W, 40, 1, "hilacha", SEDA, { vel: 30, g: 40, vida: 2, s: 0.4, ang: Math.PI / 2 });
    };
    AMB.izar = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, viento = exc + (M.rafaga || 0);
        // nubes que corren; cada tirón sopla más fuerte
        if (!A.nubes) { var r = azar(5); A.nubes = []; for (var i = 0; i < 7; i++) A.nubes.push({ x: r() * W, y: 40 + r() * 170, s: 0.6 + r() * 0.7, v: 0.6 + r() * 0.8 }); }
        A.nubes.forEach(function (n) {
            n.x += dt * n.v * (10 + viento * 90); if (n.x > W + 120) { n.x = -140; n.y = 40 + Math.random() * 170; }
            g.fillStyle(0xffffff, 0.85);
            [[0, 0, 36], [30, -14, 30], [60, 0, 32], [30, 8, 30]].forEach(function (b) { g.fillCircle(n.x + b[0] * n.s, n.y + b[1] * n.s, b[2] * n.s); });
        });
        // dos cometas que se mecen
        [[430, 140, 0xe64980, 0], [500, 230, 0x15aabf, 1.7]].forEach(function (k) {
            var kx = k[0] + Math.sin(t * 1.1 + k[3]) * (12 + viento * 14), ky = k[1] + Math.cos(t * 0.9 + k[3]) * 8, an = Math.sin(t * 1.3 + k[3]) * 0.25;
            var ca = Math.cos(an), sa = Math.sin(an), q = function (dx, dy) { return { x: kx + dx * ca - dy * sa, y: ky + dx * sa + dy * ca }; };
            var p1 = q(0, -30), p2 = q(22, 0), p3 = q(0, 40), p4 = q(-22, 0);
            g.lineStyle(1.5, 0x495057, 0.6); g.lineBetween(p3.x, p3.y, 380, 470);
            g.fillStyle(k[2], 1); g.fillTriangle(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y); g.fillStyle(0xfff3bf, 1); g.fillTriangle(p1.x, p1.y, p4.x, p4.y, p3.x, p3.y);
            for (var c = 1; c <= 4; c++) { var cx = p3.x + Math.sin(t * 4 + c) * 6 * c * 0.5, cy = p3.y + c * 12; g.fillStyle(CONFETI[c % CONFETI.length], 1); g.fillTriangle(cx - 5, cy, cx + 5, cy, cx, cy + 7); }
        });
        // molinete: gira con el viento
        A.giro = (A.giro || 0) + dt * (1.5 + viento * 9);
        for (var a = 0; a < 4; a++) { var an2 = A.giro + a * Math.PI / 2; g.fillStyle([0xff6b6b, 0xffd43b, 0x4dabf7, 0x69db7c][a], 1); g.fillTriangle(400, 400, 400 + Math.cos(an2) * 34, 400 + Math.sin(an2) * 34, 400 + Math.cos(an2 + 0.7) * 24, 400 + Math.sin(an2 + 0.7) * 24); }
        g.fillStyle(0xffffff, 1); g.fillCircle(400, 400, 5);
        // pájaros lejanos
        for (var p = 0; p < 3; p++) { var bx = (t * 30 + p * 420) % (W + 200) - 100, by = 120 + p * 30 + Math.sin(t * 2 + p) * 6, al = Math.sin(t * 8 + p) * 6; g.lineStyle(2, 0x495057, 0.6); g.lineBetween(bx - 10, by - al, bx, by); g.lineBetween(bx, by, bx + 10, by - al); }
        // cintas de colores al acertar
        A.cintas = A.cintas || [];
        if (A.soltarCintas) { for (var s = 0; s < 6; s++) A.cintas.push({ x: -60 - s * 70, y: 120 + Math.random() * 300, c: CONFETI[s % CONFETI.length], f: Math.random() * 6 }); A.soltarCintas = false; }
        for (var ci = A.cintas.length - 1; ci >= 0; ci--) {
            var cn = A.cintas[ci], pts = []; cn.x += dt * 380;
            for (var u = 0; u <= 10; u++) pts.push({ x: cn.x - u * 12, y: cn.y + Math.sin(t * 6 + u * 0.7 + cn.f) * 10 });
            g.lineStyle(7, cn.c, 0.9); g.strokePoints(pts, false);
            if (cn.x > W + 160) A.cintas.splice(ci, 1);
        }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, 470); }
    };
    AMB.rio = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, lg = L.rio.laguna;
        // brillo del sol en el agua
        for (var b = 0; b < 8; b++) { var bx = 520 + b * 50 + Math.sin(t * 1.5 + b) * 10; g.fillStyle(0xfff4e6, 0.35 + 0.25 * Math.sin(t * 3 + b)); g.fillRect(bx, 640 + (b % 3) * 12, 26, 2); }
        // ondas que se abren en el agua
        A.ondas = A.ondas || []; A.tOnda = (A.tOnda || 0) - dt;
        if (A.tOnda <= 0) { A.tOnda = 0.5 / (1 + exc); var q = Math.random() < 0.6 ? { x: lg.x + (Math.random() - 0.5) * lg.rx * 1.6, y: lg.y + (Math.random() - 0.5) * lg.ry } : enCamino(RIO, Math.random()); A.ondas.push({ x: q.x, y: q.y, t: 0 }); }
        if (M.arrastre && M.arrastre.cont && Math.random() < 0.3) A.ondas.push({ x: M.arrastre.cont.x, y: M.arrastre.cont.y + 34, t: 0 });
        for (var i = A.ondas.length - 1; i >= 0; i--) { var o = A.ondas[i]; o.t += dt; if (o.t > 1.4) { A.ondas.splice(i, 1); continue; } g.lineStyle(2, 0xffffff, 0.5 * (1 - o.t / 1.4)); g.strokeEllipse(o.x, o.y, 10 + o.t * 50, 4 + o.t * 14); }
        // peces koi: nadan en la laguna y siguen al barquito que se arrastra
        if (!A.koi) A.koi = [0, 1, 2].map(function (k) { return { x: lg.x + (k - 1) * 260, y: lg.y + 10, a: k * 2, c: [0xff922b, 0xffffff, 0xfa5252][k] }; });
        A.koi.forEach(function (k, n) {
            var meta = M.arrastre && M.arrastre.cont ? { x: M.arrastre.cont.x + (n - 1) * 40, y: M.arrastre.cont.y + 40 } : { x: lg.x + Math.cos(t * 0.4 + n * 2.1) * lg.rx * 0.75, y: lg.y + Math.sin(t * 0.4 + n * 2.1) * lg.ry * 0.5 };
            var dx = meta.x - k.x, dy = meta.y - k.y, d = Math.sqrt(dx * dx + dy * dy) || 1, v = M.arrastre ? 160 : 50;
            if (d > 4) { k.x += dx / d * Math.min(d, v * dt); k.y += dy / d * Math.min(d, v * dt); k.a = Math.atan2(dy, dx); }
            var ca = Math.cos(k.a), sa = Math.sin(k.a), cola = Math.sin(t * 8 + n) * 0.5;
            g.fillStyle(k.c, 0.9); g.fillEllipse(k.x, k.y, 30, 12);
            g.fillTriangle(k.x - ca * 14, k.y - sa * 14, k.x - ca * 26 + Math.cos(k.a + 1.57 + cola) * 8, k.y - sa * 26 + Math.sin(k.a + 1.57 + cola) * 8, k.x - ca * 26 - Math.cos(k.a + 1.57 - cola) * 8, k.y - sa * 26 - Math.sin(k.a + 1.57 - cola) * 8);
            if (n === 1) { g.fillStyle(0xfa5252, 0.9); g.fillCircle(k.x + ca * 4, k.y + sa * 4, 4); }
        });
        // pétalos que caen (muchos más con el acierto)
        A.petalos = A.petalos || [];
        var tasa = 0.6 + exc * 2 + (A.fiestaLocal > 0 ? 10 : 0);
        A.cuentaPet = (A.cuentaPet || 0) + dt * tasa;
        while (A.cuentaPet > 1) { A.cuentaPet--; A.petalos.push({ x: Math.random() < 0.5 ? 100 + Math.random() * 220 : Math.random() * W, y: 150 + Math.random() * 60, v: 30 + Math.random() * 30, f: Math.random() * 6, c: PETALOS[Math.floor(Math.random() * 4)] }); }
        for (var p = A.petalos.length - 1; p >= 0; p--) {
            var pe = A.petalos[p]; pe.y += pe.v * dt; pe.x += Math.sin(t * 2 + pe.f) * 0.6 + 14 * dt;
            g.fillStyle(pe.c, 0.9); g.fillEllipse(pe.x, pe.y, 9, 5 + Math.sin(t * 5 + pe.f) * 2);
            if (pe.y > H + 10) A.petalos.splice(p, 1);
        }
        // luciérnagas
        for (var f = 0; f < 14; f++) { var fx = (f * 97) % W + Math.sin(t * 0.7 + f) * 30, fy = 420 + (f * 53) % 160 + Math.cos(t * 0.9 + f) * 16, br = 0.5 + 0.5 * Math.sin(t * 3 + f * 1.7); g.fillStyle(0xd8f5a2, 0.25 * br); g.fillCircle(fx, fy, 8); g.fillStyle(0xf4fce3, br); g.fillCircle(fx, fy, 2.2); }
        // farolitos de papel del pabellón: toman el color del resultado
        g.lineStyle(1.5, 0x495057, 0.7); g.beginPath(); g.moveTo(1074, 152); g.lineTo(1094, 160); g.moveTo(1236, 152); g.lineTo(1216, 160); g.strokePath();
        [1094, 1216].forEach(function (lx, k) {
            var ly = 160 + Math.sin(t * 1.4 + k) * 2, c2 = col || [0xff6b6b, 0xffa94d][k], br2 = 0.8 + 0.2 * Math.sin(t * 2.4 + k) + exc * 0.2;
            g.fillStyle(c2, 0.28 * br2); g.fillCircle(lx, ly + 12, 22);
            g.fillStyle(c2, 1); g.fillEllipse(lx, ly + 12, 22, 26); g.fillStyle(0x343a40, 1); g.fillRect(lx - 6, ly - 2, 12, 4); g.fillRect(lx - 6, ly + 24, 12, 4);
        });
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, H); }
    };
    AMB.lupa = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, l = M.lupa;
        // cortinas de la ventana: se mecen con la brisa y con el dedo
        [[52, 1], [352, -1]].forEach(function (c) {
            var pts = [];
            for (var y = 96; y <= 400; y += 16) pts.push({ x: c[0] + c[1] * (58 + Math.sin(t * 1.4 + y / 60 + c[1]) * (4 + exc * 10) + (y - 96) * 0.06), y: y });
            pts.push({ x: c[0] - c[1] * 6, y: 400 }); pts.push({ x: c[0] - c[1] * 6, y: 96 });
            g.fillStyle(0xf783ac, 0.92); g.fillPoints(pts, true);
            g.lineStyle(3, 0xffdeeb, 0.7); g.strokePoints(pts.slice(0, pts.length - 2), false);
            g.fillStyle(0xfcc419, 1); g.fillCircle(c[0] + c[1] * 30, 260, 6);
        });
        // lámparas colgantes que se mecen; el haz sigue a la lupa
        [300, 892].forEach(function (lx, k) {
            var an = Math.sin(t * 1.2 + k * 1.7) * 0.07 * (1 + exc), px = lx + Math.sin(an) * 130, py = 32 + Math.cos(an) * 120;
            g.lineStyle(2, 0x495057, 1); g.lineBetween(lx, 32, px, py);
            var c2 = col || 0xfff3bf;
            if (l && (k === 0 ? l.x < 640 : l.x >= 640)) {
                g.fillStyle(c2, 0.12 + 0.05 * Math.sin(t * 3)); g.fillTriangle(px - 20, py + 16, l.x - 70, l.y + 30, l.x + 70, l.y + 30);
                // motas que flotan en la luz
                for (var m = 0; m < 10; m++) { var u = frac(t * 0.05 + m * 0.1), mx = lerp(px, l.x, u) + Math.sin(t + m * 2) * (20 + u * 50), my = lerp(py + 16, l.y + 20, u); g.fillStyle(0xffffff, 0.6 * Math.sin(u * Math.PI)); g.fillCircle(mx, my, 1.8); }
            }
            g.fillStyle(0xe8590c, 1); g.fillTriangle(px - 26, py + 18, px + 26, py + 18, px, py - 6);
            g.fillStyle(c2, 0.9); g.fillCircle(px, py + 20, 7);
            g.fillStyle(c2, 0.2); g.fillCircle(px, py + 20, 24 + exc * 8);
        });
        // agujas del costurero-reloj
        var seg = t * (1 + exc * 6);
        g.lineStyle(3, 0x343a40, 1); g.lineBetween(470, 250, 470 + Math.cos(t * 0.05 - 1.57) * 20, 250 + Math.sin(t * 0.05 - 1.57) * 20);
        g.lineStyle(2, 0xe03131, 1); g.lineBetween(470, 250, 470 + Math.cos(seg - 1.57) * 28, 250 + Math.sin(seg - 1.57) * 28);
        g.fillStyle(0x343a40, 1); g.fillCircle(470, 250, 4);
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(200 + Math.random() * 880, 60, 1, "confeti", CONFETI, { vel: 40, g: 120, vida: 3, s: 0.6, confeti: true, ang: Math.PI / 2 });
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillEllipse(1130, 360, 300, 260); g.fillStyle(col, 0.06 * fz); g.fillRect(0, 0, W, H); }
    };
    P.ambiente = function (dt) {
        var g = this.gAmb, M = this.M || {}, A = this.amb || (this.amb = {});
        g.clear();
        var l = M.lamp, col = l && l.t > 0 ? l.col : null, fz = col ? Math.min(1, l.t / 2) : 0;
        if (l && l !== A.lampVista) {
            A.lampVista = l; A.golpe = 1;
            if (l.col === VERDE) { A.fiestaLocal = 2.4; A.soltarCintas = true; }
        }
        A.golpe = Math.max(0, (A.golpe || 0) - dt * 0.8);
        A.fiestaLocal = Math.max(0, (A.fiestaLocal || 0) - dt);
        A.toque = lerp(A.toque || 0, this.puntero ? 1 : 0, Math.min(1, dt * 4));
        var exc = Math.min(1.5, A.toque * 0.7 + (A.fiestaLocal > 0 ? 1 : 0) + ((M.fiesta || 0) ? 1 : 0));
        if (this.mec && AMB[this.mec]) AMB[this.mec].call(this, g, dt, A, exc, col, fz);
    };

    // ================================================================== decorado común y despacho por mecánica

    /** Cuenta atrás de la lámpara del resultado. */
    P.decor = function (dt) { var M = this.M; if (M.lamp && M.lamp.t > 0) M.lamp.t -= dt; };

    var MONTAR = { dobletoque: "montarDoble", izar: "montarIzar", rio: "montarRio", lupa: "montarLupa" };
    var PONER = { dobletoque: "ponerDoble", izar: "ponerIzar", rio: "ponerRio", lupa: "ponerLupa" };
    var DIBUJAR = { dobletoque: "dibujarDoble", izar: "dibujarIzar", rio: "dibujarRio", lupa: "dibujarLupa" };
    var SALIDA = { dobletoque: "salidaDoble", izar: "salidaIzar", rio: "salidaRio", lupa: "salidaLupa" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.q = null; this.uno = null;
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gObj.clear(); this.gFx.clear(); this.gTop.clear(); this.gAmb.clear();
        this.amb = {};
        this.mota.setVisible(false).setAngle(0);
        this.M = {};
        this.reto = null;
        this.ocupado = false;
    };
    P.escenario = function (a, conBarrido) {
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "dobletoque";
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
    /** Empieza un nivel: escenario (con barrido si cambia) y contexto de sorteo nuevo. */
    P.cargarActividad = function (a) {
        this.entradaOn = false;
        this.resueltos = 0;
        S.parejas[a] = [];
        S.ctxAct = { objsUsados: [], posAnterior: -1, posCuentas: {} };
        if (a === 0) { S.partida.modelos = []; S.conjuntoAnterior = null; }
        var mec = (S.acts[a] || {}).mecanica || "dobletoque";
        return this.escenario(a, this.mec != null && (this.mec !== mec || !!this.reto));
    };
    /** Empieza el reto i: retira lo del reto anterior, sortea y coloca lo nuevo. */
    P.cargarReto = function (i) {
        var self = this, act = S.act, mec = this.mec;
        this.entradaOn = false;
        var salida = this.reto ? this[SALIDA[mec]]() : Promise.resolve();
        return salida.then(function () {
            S.i = i;
            self.objs.slice().forEach(function (o) { self.quitarObj(o); });
            self.hover = null;
            var c = S.ctxAct, clave = "pednia-textura-sedosa-" + act.id + "-" + i, anterior = null;
            try { anterior = global.sessionStorage.getItem(clave); } catch (e) { /* sin almacenamiento */ }
            var r = R.sortearReto(act, i, S.fichas, S.grupos, Math.random, {
                objsUsados: c.objsUsados, modelosPartida: S.partida.modelos, posAnterior: c.posAnterior, posCuentas: c.posCuentas,
                firmaAnterior: anterior, conjuntoAnterior: S.conjuntoAnterior
            });
            if (r.respaldo) console.warn("[Pareja] reto de respaldo en " + act.id + " " + (i + 1), r.avisos);
            try { global.sessionStorage.setItem(clave, r.firma); } catch (e) { /* nada */ }
            S.conjuntoAnterior = R.conjunto(r);
            c.objsUsados = c.objsUsados.concat(r.opciones, [r.modelo]);
            c.posAnterior = r.pos;
            c.posCuentas[r.pos] = (c.posCuentas[r.pos] || 0) + 1;
            S.partida.modelos.push(r.modelo);
            self.reto = r;
            self.estado = "presentando";
            self.ocupado = false;
            if (self.M) { self.M.lamp = null; self.M.verde = 0; self.M.ondaO = null; }
            return self[PONER[mec]](r);
        });
    };

    /** Cierre del nivel: las cuatro parejas desfilan por el centro entre confeti e hilachas; la lámpara parpadea verde. */
    P.celebrarActividad = function () {
        var self = this, M = this.M;
        this.entradaOn = false; this.estado = "celebrando";
        sonar("fanfarria");
        M.fiesta = 1;
        this.destello(0xf3d9fa, 0.35);
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) {
                var x = 280 + k * 240 + (j ? 46 : -46);
                var im = self.cosa(self.img("obj-" + id, x, H + 120, 0.3).setDepth(84));
                ims.push(im);
                setTimeout(function () { if (!escena) return; sonar("seda"); self.tw({ targets: im, y: 400, duration: 700, ease: "Back.easeOut" }); }, 300 + k * 260 + j * 90);
            });
        });
        var parpadeo = setInterval(function () { if (escena && self.M) self.M.lamp = { col: VERDE, t: 0.3 }; }, 500);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "hilacha" : "confeti", Math.random() < 0.5 ? SEDA : CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(1500).then(function () {
            return self.anim(1600, function (p) { ims.forEach(function (im, k) { im.y = 400 - Math.abs(Math.sin(p * Math.PI * 4 + k * 0.6)) * 30; im.angle = Math.sin(p * Math.PI * 6 + k) * 6; }); }, "Linear");
        }).then(function () { clearInterval(lluvia); clearInterval(parpadeo); M.fiesta = 0; return self.tw({ targets: ims, alpha: 0, duration: 400 }); })
          .then(function () { ims.forEach(function (im) { im.destroy(); }); });
    };

    P.senalar = function (que) {
        var self = this, M = this.M, mec = this.mec, pts = [];
        var opciones = this.objs.filter(function (o) { return o.vivo && !o.modelo && !o.hecho; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; });
        var modelo = M.modelo && M.modelo.vivo ? { x: M.modelo.cont.x, y: M.modelo.cont.y } : { x: 640, y: 300 };
        if (que === "opciones") pts = opciones;
        else if (mec === "dobletoque") pts = [modelo, L.dobletoque.placaB];
        else if (mec === "rio") { pts = [modelo, L.rio.fin]; M.guia = 1.5; }
        else if (mec === "lupa") pts = [modelo, L.lupa.casa];
        else pts = [modelo];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa el equipo sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "dobletoque") {
            // cada objeto da dos saltitos seguidos: «toca dos veces»
            this.objs.forEach(function (o, i) { if (o.bandeja && o.vivo) setTimeout(function () { if (escena && o.vivo && o.bandeja && !self.ocupado) self.tw({ targets: o.cont, y: o.y0 - 12, duration: 90, yoyo: true, repeat: 1 }); }, i * 160); });
        } else if (mec === "izar") {
            this.anim(1200, function (t) { if (!self.ocupado && !self.puntero) self.M.ayudaCuerda = Math.abs(Math.sin(t * Math.PI * 3)) * 24; }).then(function () { if (self.M) self.M.ayudaCuerda = 0; });
        } else if (mec === "rio") {
            M.guia = 2;
        } else {
            var l = M.lupa;
            if (l) { this.onda(l.x, l.y, 0xffe066, 1.3); this.tw({ targets: l, y: l.y - 16, duration: 160, yoyo: true, repeat: 1 }); }
        }
        if (M.modelo && M.modelo.vivo) this.puff(M.modelo);
        this.motaSalta(1);
    };

    // ------------------------------------------------------------------ demo con objetos de práctica (no revela respuestas de la partida)

    P.manoA = function (mano, x0, y0, x1, y1, ms, fase, alPaso) {
        var self = this, n = Math.max(4, Math.round((ms || 800) / 50));
        var paso = Promise.resolve();
        for (var i = 1; i <= n; i++) (function (k) {
            paso = paso.then(function () {
                if (self.demoCancel) return;
                var x = lerp(x0, x1, k / n), y = lerp(y0, y1, k / n);
                mano(x, y, fase || "viaja");
                if (alPaso) alPaso(x, y, k / n);
                return sleep(50);
            });
        })(i);
        return paso;
    };
    P.tocarDemo = function (mano, x, y) { mano(x, y, "presiona"); sonar("agarrar"); return sleep(300).then(function () { mano(x, y + 30, "viaja"); return sleep(250); }); };
    /** Ejecuta un gesto (uno o varios trazos: doble toque, tirones) con el dedo `pid`; `mano` (demo) lo dibuja. */
    P.ejecutarGesto = function (gesto, ms, pid, demo, mano) {
        var self = this, trazos = gesto.trazos || [gesto], pausa = gesto.pausa || 120, paso = Promise.resolve();
        var n = trazos.reduce(function (s, tz) { return s + tz.length; }, 0);
        trazos.forEach(function (pts, k) {
            paso = paso.then(function () {
                if (demo && self.demoCancel) return;
                if (mano) mano(pts[0].x, pts[0].y, "presiona");
                self.bajar(pts[0].x, pts[0].y, pid, demo);
                var sub = Promise.resolve();
                pts.slice(1).forEach(function (q) { sub = sub.then(function () { if (demo && self.demoCancel) return; if (mano) mano(q.x, q.y, "presiona"); self.mover(q.x, q.y, pid); return sleep((ms || 900) / n); }); });
                return sub.then(function () {
                    var u = pts[pts.length - 1];
                    if (mano) mano(u.x + 40, u.y + 40, "viaja");
                    var r = self.subir(u.x, u.y, pid);
                    return k < trazos.length - 1 ? sleep(pausa) : r;
                });
            });
        });
        return paso;
    };
    /** Gesto completo con el «dedo» de la demo (usa los mismos GESTOS que el niño). */
    P.gestoDemo = function (mano, pts, ms) { return this.ejecutarGesto(pts, ms, 77, true, mano); };
    function linea(x0, y0, x1, y1, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n) }); return l; }
    function quieto(x, y, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: x + (i % 2), y: y }); return l; }
    /** Puntos del gesto que elige el objeto o en cada nivel (lo usan la demo y las pruebas). */
    P.puntosGesto = function (o) {
        var mec = this.mec, x = o.cont.x, y = o.cont.y;
        if (mec === "dobletoque") return { trazos: [[{ x: x, y: y }], [{ x: x + 1, y: y }]], pausa: 110 };
        if (mec === "izar") { var rx = L.izar.mastiles[o.k] + 17; return { trazos: [linea(rx, 520, rx, 640, 8), linea(rx, 520, rx, 640, 8), linea(rx, 520, rx, 640, 8)], pausa: 260 }; }
        if (mec === "rio") {
            var camino = [{ x: x, y: y }, { x: 640, y: 612 }].concat(RIO), pts = [];
            for (var i = 0; i <= 26; i++) pts.push(enCamino(camino, i / 26));
            return pts.map(function (q) { return { x: q.x + (x - o.cont.x), y: q.y }; });
        }
        var cs = this.M.lupa || L.lupa.casa;
        return linea(cs.x, cs.y, x, y, 10).concat(quieto(x, y, 3));
    };
    P.duracionGesto = function () { var mec = this.mec; return mec === "dobletoque" ? 60 : mec === "izar" ? 1500 : mec === "rio" ? 1500 : 900; };

    /** Demo con objetos de práctica (pluma, guante, cepillo y plato): prueba primero los que no son pareja y al final el
     *  guante. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "pluma", idP = d.pareja || "guante";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        var limpiar = function () {
            self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); });
            self.ocupado = false; self.puntero = null;
            if (self.M) {
                var m = self.M; m.modelo = null; m.lamp = null; m.ondaM = null; m.ondaO = null; m.verde = 0; m.toque = null; m.arriba = null; m.arrastre = null; m.sobre = null; m.lleva = false;
                if (m.alto) { m.alto = [0, 0, 0, 0, 0]; m.base = [0, 0, 0, 0, 0]; m.estira = null; }
                if (m.lupa) { m.lupa.x = L.lupa.casa.x; m.lupa.y = L.lupa.casa.y; }
            }
        };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 90) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(250); }).then(esperarLibre); };
        var mod, lista, ks = [1, 2, 3];

        if (mec === "dobletoque") {
            var E = L.dobletoque;
            mod = this.crearObj(idM, E.placaA.x, E.placaA.y, E.escalaPlaca);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, E.bandeja[ks[k]], E.bandejaY, E.escala); o.bandeja = true; o.k = ks[k]; return o; });
        } else if (mec === "izar") {
            var Z = L.izar;
            mod = this.crearObj(idM, Z.poste.x, Z.poste.y, 0.4);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Z.mastiles[ks[k]], Z.abajo, Z.escala); o.mastil = true; o.k = ks[k]; return o; });
        } else if (mec === "rio") {
            var Rr = L.rio;
            mod = this.crearObj(idM, Rr.modelo.x, Rr.modelo.y, 0.36);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Rr.muelles[ks[k]], Rr.muelleY, Rr.escala); o.barco = true; o.k = ks[k]; return o; });
        } else {
            var Lu = L.lupa;
            mod = this.crearObj(idM, Lu.modelo.x, Lu.modelo.y, 0.42);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Lu.mesa[ks[k]], Lu.mesaY, Lu.escala); o.mesa = true; o.k = ks[k]; return o; });
        }
        mod.demo = true; mod.modelo = true; M.modelo = mod; M.ondaM = ondaDe(idM);
        lista.forEach(function (o) { o.demo = true; });
        return this.entranObjs([mod].concat(lista)).then(function () { mano(lista[0].cont.x, lista[0].cont.y, "aparece"); return sleep(500); })
            .then(function () { if (!no()) return self.tocarDemo(mano, lista[1].cont.x, lista[1].cont.y).then(function () { if (lista[1].vivo) return self.explorar(lista[1]); }); })
            .then(function () { return probar(lista[0]); })
            .then(function () { return probar(lista[2]); })
            .then(hecho, hecho);
    };

    // ------------------------------------------------------------------ escena de finalización (sin resumen)

    /** El taller celebra: cielo cálido, cintas de seda que ondean de lado a lado, el monitor gigante con las ondas en
     *  verde, Sedita salta, caen pétalos y confeti. Breve; después vienen las cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x3b1d5c).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.82, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var sedita = this.cosa(this.img("mota", W / 2, 660, 0.9).setOrigin(0.5, 0.9).setDepth(86));
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 340 + i * 200, 470, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.6 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 500 + k * 300); });
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, Math.random() < 0.5 ? "confeti" : "punto", Math.random() < 0.5 ? CONFETI : PETALOS, { vel: 80, g: 160, vida: 4.5, s: 0.7, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 }); }, 110);
        M.fiesta = 1;
        var cintas = [0xe599f7, 0x66d9e8, 0xffd43b, 0xf783ac];
        return this.anim(5200, function (p) {
            g.clear();
            // cintas de seda que ondean de lado a lado
            cintas.forEach(function (c, k) {
                var pts = [], y0 = 40 + k * 22;
                for (var i = 0; i <= 40; i++) { var u = i / 40; pts.push({ x: u * W, y: y0 + Math.sin(u * Math.PI * 3 + self.t * 3 + k) * 18 }); }
                g.lineStyle(14, c, 0.85); g.strokePoints(pts, false); g.lineStyle(3, 0xffffff, 0.5); g.strokePoints(pts, false);
            });
            var m = { x: 330, y: 140, w: 620, h: 200 };
            g.fillStyle(0x343a40, 1); g.fillRoundedRect(m.x - 14, m.y - 14, m.w + 28, m.h + 28, 22);
            g.fillStyle(0x1b1033, 1); g.fillRoundedRect(m.x, m.y, m.w, m.h, 12);
            [0.38, 0.62].forEach(function (yy) {
                var pts = [];
                for (var i = 0; i <= 120; i++) { var u = i / 120; pts.push({ x: m.x + 18 + u * (m.w - 36), y: m.y + m.h * yy - ondaY("seda", u, self.t * 1.5) * 34 }); }
                g.lineStyle(9, VERDE, 0.25); g.strokePoints(pts, false); g.lineStyle(4, VERDE, 1); g.strokePoints(pts, false);
            });
            sedita.y = 660 - Math.abs(Math.sin(p * Math.PI * 10)) * 40;
            sedita.angle = Math.sin(p * Math.PI * 10) * 8;
            ins.forEach(function (im, k) { im.y = 470 - Math.abs(Math.sin(p * Math.PI * 8 + k * 0.8)) * 18; });
            if (Math.random() < 0.03) sonar("sedaLuz");
        }, "Linear").then(function () { clearInterval(lluvia); M.fiesta = 0; });
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += dt;
        var self = this;
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.im) return;
            o.ola = Math.max(0, (o.ola || 0) - dt * 0.9);
            if (o.ola <= 0) { if (o.im.angle) o.im.setAngle(0); o.im.setScale(o.imS); return; }
            // ondear: la tela se mece y se estira como si la moviera el viento
            var ph = self.t * 3 + (o.k || 0) * 1.7;
            o.im.angle = Math.sin(ph) * 3 * o.ola;
            o.im.scaleY = o.imS * (1 + Math.sin(ph * 1.3) * 0.04 * o.ola);
            o.im.scaleX = o.imS * (1 + Math.cos(ph * 1.1) * 0.025 * o.ola);
        });
        var vel = 1 + ((this.M && this.M.fiesta) || 0) * 3;
        this.motas.forEach(function (m) { m.im.y -= m.v * dt * vel; m.im.x += Math.sin(self.t + m.f) * 0.3; m.im.rotation += dt * 0.4; if (m.im.y < 70) { m.im.y = 600; m.im.x = Math.random() * W; } });
        if (this.mota.visible && this.motaBase) this.mota.x = this.motaBase.x + Math.sin(this.t * 1.3) * 3;
        this.ambiente(dt);
        if (this.mec && DIBUJAR[this.mec]) this[DIBUJAR[this.mec]](dt);
        if (this.entradaOn && this.ayudaAuto && !this.puntero && !this.ocupado) {
            this.tQuieto += dt;
            if (this.tQuieto > (Number(S.juego.ayudaMs) || 10000) / 1000) { this.tQuieto = 0; this.ayudaVisual(); emitir("ayuda"); }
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#2b1640", banner: false,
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
            libre: async function () { for (var i = 0; i < 140 && escena.ocupado; i++) await sleep(100); },
            /** Juega la opción `id` del reto en curso con el gesto del nivel. */
            elegir: async function (id) {
                var e = escena, P3 = global.EscenaPareja.probar;
                await P3.libre();
                var o = e.objs.filter(function (k) { return k.id === id && !k.modelo && (k.bandeja || k.mastil || k.barco || k.mesa); })[0];
                if (!o) return;
                await e.ejecutarGesto(e.puntosGesto(o), e.duracionGesto(), 91, false, null);
                await sleep(200);
                await P3.libre();
            },
            /** Resuelve el reto en curso con la jugada correcta. */
            resolver: function () { return escena && escena.reto ? global.EscenaPareja.probar.elegir(escena.reto.pareja) : Promise.resolve(); },
            /** Prueba un error: con el primer gemelo visual (`gemelo` = true) o con el primer distractor que no lo sea. */
            errar: function (gemelo) {
                var r = escena.reto, ds = r.opciones.filter(function (id) { return id !== r.pareja; });
                var conG = ds.filter(function (id) { return R.esGemelo(S.fichas, r.modelo, id); }), sinG = ds.filter(function (id) { return !R.esGemelo(S.fichas, r.modelo, id); });
                var id = gemelo ? (conG[0] || ds[0]) : (sinG[0] || ds[0]);
                return global.EscenaPareja.probar.elegir(id);
            }
        }
    };
})(typeof window !== "undefined" ? window : globalThis);
