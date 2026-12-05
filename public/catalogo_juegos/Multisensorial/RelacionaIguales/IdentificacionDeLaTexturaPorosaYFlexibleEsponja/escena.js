/**
 * EscenaPareja — «Identificación de la Textura Porosa y Flexible (esponja)», El Taller de las Burbujas (Relaciona
 * iguales, 5-6 años, § 18 de docs/juegos/polimotor/estructura.md). Phaser 4, mundo de 1280 × 720. Cuatro niveles, cada
 * uno con su escenario pintado, su fondo vivo y su gesto; 4 retos sorteados por nivel y 5 opciones por reto:
 *   burbujas  El Escáner de Esponjas: reventar las 3 pompas que flotan encima de un objeto (el reto original).
 *   columpio  El Cubo Columpio: tocar cuando el cubo que se columpia pasa encima de un objeto; el cubo baja y lo pesca.
 *   ducha     La Ducha de Burbujas: los objetos caen de la ducha uno a uno; arrastrar la tina y atrapar el parecido.
 *   estanque  El Estanque de los Nenúfares: tocar nenúfares seguidos (cada uno delante del anterior) para que Esponjín
 *             haga un camino hasta un objeto de la otra orilla.
 * En los cuatro la prensa aprieta el objeto (lo poroso se hunde y rebota; lo duro no cede) y el monitor compara su onda
 * con la del modelo. Acierto: luz verde y «¡Squeeze-bounce!», los dos se aprietan y rebotan al ritmo de una pulsación
 * azul; gemelo visual: luz amarilla; otro error: naranja. Decide ReglasPareja (reglas.js); dibuja GraficosPareja.
 */
(function (global) {
    "use strict";

    var R = global.ReglasPareja;
    var G = global.GraficosPareja;
    var Phaser = global.Phaser;
    var W = 1280, H = 720;
    var FUENTE = "Fredoka, 'Arial Rounded MT Bold', Arial, sans-serif";
    var DORADO = 0xffd43b, VERDE = 0x40c057, AMARILLO = 0xfcc419, NARANJA = 0xff922b, CELESTE = 0x74c0fc, AZUL = 0x339af0;
    var CONFETI = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0xffa94d];
    var ESPUMA = [0xffffff, 0xe6fcf5, 0xc3fae8, 0xd0ebff, 0xfff9db];
    var AGUA = [0x74c0fc, 0xa5d8ff, 0xffffff, 0x4dabf7];
    var YUTE = [0xc9a26b, 0x8c6a35, 0xe2c08d, 0x6e4f22];
    var MADERA = [0xc48a4e, 0x8a5a2b, 0xe8c08a];
    var PLUMAS = [0xffffff, 0xf8f0fc, 0xe5dbff, 0xfff3bf];
    var L = {
        burbujas: {
            placaA: { x: 540, y: 372 }, placaB: { x: 742, y: 372 }, arco: { x0: 452, x1: 830, y: 262 }, monitor: { x: 420, y: 70, w: 440, h: 150 },
            bandeja: [300, 470, 640, 810, 980], bandejaY: 612, insignias: [{ x: 1092, y: 300 }, { x: 1172, y: 300 }, { x: 1092, y: 430 }, { x: 1172, y: 430 }],
            lampara: { x: 641, y: 246 }, mota: { x: 190, y: 520 }, escala: 0.46, escalaPlaca: 0.5, pompas: [[-48, -66], [0, -96], [48, -66]], radioPompa: 24
        },
        columpio: {
            pivote: { x: 630, y: 30 }, largo: 392, amp: 300, periodo: 7.5, objY: 552, flotadores: [330, 480, 630, 780, 930],
            modelo: { x: 1160, y: 446 }, comparar: { x: 1046, y: 420 }, monitor: { x: 840, y: 56, w: 400, h: 110 }, lampara: { x: 790, y: 110 },
            mota: { x: 150, y: 676 }, escala: 0.36, ventana: 68
        },
        ducha: {
            boquillas: [330, 480, 630, 780, 930], esperaY: 236, atrapaY: 584, tinaY: 646, tina: { x0: 240, x1: 1040 }, vel: 155,
            modelo: { x: 1150, y: 372 }, comparar: { x: 1040, y: 340 }, monitor: { x: 990, y: 24, w: 270, h: 100 }, lampara: { x: 940, y: 64 },
            mota: { x: 150, y: 676 }, escala: 0.34, escalaEspera: 0.26, anchoTina: 70
        },
        estanque: {
            cols: [330, 480, 630, 780, 930], filas: [548, 458, 368], orillaY: 262, inicio: { x: 630, y: 648 }, modelo: { x: 1150, y: 512 },
            comparar: { x: 1044, y: 470 }, monitor: { x: 840, y: 24, w: 400, h: 110 }, lampara: { x: 790, y: 80 }, escala: 0.34, radioHoja: 58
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
    /** Animación con que se mueve un objeto: pulido, frio, blando, crujiente o rasposo. */
    function gVis(id) { return ficha(id).anim || grupo(id).anim || "pulido"; }
    function ondaDe(id) { return grupo(id).onda || "pulida"; }
    /** Normaliza un ángulo a (−π, π]. */
    function angNorm(a) { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; }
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

    /** Burbuja pintada con su brillo. */
    function pompaPintada(x, cx, cy, r, a) {
        x.save(); x.globalAlpha = a == null ? 1 : a;
        x.fillStyle = "rgba(255,255,255,0.18)"; x.strokeStyle = "rgba(255,255,255,0.85)"; x.lineWidth = Math.max(1.5, r / 8);
        x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); x.stroke();
        x.strokeStyle = "rgba(255,255,255,0.9)"; x.lineWidth = Math.max(2, r / 6); x.beginPath(); x.arc(cx, cy, r * 0.62, 3.7, 4.6); x.stroke();
        x.restore();
    }
    /** Frasco de jabón con bomba (repisas del laboratorio). */
    function frascoJabon(x, cx, by, s, col) {
        x.save(); x.translate(cx, by); x.scale(s, s);
        sombraSuelo(x, 0, 2, 24, 5, 0.25);
        x.fillStyle = col; redondo(x, -18, -56, 36, 56, 8); x.fill();
        x.fillStyle = "rgba(255,255,255,0.45)"; x.fillRect(-12, -50, 5, 42);
        x.fillStyle = "#f8f9fa"; x.fillRect(-6, -70, 12, 14); x.fillRect(-4, -78, 22, 6); x.fillRect(14, -78, 4, 10);
        x.fillStyle = "rgba(255,255,255,0.9)"; x.beginPath(); x.arc(-4, -28, 7, 0, 6.3); x.fill();
        x.restore();
    }
    /** Palmera (solo el tronco; las hojas las mece la escena). */
    function troncoPalmera(x, bx, by, alto, curva) {
        x.strokeStyle = "#8a5a2b"; x.lineWidth = 18; x.lineCap = "round";
        x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + curva, by - alto / 2, bx + curva * 0.6, by - alto); x.stroke();
        x.strokeStyle = "#a87442"; x.lineWidth = 3;
        for (var i = 1; i < 9; i++) { var u = i / 9, px = (1 - u) * (1 - u) * bx + 2 * (1 - u) * u * (bx + curva) + u * u * (bx + curva * 0.6), py = by - alto * u; x.beginPath(); x.moveTo(px - 9, py); x.lineTo(px + 9, py - 4); x.stroke(); }
    }
    /** Patito de goma. */
    function patito(x, cx, cy, s) {
        x.save(); x.translate(cx, cy); x.scale(s, s);
        x.fillStyle = "#ffd43b"; x.beginPath(); x.ellipse(0, 6, 26, 16, 0, 0, 6.3); x.fill(); x.beginPath(); x.arc(14, -12, 13, 0, 6.3); x.fill();
        x.fillStyle = "#fd7e14"; x.beginPath(); x.moveTo(25, -12); x.lineTo(36, -9); x.lineTo(25, -6); x.fill();
        x.fillStyle = "#212529"; x.beginPath(); x.arc(17, -15, 2.5, 0, 6.3); x.fill();
        x.restore();
    }
    /** Junco (tallo con espiga). */
    function junco(x, bx, by, alto, ang) {
        x.strokeStyle = "#2b8a3e"; x.lineWidth = 4; x.lineCap = "round";
        x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + ang * 0.5, by - alto / 2, bx + ang, by - alto); x.stroke();
        x.fillStyle = "#8a5a2b"; redondo(x, bx + ang - 6, by - alto - 6, 12, 32, 6); x.fill();
    }

    // ------------------------------------------------------------------ fondos (Canvas 2D, una vez)

    /** El laboratorio de burbujas: pared verde agua con azulejos, el cartel «POROS» con el corte de una esponja, la
     *  repisa de jabones, la máquina de burbujas, la mesa del escáner con su arco y su prensa, la bandeja y la repisa de las
     *  insignias. */
    function fondoBurbujas() {
        var c = lienzo(W, H), x = c.getContext("2d"), E = L.burbujas;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#0b5f56"], [1, "#12806f"]]); x.fillRect(0, 0, W, H);
        x.strokeStyle = "rgba(255,255,255,0.08)"; x.lineWidth = 2;
        for (var gx = 0; gx < W; gx += 48) { x.beginPath(); x.moveTo(gx, 24); x.lineTo(gx, 440); x.stroke(); }
        for (var gy = 24; gy < 440; gy += 48) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
        techo(x, 24, "#20c997", "#0ca678");
        x.fillStyle = degradado(x, 0, 24, 0, 420, [[0, "rgba(195,250,232,0.28)"], [1, "rgba(195,250,232,0)"]]);
        x.beginPath(); x.moveTo(470, 24); x.lineTo(810, 24); x.lineTo(900, 420); x.lineTo(380, 420); x.closePath(); x.fill();
        zocalo(x, 440, 520, "#087f5b", "#63e6be");
        // cartel POROS: corte de una esponja con sus huequitos
        x.fillStyle = "rgba(0,0,0,0.25)"; redondo(x, 56, 126, 270, 116, 12); x.fill();
        x.fillStyle = "#f8f9fa"; redondo(x, 50, 120, 270, 116, 12); x.fill(); x.strokeStyle = "#0ca678"; x.lineWidth = 4; x.stroke();
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#087f5b"; x.fillText("POROS", 185, 148);
        x.fillStyle = "#ffe066"; redondo(x, 74, 160, 222, 62, 14); x.fill(); x.strokeStyle = "#e8a400"; x.lineWidth = 3; x.stroke();
        var rr = azar(5);
        for (var h = 0; h < 22; h++) { x.fillStyle = "#e8a400"; x.beginPath(); x.ellipse(84 + rr() * 202, 168 + rr() * 46, 3 + rr() * 5, 2 + rr() * 4, 0, 0, 6.3); x.fill(); }
        // repisa de jabones
        x.fillStyle = "#a87442"; x.fillRect(40, 300, 290, 10); x.fillStyle = "rgba(0,0,0,0.2)"; x.fillRect(40, 310, 290, 5);
        frascoJabon(x, 80, 300, 0.9, "#f783ac"); frascoJabon(x, 150, 300, 0.75, "#74c0fc"); frascoJabon(x, 215, 300, 0.85, "#69db7c"); frascoJabon(x, 285, 300, 0.7, "#ffd43b");
        // pompas pintadas en la pared
        [[930, 110, 30], [990, 160, 18], [1050, 96, 24], [880, 180, 14], [1160, 130, 20]].forEach(function (b) { pompaPintada(x, b[0], b[1], b[2], 0.7); });
        // piso de baldosas
        x.fillStyle = degradado(x, 0, 520, 0, H, [[0, "#c3fae8"], [1, "#63e6be"]]); x.fillRect(0, 520, W, H - 520);
        x.strokeStyle = "rgba(8,127,91,0.25)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 80, 520); x.lineTo(640 + i * 200, H); x.stroke(); }
        for (var j = 1; j < 4; j++) { var yy = 520 + (H - 520) * Math.pow(j / 4, 1.4); x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
        // máquina de burbujas (la escena echa las pompas)
        sombraSuelo(x, 120, 518, 70, 10, 0.3);
        x.fillStyle = "#1098ad"; redondo(x, 60, 420, 120, 96, 18); x.fill(); x.strokeStyle = "#0b7285"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#e3fafc"; x.beginPath(); x.arc(120, 420, 34, Math.PI, 0); x.fill(); x.strokeStyle = "#0b7285"; x.stroke();
        x.fillStyle = "#ff8787"; x.beginPath(); x.arc(84, 480, 9, 0, 6.3); x.fill(); x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(110, 480, 9, 0, 6.3); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 4; x.beginPath(); x.arc(156, 480, 12, 0, 6.3); x.stroke();
        // mesa del escáner
        sombraSuelo(x, 641, 512, 300, 26, 0.35);
        x.fillStyle = "#e6fcf5"; redondo(x, 410, 410, 462, 70, 18); x.fill(); x.strokeStyle = "#20c997"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "#96f2d7"; x.fillRect(430, 476, 422, 30);
        x.fillStyle = "#087f5b"; [470, 812].forEach(function (p) { x.fillRect(p - 10, 500, 20, 40); });
        [[452, "#ff6b6b"], [476, "#ffd43b"], [500, "#69db7c"]].forEach(function (b) { x.fillStyle = b[1]; x.beginPath(); x.arc(b[0], 492, 7, 0, 6.3); x.fill(); });
        x.fillStyle = "#495057"; redondo(x, E.arco.x0 - 22, 250, 24, 180, 10); x.fill(); redondo(x, E.arco.x1 - 2, 250, 24, 180, 10); x.fill();
        marcoMonitor(x, E.monitor, 26);
        x.strokeStyle = "#495057"; x.lineWidth = 5; x.beginPath(); x.moveTo(420, 200); x.bezierCurveTo(395, 260, 400, 340, 410, 420); x.stroke();
        // bandeja de selección
        sombraSuelo(x, 640, 668, 420, 22, 0.3);
        x.fillStyle = "#e6fcf5"; redondo(x, 210, 560, 860, 104, 30); x.fill(); x.strokeStyle = "#12b886"; x.lineWidth = 4; x.stroke();
        x.fillStyle = "rgba(255,255,255,0.55)"; redondo(x, 226, 568, 828, 14, 7); x.fill();
        E.bandeja.forEach(function (bx) { x.fillStyle = "#c3fae8"; x.beginPath(); x.ellipse(bx, 640, 62, 16, 0, 0, 6.3); x.fill(); x.strokeStyle = "#0ca678"; x.lineWidth = 3; x.stroke(); });
        // repisa de las insignias
        x.fillStyle = "#a87442"; [E.insignias[0].y + 44, E.insignias[2].y + 44].forEach(function (y) { x.fillRect(1040, y, 190, 10); });
        x.font = "bold 20px Fredoka, Arial"; x.textAlign = "center"; x.fillStyle = "#c3fae8"; x.fillText("ESPONJAS", 1132, 228);
        vineta(x, 0.25);
        return c;
    }
    /** El parque acuático: cielo de verano, nubes, toboganes de agua al fondo, troncos de palmera, el pórtico del
     *  columpio, la piscina con su borde de baldosas y la torre del salvavidas con el modelo. */
    function fondoColumpio() {
        var c = lienzo(W, H), x = c.getContext("2d"), K = L.columpio;
        x.fillStyle = degradado(x, 0, 0, 0, 420, [[0, "#4dabf7"], [1, "#d0ebff"]]); x.fillRect(0, 0, W, H);
        [[180, 110, 1], [520, 70, 0.8], [900, 130, 1.1]].forEach(function (n) {
            x.fillStyle = "rgba(255,255,255,0.9)"; x.beginPath(); x.arc(n[0], n[1], 26 * n[2], 0, 6.3); x.arc(n[0] + 30 * n[2], n[1] - 12 * n[2], 32 * n[2], 0, 6.3); x.arc(n[0] + 64 * n[2], n[1], 24 * n[2], 0, 6.3); x.fill();
        });
        // toboganes de agua al fondo
        [["#ff6b6b", 760, 300], ["#ffd43b", 860, 320], ["#20c997", 300, 310]].forEach(function (t) {
            x.strokeStyle = t[0]; x.lineWidth = 26; x.lineCap = "round"; x.beginPath(); x.moveTo(t[1], 200); x.bezierCurveTo(t[1] + 80, 240, t[1] - 60, 300, t[1] + 40, t[2] + 120); x.stroke();
            x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 6; x.stroke();
            x.fillStyle = "#adb5bd"; x.fillRect(t[1] - 30, 190, 60, 14); x.fillRect(t[1] - 26, 204, 8, 260); x.fillRect(t[1] + 18, 204, 8, 260);
        });
        // césped y la terraza
        x.fillStyle = "#8ce99a"; x.fillRect(0, 420, W, 80);
        troncoPalmera(x, 70, 500, 300, 40); troncoPalmera(x, 1230, 500, 260, -50);
        // pórtico del columpio
        x.fillStyle = "#e8590c"; redondo(x, 150, K.pivote.y - 12, 960, 22, 10); x.fill();
        x.fillStyle = "#fd7e14"; redondo(x, 150, K.pivote.y - 12, 960, 8, 4); x.fill();
        x.strokeStyle = "#e8590c"; x.lineWidth = 16; x.lineCap = "round";
        [[170, 1], [1090, -1]].forEach(function (p) { x.beginPath(); x.moveTo(p[0], K.pivote.y); x.lineTo(p[0] - 40 * p[1], 500); x.moveTo(p[0], K.pivote.y); x.lineTo(p[0] + 40 * p[1], 500); x.stroke(); });
        x.fillStyle = "#495057"; x.beginPath(); x.arc(K.pivote.x, K.pivote.y, 12, 0, 6.3); x.fill();
        // piscina
        x.fillStyle = "#f1f3f5"; x.fillRect(0, 488, W, 26);
        x.strokeStyle = "#ced4da"; x.lineWidth = 2; for (var b = 0; b < W; b += 40) { x.beginPath(); x.moveTo(b, 488); x.lineTo(b, 514); x.stroke(); }
        x.fillStyle = degradado(x, 0, 514, 0, H, [[0, "#4dabf7"], [1, "#1864ab"]]); x.fillRect(0, 514, W, H - 514);
        x.strokeStyle = "rgba(255,255,255,0.2)"; x.lineWidth = 2;
        for (var g = 0; g < 14; g++) { x.beginPath(); x.moveTo(0, 540 + g * 14); x.lineTo(W, 540 + g * 14); x.stroke(); }
        // torre del salvavidas con el modelo
        var md = K.modelo;
        x.fillStyle = "#fff"; x.fillRect(md.x - 70, md.y + 50, 140, 16);
        x.strokeStyle = "#fa5252"; x.lineWidth = 8; [[-56, 1], [56, -1]].forEach(function (p) { x.beginPath(); x.moveTo(md.x + p[0], md.y + 66); x.lineTo(md.x + p[0] + 20 * p[1], 520); x.stroke(); });
        x.strokeStyle = "#fff"; x.lineWidth = 4; for (var k = 0; k < 4; k++) { x.beginPath(); x.moveTo(md.x - 50, md.y + 84 + k * 18); x.lineTo(md.x + 50, md.y + 84 + k * 18); x.stroke(); }
        x.fillStyle = "#fa5252"; redondo(x, md.x - 76, md.y + 44, 152, 10, 4); x.fill();
        x.fillStyle = "#fa5252"; x.font = "bold 14px Fredoka, Arial"; x.textAlign = "center"; x.fillText("MODELO", md.x, md.y + 110);
        marcoMonitor(x, K.monitor, 0);
        vineta(x, 0.22);
        return c;
    }
    /** El baño gigante: azulejos, la cortina de baño, el tubo de la ducha con sus cinco regaderas, la repisa del modelo
     *  con jabones y patitos, y el piso con su desagüe. */
    function fondoDucha() {
        var c = lienzo(W, H), x = c.getContext("2d"), D = L.ducha;
        x.fillStyle = degradado(x, 0, 0, 0, H, [[0, "#e3fafc"], [1, "#c5f6fa"]]); x.fillRect(0, 0, W, H);
        x.strokeStyle = "rgba(16,152,173,0.22)"; x.lineWidth = 3;
        for (var gx = 0; gx < W; gx += 64) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, 600); x.stroke(); }
        for (var gy = 0; gy < 600; gy += 64) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
        x.fillStyle = "rgba(51,154,240,0.18)"; for (var f = 0; f < 600; f += 128) x.fillRect(0, f + 300, W, 6);
        // cortina de baño a la izquierda
        x.fillStyle = "#adb5bd"; x.fillRect(0, 40, 240, 8);
        for (var p = 0; p < 7; p++) { x.fillStyle = p % 2 ? "#f783ac" : "#fcc2d7"; x.beginPath(); x.moveTo(p * 30, 48); x.lineTo(p * 30 + 30, 48); x.lineTo(p * 26 + 36, 600); x.lineTo(p * 26, 600); x.closePath(); x.fill(); }
        x.fillStyle = "rgba(255,255,255,0.6)"; for (var q = 0; q < 6; q++) { x.beginPath(); x.arc(20 + q * 30, 160 + (q % 3) * 120, 9, 0, 6.3); x.fill(); }
        // tubo de la ducha con sus regaderas
        x.fillStyle = "#adb5bd"; redondo(x, 250, 120, 730, 20, 10); x.fill(); x.fillStyle = "#e9ecef"; redondo(x, 250, 122, 730, 6, 3); x.fill();
        x.fillStyle = "#adb5bd"; x.fillRect(250, 0, 20, 130);
        D.boquillas.forEach(function (bx) {
            x.fillStyle = "#adb5bd"; x.fillRect(bx - 6, 138, 12, 22);
            x.fillStyle = "#ced4da"; x.beginPath(); x.moveTo(bx - 34, 186); x.lineTo(bx + 34, 186); x.lineTo(bx + 14, 158); x.lineTo(bx - 14, 158); x.closePath(); x.fill();
            x.strokeStyle = "#868e96"; x.lineWidth = 3; x.stroke();
            x.fillStyle = "#495057"; for (var k = -3; k <= 3; k++) { x.beginPath(); x.arc(bx + k * 8, 183, 2, 0, 6.3); x.fill(); }
        });
        // repisa del modelo
        var md = D.modelo;
        x.fillStyle = "#e9ecef"; redondo(x, md.x - 110, md.y + 56, 220, 14, 6); x.fill(); x.strokeStyle = "#868e96"; x.lineWidth = 3; x.stroke();
        x.fillStyle = "#1098ad"; x.font = "bold 14px Fredoka, Arial"; x.textAlign = "center"; x.fillText("MODELO", md.x, md.y + 92);
        frascoJabon(x, md.x - 86, md.y + 56, 0.55, "#74c0fc");
        // piso y desagüe
        x.fillStyle = degradado(x, 0, 600, 0, H, [[0, "#99e9f2"], [1, "#3bc9db"]]); x.fillRect(0, 600, W, H - 600);
        x.strokeStyle = "rgba(255,255,255,0.4)"; x.lineWidth = 2;
        for (var i = -10; i <= 20; i++) { x.beginPath(); x.moveTo(640 + i * 80, 600); x.lineTo(640 + i * 200, H); x.stroke(); }
        x.fillStyle = "#868e96"; x.beginPath(); x.ellipse(640, 700, 60, 12, 0, 0, 6.3); x.fill();
        x.strokeStyle = "#495057"; x.lineWidth = 3; for (var d = -2; d <= 2; d++) { x.beginPath(); x.moveTo(640 + d * 18, 692); x.lineTo(640 + d * 18, 708); x.stroke(); }
        // espejo empañado sobre la repisa (el monitor va al lado)
        marcoMonitor(x, D.monitor, 0);
        vineta(x, 0.18);
        return c;
    }
    /** El estanque del jardín al atardecer: cielo cálido, sauce y árboles, la otra orilla de césped donde esperan los
     *  objetos, el agua, el muelle del modelo a la derecha y la orilla de piedras donde empieza Esponjín. */
    function fondoEstanque() {
        var c = lienzo(W, H), x = c.getContext("2d"), K = L.estanque;
        x.fillStyle = degradado(x, 0, 0, 0, 220, [[0, "#ffa94d"], [1, "#ffe8cc"]]); x.fillRect(0, 0, W, H);
        x.fillStyle = "#fff3bf"; x.beginPath(); x.arc(560, 110, 50, 0, 6.3); x.fill();
        // árboles lejanos
        x.fillStyle = "#5c940d"; for (var a = 0; a < 14; a++) { x.beginPath(); x.arc(a * 100 + 20, 200, 60 + (a % 3) * 14, Math.PI, 0); x.fill(); }
        // sauce a la izquierda
        x.fillStyle = "#6b3416"; x.fillRect(64, 90, 22, 150);
        x.fillStyle = "#74b816"; x.beginPath(); x.arc(76, 90, 70, 0, 6.3); x.fill();
        x.strokeStyle = "#5c940d"; x.lineWidth = 3; for (var s = 0; s < 16; s++) { x.beginPath(); x.moveTo(20 + s * 8, 100); x.quadraticCurveTo(24 + s * 8, 180, 16 + s * 8, 250); x.stroke(); }
        // la otra orilla (césped)
        x.fillStyle = "#82c91e"; x.fillRect(0, 210, W, 110);
        x.fillStyle = "#94d82d"; for (var g = 0; g < 60; g++) { x.beginPath(); x.moveTo(g * 22, 320); x.lineTo(g * 22 + 6, 300 - (g % 4) * 4); x.lineTo(g * 22 + 12, 320); x.fill(); }
        // el agua
        x.fillStyle = degradado(x, 0, 316, 0, 620, [[0, "#3bc9db"], [1, "#0b7285"]]); x.fillRect(0, 316, W, 304);
        x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 2; for (var w = 0; w < 10; w++) { x.beginPath(); x.moveTo(0, 340 + w * 28); x.bezierCurveTo(300, 330 + w * 28, 900, 352 + w * 28, W, 340 + w * 28); x.stroke(); }
        x.fillStyle = "rgba(255,243,191,0.35)"; x.beginPath(); x.ellipse(560, 360, 60, 10, 0, 0, 6.3); x.fill();
        // juncos
        [[40, 620, 120, -10], [70, 620, 90, 8], [1250, 330, 110, -8], [1222, 330, 80, 6], [200, 330, 70, 5]].forEach(function (j) { junco(x, j[0], j[1], j[2], j[3]); });
        // orilla de piedras donde empieza Esponjín
        x.fillStyle = "#a9805a"; x.fillRect(0, 612, W, H - 612);
        x.fillStyle = "#ced4da"; var rr = azar(9);
        for (var p = 0; p < 40; p++) { x.beginPath(); x.ellipse(rr() * W, 618 + rr() * 100, 18 + rr() * 22, 10 + rr() * 8, 0, 0, 6.3); x.fill(); }
        x.fillStyle = "#adb5bd"; x.beginPath(); x.ellipse(K.inicio.x, K.inicio.y + 30, 70, 18, 0, 0, 6.3); x.fill();
        // muelle del modelo
        x.fillStyle = "#8a5a2b"; x.fillRect(1010, K.modelo.y + 46, 270, 22);
        x.fillStyle = "#a87442"; for (var t = 1010; t < W; t += 34) x.fillRect(t, K.modelo.y + 46, 30, 20);
        x.fillStyle = "#6b3416"; [1030, 1130, 1240].forEach(function (px) { x.fillRect(px - 6, K.modelo.y + 66, 12, 110); });
        x.fillStyle = "#fff"; x.font = "bold 14px Fredoka, Arial"; x.textAlign = "center"; x.fillText("MODELO", K.modelo.x, K.modelo.y + 62);
        marcoMonitor(x, K.monitor, 0);
        vineta(x, 0.22);
        return c;
    }

    // ------------------------------------------------------------------ la escena

    function Escena() { Phaser.Scene.call(this, { key: "textura-porosa" }); }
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
            stroke: borde || "#1864ab", strokeThickness: Math.max(3, Math.round(tam / 6))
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

        this.lienzoTex("fondo-burbujas", fondoBurbujas());
        this.lienzoTex("fondo-columpio", fondoColumpio());
        this.lienzoTex("fondo-ducha", fondoDucha());
        this.lienzoTex("fondo-estanque", fondoEstanque());
        this.cameras.main.setBounds(0, 0, W, H);
        this.fondo = this.add.image(0, 0, "fondo-burbujas").setOrigin(0, 0).setDepth(0);
        this.gAmb = this.add.graphics().setDepth(1);
        this.amb = {};
        this.gBase = this.add.graphics().setDepth(4);
        this.gObj = this.add.graphics().setDepth(26);
        this.gFx = this.add.graphics().setDepth(45);
        this.gTop = this.add.graphics().setDepth(70);
        // pompitas que suben por todo el taller (el fondo vivo común)
        this.motas = [];
        for (var i = 0; i < 16; i++) this.motas.push({ im: this.img("burbuja", Math.random() * W, 80 + Math.random() * 520, 0.25 + Math.random() * 0.35).setDepth(3).setAlpha(0.35).setTint(ESPUMA[i % ESPUMA.length]), v: 8 + Math.random() * 14, f: Math.random() * 6 });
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
        // en el columpio también se suelta el cubo con la barra espaciadora; en la ducha la tina va con ← →
        window.addEventListener("keydown", function (ev) {
            if (!self.entradaOn || self.pausado) return;
            if (self.mec === "columpio" && (ev.key === " " || ev.key === "ArrowDown")) { ev.preventDefault(); if (!ev.repeat) self.soltarCubo(false); }
            else if (self.mec === "ducha" && (ev.key === "ArrowLeft" || ev.key === "ArrowRight")) { ev.preventDefault(); self.M.dirTecla = ev.key === "ArrowLeft" ? -1 : 1; self.tQuieto = 0; }
        });
        window.addEventListener("keyup", function (ev) { if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && self.M) self.M.dirTecla = 0; });

        if (espera) { var r = espera; espera = null; r(true); }
    };

    // ------------------------------------------------------------------ Esponjín

    P.ponerMota = function (p, s) { this.mota.setPosition(p.x, p.y).setScale((s || 0.5) / kz("mota")).setVisible(true).setAngle(0); this.motaBase = { x: p.x, y: p.y, s: s || 0.5 }; };
    P.motaMira = function (x) { if (this.mota.visible) this.mota.setFlipX(x < this.mota.x); };
    P.motaSalta = function (n) {
        if (!this.mota.visible) return Promise.resolve();
        var y0 = this.motaBase.y;
        sonar("chispa");
        this.chispas(this.mota.x, y0 - 70, 6, "burbuja", ESPUMA, { vel: 90, g: 60, vida: 1, s: 0.35 });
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
    /** Las partículas del material de un objeto: pompas (poroso), astillas (rígido), granos (áspero), destellos (liso)
     *  o pelusitas (ligero). */
    P.particulas = function (id, x, y, n, fuerza) {
        var g = gVis(id), k = fuerza || 1;
        if (g === "poroso") { this.chispas(x, y, n, "burbuja", ESPUMA, { vel: 80 * k, g: -60, vida: 1.1, s: 0.4, giro: 0 }); this.chispas(x, y, Math.ceil(n / 3), "gota", AGUA, { vel: 90 * k, g: 300, vida: 0.6, s: 0.25, ang: Math.PI / 2, abre: 2 }); }
        else if (g === "rigido") this.chispas(x, y, n, "astilla", MADERA, { vel: 130 * k, g: 360, vida: 0.6, s: 0.6 });
        else if (g === "rasposo") this.chispas(x, y, n, "grano", YUTE, { vel: 150 * k, g: 320, vida: 0.7, s: 0.9 });
        else if (g === "ligero") this.chispas(x, y, n, "pelusa", PLUMAS, { vel: 60 * k, g: -10, vida: 1.3, s: 0.4, giro: 3 });
        else this.chispas(x, y, Math.ceil(n / 2), "chispa", [0xffffff, 0xe7f5ff, 0xfff3bf], { vel: 110 * k, g: 0, vida: 0.5, s: 0.36, add: true });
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
        var self = this, c = o.cont, x = c.x, y = c.y, s = c.scaleX, g = gVis(o.id), f = ficha(o.id);
        if (!mudo) sonar(f.sonido || grupo(o.id).sonido || "aparece");
        if (g === "poroso") {
            // se aprieta y rebota: blando y vuelve a su forma
            this.particulas(o.id, x, y - 30, 5);
            return this.tw({ targets: c, scaleY: s * 0.76, scaleX: s * 1.12, y: y + 10, duration: 150, yoyo: true, ease: "Sine.easeOut" }).then(function () { c.setScale(s); c.y = y; return self; });
        }
        if (g === "rigido") {
            // duro: un saltito seco, sin deformarse
            this.particulas(o.id, x, y + 30, 4);
            return this.tw({ targets: c, y: y - 12, duration: 90, yoyo: true }).then(function () { c.y = y; return self; });
        }
        if (g === "ligero") {
            // liviano: flota un poquito y se mece
            this.particulas(o.id, x, y, 5);
            return this.tw({ targets: c, y: y - 26, angle: 8, duration: 360, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.y = y; c.setAngle(0); return self; });
        }
        if (g === "pulido") {
            this.barrerBrillo(x, y, 50);
            this.particulas(o.id, x + 20, y - 30, 5);
            return this.tw({ targets: c, y: y - 10, duration: 90, yoyo: true }).then(function () { c.y = y; return self; });
        }
        this.particulas(o.id, x, y + 10, 10);
        return this.tw({ targets: c, angle: 4, duration: 45, yoyo: true, repeat: 4 }).then(function () { c.setAngle(0); return self; });
    };
    /** Animación de error del grupo del objeto elegido (quien llama lo devuelve a su sitio). */
    P.errorAnim = function (o) {
        var self = this, c = o.cont, x0 = c.x, y0 = c.y, g = gVis(o.id);
        if (g === "rigido") {
            sonar("toc"); setTimeout(function () { sonar("toc"); }, 180);
            this.particulas(o.id, x0, y0 + 20, 8, 1.2);
            return this.sacudir(c, 360, 5);
        }
        if (g === "ligero") {
            sonar("pluma");
            this.particulas(o.id, x0, y0, 8, 1.2);
            return this.tw({ targets: c, y: y0 - 50, x: x0 + 20, angle: -12, duration: 420, yoyo: true, ease: "Sine.easeInOut" }).then(function () { c.setPosition(x0, y0).setAngle(0); });
        }
        if (g === "pulido") { sonar("tap"); return this.explorar(o, true); }
        if (g === "poroso") return this.explorar(o, true);
        sonar("rasc");
        this.particulas(o.id, x0, y0 + 10, 12, 1.2);
        return this.sacudir(c, 420, 4);
    };
    /** Pista amable: el modelo se aprieta un poco, sin señalar ninguna opción. */
    P.puff = function (o) { this.explorar(o, false); };
    /** Insignia (pompa con esponjita) que vuela al contador o a (tx, ty). */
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
    /** La pareja se une (¡Squeeze-bounce!): los dos se juntan en (x, y) y se aprietan y rebotan a la vez, tres veces, al
     *  ritmo de una pulsación azul; salen pompas y gotitas; luego la insignia. */
    P.unir = function (mod, o, x, y, demo, destino) {
        var self = this, sm = mod.cont.scaleX, so = o.cont.scaleX;
        this.M.verde = 1;
        sonar("deslizar");
        return Promise.all([
            this.tw({ targets: mod.cont, x: x - 54, y: y, duration: 600, ease: "Sine.easeInOut" }),
            this.tw({ targets: o.cont, x: x + 54, y: y, duration: 600, ease: "Sine.easeInOut" })
        ]).then(function () {
            sonar("luzVerde");
            sonar("squeezeBounce");
            var g = self.cosa(self.add.graphics().setDepth(57));
            var pulso = 0;
            return self.anim(1500, function (t) {
                // tres apretones con rebote: el valor baja rápido y vuelve con un poquito de sobresalto
                var u = frac(t * 3), ap = u < 0.35 ? Math.sin(u / 0.35 * Math.PI / 2) : Math.cos((u - 0.35) / 0.65 * Math.PI * 1.5) * Math.exp(-(u - 0.35) * 4);
                [[mod.cont, sm], [o.cont, so]].forEach(function (par) { par[0].scaleY = par[1] * (1 - 0.28 * ap); par[0].scaleX = par[1] * (1 + 0.14 * ap); par[0].y = y + 0.28 * ap * 60 * par[1]; });
                var n = Math.floor(t * 3);
                if (n > pulso - 1 && n < 3 && u < 0.08) { pulso = n + 1; self.onda(x, y, AZUL, 2.2); self.destello(0xd0ebff, 0.22); self.chispas(x, y - 30, 8, "burbuja", ESPUMA, { vel: 160, g: -80, vida: 1.2, s: 0.5, giro: 0 }); self.chispas(x, y, 5, "gota", AGUA, { vel: 140, g: 320, vida: 0.7, s: 0.3 }); }
                g.clear();
                var r = 70 + u * 120;
                g.lineStyle(10 * (1 - u), AZUL, 0.6 * (1 - u)); g.strokeCircle(x, y, r);
                g.fillStyle(AZUL, 0.12 * (1 - u)); g.fillCircle(x, y, r);
            }, "Linear").then(function () {
                g.destroy(); mod.cont.setScale(sm); o.cont.setScale(so);
                return self.tw({ targets: [mod.cont, o.cont], scale: 0.02, alpha: 0, x: x, duration: 380 });
            });
        }).then(function () {
            if (demo) return self.insigniaPractica(x, y - 60);
            return self.insignia(x, y - 60, destino && destino.x, destino && destino.y);
        });
    };

    // ------------------------------------------------------------------ resultado y lámpara

    function demoOk(o) { var d = S.cfg.demo || {}; return grupoVis(o.id) === grupoVis(d.modelo || "cuchara"); }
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
    // ------------------------------------------------------------------ la prensa (los cuatro niveles)

    /** La prensa baja sobre el objeto y lo aprieta: lo poroso se hunde y vuelve con un rebote; lo duro casi no cede y
     *  tiembla. Suena el material. */
    P.prensar = function (o, corta) {
        var self = this, M = this.M, c = o.cont, x = c.x, y = c.y, s = c.scaleX, g = gVis(o.id), blando = g === "poroso";
        var arriba = y - 84 * s, techo = Math.max(arriba - 150, M.techoPrensa || 0), k = blando ? 0.32 : 0.035;
        M.prensa = { x: x, techo: techo, y: techo, ancho: 230 * s };
        sonar("servo");
        return this.anim(corta ? 260 : 340, function (t) { M.prensa.y = lerp(techo, arriba, t); }, "Sine.easeIn").then(function () {
            sonar(blando ? "squish" : (ficha(o.id).sonido || "toc"));
            return self.anim(corta ? 300 : 380, function (t) { var sy = s * (1 - k * t); c.scaleY = sy; c.scaleX = s * (1 + k * 0.45 * t); c.y = y + (s - sy) * 81; M.prensa.y = c.y - 84 * sy; }, "Sine.easeOut");
        }).then(function () {
            if (blando) self.particulas(o.id, x, y - 20, 6);
            else { self.particulas(o.id, x, arriba, 4); self.sacudir(c, 200, 3); }
            return self.anim(blando ? 520 : 260, function (t) {
                var u = blando ? 1 - Math.cos(t * Math.PI * 2.5) * Math.exp(-t * 3.5) : t, sy = s * (1 - k * (1 - u));
                c.scaleY = sy; c.scaleX = s * (1 + k * 0.45 * (1 - u)); c.y = y + (s - sy) * 81; M.prensa.y = Math.min(c.y - 84 * sy, lerp(arriba, techo, t));
            }, "Linear");
        }).then(function () {
            c.setScale(s); c.y = y;
            var y0 = M.prensa ? M.prensa.y : arriba;
            return self.anim(240, function (t) { if (M.prensa) M.prensa.y = lerp(y0, techo, t); });
        }).then(function () { M.prensa = null; });
    };
    /** Dibuja la prensa (vástago y cabezal azul con brillo). */
    P.pintarPrensa = function (g) {
        var p = this.M.prensa;
        if (!p) return;
        g.fillStyle(0x868e96, 1); g.fillRect(p.x - 7, p.techo - 30, 14, p.y - p.techo + 16);
        g.fillStyle(0x495057, 1); g.fillRoundedRect(p.x - 34, p.techo - 44, 68, 22, 8);
        g.fillStyle(AZUL, 1); g.fillRoundedRect(p.x - p.ancho / 2, p.y - 22, p.ancho, 22, 8);
        g.fillStyle(0xffffff, 0.45); g.fillRoundedRect(p.x - p.ancho / 2 + 8, p.y - 18, p.ancho - 16, 5, 3);
    };
    /** Analiza en el lugar: el monitor dibuja la onda mientras la prensa aprieta. */
    P.analizarPrensa = function (o, ms) { return Promise.all([this.analizar(o, ms || 1300), this.prensar(o)]); };
    /** Vuelo en arco de un objeto. */
    P.volar = function (o, x1, y1, ms, alto, s1) {
        var c = o.cont, x0 = c.x, y0 = c.y, s0 = c.scaleX;
        return this.anim(ms || 600, function (t) { c.x = lerp(x0, x1, t); c.y = lerp(y0, y1, t) - Math.sin(t * Math.PI) * (alto == null ? 120 : alto); if (s1 != null) c.setScale(lerp(s0, s1, t)); }, "Sine.easeInOut");
    };

    // ------------------------------------------------------------------ monitor de rebotes (los cuatro niveles)

    /** Altura (−1..1) de la onda de un grupo en u (0..1) y tiempo t. */
    function ondaY(tipo, u, t) {
        switch (tipo) {
            case "rebote": { var v = frac(u * 3 - t * 0.6); return v < 0.3 ? -Math.sin(v / 0.3 * Math.PI) * 0.75 : Math.sin((v - 0.3) / 0.7 * Math.PI * 2) * 0.35 * Math.exp(-(v - 0.3) * 3); }
            case "escalones": { var q = u * 8 + t * 0.4, m = Math.floor(q); return (ruido(m) > 0 ? 0.35 : -0.2) + 0.02 * Math.sin(u * 50); }
            case "crestas": {
                var w = u * 13 + t * 0.6, n = Math.floor(w), f = frac(w), diente = f < 0.45 ? f / 0.45 : (1 - f) / 0.55;
                return (diente * 2 - 1) * (0.5 + 0.38 * Math.abs(Math.sin(n * 2.3)));
            }
            case "pulida": { var c = frac(t * 0.35) * 1.4 - 0.2; return 0.02 * Math.sin(u * 30) + Math.exp(-Math.pow(u - c, 2) * 500) * 0.6; }
            case "pluma": return Math.sin(u * 22 + t * 4) * 0.12 * (0.5 + 0.5 * Math.sin(u * 3 + t)) + Math.sin(u * 4 - t) * 0.1;
            default: return 0;
        }
    }
    /** Pantalla del monitor: modelo arriba, objeto abajo; con el acierto las dos ondas fluyen juntas en verde. */
    P.pintarMonitor = function (m) {
        var M = this.M, b = this.gBase, f = this.gFx, t = this.t, ver = M.verde || 0;
        b.fillStyle(0x0b1d3a, 1); b.fillRoundedRect(m.x, m.y, m.w, m.h, 10);
        b.lineStyle(1, CELESTE, 0.22);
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
        if (M.ondaM) canal(M.ondaM, y1 + (ver ? m.h * 0.08 : 0), ver ? VERDE : 0xd0ebff, 1);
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
    // ================================================================== NIVEL 1: El Escáner de Esponjas (reventar 3 pompas; el reto original)

    P.montarBurbujas = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, placaB: null, insignias: 0, actual: null, ayudaPompa: 0, prensa: null, techoPrensa: 280 };
        this.ponerMota(L.burbujas.mota, 0.46);
    };
    function nuevasPompas() { return [{ vivo: true, s: 1 }, { vivo: true, s: 1 }, { vivo: true, s: 1 }]; }
    function posPompa(o, k, t) { var E = L.burbujas, d = E.pompas[k]; return { x: o.x0 + d[0] + Math.sin(t * 2 + k + o.k) * 3, y: o.y0 + d[1] + Math.cos(t * 1.7 + k * 2 + o.k) * 4 }; }
    P.ponerBurbujas = function (r) {
        var self = this, E = L.burbujas, M = this.M;
        M.ondaO = null; M.verde = 0; M.placaB = null; M.actual = null;
        var mod = this.crearObj(r.modelo, E.placaA.x, E.placaA.y, E.escalaPlaca); mod.modelo = true; M.modelo = mod;
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, E.bandeja[k], E.bandejaY, E.escala); o.bandeja = true; o.k = k; o.pompas = nuevasPompas(); return o; });
        return this.entranObjs([mod]).then(function () { return self.escanearModelo(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** La prensa del arco aprieta el modelo y el monitor dibuja su onda. */
    P.escanearModelo = function (mod, corta) {
        this.M.ondaM = ondaDe(mod.id);
        sonar("escaneo");
        return this.prensar(mod, corta);
    };
    P.regenerar = function (o) {
        if (!o || !o.pompas) return;
        o.pompas.forEach(function (p) { if (!p.vivo) { p.vivo = true; p.s = 0; } });
        sonar("aparece");
    };
    /** Revienta la pompa más cercana a (x, y); devuelve true si reventó alguna. */
    P.reventar = function (x, y, demo) {
        var self = this, M = this.M, E = L.burbujas, mejor = null, d0 = E.radioPompa + 14;
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.bandeja || o.hecho || !o.pompas) return;
            o.pompas.forEach(function (p, k) { if (!p.vivo || p.s < 0.6) return; var q = posPompa(o, k, self.t), d = dist(x, y, q.x, q.y); if (d < d0) { d0 = d; mejor = { o: o, k: k, q: q }; } });
        });
        if (!mejor) return false;
        var o = mejor.o;
        if (M.actual && M.actual !== o) this.regenerar(M.actual);
        M.actual = o;
        o.pompas[mejor.k].vivo = false;
        sonar("pompa");
        this.chispas(mejor.q.x, mejor.q.y, 7, "gota", [0xffffff, 0xc3fae8, 0xa5d8ff], { vel: 140, g: 200, vida: 0.5, s: 0.25 });
        this.onda(mejor.q.x, mejor.q.y, 0xffffff, 0.6);
        o.ola = 0.6;
        if (o.pompas.every(function (p) { return !p.vivo; })) { M.actual = null; this.jugadaBurbujas(o, demo); }
        return true;
    };
    GESTOS.burbujas = {
        bajar: function (x, y, p) { p.revento = this.reventar(x, y, p.demo); },
        subir: function (x, y, p) {
            if (p.revento || p.mov > 14) return;
            var t = this.objEn(x, y, 80, function (k) { return k.bandeja; });
            if (t) return this.explorar(t);
        }
    };
    P.aBandeja = function (o) {
        sonar("regreso");
        return this.tw({ targets: o.cont, x: o.x0, y: o.y0, scale: o.s, angle: 0, duration: 380, ease: "Back.easeOut" }).then(function () { o.cont.setDepth(30); o.bandeja = true; });
    };
    P.jugadaBurbujas = function (o, demo) {
        var self = this, M = this.M, E = L.burbujas, mod = M.modelo;
        this.ocupado = true; o.bandeja = false; M.placaB = o;
        o.cont.setDepth(40);
        sonar("aparece");
        // sube dentro de una pompa grande hasta la placa del escáner
        var burbujaG = this.cosa(this.img("burbuja", o.cont.x, o.cont.y, 2.6).setDepth(41).setAlpha(0.8));
        var x0 = o.cont.x, y0 = o.cont.y;
        return this.anim(700, function (t) {
            o.cont.x = lerp(x0, E.placaB.x, t); o.cont.y = lerp(y0, E.placaB.y, t) - Math.sin(t * Math.PI) * 140; o.cont.setScale(lerp(E.escala, E.escalaPlaca, t));
            burbujaG.setPosition(o.cont.x, o.cont.y);
        }, "Sine.easeInOut").then(function () {
            sonar("pompa"); self.chispas(o.cont.x, o.cont.y, 10, "gota", [0xffffff, 0xc3fae8], { vel: 180, g: 260, vida: 0.6, s: 0.3 });
            burbujaG.destroy();
            return self.analizarPrensa(o, 1300);
        }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                var k = Math.min(3, S.parejas[S.a].length), fr = E.insignias[demo ? 0 : k];
                return self.unir(mod, o, 641, 312, demo, demo ? null : fr).then(function () { if (!demo) M.insignias = k + 1; });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(400); }).then(function () {
                    M.placaB = null;
                    return self.aBandeja(o);
                }).then(function () { o.pompas = nuevasPompas(); o.pompas.forEach(function (p) { p.s = 0; }); });
            });
        });
    };
    P.salidaBurbujas = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.pompas = null; return self.tw({ targets: o.cont, y: o.cont.y + 50, alpha: 0, duration: 380 }); }));
    };
    P.dibujarBurbujas = function (dt) {
        var M = this.M, E = L.burbujas, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(E.monitor);
        [E.placaA, E.placaB].forEach(function (pl, k) {
            b.fillStyle(0x000000, 0.14); b.fillEllipse(pl.x, pl.y + 78, 170, 30);
            b.fillStyle(0xe6fcf5, 0.95); b.fillEllipse(pl.x, pl.y + 64, 164, 40);
            b.lineStyle(4, k && M.placaB ? DORADO : 0x0ca678, 1); b.strokeEllipse(pl.x, pl.y + 64, 164, 40);
            b.fillStyle(0xffffff, 0.6); b.fillEllipse(pl.x - 30, pl.y + 58, 60, 10);
        });
        if (!M.placaB && !this.ocupado) {
            var pB = E.placaB, lat = 1 + Math.sin(t * 4) * 0.08;
            f.lineStyle(4, 0x20c997, 0.6); f.strokeCircle(pB.x, pB.y, 58 * lat);
            if (!this.q) this.q = this.cosa(this.texto(pB.x, pB.y, "?", 54, "#e6fcf5", "#087f5b").setDepth(28));
            this.q.setVisible(true).setScale(lat);
        } else if (this.q) this.q.setVisible(false);
        // el arco del escáner (de él cuelga la prensa)
        var ax0 = E.arco.x0, ax1 = E.arco.x1, ay = E.arco.y;
        g.fillStyle(0x495057, 1); g.fillRoundedRect(ax0 - 20, ay - 22, ax1 - ax0 + 40, 26, 12);
        g.fillStyle(0x868e96, 1); g.fillRoundedRect(ax0 - 14, ay - 18, ax1 - ax0 + 28, 8, 4);
        this.pintarPrensa(top);
        pintaLampara(g, f, E.lampara.x, E.lampara.y - 10, M, t);
        // insignias de la repisa: una pompa se llena por acierto
        E.insignias.forEach(function (pr, k) {
            var lleno = k < (M.insignias || 0);
            g.lineStyle(3, lleno ? 0x0ca678 : 0x868e96, 1); g.fillStyle(lleno ? 0xc3fae8 : 0x495057, lleno ? 0.9 : 0.4);
            g.fillCircle(pr.x, pr.y, 30); g.strokeCircle(pr.x, pr.y, 30);
            if (lleno) { g.fillStyle(0xffe066, 1); g.fillRoundedRect(pr.x - 16, pr.y - 10, 32, 22, 6); f.fillStyle(VERDE, 0.12 + 0.06 * Math.sin(t * 3 + k)); f.fillCircle(pr.x, pr.y, 46); }
        });
        // las pompas de cada objeto de la bandeja
        M.ayudaPompa = Math.max(0, (M.ayudaPompa || 0) - dt);
        var rp = E.radioPompa;
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.bandeja || !o.pompas || o.hecho) return;
            var actual = M.actual === o;
            o.pompas.forEach(function (p, k) {
                if (!p.vivo) { var q0 = posPompa(o, k, t); f.lineStyle(2, 0xffffff, 0.25); f.strokeCircle(q0.x, q0.y, 6); return; }
                p.s = Math.min(1, p.s + dt * 2.5);
                var q = posPompa(o, k, t), r = rp * p.s * (1 + (M.ayudaPompa > 0 ? 0.15 * Math.sin(t * 8 + k) : 0));
                f.fillStyle(0xffffff, 0.16); f.fillCircle(q.x, q.y, r);
                f.lineStyle(3, actual ? 0xffe066 : 0xffffff, 0.9); f.strokeCircle(q.x, q.y, r);
                f.lineStyle(4, 0xffffff, 0.9); f.beginPath(); f.arc(q.x, q.y, r * 0.62, 3.7, 4.6); f.strokePath();
                f.fillStyle([0xf783ac, 0x74c0fc, 0x69db7c][k], 0.25); f.fillCircle(q.x + r * 0.3, q.y + r * 0.3, r * 0.25);
            });
        });
        var hv = this.hover;
        if (hv && hv.vivo && hv.bandeja && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.7); f.strokeCircle(hv.cont.x, hv.cont.y, 66); }
        void self;
    };

    // ================================================================== NIVEL 2: El Cubo Columpio (tocar en el momento justo)

    P.montarColumpio = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, fase: -Math.PI / 2, baja: 0, lleva: null, prensa: null, ayudaToque: 0, chapo: [] };
        this.ponerMota(L.columpio.mota, 0.36);
    };
    /** Posición del cubo según la fase del columpio (y cuánto ha bajado la cuerda). */
    P.cubo = function () {
        var K = L.columpio, M = this.M, x = K.pivote.x + K.amp * Math.sin(M.fase), dx = x - K.pivote.x;
        var y0 = K.pivote.y + Math.sqrt(K.largo * K.largo - dx * dx), yb = K.objY - 74;
        return { x: x, y: lerp(y0, yb, M.baja || 0), yCol: y0 };
    };
    P.ponerColumpio = function (r) {
        var self = this, K = L.columpio, M = this.M;
        M.ondaO = null; M.verde = 0; M.lleva = null; M.baja = 0;
        var mod = this.crearObj(r.modelo, K.modelo.x, K.modelo.y, 0.38); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, K.flotadores[k], K.objY, K.escala); o.flota = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.prensar(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    GESTOS.columpio = {
        bajar: function (x, y, p) { if (!this.ocupado) this.soltarCubo(p.demo); }
    };
    /** El cubo baja: si debajo hay un objeto, lo pesca y lo lleva al modelo; si no, chapotea y vuelve a subir. */
    P.soltarCubo = function (demo) {
        var self = this, M = this.M, K = L.columpio;
        if (this.mec !== "columpio" || this.ocupado || (!this.entradaOn && !demo)) return Promise.resolve();
        var cb0 = this.cubo(), o = this.objs.filter(function (k) { return k.vivo && k.flota && !k.hecho && Math.abs(k.x0 - cb0.x) < K.ventana; })[0];
        this.ocupado = true;
        sonar("soltar");
        return this.anim(420, function (t) { M.baja = t; }, "Sine.easeIn").then(function () {
            var c = self.cubo();
            if (!o) {
                sonar("chapuzon");
                M.chapo.push({ x: c.x, y: K.objY + 10, t: 0 });
                self.chispas(c.x, K.objY, 10, "gota", AGUA, { vel: 200, g: 500, vida: 0.7, s: 0.35, ang: -Math.PI / 2, abre: 1.6 });
                return self.anim(480, function (t) { M.baja = 1 - t; }, "Sine.easeOut").then(function () { self.ocupado = false; });
            }
            sonar("agarrar");
            o.flota = false; M.lleva = o; o.cont.setDepth(40);
            self.chispas(o.cont.x, K.objY + 20, 8, "gota", AGUA, { vel: 160, g: 500, vida: 0.6, s: 0.3, ang: -Math.PI / 2, abre: 1.4 });
            return self.anim(520, function (t) { M.baja = 1 - t; }, "Sine.easeOut").then(function () {
                M.lleva = null;
                sonar("deslizar");
                return self.volar(o, K.comparar.x, K.comparar.y, 700, 120, 0.38);
            }).then(function () { return self.analizarPrensa(o, 1200); }).then(function () {
                return self.cerrarJugada(o, demo, function () {
                    return self.unir(M.modelo, o, 1100, 380, demo);
                }, function () {
                    return self.errorAnim(o).then(function () { return sleep(250); }).then(function () {
                        sonar("regreso");
                        return self.volar(o, o.x0, o.y0, 700, 160, K.escala);
                    }).then(function () { sonar("chapuzon"); M.chapo.push({ x: o.x0, y: K.objY + 10, t: 0 }); o.cont.setDepth(30).setAngle(0); o.flota = true; });
                });
            });
        });
    };
    P.salidaColumpio = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.lleva = null;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.flota = false; return self.tw({ targets: o.cont, y: o.cont.y + 60, alpha: 0, duration: 420 }); }));
    };
    P.dibujarColumpio = function (dt) {
        var M = this.M, K = L.columpio, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(K.monitor);
        // el columpio avanza mientras no hay jugada (la demo también lo mueve)
        if (!this.ocupado && (this.entradaOn || M.demoOn)) {
            var antes = Math.sin(M.fase);
            M.fase += dt * Math.PI * 2 / K.periodo;
            if ((antes < 0) !== (Math.sin(M.fase) < 0)) sonar("columpio");
        }
        var cb = this.cubo();
        // flotadores y objetos que se mecen en el agua
        this.objs.forEach(function (o) {
            if (!o.vivo || o.modelo || o.k == null) return;
            if (o.flota && !self.ocupado) o.cont.y = o.y0 + Math.sin(t * 2 + o.k) * 4;
            if (!o.flota && o !== M.lleva) return;
            var x = o.flota ? o.cont.x : o.x0, y = K.objY + 40 + Math.sin(t * 2 + o.k) * 4;
            b.fillStyle(0x1864ab, 0.35); b.fillEllipse(x, y + 10, 140, 26);
            b.lineStyle(16, [0xff6b6b, 0xffd43b, 0x69db7c, 0xf783ac, 0x4dabf7][o.k % 5], 1); b.strokeEllipse(x, y, 112, 30);
            b.lineStyle(4, 0xffffff, 0.8); b.strokeEllipse(x, y - 2, 112, 26);
        });
        // las salpicaduras del agua
        for (var i = M.chapo.length - 1; i >= 0; i--) { var ch = M.chapo[i]; ch.t += dt; if (ch.t > 0.9) { M.chapo.splice(i, 1); continue; } b.lineStyle(4, 0xffffff, 0.8 * (1 - ch.t / 0.9)); b.strokeEllipse(ch.x, ch.y, 60 + ch.t * 160, 14 + ch.t * 30); }
        // la cuerda y el cubo de playa
        var piv = K.pivote;
        g.lineStyle(5, 0x8a5a2b, 1); g.lineBetween(piv.x, piv.y, cb.x, cb.y - 40);
        if (M.lleva && M.lleva.vivo) { M.lleva.cont.x = cb.x; M.lleva.cont.y = cb.y - 6; }
        top.fillStyle(0xfa5252, 1); top.fillPoints([{ x: cb.x - 44, y: cb.y - 34 }, { x: cb.x + 44, y: cb.y - 34 }, { x: cb.x + 34, y: cb.y + 30 }, { x: cb.x - 34, y: cb.y + 30 }], true);
        top.fillStyle(0xffd43b, 1); top.fillRect(cb.x - 40, cb.y - 10, 80, 10);
        top.fillStyle(0xc92a2a, 1); top.fillEllipse(cb.x, cb.y - 34, 88, 14);
        top.lineStyle(4, 0x495057, 1); top.beginPath(); top.arc(cb.x, cb.y - 34, 46, Math.PI, 0); top.strokePath();
        // guía punteada bajo el cubo y aro sobre el objeto que pescaría
        if (!this.ocupado) {
            var sobre = this.objs.filter(function (q) { return q.vivo && q.flota && Math.abs(q.x0 - cb.x) < K.ventana; })[0];
            for (var yy = cb.y + 40; yy < K.objY - 50; yy += 18) { b.fillStyle(sobre ? 0xffe066 : 0xffffff, sobre ? 0.85 : 0.4); b.fillCircle(cb.x, yy, 3); }
            if (sobre) { f.lineStyle(5, 0xffe066, 0.7 + 0.3 * Math.sin(t * 8)); f.strokeCircle(sobre.cont.x, sobre.cont.y, 62); }
        }
        // ayuda: una manita que dice «¡toca!»
        M.ayudaToque = Math.max(0, (M.ayudaToque || 0) - dt);
        if (M.ayudaToque > 0) { var hx = cb.x + 70, hy = cb.y - 50 + Math.sin(t * 8) * 6; top.fillStyle(0xffffff, 0.9); top.fillCircle(hx, hy, 22); top.lineStyle(4, 0xffe066, 1); top.strokeCircle(hx, hy, 30 + Math.sin(t * 8) * 4); }
        this.pintarPrensa(top);
        pintaLampara(g, f, K.lampara.x, K.lampara.y, M, t);
        // aciertos: estrellas en la torre del salvavidas
        var n = S.parejas[S.a] ? S.parejas[S.a].length : 0;
        for (var s = 0; s < 4; s++) { g.fillStyle(s < n ? DORADO : 0xdee2e6, 1); g.fillCircle(K.modelo.x - 54 + s * 36, K.modelo.y + 140, 9); }
    };

    // ================================================================== NIVEL 3: La Ducha de Burbujas (atrapar con la tina)

    P.montarDucha = function () {
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, tinaX: L.ducha.tina.x1, cola: [], tSig: 0.6, cae: null, prensa: null, ayudaTina: 0, dirTecla: 0, chapo: [], techoPrensa: 170 };
        this.ponerMota(L.ducha.mota, 0.36);
    };
    P.ponerDucha = function (r) {
        var self = this, D = L.ducha, M = this.M;
        M.ondaO = null; M.verde = 0; M.cae = null; M.tSig = 0.8;
        var mod = this.crearObj(r.modelo, D.modelo.x, D.modelo.y, 0.38); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, D.boquillas[k], D.esperaY, D.escalaEspera); o.espera = true; o.k = k; return o; });
        M.cola = barajarLista(lista.slice());
        return this.entranObjs([mod]).then(function () { return self.prensar(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    function barajarLista(l) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
    GESTOS.ducha = {
        bajar: function (x, y, p) {
            if (y > 420) { p.tina = true; p.off = this.M.tinaX - x; return; }
            p.toca = this.objEn(x, y, 60, function (k) { return k.espera; });
        },
        mover: function (x, y, p) { var D = L.ducha; if (p.tina && !this.ocupado) { this.M.tinaX = clamp(x + p.off, D.tina.x0, D.tina.x1); this.tQuieto = 0; } },
        subir: function (x, y, p) { if (p.toca && p.mov < 14) return this.explorar(p.toca); }
    };
    /** El objeto cayó en la tina: va a la repisa del modelo, la prensa lo aprieta y se compara. */
    P.atrapar = function (o, demo) {
        var self = this, M = this.M, D = L.ducha;
        this.ocupado = true; o.cae = false; M.cae = null;
        sonar("tina");
        this.chispas(o.cont.x, D.atrapaY, 12, "burbuja", ESPUMA, { vel: 140, g: -40, vida: 1, s: 0.45, giro: 0 });
        return this.tw({ targets: o.cont, y: D.atrapaY + 6, duration: 160, yoyo: true }).then(function () {
            sonar("deslizar");
            return self.volar(o, D.comparar.x, D.comparar.y, 700, 160, 0.38);
        }).then(function () { return self.analizarPrensa(o, 1200); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                return self.unir(M.modelo, o, 1096, 300, demo);
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(250); }).then(function () { return self.aRegadera(o); });
            });
        });
    };
    /** Vuelve flotando en su pompa hasta su regadera y espera otra vez su turno. */
    P.aRegadera = function (o) {
        var D = L.ducha, M = this.M;
        sonar("aparece");
        o.cae = false;
        return this.volar(o, D.boquillas[o.k], D.esperaY, 700, 60, D.escalaEspera).then(function () { o.cont.setAngle(0).setDepth(30); o.espera = true; M.cola.push(o); });
    };
    P.salidaDucha = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0; M.cae = null; M.cola = [];
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.espera = false; o.cae = false; return self.tw({ targets: o.cont, alpha: 0, duration: 420 }); }));
    };
    P.dibujarDucha = function (dt) {
        var M = this.M, D = L.ducha, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(D.monitor);
        var activo = !this.ocupado && (this.entradaOn || M.demoOn);
        if (activo && M.dirTecla) M.tinaX = clamp(M.tinaX + M.dirTecla * 420 * dt, D.tina.x0, D.tina.x1);
        // la ducha suelta un objeto cada vez
        if (activo && !M.cae) {
            M.tSig -= dt;
            if (M.tSig <= 0) {
                var o = null;
                while (M.cola.length && !o) { var q = M.cola.shift(); if (q.vivo && q.espera && !q.hecho) o = q; }
                if (o) { o.espera = false; o.cae = true; o.vy = 40; M.cae = o; o.cont.setDepth(36); this.tw({ targets: o.cont, scale: D.escala, duration: 300 }); sonar("ducha"); this.chispas(o.cont.x, D.esperaY - 30, 5, "gota", AGUA, { vel: 80, g: 400, vida: 0.6, s: 0.3, ang: Math.PI / 2, abre: 0.6 }); }
                M.tSig = 0.7;
            }
        }
        // el que cae
        var c = M.cae;
        if (c && c.vivo && activo) {
            c.vy = Math.min(D.vel, c.vy + 300 * dt);
            c.cont.y += c.vy * dt; c.cont.angle = Math.sin(t * 5 + c.k) * 8;
            if (c.cont.y >= D.atrapaY && c.cont.y - c.vy * dt < D.atrapaY && Math.abs(c.cont.x - M.tinaX) < D.anchoTina) this.atrapar(c, M.demoOn && !this.entradaOn);
            else if (c.cont.y > H + 30) {
                // se cayó al desagüe: sale por la regadera otra vez
                sonar("chapuzon"); M.chapo.push({ x: c.cont.x, y: 690, t: 0 });
                c.cae = false; M.cae = null; c.cont.setPosition(c.x0, D.esperaY).setScale(0.01).setAngle(0).setDepth(30);
                this.tw({ targets: c.cont, scale: D.escalaEspera, duration: 400, ease: "Back.easeOut" });
                c.espera = true; M.cola.push(c);
            }
        }
        // pompas de espera bajo cada regadera
        this.objs.forEach(function (o) {
            if (!o.vivo || !o.espera || o.modelo) return;
            o.cont.y = D.esperaY + Math.sin(t * 2 + o.k) * 4;
            f.fillStyle(0xffffff, 0.14); f.fillCircle(o.cont.x, o.cont.y, 46); f.lineStyle(3, 0xffffff, 0.85); f.strokeCircle(o.cont.x, o.cont.y, 46);
            f.lineStyle(4, 0xffffff, 0.9); f.beginPath(); f.arc(o.cont.x, o.cont.y, 30, 3.7, 4.6); f.strokePath();
        });
        if (M.cae) { var x0 = M.cae.cont.x; f.lineStyle(3, 0xffe066, 0.5); for (var yy = M.cae.cont.y + 50; yy < D.atrapaY; yy += 20) f.fillStyle(0xffe066, 0.6), f.fillCircle(x0, yy, 3); }
        // salpicaduras del desagüe
        for (var i = M.chapo.length - 1; i >= 0; i--) { var ch = M.chapo[i]; ch.t += dt; if (ch.t > 0.9) { M.chapo.splice(i, 1); continue; } b.lineStyle(4, 0xffffff, 0.8 * (1 - ch.t / 0.9)); b.strokeEllipse(ch.x, ch.y, 50 + ch.t * 120, 12 + ch.t * 20); }
        // la tina con patas y espuma (el frente tapa lo que cae dentro)
        var tx = M.tinaX, ty = D.tinaY;
        b.fillStyle(0x000000, 0.15); b.fillEllipse(tx, ty + 58, 260, 24);
        b.fillStyle(0xdee2e6, 1); b.fillEllipse(tx, ty - 40, 240, 40);
        top.fillStyle(0xffffff, 1); top.fillRoundedRect(tx - 120, ty - 40, 240, 86, { tl: 6, tr: 6, bl: 40, br: 40 });
        top.lineStyle(4, 0x1098ad, 1); top.strokeRoundedRect(tx - 120, ty - 40, 240, 86, { tl: 6, tr: 6, bl: 40, br: 40 });
        top.fillStyle(0x1098ad, 1); top.fillCircle(tx - 90, ty + 52, 9); top.fillCircle(tx + 90, ty + 52, 9);
        for (var e = 0; e < 7; e++) { top.fillStyle(0xffffff, 1); top.fillCircle(tx - 96 + e * 32, ty - 42 + Math.sin(t * 3 + e) * 2, 16); top.lineStyle(2, 0xc5f6fa, 1); top.strokeCircle(tx - 96 + e * 32, ty - 42 + Math.sin(t * 3 + e) * 2, 16); }
        // patitos en la tina: uno por acierto
        var n = S.parejas[S.a] ? S.parejas[S.a].length : 0;
        for (var d = 0; d < n; d++) { var px = tx - 60 + d * 40, py = ty - 54 + Math.sin(t * 2 + d) * 2; top.fillStyle(0xffd43b, 1); top.fillEllipse(px, py, 30, 18); top.fillCircle(px + 8, py - 10, 9); top.fillStyle(0xfd7e14, 1); top.fillTriangle(px + 15, py - 11, px + 24, py - 9, px + 15, py - 6); }
        // flechas que invitan a mover la tina
        M.ayudaTina = Math.max(0, (M.ayudaTina || 0) - dt);
        if (!this.ocupado && this.entradaOn) {
            var ax = Math.sin(t * 4) * 6, al = (0.5 + 0.4 * Math.sin(t * 4)) * (M.ayudaTina > 0 ? 1.6 : 1);
            [-1, 1].forEach(function (s) { var x1 = tx + s * 150 + s * ax; top.fillStyle(0xffe066, Math.min(1, al)); top.fillTriangle(x1 + s * 18, ty, x1 - s * 8, ty - 16, x1 - s * 8, ty + 16); });
        }
        this.pintarPrensa(top);
        pintaLampara(g, f, D.lampara.x, D.lampara.y, M, t);
        void self;
    };

    // ================================================================== NIVEL 4: El Estanque de los Nenúfares (camino de toques)

    P.montarEstanque = function () {
        var K = L.estanque;
        this.M = { lamp: null, ondaM: null, ondaO: null, verde: 0, camino: [], saltando: false, prensa: null, ayudaHoja: 0, temblor: {}, flores: 0 };
        this.ponerMota(K.inicio, 0.34);
    };
    function colActual(M) { return M.camino.length ? M.camino[M.camino.length - 1].c : 2; }
    function posHoja(f, c, t) { var K = L.estanque; return { x: K.cols[c] + Math.sin(t * 0.8 + c * 1.3 + f) * 4, y: K.filas[f] + Math.cos(t * 1.1 + c + f * 2) * 3 }; }
    P.ponerEstanque = function (r) {
        var self = this, K = L.estanque, M = this.M;
        M.ondaO = null; M.verde = 0; M.camino = [];
        this.ponerMota(K.inicio, 0.34);
        var mod = this.crearObj(r.modelo, K.modelo.x, K.modelo.y, 0.36); mod.modelo = true; M.modelo = mod;
        M.ondaM = ondaDe(r.modelo);
        var lista = r.opciones.map(function (id, k) { var o = self.crearObj(id, K.cols[k], K.orillaY, K.escala); o.orilla = true; o.k = k; return o; });
        return this.entranObjs([mod]).then(function () { return self.prensar(mod, S.i !== 0); }).then(function () { return self.entranObjs(lista); });
    };
    /** Esponjín salta a (x, y) con una parábola y un aplastón al caer. */
    P.saltarA = function (x, y, ms) {
        var self = this, m = this.mota, x0 = m.x, y0 = m.y, s = this.motaBase.s / kz("mota");
        this.M.saltando = true;
        sonar("salto");
        m.setFlipX(x < x0);
        return this.anim(ms || 360, function (t) { m.x = lerp(x0, x, t); m.y = lerp(y0, y, t) - Math.sin(t * Math.PI) * 70; m.scaleY = s * (1 + 0.12 * Math.sin(t * Math.PI)); m.scaleX = s * (1 - 0.06 * Math.sin(t * Math.PI)); }, "Linear").then(function () {
            self.motaBase.x = x; self.motaBase.y = y;
            self.chispas(x, y, 6, "gota", AGUA, { vel: 100, g: 300, vida: 0.5, s: 0.28, ang: -Math.PI / 2, abre: 2 });
            return self.tw({ targets: m, scaleY: s * 0.78, scaleX: s * 1.15, duration: 90, yoyo: true });
        }).then(function () { m.setScale(s); self.M.saltando = false; });
    };
    /** Vuelve a la orilla de piedras y borra el camino. */
    P.aOrilla = function () {
        var K = L.estanque;
        this.M.camino = [];
        return this.saltarA(K.inicio.x, K.inicio.y, 420);
    };
    P.tocarHoja = function (x, y, demo) {
        var self = this, M = this.M, K = L.estanque, t = this.t, n = M.camino.length;
        if (M.saltando || this.ocupado) return;
        // ¿un nenúfar?
        var mejor = null, d0 = K.radioHoja;
        for (var f = 0; f < 3; f++) for (var c = 0; c < 5; c++) { var q = posHoja(f, c, t), d = dist(x, y, q.x, q.y); if (d < d0) { d0 = d; mejor = { f: f, c: c, q: q }; } }
        if (!mejor) {
            // la orilla de salida: vuelve al principio
            if (y > 600 && n) this.aOrilla();
            return false;
        }
        var ya = M.camino.findIndex(function (h) { return h.f === mejor.f && h.c === mejor.c; });
        if (ya !== -1) { M.camino = M.camino.slice(0, ya + 1); this.saltarA(mejor.q.x, mejor.q.y - 10); return true; }
        if (mejor.f === n && Math.abs(mejor.c - colActual(M)) <= 1) {
            M.camino.push({ f: mejor.f, c: mejor.c });
            this.tQuieto = 0;
            return this.saltarA(mejor.q.x, mejor.q.y - 10).then(function () {
                if (M.camino.length < 3) return;
                var o = self.objs.filter(function (k) { return k.vivo && k.orilla && !k.hecho && k.k === mejor.c; })[0];
                if (o) return self.cruzar(o, demo);
                return self.aOrilla();
            });
        }
        // no está delante: el nenúfar se sacude (no es un error)
        M.temblor[mejor.f + "-" + mejor.c] = 0.5;
        sonar("ups");
        return false;
    };
    GESTOS.estanque = {
        bajar: function (x, y, p) {
            if (y < L.estanque.orillaY + 50) { p.toca = this.objEn(x, y, 70, function (k) { return k.orilla; }); return; }
            p.hoja = this.tocarHoja(x, y, p.demo);
        },
        // el salto (y, con el tercer nenúfar, toda la jugada) se devuelve para que la demo y las pruebas lo esperen
        subir: function (x, y, p) { if (p.toca && p.mov < 14) return this.explorar(p.toca); if (p.hoja && p.hoja.then) return p.hoja; }
    };
    /** Esponjín llegó a la otra orilla: el objeto viaja al muelle, la prensa lo aprieta y se compara. */
    P.cruzar = function (o, demo) {
        var self = this, M = this.M, K = L.estanque;
        this.ocupado = true; o.orilla = false;
        o.cont.setDepth(40);
        sonar("croar");
        return this.saltarA(o.x0, K.orillaY + 50).then(function () {
            sonar("deslizar");
            return self.volar(o, K.comparar.x, K.comparar.y, 800, 160, 0.38);
        }).then(function () { return self.analizarPrensa(o, 1200); }).then(function () {
            return self.cerrarJugada(o, demo, function () {
                return self.unir(M.modelo, o, 1098, 420, demo).then(function () { if (!demo) M.flores = Math.min(4, (M.flores || 0) + 1); return self.aOrilla(); });
            }, function () {
                return self.errorAnim(o).then(function () { return sleep(250); }).then(function () {
                    sonar("regreso");
                    return Promise.all([self.volar(o, o.x0, o.y0, 700, 140, K.escala), self.aOrilla()]);
                }).then(function () { o.cont.setDepth(30).setAngle(0); o.orilla = true; });
            });
        });
    };
    P.salidaEstanque = function () {
        var self = this, M = this.M;
        M.ondaM = null; M.ondaO = null; M.verde = 0;
        sonar("deslizar");
        return Promise.all(this.objs.filter(function (o) { return o.vivo; }).map(function (o) { o.orilla = false; return self.tw({ targets: o.cont, y: o.cont.y - 40, alpha: 0, duration: 420 }); }));
    };
    P.dibujarEstanque = function (dt) {
        var M = this.M, K = L.estanque, b = this.gBase, g = this.gObj, f = this.gFx, top = this.gTop, t = this.t, self = this;
        b.clear(); g.clear(); f.clear(); top.clear();
        this.decor(dt);
        this.pintarMonitor(K.monitor);
        var n = M.camino.length, cc = colActual(M);
        M.ayudaHoja = Math.max(0, (M.ayudaHoja || 0) - dt);
        // el camino hecho: pompitas entre nenúfares
        var prev = { x: K.inicio.x, y: K.inicio.y - 10 };
        M.camino.forEach(function (h) { var q = posHoja(h.f, h.c, t); for (var u = 0.2; u < 0.9; u += 0.2) { f.fillStyle(0xffffff, 0.7); f.fillCircle(lerp(prev.x, q.x, u), lerp(prev.y, q.y, u) - Math.sin(u * Math.PI) * 30, 4); } prev = q; });
        // los nenúfares
        for (var fi = 0; fi < 3; fi++) for (var c = 0; c < 5; c++) {
            var q = posHoja(fi, c, t), key = fi + "-" + c, tem = M.temblor[key] || 0;
            if (tem > 0) { M.temblor[key] = tem - dt; q.x += Math.sin(t * 50) * 6 * tem; }
            var pisada = M.camino.some(function (h) { return h.f === fi && h.c === c; });
            var siguiente = !this.ocupado && fi === n && Math.abs(c - cc) <= 1 && this.entradaOn;
            b.fillStyle(0x0b7285, 0.35); b.fillEllipse(q.x + 4, q.y + 8, 112, 40);
            b.fillStyle(pisada ? 0x51cf66 : 0x37b24d, 1); b.fillEllipse(q.x, q.y, 108, 38);
            b.fillStyle(0x0b7285, 1); b.fillTriangle(q.x, q.y, q.x + 54, q.y - 8, q.x + 50, q.y + 10);
            b.lineStyle(2, 0x2b8a3e, 1); b.lineBetween(q.x, q.y, q.x - 40, q.y - 6); b.lineBetween(q.x, q.y, q.x - 20, q.y + 14); b.lineBetween(q.x, q.y, q.x + 10, q.y - 16);
            if (pisada) { b.fillStyle(0xf783ac, 1); b.fillCircle(q.x - 26, q.y - 4, 8); b.fillStyle(0xffe066, 1); b.fillCircle(q.x - 26, q.y - 4, 3); }
            if (siguiente) { f.lineStyle(4, 0xffe066, (0.4 + 0.4 * Math.sin(t * 5)) * (M.ayudaHoja > 0 ? 1.6 : 1)); f.strokeEllipse(q.x, q.y, 124 + Math.sin(t * 5) * 6, 50); }
        }
        // flores del muelle: una por acierto
        for (var s = 0; s < 4; s++) { var fx = K.modelo.x - 100 + s * 46, fy = K.modelo.y + 44; g.fillStyle(s < (M.flores || 0) ? 0xf783ac : 0xdee2e6, 1); for (var p = 0; p < 5; p++) g.fillCircle(fx + Math.cos(p * 1.26) * 7, fy + Math.sin(p * 1.26) * 7, 5); g.fillStyle(0xffe066, 1); g.fillCircle(fx, fy, 4); }
        this.pintarPrensa(top);
        pintaLampara(g, f, K.lampara.x, K.lampara.y, M, t);
        var hv = this.hover;
        if (hv && hv.vivo && hv.orilla && !this.ocupado && !this.puntero) { f.lineStyle(5, 0xffffff, 0.7); f.strokeCircle(hv.cont.x, hv.cont.y, 58); }
        void self;
    };

    // ================================================================== fondo vivo de cada nivel
    // Capa `gAmb` (detrás del equipo): reacciona al dedo (`A.toque`) y al resultado de cada jugada (`M.lamp`): verde =
    // fiesta, amarillo/naranja = un parpadeo de ese color. `M.fiesta` (cierres) acelera todo.

    var AMB = {};
    AMB.burbujas = function (g, dt, A, exc, col, fz) {
        var t = this.t, p = this.puntero || this.dedoLibre;
        // la máquina de burbujas echa pompas que suben y se dejan llevar hacia el dedo
        A.pomp = A.pomp || [];
        if (Math.random() < dt * (3 + exc * 8)) A.pomp.push({ x: 120 + (Math.random() - 0.5) * 30, y: 390, r: 6 + Math.random() * 14, vx: 20 + Math.random() * 40, t: 0 });
        for (var i = A.pomp.length - 1; i >= 0; i--) {
            var b = A.pomp[i]; b.t += dt;
            if (p) b.vx += (p.x - b.x) * dt * 0.06;
            b.x += b.vx * dt + Math.sin(t * 2 + i) * 0.4; b.y -= (30 + b.r) * dt;
            if (b.t > 7 || b.y < 30 || (p && dist(b.x, b.y, p.x, p.y) < b.r + 8 && this.puntero)) { if (b.t < 7 && b.y >= 30) this.chispas(b.x, b.y, 3, "gota", [0xffffff], { vel: 60, g: 100, vida: 0.4, s: 0.2, depth: 2 }); A.pomp.splice(i, 1); continue; }
            g.fillStyle(col || 0xffffff, 0.12); g.fillCircle(b.x, b.y, b.r); g.lineStyle(2, 0xffffff, 0.7); g.strokeCircle(b.x, b.y, b.r);
            g.lineStyle(2, 0xffffff, 0.8); g.beginPath(); g.arc(b.x, b.y, b.r * 0.6, 3.7, 4.6); g.strokePath();
        }
        // espuma que crece encima de los frascos
        [80, 150, 215, 285].forEach(function (x, k) { var h = 4 + Math.abs(Math.sin(t * 1.3 + k)) * (6 + exc * 8); for (var j = 0; j < 3; j++) { g.fillStyle(0xffffff, 0.85); g.fillCircle(x - 8 + j * 8, 226 - h + Math.sin(t * 3 + j) * 1.5, 5 + h * 0.3); } });
        // brillo que recorre los azulejos
        A.brillo = (A.brillo || 0) + dt * (0.12 + exc * 0.3);
        var bx = frac(A.brillo) * (W + 300) - 150;
        g.fillStyle(0xffffff, 0.06 + exc * 0.04); g.fillTriangle(bx, 24, bx + 60, 24, bx - 80, 440);
        if (col) { g.fillStyle(col, 0.14 * fz); g.fillEllipse(641, 360, 640, 300); }
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(Math.random() * W, H, 1, "burbuja", ESPUMA, { vel: 60, g: -120, vida: 3, s: 0.5, ang: -Math.PI / 2, giro: 0 });
    };
    AMB.columpio = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M;
        // sol con rayos que giran
        A.rot = (A.rot || 0) + dt * (0.2 + exc * 0.6);
        for (var r = 0; r < 12; r++) { var an = A.rot + r * Math.PI / 6; g.fillStyle(0xfff3bf, 0.35); g.fillTriangle(380, 84, 380 + Math.cos(an - 0.08) * 110, 84 + Math.sin(an - 0.08) * 110, 380 + Math.cos(an + 0.08) * 110, 84 + Math.sin(an + 0.08) * 110); }
        g.fillStyle(0xffd43b, 1); g.fillCircle(380, 84, 38);
        // hojas de las palmeras que se mecen
        [[110, 200, 1], [1180, 240, -1]].forEach(function (pm) {
            for (var h = 0; h < 6; h++) {
                var a0 = -Math.PI / 2 + (h - 2.5) * 0.55 + Math.sin(t * 1.4 + h) * (0.06 + exc * 0.05), largo = 110;
                var pts = [];
                for (var u = 0; u <= 1; u += 0.2) pts.push({ x: pm[0] + Math.cos(a0) * largo * u, y: pm[1] + Math.sin(a0) * largo * u + u * u * 50 });
                g.lineStyle(14, 0x2f9e44, 1); g.strokePoints(pts, false);
                g.lineStyle(4, 0x8ce99a, 1); g.strokePoints(pts, false);
            }
        });
        // olitas que corren por la piscina
        A.ola = (A.ola || 0) + dt * (40 + exc * 80);
        for (var w = 0; w < 6; w++) { var y = 540 + w * 28, off = (A.ola * (1 + w * 0.2)) % 120; for (var x = -120 + off; x < W; x += 120) { g.lineStyle(3, 0xffffff, 0.35); g.beginPath(); g.arc(x, y, 20, Math.PI * 1.1, Math.PI * 1.9); g.strokePath(); } }
        // el chorro de la fuente salta más alto al tocar
        var alto = 60 + Math.abs(Math.sin(t * 3)) * 30 + (A.toque || 0) * 90 + exc * 30;
        for (var d = 0; d < 10; d++) { var u2 = d / 10; g.fillStyle(0xa5d8ff, 0.8); g.fillCircle(40 + u2 * 70, 510 - Math.sin(u2 * Math.PI) * alto, 5); }
        // gaviota que cruza
        A.gav = (A.gav || 0) + dt * 60; var gx = (A.gav % (W + 200)) - 100, gy = 150 + Math.sin(t) * 20, ala = Math.sin(t * 8) * 8;
        g.lineStyle(3, 0x495057, 1); g.beginPath(); g.moveTo(gx - 16, gy - ala); g.lineTo(gx, gy); g.lineTo(gx + 16, gy - ala); g.strokePath();
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, 500); }
        if (A.fiestaLocal > 0 && Math.random() < 0.4) this.chispas(200 + Math.random() * 880, 520, 2, "gota", AGUA, { vel: 300, g: 500, vida: 1.2, s: 0.35, ang: -Math.PI / 2, abre: 0.6 });
        void M;
    };
    AMB.ducha = function (g, dt, A, exc, col, fz) {
        var t = this.t, M = this.M, D = L.ducha, mueve = Math.abs((M.tinaX || 640) - (A.tinaAnt || 640)) > 0.5;
        A.tinaAnt = M.tinaX;
        // chorritos de agua de las regaderas (el de la que suelta, más fuerte)
        D.boquillas.forEach(function (bx, k) {
            var fuerte = M.cae && M.cae.k === k;
            for (var j = 0; j < (fuerte ? 7 : 3); j++) { var u = frac(t * 1.6 + j / 7 + k * 0.13), x = bx - 24 + j * 8 + Math.sin(t * 3 + j) * 2; g.fillStyle(col || 0x74c0fc, fuerte ? 0.6 : 0.25); g.fillRect(x, 188 + u * 380, 2.5, 18); }
        });
        // vapor que sube y se mueve cuando la tina se mueve
        A.vap = A.vap || [];
        if (Math.random() < dt * (1.5 + exc * 3 + (mueve ? 4 : 0))) A.vap.push({ x: (M.tinaX || 640) + (Math.random() - 0.5) * 200, y: 600, r: 20 + Math.random() * 20, t: 0 });
        for (var i = A.vap.length - 1; i >= 0; i--) { var v = A.vap[i]; v.t += dt; v.y -= 30 * dt; v.x += Math.sin(t + i) * 0.5; if (v.t > 4) { A.vap.splice(i, 1); continue; } g.fillStyle(0xffffff, 0.22 * (1 - v.t / 4)); g.fillCircle(v.x, v.y, v.r + v.t * 14); }
        // patito de la repisa que se mece
        var pk = Math.sin(t * 2) * 0.15; g.fillStyle(0xffd43b, 1); g.fillEllipse(D.modelo.x + 84, D.modelo.y + 44 + pk * 10, 34, 20); g.fillCircle(D.modelo.x + 94, D.modelo.y + 30 + pk * 10, 10);
        g.fillStyle(0xfd7e14, 1); g.fillTriangle(D.modelo.x + 102, D.modelo.y + 29, D.modelo.x + 112, D.modelo.y + 31, D.modelo.x + 102, D.modelo.y + 34);
        // brillo de los azulejos
        A.brillo = (A.brillo || 0) + dt * (0.1 + exc * 0.3);
        var bx = frac(A.brillo) * (W + 300) - 150; g.fillStyle(0xffffff, 0.12 + exc * 0.05); g.fillTriangle(bx, 0, bx + 50, 0, bx - 100, 600);
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 0, W, H); }
        if (A.fiestaLocal > 0 && Math.random() < 0.4) this.chispas((M.tinaX || 640) + (Math.random() - 0.5) * 200, 600, 2, "burbuja", ESPUMA, { vel: 100, g: -100, vida: 2, s: 0.5, ang: -Math.PI / 2, giro: 0 });
    };
    AMB.estanque = function (g, dt, A, exc, col, fz) {
        var t = this.t, p = this.puntero || this.dedoLibre;
        // ondas en el agua (y donde toca el dedo)
        A.ondas = A.ondas || [];
        if (Math.random() < dt * (1.2 + exc * 2)) A.ondas.push({ x: 100 + Math.random() * 1080, y: 340 + Math.random() * 260, t: 0 });
        if (this.puntero && p && p.y > 320 && p.y < 610 && Math.random() < dt * 8) A.ondas.push({ x: p.x, y: p.y, t: 0 });
        for (var i = A.ondas.length - 1; i >= 0; i--) { var o = A.ondas[i]; o.t += dt; if (o.t > 1.6) { A.ondas.splice(i, 1); continue; } g.lineStyle(2, 0xffffff, 0.45 * (1 - o.t / 1.6)); g.strokeEllipse(o.x, o.y, 20 + o.t * 70, 6 + o.t * 20); }
        // dos libélulas que siguen al dedo
        A.lib = A.lib || [{ x: 300, y: 300 }, { x: 900, y: 360 }];
        A.lib.forEach(function (l, k) {
            var tx = p ? p.x + (k ? 60 : -60) : 640 + Math.sin(t * 0.7 + k * 3) * 400, ty = p ? p.y - 60 : 330 + Math.cos(t * 0.9 + k) * 60;
            l.x += (tx - l.x) * dt * (0.8 + exc); l.y += (ty - l.y) * dt * (0.8 + exc);
            var x = l.x + Math.sin(t * 6 + k) * 6, y = l.y + Math.cos(t * 5 + k) * 4, ala = 0.5 + 0.5 * Math.abs(Math.sin(t * 30 + k));
            g.fillStyle(0xd0ebff, 0.7); g.fillEllipse(x - 10, y - 4, 22, 8 * ala); g.fillEllipse(x + 10, y - 4, 22, 8 * ala);
            g.fillStyle(k ? 0x7048e8 : 0x1098ad, 1); g.fillRoundedRect(x - 3, y - 4, 6, 24, 3); g.fillCircle(x, y - 6, 5);
        });
        // un pez que salta de vez en cuando
        A.pez = A.pez == null ? 3 : A.pez - dt * (1 + exc);
        if (A.pez < 0) { A.pez = 4 + Math.random() * 4; A.pezS = { x: 200 + Math.random() * 880, t: 0 }; }
        if (A.pezS) {
            var ps = A.pezS; ps.t += dt;
            if (ps.t > 1) A.pezS = null;
            else { var px = ps.x + ps.t * 120, py = 460 - Math.sin(ps.t * Math.PI) * 110; g.fillStyle(0xff922b, 1); g.fillEllipse(px, py, 34, 16); g.fillTriangle(px - 16, py, px - 28, py - 10, px - 28, py + 10); }
        }
        // luciérnagas cuando hay fiesta o al tocar
        var nl = Math.round(4 + exc * 14);
        for (var f = 0; f < nl; f++) { var fx = 640 + Math.sin(t * 0.4 + f * 1.7) * 560, fy = 200 + Math.cos(t * 0.5 + f * 2.3) * 120, br = Math.max(0, Math.sin(t * 3 + f)); g.fillStyle(0xfff3bf, 0.8 * br); g.fillCircle(fx, fy, 3); g.fillStyle(0xfff3bf, 0.2 * br); g.fillCircle(fx, fy, 10); }
        if (col) { g.fillStyle(col, 0.12 * fz); g.fillRect(0, 316, W, 304); }
        if (A.fiestaLocal > 0 && Math.random() < 0.3) this.chispas(Math.random() * W, 0, 1, "hojita", [0xf783ac, 0xffdeeb, 0xfcc2d7], { vel: 40, g: 80, vida: 3, s: 0.5, ang: Math.PI / 2 });
        if (Math.random() < dt * 0.05) sonar("croar");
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

    var MONTAR = { burbujas: "montarBurbujas", columpio: "montarColumpio", ducha: "montarDucha", estanque: "montarEstanque" };
    var PONER = { burbujas: "ponerBurbujas", columpio: "ponerColumpio", ducha: "ponerDucha", estanque: "ponerEstanque" };
    var DIBUJAR = { burbujas: "dibujarBurbujas", columpio: "dibujarColumpio", ducha: "dibujarDucha", estanque: "dibujarEstanque" };
    var SALIDA = { burbujas: "salidaBurbujas", columpio: "salidaColumpio", ducha: "salidaDucha", estanque: "salidaEstanque" };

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
        var self = this, act = S.acts[a] || {}, mec = act.mecanica || "burbujas";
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
        var mec = (S.acts[a] || {}).mecanica || "burbujas";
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
            var c = S.ctxAct, clave = "pednia-textura-porosa-" + act.id + "-" + i, anterior = null;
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
    /** Cierre del nivel: las cuatro parejas desfilan por el centro entre confeti y destellos; la lámpara parpadea verde. */
    P.celebrarActividad = function () {
        var self = this, M = this.M;
        this.entradaOn = false; this.estado = "celebrando";
        sonar("fanfarria");
        M.fiesta = 1;
        this.destello(0xe6fcf5, 0.35);
        var ims = [];
        (S.parejas[S.a] || []).forEach(function (pr, k) {
            pr.forEach(function (id, j) {
                var x = 280 + k * 240 + (j ? 46 : -46);
                var im = self.cosa(self.img("obj-" + id, x, H + 120, 0.3).setDepth(84));
                ims.push(im);
                setTimeout(function () { if (!escena) return; sonar("ting"); self.tw({ targets: im, y: 400, duration: 700, ease: "Back.easeOut" }); }, 300 + k * 260 + j * 90);
            });
        });
        var parpadeo = setInterval(function () { if (escena && self.M) self.M.lamp = { col: VERDE, t: 0.3 }; }, 500);
        var lluvia = setInterval(function () { if (escena) self.chispas(Math.random() * W, -20, 3, Math.random() < 0.5 ? "burbuja" : "confeti", Math.random() < 0.5 ? ESPUMA : CONFETI, { vel: 60, g: 120, vida: 3.5, s: 0.6, confeti: true, ang: Math.PI / 2, abre: 1 }); }, 110);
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
        else if (mec === "burbujas") { pts = [modelo, L.burbujas.placaB]; M.ayudaPompa = 1.5; }
        else if (mec === "columpio") { var cb = this.cubo(); pts = [modelo, { x: cb.x, y: cb.y }]; M.ayudaToque = 1.5; }
        else if (mec === "ducha") { pts = [modelo, { x: M.tinaX, y: L.ducha.tinaY }]; M.ayudaTina = 1.5; }
        else { pts = [modelo, { x: L.estanque.cols[2], y: L.estanque.filas[0] }]; M.ayudaHoja = 1.5; }
        pts.forEach(function (p, i) { setTimeout(function () { if (escena) { self.onda(p.x, p.y, 0xffe066, 1.5); sonar("chispa"); } }, i * 200); });
        return sleep(380 + pts.length * 200);
    };

    /** Ayuda tras un rato sin jugar: muestra cómo se usa el equipo sin señalar la respuesta. */
    P.ayudaVisual = function () {
        var M = this.M, mec = this.mec;
        if (mec === "burbujas") M.ayudaPompa = 3;
        else if (mec === "columpio") M.ayudaToque = 3;
        else if (mec === "ducha") M.ayudaTina = 3;
        else M.ayudaHoja = 3;
        if (M.modelo && M.modelo.vivo && !this.ocupado) this.puff(M.modelo);
        if (mec !== "estanque") this.motaSalta(1);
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
    /** Ejecuta un gesto (uno o varios trazos) con el dedo `pid`; `mano` (demo) lo dibuja. `gesto.tiempos` da la duración
     *  de cada trazo; `gesto.esperar` (antes) y `gesto.despues` (al final) esperan al momento justo: el cubo encima del
     *  objeto, el objeto que empieza a caer o que ya llegó a la tina. */
    P.ejecutarGesto = function (gesto, ms, pid, demo, mano) {
        var self = this, trazos = gesto.trazos || [gesto], pausa = gesto.pausa || 120, paso = Promise.resolve();
        var n = trazos.reduce(function (s, tz) { return s + tz.length; }, 0);
        if (gesto.esperar) paso = paso.then(gesto.esperar);
        trazos.forEach(function (pts, k) {
            paso = paso.then(function () {
                // los puntos pueden llenarse en `gesto.esperar` (la ducha): el ritmo se calcula aquí
                var espera = gesto.tiempos ? gesto.tiempos[k] / Math.max(1, pts.length - 1) : (ms || 900) / Math.max(1, n);
                if (demo && self.demoCancel) return;
                if (!pts.length) return;
                if (mano) mano(pts[0].x, pts[0].y, "presiona");
                self.bajar(pts[0].x, pts[0].y, pid, demo);
                var sub = Promise.resolve();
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
    /** Gesto completo con el «dedo» de la demo (usa los mismos GESTOS que el niño). */
    P.gestoDemo = function (mano, pts, ms) { return this.ejecutarGesto(pts, ms, 77, true, mano); };
    function linea(x0, y0, x1, y1, n) { var l = []; for (var i = 0; i <= n; i++) l.push({ x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n) }); return l; }
    /** Espera hasta que `cond()` se cumpla (o `max` ms). */
    function esperarQue(cond, max) {
        var t0 = Date.now();
        return (function e() { if (cond() || Date.now() - t0 > (max || 15000) || (escena && escena.demoCancel && escena.M.demoOn)) return Promise.resolve(); return sleep(25).then(e); })();
    }
    /** Puntos del gesto que elige el objeto o en cada nivel (lo usan la demo y las pruebas). */
    P.puntosGesto = function (o) {
        var self = this, mec = this.mec, M = this.M;
        if (mec === "burbujas") {
            var tr = [];
            o.pompas.forEach(function (p, k) { if (p.vivo) { var q = posPompa(o, k, self.t + 0.3); tr.push([{ x: q.x, y: q.y }]); } });
            return { trazos: tr, tiempos: tr.map(function () { return 0; }), pausa: 300 };
        }
        if (mec === "columpio") {
            return { esperar: function () { return esperarQue(function () { return Math.abs(self.cubo().x - o.x0) < 12; }, 16000); }, trazos: [[{ x: o.x0, y: 300 }]], tiempos: [0] };
        }
        if (mec === "ducha") {
            var D = L.ducha, tr = [];
            return {
                esperar: function () {
                    // si la tina quedó debajo de otra regadera, se aparta para no atrapar otro objeto mientras espera
                    if (D.boquillas.some(function (bx, k) { return k !== o.k && Math.abs(bx - M.tinaX) < D.anchoTina; })) M.tinaX = D.tina.x1;
                    return esperarQue(function () { return o.cae && o.cont.y > D.esperaY + 20; }, 30000).then(function () {
                        // el arrastre sale de donde está la tina en ese momento
                        linea(M.tinaX, D.tinaY, o.x0, D.tinaY, 8).forEach(function (q) { tr.push(q); });
                    });
                },
                trazos: [tr], tiempos: [420],
                despues: function () { return esperarQue(function () { return !o.cae; }, 8000); }
            };
        }
        var K = L.estanque, c = 2, taps = [];
        for (var f = 0; f < 3; f++) { c += Math.sign(o.k - c); var q = posHoja(f, c, self.t); taps.push([{ x: q.x, y: q.y }]); }
        return { trazos: taps, tiempos: [0, 0, 0], pausa: 650 };
    };
    P.duracionGesto = function () { return 900; };

    /** Demo con objetos de práctica (cojín, almohada, cuchara y ramita): prueba primero uno que no es pareja y al final la
     *  almohada. Nunca usa objetos de la partida. */
    P.demo = function (mano) {
        var self = this, mec = this.mec, d = (S.cfg.demo || {}), idM = d.modelo || "cojin", idP = d.pareja || "almohada";
        var ops = (d.opciones && d.opciones.length ? d.opciones : [idP]).slice();
        var otros = ops.filter(function (id) { return id !== idP; }), o1 = otros[0] || idP, o2 = otros[1] || o1;
        var M = this.M;
        this.demoCancel = false;
        M.demoOn = true;
        var limpiar = function () {
            self.objs.filter(function (o) { return o.demo; }).forEach(function (o) { self.quitarObj(o); });
            self.ocupado = false; self.puntero = null;
            if (self.M) {
                var m = self.M; m.demoOn = false; m.modelo = null; m.lamp = null; m.ondaM = null; m.ondaO = null; m.verde = 0; m.placaB = null; m.prensa = null; m.lleva = null;
                if (m.baja != null) { m.baja = 0; m.fase = -Math.PI / 2; }
                if (m.cola) { m.cola = []; m.cae = null; m.tinaX = L.ducha.tina.x1; }
                if (m.camino) { m.camino = []; self.ponerMota(L.estanque.inicio, 0.34); }
            }
        };
        var hecho = function () { return sleep(500).then(limpiar, limpiar); };
        var no = function () { return self.demoCancel; };
        var esperarLibre = function () { var w = 0; return (function e() { if (no() || !self.ocupado || w++ > 150) return Promise.resolve(); return sleep(100).then(e); })(); };
        var probar = function (o) { if (no() || !o.vivo) return; return self.gestoDemo(mano, self.puntosGesto(o), self.duracionGesto()).then(function () { return sleep(250); }).then(esperarLibre); };
        var mod, lista, ks = [1, 2, 3];

        if (mec === "burbujas") {
            var E = L.burbujas;
            mod = this.crearObj(idM, E.placaA.x, E.placaA.y, E.escalaPlaca);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, E.bandeja[ks[k]], E.bandejaY, E.escala); o.bandeja = true; o.k = ks[k]; o.pompas = nuevasPompas(); return o; });
        } else if (mec === "columpio") {
            var K = L.columpio;
            M.fase = -Math.PI / 2;
            mod = this.crearObj(idM, K.modelo.x, K.modelo.y, 0.38);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, K.flotadores[ks[k]], K.objY, K.escala); o.flota = true; o.k = ks[k]; return o; });
        } else if (mec === "ducha") {
            var D = L.ducha;
            mod = this.crearObj(idM, D.modelo.x, D.modelo.y, 0.38);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, D.boquillas[ks[k]], D.esperaY, D.escalaEspera); o.espera = true; o.k = ks[k]; return o; });
            M.cola = [lista[0], lista[2], lista[1]]; M.tSig = 0.4; M.tinaX = D.tina.x1;
        } else {
            var Ke = L.estanque;
            mod = this.crearObj(idM, Ke.modelo.x, Ke.modelo.y, 0.36);
            lista = [o1, o2, idP].map(function (id, k) { var o = self.crearObj(id, Ke.cols[ks[k]], Ke.orillaY, Ke.escala); o.orilla = true; o.k = ks[k]; return o; });
        }
        mod.demo = true; mod.modelo = true; M.modelo = mod; M.ondaM = ondaDe(idM);
        lista.forEach(function (o) { o.demo = true; });
        return this.entranObjs([mod].concat(lista)).then(function () { mano(lista[0].cont.x, lista[0].cont.y, "aparece"); return sleep(500); })
            .then(function () { if (!no()) return self.tocarDemo(mano, mod.cont.x, mod.cont.y).then(function () { if (mod.vivo) return self.explorar(mod); }); })
            .then(function () { return probar(lista[0]); })
            .then(function () { return probar(lista[2]); })
            .then(hecho, hecho);
    };

    // ------------------------------------------------------------------ escena de finalización (sin resumen)

    /** El taller celebra con un baño de burbujas: pompas gigantes que suben, Esponjín rebota apretándose, el monitor
     *  gigante con las ondas verdes que rebotan, las insignias y lluvia de pompas y confeti. Breve; después vienen las
     *  cortinas (script.js). */
    P.cinematica = function () {
        var self = this, M = this.M;
        this.entradaOn = false;
        sonar("fanfarria");
        var capa = this.cosa(this.add.rectangle(W / 2, H / 2, W, H, 0x073b3a).setDepth(80).setAlpha(0));
        this.tw({ targets: capa, alpha: 0.86, duration: 600 });
        var g = this.cosa(this.add.graphics().setDepth(82));
        var esp = this.cosa(this.img("mota", W / 2, 660, 0.9).setOrigin(0.5, 0.9).setDepth(86));
        var s0 = esp.scaleX;
        var ins = [];
        for (var i = 0; i < 4; i++) ins.push(this.cosa(this.img("insignia", 340 + i * 200, 470, 0.01).setDepth(85)));
        ins.forEach(function (im, k) { setTimeout(function () { if (escena) { sonar("medalla"); self.tw({ targets: im, scale: 0.6 / kz("insignia"), duration: 500, ease: "Back.easeOut" }); } }, 500 + k * 300); });
        var lluvia = setInterval(function () { if (escena) { self.chispas(Math.random() * W, H + 20, 3, "burbuja", ESPUMA, { vel: 120, g: -160, vida: 4.5, s: 0.9, ang: -Math.PI / 2, abre: 0.6, depth: 89, giro: 0 }); self.chispas(Math.random() * W, -20, 2, "confeti", CONFETI, { vel: 80, g: 160, vida: 4.5, s: 0.7, confeti: true, ang: Math.PI / 2, abre: 1, depth: 89 }); } }, 120);
        M.fiesta = 1;
        setTimeout(function () { if (escena) sonar("squeezeBounce"); }, 900);
        return this.anim(5200, function (p) {
            g.clear();
            var t = self.t;
            // pompas gigantes a los lados
            [[150, 300, 90], [1130, 280, 110], [240, 560, 60], [1050, 560, 70]].forEach(function (b, k) {
                var y = b[1] + Math.sin(t * 1.2 + k) * 20, r = b[2] * (1 + 0.05 * Math.sin(t * 3 + k));
                g.fillStyle(0xffffff, 0.12); g.fillCircle(b[0], y, r); g.lineStyle(4, 0xffffff, 0.7); g.strokeCircle(b[0], y, r);
                g.lineStyle(6, [0xf783ac, 0x74c0fc, 0x69db7c, 0xffd43b][k], 0.5); g.beginPath(); g.arc(b[0], y, r * 0.75, 3.6, 4.7); g.strokePath();
            });
            var m = { x: 330, y: 140, w: 620, h: 200 };
            g.fillStyle(0x343a40, 1); g.fillRoundedRect(m.x - 14, m.y - 14, m.w + 28, m.h + 28, 22);
            g.fillStyle(0x083b36, 1); g.fillRoundedRect(m.x, m.y, m.w, m.h, 12);
            [0.38, 0.62].forEach(function (yy) {
                var pts = [];
                for (var i = 0; i <= 120; i++) { var u = i / 120; pts.push({ x: m.x + 18 + u * (m.w - 36), y: m.y + m.h * yy - ondaY("rebote", u, t * 1.5) * 34 }); }
                g.lineStyle(9, VERDE, 0.25); g.strokePoints(pts, false); g.lineStyle(4, VERDE, 1); g.strokePoints(pts, false);
            });
            // Esponjín rebota apretándose
            var u = frac(p * 6), sal = Math.sin(u * Math.PI);
            esp.y = 660 - sal * 60;
            esp.scaleY = s0 * (u < 0.12 || u > 0.88 ? 0.8 : 1 + 0.1 * sal); esp.scaleX = s0 * (u < 0.12 || u > 0.88 ? 1.15 : 1);
            ins.forEach(function (im, k) { im.y = 470 - Math.abs(Math.sin(p * Math.PI * 8 + k * 0.8)) * 18; });
            if (Math.random() < 0.03) sonar("pompa");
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
            o.ola = Math.max(0, (o.ola || 0) - dt * 1.4);
            if (o.ola <= 0) { if (o.im.angle) o.im.setAngle(0); o.im.setScale(o.imS); return; }
            // lo blando se hunde y vuelve: se aplasta y se ensancha como gelatina
            var ph = self.t * 14, k = Math.min(1, o.ola);
            o.im.scaleY = o.imS * (1 - Math.abs(Math.sin(ph)) * 0.16 * k);
            o.im.scaleX = o.imS * (1 + Math.abs(Math.sin(ph)) * 0.1 * k);
        });
        var vel = 1 + ((this.M && this.M.fiesta) || 0) * 3;
        this.motas.forEach(function (m) { m.im.y -= m.v * dt * vel; m.im.x += Math.sin(self.t + m.f) * 0.3; m.im.rotation += dt * 0.4; m.im.setAlpha(0.2 + 0.25 * Math.abs(Math.sin(self.t * 2 + m.f))); if (m.im.y < 70) { m.im.y = 600; m.im.x = Math.random() * W; } });
        if (this.mota.visible && this.motaBase && !(this.M && this.M.saltando)) this.mota.x = this.motaBase.x + Math.sin(this.t * 1.3) * 3;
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
                        type: Phaser.AUTO, parent: el, backgroundColor: "#073b3a", banner: false,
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
                var o = e.objs.filter(function (k) { return k.id === id && !k.modelo && (k.bandeja || k.flota || k.espera || k.cae || k.orilla); })[0];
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
