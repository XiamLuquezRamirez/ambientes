/**
 * EscenaPareja — «Identificación de la Textura Muelle (algodón)», El Laboratorio de Texturas (Phaser 4, mundo fijo de
 * 1280 × 720). Cuatro niveles, cada uno con su escenario y su gesto (config.actividades[].mecanica), 4 retos por nivel
 * y 5 opciones por reto (§ 14 de docs/juegos/polimotor/estructura.md):
 *
 *   escaner   El Escáner Táctil (el reto original): arrastrar un objeto de la bandeja a la placa vacía; el arco barre las
 *             dos placas y el monitor dibuja las dos ondas y las partículas del material. Tocar sin arrastrar explora.
 *   resortes  Los Resortes Saltarines: jalar el objeto hacia abajo sobre su resorte y soltarlo; salta a la nube-colchón del
 *             modelo y cae según su textura (lo muelle rebota suave al ritmo del modelo). Tocar: saltito.
 *   lazo      El Lazo del Microscopio: dibujar un círculo cerrado alrededor de un objeto que flota en la lente; la burbuja
 *             lo lleva al portaobjetos junto al modelo. Tocar: la lente lo agranda.
 *   tubo      El Tubo de Envíos: las cápsulas llegan de una en una a la ventanilla; deslizar hacia arriba la envía a la
 *             bóveda del modelo, deslizar a un lado trae la siguiente. Tocar una cápsula de la fila la trae.
 *
 * La conducta visible sale del grupo del objeto (muelle, frío, duro, áspero, alambre, masa) y nunca de si es la
 * respuesta. Cada reto se sortea al empezar (ReglasPareja.sortearReto). No decide (ReglasPareja) ni habla (script.js):
 * dibuja, lee el dedo y avisa con eventos (correcto, incorrecto, ayuda, demoAcierto). Copito, la nubecita de
 * laboratorio, usa la textura «mota».
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, MENTA = 0x63e6be, AZUL = 0x4dabf7;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x3bc9db];

    var L = {
        escaner: {
            placaA: { x: 540, y: 372 }, placaB: { x: 742, y: 372 }, arco: { x0: 452, x1: 830, y: 262 }, monitor: { x: 420, y: 70, w: 440, h: 150 },
            bandeja: [300, 470, 640, 810, 980], bandejaY: 612, frascos: [{ x: 1092, y: 300 }, { x: 1172, y: 300 }, { x: 1092, y: 430 }, { x: 1172, y: 430 }],
            lampara: { x: 641, y: 246 }, mota: { x: 190, y: 520 }, escala: 0.46, escalaPlaca: 0.5
        },
        resortes: {
            nube: { x: 640, y: 250 }, modelo: { x: 578, y: 196 }, cae: { x: 706, y: 196 }, base: 676,
            res: [246, 443, 640, 837, 1034], objY: 540, lampara: { x: 640, y: 92 }, mota: { x: 112, y: 430 }, escala: 0.44
        },
        lazo: {
            lente: { x: 770, y: 392, r: 292 }, orbita: 176, slide: { x: 236, y: 400 }, modelo: { x: 182, y: 384 }, hueco: { x: 296, y: 384 },
            lampara: { x: 236, y: 232 }, mota: { x: 96, y: 700 }, escala: 0.42
        },
        tubo: {
            boveda: { x: 640, y: 138 }, modelo: { x: 590, y: 150 }, cae: { x: 694, y: 150 }, ventana: { x: 640, y: 492 },
            cola: [{ x: 280, y: 590 }, { x: 430, y: 590 }, { x: 850, y: 590 }, { x: 1000, y: 590 }], tuboY0: 236, tuboY1: 410,
            lampara: { x: 640, y: 36 }, mota: { x: 1130, y: 420 }, escala: 0.46, escalaCola: 0.3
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
    /** Animación con que se mueve un objeto: suave (muelle), frio, liso (duro), rasposo (áspero), metal (alambre), masa. */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "liso"; }
    function particula(id) { return grupo(id).particula || "chispa"; }
    function sombraSuelo(x, cx, cy, rx, ry, a) {
        a = a == null ? 0.4 : a;
        x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
        var g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, "rgba(10,20,30," + a + ")"); g.addColorStop(0.6, "rgba(10,20,30," + a * 0.5 + ")"); g.addColorStop(1, "rgba(10,20,30,0)");
        x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, Math.PI * 2); x.fill(); x.restore();
    }
    function vineta(x, a) {
        var g = x.createRadialGradient(640, 360, 380, 640, 360, 860);
        g.addColorStop(0, "rgba(0,15,20,0)"); g.addColorStop(1, "rgba(0,15,20," + (a || 0.5) + ")");
        x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    }
    function frasco(x, fx, y, col, alto) {
        alto = alto || 52;
        x.fillStyle = "rgba(255,255,255,0.3)"; redondo(x, fx, y - alto, 34, alto, 8); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 2; x.stroke();
        x.fillStyle = col; redondo(x, fx + 3, y - alto * 0.58, 28, alto * 0.54, 6); x.fill();
        x.fillStyle = "#0b7285"; x.fillRect(fx + 6, y - alto - 8, 22, 9);
        x.fillStyle = "rgba(255,255,255,0.7)"; x.fillRect(fx + 6, y - alto + 4, 4, alto - 22);
    }
    function estanteFrascos(x, X, Y, w, cols) {
        x.fillStyle = "#adb5bd"; x.fillRect(X, Y, w, 9); x.fillStyle = "rgba(0,0,0,0.15)"; x.fillRect(X, Y + 9, w, 5);
        for (var i = 0, p = X + 14; p < X + w - 30; i++, p += 46) frasco(x, p, Y, cols[i % cols.length], 40 + (i % 3) * 8);
    }
    function tuboPared(x, X, Y0, Y1) {
        x.fillStyle = "rgba(255,255,255,0.3)"; redondo(x, X - 14, Y0, 28, Y1 - Y0, 14); x.fill();
        x.strokeStyle = "rgba(255,255,255,0.75)"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; x.fillRect(X - 8, Y0 + 12, 4, Y1 - Y0 - 24);
        [Y0 + 6, Y1 - 6].forEach(function (y) { x.fillStyle = "#868e96"; redondo(x, X - 18, y - 6, 36, 12, 5); x.fill(); });
    }
    function pisoLab(x, Y, c0, c1) {
        x.fillStyle = degradado(x, 0, Y, 0, H, [[0, c0], [1, c1]]); x.fillRect(0, Y, W, H - Y);
        x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 80, Y); x.lineTo(640 + i * 190, H); x.stroke(); }
        for (var j = 1; j < 5; j++) { var yy = Y + (H - Y) * Math.pow(j / 5, 1.5); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        x.fillStyle = "rgba(255,255,255,0.16)"; x.fillRect(0, Y, W, 4);
    }
    function paredLab(x, c0, c1) {
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, c0], [1, c1]]); x.fillRect(0, 0, W, H);
        x.strokeStyle = "rgba(255,255,255,0.22)"; x.lineWidth = 2;
        for (var i = 0; i < W; i += 64) for (var j = 0; j < 520; j += 64) { x.strokeRect(i + 0.5, j + 0.5, 64, 64); }
    }
    function nubePinta(x, cx, cy, s, a) {
        x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = "rgba(255,255,255," + (a || 0.9) + ")";
        [[-50, 10, 34], [-14, -12, 44], [30, -4, 38], [60, 14, 26], [0, 18, 40]].forEach(function (b) { x.beginPath(); x.arc(b[0], b[1], b[2], 0, 6.3); x.fill(); });
        x.restore();
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** El Panel de Análisis: pared de azulejos menta, estanterías de frascos, tubos, ventana, la mesa del panel con el
     *  pie del escáner, la bandeja de selección y la repisa de los 4 frascos de muestras. */
    function fondoEscaner() {
        var c = lienzo(W, H), x = c.getContext("2d"), E = L.escaner;
        paredLab(x, "#d3f9d8", "#e6fcf5");
        estanteFrascos(x, 30, 210, 300, ["#a5d8ff", "#ffc9de", "#b2f2bb", "#ffe066"]);
        estanteFrascos(x, 30, 330, 300, ["#d0bfff", "#99e9f2", "#ffd8a8"]);
        tuboPared(x, 380, 20, 300); tuboPared(x, 900, 20, 240);
        pisoLab(x, 520, "#96f2d7", "#63e6be");
        // mesa del panel
        sombraSuelo(x, 641, 512, 300, 26, 0.3);
        x.fillStyle = "#e9ecef"; redondo(x, 410, 410, 462, 70, 18); x.fill(); x.strokeStyle = "#adb5bd"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#ced4da"; x.fillRect(430, 476, 422, 30);
        x.fillStyle = "#868e96"; [470, 812].forEach(function (p) { x.fillRect(p - 10, 500, 20, 40); });
        // pie del arco escáner
        x.fillStyle = "#495057"; redondo(x, E.arco.x0 - 22, 250, 24, 180, 10); x.fill(); redondo(x, E.arco.x1 - 2, 250, 24, 180, 10); x.fill();
        // monitor: marco
        var m = E.monitor;
        x.fillStyle = "#343a40"; redondo(x, m.x - 14, m.y - 14, m.w + 28, m.h + 28, 20); x.fill();
        x.fillStyle = "#495057"; x.fillRect(m.x + m.w / 2 - 12, m.y + m.h + 14, 24, 26);
        // bandeja de selección
        sombraSuelo(x, 640, 668, 420, 22, 0.28);
        x.fillStyle = "#dee2e6"; redondo(x, 210, 560, 860, 104, 30); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.5)"; redondo(x, 226, 568, 828, 14, 7); x.fill();
        E.bandeja.forEach(function (bx) { x.fillStyle = "#c3fae8"; x.beginPath(); x.ellipse(bx, 640, 62, 16, 0, 0, 6.3); x.fill(); x.strokeStyle = "#20c997"; x.lineWidth = 3; x.stroke(); });
        // repisa de frascos de muestras
        x.fillStyle = "#adb5bd"; [E.frascos[0].y + 44, E.frascos[2].y + 44].forEach(function (y) { x.fillRect(1040, y, 190, 10); });
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#087f5b"; x.fillText("MUESTRAS", 1132, 228);
        vineta(x, 0.16);
        return c;
    }
    /** El patio de la nube-colchón: cielo claro, colinas, nubes lejanas, cerca del laboratorio y el piso de baldosas donde
     *  se anclan los cinco resortes. */
    function fondoResortes() {
        var c = lienzo(W, H), x = c.getContext("2d"), Rs = L.resortes;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#74c0fc"], [0.55, "#d0ebff"], [1, "#e7f5ff"]]); x.fillRect(0, 0, W, H);
        nubePinta(x, 160, 120, 0.9, 0.6); nubePinta(x, 1100, 90, 1.1, 0.55); nubePinta(x, 980, 300, 0.6, 0.5); nubePinta(x, 300, 330, 0.5, 0.45);
        x.fillStyle = "#8ce99a"; x.beginPath(); x.moveTo(0, 520); x.quadraticCurveTo(300, 420, 640, 500); x.quadraticCurveTo(980, 420, 1280, 500); x.lineTo(1280, 720); x.lineTo(0, 720); x.fill();
        x.fillStyle = "#69db7c"; x.beginPath(); x.moveTo(0, 560); x.quadraticCurveTo(500, 500, 1280, 560); x.lineTo(1280, 720); x.lineTo(0, 720); x.fill();
        // cerca del laboratorio
        for (var p = 20; p < W; p += 48) { x.fillStyle = "#f8f9fa"; redondo(x, p, 520, 16, 70, 6); x.fill(); }
        x.fillStyle = "#f1f3f5"; x.fillRect(0, 540, W, 10); x.fillRect(0, 570, W, 10);
        // piso de baldosas
        x.fillStyle = degradado(x, 0, 610, 0, H, [[0, "#e9ecef"], [1, "#ced4da"]]); x.fillRect(0, 610, W, H - 610);
        x.strokeStyle = "rgba(134,142,150,0.35)"; x.lineWidth = 2; for (var q = 0; q < W; q += 80) { x.beginPath(); x.moveTo(q, 610); x.lineTo(q - 40, H); x.stroke(); }
        Rs.res.forEach(function (rx) { sombraSuelo(x, rx, Rs.base + 10, 70, 14, 0.35); x.fillStyle = "#495057"; redondo(x, rx - 56, Rs.base - 8, 112, 24, 10); x.fill(); x.fillStyle = "#868e96"; redondo(x, rx - 50, Rs.base - 6, 100, 8, 4); x.fill(); });
        // postes de la nube
        x.strokeStyle = "rgba(255,255,255,0.7)"; x.lineWidth = 8; x.beginPath(); x.moveTo(470, 330); x.lineTo(430, 530); x.moveTo(810, 330); x.lineTo(850, 530); x.stroke();
        vineta(x, 0.12);
        return c;
    }
    /** La lente del microscopio: penumbra violeta, el tubo y el revólver del microscopio, la platina con el portaobjetos
     *  y el gran círculo de la lente (su contenido lo dibuja la escena). */
    function fondoLazo() {
        var c = lienzo(W, H), x = c.getContext("2d"), Lz = L.lazo, ln = Lz.lente;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#3b2a6b"], [1, "#1f1640"]]); x.fillRect(0, 0, W, H);
        for (var i = 0; i < 60; i++) { var r = azar(i + 3); x.fillStyle = "rgba(255,255,255," + (0.05 + r() * 0.15) + ")"; x.beginPath(); x.arc(r() * W, r() * H, 1 + r() * 2, 0, 6.3); x.fill(); }
        // brazo del microscopio a la izquierda
        x.fillStyle = "#5f3dc4"; redondo(x, 150, 120, 60, 200, 26); x.fill();
        x.fillStyle = "#7048e8"; redondo(x, 186, 70, 100, 70, 20); x.fill();
        x.fillStyle = "#e5dbff"; redondo(x, 206, 140, 60, 60, 10); x.fill();
        // platina y portaobjetos
        sombraSuelo(x, Lz.slide.x, Lz.slide.y + 70, 150, 18, 0.5);
        x.fillStyle = "#495057"; redondo(x, 70, Lz.slide.y + 30, 330, 40, 14); x.fill();
        x.fillStyle = "rgba(227,250,252,0.55)"; redondo(x, 90, Lz.slide.y - 4, 290, 44, 8); x.fill(); x.strokeStyle = "#99e9f2"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#343a40"; x.fillRect(110, Lz.slide.y + 70, 30, 150); x.fillRect(330, Lz.slide.y + 70, 30, 150);
        // aro exterior de la lente
        x.fillStyle = "#212529"; x.beginPath(); x.arc(ln.x, ln.y, ln.r + 26, 0, 6.3); x.fill();
        x.strokeStyle = "#9775fa"; x.lineWidth = 10; x.beginPath(); x.arc(ln.x, ln.y, ln.r + 16, 0, 6.3); x.stroke();
        var g = x.createRadialGradient(ln.x - 60, ln.y - 80, 40, ln.x, ln.y, ln.r);
        g.addColorStop(0, "#f8f0fc"); g.addColorStop(0.7, "#e5dbff"); g.addColorStop(1, "#b197fc");
        x.fillStyle = g; x.beginPath(); x.arc(ln.x, ln.y, ln.r, 0, 6.3); x.fill();
        // retícula tenue
        x.save(); x.beginPath(); x.arc(ln.x, ln.y, ln.r, 0, 6.3); x.clip();
        x.strokeStyle = "rgba(112,72,232,0.12)"; x.lineWidth = 2;
        for (var k = -6; k <= 6; k++) { x.beginPath(); x.moveTo(ln.x + k * 50, ln.y - ln.r); x.lineTo(ln.x + k * 50, ln.y + ln.r); x.stroke(); x.beginPath(); x.moveTo(ln.x - ln.r, ln.y + k * 50); x.lineTo(ln.x + ln.r, ln.y + k * 50); x.stroke(); }
        x.restore();
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 12; x.beginPath(); x.arc(ln.x, ln.y, ln.r - 18, 3.6, 4.4); x.stroke();
        vineta(x, 0.25);
        return c;
    }
    /** La estación de tubos: pared de azulejos naranja claro, la bóveda de cristal arriba, el tubo vertical, la ventanilla,
     *  los rieles de la fila de cápsulas y los tubos de regreso a los lados. */
    function fondoTubo() {
        var c = lienzo(W, H), x = c.getContext("2d"), T = L.tubo;
        paredLab(x, "#fff4e6", "#ffe8cc");
        estanteFrascos(x, 30, 200, 260, ["#a5d8ff", "#b2f2bb", "#ffc9de"]); estanteFrascos(x, 990, 200, 260, ["#ffe066", "#d0bfff", "#99e9f2"]);
        pisoLab(x, 540, "#ffd8a8", "#ffc078");
        // bóveda: base metálica y cúpula
        var b = T.boveda;
        x.fillStyle = "#868e96"; redondo(x, b.x - 170, b.y + 50, 340, 34, 14); x.fill();
        x.fillStyle = "#495057"; x.fillRect(b.x - 150, b.y + 80, 300, 10);
        // tubo vertical (fondo) y ventanilla
        x.fillStyle = "rgba(255,255,255,0.35)"; redondo(x, b.x - 52, T.tuboY0, 104, T.tuboY1 - T.tuboY0 + 30, 40); x.fill();
        x.strokeStyle = "rgba(134,142,150,0.9)"; x.lineWidth = 5; x.stroke();
        var v = T.ventana;
        x.fillStyle = "#e9ecef"; redondo(x, v.x - 120, v.y - 90, 240, 190, 28); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 5; x.stroke();
        x.fillStyle = "#ced4da"; redondo(x, v.x - 100, v.y + 84, 200, 26, 10); x.fill();
        // rieles de la fila y tubos de regreso
        x.strokeStyle = "rgba(134,142,150,0.75)"; x.lineWidth = 14; x.lineCap = "round";
        x.beginPath(); x.moveTo(v.x - 130, v.y + 30); x.quadraticCurveTo(360, 470, 210, 560); x.stroke();
        x.beginPath(); x.moveTo(v.x + 130, v.y + 30); x.quadraticCurveTo(920, 470, 1070, 560); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.55)"; x.lineWidth = 5;
        x.beginPath(); x.moveTo(v.x - 130, v.y + 26); x.quadraticCurveTo(360, 466, 210, 556); x.stroke();
        x.beginPath(); x.moveTo(v.x + 130, v.y + 26); x.quadraticCurveTo(920, 466, 1070, 556); x.stroke();
        T.cola.forEach(function (p) { sombraSuelo(x, p.x, p.y + 62, 56, 12, 0.3); x.fillStyle = "#adb5bd"; redondo(x, p.x - 50, p.y + 52, 100, 16, 7); x.fill(); });
        vineta(x, 0.14);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "textura-muelle" }); }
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
            stroke: borde || "#0b4f3c", strokeThickness: Math.max(3, Math.round(tam / 6))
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

        this.lienzoTex("fondo-escaner", fondoEscaner());
        this.lienzoTex("fondo-resortes", fondoResortes());
        this.lienzoTex("fondo-lazo", fondoLazo());
        this.lienzoTex("fondo-tubo", fondoTubo());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-escaner").setOrigin(0, 0).setDepth(0);
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // pelusas y burbujitas que flotan por el laboratorio
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img(i % 3 ? "pelusa" : "burbuja", Math.random() * W, 80 + Math.random() * 520, 0.3 + Math.random() * 0.3).setDepth(3).setAlpha(0.35), v: 5 + Math.random() * 10, f: Math.random() * 6 });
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

    // ------------------------------------------------------------------ Copito

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        this.chispas(this.mota.x, y0 - 90, 8, "pelusa", [0xffffff, 0xe6fcf5], { vel: 90, g: -40, vida: 1.1, s: 0.45 });
        return this.tw({ targets: this.mota, y: y0 - 30, duration: 180, yoyo: true, repeat: (n || 2) - 1, ease: "Sine.easeOut" });
    };
    P.motaDuda = function () {
        if (!this.mota.visible) return Promise.resolve();
        var b = this.motaBase, self = this;
        this.duda(b.x, b.y - 120);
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
        return this.tw({ targets: this.luz, alpha: a || 0.3, duration: 220, ease: "Sine.easeOut" }).then(function () { return self.tw({ targets: self.luz, alpha: 0, duration: 700 }); });
    };

    /** Explorar: el objeto hace el gesto de su grupo y suena. No mueve la posición del objeto. */
    P.explorar = function (o, mudo) {
        var self = this, c = o.cont, x = c.x, y = c.y, g = gVis(o.id), f = ficha(o.id), s = c.scale;
        if (!mudo) sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "suave") {
            o.ola = 1;
            this.chispas(x, y - 20, 8, "pelusa", [0xffffff, 0xf8f0fc, 0xfff0f6], { vel: 90, g: -60, vida: 1.2, s: 0.45 });
            return this.tw({ targets: c, scaleY: s * 0.86, scaleX: s * 1.08, duration: 200, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.setScale(s); return self; });
        }
        if (g === "frio") {
            this.chispas(x, y - 10, 7, "copo", [0xffffff, 0xd0ebff, 0xa5d8ff], { vel: 80, g: 40, vida: 1.2, s: 0.4 });
            this.chispas(x, y + 30, 3, "gota", [0x74c0fc], { vel: 40, g: 400, vida: 0.7, s: 0.3, ang: Math.PI / 2, abre: 0.6 });
            o.im.setTint(0xd0ebff); setTimeout(function () { if (o.vivo) o.im.clearTint(); }, 500);
            return this.sacudir(c, 360, 3);
        }
        if (g === "liso") {
            var b = this.img("brillo", x - 50, y, 0.6).setDepth(32).setAlpha(0.9).setBlendMode(Phaser.BlendModes.ADD);
            this.tw({ targets: b, x: x + 60, alpha: 0, duration: 460, onComplete: function () { b.destroy(); } });
            return this.tw({ targets: c, scale: s * 1.06, duration: 90, yoyo: true }).then(function () { c.setScale(s); return self; });
        }
        if (g === "metal") {
            this.chispas(x, y - 10, 6, "chispa", [0xffffff, 0xdee2e6], { vel: 160, g: 0, vida: 0.4, s: 0.35, add: true });
            return this.tw({ targets: c, angle: 3, duration: 40, yoyo: true, repeat: 5 }).then(function () { c.setAngle(0); return self; });
        }
        if (g === "masa") {
            return this.tw({ targets: c, scaleY: s * 0.7, scaleX: s * 1.22, duration: 260, ease: "Sine.easeOut" })
                .then(function () { return sleep(260); })
                .then(function () { return self.tw({ targets: c, scaleY: s, scaleX: s, duration: 900, ease: "Sine.easeInOut" }); })
                .then(function () { c.setScale(s); return self; });
        }
        // rasposo
        this.chispas(x, y + 10, 10, "grano", [0xffc078, 0xffffff, 0xc08552], { vel: 150, g: 280, vida: 0.6, s: 0.6 });
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de error del grupo del objeto elegido (quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, s = c.scale, g = gVis(o.id);
        if (g === "suave") { sonar("fluff"); return this.explorar(o, true); }
        if (g === "frio") {
            sonar("escarcha");
            this.chispas(x0, y0 + 20, 8, "gota", [0x74c0fc, 0xa5d8ff], { vel: 60, g: 500, vida: 0.9, s: 0.32, ang: Math.PI / 2, abre: 1 });
            this.chispas(x0, y0 - 20, 8, "copo", [0xffffff, 0xd0ebff], { vel: 110, g: 30, vida: 1.2, s: 0.42 });
            return this.sacudir(c, 520, 5);
        }
        if (g === "liso") {
            sonar("toc");
            return this.tw({ targets: c, y: y0 - 30, duration: 160, ease: "Quad.easeOut" }).then(function () { return self.tw({ targets: c, y: y0, duration: 260, ease: "Bounce.easeOut" }); });
        }
        if (g === "metal") {
            sonar("clin");
            this.chispas(x0, y0, 10, "chispa", [0xffffff, 0xced4da, DORADO], { vel: 200, g: 100, vida: 0.5, s: 0.35, add: true });
            return this.sacudir(c, 420, 4);
        }
        if (g === "masa") {
            sonar("plof");
            return this.tw({ targets: c, scaleY: s * 0.55, scaleX: s * 1.3, duration: 200, ease: "Quad.easeOut" })
                .then(function () { return sleep(700); })
                .then(function () { return self.tw({ targets: c, scaleY: s, scaleX: s, duration: 700, ease: "Sine.easeInOut" }); })
                .then(function () { c.setScale(s); });
        }
        sonar("rasc");
        this.chispas(x0, y0 + 10, 12, "grano", [0xffc078, 0xc08552, 0xffffff], { vel: 140, g: 300, vida: 0.7, s: 0.6 });
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo suelta sus pelusas, sin señalar ninguna opción. */
    P.puff = function (o) { var c = o.cont; this.chispas(c.x, c.y, 9, "pelusa", [0xffffff, 0xf8f0fc], { vel: 80, g: -50, vida: 1.3, s: 0.5 }); o.ola = 1; };
    /** Insignia (frasquito de muestras) que vuela al contador o a (tx, ty). */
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
    /** La pareja se une: los dos se juntan en (x, y), suben pelusas, un aro verde y una nube; luego la insignia. */
    P.unir = function (mod, o, x, y, demo, destino) {
        var self = this;
        sonar("luzVerde");
        return Promise.all([
            this.tw({ targets: mod.cont, x: x - 46, y: y, duration: 600, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: x + 46, y: y, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            sonar("armonia");
            mod.ola = 1; o.ola = 1;
            self.onda(x, y, VERDE, 1.8);
            self.chispas(x, y, 24, "pelusa", [0xffffff, 0xf8f0fc, 0xd3f9d8], { vel: 220, g: -40, vida: 1.4, s: 0.5 });
            self.chispas(x, y, 12, "estrellita", [DORADO, 0xffffff, VERDE], { vel: 260, g: 120, vida: 1, s: 0.4, add: true });
            var nb = self.cosa(self.img("nube", x, y, 0.1).setDepth(55).setTint(0xf3fff8).setAlpha(0.95));
            return Promise.all([
                self.tw({ targets: nb, scale: 0.75 / kz("nube"), duration: 520, ease: "Back.easeOut" }),
                self.anim(900, function (t) { var k = Math.sin(t * Math.PI * 3) * 10; mod.cont.y = y - Math.abs(k); o.cont.y = y - Math.abs(k); })
            ]).then(function () { return Promise.all([self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: x, duration: 380 }), self.tw({ targets: nb, alpha: 0, scale: 0.9 / kz("nube"), duration: 500, delay: 200 })]); });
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
    /** Cierra una jugada: acierto (`alAcierto`) o error (`alError`), con la lámpara y los eventos. */
    P.cerrarJugada = function (o, demo, alAcierto, alError) {
        var self = this, res = this.resultado(o, demo);
        this.lamparaColor(res);
        if (res.ok) {
            o.hecho = true;
            if (demo) emitir("demoAcierto");
            var anim = alAcierto();
            if (!demo) this.jugo(o.id, anim);
            return anim.then(function () { self.ocupado = false; });
        }
        if (!demo) this.jugo(o.id);
        return Promise.resolve(alError()).then(function () { self.ocupado = false; });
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
        if (!p) { this.hover = this.entradaOn && !this.ocupado && !this.pausado ? this.objEn(x, y, 80, function (o) { return !o.enCola; }) : null; return; }
        if (p.id !== id) return;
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

    // ------------------------------------------------------------------ ondas del monitor (escáner)

    /** Altura (−1..1) de la onda de un grupo en u (0..1) y tiempo t. */
    function ondaY(tipo, u, t) {
        switch (tipo) {
            case "suave": return Math.sin(u * Math.PI * 4 + t * 2) * 0.55 + Math.sin(u * Math.PI * 7 + t * 2.6) * 0.12;
            case "cristal": return Math.sin(u * Math.PI * 6 + t * 3) * 0.3 + (((u * 9 + t * 0.7) % 1) < 0.06 ? 0.7 : 0);
            case "picos": return ((u * 6 + t * 0.6) % 1) < 0.05 ? -0.9 : 0.05 * Math.sin(u * 60);
            case "sierra": return (((u * 12 + t) % 1) * 2 - 1) * 0.7;
            case "cuadrada": return Math.sin(u * Math.PI * 10 + t * 2) > 0 ? 0.5 : -0.5;
            case "pesada": return Math.sin(u * Math.PI * 1.6 + t * 0.6) * 0.22 - 0.25;
            default: return 0;
        }
    }
    function ondaDe(id) { return grupo(id).onda || "suave"; }

    // ================================================================== NIVEL 1: El Escáner Táctil (el reto original)

    P.montarEscaner = function () {
        this.M = { lamp: null, arco: -1, ondaM: null, ondaO: null, verde: 0, placaB: null, frascos: 0, pulso: 0, hilachas: [] };
        this.ponerMota(L.escaner.mota, 0.46);
    };
    P.ponerEscaner = function (r) {
        var self = this, E = L.escaner, M = this.M;
        M.ondaO = null; M.verde = 0; M.placaB = null;
        var mod = this.crearObj(r.modelo, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, E.bandeja[k], E.bandejaY, E.escala); o.bandeja = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.escanearModelo(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** El arco baja sobre el modelo: barrido azul, su onda suave en el monitor y sus hilachas. */
    P.escanearModelo = function (mod, corta) {
        var self = this, M = this.M, E = L.escaner;
        sonar("escaneo");
        M.ondaM = ondaDe(mod.id);
        return this.anim(corta ? 700 : 1300, function (t) { M.arco = lerp(E.placaA.x - 80, E.placaA.x + 80, t); if (Math.random() < 0.25) self.hilachaMonitor(mod.id); }, "Sine.easeInOut")
            .then(function () { M.arco = -1; self.puff(mod); });
    };
    /** Una partícula del material en la pantalla del monitor. */
    P.hilachaMonitor = function (id) {
        var m = L.escaner.monitor, key = particula(id) === "pelusa" ? (Math.random() < 0.5 ? "hilacha" : "pelusa") : particula(id);
        var col = { pelusa: 0xffffff, copo: 0xd0ebff, chispa: 0xffffff, grano: 0xffc078, gota: 0xffe066 }[particula(id)] || 0xffffff;
        var im = this.img(key, m.x + 30 + Math.random() * (m.w - 60), m.y + m.h - 10, 0.34 + Math.random() * 0.2).setDepth(29).setTint(col).setAlpha(0.9);
        this.cosa(im);
        this.tw({ targets: im, y: m.y + 16 + Math.random() * 30, x: im.x + (Math.random() - 0.5) * 40, alpha: 0, angle: (Math.random() - 0.5) * 120, duration: 1400 + Math.random() * 700, onComplete: function () { im.destroy(); } });
    };
    GESTOS.escaner = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 80, function (k) { return k.bandeja; });
            if (o) { p.o = o; p.dx = o.cont.x - x; p.dy = o.cont.y - y; o.cont.setDepth(40); sonar("agarrar"); }
        },
        mover: function (x, y, p) {
            if (!p.o || p.mov < 10) return;
            p.arrastra = true;
            p.o.cont.setPosition(x + p.dx, y + p.dy);
            this.M.cerca = dist(p.o.cont.x, p.o.cont.y, L.escaner.placaB.x, L.escaner.placaB.y) < (Number(S.act.imanPx) || 140);
        },
        subir: function (x, y, p) {
            var o = p.o, M = this.M;
            M.cerca = false;
            if (!o) return;
            if (!p.arrastra) { o.cont.setDepth(30); return this.explorar(o); }
            if (dist(o.cont.x, o.cont.y, L.escaner.placaB.x, L.escaner.placaB.y) < (Number(S.act.imanPx) || 140)) return this.jugadaEscaner(o, p.demo);
            return this.aBandeja(o);
        }
    };
    P.aBandeja = function (o) {
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 380, ease: "Back.easeOut" }).then(function () { o.cont.setDepth(30); o.bandeja = true; });
    };
    P.jugadaEscaner = function (o, demo) {
        var self = this, M = this.M, E = L.escaner, mod = M.modelo;
        this.ocupado = true; o.bandeja = false; M.placaB = o;
        sonar("soltar");
        return this.tw({ targets: o.cont, x: E.placaB.x, y: E.placaB.y, scale: E.escalaPlaca, duration: 260, ease: "Back.easeOut" }).then(function () {
            sonar("escaneo");
            M.ondaO = ondaDe(o.id); M.ondaOa = 0;
            return self.anim(1500, function (t) {
                M.arco = lerp(E.arco.x0 + 30, E.arco.x1 - 30, t);
                M.ondaOa = Math.min(1, t * 2);
                if (Math.random() < 0.3) self.hilachaMonitor(t < 0.5 ? mod.id : o.id);
            }, "Sine.easeInOut");
        }).then(function () {
            M.arco = -1;
            return self.explorar(o);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                M.verde = 1; self.destello(0xd3f9d8, 0.3);
                var k = Math.min(3, S.parejas[S.a].length), fr = E.frascos[demo ? 0 : k];
                return self.unir(mod, o, 641, 300, demo, demo ? null : fr).then(function () { if (!demo) M.frascos = k + 1; });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(500); }).then(function () {
                    M.placaB = null;
                    o.cont.setScale(E.escalaPlaca);
                    return self.aBandeja(o);
                }).then(function () { M.ondaO = null; });
            });
        });
    };
    P.salidaEscaner = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 50, alpha: 0, duration: 380 }); }));
    };
    P.dibujarEscaner = function (dt) {
        var M = this.M, E = L.escaner, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, [{ x: 380, y0: 20, y1: 300 }, { x: 900, y0: 20, y1: 240 }]);
        // monitor: pantalla, cuadrícula y dos canales (modelo arriba, objeto abajo)
        var m = E.monitor, ver = M.verde;
        b.fillStyle(0x0b3d2e, 1); b.fillRoundedRect(m.x, m.y, m.w, m.h, 10);
        b.lineStyle(1, 0x20c997, 0.25);
        for (var gx = m.x + 20; gx < m.x + m.w; gx += 40) b.lineBetween(gx, m.y + 6, gx, m.y + m.h - 6);
        b.lineBetween(m.x + 8, m.y + m.h / 2, m.x + m.w - 8, m.y + m.h / 2);
        var canal = function (tipo, cy, col, a) {
            if (!tipo) return;
            var pts = [];
            for (var i = 0; i <= 80; i++) { var u = i / 80; pts.push({ x: m.x + 16 + u * (m.w - 32), y: cy - ondaY(tipo, u, t) * 26 }); }
            f.lineStyle(7, col, 0.18 * a); f.strokePoints(pts, false);
            f.lineStyle(3, col, a); f.strokePoints(pts, false);
        };
        if (M.ondaM) canal(M.ondaM, m.y + 42 + (ver ? 14 * Math.min(1, ver) : 0), ver ? VERDE : 0xffffff, 1);
        if (M.ondaO) canal(ver ? M.ondaM : M.ondaO, m.y + m.h - 40 - (ver ? 14 * Math.min(1, ver) : 0), ver ? VERDE : (M.lamp && M.lamp.t > 0 ? M.lamp.col : 0x74c0fc), M.ondaOa == null ? 1 : M.ondaOa);
        // placas de vidrio
        [E.placaA, E.placaB].forEach(function (pl, k) {
            b.fillStyle(0x000000, 0.12); b.fillEllipse(pl.x, pl.y + 78, 170, 30);
            b.fillStyle(0xe3fafc, 0.85); b.fillEllipse(pl.x, pl.y + 64, 164, 40);
            b.lineStyle(4, k && M.cerca ? DORADO : 0x20c997, 1); b.strokeEllipse(pl.x, pl.y + 64, 164, 40);
            b.fillStyle(0xffffff, 0.5); b.fillEllipse(pl.x - 30, pl.y + 58, 60, 10);
        });
        if (!M.placaB && !this.ocupado) {
            var pB = E.placaB, lat = 1 + Math.sin(t * 4) * 0.08;
            f.lineStyle(4, 0x20c997, 0.55); f.strokeCircle(pB.x, pB.y, 58 * lat);
            if (!this.q) this.q = this.cosa(this.texto(pB.x, pB.y, "?", 54, "#c3fae8", "#087f5b").setDepth(28));
            this.q.setVisible(true).setScale(lat);
        } else if (this.q) this.q.setVisible(false);
        // arco escáner: barra con luz que baja
        var ax0 = E.arco.x0, ax1 = E.arco.x1, ay = E.arco.y;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(ax0 - 20, ay - 22, ax1 - ax0 + 40, 26, 12);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(ax0 - 14, ay - 18, ax1 - ax0 + 28, 8, 4);
        if (M.arco > 0) {
            f.fillStyle(0x74c0fc, 0.25); f.fillTriangle(M.arco - 10, ay, M.arco + 10, ay, M.arco + 70, ay + 190); f.fillTriangle(M.arco - 10, ay, M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.lineStyle(5, 0x99e9f2, 0.9); f.lineBetween(M.arco - 70, ay + 190, M.arco + 70, ay + 190);
            f.fillStyle(0xffffff, 1); f.fillCircle(M.arco, ay, 8);
        }
        pintaLampara(g, f, E.lampara.x, E.lampara.y - 10, M, t);
        // frascos de muestras: se llenan de pelusa uno por acierto
        E.frascos.forEach(function (fr, k) {
            var lleno = k < (M.frascos || 0);
            g.fillStyle(0xe3fafc, 0.6); g.fillRoundedRect(fr.x - 28, fr.y - 40, 56, 82, 12);
            g.lineStyle(3, 0x0b7285, 1); g.strokeRoundedRect(fr.x - 28, fr.y - 40, 56, 82, 12);
            g.fillStyle(0xfcc419, 1); g.fillRoundedRect(fr.x - 24, fr.y - 50, 48, 12, 4);
            if (lleno) { g.fillStyle(0xffffff, 1); g.fillCircle(fr.x - 8, fr.y + 18, 13); g.fillCircle(fr.x + 9, fr.y + 16, 14); g.fillCircle(fr.x, fr.y + 4, 13); f.fillStyle(VERDE, 0.15 + 0.08 * Math.sin(t * 3 + k)); f.fillCircle(fr.x, fr.y, 50); }
            g.fillStyle(0xffffff, 0.6); g.fillRect(fr.x - 20, fr.y - 32, 5, 60);
        });
        if (this.hover && this.hover.vivo && this.hover.bandeja && !this.ocupado) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(this.hover.cont.x, this.hover.cont.y, 66); }
        void self;
    };

    // ================================================================== NIVEL 2: Los Resortes Saltarines

    P.montarResortes = function () {
        this.M = { lamp: null, nube: { sink: 0, ola: 0 }, tens: [0, 0, 0, 0, 0], comp: [0, 0, 0, 0, 0], apunta: -1 };
        this.ponerMota(L.resortes.mota, 0.42);
    };
    P.ponerResortes = function (r) {
        var self = this, Rs = L.resortes, M = this.M;
        M.tens = [0, 0, 0, 0, 0]; M.apunta = -1;
        var mod = this.crearObj(r.modelo, Rs.modelo.x, Rs.modelo.y, Rs.escala); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, Rs.res[k], Rs.objY, Rs.escala); o.resorte = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.rebotarModelo(S.i === 0 ? 3 : 2); }).then(function () { return self.entranObjs(lista); });
    };
    /** El modelo rebota en la nube: hundirse y volver, suave y lento (el ritmo muelle). */
    P.rebotarModelo = function (n, otro) {
        var self = this, M = this.M, mod = M.modelo, y0 = L.resortes.modelo.y;
        if (!mod || !mod.vivo) return Promise.resolve();
        var oy0 = otro ? otro.cont.y : 0;
        return this.anim(820 * n, function (t) {
            var fase = (t * n) % 1, alto = Math.sin(fase * Math.PI) * 46, hund = fase < 0.18 ? Math.sin(fase / 0.18 * Math.PI) : 0;
            mod.cont.y = y0 - alto + hund * 14; M.nube.sink = Math.max(M.nube.sink * 0.9, hund);
            if (otro) otro.cont.y = oy0 - alto + hund * 14;
            if (hund > 0.95 && !M.__b) { M.__b = true; sonar("resorte", 0); self.chispas(mod.cont.x, mod.cont.y + 40, 3, "pelusa", [0xffffff], { vel: 60, g: -30, vida: 0.9, s: 0.4 }); }
            if (hund < 0.5) M.__b = false;
        }, "Linear").then(function () { mod.cont.y = y0; if (otro) otro.cont.y = oy0; M.nube.sink = 0; });
    };
    GESTOS.resortes = {
        bajar: function (x, y, p) {
            var o = this.objEn(x, y, 90, function (k) { return k.resorte; });
            if (o) { p.o = o; sonar("agarrar"); }
        },
        mover: function (x, y, p) {
            if (!p.o) return;
            var M = this.M, k = p.o.k, tens = clamp((y - p.y0) / 120, 0, 1);
            M.tens[k] = tens; M.apunta = tens > 0.1 ? k : -1;
            p.o.cont.y = p.o.y0 + tens * 70;
            p.o.cont.scaleY = p.o.s * (1 - tens * 0.1);
            if (tens > 0.15 && p.mov > 10) sonar("estirar", tens);
        },
        subir: function (x, y, p) {
            var o = p.o, M = this.M;
            if (!o) return;
            var k = o.k, tens = M.tens[k], px = tens * 120;
            M.apunta = -1;
            if (px >= (Number(S.act.tironPx) || 60)) return this.lanzar(o, p.demo);
            M.tens[k] = 0;
            var self = this;
            if (p.mov < 12) return this.saltito(o);
            sonar("resorte", 0.6);
            return this.tw({ targets: o.cont, y: o.y0, scaleY: o.s, duration: 300, ease: "Back.easeOut" }).then(function () { self.M.tens[k] = 0; });
        }
    };
    /** Toque: el objeto da un saltito sobre su resorte y hace su gesto (no elige). */
    P.saltito = function (o) {
        var self = this;
        sonar("resorte", 0.5);
        this.M.comp[o.k] = 1;
        return this.tw({ targets: o.cont, y: o.y0 - 50, duration: 200, ease: "Quad.easeOut", yoyo: true }).then(function () { o.cont.y = o.y0; return self.explorar(o); });
    };
    /** Soltar el resorte: el objeto vuela en arco a la nube y cae según su textura. */
    P.lanzar = function (o, demo) {
        var self = this, M = this.M, Rs = L.resortes, k = o.k, x0 = o.cont.x, y0 = o.cont.y, dst = Rs.cae;
        this.ocupado = true; o.resorte = false;
        M.comp[k] = 1; M.tens[k] = 0;
        sonar("resorte", 0.3); sonar("fiuuu");
        o.cont.setDepth(40).scaleY = o.s;
        return this.anim(760, function (t) {
            o.cont.x = lerp(x0, dst.x, t); o.cont.y = lerp(y0, dst.y, t) - Math.sin(t * Math.PI) * 230; o.cont.angle = Math.sin(t * Math.PI) * 12;
            if (Math.random() < 0.3) self.chispas(o.cont.x, o.cont.y, 1, "estrellita", [0xffffff, AZUL], { vel: 20, g: 0, vida: 0.5, s: 0.22, add: true });
        }, "Linear").then(function () { o.cont.angle = 0; return self.caerEnNube(o); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                M.nube.verde = 1;
                return self.rebotarModelo(2, o).then(function () { return self.unir(M.modelo, o, 640, 196, demo); }).then(function () { M.nube.verde = 0; });
            }, function () {
                return sleep(400).then(function () {
                    var xa = o.cont.x, ya = o.cont.y;
                    sonar("regreso");
                    return self.anim(700, function (t) { o.cont.x = lerp(xa, o.x0, t); o.cont.y = lerp(ya, o.y0, t) - Math.sin(t * Math.PI) * 120; }, "Linear");
                }).then(function () { o.cont.setPosition(o.x0, o.y0).setScale(o.s).setAngle(0).setDepth(30); o.resorte = true; M.comp[k] = 1; sonar("resorte", 0.6); });
            });
        });
    };
    /** Caída en la nube según la textura (la conducta sale del grupo, no de si es la respuesta). */
    P.caerEnNube = function (o) {
        var self = this, M = this.M, c = o.cont, s = o.s, x = c.x, y = c.y, g = gVis(o.id);
        if (g === "suave") {
            sonar("resorte", 0);
            return this.anim(900, function (t) { var h = Math.sin(t * Math.PI * 2) * (1 - t); c.y = y + Math.max(0, h) * 16 - Math.max(0, -h) * 40; M.nube.sink = Math.max(0, h); }, "Linear")
                .then(function () { c.y = y; M.nube.sink = 0; self.explorar(o, true); });
        }
        if (g === "masa") {
            sonar("plof");
            M.nube.sink = 0.8;
            return this.tw({ targets: c, scaleY: s * 0.5, scaleX: s * 1.35, y: y + 18, duration: 160, ease: "Quad.easeOut" }).then(function () { return sleep(900); })
                .then(function () { M.nube.sink = 0; return self.tw({ targets: c, scaleY: s, scaleX: s, y: y, duration: 400 }); });
        }
        if (g === "frio") {
            sonar("escarcha");
            this.chispas(x, y + 40, 10, "gota", [0x74c0fc, 0xa5d8ff], { vel: 40, g: 420, vida: 1.1, s: 0.3, ang: Math.PI / 2, abre: 1.2 });
            this.chispas(x, y, 8, "copo", [0xffffff, 0xd0ebff], { vel: 90, g: 20, vida: 1.2, s: 0.4 });
            M.nube.fria = 1;
            return this.anim(700, function (t) { c.x = x + t * 60; c.angle = t * 20; }).then(function () { M.nube.fria = 0; });
        }
        if (g === "rasposo") {
            sonar("rasc");
            this.chispas(x, y + 40, 10, "pelusa", [0xffffff, 0xf1f3f5], { vel: 120, g: 120, vida: 1.2, s: 0.4 });
            this.chispas(x, y + 30, 8, "grano", [0xffc078, 0xc08552], { vel: 120, g: 300, vida: 0.7, s: 0.5 });
            M.nube.raspa = 1;
            return this.sacudir(c, 520, 5).then(function () { M.nube.raspa = 0; });
        }
        // duro y alambre: rebote seco y alto
        sonar(g === "metal" ? "clin" : "toc"); sonar("resorte", 1);
        if (g === "metal") this.chispas(x, y + 20, 8, "chispa", [0xffffff, 0xced4da], { vel: 180, g: 80, vida: 0.5, s: 0.35, add: true });
        return this.tw({ targets: c, y: y - 130, duration: 280, ease: "Quad.easeOut" }).then(function () { return self.tw({ targets: c, y: y, duration: 300, ease: "Quad.easeIn" }); })
            .then(function () { sonar(g === "metal" ? "clin" : "toc"); return self.tw({ targets: c, y: y - 40, duration: 160, yoyo: true, ease: "Quad.easeOut" }); });
    };
    P.salidaResortes = function () {
        var self = this;
        sonar("resorte", 0.2);
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y - 80, alpha: 0, duration: 420 }); }));
    };
    P.dibujarResortes = function (dt) {
        var M = this.M, Rs = L.resortes, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        // la nube-colchón: bultos que se hunden y respiran; verde con el acierto, escarcha con lo frío
        var n = Rs.nube, sink = M.nube.sink || 0, col = M.nube.verde ? 0xd3f9d8 : M.nube.fria ? 0xd0ebff : 0xffffff;
        var bultos = [[-150, 30, 60], [-90, -6, 74], [-10, -24, 84], [80, -8, 76], [150, 26, 60], [-40, 38, 70], [60, 40, 70]];
        b.fillStyle(0x000000, 0.08); b.fillEllipse(n.x, n.y + 110, 380, 40);
        bultos.forEach(function (q, k) {
            var r = q[2] + Math.sin(t * 1.6 + k) * 3, yy = n.y + q[1] + sink * 18 * (1 - Math.abs(q[0]) / 200);
            b.fillStyle(0xe9ecef, 1); b.fillCircle(n.x + q[0], yy + 6, r);
            b.fillStyle(col, 1); b.fillCircle(n.x + q[0], yy, r);
        });
        b.fillStyle(0xffffff, 0.8); b.fillEllipse(n.x - 60, n.y - 50 + sink * 10, 90, 20);
        if (M.nube.raspa) { b.lineStyle(3, 0xadb5bd, 0.8); for (var r1 = 0; r1 < 6; r1++) b.lineBetween(n.x + 40 + r1 * 8, n.y - 10, n.x + 50 + r1 * 8, n.y + 20); }
        // resortes: espiral de metal desde la base hasta el objeto (se estira con el tirón y vibra al soltar)
        Rs.res.forEach(function (rx, k) {
            M.comp[k] = Math.max(0, (M.comp[k] || 0) - dt * 1.4);
            var o = self.objs.filter(function (q) { return q.vivo && q.k === k && !q.modelo && !q.hecho; })[0];
            var top = o && o.resorte ? o.cont.y + 44 : Rs.objY + 44, base = Rs.base - 8, vib = Math.sin(t * 40) * 6 * M.comp[k];
            var vueltas = 6, pts = [];
            for (var i = 0; i <= vueltas * 12; i++) { var u = i / (vueltas * 12), yy = lerp(base, top + vib * (1 - u), u); pts.push({ x: rx + Math.sin(u * vueltas * Math.PI * 2) * 30, y: yy }); }
            g.lineStyle(9, 0x495057, 1); g.strokePoints(pts, false);
            g.lineStyle(4, 0xced4da, 1); g.strokePoints(pts, false);
            g.fillStyle(0x868e96, 1); g.fillRoundedRect(rx - 44, top - 6, 88, 14, 6);
            // flecha punteada hacia la nube mientras se tensa
            var tens = M.tens[k] || 0;
            if (tens > 0.1 && o) {
                var a = Math.min(1, tens * 1.6), lista = [];
                for (var j = 0; j <= 10; j++) { var s = j / 10; lista.push({ x: lerp(o.cont.x, Rs.cae.x, s), y: lerp(o.cont.y, Rs.cae.y, s) - Math.sin(s * Math.PI) * 230 }); }
                lista.forEach(function (pt, j) { if (j % 2 === 0) { f.fillStyle(tens * 120 >= (Number(S.act.tironPx) || 60) ? VERDE : 0xffffff, a); f.fillCircle(pt.x, pt.y, 6); } });
                f.fillStyle(0x000000, 0.4 * a); f.fillRoundedRect(o.cont.x - 40, o.cont.y + 70, 80, 12, 6);
                f.fillStyle(tens * 120 >= (Number(S.act.tironPx) || 60) ? VERDE : 0xffd43b, 1); f.fillRoundedRect(o.cont.x - 38, o.cont.y + 72, 76 * Math.min(1, tens * 120 / (Number(S.act.tironPx) || 60)), 8, 4);
            }
        });
        pintaLampara(g, f, Rs.lampara.x, Rs.lampara.y, M, t);
        if (this.hover && this.hover.vivo && this.hover.resorte && !this.ocupado) { f.lineStyle(5, 0xffffff, 0.8); f.strokeCircle(this.hover.cont.x, this.hover.cont.y, 64); }
    };

    // ================================================================== NIVEL 3: El Lazo del Microscopio

    P.montarLazo = function () {
        this.M = { lamp: null, traza: null, zoom: null, burbuja: null, giro: 0, fibras: 0 };
        this.ponerMota(L.lazo.mota, 0.4);
    };
    P.ponerLazo = function (r) {
        var self = this, Lz = L.lazo, M = this.M;
        M.traza = null; M.burbuja = null; M.fibras = 0;
        var mod = this.crearObj(r.modelo, Lz.modelo.x, Lz.modelo.y, 0.4); mod.modelo = true; M.modelo = mod;
        var n = r.opciones.length;
        var lista = r.opciones.map(function (id, k) {
            var ang = -Math.PI / 2 + k * Math.PI * 2 / n, o = self.crearObj(id, Lz.lente.x + Math.cos(ang) * Lz.orbita, Lz.lente.y + Math.sin(ang) * Lz.orbita, Lz.escala);
            o.flota = true; o.ang = ang; o.k = k; o.libre = true; return o;
        });
        return this.entranObjs([mod]).then(function () { sonar("proyeccion"); self.puff(mod); return sleep(S.i === 0 ? 600 : 200); }).then(function () { return self.entranObjs(lista); });
    };
    /** Posición en la órbita del objeto o (la lente gira muy despacio). */
    function posOrbita(o, giro, t) {
        var Lz = L.lazo, a = o.ang + giro, r = Lz.orbita + Math.sin(t * 0.8 + o.k * 1.7) * 14;
        return { x: Lz.lente.x + Math.cos(a) * r, y: Lz.lente.y + Math.sin(a) * r + Math.sin(t * 1.3 + o.k) * 6 };
    }
    function enLente(x, y) { var l = L.lazo.lente; return dist(x, y, l.x, l.y) < l.r; }
    function dentro(pts, x, y) {
        var c = false;
        for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            var a = pts[i], b = pts[j];
            if (((a.y > y) !== (b.y > y)) && (x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x)) c = !c;
        }
        return c;
    }
    GESTOS.lazo = {
        bajar: function (x, y, p) {
            if (!enLente(x, y)) return;
            p.toca = this.objEn(x, y, 70, function (k) { return k.libre; });
            this.M.traza = [{ x: x, y: y }];
            this.M.trazaA = 1;
            p.largo = 0;
        },
        mover: function (x, y, p) {
            var tr = this.M.traza;
            if (!tr) return;
            var u = tr[tr.length - 1], d = dist(x, y, u.x, u.y);
            if (d < 6) return;
            p.largo += d;
            tr.push({ x: x, y: y });
            if (tr.length % 6 === 0) sonar("frote");
        },
        subir: function (x, y, p) {
            var M = this.M, tr = M.traza;
            if (!tr) return;
            var cierre = Number(S.act.cierrePx) || 90, minimo = Number(S.act.trazoMinPx) || 260;
            var cerrado = tr.length > 8 && p.largo >= minimo && dist(tr[0].x, tr[0].y, x, y) < cierre;
            if (cerrado) {
                var cx = 0, cy = 0;
                tr.forEach(function (q) { cx += q.x; cy += q.y; }); cx /= tr.length; cy /= tr.length;
                var dentroDe = this.objs.filter(function (o) { return o.vivo && o.libre && dentro(tr, o.cont.x, o.cont.y); });
                dentroDe.sort(function (a, b) { return dist(a.cont.x, a.cont.y, cx, cy) - dist(b.cont.x, b.cont.y, cx, cy); });
                if (dentroDe.length) { sonar("lazo"); return this.capturar(dentroDe[0], p.demo); }
            }
            var self = this;
            if (p.largo < 20 && p.toca) { M.traza = null; return this.lupa(p.toca); }
            // el lazo no atrapó nada: el hilo se deshace sin error
            return this.anim(300, function (t) { if (self.M.traza === tr) self.M.trazaA = 1 - t; }).then(function () { if (self.M.traza === tr) { self.M.traza = null; self.M.trazaA = 1; } });
        }
    };
    /** Toque: la lente agranda el objeto un instante y su halo se hace más visible. */
    P.lupa = function (o) {
        var self = this, M = this.M;
        M.zoom = o; o.zoom = 1;
        sonar("proyeccion");
        return Promise.all([this.explorar(o), this.anim(1300, function (t) { o.zoom = Math.sin(t * Math.PI); })]).then(function () { o.zoom = 0; if (self.M.zoom === o) self.M.zoom = null; });
    };
    /** El lazo se cierra en una burbuja que lleva el objeto al portaobjetos junto al modelo. */
    P.capturar = function (o, demo) {
        var self = this, M = this.M, Lz = L.lazo, mod = M.modelo;
        this.ocupado = true; o.libre = false;
        var tr = M.traza || [], x0 = o.cont.x, y0 = o.cont.y;
        var orig = tr.map(function (q) { return { x: q.x, y: q.y }; });
        return this.anim(380, function (t) {
            M.traza = orig.map(function (q, i) { var a = i / orig.length * Math.PI * 2; return { x: lerp(q.x, x0 + Math.cos(a) * 62, t), y: lerp(q.y, y0 + Math.sin(a) * 62, t) }; });
        }).then(function () {
            M.traza = null; M.burbuja = o;
            sonar("ascensor");
            return self.anim(900, function (t) { o.cont.x = lerp(x0, Lz.hueco.x, t); o.cont.y = lerp(y0, Lz.hueco.y, t) - Math.sin(t * Math.PI) * 90; o.cont.scale = lerp(Lz.escala, 0.4, t); }, "Sine.easeInOut");
        }).then(function () {
            sonar("escaneo");
            M.fibras = 0.01;
            return self.anim(1100, function (t) { M.fibras = t; });
        }).then(function () { return self.explorar(o); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                M.burbuja = null; M.fibrasOk = 1;
                return self.unir(mod, o, 240, 300, demo).then(function () { M.fibrasOk = 0; M.fibras = 0; });
            }, function () {
                M.fibras = 0;
                return self.errorAnim(o).then(function () {
                    sonar("burbuja"); self.chispas(o.cont.x, o.cont.y, 10, "burbuja", [0xffffff, 0xe5dbff], { vel: 160, g: 60, vida: 0.8, s: 0.5 });
                    M.burbuja = null;
                    var xa = o.cont.x, ya = o.cont.y;
                    return self.anim(800, function (t) { var p2 = posOrbita(o, M.giro, self.t); o.cont.x = lerp(xa, p2.x, t); o.cont.y = lerp(ya, p2.y, t); o.cont.scale = lerp(0.4, Lz.escala, t); });
                }).then(function () { o.libre = true; o.cont.setScale(Lz.escala); });
            });
        });
    };
    P.salidaLazo = function () {
        var self = this, l = L.lazo.lente;
        sonar("fiuuu");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.libre = false; return self.tw({ targets: o.cont, x: o.modelo ? o.cont.x : l.x, y: o.modelo ? o.cont.y - 40 : l.y, scale: 0.05, alpha: 0, duration: 460 }); }));
    };
    /** Halo de partículas de un objeto bajo la lente (fibras, escarcha, granitos, cuadrícula, brillo, gotas densas). */
    function halo(g, id, x, y, r, t, a) {
        var tipo = gVis(id), i, ang;
        if (tipo === "suave") {
            for (i = 0; i < 12; i++) { ang = i / 12 * Math.PI * 2 + t * 0.3; var r0 = r * 0.9, r1 = r * (1.15 + 0.08 * Math.sin(t * 2 + i)); g.lineStyle(3, 0xffffff, 0.85 * a); g.beginPath(); g.arc(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0, (r1 - r0), ang - 1.2, ang + 1.2); g.strokePath(); }
        } else if (tipo === "frio") {
            for (i = 0; i < 8; i++) { ang = i / 8 * Math.PI * 2 + t * 0.2; var cx = x + Math.cos(ang) * r * 1.08, cy = y + Math.sin(ang) * r * 1.08; g.lineStyle(2, 0xd0ebff, a); g.lineBetween(cx - 7, cy, cx + 7, cy); g.lineBetween(cx, cy - 7, cx, cy + 7); g.lineBetween(cx - 5, cy - 5, cx + 5, cy + 5); g.lineBetween(cx - 5, cy + 5, cx + 5, cy - 5); }
        } else if (tipo === "rasposo") {
            for (i = 0; i < 26; i++) { ang = i * 2.39996; var rr = r * (0.95 + (i % 5) * 0.06); g.fillStyle(0xc08552, 0.85 * a); g.fillRect(x + Math.cos(ang) * rr - 2.5, y + Math.sin(ang) * rr - 2.5, 5, 5); }
        } else if (tipo === "metal") {
            g.lineStyle(2, 0x868e96, 0.8 * a);
            for (i = -3; i <= 3; i++) { g.lineBetween(x + i * 18, y - r * 1.1, x + i * 18 + 10, y + r * 1.1); g.lineBetween(x - r * 1.1, y + i * 18, x + r * 1.1, y + i * 18 + 10); }
        } else if (tipo === "masa") {
            // masa: un contorno grueso y ondulado que se estira despacio (blanda pero densa, sin pelusa)
            var ond = [];
            for (i = 0; i <= 48; i++) { ang = i / 48 * Math.PI * 2; var rm = r * (1.08 + 0.06 * Math.sin(ang * 5 + t * 1.2)); ond.push({ x: x + Math.cos(ang) * rm, y: y + Math.sin(ang) * rm * 0.92 }); }
            g.lineStyle(7, 0xe8a87c, 0.35 * a); g.strokePoints(ond, true);
            g.lineStyle(3, 0xc2255c, 0.45 * a); g.strokePoints(ond, true);
        } else {
            g.lineStyle(4, 0xffffff, 0.7 * a); g.beginPath(); g.arc(x, y, r * 1.05, -2.6 + Math.sin(t) * 0.2, -1.6 + Math.sin(t) * 0.2); g.strokePath();
            g.lineStyle(2, 0xffffff, 0.5 * a); g.strokeCircle(x, y, r * 1.12);
        }
    }
    P.dibujarLazo = function (dt) {
        var M = this.M, Lz = L.lazo, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        if (!this.ocupado || M.burbuja) M.giro += dt * 0.07;
        // los objetos flotan en su órbita, con su halo de partículas
        this.objs.forEach(function (o) {
            if (!o.vivo || o.modelo) return;
            if (o.libre && !(self.puntero && self.puntero.o === o)) { var p = posOrbita(o, M.giro, t); o.cont.x = p.x; o.cont.y = p.y; }
            var z = o.zoom || 0;
            if (o.libre || o === M.burbuja) halo(g, o.id, o.cont.x, o.cont.y, 62 + z * 30, t, 0.6 + z * 0.4);
            if (z > 0) { f.lineStyle(8, 0x7048e8, 0.8 * z); f.strokeCircle(o.cont.x, o.cont.y, 92 + z * 20); f.lineStyle(10, 0x495057, z); f.lineBetween(o.cont.x + 70 + z * 14, o.cont.y + 70 + z * 14, o.cont.x + 110, o.cont.y + 110); o.cont.setScale(Lz.escala * (1 + z * 0.35)); }
        });
        // la burbuja que lleva el objeto
        if (M.burbuja && M.burbuja.vivo) { var bo = M.burbuja.cont; f.fillStyle(0xe5dbff, 0.22); f.fillCircle(bo.x, bo.y, 62); f.lineStyle(4, 0xffffff, 0.85); f.strokeCircle(bo.x, bo.y, 62); f.lineStyle(4, 0xffffff, 0.9); f.beginPath(); f.arc(bo.x, bo.y, 48, 3.6, 4.4); f.strokePath(); }
        // el modelo en el portaobjetos, con su halo de fibras, y la comparación de fibras
        var mod = M.modelo;
        if (mod && mod.vivo) {
            halo(g, mod.id, mod.cont.x, mod.cont.y, 56, t, 0.8);
            var hx = Lz.hueco.x, hy = Lz.hueco.y;
            if (M.fibras > 0) {
                var col = M.fibrasOk ? VERDE : M.lamp && M.lamp.t > 0 ? M.lamp.col : 0xffffff;
                for (var i = 0; i < 4; i++) {
                    var pts = [];
                    for (var s = 0; s <= 1.001; s += 0.05) pts.push({ x: lerp(mod.cont.x + 30, hx - 30, s), y: lerp(mod.cont.y, hy, s) + Math.sin(s * Math.PI * 4 + t * 4 + i) * 12 * Math.sin(s * Math.PI) - 30 + i * 18 });
                    var n = Math.max(2, Math.round(pts.length * Math.min(1, M.fibras)));
                    f.lineStyle(3, col, 0.85); f.strokePoints(pts.slice(0, n), false);
                }
            } else if (!M.burbuja) { var lt = 1 + Math.sin(t * 4) * 0.08; f.lineStyle(4, 0xb197fc, 0.6); f.strokeCircle(hx, hy, 46 * lt); }
        }
        // el hilo de luz del lazo
        var tr = M.traza;
        if (tr && tr.length > 1) {
            var a = M.trazaA == null ? 1 : M.trazaA;
            f.lineStyle(14, 0xffd43b, 0.25 * a); f.strokePoints(tr, false);
            f.lineStyle(5, 0xfff3bf, a); f.strokePoints(tr, false);
            f.fillStyle(0xffd43b, a); f.fillCircle(tr[0].x, tr[0].y, 9);
            var u = tr[tr.length - 1]; f.fillStyle(0xffffff, a); f.fillCircle(u.x, u.y, 7);
            if (this.puntero && dist(tr[0].x, tr[0].y, u.x, u.y) < (Number(S.act.cierrePx) || 90) && tr.length > 8) { f.lineStyle(4, VERDE, 0.9); f.strokeCircle(tr[0].x, tr[0].y, 22 + Math.sin(t * 10) * 3); }
        }
        pintaLampara(g, f, Lz.lampara.x, Lz.lampara.y, M, t);
    };

    // ================================================================== NIVEL 4: El Tubo de Envíos

    P.montarTubo = function () {
        this.M = { lamp: null, cola: [], abre: 0, boveda: 0, aire: 0, flecha: 0 };
        this.ponerMota(L.tubo.mota, 0.42);
    };
    P.ponerTubo = function (r) {
        var self = this, T = L.tubo, M = this.M;
        M.abre = 0; M.boveda = 0;
        var mod = this.crearObj(r.modelo, T.modelo.x, T.modelo.y, 0.4); mod.modelo = true; M.modelo = mod;
        M.cola = r.opciones.map(function (id, k) { var o = self.crearObj(id, T.ventana.x, T.ventana.y, T.escala); o.capsula = true; o.k = k; return o; });
        this.colocarCola(true);
        return this.entranObjs([mod]).then(function () { sonar("tuboAire", true); self.puff(mod); M.boveda = 0.3; return sleep(500); })
            .then(function () { M.boveda = 0; return self.entranObjs(M.cola); });
    };
    /** Pone (o anima) cada cápsula en su lugar: la primera en la ventanilla, las demás en la fila. */
    P.colocarCola = function (ya) {
        var self = this, T = L.tubo, M = this.M;
        return Promise.all(M.cola.map(function (o, i) {
            var dst = i === 0 ? { x: T.ventana.x, y: T.ventana.y, s: T.escala } : { x: T.cola[i - 1].x, y: T.cola[i - 1].y, s: T.escalaCola };
            o.x0 = dst.x; o.y0 = dst.y; o.s = dst.s; o.enCola = i > 0; o.cont.setDepth(i === 0 ? 34 : 30);
            if (ya) { o.cont.setPosition(dst.x, dst.y).setScale(dst.s); return Promise.resolve(); }
            return self.tw({ targets: o.cont, x: dst.x, y: dst.y, scale: dst.s, duration: 520, ease: "Sine.easeInOut" });
        }));
    };
    function actualTubo(M) { return M.cola[0] && M.cola[0].vivo ? M.cola[0] : null; }
    GESTOS.tubo = {
        bajar: function (x, y, p) {
            var M = this.M, T = L.tubo, act = actualTubo(M);
            if (act && dist(x, y, T.ventana.x, T.ventana.y) < 100) { p.o = act; p.ventana = true; sonar("agarrar"); return; }
            var o = this.objEn(x, y, 70, function (k) { return k.enCola; });
            if (o) { p.o = o; p.cola = true; }
        },
        mover: function (x, y, p) {
            if (!p.ventana) return;
            var T = L.tubo, dx = clamp(x - p.x0, -90, 90), dy = clamp(y - p.y0, -110, 30);
            p.o.cont.setPosition(T.ventana.x + dx * 0.6, T.ventana.y + dy * 0.6);
            this.M.flecha = dy < -30 ? 1 : Math.abs(dx) > 40 ? 2 : 0;
        },
        subir: function (x, y, p) {
            var M = this.M, T = L.tubo, flick = Number(S.act.flickPx) || 80, dx = x - p.x0, dy = y - p.y0;
            M.flecha = 0;
            if (p.cola) { if (p.mov < 14) return this.traerCapsula(p.o); return; }
            if (!p.ventana) return;
            if (-dy >= flick && -dy > Math.abs(dx)) return this.enviar(p.o, p.demo);
            if (Math.abs(dx) >= flick && Math.abs(dx) > -dy) return this.siguienteCapsula(dx < 0 ? -1 : 1);
            var self = this;
            if (p.mov < 14) return this.abrirCapsula(p.o);
            return this.tw({ targets: p.o.cont, x: T.ventana.x, y: T.ventana.y, duration: 260, ease: "Back.easeOut" }).then(function () { void self; });
        }
    };
    /** Toque en la cápsula: se entreabre y el objeto hace su gesto (no elige). */
    P.abrirCapsula = function (o) {
        var self = this, M = this.M;
        sonar("baulAbre");
        return this.anim(260, function (t) { M.abre = t; }).then(function () { return self.explorar(o); }).then(function () { return self.anim(260, function (t) { M.abre = 1 - t; }); });
    };
    /** Deslizar a un lado: la cápsula se va al final de la fila y llega la siguiente. */
    P.siguienteCapsula = function (dir) {
        var self = this, M = this.M, o = M.cola.shift();
        this.ocupado = true;
        sonar("tuboAire", false);
        M.cola.push(o);
        var T = L.tubo;
        return this.tw({ targets: o.cont, x: T.ventana.x + dir * 220, y: T.ventana.y + 40, scale: T.escalaCola, duration: 300, ease: "Sine.easeIn" })
            .then(function () { return self.colocarCola(); }).then(function () { self.ocupado = false; sonar("soltar"); });
    };
    /** Tocar una cápsula de la fila la trae a la ventanilla (la de la ventanilla va al final). */
    P.traerCapsula = function (o) {
        var self = this, M = this.M, i = M.cola.indexOf(o);
        if (i <= 0) return Promise.resolve();
        this.ocupado = true;
        sonar("tuboAire", false);
        var antes = M.cola.shift();
        M.cola.splice(M.cola.indexOf(o), 1);
        M.cola.unshift(o);
        M.cola.push(antes);
        return this.colocarCola().then(function () { self.ocupado = false; sonar("soltar"); });
    };
    /** Deslizar hacia arriba: la cápsula sube por el tubo hasta la bóveda (la elección). */
    P.enviar = function (o, demo) {
        var self = this, M = this.M, T = L.tubo, mod = M.modelo, x0 = o.cont.x, y0 = o.cont.y;
        this.ocupado = true;
        sonar("tuboAire", true);
        M.aire = 1;
        return this.anim(700, function (t) { o.cont.x = lerp(x0, T.ventana.x, Math.min(1, t * 3)); o.cont.y = lerp(y0, T.tuboY0 - 20, t); o.cont.scale = lerp(T.escala, 0.34, t); }, "Quad.easeIn")
            .then(function () {
                M.boveda = 1; sonar("baulAbre");
                return self.anim(520, function (t) { o.cont.x = lerp(T.ventana.x, T.cae.x, t); o.cont.y = lerp(T.tuboY0 - 20, T.cae.y, t) - Math.sin(t * Math.PI) * 50; o.cont.scale = lerp(0.34, 0.4, t); });
            }).then(function () {
                M.aire = 0; o.enBoveda = true;
                // el aire del tubo: lo muelle se esponja (sube pelusa); lo demás rebota con su gesto
                if (gVis(o.id) === "suave") { o.ola = 1; self.chispas(o.cont.x, o.cont.y, 10, "pelusa", [0xffffff], { vel: 100, g: -80, vida: 1.2, s: 0.45 }); }
                return self.explorar(o);
            }).then(function () {
                return self.cerrarJugada(o, demo, function () {
                    M.cola = M.cola.filter(function (k) { return k !== o; });
                    return self.unir(mod, o, T.boveda.x, T.boveda.y + 10, demo).then(function () { M.boveda = 0; });
                }, function () {
                    return self.errorAnim(o).then(function () {
                        sonar("tuboAire", false); M.aire = -1;
                        var xa = o.cont.x, ya = o.cont.y;
                        return self.anim(700, function (t) { o.cont.x = lerp(xa, T.ventana.x, t); o.cont.y = lerp(ya, T.ventana.y, t) - (t < 0.4 ? Math.sin(t / 0.4 * Math.PI) * 40 : 0); o.cont.scale = lerp(0.4, T.escala, t); });
                    }).then(function () {
                        M.aire = 0; M.boveda = 0; o.enBoveda = false;
                        M.cola.shift(); M.cola.push(o);
                        return self.colocarCola();
                    });
                });
            });
    };
    P.salidaTubo = function () {
        var self = this;
        sonar("tuboAire", false);
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { return self.tw({ targets: o.cont, y: o.cont.y + 120, alpha: 0, duration: 420 }); }));
    };
    P.dibujarTubo = function (dt) {
        var M = this.M, T = L.tubo, b = this.gBase, g = this.gObj, f = this.gFx, t = this.t, self = this;
        b.clear(); g.clear(); f.clear();
        this.decor(dt, []);
        // la bóveda: cúpula de cristal que se abre
        var bv = T.boveda, ab = M.boveda || 0;
        b.fillStyle(0xe3fafc, 0.35); b.fillEllipse(bv.x, bv.y + 10, 320, 190);
        f.lineStyle(6, 0x99e9f2, 0.9); f.beginPath(); f.arc(bv.x, bv.y + 50, 160, Math.PI + ab * 0.5, Math.PI * 2 - ab * 0.5); f.strokePath();
        f.lineStyle(3, 0xffffff, 0.7); f.beginPath(); f.arc(bv.x, bv.y + 50, 146, Math.PI + 0.3, Math.PI + 1.0); f.strokePath();
        // el tubo: aros de luz que suben (envío) o bajan (devolución)
        var y0 = T.tuboY0, y1 = T.tuboY1;
        for (var i = 0; i < 6; i++) {
            var u = ((t * (M.aire ? 1.6 : 0.25) * (M.aire < 0 ? -1 : 1) + i / 6) % 1 + 1) % 1, yy = lerp(y1, y0, u);
            f.lineStyle(3, 0xffffff, M.aire ? 0.8 : 0.3); f.strokeEllipse(T.ventana.x, yy, 90, 16);
        }
        // cápsulas: vidrio alrededor de cada objeto (la de la ventanilla se entreabre al tocarla)
        M.cola.forEach(function (o, k) {
            if (!o.vivo || o.enBoveda) return;
            var c = o.cont, r = 140 * c.scale, ab2 = k === 0 ? (M.abre || 0) : 0;
            f.fillStyle(0xe7f5ff, 0.16); f.fillRoundedRect(c.x - r, c.y - r * 1.05, r * 2, r * 2.1, r * 0.6);
            f.lineStyle(4, 0x74c0fc, 0.9); f.strokeRoundedRect(c.x - r, c.y - r * 1.05, r * 2, r * 2.1, r * 0.6);
            f.fillStyle(0xadb5bd, 1); f.fillRoundedRect(c.x - r * 0.8, c.y - r * 1.05 - 10 - ab2 * 40, r * 1.6, 14, 6);
            f.fillStyle(0xffffff, 0.5); f.fillRect(c.x - r * 0.75, c.y - r * 0.7, 6, r * 1.4);
        });
        // flechas de la ventanilla: arriba (enviar) y a los lados (siguiente)
        var act = actualTubo(M);
        if (act && !this.ocupado && this.entradaOn) {
            var v = T.ventana, lat = Math.abs(Math.sin(t * 4)) * 10;
            f.fillStyle(M.flecha === 1 ? VERDE : 0xfd7e14, 0.9); f.fillTriangle(v.x - 26, v.y - 118 - lat, v.x + 26, v.y - 118 - lat, v.x, v.y - 150 - lat);
            f.fillStyle(M.flecha === 2 ? 0x74c0fc : 0xadb5bd, 0.8);
            f.fillTriangle(v.x - 138, v.y - 20, v.x - 138, v.y + 20, v.x - 162, v.y); f.fillTriangle(v.x + 138, v.y - 20, v.x + 138, v.y + 20, v.x + 162, v.y);
        }
        pintaLampara(g, f, T.lampara.x, T.lampara.y, M, t);
        void self;
    };

    // ================================================================== decorado común y despacho por mecánica

    /** Burbujas que suben por los tubos de pared y destellos de la lámpara; `M.fiesta` lo acelera. */
    P.decor = function (dt, tubos) {
        var g = this.gBase, t = this.t, M = this.M, vel = 1 + (M.fiesta || 0) * 3;
        M.tTubo = (M.tTubo || 0) + dt * vel;
        (tubos || []).forEach(function (tb, k) {
            for (var i = 0; i < 5; i++) {
                var u = (M.tTubo * 0.12 + i / 5 + k * 0.37) % 1, y = tb.y1 - 14 - u * (tb.y1 - tb.y0 - 28);
                g.fillStyle(0xffffff, 0.6); g.fillCircle(tb.x + Math.sin(t * 3 + i) * 4, y, 3 + (i % 3));
            }
        });
        if (M.lamp && M.lamp.t > 0) M.lamp.t -= dt;
    };

    var MONTAR = { escaner: "montarEscaner", resortes: "montarResortes", lazo: "montarLazo", tubo: "montarTubo" };
    var PONER = { escaner: "ponerEscaner", resortes: "ponerResortes", lazo: "ponerLazo", tubo: "ponerTubo" };
    var DIBUJAR = { escaner: "dibujarEscaner", resortes: "dibujarResortes", lazo: "dibujarLazo", tubo: "dibujarTubo" };
    var SALIDA = { escaner: "salidaEscaner", resortes: "salidaResortes", lazo: "salidaLazo", tubo: "salidaTubo" };

    P.limpiar = function () {
        var self = this;
        this.objs.slice().forEach(function (o) { self.quitarObj(o); });
        this.cosas.forEach(function (c) { try { c.destroy(); } catch (e) { /* ya */ } });
        this.cosas = [];
        this.q = null;
        this.parts.forEach(function (p) { p.im.destroy(); });
        this.parts = [];
        this.gBase.clear(); this.gObj.clear(); this.gFx.clear(); this.gTop.clear();
        this.mota.setVisible(false).setAngle(0);
        this.M = {};
        this.reto = null;
        this.ocupado = false;
    };
    P.escenario = function (a, conBarrido) {
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "escaner";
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
        var mec = (S.acts[a] || {}).mecanica || "escaner";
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
            var c = S.ctxAct, clave = "pednia-textura-muelle-" + act.id + "-" + i, anterior = null;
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
            if (self.M) self.M.lamp = null;
            return self[PONER[mec]](r);
        });
    };

    /** Cierre del nivel: las cuatro parejas desfilan por el centro entre confeti y la lámpara parpadea verde. */
    P.celebrarActividad = function () {
        var self = this, M = this.M;
        this.entradaOn = false; this.estado = "celebrando";
        sonar("fanfarria");
        M.fiesta = 1;
        this.destello(0xd3f9d8, 0.35);
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) {
                var x = 280 + k * 240 + (j ? 46 : -46);
                var im = self.cosa(self.img("obj-" + id, x, H + 120, 0.3).setDepth(84));
                ims.push(im);
                setTimeout(function () { if (!escena) return; sonar("resorte", 0.2); self.tw({ targets: im, y: 400, duration: 700, ease: "Back.easeOut" }); }, 300 + k * 260 + j * 90);
            });
        });
        var parpadeo = setInterval(function () { if (escena && self.M) self.M.lamp = { col: VERDE, t: 0.3 }; }, 500);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "pelusa" : "confeti", CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.5, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
        this.motaGira();
        return sleep(1500).then(function () {
            return self.anim(1600, function (p) { ims.forEach(function (im, k) { im.y = 400 - Math.abs(Math.sin(p * Math.PI * 4 + k * 0.6)) * 30; }); }, "Linear");
        }).then(function () { clearInterval(lluvia); clearInterval(parpadeo); M.fiesta = 0; return self.tw({ targets: ims, alpha: 0, duration: 400 }); })
          .then(function () { ims.forEach(function (im) { im.destroy(); }); });
    };

    P.senalar = function (que) {
        var self = this, M = this.M, mec = this.mec, pts = [];
        var opciones = this.objs.filter(function (o) { return o.vivo && !o.modelo && !o.hecho; }).map(function (o) { return { x: o.cont.x, y: o.cont.y }; });
        var modelo = M.modelo && M.modelo.vivo ? { x: M.modelo.cont.x, y: M.modelo.cont.y } : { x: 640, y: 300 };
        if (que === "opciones") pts = opciones;
        else if (mec === "escaner") pts = [modelo, L.escaner.placaB];
        else if (mec === "lazo") pts = [modelo, L.lazo.hueco];
        else pts = [modelo];
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa el equipo sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var self = this, M = this.M, mec = this.mec;
        if (mec === "escaner") {
            this.objs.forEach(function (o, i) { if (o.bandeja && o.vivo) setTimeout(function () { if (escena && o.vivo && o.bandeja && !self.ocupado) self.tw({ targets: o.cont, y: o.y0 - 16, duration: 180, yoyo: true }); }, i * 150); });
            setTimeout(function () { if (escena) self.onda(L.escaner.placaB.x, L.escaner.placaB.y, 0xffe066, 1.6); }, 900);
        } else if (mec === "resortes") {
            L.resortes.res.forEach(function (x, k) { setTimeout(function () { if (escena && self.M.comp) self.M.comp[k] = 1; }, k * 140); });
        } else if (mec === "lazo") {
            // un círculo punteado de muestra en un lugar vacío de la lente
            var l = L.lazo.lente, pts = [];
            for (var i = 0; i <= 24; i++) { var a = i / 24 * Math.PI * 2; pts.push({ x: l.x + Math.cos(a) * 60, y: l.y + Math.sin(a) * 60 }); }
            M.traza = pts; M.trazaA = 0.8;
            setTimeout(function () { if (escena && self.M.traza === pts && !self.puntero) { self.M.traza = null; self.M.trazaA = 1; } }, 1400);
        } else {
            var v = L.tubo.ventana;
            this.onda(v.x, v.y - 130, 0xffe066, 1.2);
            setTimeout(function () { if (escena) { self.onda(v.x - 150, v.y, 0xffe066, 0.8); self.onda(v.x + 150, v.y, 0xffe066, 0.8); } }, 500);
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
    /** Gesto completo con el «dedo» de la demo: baja, recorre los puntos y sube (usa los mismos GESTOS que el niño). */
    P.gestoDemo = function (mano, pts, ms) {
        var self = this, n = pts.length, paso = Promise.resolve();
        mano(pts[0].x, pts[0].y, "presiona");
        this.bajar(pts[0].x, pts[0].y, 77, true);
        pts.slice(1).forEach(function (q) { paso = paso.then(function () { if (self.demoCancel) return; mano(q.x, q.y, "presiona"); self.mover(q.x, q.y, 77); return sleep((ms || 900) / n); }); });
        return paso.then(function () { var u = pts[n - 1]; mano(u.x + 40, u.y + 40, "viaja"); return self.subir(u.x, u.y, 77); });
    };
    function linea(x0, y0, x1, y1, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n) }); return l; }
    function circulo(cx, cy, r, n) { var l = []; for (var i = 0; i <= n; i++) { var a = -Math.PI / 2 + i / n * Math.PI * 2.08; l.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } return l; }

    /** Demo con objetos de práctica (pluma, cuchara, plumero y cemento): prueba primero los que no son pareja y al final
     *  el plumero. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "pluma", idP = d.pareja || "plumero";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        var limpiar = function () { self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); }); self.ocupado = false; self.puntero = null; if (self.M) { self.M.modelo = null; self.M.traza = null; self.M.lamp = null; } };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 80) return Promise.resolve(); return sleep(100).then(e); })(); };

        if (mec === "escaner") {
            var E = L.escaner, xs = [E.bandeja[1], E.bandeja[2], E.bandeja[3]];
            var mod = this.crearObj(idM, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.demo = true; mod.modelo = true; M.modelo = mod; M.ondaM = ondaDe(idM);
            var lista = [o1, idP, o2].map(function (id, k) { var o = self.crearObj(id, xs[k], E.bandejaY, E.escala); o.demo = true; o.bandeja = true; o.k = k; return o; });
            var probar = function (o) { if (no()) return; return self.gestoDemo(mano, linea(o.cont.x, o.cont.y, E.placaB.x, E.placaB.y, 14), 900).then(esperarLibre); };
            return this.entranObjs([mod].concat(lista)).then(function () { mano(lista[0].cont.x, lista[0].cont.y, "aparece"); return sleep(500); })
                .then(function () { if (!no()) return self.tocarDemo(mano, lista[2].cont.x, lista[2].cont.y).then(function () { return self.explorar(lista[2]); }); })
                .then(function () { return probar(lista[0]); })
                .then(function () { return probar(lista[1]); })
                .then(function () { M.ondaM = null; M.ondaO = null; M.verde = 0; return hecho(); }, hecho);
        }
        if (mec === "resortes") {
            var Rs = L.resortes, ks = [1, 2, 3];
            var mr = this.crearObj(idM, Rs.modelo.x, Rs.modelo.y, Rs.escala); mr.demo = true; mr.modelo = true; M.modelo = mr;
            var lr = [o2, idP, o1].map(function (id, k) { var o = self.crearObj(id, Rs.res[ks[k]], Rs.objY, Rs.escala); o.demo = true; o.resorte = true; o.k = ks[k]; return o; });
            var tirar = function (o) { if (no()) return; return self.gestoDemo(mano, linea(o.cont.x, o.cont.y, o.cont.x, o.cont.y + 110, 10), 800).then(esperarLibre); };
            return this.entranObjs([mr].concat(lr)).then(function () { return self.rebotarModelo(2); })
                .then(function () { mano(lr[0].cont.x, lr[0].cont.y, "aparece"); return sleep(400); })
                .then(function () { return tirar(lr[0]); })
                .then(function () { return tirar(lr[1]); })
                .then(hecho, hecho);
        }
        if (mec === "lazo") {
            var Lz = L.lazo;
            var ml = this.crearObj(idM, Lz.modelo.x, Lz.modelo.y, 0.4); ml.demo = true; ml.modelo = true; M.modelo = ml;
            var ll = [o1, idP, o2].map(function (id, k) { var ang = -Math.PI / 2 + k * Math.PI * 2 / 3, o = self.crearObj(id, Lz.lente.x + Math.cos(ang) * Lz.orbita, Lz.lente.y + Math.sin(ang) * Lz.orbita, Lz.escala); o.demo = true; o.flota = true; o.ang = ang; o.k = k; o.libre = true; return o; });
            var rodear = function (o) { if (no()) return; var p = posOrbita(o, M.giro, self.t); return self.gestoDemo(mano, circulo(p.x, p.y, 92, 26), 1300).then(esperarLibre); };
            return this.entranObjs([ml].concat(ll)).then(function () { mano(Lz.lente.x, Lz.lente.y, "aparece"); return sleep(400); })
                .then(function () { return rodear(ll[0]); })
                .then(function () { return rodear(ll[1]); })
                .then(hecho, hecho);
        }
        if (mec === "tubo") {
            var T = L.tubo;
            var mt = this.crearObj(idM, T.modelo.x, T.modelo.y, 0.4); mt.demo = true; mt.modelo = true; M.modelo = mt;
            M.cola = [o1, idP, o2].map(function (id, k) { var o = self.crearObj(id, T.ventana.x, T.ventana.y, T.escala); o.demo = true; o.capsula = true; o.k = k; return o; });
            this.colocarCola(true);
            var v = T.ventana;
            return this.entranObjs([mt].concat(M.cola)).then(function () { mano(v.x, v.y, "aparece"); return sleep(400); })
                .then(function () { if (!no()) return self.gestoDemo(mano, linea(v.x, v.y, v.x + 150, v.y, 8), 500).then(esperarLibre); })
                .then(function () { if (!no()) return self.gestoDemo(mano, linea(v.x, v.y, v.x, v.y - 140, 8), 450).then(esperarLibre); })
                .then(function () { M.cola = []; return hecho(); }, function () { M.cola = []; return hecho(); });
        }
        return Promise.resolve();
    };

    // ------------------------------------------------------------------ cinemática final: la Tabla Periódica de Texturas y el diploma

    P.cinematica = function (t) {
        var self = this;
        t = t || {};
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x0b3d2e).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.93, duration: 600 });
        var tit = this.cosa(this.texto(W / 2, 46, t.titulo || "La Tabla Periódica de Texturas", 36, "#fff3bf", "#5c3a00").setDepth(84).setAlpha(0));
        this.tw({ targets: tit, alpha: 1, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(81)), celdas = [], cols = [0x0ca678, 0x1c7ed6, 0x7048e8, 0xe8590c];
        for (var a = 0; a < 4; a++) for (var k = 0; k < 4; k++) {
            var x = 190 + k * 300, y = 150 + a * 138, pr = (S.parejas[a] || [])[k];
            g.fillStyle(cols[a], 0.9); g.fillRoundedRect(x - 130, y - 58, 260, 116, 16);
            g.lineStyle(4, 0xffffff, 0.85); g.strokeRoundedRect(x - 130, y - 58, 260, 116, 16);
            this.cosa(this.texto(x - 104, y - 38, String(a * 4 + k + 1), 18, "#ffffff", "#0b3d2e").setDepth(84));
            if (pr) pr.forEach(function (id, j) {
                var im = self.cosa(self.img("obj-" + id, x + (j ? 44 : -44), y + 6, 0.01).setDepth(83));
                celdas.push({ im: im, y0: y + 6, f: a * 4 + k, j: j });
                setTimeout(function () { if (escena) self.tw({ targets: im, scale: 0.24 / kz("obj-" + id), duration: 500, ease: "Back.easeOut" }); }, 300 + (a * 4 + k) * 90);
            });
        }
        var cop = this.cosa(this.img("mota", W / 2, 720, 0.5).setOrigin(0.5, 0.9).setDepth(86));
        var dip = this.cosa(this.img("medalla", W / 2, -200, 1).setDepth(87));
        var nom = this.cosa(this.texto(W / 2, -200, t.medalla || "", 28, "#fff3bf", "#5c3a00").setDepth(88));
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 5, Math.random() < 0.4 ? "pelusa" : "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.8, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 }); }, 120);
        return this.anim(4200, function (p) {
            celdas.forEach(function (b) { b.im.y = b.y0 - Math.abs(Math.sin(p * Math.PI * 8 + b.f * 0.4 + b.j * Math.PI / 2)) * 14; b.im.angle = Math.sin(p * Math.PI * 8 + b.f) * 7; });
            cop.y = 720 - Math.abs(Math.sin(p * Math.PI * 9)) * 26;
        }, "Linear").then(function () {
            sonar("medalla");
            return Promise.all([
                self.tw({ targets: dip, y: 330, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: nom, y: 500, duration: 900, ease: "Back.easeOut" }),
                self.tw({ targets: g, alpha: 0.3, duration: 600 }),
                self.tw({ targets: celdas.map(function (c) { return c.im; }), alpha: 0.3, duration: 600 })
            ]);
        }).then(function () { self.chispas(W / 2, 330, 40, "estrellita", CONFETI, { vel: 360, g: 160, vida: 1.4, s: 0.5, depth: 89 }); return sleep(3600); })
          .then(function () { clearInterval(lluvia); });
    };

    // ------------------------------------------------------------------ cuadro a cuadro

    P.update = function (time, delta) {
        if (this.pausado) return;
        var dt = Math.min(0.05, delta / 1000);
        this.t += dt;
        var self = this;
        // lo muelle respira un poco (solo el dibujo); `ola` lo hace ondular un momento tras un gesto
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.im) return;
            o.ola = Math.max(0, (o.ola || 0) - dt * 0.9);
            var muelle = gVis(o.id) === "suave";
            if (!muelle && o.ola <= 0) { if (o.im.angle) o.im.setAngle(0); o.im.setScale(o.imS); return; }
            var amp = (muelle ? 0.5 : 0) + o.ola * 2, ph = self.t * 2 + (o.k || 0) * 1.7;
            o.im.angle = Math.sin(ph) * 3 * amp;
            o.im.scaleY = o.imS * (1 + Math.sin(ph * 1.3) * 0.035 * amp);
            o.im.scaleX = o.imS * (1 - Math.sin(ph * 1.3) * 0.02 * amp);
        });
        this.motas.forEach(function (m) { m.im.y -= m.v * dt; m.im.x += Math.sin(self.t + m.f) * 0.2; if (m.im.y < 70) { m.im.y = 600; m.im.x = Math.random() * W; } });
        if (this.mota.visible && this.motaBase) this.mota.x = this.motaBase.x + Math.sin(this.t * 1.3) * 3;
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#0b3d2e", banner: false,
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
            libre: async function () { for (var i = 0; i < 120 && escena.ocupado; i++) await sleep(100); },
            /** Juega la opción `id` del reto en curso con el gesto del nivel. */
            elegir: async function (id) {
                var e = escena, P2 = global.EscenaPareja.probar, M = e.M, s1, pts;
                await P2.libre();
                var mover = async function (lista) { e.bajar(lista[0].x, lista[0].y, 91, false); for (var k = 1; k < lista.length; k++) { e.mover(lista[k].x, lista[k].y, 91); await sleep(25); } var u = lista[lista.length - 1]; await e.subir(u.x, u.y, 91); };
                if (e.mec === "escaner") {
                    var o = e.objs.filter(function (k) { return k.id === id && k.bandeja; })[0]; if (!o) return;
                    await mover(linea(o.cont.x, o.cont.y, L.escaner.placaB.x, L.escaner.placaB.y, 12));
                }
                if (e.mec === "resortes") {
                    var or = e.objs.filter(function (k) { return k.id === id && k.resorte; })[0]; if (!or) return;
                    await mover(linea(or.cont.x, or.cont.y, or.cont.x, or.cont.y + 110, 10));
                }
                if (e.mec === "lazo") {
                    var ol = e.objs.filter(function (k) { return k.id === id && k.libre; })[0]; if (!ol) return;
                    e.bajar(ol.cont.x, ol.cont.y - 92, 91, false);
                    for (s1 = 1; s1 <= 26; s1++) { var pp = posOrbita(ol, M.giro, e.t), a = -Math.PI / 2 + s1 / 26 * Math.PI * 2.08; e.mover(pp.x + Math.cos(a) * 92, pp.y + Math.sin(a) * 92, 91); await sleep(16); }
                    pts = M.traza || []; var u2 = pts[pts.length - 1] || { x: 0, y: 0 };
                    await e.subir(u2.x, u2.y, 91);
                }
                if (e.mec === "tubo") {
                    var ot = e.objs.filter(function (k) { return k.id === id && k.capsula; })[0]; if (!ot) return;
                    var v = L.tubo.ventana;
                    for (s1 = 0; s1 < 6 && M.cola[0] !== ot; s1++) { await mover(linea(v.x, v.y, v.x + 140, v.y, 6)); await P2.libre(); }
                    await mover(linea(v.x, v.y, v.x, v.y - 140, 6));
                }
                await sleep(200);
                await P2.libre();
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
